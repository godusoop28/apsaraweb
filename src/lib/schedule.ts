import { addMonths, monthlyRate } from "./format";
import type { Installment, PlanMode, Rate } from "./types";

/**
 * Generador ILUSTRATIVO de planes de pago. No replica las fórmulas de Access:
 * solo produce tablas coherentes para la demostración. Reglas reales por validar.
 */
export function buildSchedule(opts: {
  creditId: string;
  mode: PlanMode;
  principalCents: number;
  term: number;
  rate: Rate;
  startDate: string;
  gps?: { label: string; cents: number };
}): Installment[] {
  const { creditId, mode, principalCents: P, term: n, rate, startDate } = opts;
  const m = monthlyRate(rate);
  const rows: Installment[] = [];
  const mk = (k: number, concept: string, kind: Installment["kind"], due: string, cents: number, suffix: string): Installment => ({
    id: `${creditId}-${String(k).padStart(2, "0")}${suffix}`,
    creditId,
    n: k,
    concept,
    kind,
    dueDate: due,
    originalCents: Math.max(0, Math.round(cents)),
    paidCents: 0,
    lateFeeCents: 0,
    lateFeePaidCents: 0,
  });

  if (opts.gps) {
    rows.push(mk(0, opts.gps.label, "gps", addMonths(startDate, 1), opts.gps.cents, "g"));
  }

  let balance = P;
  const equalCap = Math.floor(P / n);
  const fixed = m === 0 ? P / n : (P * m) / (1 - Math.pow(1 + m, -n));
  for (let k = 1; k <= n; k++) {
    const due = addMonths(startDate, k);
    let interest: number;
    let capital: number;
    if (mode === "capital_total") {
      interest = P * m;
      capital = k === n ? balance : equalCap;
    } else if (mode === "saldos_insolutos") {
      interest = balance * m;
      capital = k === n ? balance : equalCap;
    } else {
      interest = balance * m;
      capital = k === n ? balance : Math.round(fixed - interest);
    }
    interest = Math.round(interest);
    rows.push(mk(k, `Interés mes ${k}`, "interes", due, interest, "i"));
    rows.push(mk(k, `Capital ${k}/${n}`, "capital", due, capital, "c"));
    balance -= capital;
  }
  return rows;
}

export const MODE_LABEL: Record<PlanMode, string> = {
  capital_total: "Interés sobre capital total",
  saldos_insolutos: "Interés sobre saldos insolutos",
  pago_fijo: "Pagos fijos",
};
export const MODE_SHORT: Record<PlanMode, string> = {
  capital_total: "Intereses normales",
  saldos_insolutos: "Saldos insolutos",
  pago_fijo: "Pagos fijos",
};
