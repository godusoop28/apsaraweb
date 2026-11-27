import { CUTOFF, diffDays, fdate, money, rateLabel } from "@/lib/format";
import { unifiedMovements } from "@/lib/movements";
import { balanceOf, collectionToLate, collectionTotal, dayCashSummary, installmentStatus, lateOf, matchContext, summarizeAll, summarizeInvestment } from "@/lib/selectors";
import type { ContextFilter, DemoState } from "@/lib/types";

export interface ReportDef {
  slug: string;
  title: string;
  desc: string;
  sums: string;
  usesDates: boolean;
  usesStatus?: string[];
}

export const REPORTS: ReportDef[] = [
  { slug: "cartera", title: "Cartera de créditos", desc: "Créditos con monto, plazo, tasa, saldo de capital y estatus.", sums: "Suma: saldo de capital", usesDates: true, usesStatus: ["Activo", "En mora", "Liquidado"] },
  { slug: "vencidos", title: "Saldos vencidos", desc: "Conceptos vencidos por crédito con días de atraso y moratorios.", sums: "Suma: saldo vencido", usesDates: false },
  { slug: "cobros", title: "Cobros por periodo", desc: "Cobros registrados agrupados por mes con forma de pago.", sums: "Suma: importe cobrado", usesDates: true },
  { slug: "vencimientos", title: "Vencimientos", desc: "Cuotas por cobrar en el rango con estatus.", sums: "Suma: importe pendiente", usesDates: true },
  { slug: "inversiones", title: "Inversiones recibidas por mes", desc: "Aportaciones de inversionistas agrupadas por mes.", sums: "Suma: capital recibido", usesDates: true },
  { slug: "rendimientos", title: "Rendimientos y retiros", desc: "Pagos de rendimiento y retiros de capital por inversionista.", sums: "Suma: egresos a inversionistas", usesDates: true },
  { slug: "movimientos", title: "Movimientos por contexto", desc: "Cobros, desembolsos y movimientos de inversión por canal.", sums: "Entradas y salidas por separado", usesDates: true },
  { slug: "intereses", title: "Intereses pendientes de cobro", desc: "Matriz por cliente y mes (ene–dic) con importe y fecha de vencimiento, como en el sistema actual.", sums: "Suma: intereses pendientes del año", usesDates: false },
  { slug: "corte", title: "Corte diario", desc: "Saldo inicial, entradas, salidas y saldo esperado por día.", sums: "Sin suma acumulada (saldos diarios)", usesDates: true },
];

export interface ReportResult {
  headers: { label: string; align?: "right" }[];
  rows: { cells: (string | number)[]; csv: (string | number)[]; month?: string; tone?: "bad" }[];
  totalLabel: string;
  total: string;
  count: number;
}

