"use client";

import { CheckCircle2, AlertTriangle, CalendarClock, Clock } from "lucide-react";
import { cn, CUTOFF, fdate, money } from "@/lib/format";
import { balanceOf, installmentStatus, lateOf, vatOf } from "@/lib/selectors";
import type { Credit, Installment } from "@/lib/types";
import { StatusBadge } from "@/components/ui";

export function rowTone(r: Installment) {
  const st = installmentStatus(r);
  return st === "Vencida" ? "vencido" : st === "Pagada" ? "pagado" : st === "Programada" ? "futuro" : "vigente";
}

/** Leyenda: color + icono + texto (no depende sólo del color). */
export function ToneLegend() {
  return (
    <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-ink-2">
      <span className="flex items-center gap-1.5">
        <AlertTriangle size={12} className="text-bad" aria-hidden /> <span className="text-bad">Vencido</span>
      </span>
      <span className="flex items-center gap-1.5">
        <CalendarClock size={12} className="text-ink" aria-hidden /> <b>Vigente / próximo</b>
      </span>
      <span className="flex items-center gap-1.5">
        <Clock size={12} className="text-future" aria-hidden /> <span className="text-future">Programado</span>
      </span>
      <span className="flex items-center gap-1.5">
        <CheckCircle2 size={12} className="text-ok" aria-hidden /> <span className="text-ok">Pagado</span>
      </span>
    </div>
  );
}

/** Tabla generada de cuotas y vencimientos. */
export function InstallmentsTable({ credit, rows, maxHeight = "460px", showVat = false, lockedIds }: { credit: Pick<Credit, "key">; rows: Installment[]; maxHeight?: string; showVat?: boolean; lockedIds?: Set<string>; showRate?: boolean }) {
  const tot = rows.reduce(
    (a, r) => ({
      orig: a.orig + r.originalCents,
      bal: a.bal + balanceOf(r),
      venc: a.venc + (r.dueDate < CUTOFF ? balanceOf(r) : 0),
      late: a.late + lateOf(r),
      vat: a.vat + (r.vatCents ?? 0),
      paid: a.paid + r.paidCents + r.lateFeePaidCents + (r.vatPaidCents ?? 0),
      rest: a.rest + balanceOf(r) + lateOf(r) + vatOf(r),
    }),
    { orig: 0, bal: 0, venc: 0, late: 0, vat: 0, paid: 0, rest: 0 },
  );
  const heads: [string, string, boolean][] = [
    ["Id. documento", "Identificador de documento ilustrativo", false],
    ["Part.", "Número de partida", true],
    ["Concepto", "", false],
    ["Vencimiento", "", false],
    ["Importe original", "", true],
    ["Saldo pendiente", "", true],
    ["Saldo vencido", "", true],
    ["Moratorios", "Moratorio pendiente", true],
    ...(showVat ? ([["IVA", "Campo opcional del perfil de empresa", true]] as [string, string, boolean][]) : []),
    ["Pagos aplicados", "Saldo + moratorio + IVA pagados", true],
    ["Saldo restante", "Saldo + moratorio + IVA pendientes", true],
    ["Estatus", "", false],
  ];
  return (
    <div className="overflow-auto rounded-lg border border-line" style={{ maxHeight }}>
      <table className="w-full text-[12px]">
        <caption className="sr-only">Cuotas y vencimientos de {credit.key}</caption>
        <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-[11px] text-ink-2">
          <tr>
            {heads.map(([h, t, right]) => (
              <th key={h} scope="col" title={t || undefined} className={cn("whitespace-nowrap border-b border-line px-2.5 py-2 font-semibold", right ? "text-right" : "text-left")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const tone = rowTone(r);
            const st = installmentStatus(r);
            const paid = r.paidCents + r.lateFeePaidCents + (r.vatPaidCents ?? 0);
            return (
              <tr key={r.id} className={cn("border-b border-line-soft last:border-0", tone === "vencido" && "bg-bad-bg/60 text-bad", tone === "futuro" && "text-future", tone === "pagado" && "text-ok", tone === "vigente" && "font-semibold text-ink")}>
                <td className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[11px]">{r.docId ?? r.id}</td>
                <td className="tnum px-2.5 py-1.5 text-right">{r.n}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5">
                  {r.concept}
                  {r.interestCalc && (
                    <span
                      className="ml-1.5 rounded bg-info-bg px-1 text-[10px] font-semibold text-info"
                      title={!r.interestCalc.tramos.length ? `${r.interestCalc.rule}: antes ${money(r.interestCalc.previousCents)}${r.interestCalc.eventFolio ? ` · ${r.interestCalc.eventFolio}` : ""}` : `Recalculado por abono a capital${r.interestCalc.eventFolio ? ` (${r.interestCalc.eventFolio})` : ""}: antes ${money(r.interestCalc.previousCents)}. ${r.interestCalc.tramos.map((t) => `${money(t.capitalCents)} × ${r.interestCalc!.ratePct}% × ${t.days}/30 = ${money(t.cents)}`).join(" + ")}${r.interestCalc.capped ? " · días del periodo mayores a 30: pendiente de confirmar" : ""}`}
                    >
                      {r.interestCalc.tramos.length ? `prorrateado ${r.interestCalc.tramos.map((t) => t.days).join("/")} días` : "tasa modificada"}
                    </span>
                  )}
                  {lockedIds?.has(r.id) && <span className="ml-1.5 rounded bg-warn-bg px-1 text-[10px] font-semibold text-warn">con pagos · no se modifica</span>}
                </td>
                <td className="whitespace-nowrap px-2.5 py-1.5">{fdate(r.dueDate)}</td>
                <td className="tnum px-2.5 py-1.5 text-right">{money(r.originalCents)}</td>
                <td className="tnum px-2.5 py-1.5 text-right">{balanceOf(r) ? money(balanceOf(r)) : "—"}</td>
                <td className="tnum px-2.5 py-1.5 text-right">{r.dueDate < CUTOFF && balanceOf(r) ? money(balanceOf(r)) : "—"}</td>
                <td className="tnum px-2.5 py-1.5 text-right">{lateOf(r) ? money(lateOf(r)) : "—"}</td>
                {showVat && <td className="tnum px-2.5 py-1.5 text-right">{r.vatCents ? money(r.vatCents) : "—"}</td>}
                <td className="tnum px-2.5 py-1.5 text-right">{paid ? money(paid) : "—"}</td>
                <td className="tnum px-2.5 py-1.5 text-right">{money(balanceOf(r) + lateOf(r) + vatOf(r))}</td>
                <td className="px-2.5 py-1.5">
                  <StatusBadge status={st} />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
          <tr>
            <td className="px-2.5 py-2" colSpan={4}>
              Total ({rows.length} partidas)
            </td>
            <td className="tnum px-2.5 py-2 text-right">{money(tot.orig)}</td>
            <td className="tnum px-2.5 py-2 text-right">{money(tot.bal)}</td>
            <td className="tnum px-2.5 py-2 text-right">{money(tot.venc)}</td>
            <td className="tnum px-2.5 py-2 text-right">{money(tot.late)}</td>
            {showVat && <td className="tnum px-2.5 py-2 text-right">{money(tot.vat)}</td>}
            <td className="tnum px-2.5 py-2 text-right">{money(tot.paid)}</td>
            <td className="tnum px-2.5 py-2 text-right">{money(tot.rest)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
