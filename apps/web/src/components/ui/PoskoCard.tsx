"use client";

import { ChevronRight, Copy, Hospital, MapPin, Navigation, Phone } from "lucide-react";
import { buildGoogleMapsRouteUrl, formatRelativeTime } from "@/lib/format";
import { useUi } from "@/lib/providers";
import type { PoskoProperties } from "@/lib/types";
import { CapacityBar, DemoBadge, StatusPill } from "./StatusBadge";

export function PoskoCard({
  posko,
  selected,
  onSelect,
  onDetailClick,
  jarakPenggunaKm,
}: {
  posko: PoskoProperties;
  selected: boolean;
  onSelect: () => void;
  onDetailClick?: () => void;
  jarakPenggunaKm?: number | null;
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
  if (!selected) {
    return (
      <button
        type="button"
        onClick={onSelect}
        className="w-full rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3.5 text-left shadow-sm transition-all hover:border-[#111111]/40"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[var(--ink)]">{posko.nama_posko}</p>
            <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
              {posko.wilayah} · <span className="tabular-nums">{posko.jarak_kawah_km} km</span> dr
              kawah
            </p>
          </div>
          <StatusPill status={posko.status_tampil} />
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span className="tabular-nums font-medium text-[var(--ink)]">
            Sisa {posko.sisa_kapasitas} tempat
          </span>
          <div className="flex items-center gap-1.5">
            {posko.fasilitas_medis && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--paper)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink)]">
                <Hospital className="h-3 w-3" aria-hidden="true" />
                Medis
              </span>
            )}
            {posko.is_demo && <DemoBadge />}
          </div>
        </div>
      </button>
    );
  }

  return (
    <div className="rounded-[16px] border-2 border-[#111111] bg-[var(--surface)] p-4 shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {posko.is_demo && <DemoBadge />}
            {posko.fasilitas_medis && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--paper)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink)]">
                <Hospital className="h-3 w-3" aria-hidden="true" />
                Ada Faskes
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-bold leading-snug text-[var(--ink)]">
            {posko.nama_posko}
          </h3>
          <p className="text-xs text-[var(--muted)]">{posko.wilayah}</p>
        </div>
        <StatusPill status={posko.status_tampil} />
      </div>

      <div className="mt-3">
        <CapacityBar terisi={posko.jumlah_pengungsi} total={posko.kapasitas_total} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 rounded-[12px] bg-[var(--paper)] p-2.5 text-xs">
        <div>
          <p className="text-[11px] text-[var(--muted)]">Jarak Kawah</p>
          <p className="font-bold tabular-nums text-[var(--ink)]">{posko.jarak_kawah_km} km</p>
        </div>
        <div>
          <p className="text-[11px] text-[var(--muted)]">Sisa Tempat</p>
          <p className="font-bold tabular-nums text-[var(--ink)]">{posko.sisa_kapasitas} jiwa</p>
        </div>
        <div>
          <p className="text-[11px] text-[var(--muted)]">Logistik</p>
          <p className="font-bold text-[var(--ink)]">{posko.status_logistik}</p>
        </div>
      </div>

      {jarakPenggunaKm !== null && jarakPenggunaKm !== undefined && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--muted)]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ink)]" aria-hidden="true" />
          <span>
            Jarak dari lokasi Anda:{" "}
            <strong className="tabular-nums text-[var(--ink)]">
              {jarakPenggunaKm.toFixed(1)} km
            </strong>
          </span>
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111] text-xs font-bold text-[#C6F432]">
            PIC
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--ink)]">{posko.kontak_pic}</p>
            <p className="text-[11px] text-[var(--muted)]">
              Diperbarui {formatRelativeTime(posko.diperbarui_pada)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isPhone ? (
            <a
              href={`tel:${posko.kontak_pic}`}
              aria-label={`Telepon PIC ${posko.nama_posko}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => void handleCopyContact()}
              aria-label={`Salin kontak PIC ${posko.nama_posko}`}
              title={`Salin: ${posko.kontak_pic}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
            >
              <Copy className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <a
            href={buildGoogleMapsRouteUrl(posko.latitude, posko.longitude)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Buka rute peta ke ${posko.nama_posko}`}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#111111] text-white hover:opacity-90"
          >
            <Navigation className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {onDetailClick && (
        <button
          type="button"
          onClick={onDetailClick}
          className="mt-2.5 flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          <span>Riwayat &amp; detail posko</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
