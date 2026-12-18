"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { FileDown, ListOrdered, Rows3 } from "lucide-react";
import { Button, Card, Field, Input, Notice, Segmented } from "@/components/ui";
import { cn, fdateShort, money } from "@/lib/format";
import { creditDebt, creditStatement, filterStatement, type StatementFilter } from "@/lib/finance";
import { summarizeCredit } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Credit } from "@/lib/types";
import { reportStatement } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";
import { CreditStatementTable } from "./statement";

const TYPES: { value: StatementFilter; label: string }[] = [
  { value: "todos", label: "Todos" },
  { value: "pagos", label: "Pagos" },
  { value: "capital", label: "Capital" },
  { value: "intereses", label: "Intereses" },
  { value: "gastos", label: "Gastos" },
];

/**
 * Estado de cuenta (§7): todos los movimientos fusionados por fecha efectiva con orden estable,
 * saldos calculados en orden ascendente y mostrados del más reciente al más antiguo.
 * Al filtrar por fechas se conserva el saldo inicial. El PDF usa exactamente la misma lógica.
 */
export function ChronoStatement({ credit }: { credit: Credit }) {
  const { state } = useDemo();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [type, setType] = useState<StatementFilter>("todos");
  const [view, setView] = useState<"cronologico" | "partidas">("cronologico");
  const [report, setReport] = useState(false);
  const all = useMemo(() => creditStatement(credit, state.installments, state.collections), [credit, state.installments, state.collections]);
  const f = useMemo(() => filterStatement(all, { from, to, type }), [all, from, to, type]);
  const summary = useMemo(() => summarizeCredit(credit, state.installments), [credit, state.installments]);
  const debt = creditDebt(summary);
  const shown = [...f.rows].reverse();
  const badRange = !!(from && to && from > to);
  const build = useCallback((o: { from: string; to: string }, meta: Parameters<typeof reportStatement>[3]) => reportStatement(state, credit.id, { from: o.from || from, to: o.to || to, type }, meta), [state, credit.id, from, to, type]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
        {[
          ["Capital pendiente total", debt.capital, "Todo el capital no pagado (incluye el capital vencido)"],
          ["Capital vencido", debt.capitalOverdue, `Amortizaciones de capital vencidas no pagadas (ya incluidas en el capital pendiente total). Regla de vencido de la empresa: ${credit.companyId === "apsara" ? "más de 10 días después del vencimiento" : "a partir del día siguiente al vencimiento"}. Capital exigible hasta hoy: ${money(debt.capitalDue)}`],
          ["Intereses exigibles", debt.interest, "Intereses ordinarios con vencimiento hasta hoy, no pagados"],
          ["Intereses vencidos", debt.interestOverdue, "Intereses exigibles que ya pasaron la tolerancia de vencido de la empresa (incluidos en exigibles)"],
          ["Moratorios", debt.late, undefined],
          ...(debt.expenses || debt.vat ? [["Gastos e IVA pendientes", debt.expenses + debt.vat, undefined]] : []),
          ["Adeudo vencido total", debt.overdueTotal, "Capital vencido + intereses vencidos + moratorios + gastos e IVA de partidas vencidas"],
          ["Adeudo total", debt.total, "Capital pendiente total + intereses exigibles + moratorios + gastos + IVA (el capital vencido no se suma dos veces)"],
        ].map(([l, v, t]) => (
          <div key={String(l)} title={t ? String(t) : undefined} className={cn("rounded-lg border border-line bg-white px-3 py-2", (l === "Adeudo total" || l === "Adeudo vencido total") && "border-primary/40 bg-primary-soft")}>
            <p className="text-[11px] text-muted">{l}</p>
            <p className="tnum text-[15px] font-semibold">{money(Number(v))}</p>
          </div>
        ))}
      </div>
      <Card className="p-3">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Desde">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="Hasta" error={badRange ? "Rango inválido" : undefined}>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Movimientos">
            <Segmented label="Tipo de movimiento" size="sm" value={type} onChange={setType} options={TYPES} />
          </Field>
          <div className="ml-auto flex items-center gap-2">
            <Segmented
              label="Vista"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: "cronologico", label: <span className="flex items-center gap-1"><ListOrdered size={13} /> Cronológico</span> },
                { value: "partidas", label: <span className="flex items-center gap-1"><Rows3 size={13} /> Por partida</span> },
              ]}
            />
            <Button variant="primary" icon={FileDown} onClick={() => setReport(true)} disabled={badRange}>
              PDF / Excel
            </Button>
          </div>
        </div>
      </Card>
      {view === "partidas" ? (
        <CreditStatementTable summary={summary} collections={state.collections} />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[980px] text-[12.5px]">
            <caption className="sr-only">Estado de cuenta cronológico</caption>
            <thead>
              <tr className="border-b border-line bg-canvas text-left text-[11.5px] uppercase tracking-wide text-muted">
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">Movimiento</th>
                <th className="px-3 py-2">Referencia</th>
                <th className="px-3 py-2 text-right">Cargo</th>
                <th className="px-3 py-2 text-right">Pago</th>
                <th className="px-3 py-2 text-right">A capital</th>
                <th className="px-3 py-2 text-right">A interés</th>
                <th className="px-3 py-2 text-right">A gastos</th>
                <th className="px-3 py-2 text-right">Saldo capital</th>
                <th className="px-3 py-2 text-right">Saldo total</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.key} className={cn("border-b border-line-soft align-top", r.voided && "text-muted line-through")}>
                  <td className="whitespace-nowrap px-3 py-2">{fdateShort(r.date)}</td>
                  <td className="px-3 py-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{r.kind}</span>
                    <p className="text-ink">{r.concept}</p>
                  </td>
                  <td className="px-3 py-2">{r.href ? <Link href={r.href} className="text-primary hover:underline">{r.reference}</Link> : r.reference ?? "—"}</td>
                  <td className="tnum px-3 py-2 text-right">{r.charge + r.chargeVat ? money(r.charge + r.chargeVat) : ""}</td>
                  <td className="tnum px-3 py-2 text-right">{r.payment ? money(r.payment) : ""}</td>
                  <td className="tnum px-3 py-2 text-right">{r.toCapital ? money(r.toCapital) : ""}</td>
                  <td className="tnum px-3 py-2 text-right">{r.toInterest + r.toLate ? money(r.toInterest + r.toLate) : ""}</td>
                  <td className="tnum px-3 py-2 text-right">{r.toExpense ? money(r.toExpense) : ""}</td>
                  <td className="tnum px-3 py-2 text-right">{money(r.capitalBalance)}</td>
                  <td className="tnum px-3 py-2 text-right font-semibold">{money(r.totalBalance)}</td>
                </tr>
              ))}
              {from && (
                <tr className="border-b border-line bg-canvas/60">
                  <td className="px-3 py-2">{fdateShort(from)}</td>
                  <td className="px-3 py-2 font-semibold" colSpan={7}>
                    Saldo inicial del periodo
                  </td>
                  <td className="tnum px-3 py-2 text-right">{money(f.opening.capital)}</td>
                  <td className="tnum px-3 py-2 text-right font-semibold">{money(f.opening.total)}</td>
                </tr>
              )}
              {!shown.length && (
                <tr>
                  <td colSpan={10} className="px-3 py-6 text-center text-muted">
                    Sin movimientos en el periodo seleccionado.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-canvas font-semibold">
                <td className="px-3 py-2" colSpan={3}>
                  Totales del periodo
                </td>
                <td className="tnum px-3 py-2 text-right">{money(f.totals.charges)}</td>
                <td className="tnum px-3 py-2 text-right">{money(f.totals.payments)}</td>
                <td className="tnum px-3 py-2 text-right">{money(f.totals.toCapital)}</td>
                <td className="tnum px-3 py-2 text-right">{money(f.totals.toInterest)}</td>
                <td className="tnum px-3 py-2 text-right">{money(f.totals.toExpense)}</td>
                <td className="tnum px-3 py-2 text-right">{money(f.closing.capital)}</td>
                <td className="tnum px-3 py-2 text-right">{money(f.closing.total)}</td>
              </tr>
            </tfoot>
          </table>
        </Card>
      )}
      {debt.lateEstimated > 0 && <Notice tone="warn">Moratorio estimado con la regla de Access (pendiente de validar, no incluido en el adeudo): {money(debt.lateEstimated)}.</Notice>}
      <p className="text-[12px] text-muted">Los saldos se calculan del movimiento más antiguo al más reciente; en la misma fecha se aplican otorgamiento, cargos, pagos y reversas, en ese orden. Los intereses se cargan al vencer: los programados a futuro no forman parte del saldo.</p>
      <ReportModal open={report} onOpenChange={setReport} title="Estado de cuenta" description={`${credit.key} · filtro: ${TYPES.find((t) => t.value === type)!.label}`} range defaultRange={{ from, to }} build={build} />
    </div>
  );
}
