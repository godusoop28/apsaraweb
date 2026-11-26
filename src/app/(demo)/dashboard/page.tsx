"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeftRight, ArrowRight, BarChart3, CalendarClock, CalendarDays, ChartPie, Layers, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import { Bars, DonutChart, TrendArea } from "@/components/charts";
import { Badge, ChannelBadge, DemoChip, EmptyState, Input, KpiCard, Money, PageHeader, Segmented, SectionCard, Button } from "@/components/ui";
import { addDays, addMonths, CUTOFF, CUTOFF_LABEL, diffDays, fdate, integer, money, moneyShort, monthShort, pct } from "@/lib/format";
import { unifiedMovements } from "@/lib/movements";
import { balanceOf, collectionTotal, matchContext, portfolioAt, summarizeAll, summarizeInvestment } from "@/lib/selectors";
import { useDemo } from "@/lib/store";

type Period = "mes" | "6m" | "custom";

export default function DashboardPage() {
  const { state, prefs } = useDemo();
  const router = useRouter();
  const ctx = prefs.context;
  const [period, setPeriod] = useState<Period>("mes");
  const [custom, setCustom] = useState({ from: "2026-11-01", to: CUTOFF });

  const range = period === "mes" ? { from: "2026-11-01", to: CUTOFF } : period === "6m" ? { from: "2026-06-01", to: CUTOFF } : custom;
  const periodLabel = period === "mes" ? "noviembre 2026" : period === "6m" ? "jun – nov 2026" : `${fdate(range.from)} – ${fdate(range.to)}`;
  const ctxLabel = ctx === "todas" ? "Todas las operaciones" : ctx === "efectivo" ? "Solo efectivo" : "Solo transferencia";

  const data = useMemo(() => {
    const sums = summarizeAll(state).filter((s) => matchContext(ctx, s.credit.channel));
    const active = sums.filter((s) => s.status !== "Liquidado");
    const mora = sums.filter((s) => s.status === "En mora");
    const capital = active.reduce((x, s) => x + s.capitalBalance, 0);
    const alCorriente = active.filter((s) => s.status === "Activo").reduce((x, s) => x + s.capitalBalance, 0);
    const capVencido = mora.reduce((x, s) => x + s.rows.filter((r) => r.kind === "capital" && r.dueDate < CUTOFF).reduce((y, r) => y + balanceOf(r), 0), 0);
    const moraNoVencido = mora.reduce((x, s) => x + s.capitalBalance, 0) - capVencido;

    const cols = state.collections.filter((c) => c.paidAt >= range.from && c.paidAt <= range.to && matchContext(ctx, c.method) && c.status !== "Cancelado (demo)");
    const colTotal = cols.reduce((x, c) => x + collectionTotal(c), 0);

    const invs = state.investments.filter((i) => matchContext(ctx, i.channel)).map((i) => summarizeInvestment(i, state.investmentMovements)).filter((i) => i.status === "Vigente");

    const months = Array.from({ length: 6 }, (_, k) => {
      const mStart = addMonths("2026-06-01", k);
      const end = k === 5 ? CUTOFF : addDays(addMonths(mStart, 1), -1);
      return { label: monthShort(mStart.slice(0, 7)), full: k === 5 ? `Al ${CUTOFF_LABEL}` : `Cierre ${fdate(end)}`, value: portfolioAt(state, end, ctx) };
    });

    const upcoming = new Map<string, { creditId: string; date: string; amount: number }>();
    for (const r of state.installments) {
      if (balanceOf(r) <= 0 || r.dueDate < CUTOFF || diffDays(r.dueDate, CUTOFF) > 7) continue;
      const cr = state.credits.find((c) => c.id === r.creditId)!;
      if (!matchContext(ctx, cr.channel)) continue;
      const k = `${r.creditId}|${r.dueDate}`;
      const cur = upcoming.get(k) ?? { creditId: r.creditId, date: r.dueDate, amount: 0 };
      cur.amount += balanceOf(r);
      upcoming.set(k, cur);
    }
    const upcomingList = Array.from(upcoming.values()).sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);

    const days = diffDays(range.to, range.from);
    const byMonth = days > 45;
    const buckets = new Map<string, number>();
    if (!byMonth) for (let d = range.from; d <= range.to; d = addDays(d, 1)) buckets.set(d, 0);
    else for (let mm = range.from.slice(0, 7) + "-01"; mm <= range.to; mm = addMonths(mm, 1)) buckets.set(mm.slice(0, 7), 0);
    for (const c of cols) {
      const k = byMonth ? c.paidAt.slice(0, 7) : c.paidAt;
      buckets.set(k, (buckets.get(k) ?? 0) + collectionTotal(c));
    }
    const bars = Array.from(buckets.entries()).map(([k, v]) => ({ label: byMonth ? monthShort(k) : String(Number(k.slice(8))), full: byMonth ? monthShort(k) + " " + k.slice(0, 4) : fdate(k), value: v }));

    return {
      activeCount: active.length,
      capital,
      moraCount: mora.length,
      overdue: mora.reduce((x, s) => x + s.overdue, 0),
      colTotal,
      colCount: cols.length,
      invCapital: invs.reduce((x, i) => x + i.capital, 0),
      invCount: invs.length,
      donut: [
        { name: "Al corriente", value: alCorriente, color: "#087F65" },
        { name: "En mora · capital no vencido", value: Math.max(0, moraNoVencido), color: "#E0A93B" },
        { name: "Capital vencido", value: capVencido, color: "#B83A3F" },
      ],
      months,
      upcoming: upcomingList,
      bars,
      byMonth,
      movements: unifiedMovements(state, ctx, range.from, range.to),
    };
  }, [state, ctx, range.from, range.to]);

  const growth = data.months[0].value ? ((data.months[5].value - data.months[0].value) / data.months[0].value) * 100 : 0;
  const donutTotal = data.donut.reduce((x, d) => x + d.value, 0);
  const clientName = (creditId: string) => state.clients.find((c) => c.id === state.credits.find((x) => x.id === creditId)!.clientId)!.name;

  return (
    <div className="anim-fade">
      <PageHeader
        title="Panel ejecutivo"
        subtitle="Resumen general de la operación"
        meta={
          <>
            <Badge tone="neutral" icon={CalendarDays}>
              Corte {CUTOFF_LABEL}
            </Badge>
            <Badge tone="info">{ctxLabel}</Badge>
            <DemoChip />
          </>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Periodo"
              value={period}
              onChange={setPeriod}
              options={[
                { value: "mes", label: "Este mes" },
                { value: "6m", label: "Últimos 6 meses" },
                { value: "custom", label: "Personalizado" },
              ]}
            />
            {period === "custom" && (
              <div className="flex items-center gap-1.5">
                <label className="sr-only" htmlFor="from">
                  Desde
                </label>
                <Input id="from" type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value || c.from }))} className="h-9 w-[150px]" />
                <span className="text-muted">–</span>
                <label className="sr-only" htmlFor="to">
                  Hasta
                </label>
                <Input id="to" type="date" value={custom.to} min={custom.from} max={CUTOFF} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value || c.to }))} className="h-9 w-[150px]" />
              </div>
            )}
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Créditos activos" value={integer(data.activeCount)} sub={<>Saldo de capital {money(data.capital)}</>} icon={Layers} tone="ok" href="/creditos?estatus=vigentes" />
        <KpiCard label={period === "mes" ? "Cobranza del mes" : "Cobranza del periodo"} value={money(data.colTotal)} sub={`${integer(data.colCount)} cobros · ${periodLabel}`} icon={Wallet} tone="info" href="/cobranza?tab=cobros" />
        <KpiCard label="Inversiones vigentes" value={money(data.invCapital)} sub={`${integer(data.invCount)} contratos de inversión`} icon={PiggyBank} tone="ok" href="/inversiones?tab=inversiones" />
        <KpiCard label="Cartera vencida" value={integer(data.moraCount)} sub={<>Créditos en mora · saldo vencido {money(data.overdue)}</>} icon={AlertTriangle} tone="bad" href="/creditos?estatus=En%20mora" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-12">
        <SectionCard className="xl:col-span-4" title="Cartera por estado" subtitle="Saldo de capital de créditos activos" icon={ChartPie}>
          {donutTotal === 0 ? (
            <EmptyState title="Sin cartera activa" description="No hay créditos activos en este contexto." />
          ) : (
            <div className="flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row">
              <DonutChart data={data.donut} centerValue={moneyShort(donutTotal)} centerLabel="Cartera activa" />
              <ul className="w-full space-y-2.5">
                {data.donut.map((d) => (
                  <li key={d.name} className="flex items-center gap-2.5 text-[12.5px]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: d.color }} aria-hidden />
                    <span className="min-w-0 flex-1 text-ink-2">{d.name}</span>
                    <span className="tnum w-12 text-right text-muted">{pct((d.value / donutTotal) * 100)}</span>
                    <span className="tnum w-[104px] text-right font-semibold text-ink">{money(d.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </SectionCard>

        <SectionCard
          className="xl:col-span-5"
          title="Evolución de cartera"
          subtitle="Saldo de capital al cierre de cada mes (últimos 6 meses)"
          icon={TrendingUp}
          actions={<Badge tone={growth >= 0 ? "ok" : "bad"} icon={TrendingUp}>{`${growth >= 0 ? "+" : ""}${pct(growth)} vs. junio`}</Badge>}
        >
          <TrendArea data={data.months} />
        </SectionCard>

        <SectionCard className="xl:col-span-3" title="Próximos vencimientos" subtitle="Siguientes 7 días" icon={CalendarClock} bodyClass="flex flex-col">
          {data.upcoming.length === 0 ? (
            <EmptyState title="Sin vencimientos" description="No hay cuotas por vencer en los próximos 7 días para este contexto." />
          ) : (
            <ul className="flex-1 space-y-1">
              {data.upcoming.slice(0, 4).map((u) => {
                const cr = state.credits.find((c) => c.id === u.creditId)!;
                return (
                  <li key={u.creditId + u.date}>
                    <Link href={`/creditos/${u.creditId}?tab=cuotas`} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-canvas">
                      <span className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg bg-warn-bg text-warn">
                        <span className="text-[13px] font-bold leading-none">{u.date.slice(8)}</span>
                        <span className="text-[9.5px] font-semibold uppercase">{fdate(u.date).slice(3, 6)}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-semibold text-ink">{cr.key}</span>
                        <span className="block truncate text-[11.5px] text-muted">{clientName(u.creditId)}</span>
                      </span>
                      <span className="tnum text-[12.5px] font-semibold text-ink">{money(u.amount)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/vencimientos" className="mt-3 flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary-soft text-[13px] font-semibold text-primary hover:bg-[#d5ebe4]">
            Ver todos los vencimientos <ArrowRight size={14} />
          </Link>
        </SectionCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-12">
        <SectionCard className="xl:col-span-4" title="Cobros recientes" subtitle={`${data.byMonth ? "Por mes" : "Por día"} · ${periodLabel}`} icon={BarChart3} actions={<Badge tone="ok">{money(data.colTotal)}</Badge>}>
          {data.colTotal === 0 ? (
            <EmptyState
              title="Sin cobros en el periodo"
              description="Cambia el periodo o el contexto de operación."
              action={
                <Button size="sm" onClick={() => setPeriod("mes")}>
                  Restablecer filtros
                </Button>
              }
            />
          ) : (
            <Bars data={data.bars} height={220} />
          )}
        </SectionCard>

        <SectionCard
          className="xl:col-span-8"
          title="Últimos movimientos"
          subtitle={`Operaciones registradas · ${periodLabel}`}
          icon={ArrowLeftRight}
          actions={
            <Link href="/reportes/movimientos" className="text-[13px] font-semibold text-primary hover:underline">
              Ver movimientos
            </Link>
          }
        >
          {data.movements.length === 0 ? (
            <EmptyState
              title="Sin movimientos"
              description="No hay movimientos en el periodo y contexto seleccionados."
              action={
                <Button size="sm" onClick={() => setPeriod("mes")}>
                  Restablecer filtros
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-[12.5px]">
                <caption className="sr-only">Últimos movimientos</caption>
                <thead className="bg-[#f6f8f9] text-[12px] text-ink-2">
                  <tr>
                    {["Fecha / hora", "Tipo", "Folio", "Cliente / inversionista", "Concepto", "Canal", "Monto"].map((h, i) => (
                      <th key={h} scope="col" className={`whitespace-nowrap px-3 py-2.5 font-semibold ${i === 6 ? "text-right" : "text-left"}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.movements.slice(0, 5).map((m) => (
                    <tr key={m.id} onClick={() => router.push(m.href)} className="cursor-pointer border-t border-line-soft hover:bg-[#f7faf9]">
                      <td className="whitespace-nowrap px-3 py-2.5 text-ink-2">
                        {fdate(m.date)} <span className="text-muted">{m.time}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone={m.type === "Cobro" ? "ok" : m.type === "Desembolso" ? "info" : m.type === "Aportación" ? "primary" : "warn"}>{m.type}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <Link href={m.href} onClick={(e) => e.stopPropagation()} className="font-medium text-ink hover:text-primary hover:underline">
                          {m.folio}
                        </Link>
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-2.5 text-ink">{m.party}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-ink-2">{m.concept}</td>
                      <td className="px-3 py-2.5">
                        <ChannelBadge channel={m.channel} />
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">
                        <Money cents={m.amountCents} dir={m.direction} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="border-t border-line-soft bg-[#fafbfb] px-3 py-2 text-[12px] text-muted">
                Mostrando 5 de {integer(data.movements.length)} movimientos · entradas en verde, salidas en rojo
              </p>
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
