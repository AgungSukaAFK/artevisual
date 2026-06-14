"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Camera,
  ArrowRight,
  CheckCircle2,
  Star,
  Users,
  Clock,
  MapPin,
  Image as ImageIcon,
  ArrowUpRight,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import type { Package, GalleryItem } from "@/types";

export default function LandingPage() {
  const supabase = createClient();

  const [sessionUser, setSessionUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [packages, setPackages] = useState<Package[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Ambil session user aktif
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setSessionUser(session.user);
        // Ambil profil untuk tahu role
        supabase
          .from("profiles")
          .select("role")
          .eq("id", session.user.id)
          .single()
          .then(({ data }) => {
            if (data) setProfile(data);
          });
      }
    });

    // 2. Load paket aktif
    async function loadData() {
      const [pkgRes, galRes] = await Promise.all([
        supabase
          .from("packages")
          .select("*")
          .eq("is_active", true)
          .order("price", { ascending: true })
          .limit(3),
        supabase
          .from("gallery")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false })
          .limit(6),
      ]);

      if (pkgRes.data) setPackages(pkgRes.data as Package[]);
      if (galRes.data) setGallery(galRes.data as GalleryItem[]);
      setLoading(false);
    }
    loadData();
  }, []);

  // Fallback data jika database masih kosong saat inisiasi
  const fallbackPackages: Package[] = [
    {
      id: "1",
      name: "Lite Portrait Session",
      price: 499000,
      original_price: 750000,
      badge: "Terpopuler",
      image_url:
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80",
      description:
        "Sesi foto potret personal atau studio singkat dengan hasil maksimal.",
      features: [
        "1 Jam Sesi Foto",
        "1 Background Preset",
        "10 File Foto Edit",
        "Google Drive Link",
      ],
      is_active: true,
      created_at: "",
    },
    {
      id: "2",
      name: "Pre-Wedding Premium",
      price: 2499000,
      original_price: 3500000,
      badge: "Terbaik",
      image_url:
        "https://images.unsplash.com/photo-1519741497674-611481863552?w=800&auto=format&fit=crop&q=80",
      description:
        "Abadikan momen cinta Anda dengan arahan gaya romantis di lokasi outdoor pilihan.",
      features: [
        "4 Jam Sesi Foto",
        "2 Lokasi Berbeda",
        "25 File Foto Edit",
        "Semua Mentahan di Flashdisk",
        "Cetak Kanvas 40x60 + Frame",
      ],
      is_active: true,
      created_at: "",
    },
    {
      id: "3",
      name: "Wedding Documentary",
      price: 4999000,
      original_price: 6000000,
      badge: "Lengkap",
      image_url:
        "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=800&auto=format&fit=crop&q=80",
      description:
        "Dokumentasi menyeluruh hari pernikahan Anda dari persiapan hingga resepsi selesai.",
      features: [
        "2 Fotografer Profesional",
        "1 Videografer (Highlight Video)",
        "Sesi Unlimited Shoot",
        "Exclusive Wedding Album",
        "Box Flashdisk Kayu Premium",
      ],
      is_active: true,
      created_at: "",
    },
  ];

  const fallbackGallery: GalleryItem[] = [
    {
      id: "1",
      media_url:
        "https://images.unsplash.com/photo-1519741497674-611481863552?w=600&auto=format&fit=crop&q=80",
      media_type: "image",
      caption: "Outdoor Pre-Wedding",
      category: "Pre-Wedding",
      is_active: true,
    },
    {
      id: "2",
      media_url:
        "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=600&auto=format&fit=crop&q=80",
      media_type: "image",
      caption: "Intimate Wedding Reception",
      category: "Wedding",
      is_active: true,
    },
    {
      id: "3",
      media_url:
        "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&auto=format&fit=crop&q=80",
      media_type: "image",
      caption: "Classic Studio Portrait",
      category: "Portrait",
      is_active: true,
    },
    {
      id: "4",
      media_url:
        "https://images.unsplash.com/photo-1532712938310-34cb3982ef74?w=600&auto=format&fit=crop&q=80",
      media_type: "image",
      caption: "Sweet Seventeen Portrait",
      category: "Birthday",
      is_active: true,
    },
    {
      id: "5",
      media_url:
        "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=600&auto=format&fit=crop&q=80",
      media_type: "image",
      caption: "Corporate Gathering Documentation",
      category: "Event",
      is_active: true,
    },
    {
      id: "6",
      media_url:
        "https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?w=600&auto=format&fit=crop&q=80",
      media_type: "image",
      caption: "Beautiful Family Photo Session",
      category: "Family",
      is_active: true,
    },
  ];

  const displayedPackages = packages.length > 0 ? packages : fallbackPackages;
  const displayedGallery = gallery.length > 0 ? gallery : fallbackGallery;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-primary selection:text-primary-foreground">
      {/* Dynamic Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-9 rounded-xl bg-primary flex items-center justify-center text-primary-foreground">
              <Camera className="size-5" />
            </div>
            <div>
              <span className="font-black text-lg tracking-tight block">
                Arte Visual
              </span>
              <span className="text-[9px] text-muted-foreground uppercase tracking-widest block -mt-1">
                by J_Art
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-muted-foreground">
            <a
              href="#services"
              className="hover:text-foreground transition-colors"
            >
              Paket Jasa
            </a>
            <a
              href="#gallery"
              className="hover:text-foreground transition-colors"
            >
              Portofolio
            </a>
            <a
              href="#about"
              className="hover:text-foreground transition-colors"
            >
              Tentang Kami
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {sessionUser ? (
              <Button
                asChild
                size="sm"
                className="font-bold rounded-xl shadow-sm"
              >
                <Link
                  href={
                    profile?.role === "admin" || profile?.role === "owner"
                      ? "/admin"
                      : "/home"
                  }
                >
                  Masuk ke Panel <ArrowRight className="size-3.5 ml-1" />
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="font-bold rounded-xl"
                >
                  <Link href="/login">Masuk</Link>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="font-bold rounded-xl shadow-sm"
                >
                  <Link href="/register">Daftar Akun</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-20 pb-16 md:pt-32 md:pb-24 border-b">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_-20%,rgba(47,111,237,0.12),rgba(255,255,255,0))]" />

        <div className="max-w-4xl mx-auto text-center px-6 space-y-6 relative z-10">
          <Badge className="bg-primary/10 text-primary border-primary/20 font-bold px-3 py-1 text-xs rounded-full uppercase tracking-wider">
            Premium Photography & Videography
          </Badge>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[1.08] text-foreground">
            Mengabadikan Detik Terbaik,
            <br />
            <span className="bg-gradient-to-r from-primary to-emerald-500 bg-clip-text text-transparent">
              Mengukir Kisah Abadi
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-muted-foreground text-base sm:text-lg leading-relaxed font-medium">
            Layanan jasa fotografi dan dokumentasi profesional untuk momen
            berharga Anda. Kelola pesanan, invoice, dan unduh foto langsung dari
            portal klien digital kami.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-4">
            <Button
              asChild
              size="lg"
              className="w-full sm:w-auto font-black text-sm rounded-2xl shadow-md h-12 px-6"
            >
              <Link href={sessionUser ? "/home" : "/register"}>
                Pesan Layanan Sekarang <ArrowRight className="size-4 ml-1.5" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full sm:w-auto font-bold text-sm rounded-2xl h-12 px-6"
            >
              <a href="#services">Lihat Pilihan Paket</a>
            </Button>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="bg-muted/30 py-8 border-b">
        <div className="max-w-5xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div className="space-y-1">
            <p className="text-3xl font-black text-primary">500+</p>
            <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
              Klien Puas
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-3xl font-black text-primary">10+</p>
            <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
              Paket Pilihan
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-3xl font-black text-primary">99%</p>
            <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
              Kepuasan Klien
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-3xl font-black text-primary">5+</p>
            <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider">
              Tahun Pengalaman
            </p>
          </div>
        </div>
      </section>

      {/* Packages Section */}
      <section
        id="services"
        className="py-20 max-w-5xl mx-auto px-6 space-y-12"
      >
        <div className="text-center space-y-3">
          <h2 className="text-3xl font-black tracking-tight">
            Katalog Paket Jasa Populer
          </h2>
          <p className="text-muted-foreground text-sm max-w-xl mx-auto">
            Kami menawarkan katalog layanan yang fleksibel dan transparan untuk
            mendukung semua kebutuhan dokumentasi Anda.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {displayedPackages.map((pkg) => {
            let featuresArray = [];
            try {
              featuresArray =
                typeof pkg.features === "string"
                  ? JSON.parse(pkg.features)
                  : pkg.features;
            } catch (e) {
              featuresArray = [];
            }

            const hasDiscount =
              pkg.original_price && pkg.original_price > pkg.price;

            return (
              <Card
                key={pkg.id}
                className="overflow-hidden border border-border/80 shadow-sm flex flex-col justify-between rounded-3xl hover:shadow-md transition-all"
              >
                <div>
                  <div className="aspect-video w-full overflow-hidden bg-muted relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        pkg.image_url ||
                        "https://images.unsplash.com/photo-1542038784456-1ea8e935640e?w=800"
                      }
                      alt={pkg.name}
                      className="w-full h-full object-cover"
                    />
                    {pkg.badge && (
                      <Badge className="absolute top-3 left-3 bg-primary text-primary-foreground font-black text-[9px] tracking-wide uppercase px-2 py-0.5 rounded shadow-sm">
                        {pkg.badge}
                      </Badge>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="space-y-1">
                      <h3 className="font-extrabold text-lg tracking-tight text-foreground">
                        {pkg.name}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {pkg.description}
                      </p>
                    </div>

                    <div className="flex flex-col">
                      {hasDiscount && (
                        <span className="text-[10px] text-muted-foreground line-through">
                          {formatRupiah(pkg.original_price!)}
                        </span>
                      )}
                      <span className="text-xl font-black text-primary">
                        {formatRupiah(pkg.price)}
                      </span>
                    </div>

                    {featuresArray && featuresArray.length > 0 && (
                      <ul className="space-y-1.5 border-t pt-4 text-xs font-semibold text-muted-foreground">
                        {featuresArray
                          .slice(0, 4)
                          .map((feat: string, idx: number) => (
                            <li key={idx} className="flex items-center gap-2">
                              <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                              <span className="truncate">{feat}</span>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <Button
                    asChild
                    className="w-full font-bold text-xs rounded-xl h-10 shadow-sm"
                    variant="secondary"
                  >
                    <Link
                      href={
                        sessionUser
                          ? `/booking?packageId=${pkg.id}`
                          : "/register"
                      }
                    >
                      Pesan Paket Ini <ArrowUpRight className="size-3.5 ml-1" />
                    </Link>
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Portfolio/Gallery Showcase */}
      <section id="gallery" className="py-20 bg-muted/20 border-y">
        <div className="max-w-5xl mx-auto px-6 space-y-12">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-black tracking-tight">
              Karya & Portofolio Terbaru
            </h2>
            <p className="text-muted-foreground text-sm max-w-xl mx-auto">
              Lihat keindahan momen yang telah kami abadikan bersama para klien
              kami sebelumnya.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {displayedGallery.map((item) => (
              <div
                key={item.id}
                className="group relative aspect-square rounded-2xl overflow-hidden bg-muted border border-border/80 shadow-sm"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.media_url}
                  alt={item.caption || "Portofolio"}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4 flex flex-col justify-end text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  {item.category && (
                    <span className="text-[9px] font-black tracking-wider uppercase text-emerald-400">
                      {item.category}
                    </span>
                  )}
                  <p className="text-xs font-bold truncate mt-0.5">
                    {item.caption || "Tanpa Label"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us / Features */}
      <section id="about" className="py-20 max-w-5xl mx-auto px-6 space-y-12">
        <div className="text-center space-y-3">
          <h2 className="text-3xl font-black tracking-tight">
            Kenapa Memilih Arte Visual?
          </h2>
          <p className="text-muted-foreground text-sm max-w-xl mx-auto">
            Kami menggabungkan seni fotografi dengan kemudahan teknologi digital
            modern.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="border rounded-2xl p-6 bg-card space-y-3">
            <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <h3 className="font-extrabold text-base">
              Alur Transaksi Aman & Transparan
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground font-semibold">
              Pembayaran Down Payment (DP) otomatis dan aman melalui Midtrans
              (E-Wallet, Virtual Account, Transfer Bank). Invoice resmi dikirim
              langsung ke portal Anda.
            </p>
          </div>

          <div className="border rounded-2xl p-6 bg-card space-y-3">
            <div className="size-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600">
              <Zap className="size-5" />
            </div>
            <h3 className="font-extrabold text-base">
              Integrasi Portal Klien Digital
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground font-semibold">
              Pantau jadwal foto, diskusi detail acara dengan fotografer via
              chat terintegrasi, dan unduh link Google Drive berkas foto Anda
              dalam satu pintu.
            </p>
          </div>

          <div className="border rounded-2xl p-6 bg-card space-y-3">
            <div className="size-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-600">
              <Star className="size-5" />
            </div>
            <h3 className="font-extrabold text-base">
              Hasil Karya Seni Berkualitas
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground font-semibold">
              Didukung oleh tim fotografer berpengalaman dengan peralatan kelas
              profesional untuk menangkap setiap ekspresi dan emosi alami Anda
              secara sempurna.
            </p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative overflow-hidden bg-primary py-16 text-primary-foreground border-t">
        <div className="max-w-3xl mx-auto text-center px-6 space-y-6">
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight">
            Siap Mengabadikan Momen Spesial Anda?
          </h2>
          <p className="text-sm font-semibold opacity-90 max-w-xl mx-auto leading-relaxed">
            Daftar akun sekarang dan mulailah berkonsultasi dengan fotografer
            kami untuk mendapatkan penawaran terbaik.
          </p>
          <div className="pt-2">
            <Button
              asChild
              size="lg"
              className="bg-background text-primary hover:bg-background/90 font-black text-sm rounded-2xl h-12 px-6 shadow-sm"
            >
              <Link href={sessionUser ? "/home" : "/register"}>
                Mulai Pemesanan Jasa <ArrowRight className="size-4 ml-1.5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card border-t py-12">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex flex-col items-center md:items-start gap-1">
            <span className="font-black text-base tracking-tight">
              Arte Visual
            </span>
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest">
              by J_Art Photography
            </span>
          </div>

          <p className="text-xs text-muted-foreground font-semibold">
            © {new Date().getFullYear()} Arte Visual. All rights reserved.
          </p>

          <div className="flex gap-4 text-xs font-semibold text-muted-foreground">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              Instagram
            </a>
            <a
              href="https://whatsapp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-foreground transition-colors"
            >
              WhatsApp
            </a>
            <a
              href="mailto:contact@jartphotography.com"
              className="hover:text-foreground transition-colors"
            >
              Email
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
