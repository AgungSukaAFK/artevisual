"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, Loader2 } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { getOrCreateConversation } from "@/lib/discussion";
import { Button } from "@/components/ui/button";
import { ChatView } from "@/components/discussion/chat-view";
import {
  ConversationList,
  type ConversationSummary,
} from "@/components/discussion/conversation-list";

/** Panel diskusi yang menyesuaikan peran. Dipakai di FAB sheet maupun halaman penuh. */
export function DiscussionPanel({
  onSelectionChange,
}: {
  onSelectionChange?: (hasSelection: boolean) => void;
}) {
  const { profile, role } = useAuth();

  // Klien: satu percakapan, dibuat otomatis.
  const [clientConvId, setClientConvId] = useState<string | null>(null);
  const [loadingConv, setLoadingConv] = useState(false);

  // Admin: pilih percakapan dari daftar.
  const [selected, setSelected] = useState<ConversationSummary | null>(null);

  useEffect(() => {
    if (role === "client") {
      onSelectionChange?.(clientConvId !== null);
    } else {
      onSelectionChange?.(selected !== null);
    }
  }, [role, clientConvId, selected, onSelectionChange]);

  useEffect(() => {
    if (role !== "client" || !profile) return;
    setLoadingConv(true);
    getOrCreateConversation(profile.id)
      .then((id) => setClientConvId(id))
      .finally(() => setLoadingConv(false));
  }, [role, profile]);

  if (!profile) return null;

  // ---- Klien ----
  if (role === "client") {
    if (loadingConv || !clientConvId) {
      return (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </div>
      );
    }
    return <ChatView conversationId={clientConvId} clientId={profile.id} />;
  }

  // ---- Admin ----
  if (selected) {
    return (
      <ChatView
        conversationId={selected.id}
        clientId={selected.clientId}
        onBack={() => setSelected(null)}
      />
    );
  }

  return <ConversationList onSelect={setSelected} selectedId={null} />;
}
