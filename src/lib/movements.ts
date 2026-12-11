import { collectionTotal, matchContext } from "./selectors";
import type { CompanyId, ContextFilter, DemoState, MovementStatus, PaymentMethod } from "./types";

/**
 * Libro de movimientos financieros DERIVADO de los registros de origen
 * (cobros, desembolsos, movimientos de inversión, ajustes y traspasos de caja).
 * Al derivarse, cada operación aparece exactamente una vez: no hay duplicados en totales.
 */
export type FinancialType = "Cobro" | "Reversa de cobro" | "Desembolso" | "Aportación" | "Rendimiento" | "Retiro de capital" | "Retiro total" | "Ajuste de caja" | "Traspaso caja/banco" | "Gasto recuperable" | "Movimiento bancario";

export interface FinancialMovement {
  id: string;
  companyId: CompanyId;
  folio: string;
  date: string;
  time: string;
  dueDate?: string;
  type: FinancialType;
  concept: string;
  method: PaymentMethod;
  /** "caja-<empresa>" para efectivo; id de cuenta para transferencias. */
  accountId?: string;
  bank?: string;
  reference?: string;
  party: string;
  entity: "Crédito" | "Cobro" | "Inversión" | "Caja" | "Banco";
  category?: string;
  key: string;
  inCents: number;
  outCents: number;
  status: MovementStatus | "Aplicado";
  href: string;
}

