"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CloudOff, RefreshCw, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SegmentedControl, StepperInput, ToggleSwitch } from "@/components/ui/Controls";
import { NavShell } from "@/components/ui/NavShell";
import {
  AlertBanner,
  EmptyState,
  OfflineBar,
  SkeletonBlock,
} from "@/components/ui/StatesAndBanners";
import { ApiClientError, fetchPoskoAll, fetchPoskoDetail, patchPoskoKondisi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PIC_NAV_ITEMS } from "@/lib/nav";
import { enqueueKondisiUpdate } from "@/lib/offline-queue";
import { useUi } from "@/lib/providers";
import type { StatusLogistik } from "@/lib/types";
import { usePicOfflineQueue } from "@/lib/use-pic-offline";

export default function PicPerbaruiPage() {
  const queryClient = useQueryClient();
  const { user, token, ready } = useAuth();
  const { isOnline, pushToast } = useUi();
  const { queued, reloadQueue } = usePicOfflineQueue();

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

  const posko = detailQuery.data?.posko;

  const [pengungsi, setPengungsi] = useState(0);
  const [logistik, setLogistik] = useState<StatusLogistik>("Aman");
  const [faskes, setFaskes] = useState(false);
  const [catatan, setCatatan] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resultState, setResultState] = useState<"online_ok" | "offline_queued" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (posko) {
      setPengungsi(posko.jumlah_pengungsi);
      setLogistik(posko.status_logistik);
      setFaskes(posko.fasilitas_medis);
      setCatatan(posko.catatan ?? "");
    }
  }, [posko]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!posko || !token) return;
    setErrorMsg(null);
    setSubmitting(true);

    const payload = {
      jumlah_pengungsi: pengungsi,
      status_logistik: logistik,
      fasilitas_medis: faskes,
      catatan: catatan.trim() ? catatan.trim() : null,
    };

    try {
      if (!navigator.onLine) {
        await enqueueKondisiUpdate(posko.id, posko.nama_posko, payload);
        await reloadQueue();
        setResultState("offline_queued");
        return;
      }

      await patchPoskoKondisi(posko.id, payload, token);
      queryClient.invalidateQueries({ queryKey: ["posko-detail", posko.id] });
      queryClient.invalidateQueries({ queryKey: ["posko-all"] });
      pushToast("sukses", "Kondisi posko berhasil diperbarui.");
      setResultState("online_ok");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        // Kegagalan jaringan -> simpan otomatis ke antrean IndexedDB
        await enqueueKondisiUpdate(posko.id, posko.nama_posko, payload);
        await reloadQueue();
        setResultState("offline_queued");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (resultState !== null && posko) {
    return (
      <NavShell items={PIC_NAV_ITEMS}>
        <div className="mx-auto flex min-h-[75vh] w-full max-w-md flex-col items-center justify-center p-5 text-center">
          <div className="w-full space-y-4 rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[var(--shadow-float)]">
            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
                resultState === "online_ok"
                  ? "bg-[#C6F432] text-[#111111]"
                  : "bg-[#F2A93B]/25 text-[#111111]"
              }`}
            >
              {resultState === "online_ok" ? (
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              ) : (
                <CloudOff className="h-7 w-7" aria-hidden="true" />
              )}
            </div>
            <h1 className="text-lg font-extrabold text-[var(--ink)]">
              {resultState === "online_ok"
                ? "Pembaruan Berhasil Disimpan"
                : "Tersimpan, Akan Terkirim Saat Ada Sinyal"}
            </h1>
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {resultState === "online_ok"
                ? `Data terbaru untuk ${posko.nama_posko} sudah langsung tampil di peta BPBD dan Publik.`
                : `Koneksi tidak stabil atau luring. Data masuk ke antrean perangkat dan akan otomatis terkirim begitu sinyal kembali.`}
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <Link
                href="/pic"
                className="flex min-h-[48px] items-center justify-center rounded-full bg-[#111111] px-5 text-sm font-bold text-[#C6F432]"
              >
                Kembali ke Beranda Posko
              </Link>
              <button
                type="button"
                onClick={() => setResultState(null)}
                className="min-h-[44px] rounded-full border border-[var(--line)] px-4 text-xs font-semibold"
              >
                Ubah Kembali
              </button>
            </div>
          </div>
        </div>
      </NavShell>
    );
  }

  return (
    <NavShell items={PIC_NAV_ITEMS}>
      <OfflineBar isOnline={isOnline} queuedCount={queued.length} />

      <div className="mx-auto w-full max-w-md p-4">
        {detailQuery.isLoading ? (
          <SkeletonBlock className="h-96" />
        ) : detailQuery.isError ? (
          <EmptyState
            judul="Gagal memuat data posko"
            deskripsi="Tidak dapat mengambil data awal posko dari server."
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
            judul="Posko belum ditautkan"
            deskripsi="Akun PIC harus terhubung ke satu posko oleh administrator."
          />
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]"
          >
            <header className="border-b border-[var(--line)] pb-3">
              <p className="text-xs font-semibold text-[var(--muted)]">Pembaruan Cepat (&le;30d)</p>
              <h1 className="text-lg font-extrabold text-[var(--ink)]">{posko.nama_posko}</h1>
            </header>

            {errorMsg && <AlertBanner tingkat="darurat" judul="Gagal Mengirim" pesan={errorMsg} />}

            <StepperInput
              id="pic-pengungsi"
              label="Jumlah Pengungsi Saat Ini"
              value={pengungsi}
              min={0}
              max={posko.kapasitas_total}
              onChange={setPengungsi}
            />

            <div className="flex items-center justify-between rounded-[12px] bg-[var(--paper)] px-3.5 py-2.5 text-xs">
              <span className="font-medium text-[var(--muted)]">Sisa kapasitas terhitung:</span>
              <span className="text-base font-extrabold tabular-nums text-[var(--ink)]">
                {Math.max(0, posko.kapasitas_total - pengungsi)} jiwa
              </span>
            </div>

            <SegmentedControl
              label="Status Logistik"
              value={logistik}
              onChange={setLogistik}
              options={[
                { value: "Aman", label: "Aman" },
                { value: "Menipis", label: "Menipis" },
                { value: "Kritis", label: "Kritis" },
              ]}
            />

            <ToggleSwitch
              label="Fasilitas Medis Siaga"
              description="Aktifkan jika ada petugas medis atau stok P3K/oksigen"
              checked={faskes}
              onChange={setFaskes}
            />

            <div>
              <label htmlFor="pic-catatan" className="block text-sm font-semibold">
                Catatan Lapangan (opsional)
              </label>
              <textarea
                id="pic-catatan"
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Kebutuhan mendesak: selimut, air minum, masker N95..."
                className="mt-1.5 w-full rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3 text-sm text-[var(--ink)] focus:border-[#111111]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-sm font-extrabold text-[#C6F432] shadow-md hover:opacity-90 disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? "Mengirim..." : "Kirim Pembaruan"}</span>
            </button>
          </form>
        )}
      </div>
    </NavShell>
  );
}
