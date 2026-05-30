"use client";

import Image from "next/image";
import { FileText, CalendarCheck, Receipt, Package } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Message } from "@/types/discussion";
import { AvatarInitials } from "@/components/ui/avatar-initials";

function TagChip({
  icon: Icon,
  label,
}: {
  icon: typeof CalendarCheck;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-black/10 px-1.5 py-0.5 text-[10px] font-medium dark:bg-white/10">
      <Icon className="size-3" />
      {label}
    </span>
  );
}

export function MessageBubble({
  message,
  mine,
  senderName,
}: {
  message: Message;
  mine: boolean;
  senderName: string;
}) {
  const time = new Date(message.created_at).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (mine) {
    return (
      <div className="flex justify-end my-1">
        <div className="flex flex-col max-w-[75%] items-end">
          <div className="rounded-2xl rounded-tr-none px-3 py-2 text-sm shadow-sm bg-primary text-primary-foreground">
            {(message.booking_id || message.invoice_id || message.package_id) && (
              <div className="mb-1.5 flex flex-wrap gap-1">
                {message.booking_id && <TagChip icon={CalendarCheck} label="Pesanan" />}
                {message.invoice_id && <TagChip icon={Receipt} label="Tagihan" />}
                {message.package_id && <TagChip icon={Package} label="Paket" />}
              </div>
            )}

            {message.attachment_url && message.attachment_type === "image" && (
              <a href={message.attachment_url} target="_blank" rel="noreferrer" className="block my-1">
                <Image
                  src={message.attachment_url}
                  alt={message.attachment_name ?? "Lampiran"}
                  width={220}
                  height={220}
                  className="max-h-56 w-auto rounded-lg object-cover"
                />
              </a>
            )}
            {message.attachment_url && message.attachment_type === "file" && (
              <a
                href={message.attachment_url}
                target="_blank"
                rel="noreferrer"
                className="my-1 flex items-center gap-2 rounded-lg bg-black/10 px-2 py-1.5 dark:bg-white/10"
              >
                <FileText className="size-4 shrink-0" />
                <span className="truncate text-xs">
                  {message.attachment_name ?? "Berkas"}
                </span>
              </a>
            )}

            {message.content && (
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            )}

            <p className="mt-1 text-right text-[9px] font-medium leading-none text-primary-foreground/75">
              {time}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2.5 items-start my-2">
      <AvatarInitials name={senderName} className="size-7 text-[9px] font-black" />
      <div className="flex flex-col max-w-[75%] items-start">
        <span className="text-[10px] font-bold text-muted-foreground mb-0.5 px-1">
          {senderName}
        </span>
        <div className="rounded-2xl rounded-tl-none px-3 py-2 text-sm shadow-sm bg-muted text-foreground">
          {(message.booking_id || message.invoice_id || message.package_id) && (
            <div className="mb-1.5 flex flex-wrap gap-1">
              {message.booking_id && <TagChip icon={CalendarCheck} label="Pesanan" />}
              {message.invoice_id && <TagChip icon={Receipt} label="Tagihan" />}
              {message.package_id && <TagChip icon={Package} label="Paket" />}
            </div>
          )}

          {message.attachment_url && message.attachment_type === "image" && (
            <a href={message.attachment_url} target="_blank" rel="noreferrer" className="block my-1">
              <Image
                src={message.attachment_url}
                alt={message.attachment_name ?? "Lampiran"}
                width={220}
                height={220}
                className="max-h-56 w-auto rounded-lg object-cover"
              />
            </a>
          )}
          {message.attachment_url && message.attachment_type === "file" && (
            <a
              href={message.attachment_url}
              target="_blank"
              rel="noreferrer"
              className="my-1 flex items-center gap-2 rounded-lg bg-black/10 px-2 py-1.5 dark:bg-white/10"
            >
              <FileText className="size-4 shrink-0" />
              <span className="truncate text-xs">
                {message.attachment_name ?? "Berkas"}
              </span>
            </a>
          )}

          {message.content && (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          )}

          <p className="mt-1 text-right text-[9px] font-medium leading-none text-muted-foreground/75">
            {time}
          </p>
        </div>
      </div>
    </div>
  );
}
