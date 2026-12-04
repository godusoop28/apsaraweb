"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeftRight, BarChart3, CalendarClock, CalendarDays, ChartPie, Coins, PiggyBank, TrendingUp, Activity, Building2 } from "lucide-react";
import { Bars, DonutChart, PairBars, TrendArea } from "@/components/charts";
import { COMPANY_COLOR, CompanyBadge } from "@/components/company";
import { Badge, EmptyState, Input, PageHeader, SectionCard, Segmented, StatusBadge } from "@/components/ui";
import { addDays, addMonths, CUTOFF, CUTOFF_LABEL, cn, diffDays, fdate, money, moneyShort, monthShort, pct } from "@/lib/format";
import { financialMovements } from "@/lib/movements";
import { MODE_SHORT } from "@/lib/schedule";
import { balanceOf, cashBalanceAt, collectionBreakdown, investmentSchedule, isVoid, matchContext, portfolioAt, scopeState, summarizeAll, summarizeInvestment } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { CompanyId, DemoState } from "@/lib/types";

type Period = "mes" | "6m" | "custom";

/** Indicador con definición explícita y enlace al módulo/reporte. */
function Kpi({ label, value, def, href, tone }: { label: string; value: string; def: string; href: string; tone?: "bad" | "ok" | "warn" }) {
  return (
    <Link href={href} title={def} className={cn("group block rounded-xl border bg-white px-3 py-2.5 transition-shadow hover:shadow-[var(--shadow-pop)]", tone === "bad" ? "border-bad/25" : "border-line")}>
      <p className="truncate text-[11.5px] font-medium text-ink-2">{label}</p>
      <p className={cn("tnum mt-0.5 truncate text-[17px] font-semibold leading-tight", tone === "bad" ? "text-bad" : tone === "ok" ? "text-ok" : "text-ink")}>{value}</p>
      <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-snug text-muted">{def}</p>
    </Link>
  );
}

function metrics(s: DemoState, ctx: "todas" | "efectivo" | "transferencia", from: string, to: string) {
  const sums = summarizeAll(s).filter((x) => matchContext(ctx, x.credit.channel));
  const active = sums.filter((x) => x.status !== "Liquidado");
  const cols = s.collections.filter((c) => !isVoid(c.status) && c.paidAt >= from && c.paidAt <= to && matchContext(ctx, c.method));
  const invs = s.investments.filter((i) => matchContext(ctx, i.channel)).map((i) => summarizeInvestment(i, s.investmentMovements));
  const fm = financialMovements(s).filter((m) => m.date >= from && m.date <= to && matchContext(ctx, m.method));
  return {
    sums,
    active,
    cols,
    invs,
    placed: sums.reduce((a, x) => a + x.credit.principalCents, 0),
    vigente: active.filter((x) => x.status === "Activo").reduce((a, x) => a + x.capitalBalance, 0),
    capital: active.reduce((a, x) => a + x.capitalBalance, 0),
    vencida: active.reduce((a, x) => a + x.overdue, 0),
    intPend: active.reduce((a, x) => a + x.interestPending, 0),
    morPend: active.reduce((a, x) => a + x.lateFee, 0),
    invRecv: s.investmentMovements.filter((m) => m.type === "Aportación" && !isVoid(m.status) && matchContext(ctx, m.method)).reduce((a, m) => a + m.amountCents, 0),
    invCap: invs.reduce((a, x) => a + x.capital, 0),
    rendPend: invs.reduce((a, x) => a + x.yieldsPending, 0),
    colTotal: cols.reduce((a, c) => a + collectionBreakdown(c, s.installments).total, 0),
    capRec: cols.reduce((a, c) => a + collectionBreakdown(c, s.installments).capital, 0),
    inC: fm.reduce((a, m) => a + m.inCents, 0),
    outC: fm.reduce((a, m) => a + m.outCents, 0),
  };
}

