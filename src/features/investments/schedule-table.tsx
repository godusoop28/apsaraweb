"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, Clock, Hourglass, MinusCircle } from "lucide-react";
import { Badge } from "@/components/ui";
import { cn, fdate, money } from "@/lib/format";
import { investmentSchedule, type YieldStatus } from "@/lib/selectors";
import type { Investment, InvestmentMovement } from "@/lib/types";

const YIELD_TONE: Record<YieldStatus, ["ok" | "bad" | "warn" | "info" | "neutral" | "future", typeof Clock, string]> = {
  Programado: ["future", Clock, "Programado"],
  Generado: ["info", Hourglass, "Generado (no exigible)"],
  Exigible: ["warn", CalendarClock, "Exigible"],
  Vencido: ["bad", AlertTriangle, "Vencido"],
  Parcial: ["warn", MinusCircle, "Parcial"],
  Liquidado: ["ok", CheckCircle2, "Liquidado"],
};

/** Texto del estatus tal como se muestra en pantalla. */
export const yieldStatusLabel = (status: YieldStatus): string => YIELD_TONE[status][2];

/** Estatus de un rendimiento mensual: sólo es «Vencido» si pasó su fecha EXIGIBLE de pago sin liquidarse. */
export function YieldStatusBadge({ status }: { status: YieldStatus }) {
  const [tone, icon, label] = YIELD_TONE[status];
  return (
    <Badge tone={tone} icon={icon}>
      {label}
    </Badge>
  );
}

/**
 * Rendimientos mensuales de una inversión: un renglón por mes generado, con su capital base, tasa, fecha de generación
 * y fecha exigible de pago (según la frecuencia), lo pagado o reinvertido y lo pendiente.
 */
