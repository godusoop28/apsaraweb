/**
 * Definición de los reportes A–K (§20). Todos usan las mismas reglas del dominio compartido
 * (lib/finance, lib/selectors) que las pantallas y la API: un reporte nunca recalcula por su cuenta.
 */
import { addMonths, CUTOFF, fdateShort, money, monthLong, rateLabel } from "@/lib/format";
import {
  agendaEvents,
  AGENDA_LABEL,
  clientFinancials,
  coverageStatus,
  creditDebt,
  creditStatement,
  expenseTotals,
  filterStatement,
  listExpenses,
  reconSummary,
  type AgendaEvent,
  type StatementFilter,
} from "@/lib/finance";
import { frequencyLabel, investmentSchedule, isVoid, summarizeCredit, summarizeInvestment, yieldPayments } from "@/lib/selectors";
import type { DemoState } from "@/lib/types";
import type { ReportDoc, ReportSection } from "./engine";
import type { ReportField, ReportMeta, ReportOptions } from "./report-modal";
import { MODE_LABEL } from "@/lib/schedule";

const rangeLabel = (from?: string, to?: string) => (from || to ? `${from ? fdateShort(from) : "inicio"} al ${to ? fdateShort(to) : "corte"}` : undefined);
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((a, x) => a + f(x), 0);
const base = (m: ReportMeta, title: string, extra: Partial<ReportDoc>): ReportDoc => ({ title, companyName: m.companyName, logoUrl: m.logoUrl, user: m.user, cutoff: m.cutoff, filters: [], sections: [], fileName: `${title} ${m.cutoff}`, ...extra });

/* ---------------- Filtros comunes (cliente, inversionista, tipo, empresa…) ---------------- */
const ALL = "todos";
const pick = (x: Record<string, string> | undefined, k: string) => (x?.[k] && x[k] !== ALL ? x[k] : "");
const byName = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label, "es");
const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));

export type ReportFilterKind = "client" | "investor" | "creditType" | "mode" | "channel" | "frequency" | "company" | "person";

/** Construye los filtros adicionales de un reporte con los registros visibles (empresa activa o consolidado). */
export function reportFilterFields(s: DemoState, kinds: ReportFilterKind[], consolidated = false): ReportField[] {
  const out: ReportField[] = [];
  const all = (label: string) => ({ value: ALL, label });
  for (const k of kinds) {
    if (k === "company" && consolidated) out.push({ key: "company", label: "Empresa", options: [all("Ambas"), { value: "apsara", label: "APSARA" }, { value: "ashir", label: "ASHIR" }] });
    if (k === "client") out.push({ key: "client", label: "Cliente", options: [all("Todos los clientes"), ...s.clients.filter((c) => s.credits.some((cr) => cr.clientId === c.id)).map((c) => ({ value: c.id, label: `${c.name} · ${c.key}` })).sort(byName)] });
    if (k === "investor") out.push({ key: "investor", label: "Inversionista", options: [all("Todos los inversionistas"), ...s.investors.filter((v) => s.investments.some((i) => i.investorId === v.id)).map((v) => ({ value: v.id, label: `${v.name} · ${v.key}` })).sort(byName)] });
    if (k === "person")
      out.push({
        key: "person",
        label: "Cliente o inversionista",
        options: [all("Todos"), ...s.clients.filter((c) => s.credits.some((cr) => cr.clientId === c.id)).map((c) => ({ value: `c:${c.id}`, label: `${c.name} · cliente` })), ...s.investors.filter((v) => s.investments.some((i) => i.investorId === v.id)).map((v) => ({ value: `i:${v.id}`, label: `${v.name} · inversionista` }))].sort((a, b) => (a.value === ALL ? -1 : b.value === ALL ? 1 : byName(a, b))),
      });
    if (k === "creditType") out.push({ key: "creditType", label: "Tipo de crédito", options: [all("Todos"), ...uniq(s.credits.map((c) => c.creditType)).map((v) => ({ value: v, label: v }))] });
    if (k === "mode") out.push({ key: "mode", label: "Modalidad", options: [all("Todas"), ...Object.entries(MODE_LABEL).map(([value, label]) => ({ value, label }))] });
    if (k === "channel") out.push({ key: "channel", label: "Forma de pago", options: [all("Todas"), { value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }] });
    if (k === "frequency") out.push({ key: "frequency", label: "Periodicidad", options: [all("Todas"), ...uniq(s.investments.map((i) => i.frequency)).map((v) => ({ value: v, label: v }))] });
  }
  return out;
}

