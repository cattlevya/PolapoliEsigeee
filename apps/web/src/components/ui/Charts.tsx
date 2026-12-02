"use client";

import { formatWibHour } from "@/lib/format";
import type { AqiHistoryPoint } from "@/lib/types";

export function AqiHistoryChart({
  data,
  height = 240,
}: {
  data: AqiHistoryPoint[];
  height?: number;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-[12px] border border-dashed border-[var(--line)] text-xs text-[var(--muted)]">
        Belum ada deret waktu historis untuk digambar.
      </div>
    );
  }

  const width = 680;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const allVals = data.flatMap((d) =>
    [d.aqi_aktual, d.h1_prediksi, d.h3_prediksi].filter((v): v is number => v !== null),
  );
  const rawMax = Math.max(...allVals, 100);
  const rawMin = Math.min(...allVals, 0);
  const yMax = Math.ceil((rawMax + 10) / 20) * 20;
  const yMin = Math.max(0, Math.floor((rawMin - 10) / 20) * 20);
  const span = Math.max(20, yMax - yMin);

  const xOf = (idx: number) =>
    padL + (data.length === 1 ? plotW / 2 : (idx / (data.length - 1)) * plotW);
  const yOf = (val: number) => padT + plotH - ((val - yMin) / span) * plotH;

  const buildPath = (getter: (pt: AqiHistoryPoint) => number | null) => {
    let d = "";
    data.forEach((pt, idx) => {
      const val = getter(pt);
      if (val === null) return;
      const prev = idx > 0 ? data[idx - 1] : undefined;
      const cmd = d === "" || !prev || getter(prev) === null ? "M" : "L";
      d += `${cmd}${xOf(idx).toFixed(1)},${yOf(val).toFixed(1)} `;
    });
    return d.trim();
  };

  const actualPath = buildPath((pt) => pt.aqi_aktual);
  const h1Path = buildPath((pt) => pt.h1_prediksi);
  const h3Path = buildPath((pt) => pt.h3_prediksi);
  const yTicks = [yMin, yMin + span * 0.5, yMax];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
          <span className="inline-block h-0.5 w-5 bg-[#111111] dark:bg-white" />
          AQI Aktual (CAMS)
        </span>
        <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
          <span className="inline-block h-0.5 w-5 border-b-2 border-dashed border-[#FF7E00]" />
          Prediksi LSTM H+1
        </span>
        <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
          <span className="inline-block h-0.5 w-5 border-b-2 border-dotted border-[#8F3F97]" />
          Prediksi LSTM H+3
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Grafik deret waktu AQI aktual dan prakiraan LSTM"
      >
        {yTicks.map((tick) => {
          const y = yOf(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="var(--line)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[var(--muted)] text-[11px] tabular-nums"
              >
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        <path d={actualPath} fill="none" stroke="var(--ink)" strokeWidth={2.5} />
        {h1Path && (
          <path d={h1Path} fill="none" stroke="#FF7E00" strokeWidth={2} strokeDasharray="6 4" />
        )}
        {h3Path && (
          <path d={h3Path} fill="none" stroke="#8F3F97" strokeWidth={1.8} strokeDasharray="2 4" />
        )}

        {[0, Math.floor((data.length - 1) / 2), data.length - 1]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((idx) => {
            const pt = data[idx];
            if (!pt) return null;
            return (
              <text
                key={idx}
                x={xOf(idx)}
                y={height - 8}
                textAnchor="middle"
                className="fill-[var(--muted)] text-[11px] tabular-nums"
              >
                {formatWibHour(pt.waktu)} WIB
              </text>
            );
          })}
      </svg>
    </div>
  );
}

export function MetricsBarChart({
  items,
}: {
  items: { horizon: string; lstm: number; baseline: number }[];
}) {
  const maxVal = Math.max(...items.flatMap((i) => [i.lstm, i.baseline]), 1);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
          <span className="inline-block h-3 w-3 rounded bg-[#C6F432] ring-1 ring-[#111111]" />
          Model LSTM
        </span>
        <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
          <span className="inline-block h-3 w-3 rounded bg-[#3A3A3A]" />
          Baseline Persistensi
        </span>
      </div>
      <div className="space-y-3">
        {items.map((row) => (
          <div key={row.horizon} className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-[var(--ink)]">{row.horizon}</span>
              <span className="tabular-nums text-[var(--muted)]">
                LSTM {row.lstm.toFixed(2)} vs Baseline {row.baseline.toFixed(2)}
              </span>
            </div>
            <div className="space-y-1">
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--paper)]">
                <div
                  className="h-full rounded-full bg-[#C6F432] ring-1 ring-[#111111]/40"
                  style={{ width: `${Math.max(4, (row.lstm / maxVal) * 100)}%` }}
                />
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--paper)]">
                <div
                  className="h-full rounded-full bg-[#3A3A3A]"
                  style={{ width: `${Math.max(4, (row.baseline / maxVal) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
