"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Copy,
  Download,
  ListFilter,
  Map as MapIcon,
  Navigation,
  Phone,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { KrakatauMap } from "@/components/map/KrakatauMap";
import { FloatingDetailCard } from "@/components/ui/FloatingDetailCard";
import { ForecastStrip } from "@/components/ui/ForecastStrip";
import { NavShell } from "@/components/ui/NavShell";
import { PoskoCard } from "@/components/ui/PoskoCard";
import {
  AlertBanner,
  EmptyState,
  OfflineBar,
  SkeletonBlock,
} from "@/components/ui/StatesAndBanners";
import { AqiPill, CapacityBar, DemoBadge, StatusPill } from "@/components/ui/StatusBadge";
import {
  fetchAlerts,
  fetchAqiCurrent,
  fetchAqiForecast,
  fetchPoskoAll,
  fetchPoskoDetail,
  fetchZona,
} from "@/lib/api";
import {
  buildGoogleMapsRouteUrl,
  downloadGeoJson,
  formatWibDateTime,
  haversineKm,
} from "@/lib/format";
import { PUBLIC_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";
import type { PoskoProperties } from "@/lib/types";

function PetaPublikInner() {
  const searchParams = useSearchParams();
  const initialPoskoParam = Number(searchParams.get("posko"));
  const { isOnline, pushToast } = useUi();

  const [mobileMode, setMobileMode] = useState<"peta" | "daftar">("peta");
  const [radiusAman, setRadiusAman] = useState(20);
  const [amanSaja, setAmanSaja] = useState(true);
  const [adaTempat, setAdaTempat] = useState(false);
  const [adaFaskes, setAdaFaskes] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(
    Number.isFinite(initialPoskoParam) && initialPoskoParam > 0 ? initialPoskoParam : null,
  );
  const [detailModalId, setDetailModalId] = useState<number | null>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);

  useEffect(() => {
    if (detailModalId === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailModalId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detailModalId]);

  const poskoQuery = useQuery({
    queryKey: ["posko-all", radiusAman],
    queryFn: () => fetchPoskoAll({ radiusAman }),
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

  const zonaQuery = useQuery({
    queryKey: ["zona-krb"],
    queryFn: fetchZona,
  });

  const alertsQuery = useQuery({
    queryKey: ["alerts", radiusAman],
    queryFn: () => fetchAlerts(radiusAman),
    refetchInterval: 60_000,
  });

  const detailQuery = useQuery({
    queryKey: ["posko-detail", detailModalId, radiusAman],
    queryFn: () => fetchPoskoDetail(detailModalId!, radiusAman),
    enabled: detailModalId !== null,
  });

  const filteredFeatures = useMemo(() => {
    const all = poskoQuery.data?.features ?? [];
    const q = searchText.trim().toLowerCase();
    return all
      .filter((feat) => {
        const p = feat.properties;
        if (amanSaja && p.status_tampil === "Berisiko") return false;
        if (adaTempat && p.sisa_kapasitas <= 0) return false;
        if (adaFaskes && !p.fasilitas_medis) return false;
        if (q && !p.nama_posko.toLowerCase().includes(q) && !p.wilayah.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (userCoords) {
          const da = haversineKm(
            userCoords.lat,
            userCoords.lon,
            a.properties.latitude,
            a.properties.longitude,
          );
          const db = haversineKm(
            userCoords.lat,
            userCoords.lon,
            b.properties.latitude,
            b.properties.longitude,
          );
          return da - db;
        }
        return a.properties.jarak_kawah_km - b.properties.jarak_kawah_km;
      });
  }, [poskoQuery.data, amanSaja, adaTempat, adaFaskes, searchText, userCoords]);

  const activeSelectedPosko = useMemo(() => {
    const all = poskoQuery.data?.features ?? [];
    if (selectedId) {
      const exact = all.find((f) => f.properties.id === selectedId);
      if (exact) return exact.properties;
    }
    return filteredFeatures[0]?.properties ?? null;
  }, [poskoQuery.data, filteredFeatures, selectedId]);

  const activeSelectedId = activeSelectedPosko?.id ?? null;
  const topAlert = alertsQuery.data?.alerts[0];
  const curAqi = aqiCurrentQuery.data;

  const handleCopyDetailPic = async (kontak: string) => {
    try {
      await navigator.clipboard.writeText(kontak);
      pushToast("info", `Kontak "${kontak}" disalin.`);
    } catch {
      pushToast("info", `Kontak PIC: ${kontak}`);
    }
  };

  return (
    <NavShell items={PUBLIC_NAV_ITEMS}>
      <OfflineBar
        isOnline={isOnline}
        dataUsang={curAqi?.data_usang}
        umurMenit={curAqi?.umur_data_menit}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 md:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] px-3 py-2 shadow-sm lg:hidden">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            {curAqi && (
              <Link
                href="/kualitas-udara"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-1 text-xs font-bold text-[var(--ink)]"
              >
                <span className="hidden sm:inline">AQI Wilayah</span>
                <AqiPill
                  aqi={curAqi.aqi_us}
                  kategori={curAqi.kategori}
                  kodeWarna={curAqi.kode_warna}
                  compact
                />
              </Link>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Mode tampilan seluler"
            className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobileMode === "peta"}
              onClick={() => setMobileMode("peta")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                mobileMode === "peta" ? "bg-[#111111] text-[#C6F432]" : "text-[var(--muted)]"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Peta</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileMode === "daftar"}
              onClick={() => setMobileMode("daftar")}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors ${
                mobileMode === "daftar" ? "bg-[#111111] text-[#C6F432]" : "text-[var(--muted)]"
              }`}
            >
              <ListFilter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Daftar ({filteredFeatures.length})</span>
            </button>
          </div>
        </div>

        <div className="hidden gap-3 lg:grid lg:grid-cols-[1.5fr_1fr]">
          {aqiCurrentQuery.isLoading ? (
            <SkeletonBlock className="h-28" />
          ) : (
            <ForecastStrip current={curAqi} forecast={aqiForecastQuery.data} compact />
          )}

          <div className="flex flex-col justify-between gap-2 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="text-base font-extrabold text-[var(--ink)]">
                  Peta Posko Selat Sunda
                </h1>
                <p className="text-xs text-[var(--muted)]">
                  Pilih posko aman di luar KRB 20 km atau geser radius aman.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--line)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Beranda</span>
              </Link>
            </div>
            {topAlert && (
              <AlertBanner
                tingkat={topAlert.tingkat}
                judul={topAlert.judul}
                pesan={topAlert.pesan}
              />
            )}
          </div>
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[340px_1fr]">
          <section
            aria-label="Daftar posko evakuasi"
            className={`${
              mobileMode === "daftar" ? "flex" : "hidden"
            } min-w-0 flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)] lg:flex lg:max-h-[calc(100dvh-210px)]`}
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari posko atau wilayah (Anyer, Kalianda)..."
                aria-label="Cari posko atau wilayah"
                className="min-h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--paper)] pl-9 pr-3 text-sm text-[var(--ink)] focus:border-[#111111]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={amanSaja}
                onClick={() => setAmanSaja((v) => !v)}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold ${
                  amanSaja
                    ? "border-[#111111] bg-[#111111] text-[#C6F432]"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]"
                }`}
              >
                Di luar KRB ({radiusAman} km)
              </button>
              <button
                type="button"
                aria-pressed={adaTempat}
                onClick={() => setAdaTempat((v) => !v)}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold ${
                  adaTempat
                    ? "border-[#111111] bg-[#111111] text-white"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]"
                }`}
              >
                Masih ada tempat
              </button>
              <button
                type="button"
                aria-pressed={adaFaskes}
                onClick={() => setAdaFaskes((v) => !v)}
                className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold ${
                  adaFaskes
                    ? "border-[#111111] bg-[#111111] text-white"
                    : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]"
                }`}
              >
                Ada faskes
              </button>
            </div>

            <div className="rounded-[12px] bg-[var(--paper)] px-3 py-2.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-radius-publik" className="font-semibold text-[var(--ink)]">
                  Radius aman kawah
                </label>
                <span className="font-bold tabular-nums text-[var(--ink)]">{radiusAman} km</span>
              </div>
              <input
                id="slider-radius-publik"
                type="range"
                min={5}
                max={50}
                step={5}
                value={radiusAman}
                onChange={(e) => setRadiusAman(Number(e.target.value))}
                className="mt-1.5 min-h-[28px] w-full accent-[#111111]"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--muted)]">
              <span>Menampilkan {filteredFeatures.length} posko</span>
              {poskoQuery.data && (
                <button
                  type="button"
                  onClick={() => downloadGeoJson("posko-raksaka.geojson", poskoQuery.data)}
                  className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-[var(--ink)] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ekspor GeoJSON</span>
                </button>
              )}
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {poskoQuery.isLoading ? (
                <>
                  <SkeletonBlock className="h-24" />
                  <SkeletonBlock className="h-24" />
                  <SkeletonBlock className="h-24" />
                </>
              ) : poskoQuery.isError ? (
                <EmptyState
                  judul="Gagal memuat data posko"
                  deskripsi="Tidak dapat terhubung ke server API."
                  aksi={
                    <button
                      type="button"
                      onClick={() => void poskoQuery.refetch()}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Muat Ulang</span>
                    </button>
                  }
                />
              ) : filteredFeatures.length === 0 ? (
                <EmptyState
                  judul="Tidak ada posko yang cocok"
                  deskripsi="Longgarkan filter atau geser slider radius aman untuk melihat posko lain."
                />
              ) : (
                filteredFeatures.map((feat) => {
                  const p: PoskoProperties = feat.properties;
                  const userDist = userCoords
                    ? haversineKm(userCoords.lat, userCoords.lon, p.latitude, p.longitude)
                    : null;
                  return (
                    <PoskoCard
                      key={p.id}
                      posko={p}
                      selected={p.id === activeSelectedId}
                      onSelect={() => {
                        setSelectedId(p.id);
                        setMobileMode("peta");
                      }}
                      onDetailClick={() => setDetailModalId(p.id)}
                      jarakPenggunaKm={userDist}
                    />
                  );
                })
              )}
            </div>
          </section>

          <section
            aria-label="Peta interaktif Selat Sunda"
            className={`${mobileMode === "peta" ? "flex" : "hidden"} min-w-0 flex-col gap-3 lg:flex`}
          >
            <div className="relative h-[46dvh] min-h-[260px] max-h-[380px] lg:h-[calc(100dvh-210px)] lg:max-h-none lg:min-h-[520px]">
              <KrakatauMap
                poskoFeatures={poskoQuery.data?.features ?? []}
                zonaGeoJson={zonaQuery.data}
                selectedId={activeSelectedId}
                onSelectPosko={(p) => setSelectedId(p.id)}
                radiusAmanKm={radiusAman}
                windSpeedKnots={curAqi?.wind_speed}
                userCoords={userCoords}
                onUserLocation={setUserCoords}
              />

              {activeSelectedPosko && (
                <div className="pointer-events-auto hidden lg:absolute lg:inset-x-4 lg:bottom-4 lg:z-[500] lg:block">
                  <FloatingDetailCard
                    posko={activeSelectedPosko}
                    aqiCurrent={curAqi}
                    primaryActionLabel="Riwayat & Detail"
                    onPrimaryAction={() => setDetailModalId(activeSelectedPosko.id)}
                  />
                </div>
              )}
            </div>

            {activeSelectedPosko && (
              <div className="rounded-[16px] border-2 border-[#111111] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)] lg:hidden">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill status={activeSelectedPosko.status_tampil} />
                      {activeSelectedPosko.is_demo && <DemoBadge />}
                    </div>
                    <h2 className="mt-1.5 truncate text-sm font-extrabold text-[var(--ink)]">
                      {activeSelectedPosko.nama_posko}
                    </h2>
                    <p className="text-xs text-[var(--muted)] tabular-nums">
                      {activeSelectedPosko.wilayah} · {activeSelectedPosko.jarak_kawah_km} km dari
                      kawah · Sisa {activeSelectedPosko.sisa_kapasitas} tempat
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailModalId(activeSelectedPosko.id)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#111111] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--ink)]"
                  >
                    Rincian Posko
                  </button>
                  <a
                    href={buildGoogleMapsRouteUrl(
                      activeSelectedPosko.latitude,
                      activeSelectedPosko.longitude,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#111111] px-3 text-xs font-bold text-[#C6F432]"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka Rute</span>
                  </a>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {detailModalId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detail Posko Evakuasi"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailModalId(null);
          }}
          className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
        >
          <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl sm:rounded-[20px]">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--line)] pb-3">
              <div>
                <p className="text-xs font-semibold text-[var(--muted)]">Rincian Posko</p>
                <h2 className="text-lg font-extrabold text-[var(--ink)]">
                  {detailQuery.data?.posko.nama_posko ?? "Memuat detail posko..."}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalId(null)}
                aria-label="Tutup rincian posko"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] text-[var(--ink)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {detailQuery.isLoading ? (
              <div className="mt-4 space-y-3">
                <SkeletonBlock className="h-16" />
                <SkeletonBlock className="h-24" />
              </div>
            ) : detailQuery.isError || !detailQuery.data ? (
              <div className="mt-4">
                <EmptyState
                  judul="Detail posko gagal dimuat"
                  deskripsi="Periksa koneksi lalu coba muat ulang."
                  aksi={
                    <button
                      type="button"
                      onClick={() => void detailQuery.refetch()}
                      className="inline-flex min-h-[44px] items-center rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
                    >
                      Coba Lagi
                    </button>
                  }
                />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill status={detailQuery.data.posko.status_tampil} />
                  {detailQuery.data.posko.is_demo && <DemoBadge />}
                </div>

                <CapacityBar
                  terisi={detailQuery.data.posko.jumlah_pengungsi}
                  total={detailQuery.data.posko.kapasitas_total}
                />

                <div className="grid grid-cols-2 gap-2.5 rounded-[12px] bg-[var(--paper)] p-3 text-xs">
                  <div>
                    <p className="text-[var(--muted)]">Wilayah</p>
                    <p className="font-bold">{detailQuery.data.posko.wilayah}</p>
                  </div>
                  <div>
                    <p className="text-[var(--muted)]">Jarak Kawah</p>
                    <p className="font-bold tabular-nums">
                      {detailQuery.data.posko.jarak_kawah_km} km
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--muted)]">Status Logistik</p>
                    <p className="font-bold">{detailQuery.data.posko.status_logistik}</p>
                  </div>
                  <div>
                    <p className="text-[var(--muted)]">Fasilitas Medis</p>
                    <p className="font-bold">
                      {detailQuery.data.posko.fasilitas_medis ? "Tersedia" : "Tidak tersedia"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--muted)]">AQI wilayah</p>
                    <p className="font-bold tabular-nums">
                      {curAqi ? `${Math.round(curAqi.aqi_us)} (${curAqi.kategori})` : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--muted)]">Diperbarui</p>
                    <p className="font-bold">
                      {formatWibDateTime(detailQuery.data.posko.diperbarui_pada)}
                    </p>
                  </div>
                </div>

                {detailQuery.data.posko.catatan && (
                  <div className="rounded-[12px] border border-[var(--line)] p-3 text-xs">
                    <p className="font-semibold text-[var(--muted)]">Catatan lapangan</p>
                    <p className="mt-1 text-[var(--ink)]">{detailQuery.data.posko.catatan}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {detailQuery.data.posko.kontak_pic.startsWith("0") ||
                  detailQuery.data.posko.kontak_pic.startsWith("+") ? (
                    <a
                      href={`tel:${detailQuery.data.posko.kontak_pic}`}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)]"
                    >
                      <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{detailQuery.data.posko.kontak_pic}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleCopyDetailPic(detailQuery.data.posko.kontak_pic)}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] hover:bg-[var(--paper)]"
                    >
                      <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{detailQuery.data.posko.kontak_pic}</span>
                    </button>
                  )}

                  <a
                    href={buildGoogleMapsRouteUrl(
                      detailQuery.data.posko.latitude,
                      detailQuery.data.posko.longitude,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
                  >
                    <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Buka Rute</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </NavShell>
  );
}

export default function PetaPublikPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[var(--paper)] text-sm text-[var(--muted)]">
          Memuat peta posko Selat Sunda...
        </div>
      }
    >
      <PetaPublikInner />
    </Suspense>
  );
}
