import { collectionTotal, matchContext } from "./selectors";
import type { Channel, ContextFilter, DemoState } from "./types";

export interface UnifiedMovement {
  id: string;
  date: string;
  time: string;
  type: "Cobro" | "Desembolso" | "Aportación" | "Rendimiento" | "Retiro de capital";
  folio: string;
  party: string;
  concept: string;
  channel: Channel;
  amountCents: number;
  direction: "in" | "out";
  href: string;
}

/** Movimientos operativos unificados (sin traspasos internos de caja). */
export function unifiedMovements(s: DemoState, ctx: ContextFilter, from: string, to: string): UnifiedMovement[] {
  const out: UnifiedMovement[] = [];
  const clientOf = (creditId: string) => {
    const c = s.credits.find((x) => x.id === creditId)!;
    return s.clients.find((x) => x.id === c.clientId)!.name;
  };
  for (const c of s.collections) {
    if (c.paidAt < from || c.paidAt > to || !matchContext(ctx, c.method) || c.status === "Cancelado (demo)") continue;
    const cr = s.credits.find((x) => x.id === c.creditId)!;
    out.push({ id: c.id, date: c.paidAt, time: c.method === "efectivo" ? "10:15" : "09:30", type: "Cobro", folio: c.folio, party: clientOf(c.creditId), concept: `Pago de cuota · ${cr.key}`, channel: c.method, amountCents: collectionTotal(c), direction: "in", href: `/cobranza/${c.id}` });
  }
  for (const cr of s.credits) {
    if (cr.startDate < from || cr.startDate > to || !matchContext(ctx, cr.channel)) continue;
    out.push({ id: `d-${cr.id}`, date: cr.startDate, time: "12:30", type: "Desembolso", folio: cr.key, party: clientOf(cr.id), concept: "Desembolso de crédito", channel: cr.channel, amountCents: cr.principalCents, direction: "out", href: `/creditos/${cr.id}` });
  }
  for (const m of s.investmentMovements) {
    if (m.paidAt < from || m.paidAt > to || !matchContext(ctx, m.method)) continue;
    const inv = s.investments.find((x) => x.id === m.investmentId)!;
    const iv = s.investors.find((x) => x.id === inv.investorId)!;
    out.push({ id: m.id, date: m.paidAt, time: m.type === "Aportación" ? "11:05" : "13:20", type: m.type, folio: m.folio, party: iv.name, concept: `${m.type} · ${inv.key}`, channel: m.method, amountCents: m.amountCents, direction: m.type === "Aportación" ? "in" : "out", href: `/inversiones/${inv.id}` });
  }
  return out.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time) || b.folio.localeCompare(a.folio));
}
