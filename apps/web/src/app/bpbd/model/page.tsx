"use client";

import { useQuery } from "@tanstack/react-query";
import { MetricsBarChart } from "@/components/ui/Charts";
import { NavShell } from "@/components/ui/NavShell";
import { EmptyState, SkeletonBlock } from "@/components/ui/StatesAndBanners";
import { fetchModelMetrics } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BPBD_NAV_ITEMS } from "@/lib/nav";

export default function PerformaModelBpbdPage() {
  const { token, ready } = useAuth();

  const metricsQuery = useQuery({
    queryKey: ["model-metrics", token],
    queryFn: () => fetchModelMetrics(token!),
    enabled: ready && Boolean(token),
  });

  const m = metricsQuery.data?.metrik;
  const cfg = metricsQuery.data?.konfigurasi as
    | {
        versi_model?: string;
        dataset_sha256?: string;
        tanggal_latih?: string;
        hiperparameter?: Record<string, unknown>;
      }
    | undefined;

  return (
    <NavShell items={BPBD_NAV_ITEMS} showDarkToggle>
      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
            Transparansi Model LSTM Multi-Step
          </p>
          <h1 className="text-2xl font-extrabold text-[var(--ink)]">
            Evaluasi Performa &amp; Baseline Persistensi
          </h1>
        </header>

        {metricsQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <SkeletonBlock className="h-32" />
            <SkeletonBlock className="h-32" />
            <SkeletonBlock className="h-32" />
          </div>
        ) : metricsQuery.isError ? (
          <EmptyState
            judul="Gagal memuat evaluasi model"
            deskripsi="Periksa koneksi ke server API atau status autentikasi BPBD."
            aksi={
              <button
                type="button"
                onClick={() => void metricsQuery.refetch()}
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#111111] px-4 text-xs font-bold text-[#C6F432]"
              >
                Coba Lagi
              </button>
            }
          />
        ) : !m ? (
          <EmptyState
            judul="Metrik model tidak tersedia"
            deskripsi="Pastikan Anda masuk sebagai BPBD dan berkas metrics.json telah dibuat."
          />
        ) : (
          <>
            <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {(["H+1", "H+2", "H+3"] as const).map((h) => {
                const row = m.per_horizon[h];
                const base = m.baseline_persistensi.per_horizon[h];
                return (
                  <div
                    key={h}
                    className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]"
                  >
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-extrabold text-[var(--ink)]">Horizon {h}</h2>
                      <span className="rounded-full bg-[#C6F432] px-2.5 py-0.5 text-xs font-bold text-[#111111] tabular-nums">
                        R² {row.r2.toFixed(4)}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-[10px] bg-[var(--paper)] p-2.5">
                        <p className="text-[var(--muted)]">RMSE Model</p>
                        <p className="text-base font-extrabold tabular-nums">
                          {row.rmse.toFixed(2)}
                        </p>
                        <p className="text-[11px] text-[var(--muted)] tabular-nums">
                          Base {base.rmse.toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-[10px] bg-[var(--paper)] p-2.5">
                        <p className="text-[var(--muted)]">MAE Model</p>
                        <p className="text-base font-extrabold tabular-nums">
                          {row.mae.toFixed(2)}
                        </p>
                        <p className="text-[11px] text-[var(--muted)] tabular-nums">
                          MAPE {row.mape.toFixed(2)}%
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
                <h2 className="mb-3 text-base font-bold text-[var(--ink)]">
                  Perbandingan RMSE per Horizon
                </h2>
                <MetricsBarChart
                  items={[
                    {
                      horizon: "H+1 (1 jam)",
                      lstm: m.per_horizon["H+1"].rmse,
                      baseline: m.baseline_persistensi.per_horizon["H+1"].rmse,
                    },
                    {
                      horizon: "H+2 (2 jam)",
                      lstm: m.per_horizon["H+2"].rmse,
                      baseline: m.baseline_persistensi.per_horizon["H+2"].rmse,
                    },
                    {
                      horizon: "H+3 (3 jam)",
                      lstm: m.per_horizon["H+3"].rmse,
                      baseline: m.baseline_persistensi.per_horizon["H+3"].rmse,
                    },
                  ]}
                />
              </div>

              <div className="space-y-3 rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)]">
                <h2 className="text-base font-bold text-[var(--ink)]">
                  Uji Lonjakan &amp; Latensi Inferensi
                </h2>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-[10px] bg-[var(--paper)] p-3">
                    <p className="text-[var(--muted)]">Lonjakan Top 5% (H+1)</p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      RMSE{" "}
                      {m.perilaku_lonjakan.lonjakan_top_5_persen.metrik_h1_model.rmse.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-[var(--muted)] tabular-nums">
                      Baseline{" "}
                      {m.perilaku_lonjakan.lonjakan_top_5_persen.metrik_h1_baseline.rmse.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-[10px] bg-[var(--paper)] p-3">
                    <p className="text-[var(--muted)]">Latensi Inferensi Tunggal</p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      {m.latensi_inferensi.rata_rata_ms.toFixed(2)} ms
                    </p>
                    <p className="text-[11px] text-[var(--muted)] tabular-nums">
                      p95: {m.latensi_inferensi.p95_ms.toFixed(2)} ms (
                      {m.latensi_inferensi.jumlah_uji} uji)
                    </p>
                  </div>
                </div>
                <div className="rounded-[10px] border border-[var(--line)] p-3 text-xs">
                  <p className="font-semibold text-[var(--ink)]">
                    Ringkasan Artefak ({cfg?.versi_model ?? "lstm_aqi_v1"})
                  </p>
                  <p className="mt-1 text-[var(--muted)]">
                    Sampel uji: <strong className="tabular-nums">{m.jumlah_sampel_test}</strong>{" "}
                    (rentang AQI {m.rentang_aqi_test.min}–{m.rentang_aqi_test.max}) · Lookback 24
                    jam (8 fitur) → Horizon 3 jam.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </NavShell>
  );
}
