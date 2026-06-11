"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, CalendarClock, Wallet, ArrowRight } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatRupiah,
  formatTanggal,
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
} from "@/lib/format";
import type { Booking } from "@/types";

export default function ClientHomePage() {
  const { profile } = useAuth();
  const supabase = createClient();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [unpaidCount, setUnpaidCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;

    async function load() {
      const [recent, active, unpaid] = await Promise.all([
        supabase
          .from("bookings")
          .select("id, event_date, location, status, packages(id, name, price, image_url)")
          .eq("client_id", profile!.id)
          .order("event_date", { ascending: false })
          .limit(3),
        supabase
          .from("bookings")
          .select("id", { count: "exact", head: true })
          .eq("client_id", profile!.id)
          .in("status", ["pending", "confirmed", "awaiting_payment", "dp_paid"]),
        supabase
          .from("invoices")
          .select("id, bookings!inner(client_id)", { count: "exact", head: true })
          .eq("bookings.client_id", profile!.id)
          .eq("status", "unpaid"),
      ]);

      if (cancelled) return;
      setBookings((recent.data as unknown as Booking[]) ?? []);
      setActiveCount(active.count ?? 0);
      setUnpaidCount(unpaid.count ?? 0);
      setLoading(false);
    }

    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Halo,</p>
          <h1 className="text-2xl font-black tracking-tight">
            {profile?.full_name ?? "Pengguna"}
          </h1>
        </div>
        <Button asChild>
          <Link href="/booking">
            <CalendarPlus className="size-4" />
            Buat Booking
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="flex size-11 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <CalendarClock className="size-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Pesanan Aktif</p>
              {loading ? (
                <Skeleton className="mt-1 h-7 w-10" />
              ) : (
                <p className="text-2xl font-black">{activeCount}</p>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4">
            <div className="flex size-11 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Wallet className="size-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Tagihan Belum Dibayar</p>
              {loading ? (
                <Skeleton className="mt-1 h-7 w-10" />
              ) : (
                <p className="text-2xl font-black">{unpaidCount}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold">Pesanan Terbaru</h2>
          <Link
            href="/orders"
            className="flex items-center gap-1 text-sm font-semibold text-primary"
          >
            Lihat semua <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : bookings.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Belum ada pesanan. Mulai dengan{" "}
              <Link href="/booking" className="font-semibold text-primary">
                membuat booking
              </Link>
              .
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <Link key={b.id} href={`/orders/${b.id}`} className="block">
                <Card className="transition-colors hover:border-primary/50">
                  <CardContent className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {b.packages?.name ?? "Paket"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatTanggal(b.event_date)}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {b.location}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge
                        variant="secondary"
                        className={BOOKING_STATUS_CLASS[b.status]}
                      >
                        {BOOKING_STATUS_LABEL[b.status]}
                      </Badge>
                      {b.packages?.price != null && (
                        <span className="text-sm font-bold">
                          {formatRupiah(b.packages.price)}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
