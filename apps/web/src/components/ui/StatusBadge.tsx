"use client";

import { AlertTriangle, Ban, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { getAqiColors, getStatusColor } from "@/lib/format";
import type { StatusPosko } from "@/lib/types";

export function StatusPill({ status }: { status: StatusPosko }) {
  const { fill, text } = getStatusColor(status);
  const Icon =
    status === "Aman"
      ? CheckCircle2
      : status === "Waspada"
        ? AlertTriangle
        : status === "Berisiko"
          ? ShieldAlert
          : Ban;

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 px-2.5 py-1 text-xs font-semibold leading-none tracking-tight"
      style={{ backgroundColor: fill, color: text }}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function AqiPill({
  aqi,
  kategori,
  kodeWarna,
  compact = false,
}: {
  aqi: number;
  kategori: string;
  kodeWarna: string;
  compact?: boolean;
}) {
  const { bg, text, border } = getAqiColors(kodeWarna);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold leading-tight"
      style={{ backgroundColor: bg, color: text, borderColor: border }}
    >
      <span className="tabular-nums font-bold">{Math.round(aqi)}</span>
      {!compact && <span>{kategori}</span>}
    </span>
  );
}

export function DemoBadge({ label = "Data contoh" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#C6B3E6] bg-[#E4D4FA] px-2.5 py-0.5 text-[11px] font-semibold text-[#111111]">
      <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function CapacityBar({ terisi, total }: { terisi: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((terisi / total) * 100)) : 100;
  const barColor =
    pct >= 100 ? "var(--status-penuh)" : pct >= 85 ? "var(--status-waspada)" : "var(--lime)";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-[var(--muted)]">
        <span>Keterisian kapasitas</span>
        <span className="tabular-nums font-semibold text-[var(--ink)]">
          {terisi}/{total} jiwa ({pct}%)
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Keterisian posko ${pct} persen`}
        className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--line)]"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}
