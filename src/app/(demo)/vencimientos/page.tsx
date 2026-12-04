"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, FileDown, Landmark, List, PiggyBank, Receipt, Percent } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Button, Card, EmptyState, KpiCard, Notice, PageHeader, Segmented, Select, StatusBadge } from "@/components/ui";
import { addMonths, CUTOFF, cn, fdate, fdateShort, money, monthLong, weekday } from "@/lib/format";
import { agendaEvents, agendaTotals, AGENDA_LABEL, monthRange, type AgendaEvent, type AgendaType } from "@/lib/finance";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";
import { reportAgenda, reportFilterFields } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";

const FILTERS = [
  { value: "todos", label: "Todos" },
  { value: "creditos", label: "Créditos" },
  { value: "inversiones", label: "Inversiones" },
  { value: "intereses", label: "Intereses por cobrar" },
  { value: "rendimientos", label: "Rendimientos por pagar" },
  { value: "capital", label: "Capital por vencer" },
  { value: "pendientes", label: "Pendientes" },
  { value: "vencidos", label: "Vencidos" },
] as const;
type FilterKey = (typeof FILTERS)[number]["value"];

const PREDICATE: Record<FilterKey, (e: AgendaEvent) => boolean> = {
  todos: () => true,
  creditos: (e) => e.type.startsWith("credito"),
  inversiones: (e) => e.type.startsWith("inversion"),
  intereses: (e) => e.type === "credito-interes",
  rendimientos: (e) => e.type === "inversion-rendimiento",
  capital: (e) => e.type === "credito-capital" || e.type === "inversion-capital",
  pendientes: (e) => e.status === "Pendiente",
  vencidos: (e) => e.status === "Vencido",
};

const TYPE_STYLE: Record<AgendaType, { icon: LucideIcon; dot: string; text: string }> = {
  "credito-interes": { icon: Percent, dot: "bg-[#5b7f95]", text: "text-[#3f6176]" },
  "credito-capital": { icon: Landmark, dot: "bg-[#2f4a5c]", text: "text-[#2f4a5c]" },
  "credito-gasto": { icon: Receipt, dot: "bg-[#8a7a5c]", text: "text-[#6d5f44]" },
  "inversion-rendimiento": { icon: PiggyBank, dot: "bg-[#7d6a8f]", text: "text-[#5f4f70]" },
  "inversion-capital": { icon: ArrowUpRight, dot: "bg-[#a0674f]", text: "text-[#82503b]" },
};

const STATUS_BADGE: Record<string, string> = { Pendiente: "Próxima", Vencido: "Vencida", Liquidado: "Pagada" };

