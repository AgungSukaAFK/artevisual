"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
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
import {
  formatTanggal,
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

export default function AdminBookingsPage() {
  const supabase = createClient();
  const { role } = useAuth();
  const isOwner = role === "owner";
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");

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
        </div>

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
