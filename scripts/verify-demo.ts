/**
 * Pruebas de consistencia del prototipo (datos sintéticos).
 * Ejecutar:  npx jiti scripts/verify-demo.ts
 * No usa bases reales ni red. Sale con código 1 si alguna verificación falla.
 */
import { buildDemoState } from "../src/lib/demo-data";
import { financialMovements } from "../src/lib/movements";
import { balanceOf, cashBalanceAt, collectionBreakdown, collectionTotal, installmentStatus, isVoid, scopeState, summarizeAll, summarizeCredit, summarizeInvestment } from "../src/lib/selectors";
import { makeActions } from "../src/lib/actions";
import type { CompanyContext, DemoState } from "../src/lib/types";

let failed = 0;
let passed = 0;
function check(name: string, cond: boolean, detail = "") {
  if (cond) passed++;
  else {
    failed++;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function section(t: string) {
  console.log(`\n▸ ${t}`);
}

let state: DemoState = buildDemoState();
let company: CompanyContext = "apsara";
const actions = makeActions(
  (fn) => {
    state = fn(state);
  },
  () => company,
);

section("Modelo y aislamiento entre empresas");
{
  const kinds = ["clients", "credits", "installments", "guarantees", "collections", "investors", "investments", "investmentMovements", "banks", "accounts", "cashMovements", "cashCuts", "documents", "guarantors", "promoters"] as const;
  for (const k of kinds) check(`${k}: todos con companyId`, (state[k] as { companyId?: string }[]).every((x) => x.companyId === "apsara" || x.companyId === "ashir"));
  const ids = new Set<string>();
  let dup = 0;
  for (const k of kinds)
    for (const x of state[k] as { id: string }[]) {
      if (ids.has(`${k}:${x.id}`)) dup++;
      else ids.add(`${k}:${x.id}`);
    }
  check("IDs internos únicos por entidad", dup === 0, `${dup} duplicados`);
  for (const cid of ["apsara", "ashir"] as const) {
    const s = scopeState(state, cid);
    for (const k of kinds) check(`scope ${cid}: ${k} sin registros de otra empresa`, (s[k] as { companyId: string }[]).every((x) => x.companyId === cid));
    check(`scope ${cid}: créditos referencian clientes de la misma empresa`, s.credits.every((c) => s.clients.some((cl) => cl.id === c.clientId)));
    check(`scope ${cid}: cobros referencian créditos de la misma empresa`, s.collections.every((c) => s.credits.some((cr) => cr.id === c.creditId)));
    check(`scope ${cid}: cuentas de cobros pertenecen a la empresa`, s.collections.every((c) => !c.accountId || s.accounts.some((a) => a.id === c.accountId)));
  }
  const apLegacy = state.credits.filter((c) => c.companyId === "apsara").map((c) => c.legacyId);
  const asLegacy = state.credits.filter((c) => c.companyId === "ashir").map((c) => c.legacyId);
  const shared = apLegacy.filter((x) => asLegacy.includes(x));
  check("Existen ids heredados repetidos entre empresas (caso de prueba)", shared.length > 0, `compartidos: ${shared.length}`);
  check("Ids heredados repetidos apuntan a registros distintos", shared.every((l) => state.credits.filter((c) => c.legacyId === l).length === 2 && new Set(state.credits.filter((c) => c.legacyId === l).map((c) => c.id)).size === 2));
  check("Folios de cobro con prefijo de su empresa", state.collections.every((c) => c.folio.startsWith(c.companyId === "apsara" ? "AP-" : "AS-")));
  check("Claves de crédito con prefijo de su empresa", state.credits.every((c) => c.key.startsWith(c.companyId === "apsara" ? "AP-" : "AS-")));
  check("ASHIR sin caja física (perfil demo)", state.cashMovements.every((m) => m.companyId === "apsara"));
}

section("Casos de demostración presentes");
{
  const sums = summarizeAll(state);
  check("Crédito vigente", sums.some((s) => s.status === "Activo"));
  check("Crédito vencido", sums.some((s) => s.status === "En mora"));
  check("Crédito liquidado", sums.some((s) => s.status === "Liquidado"));
  check("Crédito parcialmente pagado", state.installments.some((r) => r.paidCents > 0 && balanceOf(r) > 0));
  check("Crédito con varias garantías", state.credits.some((c) => state.guarantees.filter((g) => g.creditId === c.id).length >= 2));
  check("Crédito renovado (ejemplo)", state.credits.some((c) => c.renewal));
  const inv = state.investments.map((i) => summarizeInvestment(i, state.investmentMovements));
  check("Inversión vigente", inv.some((x) => x.status === "Vigente"));
  check("Inversión vencida", inv.some((x) => x.status === "Vencida"));
  check("Inversión con retiro parcial", inv.some((x) => x.withdrawn > 0 && x.capital > 0));
  check("Rendimientos pendientes", inv.some((x) => x.yieldsPending > 0 || !!x.nextYield));
  check("Cobro en efectivo y por transferencia", state.collections.some((c) => c.method === "efectivo") && state.collections.some((c) => c.method === "transferencia"));
  check("Corte de caja", state.cashCuts.length > 0);
  check("Documento pendiente", state.documents.some((d) => d.status === "Pendiente"));
  check("Expediente completo", state.clients.some((c) => c.documents.every((d) => d.status === "Disponible" || d.status === "No aplica")));
}

section("Reglas de cálculo corregidas");
{
  const gpsCredit = state.credits.find((c) => state.installments.some((r) => r.creditId === c.id && r.kind === "gps" && r.paidCents > 0))!;
  const s = summarizeCredit(gpsCredit, state.installments);
  const intOnly = state.installments.filter((r) => r.creditId === gpsCredit.id && r.kind === "interes").reduce((a, r) => a + r.paidCents, 0);
  check("interestPaid no incluye GPS", s.interestPaid === intOnly, `${s.interestPaid} vs ${intOnly}`);
  const fake = { ...state.installments[0], paidCents: state.installments[0].originalCents, lateFeeCents: 100, lateFeePaidCents: 0, dueDate: "2026-01-01" };
  check("Partida con moratorio pendiente no es 'Pagada'", installmentStatus(fake) !== "Pagada");
  const c0 = state.collections[0];
  const b = collectionBreakdown(c0, state.installments);
  check("Desglose de cobro suma el total", b.total === collectionTotal(c0));
}

section("Libro financiero sin duplicados");
{
  const fm = financialMovements(state);
  check("IDs de movimientos únicos", new Set(fm.map((m) => m.id)).size === fm.length);
  check("Cobros aparecen una vez", state.collections.filter((c) => !isVoid(c.status)).every((c) => fm.filter((m) => m.id === c.id).length === 1));
  check("Movimientos de caja con origen no se duplican", !fm.some((m) => state.cashMovements.some((c) => c.sourceType && c.id === m.id)));
}

section("Flujo B · Cobranza (simulación)");
{
  company = "apsara";
  const credit = state.credits.find((c) => c.companyId === "apsara" && summarizeCredit(c, state.installments).overdue > 0 && c.channel === "efectivo")!;
  const row = summarizeCredit(credit, state.installments).rows.find((r) => r.dueDate < "2026-11-25" && balanceOf(r) > 0)!;
  const cashBefore = cashBalanceAt(scopeState(state, "apsara"), "2026-11-25");
  const before = state.collections.length;
  const r = actions.registerCollection({ creditId: credit.id, paidAt: "2026-11-25", method: "efectivo", allocations: [{ installmentId: row.id, concept: row.concept, dueDate: row.dueDate, kind: row.kind, toBalanceCents: 1000, toLateFeeCents: 0 }], extras: [], notes: "prueba" });
  check("Cobro registrado", r.ok && state.collections.length === before + 1);
  const col = state.collections[state.collections.length - 1];
  check("Folio del cobro con prefijo AP", col.folio.startsWith("AP-CB-"));
  check("Saldo de la partida reducido", balanceOf(state.installments.find((x) => x.id === row.id)!) === balanceOf(row) - 1000);
  check("Caja de APSARA aumentó", cashBalanceAt(scopeState(state, "apsara"), "2026-11-25") === cashBefore + 1000);
  check("Entrada en libro financiero", financialMovements(state).some((m) => m.id === col.id && m.inCents === 1000));
  check("Evento en bitácora", state.audit[0].folio === col.folio);
  const rev = actions.reverseCollection(col.id, "prueba reversa");
  check("Reversión simulada", rev.ok && state.collections.find((c) => c.id === col.id)!.status === "Revertido (demo)");
  check("Saldo restituido tras reversa", balanceOf(state.installments.find((x) => x.id === row.id)!) === balanceOf(row));
  check("Caja compensada tras reversa", cashBalanceAt(scopeState(state, "apsara"), "2026-11-25") === cashBefore);
  check("Historial conservado", state.collections.some((c) => c.id === col.id));
}

section("Flujo G · Multiempresa y consolidado");
{
  company = "consolidado";
  const before = state.collections.length;
  const credit = state.credits.find((c) => c.companyId === "ashir")!;
  const r = actions.registerCollection({ creditId: credit.id, paidAt: "2026-11-25", method: "transferencia", accountId: "sac1", reference: "X-1", allocations: [], extras: [{ id: "e", label: "x", cents: 100 }], notes: "" });
  check("Consolidado no permite registrar cobros", !r.ok && state.collections.length === before);
  check("Rechazo registrado en bitácora", state.audit[0].result === "Rechazado (demo)");
  company = "apsara";
  const r2 = actions.registerCollection({ creditId: credit.id, paidAt: "2026-11-25", method: "transferencia", accountId: "sac1", reference: "X-2", allocations: [], extras: [{ id: "e", label: "x", cents: 100 }], notes: "" });
  check("No se opera un crédito de ASHIR desde APSARA", !r2.ok);
  company = "ashir";
  const r3 = actions.registerCollection({ creditId: credit.id, paidAt: "2026-11-25", method: "transferencia", accountId: "ac1", reference: "X-3", allocations: [], extras: [{ id: "e", label: "x", cents: 100 }], notes: "" });
  check("Cuenta de otra empresa rechazada", !r3.ok);
  const cashBefore = state.cashMovements.length;
  const r4 = actions.registerCollection({ creditId: credit.id, paidAt: "2026-11-25", method: "transferencia", accountId: "sac1", reference: "X-4", allocations: [], extras: [{ id: "e", label: "Seguro", cents: 100, kind: "seguro" }], notes: "" });
  check("Cobro ASHIR por transferencia registrado", r4.ok && state.collections[state.collections.length - 1].folio.startsWith("AS-CB-"));
  check("Transferencia no altera caja física", state.cashMovements.length === cashBefore);
}

section("Flujo C · Inversiones (retiros y pagos)");
{
  company = "ashir";
  const inv = state.investments.find((i) => i.companyId === "ashir" && summarizeInvestment(i, state.investmentMovements).capital > 0)!;
  const cap = summarizeInvestment(inv, state.investmentMovements).capital;
  const over = actions.registerInvestmentMovement({ investmentId: inv.id, type: "Retiro de capital", paidAt: "2026-11-25", amountCents: cap + 1, method: "transferencia", accountId: "sac2", notes: "" });
  check("No se retira más capital del disponible", !over.ok);
  const pay = actions.registerInvestmentMovement({ investmentId: inv.id, type: "Rendimiento", paidAt: "2026-11-25", amountCents: 9000, grossCents: 10000, withholdingCents: 1000, method: "transferencia", accountId: "sac2", reference: "R-1", notes: "" });
  const mv = state.investmentMovements.find((m) => m.id === (pay.ok ? pay.id : ""));
  check("Pago a inversionista con bruto/retención/neto separados", !!mv && mv.grossCents === 10000 && mv.withholdingCents === 1000 && mv.amountCents === 9000);
  check("Recibo generado", state.documents.some((d) => d.sourceId === mv?.id));
}

section("Flujo D · Caja");
{
  company = "ashir";
  const r = actions.addCashOperation({ direction: "salida", concept: "x", party: "y", reference: "z", amountCents: 100, time: "10:00" });
  check("ASHIR no registra operaciones de caja", !r.ok);
  company = "apsara";
  const r2 = actions.addCashOperation({ direction: "salida", concept: "Gasto", party: "Interno", reference: "OP-1", amountCents: 100, time: "10:00" });
  check("APSARA registra operación de caja", r2.ok);
  const cut = actions.saveCashCut("2026-11-25", 123, "nota", 123, 0);
  check("Corte guardado con documento", cut.ok && state.documents.some((d) => d.id === "corte-caja--apsara~2026-11-25"));
}

section("Restablecimiento");
{
  actions.reset();
  check("Reset restaura fixtures", state.collections.length === buildDemoState().collections.length);
}

console.log(`\n${passed} verificaciones correctas · ${failed} fallidas`);
if (failed) process.exit(1);
