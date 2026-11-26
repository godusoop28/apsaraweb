import { addDays, CUTOFF, diffDays } from "./format";
import type {
  CashMovement,
  Collection,
  ContextFilter,
  Credit,
  CreditStatus,
  DemoState,
  Installment,
  InstallmentStatus,
  Investment,
  InvestmentMovement,
} from "./types";

export const balanceOf = (i: Installment) => Math.max(0, i.originalCents - i.paidCents);
export const lateOf = (i: Installment) => Math.max(0, i.lateFeeCents - i.lateFeePaidCents);

export function installmentStatus(i: Installment): InstallmentStatus {
  const bal = balanceOf(i);
  if (bal <= 0) return "Pagada";
  if (i.dueDate < CUTOFF) return "Vencida";
  if (i.paidCents > 0) return "Parcial";
  if (diffDays(i.dueDate, CUTOFF) <= 10) return "Próxima";
  return "Programada";
}

export function matchContext(ctx: ContextFilter, channel: "efectivo" | "transferencia") {
  return ctx === "todas" || ctx === channel;
}

export interface CreditSummary {
  credit: Credit;
  rows: Installment[];
  status: CreditStatus;
  capitalBalance: number;
  capitalPaid: number;
  interestPaid: number;
  latePaid: number;
  totalPaid: number;
  overdue: number;
  lateFee: number;
  pendingTotal: number;
  nextDue?: { date: string; amount: number };
  liquidation: number;
  monthlyPayment: number;
  overdueDays: number;
}

export function summarizeCredit(credit: Credit, all: Installment[]): CreditSummary {
  const rows = all.filter((r) => r.creditId === credit.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.n - b.n || a.kind.localeCompare(b.kind));
  let capitalBalance = 0,
    capitalPaid = 0,
    interestPaid = 0,
    latePaid = 0,
    overdue = 0,
    lateFee = 0,
    pendingTotal = 0,
    overdueNonCapital = 0;
  let oldestOverdue: string | undefined;
  for (const r of rows) {
    const bal = balanceOf(r);
    if (r.kind === "capital") {
      capitalBalance += bal;
      capitalPaid += r.paidCents;
    } else interestPaid += r.paidCents;
    latePaid += r.lateFeePaidCents;
    pendingTotal += bal;
    lateFee += lateOf(r);
    if (bal > 0 && r.dueDate < CUTOFF) {
      overdue += bal;
      if (r.kind !== "capital") overdueNonCapital += bal;
      if (!oldestOverdue || r.dueDate < oldestOverdue) oldestOverdue = r.dueDate;
    }
  }
  const upcoming = rows.filter((r) => balanceOf(r) > 0 && r.dueDate >= CUTOFF);
  const nd = upcoming[0]?.dueDate;
  const nextDue = nd ? { date: nd, amount: upcoming.filter((r) => r.dueDate === nd).reduce((s, r) => s + balanceOf(r), 0) } : undefined;
  const status: CreditStatus = pendingTotal === 0 ? "Liquidado" : overdue > 0 ? "En mora" : "Activo";
  const firstMonth = rows.filter((r) => r.n === 1 && r.kind !== "gps");
  const monthlyPayment = credit.mode === "pago_fijo" ? firstMonth.reduce((s, r) => s + r.originalCents, 0) : rows.find((r) => r.kind === "interes")?.originalCents ?? 0;
  return {
    credit,
    rows,
    status,
    capitalBalance,
    capitalPaid,
    interestPaid,
    latePaid,
    totalPaid: capitalPaid + interestPaid + latePaid,
    overdue,
    lateFee,
    pendingTotal,
    nextDue,
    liquidation: capitalBalance + overdueNonCapital + lateFee,
    monthlyPayment,
    overdueDays: oldestOverdue ? diffDays(CUTOFF, oldestOverdue) : 0,
  };
}

export function summarizeAll(s: DemoState): CreditSummary[] {
  return s.credits.map((c) => summarizeCredit(c, s.installments));
}

export const collectionTotal = (c: Collection) =>
  c.allocations.reduce((s, a) => s + a.toBalanceCents + a.toLateFeeCents, 0) + c.extras.reduce((s, e) => s + e.cents, 0);
