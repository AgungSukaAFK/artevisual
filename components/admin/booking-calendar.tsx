"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  format,
  isSameMonth,
  isSameDay,
  startOfDay,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
  BOOKING_STATUS_DOT,
  formatTanggal,
} from "@/lib/format";
import type { BookingStatus } from "@/types";

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

// Status yang ditampilkan di legenda (urutan alur bisnis).
const LEGEND_STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "awaiting_payment",
  "dp_paid",
  "fully_paid",
  "completed",
  "cancelled",
];

type CalBooking = {
  id: string;
  event_date: string;
  event_time: string | null;
  status: BookingStatus;
  packages: { name: string | null } | null;
  profiles: { full_name: string | null } | null;
};

export function BookingCalendar() {
  const supabase = createClient();
  const router = useRouter();

  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [bookings, setBookings] = useState<CalBooking[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<Date | null>(null);

  const monthKey = format(cursor, "yyyy-MM");
  const loading = loadedKey !== monthKey;

  useEffect(() => {
    let cancelled = false;
    const from = format(startOfMonth(cursor), "yyyy-MM-dd");
    const to = format(endOfMonth(cursor), "yyyy-MM-dd");
    supabase
      .from("bookings")
      .select(
        "id, event_date, event_time, status, packages(name), profiles(full_name)",
      )
      .gte("event_date", from)
      .lte("event_date", to)
      .order("event_time", { ascending: true })
      .then(({ data }) => {
        if (cancelled) return;
        setBookings((data as unknown as CalBooking[]) ?? []);
        setLoadedKey(format(cursor, "yyyy-MM"));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cursor]);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  const bookingsByDay = useMemo(() => {
    const map = new Map<string, CalBooking[]>();
    for (const b of bookings) {
      const arr = map.get(b.event_date) ?? [];
      arr.push(b);
      map.set(b.event_date, arr);
    }
    return map;
  }, [bookings]);

  const today = startOfDay(new Date());
  const selectedKey = selected ? format(selected, "yyyy-MM-dd") : null;
  const selectedBookings = selectedKey
    ? (bookingsByDay.get(selectedKey) ?? [])
    : [];

  return (
    <div className="space-y-4 md:max-w-xl">
      <Card>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="size-4 text-muted-foreground" />
              <h2 className="text-base font-bold capitalize">
                {format(cursor, "MMMM yyyy", { locale: localeId })}
              </h2>
              <Badge variant="secondary" className="font-semibold">
                {bookings.length} acara
              </Badge>
            </div>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setCursor(startOfMonth(new Date()));
                  setSelected(null);
                }}
              >
                Hari Ini
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Bulan sebelumnya"
                onClick={() => setCursor((c) => addMonths(c, -1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Bulan berikutnya"
                onClick={() => setCursor((c) => addMonths(c, 1))}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted-foreground">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div
            className={cn(
              "grid grid-cols-7 gap-1 transition-opacity",
              loading && "opacity-50",
            )}
          >
            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const inMonth = isSameMonth(day, cursor);
              const isToday = isSameDay(day, today);
              const isSelected = selected && isSameDay(day, selected);
              const dayBookings = bookingsByDay.get(key) ?? [];
              const count = dayBookings.length;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(day)}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center gap-1 rounded-lg text-sm transition-colors",
                    !inMonth && "text-muted-foreground/40",
                    isSelected
                      ? "bg-primary font-bold text-primary-foreground"
                      : isToday
                        ? "border border-primary font-bold"
                        : count > 0
                          ? "bg-muted/60 hover:bg-muted"
                          : "hover:bg-muted",
                  )}
                >
                  <span>{format(day, "d")}</span>
                  {count > 0 && (
                    <span className="flex items-center gap-0.5">
                      {dayBookings.slice(0, 3).map((b) => (
                        <span
                          key={b.id}
                          className={cn(
                            "size-1.5 rounded-full",
                            isSelected
                              ? "bg-primary-foreground"
                              : BOOKING_STATUS_DOT[b.status],
                          )}
                        />
                      ))}
                      {count > 3 && (
                        <span
                          className={cn(
                            "text-[9px] font-bold leading-none",
                            isSelected
                              ? "text-primary-foreground"
                              : "text-muted-foreground",
                          )}
                        >
                          +{count - 3}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1 border-t pt-3 text-[11px] text-muted-foreground">
            {LEGEND_STATUSES.map((s) => (
              <span key={s} className="flex items-center gap-1">
                <span
                  className={cn("size-2 rounded-full", BOOKING_STATUS_DOT[s])}
                />
                {BOOKING_STATUS_LABEL[s]}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {selected && (
        <Card>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{formatTanggal(selectedKey)}</p>
              <Badge variant="secondary">{selectedBookings.length} acara</Badge>
            </div>
            {selectedBookings.length > 0 ? (
              <div className="space-y-2">
                {selectedBookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => router.push(`/admin/orders/${b.id}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left text-sm transition-colors hover:border-primary/50 hover:bg-accent/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {b.profiles?.full_name ?? "Klien"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {b.packages?.name ?? "Paket"}
                        {b.event_time ? ` · ${b.event_time.slice(0, 5)}` : ""}
                      </p>
                    </div>
                    <Badge
                      variant="secondary"
                      className={BOOKING_STATUS_CLASS[b.status]}
                    >
                      {BOOKING_STATUS_LABEL[b.status]}
                    </Badge>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Tidak ada pesanan di tanggal ini.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
