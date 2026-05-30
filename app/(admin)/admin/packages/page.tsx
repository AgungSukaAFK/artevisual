"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Loader2,
  Edit2,
  Eye,
  EyeOff,
  Trash2,
  Check,
  Tag,
  Upload,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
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
import { formatRupiah } from "@/lib/format";
import type { Package } from "@/types";

export default function AdminPackagesPage() {
  const supabase = createClient();

  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form State
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [badge, setBadge] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [features, setFeatures] = useState("");

  async function fetchPackages() {
    setLoading(true);
    const { data, error } = await supabase
      .from("packages")
      .select("*")
      .order("price", { ascending: true });
    
    if (error) {
      toast.error("Gagal memuat paket: " + error.message);
    } else if (data) {
      setPackages(data as Package[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchPackages();
  }, []);

  function handleOpenForm(pkg: Package | null = null) {
    if (pkg) {
      setIsEditing(true);
      setEditId(pkg.id);
      setName(pkg.name);
      setDescription(pkg.description || "");
      setPrice(String(pkg.price));
      setOriginalPrice(pkg.original_price ? String(pkg.original_price) : "");
      setBadge(pkg.badge || "");
      setImageUrl(pkg.image_url || "");

      let parsedFeatures = [];
      try {
        parsedFeatures = typeof pkg.features === "string" 
          ? JSON.parse(pkg.features) 
          : pkg.features;
      } catch (e) {
        parsedFeatures = [];
      }
      setFeatures(Array.isArray(parsedFeatures) ? parsedFeatures.join("\n") : "");
    } else {
      setIsEditing(false);
      setEditId(null);
      setName("");
      setDescription("");
      setPrice("");
      setOriginalPrice("");
      setBadge("");
      setImageUrl("");
      setFeatures("");
    }
    setDialogOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const fileName = `${Date.now()}_pkg.${ext}`;
      
      const { error: uploadError } = await supabase.storage
        .from("gallery_media")
        .upload(fileName, file, { contentType: file.type });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("gallery_media")
        .getPublicUrl(fileName);

      setImageUrl(publicUrl);
      toast.success("Gambar berhasil diunggah");
    } catch (err: any) {
      toast.error("Gagal mengunggah gambar: " + err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (!name.trim() || !price.trim() || !description.trim()) {
      toast.error("Nama, deskripsi, dan harga wajib diisi.");
      return;
    }

    setSaving(true);
    const featuresArray = features
      .split("\n")
      .map((f) => f.trim())
      .filter((f) => f !== "");

    const payload = {
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      original_price: originalPrice ? Number(originalPrice) : null,
      badge: badge.trim() || null,
      image_url: imageUrl.trim() || null,
      features: JSON.stringify(featuresArray),
    };

    let error;
    if (isEditing && editId) {
      const { error: updateError } = await supabase
        .from("packages")
        .update(payload)
        .eq("id", editId);
      error = updateError;
    } else {
      const { error: insertError } = await supabase
        .from("packages")
        .insert(payload);
      error = insertError;
    }

    setSaving(false);

    if (error) {
      toast.error("Gagal menyimpan paket: " + error.message);
    } else {
      toast.success(isEditing ? "Paket diperbarui" : "Paket ditambahkan");
      setDialogOpen(false);
      fetchPackages();
    }
  }

  async function handleToggleStatus(pkg: Package) {
    const { error } = await supabase
      .from("packages")
      .update({ is_active: !pkg.is_active })
      .eq("id", pkg.id);

    if (error) {
      toast.error("Gagal merubah status paket: " + error.message);
    } else {
      toast.success(`Paket ${pkg.is_active ? "dinonaktifkan" : "diaktifkan"}`);
      fetchPackages();
    }
  }

  async function handleDelete(pkg: Package) {
    if (!confirm(`Apakah Anda yakin ingin menghapus paket "${pkg.name}" secara permanen?`)) {
      return;
    }

    const { error } = await supabase
      .from("packages")
      .delete()
      .eq("id", pkg.id);

    if (error) {
      toast.error("Gagal menghapus paket: " + error.message);
    } else {
      toast.success("Paket dihapus");
      fetchPackages();
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Manajemen Paket Jasa</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Kelola katalog penawaran paket, harga, badge promo, dan fitur detail untuk klien.
          </p>
        </div>
        <Button onClick={() => handleOpenForm()} className="font-bold shadow-sm self-start md:self-auto">
          <Plus className="size-4 mr-1.5" /> Tambah Paket Baru
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      ) : packages.length === 0 ? (
        <Card className="border-dashed border-2 py-12 text-center">
          <CardContent className="space-y-3">
            <p className="text-muted-foreground text-sm">Belum ada paket jasa terdaftar.</p>
            <Button onClick={() => handleOpenForm()} variant="outline" size="sm">
              Buat Paket Pertama
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {packages.map((pkg) => {
            let featuresArray = [];
            try {
              featuresArray = typeof pkg.features === "string" 
                ? JSON.parse(pkg.features) 
                : pkg.features;
            } catch (e) {
              featuresArray = [];
            }
            
            const hasDiscount = pkg.original_price && pkg.original_price > pkg.price;

            return (
              <Card 
                key={pkg.id} 
                className={`overflow-hidden border border-border/80 shadow-sm flex flex-col justify-between rounded-3xl transition-opacity ${
                  pkg.is_active ? "opacity-100" : "opacity-60 bg-muted/20"
                }`}
              >
                <div>
                  {pkg.image_url ? (
                    <div className="relative aspect-video w-full overflow-hidden border-b bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img 
                        src={pkg.image_url} 
                        alt={pkg.name} 
                        className="w-full h-full object-cover"
                      />
                      {pkg.badge && (
                        <Badge className="absolute top-3 left-3 bg-primary text-primary-foreground font-extrabold text-[10px] tracking-wider uppercase px-2 py-0.5 rounded shadow-sm">
                          {pkg.badge}
                        </Badge>
                      )}
                      {!pkg.is_active && (
                        <Badge className="absolute top-3 right-3 bg-rose-500 text-white font-extrabold text-[10px] tracking-wider uppercase px-2 py-0.5 rounded shadow-sm">
                          Nonaktif
                        </Badge>
                      )}
                    </div>
                  ) : (
                    <div className="relative h-20 bg-gradient-to-r from-primary/10 to-primary/5 border-b flex items-center px-5 justify-between">
                      {pkg.badge ? (
                        <Badge className="bg-primary text-primary-foreground font-extrabold text-[10px] tracking-wider uppercase px-2 py-0.5 rounded">
                          {pkg.badge}
                        </Badge>
                      ) : <Tag className="size-5 text-primary/40" />}
                      {!pkg.is_active && (
                        <Badge className="bg-rose-500 text-white font-extrabold text-[10px] tracking-wider uppercase px-2 py-0.5 rounded">
                          Nonaktif
                        </Badge>
                      )}
                    </div>
                  )}

                  <CardHeader className="pb-3">
                    <CardTitle className="text-xl font-bold tracking-tight">{pkg.name}</CardTitle>
                    <div className="flex flex-col mt-1">
                      {hasDiscount && (
                        <span className="text-xs text-muted-foreground line-through font-medium">
                          {formatRupiah(pkg.original_price!)}
                        </span>
                      )}
                      <span className="text-2xl font-black text-primary">
                        {formatRupiah(pkg.price)}
                      </span>
                    </div>
                    <CardDescription className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {pkg.description}
                    </CardDescription>
                  </CardHeader>

                  {featuresArray && featuresArray.length > 0 && (
                    <CardContent className="pb-4">
                      <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Item Termasuk:</p>
                      <ul className="space-y-1.5 text-xs text-foreground/80 font-medium">
                        {featuresArray.map((feat: string, idx: number) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Check className="size-3.5 text-emerald-500 mt-0.5 shrink-0" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  )}
                </div>

                <CardFooter className="pt-3 border-t bg-muted/10 flex justify-between gap-2">
                  <div className="flex gap-1.5">
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className="size-8 rounded-full" 
                      onClick={() => handleOpenForm(pkg)}
                      title="Edit Paket"
                    >
                      <Edit2 className="size-3.5" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="icon" 
                      className={`size-8 rounded-full ${pkg.is_active ? "text-amber-600 hover:text-amber-700" : "text-emerald-600 hover:text-emerald-700"}`} 
                      onClick={() => handleToggleStatus(pkg)}
                      title={pkg.is_active ? "Sembunyikan Paket" : "Aktifkan Paket"}
                    >
                      {pkg.is_active ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </Button>
                  </div>
                  
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="size-8 rounded-full text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                    onClick={() => handleDelete(pkg)}
                    title="Hapus Paket"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* dialog form tambah/edit */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">
              {isEditing ? "Edit Paket Jasa" : "Tambah Paket Jasa Baru"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Isi data detail paket untuk ditampilkan pada halaman pemesanan klien.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="pkg_name">Nama Paket *</Label>
              <Input
                id="pkg_name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Portrait Studio Premium"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="pkg_price">Harga (Rp) *</Label>
                <Input
                  id="pkg_price"
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Misal: 1500000"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pkg_orig_price">Harga Coret (Rp)</Label>
                <Input
                  id="pkg_orig_price"
                  type="number"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  placeholder="Opsional"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg_badge">Label Promo (Badge)</Label>
              <Input
                id="pkg_badge"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                placeholder="Contoh: Best Seller / Promo Ramadhan"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Foto Cover Paket</Label>
              <div className="flex gap-2 items-center">
                <Input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://example.com/image.jpg atau upload..."
                  className="flex-1"
                />
                <div className="relative">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    id="package_file_upload"
                    disabled={uploading}
                  />
                  <Button 
                    asChild 
                    variant="outline" 
                    className="cursor-pointer size-10 p-0"
                    disabled={uploading}
                  >
                    <label htmlFor="package_file_upload">
                      {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                    </label>
                  </Button>
                </div>
              </div>
              {imageUrl && (
                <div className="mt-2 relative rounded-xl overflow-hidden aspect-video border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg_desc">Deskripsi Singkat *</Label>
              <Textarea
                id="pkg_desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Penjelasan ringkas paket ini..."
                rows={3}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg_features">Fitur Detil (Enter per baris)</Label>
              <Textarea
                id="pkg_features"
                value={features}
                onChange={(e) => setFeatures(e.target.value)}
                placeholder="Contoh:&#10;1 Jam Sesi Foto&#10;1 Fotografer&#10;15 File Foto Edit&#10;Semua Mentahan Google Drive"
                rows={4}
              />
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Simpan Paket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
