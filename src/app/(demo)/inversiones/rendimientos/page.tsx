"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarClock, Coins, Download, FileSpreadsheet, Hourglass, Loader2, TrendingUp } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { useToast } from "@/components/overlay";
import { Button, Card, KpiCard, LinkButton, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { CUTOFF, CUTOFF_LABEL, diffDays, fdate, money } from "@/lib/format";
import { centsPlain, exportCsv } from "@/lib/export";
import { investmentSchedule, summarizeInvestment } from "@/lib/selectors";
import { YieldStatusBadge, yieldStatusLabel } from "@/features/investments/schedule-table";
import { buildYieldsReport, type YieldListRow as Row } from "@/features/investments/yields-report";
import { downloadXlsx } from "@/features/reports/engine";
import { useReportMeta } from "@/features/reports/report-modal";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";

const STATUS_OPTIONS = [{ value: "pendientes", label: "Pendientes" }, { value: "", label: "Todos" }, { value: "Vencido", label: "Vencido" }, { value: "Exigible", label: "Exigible" }, { value: "Generado", label: "Generado (no exigible)" }, { value: "Parcial", label: "Parcial" }, { value: "Programado", label: "Programado" }, { value: "Liquidado", label: "Liquidado" }];

export default function RendimientosPage() {
  const { state, canWrite, prefs } = useDemo();
  const toast = useToast();
  const meta = useReportMeta();
  const [exporting, setExporting] = useState(false);
  const [f, setF] = useQueryState({ q: "", estatus: "pendientes", desde: "", hasta: `${CUTOFF.slice(0, 4)}-12-31` });

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const inv of state.investments) {
      const iv = state.investors.find((x) => x.id === inv.investorId)!;
      for (const r of investmentSchedule(inv, state.investmentMovements)) out.push({ key: `${inv.id}-${r.n}`, invId: inv.id, invKey: inv.key, investor: iv.name, companyId: inv.companyId, n: r.n, date: r.date, accrual: r.accrualDate, capital: r.capital, amount: r.amount, pending: r.pending, status: r.status, folio: r.paid?.folio });
    }
    const t = f.q.toLowerCase();
    return out
      .filter((r) => (!t || r.invKey.toLowerCase().includes(t) || r.investor.toLowerCase().includes(t)) && (f.estatus === "" || (f.estatus === "pendientes" ? r.status !== "Liquidado" : r.status === f.estatus)) && (!f.desde || r.date >= f.desde) && (!f.hasta || r.date <= f.hasta))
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
  const overdue = rows.filter((r) => r.status === "Vencido" || (r.status === "Parcial" && r.date < CUTOFF));
  const next30 = rows.filter((r) => r.pending > 0 && r.date >= CUTOFF && diffDays(r.date, CUTOFF) <= 30);

  /** Excel con todos los renglones filtrados (los mismos de la tabla, sin importar la página). */
  const exportExcel = async () => {
    if (exporting) return;
    if (rows.length === 0) return toast({ tone: "info", title: "Sin registros para exportar", body: "No hay registros que coincidan con el rango de fechas y los filtros seleccionados." });
    setExporting(true);
    try {
      const statusFilter = STATUS_OPTIONS.find((x) => x.value === f.estatus)?.label ?? f.estatus;
      await downloadXlsx(buildYieldsReport(rows, { company: prefs.company, from: f.desde, to: f.hasta, search: f.q, statusFilter, statusLabel: yieldStatusLabel }, meta));
      toast({ title: "Excel generado", body: `${rows.length} periodos.` });
    } catch (e) {
      console.error(e);
      toast({ tone: "bad", title: "No se pudo generar el Excel", body: e instanceof Error ? e.message : "" });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="anim-fade">
      <PageHeader
        title="Rendimientos y vencimientos"
        subtitle={`Rendimientos mensuales (interés simple) agrupados por fecha exigible de pago · corte ${CUTOFF_LABEL}`}
        actions={
          <>
            <Button
              size="sm"
              icon={Download}
              onClick={() => {
                exportCsv(`rendimientos-${prefs.company}-${CUTOFF}`, ["Empresa", "Inversión", "Inversionista", "Mes", "Generación", "Pago exigible", "Capital base", "Rendimiento", "Pendiente", "Estatus", "Folio"], rows.map((r) => [r.companyId.toUpperCase(), r.invKey, r.investor, r.n, r.accrual, r.date, centsPlain(r.capital), centsPlain(r.amount), centsPlain(r.pending), r.status, r.folio ?? ""]));
                toast({ title: "CSV generado", body: `${rows.length} periodos.` });
              }}
            >
              Exportar CSV
            </Button>
            <Button size="sm" icon={exporting ? Loader2 : FileSpreadsheet} disabled={exporting} onClick={exportExcel}>
              Exportar a Excel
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
        <KpiCard label="Rendimientos vencidos sin pago" value={money(overdue.reduce((x, r) => x + r.pending, 0))} sub={`${overdue.length} periodos`} icon={Hourglass} tone="bad" />
        <KpiCard label="Por pagar en 30 días" value={money(next30.reduce((x, r) => x + r.pending, 0))} sub={`${next30.length} periodos`} icon={CalendarClock} tone="warn" />
        <KpiCard label="Vencimientos de capital (120 días)" value={money(maturities.reduce((x, s) => x + s.capital, 0))} sub={`${maturities.length} inversiones`} icon={TrendingUp} tone="info" />
        <KpiCard label="Rendimientos pagados (filtro)" value={money(rows.reduce((x, r) => x + (r.amount - r.pending), 0))} sub="Bruto (pagado o reinvertido)" icon={Coins} tone="ok" />
      </div>
      <Notice tone="warn" className="mb-3">
        Rendimiento mensual = capital vigente al inicio del mes × tasa mensual. Un rendimiento generado no es exigible hasta su fecha de pago (según la frecuencia); sólo se marca vencido si pasa esa fecha sin liquidarse. Las inversiones migradas conservan los importes de Access.
      </Notice>
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-3">
          <FilterBar className="mb-2">
            <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Inversión o inversionista…" />
            <MiniSelect label="Estatus" value={f.estatus} onChange={(v) => setF({ estatus: v })} options={STATUS_OPTIONS} />
            <DateRange label="Pago exigible" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
          </FilterBar>
          <DataTable<Row>
            caption="Rendimientos"
            rows={rows}
            rowKey={(r) => r.key}
            pageSize={25}
            rowClassName={(r) => (r.status === "Vencido" ? "!text-bad" : undefined)}
            columns={[
              { key: "d", header: "Pago exigible", sort: (r) => r.date, render: (r) => (r.date ? fdate(r.date) : "Por confirmar") },
              { key: "g", header: "Generación", sort: (r) => r.accrual, render: (r) => fdate(r.accrual) },
              ...(prefs.company === "consolidado" ? [{ key: "e", header: "Empresa", render: (r: Row) => <CompanyBadge id={r.companyId} /> }] : []),
              { key: "i", header: "Inversión", render: (r) => <Link href={`/inversiones/${r.invId}?tab=cuotas`} className="font-semibold text-primary hover:underline">{r.invKey}</Link> },
              { key: "v", header: "Inversionista", render: (r) => <span className="block max-w-[200px] truncate">{r.investor}</span> },
              { key: "n", header: "Mes", align: "right", render: (r) => r.n },
              { key: "c", header: "Capital base", align: "right", render: (r) => money(Math.max(0, r.capital)) },
              { key: "a", header: "Rendimiento", align: "right", sort: (r) => r.amount, render: (r) => money(r.amount), footer: money(rows.reduce((x, r) => x + r.amount, 0)) },
              { key: "pe", header: "Pendiente", align: "right", render: (r) => (r.pending ? money(r.pending) : "—"), footer: money(rows.reduce((x, r) => x + r.pending, 0)) },
              { key: "s", header: "Estatus", render: (r) => <YieldStatusBadge status={r.status} /> },
              { key: "p", header: <span className="sr-only">Acción</span>, render: (r) => (r.pending > 0 && (r.status === "Exigible" || r.status === "Vencido" || (r.status === "Parcial" && r.date <= CUTOFF)) && canWrite ? <LinkButton size="sm" variant="outline" href={`/inversiones/pagos/nuevo?inversion=${r.invId}&venc=${r.date}`}>Pagar</LinkButton> : r.folio ?? "") },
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
