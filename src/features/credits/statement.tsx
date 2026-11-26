"use client";

import Link from "next/link";
import { CUTOFF, cn, fdate, money } from "@/lib/format";
import { balanceOf, installmentStatus, lateOf, type CreditSummary } from "@/lib/selectors";
import type { Collection } from "@/lib/types";
import { rowTone } from "./installments-table";

/** Estado de cuenta con las columnas del sistema actual (vista preliminar / corte / liquidación). */
export function CreditStatementTable({ summary, collections, compact, linkReceipts = true }: { summary: CreditSummary; collections: Collection[]; compact?: boolean; linkReceipts?: boolean }) {
  const receiptOf = (id: string) => collections.find((c) => c.allocations.some((a) => a.installmentId === id));
  const rows = summary.rows;
  const t = rows.reduce(
    (a, r) => {
      const overdue = r.dueDate < CUTOFF ? balanceOf(r) : 0;
      return { imp: a.imp + r.originalCents, bal: a.bal + balanceOf(r), venc: a.venc + overdue, mor: a.mor + lateOf(r), ps: a.ps + r.paidCents, pm: a.pm + r.lateFeePaidCents };
    },
    { imp: 0, bal: 0, venc: 0, mor: 0, ps: 0, pm: 0 },
  );
  const th = "whitespace-nowrap border-b border-line px-2.5 py-2 font-semibold";
  const td = compact ? "px-2 py-1" : "px-2.5 py-1.5";
  return (
    <div className="space-y-3">
      <div className={cn("overflow-auto rounded-lg border border-line", compact ? "" : "max-h-[520px]")}>
        <table className={cn("w-full", compact ? "text-[10.5px]" : "text-[12.5px]")}>
          <caption className="sr-only">Estado de cuenta de {summary.credit.key}</caption>
          <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-ink-2">
            <tr className={compact ? "text-[10px]" : "text-[11.5px]"}>
              <th scope="col" className={cn(th, "text-left")}>Venc.</th>
              <th scope="col" className={cn(th, "text-left")}>Concepto</th>
              <th scope="col" className={cn(th, "text-right")}>Importe</th>
              <th scope="col" className={cn(th, "text-right")} title="Saldo último">Sdo. último</th>
              <th scope="col" className={cn(th, "text-right")} title="Saldo vencido">Sdo. venc.</th>
              <th scope="col" className={cn(th, "text-right")}>Morat.</th>
              <th scope="col" className={cn(th, "text-right")}>Pago saldo</th>
              <th scope="col" className={cn(th, "text-right")}>Pago morat.</th>
              <th scope="col" className={cn(th, "text-right")}>Pago total</th>
              <th scope="col" className={cn(th, "text-left")}>Fecha pago</th>
              <th scope="col" className={cn(th, "text-left")}>Recibo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const tone = rowTone(r);
              const rc = r.paidCents > 0 ? receiptOf(r.id) : undefined;
              return (
                <tr key={r.id} className={cn("border-b border-line-soft last:border-0", tone === "vencido" && "bg-bad-bg/60 text-bad", tone === "futuro" && "text-future", tone === "vigente" && "font-semibold", tone === "pagado" && "text-ink-2")}>
                  <td className={cn(td, "whitespace-nowrap")}>{fdate(r.dueDate)}</td>
                  <td className={cn(td, "whitespace-nowrap")}>{r.concept}</td>
                  <td className={cn(td, "tnum text-right")}>{money(r.originalCents)}</td>
                  <td className={cn(td, "tnum text-right")}>{balanceOf(r) ? money(balanceOf(r)) : ""}</td>
                  <td className={cn(td, "tnum text-right")}>{r.dueDate < CUTOFF && balanceOf(r) ? money(balanceOf(r)) : ""}</td>
                  <td className={cn(td, "tnum text-right")}>{lateOf(r) ? money(lateOf(r)) : ""}</td>
                  <td className={cn(td, "tnum text-right")}>{r.paidCents ? money(r.paidCents) : ""}</td>
                  <td className={cn(td, "tnum text-right")}>{r.lateFeePaidCents ? money(r.lateFeePaidCents) : ""}</td>
                  <td className={cn(td, "tnum text-right")}>{r.paidCents + r.lateFeePaidCents ? money(r.paidCents + r.lateFeePaidCents) : ""}</td>
                  <td className={cn(td, "whitespace-nowrap")}>{r.paidAt ? fdate(r.paidAt) : installmentStatus(r) === "Vencida" ? "Vencida" : ""}</td>
                  <td className={cn(td, "whitespace-nowrap")}>
                    {rc ? (
                      linkReceipts ? (
                        <Link href={`/cobranza/${rc.id}`} className="text-primary hover:underline">
                          {rc.folio}
                        </Link>
                      ) : (
                        rc.folio
                      )
                    ) : r.paidCents ? (
                      <span className="text-muted">Histórico</span>
                    ) : (
                      ""
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
            <tr>
              <td className={td} colSpan={2}>
                Total
              </td>
              <td className={cn(td, "tnum text-right")}>{money(t.imp)}</td>
              <td className={cn(td, "tnum text-right")}>{money(t.bal)}</td>
              <td className={cn(td, "tnum text-right")}>{money(t.venc)}</td>
              <td className={cn(td, "tnum text-right")}>{money(t.mor)}</td>
              <td className={cn(td, "tnum text-right")}>{money(t.ps)}</td>
              <td className={cn(td, "tnum text-right")}>{money(t.pm)}</td>
              <td className={cn(td, "tnum text-right")}>{money(t.ps + t.pm)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-5", compact && "gap-1.5")}>
        {[
          ["Saldo inicial", t.imp],
          ["Pagado", t.ps + t.pm],
          ["Saldo pendiente", t.bal],
          ["Saldo vencido", t.venc],
          ["Moratorios", t.mor],
        ].map(([l, v]) => (
          <div key={String(l)} className={cn("rounded-lg border px-3 py-2", l === "Saldo vencido" && Number(v) > 0 ? "border-bad/25 bg-bad-bg" : "border-line bg-white")}>
            <p className={cn("text-muted", compact ? "text-[9.5px]" : "text-[11.5px]")}>{l}</p>
            <p className={cn("tnum font-semibold", compact ? "text-[11.5px]" : "text-[15px]", l === "Saldo vencido" && Number(v) > 0 ? "text-bad" : "text-ink")}>{money(Number(v))}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