/** Créditos que cumplen los filtros comunes (cliente, tipo, modalidad, forma de pago, empresa). */
function creditPasses(s: DemoState, x: Record<string, string> | undefined) {
  const client = pick(x, "client"), type = pick(x, "creditType"), mode = pick(x, "mode"), channel = pick(x, "channel"), company = pick(x, "company");
  const person = pick(x, "person");
  return (c: DemoState["credits"][number]) =>
    (!client || c.clientId === client) && (!type || c.creditType === type) && (!mode || c.mode === mode) && (!channel || c.channel === channel) && (!company || c.companyId === company) && (!person || person === `c:${c.clientId}`);
}
function investmentPasses(x: Record<string, string> | undefined) {
  const inv = pick(x, "investor"), freq = pick(x, "frequency"), channel = pick(x, "channel"), company = pick(x, "company"), person = pick(x, "person");
  return (i: DemoState["investments"][number]) => (!inv || i.investorId === inv) && (!freq || i.frequency === freq) && (!channel || i.channel === channel) && (!company || i.companyId === company) && (!person || person === `i:${i.investorId}`);
}
/** Filtra eventos de agenda por los filtros comunes de créditos e inversiones. */
function agendaPasses(s: DemoState, x: Record<string, string> | undefined) {
  const cr = new Set(s.credits.filter(creditPasses(s, x)).map((c) => c.id));
  const iv = new Set(s.investments.filter(investmentPasses(x)).map((i) => i.id));
  const onlyInv = !!(pick(x, "investor") || pick(x, "frequency") || pick(x, "person").startsWith("i:"));
  const onlyCr = !!(pick(x, "client") || pick(x, "creditType") || pick(x, "mode") || pick(x, "person").startsWith("c:"));
  return (e: AgendaEvent) => (e.type.startsWith("inversion") ? !onlyCr && iv.has(e.sourceId) : !onlyInv && cr.has(e.sourceId));
}
/** Leyendas de filtros para el encabezado del reporte. */
function filterLegend(s: DemoState, x: Record<string, string> | undefined): [string, string][] {
  const out: [string, string][] = [];
  const c = pick(x, "client"), i = pick(x, "investor"), p = pick(x, "person");
  if (pick(x, "company")) out.push(["Empresa", pick(x, "company").toUpperCase()]);
  if (c) out.push(["Cliente", s.clients.find((v) => v.id === c)?.name ?? c]);
  if (i) out.push(["Inversionista", s.investors.find((v) => v.id === i)?.name ?? i]);
  if (p) out.push([p.startsWith("c:") ? "Cliente" : "Inversionista", (p.startsWith("c:") ? s.clients.find((v) => v.id === p.slice(2))?.name : s.investors.find((v) => v.id === p.slice(2))?.name) ?? p]);
  if (pick(x, "creditType")) out.push(["Tipo de crédito", pick(x, "creditType")]);
  if (pick(x, "mode")) out.push(["Modalidad", MODE_LABEL[pick(x, "mode") as keyof typeof MODE_LABEL] ?? pick(x, "mode")]);
  if (pick(x, "channel")) out.push(["Forma de pago", pick(x, "channel")]);
  if (pick(x, "frequency")) out.push(["Periodicidad", pick(x, "frequency")]);
  return out;
}

/* ---------------- A. Estado de cuenta individual ---------------- */
export function reportStatement(s: DemoState, creditId: string, o: { from?: string; to?: string; type?: StatementFilter }, m: ReportMeta): ReportDoc {
  const cr = s.credits.find((c) => c.id === creditId)!;
  const cl = s.clients.find((c) => c.id === cr.clientId);
  const all = creditStatement(cr, s.installments, s.collections);
  const f = filterStatement(all, o);
  const debt = creditDebt(summarizeCredit(cr, s.installments));
  const rows = f.rows.map((r) => ({ fecha: r.date, tipo: r.kind, concepto: r.voided ? `${r.concept} (cancelado)` : r.concept, ref: r.reference, cargo: r.charge + r.chargeVat || null, pago: r.payment || null, capital: r.toCapital || null, interes: r.toInterest + r.toLate || null, gastos: r.toExpense || null, iva: r.toVat || null, saldo: r.totalBalance }));
  const opening = o.from ? [{ fecha: o.from, tipo: "Saldo inicial", concepto: "Saldo al inicio del periodo", ref: "", cargo: null, pago: null, capital: null, interes: null, gastos: null, iva: null, saldo: f.opening.total }] : [];
  return base(m, "Estado de cuenta", {
    subtitle: `${cr.key} · ${cl?.name ?? ""}`,
    period: rangeLabel(o.from, o.to),
    orientation: "landscape",
    filters: [["Movimientos", o.type && o.type !== "todos" ? o.type : "Todos"], ["Tasa", rateLabel(cr.rate)], ["Monto otorgado", money(cr.principalCents)]],
    kpis: [
      { label: "Capital pendiente", value: money(debt.capital) },
      { label: "Interés exigible", value: money(debt.interest) },
      { label: "Moratorios", value: money(debt.late) },
      { label: "Gastos pendientes", value: money(debt.expenses) },
      { label: "IVA pendiente", value: money(debt.vat) },
      { label: "Adeudo total", value: money(debt.total) },
    ],
    sections: [
      {
        title: "Movimientos en orden cronológico",
        columns: [
          { key: "fecha", label: "Fecha", type: "date", width: 0.9 },
          { key: "tipo", label: "Tipo", width: 1.1 },
          { key: "concepto", label: "Concepto", width: 2.6 },
          { key: "ref", label: "Referencia", width: 1 },
          { key: "cargo", label: "Cargo", type: "money" },
          { key: "pago", label: "Pago", type: "money" },
          { key: "capital", label: "A capital", type: "money" },
          { key: "interes", label: "A interés y morat.", type: "money" },
          { key: "gastos", label: "A gastos", type: "money" },
          { key: "iva", label: "IVA", type: "money", width: 0.8 },
          { key: "saldo", label: "Saldo", type: "money" },
        ],
        rows: [...opening, ...rows],
        totals: { concepto: "Totales del periodo", cargo: f.totals.charges, pago: f.totals.payments, capital: f.totals.toCapital, interes: f.totals.toInterest, gastos: f.totals.toExpense, iva: f.totals.toVat, saldo: f.closing.total },
        note: "Saldos calculados en orden cronológico ascendente (fecha efectiva; en la misma fecha: otorgamiento, cargos, pagos y reversas). Los intereses se cargan al vencer; los futuros no forman parte del adeudo.",
      },
    ],
    notes: [...(cr.scheduleReview?.status === "Pendiente de validar" ? ["Calendario generado por el sistema y PENDIENTE DE VALIDAR: los importes programados son una simulación y pueden diferir de las reglas de Access."] : []), "El moratorio estimado con la regla de Access no se incluye en el adeudo hasta validarse contra registros históricos.", ...(debt.lateEstimated ? [`Moratorio estimado (pendiente de validar): ${money(debt.lateEstimated)}.`] : [])],
    fileName: `Estado de cuenta ${cr.key} ${CUTOFF}`,
  });
}

