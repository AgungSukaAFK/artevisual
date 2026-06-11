"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import {
  formatRupiah,
  formatTanggal,
  INVOICE_TYPE_LABEL,
  INVOICE_STATUS_LABEL,
  INVOICE_STATUS_CLASS,
} from "@/lib/format";
import type { Invoice } from "@/types";

type InvoiceRow = Invoice & {
  bookings?: {
    event_date: string;
    client_id: string;
    packages?: { name: string } | null;
  } | null;
};

export default function InvoicesPage() {
  const { profile } = useAuth();
  const supabase = createClient();
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from("invoices")
      .select(
        "*, bookings!inner(client_id, event_date, packages(name))",
      )
      .eq("bookings.client_id", profile.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setInvoices((data as unknown as InvoiceRow[]) ?? []);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  return (
    <div>
      <PageHeader title="Tagihan" description="Semua invoice pesananmu" />
      <div className="mx-auto max-w-3xl space-y-3 p-6">
        {loading ? (
          <>
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </>
        ) : invoices.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Belum ada tagihan.
            </CardContent>
          </Card>
        ) : (
          invoices.map((inv) => (
            <Link key={inv.id} href={`/invoices/${inv.id}`} className="block">
              <Card className="transition-colors hover:border-primary/50">
                <CardContent className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {inv.bookings?.packages?.name ?? "Paket"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {INVOICE_TYPE_LABEL[inv.invoice_type]} ·{" "}
                      {formatTanggal(inv.bookings?.event_date)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="text-base font-black">
                      {formatRupiah(inv.amount)}
                    </span>
                    <Badge
                      variant="secondary"
                      className={INVOICE_STATUS_CLASS[inv.status]}
                    >
                      {INVOICE_STATUS_LABEL[inv.status]}
                    </Badge>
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
