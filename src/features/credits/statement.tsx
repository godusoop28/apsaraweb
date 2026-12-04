"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Printer } from "lucide-react";
import { Card, LinkButton, Notice, Segmented } from "@/components/ui";
import { CUTOFF, CUTOFF_LABEL, cn, fdate, money } from "@/lib/format";
import { KIND_LABEL } from "@/lib/schedule";
import { balanceOf, collectionBreakdown, collectionTotal, installmentStatus, isVoid, lateOf, type CreditSummary } from "@/lib/selectors";
import { accessPosition } from "@/lib/finance";
import type { Client, Collection } from "@/lib/types";
import { rowTone } from "./installments-table";

/** Resumen financiero del estado de cuenta: conceptos SIEMPRE separados. */
export function StatementSummary({ summary, compact }: { summary: CreditSummary; compact?: boolean }) {
  const s = summary;
  const ap = accessPosition(s);
  const items: [string, number, string?][] = [
    ["Monto inicial", s.credit.principalCents],
    ["Capital pagado", s.capitalPaid, "ok"],
    ["Capital pendiente", s.capitalBalance],
    ["Intereses pagados", s.interestPaid, "ok"],
    ["Intereses pendientes", s.interestPending],
    ["Saldo vencido", s.overdue, s.overdue ? "bad" : undefined],
    ["Moratorios", s.lateFee, s.lateFee ? "warn" : undefined],
    ["Otros conceptos pendientes", s.otherPending],
    ...(s.vatPending || s.vatPaid ? ([["IVA pendiente", s.vatPending]] as [string, number][]) : []),
    ["Pago pendiente (Access)", ap.pagoPend, "sim"],
    ["Pago de liquidación (Access)", ap.pagoLiquid, "sim"],
  ];
  return (
    <div className={cn("grid gap-1.5", compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4 xl:grid-cols-6")}>
      {items.map(([l, v, t]) => (
        <div key={l} className={cn("rounded-lg border px-2.5 py-1.5", t === "bad" ? "border-bad/25 bg-bad-bg" : t === "warn" ? "border-warn/25 bg-warn-bg" : t === "sim" ? "border-dashed border-gold bg-[#fffbf0]" : "border-line bg-white")}>
          <p className={cn("text-muted", compact ? "text-[9px]" : "text-[11px]")}>
            {l}
            {t === "sim" && <span className="ml-1 font-semibold text-warn" title="Consulta ConCliente de Access: intereses vencidos + moratorios (registrados o calculados con la regla de Access); la liquidación suma el saldo de capital. Excluye gastos e IVA.">· regla Access</span>}
          </p>
          <p className={cn("tnum font-semibold", compact ? "text-[11px]" : "text-[14px]", t === "bad" ? "text-bad" : "text-ink")}>{money(v)}</p>
        </div>
      ))}
    </div>
  );
}

/** Tabla por partida con las columnas del sistema actual (vista preliminar / corte). */
export function CreditStatementTable({ summary, collections, compact, linkReceipts = true }: { summary: CreditSummary; collections: Collection[]; compact?: boolean; linkReceipts?: boolean }) {
  const receiptOf = (id: string) => collections.find((c) => !isVoid(c.status) && c.allocations.some((a) => a.installmentId === id));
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
    <div className={cn("overflow-auto rounded-lg border border-line", compact ? "" : "max-h-[520px]")}>
      <table className={cn("w-full", compact ? "text-[10.5px]" : "text-[12.5px]")}>
        <caption className="sr-only">Estado de cuenta por partida de {summary.credit.key}</caption>
        <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-ink-2">
          <tr className={compact ? "text-[10px]" : "text-[11.5px]"}>
            <th scope="col" className={cn(th, "text-left")}>Venc.</th>
            <th scope="col" className={cn(th, "text-left")}>Concepto</th>
            <th scope="col" className={cn(th, "text-right")}>Importe</th>
            <th scope="col" className={cn(th, "text-right")}>Sdo. pend.</th>
            <th scope="col" className={cn(th, "text-right")}>Sdo. venc.</th>
            <th scope="col" className={cn(th, "text-right")}>Morat.</th>
            <th scope="col" className={cn(th, "text-right")}>Pago saldo</th>
            <th scope="col" className={cn(th, "text-right")}>Pago morat.</th>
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
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

interface LedgerRow {
  key: string;
  recorded: string;
  effective: string;
  due?: string;
  concept: string;
  kind: string;
  charge: number;
  credit: number;
  reference?: string;
  href?: string;
  voided?: boolean;
}

/** Libro cronológico de cargos (vencimientos) y abonos (cobros). */
export function buildLedger(summary: CreditSummary, collections: Collection[], installmentsAll: CreditSummary["rows"]) {
  const out: LedgerRow[] = [];
  out.push({ key: "desembolso", recorded: summary.credit.startDate, effective: summary.credit.startDate, concept: "Disposición del crédito", kind: "Capital", charge: 0, credit: 0, reference: summary.credit.key });
  for (const r of summary.rows) {
    if (r.dueDate > CUTOFF) continue;
    out.push({ key: r.id, recorded: r.dueDate, effective: r.dueDate, due: r.dueDate, concept: `Vence ${r.concept}`, kind: KIND_LABEL[r.kind], charge: r.originalCents + (r.vatCents ?? 0), credit: 0 });
    if (r.lateFeeCents) out.push({ key: `${r.id}-m`, recorded: CUTOFF, effective: CUTOFF, due: r.dueDate, concept: `Moratorio sobre ${r.concept}`, kind: "Moratorio", charge: r.lateFeeCents, credit: 0 });
  }
  for (const c of collections.filter((x) => x.creditId === summary.credit.id && x.status !== "Borrador")) {
    const b = collectionBreakdown(c, installmentsAll);
    out.push({ key: c.id, recorded: c.recordedAt, effective: c.paidAt, due: c.allocations[0]?.dueDate, concept: `Abono ${c.folio} · cap. ${money(b.capital)} · int. ${money(b.interes)}${b.moratorio ? ` · mor. ${money(b.moratorio)}` : ""}${b.otros ? ` · otros ${money(b.otros)}` : ""}`, kind: "Abono", charge: 0, credit: collectionTotal(c), reference: c.reference ?? c.folio, href: `/cobranza/${c.id}`, voided: isVoid(c.status) });
    if (c.status === "Revertido" && c.reversedAt) out.push({ key: `${c.id}-r`, recorded: c.reversedAt, effective: c.reversedAt, concept: `Reversa de ${c.folio}`, kind: "Reversa", charge: collectionTotal(c), credit: 0, reference: `${c.folio}-R`, href: `/cobranza/${c.id}` });
  }
  return out.sort((a, b) => a.effective.localeCompare(b.effective) || (a.credit ? 1 : 0) - (b.credit ? 1 : 0));
}

export function CreditStatement({ summary, collections, client }: { summary: CreditSummary; collections: Collection[]; client: Client }) {
  const [view, setView] = useState<"cronologico" | "partidas">("cronologico");
  const [period, setPeriod] = useState<"todo" | "6m" | "mes">("todo");
  const from = period === "mes" ? "2026-11-01" : period === "6m" ? "2026-06-01" : "0000";
  const ledger = useMemo(() => buildLedger(summary, collections, summary.rows), [summary, collections]);
  const shown = ledger.filter((r) => r.effective >= from);
  let running = 0;
  const withBal = ledger.map((r) => {
    running += r.charge - r.credit; // un abono revertido se compensa con su fila de reversa
    return { ...r, bal: running };
  });
  const shownBal = withBal.filter((r) => r.effective >= from);
  const tot = shown.reduce((a, r) => ({ c: a.c + r.charge, a: a.a + r.credit }), { c: 0, a: 0 });

  return (
    <div className="space-y-3">
      <Card className="p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="text-[12.5px]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">Estado de cuenta · fecha de corte {CUTOFF_LABEL}</p>
            <p className="mt-0.5 text-[15px] font-semibold text-ink">{client.name}</p>
            <p className="text-ink-2">
              {client.key} · RFC {client.rfc} · {client.address.street}, {client.address.colony}, {client.address.municipality}
            </p>
            <p className="text-ink-2">
              Crédito {summary.credit.key} · {summary.credit.creditType} · {fdate(summary.credit.startDate)} → {fdate(summary.credit.dueDate)}
            </p>
          </div>
          <LinkButton size="sm" href={`/documentos/estado-credito--${summary.credit.id}`} icon={Printer}>
            Vista de impresión
          </LinkButton>
        </div>
        <div className="mt-3">
          <StatementSummary summary={summary} />
        </div>
        <Notice tone="warn" className="mt-2">
          Importe requerido y liquidación son <b>simulaciones</b>: la liquidación incluye capital pendiente, conceptos vencidos y moratorios, pero <b>no</b> intereses futuros. El criterio real está pendiente de validación.
        </Notice>
      </Card>

      <Card className="p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <Segmented size="sm" label="Vista del estado de cuenta" value={view} onChange={setView} options={[{ value: "cronologico", label: "Cargos y abonos" }, { value: "partidas", label: "Por partida (como Access)" }]} />
          {view === "cronologico" && <Segmented size="sm" label="Periodo" value={period} onChange={setPeriod} options={[{ value: "todo", label: "Todo" }, { value: "6m", label: "Desde jun 2026" }, { value: "mes", label: "Noviembre" }]} />}
        </div>
        {view === "partidas" ? (
          <CreditStatementTable summary={summary} collections={collections} />
        ) : (
          <div className="max-h-[520px] overflow-auto rounded-lg border border-line">
            <table className="w-full text-[12.5px]">
              <caption className="sr-only">Movimientos cronológicos de cargos y abonos</caption>
              <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-[11.5px] text-ink-2">
                <tr>
                  {["F. registro", "F. efectiva", "F. vencimiento", "Concepto", "Tipo", "Cargo", "Abono", "Saldo", "Referencia"].map((h, i) => (
                    <th key={h} scope="col" className={cn("whitespace-nowrap border-b border-line px-2.5 py-2 font-semibold", i >= 5 && i <= 7 ? "text-right" : "text-left")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shownBal.map((r) => (
                  <tr key={r.key} className={cn("border-b border-line-soft last:border-0", r.voided && "text-muted line-through", r.kind === "Moratorio" && "text-warn")}>
                    <td className="whitespace-nowrap px-2.5 py-1.5">{fdate(r.recorded)}</td>
                    <td className="whitespace-nowrap px-2.5 py-1.5">{fdate(r.effective)}</td>
                    <td className="whitespace-nowrap px-2.5 py-1.5 text-ink-2">{r.due ? fdate(r.due) : "—"}</td>
                    <td className="max-w-[420px] truncate px-2.5 py-1.5" title={r.concept}>
                      {r.concept}
                    </td>
                    <td className="px-2.5 py-1.5 text-ink-2">{r.kind}</td>
                    <td className="tnum px-2.5 py-1.5 text-right">{r.charge ? money(r.charge) : ""}</td>
                    <td className="tnum px-2.5 py-1.5 text-right text-ok">{r.credit ? money(r.credit) : ""}</td>
                    <td className="tnum px-2.5 py-1.5 text-right font-medium">{money(r.bal)}</td>
                    <td className="whitespace-nowrap px-2.5 py-1.5">
                      {r.href ? (
                        <Link href={r.href} className="text-primary hover:underline">
                          {r.reference}
                        </Link>
                      ) : (
                        r.reference ?? ""
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
                <tr>
                  <td className="px-2.5 py-2" colSpan={5}>
                    Totales del periodo ({shown.length} movimientos)
                  </td>
                  <td className="tnum px-2.5 py-2 text-right">{money(tot.c)}</td>
                  <td className="tnum px-2.5 py-2 text-right">{money(tot.a)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="mt-2 text-[11.5px] text-muted">Cargos: vencimientos exigibles hasta el corte (más IVA si aplica) y moratorios ilustrativos. Abonos: cobros registrados con su referencia. Los vencimientos futuros no se cargan.</p>
      </Card>
    </div>
  );
}