/* ---------------- B. Resumen financiero consolidado del cliente ---------------- */
export function reportClientSummary(s: DemoState, clientId: string, onlyActive: boolean, m: ReportMeta, extra?: Record<string, string>): ReportDoc {
  const cl = s.clients.find((c) => c.id === clientId)!;
  const fin = clientFinancials(s, clientId);
  const passes = creditPasses(s, { ...extra, client: "" });
  const only = pick(extra, "credit");
  const list = fin.rows.filter((r) => (!onlyActive || (!r.summary.credit.closedStatus && r.summary.status !== "Liquidado")) && passes(r.summary.credit) && (!only || r.summary.credit.id === only));
  const t = list.reduce((a, r) => ({ cap: a.cap + r.debt.capital, int: a.int + r.debt.interest, late: a.late + r.debt.late, exp: a.exp + r.debt.expenses, vat: a.vat + r.debt.vat, tot: a.tot + r.debt.total }), { cap: 0, int: 0, late: 0, exp: 0, vat: 0, tot: 0 });
  return base(m, "Resumen financiero del cliente", {
    subtitle: `${cl.name} · ${cl.key}`,
    orientation: "landscape",
    filters: [["Créditos", only ? (list[0]?.summary.credit.key ?? only) : onlyActive ? "Sólo vigentes" : "Todos"], ...filterLegend(s, { ...extra, client: "" })],
    kpis: [
      { label: "Capital pendiente", value: money(t.cap) },
      { label: "Intereses pendientes", value: money(t.int) },
      { label: "Gastos pendientes", value: money(t.exp) },
      { label: "Moratorios", value: money(t.late) },
      { label: "Adeudo total", value: money(t.tot) },
      { label: "Créditos vigentes", value: String(fin.activeCount) },
    ],
    sections: [
      {
        title: "Créditos",
        columns: [
          { key: "clave", label: "Clave", width: 1 },
          { key: "fecha", label: "Fecha", type: "date", width: 0.9 },
          { key: "monto", label: "Monto", type: "money" },
          { key: "capital", label: "Saldo capital", type: "money" },
          { key: "interes", label: "Intereses", type: "money" },
          { key: "gastos", label: "Gastos", type: "money" },
          { key: "morat", label: "Moratorios", type: "money" },
          { key: "adeudo", label: "Adeudo", type: "money" },
          { key: "prox", label: "Próximo vencimiento", type: "date" },
          { key: "estado", label: "Estado", width: 0.9 },
        ],
        rows: list.map((r) => ({ clave: r.summary.credit.key, fecha: r.summary.credit.startDate, monto: r.summary.credit.principalCents, capital: r.debt.capital, interes: r.debt.interest, gastos: r.debt.expenses, morat: r.debt.late, adeudo: r.debt.total, prox: r.nextDue?.date ?? null, estado: r.status })),
        totals: { clave: "Total", monto: sum(list, (r) => r.summary.credit.principalCents), capital: t.cap, interes: t.int, gastos: t.exp, morat: t.late, adeudo: t.tot },
        note: "El adeudo suma capital, intereses exigibles, moratorios registrados, gastos pendientes e IVA; cada concepto se presenta por separado y no se duplica.",
      },
      {
        title: "Garantías",
        columns: [
          { key: "clave", label: "Clave" },
          { key: "tipo", label: "Tipo" },
          { key: "desc", label: "Descripción", width: 2.5 },
          { key: "valor", label: "Valor", type: "money" },
          { key: "seguro", label: "Vence seguro", type: "date" },
          { key: "gps", label: "Vence GPS", type: "date" },
        ],
        rows: fin.guarantees.filter((g) => list.some((r) => r.summary.credit.id === g.creditId)).map((g) => ({ clave: g.key, tipo: g.type, desc: g.description, valor: g.valueCents, seguro: g.insurance?.expiresAt ?? "Pendiente de captura", gps: g.gps?.expiresAt ?? "Pendiente de captura" })),
      },
    ],
    fileName: `Resumen financiero ${cl.key} ${CUTOFF}`,
  });
}

/* ---------------- C. Cartera de créditos ---------------- */
export const CARTERA_TYPES = [
  { value: "general", label: "Cartera general" },
  { value: "vigente", label: "Cartera vigente" },
  { value: "vencida", label: "Cartera vencida" },
  { value: "proximos", label: "Próximos vencimientos" },
  { value: "cliente", label: "Cartera por cliente" },
  { value: "saldos", label: "Saldos por crédito" },
  { value: "intereses", label: "Intereses pendientes" },
  { value: "gastos", label: "Gastos pendientes" },
  { value: "resumen-cliente", label: "Resumen financiero de un cliente" },
];

