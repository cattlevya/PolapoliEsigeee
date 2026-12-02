"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AqiHistoryChart } from "@/components/ui/Charts";
import { TabPills } from "@/components/ui/Controls";
import { ForecastStrip } from "@/components/ui/ForecastStrip";
import { NavShell } from "@/components/ui/NavShell";
import {
  AlertBanner,
  EmptyState,
  OfflineBar,
  SkeletonBlock,
} from "@/components/ui/StatesAndBanners";
import { fetchAqiCurrent, fetchAqiForecast, fetchAqiHistory } from "@/lib/api";
import { formatWibDateTime } from "@/lib/format";
import { PUBLIC_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";

export default function KualitasUdaraPublikPage() {
  const { isOnline } = useUi();
  const [hours, setHours] = useState<"24" | "48" | "72">("24");

  const currentQuery = useQuery({
    queryKey: ["aqi-current"],
    queryFn: fetchAqiCurrent,
    refetchInterval: 60_000,
  });

  const forecastQuery = useQuery({
    queryKey: ["aqi-forecast"],
    queryFn: fetchAqiForecast,
    refetchInterval: 60_000,
  });

  const historyQuery = useQuery({
    queryKey: ["aqi-history", hours],
    queryFn: () => fetchAqiHistory(Number(hours)),
    refetchInterval: 60_000,
  });

  const cur = currentQuery.data;

  return (
    <NavShell items={PUBLIC_NAV_ITEMS}>
      <OfflineBar
        isOnline={isOnline}
        dataUsang={cur?.data_usang}
        umurMenit={cur?.umur_data_menit}
      />

      <div className="mx-auto w-full max-w-5xl space-y-4 p-4 md:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Pemantauan Atmosfer Selat Sunda
            </p>
            <h1 className="text-2xl font-extrabold text-[var(--ink)]">
              Kualitas Udara &amp; Prakiraan 3 Jam
            </h1>
          </div>
          {cur && (
            <p className="text-xs text-[var(--muted)]">
              Sumber: {cur.sumber} · {formatWibDateTime(cur.waktu)}
            </p>
          )}
        </header>

        {currentQuery.isLoading ? (
          <SkeletonBlock className="h-36" />
        ) : currentQuery.isError ? (
          <EmptyState
            judul="Data kualitas udara gagal dimuat"
            deskripsi="Periksa sambungan ke server API lalu coba muat ulang."
            aksi={
              <button
                type="button"
                onClick={() => {
                  void currentQuery.refetch();
                  void forecastQuery.refetch();
                }}
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
              >
                Muat Ulang
              </button>
            }
          />
        ) : (
          <ForecastStrip current={cur} forecast={forecastQuery.data} />
        )}

        {cur && (
          <AlertBanner
            tingkat={cur.aqi_us >= 151 ? "darurat" : cur.aqi_us >= 101 ? "waspada" : "info"}
            judul={`Saran Kesehatan: ${cur.kategori}`}
            pesan={cur.saran}
          />
        )}

        <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--ink)]">
                Tren AQI Aktual vs Perkiraan LSTM
              </h2>
              <p className="text-xs text-[var(--muted)]">
                Nilai H+1..H+3 merupakan perkiraan berbasis 24 jam data terakhir.
              </p>
            </div>
            <div className="w-56">
              <TabPills
                ariaLabel="Rentang jam riwayat"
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
            <SkeletonBlock className="h-56" />
          ) : (
            <AqiHistoryChart data={historyQuery.data?.data ?? []} />
          )}
        </section>

        {cur && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "AQI Wilayah (US-EPA)", val: `${Math.round(cur.aqi_us)}`, unit: "indeks" },
              { label: "PM2.5", val: `${cur.pm25}`, unit: "µg/m³" },
              { label: "PM10", val: `${cur.pm10}`, unit: "µg/m³" },
              { label: "SO₂ (Sulfur Dioksida)", val: `${cur.so2}`, unit: "µg/m³" },
              { label: "CO (Karbon Monoksida)", val: `${cur.co}`, unit: "µg/m³" },
              { label: "Kecepatan Angin", val: `${cur.wind_speed}`, unit: "knot" },
              { label: "Suhu Udara", val: `${cur.temp_c}`, unit: "°C" },
              { label: "Kelembapan Relatif", val: `${cur.humidity_pct}`, unit: "%" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-3.5"
              >
                <p className="text-[11px] font-semibold text-[var(--muted)]">{item.label}</p>
                <p className="mt-1 text-xl font-extrabold tabular-nums text-[var(--ink)]">
                  {item.val}{" "}
                  <span className="text-xs font-medium text-[var(--muted)]">{item.unit}</span>
                </p>
              </div>
            ))}
          </section>
        )}

        <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            {
              kelompok: "Anak-anak & Balita",
              panduan:
                "Batasi permainan luar ruang bila AQI di atas 100. Pastikan berada di ruang berventilasi bersih.",
            },
            {
              kelompok: "Lansia & Ibu Hamil",
              panduan:
                "Gunakan masker medis/N95 saat berpindah ke posko dan pantau kecukupan cairan.",
            },
            {
              kelompok: "Penderita Asma / ISPA",
              panduan:
                "Pilih posko bertanda Ada Faskes dan bawa obat pelega napas pribadi selama evakuasi.",
            },
          ].map((card) => (
            <div
              key={card.kelompok}
              className="rounded-[14px] border border-[var(--line)] bg-[var(--surface)] p-4"
            >
              <h3 className="text-sm font-bold text-[var(--ink)]">{card.kelompok}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{card.panduan}</p>
            </div>
          ))}
        </section>
      </div>
    </NavShell>
  );
}
