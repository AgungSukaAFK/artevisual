"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Paperclip, X, Loader2, ImageIcon, FileText, Sparkles, Trash2, ChevronLeft } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { AvatarInitials } from "@/components/ui/avatar-initials";
import { createClient } from "@/lib/supabase/client";
import {
  uploadAttachment,
  attachmentTypeFromFile,
} from "@/lib/discussion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MessageBubble } from "@/components/discussion/message-bubble";
import { TagPicker } from "@/components/discussion/tag-picker";
import type { Message, TagState } from "@/types/discussion";

const EMPTY_TAG: TagState = {
  bookingId: null,
  invoiceId: null,
  packageId: null,
};

interface QuickTemplate {
  id: string;
  label: string;
  text: string;
}

const DEFAULT_TEMPLATES: QuickTemplate[] = [
  {
    id: "dp-50",
    label: "DP 50% (Online Meeting)",
    text: "Halo Kak! Terkait pembayaran DP sebesar 50%, sesi konsultasi dan koordinasi sebelum acara akan dilaksanakan secara online (virtual) melalui Zoom/Google Meet. Silakan informasikan waktu luang Kakak ya.",
  },
  {
    id: "dp-80",
    label: "DP 80%+ (Offline Meeting)",
    text: "Halo Kak! Terkait pembayaran DP sebesar 80% ke atas, sesi konsultasi dan koordinasi sebelum acara dapat dilaksanakan secara offline (pertemuan tatap muka) langsung di lokasi yang disepakati. Silakan jadwalkan tempat dan waktunya ya.",
  },
];

