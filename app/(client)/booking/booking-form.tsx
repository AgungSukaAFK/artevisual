"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatRupiah } from "@/lib/format";
import type { Package } from "@/types";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) =>
  String(i).padStart(2, "0"),
);

const LocationPicker = dynamic(
  () => import("@/components/map/location-picker"),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full animate-pulse rounded-xl bg-muted" />
    ),
  },
);

export default function BookingForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { profile } = useAuth();
  const supabase = createClient();

  const [packages, setPackages] = useState<Package[]>([]);
  const [packageId, setPackageId] = useState(
    searchParams.get("packageId") ?? "",
  );
  const [eventDate, setEventDate] = useState(searchParams.get("date") ?? "");
  const [eventTime, setEventTime] = useState("");
  const [eventHour, eventMinute] = eventTime ? eventTime.split(":") : ["", ""];
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [notes, setNotes] = useState("");
  const [phone, setPhone] = useState("");
  const [isWhatsapp, setIsWhatsapp] = useState(true);
  const [instagrams, setInstagrams] = useState<string[]>([""]);
  const [submitting, setSubmitting] = useState(false);
  const [dateFull, setDateFull] = useState(false);
  const [checkingDate, setCheckingDate] = useState(false);

  const handleIgChange = (index: number, val: string) => {
    const updated = [...instagrams];
    updated[index] = val.replace(/^@/, "");
    setInstagrams(updated);
  };

  const addIgField = () => {
    setInstagrams([...instagrams, ""]);
  };

  const removeIgField = (index: number) => {
    const updated = instagrams.filter((_, i) => i !== index);
    setInstagrams(updated);
  };

  useEffect(() => {
    supabase
      .from("packages")
      .select("*")
      .eq("is_active", true)
      .order("price", { ascending: true })
      .then(({ data }) => setPackages((data as Package[]) ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (profile?.phone_number) setPhone(profile.phone_number);
  }, [profile?.phone_number]);

  useEffect(() => {
    if (!eventDate) {
      setDateFull(false);
      return;
    }
    let cancelled = false;
    setCheckingDate(true);
    supabase
      .rpc("confirmed_bookings_count", { p_date: eventDate })
      .then(({ data }) => {
        if (cancelled) return;
        setDateFull((data ?? 0) >= 3);
        setCheckingDate(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventDate]);

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === packageId) ?? null,
    [packages, packageId],
  );

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (!packageId) return toast.error("Pilih paket terlebih dahulu");
    if (!eventDate) return toast.error("Pilih tanggal acara");
    if (!location.trim()) return toast.error("Tentukan lokasi acara");
    if (dateFull)
      return toast.error(
        "Tanggal ini sudah penuh (3 pesanan terkonfirmasi). Silakan pilih tanggal lain.",
      );

    setSubmitting(true);
    const instagramAccounts = instagrams
      .map((s) => s.trim())
      .filter(Boolean);

    const { data, error } = await supabase
      .from("bookings")
      .insert({
        client_id: profile.id,
        package_id: packageId,
        event_date: eventDate,
        event_time: eventTime || null,
        location: location.trim(),
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        notes: notes.trim() || null,
        phone_number: phone.trim() || null,
        is_whatsapp: isWhatsapp,
        instagram_accounts: instagramAccounts,
        total_amount: selectedPackage?.price ?? 0,
        status: "pending",
      })
      .select("id")
      .single();

    setSubmitting(false);

    if (error || !data) {
      toast.error("Gagal membuat booking: " + (error?.message ?? ""));
      return;
    }
    toast.success("Booking berhasil dibuat!");
    router.push(`/orders/${data.id}`);
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5 p-6">
      <div className="flex flex-col gap-1.5">
        <Label>Paket</Label>
        <Select value={packageId} onValueChange={setPackageId}>
          <SelectTrigger>
            <SelectValue placeholder="Pilih paket layanan" />
          </SelectTrigger>
          <SelectContent>
            {packages.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} — {formatRupiah(p.price)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="date">Tanggal Acara</Label>
          <Input
            id="date"
            type="date"
            min={todayStr}
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            required
          />
          {eventDate && dateFull && (
            <p className="text-xs font-medium text-destructive">
              Tanggal ini sudah penuh (3 pesanan terkonfirmasi). Silakan pilih tanggal lain.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="time-hour">Jam Mulai (opsional, format 24 jam)</Label>
          <div className="flex items-center gap-2">
            <Select
              value={eventHour}
              onValueChange={(h) => setEventTime(`${h}:${eventMinute || "00"}`)}
            >
              <SelectTrigger id="time-hour" className="w-full">
                <SelectValue placeholder="Jam" />
              </SelectTrigger>
              <SelectContent>
                {HOURS.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-muted-foreground">:</span>
            <Select
              value={eventMinute}
              onValueChange={(m) => setEventTime(`${eventHour || "00"}:${m}`)}
            >
              <SelectTrigger id="time-minute" className="w-full">
                <SelectValue placeholder="Menit" />
              </SelectTrigger>
              <SelectContent>
                {MINUTES.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Pilih Titik Peta (Opsional untuk koordinat)</Label>
        <LocationPicker
          value={location}
          onChange={(loc, lat, lng) => {
            setLocation(loc);
            setCoords({ lat, lng });
          }}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="location">Detail Alamat Lengkap</Label>
        <Textarea
          id="location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Tuliskan detail lokasi acara secara lengkap (nama jalan, nomor rumah, RT/RW, gedung, atau patokan)..."
          rows={2}
          required
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone">Nomor Telepon</Label>
        <Input
          id="phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="08xxxxxxxxxx"
        />
        <label className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
          <Checkbox
            checked={isWhatsapp}
            onCheckedChange={(c) => setIsWhatsapp(c === true)}
          />
          Nomor ini aktif di WhatsApp
        </label>
      </div>

      <div className="flex flex-col gap-2.5">
        <Label>Akun Instagram (opsional)</Label>
        <div className="space-y-2">
          {instagrams.map((ig, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">@</span>
                <Input
                  value={ig}
                  onChange={(e) => handleIgChange(idx, e.target.value)}
                  placeholder="username"
                  className="pl-7"
                />
              </div>
              {instagrams.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeIgField(idx)}
                  className="text-destructive hover:bg-destructive/10 h-10 px-3 rounded-lg font-bold"
                >
                  Hapus
                </Button>
              )}
            </div>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addIgField}
          className="w-fit font-bold rounded-lg"
        >
          + Tambah Akun Instagram
        </Button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Catatan (opsional)</Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Detail tambahan tentang acara..."
          rows={3}
        />
      </div>

      {selectedPackage && (
        <div className="flex items-center justify-between rounded-lg border bg-card p-4">
          <span className="text-sm text-muted-foreground">Estimasi Biaya</span>
          <span className="text-lg font-black text-primary">
            {formatRupiah(selectedPackage.price)}
          </span>
        </div>
      )}

      <Button
        type="submit"
        disabled={submitting || checkingDate || dateFull}
        className="w-full"
      >
        {submitting && <Loader2 className="animate-spin" />}
        Kirim Booking
      </Button>
    </form>
  );
}