export default function VencimientosPage() {
  const { state } = useDemo();
  const [q, setQ] = useQueryState({ mes: CUTOFF.slice(0, 7), dia: CUTOFF, filtro: "todos", vista: "calendario" });
  const [report, setReport] = useState(false);
  const month = `${q.mes}-01`;
  const filter = (FILTERS.some((f) => f.value === q.filtro) ? q.filtro : "todos") as FilterKey;
  const { from, to } = monthRange(month);

  const events = useMemo(() => agendaEvents(state, from, to).filter(PREDICATE[filter]), [state, from, to, filter]);
  const overdueBefore = useMemo(() => agendaEvents(state, "1900-01-01", from).filter((e) => e.date < from && e.status === "Vencido").filter(PREDICATE[filter]), [state, from, filter]);
  const monthTotals = agendaTotals(events);
  const byDay = useMemo(() => {
    const m = new Map<string, AgendaEvent[]>();
    for (const e of events) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return m;
  }, [events]);

  const first = weekday(month);
  const offset = (first + 6) % 7;
  const daysIn = Number(to.slice(8));
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysIn }, (_, i) => `${q.mes}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  const day = q.dia.startsWith(q.mes) ? q.dia : from;
  const selected = byDay.get(day) ?? [];
  const dayIn = selected.filter((e) => e.direction === "entrada" && e.status !== "Liquidado").reduce((x, e) => x + e.amount, 0);
  const dayOut = selected.filter((e) => e.direction === "salida" && e.status !== "Liquidado").reduce((x, e) => x + e.amount, 0);

  const go = (n: number) => {
    const m = addMonths(month, n).slice(0, 7);
    setQ({ mes: m, dia: `${m}-01` });
  };
  const build = useCallback((o: { from: string; to: string; extra: Record<string, string> }, meta: Parameters<typeof reportAgenda>[2]) => reportAgenda(state, { from: o.from || from, to: o.to || to, filter: PREDICATE[filter], filterLabel: FILTERS.find((f) => f.value === filter)!.label, extra: o.extra }, meta), [state, from, to, filter]);
  const reportFields = useMemo(() => reportFilterFields(state, ["person"]), [state]);

  return (
    <div className="anim-fade">
      <PageHeader
        title="Agenda de vencimientos"
        subtitle="Cobros de créditos y pagos a inversionistas: intereses, capital, gastos y rendimientos"
        actions={
          <>
            <Segmented label="Vista" value={q.vista as "calendario" | "lista"} onChange={(v) => setQ({ vista: v })} options={[{ value: "calendario", label: <span className="flex items-center gap-1.5"><CalendarDays size={14} /> Calendario</span> }, { value: "lista", label: <span className="flex items-center gap-1.5"><List size={14} /> Lista</span> }]} />
            <Button icon={FileDown} onClick={() => setReport(true)}>
              Generar reporte
            </Button>
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Entradas esperadas del mes" value={money(monthTotals.toCollect)} icon={ArrowDownLeft} tone="ok" sub="Créditos: intereses, capital y gastos" />
        <KpiCard label="Salidas esperadas del mes" value={money(monthTotals.toPay)} icon={ArrowUpRight} tone="info" sub="Inversiones: rendimientos y capital" />
        <KpiCard label="Obligaciones vencidas" value={String(monthTotals.overdue)} icon={CalendarDays} tone={monthTotals.overdue ? "bad" : "ok"} sub="Dentro del mes mostrado" />
        <KpiCard label="Eventos pendientes" value={String(monthTotals.count)} icon={List} tone="info" sub={`Filtro: ${FILTERS.find((f) => f.value === filter)!.label}`} />
      </div>

      <Card className="mb-4 flex flex-wrap items-center gap-2 p-3">
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Mes anterior" onClick={() => go(-1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-line hover:bg-canvas">
            <ChevronLeft size={16} />
          </button>
          <h2 className="min-w-[170px] text-center font-serif text-[18px] font-semibold capitalize">{monthLong(q.mes)}</h2>
          <button type="button" aria-label="Mes siguiente" onClick={() => go(1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-line hover:bg-canvas">
            <ChevronRight size={16} />
          </button>
          <Button size="sm" variant="outline" onClick={() => setQ({ mes: CUTOFF.slice(0, 7), dia: CUTOFF })}>
            Hoy
          </Button>
        </div>
        <div className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Filtros">
          {FILTERS.map((f) => (
            <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setQ({ filtro: f.value })} className={cn("rounded-full border px-3 py-1 text-[12.5px] transition-colors", filter === f.value ? "border-primary bg-primary-soft font-semibold text-primary" : "border-line bg-white text-ink-2 hover:bg-canvas")}>
              {f.label}
            </button>
          ))}
        </div>
      </Card>

      {overdueBefore.length > 0 && (
        <Notice tone="bad" className="mb-3">
          {overdueBefore.length} obligación(es) de meses anteriores siguen vencidas · por cobrar {money(overdueBefore.filter((e) => e.direction === "entrada").reduce((x, e) => x + e.amount, 0))} · por pagar {money(overdueBefore.filter((e) => e.direction === "salida").reduce((x, e) => x + e.amount, 0))}
        </Notice>
      )}

      {q.vista === "lista" ? (
        <Card className="p-0">
          <DataTable
            rows={events}
            rowKey={(e) => e.key}
            caption="Vencimientos del mes"
            empty={<EmptyState title="Sin vencimientos" description="No hay eventos con el filtro seleccionado en este mes." />}
            columns={[
              { key: "date", header: "Vencimiento", sort: (e) => e.date, render: (e) => fdateShort(e.date) },
              { key: "type", header: "Tipo", sort: (e) => e.type, render: (e) => <TypeLabel e={e} /> },
              { key: "key", header: "Clave", sort: (e) => e.sourceKey, render: (e) => <span className="font-medium">{e.sourceKey}</span> },
              { key: "party", header: "Cliente / inversionista", sort: (e) => e.party, render: (e) => e.party },
              { key: "concept", header: "Concepto", render: (e) => e.concept },
              { key: "amount", header: "Importe", align: "right", sort: (e) => e.amount, render: (e) => <span className={cn("tnum", e.direction === "salida" && "text-[#82503b]")}>{e.direction === "salida" ? "−" : ""}{money(e.amount)}</span> },
              { key: "status", header: "Estado", render: (e) => <StatusBadge status={STATUS_BADGE[e.status]} label={e.status} /> },
              { key: "act", header: "", render: (e) => <Link className="text-[12.5px] font-semibold text-primary hover:underline" href={e.href}>{e.actionLabel}</Link> },
            ]}
          />
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Card className="p-4">
            <div className="grid grid-cols-7 gap-1 text-center text-[11.5px] font-semibold uppercase tracking-wide text-muted sm:gap-1.5">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {cells.map((c, i) => {
                if (!c) return <div key={i} className="h-[60px] rounded-lg bg-canvas/40 sm:h-[96px]" />;
                const list = byDay.get(c) ?? [];
                const pend = list.filter((e) => e.status !== "Liquidado");
                const overdue = pend.some((e) => e.status === "Vencido");
                const types = [...new Set(list.map((e) => e.type))];
                const isSel = c === day;
                return (
                  <button key={c} type="button" onClick={() => setQ({ dia: c })} aria-pressed={isSel} aria-label={`${fdate(c)}: ${list.length} eventos`} className={cn("flex h-[60px] flex-col rounded-lg border p-1 text-left transition-colors sm:h-[96px] sm:p-2", isSel ? "border-primary bg-primary-soft" : overdue ? "border-bad/30 bg-bad-bg/40" : "border-line bg-white hover:border-[#c5d1d5]")}>
                    <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[12.5px] font-semibold", c === CUTOFF ? "bg-petrol-900 text-white" : "text-ink")}>{Number(c.slice(8))}</span>
                    {list.length > 0 && (
                      <span className="mt-auto space-y-0.5">
                        <span className="flex gap-1">
                          {types.map((t) => (
                            <span key={t} className={cn("h-2 w-2 rounded-full", TYPE_STYLE[t].dot)} title={AGENDA_LABEL[t]} />
                          ))}
                        </span>
                        <span className="hidden text-[11px] text-ink-2 sm:block">
                          {list.length} evento{list.length === 1 ? "" : "s"}
                          {overdue && <span className="font-semibold text-bad"> · vencido</span>}
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-ink-2">
              {(Object.keys(TYPE_STYLE) as AgendaType[]).map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <span className={cn("h-2.5 w-2.5 rounded-full", TYPE_STYLE[t].dot)} /> {AGENDA_LABEL[t]}
                </span>
              ))}
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-petrol-900" /> Hoy</span>
            </div>
          </Card>

          <Card className="h-fit p-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Detalle del día</p>
            <p className="font-serif text-[20px] font-semibold">{fdate(day)}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-line p-2.5">
                <p className="text-[11px] uppercase tracking-wide text-muted">Entradas esperadas</p>
                <p className="tnum text-[15px] font-semibold text-ok">{money(dayIn)}</p>
              </div>
              <div className="rounded-lg border border-line p-2.5">
                <p className="text-[11px] uppercase tracking-wide text-muted">Salidas esperadas</p>
                <p className="tnum text-[15px] font-semibold text-[#82503b]">{money(dayOut)}</p>
              </div>
            </div>
            {selected.length === 0 ? (
              <EmptyState title="Sin vencimientos" description="Selecciona otro día del calendario." />
            ) : (
              <ul className="mt-3 space-y-2">
                {selected.map((e) => (
                  <li key={e.key} className="rounded-lg border border-line p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <TypeLabel e={e} />
                        <p className="mt-0.5 font-semibold text-ink">
                          {e.sourceKey} <span className="font-normal text-muted">· {e.concept}</span>
                        </p>
                        <p className="truncate text-[12px] text-muted">{e.party}</p>
                      </div>
                      <StatusBadge status={STATUS_BADGE[e.status]} label={e.status} />
                    </div>
                    <div className="mt-2 flex items-end justify-between">
                      <div className="text-[12px] text-muted">
                        Vence {fdateShort(e.date)}
                        <p className={cn("tnum text-[15px] font-semibold", e.direction === "salida" ? "text-[#82503b]" : "text-ink")}>{money(e.amount)}</p>
                      </div>
                      <Link href={e.href} className="text-[12.5px] font-semibold text-primary hover:underline">
                        {e.actionLabel}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <ReportModal open={report} onOpenChange={setReport} title="Reporte de agenda" description="Incluye todos los eventos del rango con el filtro activo." range defaultRange={{ from, to }} fields={reportFields} build={build} />
    </div>
  );
}

function TypeLabel({ e }: { e: AgendaEvent }) {
  const st = TYPE_STYLE[e.type];
  const Icon = st.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11.5px] font-semibold", st.text)}>
      <Icon size={12} aria-hidden /> {AGENDA_LABEL[e.type]}
    </span>
  );
}
