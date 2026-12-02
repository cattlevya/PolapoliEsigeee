"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, ShieldAlert } from "lucide-react";
import { NavShell } from "@/components/ui/NavShell";
import { EmptyState, SkeletonBlock } from "@/components/ui/StatesAndBanners";
import { fetchZona } from "@/lib/api";
import { downloadGeoJson } from "@/lib/format";
import { PUBLIC_NAV_ITEMS } from "@/lib/nav";

export default function InfoZonaPage() {
  const zonaQuery = useQuery({
    queryKey: ["zona-krb"],
    queryFn: fetchZona,
  });

  const rings = (zonaQuery.data?.features ?? []).filter((f) => f.properties.radius_km > 0);

  return (
    <NavShell items={PUBLIC_NAV_ITEMS}>
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              Pedoman Spasial Selat Sunda
            </p>
            <h1 className="text-2xl font-extrabold text-[var(--ink)]">
              Zona Rawan Bencana (KRB) &amp; Kualitas Udara
            </h1>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Berpusat di kawah Gunung Anak Krakatau (-6,1021° LS; 105,4230° BT) menggunakan
              elipsoid geodesik WGS84.
            </p>
          </div>
          {zonaQuery.data && (
            <button
              type="button"
              onClick={() => downloadGeoJson("zona-krb-anak-krakatau.geojson", zonaQuery.data)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh GeoJSON Zona</span>
            </button>
          )}
        </header>

        {zonaQuery.isLoading ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
            <SkeletonBlock className="h-24" />
          </div>
        ) : zonaQuery.isError ? (
          <EmptyState
            judul="Data zona bahaya gagal dimuat"
            deskripsi="Periksa koneksi server lalu muat ulang."
            aksi={
              <button
                type="button"
                onClick={() => void zonaQuery.refetch()}
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
              >
                Coba Lagi
              </button>
            }
          />
        ) : (
          <div className="space-y-3">
            {rings.map((feat) => {
              const p = feat.properties;
              const isUdara = p.tipe === "zona_udara";
              return (
                <article
                  key={p.kode}
                  className="flex flex-col gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      aria-hidden="true"
                      className={`mt-1 h-9 w-9 shrink-0 rounded-full ${
                        isUdara
                          ? "border-2 border-dashed border-[#111111]"
                          : "border border-black/20"
                      }`}
                      style={isUdara ? undefined : { backgroundColor: p.warna }}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-extrabold text-[var(--ink)]">{p.nama}</h2>
                        <span className="rounded-full bg-[var(--paper)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--ink)]">
                          Radius {p.radius_km} km
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[var(--muted)]">{p.tindakan}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <section className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#E5484D]" aria-hidden="true" />
            <div className="space-y-1 text-xs leading-relaxed text-[var(--muted)]">
              <p className="text-sm font-bold text-[var(--ink)]">Aturan Prioritas Status Posko</p>
              <p>
                1. <strong>Berisiko</strong>: posko berada di dalam radius aman (default 20 km / KRB
                I) dan otomatis dikeluarkan dari rekomendasi alokasi baru.
              </p>
              <p>
                2. <strong>Penuh</strong>: sisa kapasitas 0 jiwa. 3. <strong>Waspada</strong>:
                keterisian &ge; 85% atau logistik Menipis/Kritis. 4. <strong>Aman</strong>: siap
                menerima pengungsi.
              </p>
            </div>
          </div>
        </section>
      </div>
    </NavShell>
  );
}
