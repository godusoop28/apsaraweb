import { CUTOFF, diffDays, fdate, money, monthLabel, pct, rateLabel } from "@/lib/format";
import { financialMovements } from "@/lib/movements";
import { MODE_SHORT } from "@/lib/schedule";
import { balanceOf, collectionBreakdown, collectionTotal, dayCashSummary, installmentStatus, investmentSchedule, isVoid, lateOf, matchContext, scopeState, summarizeAll, summarizeInvestment } from "@/lib/selectors";
import type { CompanyId, ContextFilter, DemoState } from "@/lib/types";

export type ReportArea = "Créditos" | "Inversiones" | "Tesorería" | "Gerenciales";

export interface ReportDef {
  slug: string;
  area: ReportArea;
  title: string;
  desc: string;
  sums: string;
  usesDates: boolean;
  usesStatus?: string[];
  needsCash?: boolean;
}

export const REPORTS: ReportDef[] = [
  // Créditos
  { slug: "cartera", area: "Créditos", title: "Cartera general", desc: "Todos los créditos con monto, saldo de capital, vencido y estatus.", sums: "Suma: saldo de capital", usesDates: true, usesStatus: ["Activo", "En mora", "Liquidado"] },
  { slug: "cartera-vigente", area: "Créditos", title: "Cartera vigente", desc: "Créditos activos y en mora con su participación sobre la cartera vigente.", sums: "Suma: saldo de capital vigente", usesDates: false },
  { slug: "vencidos", area: "Créditos", title: "Saldos vencidos", desc: "Partidas vencidas con días de atraso y moratorios.", sums: "Suma: saldo vencido", usesDates: false },
  { slug: "liquidados", area: "Créditos", title: "Créditos liquidados", desc: "Créditos sin saldo pendiente.", sums: "Suma: monto original", usesDates: true },
  { slug: "cobros", area: "Créditos", title: "Cobros por periodo", desc: "Cobros con desglose de capital, interés, moratorio y otros.", sums: "Suma: total cobrado (sin revertidos)", usesDates: true },
  { slug: "capital-recuperado", area: "Créditos", title: "Capital recuperado", desc: "Capital aplicado en cobros, por mes y crédito.", sums: "Suma: capital recuperado", usesDates: true },
  { slug: "intereses", area: "Créditos", title: "Intereses pendientes de cobro (matriz)", desc: "Matriz clientes × meses con importe y vencimiento, como en el sistema actual.", sums: "Suma: intereses pendientes del año", usesDates: false },
  { slug: "moratorios", area: "Créditos", title: "Moratorios pendientes", desc: "Moratorios ilustrativos pendientes por crédito.", sums: "Suma: moratorios pendientes", usesDates: false },
  { slug: "vencimientos", area: "Créditos", title: "Vencimientos", desc: "Partidas por cobrar en el rango con estatus.", sums: "Suma: importe pendiente", usesDates: true },
  { slug: "garantias", area: "Créditos", title: "Garantías", desc: "Garantías por expediente con valor y relación ilustrativa con el saldo.", sums: "Suma: valor de garantías", usesDates: false },
  // Inversiones
  { slug: "inversiones", area: "Inversiones", title: "Inversiones recibidas por mes", desc: "Aportaciones de inversionistas agrupadas por mes.", sums: "Suma: capital recibido", usesDates: true },
  { slug: "capital-inversiones", area: "Inversiones", title: "Capital vigente", desc: "Capital vigente por inversión.", sums: "Suma: capital vigente", usesDates: false },
  { slug: "rendimientos", area: "Inversiones", title: "Rendimientos pagados", desc: "Pagos de rendimiento con bruto, retención y neto.", sums: "Suma: importe neto pagado", usesDates: true },
  { slug: "rendimientos-pendientes", area: "Inversiones", title: "Rendimientos pendientes", desc: "Periodos vencidos o próximos sin pago (ilustrativo).", sums: "Suma: rendimiento pendiente", usesDates: false },
  { slug: "retiros", area: "Inversiones", title: "Retiros", desc: "Retiros parciales y totales de capital.", sums: "Suma: capital retirado", usesDates: true },
  { slug: "vencimientos-inversiones", area: "Inversiones", title: "Próximos vencimientos", desc: "Inversiones con vencimiento en los próximos 180 días.", sums: "Suma: capital por vencer", usesDates: false },
  // Tesorería
  { slug: "movimientos-cuenta", area: "Tesorería", title: "Movimientos por cuenta", desc: "Entradas y salidas agrupadas por cuenta (incluye caja física).", sums: "Neto por cuenta", usesDates: true },
  { slug: "movimientos-concepto", area: "Tesorería", title: "Movimientos por concepto", desc: "Entradas y salidas agrupadas por tipo de movimiento.", sums: "Neto por concepto", usesDates: true },
  { slug: "movimientos", area: "Tesorería", title: "Entradas y salidas", desc: "Libro de movimientos financieros del periodo.", sums: "Entradas y salidas por separado", usesDates: true },
  { slug: "corte", area: "Tesorería", title: "Cortes diarios", desc: "Saldo inicial, entradas, salidas, esperado, contado y diferencia por día.", sums: "Sin suma acumulada (saldos diarios)", usesDates: true, needsCash: true },
  { slug: "historico-caja", area: "Tesorería", title: "Histórico de caja", desc: "Movimientos de caja física con saldo posterior.", sums: "Entradas y salidas de caja", usesDates: true, needsCash: true },
  // Gerenciales
  { slug: "comparativo", area: "Gerenciales", title: "Comparativo entre empresas", desc: "Indicadores de APSARA y ASHIR lado a lado (siempre ambas, sólo consulta).", sums: "Totales diferenciados por empresa", usesDates: true },
  { slug: "indicadores-cartera", area: "Gerenciales", title: "Indicadores de cartera", desc: "Cartera por modalidad: créditos, saldo, vencido e índice de morosidad.", sums: "Totales por modalidad", usesDates: false },
  { slug: "indicadores-cobranza", area: "Gerenciales", title: "Indicadores de cobranza", desc: "Cobranza mensual: cobros, capital, interés y moratorio.", sums: "Totales por mes", usesDates: true },
  { slug: "resumen-inversiones", area: "Gerenciales", title: "Resumen de inversiones", desc: "Inversiones por tipo: capital, rendimientos pagados y retiros.", sums: "Totales por tipo", usesDates: false },
];

