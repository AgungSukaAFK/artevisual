"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarClock,
  Users,
  Wallet,
  ClipboardList,
  ArrowUpRight,
  CircleDollarSign,
  Filter,
  Package,
  Search,
  ChevronLeft,
  ChevronRight,
  Printer,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { BookingCalendar } from "@/components/admin/booking-calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import {
  formatRupiah,
  formatTanggal,
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
} from "@/lib/format";
import type { Booking } from "@/types";

type ReportStats = {
  totalBookings: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  pending: number;
  clients: number;
  paidRevenue: number;
  outstanding: number;
  avgOrderValue: number;
  paidInvoiceCount: number;
  unpaidInvoiceCount: number;
  overdueCount: number;
};

type PackagePerformance = {
  name: string;
  orders: number;
  estimatedRevenue: number;
};

type RecentBooking = Pick<
  Booking,
  "id" | "event_date" | "status" | "total_amount" | "packages" | "profiles"
>;

const REPORT_RANGES = [
  { value: "30", label: "30 Hari Terakhir" },
  { value: "90", label: "90 Hari Terakhir" },
  { value: "365", label: "1 Tahun Terakhir" },
  { value: "all", label: "Semua Waktu" },
] as const;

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

const ORDERS_PAGE_SIZE = 8;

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

