"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getResend, EMAIL_FROM, buildEmailHtml, type EmailImage } from "@/lib/email";

export type BlastResult =
  | { ok: true; total: number; sent: number; failed: number }
  | { ok: false; error: string };

const BATCH_SIZE = 100;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getOrigin() {
  const h = await headers();
  const host = h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function sendEmailBlast(
  subject: string,
  body: string,
  images: EmailImage[] = [],
): Promise<BlastResult> {
  subject = subject.trim();
  body = body.trim();

  // Hanya terima gambar dengan URL https yang valid (mencegah injeksi URL liar).
  const safeImages = (images ?? []).filter(
    (i) =>
      typeof i?.id === "number" && /^https:\/\//i.test(String(i?.url ?? "")),
  );

  if (subject.length < 3) return { ok: false, error: "Subjek terlalu pendek." };
  if (body.length < 10) return { ok: false, error: "Isi email terlalu pendek." };

  // 1. Verifikasi pemanggil adalah admin (Server Action bisa dipanggil langsung).
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesi tidak ditemukan." };

  const { data: me } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (me?.role !== "admin")
    return { ok: false, error: "Akses ditolak. Hanya admin." };

  // 2. Ambil penerima yang masih opt-in (service role bypass RLS).
  const admin = createAdminClient();
  const { data: recipients, error: recErr } = await admin
    .from("profiles")
    .select("email, unsubscribe_token")
    .eq("email_opt_in", true)
    .not("email", "is", null);

  if (recErr) return { ok: false, error: "Gagal mengambil penerima." };

  const valid = (recipients ?? []).filter((r) => r.email);
  if (valid.length === 0)
    return { ok: false, error: "Tidak ada penerima yang aktif." };

  // Inisialisasi Resend di sini (bukan top-level) supaya halaman tidak crash
  // saat dibuka; key hanya dibutuhkan ketika benar-benar mengirim.
  let resend;
  try {
    resend = getResend();
  } catch {
    return {
      ok: false,
      error: "Layanan email belum dikonfigurasi (RESEND_API_KEY belum diset).",
    };
  }

  const origin = await getOrigin();

  // 3. Kirim per-batch (maks 100/req) dengan jeda agar aman dari rate limit.
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < valid.length; i += BATCH_SIZE) {
    const chunk = valid.slice(i, i + BATCH_SIZE);
    const payload = chunk.map((r) => ({
      from: EMAIL_FROM,
      to: [r.email as string],
      subject,
      html: buildEmailHtml(
        body,
        `${origin}/unsubscribe/${r.unsubscribe_token}`,
        safeImages,
      ),
    }));

    // Permissive validation: satu alamat bermasalah tidak menggagalkan
    // seluruh batch — yang valid tetap terkirim, sisanya dilaporkan di `errors`.
    const { data, error } = await resend.batch.send(payload, {
      batchValidation: "permissive",
    });
    if (error) {
      failed += chunk.length;
    } else {
      const ok = data?.data?.length ?? 0;
      const bad = data?.errors?.length ?? 0;
      sent += ok;
      failed += bad;
    }

    if (i + BATCH_SIZE < valid.length) await sleep(600);
  }

  // 4. Catat riwayat campaign.
  await admin.from("email_campaigns").insert({
    subject,
    body,
    recipient_count: valid.length,
    sent_count: sent,
    failed_count: failed,
    created_by: user.id,
  });

  revalidatePath("/admin/email");
  return { ok: true, total: valid.length, sent, failed };
}
