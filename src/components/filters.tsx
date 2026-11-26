"use client";

import { Search, X } from "lucide-react";
import { cn } from "@/lib/format";

export function FilterBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-end gap-2.5", className)}>{children}</div>;
}

export function SearchInput({ value, onChange, placeholder, label = "Buscar", className }: { value: string; onChange: (v: string) => void; placeholder: string; label?: string; className?: string }) {
  return (
    <div className={cn("relative min-w-[220px] flex-1", className)}>
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-8 text-[13px] placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
      />
      {value && (
        <button type="button" aria-label="Limpiar búsqueda" onClick={() => onChange("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink">
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function MiniSelect({ label, value, onChange, options, className }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; className?: string }) {
  const id = `f-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-[11.5px] font-medium text-muted">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 min-w-[130px] rounded-lg border border-line bg-white px-2.5 text-[13px] text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function DateRange({ label, from, to, onChange }: { label: string; from: string; to: string; onChange: (from: string, to: string) => void }) {
  const id = `d-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-[11.5px] font-medium text-muted">{label}</legend>
      <div className="flex items-center gap-1">
        <input aria-label={`${label} desde`} id={id} type="date" value={from} max={to || undefined} onChange={(e) => onChange(e.target.value, to)} className="h-9 w-[136px] rounded-lg border border-line bg-white px-2 text-[12.5px] focus:border-primary focus:outline-none" />
        <span className="text-muted">–</span>
        <input aria-label={`${label} hasta`} type="date" value={to} min={from || undefined} onChange={(e) => onChange(from, e.target.value)} className="h-9 w-[136px] rounded-lg border border-line bg-white px-2 text-[12.5px] focus:border-primary focus:outline-none" />
      </div>
    </fieldset>
  );
}

export function ActiveChips({ chips, onClear }: { chips: { label: string; onRemove: () => void }[]; onClear: () => void }) {
  if (chips.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <span key={c.label} className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-soft py-0.5 pl-2.5 pr-1 text-[12px] font-medium text-primary">
          {c.label}
          <button type="button" aria-label={`Quitar filtro ${c.label}`} onClick={c.onRemove} className="rounded-full p-0.5 hover:bg-primary/10">
            <X size={12} />
          </button>
        </span>
      ))}
      <button type="button" onClick={onClear} className="text-[12px] font-medium text-ink-2 underline-offset-2 hover:underline">
        Limpiar filtros
      </button>
    </div>
  );
}
