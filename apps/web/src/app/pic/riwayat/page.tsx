"use client";

import { RefreshCw } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { NavShell } from "@/components/ui/NavShell";
import { EmptyState, OfflineBar, SkeletonBlock } from "@/components/ui/StatesAndBanners";
import { fetchPoskoAll, fetchPoskoDetail } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatWibDateTime } from "@/lib/format";
import { PIC_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";
import { usePicOfflineQueue } from "@/lib/use-pic-offline";

export default function PicRiwayatPage() {
  const { user, ready } = useAuth();
  const { isOnline } = useUi();
  const { queued } = usePicOfflineQueue();

  const fallbackList = useQuery({
    queryKey: ["posko-all", 20],
    queryFn: () => fetchPoskoAll({ radiusAman: 20 }),
    enabled: ready && user?.posko_id === null,
  });

  const targetId = user?.posko_id ?? fallbackList.data?.features[0]?.properties.id ?? null;

  const detailQuery = useQuery({
    queryKey: ["posko-detail", targetId],
    queryFn: () => fetchPoskoDetail(targetId!, 20),
    enabled: targetId !== null,
  });

  const riwayat = detailQuery.data?.riwayat_audit ?? [];

  return (
    <NavShell items={PIC_NAV_ITEMS}>
      <OfflineBar isOnline={isOnline} queuedCount={queued.length} />

      <div className="mx-auto w-full max-w-md space-y-4 p-4">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            Log Perubahan Posko
          </p>
          <h1 className="text-xl font-extrabold text-[var(--ink)]">Riwayat Pembaruan</h1>
        </header>

        {queued.length > 0 && (
          <section className="space-y-2 rounded-[14px] border border-[#B57414] bg-[#F2A93B]/15 p-3.5 text-xs">
            <p className="font-bold">Menunggu Sinyal ({queued.length})</p>
            {queued.map((q) => (
              <div key={q.id} className="rounded-[10px] bg-[var(--surface)] p-2.5">
                <p className="font-semibold">
                  Pengungsi: {q.payload.jumlah_pengungsi} · Logistik: {q.payload.status_logistik}
                </p>
                <p className="text-[11px] text-[var(--muted)]">{formatWibDateTime(q.createdAt)}</p>
              </div>
            ))}
          </section>
        )}

        {detailQuery.isLoading ? (
          <SkeletonBlock className="h-48" />
        ) : detailQuery.isError ? (
          <EmptyState
            judul="Gagal memuat riwayat posko"
            deskripsi="Tidak dapat mengambil riwayat perubahan dari server."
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
        ) : riwayat.length === 0 ? (
          <EmptyState
            judul="Belum ada riwayat perubahan"
            deskripsi="Setiap pembaruan kondisi yang berhasil dikirim ke server akan tercatat di sini."
          />
        ) : (
          <div className="space-y-2.5">
            {riwayat.map((item) => (
              <article
                key={item.id}
                className="rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3.5 text-xs shadow-sm"
              >
                <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
                  <span>{item.email_pengguna ?? `Pengguna #${item.pengguna_id}`}</span>
                  <span>{formatWibDateTime(item.waktu)}</span>
                </div>
                <p className="mt-1.5 font-semibold text-[var(--ink)]">
                  Pengungsi: {String(item.nilai_lama.jumlah_pengungsi ?? "-")} →{" "}
                  <span className="tabular-nums">
                    {String(item.nilai_baru.jumlah_pengungsi ?? "-")}
                  </span>{" "}
                  · Logistik: {String(item.nilai_baru.status_logistik ?? "-")}
                </p>
                {Boolean(item.nilai_baru.catatan) && (
                  <p className="mt-1 text-[var(--muted)]">
                    Catatan: {String(item.nilai_baru.catatan)}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </NavShell>
  );
}