export default function DashboardPage() {
  const { state, fullState, prefs, company } = useDemo();
  const ctx = prefs.context;
  const consolidated = prefs.company === "consolidado";
  const [period, setPeriod] = useState<Period>("mes");
  const [custom, setCustom] = useState({ from: "2026-11-01", to: CUTOFF });
  const range = period === "mes" ? { from: "2026-11-01", to: CUTOFF } : period === "6m" ? { from: "2026-06-01", to: CUTOFF } : custom;
  const periodLabel = period === "mes" ? "noviembre 2026" : period === "6m" ? "jun – nov 2026" : `${fdate(range.from)} – ${fdate(range.to)}`;

  const m = useMemo(() => metrics(state, ctx, range.from, range.to), [state, ctx, range.from, range.to]);
  const perCompany = useMemo(() => (consolidated ? (["apsara", "ashir"] as CompanyId[]).map((cid) => ({ cid, m: metrics(scopeState(fullState, cid), ctx, range.from, range.to) })) : []), [consolidated, fullState, ctx, range.from, range.to]);

  const charts = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, k) => addMonths("2026-06-01", k));
    const end = (k: number, mStart: string) => (k === 5 ? CUTOFF : addDays(addMonths(mStart, 1), -1));
    const trend = months.map((ms, k) => ({ label: monthShort(ms.slice(0, 7)), full: k === 5 ? `Al ${CUTOFF_LABEL}` : `Cierre ${fdate(end(k, ms))}`, value: portfolioAt(state, end(k, ms), ctx) }));
    const allCols = state.collections.filter((c) => !isVoid(c.status) && matchContext(ctx, c.method));
    const cobranza = months.map((ms) => {
      const ym = ms.slice(0, 7);
      const xs = allCols.filter((c) => c.paidAt.startsWith(ym));
      return { label: monthShort(ym), full: `${monthShort(ym)} ${ym.slice(0, 4)}`, a: xs.reduce((a, c) => a + collectionBreakdown(c, state.installments).total, 0), b: xs.reduce((a, c) => a + collectionBreakdown(c, state.installments).capital, 0) };
    });
    const invMonthly = months.map((ms) => {
      const ym = ms.slice(0, 7);
      return { label: monthShort(ym), full: `${monthShort(ym)} ${ym.slice(0, 4)}`, value: state.investmentMovements.filter((x) => x.type === "Aportación" && !isVoid(x.status) && x.paidAt.startsWith(ym) && matchContext(ctx, x.method)).reduce((a, x) => a + x.amountCents, 0) };
    });
    const fm = financialMovements(state).filter((x) => matchContext(ctx, x.method) && x.entity !== "Caja");
    const flows = months.map((ms) => {
      const ym = ms.slice(0, 7);
      const xs = fm.filter((x) => x.date.startsWith(ym));
      return { label: monthShort(ym), full: `${monthShort(ym)} ${ym.slice(0, 4)}`, a: xs.reduce((a, x) => a + x.inCents, 0), b: xs.reduce((a, x) => a + x.outCents, 0) };
    });
    const dist = (["capital_total", "saldos_insolutos", "pago_fijo"] as const).map((mo, i) => ({ name: MODE_SHORT[mo], value: m.active.filter((x) => x.credit.mode === mo).reduce((a, x) => a + x.capitalBalance, 0), color: ["#087F65", "#2F5D8A", "#C9A76D"][i] }));
    // Próximos vencimientos (créditos + rendimientos) 14 días
    const up: { key: string; date: string; label: string; sub: string; amount: number; href: string; kind: "Crédito" | "Inversión"; cid: CompanyId }[] = [];
    const grouped = new Map<string, number>();
    for (const r of state.installments) {
      if (balanceOf(r) <= 0 || r.dueDate < CUTOFF || diffDays(r.dueDate, CUTOFF) > 14) continue;
      const k = `${r.creditId}|${r.dueDate}`;
      grouped.set(k, (grouped.get(k) ?? 0) + balanceOf(r));
    }
    for (const [k, amount] of grouped) {
      const [cid, date] = k.split("|");
      const cr = state.credits.find((c) => c.id === cid)!;
      if (!matchContext(ctx, cr.channel)) continue;
      up.push({ key: k, date, label: cr.key, sub: state.clients.find((c) => c.id === cr.clientId)!.name, amount, href: `/creditos/${cid}?tab=cuotas`, kind: "Crédito", cid: cr.companyId });
    }
    for (const inv of state.investments) {
      for (const r of investmentSchedule(inv, state.investmentMovements)) if (!r.paid && r.date >= CUTOFF && diffDays(r.date, CUTOFF) <= 14) up.push({ key: `${inv.id}-${r.n}`, date: r.date, label: inv.key, sub: state.investors.find((x) => x.id === inv.investorId)!.name, amount: r.amount, href: `/inversiones/${inv.id}?tab=cuotas`, kind: "Inversión", cid: inv.companyId });
    }
    up.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
    return { trend, cobranza, invMonthly, flows, dist, up };
  }, [state, ctx, m.active]);

  const recent = useMemo(() => state.audit.filter((e) => e.result !== "Consulta").slice(0, 7), [state.audit]);
  const distTotal = charts.dist.reduce((a, d) => a + d.value, 0);
  const cash = company?.cashEnabled ? cashBalanceAt(state, CUTOFF) : null;

  return (
    <div className="anim-fade">
      <PageHeader
        title="Panel ejecutivo"
        subtitle={consolidated ? "Vista consolidada de consulta: totales diferenciados por empresa" : `Indicadores de ${company?.shortName}`}
        meta={
          <>
            {company ? <CompanyBadge id={company.id} /> : <Badge tone="warn" icon={Building2}>APSARA + ASHIR (consulta)</Badge>}
            <Badge tone="neutral" icon={CalendarDays}>
              Hoy {CUTOFF_LABEL}
            </Badge>
            {ctx !== "todas" && <Badge tone="info">Forma de pago: {ctx}</Badge>}
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented size="sm" label="Periodo" value={period} onChange={setPeriod} options={[{ value: "mes", label: "Este mes" }, { value: "6m", label: "6 meses" }, { value: "custom", label: "Personalizado" }]} />
            {period === "custom" && (
              <div className="flex items-center gap-1">
                <Input aria-label="Desde" type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value || c.from }))} className="h-8 w-[140px]" />
                <span className="text-muted">–</span>
                <Input aria-label="Hasta" type="date" value={custom.to} min={custom.from} max={CUTOFF} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value || c.to }))} className="h-8 w-[140px]" />
              </div>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">
        <Kpi label="Capital colocado" value={money(m.placed)} def="Suma del monto original de todos los créditos (incluye liquidados)." href="/reportes/cartera" />
        <Kpi label="Cartera vigente (al corriente)" value={money(m.vigente)} def="Saldo de capital de créditos activos sin saldo vencido." href="/reportes/cartera-vigente" tone="ok" />
        <Kpi label="Saldo de capital pendiente" value={money(m.capital)} def="Capital por cobrar de créditos activos y en mora. No incluye intereses." href="/creditos?estatus=vigentes" />
        <Kpi label="Cartera vencida" value={money(m.vencida)} def="Partidas vencidas no pagadas (capital, interés y otros) al corte." href="/reportes/vencidos" tone={m.vencida ? "bad" : undefined} />
        <Kpi label="Intereses pendientes" value={money(m.intPend)} def="Interés ordinario programado aún no cobrado. Excluye moratorios y GPS." href="/reportes/intereses" />
        <Kpi label="Moratorios pendientes" value={money(m.morPend)} def="Moratorios registrados y no pagados. No incluye moratorios calculados ni estimados." href="/reportes/moratorios" tone={m.morPend ? "warn" : undefined} />
        <Kpi label="Capital recibido de inversionistas" value={money(m.invRecv)} def="Suma histórica de aportaciones de capital." href="/reportes/inversiones" />
        <Kpi label="Capital vigente de inversiones" value={money(m.invCap)} def="Aportaciones menos retiros de inversiones no liquidadas." href="/reportes/capital-inversiones" />
        <Kpi label="Rendimientos pendientes" value={money(m.rendPend)} def="Rendimientos programados en el calendario de cada inversión, vencidos y sin pago." href="/inversiones/rendimientos" tone={m.rendPend ? "bad" : undefined} />
        <Kpi label={`Cobros del periodo`} value={money(m.colTotal)} def={`Total cobrado ${periodLabel}, sin revertidos. Capital recuperado: ${money(m.capRec)}.`} href="/reportes/cobros" />
        <Kpi label="Entradas / salidas" value={`${moneyShort(m.inC)} / ${moneyShort(m.outC)}`} def={`Movimientos financieros del periodo (${periodLabel}); cada operación cuenta una vez.`} href="/tesoreria/movimientos" />
        <Kpi label="Saldo de caja" value={cash === null ? "No aplica" : money(cash)} def={cash === null ? (consolidated ? "Consulta la caja por empresa; el consolidado no es saldo disponible." : "La empresa no tiene caja física habilitada.") : "Saldo de caja física al cierre del corte."} href="/caja" />
      </div>

      {consolidated && (
        <SectionCard className="mt-3" title="Comparativo entre empresas" subtitle="Totales diferenciados · sólo consulta · no representan saldos disponibles para operar" icon={Building2} actions={<Link href="/reportes/comparativo" className="text-[12.5px] font-semibold text-primary hover:underline">Reporte completo</Link>}>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-[12.5px]">
              <caption className="sr-only">Comparativo entre empresas</caption>
              <thead className="bg-[#f6f8f9] text-[11.5px] text-ink-2">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">Indicador</th>
                  {perCompany.map((p) => (
                    <th key={p.cid} className="px-3 py-2 text-right font-semibold">
                      <CompanyBadge id={p.cid} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Capital colocado", "placed"],
                    ["Saldo de capital pendiente", "capital"],
                    ["Cartera vencida", "vencida"],
                    ["Intereses pendientes", "intPend"],
                    ["Moratorios pendientes", "morPend"],
                    ["Cobros del periodo", "colTotal"],
                    ["Capital vigente de inversiones", "invCap"],
                    ["Rendimientos pendientes", "rendPend"],
                  ] as [string, keyof ReturnType<typeof metrics>][]
                ).map(([l, k]) => (
                  <tr key={l} className="border-t border-line-soft">
                    <td className="px-3 py-1.5">{l}</td>
                    {perCompany.map((p) => (
                      <td key={p.cid} className="tnum px-3 py-1.5 text-right">
                        {money(p.m[k] as number)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3">
            <PairBars height={170} data={perCompany.length ? [{ label: "Saldo capital", a: perCompany[0].m.capital, b: perCompany[1].m.capital }, { label: "Vencido", a: perCompany[0].m.vencida, b: perCompany[1].m.vencida }, { label: "Cobros", a: perCompany[0].m.colTotal, b: perCompany[1].m.colTotal }, { label: "Inversiones", a: perCompany[0].m.invCap, b: perCompany[1].m.invCap }] : []} a={{ name: "APSARA", color: COMPANY_COLOR.apsara }} b={{ name: "ASHIR", color: COMPANY_COLOR.ashir }} />
          </div>
        </SectionCard>
      )}

      <div className="mt-3 grid gap-3 xl:grid-cols-12">
        <SectionCard className="xl:col-span-5" title="Evolución de cartera" subtitle="Saldo de capital al cierre de cada mes" icon={TrendingUp}>
          <TrendArea data={charts.trend} height={180} />
        </SectionCard>
        <SectionCard className="xl:col-span-4" title="Cobranza mensual y capital recuperado" subtitle="Total cobrado vs. porción aplicada a capital" icon={BarChart3}>
          <PairBars height={180} data={charts.cobranza} a={{ name: "Total cobrado", color: "#087F65" }} b={{ name: "Capital recuperado", color: "#C9A76D" }} />
        </SectionCard>
        <SectionCard className="xl:col-span-3" title="Distribución de créditos" subtitle="Saldo de capital por modalidad" icon={ChartPie}>
          {distTotal === 0 ? (
            <EmptyState title="Sin cartera activa" />
          ) : (
            <div className="flex flex-col items-center gap-3">
              <DonutChart data={charts.dist} centerValue={moneyShort(distTotal)} centerLabel="Capital" />
              <ul className="w-full space-y-1">
                {charts.dist.map((d) => (
                  <li key={d.name} className="flex items-center gap-2 text-[12px]">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} aria-hidden />
                    <span className="flex-1 text-ink-2">{d.name}</span>
                    <span className="tnum text-muted">{pct((d.value / distTotal) * 100)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-12">
        <SectionCard className="xl:col-span-4" title="Inversiones recibidas por mes" subtitle="Aportaciones de capital" icon={PiggyBank}>
          <Bars data={charts.invMonthly} height={170} seriesLabel="Aportaciones" color="#2F5D8A" />
        </SectionCard>
        <SectionCard className="xl:col-span-4" title="Entradas y salidas" subtitle="Libro financiero (sin ajustes internos de caja)" icon={ArrowLeftRight}>
          <PairBars height={170} data={charts.flows} a={{ name: "Entradas", color: "#087F65" }} b={{ name: "Salidas", color: "#B83A3F" }} />
        </SectionCard>
        <SectionCard className="xl:col-span-4" title="Próximos vencimientos" subtitle="Créditos e inversiones · 14 días" icon={CalendarClock} actions={<Link href="/vencimientos" className="text-[12px] font-semibold text-primary hover:underline">Agenda</Link>}>
          {charts.up.length === 0 ? (
            <EmptyState title="Sin vencimientos próximos" />
          ) : (
            <ul className="max-h-[190px] space-y-0.5 overflow-y-auto">
              {charts.up.slice(0, 12).map((u) => (
                <li key={u.key}>
                  <Link href={u.href} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-canvas">
                    <span className="w-[52px] shrink-0 text-[11.5px] font-semibold text-warn">{fdate(u.date).slice(0, 6)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold">
                        {u.label} <span className="font-normal text-muted">· {u.kind}</span>
                      </span>
                      <span className="block truncate text-[11px] text-muted">{u.sub}</span>
                    </span>
                    {consolidated && <CompanyBadge id={u.cid} />}
                    <span className="tnum text-[12px] font-semibold">{money(u.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard className="mt-3" title="Actividad operativa reciente" subtitle="Últimas operaciones registradas en la bitácora del sistemastración" icon={Activity} actions={<Link href="/configuracion/bitacora" className="text-[12px] font-semibold text-primary hover:underline">Ver bitácora</Link>}>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-[12.5px]">
            <caption className="sr-only">Actividad reciente</caption>
            <thead className="bg-[#f6f8f9] text-[11.5px] text-ink-2">
              <tr>
                {["Fecha / hora", "Usuario", "Empresa", "Módulo", "Acción", "Folio", "Detalle", "Resultado"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2 text-left font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recent.map((e) => (
                <tr key={e.id} className="border-t border-line-soft">
                  <td className="tnum whitespace-nowrap px-3 py-1.5 text-ink-2">{e.at}</td>
                  <td className="whitespace-nowrap px-3 py-1.5">{e.actor}</td>
                  <td className="px-3 py-1.5">{e.companyId === "apsara" || e.companyId === "ashir" ? <CompanyBadge id={e.companyId} /> : <Badge tone="neutral">{e.companyId}</Badge>}</td>
                  <td className="px-3 py-1.5">{e.module}</td>
                  <td className="whitespace-nowrap px-3 py-1.5 font-medium">{e.action}</td>
                  <td className="whitespace-nowrap px-3 py-1.5">{e.folio}</td>
                  <td className="max-w-[280px] truncate px-3 py-1.5 text-ink-2">{e.detail}</td>
                  <td className="px-3 py-1.5">
                    <StatusBadge status={e.result} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
          <Coins size={12} aria-hidden /> Capital, intereses, moratorios, impuestos y otros conceptos se presentan siempre por separado.
        </p>
      </SectionCard>
    </div>
  );
}