export function runReport(s: DemoState, slug: string, f: { from: string; to: string; ctx: ContextFilter; status: string }): ReportResult {
  const inRange = (d: string) => (!f.from || d >= f.from) && (!f.to || d <= f.to);
  const name = (creditId: string) => {
    const c = s.credits.find((x) => x.id === creditId)!;
    return s.clients.find((x) => x.id === c.clientId)!.name;
  };
  const p = (c: number) => (c / 100).toFixed(2);

  if (slug === "cartera") {
    const list = summarizeAll(s).filter((x) => matchContext(f.ctx, x.credit.channel) && inRange(x.credit.startDate) && (!f.status || x.status === f.status));
    const total = list.reduce((a, x) => a + x.capitalBalance, 0);
    return {
      headers: [{ label: "Clave" }, { label: "Cliente" }, { label: "Fecha" }, { label: "Monto", align: "right" }, { label: "Plazo" }, { label: "Tasa" }, { label: "Saldo de capital", align: "right" }, { label: "Estatus" }],
      rows: list.map((x) => ({ month: x.credit.startDate.slice(0, 7), tone: x.status === "En mora" ? "bad" : undefined, cells: [x.credit.key, name(x.credit.id), fdate(x.credit.startDate), money(x.credit.principalCents), `${x.credit.term} m`, rateLabel(x.credit.rate), money(x.capitalBalance), x.status], csv: [x.credit.key, name(x.credit.id), x.credit.startDate, p(x.credit.principalCents), x.credit.term, rateLabel(x.credit.rate), p(x.capitalBalance), x.status] })),
      totalLabel: "Saldo de capital",
      total: money(total),
      count: list.length,
    };
  }
  if (slug === "vencidos") {
    const rows = s.installments.filter((r) => r.dueDate < CUTOFF && balanceOf(r) > 0 && matchContext(f.ctx, s.credits.find((c) => c.id === r.creditId)!.channel));
    return {
      headers: [{ label: "Crédito" }, { label: "Cliente" }, { label: "Concepto" }, { label: "Vencimiento" }, { label: "Días de atraso", align: "right" }, { label: "Saldo vencido", align: "right" }, { label: "Moratorio", align: "right" }],
      rows: rows.map((r) => {
        const c = s.credits.find((x) => x.id === r.creditId)!;
        return { tone: "bad" as const, cells: [c.key, name(c.id), r.concept, fdate(r.dueDate), diffDays(CUTOFF, r.dueDate), money(balanceOf(r)), money(lateOf(r))], csv: [c.key, name(c.id), r.concept, r.dueDate, diffDays(CUTOFF, r.dueDate), p(balanceOf(r)), p(lateOf(r))] };
      }),
      totalLabel: "Saldo vencido",
      total: money(rows.reduce((a, r) => a + balanceOf(r), 0)),
      count: rows.length,
    };
  }
  if (slug === "cobros") {
    const list = s.collections.filter((c) => matchContext(f.ctx, c.method) && inRange(c.paidAt)).sort((a, b) => a.paidAt.localeCompare(b.paidAt));
    return {
      headers: [{ label: "Folio" }, { label: "Fecha" }, { label: "Crédito" }, { label: "Cliente" }, { label: "Forma" }, { label: "Moratorio", align: "right" }, { label: "Importe", align: "right" }],
      rows: list.map((c) => {
        const cr = s.credits.find((x) => x.id === c.creditId)!;
        return { month: c.paidAt.slice(0, 7), cells: [c.folio, fdate(c.paidAt), cr.key, name(cr.id), c.method === "efectivo" ? "Efectivo" : "Transferencia", money(collectionToLate(c)), money(collectionTotal(c))], csv: [c.folio, c.paidAt, cr.key, name(cr.id), c.method, p(collectionToLate(c)), p(collectionTotal(c))] };
      }),
      totalLabel: "Importe cobrado",
      total: money(list.reduce((a, c) => a + collectionTotal(c), 0)),
      count: list.length,
    };
  }
  if (slug === "vencimientos") {
    const rows = s.installments.filter((r) => balanceOf(r) > 0 && inRange(r.dueDate) && matchContext(f.ctx, s.credits.find((c) => c.id === r.creditId)!.channel)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return {
      headers: [{ label: "Vencimiento" }, { label: "Crédito" }, { label: "Cliente" }, { label: "Concepto" }, { label: "Importe pendiente", align: "right" }, { label: "Estatus" }],
      rows: rows.map((r) => {
        const c = s.credits.find((x) => x.id === r.creditId)!;
        const st = installmentStatus(r);
        return { month: r.dueDate.slice(0, 7), tone: st === "Vencida" ? ("bad" as const) : undefined, cells: [fdate(r.dueDate), c.key, name(c.id), r.concept, money(balanceOf(r)), st], csv: [r.dueDate, c.key, name(c.id), r.concept, p(balanceOf(r)), st] };
      }),
      totalLabel: "Importe pendiente",
      total: money(rows.reduce((a, r) => a + balanceOf(r), 0)),
      count: rows.length,
    };
  }
  if (slug === "inversiones" || slug === "rendimientos") {
    const types = slug === "inversiones" ? ["Aportación"] : ["Rendimiento", "Retiro de capital"];
    const list = s.investmentMovements.filter((m) => types.includes(m.type) && matchContext(f.ctx, m.method) && inRange(m.paidAt)).sort((a, b) => a.paidAt.localeCompare(b.paidAt));
    return {
      headers: [{ label: "Folio" }, { label: "Fecha" }, { label: "Inversión" }, { label: "Inversionista" }, { label: "Concepto" }, { label: "Forma" }, { label: "Importe", align: "right" }],
      rows: list.map((m) => {
        const inv = s.investments.find((i) => i.id === m.investmentId)!;
        const iv = s.investors.find((x) => x.id === inv.investorId)!;
        return { month: m.paidAt.slice(0, 7), cells: [m.folio, fdate(m.paidAt), inv.key, iv.name, m.type, m.method === "efectivo" ? "Efectivo" : "Transferencia", money(m.amountCents)], csv: [m.folio, m.paidAt, inv.key, iv.name, m.type, m.method, p(m.amountCents)] };
      }),
      totalLabel: slug === "inversiones" ? "Capital recibido" : "Egresos a inversionistas",
      total: money(list.reduce((a, m) => a + m.amountCents, 0)),
      count: list.length,
    };
  }
  if (slug === "movimientos") {
    const list = unifiedMovements(s, f.ctx, f.from || "2000-01-01", f.to || CUTOFF).reverse();
    const ins = list.filter((m) => m.direction === "in").reduce((a, m) => a + m.amountCents, 0);
    const outs = list.filter((m) => m.direction === "out").reduce((a, m) => a + m.amountCents, 0);
    return {
      headers: [{ label: "Fecha" }, { label: "Tipo" }, { label: "Folio" }, { label: "Cliente / inversionista" }, { label: "Contexto" }, { label: "Entrada", align: "right" }, { label: "Salida", align: "right" }],
      rows: list.map((m) => ({ month: m.date.slice(0, 7), cells: [fdate(m.date), m.type, m.folio, m.party, m.channel === "efectivo" ? "Efectivo" : "Transferencia", m.direction === "in" ? money(m.amountCents) : "", m.direction === "out" ? money(m.amountCents) : ""], csv: [m.date, m.type, m.folio, m.party, m.channel, m.direction === "in" ? p(m.amountCents) : "", m.direction === "out" ? p(m.amountCents) : ""] })),
      totalLabel: "Entradas / salidas",
      total: `${money(ins)} / ${money(outs)}`,
      count: list.length,
    };
  }
  // corte
  const days = Array.from(new Set(s.cashMovements.map((c) => c.date))).filter(inRange).sort();
  return {
    headers: [{ label: "Fecha" }, { label: "Saldo inicial", align: "right" }, { label: "Entradas", align: "right" }, { label: "Salidas", align: "right" }, { label: "Saldo esperado", align: "right" }, { label: "Corte" }],
    rows: days.map((d) => {
      const x = dayCashSummary(s, d);
      const cut = s.cashCuts.find((c) => c.date === d);
      return { month: d.slice(0, 7), cells: [fdate(d), money(x.opening), money(x.inC), money(x.outC), money(x.expected), cut ? cut.status : "Abierto"], csv: [d, p(x.opening), p(x.inC), p(x.outC), p(x.expected), cut ? cut.status : "Abierto"] };
    }),
    totalLabel: "Días con movimientos",
    total: String(days.length),
    count: days.length,
  };
}

export { summarizeInvestment };

export interface InterestMatrixRow {
  creditId: string;
  key: string;
  client: string;
  cells: ({ amount: number; due: string; state: "pagado" | "vencido" | "pendiente" } | null)[];
  pending: number;
}

/** Intereses programados por mes del año indicado (pagados, vencidos y pendientes). */
export function interestMatrix(s: DemoState, year: string, ctx: ContextFilter): InterestMatrixRow[] {
  const out: InterestMatrixRow[] = [];
  for (const c of s.credits) {
    if (!matchContext(ctx, c.channel)) continue;
    const rows = s.installments.filter((r) => r.creditId === c.id && r.kind === "interes" && r.dueDate.startsWith(year));
    if (!rows.length) continue;
    const cells: InterestMatrixRow["cells"] = Array(12).fill(null);
    let pending = 0;
    for (const r of rows) {
      const m = Number(r.dueDate.slice(5, 7)) - 1;
      const bal = balanceOf(r);
      const state = bal <= 0 ? "pagado" : r.dueDate < CUTOFF ? "vencido" : "pendiente";
      if (state !== "pagado") pending += bal;
      cells[m] = { amount: r.originalCents, due: r.dueDate, state };
    }
    out.push({ creditId: c.id, key: c.key, client: s.clients.find((x) => x.id === c.clientId)!.name, cells, pending });
  }
  return out;
}
