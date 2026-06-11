"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, MapPin } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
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

export default function OrdersPage() {
  const { profile } = useAuth();
  const supabase = createClient();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from("bookings")
      .select(
        "id, event_date, location, status, total_amount, packages(id, name, price, image_url)",
      )
      .eq("client_id", profile.id)
      .order("event_date", { ascending: false })
      .then(({ data }) => {
        setBookings((data as unknown as Booking[]) ?? []);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  return (
    <div>
      <PageHeader
        title="Pesanan Saya"
        description="Riwayat dan status booking kamu"
        action={
          <Button asChild size="sm">
            <Link href="/booking">
              <CalendarPlus className="size-4" />
              Booking Baru
            </Link>
          </Button>
        }
      />
      <div className="mx-auto max-w-3xl space-y-3 p-6">
        {loading ? (
          <>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </>
        ) : bookings.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Belum ada pesanan.
            </CardContent>
          </Card>
        ) : (
          bookings.map((b) => (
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
                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <MapPin className="size-3 shrink-0" />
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
                    <span className="text-sm font-bold">
                      {formatRupiah(b.total_amount ?? b.packages?.price ?? 0)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
