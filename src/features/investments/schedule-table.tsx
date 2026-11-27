"use client";

import Link from "next/link";
import { addMonths, CUTOFF, cn, fdate, money, monthlyRate } from "@/lib/format";
import type { Investment, InvestmentMovement } from "@/lib/types";

export interface InvRow {
  key: string;
  due: string;
  concept: string;
  amount: number;
  balance: number;
  overdue: number;
  paid?: InvestmentMovement;
  state: "pagado" | "vencido" | "por-pagar";
}

/** Calendario de la inversión como en el sistema actual: CAPITAL + REND 1…n. */
export function investmentSchedule(inv: Investment, movements: InvestmentMovement[], capital: number): InvRow[] {
  const step = inv.frequency === "Mensual" ? 1 : inv.frequency === "Trimestral" ? 3 : inv.term;
  const yields = movements.filter((m) => m.type === "Rendimiento").sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  const rows: InvRow[] = [];
  const capPaid = capital <= 0;
  rows.push({ key: "cap", due: inv.dueDate, concept: "Capital", amount: capital > 0 ? capital : inv.principalCents, balance: capPaid ? 0 : capital, overdue: !capPaid && inv.dueDate < CUTOFF ? capital : 0, state: capPaid ? "pagado" : inv.dueDate < CUTOFF ? "vencido" : "por-pagar" });
  let i = 0;
  for (let k = step; k <= inv.term; k += step, i++) {
    const due = addMonths(inv.startDate, k);
    const paid = yields[i] && yields[i].paidAt <= addMonths(due, 1) ? yields[i] : undefined;
    const amount = paid ? paid.amountCents : Math.round(Math.max(capital, 0) * monthlyRate(inv.rate) * step);
    const state = paid ? "pagado" : due < CUTOFF ? "vencido" : "por-pagar";
    rows.push({ key: `r${i + 1}`, due, concept: `Rend ${i + 1}`, amount, balance: paid ? 0 : amount, overdue: state === "vencido" ? amount : 0, paid, state });
  }
  return rows;
}

export function InvestmentScheduleTable({ inv, movements, capital, compact }: { inv: Investment; movements: InvestmentMovement[]; capital: number; compact?: boolean }) {
  const rows = investmentSchedule(inv, movements, capital);
  const rend = rows.filter((r) => r.key !== "cap");
  const td = compact ? "px-2 py-1" : "px-3 py-2";
  const tone = (r: InvRow) => (r.state === "pagado" ? "text-ink" : r.state === "vencido" ? "text-bad bg-bad-bg/50" : "text-info");
  return (
    <div className={compact ? "mt-4" : ""}>
      <div className={cn("overflow-auto rounded-lg border border-line", !compact && "max-h-[480px]")}>
        <table className={cn("w-full", compact ? "text-[10.5px]" : "text-[12.5px]")}>
          <caption className="sr-only">Calendario de capital y rendimientos de {inv.key}</caption>
          <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-ink-2">
            <tr>
              {["Venc.", "Concepto", "Importe", "Saldo último", "Saldo venc.", "Pago saldo", "Fecha pago", "Recibo"].map((h, i) => (
                <th key={h} scope="col" className={cn("whitespace-nowrap border-b border-line font-semibold", td, i >= 2 && i <= 5 ? "text-right" : "text-left")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className={cn("border-b border-line-soft last:border-0", tone(r), r.key === "cap" && "font-semibold")}>
                <td className={cn(td, "whitespace-nowrap")}>{fdate(r.due)}</td>
                <td className={td}>{r.concept}</td>
                <td className={cn(td, "tnum text-right")}>{money(r.amount)}</td>
                <td className={cn(td, "tnum text-right")}>{r.balance ? money(r.balance) : ""}</td>
                <td className={cn(td, "tnum text-right")}>{r.overdue ? money(r.overdue) : ""}</td>
                <td className={cn(td, "tnum text-right")}>{r.paid ? money(r.paid.amountCents) : ""}</td>
                <td className={cn(td, "whitespace-nowrap")}>{r.paid ? fdate(r.paid.paidAt) : ""}</td>
                <td className={td}>
                  {r.paid ? (
                    compact ? (
                      r.paid.folio
                    ) : (
                      <Link href={`/documentos/recibo-inversion--${r.paid.id}`} className="text-primary hover:underline">
                        {r.paid.folio}
                      </Link>
                    )
                  ) : (
                    ""
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
            <tr>
              <td className={td} colSpan={2}>
                Total rendimientos
              </td>
              <td className={cn(td, "tnum text-right")}>{money(rend.reduce((x, r) => x + r.amount, 0))}</td>
              <td className={cn(td, "tnum text-right")}>{money(rend.reduce((x, r) => x + r.balance, 0))}</td>
              <td className={cn(td, "tnum text-right")}>{money(rend.reduce((x, r) => x + r.overdue, 0))}</td>
              <td className={cn(td, "tnum text-right")}>{money(rend.reduce((x, r) => x + (r.paid?.amountCents ?? 0), 0))}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className={cn("mt-2 flex flex-wrap gap-4 text-ink-2", compact ? "text-[9.5px]" : "text-[11.5px]")}>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-sm bg-ink" aria-hidden /> Rendimientos pagados</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-sm bg-bad" aria-hidden /> Rendimientos vencidos</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-sm bg-info" aria-hidden /> Rendimientos por pagar</span>
      </div>
    </div>
  );
}
