"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  ClipboardCheck,
  History,
  Home,
  LogIn,
  LogOut,
  Map as MapIcon,
  Moon,
  Shield,
  SlidersHorizontal,
  Sun,
  Wind,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useUi } from "@/lib/providers";

export interface NavItem {
  href: string;
  label: string;
  icon: "home" | "map" | "wind" | "shield" | "bpbd" | "model" | "manage" | "pic" | "history";
}

function getIcon(kind: NavItem["icon"]) {
  switch (kind) {
    case "home":
      return Home;
    case "map":
      return MapIcon;
    case "wind":
      return Wind;
    case "shield":
      return Shield;
    case "bpbd":
      return Activity;
    case "model":
      return BarChart3;
    case "manage":
      return SlidersHorizontal;
    case "pic":
      return ClipboardCheck;
    case "history":
      return History;
  }
}

export function NavShell({
  items,
  alertCount = 0,
  onBellClick,
  showDarkToggle = false,
  children,
}: {
  items: NavItem[];
  alertCount?: number;
  onBellClick?: () => void;
  showDarkToggle?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useUi();

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--paper)] text-[var(--ink)] md:flex-row">
      <header className="sticky top-0 z-[850] flex h-14 items-center justify-between border-b border-[var(--line)] bg-[var(--surface)] px-4 md:hidden">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 text-base font-extrabold tracking-tight text-[var(--ink)]"
        >
          <svg viewBox="0 0 64 64" className="h-8 w-8 shrink-0" aria-hidden="true">
            <rect width="64" height="64" rx="16" fill="#111111" />
            <path
              d="M15 39 A20 20 0 1 1 49 39"
              fill="none"
              stroke="#C6F432"
              strokeWidth="5"
              strokeLinecap="butt"
            />
            <path
              d="M21 36 A13 13 0 1 1 43 36"
              fill="none"
              stroke="#C6F432"
              strokeWidth="5"
              strokeLinecap="butt"
            />
            <path
              d="M16 47 L32 31 L48 47"
              fill="none"
              stroke="#C6F432"
              strokeWidth="6.5"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          </svg>
          <span>Raksaka</span>
        </Link>

        <div className="flex items-center gap-2">
          {onBellClick && (
            <button
              type="button"
              onClick={onBellClick}
              aria-label={`Buka notifikasi peringatan (${alertCount})`}
              className="relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {alertCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E5484D] px-1 text-[10px] font-bold text-white tabular-nums">
                  {alertCount}
                </span>
              )}
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-1.5">
              <Link
                href={user.peran === "bpbd" ? "/bpbd" : "/pic"}
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-bold text-[var(--ink)]"
              >
                {user.peran.toUpperCase()}
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  router.push("/masuk");
                }}
                aria-label="Keluar akun"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Link
              href="/masuk"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Masuk Petugas</span>
            </Link>
          )}
        </div>
      </header>

      <aside
        aria-label="Navigasi utama desktop"
        className="hidden md:flex md:w-[72px] md:shrink-0 md:flex-col md:items-center md:justify-between md:border-r md:border-[var(--line)] md:bg-[var(--surface)] md:py-4"
      >
        <div className="flex flex-col items-center gap-3">
          <Link
            href="/"
            title="Raksaka: Beranda Publik"
            aria-label="Raksaka: Beranda Publik"
            className="flex h-11 w-11 items-center justify-center rounded-[14px]"
          >
            <svg viewBox="0 0 64 64" className="h-11 w-11" aria-hidden="true">
              <rect width="64" height="64" rx="16" fill="#111111" />
              <path
                d="M15 39 A20 20 0 1 1 49 39"
                fill="none"
                stroke="#C6F432"
                strokeWidth="5"
                strokeLinecap="butt"
              />
              <path
                d="M21 36 A13 13 0 1 1 43 36"
                fill="none"
                stroke="#C6F432"
                strokeWidth="5"
                strokeLinecap="butt"
              />
              <path
                d="M16 47 L32 31 L48 47"
                fill="none"
                stroke="#C6F432"
                strokeWidth="6.5"
                strokeLinecap="square"
                strokeLinejoin="miter"
              />
            </svg>
          </Link>

          <nav aria-label="Tautan utama" className="mt-2 flex flex-col items-center gap-2">
            {items.map((item) => {
              const Icon = getIcon(item.icon);
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-11 w-11 items-center justify-center rounded-[12px] transition-colors ${
                    active
                      ? "bg-[#111111] text-[#C6F432] shadow-sm"
                      : "text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2">
          {onBellClick && (
            <button
              type="button"
              onClick={onBellClick}
              aria-label={`Buka notifikasi peringatan (${alertCount})`}
              title="Peringatan sistem"
              className="relative flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              {alertCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E5484D] px-1 text-[10px] font-bold text-white tabular-nums">
                  {alertCount}
                </span>
              )}
            </button>
          )}

          {showDarkToggle && (
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
              title="Ubah tema Command Center"
              className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              {darkMode ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/masuk");
              }}
              aria-label="Keluar akun"
              title={`Keluar (${user.email})`}
              className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <Link
              href="/masuk"
              aria-label="Masuk petugas BPBD atau PIC"
              title="Masuk Petugas"
              className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              <LogIn className="h-5 w-5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </main>

      <nav
        aria-label="Navigasi seluler"
        className="fixed inset-x-0 bottom-0 z-[900] grid grid-cols-4 gap-1 border-t border-[var(--line)] bg-[var(--surface)] px-2 pb-[calc(0.375rem+env(safe-area-inset-bottom))] pt-1.5 md:hidden"
      >
        {items.slice(0, 4).map((item) => {
          const Icon = getIcon(item.icon);
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-[12px] px-1 text-[11px] font-semibold transition-colors ${
                active ? "text-[var(--ink)]" : "text-[var(--muted)]"
              }`}
            >
              <span
                className={`mb-0.5 flex items-center justify-center rounded-full px-3.5 py-1 ${
                  active ? "bg-[#111111] text-[#C6F432]" : ""
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