export function reportCartera(s: DemoState, o: ReportOptions, m: ReportMeta): ReportDoc {
  if (o.type === "gastos") return reportExpenses(s, o, m);
  if (o.type === "resumen-cliente") {
    const c = pick(o.extra, "client");
    return c ? reportClientSummary(s, c, false, m, o.extra) : base(m, "Resumen financiero del cliente", { notes: ["Selecciona un cliente en el filtro «Cliente» para generar su resumen con todos sus créditos."] });
  }
  if (o.type === "proximos") return reportMaturities(s, { ...o, from: o.from || CUTOFF, to: o.to || addMonths(CUTOFF, 1) }, m);
  const passes = creditPasses(s, o.extra);
  const clients = new Map(s.clients.map((c) => [c.id, c]));
  let list = s.credits.filter(passes).map((c) => {
    const sm = summarizeCredit(c, s.installments);
    return { sm, d: creditDebt(sm), client: clients.get(c.clientId)?.name ?? "—" };
  });
  if (o.from) list = list.filter((x) => x.sm.credit.startDate >= o.from);
  if (o.to) list = list.filter((x) => x.sm.credit.startDate <= o.to);
  if (o.type === "vigente") list = list.filter((x) => !x.sm.credit.closedStatus && x.sm.status !== "Liquidado");
  if (o.type === "vencida") list = list.filter((x) => x.sm.overdue > 0 && !x.sm.credit.closedStatus);
  if (o.type === "intereses") list = list.filter((x) => x.d.interest > 0 || x.d.interestFuture > 0);
  if (o.status && o.status !== "todos") list = list.filter((x) => (x.sm.credit.closedStatus ?? x.sm.status) === o.status);
  list.sort((a, b) => (o.type === "cliente" ? a.client.localeCompare(b.client, "es") : 0) || a.sm.credit.key.localeCompare(b.sm.credit.key, "es", { numeric: true }));
  const title = CARTERA_TYPES.find((t) => t.value === o.type)?.label ?? "Cartera";
  const detailed = o.detail === "detallado";
  let section: ReportSection;
  if (o.type === "cliente") {
    const by = new Map<string, typeof list>();
    for (const x of list) by.set(x.client, [...(by.get(x.client) ?? []), x]);
    section = {
      title: "Por cliente",
      columns: [
        { key: "cliente", label: "Cliente", width: 2.4 },
        { key: "creditos", label: "Créditos", type: "number", width: 0.7 },
        { key: "capital", label: "Saldo capital", type: "money" },
        { key: "interes", label: "Intereses exigibles", type: "money" },
        { key: "gastos", label: "Gastos", type: "money" },
        { key: "adeudo", label: "Adeudo total", type: "money" },
      ],
      rows: [...by.entries()].map(([cliente, xs]) => ({ cliente, creditos: xs.length, capital: sum(xs, (x) => x.d.capital), interes: sum(xs, (x) => x.d.interest), gastos: sum(xs, (x) => x.d.expenses), adeudo: sum(xs, (x) => x.d.total) })),
    };
  } else if (o.type === "intereses") {
    section = {
      columns: [
        { key: "clave", label: "Clave" },
        { key: "cliente", label: "Cliente", width: 2.2 },
        { key: "tasa", label: "Tasa" },
        { key: "exigible", label: "Interés exigible", type: "money" },
        { key: "futuro", label: "Interés programado", type: "money" },
        { key: "estimado", label: "Moratorio estimado*", type: "money" },
      ],
      rows: list.map((x) => ({ clave: x.sm.credit.key, cliente: x.client, tasa: rateLabel(x.sm.credit.rate), exigible: x.d.interest, futuro: x.d.interestFuture, estimado: x.d.lateEstimated })),
      note: "* Estimación con la regla de Access (saldo vencido × tasa moratoria tras 10 días). Pendiente de validar; no forma parte del adeudo.",
    };
  } else {
    section = {
      columns: [
        { key: "clave", label: "Clave", width: 0.9 },
        { key: "cliente", label: "Cliente", width: 2 },
        { key: "fecha", label: "Otorgado", type: "date", width: 0.85 },
        { key: "vence", label: "Vence", type: "date", width: 0.85 },
        { key: "monto", label: "Monto", type: "money" },
        { key: "capital", label: "Saldo capital", type: "money" },
        ...(detailed
          ? [
              { key: "interes", label: "Interés exigible", type: "money" as const },
              { key: "gastos", label: "Gastos", type: "money" as const },
              { key: "morat", label: "Moratorios", type: "money" as const },
            ]
          : []),
        { key: "vencido", label: "Vencido", type: "money" },
        { key: "adeudo", label: "Adeudo", type: "money" },
        { key: "estado", label: "Estado", width: 0.85 },
      ],
      rows: list.map((x) => ({ clave: x.sm.credit.key, cliente: x.client, fecha: x.sm.credit.startDate, vence: x.sm.credit.dueDate, monto: x.sm.credit.principalCents, capital: x.d.capital, interes: x.d.interest, gastos: x.d.expenses, morat: x.d.late, vencido: x.sm.overdue, adeudo: x.d.total, estado: x.sm.credit.closedStatus ?? x.sm.status })),
    };
  }
  section.totals = Object.fromEntries(section.columns.filter((c) => c.type === "money" || c.type === "number").map((c) => [c.key, sum(section.rows, (r) => Number(r[c.key]) || 0)]));
  section.totals[section.columns[0].key] = "Total";
  return base(m, title, {
    period: rangeLabel(o.from, o.to) ? `Otorgados del ${rangeLabel(o.from, o.to)}` : undefined,
    orientation: "landscape",
    filters: [["Estatus", o.status === "todos" ? "Todos" : o.status], ...filterLegend(s, o.extra), ["Detalle", detailed ? "Detallado" : "Resumen"]],
    kpis: [
      { label: "Créditos", value: list.length.toLocaleString("es-MX") },
      { label: "Saldo de capital", value: money(sum(list, (x) => x.d.capital)) },
      { label: "Intereses exigibles", value: money(sum(list, (x) => x.d.interest)) },
      { label: "Gastos pendientes", value: money(sum(list, (x) => x.d.expenses)) },
      { label: "Vencido", value: money(sum(list, (x) => x.sm.overdue)) },
      { label: "Adeudo total", value: money(sum(list, (x) => x.d.total)) },
    ],
    sections: [section],
  });
}

/* ---------------- D. Vencimientos de créditos / K. Agenda ---------------- */
function agendaSection(ev: AgendaEvent[], title?: string): ReportSection {
  return {
    title,
    columns: [
      { key: "fecha", label: "Vencimiento", type: "date", width: 0.9 },
      { key: "tipo", label: "Tipo", width: 1.5 },
      { key: "clave", label: "Clave", width: 0.9 },
      { key: "parte", label: "Cliente / inversionista", width: 2 },
      { key: "concepto", label: "Concepto", width: 1.3 },
      { key: "entrada", label: "Por cobrar", type: "money" },
      { key: "salida", label: "Por pagar", type: "money" },
      { key: "estado", label: "Estado", width: 0.8 },
    ],
    rows: ev.map((e) => ({ fecha: e.date, tipo: AGENDA_LABEL[e.type], clave: e.sourceKey, parte: e.party, concepto: e.concept, entrada: e.direction === "entrada" ? e.amount : null, salida: e.direction === "salida" ? e.amount : null, estado: e.status })),
    totals: { fecha: "Total", entrada: sum(ev.filter((e) => e.direction === "entrada" && e.status !== "Liquidado"), (e) => e.amount), salida: sum(ev.filter((e) => e.direction === "salida" && e.status !== "Liquidado"), (e) => e.amount), estado: "Pendiente" },
    note: "Los totales consideran sólo obligaciones pendientes o vencidas (no las liquidadas).",
  };
}

