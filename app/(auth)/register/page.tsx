"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Kata sandi minimal 6 karakter");
      return;
    }
    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          role: "client",
        },
      },
    });

    if (error || !data.user) {
      toast.error(error?.message ?? "Gagal mendaftar");
      setLoading(false);
      return;
    }

    // Cek apakah profil otomatis terbuat oleh trigger database.
    const { data: profileCheck } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profileCheck) {
      // Jika trigger database tidak berjalan/tidak ada, insert manual sebagai fallback.
      await supabase.from("profiles").insert({
        id: data.user.id,
        email: email.trim(),
        full_name: fullName.trim(),
        phone_number: phone.trim() || null,
        role: "client",
      });
    } else if (phone.trim()) {
      await supabase
        .from("profiles")
        .update({ phone_number: phone.trim() })
        .eq("id", data.user.id);
    }

    if (data.session) {
      toast.success("Pendaftaran berhasil");
      router.replace("/home");
    } else {
      toast.success(
        "Pendaftaran berhasil. Silakan cek email untuk verifikasi, lalu masuk.",
      );
      router.replace("/login");
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border bg-card p-8 shadow-sm">
      <div className="mb-8">
        <h1 className="text-2xl font-black tracking-tight">Daftar Akun</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Buat akun untuk memesan jasa Arte Visual
        </p>
      </div>

      <form onSubmit={handleRegister} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName">Nama Lengkap</Label>
          <Input
            id="fullName"
            type="text"
            placeholder="Nama lengkap"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone">Nomor Telepon</Label>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            placeholder="08xxxxxxxxxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">Kata Sandi</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="Minimal 6 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" disabled={loading} className="mt-2 w-full">
          {loading && <Loader2 className="animate-spin" />}
          {loading ? "Memproses..." : "Daftar"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-semibold text-primary">
          Masuk di sini
        </Link>
      </p>
    </div>
  );
}
