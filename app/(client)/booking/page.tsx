import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import BookingForm from "./booking-form";

export default function BookingPage() {
  return (
    <div>
      <PageHeader
        title="Buat Booking"
        description="Isi detail acara dan pilih lokasi pemotretan"
      />
      <Suspense
        fallback={
          <div className="mx-auto max-w-2xl space-y-4 p-6">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        }
      >
        <BookingForm />
      </Suspense>
    </div>
  );
}
