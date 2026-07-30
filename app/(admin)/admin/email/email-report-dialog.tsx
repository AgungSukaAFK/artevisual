"use client";

import { useState } from "react";
import { Printer } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatTanggal, formatTanggalJam } from "@/lib/format";

type ReportCampaign = {
  id: string;
  subject: string;
  body: string;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
  profiles: { full_name: string | null } | null;
};

function todayLocalStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function startOfMonthLocalStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

/** Konversi "YYYY-MM-DD" (input lokal) ke batas ISO UTC untuk query timestamptz. */
function localDateBoundIso(dateStr: string, endOfDay: boolean): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999)
    : new Date(y, m - 1, d, 0, 0, 0, 0);
  return dt.toISOString();
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c] as string,
  );
}

export function EmailReportDialog() {
  const supabase = createClient();

  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(startOfMonthLocalStr());
  const [to, setTo] = useState(todayLocalStr());
  const [loading, setLoading] = useState(false);

  async function handlePrint() {
    if (!from || !to) return;
    setLoading(true);
    try {
      const { data } = await supabase
        .from("email_campaigns")
        .select(
          "id, subject, body, recipient_count, sent_count, failed_count, created_at, profiles:created_by(full_name)",
        )
        .gte("created_at", localDateBoundIso(from, false))
        .lte("created_at", localDateBoundIso(to, true))
        .order("created_at", { ascending: true });

      const rows = (data as unknown as ReportCampaign[]) ?? [];
      const totals = rows.reduce(
        (acc, c) => ({
          recipient: acc.recipient + (c.recipient_count ?? 0),
          sent: acc.sent + (c.sent_count ?? 0),
          failed: acc.failed + (c.failed_count ?? 0),
        }),
        { recipient: 0, sent: 0, failed: 0 },
      );

      const summaryRowsHtml =
        rows.length > 0
          ? rows
              .map((c, i) => {
                const rate =
                  c.recipient_count > 0
                    ? Math.round((c.sent_count / c.recipient_count) * 100)
                    : 0;
                return `<tr><td>${i + 1}</td><td>${escapeHtml(formatTanggalJam(c.created_at))}</td><td>${escapeHtml(c.subject)}</td><td>${escapeHtml(c.profiles?.full_name ?? "-")}</td><td class="num">${c.recipient_count}</td><td class="num">${c.sent_count}</td><td class="num">${c.failed_count}</td><td class="num">${rate}%</td></tr>`;
              })
              .join("")
          : `<tr><td colspan="8" class="empty">Tidak ada email blast pada periode ini.</td></tr>`;

      const detailHtml =
        rows.length > 0
          ? rows
              .map(
                (c) =>
                  `<div class="campaign">
                    <h3>${escapeHtml(c.subject)}</h3>
                    <div class="campaign-meta">${escapeHtml(formatTanggalJam(c.created_at))} &middot; Dikirim oleh: ${escapeHtml(c.profiles?.full_name ?? "-")} &middot; ${c.sent_count}/${c.recipient_count} terkirim${c.failed_count > 0 ? `, ${c.failed_count} gagal` : ""}</div>
                    <div class="campaign-body">${escapeHtml(c.body)}</div>
                  </div>`,
              )
              .join("")
          : "";

      const generatedAt = new Date().toLocaleString("id-ID", {
        dateStyle: "long",
        timeStyle: "short",
      });

      const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Email Blast Arte Visual</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; margin: 0; font-size: 12px; }
  header { border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 20px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #555; font-size: 11px; }
  .meta strong { color: #111; }
  h2 { font-size: 13px; margin: 22px 0 8px; text-transform: uppercase; letter-spacing: .04em; color: #333; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #d0d0d0; padding: 6px 9px; text-align: left; vertical-align: top; }
  thead th { background: #f2f2f2; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; }
  tfoot td { font-weight: 700; background: #fafafa; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .empty { text-align: center; color: #888; font-style: italic; }
  .campaign { border: 1px solid #d0d0d0; border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; page-break-inside: avoid; }
  .campaign h3 { font-size: 12px; margin: 0 0 4px; }
  .campaign-meta { color: #666; font-size: 10.5px; margin-bottom: 8px; }
  .campaign-body { white-space: pre-wrap; font-size: 11px; line-height: 1.5; }
  footer { margin-top: 20px; padding-top: 10px; border-top: 1px solid #ccc; color: #777; font-size: 10px; }
</style>
</head>
<body>
  <header>
    <h1>Laporan Email Blast — Arte Visual</h1>
    <div class="meta">Periode: <strong>${escapeHtml(formatTanggal(from))} &ndash; ${escapeHtml(formatTanggal(to))}</strong> &middot; Dicetak: ${escapeHtml(generatedAt)}</div>
  </header>

  <h2>Ringkasan Campaign</h2>
  <table>
    <thead>
      <tr><th>No</th><th>Tanggal Kirim</th><th>Subjek</th><th>Dikirim Oleh</th><th class="num">Penerima</th><th class="num">Terkirim</th><th class="num">Gagal</th><th class="num">Sukses</th></tr>
    </thead>
    <tbody>${summaryRowsHtml}</tbody>
    <tfoot>
      <tr><td colspan="4">Total (${rows.length} campaign)</td><td class="num">${totals.recipient}</td><td class="num">${totals.sent}</td><td class="num">${totals.failed}</td><td class="num">-</td></tr>
    </tfoot>
  </table>

  ${
    rows.length > 0
      ? `<h2>Detail Isi Email</h2>${detailHtml}`
      : ""
  }

  <footer>Dokumen ini dihasilkan otomatis oleh sistem Arte Visual.</footer>
</body>
</html>`;

      const iframe = document.createElement("iframe");
      iframe.setAttribute("aria-hidden", "true");
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      const win = iframe.contentWindow;
      const doc = win?.document;
      if (!win || !doc) {
        iframe.remove();
        return;
      }

      const cleanup = () => iframe.remove();
      win.onafterprint = cleanup;

      doc.open();
      doc.write(html);
      doc.close();

      window.setTimeout(() => {
        win.focus();
        win.print();
      }, 300);
      window.setTimeout(cleanup, 60000);

      setOpen(false);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Printer className="size-4" />
        Cetak Laporan
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cetak Laporan Email Blast</DialogTitle>
          <DialogDescription>
            Pilih rentang tanggal pengiriman yang ingin dicetak.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="email-report-from">Dari Tanggal</Label>
            <Input
              id="email-report-from"
              type="date"
              value={from}
              max={to}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email-report-to">Sampai Tanggal</Label>
            <Input
              id="email-report-to"
              type="date"
              value={to}
              min={from}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            onClick={handlePrint}
            disabled={loading || !from || !to}
          >
            <Printer className="size-4" />
            {loading ? "Menyiapkan..." : "Cetak"}
          </Button>
        </DialogFooter>
      </DialogContent>
      </Dialog>
    </>
  );
}
