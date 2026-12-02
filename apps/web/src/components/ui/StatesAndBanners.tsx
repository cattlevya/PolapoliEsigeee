"use client";

import { AlertTriangle, Info, ShieldAlert, WifiOff } from "lucide-react";

export function AlertBanner({
  tingkat,
  judul,
  pesan,
}: {
  tingkat: "darurat" | "waspada" | "info";
  judul: string;
  pesan: string;
}) {
  const styles =
    tingkat === "darurat"
      ? "border-[#9E2226] bg-[#E5484D]/12 text-[var(--ink)]"
      : tingkat === "waspada"
        ? "border-[#B57414] bg-[#F2A93B]/15 text-[var(--ink)]"
        : "border-[var(--line)] bg-[#E4D4FA]/45 text-[#111111]";

  const Icon = tingkat === "darurat" ? ShieldAlert : tingkat === "waspada" ? AlertTriangle : Info;

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-[12px] border px-3.5 py-2.5 text-sm ${styles}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug">{judul}</p>
        <p className="text-xs opacity-90">{pesan}</p>
      </div>
    </div>
  );
}

export function OfflineBar({
  isOnline,
  dataUsang,
  umurMenit,
  queuedCount = 0,
}: {
  isOnline: boolean;
  dataUsang?: boolean;
  umurMenit?: number;
  queuedCount?: number;
}) {
  if (isOnline && !dataUsang && queuedCount === 0) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B57414] bg-[#F2A93B]/20 px-4 py-2 text-xs font-medium text-[var(--ink)]"
    >
      <div className="flex items-center gap-2">
        <WifiOff className="h-4 w-4 shrink-0 text-[#9E2226]" aria-hidden="true" />
        {!isOnline ? (
          <span>
            Mode luring: koneksi internet terputus. Perubahan PIC disimpan ke antrean lokal.
          </span>
        ) : dataUsang ? (
          <span>
            Data atmosfer terakhir berumur {umurMenit ?? ">120"} menit (data usang). Menampilkan
            data terakhir yang tersedia.
          </span>
        ) : null}
      </div>
      {queuedCount > 0 && (
        <span className="rounded-full bg-[#111111] px-2.5 py-0.5 font-semibold text-white tabular-nums">
          {queuedCount} pembaruan menunggu sinkronisasi
        </span>
      )}
    </div>
  );
}

export function SkeletonBlock({ className = "h-20 w-full" }: { className?: string }) {
  return <div className={`animate-pulse rounded-[12px] bg-[var(--line)]/70 ${className}`} />;
}

export function EmptyState({
  judul,
  deskripsi,
  aksi,
}: {
  judul: string;
  deskripsi: string;
  aksi?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[var(--line)] bg-[var(--surface)] px-5 py-8 text-center">
      <p className="text-sm font-bold text-[var(--ink)]">{judul}</p>
      <p className="mt-1 max-w-sm text-xs text-[var(--muted)]">{deskripsi}</p>
      {aksi && <div className="mt-4">{aksi}</div>}
    </div>
  );
}
