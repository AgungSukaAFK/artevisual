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
  isBefore,
  startOfDay,
} from "date-fns";
import { id as localeId } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";
import {
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
  formatTanggal,
} from "@/lib/format";
import type { Booking } from "@/types";

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export default function CalendarPage() {
  const { profile } = useAuth();
  const supabase = createClient();
  const router = useRouter();

  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selected, setSelected] = useState<Date | null>(null);

  useEffect(() => {
    if (!profile) return;
    const from = format(startOfMonth(cursor), "yyyy-MM-dd");
    const to = format(endOfMonth(cursor), "yyyy-MM-dd");
    supabase
      .from("bookings")
      .select("id, event_date, status, packages(name)")
      .eq("client_id", profile.id)
      .gte("event_date", from)
      .lte("event_date", to)
      .then(({ data }) => setBookings((data as unknown as Booking[]) ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, cursor]);

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  const bookingsByDay = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      const key = b.event_date;
      const arr = map.get(key) ?? [];
      arr.push(b);
      map.set(key, arr);
    }
    return map;
  }, [bookings]);

  const today = startOfDay(new Date());
  const selectedKey = selected ? format(selected, "yyyy-MM-dd") : null;
  const selectedBookings = selectedKey
    ? (bookingsByDay.get(selectedKey) ?? [])
    : [];

  return (
    <div>
      <PageHeader
        title="Kalender"
        description="Lihat jadwal pesananmu, pilih tanggal untuk booking"
      />
      <div className="mx-auto max-w-2xl space-y-5 p-6">
        <Card>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold capitalize">
                {format(cursor, "MMMM yyyy", { locale: localeId })}
              </h2>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCursor((c) => addMonths(c, -1))}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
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

            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const inMonth = isSameMonth(day, cursor);
                const isToday = isSameDay(day, today);
                const isSelected = selected && isSameDay(day, selected);
                const isPast = isBefore(day, today);
                const hasBooking = bookingsByDay.has(key);

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(day)}
                    className={cn(
                      "relative flex aspect-square items-center justify-center rounded-lg text-sm transition-colors",
                      !inMonth && "text-muted-foreground/40",
                      isPast && "text-muted-foreground/50",
                      isSelected
                        ? "bg-primary text-primary-foreground font-bold"
                        : isToday
                          ? "border border-primary font-bold"
                          : "hover:bg-muted",
                    )}
                  >
                    {format(day, "d")}
                    {hasBooking && !isSelected && (
                      <span className="absolute bottom-1 size-1.5 rounded-full bg-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {selected && (
          <Card>
            <CardContent className="space-y-3">
              <p className="font-semibold">{formatTanggal(selectedKey)}</p>
              {selectedBookings.length > 0 ? (
                <div className="space-y-2">
                  {selectedBookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between rounded-lg border p-3 text-sm"
                    >
                      <span>{b.packages?.name ?? "Paket"}</span>
                      <span
                        className={cn(
                          "rounded-md px-2 py-0.5 text-xs font-medium",
                          BOOKING_STATUS_CLASS[b.status],
                        )}
                      >
                        {BOOKING_STATUS_LABEL[b.status]}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Tidak ada pesanan di tanggal ini.
                </p>
              )}
              {!isBefore(selected, today) && (
                <Button
                  className="w-full"
                  onClick={() =>
                    router.push(`/booking?date=${selectedKey}`)
                  }
                >
                  Booking di Tanggal Ini
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
