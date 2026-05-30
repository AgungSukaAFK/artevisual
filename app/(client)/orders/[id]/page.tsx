"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  MapPin,
  Calendar,
  Clock,
  ChevronLeft,
  ExternalLink,
  FolderOpen,
  Lock,
  Video,
  Users,
  Plus,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { createClient } from "@/lib/supabase/client";
import { invokeEdgeFunction } from "@/lib/edge-functions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  formatRupiah,
  formatTanggal,
  BOOKING_STATUS_LABEL,
  BOOKING_STATUS_CLASS,
  INVOICE_TYPE_LABEL,
  INVOICE_STATUS_LABEL,
  INVOICE_STATUS_CLASS,
} from "@/lib/format";
import type { Booking, Invoice, MeetingRecord } from "@/types";

type DriveRow = {
  id: string;
  drive_name: string;
  drive_url: string;
  photo_count: number;
  video_count: number;
};

const MEETING_STATUS_LABEL: Record<string, string> = {
  requested: "Menunggu Konfirmasi",
  confirmed: "Terjadwal",
  cancelled: "Dibatalkan",
  done: "Selesai",
};

const MEETING_STATUS_CLASS: Record<string, string> = {
  requested: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200",
  confirmed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200",
  cancelled: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-200",
  done: "bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-300 border-slate-200",
};

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const supabase = createClient();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [drive, setDrive] = useState<DriveRow | null>(null);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Meeting states
  const [meetingDialogOpen, setMeetingDialogOpen] = useState(false);
  const [meetingType, setMeetingType] = useState<"online" | "offline">("online");
  const [meetingNote, setMeetingNote] = useState("");
  const [requestingMeeting, setRequestingMeeting] = useState(false);

  async function fetchOrderDetail(showLoading = false) {
    if (!params.id) return;
    if (showLoading) setLoading(true);
    try {
      const [b, inv, dr, mt] = await Promise.all([
        supabase
          .from("bookings")
          .select("*, packages(id, name, price, image_url)")
          .eq("id", params.id)
          .single(),
        supabase
          .from("invoices")
          .select("*")
          .eq("booking_id", params.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("booking_drives")
          .select("id, drive_name, drive_url, photo_count, video_count")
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
      setDrive((dr.data as DriveRow) ?? null);
      setMeetings((mt.data as MeetingRecord[]) ?? []);
    } catch (e) {
      console.error("Gagal memuat detail pesanan:", e);
    } finally {
      if (showLoading) setLoading(false);
    }
  }

  useEffect(() => {
    fetchOrderDetail(true);
  }, [params.id]);

  // Realtime subscription for updates
  useEffect(() => {
    if (!params.id) return;

    const channel = supabase
      .channel(`client-order-detail-${params.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "invoices",
          filter: `booking_id=eq.${params.id}`,
        },
        () => {
          fetchOrderDetail(false);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "meetings",
          filter: `booking_id=eq.${params.id}`,
        },
        () => {
          fetchOrderDetail(false);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "booking_drives",
          filter: `booking_id=eq.${params.id}`,
        },
        () => {
          fetchOrderDetail(false);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "bookings",
          filter: `id=eq.${params.id}`,
        },
        () => {
          fetchOrderDetail(false);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [params.id]);

  // Poll & Sync unpaid invoices status with Midtrans
  useEffect(() => {
    const unpaidInvoices = invoices.filter((inv) => inv.status === "unpaid");
    if (unpaidInvoices.length === 0) return;

    let active = true;
    let isChecking = false;

    async function syncStatus() {
      if (isChecking) return;
      isChecking = true;
      let hasUpdate = false;

      for (const inv of unpaidInvoices) {
        if (!active) break;
        try {
          const res = await invokeEdgeFunction<{ status?: string }>(
            "midtrans-check-status",
            { invoice_id: inv.id },
          );
          if (res?.status === "settlement" || res?.status === "capture") {
            hasUpdate = true;
          }
        } catch (err) {
          console.error("Status check failed for invoice:", inv.id, err);
        }
      }

      if (hasUpdate && active) {
        await fetchOrderDetail(false);
      }
      isChecking = false;
    }

    // Run status check immediately on page load/mount
    syncStatus();

    // Check status every 5 seconds
    const interval = setInterval(() => {
      syncStatus();
    }, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [invoices]);

  async function handleRequestMeeting() {
    if (!meetingNote.trim()) {
      toast.error("Mohon isi catatan atau preferensi waktu meeting.");
      return;
    }
    setRequestingMeeting(true);
    const { error } = await supabase.from("meetings").insert({
      booking_id: booking?.id,
      meeting_type: meetingType,
      status: "requested",
      client_notes: meetingNote.trim(),
      created_by: "client",
    });
    setRequestingMeeting(false);
    if (error) {
      toast.error("Gagal mengirim request meeting: " + error.message);
    } else {
      toast.success("Request meeting berhasil dikirim!");
      setMeetingDialogOpen(false);
      setMeetingNote("");
      setMeetingType("online");
      fetchOrderDetail(false);
    }
  }

  async function handleCancelMeeting(meetingId: string) {
    if (!confirm("Yakin ingin membatalkan request meeting ini?")) return;
    const { error } = await supabase
      .from("meetings")
      .update({
        status: "cancelled",
        updated_at: new Date().toISOString(),
      })
      .eq("id", meetingId);
    if (error) {
      toast.error("Gagal membatalkan meeting: " + error.message);
    } else {
      toast.success("Request meeting dibatalkan.");
      fetchOrderDetail(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="p-6 text-center text-sm text-muted-foreground">
        Pesanan tidak ditemukan.{" "}
        <Link href="/orders" className="text-primary">
          Kembali
        </Link>
      </div>
    );
  }

  const igAccounts = Array.isArray(booking.instagram_accounts)
    ? booking.instagram_accounts
    : [];

  const dpInvoicePaid = invoices.find(
    (inv) => inv.invoice_type === "dp" && inv.status === "paid"
  );
  const dpPct = dpInvoicePaid?.dp_percentage ?? 0;
  const canOfflineMeeting =
    dpPct >= 80 || ["fully_paid", "completed"].includes(booking.status);

  const isFullyPaid = ["fully_paid", "completed"].includes(booking.status);

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-6">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" /> Pesanan
      </Link>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle className="text-lg">
              {booking.packages?.name ?? "Paket"}
            </CardTitle>
            <p className="mt-1 text-2xl font-black text-primary">
              {formatRupiah(booking.total_amount ?? booking.packages?.price ?? 0)}
            </p>
          </div>
          <Badge
            variant="secondary"
            className={BOOKING_STATUS_CLASS[booking.status]}
          >
            {BOOKING_STATUS_LABEL[booking.status]}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-muted-foreground" />
            {formatTanggal(booking.event_date)}
            {booking.event_time && (
              <span className="text-muted-foreground">
                · {booking.event_time.slice(0, 5)}
              </span>
            )}
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div>
              <p>{booking.location}</p>
              {booking.latitude != null && booking.longitude != null && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${booking.latitude}&mlon=${booking.longitude}#map=17/${booking.latitude}/${booking.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary"
                >
                  Lihat di peta <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          </div>
          {booking.notes && (
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <p className="text-muted-foreground">{booking.notes}</p>
            </div>
          )}
          {igAccounts.length > 0 && (
            <p className="text-muted-foreground">
              Instagram: {igAccounts.map((a) => "@" + a).join(", ")}
            </p>
          )}
        </CardContent>
      </Card>

      {drive && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Hasil Dokumentasi</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex justify-between items-center gap-3 text-sm">
              <div>
                <p className="font-semibold">{drive.drive_name}</p>
                <p className="text-muted-foreground">
                  {drive.photo_count} foto · {drive.video_count} video
                </p>
              </div>
              {isFullyPaid ? (
                <Button asChild variant="outline" size="sm">
                  <a href={drive.drive_url} target="_blank" rel="noreferrer">
                    <FolderOpen className="size-4 mr-1.5" /> Buka Drive
                  </a>
                </Button>
              ) : (
                <Badge variant="outline" className="text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950 dark:text-amber-300 font-semibold gap-1">
                  <Lock className="size-3" /> Terkunci
                </Badge>
              )}
            </div>
            {!isFullyPaid && (
              <p className="text-xs text-muted-foreground bg-muted p-2.5 rounded-lg">
                Link Google Drive hasil dokumentasi hanya dapat diakses setelah tagihan lunas sepenuhnya.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Meetings Section */}
      {["dp_paid", "fully_paid", "completed"].includes(booking.status) && (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle className="text-base">Pertemuan (Meeting)</CardTitle>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setMeetingDialogOpen(true)}
              className="font-semibold text-xs gap-1"
            >
              <Plus className="size-3" /> Request Meeting
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {meetings.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Belum ada pertemuan yang dijadwalkan.
              </p>
            ) : (
              <div className="space-y-3">
                {meetings.map((meeting) => {
                  const isConfirmed = meeting.status === "confirmed";
                  return (
                    <div
                      key={meeting.id}
                      className={`p-4 rounded-xl border text-sm space-y-2 ${
                        isConfirmed
                          ? "bg-emerald-50/50 border-emerald-200 dark:bg-emerald-950/20"
                          : "bg-muted/30 border-border/80"
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="font-bold flex items-center gap-1.5">
                          {meeting.meeting_type === "online" ? (
                            <Video className="size-4 text-primary" />
                          ) : (
                            <Users className="size-4 text-primary" />
                          )}
                          Meeting {meeting.meeting_type === "online" ? "Online" : "Offline"}
                        </div>
                        <Badge
                          variant="secondary"
                          className={`${MEETING_STATUS_CLASS[meeting.status]} uppercase font-bold text-[9px] tracking-wider px-2 py-0.5`}
                        >
                          {MEETING_STATUS_LABEL[meeting.status]}
                        </Badge>
                      </div>

                      <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
                        Diminta Oleh: {meeting.created_by === "admin" ? "Admin" : "Anda"}
                      </p>

                      {meeting.client_notes && (
                        <div className="bg-background border rounded-lg p-2 text-xs">
                          <span className="block font-bold text-muted-foreground text-[9px] uppercase tracking-wider mb-0.5">Catatan Anda:</span>
                          <p className="text-muted-foreground">{meeting.client_notes}</p>
                        </div>
                      )}

                      {isConfirmed && meeting.scheduled_at && (
                        <div className="flex items-center gap-2 rounded-lg bg-emerald-100/50 border border-emerald-200 p-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          <Clock className="size-3.5" />
                          <span>Jadwal: {meeting.scheduled_at}</span>
                        </div>
                      )}

                      {meeting.admin_notes && (
                        <div className="bg-primary/5 border border-primary/20 rounded-lg p-2 text-xs text-foreground">
                          <span className="block font-bold text-primary text-[9px] uppercase tracking-wider mb-0.5">Catatan Admin:</span>
                          <p>{meeting.admin_notes}</p>
                        </div>
                      )}

                      {meeting.status === "requested" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full text-xs text-destructive hover:text-destructive hover:bg-destructive/10 h-8 font-semibold mt-1"
                          onClick={() => handleCancelMeeting(meeting.id)}
                        >
                          Batalkan Request
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="mb-3 text-base font-bold">Tagihan</h2>
        {invoices.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              Belum ada tagihan. Tunggu admin menerbitkan invoice.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <Card key={inv.id}>
                <CardContent className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-semibold">
                      {INVOICE_TYPE_LABEL[inv.invoice_type]}
                    </p>
                    <p className="text-lg font-black">
                      {formatRupiah(inv.amount)}
                    </p>
                    <Badge
                      variant="secondary"
                      className={INVOICE_STATUS_CLASS[inv.status]}
                    >
                      {INVOICE_STATUS_LABEL[inv.status]}
                    </Badge>
                  </div>
                  {inv.status === "unpaid" ? (
                    <div className="flex items-center gap-2">
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/invoices/${inv.id}`}>
                          Detail
                        </Link>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={syncing}
                        onClick={async () => {
                          setSyncing(true);
                          try {
                            const res = await invokeEdgeFunction<{ status?: string; message?: string }>(
                              "midtrans-check-status",
                              { invoice_id: inv.id },
                            );
                            if (res?.status === "settlement" || res?.status === "capture") {
                              toast.success("Pembayaran terkonfirmasi!");
                              await fetchOrderDetail(false);
                            } else {
                              toast.info(res?.message || "Pembayaran belum masuk");
                            }
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "Gagal mengecek status");
                          } finally {
                            setSyncing(false);
                          }
                        }}
                      >
                        {syncing ? "Mengecek..." : "Cek Status"}
                      </Button>
                      <Button asChild size="sm">
                        <Link href={`/orders/payment?invoiceId=${inv.id}`}>
                          Bayar
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/invoices/${inv.id}`}>
                        Lihat Invoice
                      </Link>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={meetingDialogOpen} onOpenChange={setMeetingDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Meeting Baru</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label>Tipe Meeting</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={meetingType === "online" ? "default" : "outline"}
                  onClick={() => setMeetingType("online")}
                  className="flex-1 font-semibold text-xs h-9 gap-1.5"
                >
                  <Video className="size-3.5" /> Online
                </Button>
                <Button
                  type="button"
                  disabled={!canOfflineMeeting}
                  variant={meetingType === "offline" ? "default" : "outline"}
                  onClick={() => setMeetingType("offline")}
                  className={`flex-1 font-semibold text-xs h-9 gap-1.5 relative ${
                    !canOfflineMeeting ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  <Users className="size-3.5" /> Offline
                  {!canOfflineMeeting && (
                    <span className="absolute -top-2 -right-1 bg-amber-500 text-[8px] text-white px-1 rounded font-bold uppercase scale-75">
                      DP &ge; 80%
                    </span>
                  )}
                </Button>
              </div>
              {!canOfflineMeeting && (
                <p className="text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-950 p-2 rounded border border-amber-200 mt-1">
                  Peringatan: Meeting offline hanya tersedia bagi pesanan dengan pembayaran DP minimal 80% atau lunas.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meeting_note">Catatan / Preferensi Waktu</Label>
              <Textarea
                id="meeting_note"
                value={meetingNote}
                onChange={(e) => setMeetingNote(e.target.value)}
                placeholder="Contoh: Prefer hari Sabtu sore di atas jam 15.00 atau Google Meet."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setMeetingDialogOpen(false);
                setMeetingNote("");
                setMeetingType("online");
              }}
            >
              Batal
            </Button>
            <Button onClick={handleRequestMeeting} disabled={requestingMeeting}>
              {requestingMeeting && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Kirim Request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
