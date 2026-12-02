"use client";

import { ArrowDownRight, ArrowUpRight, Minus, Wind } from "lucide-react";
import { formatRelativeTime, formatWibHour } from "@/lib/format";
import type { AqiCurrent, AqiForecast } from "@/lib/types";
import { AqiPill, DemoBadge } from "./StatusBadge";

export function ForecastStrip({
  current,
  forecast,
  compact = false,
}: {
  current?: AqiCurrent | null;
  forecast?: AqiForecast | null;
  compact?: boolean;
}) {
  if (!current && !forecast) return null;

  return (
    <div className="rounded-[16px] border border-[var(--line)] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
            {current?.label_cakupan ?? forecast?.label_cakupan ?? "AQI wilayah (Selat Sunda)"}
          </p>
          {current && (
            <div className="mt-1 flex items-center gap-2.5">
              <span className="text-3xl font-extrabold leading-none tabular-nums text-[var(--ink)]">
                {Math.round(current.aqi_us)}
              </span>
              <AqiPill
                aqi={current.aqi_us}
                kategori={current.kategori}
                kodeWarna={current.kode_warna}
              />
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            {forecast?.is_demo && <DemoBadge label="Model Mock" />}
            {current?.data_usang && (
              <span className="rounded-full bg-[#F2A93B]/25 px-2 py-0.5 text-[11px] font-semibold text-[#111111]">
                Data usang
              </span>
            )}
          </div>
          {current && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)] tabular-nums">
              <Wind className="h-3 w-3" aria-hidden="true" />
              {current.wind_speed} kt · {formatRelativeTime(current.waktu)}
            </span>
          )}
        </div>
      </div>

      {forecast && (
        <div
          className={`mt-3 grid gap-2 ${compact ? "grid-cols-3" : "grid-cols-1 sm:grid-cols-3"}`}
        >
          {forecast.prakiraan.map((item) => {
            const TrenIcon =
              item.tren === "naik" ? ArrowUpRight : item.tren === "turun" ? ArrowDownRight : Minus;
            return (
              <div
                key={item.horizon}
                className="flex items-center justify-between rounded-[12px] border border-[var(--line)] bg-[var(--paper)] px-3 py-2"
              >
                <div>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
                    <span>Perkiraan {item.horizon}</span>
                    <span>({formatWibHour(item.waktu_target)})</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="text-base font-bold tabular-nums text-[var(--ink)]">
                      {Math.round(item.aqi_prediksi)}
                    </span>
                    <TrenIcon className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                  </div>
                </div>
                <AqiPill
                  aqi={item.aqi_prediksi}
                  kategori={item.kategori}
                  kodeWarna={item.kode_warna}
                  compact
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
