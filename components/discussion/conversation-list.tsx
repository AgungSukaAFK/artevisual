"use client";

import { useEffect, useState } from "react";
import { User2 } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export type ConversationSummary = {
  id: string;
  clientId: string;
  name: string;
  lastMessageAt: string;
  unread: boolean;
};

export function ConversationList({
  onSelect,
  selectedId,
}: {
  onSelect: (c: ConversationSummary) => void;
  selectedId?: string | null;
}) {
  const supabase = createClient();
  const [items, setItems] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data: convs } = await supabase
        .from("conversations")
        .select("id, client_id, last_message_at, client:profiles(full_name)")
        .order("last_message_at", { ascending: false });

      const { data: unread } = await supabase
        .from("messages")
        .select("conversation_id")
        .eq("is_read", false);

      if (cancelled) return;
      const unreadSet = new Set(
        (unread ?? []).map((m) => (m as { conversation_id: string }).conversation_id),
      );

      setItems(
        (convs ?? []).map((c) => {
          const row = c as unknown as {
            id: string;
            client_id: string;
            last_message_at: string;
            client?: { full_name?: string | null } | null;
          };
          return {
            id: row.id,
            clientId: row.client_id,
            name: row.client?.full_name || "Klien Tanpa Nama",
            lastMessageAt: row.last_message_at,
            unread: unreadSet.has(row.id),
          };
        }),
      );
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <p className="p-4 text-center text-sm text-muted-foreground">
        Memuat percakapan...
      </p>
    );
  }
  if (items.length === 0) {
    return (
      <p className="p-4 text-center text-sm text-muted-foreground">
        Belum ada percakapan.
      </p>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {items.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onSelect(c)}
          className={cn(
            "flex w-full items-center gap-3 border-b px-4 py-3 text-left hover:bg-muted",
            selectedId === c.id && "bg-muted",
          )}
        >
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <User2 className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{c.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {new Date(c.lastMessageAt).toLocaleString("id-ID", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
          {c.unread && <span className="size-2.5 rounded-full bg-primary" />}
        </button>
      ))}
    </div>
  );
}
