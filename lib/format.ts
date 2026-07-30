import type { BookingStatus, InvoiceStatus, InvoiceType } from "@/types";

/** Format angka ke Rupiah, mis. 2500000 → "Rp 2.500.000". */
export function formatRupiah(value: number | null | undefined): string {
  const n = typeof value === "number" ? value : 0;
  return "Rp " + n.toLocaleString("id-ID");
}

/** Format tanggal ISO/date string ke "30 Mei 2026". */
export function formatTanggal(value: string | null | undefined): string {
  if (!value) return "-";
  // Kolom date-only ("YYYY-MM-DD") harus di-parse sebagai tanggal lokal, bukan
  // UTC — `new Date("YYYY-MM-DD")` dianggap UTC midnight oleh spec, sehingga
  // bisa mundur satu hari saat ditampilkan di timezone barat dari UTC.
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.exec(value);
  const d = dateOnly
    ? new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, Number(value.slice(8, 10)))
    : new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Format tanggal + jam, mis. "30 Mei 2026, 14:30". */
export function formatTanggalJam(value: string | null | undefined): string {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return (
    d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }) +
    ", " +
    d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
  );
}

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Menunggu Konfirmasi",
  confirmed: "Dikonfirmasi",
  awaiting_payment: "Menunggu Pembayaran",
  dp_paid: "DP Dibayar",
  fully_paid: "Lunas",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

/** Warna badge per status booking (kelas Tailwind). */
export const BOOKING_STATUS_CLASS: Record<BookingStatus, string> = {
  pending:
    "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  confirmed: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  awaiting_payment:
    "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  dp_paid:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  fully_paid:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  completed:
    "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
};

/** Warna titik indikator per status booking (kelas Tailwind bg solid). */
export const BOOKING_STATUS_DOT: Record<BookingStatus, string> = {
  pending: "bg-amber-500",
  confirmed: "bg-blue-500",
  awaiting_payment: "bg-orange-500",
  dp_paid: "bg-indigo-500",
  fully_paid: "bg-emerald-500",
  completed: "bg-green-500",
  cancelled: "bg-red-500",
};

export const INVOICE_TYPE_LABEL: Record<InvoiceType, string> = {
  dp: "Uang Muka (DP)",
  pelunasan: "Pelunasan",
  lembur: "Lembur / Overtime",
};

export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  unpaid: "Belum Dibayar",
  paid: "Lunas",
  cancelled: "Dibatalkan",
};

export const INVOICE_STATUS_CLASS: Record<InvoiceStatus, string> = {
  unpaid:
    "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  paid: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
};
