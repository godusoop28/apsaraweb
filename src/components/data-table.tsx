"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/format";
import { useDemo } from "@/lib/store";
import { EmptyState } from "./ui";

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  title?: string;
  align?: "left" | "right" | "center";
  render: (row: T) => React.ReactNode;
  sort?: (row: T) => string | number;
  footer?: React.ReactNode;
  sticky?: boolean;
  width?: string;
  className?: string;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  selectedKey,
  rowClassName,
  pageSize: initialPageSize = 10,
  paginate = true,
  maxHeight,
  empty,
  caption,
  initialSort,
  compact,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (r: T) => string;
  onRowClick?: (r: T) => void;
  selectedKey?: string;
  rowClassName?: (r: T) => string | undefined;
  pageSize?: number;
  paginate?: boolean;
  maxHeight?: string;
  empty?: React.ReactNode;
  caption: string;
  initialSort?: { key: string; dir: "asc" | "desc" };
  compact?: boolean;
}) {
  const { prefs } = useDemo();
  const dense = compact ?? prefs.density === "compacta";
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    const f = col.sort;
    return [...rows].sort((a, b) => {
      const va = f(a),
        vb = f(b);
      const r = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "es");
      return sort.dir === "asc" ? r : -r;
    });
  }, [rows, sort, columns]);

  const pages = paginate ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const cur = Math.min(page, pages - 1);
  const visible = paginate ? sorted.slice(cur * pageSize, cur * pageSize + pageSize) : sorted;
  const hasFooter = columns.some((c) => c.footer !== undefined);
  const cellPad = dense ? "py-1.5" : "py-2.5";

  const toggle = (k: string) => {
    setSort((s) => (s?.key === k ? (s.dir === "asc" ? { key: k, dir: "desc" } : undefined) : { key: k, dir: "asc" }));
    setPage(0);
  };

  return (
    <div className="flex min-w-0 flex-col">
      <div className={cn("relative min-w-0 overflow-auto rounded-lg border border-line", maxHeight && "lg:max-h-[var(--mh)]")} style={maxHeight ? ({ "--mh": maxHeight } as React.CSSProperties) : undefined}>
        <table className="w-full border-collapse text-[12.5px]">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-10">
            <tr className="bg-[#f6f8f9]">
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    title={c.title}
                    aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}
                    style={c.width ? { width: c.width, minWidth: c.width } : undefined}
                    className={cn(
                      "whitespace-nowrap border-b border-line px-3 py-2.5 text-[12px] font-semibold text-ink-2",
                      c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left",
                      c.sticky && "sticky left-0 z-10 bg-[#f6f8f9] shadow-[1px_0_0_var(--color-line)]",
                    )}
                  >
                    {c.sort ? (
                      <button type="button" onClick={() => toggle(c.key)} className={cn("inline-flex items-center gap-1 hover:text-ink", c.align === "right" && "flex-row-reverse")}>
                        {c.header}
                        {active ? sort!.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : <ChevronsUpDown size={12} className="opacity-40" />}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={columns.length}>{empty ?? <EmptyState title="Sin resultados" description="No hay registros que coincidan con los filtros." />}</td>
              </tr>
            )}
            {visible.map((r) => {
              const k = rowKey(r);
              const sel = selectedKey === k;
              return (
                <tr
                  key={k}
                  onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cn("group border-b border-line-soft text-ink last:border-0 transition-colors", onRowClick && "cursor-pointer", sel ? "bg-primary-soft" : "bg-white hover:bg-[#f7faf9]", rowClassName?.(r))}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={cn(
                        "whitespace-nowrap px-3",
                        cellPad,
                        c.align === "right" ? "tnum text-right" : c.align === "center" ? "text-center" : "text-left",
                        c.sticky && cn("sticky left-0 z-[1] shadow-[1px_0_0_var(--color-line)]", sel ? "bg-primary-soft" : "bg-white group-hover:bg-[#f7faf9]"),
                        c.className,
                      )}
                    >
                      {c.render(r)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
          {hasFooter && visible.length > 0 && (
            <tfoot className="sticky bottom-0 z-10">
              <tr className="bg-[#eef3f2]">
                {columns.map((c) => (
                  <td key={c.key} className={cn("whitespace-nowrap border-t border-line px-3 py-2.5 text-[12.5px] font-semibold text-ink", c.align === "right" && "tnum text-right", c.sticky && "sticky left-0 bg-[#eef3f2] shadow-[1px_0_0_var(--color-line)]")}>
                    {c.footer}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {paginate && sorted.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-muted">
          <div className="flex items-center gap-2">
            <span>
              Mostrando {cur * pageSize + 1}–{Math.min(sorted.length, cur * pageSize + pageSize)} de {sorted.length}
            </span>
            <label className="sr-only" htmlFor={`ps-${caption}`}>
              Filas por página
            </label>
            <select
              id={`ps-${caption}`}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
              className="h-7 rounded-md border border-line bg-white px-1.5 text-[12px] text-ink"
            >
              {[10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} por página
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Página anterior" disabled={cur === 0} onClick={() => setPage(cur - 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-white text-ink-2 disabled:opacity-40">
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: pages }, (_, i) => i)
              .filter((i) => i === 0 || i === pages - 1 || Math.abs(i - cur) <= 1)
              .map((i, idx, arr) => (
                <span key={i} className="flex items-center gap-1">
                  {idx > 0 && arr[idx - 1] !== i - 1 && <span className="px-1">…</span>}
                  <button type="button" aria-current={i === cur ? "page" : undefined} onClick={() => setPage(i)} className={cn("h-7 min-w-7 rounded-md px-2 text-[12px] font-medium", i === cur ? "bg-petrol-900 text-white" : "border border-line bg-white text-ink-2 hover:bg-canvas")}>
                    {i + 1}
                  </button>
                </span>
              ))}
            <button type="button" aria-label="Página siguiente" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-white text-ink-2 disabled:opacity-40">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
