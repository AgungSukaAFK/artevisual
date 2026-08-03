"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ChevronLeft,
  Calendar,
  MapPin,
  Phone,
  Plus,
  Loader2,
  Mail,
  FolderOpen,
  Clock,
  ExternalLink,
  Video,
  Users,
  Trash2,
  Edit,
  Coins,
  CalendarDays,
  CheckCircle2,
  XCircle,
  CloudUpload,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatRupiah,
  formatTanggal,
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
  INVOICE_TYPE_LABEL,
  INVOICE_STATUS_LABEL,
  INVOICE_STATUS_CLASS,
} from "@/lib/format";
import type { Booking, Invoice, InvoiceType, BookingStatus, DriveRecord, MeetingRecord, Payment } from "@/types";

const STATUS_ACTIONS: { to: BookingStatus; label: string; variant?: "default" | "outline" | "destructive" }[] =
  [
    { to: "confirmed", label: "Konfirmasi" },
    { to: "completed", label: "Tandai Selesai", variant: "outline" },
    { to: "cancelled", label: "Batalkan", variant: "destructive" },
  ];

const MEETING_STATUS_CLASS: Record<string, string> = {
  requested: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
  confirmed: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300",
  done: "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-900 dark:text-slate-300",
};

const MEETING_STATUS_LABEL: Record<string, string> = {
  requested: "Request Masuk",
  confirmed: "Terjadwal",
  cancelled: "Dibatalkan",
  done: "Selesai",
};

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const supabase = createClient();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [drive, setDrive] = useState<DriveRecord | null>(null);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [dateCapacityFull, setDateCapacityFull] = useState(false);

  // Modals & form state
  const [dialogOpen, setDialogOpen] = useState(false);

  const [showDriveForm, setShowDriveForm] = useState(false);
  const [driveEditMode, setDriveEditMode] = useState(false);
  const [savingDrive, setSavingDrive] = useState(false);
  const [driveForm, setDriveForm] = useState({
    drive_name: "",
    photo_count: "",
    video_count: "",
    file_size: "",
    drive_url: "",
  });

  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [savingMeeting, setSavingMeeting] = useState(false);
  const [updatingMeetingId, setUpdatingMeetingId] = useState<string | null>(null);
  const [meetingForm, setMeetingForm] = useState({
    meeting_type: "online" as "online" | "offline",
    scheduled_at: "",
    admin_notes: "",
  });

  const load = useCallback(async () => {
    const [b, inv, pay, dr, mt] = await Promise.all([
      supabase
        .from("bookings")
        .select("*, packages(name, price), profiles(full_name, email, phone_number)")
        .eq("id", params.id)
        .single(),
      supabase
        .from("invoices")
        .select("*")
        .eq("booking_id", params.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("payments")
        .select("*")
        .eq("booking_id", params.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("booking_drives")
        .select("*")
        .eq("booking_id", params.id)
        .maybeSingle(),
      supabase
        .from("meetings")
        .select("*")
        .eq("booking_id", params.id)
        .order("created_at", { ascending: false }),
    ]);

    setBooking((b.data as unknown as Booking) ?? null);
    setInvoices((inv.data as Invoice[]) ?? []);
    setPayments((pay.data as Payment[]) ?? []);

    const driveData = dr.data as DriveRecord | null;
    setDrive(driveData);
    if (driveData) {
      setDriveForm({
        drive_name: driveData.drive_name,
        photo_count: String(driveData.photo_count),
        video_count: String(driveData.video_count),
        file_size: driveData.file_size ?? "",
        drive_url: driveData.drive_url,
      });
    }

    setMeetings((mt.data as MeetingRecord[]) ?? []);
    setLoading(false);
  }, [params.id, supabase]);

  useEffect(() => {
    if (params.id) load();
  }, [params.id, load]);

  useEffect(() => {
    if (!booking || booking.status !== "pending") {
      setDateCapacityFull(false);
      return;
    }
    supabase
      .rpc("confirmed_bookings_count", {
        p_date: booking.event_date,
        p_exclude_id: booking.id,
      })
      .then(({ data }) => setDateCapacityFull((data ?? 0) >= 3));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking?.id, booking?.status, booking?.event_date]);

  async function updateStatus(to: BookingStatus) {
    if (!booking) return;

    if (to === "confirmed" && dateCapacityFull) {
      toast.error(
        "Tidak dapat mengonfirmasi: tanggal ini sudah punya 3 pesanan lain yang dikonfirmasi.",
      );
      return;
    }

    if (to === "completed") {
      const hasUnpaid = invoices.some((inv) => inv.status !== "paid");
      if (hasUnpaid) {
        toast.error("Belum Bisa Close Order: Masih ada invoice yang belum dibayar.");
        return;
      }
    }

    const confirmLabel =
      to === "confirmed" ? "menerima" : to === "cancelled" ? "membatalkan" : "menutup";
    if (!confirm(`Apakah Anda yakin ingin ${confirmLabel} pesanan ini?`)) {
      return;
    }

    setUpdatingStatus(true);
    const payload: Record<string, any> = { status: to };
    if (to === "completed") {
      payload.closed_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("bookings")
      .update(payload)
      .eq("id", booking.id);
    
    setUpdatingStatus(false);
    if (error) {
      toast.error("Gagal mengubah status: " + error.message);
      return;
    }
    toast.success("Status diperbarui");
    load();
  }

  async function handleSaveDrive() {
    if (!driveForm.drive_name.trim() || !driveForm.drive_url.trim()) {
      toast.error("Nama drive dan URL wajib diisi.");
      return;
    }

    setSavingDrive(true);
    const payload = {
      booking_id: params.id,
      drive_name: driveForm.drive_name.trim(),
      photo_count: Number(driveForm.photo_count) || 0,
      video_count: Number(driveForm.video_count) || 0,
      file_size: driveForm.file_size.trim() || null,
      drive_url: driveForm.drive_url.trim(),
      updated_at: new Date().toISOString(),
    };

    let error;
    if (drive) {
      ({ error } = await supabase
        .from("booking_drives")
        .update(payload)
        .eq("id", drive.id));
    } else {
      ({ error } = await supabase
        .from("booking_drives")
        .insert(payload));
    }

    setSavingDrive(false);

    if (error) {
      toast.error("Gagal menyimpan drive: " + error.message);
    } else {
      toast.success(drive ? "Drive berhasil diperbarui." : "Drive berhasil ditambahkan.");
      setDriveEditMode(false);
      setShowDriveForm(false);
      load();
    }
  }

  async function handleDeleteDrive() {
    if (!drive) return;
    if (!confirm("Yakin ingin menghapus link drive ini?")) return;

    const { error } = await supabase
      .from("booking_drives")
      .delete()
      .eq("id", drive.id);

    if (error) {
      toast.error("Gagal menghapus drive: " + error.message);
    } else {
      toast.success("Drive berhasil dihapus.");
      setDrive(null);
      setDriveForm({ drive_name: "", photo_count: "", video_count: "", file_size: "", drive_url: "" });
      setDriveEditMode(false);
      load();
    }
  }

  async function handleCreateMeeting() {
    if (!meetingForm.scheduled_at.trim()) {
      toast.error("Jadwal meeting wajib diisi.");
      return;
    }

    setSavingMeeting(true);
    const { error } = await supabase
      .from("meetings")
      .insert({
        booking_id: params.id,
        meeting_type: meetingForm.meeting_type,
        status: "confirmed",
        scheduled_at: meetingForm.scheduled_at.trim(),
        admin_notes: meetingForm.admin_notes.trim() || null,
        created_by: "admin",
      });

    setSavingMeeting(false);

    if (error) {
      toast.error("Gagal menjadwalkan meeting: " + error.message);
    } else {
      toast.success("Meeting berhasil dijadwalkan.");
      setMeetingForm({ meeting_type: "online", scheduled_at: "", admin_notes: "" });
      setShowMeetingForm(false);
      load();
    }
  }

  async function handleUpdateMeetingStatus(meetingId: string, newStatus: "done" | "cancelled") {
    const label = newStatus === "done" ? "menyelesaikan" : "membatalkan";
    if (!confirm(`Yakin ingin ${label} meeting ini?`)) return;

    setUpdatingMeetingId(meetingId);
    const { error } = await supabase
      .from("meetings")
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq("id", meetingId);
    setUpdatingMeetingId(null);

    if (error) {
      toast.error("Gagal memperbarui status meeting: " + error.message);
    } else {
      toast.success("Status meeting diperbarui.");
      load();
    }
  }

  async function handleConfirmMeeting(meetingId: string) {
    setUpdatingMeetingId(meetingId);
    const { error } = await supabase
      .from("meetings")
      .update({ status: "confirmed", updated_at: new Date().toISOString() })
      .eq("id", meetingId);
    setUpdatingMeetingId(null);

    if (error) {
      toast.error("Gagal mengonfirmasi meeting: " + error.message);
    } else {
      toast.success("Meeting dikonfirmasi.");
      load();
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        Pesanan tidak ditemukan.{" "}
        <Link href="/admin/bookings" className="text-primary hover:underline font-medium">
          Kembali
        </Link>
      </div>
    );
  }

  const isPending = booking.status === "pending";
  const hasUnpaidInvoices = invoices.some((inv) => inv.status !== "paid");
  const isCloseable = ["dp_paid", "fully_paid"].includes(booking.status);
  const canManageDrive = ["dp_paid", "fully_paid", "completed"].includes(booking.status);
  const canManageMeeting = ["dp_paid", "fully_paid", "completed"].includes(booking.status);
  const instagramAccounts = Array.isArray(booking.instagram_accounts)
    ? booking.instagram_accounts
    : [];

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <Link
        href="/admin/bookings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronLeft className="size-4" /> Daftar Pesanan
      </Link>

      {/* Info Klien */}
      <Card className="overflow-hidden border-border/80 shadow-sm">
        <CardHeader className="bg-muted/30 pb-4 border-b">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardDescription className="text-xs uppercase font-bold tracking-wider text-muted-foreground">Informasi Klien</CardDescription>
              <CardTitle className="text-xl font-bold mt-1">
                {booking.profiles?.full_name ?? "Klien Tanpa Nama"}
              </CardTitle>
              <div className="flex flex-col gap-1 mt-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="size-3.5" /> {booking.profiles?.email || "-"}
                </span>
                {booking.phone_number && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5" /> {booking.phone_number}
                    {booking.is_whatsapp && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400 px-1.5 py-0.5 rounded font-semibold">WA</span>
                    )}
                  </span>
                )}
                {instagramAccounts.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-bold uppercase tracking-wider text-muted-foreground">IG</span> {instagramAccounts.map(a => "@" + a).join(", ")}
                  </span>
                )}
              </div>
            </div>
            <Badge
              variant="secondary"
              className={`${BOOKING_STATUS_CLASS[booking.status]} uppercase tracking-wider text-[10px] font-bold px-2.5 py-1`}
            >
              {BOOKING_STATUS_LABEL[booking.status]}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Detail Paket</p>
              <div className="flex items-center gap-2">
                <Calendar className="size-4 text-muted-foreground" />
                <span className="font-semibold">{booking.packages?.name ?? "Paket Jasa"}</span>
              </div>
              <p className="font-black text-lg text-primary">
                {formatRupiah(booking.total_amount ?? booking.packages?.price ?? 0)}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Waktu Acara</p>
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-muted-foreground" />
                <span>
                  {formatTanggal(booking.event_date)}
                  {booking.event_time && ` · ${booking.event_time.slice(0, 5)} WIB`}
                  {booking.end_time && ` - ${booking.end_time.slice(0, 5)} WIB`}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t pt-3">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Lokasi Pemotretan</p>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div className="flex-1">
                <p className="font-medium">{booking.location}</p>
                {booking.latitude != null && booking.longitude != null && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${booking.latitude},${booking.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary font-semibold hover:underline mt-1"
                  >
                    Buka di Google Maps <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {booking.notes && (
            <div className="space-y-1.5 border-t pt-3">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Catatan Klien</p>
              <p className="italic text-muted-foreground">"{booking.notes}"</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action Status */}
      <Card className="border-border/80 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold">Kelola Status Pesanan</CardTitle>
          <CardDescription>Ubah status operasional untuk booking ini</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 pt-0">
          {isPending ? (
            <div className="flex flex-col gap-2 w-full">
              <div className="flex gap-2 w-full">
                <Button
                  variant="destructive"
                  className="flex-1 font-semibold"
                  disabled={updatingStatus}
                  onClick={() => updateStatus("cancelled")}
                >
                  {updatingStatus && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Tolak Pesanan
                </Button>
                <Button
                  className="flex-1 font-semibold bg-primary hover:bg-primary/95 text-primary-foreground"
                  disabled={updatingStatus || dateCapacityFull}
                  onClick={() => updateStatus("confirmed")}
                >
                  {updatingStatus && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Konfirmasi Pesanan
                </Button>
              </div>
              {dateCapacityFull && (
                <p className="text-xs font-medium text-destructive">
                  Tanggal ini sudah punya 3 pesanan lain yang dikonfirmasi. Tolak pesanan ini atau minta klien memilih tanggal lain.
                </p>
              )}
            </div>
          ) : isCloseable ? (
            <Button
              className="w-full font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={updatingStatus || hasUnpaidInvoices}
              onClick={() => updateStatus("completed")}
            >
              {updatingStatus && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {hasUnpaidInvoices ? "Lunasi Semua Invoice Dulu" : "Tandai Selesai (Close Order)"}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground italic">
              Status saat ini: {BOOKING_STATUS_LABEL[booking.status]}. Tidak ada tindakan status lebih lanjut.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Tagihan / Invoices */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Daftar Tagihan</h2>
          <Button size="sm" onClick={() => setDialogOpen(true)} className="font-semibold shadow-sm">
            <Plus className="size-4 mr-1" /> Buat Invoice
          </Button>
        </div>
        {invoices.length === 0 ? (
          <Card className="border-dashed border-2">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Belum ada invoice diterbitkan untuk pesanan ini.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {invoices.map((inv) => (
              <Card key={inv.id} className="border-border/80 shadow-sm hover:border-border transition-colors">
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div className="space-y-1">
                    <p className="font-bold text-sm">
                      {INVOICE_TYPE_LABEL[inv.invoice_type]}
                      {inv.invoice_number && <span className="text-xs text-muted-foreground font-normal ml-1.5">#{inv.invoice_number}</span>}
                    </p>
                    <p className="text-xl font-black text-primary">
                      {formatRupiah(inv.amount)}
                    </p>
                    {inv.invoice_type === "lembur" && (
                      <p className="text-xs text-muted-foreground">
                        {inv.overtime_hours} jam × {formatRupiah(inv.overtime_rate ?? 0)}/jam
                        {inv.notes && <span className="block mt-0.5 italic">Catatan: {inv.notes}</span>}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge
                      variant="secondary"
                      className={`${INVOICE_STATUS_CLASS[inv.status]} uppercase font-bold text-[9px] tracking-wider px-2 py-0.5`}
                    >
                      {INVOICE_STATUS_LABEL[inv.status]}
                    </Badge>
                    {inv.status === "unpaid" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10 h-7 px-2 font-semibold"
                        onClick={async () => {
                          if (!confirm("Apakah Anda yakin ingin membatalkan invoice ini?")) return;
                          const { error } = await supabase
                            .from("invoices")
                            .update({ status: "cancelled" })
                            .eq("id", inv.id);
                          if (error) toast.error(error.message);
                          else {
                            toast.success("Invoice dibatalkan");
                            load();
                          }
                        }}
                      >
                        Batalkan
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Link Google Drive Hasil */}
      {canManageDrive && (
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-3 border-b flex-row justify-between items-center gap-3">
            <div>
              <CardTitle className="text-base font-bold">Link Drive Hasil</CardTitle>
              <CardDescription>Akses Google Drive hasil dokumentasi foto & video</CardDescription>
            </div>
            {drive && !driveEditMode && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDriveEditMode(true)}
                  className="h-8 px-3 text-xs font-semibold"
                >
                  Edit
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDeleteDrive}
                  className="h-8 px-3 text-xs font-semibold"
                >
                  Hapus
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="pt-4">
            {drive && !driveEditMode ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg text-primary">
                    <FolderOpen className="size-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{drive.drive_name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Google Drive</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-muted/40 rounded-xl p-3 border text-center">
                    <span className="block text-lg font-black">{drive.photo_count}</span>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Foto</span>
                  </div>
                  <div className="bg-muted/40 rounded-xl p-3 border text-center">
                    <span className="block text-lg font-black">{drive.video_count}</span>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Video</span>
                  </div>
                  <div className="bg-muted/40 rounded-xl p-3 border text-center flex flex-col justify-center">
                    <span className="block text-sm font-bold truncate">{drive.file_size || "-"}</span>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">Ukuran</span>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="rounded-lg bg-muted/40 border p-3 text-xs text-muted-foreground select-all break-all font-mono">
                    {drive.drive_url}
                  </div>
                  <Button asChild className="w-full font-semibold text-xs h-9 bg-primary" size="sm">
                    <a href={drive.drive_url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5">
                      Buka Google Drive <ExternalLink className="size-3.5" />
                    </a>
                  </Button>
                </div>
              </div>
            ) : driveEditMode || (!drive && showDriveForm) ? (
              <div className="space-y-4">
                <div className="grid gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="drive_name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Nama Drive *</Label>
                    <Input
                      id="drive_name"
                      value={driveForm.drive_name}
                      onChange={(e) => setDriveForm((f) => ({ ...f, drive_name: e.target.value }))}
                      placeholder="Contoh: Pernikahan Budi & Ani"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="photo_count" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Jml Foto</Label>
                      <Input
                        id="photo_count"
                        type="number"
                        value={driveForm.photo_count}
                        onChange={(e) => setDriveForm((f) => ({ ...f, photo_count: e.target.value }))}
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="video_count" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Jml Video</Label>
                      <Input
                        id="video_count"
                        type="number"
                        value={driveForm.video_count}
                        onChange={(e) => setDriveForm((f) => ({ ...f, video_count: e.target.value }))}
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="file_size" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ukuran</Label>
                      <Input
                        id="file_size"
                        value={driveForm.file_size}
                        onChange={(e) => setDriveForm((f) => ({ ...f, file_size: e.target.value }))}
                        placeholder="Misal: 2.3 GB"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="drive_url" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">URL Google Drive *</Label>
                    <Input
                      id="drive_url"
                      type="url"
                      value={driveForm.drive_url}
                      onChange={(e) => setDriveForm((f) => ({ ...f, drive_url: e.target.value }))}
                      placeholder="https://drive.google.com/..."
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 font-semibold text-xs h-9"
                    onClick={() => {
                      setDriveEditMode(false);
                      setShowDriveForm(false);
                    }}
                    disabled={savingDrive}
                  >
                    Batal
                  </Button>
                  <Button
                    className="flex-1 font-semibold text-xs h-9 bg-primary"
                    onClick={handleSaveDrive}
                    disabled={savingDrive}
                  >
                    {savingDrive && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                    Simpan Drive
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-2">
                <Button
                  variant="outline"
                  onClick={() => setShowDriveForm(true)}
                  className="w-full font-semibold border-dashed text-muted-foreground hover:text-foreground hover:bg-muted/30"
                >
                  <CloudUpload className="size-4 mr-1.5" /> Tambah Link Drive Hasil
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Meetings */}
      {canManageMeeting && (
        <Card className="border-border/80 shadow-sm">
          <CardHeader className="pb-3 border-b flex-row justify-between items-center gap-3">
            <div>
              <CardTitle className="text-base font-bold">Jadwal Pertemuan (Meetings)</CardTitle>
              <CardDescription>Konsultasi pra-acara atau koordinasi luring/daring</CardDescription>
            </div>
            {!showMeetingForm && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowMeetingForm(true)}
                className="h-8 px-3 text-xs font-semibold"
              >
                <Plus className="size-3.5 mr-1" /> Baru
              </Button>
            )}
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            {showMeetingForm ? (
              <div className="space-y-4 bg-muted/20 p-4 rounded-xl border">
                <div className="grid gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Tipe Meeting</Label>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant={meetingForm.meeting_type === "online" ? "default" : "outline"}
                        onClick={() => setMeetingForm((f) => ({ ...f, meeting_type: "online" }))}
                        className="flex-1 font-semibold text-xs h-8"
                      >
                        <Video className="size-3.5 mr-1" /> Online
                      </Button>
                      <Button
                        type="button"
                        variant={meetingForm.meeting_type === "offline" ? "default" : "outline"}
                        onClick={() => setMeetingForm((f) => ({ ...f, meeting_type: "offline" }))}
                        className="flex-1 font-semibold text-xs h-8"
                      >
                        <Users className="size-3.5 mr-1" /> Offline
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="scheduled_at" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Jadwal Pertemuan *</Label>
                    <Input
                      id="scheduled_at"
                      value={meetingForm.scheduled_at}
                      onChange={(e) => setMeetingForm((f) => ({ ...f, scheduled_at: e.target.value }))}
                      placeholder="Contoh: Sabtu, 3 Mei 2026 pkl 14.00"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="admin_notes" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      {meetingForm.meeting_type === "online" ? "Link / Keterangan Online" : "Lokasi & Instruksi Luring"}
                    </Label>
                    <Textarea
                      id="admin_notes"
                      value={meetingForm.admin_notes}
                      onChange={(e) => setMeetingForm((f) => ({ ...f, admin_notes: e.target.value }))}
                      placeholder={
                        meetingForm.meeting_type === "online"
                          ? "Contoh: Google Meet: meet.google.com/abc-defg-hij"
                          : "Contoh: Studio Arte Visual, Jl. Raya No. 12"
                      }
                      rows={2}
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 font-semibold text-xs h-9"
                    onClick={() => setShowMeetingForm(false)}
                    disabled={savingMeeting}
                  >
                    Batal
                  </Button>
                  <Button
                    className="flex-1 font-semibold text-xs h-9 bg-primary"
                    onClick={handleCreateMeeting}
                    disabled={savingMeeting}
                  >
                    {savingMeeting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                    Jadwalkan Meeting
                  </Button>
                </div>
              </div>
            ) : null}

            {meetings.length === 0 ? (
              <div className="text-center py-6 text-sm text-muted-foreground">
                Belum ada pertemuan dijadwalkan.
              </div>
            ) : (
              <div className="space-y-3">
                {meetings.map((meeting) => {
                  const isActive = ["requested", "confirmed"].includes(meeting.status);
                  return (
                    <Card key={meeting.id} className="border border-border/60 shadow-none">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1">
                            <p className="font-bold text-sm inline-flex items-center gap-1.5">
                              {meeting.meeting_type === "online" ? <Video className="size-4 text-primary" /> : <Users className="size-4 text-primary" />}
                              Meeting {meeting.meeting_type === "online" ? "Online" : "Offline"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Dibuat oleh: <span className="font-semibold">{meeting.created_by === "admin" ? "Admin" : "Klien"}</span>
                            </p>
                          </div>
                          <Badge
                            variant="secondary"
                            className={`${MEETING_STATUS_CLASS[meeting.status]} uppercase font-bold text-[9px] tracking-wider px-2 py-0.5`}
                          >
                            {MEETING_STATUS_LABEL[meeting.status]}
                          </Badge>
                        </div>

                        {meeting.scheduled_at && (
                          <div className="flex items-center gap-2 rounded-lg bg-muted/40 border p-2.5 text-xs font-semibold">
                            <Clock className="size-3.5 text-muted-foreground" />
                            <span>{meeting.scheduled_at}</span>
                          </div>
                        )}

                        {meeting.client_notes && (
                          <div className="bg-muted/20 border rounded-lg p-2.5 text-xs">
                            <span className="block font-bold text-muted-foreground uppercase text-[9px] tracking-wider mb-0.5">Catatan Klien:</span>
                            <p>{meeting.client_notes}</p>
                          </div>
                        )}

                        {meeting.admin_notes && (
                          <div className="bg-primary/5 border border-primary/20 rounded-lg p-2.5 text-xs text-foreground">
                            <span className="block font-bold text-primary uppercase text-[9px] tracking-wider mb-0.5">Catatan Admin:</span>
                            <p>{meeting.admin_notes}</p>
                          </div>
                        )}

                        {isActive && (
                          <div className="flex gap-2 mt-2 pt-1 border-t">
                            {meeting.status === "requested" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="flex-1 text-xs h-8 border-emerald-200 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-50 font-bold"
                                onClick={() => handleConfirmMeeting(meeting.id)}
                                disabled={updatingMeetingId === meeting.id}
                              >
                                {updatingMeetingId === meeting.id && <Loader2 className="mr-1 size-3 animate-spin" />}
                                Konfirmasi
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-xs h-8 border-emerald-200 text-emerald-700 hover:bg-emerald-50/20 font-bold"
                              onClick={() => handleUpdateMeetingStatus(meeting.id, "done")}
                              disabled={updatingMeetingId === meeting.id}
                            >
                              Selesai
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 text-xs h-8 text-rose-600 border-rose-100 hover:bg-rose-50/20 font-bold"
                              onClick={() => handleUpdateMeetingStatus(meeting.id, "cancelled")}
                              disabled={updatingMeetingId === meeting.id}
                            >
                              Batalkan
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Riwayat Pembayaran */}
      <Card className="border-border/80 shadow-sm">
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base font-bold inline-flex items-center gap-1.5">
            <Coins className="size-4 text-muted-foreground" /> Riwayat Pembayaran
          </CardTitle>
          <CardDescription>Semua rekaman pembayaran untuk transaksi Midtrans pesanan ini</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          {payments.length === 0 ? (
            <div className="text-center py-6 text-sm text-muted-foreground">
              Belum ada rekaman pembayaran yang terdaftar.
            </div>
          ) : (
            <div className="space-y-3">
              {payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between gap-3 p-3 border rounded-xl bg-muted/10">
                  <div className="min-w-0">
                    <p className="font-black text-base text-primary">
                      {formatRupiah(payment.amount)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Tipe: <span className="font-semibold uppercase">{payment.payment_type || "-"}</span>
                      {payment.midtrans_order_id && <span className="block text-[10px] text-muted-foreground font-mono mt-0.5">ID: {payment.midtrans_order_id}</span>}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className={`font-bold text-[9px] uppercase tracking-wider px-2 py-0.5 ${
                      payment.status === "settlement" || payment.status === "capture"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200"
                        : payment.status === "pending"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200"
                        : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-200"
                    }`}
                  >
                    {payment.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <CreateInvoiceDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        bookingId={booking.id}
        defaultAmount={booking.total_amount ?? booking.packages?.price ?? 0}
        invoices={invoices}
        onCreated={() => {
          setDialogOpen(false);
          load();
        }}
      />
    </div>
  );
}

function CreateInvoiceDialog({
  open,
  onOpenChange,
  bookingId,
  defaultAmount,
  invoices,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  bookingId: string;
  defaultAmount: number;
  invoices: Invoice[];
  onCreated: () => void;
}) {
  const supabase = createClient();
  const [type, setType] = useState<InvoiceType>("dp");
  const [amount, setAmount] = useState("");
  const [dpPercentage, setDpPercentage] = useState("50");
  const [overtimeHours, setOvertimeHours] = useState("");
  const [overtimeRate, setOvertimeRate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Sum of existing active DP invoices (status !== 'cancelled')
  const existingDpAmount = invoices
    .filter((inv) => inv.invoice_type === "dp" && inv.status !== "cancelled")
    .reduce((sum, inv) => sum + inv.amount, 0);

  // Pre-fill amount when type changes to pelunasan
  useEffect(() => {
    if (type === "pelunasan") {
      const defaultPelunasan = Math.max(0, defaultAmount - existingDpAmount);
      setAmount(String(defaultPelunasan));
    } else {
      setAmount("");
    }
  }, [type, defaultAmount, existingDpAmount]);

  // Hitung amount otomatis untuk dp & lembur.
  const computedAmount = (() => {
    if (type === "dp") {
      const pct = Number(dpPercentage) || 0;
      return Math.round((defaultAmount * pct) / 100);
    }
    if (type === "lembur") {
      return (Number(overtimeHours) || 0) * (Number(overtimeRate) || 0);
    }
    // pelunasan
    return Number(amount) || 0;
  })();

  async function submit() {
    if (computedAmount <= 0) {
      toast.error("Nominal tidak valid");
      return;
    }
    if (type === "lembur" && (!overtimeHours || !overtimeRate || !notes.trim())) {
      toast.error("Lengkapi jam, tarif, dan catatan lembur");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("invoices").insert({
      booking_id: bookingId,
      invoice_number: `INV-${Date.now()}`,
      amount: computedAmount,
      invoice_type: type,
      status: "unpaid",
      dp_percentage: type === "dp" ? Number(dpPercentage) : null,
      overtime_hours: type === "lembur" ? Number(overtimeHours) : null,
      overtime_rate: type === "lembur" ? Number(overtimeRate) : null,
      notes: type === "lembur" ? notes.trim() : notes.trim() || null,
    });
    setSaving(false);
    if (error) {
      toast.error("Gagal membuat invoice: " + error.message);
      return;
    }
    toast.success("Invoice dibuat");
    setAmount("");
    setNotes("");
    setOvertimeHours("");
    setOvertimeRate("");
    onCreated();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buat Invoice</DialogTitle>
          <DialogDescription>
            Pilih jenis tagihan lalu lengkapi nominalnya untuk menerbitkan
            invoice baru.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <Label>Jenis Tagihan</Label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as InvoiceType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dp">Uang Muka (DP)</SelectItem>
                <SelectItem value="pelunasan">Pelunasan</SelectItem>
                <SelectItem value="lembur">Lembur / Overtime</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type === "dp" && (
            <div className="flex flex-col gap-1.5">
              <Label>Persentase DP (%)</Label>
              <Input
                type="number"
                value={dpPercentage}
                onChange={(e) => setDpPercentage(e.target.value)}
              />
            </div>
          )}

          {type === "pelunasan" && (
            <div className="flex flex-col gap-1.5">
              <Label>Nominal</Label>
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={String(Math.max(0, defaultAmount - existingDpAmount))}
              />
            </div>
          )}

          {type === "lembur" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Jam Lembur</Label>
                  <Input
                    type="number"
                    value={overtimeHours}
                    onChange={(e) => setOvertimeHours(e.target.value)}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>Tarif / jam</Label>
                  <Input
                    type="number"
                    value={overtimeRate}
                    onChange={(e) => setOvertimeRate(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Catatan (wajib)</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Alasan lembur..."
                  rows={2}
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-between rounded-lg bg-muted p-3 text-sm">
            <span className="text-muted-foreground">Total Tagihan</span>
            <span className="text-lg font-black text-primary">
              {formatRupiah(computedAmount)}
            </span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={submit} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            Buat Invoice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
