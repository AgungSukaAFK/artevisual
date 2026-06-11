import { CheckCircle2, XCircle } from "lucide-react";

import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function UnsubscribePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Validasi format token (uuid) sebelum query.
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      token,
    );

  let ok = false;
  if (isUuid) {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .update({ email_opt_in: false })
      .eq("unsubscribe_token", token)
      .select("id")
      .maybeSingle();
    ok = !error && !!data;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-8 text-center">
        {ok ? (
          <>
            <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
            <h1 className="mt-4 text-lg font-black">Berhasil berhenti</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Kamu tidak akan menerima email promosi dari Arte Visual lagi.
              Email terkait pesananmu tetap dikirim seperti biasa.
            </p>
          </>
        ) : (
          <>
            <XCircle className="mx-auto size-12 text-red-500" />
            <h1 className="mt-4 text-lg font-black">Tautan tidak valid</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Tautan berhenti berlangganan ini tidak dikenali atau sudah tidak
              berlaku.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
