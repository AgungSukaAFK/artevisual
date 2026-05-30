"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Plus,
  Loader2,
  Eye,
  EyeOff,
  Trash2,
  Edit2,
  Upload,
  Image as ImageIcon,
  Video as VideoIcon,
  Tag,
  Folder,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import type { GalleryItem } from "@/types";

export default function AdminGalleryPage() {
  const supabase = createClient();

  const [mediaList, setMediaList] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload state
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState("");

  // Edit state
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<GalleryItem | null>(null);
  const [editCaption, setEditCaption] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  async function fetchGallery() {
    setLoading(true);
    const { data, error } = await supabase
      .from("gallery")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      toast.error("Gagal memuat galeri: " + error.message);
    } else if (data) {
      setMediaList(data as GalleryItem[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetchGallery();
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
  }

  function handleOpenUpload() {
    setSelectedFile(null);
    setPreviewUrl(null);
    setCaption("");
    setCategory("");
    setUploadDialogOpen(true);
  }

  async function executeUpload() {
    if (!selectedFile) {
      toast.error("Silakan pilih file terlebih dahulu.");
      return;
    }
    if (!caption.trim() || !category.trim()) {
      toast.error("Label/caption dan kategori wajib diisi.");
      return;
    }

    setUploading(true);
    try {
      const isVideo = selectedFile.type.startsWith("video/");
      const fileExt = selectedFile.name.split(".").pop() ?? (isVideo ? "mp4" : "jpg");
      const fileName = `${Date.now()}_gallery.${fileExt}`;

      // 1. Upload ke Storage
      const { error: uploadError } = await supabase.storage
        .from("gallery_media")
        .upload(fileName, selectedFile, { contentType: selectedFile.type });

      if (uploadError) throw uploadError;

      // 2. Dapatkan Public URL
      const { data: { publicUrl } } = supabase.storage
        .from("gallery_media")
        .getPublicUrl(fileName);

      // 3. Simpan ke Database
      const { error: dbError } = await supabase.from("gallery").insert({
        media_url: publicUrl,
        media_type: isVideo ? "video" : "image",
        caption: caption.trim(),
        category: category.trim(),
        is_active: true,
      });

      if (dbError) throw dbError;

      toast.success("Karya berhasil diunggah ke galeri!");
      setUploadDialogOpen(false);
      fetchGallery();
    } catch (err: any) {
      toast.error("Gagal mengunggah karya: " + err.message);
    } finally {
      setUploading(false);
    }
  }

  function handleOpenEdit(item: GalleryItem) {
    setEditingItem(item);
    setEditCaption(item.caption || "");
    setEditCategory(item.category || "");
    setEditDialogOpen(true);
  }

  async function executeEdit() {
    if (!editingItem) return;
    if (!editCaption.trim() || !editCategory.trim()) {
      toast.error("Label dan kategori tidak boleh kosong.");
      return;
    }

    setSavingEdit(true);
    const { error } = await supabase
      .from("gallery")
      .update({
        caption: editCaption.trim(),
        category: editCategory.trim(),
      })
      .eq("id", editingItem.id);

    setSavingEdit(false);

    if (error) {
      toast.error("Gagal memperbarui karya: " + error.message);
    } else {
      toast.success("Data karya berhasil diubah");
      setEditDialogOpen(false);
      fetchGallery();
    }
  }

  async function handleToggleVisibility(item: GalleryItem) {
    const { error } = await supabase
      .from("gallery")
      .update({ is_active: !item.is_active })
      .eq("id", item.id);

    if (error) {
      toast.error("Gagal mengubah visibilitas: " + error.message);
    } else {
      toast.success(`Karya ${item.is_active ? "disembunyikan" : "ditampilkan"}`);
      fetchGallery();
    }
  }

  async function handleDelete(item: GalleryItem) {
    if (!confirm(`Apakah Anda yakin ingin menghapus karya "${item.caption || "Tanpa Label"}" secara permanen?`)) {
      return;
    }

    try {
      // 1. Ekstrak nama file dari URL untuk dihapus di storage
      const fileName = item.media_url.split("/").pop();
      if (fileName) {
        await supabase.storage.from("gallery_media").remove([fileName]);
      }

      // 2. Hapus di DB
      const { error } = await supabase
        .from("gallery")
        .delete()
        .eq("id", item.id);

      if (error) throw error;

      toast.success("Karya berhasil dihapus permanen");
      fetchGallery();
    } catch (err: any) {
      toast.error("Gagal menghapus karya: " + err.message);
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Portofolio & Galeri</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Unggah dan kelola foto serta video hasil karya pemotretan untuk dipajang di portofolio aplikasi klien.
          </p>
        </div>
        <Button onClick={handleOpenUpload} className="font-bold shadow-sm self-start md:self-auto">
          <Plus className="size-4 mr-1.5" /> Unggah Karya Baru
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <Skeleton className="aspect-square rounded-2xl" />
          <Skeleton className="aspect-square rounded-2xl" />
          <Skeleton className="aspect-square rounded-2xl" />
          <Skeleton className="aspect-square rounded-2xl" />
        </div>
      ) : mediaList.length === 0 ? (
        <Card className="border-dashed border-2 py-12 text-center">
          <CardContent className="space-y-3">
            <p className="text-muted-foreground text-sm">Belum ada karya yang diunggah ke galeri.</p>
            <Button onClick={handleOpenUpload} variant="outline" size="sm">
              Mulai Unggah
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {mediaList.map((item) => {
            const isVideo = item.media_type === "video";
            return (
              <div 
                key={item.id} 
                className={`group relative aspect-square rounded-2xl overflow-hidden border border-border/80 shadow-sm bg-muted flex flex-col justify-between transition-opacity ${
                  item.is_active ? "opacity-100" : "opacity-50"
                }`}
              >
                {isVideo ? (
                  <video 
                    src={item.media_url} 
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    preload="metadata"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img 
                    src={item.media_url} 
                    alt={item.caption || "Portofolio"} 
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}

                {/* Status indicator */}
                <div className="absolute top-2 left-2 flex gap-1 pointer-events-none z-10">
                  <Badge className="bg-black/70 hover:bg-black/70 text-[8px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded flex items-center gap-1 text-white border-none">
                    {isVideo ? <VideoIcon className="size-2" /> : <ImageIcon className="size-2" />}
                    {item.media_type}
                  </Badge>
                  {!item.is_active && (
                    <Badge className="bg-rose-600/90 text-[8px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded text-white border-none">
                      Hidden
                    </Badge>
                  )}
                </div>

                {/* Quick actions overlay (Visible on hover on desktop, or always styled transparently) */}
                <div className="absolute top-2 right-2 flex flex-col gap-1 z-10 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                  <Button 
                    variant="secondary" 
                    size="icon" 
                    className="size-7 rounded-full bg-white/95 hover:bg-white text-foreground shadow-sm"
                    onClick={() => handleToggleVisibility(item)}
                    title={item.is_active ? "Sembunyikan dari Portofolio" : "Tampilkan di Portofolio"}
                  >
                    {item.is_active ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </Button>
                  <Button 
                    variant="secondary" 
                    size="icon" 
                    className="size-7 rounded-full bg-white/95 hover:bg-white text-foreground shadow-sm"
                    onClick={() => handleOpenEdit(item)}
                    title="Edit Detail"
                  >
                    <Edit2 className="size-3.5" />
                  </Button>
                  <Button 
                    variant="destructive" 
                    size="icon" 
                    className="size-7 rounded-full bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
                    onClick={() => handleDelete(item)}
                    title="Hapus"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>

                {/* Info Overlay Bottom */}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 pt-6 flex flex-col justify-end text-white z-10 pointer-events-none">
                  {item.category && (
                    <span className="text-[9px] font-black tracking-wider uppercase text-primary text-emerald-400">
                      {item.category}
                    </span>
                  )}
                  <p className="text-xs font-bold truncate mt-0.5">
                    {item.caption || "Tanpa Label"}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Unggah Karya Baru</DialogTitle>
            <DialogDescription className="text-xs">
              Pilih file foto atau video dari perangkat Anda, lalu isikan keterangan kategori.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Pilih File (Foto / Video) *</Label>
              <div className="flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-6 bg-muted/20 hover:bg-muted/30 transition-colors relative">
                {previewUrl ? (
                  <div className="relative w-full aspect-video rounded-xl overflow-hidden border">
                    {selectedFile?.type.startsWith("video/") ? (
                      <video src={previewUrl} className="w-full h-full object-cover" controls />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                    )}
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl(null);
                      }}
                      className="absolute top-2 right-2 text-xs font-bold h-7 px-2"
                      type="button"
                    >
                      Hapus
                    </Button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center cursor-pointer py-4 w-full h-full">
                    <Upload className="size-8 text-muted-foreground mb-2" />
                    <span className="text-sm font-semibold text-muted-foreground">Pilih file dari komputer</span>
                    <span className="text-xs text-muted-foreground/60 mt-1">PNG, JPG, MP4 s/d 50MB</span>
                    <input 
                      type="file" 
                      accept="image/*,video/*" 
                      onChange={handleFileChange} 
                      className="hidden" 
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="upload_category">Kategori (Event) *</Label>
              <Input
                id="upload_category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Misal: Pre-Wedding, Corporate, Event"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="upload_caption">Label / Caption *</Label>
              <Input
                id="upload_caption"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Misal: Pernikahan di Hotel Indonesia"
              />
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setUploadDialogOpen(false)} disabled={uploading}>
              Batal
            </Button>
            <Button onClick={executeUpload} disabled={uploading || !selectedFile}>
              {uploading && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Unggah Karya
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Edit Detail Karya</DialogTitle>
            <DialogDescription className="text-xs">
              Ubah label caption atau kategori dari karya portofolio ini.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {editingItem && (
              <div className="aspect-video w-full rounded-xl overflow-hidden border bg-muted relative">
                {editingItem.media_type === "video" ? (
                  <video src={editingItem.media_url} className="w-full h-full object-cover" preload="metadata" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={editingItem.media_url} alt="Karya" className="w-full h-full object-cover" />
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit_category">Kategori *</Label>
              <Input
                id="edit_category"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                placeholder="Kategori"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit_caption">Label / Caption *</Label>
              <Input
                id="edit_caption"
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder="Caption"
              />
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditDialogOpen(false)} disabled={savingEdit}>
              Batal
            </Button>
            <Button onClick={executeEdit} disabled={savingEdit}>
              {savingEdit && <Loader2 className="mr-1.5 size-4 animate-spin" />}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
