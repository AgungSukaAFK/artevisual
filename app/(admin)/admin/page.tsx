"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Users,
  Wallet,
  ClipboardList,
  ArrowUpRight,
  CircleDollarSign,
  Filter,
  Package,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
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

export default function AdminDashboardPage() {
  const supabase = createClient();
  const { role } = useAuth();

  const [rangeDays, setRangeDays] = useState<string>("30");
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [recent, setRecent] = useState<RecentBooking[]>([]);
  const [packagePerformance, setPackagePerformance] = useState<
    PackagePerformance[]
  >([]);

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

      const recentQuery = supabase
        .from("bookings")
        .select(
          "id, event_date, status, total_amount, packages(name), profiles(full_name)",
        )
        .order("created_at", { ascending: false })
        .limit(6);

      const [bookingsRes, clientsRes, invoicesRes, recentRes] =
        await Promise.all([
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
          recentQuery,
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
      setRecent((recentRes.data as unknown as RecentBooking[]) ?? []);
      setPackagePerformance(sortedPackages);
    }

    load();
    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeDays]);

  const completionRate =
    stats && stats.totalBookings > 0
      ? Math.round((stats.completed / stats.totalBookings) * 100)
      : 0;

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
        title={role === "owner" ? "Laporan Owner" : "Dashboard"}
        description="Ringkasan performa bisnis Arte Visual"
      />
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <div className="flex items-center justify-end">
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
                    <p className="text-xl font-black">{stats.totalBookings}</p>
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
                    <p className="text-xl font-black">{stats.overdueCount}</p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-muted-foreground">Nilai Outstanding</p>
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
              <h2 className="text-base font-bold">Performa Paket (Top 5)</h2>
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

        <div>
          <h2 className="mb-3 text-base font-bold">Pesanan Terbaru</h2>
          <div className="space-y-3">
            {recent.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-muted-foreground">
                  Belum ada pesanan.
                </CardContent>
              </Card>
            ) : (
              recent.map((b) =>
                role === "owner" ? (
                  <Card key={b.id}>
                    <CardContent className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {b.profiles?.full_name ?? "Klien"}
                        </p>
                        <p className="truncate text-sm text-muted-foreground">
                          {b.packages?.name ?? "Paket"} ·{" "}
                          {formatTanggal(b.event_date)}
                        </p>
                      </div>
                      <Badge
                        variant="secondary"
                        className={BOOKING_STATUS_CLASS[b.status]}
                      >
                        {BOOKING_STATUS_LABEL[b.status]}
                      </Badge>
                    </CardContent>
                  </Card>
                ) : (
                  <Link
                    key={b.id}
                    href={`/admin/orders/${b.id}`}
                    className="block"
                  >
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
                        </div>
                        <Badge
                          variant="secondary"
                          className={BOOKING_STATUS_CLASS[b.status]}
                        >
                          {BOOKING_STATUS_LABEL[b.status]}
                        </Badge>
                      </CardContent>
                    </Card>
                  </Link>
                ),
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
