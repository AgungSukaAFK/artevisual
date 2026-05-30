"use client";

import { cn } from "@/lib/utils";

export function getInitials(name: string) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

const AVATAR_COLORS = [
  "bg-red-500 text-white",
  "bg-orange-500 text-white",
  "bg-amber-500 text-black",
  "bg-emerald-500 text-white",
  "bg-teal-500 text-white",
  "bg-blue-500 text-white",
  "bg-indigo-500 text-white",
  "bg-purple-500 text-white",
  "bg-pink-500 text-white",
  "bg-rose-500 text-white",
];

export function getAvatarColor(name: string) {
  if (!name) return "bg-muted text-muted-foreground";
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_COLORS.length;
  return AVATAR_COLORS[index];
}

interface AvatarProps {
  name: string;
  className?: string;
}

export function AvatarInitials({
  name,
  className = "size-8 text-[11px] font-black",
}: AvatarProps) {
  const initials = getInitials(name);
  const colorClass = getAvatarColor(name);
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full uppercase tracking-wider select-none font-black",
        colorClass,
        className,
      )}
    >
      {initials}
    </div>
  );
}