export const collectionToBalance = (c: Collection) => c.allocations.reduce((s, a) => s + a.toBalanceCents, 0);
export const collectionToLate = (c: Collection) => c.allocations.reduce((s, a) => s + a.toLateFeeCents, 0);

export interface InvestmentSummary {
  investment: Investment;
  movements: InvestmentMovement[];
  contributed: number;
  withdrawn: number;
  capital: number;
  yieldsPaid: number;
  nextYield?: { date: string; amount: number };
  status: "Vigente" | "Vencida" | "Liquidada";
}

export function summarizeInvestment(inv: Investment, movs: InvestmentMovement[]): InvestmentSummary {
  const mine = movs.filter((m) => m.investmentId === inv.id && m.status !== "Cancelado (demo)").sort((a, b) => a.paidAt.localeCompare(b.paidAt));
  const contributed = mine.filter((m) => m.type === "Aportación").reduce((s, m) => s + m.amountCents, 0);
  const withdrawn = mine.filter((m) => m.type === "Retiro de capital").reduce((s, m) => s + m.amountCents, 0);
  const yieldsPaid = mine.filter((m) => m.type === "Rendimiento").reduce((s, m) => s + m.amountCents, 0);
  const capital = contributed - withdrawn;
  const step = inv.frequency === "Mensual" ? 1 : inv.frequency === "Trimestral" ? 3 : inv.term;
  let next: string | undefined;
  for (let k = step; k <= inv.term; k += step) {
    const d = addMonthsLocal(inv.startDate, k);
    if (d > CUTOFF) {
      next = d;
      break;
    }
  }
  const mr = inv.rate.period === "mensual" ? inv.rate.value / 100 : inv.rate.value / 1200;
  const status = capital <= 0 ? "Liquidada" : inv.dueDate < CUTOFF ? "Vencida" : "Vigente";
  return {
    investment: inv,
    movements: mine,
    contributed,
    withdrawn,
    capital,
    yieldsPaid,
    nextYield: next && capital > 0 ? { date: next, amount: Math.round(capital * mr * step) } : undefined,
    status,
  };
}

function addMonthsLocal(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  const ny = Math.floor(t / 12);
  const nm = (t % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** Saldo de caja al final del día indicado (inclusive). */
export function cashBalanceAt(s: DemoState, date: string): number {
  return s.cashMovements.filter((c) => c.date <= date).reduce((b, c) => b + (c.direction === "entrada" ? c.amountCents : -c.amountCents), s.cashOpeningCents);
}

export function cashWithRunning(s: DemoState): (CashMovement & { after: number })[] {
  let bal = s.cashOpeningCents;
  return [...s.cashMovements]
    .sort((a, b) => (a.date + a.time + a.folio).localeCompare(b.date + b.time + b.folio))
    .map((c) => {
      bal += c.direction === "entrada" ? c.amountCents : -c.amountCents;
      return { ...c, after: bal };
    });
}

export function dayCashSummary(s: DemoState, date: string) {
  const opening = cashBalanceAt(s, addDays(date, -1));
  const day = s.cashMovements.filter((c) => c.date === date);
  const inC = day.filter((c) => c.direction === "entrada").reduce((x, c) => x + c.amountCents, 0);
  const outC = day.filter((c) => c.direction === "salida").reduce((x, c) => x + c.amountCents, 0);
  return { opening, inC, outC, expected: opening + inC - outC, rows: day };
}

/** Saldo de capital de la cartera al cierre de una fecha (para gráfica de evolución). */
export function portfolioAt(s: DemoState, date: string, ctx: ContextFilter): number {
  let total = 0;
  for (const c of s.credits) {
    if (!matchContext(ctx, c.channel) || c.startDate > date) continue;
    let bal = c.principalCents;
    for (const r of s.installments) {
      if (r.creditId !== c.id || r.kind !== "capital" || !r.paidAt || r.paidAt > date) continue;
      bal -= r.paidCents;
    }
    total += Math.max(0, bal);
  }
  return total;
}
