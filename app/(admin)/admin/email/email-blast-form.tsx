"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Send, Eye, Loader2, ImagePlus } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { sendEmailBlast } from "./actions";

type EmailImage = { id: number; url: string };

const IMG_MARKER = /\[\[img:(\d+)\]\]/g;

export function EmailBlastForm({ recipientCount }: { recipientCount: number }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [images, setImages] = useState<EmailImage[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();

  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const supabase = createClient();

  function insertAtCursor(snippet: string) {
    const el = bodyRef.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    const next = body.slice(0, start) + snippet + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = start + snippet.length;
      el?.setSelectionRange(pos, pos);
    });
  }

  async function handleImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // reset agar file sama bisa dipilih lagi
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("File harus berupa gambar.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran gambar maksimal 5 MB.");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const fileName = `${Date.now()}_emailblast.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("gallery_media")
        .upload(fileName, file, { contentType: file.type });
      if (upErr) throw upErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from("gallery_media").getPublicUrl(fileName);

      const id = images.reduce((max, i) => Math.max(max, i.id), 0) + 1;
      setImages((prev) => [...prev, { id, url: publicUrl }]);
      insertAtCursor(`\n[[img:${id}]]\n`);
      toast.success("Gambar disisipkan.");
    } catch (err) {
      toast.error(
        "Gagal mengunggah gambar: " +
          (err instanceof Error ? err.message : "tidak diketahui"),
      );
    } finally {
      setUploading(false);
    }
  }

  function handleSend() {
    if (subject.trim().length < 3) {
      toast.error("Subjek terlalu pendek.");
      return;
    }
    if (body.trim().length < 10) {
      toast.error("Isi email terlalu pendek.");
      return;
    }
    if (
      !confirm(
        `Kirim email ini ke ${recipientCount} penerima aktif? Tindakan ini tidak bisa dibatalkan.`,
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await sendEmailBlast(subject, body, images);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Terkirim ke ${res.sent} dari ${res.total} penerima` +
          (res.failed > 0 ? ` (${res.failed} gagal).` : "."),
      );
      setSubject("");
      setBody("");
      setImages([]);
      setShowPreview(false);
    });
  }

  const busy = pending || uploading;
  const imgById = new Map(images.map((i) => [i.id, i.url]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tulis Email Promosi</CardTitle>
        <CardDescription>
          Akan dikirim ke{" "}
          <span className="font-semibold text-foreground">
            {recipientCount}
          </span>{" "}
          penerima yang masih berlangganan. Setiap email otomatis menyertakan
          link berhenti berlangganan.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="subject">Subjek</Label>
          <Input
            id="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Promo spesial bulan ini! 📸"
            disabled={busy}
            maxLength={150}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="body">Isi Email</Label>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleImageSelected}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              {uploading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <ImagePlus className="size-4" />
              )}
              Sisipkan Gambar
            </Button>
          </div>
          <Textarea
            ref={bodyRef}
            id="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              "Halo!\n\nKami punya kabar gembira untukmu...\n\nSatu baris kosong = paragraf baru."
            }
            rows={10}
            disabled={busy}
          />
          <p className="text-xs text-muted-foreground">
            Teks biasa, satu baris kosong = paragraf baru. Gambar muncul sebagai
            penanda{" "}
            <code className="rounded bg-muted px-1">[[img:1]]</code> — pindahkan
            penanda itu ke mana saja untuk mengatur posisi gambar.
          </p>
        </div>

        {showPreview && (
          <div className="space-y-2">
            <Label>Pratinjau</Label>
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="mb-3 text-sm font-bold">
                {subject || "(tanpa subjek)"}
              </p>
              <div className="space-y-3 text-sm leading-relaxed">
                {renderPreview(body, imgById)}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowPreview((v) => !v)}
            disabled={busy}
          >
            <Eye className="size-4" />
            {showPreview ? "Sembunyikan Pratinjau" : "Pratinjau"}
          </Button>
          <Button type="button" onClick={handleSend} disabled={busy}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
            {pending ? "Mengirim..." : `Kirim ke ${recipientCount} penerima`}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Render body (teks + penanda gambar) menjadi elemen pratinjau. */
function renderPreview(body: string, imgById: Map<number, string>) {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  IMG_MARKER.lastIndex = 0;
  let m: RegExpExecArray | null;

  const pushText = (text: string) => {
    text
      .split(/\n{2,}/)
      .filter((p) => p.trim())
      .forEach((p) =>
        nodes.push(
          <p key={`t${key++}`} className="whitespace-pre-line">
            {p}
          </p>,
        ),
      );
  };

  while ((m = IMG_MARKER.exec(body)) !== null) {
    pushText(body.slice(last, m.index));
    const url = imgById.get(Number(m[1]));
    if (url) {
      nodes.push(
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`i${key++}`}
          src={url}
          alt=""
          className="max-w-full rounded-md"
        />,
      );
    }
    last = m.index + m[0].length;
  }
  pushText(body.slice(last));

  return nodes.length > 0 ? nodes : <p className="text-muted-foreground">—</p>;
}
