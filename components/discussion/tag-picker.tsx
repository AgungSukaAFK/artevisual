"use client";

import { useEffect, useState } from "react";
import { Tag, X } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatTanggal } from "@/lib/format";
import type { TagState } from "@/types/discussion";

type Opt = { id: string; label: string };

export function TagPicker({
  clientId,
  value,
  onChange,
}: {
  clientId: string;
  value: TagState;
  onChange: (next: TagState) => void;
}) {
  const supabase = createClient();
  const [bookings, setBookings] = useState<Opt[]>([]);
  const [invoices, setInvoices] = useState<Opt[]>([]);
  const [packages, setPackages] = useState<Opt[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [b, inv, pkg] = await Promise.all([
        supabase
          .from("bookings")
          .select("id, event_date, packages(name)")
          .eq("client_id", clientId)
          .order("event_date", { ascending: false })
          .limit(20),
        supabase
          .from("invoices")
          .select("id, amount, invoice_type, bookings!inner(client_id)")
          .eq("bookings.client_id", clientId)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("packages")
          .select("id, name")
          .eq("is_active", true)
          .order("price"),
      ]);
      if (cancelled) return;
      setBookings(
        (b.data ?? []).map((r) => {
          const row = r as unknown as {
            id: string;
            event_date: string;
            packages?: { name?: string } | null;
          };
          return {
            id: row.id,
            label: `${row.packages?.name ?? "Paket"} · ${formatTanggal(row.event_date)}`,
          };
        }),
      );
      setInvoices(
        (inv.data ?? []).map((r) => {
          const row = r as unknown as {
            id: string;
            invoice_type: string;
            amount: number;
          };
          return {
            id: row.id,
            label: `${row.invoice_type} · Rp ${Number(row.amount).toLocaleString("id-ID")}`,
          };
        }),
      );
      setPackages(
        (pkg.data ?? []).map((r) => {
          const row = r as unknown as { id: string; name: string };
          return { id: row.id, label: row.name };
        }),
      );
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  const hasTag = value.bookingId || value.invoiceId || value.packageId;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={hasTag ? "text-primary" : ""}
          title="Tautkan konteks"
        >
          <Tag className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold">Tautkan</p>
          {hasTag && (
            <button
              type="button"
              onClick={() =>
                onChange({ bookingId: null, invoiceId: null, packageId: null })
              }
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" /> Hapus
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Pesanan</p>
          <Select
            value={value.bookingId ?? ""}
            onValueChange={(v) => onChange({ ...value, bookingId: v || null })}
          >
            <SelectTrigger size="sm">
              <SelectValue placeholder="Pilih pesanan" />
            </SelectTrigger>
            <SelectContent>
              {bookings.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Tagihan</p>
          <Select
            value={value.invoiceId ?? ""}
            onValueChange={(v) => onChange({ ...value, invoiceId: v || null })}
          >
            <SelectTrigger size="sm">
              <SelectValue placeholder="Pilih tagihan" />
            </SelectTrigger>
            <SelectContent>
              {invoices.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">Paket</p>
          <Select
            value={value.packageId ?? ""}
            onValueChange={(v) => onChange({ ...value, packageId: v || null })}
          >
            <SelectTrigger size="sm">
              <SelectValue placeholder="Pilih paket" />
            </SelectTrigger>
            <SelectContent>
              {packages.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PopoverContent>
    </Popover>
  );
}