export function reportMaturities(s: DemoState, o: Pick<ReportOptions, "from" | "to" | "status"> & { extra?: Record<string, string> }, m: ReportMeta): ReportDoc {
  const from = o.from || CUTOFF;
  const to = o.to || addMonths(CUTOFF, 1);
  let ev = agendaEvents(s, from, to).filter((e) => e.direction === "entrada").filter(agendaPasses(s, o.extra));
  if (o.status && o.status !== "todos") ev = ev.filter((e) => e.status === o.status);
  return base(m, "Vencimientos de créditos", { period: rangeLabel(from, to), orientation: "landscape", filters: [["Estado", o.status && o.status !== "todos" ? o.status : "Todos"], ...filterLegend(s, o.extra)], kpis: [{ label: "Partidas", value: String(ev.length) }, { label: "Por cobrar", value: money(sum(ev.filter((e) => e.status !== "Liquidado"), (e) => e.amount)) }, { label: "Vencidas", value: String(ev.filter((e) => e.status === "Vencido").length) }], sections: [agendaSection(ev)] });
}

export function reportAgenda(s: DemoState, o: { from: string; to: string; filter: (e: AgendaEvent) => boolean; filterLabel: string; extra?: Record<string, string> }, m: ReportMeta): ReportDoc {
  const ev = agendaEvents(s, o.from, o.to).filter(o.filter).filter(agendaPasses(s, o.extra));
  const pend = ev.filter((e) => e.status !== "Liquidado");
  return base(m, "Agenda de vencimientos", {
    period: rangeLabel(o.from, o.to),
    orientation: "landscape",
    filters: [["Filtro", o.filterLabel], ...filterLegend(s, o.extra)],
    kpis: [
      { label: "Entradas esperadas", value: money(sum(pend.filter((e) => e.direction === "entrada"), (e) => e.amount)) },
      { label: "Salidas esperadas", value: money(sum(pend.filter((e) => e.direction === "salida"), (e) => e.amount)) },
      { label: "Vencidos", value: String(pend.filter((e) => e.status === "Vencido").length) },
      { label: "Eventos", value: String(ev.length) },
    ],
    sections: [agendaSection(ev)],
    notes: ["Entradas y salidas se presentan por separado; no representan disponibilidad bancaria."],
  });
}

/* ---------------- E. Garantías ---------------- */
export function reportGuarantees(s: DemoState, o: ReportOptions, m: ReportMeta, days: number[]): ReportDoc {
  const credits = new Map(s.credits.map((c) => [c.id, c]));
  const clients = new Map(s.clients.map((c) => [c.id, c]));
  const cp = new Set(s.credits.filter(creditPasses(s, o.extra)).map((c) => c.id));
  let list = s.guarantees.filter((g) => cp.has(g.creditId));
  if (o.extra.tipo && o.extra.tipo !== "todos") list = list.filter((g) => g.type === o.extra.tipo);
  if (o.status && o.status !== "todos") list = list.filter((g) => coverageStatus(g.insurance?.expiresAt, days) === o.status || coverageStatus(g.gps?.expiresAt, days) === o.status);
  const rows = list.map((g) => {
    const cr = credits.get(g.creditId);
    return { clave: g.key, exp: cr?.key ?? "", cliente: clients.get(cr?.clientId ?? "")?.name ?? "", tipo: g.type, desc: g.description, valor: g.valueCents, poliza: g.insurance?.policy || "—", seguro: g.insurance?.expiresAt ?? "Pendiente de captura", eseg: coverageStatus(g.insurance?.expiresAt, days), gps: g.gps?.expiresAt ?? "Pendiente de captura", egps: coverageStatus(g.gps?.expiresAt, days) };
  });
  const c = (k: "eseg" | "egps", v: string) => rows.filter((r) => r[k] === v).length;
  return base(m, "Reporte de garantías", {
    orientation: "landscape",
    filters: [["Tipo", o.extra.tipo && o.extra.tipo !== "todos" ? o.extra.tipo : "Todos"], ["Vigencia", o.status === "todos" ? "Todas" : o.status], ...filterLegend(s, o.extra)],
    kpis: [
      { label: "Garantías", value: String(rows.length) },
      { label: "Pólizas vigentes", value: String(c("eseg", "Vigente")) },
      { label: "Pólizas por vencer", value: String(c("eseg", "Por vencer") + c("eseg", "Vence hoy")) },
      { label: "Pólizas vencidas", value: String(c("eseg", "Vencido")) },
      { label: "GPS por vencer", value: String(c("egps", "Por vencer") + c("egps", "Vence hoy")) },
      { label: "GPS vencidos", value: String(c("egps", "Vencido")) },
    ],
    sections: [
      {
        columns: [
          { key: "clave", label: "Clave", width: 0.9 },
          { key: "exp", label: "Expediente", width: 0.9 },
          { key: "cliente", label: "Cliente", width: 1.7 },
          { key: "tipo", label: "Tipo", width: 0.8 },
          { key: "desc", label: "Descripción", width: 2 },
          { key: "valor", label: "Valor", type: "money" },
          { key: "poliza", label: "Póliza", width: 0.9 },
          { key: "seguro", label: "Vence seguro", type: "date" },
          { key: "eseg", label: "Seguro", width: 0.8 },
          { key: "gps", label: "Vence GPS", type: "date" },
          { key: "egps", label: "GPS", width: 0.8 },
        ],
        rows,
        totals: { clave: "Total", valor: sum(rows, (r) => r.valor) },
        note: "Access no registraba vigencias de seguro ni GPS: las fechas faltantes se muestran como «Pendiente de captura».",
      },
    ],
  });
}