export function financialMovements(s: DemoState): FinancialMovement[] {
  const out: FinancialMovement[] = [];
  const credit = (id: string) => s.credits.find((x) => x.id === id);
  const clientName = (creditId: string) => s.clients.find((x) => x.id === credit(creditId)?.clientId)?.name ?? "—";
  const bankName = (accountId?: string) => s.banks.find((b) => b.id === s.accounts.find((a) => a.id === accountId)?.bankId)?.name;

  for (const c of s.collections) {
    if (c.status === "Borrador" || c.status === "Cancelado") continue;
    const cr = credit(c.creditId);
    if (!cr) continue;
    const accountId = c.method === "efectivo" ? `caja-${c.companyId}` : c.accountId;
    const total = collectionTotal(c);
    out.push({ id: c.id, companyId: c.companyId, folio: c.folio, date: c.paidAt, time: c.time, dueDate: c.allocations[0]?.dueDate, type: "Cobro", concept: `${c.movementType} · ${cr.key}`, method: c.method, accountId, bank: c.bank ?? bankName(accountId), reference: c.reference, party: clientName(c.creditId), entity: "Cobro", key: cr.key, inCents: total, outCents: 0, status: c.status, href: `/cobranza/${c.id}` });
    if (c.status === "Revertido" && c.reversedAt) {
      out.push({ id: `${c.id}-rev`, companyId: c.companyId, folio: `${c.folio}-R`, date: c.reversedAt, time: "18:00", type: "Reversa de cobro", concept: `Reversa de ${c.folio}`, method: c.method, accountId, bank: c.bank ?? bankName(accountId), reference: c.reference, party: clientName(c.creditId), entity: "Cobro", key: cr.key, inCents: 0, outCents: total, status: "Aplicado", href: `/cobranza/${c.id}` });
    }
  }
  for (const cr of s.credits) {
    // Sin cuenta registrada no se supone ninguna: el desembolso aparece como «sin cuenta asignada» y no altera saldos por cuenta.
    const acc = cr.channel === "efectivo" ? `caja-${cr.companyId}` : cr.disbursementAccountId && s.accounts.some((a) => a.id === cr.disbursementAccountId && a.companyId === cr.companyId) ? cr.disbursementAccountId : undefined;
    out.push({ id: `d-${cr.id}`, companyId: cr.companyId, folio: cr.key, date: cr.startDate, time: "12:30", type: "Desembolso", concept: "Desembolso de crédito", method: cr.channel, accountId: acc, bank: bankName(acc), reference: cr.channel === "transferencia" ? `SPEI-${cr.key}` : cr.key, party: clientName(cr.id), entity: "Crédito", key: cr.key, inCents: 0, outCents: cr.principalCents, status: "Aplicado", href: `/creditos/${cr.id}` });
  }
  for (const m of s.investmentMovements) {
    if (m.amountCents === 0 || m.status === "Borrador" || m.status === "Cancelado") continue;
    const inv = s.investments.find((x) => x.id === m.investmentId);
    if (!inv) continue;
    const iv = s.investors.find((x) => x.id === inv.investorId);
    const acc = m.method === "efectivo" ? `caja-${m.companyId}` : m.accountId;
    const isIn = m.type === "Aportación";
    // La reinversión no mueve dinero (capitaliza rendimientos): no aparece en tesorería, caja ni conciliación.
    if (m.type === "Vencimiento" || m.type === "Renovación (pendiente)" || m.type === "Reinversión") continue;
    out.push({ id: m.id, companyId: m.companyId, folio: m.folio, date: m.paidAt, time: isIn ? "11:05" : "13:20", dueDate: m.dueDate, type: m.type as FinancialType, concept: `${m.type} · ${inv.key}`, method: m.method, accountId: acc, bank: m.bank ?? bankName(acc), reference: m.reference, party: iv?.name ?? "—", entity: "Inversión", key: inv.key, inCents: isIn ? m.amountCents : 0, outCents: isIn ? 0 : m.amountCents, status: m.status, href: `/inversiones/${inv.id}` });
  }
  for (const c of s.cashMovements) {
    if (c.sourceType) continue; // ya representado por su registro de origen
    out.push({ id: c.id, companyId: c.companyId, folio: c.folio, date: c.date, time: c.time, type: c.origin === "Traspaso" ? "Traspaso caja/banco" : "Ajuste de caja", concept: c.concept, method: "efectivo", accountId: `caja-${c.companyId}`, reference: c.reference, party: c.party, entity: "Caja", key: c.reference, inCents: c.direction === "entrada" ? c.amountCents : 0, outCents: c.direction === "salida" ? c.amountCents : 0, status: "Aplicado", href: `/caja?q=${encodeURIComponent(c.folio)}` });
  }
  // Movimientos del libro capturados en el sistema (salidas de gastos por transferencia y movimientos manuales).
  // El libro histórico de Access (tabla Movimientos) NO se suma aquí: replica cobros y pagos ya migrados
  // desde sus tablas de origen y se duplicaría. Se consulta por cuenta en conciliación bancaria.
  for (const l of s.ledgerMovements ?? []) {
    if (l.origin !== "sistema" || l.status === "Cancelado") continue;
    const isIn = l.type === "deposito";
    out.push({ id: l.id, companyId: l.companyId, folio: l.folio, date: l.date, time: l.time, dueDate: l.dueDate, type: l.sourceType === "expense" ? "Gasto recuperable" : "Movimiento bancario", concept: l.concept, method: l.method === "efectivo" ? "efectivo" : "transferencia", accountId: l.accountId, bank: bankName(l.accountId), reference: l.reference, party: l.party, entity: "Banco", key: l.sourceKey ?? l.folio, inCents: isIn ? l.amountCents : 0, outCents: isIn ? 0 : l.amountCents, status: "Aplicado", href: `/tesoreria/movimientos?q=${encodeURIComponent(l.folio)}`, category: l.category });
  }
  return out.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time) || b.folio.localeCompare(a.folio));
}

/* ---------- Compatibilidad con pantallas anteriores ---------- */
export interface UnifiedMovement {
  id: string;
  companyId: CompanyId;
  date: string;
  time: string;
  type: FinancialType;
  folio: string;
  party: string;
  concept: string;
  channel: PaymentMethod;
  amountCents: number;
  direction: "in" | "out";
  href: string;
}

/** Movimientos operativos (sin ajustes ni traspasos internos de caja) dentro de un rango. */
export function unifiedMovements(s: DemoState, ctx: ContextFilter, from: string, to: string): UnifiedMovement[] {
  return financialMovements(s)
    .filter((m) => m.entity !== "Caja" && m.date >= from && m.date <= to && matchContext(ctx, m.method))
    .map((m) => ({ id: m.id, companyId: m.companyId, date: m.date, time: m.time, type: m.type, folio: m.folio, party: m.party, concept: m.concept, channel: m.method, amountCents: m.inCents || m.outCents, direction: m.inCents ? "in" : "out", href: m.href }));
}
