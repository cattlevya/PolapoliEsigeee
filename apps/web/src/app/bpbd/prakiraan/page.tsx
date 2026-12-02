"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { AqiHistoryChart } from "@/components/ui/Charts";
import { TabPills } from "@/components/ui/Controls";
import { ForecastStrip } from "@/components/ui/ForecastStrip";
import { NavShell } from "@/components/ui/NavShell";
import { EmptyState, OfflineBar, SkeletonBlock } from "@/components/ui/StatesAndBanners";
import {
  fetchAqiCurrent,
  fetchAqiForecast,
  fetchAqiHistory,
  fetchHealth,
  triggerIngestRefresh,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatWibDateTime } from "@/lib/format";
import { BPBD_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";

export default function BpbdPrakiraanPage() {
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const { isOnline, pushToast } = useUi();
  const [hours, setHours] = useState<"24" | "48" | "72">("48");

  const healthQuery = useQuery({ queryKey: ["health"], queryFn: fetchHealth });
  const currentQuery = useQuery({ queryKey: ["aqi-current"], queryFn: fetchAqiCurrent });
  const forecastQuery = useQuery({ queryKey: ["aqi-forecast"], queryFn: fetchAqiForecast });
  const historyQuery = useQuery({
    queryKey: ["aqi-history", hours],
    queryFn: () => fetchAqiHistory(Number(hours)),
  });

  const refreshMutation = useMutation({
    mutationFn: () => {
      if (!token) throw new Error("Token tidak ditemukan.");
      return triggerIngestRefresh(token);
    },
    onSuccess: (res) => {
      pushToast(res.sukses ? "sukses" : "galat", res.pesan);
      queryClient.invalidateQueries({ queryKey: ["aqi-current"] });
      queryClient.invalidateQueries({ queryKey: ["aqi-forecast"] });
      queryClient.invalidateQueries({ queryKey: ["aqi-history"] });
      queryClient.invalidateQueries({ queryKey: ["health"] });
    },
    onError: (err) => {
      pushToast("galat", err instanceof Error ? err.message : "Gagal memperbarui telemetri.");
    },
  });

  const cur = currentQuery.data;

  return (
    <NavShell items={BPBD_NAV_ITEMS} showDarkToggle>
      <OfflineBar
        isOnline={isOnline}
        dataUsang={cur?.data_usang}
        umurMenit={cur?.umur_data_menit}
      />
      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Analisis Atmosfer &amp; Ingest Terjadwal
            </p>
            <h1 className="text-2xl font-extrabold text-[var(--ink)]">
              Prakiraan AQI Wilayah (H+1..H+3)
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {healthQuery.data && (
              <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold">
                Scheduler tiap jam:{" "}
                <strong className="text-[var(--ink)]">
                  {healthQuery.data.scheduler_aktif ? "Aktif (:05 WIB)" : "Nonaktif"}
                </strong>
              </span>
            )}
            <button
              type="button"
              onClick={() => refreshMutation.mutate()}
              disabled={refreshMutation.isPending}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshMutation.isPending ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{refreshMutation.isPending ? "Memperbarui..." : "Perbarui Sekarang"}</span>
            </button>
          </div>
        </header>

        <ForecastStrip current={cur} forecast={forecastQuery.data} />

        <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)]">
                Kurva Aktual vs Prakiraan Multi-Step
              </h2>
              {cur && (
                <p className="text-xs text-[var(--muted)]">
                  Pembaruan terakhir: {formatWibDateTime(cur.waktu)} ({cur.sumber})
                </p>
              )}
            </div>
            <div className="w-56">
              <TabPills
                ariaLabel="Rentang jam analisis"
                value={hours}
                onChange={setHours}
                options={[
                  { value: "24", label: "24 jam" },
                  { value: "48", label: "48 jam" },
                  { value: "72", label: "72 jam" },
                ]}
              />
            </div>
          </div>

          {historyQuery.isLoading ? (
            <SkeletonBlock className="h-60" />
          ) : currentQuery.isError || historyQuery.isError ? (
            <EmptyState
              judul="Gagal memuat grafik kualitas udara"
              deskripsi="Tidak dapat mengambil data dari server API."
              aksi={
                <button
                  type="button"
                  onClick={() => {
                    void currentQuery.refetch();
                    void historyQuery.refetch();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Muat Ulang</span>
                </button>
              }
            />
          ) : (
            <AqiHistoryChart data={historyQuery.data?.data ?? []} height={280} />
          )}
        </section>

        {cur && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { k: "AQI Wilayah", v: `${Math.round(cur.aqi_us)}` },
              { k: "PM2.5 (µg/m³)", v: `${cur.pm25}` },
              { k: "PM10 (µg/m³)", v: `${cur.pm10}` },
              { k: "SO₂ (µg/m³)", v: `${cur.so2}` },
              { k: "CO (µg/m³)", v: `${cur.co}` },
              { k: "Angin (knot)", v: `${cur.wind_speed}` },
              { k: "Suhu (°C)", v: `${cur.temp_c}` },
              { k: "Kelembapan (%)", v: `${cur.humidity_pct}` },
            ].map((m) => (
              <div
                key={m.k}
                className="rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
              >
                <p className="text-[11px] font-semibold text-[var(--muted)]">{m.k}</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[var(--ink)]">{m.v}</p>
              </div>
            ))}
          </section>
        )}
      </div>
    </NavShell>
  );
}
