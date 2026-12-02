"use client";

import { Copy, Navigation, Phone, X } from "lucide-react";
import { buildGoogleMapsRouteUrl, formatRelativeTime } from "@/lib/format";
import { useUi } from "@/lib/providers";
import type { AqiCurrent, PoskoProperties } from "@/lib/types";
import { DemoBadge, StatusPill } from "./StatusBadge";

export function FloatingDetailCard({
  posko,
  aqiCurrent,
  onClose,
  primaryActionLabel,
  onPrimaryAction,
}: {
  posko: PoskoProperties;
  aqiCurrent?: AqiCurrent | null;
  onClose?: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
}) {
  const { pushToast } = useUi();
  const isPhone = posko.kontak_pic.startsWith("0") || posko.kontak_pic.startsWith("+");

  const handleCopyContact = async () => {
    try {
      await navigator.clipboard.writeText(posko.kontak_pic);
      pushToast("info", `Kontak "${posko.kontak_pic}" disalin.`);
    } catch {
      pushToast("info", `Kontak PIC: ${posko.kontak_pic}`);
    }
  };
  return (
    <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)]/95 p-4 shadow-[var(--shadow-float)] backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={posko.status_tampil} />
          <h3 className="text-sm font-extrabold text-[var(--ink)]">{posko.nama_posko}</h3>
          {posko.is_demo && <DemoBadge />}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kartu detail posko"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div>
          <p className="text-[11px] font-medium text-[var(--muted)]">Wilayah</p>
          <p className="truncate text-xs font-bold text-[var(--ink)]">{posko.wilayah}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[var(--muted)]">Jarak Kawah</p>
          <p className="text-xs font-bold tabular-nums text-[var(--ink)]">
            {posko.jarak_kawah_km} km
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[var(--muted)]">Sisa Kapasitas</p>
          <p className="text-xs font-bold tabular-nums text-[var(--ink)]">
            {posko.sisa_kapasitas} / {posko.kapasitas_total}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[var(--muted)]">AQI wilayah</p>
          <p className="text-xs font-bold tabular-nums text-[var(--ink)]">
            {aqiCurrent ? `${Math.round(aqiCurrent.aqi_us)} (${aqiCurrent.kategori})` : "-"}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-[var(--muted)]">Pembaruan</p>
          <p className="text-xs font-bold text-[var(--ink)]">
            {formatRelativeTime(posko.diperbarui_pada)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {isPhone ? (
          <a
            href={`tel:${posko.kontak_pic}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Telepon PIC ({posko.kontak_pic})</span>
          </a>
        ) : (
          <button
            type="button"
            onClick={() => void handleCopyContact()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Salin Kontak ({posko.kontak_pic})</span>
          </button>
        )}

        <a
          href={buildGoogleMapsRouteUrl(posko.latitude, posko.longitude)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--line)]"
        >
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Buka Rute</span>
        </a>

        {primaryActionLabel && onPrimaryAction && (
          <button
            type="button"
            onClick={onPrimaryAction}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-semibold text-[#C6F432] hover:opacity-90"
          >
            {primaryActionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
