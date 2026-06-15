import {
  Home,
  Calendar,
  LayoutGrid,
  Images,
  Settings,
  LayoutDashboard,
  Package,
  Users,
  Mail,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const CLIENT_NAV: NavItem[] = [
  { href: "/home", label: "Beranda", icon: Home },
  { href: "/calendar", label: "Kalender", icon: Calendar },
  { href: "/packages", label: "Paket", icon: LayoutGrid },
  { href: "/gallery", label: "Galeri", icon: Images },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/bookings", label: "Pesanan", icon: Calendar },
  { href: "/admin/packages", label: "Paket", icon: Package },
  { href: "/admin/gallery", label: "Galeri", icon: Images },
  { href: "/admin/users", label: "Klien", icon: Users },
  { href: "/admin/email", label: "Email Blast", icon: Mail },
  { href: "/admin/settings", label: "Pengaturan", icon: Settings },
];

export const OWNER_NAV: NavItem[] = [
  { href: "/admin", label: "Laporan", icon: LayoutDashboard },
  { href: "/admin/bookings", label: "Pesanan", icon: Calendar },
  { href: "/admin/users", label: "Klien", icon: Users },
  { href: "/admin/email", label: "Email", icon: Mail },
  { href: "/admin/settings", label: "Pengaturan", icon: Settings },
];
