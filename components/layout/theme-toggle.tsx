"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon, Monitor } from "lucide-react";

import { Button } from "@/components/ui/button";

export function ThemeToggle({ collapsed = false }: { collapsed?: boolean }) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <Button variant="ghost" size="sm" className="w-full justify-start gap-2">
        <Monitor className="size-4" />
        {!collapsed && <span>Tema</span>}
      </Button>
    );
  }

  const cycle = () => {
    if (theme === "system") setTheme("light");
    else if (theme === "light") setTheme("dark");
    else setTheme("system");
  };

  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const label = theme === "dark" ? "Gelap" : theme === "light" ? "Terang" : "Sistem";

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={cycle}
      className="w-full justify-start gap-2"
      title={`Tema: ${label}`}
    >
      <Icon className="size-4" />
      {!collapsed && <span>{label}</span>}
    </Button>
  );
}
