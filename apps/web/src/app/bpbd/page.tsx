"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { KrakatauMap } from "@/components/map/KrakatauMap";
import { TabPills } from "@/components/ui/Controls";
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
import { DemoBadge } from "@/components/ui/StatusBadge";
import {
  ApiClientError,
  fetchAlerts,
  fetchAqiCurrent,
  fetchAqiForecast,
  fetchPoskoAll,
  fetchZona,
  triggerIngestRefresh,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatWibDateTime } from "@/lib/format";
import { BPBD_NAV_ITEMS } from "@/lib/nav";
import { useUi } from "@/lib/providers";

export default function BpbdCommandCenterPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { token } = useAuth();
  const { isOnline, pushToast } = useUi();

  const [tab, setTab] = useState<"aman" | "berisiko" | "semua">("aman");
  const [radiusAman, setRadiusAman] = useState(20);
  const [searchText, setSearchText] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState(false);

  useEffect(() => {
    if (!alertsDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAlertsDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [alertsDrawerOpen]);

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

  const refreshMutation = useMutation({
    mutationFn: () => {
      if (!token) throw new ApiClientError("TIDAK_TERAUTENTIKASI", "Silakan masuk kembali.", 401);
      return triggerIngestRefresh(token);
    },
    onSuccess: (res) => {
      pushToast(res.sukses ? "sukses" : "galat", res.pesan);
      queryClient.invalidateQueries({ queryKey: ["aqi-current"] });
      queryClient.invalidateQueries({ queryKey: ["aqi-forecast"] });
      queryClient.invalidateQueries({ queryKey: ["aqi-history"] });
      queryClient.invalidateQueries({ queryKey: ["alerts"] });
    },
    onError: (err) => {
      pushToast("galat", err instanceof Error ? err.message : "Gagal memperbarui telemetri.");
    },
  });

  const allFeatures = useMemo(() => poskoQuery.data?.features ?? [], [poskoQuery.data]);
  const counts = useMemo(() => {
    const aman = allFeatures.filter((f) => f.properties.status_tampil === "Aman").length;
    const berisiko = allFeatures.filter((f) => f.properties.status_tampil === "Berisiko").length;
    return { aman, berisiko, semua: allFeatures.length };
  }, [allFeatures]);

  const filteredFeatures = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return allFeatures.filter((f) => {
      const p = f.properties;
      if (tab === "aman" && p.status_tampil !== "Aman") return false;
      if (tab === "berisiko" && p.status_tampil !== "Berisiko") return false;
      if (q && !p.nama_posko.toLowerCase().includes(q) && !p.wilayah.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allFeatures, tab, searchText]);

  const selectedPosko = useMemo(() => {
    const found =
      allFeatures.find((f) => f.properties.id === selectedId) ?? filteredFeatures[0] ?? null;
    return found ? found.properties : null;
  }, [allFeatures, filteredFeatures, selectedId]);

  const alertCount = alertsQuery.data?.jumlah ?? 0;

  return (
    <NavShell
      items={BPBD_NAV_ITEMS}
      alertCount={alertCount}
      onBellClick={() => setAlertsDrawerOpen(true)}
      showDarkToggle
    >
      <OfflineBar
        isOnline={isOnline}
        dataUsang={aqiCurrentQuery.data?.data_usang}
        umurMenit={aqiCurrentQuery.data?.umur_data_menit}
      />

      <div className="flex flex-1 flex-col gap-3 p-3 md:p-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold tracking-tight text-[var(--ink)]">
              Command Center BPBD
            </h1>
            {allFeatures.some((f) => f.properties.is_demo) && <DemoBadge />}
          </div>
          <button
            type="button"
            onClick={() => refreshMutation.mutate()}
            disabled={refreshMutation.isPending}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] shadow-sm hover:bg-[var(--paper)] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshMutation.isPending ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>
              {refreshMutation.isPending ? "Mengambil Open-Meteo..." : "Ambil Data Udara Terbaru"}
            </span>
          </button>
        </header>

        <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[320px_1fr]">
          <aside className="flex min-w-0 flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)] lg:max-h-[calc(100vh-120px)]">
            <TabPills
              ariaLabel="Filter status posko"
              value={tab}
              onChange={setTab}
              options={[
                { value: "aman", label: "Aman", count: counts.aman },
                { value: "berisiko", label: "Berisiko", count: counts.berisiko },
                { value: "semua", label: "Semua", count: counts.semua },
              ]}
            />

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari nama posko / wilayah..."
                aria-label="Cari posko"
                className="min-h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--paper)] pl-9 pr-3 text-sm text-[var(--ink)] focus:border-[#111111]"
              />
            </div>

            <div className="rounded-[12px] bg-[var(--paper)] px-3 py-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="slider-radius-bpbd" className="font-semibold text-[var(--ink)]">
                  Radius aman (KRB)
                </label>
                <span className="font-bold tabular-nums">{radiusAman} km</span>
              </div>
              <input
                id="slider-radius-bpbd"
                type="range"
                min={5}
                max={50}
                step={5}
                value={radiusAman}
                onChange={(e) => setRadiusAman(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#111111]"
              />
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {poskoQuery.isLoading ? (
                <>
                  <SkeletonBlock className="h-24" />
                  <SkeletonBlock className="h-24" />
                </>
              ) : poskoQuery.isError ? (
                <EmptyState
                  judul="Gagal memuat daftar posko"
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
                  judul="Tidak ada posko di kategori ini"
                  deskripsi="Pindah ke tab Semua atau sesuaikan slider radius aman."
                />
              ) : (
                filteredFeatures.map((feat) => (
                  <PoskoCard
                    key={feat.properties.id}
                    posko={feat.properties}
                    selected={feat.properties.id === selectedPosko?.id}
                    onSelect={() => setSelectedId(feat.properties.id)}
                    onDetailClick={() => router.push("/bpbd/posko")}
                  />
                ))
              )}
            </div>
          </aside>

          <div className="relative flex min-h-[540px] flex-col gap-3 lg:h-[calc(100vh-120px)]">
            <ForecastStrip
              current={aqiCurrentQuery.data}
              forecast={aqiForecastQuery.data}
              compact
            />

            <div className="relative flex-1 min-h-[380px]">
              <KrakatauMap
                poskoFeatures={allFeatures}
                zonaGeoJson={zonaQuery.data}
                selectedId={selectedPosko?.id ?? null}
                onSelectPosko={(p) => setSelectedId(p.id)}
                radiusAmanKm={radiusAman}
                windSpeedKnots={aqiCurrentQuery.data?.wind_speed}
              />

              {selectedPosko && (
                <div className="pointer-events-auto mt-3 lg:absolute lg:inset-x-4 lg:bottom-4 lg:z-[500] lg:mt-0">
                  <FloatingDetailCard
                    posko={selectedPosko}
                    aqiCurrent={aqiCurrentQuery.data}
                    primaryActionLabel="Kelola / Alihkan Warga"
                    onPrimaryAction={() => router.push("/bpbd/posko")}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {alertsDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Panel Notifikasi Peringatan"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAlertsDrawerOpen(false);
          }}
          className="fixed inset-0 z-[1200] flex justify-end bg-black/40"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink)]">Peringatan Sistem</h2>
                <p className="text-xs text-[var(--muted)]">
                  Turunan langsung dari AQI prakiraan &amp; kondisi posko
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAlertsDrawerOpen(false)}
                aria-label="Tutup panel notifikasi"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {(alertsQuery.data?.alerts ?? []).map((item) => (
                <div key={item.id} className="space-y-1">
                  <AlertBanner tingkat={item.tingkat} judul={item.judul} pesan={item.pesan} />
                  <p className="px-1 text-[11px] text-[var(--muted)]">
                    {item.sumber} · {formatWibDateTime(item.waktu)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </NavShell>
  );
}