/* ---------------- F. Gastos y gestiones ---------------- */
export function reportExpenses(s: DemoState, o: Pick<ReportOptions, "from" | "to" | "status" | "extra">, m: ReportMeta, filter?: { clientId?: string; creditId?: string }): ReportDoc {
  const cp = new Set(s.credits.filter(creditPasses(s, o.extra)).map((c) => c.id));
  let rows = listExpenses(s, filter).filter((r) => cp.has(r.credit.id));
  if (o.from) rows = rows.filter((r) => r.date >= o.from);
  if (o.to) rows = rows.filter((r) => r.date <= o.to);
  if (o.status && o.status !== "todos") rows = rows.filter((r) => r.status === o.status);
  const t = expenseTotals(rows);
  return base(m, "Gastos y gestiones", {
    period: rangeLabel(o.from, o.to),
    orientation: "landscape",
    filters: [["Estatus", o.status && o.status !== "todos" ? o.status : "Todos"], ...filterLegend(s, o.extra)],
    kpis: [
      { label: "Total registrado", value: money(t.registered) },
      { label: "Recuperado", value: money(t.recovered) },
      { label: "Pendiente", value: money(t.pending) },
      { label: "Gastos pendientes", value: String(t.pendingCount) },
    ],
    sections: [
      {
        columns: [
          { key: "folio", label: "Folio", width: 0.9 },
          { key: "fecha", label: "Fecha", type: "date", width: 0.8 },
          { key: "exp", label: "Expediente", width: 0.9 },
          { key: "cliente", label: "Cliente", width: 1.6 },
          { key: "concepto", label: "Concepto", width: 1.3 },
          { key: "desc", label: "Descripción", width: 1.6 },
          { key: "importe", label: "Importe", type: "money" },
          { key: "rec", label: "Recuperado", type: "money" },
          { key: "saldo", label: "Saldo", type: "money" },
          { key: "estado", label: "Estado", width: 1 },
          { key: "usuario", label: "Usuario", width: 0.9 },
        ],
        rows: rows.map((r) => ({ folio: r.folio, fecha: r.date, exp: r.credit.key, cliente: r.client?.name ?? "", concepto: r.concept, desc: r.description, importe: r.original, rec: r.recovered, saldo: r.pending, estado: r.status, usuario: r.createdBy })),
        totals: { folio: "Total (sin cancelados)", importe: t.registered, rec: t.recovered, saldo: t.pending },
        note: "Los gastos y gestiones no generan interés ni moratorio, no se capitalizan y no modifican el saldo de capital.",
      },
    ],
  });
}

/* ---------------- G. Inversiones / H. Obligaciones mensuales ---------------- */
export const INVESTMENT_TYPES = [
  { value: "general", label: "Inversiones general" },
  { value: "vigentes", label: "Inversiones vigentes" },
  { value: "capital", label: "Capital por vencer" },
  { value: "rendimientos", label: "Rendimientos por pagar" },
  { value: "mensual", label: "Reporte mensual de obligaciones" },
  { value: "inversionista", label: "Por inversionista" },
  { value: "estado-cuenta", label: "Estado de cuenta de un inversionista" },
];

