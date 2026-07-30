"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Printer, Search } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatTanggal,
  formatRupiah,
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
} from "@/lib/format";
import { useAuth } from "@/context/AuthContext";
import type { Booking, BookingStatus } from "@/types";

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "Semua Status" },
  { value: "pending", label: "Menunggu" },
  { value: "confirmed", label: "Dikonfirmasi" },
  { value: "awaiting_payment", label: "Menunggu Bayar" },
  { value: "dp_paid", label: "DP Dibayar" },
  { value: "fully_paid", label: "Lunas" },
  { value: "completed", label: "Selesai" },
  { value: "cancelled", label: "Dibatalkan" },
];

function todayLocalStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function startOfMonthLocalStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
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

export default function AdminBookingsPage() {
  const supabase = createClient();
  const { role } = useAuth();
  const isOwner = role === "owner";
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");

  const [reportOpen, setReportOpen] = useState(false);
  const [reportFrom, setReportFrom] = useState(startOfMonthLocalStr());
  const [reportTo, setReportTo] = useState(todayLocalStr());
  const [reportLoading, setReportLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      let q = supabase
        .from("bookings")
        .select(
          "id, event_date, location, status, total_amount, packages(name), profiles(full_name, phone_number)",
        )
        .order("event_date", { ascending: false });
      if (status !== "all") q = q.eq("status", status);
      const { data } = await q;
      if (cancelled) return;
      setBookings((data as unknown as Booking[]) ?? []);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return bookings;
    return bookings.filter(
      (b) =>
        (b.profiles?.full_name ?? "").toLowerCase().includes(term) ||
        (b.packages?.name ?? "").toLowerCase().includes(term) ||
        b.location.toLowerCase().includes(term),
    );
  }, [bookings, query]);

  async function handlePrintReport() {
    if (!reportFrom || !reportTo) return;
    setReportLoading(true);
    try {
      const { data } = await supabase
        .from("bookings")
        .select(
          "id, event_date, location, status, total_amount, packages(name), profiles(full_name)",
        )
        .gte("event_date", reportFrom)
        .lte("event_date", reportTo)
        .order("event_date", { ascending: true });

      const rows = (data as unknown as Booking[]) ?? [];
      const totalAmount = rows.reduce(
        (sum, b) => sum + Number(b.total_amount ?? 0),
        0,
      );

      const rowsHtml =
        rows.length > 0
          ? rows
              .map(
                (b) =>
                  `<tr><td>${escapeHtml(formatTanggal(b.event_date))}</td><td>${escapeHtml(b.profiles?.full_name ?? "Klien")}</td><td>${escapeHtml(b.packages?.name ?? "Paket")}</td><td>${escapeHtml(b.location)}</td><td>${escapeHtml(BOOKING_STATUS_LABEL[b.status as BookingStatus])}</td><td class="num">${escapeHtml(formatRupiah(Number(b.total_amount ?? 0)))}</td></tr>`,
              )
              .join("")
          : `<tr><td colspan="6" class="empty">Tidak ada pesanan pada periode ini.</td></tr>`;

      const generatedAt = new Date().toLocaleString("id-ID", {
        dateStyle: "long",
        timeStyle: "short",
      });

      const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Pesanan Arte Visual</title>
<style>
  @page { size: A4 landscape; margin: 16mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #111; margin: 0; font-size: 12px; }
  header { border-bottom: 2px solid #111; padding-bottom: 12px; margin-bottom: 20px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #555; font-size: 11px; }
  .meta strong { color: #111; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #d0d0d0; padding: 6px 9px; text-align: left; vertical-align: top; }
  thead th { background: #f2f2f2; font-size: 11px; text-transform: uppercase; letter-spacing: .03em; }
  tfoot td { font-weight: 700; background: #fafafa; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .empty { text-align: center; color: #888; font-style: italic; }
  footer { margin-top: 20px; padding-top: 10px; border-top: 1px solid #ccc; color: #777; font-size: 10px; }
</style>
</head>
<body>
  <header>
    <h1>Laporan Pesanan — Arte Visual</h1>
    <div class="meta">Periode: <strong>${escapeHtml(formatTanggal(reportFrom))} &ndash; ${escapeHtml(formatTanggal(reportTo))}</strong> &middot; Dicetak: ${escapeHtml(generatedAt)}</div>
  </header>

  <table>
    <thead>
      <tr><th>Tanggal Acara</th><th>Klien</th><th>Paket</th><th>Lokasi</th><th>Status</th><th class="num">Total</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr><td colspan="5">Total (${rows.length} pesanan)</td><td class="num">${escapeHtml(formatRupiah(totalAmount))}</td></tr>
    </tfoot>
  </table>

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

      setReportOpen(false);
    } finally {
      setReportLoading(false);
    }
  }

  return (
    <div>
      <PageHeader title="Pesanan" description="Kelola semua booking masuk" />
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari klien, paket, lokasi..."
              className="pl-9"
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTERS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isOwner && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setReportOpen(true)}
            >
              <Printer className="size-4" />
              Cetak Laporan
            </Button>
          )}
        </div>

        {isOwner && (
          <Dialog open={reportOpen} onOpenChange={setReportOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Cetak Laporan Pesanan</DialogTitle>
                <DialogDescription>
                  Pilih rentang tanggal acara yang ingin dicetak.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="report-from">Dari Tanggal</Label>
                  <Input
                    id="report-from"
                    type="date"
                    value={reportFrom}
                    max={reportTo}
                    onChange={(e) => setReportFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="report-to">Sampai Tanggal</Label>
                  <Input
                    id="report-to"
                    type="date"
                    value={reportTo}
                    min={reportFrom}
                    onChange={(e) => setReportTo(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  onClick={handlePrintReport}
                  disabled={reportLoading || !reportFrom || !reportTo}
                >
                  <Printer className="size-4" />
                  {reportLoading ? "Menyiapkan..." : "Cetak"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}

        {loading ? (
          <>
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Tidak ada pesanan.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((b) => {
              const card = (
                <Card className="transition-colors hover:border-primary/50">
                  <CardContent className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {b.profiles?.full_name ?? "Klien"}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {b.packages?.name ?? "Paket"} ·{" "}
                        {formatTanggal(b.event_date)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {b.location}
                      </p>
                    </div>
                    <Badge
                      variant="secondary"
                      className={
                        BOOKING_STATUS_CLASS[b.status as BookingStatus]
                      }
                    >
                      {BOOKING_STATUS_LABEL[b.status as BookingStatus]}
                    </Badge>
                  </CardContent>
                </Card>
              );

              if (isOwner) return <div key={b.id}>{card}</div>;

              return (
                <Link
                  key={b.id}
                  href={`/admin/orders/${b.id}`}
                  className="block"
                >
                  {card}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
