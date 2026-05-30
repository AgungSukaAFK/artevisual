"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Script from "next/script";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { invokeEdgeFunction } from "@/lib/edge-functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah, INVOICE_TYPE_LABEL } from "@/lib/format";
import type { Invoice, InvoiceType } from "@/types";

type SnapResult = { transaction_status?: string };
declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks: {
          onSuccess: (r: SnapResult) => void;
          onPending: (r: SnapResult) => void;
          onError: (r: SnapResult) => void;
          onClose: () => void;
        },
      ) => void;
    };
  }
}

export default function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const invoiceId = searchParams.get("invoiceId");
  const supabase = createClient();

  const [invoice, setInvoice] = useState<
    (Invoice & { booking_id: string }) | null
  >(null);
  const [token, setToken] = useState<string | null>(null);
  const [snapReady, setSnapReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const snapUrl =
    process.env.NEXT_PUBLIC_MIDTRANS_ENV === "production"
      ? "https://app.midtrans.com/snap/snap.js"
      : "https://app.sandbox.midtrans.com/snap/snap.js";

  useEffect(() => {
    if (!invoiceId) {
      setError("Invoice tidak valid");
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function prepare() {
      const { data: inv } = await supabase
        .from("invoices")
        .select("*")
        .eq("id", invoiceId)
        .single();

      if (cancelled) return;
      if (!inv) {
        setError("Invoice tidak ditemukan");
        setLoading(false);
        return;
      }
      setInvoice(inv as Invoice & { booking_id: string });

      if (inv.status === "paid") {
        setError("Invoice ini sudah dibayar");
        setLoading(false);
        return;
      }

      try {
        const res = await invokeEdgeFunction<{ token: string }>(
          "midtrans-token",
          { invoice_id: invoiceId },
        );
        if (!cancelled) setToken(res.token);
      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Gagal memuat pembayaran");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    prepare();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId]);

  function handlePay() {
    if (!token || !snapReady || !window.snap) {
      toast.error("Sistem pembayaran belum siap");
      return;
    }
    const backToOrder = () =>
      invoice && router.replace(`/orders/${invoice.booking_id}`);

    window.snap.pay(token, {
      onSuccess: () => {
        toast.success("Pembayaran berhasil");
        backToOrder();
      },
      onPending: () => {
        toast.info("Pembayaran sedang diproses");
        backToOrder();
      },
      onError: () => toast.error("Pembayaran gagal"),
      onClose: () => toast.info("Pembayaran dibatalkan"),
    });
  }

  return (
    <>
      <Script
        src={snapUrl}
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
        onLoad={() => setSnapReady(true)}
        strategy="afterInteractive"
      />
      <div className="mx-auto max-w-lg p-6">
        {loading ? (
          <Skeleton className="h-40 w-full" />
        ) : error ? (
          <Card>
            <CardContent className="space-y-3 py-8 text-center">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" onClick={() => router.back()}>
                Kembali
              </Button>
            </CardContent>
          </Card>
        ) : invoice ? (
          <Card>
            <CardContent className="space-y-4 py-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Jenis Tagihan</span>
                <span className="font-medium">
                  {INVOICE_TYPE_LABEL[invoice.invoice_type as InvoiceType]}
                </span>
              </div>
              <div className="flex items-center justify-between border-t pt-4">
                <span className="text-muted-foreground">Total</span>
                <span className="text-2xl font-black text-primary">
                  {formatRupiah(invoice.amount)}
                </span>
              </div>
              <Button
                onClick={handlePay}
                disabled={!snapReady || !token}
                className="w-full"
              >
                {!snapReady && <Loader2 className="animate-spin" />}
                {snapReady ? "Bayar Sekarang" : "Memuat..."}
              </Button>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  );
}