export function ChatView({
  conversationId,
  clientId,
  onBack,
}: {
  conversationId: string;
  clientId: string;
  onBack?: () => void;
}) {
  const { user, role, profile } = useAuth();
  const supabase = createClient();

  const [messages, setMessages] = useState<Message[]>([]);
  const [clientProfile, setClientProfile] = useState<{ full_name: string | null; email: string | null } | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [templates, setTemplates] = useState<QuickTemplate[]>([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newText, setNewText] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // Load client profile for admin header/fallback sender name
  useEffect(() => {
    if (!clientId) {
      setLoadingProfile(false);
      return;
    }
    async function loadProfile() {
      setLoadingProfile(true);
      try {
        const { data } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", clientId)
          .maybeSingle();
        if (data) {
          setClientProfile(data);
        }
      } catch (err) {
        console.error("Error loading client profile:", err);
      } finally {
        setLoadingProfile(false);
      }
    }
    loadProfile();
  }, [clientId, supabase]);

  // Load templates on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("quick_chat_templates");
      if (stored) {
        try {
          setTemplates(JSON.parse(stored));
        } catch {
          setTemplates(DEFAULT_TEMPLATES);
        }
      } else {
        setTemplates(DEFAULT_TEMPLATES);
        localStorage.setItem("quick_chat_templates", JSON.stringify(DEFAULT_TEMPLATES));
      }
    }
  }, []);

  const saveTemplates = (newTemplates: QuickTemplate[]) => {
    setTemplates(newTemplates);
    localStorage.setItem("quick_chat_templates", JSON.stringify(newTemplates));
  };

  const addTemplate = () => {
    if (!newLabel.trim() || !newText.trim()) return;
    const added: QuickTemplate = {
      id: Date.now().toString(),
      label: newLabel.trim(),
      text: newText.trim(),
    };
    saveTemplates([...templates, added]);
    setNewLabel("");
    setNewText("");
    setIsAdding(false);
  };

  const deleteTemplate = (id: string) => {
    const filtered = templates.filter((t) => t.id !== id);
    saveTemplates(filtered);
  };
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [tags, setTags] = useState<TagState>(EMPTY_TAG);
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  function scrollToBottom() {
    requestAnimationFrame(() =>
      bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
    );
  }

  // Muat pesan + tandai dibaca + realtime.
  useEffect(() => {
    if (!conversationId || !user) return;
    let cancelled = false;

    async function load() {
      const { data } = await supabase
        .from("messages")
        .select(`
          *,
          sender:profiles (
            full_name
          )
        `)
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });
      if (cancelled) return;
      setMessages((data as Message[]) ?? []);
      setLoading(false);
      scrollToBottom();

      // Tandai pesan dari lawan bicara sebagai dibaca.
      await supabase
        .from("messages")
        .update({ is_read: true })
        .eq("conversation_id", conversationId)
        .neq("sender_id", user!.id)
        .eq("is_read", false);
    }
    load();

    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
          );
          scrollToBottom();
          if (msg.sender_id !== user!.id) {
            supabase
              .from("messages")
              .update({ is_read: true })
              .eq("id", msg.id)
              .then(() => {});
          }
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, user?.id]);

  function getSenderName(m: Message) {
    if (m.sender_id === user?.id) {
      return profile?.full_name ?? "Saya";
    }
    if (m.sender?.full_name) {
      return m.sender.full_name;
    }
    if (role === "admin") {
      return clientProfile?.full_name ?? "Klien";
    } else {
      return "Admin Support";
    }
  }

  const hasTag = tags.bookingId || tags.invoiceId || tags.packageId;
  const canSend = (text.trim() || file || hasTag) && !sending;

  async function handleSend() {
    if (!user || !canSend) return;
    setSending(true);
    try {
      let attachmentUrl: string | null = null;
      let attachmentType: "image" | "file" | null = null;
      let attachmentName: string | null = null;

      if (file) {
        attachmentUrl = await uploadAttachment(file, conversationId);
        attachmentType = attachmentTypeFromFile(file);
        attachmentName = file.name;
      }

      const { error } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: text.trim() || null,
        booking_id: tags.bookingId,
        invoice_id: tags.invoiceId,
        package_id: tags.packageId,
        attachment_url: attachmentUrl,
        attachment_type: attachmentType,
        attachment_name: attachmentName,
      });
      if (error) throw error;

      setText("");
      setTags(EMPTY_TAG);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch {
      // diabaikan — biarkan input tetap agar bisa dicoba lagi
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Header Chat */}
      <div className="flex items-center gap-3 border-b pl-4 pr-12 py-2.5 bg-card shrink-0 shadow-sm z-10">
        {onBack && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="size-8 -ml-1 shrink-0"
          >
            <ChevronLeft className="size-5" />
          </Button>
        )}
        <AvatarInitials
          name={role === "admin" ? (clientProfile?.full_name || "Klien Tanpa Nama") : "Arte Visual"}
          className="size-9 text-xs"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-xs font-black leading-tight text-foreground truncate">
            {role === "admin"
              ? (loadingProfile ? "Memuat nama..." : (clientProfile?.full_name || "Klien Tanpa Nama"))
              : "Arte Visual Support (Admin)"}
          </h2>
          <p className="text-[10px] text-muted-foreground mt-0.5 leading-normal truncate">
            {role === "admin"
              ? (loadingProfile ? "Memuat email..." : (clientProfile?.email || "Tidak ada email"))
              : "Tanya admin seputar pesananmu"}
          </p>
        </div>
      </div>
      {showTemplates && role === "admin" && (
        <div className="absolute bottom-[72px] right-4 z-50 w-80 max-h-[380px] flex flex-col rounded-2xl border bg-card p-4 shadow-xl">
          <div className="flex items-center justify-between border-b pb-2 mb-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-muted-foreground">Template Pesan</h3>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="text-muted-foreground hover:text-foreground text-xs font-bold"
            >
              Tutup
            </button>
          </div>

          {!isAdding ? (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {templates.map((t) => (
                <div key={t.id} className="group relative rounded-xl border bg-muted/20 p-2.5 transition-colors hover:bg-muted/80">
                  <button
                    type="button"
                    onClick={() => {
                      setText(t.text);
                      setShowTemplates(false);
                    }}
                    className="block w-full text-left"
                  >
                    <span className="block text-xs font-black text-primary mb-1">{t.label}</span>
                    <span className="block text-[11px] text-muted-foreground leading-normal line-clamp-3">{t.text}</span>
                  </button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteTemplate(t.id)}
                    className="absolute right-1.5 top-1.5 size-6 rounded-md p-0 text-muted-foreground opacity-0 hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="size-3" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-xs font-bold rounded-lg mt-2"
                onClick={() => setIsAdding(true)}
              >
                + Buat Template Baru
              </Button>
            </div>
          ) : (
            <div className="space-y-3 flex-1 overflow-y-auto pr-1">
              <div className="space-y-1">
                <Label htmlFor="template-label" className="text-[10px] font-black uppercase text-muted-foreground">Nama/Label Template</Label>
                <Input
                  id="template-label"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Contoh: DP 50% Online"
                  className="h-8 text-xs rounded-lg"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="template-text" className="text-[10px] font-black uppercase text-muted-foreground">Isi Pesan Template</Label>
                <textarea
                  id="template-text"
                  value={newText}
                  onChange={(e) => setNewText(e.target.value)}
                  placeholder="Ketik isi template pesan..."
                  rows={4}
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring leading-relaxed"
                />
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsAdding(false)}
                  className="text-xs h-8 font-bold"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={addTemplate}
                  disabled={!newLabel.trim() || !newText.trim()}
                  className="text-xs h-8 font-bold rounded-lg"
                >
                  Simpan
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Memuat pesan...
          </p>
        ) : messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Belum ada pesan. Mulai percakapan.
          </p>
        ) : (
          messages.map((m) => (
            <MessageBubble
              key={m.id}
              message={m}
              mine={m.sender_id === user?.id}
              senderName={getSenderName(m)}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t p-3">
        {(file || hasTag) && (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {file && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs">
                {attachmentTypeFromFile(file) === "image" ? (
                  <ImageIcon className="size-3.5" />
                ) : (
                  <FileText className="size-3.5" />
                )}
                <span className="max-w-32 truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                >
                  <X className="size-3.5" />
                </button>
              </span>
            )}
            {hasTag && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2 py-1 text-xs text-accent-foreground">
                Konteks tertaut
                <button type="button" onClick={() => setTags(EMPTY_TAG)}>
                  <X className="size-3.5" />
                </button>
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-1">
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => fileRef.current?.click()}
            title="Lampirkan berkas"
          >
            <Paperclip className="size-5" />
          </Button>
          <TagPicker clientId={clientId} value={tags} onChange={setTags} />
          {role === "admin" && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setShowTemplates(!showTemplates);
                setIsAdding(false);
              }}
              title="Template Pesan Cepat"
              className={showTemplates ? "bg-accent text-accent-foreground" : ""}
            >
              <Sparkles className="size-5 text-amber-500 fill-amber-500/25 animate-pulse" />
            </Button>
          )}
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Tulis pesan..."
            className="flex-1"
          />
          <Button
            type="button"
            size="icon"
            onClick={handleSend}
            disabled={!canSend}
          >
            {sending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
