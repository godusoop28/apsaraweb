"use client";

import { cn, fdate, money, rateLabel } from "@/lib/format";
import { balanceOf, installmentStatus, lateOf } from "@/lib/selectors";
import type { Credit, Installment } from "@/lib/types";
import { StatusBadge } from "@/components/ui";

export function rowTone(r: Installment) {
  const st = installmentStatus(r);
  return st === "Vencida" ? "vencido" : st === "Pagada" ? "pagado" : st === "Programada" ? "futuro" : "vigente";
}

export function ToneLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-ink-2">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-bad-bg ring-1 ring-bad/40" aria-hidden /> Vencido
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-white ring-1 ring-ink/40" aria-hidden /> <b>Vigente</b>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-[#eef2f5] ring-1 ring-future/40" aria-hidden /> Futuro
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-ok-bg ring-1 ring-ok/40" aria-hidden /> Pagado
      </span>
    </div>
  );
}

/** Tabla de control de pagos (vencimiento, concepto, importe, tasa, moratorio, pago, saldo, estatus). */
export function InstallmentsTable({ credit, rows, maxHeight = "460px", showRate = true }: { credit: Credit; rows: Installment[]; maxHeight?: string; showRate?: boolean }) {
  const tot = rows.reduce(
    (a, r) => ({ orig: a.orig + r.originalCents, late: a.late + r.lateFeeCents, paid: a.paid + r.paidCents + r.lateFeePaidCents, bal: a.bal + balanceOf(r) + lateOf(r) }),
    { orig: 0, late: 0, paid: 0, bal: 0 },
  );
  return (
    <div className="overflow-auto rounded-lg border border-line" style={{ maxHeight }}>
      <table className="w-full text-[12.5px]">
        <caption className="sr-only">Plan de pagos de {credit.key}</caption>
        <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-[12px] text-ink-2">
          <tr>
            {["Vencimiento", "Concepto", "Importe", ...(showRate ? ["Tasa"] : []), "Moratorio", "Pago aplicado", "Saldo", "Estatus"].map((h, i) => (
              <th key={h} scope="col" className={cn("whitespace-nowrap border-b border-line px-3 py-2.5 font-semibold", i >= 2 && h !== "Estatus" && h !== "Tasa" ? "text-right" : "text-left")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const tone = rowTone(r);
            const st = installmentStatus(r);
            return (
              <tr key={r.id} className={cn("border-b border-line-soft last:border-0", tone === "vencido" && "bg-bad-bg/60 text-bad", tone === "futuro" && "text-future", tone === "pagado" && "text-ink-2", tone === "vigente" && "font-semibold text-ink")}>
                <td className="whitespace-nowrap px-3 py-2">{fdate(r.dueDate)}</td>
                <td className="whitespace-nowrap px-3 py-2">{r.concept}</td>
                <td className="tnum px-3 py-2 text-right">{money(r.originalCents)}</td>
                {showRate && <td className="whitespace-nowrap px-3 py-2 text-[12px]">{r.kind === "interes" ? rateLabel(credit.rate) : "—"}</td>}
                <td className="tnum px-3 py-2 text-right">{r.lateFeeCents ? money(r.lateFeeCents) : "—"}</td>
                <td className="tnum px-3 py-2 text-right">{r.paidCents + r.lateFeePaidCents ? money(r.paidCents + r.lateFeePaidCents) : "—"}</td>
                <td className="tnum px-3 py-2 text-right">{money(balanceOf(r) + lateOf(r))}</td>
                <td className="px-3 py-2">
                  <StatusBadge status={st} />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
          <tr>
            <td className="px-3 py-2.5" colSpan={2}>
              Total ({rows.length} conceptos)
            </td>
            <td className="tnum px-3 py-2.5 text-right">{money(tot.orig)}</td>
            {showRate && <td />}
            <td className="tnum px-3 py-2.5 text-right">{money(tot.late)}</td>
            <td className="tnum px-3 py-2.5 text-right">{money(tot.paid)}</td>
            <td className="tnum px-3 py-2.5 text-right">{money(tot.bal)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
