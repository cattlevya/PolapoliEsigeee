import type { NavItem } from "@/components/ui/NavShell";

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Beranda", icon: "home" },
  { href: "/peta", label: "Peta", icon: "map" },
  { href: "/kualitas-udara", label: "Udara", icon: "wind" },
  { href: "/zona", label: "Zona", icon: "shield" },
];

export const BPBD_NAV_ITEMS: NavItem[] = [
  { href: "/bpbd", label: "Command Center", icon: "bpbd" },
  { href: "/bpbd/prakiraan", label: "Prakiraan", icon: "wind" },
  { href: "/bpbd/posko", label: "Kelola Posko", icon: "manage" },
  { href: "/bpbd/model", label: "Performa Model", icon: "model" },
  { href: "/peta", label: "Peta Publik", icon: "map" },
];

export const PIC_NAV_ITEMS: NavItem[] = [
  { href: "/pic", label: "Posko Saya", icon: "pic" },
  { href: "/pic/perbarui", label: "Perbarui", icon: "manage" },
  { href: "/pic/riwayat", label: "Riwayat", icon: "history" },
  { href: "/peta", label: "Peta Publik", icon: "map" },
];