export function InvestmentScheduleTable({ inv, movements, compact, showTax, linkPay }: { inv: Investment; movements: InvestmentMovement[]; capital?: number; compact?: boolean; showTax?: boolean; linkPay?: boolean }) {
  const rows = investmentSchedule(inv, movements);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (n: number) => setOpen((p) => { const x = new Set(p); if (x.has(n)) x.delete(n); else x.add(n); return x; });
  const byId = new Map(movements.map((m) => [m.id, m]));
  const td = compact ? "px-2 py-1" : "px-2.5 py-1.5";
  const tot = rows.reduce((a, r) => ({ amt: a.amt + r.amount, paid: a.paid + r.paidCents, reinv: a.reinv + r.reinvestedCents, pend: a.pend + r.pending }), { amt: 0, paid: 0, reinv: 0, pend: 0 });
  const heads = ["Mes", "Generación", "Pago exigible", "Capital base", "Tasa", "Rendimiento", "Pagado", "Reinvertido", "Pendiente", ...(showTax ? ["Retención", "IVA"] : []), "Folio", "Estatus", ...(linkPay ? [""] : [])];
  const rightFrom = 3;
  const rightTo = showTax ? 10 : 8;
  return (
    <div className={cn("overflow-auto rounded-lg border border-line", !compact && "max-h-[520px]")}>
      <table className={cn("w-full", compact ? "text-[10.5px]" : "text-[12px]")}>
        <caption className="sr-only">Rendimientos mensuales de {inv.key}</caption>
        <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-ink-2">
          <tr className={compact ? "text-[10px]" : "text-[11px]"}>
            {heads.map((h, i) => (
              <th key={h + i} scope="col" className={cn("whitespace-nowrap border-b border-line px-2.5 py-2 font-semibold", i >= rightFrom && i <= rightTo ? "text-right" : "text-left")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const moves = r.movementIds.map((id) => byId.get(id)).filter(Boolean) as InvestmentMovement[];
            return (
              <Fragment key={r.n}>
              <tr className={cn("border-b border-line-soft last:border-0", r.status === "Vencido" && "bg-bad-bg/60 text-bad", r.status === "Liquidado" && "text-ok", r.status === "Programado" && "text-future", r.status === "Exigible" && "font-semibold")}>
                <td className={td} title={r.concept ?? undefined}>
                  {r.n}
                  {r.months > 1 ? ` (${r.months} m)` : ""}
                </td>
                <td className={cn(td, "whitespace-nowrap")}>{fdate(r.accrualDate)}</td>
                <td className={cn(td, "whitespace-nowrap")} title={r.residual ? "El plazo no es múltiplo de la frecuencia: este pago se agrupa al vencimiento (pendiente de validar)." : undefined}>
                  {r.date ? fdate(r.date) : "Por confirmar"}
                  {r.residual ? " *" : ""}
                </td>
                <td className={cn(td, "tnum text-right")}>{money(Math.max(0, r.capital))}</td>
                <td className={cn(td, "tnum text-right")}>{r.ratePct}%</td>
                <td className={cn(td, "tnum text-right")} title={r.source === "access" ? "Importe histórico de Access" : r.source === "recalculado" ? "Recalculado por un movimiento o cambio de condiciones posterior a la migración" : "Capital vigente al inicio del mes × tasa mensual"}>
                  {money(r.amount)}
                  {r.tramos && (
                    <button type="button" onClick={() => toggle(r.n)} aria-expanded={open.has(r.n)} className="ml-1 text-[10.5px] font-semibold text-primary hover:underline">
                      {open.has(r.n) ? "ocultar" : "prorrateo"}
                    </button>
                  )}
                </td>
                <td className={cn(td, "tnum text-right")}>{r.paidCents ? money(r.paidCents) : "—"}</td>
                <td className={cn(td, "tnum text-right")}>{r.reinvestedCents ? money(r.reinvestedCents) : "—"}</td>
                <td className={cn(td, "tnum text-right")}>{r.pending ? money(r.pending) : "—"}</td>
                {showTax && <td className={cn(td, "tnum text-right")}>{r.paid?.withholdingCents ? money(r.paid.withholdingCents) : "—"}</td>}
                {showTax && <td className={cn(td, "tnum text-right")}>{r.paid?.vatCents ? money(r.paid.vatCents) : "—"}</td>}
                <td className={cn(td, "whitespace-nowrap")}>{moves.map((m) => m.folio).join(", ")}</td>
                <td className={td}>
                  <YieldStatusBadge status={r.status} />
                </td>
                {linkPay && (
                  <td className={td}>
                    {r.pending > 0 && r.due && (
                      <Link href={`/inversiones/pagos/nuevo?inversion=${inv.id}&venc=${r.date}`} className="text-[11.5px] font-semibold text-primary hover:underline">
                        Registrar pago
                      </Link>
                    )}
                  </td>
                )}
              </tr>
              {r.tramos && open.has(r.n) && (
                <tr className="border-b border-line-soft bg-[#f8faf9] text-ink-2">
                  <td className={td} colSpan={heads.length}>
                    <div className="py-1 text-[11px] font-semibold">Prorrateo del periodo {fdate(r.from)} – {fdate(r.accrualDate)} (capital × tasa × días / 30)</div>
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="text-left">
                          <th className="pr-3 font-semibold">Tramo</th>
                          <th className="pr-3 font-semibold">Movimiento</th>
                          <th className="pr-3 text-right font-semibold">Capital anterior</th>
                          <th className="pr-3 text-right font-semibold">Capital aplicado</th>
                          <th className="pr-3 text-right font-semibold">Días</th>
                          <th className="pr-3 text-right font-semibold">Tasa</th>
                          <th className="text-right font-semibold">Rendimiento</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.tramos.map((t, i) => (
                          <tr key={i}>
                            <td className="pr-3 whitespace-nowrap">{fdate(t.from)} – {fdate(t.to)}</td>
                            <td className="pr-3">{t.move ? `${t.move.type} ${t.move.folio} (${fdate(t.move.date)})` : "Capital al inicio del periodo"}</td>
                            <td className="tnum pr-3 text-right">{t.move ? money(t.move.beforeCents) : "—"}</td>
                            <td className="tnum pr-3 text-right">{money(t.capitalCents)}</td>
                            <td className="tnum pr-3 text-right">{t.days}</td>
                            <td className="tnum pr-3 text-right">{t.ratePct}%</td>
                            <td className="tnum text-right" title={t.rounding ? `Incluye ${t.rounding > 0 ? "+" : ""}${t.rounding} centavo(s) de redondeo para cuadrar con el total` : undefined}>{money(t.cents)}{t.rounding ? " *" : ""}</td>
                          </tr>
                        ))}
                        <tr className="font-semibold">
                          <td colSpan={4} className="pr-3">Rendimiento total del periodo</td>
                          <td className="tnum pr-3 text-right">{r.tramos.reduce((x, t) => x + t.days, 0)}</td>
                          <td />
                          <td className="tnum text-right">{money(r.amount)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
              )}
              </Fragment>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
          <tr>
            <td className={td} colSpan={5}>
              Total · {new Set(rows.map((r) => r.date).filter(Boolean)).size} pago(s) exigible(s) · {rows.length} mes(es) de generación
            </td>
            <td className={cn(td, "tnum text-right")}>{money(tot.amt)}</td>
            <td className={cn(td, "tnum text-right")}>{money(tot.paid)}</td>
            <td className={cn(td, "tnum text-right")}>{money(tot.reinv)}</td>
            <td className={cn(td, "tnum text-right")}>{money(tot.pend)}</td>
            {showTax && <td colSpan={2} />}
            <td colSpan={linkPay ? 3 : 2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
