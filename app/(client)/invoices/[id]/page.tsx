"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Printer } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
    id: string;
    event_date: string;
    packages?: { name: string } | null;
  } | null;
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

export default function InvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const supabase = createClient();
  const [invoice, setInvoice] = useState<InvoiceRow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params.id) return;
    supabase
      .from("invoices")
      .select("*, bookings(id, event_date, packages(name))")
      .eq("id", params.id)
      .single()
      .then(({ data }) => {
        setInvoice((data as unknown as InvoiceRow) ?? null);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-lg space-y-4 p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }
  if (!invoice) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        Tagihan tidak ditemukan.{" "}
        <Link href="/invoices" className="text-primary">
          Kembali
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-5 p-6">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          /* Sembunyikan elemen non-invoice saat dicetak */
          aside, nav, header, button, .no-print, [role="navigation"], .DiscussionFAB, .discussion-fab {
            display: none !important;
          }
          /* Reset layout agar hanya mencetak invoice card */
          body, main, #__next, .flex {
            background: white !important;
            color: black !important;
            padding: 0 !important;
            margin: 0 !important;
            height: auto !important;
            overflow: visible !important;
          }
          /* Hilangkan border & bayangan card saat dicetak agar bersih */
          .print-card {
            border: none !important;
            box-shadow: none !important;
            max-width: 100% !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 20px !important;
          }
        }
      `}} />

      <Link
        href="/invoices"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground no-print"
      >
        <ChevronLeft className="size-4" /> Tagihan
      </Link>

      <Card className="print-card">
        {/* Printable Header */}
        <div className="hidden print:block mb-6 border-b pb-4">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-xl font-black tracking-tight text-primary">ARTE VISUAL</h1>
              <p className="text-[10px] text-muted-foreground mt-0.5">Dokumentasi Momen Terbaik Anda</p>
            </div>
            <div className="text-right">
              <h2 className="text-md font-bold">INVOICE DIGITAL</h2>
              <p className="text-[10px] text-muted-foreground mt-0.5">#{invoice.invoice_number?.slice(-8).toUpperCase()}</p>
            </div>
          </div>
        </div>

        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="text-base">
            {invoice.invoice_number ?? "Invoice"}
          </CardTitle>
          <Badge
            variant="secondary"
            className={INVOICE_STATUS_CLASS[invoice.status]}
          >
            {INVOICE_STATUS_LABEL[invoice.status]}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3">
          <Row
            label="Paket"
            value={invoice.bookings?.packages?.name ?? "-"}
          />
          <Row
            label="Tanggal Acara"
            value={formatTanggal(invoice.bookings?.event_date)}
          />
          <Row
            label="Jenis"
            value={INVOICE_TYPE_LABEL[invoice.invoice_type]}
          />
          {invoice.invoice_type === "dp" && invoice.dp_percentage != null && (
            <Row label="Persentase DP" value={`${invoice.dp_percentage}%`} />
          )}
          {invoice.invoice_type === "lembur" && (
            <>
              <Row
                label="Jam Lembur"
                value={`${invoice.overtime_hours ?? 0} jam`}
              />
              <Row
                label="Tarif / jam"
                value={formatRupiah(invoice.overtime_rate ?? 0)}
              />
            </>
          )}
          {invoice.notes && <Row label="Catatan" value={invoice.notes} />}
          
          <div className="flex items-center justify-between border-t pt-3">
            <span className="text-muted-foreground">Total</span>
            <span className="text-2xl font-black text-primary">
              {formatRupiah(invoice.amount)}
            </span>
          </div>

          <div className="pt-4 flex flex-col gap-2 no-print">
            <Button
              onClick={() => window.print()}
              variant="outline"
              className="w-full gap-2 border-primary/20 hover:border-primary/50 text-primary"
            >
              <Printer className="size-4" /> Cetak / Unduh PDF
            </Button>
            {invoice.status === "unpaid" && (
              <Button asChild className="w-full">
                <Link href={`/orders/payment?invoiceId=${invoice.id}`}>
                  Bayar Sekarang
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
