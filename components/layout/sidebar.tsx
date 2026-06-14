"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import {
  CLIENT_NAV,
  ADMIN_NAV,
  OWNER_NAV,
} from "@/components/layout/nav-items";
import { AvatarInitials } from "@/components/ui/avatar-initials";

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar() {
  const pathname = usePathname();
  const { profile } = useAuth();
  const isAdminArea = pathname.startsWith("/admin");
  const items = isAdminArea
    ? profile?.role === "owner"
      ? OWNER_NAV
      : ADMIN_NAV
    : CLIENT_NAV;

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r bg-card md:flex">
      <div className="border-b p-6">
        <h1 className="text-xl font-black tracking-tight">Arte Visual</h1>
        <p className="text-xs text-muted-foreground">by J_Art Photography</p>
      </div>

      <nav className="flex-1 space-y-1 p-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3 border-t p-4">
        {profile && (
          <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl bg-muted/20 border border-border/40">
            <AvatarInitials
              name={profile.full_name ?? "Pengguna"}
              className="size-9 text-xs"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-black text-foreground">
                {profile.full_name ?? "Pengguna"}
              </p>
              <p className="truncate text-[10px] text-muted-foreground leading-normal mt-0.5">
                {profile.email}
              </p>
            </div>
          </div>
        )}
        <ThemeToggle />
      </div>
    </aside>
  );
}
