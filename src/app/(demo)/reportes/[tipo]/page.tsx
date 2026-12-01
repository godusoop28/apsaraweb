"use client";

import { useParams } from "next/navigation";
import { useMemo } from "react";
import { AlertTriangle, ArrowLeft, Download, Printer } from "lucide-react";
import Link from "next/link";
import { DateRange, FilterBar, MiniSelect } from "@/components/filters";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, LinkButton, Segmented } from "@/components/ui";
import { Monogram } from "@/components/layout/logo";
import { REPORTS, runReport } from "@/features/reports/reports";
import { InterestMatrix } from "@/features/reports/interest-matrix";
import { CUTOFF, CUTOFF_LABEL, cn, fdate, integer, monthLabel } from "@/lib/format";
import { exportCsv } from "@/lib/export";
import { useDemo } from "@/lib/store";
import type { ContextFilter } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

export default function ReportPage() {
  const { tipo } = useParams<{ tipo: string }>();
  const { state, prefs, fullState, company } = useDemo();
  const companyLabel = tipo === "comparativo" ? "APSARA y ASHIR (comparativo)" : company ? company.shortName : "Consolidado APSARA + ASHIR";
  const toast = useToast();
  const def = REPORTS.find((r) => r.slug === tipo);
  const [f, setF, clear] = useQueryState({ desde: "2026-06-01", hasta: CUTOFF, contexto: "", estatus: "", agrupar: "mes", anio: "2026" });
  const ctx = (f.contexto || prefs.context) as ContextFilter;
  const result = useMemo(() => (def ? runReport(state, def.slug, { from: def.usesDates ? f.desde : "", to: def.usesDates ? f.hasta : "", ctx, status: f.estatus, full: fullState }) : null), [state, fullState, def, f.desde, f.hasta, ctx, f.estatus]);

  if (!def || !result)
    return (
      <Card className="mt-8">
        <EmptyState icon={AlertTriangle} title="Reporte no encontrado" action={<LinkButton href="/reportes" variant="primary">Ver catálogo</LinkButton>} />
      </Card>
    );

  if (def.slug === "intereses")
    return (
      <div className="anim-fade">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/reportes" aria-label="Volver al catálogo" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
              <ArrowLeft size={17} />
            </Link>
            <div>
              <h1 className="font-serif text-[24px] font-semibold leading-tight sm:text-[28px]">{def.title}</h1>
              <p className="text-[13px] text-ink-2">{def.desc}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <MiniSelect label="Año" value={f.anio} onChange={(v) => setF({ anio: v })} options={[{ value: "2025", label: "2025" }, { value: "2026", label: "2026" }, { value: "2027", label: "2027" }]} />
            <MiniSelect label="Forma de pago" value={f.contexto} onChange={(v) => setF({ contexto: v })} options={[{ value: "", label: "Filtro global" }, { value: "todas", label: "Todas" }, { value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
          </div>
        </div>
        <InterestMatrix state={state} year={f.anio} ctx={ctx} />
      </div>
    );

  const grouped = f.agrupar === "mes" && result.rows.some((r) => r.month);
  const groups = new Map<string, typeof result.rows>();
  for (const r of result.rows) {
    const k = grouped ? r.month ?? "—" : "all";
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  const doExport = () => {
    exportCsv(`reporte-${def.slug}-${prefs.company}-${CUTOFF}`, ["Empresa (contexto)", ...result.headers.map((h) => h.label)], result.rows.map((r) => [companyLabel, ...r.csv]));
    toast({ title: "Exportación generada", body: `Archivo CSV (UTF-8, compatible con Excel) con ${result.count} filas ficticias.` });
  };

  return (
    <div className="anim-fade">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/reportes" aria-label="Volver al catálogo" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </Link>
          <div>
            <h1 className="font-serif text-[24px] font-semibold leading-tight sm:text-[28px]">{def.title}</h1>
            <p className="text-[13px] text-ink-2">{def.desc}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button icon={Printer} onClick={() => window.print()}>
            Vista de impresión
          </Button>
          <Button variant="primary" icon={Download} onClick={doExport} disabled={!result.count}>
            Exportar CSV
          </Button>
        </div>
      </div>
      <Card className="no-print mb-4 p-4">
        <FilterBar>
          {def.usesDates && <DateRange label="Periodo" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />}
          <MiniSelect label="Forma de pago" value={f.contexto} onChange={(v) => setF({ contexto: v })} options={[{ value: "", label: `Filtro global (${prefs.context === "todas" ? "Todas" : prefs.context})` }, { value: "todas", label: "Todas" }, { value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
          {def.usesStatus && <MiniSelect label="Estatus" value={f.estatus} onChange={(v) => setF({ estatus: v })} options={[{ value: "", label: "Todos" }, ...def.usesStatus.map((s) => ({ value: s, label: s }))]} />}
          <div className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-muted">Agrupación</span>
            <Segmented size="sm" label="Agrupación" value={f.agrupar as "mes" | "ninguna"} onChange={(v) => setF({ agrupar: v })} options={[{ value: "mes", label: "Por mes" }, { value: "ninguna", label: "Sin agrupar" }]} />
          </div>
          <Button size="sm" variant="ghost" className="h-9" onClick={clear}>
            Limpiar
          </Button>
        </FilterBar>
      </Card>

      <Card className="p-6 print:border-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <Monogram size={36} />
            <div>
              <p className="font-serif text-[20px] font-semibold">{def.title}</p>
              <p className="text-[12.5px] text-muted">
                Empresa: <b className="text-ink">{companyLabel}</b> · Fecha de corte {CUTOFF_LABEL} · {def.usesDates ? `Rango ${fdate(f.desde)} – ${fdate(f.hasta)}` : "Sin rango de fechas"} · Forma de pago: {ctx === "todas" ? "Todas" : ctx === "efectivo" ? "Efectivo" : "Transferencia"}{def.usesStatus && f.estatus ? ` · Estatus: ${f.estatus}` : ""}
              </p>
            </div>
          </div>
          <div className="flex gap-6 text-right">
            <div>
              <p className="text-[11.5px] text-muted">Registros</p>
              <p className="tnum text-[20px] font-semibold">{integer(result.count)}</p>
            </div>
            <div>
              <p className="text-[11.5px] text-muted">{result.totalLabel}</p>
              <p className="tnum text-[20px] font-semibold">{result.total}</p>
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11.5px] text-muted">{def.sums}. Datos ficticios de demostración.</p>
        {result.count === 0 ? (
          <EmptyState title="Sin datos para estos filtros" description={def.needsCash && company && !company.cashEnabled ? `${company.shortName} no tiene caja física habilitada.` : "Amplía el periodo o cambia la forma de pago o la empresa."} action={<Button size="sm" onClick={clear}>Restablecer filtros</Button>} />
        ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-[12.5px]">
              <caption className="sr-only">{def.title}</caption>
              <thead className="bg-[#f6f8f9] text-[12px] text-ink-2">
                <tr>
                  {result.headers.map((h) => (
                    <th key={h.label} scope="col" className={cn("whitespace-nowrap px-3 py-2.5 font-semibold", h.align === "right" ? "text-right" : "text-left")}>
                      {h.label}
                    </th>
                  ))}
                </tr>
              </thead>
              {Array.from(groups.entries()).map(([k, rows]) => (
                <tbody key={k}>
                  {grouped && (
                    <tr className="bg-[#eef3f2]">
                      <th scope="rowgroup" colSpan={result.headers.length} className="px-3 py-2 text-left text-[12px] font-semibold capitalize text-ink">
                        {k === "—" ? "Sin fecha" : monthLabel(k)} <span className="font-normal text-muted">· {rows.length} registros</span>
                      </th>
                    </tr>
                  )}
                  {rows.map((r, i) => (
                    <tr key={i} className={cn("border-t border-line-soft", r.tone === "bad" && "text-bad")}>
                      {r.cells.map((c, j) => (
                        <td key={j} className={cn("whitespace-nowrap px-3 py-2", result.headers[j]?.align === "right" && "tnum text-right")}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
              {result.foot && (
                <tfoot>
                  <tr className="border-t-2 border-line bg-[#eef3f2] font-semibold">
                    {result.foot.map((c, j) => (
                      <td key={j} className={cn("whitespace-nowrap px-3 py-2", result.headers[j]?.align === "right" && "tnum text-right")}>
                        {c}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
        <div className="mt-4 flex items-center justify-between text-[11px] text-muted">
          <span>Generado en el entorno de demostración · corte {CUTOFF_LABEL}</span>
          <Badge tone="warn">Demostración · sin validez operativa</Badge>
        </div>
      </Card>
    </div>
  );
}
