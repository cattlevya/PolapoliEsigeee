"use client";

import { Minus, Plus } from "lucide-react";

export function TabPills<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex w-full rounded-full border border-[var(--line)] bg-[var(--paper)] p-1"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`min-h-[44px] flex-1 rounded-full px-3 text-xs font-semibold transition-colors ${
              active
                ? "bg-[#111111] text-white shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                  active ? "bg-[#C6F432] text-[#111111]" : "bg-[var(--line)] text-[var(--ink)]"
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function StepperInput({
  label,
  value,
  min = 0,
  max,
  onChange,
  id,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  onChange: (next: number) => void;
  id: string;
}) {
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-[var(--ink)]">
          {label}
        </label>
        <span className="text-xs text-[var(--muted)] tabular-nums">Maks. {max}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(clamp(value - 10))}
          aria-label="Kurangi 10 pengungsi"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          -10
        </button>
        <button
          type="button"
          onClick={() => onChange(clamp(value - 1))}
          aria-label="Kurangi 1 pengungsi"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value || "0", 10);
            onChange(Number.isNaN(parsed) ? 0 : clamp(parsed));
          }}
          className="min-h-[44px] w-full rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-3 text-center text-lg font-bold tabular-nums text-[var(--ink)] focus:border-[#111111]"
        />
        <button
          type="button"
          onClick={() => onChange(clamp(value + 1))}
          aria-label="Tambah 1 pengungsi"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onChange(clamp(value + 10))}
          aria-label="Tambah 10 pengungsi"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs font-bold text-[var(--ink)] hover:bg-[var(--paper)]"
        >
          +10
        </button>
      </div>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold text-[var(--ink)]">{label}</p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={label}>
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={`min-h-[44px] rounded-[12px] border px-3 text-sm font-semibold transition-all ${
                active
                  ? "border-[#111111] bg-[#111111] text-white"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ToggleSwitch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-left"
    >
      <div>
        <p className="text-sm font-semibold text-[var(--ink)]">{label}</p>
        {description && <p className="text-xs text-[var(--muted)]">{description}</p>}
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-[#C6F432]" : "bg-[var(--line)]"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-[#111111] transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}