export interface ReportResult {
  headers: { label: string; align?: "right" }[];
  rows: { cells: (string | number)[]; csv: (string | number)[]; month?: string; tone?: "bad" }[];
  foot?: (string | number)[];
  totalLabel: string;
  total: string;
  count: number;
}

const p = (c: number) => (c / 100).toFixed(2);
const R = "right" as const;

export function runReport(s: DemoState, slug: string, f: { from: string; to: string; ctx: ContextFilter; status: string; full?: DemoState }): ReportResult {
  const inRange = (d: string) => (!f.from || d >= f.from) && (!f.to || d <= f.to);
  const credit = (id: string) => s.credits.find((x) => x.id === id)!;
  const name = (creditId: string) => s.clients.find((x) => x.id === credit(creditId).clientId)!.name;
  const sums = summarizeAll(s).filter((x) => matchContext(f.ctx, x.credit.channel));
  const emp = (cid: CompanyId) => cid.toUpperCase();

  if (slug === "cartera" || slug === "cartera-vigente" || slug === "liquidados") {
    const list = sums.filter((x) => (slug === "cartera" ? inRange(x.credit.startDate) && (!f.status || x.status === f.status) : slug === "liquidados" ? x.status === "Liquidado" && inRange(x.credit.startDate) : x.status !== "Liquidado"));
    const bal = list.reduce((a, x) => a + x.capitalBalance, 0);
    const prin = list.reduce((a, x) => a + x.credit.principalCents, 0);
    const venc = list.reduce((a, x) => a + x.overdue, 0);
    return {
      headers: [{ label: "Empresa" }, { label: "Clave" }, { label: "Cliente" }, { label: "Modalidad" }, { label: "Inicio" }, { label: "Monto", align: R }, { label: "Tasa" }, { label: "Saldo de capital", align: R }, { label: "Saldo vencido", align: R }, { label: slug === "cartera-vigente" ? "% s/ vigente" : "Estatus" }],
      rows: list.map((x) => {
        const last = slug === "cartera-vigente" ? (bal ? pct((x.capitalBalance / bal) * 100) : "—") : x.status;
        return { month: x.credit.startDate.slice(0, 7), tone: x.status === "En mora" ? "bad" : undefined, cells: [emp(x.credit.companyId), x.credit.key, name(x.credit.id), MODE_SHORT[x.credit.mode], fdate(x.credit.startDate), money(x.credit.principalCents), rateLabel(x.credit.rate), money(x.capitalBalance), money(x.overdue), last], csv: [emp(x.credit.companyId), x.credit.key, name(x.credit.id), MODE_SHORT[x.credit.mode], x.credit.startDate, p(x.credit.principalCents), rateLabel(x.credit.rate), p(x.capitalBalance), p(x.overdue), last] };
      }),
      foot: ["Totales", "", `${list.length} créditos`, "", "", money(prin), "", money(bal), money(venc), slug === "cartera-vigente" ? "100.0%" : ""],
      totalLabel: slug === "liquidados" ? "Monto original" : "Saldo de capital",
      total: money(slug === "liquidados" ? prin : bal),
      count: list.length,
    };
  }
  if (slug === "vencidos") {
    const rows = s.installments.filter((r) => r.dueDate < CUTOFF && balanceOf(r) > 0 && matchContext(f.ctx, credit(r.creditId).channel));
    return {
      headers: [{ label: "Empresa" }, { label: "Crédito" }, { label: "Cliente" }, { label: "Concepto" }, { label: "Vencimiento" }, { label: "Días de atraso", align: R }, { label: "Saldo vencido", align: R }, { label: "Moratorio", align: R }],
      rows: rows.map((r) => {
        const c = credit(r.creditId);
        return { tone: "bad" as const, cells: [emp(c.companyId), c.key, name(c.id), r.concept, fdate(r.dueDate), diffDays(CUTOFF, r.dueDate), money(balanceOf(r)), money(lateOf(r))], csv: [emp(c.companyId), c.key, name(c.id), r.concept, r.dueDate, diffDays(CUTOFF, r.dueDate), p(balanceOf(r)), p(lateOf(r))] };
      }),
      foot: ["Totales", "", "", `${rows.length} partidas`, "", "", money(rows.reduce((a, r) => a + balanceOf(r), 0)), money(rows.reduce((a, r) => a + lateOf(r), 0))],
      totalLabel: "Saldo vencido",
      total: money(rows.reduce((a, r) => a + balanceOf(r), 0)),
      count: rows.length,
    };
  }
  if (slug === "cobros" || slug === "capital-recuperado") {
    const list = s.collections.filter((c) => !isVoid(c.status) && matchContext(f.ctx, c.method) && inRange(c.paidAt)).sort((a, b) => a.paidAt.localeCompare(b.paidAt));
    const bs = list.map((c) => ({ c, b: collectionBreakdown(c, s.installments) }));
    const tot = bs.reduce((a, { b }) => ({ cap: a.cap + b.capital, int: a.int + b.interes, mor: a.mor + b.moratorio, otr: a.otr + b.otros, iva: a.iva + b.iva, t: a.t + b.total }), { cap: 0, int: 0, mor: 0, otr: 0, iva: 0, t: 0 });
    if (slug === "capital-recuperado") {
      const withCap = bs.filter(({ b }) => b.capital > 0);
      return {
        headers: [{ label: "Empresa" }, { label: "Folio" }, { label: "Fecha" }, { label: "Crédito" }, { label: "Cliente" }, { label: "Capital recuperado", align: R }],
        rows: withCap.map(({ c, b }) => ({ month: c.paidAt.slice(0, 7), cells: [emp(c.companyId), c.folio, fdate(c.paidAt), credit(c.creditId).key, name(c.creditId), money(b.capital)], csv: [emp(c.companyId), c.folio, c.paidAt, credit(c.creditId).key, name(c.creditId), p(b.capital)] })),
        foot: ["Total", `${withCap.length} cobros`, "", "", "", money(tot.cap)],
        totalLabel: "Capital recuperado",
        total: money(tot.cap),
        count: withCap.length,
      };
    }
    return {
      headers: [{ label: "Empresa" }, { label: "Folio" }, { label: "Fecha" }, { label: "Crédito" }, { label: "Cliente" }, { label: "Forma" }, { label: "Capital", align: R }, { label: "Interés", align: R }, { label: "Moratorio", align: R }, { label: "Otros", align: R }, { label: "IVA", align: R }, { label: "Total", align: R }],
      rows: bs.map(({ c, b }) => ({ month: c.paidAt.slice(0, 7), cells: [emp(c.companyId), c.folio, fdate(c.paidAt), credit(c.creditId).key, name(c.creditId), c.method === "efectivo" ? "Efectivo" : "Transferencia", money(b.capital), money(b.interes), money(b.moratorio), money(b.otros), money(b.iva), money(b.total)], csv: [emp(c.companyId), c.folio, c.paidAt, credit(c.creditId).key, name(c.creditId), c.method, p(b.capital), p(b.interes), p(b.moratorio), p(b.otros), p(b.iva), p(b.total)] })),
      foot: ["Totales", `${list.length} cobros`, "", "", "", "", money(tot.cap), money(tot.int), money(tot.mor), money(tot.otr), money(tot.iva), money(tot.t)],
      totalLabel: "Total cobrado",
      total: money(tot.t),
      count: list.length,
    };
  }
  if (slug === "moratorios") {
    const list = sums.filter((x) => x.lateFee > 0);
    return {
      headers: [{ label: "Empresa" }, { label: "Crédito" }, { label: "Cliente" }, { label: "Tasa moratoria" }, { label: "Días de atraso", align: R }, { label: "Moratorios pendientes", align: R }],
      rows: list.map((x) => ({ tone: "bad" as const, cells: [emp(x.credit.companyId), x.credit.key, name(x.credit.id), rateLabel(x.credit.lateRate), x.overdueDays, money(x.lateFee)], csv: [emp(x.credit.companyId), x.credit.key, name(x.credit.id), rateLabel(x.credit.lateRate), x.overdueDays, p(x.lateFee)] })),
      foot: ["Total", `${list.length} créditos`, "", "", "", money(list.reduce((a, x) => a + x.lateFee, 0))],
      totalLabel: "Moratorios (ilustrativos)",
      total: money(list.reduce((a, x) => a + x.lateFee, 0)),
      count: list.length,
    };
  }
  if (slug === "vencimientos") {
    const rows = s.installments.filter((r) => balanceOf(r) > 0 && inRange(r.dueDate) && matchContext(f.ctx, credit(r.creditId).channel)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return {
      headers: [{ label: "Vencimiento" }, { label: "Empresa" }, { label: "Crédito" }, { label: "Cliente" }, { label: "Concepto" }, { label: "Importe pendiente", align: R }, { label: "Estatus" }],
      rows: rows.map((r) => {
        const c = credit(r.creditId);
        const st = installmentStatus(r);
        return { month: r.dueDate.slice(0, 7), tone: st === "Vencida" ? ("bad" as const) : undefined, cells: [fdate(r.dueDate), emp(c.companyId), c.key, name(c.id), r.concept, money(balanceOf(r)), st], csv: [r.dueDate, emp(c.companyId), c.key, name(c.id), r.concept, p(balanceOf(r)), st] };
      }),
      foot: ["Total", "", "", "", `${rows.length} partidas`, money(rows.reduce((a, r) => a + balanceOf(r), 0)), ""],
      totalLabel: "Importe pendiente",
      total: money(rows.reduce((a, r) => a + balanceOf(r), 0)),
      count: rows.length,
    };
  }
  if (slug === "garantias") {
    const list = s.guarantees;
    return {
      headers: [{ label: "Empresa" }, { label: "Clave" }, { label: "Tipo" }, { label: "Descripción" }, { label: "Expediente" }, { label: "Valor", align: R }, { label: "Saldo de capital", align: R }, { label: "Relación (ilustr.)", align: R }, { label: "Estado" }],
      rows: list.map((g) => {
        const sm = sums.find((x) => x.credit.id === g.creditId);
        const bal = sm?.capitalBalance ?? 0;
        return { cells: [emp(g.companyId), g.key, g.type, g.description, credit(g.creditId).key, money(g.valueCents), money(bal), bal ? `${(g.valueCents / bal).toFixed(2)}×` : "—", g.status], csv: [emp(g.companyId), g.key, g.type, g.description, credit(g.creditId).key, p(g.valueCents), p(bal), bal ? (g.valueCents / bal).toFixed(2) : "", g.status] };
      }),
      foot: ["Total", `${list.length} garantías`, "", "", "", money(list.reduce((a, g) => a + g.valueCents, 0)), "", "", ""],
      totalLabel: "Valor de garantías",
      total: money(list.reduce((a, g) => a + g.valueCents, 0)),
      count: list.length,
    };
  }
  const invName = (invId: string) => {
    const inv = s.investments.find((i) => i.id === invId)!;
    return { inv, iv: s.investors.find((x) => x.id === inv.investorId)! };
  };
  if (slug === "inversiones" || slug === "rendimientos" || slug === "retiros") {
    const types = slug === "inversiones" ? ["Aportación"] : slug === "rendimientos" ? ["Rendimiento"] : ["Retiro de capital", "Retiro total"];
    const list = s.investmentMovements.filter((m) => types.includes(m.type) && !isVoid(m.status) && matchContext(f.ctx, m.method) && inRange(m.paidAt)).sort((a, b) => a.paidAt.localeCompare(b.paidAt));
    const fiscal = slug === "rendimientos";
    const tot = list.reduce((a, m) => ({ g: a.g + (m.grossCents ?? m.amountCents), w: a.w + (m.withholdingCents ?? 0), n: a.n + m.amountCents }), { g: 0, w: 0, n: 0 });
    return {
      headers: [{ label: "Empresa" }, { label: "Folio" }, { label: "Fecha" }, { label: "Inversión" }, { label: "Inversionista" }, { label: "Concepto" }, { label: "Forma" }, ...(fiscal ? [{ label: "Bruto", align: R }, { label: "Retención", align: R }] : []), { label: fiscal ? "Neto" : "Importe", align: R }],
      rows: list.map((m) => {
        const { inv, iv } = invName(m.investmentId);
        const fx = fiscal ? [money(m.grossCents ?? m.amountCents), money(m.withholdingCents ?? 0)] : [];
        const fxc = fiscal ? [p(m.grossCents ?? m.amountCents), p(m.withholdingCents ?? 0)] : [];
        return { month: m.paidAt.slice(0, 7), cells: [emp(m.companyId), m.folio, fdate(m.paidAt), inv.key, iv.name, m.type, m.method === "efectivo" ? "Efectivo" : "Transferencia", ...fx, money(m.amountCents)], csv: [emp(m.companyId), m.folio, m.paidAt, inv.key, iv.name, m.type, m.method, ...fxc, p(m.amountCents)] };
      }),
      foot: ["Totales", `${list.length} movs.`, "", "", "", "", "", ...(fiscal ? [money(tot.g), money(tot.w)] : []), money(tot.n)],
      totalLabel: slug === "inversiones" ? "Capital recibido" : slug === "retiros" ? "Capital retirado" : "Neto pagado",
      total: money(tot.n),
      count: list.length,
    };
  }
  if (slug === "capital-inversiones" || slug === "vencimientos-inversiones") {
    let list = s.investments.filter((i) => matchContext(f.ctx, i.channel)).map((i) => summarizeInvestment(i, s.investmentMovements)).filter((x) => x.capital > 0);
    if (slug === "vencimientos-inversiones") list = list.filter((x) => diffDays(x.investment.dueDate, CUTOFF) <= 180).sort((a, b) => a.investment.dueDate.localeCompare(b.investment.dueDate));
    return {
      headers: [{ label: "Empresa" }, { label: "Inversión" }, { label: "Inversionista" }, { label: "Tipo" }, { label: "Apertura" }, { label: "Vencimiento" }, { label: "Tasa" }, { label: "Capital vigente", align: R }, { label: "Estado" }],
      rows: list.map((x) => {
        const iv = s.investors.find((v) => v.id === x.investment.investorId)!;
        return { tone: x.status === "Vencida" ? ("bad" as const) : undefined, cells: [emp(x.investment.companyId), x.investment.key, iv.name, x.investment.investmentType, fdate(x.investment.startDate), fdate(x.investment.dueDate), rateLabel(x.investment.rate), money(x.capital), x.status], csv: [emp(x.investment.companyId), x.investment.key, iv.name, x.investment.investmentType, x.investment.startDate, x.investment.dueDate, rateLabel(x.investment.rate), p(x.capital), x.status] };
      }),
      foot: ["Total", `${list.length} inversiones`, "", "", "", "", "", money(list.reduce((a, x) => a + x.capital, 0)), ""],
      totalLabel: slug === "vencimientos-inversiones" ? "Capital por vencer" : "Capital vigente",
      total: money(list.reduce((a, x) => a + x.capital, 0)),
      count: list.length,
    };
  }
  if (slug === "rendimientos-pendientes") {
    const rows: ReportResult["rows"] = [];
    let total = 0;
    for (const inv of s.investments.filter((i) => matchContext(f.ctx, i.channel))) {
      const iv = s.investors.find((v) => v.id === inv.investorId)!;
      for (const r of investmentSchedule(inv, s.investmentMovements).filter((r) => !r.paid && (r.status === "Vencida" || r.status === "Próxima"))) {
        total += r.amount;
        rows.push({ tone: r.status === "Vencida" ? "bad" : undefined, cells: [emp(inv.companyId), inv.key, iv.name, fdate(r.date), r.status, money(r.amount)], csv: [emp(inv.companyId), inv.key, iv.name, r.date, r.status, p(r.amount)] });
      }
    }
    return { headers: [{ label: "Empresa" }, { label: "Inversión" }, { label: "Inversionista" }, { label: "Vencimiento" }, { label: "Estatus" }, { label: "Rendimiento (ilustr.)", align: R }], rows, foot: ["Total", `${rows.length} periodos`, "", "", "", money(total)], totalLabel: "Rendimiento pendiente", total: money(total), count: rows.length };
  }
  const movs = () => financialMovements(s).filter((m) => matchContext(f.ctx, m.method) && inRange(m.date));
  const accLabel = (id?: string) => (!id ? "—" : id.startsWith("caja-") ? `Caja física ${id.slice(5).toUpperCase()}` : (() => { const a = s.accounts.find((x) => x.id === id); return a ? `${a.alias} ${a.masked}` : id; })());
  if (slug === "movimientos-cuenta" || slug === "movimientos-concepto") {
    const list = movs();
    const keyOf = (m: (typeof list)[number]) => (slug === "movimientos-cuenta" ? `${emp(m.companyId)} · ${accLabel(m.accountId)}` : `${emp(m.companyId)} · ${m.type}`);
    const g = new Map<string, { n: number; i: number; o: number }>();
    for (const m of list) {
      const k = keyOf(m);
      const cur = g.get(k) ?? { n: 0, i: 0, o: 0 };
      g.set(k, { n: cur.n + 1, i: cur.i + m.inCents, o: cur.o + m.outCents });
    }
    const entries = Array.from(g.entries()).sort();
    const ti = entries.reduce((a, [, v]) => a + v.i, 0);
    const to = entries.reduce((a, [, v]) => a + v.o, 0);
    return {
      headers: [{ label: slug === "movimientos-cuenta" ? "Empresa · cuenta" : "Empresa · concepto" }, { label: "Movimientos", align: R }, { label: "Entradas", align: R }, { label: "Salidas", align: R }, { label: "Neto", align: R }],
      rows: entries.map(([k, v]) => ({ cells: [k, v.n, money(v.i), money(v.o), money(v.i - v.o)], csv: [k, v.n, p(v.i), p(v.o), p(v.i - v.o)] })),
      foot: ["Totales", list.length, money(ti), money(to), money(ti - to)],
      totalLabel: "Neto del periodo",
      total: money(ti - to),
      count: entries.length,
    };
  }
  if (slug === "movimientos") {
    const list = movs().reverse();
    const ins = list.reduce((a, m) => a + m.inCents, 0);
    const outs = list.reduce((a, m) => a + m.outCents, 0);
    return {
      headers: [{ label: "Fecha" }, { label: "Empresa" }, { label: "Folio" }, { label: "Tipo" }, { label: "Contraparte" }, { label: "Cuenta" }, { label: "Entrada", align: R }, { label: "Salida", align: R }],
      rows: list.map((m) => ({ month: m.date.slice(0, 7), cells: [fdate(m.date), emp(m.companyId), m.folio, m.type, m.party, accLabel(m.accountId), m.inCents ? money(m.inCents) : "", m.outCents ? money(m.outCents) : ""], csv: [m.date, emp(m.companyId), m.folio, m.type, m.party, accLabel(m.accountId), m.inCents ? p(m.inCents) : "", m.outCents ? p(m.outCents) : ""] })),
      foot: ["Totales", "", `${list.length} movs.`, "", "", "", money(ins), money(outs)],
      totalLabel: "Entradas / salidas",
      total: `${money(ins)} / ${money(outs)}`,
      count: list.length,
    };
  }
  if (slug === "corte" || slug === "historico-caja") {
    const cashCos = s.companies.filter((c) => c.cashEnabled && s.cashMovements.some((m) => m.companyId === c.id)).map((c) => c.id);
    if (slug === "historico-caja") {
      const rows: ReportResult["rows"] = [];
      let ti = 0,
        to = 0;
      for (const cid of cashCos) {
        const cs = scopeState(f.full ?? s, cid);
        let bal = cs.cashOpeningCents;
        for (const m of [...cs.cashMovements].sort((a, b) => (a.date + a.time + a.folio).localeCompare(b.date + b.time + b.folio))) {
          bal += m.direction === "entrada" ? m.amountCents : -m.amountCents;
          if (!inRange(m.date)) continue;
          if (m.direction === "entrada") ti += m.amountCents;
          else to += m.amountCents;
          rows.push({ month: m.date.slice(0, 7), cells: [emp(cid), m.folio, fdate(m.date), m.time, m.origin, m.concept, m.direction === "entrada" ? money(m.amountCents) : "", m.direction === "salida" ? money(m.amountCents) : "", money(bal)], csv: [emp(cid), m.folio, m.date, m.time, m.origin, m.concept, m.direction === "entrada" ? p(m.amountCents) : "", m.direction === "salida" ? p(m.amountCents) : "", p(bal)] });
        }
      }
      return { headers: [{ label: "Empresa" }, { label: "Folio" }, { label: "Fecha" }, { label: "Hora" }, { label: "Origen" }, { label: "Concepto" }, { label: "Entrada", align: R }, { label: "Salida", align: R }, { label: "Saldo posterior", align: R }], rows, foot: ["Totales", `${rows.length} movs.`, "", "", "", "", money(ti), money(to), ""], totalLabel: "Entradas / salidas", total: `${money(ti)} / ${money(to)}`, count: rows.length };
    }
    const rows: ReportResult["rows"] = [];
    for (const cid of cashCos) {
      const cs = scopeState(f.full ?? s, cid);
      for (const d of Array.from(new Set(cs.cashMovements.map((c) => c.date))).filter(inRange).sort()) {
        const x = dayCashSummary(cs, d);
        const cut = cs.cashCuts.find((c) => c.date === d);
        const diff = cut ? cut.countedCents - x.expected : 0;
        rows.push({ month: d.slice(0, 7), tone: diff ? "bad" : undefined, cells: [emp(cid), fdate(d), money(x.opening), money(x.inC), money(x.outC), money(x.expected), cut ? money(cut.countedCents) : "—", cut ? money(diff) : "—", cut ? cut.status : "Abierto"], csv: [emp(cid), d, p(x.opening), p(x.inC), p(x.outC), p(x.expected), cut ? p(cut.countedCents) : "", cut ? p(diff) : "", cut ? cut.status : "Abierto"] });
      }
    }
    return { headers: [{ label: "Empresa" }, { label: "Fecha" }, { label: "Saldo inicial", align: R }, { label: "Entradas", align: R }, { label: "Salidas", align: R }, { label: "Saldo esperado", align: R }, { label: "Contado", align: R }, { label: "Diferencia", align: R }, { label: "Corte" }], rows, totalLabel: "Días con movimientos", total: String(rows.length), count: rows.length };
  }
  if (slug === "comparativo") {
    const full = f.full ?? s;
    const metric = (cid: CompanyId) => {
      const cs = scopeState(full, cid);
      const sm = summarizeAll(cs);
      const cols = cs.collections.filter((c) => !isVoid(c.status) && inRange(c.paidAt));
      const inv = cs.investments.map((i) => summarizeInvestment(i, cs.investmentMovements));
      return {
        creditos: sm.filter((x) => x.status !== "Liquidado").length,
        colocado: sm.reduce((a, x) => a + x.credit.principalCents, 0),
        capital: sm.reduce((a, x) => a + x.capitalBalance, 0),
        vencido: sm.reduce((a, x) => a + x.overdue, 0),
        intPend: sm.reduce((a, x) => a + x.interestPending, 0),
        mor: sm.reduce((a, x) => a + x.lateFee, 0),
        cobrado: cols.reduce((a, c) => a + collectionTotal(c), 0),
        invCap: inv.reduce((a, x) => a + x.capital, 0),
        rendPag: inv.reduce((a, x) => a + x.yieldsPaid, 0),
      };
    };
    const a = metric("apsara");
    const b = metric("ashir");
    const lines: [string, keyof typeof a, boolean][] = [
      ["Créditos vigentes", "creditos", false],
      ["Capital colocado (monto original)", "colocado", true],
      ["Saldo de capital", "capital", true],
      ["Saldo vencido", "vencido", true],
      ["Intereses pendientes", "intPend", true],
      ["Moratorios pendientes", "mor", true],
      ["Cobrado en el periodo", "cobrado", true],
      ["Capital vigente de inversiones", "invCap", true],
      ["Rendimientos pagados (bruto)", "rendPag", true],
    ];
    return {
      headers: [{ label: "Indicador" }, { label: "APSARA", align: R }, { label: "ASHIR", align: R }, { label: "Suma informativa", align: R }],
      rows: lines.map(([l, k, isMoney]) => ({ cells: [l, isMoney ? money(a[k]) : a[k], isMoney ? money(b[k]) : b[k], isMoney ? money(a[k] + b[k]) : a[k] + b[k]], csv: [l, isMoney ? p(a[k]) : a[k], isMoney ? p(b[k]) : b[k], isMoney ? p(a[k] + b[k]) : a[k] + b[k]] })),
      totalLabel: "Empresas comparadas",
      total: "2",
      count: lines.length,
    };
  }
  if (slug === "indicadores-cartera") {
    const modes = ["capital_total", "saldos_insolutos", "pago_fijo"] as const;
    const rows = modes.map((mo) => {
      const xs = sums.filter((x) => x.credit.mode === mo && x.status !== "Liquidado");
      const bal = xs.reduce((a, x) => a + x.capitalBalance, 0);
      const ven = xs.reduce((a, x) => a + x.overdue, 0);
      const mora = xs.filter((x) => x.status === "En mora").length;
      return { mo, n: xs.length, bal, ven, mora, idx: xs.length ? (mora / xs.length) * 100 : 0 };
    });
    return {
      headers: [{ label: "Modalidad" }, { label: "Créditos vigentes", align: R }, { label: "En mora", align: R }, { label: "Saldo de capital", align: R }, { label: "Saldo vencido", align: R }, { label: "Índice de morosidad (créditos)", align: R }],
      rows: rows.map((r) => ({ cells: [MODE_SHORT[r.mo], r.n, r.mora, money(r.bal), money(r.ven), pct(r.idx)], csv: [MODE_SHORT[r.mo], r.n, r.mora, p(r.bal), p(r.ven), r.idx.toFixed(2)] })),
      foot: ["Totales", rows.reduce((a, r) => a + r.n, 0), rows.reduce((a, r) => a + r.mora, 0), money(rows.reduce((a, r) => a + r.bal, 0)), money(rows.reduce((a, r) => a + r.ven, 0)), ""],
      totalLabel: "Saldo de capital vigente",
      total: money(rows.reduce((a, r) => a + r.bal, 0)),
      count: rows.length,
    };
  }
  if (slug === "indicadores-cobranza") {
    const list = s.collections.filter((c) => !isVoid(c.status) && matchContext(f.ctx, c.method) && inRange(c.paidAt));
    const g = new Map<string, { n: number; cap: number; int: number; mor: number; otr: number; t: number }>();
    for (const c of list) {
      const k = c.paidAt.slice(0, 7);
      const b = collectionBreakdown(c, s.installments);
      const cur = g.get(k) ?? { n: 0, cap: 0, int: 0, mor: 0, otr: 0, t: 0 };
      g.set(k, { n: cur.n + 1, cap: cur.cap + b.capital, int: cur.int + b.interes, mor: cur.mor + b.moratorio, otr: cur.otr + b.otros, t: cur.t + b.total });
    }
    const entries = Array.from(g.entries()).sort();
    const T = entries.reduce((a, [, v]) => ({ n: a.n + v.n, cap: a.cap + v.cap, int: a.int + v.int, mor: a.mor + v.mor, otr: a.otr + v.otr, t: a.t + v.t }), { n: 0, cap: 0, int: 0, mor: 0, otr: 0, t: 0 });
    return {
      headers: [{ label: "Mes" }, { label: "Cobros", align: R }, { label: "Capital", align: R }, { label: "Interés", align: R }, { label: "Moratorio", align: R }, { label: "Otros", align: R }, { label: "Total", align: R }],
      rows: entries.map(([k, v]) => ({ cells: [monthLabel(k), v.n, money(v.cap), money(v.int), money(v.mor), money(v.otr), money(v.t)], csv: [k, v.n, p(v.cap), p(v.int), p(v.mor), p(v.otr), p(v.t)] })),
      foot: ["Totales", T.n, money(T.cap), money(T.int), money(T.mor), money(T.otr), money(T.t)],
      totalLabel: "Total cobrado",
      total: money(T.t),
      count: entries.length,
    };
  }
  if (slug === "resumen-inversiones") {
    const list = s.investments.filter((i) => matchContext(f.ctx, i.channel)).map((i) => summarizeInvestment(i, s.investmentMovements));
    const g = new Map<string, { n: number; cap: number; y: number; w: number }>();
    for (const x of list) {
      const k = x.investment.investmentType;
      const cur = g.get(k) ?? { n: 0, cap: 0, y: 0, w: 0 };
      g.set(k, { n: cur.n + 1, cap: cur.cap + x.capital, y: cur.y + x.yieldsPaid, w: cur.w + x.withdrawn });
    }
    const entries = Array.from(g.entries()).sort();
    return {
      headers: [{ label: "Tipo de inversión" }, { label: "Inversiones", align: R }, { label: "Capital vigente", align: R }, { label: "Rendimientos pagados", align: R }, { label: "Retiros", align: R }],
      rows: entries.map(([k, v]) => ({ cells: [k, v.n, money(v.cap), money(v.y), money(v.w)], csv: [k, v.n, p(v.cap), p(v.y), p(v.w)] })),
      foot: ["Totales", entries.reduce((a, [, v]) => a + v.n, 0), money(entries.reduce((a, [, v]) => a + v.cap, 0)), money(entries.reduce((a, [, v]) => a + v.y, 0)), money(entries.reduce((a, [, v]) => a + v.w, 0))],
      totalLabel: "Capital vigente",
      total: money(entries.reduce((a, [, v]) => a + v.cap, 0)),
      count: entries.length,
    };
  }
  return { headers: [], rows: [], totalLabel: "", total: "", count: 0 };
}

export { summarizeInvestment };

export interface InterestMatrixRow {
  creditId: string;
  key: string;
  client: string;
  cells: ({ amount: number; due: string; state: "pagado" | "vencido" | "pendiente" } | null)[];
  pending: number;
}

/** Intereses ordinarios programados por mes del año indicado (pagados, vencidos y pendientes). */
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
