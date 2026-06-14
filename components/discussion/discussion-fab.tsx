"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DiscussionPanel } from "@/components/discussion/discussion-panel";

export function DiscussionFAB() {
  const { role } = useAuth();
  const [open, setOpen] = useState(false);
  const [hasSelection, setHasSelection] = useState(false);

  if (!role || role === "owner") return null;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Buka diskusi"
        className="fixed bottom-20 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 md:bottom-6 md:right-6"
      >
        <MessageCircle className="size-6" />
      </button>

      <SheetContent
        side="right"
        className="w-full gap-0 p-0 sm:max-w-md flex flex-col h-full bg-background border-l shadow-2xl"
      >
        {!hasSelection && (
          <SheetHeader className="p-4 border-b shrink-0">
            <SheetTitle className="text-sm font-black">
              {role === "admin" ? "Diskusi Klien" : "Diskusi"}
            </SheetTitle>
          </SheetHeader>
        )}
        <div className="flex-1 min-h-0 flex flex-col">
          <DiscussionPanel onSelectionChange={setHasSelection} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
