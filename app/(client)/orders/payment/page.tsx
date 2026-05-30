import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import PaymentContent from "./payment-content";

export default function PaymentPage() {
  return (
    <div>
      <PageHeader title="Pembayaran" description="Selesaikan pembayaran via Midtrans" />
      <Suspense
        fallback={
          <div className="mx-auto max-w-lg p-6">
            <Skeleton className="h-40 w-full" />
          </div>
        }
      >
        <PaymentContent />
      </Suspense>
    </div>
  );
}
