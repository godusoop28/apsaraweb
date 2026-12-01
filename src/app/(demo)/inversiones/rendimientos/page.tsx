"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CalendarClock, Coins, Download, Hourglass, TrendingUp } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { useToast } from "@/components/overlay";
import { Button, Card, KpiCard, LinkButton, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { CUTOFF, CUTOFF_LABEL, diffDays, fdate, money } from "@/lib/format";
import { centsPlain, exportCsv } from "@/lib/export";
import { investmentSchedule, summarizeInvestment } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";

interface Row {
  key: string;
  invId: string;
  invKey: string;
  investor: string;
  companyId: "apsara" | "ashir";
  n: number;
  date: string;
  capital: number;
  amount: number;
  status: "Pagada" | "Vencida" | "Próxima" | "Programada";
  folio?: string;
}

export default function RendimientosPage() {
  const { state, canWrite, prefs } = useDemo();
  const toast = useToast();
  const [f, setF] = useQueryState({ q: "", estatus: "pendientes", desde: "", hasta: "2026-12-31" });

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const inv of state.investments) {
      const iv = state.investors.find((x) => x.id === inv.investorId)!;
      for (const r of investmentSchedule(inv, state.investmentMovements)) out.push({ key: `${inv.id}-${r.n}`, invId: inv.id, invKey: inv.key, investor: iv.name, companyId: inv.companyId, n: r.n, date: r.date, capital: r.capital, amount: r.amount, status: r.status, folio: r.paid?.folio });
    }
    const t = f.q.toLowerCase();
    return out
      .filter((r) => (!t || r.invKey.toLowerCase().includes(t) || r.investor.toLowerCase().includes(t)) && (f.estatus === "" || (f.estatus === "pendientes" ? r.status !== "Pagada" : r.status === f.estatus)) && (!f.desde || r.date >= f.desde) && (!f.hasta || r.date <= f.hasta))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [state, f.q, f.estatus, f.desde, f.hasta]);

  const maturities = useMemo(
    () =>
      state.investments
        .map((i) => summarizeInvestment(i, state.investmentMovements))
        .filter((s) => s.capital > 0 && diffDays(s.investment.dueDate, CUTOFF) <= 120)
        .sort((a, b) => a.investment.dueDate.localeCompare(b.investment.dueDate)),
    [state],
  );
  const overdue = rows.filter((r) => r.status === "Vencida");
  const next30 = rows.filter((r) => r.status !== "Pagada" && r.date >= CUTOFF && diffDays(r.date, CUTOFF) <= 30);

  return (
    <div className="anim-fade">
      <PageHeader
        title="Rendimientos y vencimientos"
        subtitle={`Calendario ilustrativo de rendimientos y vencimientos de inversiones · corte ${CUTOFF_LABEL}`}
        actions={
          <>
            <Button
              size="sm"
              icon={Download}
              onClick={() => {
                exportCsv(`rendimientos-${prefs.company}-${CUTOFF}`, ["Empresa", "Inversión", "Inversionista", "No.", "Vencimiento", "Capital base", "Rendimiento (ilustrativo)", "Estatus", "Folio"], rows.map((r) => [r.companyId.toUpperCase(), r.invKey, r.investor, r.n, r.date, centsPlain(r.capital), centsPlain(r.amount), r.status, r.folio ?? ""]));
                toast({ title: "CSV generado", body: `${rows.length} periodos.` });
              }}
            >
              Exportar CSV
            </Button>
            {canWrite && (
              <LinkButton size="sm" variant="primary" icon={Coins} href="/inversiones/pagos/nuevo">
                Registrar pago a inversionista
              </LinkButton>
            )}
          </>
        }
      />
      <div className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Rendimientos vencidos sin pago" value={money(overdue.reduce((x, r) => x + r.amount, 0))} sub={`${overdue.length} periodos (ilustrativo)`} icon={Hourglass} tone="bad" />
        <KpiCard label="Por pagar en 30 días" value={money(next30.reduce((x, r) => x + r.amount, 0))} sub={`${next30.length} periodos`} icon={CalendarClock} tone="warn" />
        <KpiCard label="Vencimientos de capital (120 días)" value={money(maturities.reduce((x, s) => x + s.capital, 0))} sub={`${maturities.length} inversiones`} icon={TrendingUp} tone="info" />
        <KpiCard label="Rendimientos pagados (filtro)" value={money(rows.filter((r) => r.status === "Pagada").reduce((x, r) => x + r.amount, 0))} sub="Bruto" icon={Coins} tone="ok" />
      </div>
      <Notice tone="warn" className="mb-3">
        Los importes pendientes son una estimación ilustrativa (capital × tasa × periodo). La base de cálculo, redondeo y fechas reales están pendientes de validación.
      </Notice>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-3">
          <FilterBar className="mb-2">
            <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Inversión o inversionista…" />
            <MiniSelect label="Estatus" value={f.estatus} onChange={(v) => setF({ estatus: v })} options={[{ value: "pendientes", label: "Pendientes" }, { value: "", label: "Todos" }, { value: "Vencida", label: "Vencida" }, { value: "Próxima", label: "Próxima" }, { value: "Programada", label: "Programada" }, { value: "Pagada", label: "Pagada" }]} />
            <DateRange label="Vencimiento" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
          </FilterBar>
          <DataTable<Row>
            caption="Rendimientos"
            rows={rows}
            rowKey={(r) => r.key}
            pageSize={25}
            rowClassName={(r) => (r.status === "Vencida" ? "!text-bad" : undefined)}
            columns={[
              { key: "d", header: "Vencimiento", sort: (r) => r.date, render: (r) => fdate(r.date) },
              ...(prefs.company === "consolidado" ? [{ key: "e", header: "Empresa", render: (r: Row) => <CompanyBadge id={r.companyId} /> }] : []),
              { key: "i", header: "Inversión", render: (r) => <Link href={`/inversiones/${r.invId}?tab=cuotas`} className="font-semibold text-primary hover:underline">{r.invKey}</Link> },
              { key: "v", header: "Inversionista", render: (r) => <span className="block max-w-[200px] truncate">{r.investor}</span> },
              { key: "n", header: "No.", align: "right", render: (r) => r.n },
              { key: "c", header: "Capital base", align: "right", render: (r) => money(Math.max(0, r.capital)) },
              { key: "a", header: "Rendimiento", align: "right", sort: (r) => r.amount, render: (r) => money(r.amount), footer: money(rows.reduce((x, r) => x + r.amount, 0)) },
              { key: "s", header: "Estatus", render: (r) => <StatusBadge status={r.status} /> },
              { key: "p", header: <span className="sr-only">Acción</span>, render: (r) => (r.status !== "Pagada" && r.status !== "Programada" && canWrite ? <LinkButton size="sm" variant="outline" href={`/inversiones/pagos/nuevo?inversion=${r.invId}&venc=${r.date}`}>Pagar</LinkButton> : r.folio ?? "") },
            ]}
          />
        </Card>
        <Card className="p-3">
          <p className="mb-2 text-[13px] font-semibold">Próximos vencimientos de capital</p>
          <ul className="space-y-1.5">
            {maturities.length === 0 && <li className="text-[12.5px] text-muted">Sin vencimientos en los próximos 120 días.</li>}
            {maturities.map((s) => (
              <li key={s.investment.id}>
                <Link href={`/inversiones/${s.investment.id}`} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-[12.5px] hover:bg-canvas">
                  <span>
                    <span className="block font-semibold">{s.investment.key}</span>
                    <span className="text-[11.5px] text-muted">
                      {state.investors.find((x) => x.id === s.investment.investorId)?.name} · {fdate(s.investment.dueDate)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="tnum block font-semibold">{money(s.capital)}</span>
                    <StatusBadge status={s.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11.5px] text-muted">La renovación al vencimiento es un flujo pendiente de validar.</p>
        </Card>
      </div>
    </div>
  );
}