export function reportInvestments(s: DemoState, o: ReportOptions, m: ReportMeta): ReportDoc {
  const investors = new Map(s.investors.map((v) => [v.id, v]));
  const from = o.from || CUTOFF;
  const to = o.to || addMonths(CUTOFF, 1);
  const title = INVESTMENT_TYPES.find((t) => t.value === o.type)?.label ?? "Inversiones";
  if (o.type === "estado-cuenta") {
    const v = pick(o.extra, "investor");
    return v ? reportInvestorStatement(s, v, m, o) : base(m, "Estado de cuenta del inversionista", { notes: ["Selecciona un inversionista en el filtro «Inversionista» para generar su estado de cuenta con todas sus inversiones."] });
  }
  const ip = new Set(s.investments.filter(investmentPasses(o.extra)).map((i) => i.id));
  const legend = filterLegend(s, o.extra);
  if (o.type === "capital" || o.type === "rendimientos") {
    const ev = agendaEvents({ ...s, installments: [] }, from, to).filter((e) => ip.has(e.sourceId) && e.type === (o.type === "capital" ? "inversion-capital" : "inversion-rendimiento") && e.status !== "Liquidado");
    return base(m, title, { period: rangeLabel(from, to), orientation: "landscape", filters: legend, kpis: [{ label: "Obligaciones", value: String(ev.length) }, { label: "Importe", value: money(sum(ev, (e) => e.amount)) }], sections: [agendaSection(ev)] });
  }
  if (o.type === "mensual") {
    const months: string[] = [];
    for (let d = from.slice(0, 7) + "-01"; d <= to; d = addMonths(d, 1)) months.push(d.slice(0, 7));
    const ev = agendaEvents({ ...s, installments: [] }, `${months[0]}-01`, to).filter((e) => ip.has(e.sourceId) && e.status !== "Liquidado");
    const rows = months.map((mo) => {
      const xs = ev.filter((e) => e.date.startsWith(mo));
      const cap = sum(xs.filter((e) => e.type === "inversion-capital"), (e) => e.amount);
      const rend = sum(xs.filter((e) => e.type === "inversion-rendimiento"), (e) => e.amount);
      return { mes: monthLong(mo), capital: cap, rendimientos: rend, total: cap + rend, inv: new Set(xs.map((e) => e.sourceId)).size };
    });
    return base(m, "Capital y rendimientos por vencer (mensual)", {
      period: rangeLabel(from, to),
      filters: legend,
      kpis: [{ label: "Capital por vencer", value: money(sum(rows, (r) => r.capital)) }, { label: "Rendimientos por pagar", value: money(sum(rows, (r) => r.rendimientos)) }, { label: "Total de obligaciones", value: money(sum(rows, (r) => r.total)) }],
      sections: [
        { title: "Resumen mensual", columns: [{ key: "mes", label: "Mes", width: 1.5 }, { key: "inv", label: "Inversiones", type: "number" }, { key: "capital", label: "Capital por vencer", type: "money" }, { key: "rendimientos", label: "Rendimientos por pagar", type: "money" }, { key: "total", label: "Total", type: "money" }], rows, totals: { mes: "Total", capital: sum(rows, (r) => r.capital), rendimientos: sum(rows, (r) => r.rendimientos), total: sum(rows, (r) => r.total) } },
        ...(o.detail === "detallado" ? [agendaSection(ev.filter((e) => e.date <= to), "Detalle de obligaciones")] : []),
      ],
      notes: ["El capital y los rendimientos se calculan por separado: el vencimiento de capital no incluye rendimientos y viceversa."],
    });
  }
  let list = s.investments.filter((i) => ip.has(i.id)).map((i) => ({ i, sm: summarizeInvestment(i, s.investmentMovements), inv: investors.get(i.investorId) }));
  if (o.type === "vigentes") list = list.filter((x) => x.sm.status === "Vigente");
  if (o.status && o.status !== "todos") list = list.filter((x) => x.sm.status === o.status);
  if (o.from) list = list.filter((x) => x.i.startDate >= o.from || x.i.dueDate >= o.from);
  if (o.to) list = list.filter((x) => x.i.startDate <= o.to);
  list.sort((a, b) => (o.type === "inversionista" ? (a.inv?.name ?? "").localeCompare(b.inv?.name ?? "", "es") : 0) || a.i.key.localeCompare(b.i.key, "es", { numeric: true }));
  const rows = list.map((x) => ({ clave: x.i.key, inversionista: x.inv?.name ?? "", inicio: x.i.startDate, plazo: `${x.i.term} meses`, vence: x.i.dueDate, capital: x.sm.capital, tasa: rateLabel(x.i.rate), periodicidad: frequencyLabel(x.i), pagado: x.sm.yieldsPaid, pendiente: x.sm.yieldsPending, prox: x.sm.nextYield?.date ?? null, estado: x.sm.status }));
  return base(m, title, {
    period: rangeLabel(o.from, o.to),
    orientation: "landscape",
    filters: [["Estatus", o.status === "todos" ? "Todos" : o.status], ...legend],
    kpis: [{ label: "Inversiones", value: String(rows.length) }, { label: "Capital vigente", value: money(sum(rows, (r) => r.capital)) }, { label: "Rendimientos pagados", value: money(sum(rows, (r) => r.pagado)) }, { label: "Rendimientos pendientes", value: money(sum(rows, (r) => r.pendiente)) }],
    sections: [
      {
        columns: [
          { key: "clave", label: "Clave", width: 0.9 },
          { key: "inversionista", label: "Inversionista", width: 1.8 },
          { key: "inicio", label: "Inicio", type: "date", width: 0.85 },
          { key: "plazo", label: "Plazo", width: 0.7 },
          { key: "vence", label: "Vence", type: "date", width: 0.85 },
          { key: "capital", label: "Capital", type: "money" },
          { key: "tasa", label: "Tasa", width: 0.9 },
          { key: "periodicidad", label: "Periodicidad", width: 0.9 },
          { key: "pagado", label: "Rend. pagados", type: "money" },
          { key: "pendiente", label: "Rend. pendientes", type: "money" },
          { key: "prox", label: "Próximo pago", type: "date" },
          { key: "estado", label: "Estado", width: 0.8 },
        ],
        rows,
        totals: { clave: "Total", capital: sum(rows, (r) => r.capital), pagado: sum(rows, (r) => r.pagado), pendiente: sum(rows, (r) => r.pendiente) },
        note: "Cada inversión conserva su propia tasa y periodicidad; no se promedian tasas.",
      },
    ],
  });
}

