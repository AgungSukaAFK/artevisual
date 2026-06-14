"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Users,
  Search,
  Filter,
  ShieldCheck,
  Ban,
  Phone,
  Mail,
  Calendar,
  Lock,
  Unlock,
  Loader2,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatTanggal } from "@/lib/format";
import { useAuth } from "@/context/AuthContext";

type ClientProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone_number: string | null;
  role: string;
  created_at: string;
  booking_count: number;
};

export default function AdminUsersPage() {
  const supabase = createClient();
  const { role } = useAuth();
  const isOwner = role === "owner";

  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  async function fetchClients() {
    setLoading(true);
    // Ambil semua akun non-admin/non-owner agar kompatibel dengan data lama
    // (mis. role legacy seperti "user") lalu hitung booking terpisah.
    const { data: profilesData, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone_number, role, created_at")
      .neq("role", "admin")
      .neq("role", "owner")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Gagal memuat klien: " + error.message);
      setLoading(false);
      return;
    }

    const baseClients = (profilesData ?? []) as Array<{
      id: string;
      full_name: string | null;
      email: string | null;
      phone_number: string | null;
      role: string;
      created_at: string;
    }>;

    if (baseClients.length === 0) {
      setClients([]);
      setLoading(false);
      return;
    }

    const clientIds = baseClients.map((c) => c.id);
    const { data: bookingsData, error: bookingsError } = await supabase
      .from("bookings")
      .select("id, client_id")
      .in("client_id", clientIds);

    if (bookingsError) {
      toast.error("Gagal memuat jumlah booking: " + bookingsError.message);
      // Tetap tampilkan data klien walau hitung booking gagal.
      setClients(
        baseClients.map((c) => ({
          ...c,
          booking_count: 0,
        })),
      );
      setLoading(false);
      return;
    }

    const bookingCountMap = new Map<string, number>();
    for (const b of bookingsData ?? []) {
      const clientId = (b as { client_id: string }).client_id;
      bookingCountMap.set(clientId, (bookingCountMap.get(clientId) ?? 0) + 1);
    }

    setClients(
      baseClients.map((c) => ({
        ...c,
        booking_count: bookingCountMap.get(c.id) ?? 0,
      })),
    );

    setLoading(false);
  }

  useEffect(() => {
    fetchClients();
  }, []);

  async function handleToggleAccess(client: ClientProfile) {
    const isBanned = client.role === "banned";
    const nextRole = isBanned ? "client" : "banned";
    const actionLabel = isBanned ? "memulihkan akses" : "memblokir";

    if (
      !confirm(
        `Yakin ingin ${actionLabel} akun ${client.full_name || "klien ini"}?`,
      )
    ) {
      return;
    }

    setProcessingId(client.id);
    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", client.id);

    setProcessingId(null);

    if (error) {
      toast.error("Gagal mengubah status akses: " + error.message);
    } else {
      toast.success(
        `Akses klien berhasil ${isBanned ? "dipulihkan" : "diblokir"}`,
      );
      fetchClients();
    }
  }

  // Filter clients
  const filteredClients = clients.filter((client) => {
    const matchesSearch =
      (client.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ??
        false) ||
      (client.email?.toLowerCase().includes(searchQuery.toLowerCase()) ??
        false) ||
      (client.phone_number?.includes(searchQuery) ?? false);

    const matchesRole =
      roleFilter === "all" ||
      (roleFilter === "client" && client.role === "client") ||
      (roleFilter === "banned" && client.role === "banned");

    return matchesSearch && matchesRole;
  });

  // Calculate statistics
  const totalCount = clients.length;
  const activeCount = clients.filter((c) => c.role !== "banned").length;
  const bannedCount = clients.filter((c) => c.role === "banned").length;

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-black tracking-tight">Manajemen Klien</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Pantau riwayat akun klien terdaftar dan jumlah pesanan.
        </p>
      </div>

      {/* Stats Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-border/80 shadow-sm rounded-2xl bg-muted/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-xl text-primary">
              <Users className="size-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                Total Terdaftar
              </span>
              <p className="text-2xl font-black">{totalCount}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm rounded-2xl bg-muted/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 rounded-xl text-emerald-600">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                Akun Aktif
              </span>
              <p className="text-2xl font-black text-emerald-600">
                {activeCount}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 shadow-sm rounded-2xl bg-muted/5">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2.5 bg-rose-500/10 rounded-xl text-rose-600">
              <Ban className="size-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                Akun Diblokir
              </span>
              <p className="text-2xl font-black text-rose-600">{bannedCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Cari klien berdasarkan nama, email, atau HP..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="w-full md:w-48">
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Status Akun" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Akun</SelectItem>
              <SelectItem value="client">Aktif (Client)</SelectItem>
              <SelectItem value="banned">Diblokir (Banned)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Clients List */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : filteredClients.length === 0 ? (
        <Card className="py-12 border-dashed border-2 text-center">
          <CardContent className="text-muted-foreground text-sm">
            Tidak ada klien yang cocok dengan kriteria pencarian.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredClients.map((client) => {
            const isBanned = client.role === "banned";
            const bookingCount = client.booking_count;
            const isProcessing = processingId === client.id;

            // Fallback initials
            const initials = (client.full_name || "Client")
              .split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();

            return (
              <Card
                key={client.id}
                className={`overflow-hidden border border-border/80 shadow-sm rounded-3xl transition-colors ${
                  isBanned
                    ? "border-rose-200 bg-rose-50/5 dark:bg-rose-950/5 opacity-80"
                    : ""
                }`}
              >
                <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start md:items-center gap-4 min-w-0">
                    <div
                      className={`size-12 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                        isBanned
                          ? "bg-rose-200 text-rose-700"
                          : "bg-primary/10 text-primary"
                      }`}
                    >
                      {initials}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-base text-foreground truncate block">
                          {client.full_name || "Klien Tanpa Nama"}
                        </span>
                        {isBanned && (
                          <Badge
                            variant="destructive"
                            className="uppercase font-bold text-[8px] tracking-wider px-1.5 py-0"
                          >
                            Banned
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-col md:flex-row md:items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {client.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="size-3.5" /> {client.email}
                          </span>
                        )}
                        {client.phone_number && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="size-3.5" /> {client.phone_number}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3.5" /> Joined:{" "}
                          {formatTanggal(client.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center border-t md:border-none pt-3 md:pt-0 gap-2">
                    <Badge
                      variant="secondary"
                      className="bg-primary/5 hover:bg-primary/5 text-primary border-primary/10 font-bold px-2 py-0.5 rounded-lg text-xs flex items-center gap-1"
                    >
                      <Calendar className="size-3" />
                      {bookingCount} Booking
                    </Badge>

                    <Button
                      variant={isBanned ? "default" : "outline"}
                      size="sm"
                      className={`h-8 font-semibold text-xs rounded-xl ${
                        isBanned
                          ? "bg-foreground text-background hover:bg-foreground/90"
                          : "text-rose-600 border-rose-100 hover:bg-rose-50"
                      }`}
                      onClick={() => handleToggleAccess(client)}
                      disabled={isProcessing || isOwner}
                    >
                      {isProcessing ? (
                        <Loader2 className="size-3 animate-spin mr-1" />
                      ) : isBanned ? (
                        <Unlock className="size-3 mr-1" />
                      ) : (
                        <Lock className="size-3 mr-1" />
                      )}
                      {isOwner
                        ? "Read Only"
                        : isBanned
                          ? "Pulihkan Akses"
                          : "Blokir Akun"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
