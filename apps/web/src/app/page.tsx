"use client";

import { useQuery } from "@tanstack/react-query";
import { Navigation, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { NavShell } from "@/components/ui/NavShell";
import {
  AlertBanner,
  EmptyState,
  OfflineBar,
  SkeletonBlock,
} from "@/components/ui/StatesAndBanners";
import { AqiPill, CapacityBar, DemoBadge, StatusPill } from "@/components/ui/StatusBadge";
import { fetchAlerts, fetchAqiCurrent, fetchAqiForecast, fetchPoskoAll } from "@/lib/api";
import { buildGoogleMapsRouteUrl, formatRelativeTime, formatWibHour } from "@/lib/format";
import { PUBLIC_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";

export default function LandingPublikPage() {
  const { isOnline } = useUi();

  const poskoQuery = useQuery({
    queryKey: ["posko-all", 20],
    queryFn: () => fetchPoskoAll({ radiusAman: 20 }),
    refetchInterval: 60_000,
  });

  const aqiCurrentQuery = useQuery({
    queryKey: ["aqi-current"],
    queryFn: fetchAqiCurrent,
    refetchInterval: 60_000,
  });

  const aqiForecastQuery = useQuery({
    queryKey: ["aqi-forecast"],
    queryFn: fetchAqiForecast,
    refetchInterval: 60_000,
  });

  const alertsQuery = useQuery({
    queryKey: ["alerts", 20],
    queryFn: () => fetchAlerts(20),
    refetchInterval: 60_000,
  });

  const stats = useMemo(() => {
    const features = poskoQuery.data?.features ?? [];
    const amanList = features
      .map((f) => f.properties)
      .filter((p) => p.status_tampil === "Aman" || p.status_tampil === "Waspada")
      .sort((a, b) => a.jarak_kawah_km - b.jarak_kawah_km);
    const purelyAman = features.filter((f) => f.properties.status_tampil === "Aman");
    const berisiko = features.filter((f) => f.properties.status_tampil === "Berisiko");
    const totalSisaAman = purelyAman.reduce((acc, f) => acc + f.properties.sisa_kapasitas, 0);

    return {
      totalPosko: features.length,
      amanCount: purelyAman.length,
      berisikoCount: berisiko.length,
      totalSisaAman,
      previewPosko: amanList.slice(0, 2),
      hasDemo:
        features.some((f) => f.properties.is_demo) || Boolean(aqiForecastQuery.data?.is_demo),
    };
  }, [poskoQuery.data, aqiForecastQuery.data]);

  const cur = aqiCurrentQuery.data;
  const forecast = aqiForecastQuery.data;
  const topAlert = alertsQuery.data?.alerts.find((item) => item.id !== "data-usang");
  const anyError = poskoQuery.isError && aqiCurrentQuery.isError;

  const retryAll = () => {
    void poskoQuery.refetch();
    void aqiCurrentQuery.refetch();
    void aqiForecastQuery.refetch();
    void alertsQuery.refetch();
  };

  return (
    <NavShell items={PUBLIC_NAV_ITEMS}>
      <OfflineBar
        isOnline={isOnline}
        dataUsang={cur?.data_usang}
        umurMenit={cur?.umur_data_menit}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 lg:gap-8 lg:px-8 lg:py-8">
        {topAlert && topAlert.tingkat !== "info" && (
          <AlertBanner tingkat={topAlert.tingkat} judul={topAlert.judul} pesan={topAlert.pesan} />
        )}

        <section
          aria-labelledby="hero-heading"
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-8"
        >
          <div className="space-y-4 sm:space-y-5">
            <h1
              id="hero-heading"
              className="text-[clamp(1.625rem,3.2vw,2.5rem)] font-extrabold leading-[1.15] tracking-tight text-[var(--ink)]"
            >
              Cari posko aman dan pantau udara Selat Sunda
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">
              Panduan warga Banten dan Lampung Selatan untuk menemukan lokasi evakuasi di luar
              radius bahaya kawah Anak Krakatau serta memantau perkiraan kualitas udara 3 jam ke
              depan.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/peta"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-[#111111] px-6 text-sm font-bold text-[#C6F432] shadow-sm transition-opacity hover:opacity-90"
              >
                Cari Posko Aman Terdekat
              </Link>
              <Link
                href="/kualitas-udara"
                className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-[#111111] bg-[var(--surface)] px-6 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--paper)]"
              >
                Cek Kualitas Udara
              </Link>
            </div>
          </div>

          <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:p-5">
            {anyError ? (
              <EmptyState
                judul="Gagal memuat data wilayah"
                deskripsi="Koneksi ke server pemantauan terputus. Periksa jaringan lalu muat ulang."
                aksi={
                  <button
                    type="button"
                    onClick={retryAll}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-5 text-xs font-bold text-[#C6F432]"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Muat Ulang Data</span>
                  </button>
                }
              />
            ) : aqiCurrentQuery.isLoading || poskoQuery.isLoading ? (
              <div className="space-y-3" aria-label="Memuat ringkasan kondisi Selat Sunda">
                <SkeletonBlock className="h-14" />
                <div className="grid grid-cols-3 gap-2">
                  <SkeletonBlock className="h-16" />
                  <SkeletonBlock className="h-16" />
                  <SkeletonBlock className="h-16" />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <SkeletonBlock className="h-20" />
                  <SkeletonBlock className="h-20" />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--line)] pb-3">
                  <div>
                    <p className="text-xs font-semibold text-[var(--muted)]">
                      {cur?.label_cakupan ?? "AQI wilayah (Selat Sunda)"}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2.5">
                      <span className="text-3xl font-extrabold leading-none tabular-nums text-[var(--ink)] sm:text-4xl">
                        {cur ? Math.round(cur.aqi_us) : "-"}
                      </span>
                      {cur && (
                        <AqiPill
                          aqi={cur.aqi_us}
                          kategori={cur.kategori}
                          kodeWarna={cur.kode_warna}
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    {stats.hasDemo && <DemoBadge />}
                    {cur && (
                      <span className="text-[11px] text-[var(--muted)]">
                        Diperbarui {formatRelativeTime(cur.waktu)}
                      </span>
                    )}
                  </div>
                </div>

                {forecast && (
                  <div className="grid grid-cols-3 gap-2">
                    {forecast.prakiraan.map((item) => (
                      <div
                        key={item.horizon}
                        className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2"
                      >
                        <p className="text-[11px] font-semibold text-[var(--muted)]">
                          {item.horizon} ({formatWibHour(item.waktu_target)})
                        </p>
                        <p className="mt-0.5 text-base font-extrabold tabular-nums text-[var(--ink)] sm:text-lg">
                          {Math.round(item.aqi_prediksi)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-[12px] bg-[#C6F432] p-3 text-[#111111]">
                    <p className="text-[11px] font-semibold">Posko siap tampung</p>
                    <p className="mt-0.5 text-lg font-extrabold tabular-nums">
                      {stats.amanCount} posko aman
                    </p>
                    <p className="text-xs font-medium tabular-nums">
                      Sisa {stats.totalSisaAman.toLocaleString("id-ID")} tempat di luar 20 km
                    </p>
                  </div>

                  <div className="rounded-[12px] border border-[var(--line)] bg-[var(--paper)] p-3">
                    <p className="text-[11px] font-semibold text-[var(--muted)]">
                      Batas zona bahaya kawah
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[var(--ink)]">
                      Radius aman 20 km
                    </p>
                    <p className="text-xs text-[var(--muted)] tabular-nums">
                      {stats.berisikoCount} dari {stats.totalPosko} posko berstatus Berisiko
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section
          aria-label="Panduan membaca peta dan daftar cepat posko aman"
          className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.15fr] lg:gap-6"
        >
          <div className="flex flex-col justify-between rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink)]">
                  Arti warna titik posko di peta
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Setiap penanda memakai ikon dan label agar mudah dibaca sekilas.
                </p>
              </div>

              <div className="divide-y divide-[var(--line)] text-xs">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <StatusPill status="Aman" />
                  <span className="text-right text-[var(--muted)]">
                    Di luar 20 km kawah dan masih tersedia tempat.
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <StatusPill status="Waspada" />
                  <span className="text-right text-[var(--muted)]">
                    Terisi minimal 85% atau persediaan logistik menipis.
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <StatusPill status="Berisiko" />
                  <span className="text-right text-[var(--muted)]">
                    Di dalam radius rawan kawah (tidak direkomendasikan).
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <StatusPill status="Penuh" />
                  <span className="text-right text-[var(--muted)]">
                    Sisa kapasitas sudah 0 jiwa.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
              <p className="text-xs text-[var(--muted)]">
                Bila AQI di atas 100, prioritaskan masker N95 untuk anak dan lansia.
              </p>
              <Link
                href="/zona"
                className="inline-flex min-h-[44px] items-center text-xs font-bold text-[var(--ink)] underline underline-offset-4"
              >
                Pelajari zona KRB 5 sampai 50 km
              </Link>
            </div>
          </div>

          <div className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink)]">
                  Posko aman terdekat saat ini
                </h2>
                <p className="text-xs text-[var(--muted)]">
                  Diurutkan dari jarak terdekat yang aman dari kawah Anak Krakatau.
                </p>
              </div>
              <Link
                href="/peta"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--line)] bg-[var(--paper)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--line)]"
              >
                Buka Semua di Peta
              </Link>
            </div>

            {poskoQuery.isLoading ? (
              <div className="space-y-2.5">
                <SkeletonBlock className="h-28" />
                <SkeletonBlock className="h-28" />
              </div>
            ) : poskoQuery.isError ? (
              <EmptyState
                judul="Daftar posko belum dapat dimuat"
                deskripsi="Terjadi gangguan saat menghubungi API posko."
                aksi={
                  <button
                    type="button"
                    onClick={() => void poskoQuery.refetch()}
                    className="inline-flex min-h-[44px] items-center rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
                  >
                    Coba Lagi
                  </button>
                }
              />
            ) : stats.previewPosko.length === 0 ? (
              <EmptyState
                judul="Belum ada posko di luar radius aman"
                deskripsi="Buka halaman peta untuk mengatur slider radius aman dan melihat seluruh lokasi."
                aksi={
                  <Link
                    href="/peta"
                    className="inline-flex min-h-[44px] items-center rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
                  >
                    Buka Peta
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {stats.previewPosko.map((p) => (
                  <article
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--paper)] p-3.5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-[var(--ink)]">
                            {p.nama_posko}
                          </h3>
                          <p className="truncate text-xs text-[var(--muted)]">
                            {p.wilayah} · {p.jarak_kawah_km} km dari kawah
                          </p>
                        </div>
                        <StatusPill status={p.status_tampil} />
                      </div>
                      <CapacityBar terisi={p.jumlah_pengungsi} total={p.kapasitas_total} />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Link
                        href={`/peta?posko=${p.id}`}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[#111111] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)] hover:bg-[var(--paper)]"
                      >
                        Lihat di Peta
                      </Link>
                      <a
                        href={buildGoogleMapsRouteUrl(p.latitude, p.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Buka rute Google Maps ke ${p.nama_posko}`}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#111111] px-3 text-xs font-bold text-[#C6F432] hover:opacity-90"
                      >
                        <Navigation className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <footer className="mt-auto flex flex-col justify-between gap-3 border-t border-[var(--line)] pt-4 text-xs text-[var(--muted)] sm:flex-row sm:items-center">
          <p>
            Sumber atmosfer: Open-Meteo (CAMS dan ERA5). Peta Indonesia: Badan Informasi Geospasial
            (RBI) dan OpenStreetMap. Data posko contoh ditandai secara terbuka sampai integrasi BPBD
            aktif.
          </p>
          <Link
            href="/masuk"
            className="inline-flex min-h-[44px] shrink-0 items-center font-semibold text-[var(--ink)] underline underline-offset-4"
          >
            Portal Petugas BPBD dan PIC
          </Link>
        </footer>
      </div>
    </NavShell>
  );
}
