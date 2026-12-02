"use client";

import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, RefreshCw } from "lucide-react";
import Link from "next/link";
import { NavShell } from "@/components/ui/NavShell";
import { EmptyState, OfflineBar, SkeletonBlock } from "@/components/ui/StatesAndBanners";
import { CapacityBar, DemoBadge, StatusPill } from "@/components/ui/StatusBadge";
import { fetchPoskoAll, fetchPoskoDetail } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatRelativeTime, formatWibDateTime } from "@/lib/format";
import { PIC_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";
import { usePicOfflineQueue } from "@/lib/use-pic-offline";

export default function PicBerandaPage() {
  const { user, ready } = useAuth();
  const { isOnline } = useUi();
  const { queued, syncing, syncNow } = usePicOfflineQueue();

  const fallbackPoskoList = useQuery({
    queryKey: ["posko-all", 20],
    queryFn: () => fetchPoskoAll({ radiusAman: 20 }),
    enabled: ready && user?.posko_id === null,
  });

  const targetPoskoId =
    user?.posko_id ?? fallbackPoskoList.data?.features[0]?.properties.id ?? null;

  const detailQuery = useQuery({
    queryKey: ["posko-detail", targetPoskoId],
    queryFn: () => fetchPoskoDetail(targetPoskoId!, 20),
    enabled: targetPoskoId !== null,
  });

  const posko = detailQuery.data?.posko;

  return (
    <NavShell items={PIC_NAV_ITEMS}>
      <OfflineBar isOnline={isOnline} queuedCount={queued.length} />

      <div className="mx-auto w-full max-w-md space-y-4 p-4">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            Panel Petugas Lapangan (PIC)
          </p>
          <h1 className="text-xl font-extrabold text-[var(--ink)]">Beranda Posko</h1>
        </header>

        {queued.length > 0 && isOnline && (
          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={syncing}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[12px] border border-[#111111] bg-[#E4D4FA] px-4 text-xs font-bold text-[#111111]"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Kirim {queued.length} Pembaruan Tertunda Sekarang</span>
          </button>
        )}

        {detailQuery.isLoading ? (
          <SkeletonBlock className="h-56" />
        ) : detailQuery.isError ? (
          <EmptyState
            judul="Gagal memuat data posko"
            deskripsi="Tidak dapat terhubung ke server API."
            aksi={
              <button
                type="button"
                onClick={() => void detailQuery.refetch()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muat Ulang</span>
              </button>
            }
          />
        ) : !posko ? (
          <EmptyState
            judul="Posko belum ditautkan ke akun"
            deskripsi="Akun PIC harus terhubung ke satu ID posko oleh administrator."
          />
        ) : (
          <section className="space-y-4 rounded-[18px] border-2 border-[#111111] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                {posko.is_demo && <DemoBadge />}
                <h2 className="mt-1.5 text-lg font-extrabold leading-snug text-[var(--ink)]">
                  {posko.nama_posko}
                </h2>
                <p className="text-xs text-[var(--muted)]">{posko.wilayah}</p>
              </div>
              <StatusPill status={posko.status_tampil} />
            </div>

            <CapacityBar terisi={posko.jumlah_pengungsi} total={posko.kapasitas_total} />

            <div className="grid grid-cols-3 gap-2 rounded-[12px] bg-[var(--paper)] p-3 text-xs">
              <div>
                <p className="text-[var(--muted)]">Sisa</p>
                <p className="text-base font-extrabold tabular-nums">{posko.sisa_kapasitas}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Logistik</p>
                <p className="text-base font-extrabold">{posko.status_logistik}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Medis</p>
                <p className="text-base font-extrabold">
                  {posko.fasilitas_medis ? "Ada" : "Tidak"}
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--muted)]">
              Pembaruan terakhir: <strong>{formatRelativeTime(posko.diperbarui_pada)}</strong> (
              {formatWibDateTime(posko.diperbarui_pada)})
            </p>

            <Link
              href="/pic/perbarui"
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-extrabold text-[#C6F432] shadow-md hover:opacity-90"
            >
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
              <span>Perbarui Kondisi</span>
            </Link>
          </section>
        )}
      </div>
    </NavShell>
  );
}