/* ---------------- I. Estado de cuenta del inversionista ---------------- */
export function reportInvestorStatement(s: DemoState, investorId: string, m: ReportMeta, o?: Partial<ReportOptions>): ReportDoc {
  const iv = s.investors.find((v) => v.id === investorId)!;
  const only = pick(o?.extra, "investment");
  const st = o?.status && o.status !== ALL ? o.status : "";
  const from = o?.from ?? "", to = o?.to ?? "";
  const sums = s.investments
    .filter((i) => i.investorId === investorId && (!only || i.id === only) && investmentPasses(o?.extra)(i))
    .map((i) => ({ i, sm: summarizeInvestment(i, s.investmentMovements) }))
    .filter((x) => !st || x.sm.status === st);
  const invs = sums.map((x) => x.i);
  const movs = s.investmentMovements.filter((mv) => invs.some((i) => i.id === mv.investmentId) && (!from || mv.paidAt >= from) && (!to || mv.paidAt <= to)).sort((a, b) => a.paidAt.localeCompare(b.paidAt) || a.folio.localeCompare(b.folio));
  const pend = invs.flatMap((i) => yieldPayments(investmentSchedule(i, s.investmentMovements)).filter((p) => p.pending > 0 && p.date >= CUTOFF).slice(0, 3).map((p) => ({ clave: i.key, fecha: p.date, concepto: p.rows.length > 1 ? `Rendimientos ${p.rows[0].n}–${p.rows[p.rows.length - 1].n}` : `Rendimiento ${p.rows[0].n}`, importe: p.pending })));
  return base(m, "Estado de cuenta del inversionista", {
    subtitle: `${iv.name} · ${iv.key}`,
    period: rangeLabel(from, to) ? `Movimientos del ${rangeLabel(from, to)}` : undefined,
    orientation: "landscape",
    filters: [["Inversiones", only ? (invs[0]?.key ?? only) : "Todas"], ["Estatus", st || "Todos"], ...filterLegend(s, { ...o?.extra, investor: "" })],
    kpis: [{ label: "Capital vigente", value: money(sum(sums, (x) => x.sm.capital)) }, { label: "Rendimientos pagados", value: money(sum(sums, (x) => x.sm.yieldsPaid)) }, { label: "Rendimientos pendientes", value: money(sum(sums, (x) => x.sm.yieldsPending)) }, { label: "Inversiones", value: String(invs.length) }],
    sections: [
      {
        title: "Inversiones",
        columns: [{ key: "clave", label: "Clave" }, { key: "inicio", label: "Inicio", type: "date" }, { key: "vence", label: "Vence", type: "date" }, { key: "monto", label: "Monto original", type: "money" }, { key: "capital", label: "Capital vigente", type: "money" }, { key: "tasa", label: "Tasa" }, { key: "periodicidad", label: "Periodicidad" }, { key: "estado", label: "Estado" }],
        rows: sums.map((x) => ({ clave: x.i.key, inicio: x.i.startDate, vence: x.i.dueDate, monto: x.i.principalCents, capital: x.sm.capital, tasa: rateLabel(x.i.rate), periodicidad: frequencyLabel(x.i), estado: x.sm.status })),
        totals: { clave: "Total", monto: sum(sums, (x) => x.i.principalCents), capital: sum(sums, (x) => x.sm.capital) },
      },
      {
        title: "Movimientos",
        columns: [{ key: "fecha", label: "Fecha", type: "date" }, { key: "folio", label: "Folio" }, { key: "clave", label: "Inversión" }, { key: "tipo", label: "Tipo", width: 1.2 }, { key: "bruto", label: "Bruto", type: "money" }, { key: "ret", label: "Retención", type: "money" }, { key: "neto", label: "Neto", type: "money" }, { key: "estado", label: "Estado" }],
        rows: movs.map((mv) => ({ fecha: mv.paidAt, folio: mv.folio, clave: invs.find((i) => i.id === mv.investmentId)?.key, tipo: mv.type, bruto: mv.grossCents ?? null, ret: mv.withholdingCents ?? null, neto: mv.amountCents, estado: mv.status })),
        totals: { fecha: "Total emitido", neto: sum(movs.filter((mv) => !isVoid(mv.status)), (mv) => mv.amountCents) },
      },
      { title: "Próximos rendimientos", columns: [{ key: "clave", label: "Inversión" }, { key: "fecha", label: "Fecha", type: "date" }, { key: "concepto", label: "Concepto", width: 1.5 }, { key: "importe", label: "Importe", type: "money" }], rows: pend },
    ],
    fileName: `Estado de cuenta inversionista ${iv.key} ${CUTOFF}`,
  });
}

/* ---------------- J. Conciliación bancaria (XLSX con hojas fijas) ---------------- */
export function reportReconciliation(s: DemoState, accountId: string, from: string, to: string, m: ReportMeta): ReportDoc {
  const acc = s.accounts.find((a) => a.id === accountId);
  const lines = s.bankLines.filter((l) => l.accountId === accountId && (!from || l.date >= from) && (!to || l.date <= to)).sort((a, b) => a.date.localeCompare(b.date));
  const r = reconSummary(lines);
  const cols = [
    { key: "fecha", label: "Fecha", type: "date" as const },
    { key: "concepto", label: "Concepto banco", width: 2.4 },
    { key: "ref", label: "Referencia" },
    { key: "dep", label: "Depósito", type: "money" as const },
    { key: "ret", label: "Retiro", type: "money" as const },
    { key: "estado", label: "Estado", width: 1.2 },
    { key: "sistema", label: "Movimiento del sistema", width: 2 },
    { key: "imp", label: "Importe sistema", type: "money" as const },
    { key: "dif", label: "Diferencia", type: "money" as const },
    { key: "clasif", label: "Clasificación / notas", width: 2 },
  ];
  const map = (xs: typeof lines) => xs.map((l) => ({ fecha: l.date, concepto: l.concept, ref: l.reference, dep: l.depositCents || null, ret: l.withdrawalCents || null, estado: l.status, sistema: l.match?.label ?? "", imp: l.match?.amountCents ?? null, dif: l.match ? (l.depositCents || l.withdrawalCents) - l.match.amountCents : null, clasif: [l.classification, l.notes].filter(Boolean).join(" · ") }));
  return base(m, "Conciliación bancaria", {
    subtitle: acc ? `${acc.alias} · ${acc.masked}` : "",
    period: rangeLabel(from, to),
    orientation: "landscape",
    kpis: [{ label: "Movimientos", value: String(r.count) }, { label: "Conciliados", value: `${r.reconciled} (${r.progress}%)` }, { label: "Pendientes", value: String(r.pending) }, { label: "Depósitos", value: money(r.deposits) }, { label: "Retiros", value: money(r.withdrawals) }, { label: "Diferencias", value: money(r.difference) }],
    sections: [
      { sheet: "Resumen", title: "Resumen", columns: [{ key: "k", label: "Concepto", width: 2 }, { key: "v", label: "Valor", width: 1.5 }], rows: [{ k: "Cuenta", v: acc?.alias ?? "" }, { k: "Periodo", v: rangeLabel(from, to) ?? "Todo" }, { k: "Movimientos importados", v: r.count }, { k: "Conciliados", v: r.reconciled }, { k: "Pendientes", v: r.pending }, { k: "Depósitos", v: money(r.deposits) }, { k: "Retiros", v: money(r.withdrawals) }, { k: "Diferencias detectadas", v: money(r.difference) }] },
      { sheet: "Conciliados", title: "Conciliados", columns: cols, rows: map(lines.filter((l) => l.status === "Conciliado")) },
      { sheet: "Pendientes", title: "Pendientes y sin identificar", columns: cols, rows: map(lines.filter((l) => l.status !== "Conciliado" && l.status !== "Diferencia detectada")) },
      { sheet: "Diferencias", title: "Diferencias", columns: cols, rows: map(lines.filter((l) => l.status === "Diferencia detectada")) },
    ],
    fileName: `Conciliacion ${acc?.alias ?? ""} ${from || ""} ${to || CUTOFF}`,
  });
}
