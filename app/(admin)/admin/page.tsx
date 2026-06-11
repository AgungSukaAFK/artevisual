"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Users, Wallet, ClipboardList } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import {
  formatRupiah,
  formatTanggal,
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
} from "@/lib/format";
import type { Booking } from "@/types";

type Stats = {
  totalBookings: number;
  pending: number;
  clients: number;
  revenue: number;
};

export default function AdminDashboardPage() {
  const supabase = createClient();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<Booking[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const startMonth = new Date();
      startMonth.setDate(1);
      startMonth.setHours(0, 0, 0, 0);

      const [total, pending, clients, paidInvoices, recentB] =
        await Promise.all([
          supabase
            .from("bookings")
            .select("id", { count: "exact", head: true }),
          supabase
            .from("bookings")
            .select("id", { count: "exact", head: true })
            .eq("status", "pending"),
          supabase
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .eq("role", "client"),
          supabase
            .from("invoices")
            .select("amount, created_at")
            .eq("status", "paid")
            .gte("created_at", startMonth.toISOString()),
          supabase
            .from("bookings")
            .select(
              "id, event_date, location, status, total_amount, packages(name), profiles(full_name)",
            )
            .order("created_at", { ascending: false })
            .limit(6),
        ]);

      if (cancelled) return;
      const revenue = (paidInvoices.data ?? []).reduce(
        (sum, r) => sum + Number((r as { amount: number }).amount),
        0,
      );
      setStats({
        totalBookings: total.count ?? 0,
        pending: pending.count ?? 0,
        clients: clients.count ?? 0,
        revenue,
      });
      setRecent((recentB.data as unknown as Booking[]) ?? []);
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cards = [
    {
      label: "Total Pesanan",
      value: stats?.totalBookings,
      icon: ClipboardList,
    },
    { label: "Menunggu Konfirmasi", value: stats?.pending, icon: CalendarClock },
    { label: "Total Klien", value: stats?.clients, icon: Users },
    {
      label: "Pendapatan Bulan Ini",
      value: stats ? formatRupiah(stats.revenue) : undefined,
      icon: Wallet,
    },
  ];

  return (
    <div>
      <PageHeader title="Dashboard" description="Ringkasan operasional Arte Visual" />
      <div className="mx-auto max-w-5xl space-y-6 p-6">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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
              recent.map((b) => (
                <Link key={b.id} href={`/admin/orders/${b.id}`} className="block">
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
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
