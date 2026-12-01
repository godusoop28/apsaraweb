"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { cn, fdate, money } from "@/lib/format";
import { investmentSchedule } from "@/lib/selectors";
import type { Investment, InvestmentMovement } from "@/lib/types";

/** Calendario ilustrativo de rendimientos (fórmula pendiente de conciliación). */
export function InvestmentScheduleTable({ inv, movements, compact, showTax, linkPay }: { inv: Investment; movements: InvestmentMovement[]; capital?: number; compact?: boolean; showTax?: boolean; linkPay?: boolean }) {
  const rows = investmentSchedule(inv, movements);
  const td = compact ? "px-2 py-1" : "px-2.5 py-1.5";
  const tot = rows.reduce((a, r) => ({ amt: a.amt + r.amount, paid: a.paid + (r.paid ? r.paid.amountCents : 0), wh: a.wh + (r.paid?.withholdingCents ?? 0) }), { amt: 0, paid: 0, wh: 0 });
  return (
    <div className={cn("overflow-auto rounded-lg border border-line", !compact && "max-h-[520px]")}>
      <table className={cn("w-full", compact ? "text-[10.5px]" : "text-[12px]")}>
        <caption className="sr-only">Calendario de rendimientos de {inv.key}</caption>
        <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-ink-2">
          <tr className={compact ? "text-[10px]" : "text-[11px]"}>
            {["No.", "Vencimiento", "Capital base", "Rendimiento bruto", ...(showTax ? ["Retención", "IVA"] : []), "Importe neto pagado", "Folio", "Estatus", ...(linkPay ? [""] : [])].map((h, i) => (
              <th key={h + i} scope="col" className={cn("whitespace-nowrap border-b border-line px-2.5 py-2 font-semibold", i >= 2 && i <= (showTax ? 6 : 4) ? "text-right" : "text-left")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.n} className={cn("border-b border-line-soft last:border-0", r.status === "Vencida" && "bg-bad-bg/60 text-bad", r.status === "Pagada" && "text-ok", r.status === "Programada" && "text-future", r.status === "Próxima" && "font-semibold")}>
              <td className={td}>{r.n}</td>
              <td className={cn(td, "whitespace-nowrap")}>{fdate(r.date)}</td>
              <td className={cn(td, "tnum text-right")}>{money(Math.max(0, r.capital))}</td>
              <td className={cn(td, "tnum text-right")}>{money(r.amount)}</td>
              {showTax && <td className={cn(td, "tnum text-right")}>{r.paid?.withholdingCents ? money(r.paid.withholdingCents) : "—"}</td>}
              {showTax && <td className={cn(td, "tnum text-right")}>{r.paid?.vatCents ? money(r.paid.vatCents) : "—"}</td>}
              <td className={cn(td, "tnum text-right")}>{r.paid ? money(r.paid.amountCents) : "—"}</td>
              <td className={cn(td, "whitespace-nowrap")}>{r.paid?.folio ?? ""}</td>
              <td className={td}>
                <StatusBadge status={r.status} />
              </td>
              {linkPay && (
                <td className={td}>
                  {!r.paid && r.status !== "Programada" && (
                    <Link href={`/inversiones/pagos/nuevo?inversion=${inv.id}&venc=${r.date}`} className="text-[11.5px] font-semibold text-primary hover:underline">
                      Registrar pago
                    </Link>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
          <tr>
            <td className={td} colSpan={3}>
              Total ({rows.length} periodos)
            </td>
            <td className={cn(td, "tnum text-right")}>{money(tot.amt)}</td>
            {showTax && <td className={cn(td, "tnum text-right")}>{money(tot.wh)}</td>}
            {showTax && <td />}
            <td className={cn(td, "tnum text-right")}>{money(tot.paid)}</td>
            <td colSpan={linkPay ? 3 : 2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
