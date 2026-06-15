import "server-only";

import { Resend } from "resend";

let _resend: Resend | null = null;

/**
 * Resend client secara lazy. `new Resend()` akan melempar bila API key kosong,
 * jadi JANGAN dikonstruksi di top-level modul — kalau tidak, sekadar meng-import
 * modul ini (mis. saat membuka halaman Email Blast) bakal crash bila
 * `RESEND_API_KEY` belum diset di environment. Key hanya benar-benar dibutuhkan
 * saat mengirim email.
 */
export function getResend(): Resend {
  if (!_resend) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("RESEND_API_KEY belum dikonfigurasi di environment server.");
    }
    _resend = new Resend(apiKey);
  }
  return _resend;
}

/** Alamat pengirim, mis. `Arte Visual <promo@domainmu.com>`. */
export const EMAIL_FROM = process.env.EMAIL_FROM!;

/** Gambar yang disisipkan ke body lewat penanda `[[img:id]]`. */
export type EmailImage = { id: number; url: string };

/** Penanda gambar di dalam body, mis. `[[img:1]]`. */
const IMG_MARKER = /\[\[img:(\d+)\]\]/g;

/** Escape teks user agar aman dimasukkan ke HTML email. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Ubah potongan teks biasa jadi paragraf HTML (baris ganda = paragraf baru). */
function textToParagraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => escapeHtml(p).replace(/\n/g, "<br />"))
    .filter((p) => p.trim().length > 0)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;line-height:1.6;color:#1f2937;font-size:15px;">${p}</p>`,
    )
    .join("");
}

function imgTag(url: string): string {
  return `<img src="${escapeHtml(url)}" alt="" style="display:block;max-width:100%;height:auto;border-radius:8px;margin:0 0 16px;" />`;
}

/**
 * Render body menjadi HTML: teks jadi paragraf, penanda `[[img:id]]` jadi `<img>`
 * dengan URL dari `images`. Penanda yang tak punya gambar valid dibuang.
 */
function renderBody(body: string, images: EmailImage[]): string {
  const byId = new Map(
    images
      .filter((i) => /^https?:\/\//i.test(i.url))
      .map((i) => [i.id, i.url]),
  );

  let html = "";
  let last = 0;
  IMG_MARKER.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = IMG_MARKER.exec(body)) !== null) {
    html += textToParagraphs(body.slice(last, m.index));
    const url = byId.get(Number(m[1]));
    if (url) html += imgTag(url);
    last = m.index + m[0].length;
  }
  html += textToParagraphs(body.slice(last));
  return html;
}

/**
 * Bungkus body ke template HTML email + footer unsubscribe. `unsubscribeUrl`
 * wajib supaya patuh anti-spam. `images` menyediakan URL untuk penanda di body.
 */
export function buildEmailHtml(
  body: string,
  unsubscribeUrl: string,
  images: EmailImage[] = [],
): string {
  const paragraphs = renderBody(body, images);

  return `<!doctype html>
<html lang="id">
  <body style="margin:0;background:#f3f4f6;padding:24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;">
      <tr>
        <td style="padding:24px 28px;border-bottom:1px solid #e5e7eb;">
          <span style="font-size:18px;font-weight:800;color:#111827;">Arte Visual</span>
          <span style="font-size:12px;color:#6b7280;"> &middot; by J_Art Photography</span>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">${paragraphs}</td>
      </tr>
      <tr>
        <td style="padding:20px 28px;border-top:1px solid #e5e7eb;background:#f9fafb;">
          <p style="margin:0;font-size:12px;color:#9ca3af;line-height:1.5;">
            Kamu menerima email ini karena terdaftar di Arte Visual.<br />
            <a href="${unsubscribeUrl}" style="color:#6b7280;text-decoration:underline;">Berhenti berlangganan email promosi</a>
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