export default function AdminDashboardPage() {
  const supabase = createClient();
  const router = useRouter();
  const { role } = useAuth();
  const isOwner = role === "owner";

  const [rangeDays, setRangeDays] = useState<string>("all");
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [packagePerformance, setPackagePerformance] = useState<
    PackagePerformance[]
  >([]);

  // Tabel pesanan (khusus admin)
  const [orders, setOrders] = useState<RecentBooking[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let isCancelled = false;

    async function load() {
      const isAllRange = rangeDays === "all";
      const days = Number(rangeDays);

      const startDate = new Date();
      startDate.setHours(0, 0, 0, 0);
      if (!isAllRange) {
        startDate.setDate(startDate.getDate() - days + 1);
      }

      const overdueDate = new Date();
      overdueDate.setHours(0, 0, 0, 0);
      overdueDate.setDate(overdueDate.getDate() - 30);

      const bookingsQuery = supabase
        .from("bookings")
        .select("id, status, total_amount, packages(name), created_at");

      const invoicesQuery = supabase
        .from("invoices")
        .select("amount, status, created_at");

      // Admin: tabel pesanan (muat semua, filter/cari/paginasi di sisi klien).
      // Analitik khusus owner.
      if (!isOwner) {
        const { data } = await supabase
          .from("bookings")
          .select(
            "id, event_date, status, total_amount, packages(name), profiles(full_name)",
          )
          .order("created_at", { ascending: false });
        if (isCancelled) return;
        setOrders((data as unknown as RecentBooking[]) ?? []);
        setOrdersLoading(false);
        return;
      }

      const [bookingsRes, clientsRes, invoicesRes] = await Promise.all([
        isAllRange
          ? bookingsQuery
          : bookingsQuery.gte("created_at", startDate.toISOString()),
        supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "client"),
        isAllRange
          ? invoicesQuery
          : invoicesQuery.gte("created_at", startDate.toISOString()),
      ]);

      if (isCancelled) return;

      const bookings = (bookingsRes.data ?? []) as unknown as Array<{
        id: string;
        status: Booking["status"];
        total_amount: number | null;
        created_at?: string;
        packages?: { name: string | null } | null;
      }>;

      const invoices = (invoicesRes.data ?? []) as Array<{
        amount: number;
        status: "paid" | "unpaid" | "cancelled";
        created_at: string;
      }>;

      const totalBookings = bookings.length;
      const confirmed = bookings.filter((b) => b.status === "confirmed").length;
      const completed = bookings.filter((b) => b.status === "completed").length;
      const cancelledCount = bookings.filter(
        (b) => b.status === "cancelled",
      ).length;
      const pending = bookings.filter((b) => b.status === "pending").length;

      const paidInvoices = invoices.filter((i) => i.status === "paid");
      const unpaidInvoices = invoices.filter((i) => i.status === "unpaid");

      const paidRevenue = paidInvoices.reduce(
        (sum, invoice) => sum + Number(invoice.amount ?? 0),
        0,
      );
      const outstanding = unpaidInvoices.reduce(
        (sum, invoice) => sum + Number(invoice.amount ?? 0),
        0,
      );
      const avgOrderValue = totalBookings > 0 ? paidRevenue / totalBookings : 0;
      const overdueCount = unpaidInvoices.filter(
        (invoice) => new Date(invoice.created_at) <= overdueDate,
      ).length;

      const packageAgg = new Map<string, PackagePerformance>();
      for (const booking of bookings) {
        const packageName = booking.packages?.name ?? "Tanpa Paket";
        const existing = packageAgg.get(packageName);
        const amount = Number(booking.total_amount ?? 0);

        if (!existing) {
          packageAgg.set(packageName, {
            name: packageName,
            orders: 1,
            estimatedRevenue: amount,
          });
          continue;
        }

        existing.orders += 1;
        existing.estimatedRevenue += amount;
      }

      const sortedPackages = Array.from(packageAgg.values())
        .sort((a, b) => b.orders - a.orders)
        .slice(0, 5);

      setStats({
        totalBookings,
        confirmed,
        completed,
        cancelled: cancelledCount,
        pending,
        clients: clientsRes.count ?? 0,
        paidRevenue,
        outstanding,
        avgOrderValue,
        paidInvoiceCount: paidInvoices.length,
        unpaidInvoiceCount: unpaidInvoices.length,
        overdueCount,
      });
      setPackagePerformance(sortedPackages);
    }

    load();
    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeDays, isOwner]);

  const filteredOrders = useMemo(() => {
    const term = query.trim().toLowerCase();
    return orders.filter((b) => {
      if (status !== "all" && b.status !== status) return false;
      if (!term) return true;
      return (
        (b.profiles?.full_name ?? "").toLowerCase().includes(term) ||
        (b.packages?.name ?? "").toLowerCase().includes(term)
      );
    });
  }, [orders, status, query]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredOrders.length / ORDERS_PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredOrders.slice(
    (currentPage - 1) * ORDERS_PAGE_SIZE,
    currentPage * ORDERS_PAGE_SIZE,
  );

  const completionRate =
    stats && stats.totalBookings > 0
      ? Math.round((stats.completed / stats.totalBookings) * 100)
      : 0;

  function handlePrint() {
    if (!stats) return;

    const periodLabel =
      REPORT_RANGES.find((r) => r.value === rangeDays)?.label ?? "";
    const generatedAt = new Date().toLocaleString("id-ID", {
      dateStyle: "long",
      timeStyle: "short",
    });

    const summaryRows: [string, string][] = [
      ["Order Masuk", String(stats.totalBookings)],
      ["Order Terkonfirmasi", String(stats.confirmed)],
      ["Order Pending", String(stats.pending)],
      ["Order Dibatalkan", String(stats.cancelled)],
      ["Order Selesai", `${stats.completed} (${completionRate}%)`],
      ["Total Klien Aktif", String(stats.clients)],
      ["Revenue Terbayar", formatRupiah(stats.paidRevenue)],
      ["Rata-rata Nilai Order", formatRupiah(Math.round(stats.avgOrderValue))],
      ["Invoice Lunas", String(stats.paidInvoiceCount)],
      ["Invoice Belum Bayar", String(stats.unpaidInvoiceCount)],
      ["Invoice Jatuh Tempo (>30 hari)", String(stats.overdueCount)],
      ["Nilai Outstanding", formatRupiah(stats.outstanding)],
    ];

    const summaryHtml = summaryRows
      .map(
        ([k, v]) =>
          `<tr><th scope="row">${escapeHtml(k)}</th><td class="num">${escapeHtml(v)}</td></tr>`,
      )
      .join("");

    const packageHtml =
      packagePerformance.length > 0
        ? packagePerformance
            .map(
              (p) =>
                `<tr><td>${escapeHtml(p.name)}</td><td class="num">${p.orders}</td><td class="num">${escapeHtml(formatRupiah(p.estimatedRevenue))}</td></tr>`,
            )
            .join("")
        : `<tr><td colspan="3" class="empty">Belum ada data paket.</td></tr>`;

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Bisnis Arte Visual</title>
<style>
  @page { size: A4; margin: 18mm; }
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
  tbody th { background: #fafafa; font-weight: 600; width: 60%; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .empty { text-align: center; color: #888; font-style: italic; }
  footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #ccc; color: #777; font-size: 10px; }
</style>
</head>
<body>
  <header>
    <h1>Laporan Bisnis — Arte Visual</h1>
    <div class="meta">Periode: <strong>${escapeHtml(periodLabel)}</strong> &middot; Dicetak: ${escapeHtml(generatedAt)}</div>
  </header>

  <h2>Ringkasan Kinerja</h2>
  <table><tbody>${summaryHtml}</tbody></table>

  <h2>Performa Paket (Top 5)</h2>
  <table>
    <thead><tr><th>Paket</th><th class="num">Order</th><th class="num">Estimasi Revenue</th></tr></thead>
    <tbody>${packageHtml}</tbody>
  </table>

  <footer>Dokumen ini dihasilkan otomatis oleh sistem Arte Visual. Angka mengikuti data pada periode terpilih.</footer>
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
    // Jaring pengaman bila event afterprint tak terpicu.
    window.setTimeout(cleanup, 60000);
  }

  const cards = [
    {
      label: "Order Masuk",
      value: stats?.totalBookings,
      icon: ClipboardList,
    },
    {
      label: "Order Selesai",
      value: stats ? `${stats.completed} (${completionRate}%)` : undefined,
      icon: ArrowUpRight,
    },
    { label: "Total Klien Aktif", value: stats?.clients, icon: Users },
    {
      label: "Revenue Paid",
      value: stats ? formatRupiah(stats.paidRevenue) : undefined,
      icon: Wallet,
    },
    {
      label: "Outstanding Invoice",
      value: stats ? formatRupiah(stats.outstanding) : undefined,
      icon: CircleDollarSign,
    },
    {
      label: "Average Order Value",
      value: stats ? formatRupiah(Math.round(stats.avgOrderValue)) : undefined,
      icon: CalendarClock,
    },
  ];

  return (
    <div>
      <PageHeader
        title={isOwner ? "Laporan Owner" : "Dashboard"}
        description={
          isOwner
            ? "Ringkasan performa bisnis Arte Visual"
            : "Pesanan terbaru yang masuk"
        }
      />
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        {isOwner && (
          <>
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={handlePrint} disabled={!stats}>
                <Printer className="size-4" />
                Cetak Laporan
              </Button>
              <Select value={rangeDays} onValueChange={setRangeDays}>
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="Pilih rentang laporan" />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_RANGES.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {cards.map((c) => (
                <Card key={c.label}>
                  <CardContent className="space-y-2">
                    <div className="flex size-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <c.icon className="size-4" />
                    </div>
                    <p className="text-xs text-muted-foreground">{c.label}</p>
                    {c.value === undefined ? (
                      <Skeleton className="h-6 w-16" />
                    ) : (
                      <p className="text-xl font-black">{c.value}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Filter className="size-4 text-muted-foreground" />
                    <h2 className="text-base font-bold">Funnel Penjualan</h2>
                  </div>
                  {!stats ? (
                    <Skeleton className="h-24 w-full" />
                  ) : (
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">Masuk</p>
                        <p className="text-xl font-black">
                          {stats.totalBookings}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">Terkonfirmasi</p>
                        <p className="text-xl font-black">{stats.confirmed}</p>
                      </div>
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">Pending</p>
                        <p className="text-xl font-black">{stats.pending}</p>
                      </div>
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">Dibatalkan</p>
                        <p className="text-xl font-black">{stats.cancelled}</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-2">
                    <CircleDollarSign className="size-4 text-muted-foreground" />
                    <h2 className="text-base font-bold">Cashflow & Piutang</h2>
                  </div>
                  {!stats ? (
                    <Skeleton className="h-24 w-full" />
                  ) : (
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">Invoice Paid</p>
                        <p className="text-xl font-black">
                          {stats.paidInvoiceCount}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">Invoice Unpaid</p>
                        <p className="text-xl font-black">
                          {stats.unpaidInvoiceCount}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">Unpaid 30+ Hari</p>
                        <p className="text-xl font-black">
                          {stats.overdueCount}
                        </p>
                      </div>
                      <div className="rounded-xl border p-3">
                        <p className="text-muted-foreground">
                          Nilai Outstanding
                        </p>
                        <p className="text-lg font-black">
                          {formatRupiah(stats.outstanding)}
                        </p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                  <Package className="size-4 text-muted-foreground" />
                  <h2 className="text-base font-bold">
                    Performa Paket (Top 5)
                  </h2>
                </div>

                {packagePerformance.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Belum ada data paket di periode ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {packagePerformance.map((p) => (
                      <div
                        key={p.name}
                        className="flex items-center justify-between rounded-xl border p-3"
                      >
                        <div>
                          <p className="font-semibold">{p.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {p.orders} order
                          </p>
                        </div>
                        <p className="text-sm font-bold">
                          {formatRupiah(p.estimatedRevenue)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}

        {!isOwner && <BookingCalendar />}

        {!isOwner && (
          <div>
            <h2 className="mb-3 text-base font-bold">Pesanan Terbaru</h2>

            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Cari klien atau paket..."
                    className="pl-9"
                  />
                </div>
                <Select
                  value={status}
                  onValueChange={(v) => {
                    setStatus(v);
                    setPage(1);
                  }}
                >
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
              </div>

              <Card>
                <CardContent className="p-0">
                  {ordersLoading ? (
                    <div className="space-y-2 p-4">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ) : filteredOrders.length === 0 ? (
                    <p className="py-12 text-center text-sm text-muted-foreground">
                      Tidak ada pesanan.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-left text-xs text-muted-foreground">
                            <th className="px-4 py-3 font-medium">Klien</th>
                            <th className="px-4 py-3 font-medium">Paket</th>
                            <th className="whitespace-nowrap px-4 py-3 font-medium">
                              Tanggal Acara
                            </th>
                            <th className="px-4 py-3 font-medium">Total</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pageItems.map((b) => (
                            <tr
                              key={b.id}
                              onClick={() =>
                                router.push(`/admin/orders/${b.id}`)
                              }
                              className="cursor-pointer border-b transition-colors last:border-0 hover:bg-accent/50"
                            >
                              <td className="px-4 py-3 font-medium">
                                {b.profiles?.full_name ?? "Klien"}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {b.packages?.name ?? "Paket"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                                {formatTanggal(b.event_date)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {formatRupiah(Number(b.total_amount ?? 0))}
                              </td>
                              <td className="px-4 py-3">
                                <Badge
                                  variant="secondary"
                                  className={BOOKING_STATUS_CLASS[b.status]}
                                >
                                  {BOOKING_STATUS_LABEL[b.status]}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {!ordersLoading && filteredOrders.length > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    {(currentPage - 1) * ORDERS_PAGE_SIZE + 1}–
                    {Math.min(
                      currentPage * ORDERS_PAGE_SIZE,
                      filteredOrders.length,
                    )}{" "}
                    dari {filteredOrders.length}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="size-4" />
                      Sebelumnya
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {currentPage}/{totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                    >
                      Berikutnya
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
