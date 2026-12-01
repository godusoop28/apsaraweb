"use client";

import { useEffect, useRef, useState } from "react";
import { Columns3 } from "lucide-react";
import { cn } from "@/lib/format";

/** Estado persistente en localStorage (sólo preferencias visuales). */
export function usePersistentState<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setV(JSON.parse(raw) as T);
    } catch {}
  }, [key]);
  const set = (nv: T) => {
    setV(nv);
    try {
      localStorage.setItem(key, JSON.stringify(nv));
    } catch {}
  };
  return [v, set];
}

export function ColumnPicker({ all, visible, onChange, presets }: { all: { key: string; label: string; locked?: boolean }[]; visible: string[]; onChange: (v: string[]) => void; presets?: { label: string; keys: string[] }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-medium text-ink-2 hover:bg-canvas">
        <Columns3 size={14} aria-hidden /> Columnas ({visible.length})
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-[260px] rounded-xl border border-line bg-white p-2 shadow-[var(--shadow-pop)] anim-fade">
          {presets && (
            <div className="mb-2 flex gap-1 border-b border-line-soft pb-2">
              {presets.map((p) => (
                <button key={p.label} type="button" onClick={() => onChange(p.keys)} className="flex-1 rounded-md bg-canvas px-2 py-1 text-[12px] font-medium text-ink hover:bg-primary-soft">
                  {p.label}
                </button>
              ))}
            </div>
          )}
          <ul className="max-h-[320px] overflow-y-auto">
            {all.map((c) => {
              const on = visible.includes(c.key);
              return (
                <li key={c.key}>
                  <label className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[12.5px] hover:bg-canvas", c.locked && "cursor-default opacity-60")}>
                    <input type="checkbox" className="h-3.5 w-3.5 accent-[#087F65]" checked={on} disabled={c.locked} onChange={() => onChange(on ? visible.filter((k) => k !== c.key) : all.map((x) => x.key).filter((k) => k === c.key || visible.includes(k)))} />
                    {c.label}
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
