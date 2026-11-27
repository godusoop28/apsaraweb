/**
 * Datos 100% ficticios y deterministas para la demostración de Apsara.
 * Fecha de corte fija: 2026-11-25. Ningún nombre, saldo o documento es real.
 */
import { addDays, addMonths, CUTOFF, diffDays, monthlyRate, weekday } from "./format";
import { buildSchedule } from "./schedule";
import type {
  AuditEvent,
  CashCut,
  CashMovement,
  Channel,
  Client,
  Collection,
  Contact,
  Credit,
  DemoState,
  DemoUser,
  DocumentRecord,
  Guarantee,
  Guarantor,
  Installment,
  Investment,
  InvestmentFrequency,
  InvestmentMovement,
  Investor,
  PermissionAction,
  PermissionMatrix,
  PlanMode,
  Promoter,
  Rate,
  Role,
} from "./types";

export const DEMO_VERSION = 3;
export const CASH_HISTORY_START = "2026-09-01";
export const OPERATORS = ["Operador demo", "Cobranza demo", "Caja demo"];

const STATES = ["Jalisco", "Jalisco", "Jalisco", "Michoacán", "Nayarit", "Colima"];
const MUNIS = ["Zapopan", "Guadalajara", "Tlaquepaque", "Tonalá", "Tlajomulco", "Zapopan"];
const COLONIES = ["Col. Jardines Demo", "Col. Arboledas Demo", "Col. Centro Demo", "Col. Mirador Demo", "Col. Las Fuentes Demo", "Col. Del Bosque Demo"];

function contact(i: number, slug: string): Contact {
  const tail = String(1000 + ((i * 7919) % 9000)).slice(0, 4);
  return {
    home: i % 3 === 0 ? `33 **** ${tail}` : "",
    work: i % 4 === 1 ? `33 **** ${String((Number(tail) + 311) % 10000).padStart(4, "0")}` : "",
    mobile: `33 **** ${tail}`,
    whatsapp: `33 **** ${tail}`,
    email: `${slug}@example.com`,
  };
}
function address(i: number) {
  return {
    street: `Calle Ficticia ${100 + i * 17} #${(i * 37) % 900 + 10}`,
    colony: COLONIES[i % COLONIES.length],
    municipality: MUNIS[i % MUNIS.length],
    state: STATES[i % STATES.length],
    zip: `45${String((i * 131) % 1000).padStart(3, "0")}`,
  };
}

const CLIENT_SEED: [string, "f" | "m", "Mujer" | "Hombre" | null][] = [
  ["Andrea Solís Demo", "f", "Mujer"],
  ["Comercial Horizonte Demo S.A. de C.V.", "m", null],
  ["Roberto Cázares Demo", "f", "Hombre"],
  ["Transportes Altamira Demo S.A. de C.V.", "m", null],
  ["Lucía Fernández Demo", "f", "Mujer"],
  ["Grupo Agrícola Valle Demo S.P.R.", "m", null],
  ["Héctor Navarro Demo", "f", "Hombre"],
  ["Distribuidora Occidente Demo S.A.", "m", null],
  ["Mariana Quiroz Demo", "f", "Mujer"],
  ["Constructora Bosque Demo S.A. de C.V.", "m", null],
  ["Jorge Ibarra Demo", "f", "Hombre"],
  ["Servicios Médicos Arcoíris Demo", "m", null],
  ["Patricia Lozano Demo", "f", "Mujer"],
  ["Inmobiliaria Cumbres Demo S.A.", "m", null],
  ["Daniel Ortega Demo", "f", "Hombre"],
  ["Taller Automotriz Centauro Demo", "m", null],
  ["Verónica Salgado Demo", "f", "Mujer"],
  ["Cliente Demo 18", "f", "Hombre"],
];

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/(^\.|\.$)/g, "")
    .slice(0, 24);
}

function buildClients(): Client[] {
  return CLIENT_SEED.map(([name, t, sex], idx) => {
    const i = idx + 1;
    const letters = name.replace(/[^A-Z]/g, "").padEnd(4, "X").slice(0, 4);
    const birthYear = 1968 + ((i * 7) % 30);
    return {
      id: `cl${String(i).padStart(2, "0")}`,
      key: `CL-D${String(i).padStart(3, "0")}`,
      name,
      personType: t === "f" ? "Persona física" : "Persona moral",
      sex: sex ?? undefined,
      birthDate: t === "f" ? `${birthYear}-${String(((i * 5) % 12) + 1).padStart(2, "0")}-${String(((i * 11) % 27) + 1).padStart(2, "0")}` : undefined,
      birthPlace: t === "f" ? MUNIS[i % MUNIS.length] + ", " + STATES[i % STATES.length] : undefined,
      rfc: `${letters}${String(birthYear).slice(2)}****${t === "f" ? "" : ""}`.slice(0, 13),
      curp: t === "f" ? `${letters}${String(birthYear).slice(2)}****${sex === "Mujer" ? "M" : "H"}JC****` : "No aplica",
      contact: contact(i, slugify(name)),
      address: address(i),
      notes: "Registro ficticio para demostración.",
      createdAt: addMonths("2023-06-01", i),
    };
  });
}

const PROMOTERS: Promoter[] = [
  { id: "pr1", key: "PR-D01", name: "Promotor Demo A", commissionPct: 1.0 },
  { id: "pr2", key: "PR-D02", name: "Promotor Demo B", commissionPct: 0.75 },
  { id: "pr3", key: "PR-D03", name: "Promotor Demo C", commissionPct: 0.5 },
];

interface CreditSeed {
  client: number;
  channel: Channel;
  mode: PlanMode;
  principal: number;
  term: number;
  rate: Rate;
  start: string;
  overdue?: number; // número de vencimientos (meses) sin pagar antes del corte
  partialToday?: number; // pago parcial registrado el día de corte (pesos)
  gps?: number;
  promoters?: string[];
}

const m = (v: number): Rate => ({ value: v, period: "mensual" });
const a = (v: number): Rate => ({ value: v, period: "anual" });

const CREDIT_SEED: CreditSeed[] = [
  { client: 1, channel: "efectivo", mode: "capital_total", principal: 120000, term: 24, rate: a(20), start: "2026-03-25", overdue: 1, gps: 3800, promoters: ["pr1"] },
  { client: 2, channel: "transferencia", mode: "pago_fijo", principal: 250000, term: 36, rate: m(2.5), start: "2025-08-10", promoters: ["pr2"] },
  { client: 3, channel: "efectivo", mode: "saldos_insolutos", principal: 80000, term: 12, rate: m(3), start: "2026-02-15", overdue: 2 },
  { client: 4, channel: "transferencia", mode: "capital_total", principal: 500000, term: 48, rate: a(24), start: "2024-11-05", gps: 7000, promoters: ["pr1", "pr3"] },
  { client: 5, channel: "efectivo", mode: "pago_fijo", principal: 45000, term: 12, rate: m(3.5), start: "2025-06-20" },
  { client: 6, channel: "transferencia", mode: "saldos_insolutos", principal: 300000, term: 24, rate: m(2), start: "2025-12-01", promoters: ["pr2"] },
  { client: 7, channel: "efectivo", mode: "pago_fijo", principal: 60000, term: 18, rate: m(3), start: "2026-05-28" },
  { client: 8, channel: "transferencia", mode: "capital_total", principal: 150000, term: 48, rate: m(3), start: "2024-12-04", overdue: 1, gps: 3800 },
  { client: 1, channel: "transferencia", mode: "pago_fijo", principal: 90000, term: 24, rate: m(2.8), start: "2026-07-12" },
  { client: 9, channel: "efectivo", mode: "saldos_insolutos", principal: 35000, term: 6, rate: m(4), start: "2026-01-10" },
  { client: 10, channel: "transferencia", mode: "pago_fijo", principal: 720000, term: 60, rate: a(18), start: "2024-01-15", promoters: ["pr3"] },
  { client: 11, channel: "efectivo", mode: "capital_total", principal: 40000, term: 12, rate: m(3.5), start: "2026-04-27" },
  { client: 12, channel: "transferencia", mode: "saldos_insolutos", principal: 200000, term: 36, rate: m(2.2), start: "2025-03-18", overdue: 3, promoters: ["pr1"] },
  { client: 13, channel: "efectivo", mode: "pago_fijo", principal: 150000, term: 24, rate: m(2.5), start: "2025-11-25", partialToday: 4000, gps: 3800 },
  { client: 14, channel: "transferencia", mode: "pago_fijo", principal: 1200000, term: 60, rate: a(16), start: "2023-09-01", promoters: ["pr2"] },
  { client: 15, channel: "efectivo", mode: "saldos_insolutos", principal: 25000, term: 10, rate: m(4), start: "2025-10-08" },
  { client: 16, channel: "transferencia", mode: "capital_total", principal: 350000, term: 36, rate: m(2), start: "2026-09-03", gps: 7000 },
  { client: 17, channel: "efectivo", mode: "pago_fijo", principal: 70000, term: 12, rate: m(3.2), start: "2026-08-30", overdue: 1 },
  { client: 18, channel: "transferencia", mode: "saldos_insolutos", principal: 180000, term: 24, rate: m(2.4), start: "2026-10-15" },
  { client: 2, channel: "efectivo", mode: "capital_total", principal: 55000, term: 12, rate: m(3), start: "2026-06-22" },
  { client: 5, channel: "transferencia", mode: "pago_fijo", principal: 95000, term: 18, rate: m(2.6), start: "2026-11-02" },
  { client: 10, channel: "transferencia", mode: "saldos_insolutos", principal: 130000, term: 24, rate: m(2.5), start: "2026-11-20", promoters: ["pr1"] },
  { client: 3, channel: "efectivo", mode: "pago_fijo", principal: 20000, term: 6, rate: m(3.5), start: "2026-11-12" },
  { client: 6, channel: "transferencia", mode: "capital_total", principal: 400000, term: 24, rate: m(1.8), start: "2025-05-05", overdue: 1, gps: 7000 },
];

const PLAN_CODE: Record<PlanMode, string> = { capital_total: "PF100", saldos_insolutos: "PF200", pago_fijo: "PF300" };

const NOTES_GENERAL = [
  "Cliente con historial puntual en créditos anteriores (dato ficticio).",
  "Solicita estados de cuenta por correo al cierre de mes.",
  "Expediente digital completo en la demostración.",
  "Crédito a medida: condiciones pactadas con dirección (ejemplo).",
];
const NOTES_COLLECTION = [
  "Prefiere contacto por la mañana.",
  "Confirmar referencia de transferencia antes de aplicar.",
  "Acude a oficina los viernes para pagar en efectivo.",
  "Sin observaciones de cobranza.",
];

function lateFeeFor(balance: number, lateRate: Rate, due: string): number {
  const days = diffDays(CUTOFF, due);
  const months = Math.max(1, Math.ceil(days / 30));
  return Math.round(balance * monthlyRate(lateRate) * months * 0.2);
}

function buildCredits(clients: Client[]) {
  const credits: Credit[] = [];
  const installments: Installment[] = [];
  CREDIT_SEED.forEach((s, idx) => {
    const i = idx + 1;
    const id = `cr${String(i).padStart(2, "0")}`;
    const lateRate = m(5);
    const credit: Credit = {
      id,
      key: `CR-D${String(i).padStart(3, "0")}`,
      clientId: clients[s.client - 1].id,
      channel: s.channel,
      planCode: PLAN_CODE[s.mode],
      mode: s.mode,
      creditType: s.mode === "pago_fijo" ? "Crédito simple" : "Crédito a medida",
      startDate: s.start,
      dueDate: addMonths(s.start, s.term),
      renewalDate: i % 5 === 0 ? addMonths(s.start, s.term + 1) : undefined,
      principalCents: s.principal * 100,
      term: s.term,
      termUnit: "meses",
      rate: s.rate,
      lateRate,
      commissionPct: s.promoters?.length ? PROMOTERS.find((p) => p.id === s.promoters![0])!.commissionPct : undefined,
      promoterIds: s.promoters ?? [],
      notesGeneral: { text: NOTES_GENERAL[i % 4], author: "Operador demo", date: addDays(s.start, 1) },
      notesCollection: { text: NOTES_COLLECTION[i % 4], author: "Cobranza demo", date: addDays(CUTOFF, -((i * 3) % 20)) },
      extraConcepts: [],
    };
    credits.push(credit);

    const rows = buildSchedule({
      creditId: id,
      mode: s.mode,
      principalCents: credit.principalCents,
      term: s.term,
      rate: s.rate,
      startDate: s.start,
      gps: s.gps ? { label: `GPS ${s.start.slice(0, 4)}-${Number(s.start.slice(0, 4)) + 1}`, cents: s.gps * 100 } : undefined,
    });

    const pastDueDates = Array.from(new Set(rows.filter((r) => r.dueDate < CUTOFF).map((r) => r.dueDate))).sort();
    const unpaidFrom = s.overdue ? pastDueDates[pastDueDates.length - s.overdue] : undefined;

    for (const r of rows) {
      if (r.dueDate < CUTOFF) {
        const unpaid = unpaidFrom !== undefined && r.dueDate >= unpaidFrom && r.kind !== "gps";
        if (!unpaid) {
          r.paidCents = r.originalCents;
          let paidAt = addDays(r.dueDate, ((i + r.n) % 4) - 1);
          if (paidAt >= CUTOFF) paidAt = addDays(CUTOFF, -1);
          r.paidAt = paidAt;
        } else {
          r.lateFeeCents = lateFeeFor(r.originalCents, lateRate, r.dueDate);
        }
      }
    }
    // Ejemplo exacto solicitado para CR-D001: capital vencido $5,000, interés vencido $2,000, moratorio $300
    if (i === 1) {
      for (const r of rows) {
        if (r.dueDate < CUTOFF && r.paidCents === 0 && r.kind !== "gps") r.lateFeeCents = r.kind === "capital" ? 30000 : 0;
      }
    }
    if (s.partialToday) {
      let left = s.partialToday * 100;
      for (const r of rows.filter((x) => x.dueDate === CUTOFF).sort((x, y) => (x.kind === "interes" ? -1 : 0) - (y.kind === "interes" ? -1 : 0))) {
        const p = Math.min(left, r.originalCents);
        r.paidCents = p;
        r.paidAt = CUTOFF;
        left -= p;
      }
    }
    installments.push(...rows);
  });
  return { credits, installments };
}

function buildGuarantors(credits: Credit[]): Guarantor[] {
  const names = ["Aval Demo Ramírez", "Aval Demo Torres", "Aval Demo Gutiérrez", "Aval Demo Medina", "Aval Demo Cortés", "Aval Demo Silva", "Aval Demo Peña", "Aval Demo Rosales"];
  return credits
    .filter((_, i) => i % 3 !== 2)
    .slice(0, 14)
    .map((c, i) => ({
      id: `av${i + 1}`,
      creditId: c.id,
      name: names[i % names.length],
      rfc: `AVDM${70 + i}****`,
      curp: `AVDM${70 + i}****HJC****`,
      contact: contact(i + 40, `aval${i + 1}`),
      address: address(i + 3),
    }));
}

function buildGuarantees(credits: Credit[]): Guarantee[] {
  const seeds: [number, Guarantee["type"], string, string, number, Guarantee["status"], Guarantee["risk"]][] = [
    [1, "Vehículo", "Sedán compacto 2022 (ejemplo)", "VIN ****4821", 242100, "Vigente", "Bajo"],
    [2, "Inmueble", "Local comercial 80 m² (ejemplo)", "Folio real ****1290", 680000, "Vigente", "Bajo"],
    [3, "Otro", "Maquinaria ligera (ejemplo)", "Factura ****0331", 95000, "En revisión", "Medio"],
    [4, "Vehículo", "Tractocamión 2020 (ejemplo)", "VIN ****7710", 1150000, "Vigente", "Bajo"],
    [6, "Inmueble", "Terreno agrícola 2 ha (ejemplo)", "Folio real ****5512", 820000, "Vigente", "Medio"],
    [8, "Vehículo", "Camioneta de reparto 2021 (ejemplo)", "VIN ****3398", 310000, "Vigente", "Medio"],
    [11, "Inmueble", "Bodega industrial (ejemplo)", "Folio real ****8873", 1900000, "Vigente", "Bajo"],
    [13, "Otro", "Equipo médico (ejemplo)", "Factura ****2044", 260000, "En revisión", "Alto"],
    [14, "Vehículo", "SUV 2023 (ejemplo)", "VIN ****6102", 410000, "Vigente", "Bajo"],
    [15, "Inmueble", "Departamento 95 m² (ejemplo)", "Folio real ****4407", 2600000, "Vigente", "Bajo"],
    [17, "Vehículo", "Grúa plataforma 2019 (ejemplo)", "VIN ****9035", 520000, "Vigente", "Medio"],
    [24, "Inmueble", "Casa habitación (ejemplo)", "Folio real ****7781", 1350000, "Vigente", "Bajo"],
    [5, "Vehículo", "Motocicleta 2021 (ejemplo)", "VIN ****1150", 52000, "Liberada", "Bajo"],
  ];
  return seeds.map(([ci, type, description, identifier, value, status, risk], i) => ({
    id: `ga${String(i + 1).padStart(2, "0")}`,
    key: `GA-D${String(i + 1).padStart(3, "0")}`,
    creditId: credits[ci - 1].id,
    type,
    description,
    identifier,
    valueCents: value * 100,
    appraisalDate: addDays(credits[ci - 1].startDate, -10),
    documentRef: type === "Inmueble" ? `ESC-D${300 + i}` : type === "Vehículo" ? `FAC-D${500 + i}` : `DOC-D${700 + i}`,
    status,
    risk,
    notes: "Valor de referencia ficticio. Aforo = valor de la garantía contra el préstamo.",
  }));
}

function buildCollections(credits: Credit[], installments: Installment[], clients: Client[]): Collection[] {
  const groups = new Map<string, Installment[]>();
  for (const r of installments) {
    if (!r.paidAt || r.paidCents === 0) continue;
    if (r.paidAt < "2026-05-01") continue;
    const k = `${r.creditId}|${r.paidAt}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const keys = Array.from(groups.keys()).sort((x, y) => x.split("|")[1].localeCompare(y.split("|")[1]) || x.localeCompare(y));
  void clients;
  return keys.map((k, idx) => {
    const [creditId, paidAt] = k.split("|");
    const credit = credits.find((c) => c.id === creditId)!;
    const rows = groups.get(k)!;
    const n = idx + 1;
    return {
      id: `cb${String(n).padStart(4, "0")}`,
      folio: `CB-D${String(1000 + n)}`,
      creditId,
      recordedAt: paidAt,
      paidAt,
      method: credit.channel,
      bank: credit.channel === "transferencia" ? ["Banco Demo Uno", "Banco Demo Dos", "Banco Demo Tres"][n % 3] : undefined,
      reference: credit.channel === "transferencia" ? `REF-D${String(48000 + n * 7)}` : undefined,
      allocations: rows.map((r) => ({ installmentId: r.id, concept: r.concept, dueDate: r.dueDate, toBalanceCents: r.paidCents, toLateFeeCents: 0 })),
      extras: [],
      notes: "",
      status: "Emitido (demo)",
      operator: credit.channel === "efectivo" ? "Caja demo" : "Cobranza demo",
    };
  });
}

const INVESTOR_SEED = [
  "Fondo Familiar Robles Demo",
  "Elena Márquez Demo",
  "Ricardo Velasco Demo",
  "Inversiones Laguna Demo S.A.",
  "Sofía Herrera Demo",
  "Arturo Campos Demo",
  "Patrimonial Cedros Demo",
  "Gabriela Ruiz Demo",
  "Inversionista Demo 09",
];

function buildInvestors(): Investor[] {
  return INVESTOR_SEED.map((name, idx) => ({
    id: `iv${idx + 1}`,
    key: `IN-D${String(idx + 1).padStart(3, "0")}`,
    name,
    personType: /S\.A\.|Fondo|Patrimonial/.test(name) ? "Persona moral" : "Persona física",
    contact: contact(idx + 60, slugify(name)),
    address: address(idx + 8),
    notes: "Inversionista ficticio para demostración.",
    createdAt: addMonths("2024-02-01", idx),
  }));
}

interface InvSeed {
  investor: number;
  principal: number;
  channel: Channel;
  start: string;
  term: number;
  rate: Rate;
  freq: InvestmentFrequency;
  withdrawals?: [string, number][];
  extra?: [string, number][];
}

const INV_SEED: InvSeed[] = [
  { investor: 1, principal: 250000, channel: "transferencia", start: "2025-12-01", term: 24, rate: m(1.75), freq: "Mensual", withdrawals: [["2026-06-01", 50000]] },
  { investor: 2, principal: 400000, channel: "transferencia", start: "2025-04-15", term: 18, rate: m(1.6), freq: "Mensual" },
  { investor: 3, principal: 150000, channel: "transferencia", start: "2026-01-20", term: 12, rate: m(1.5), freq: "Trimestral" },
  { investor: 4, principal: 1000000, channel: "transferencia", start: "2025-07-01", term: 36, rate: a(18), freq: "Mensual", withdrawals: [["2026-07-01", 100000]] },
  { investor: 5, principal: 175000, channel: "efectivo", start: "2026-03-25", term: 12, rate: m(2), freq: "Mensual" },
  { investor: 1, principal: 300000, channel: "transferencia", start: "2026-08-18", term: 12, rate: m(1.7), freq: "Mensual" },
  { investor: 6, principal: 120000, channel: "transferencia", start: "2025-02-10", term: 12, rate: m(1.5), freq: "Al vencimiento" },
  { investor: 7, principal: 600000, channel: "transferencia", start: "2026-05-05", term: 24, rate: a(17), freq: "Trimestral" },
  { investor: 8, principal: 80000, channel: "efectivo", start: "2026-02-10", term: 12, rate: m(1.8), freq: "Mensual", extra: [["2026-11-25", 6000]] },
  { investor: 9, principal: 220000, channel: "transferencia", start: "2026-09-12", term: 18, rate: m(1.65), freq: "Mensual" },
  { investor: 2, principal: 50000, channel: "efectivo", start: "2026-10-05", term: 6, rate: m(1.5), freq: "Mensual" },
  { investor: 4, principal: 500000, channel: "transferencia", start: "2026-11-03", term: 24, rate: a(16.5), freq: "Mensual" },
];

function buildInvestments() {
  const investments: Investment[] = [];
  const movements: Omit<InvestmentMovement, "id" | "folio">[] = [];
  INV_SEED.forEach((s, idx) => {
    const id = `in${String(idx + 1).padStart(2, "0")}`;
    investments.push({
      id,
      key: `INV-D${String(idx + 1).padStart(3, "0")}`,
      investorId: `iv${s.investor}`,
      principalCents: s.principal * 100,
      channel: s.channel,
      startDate: s.start,
      dueDate: addMonths(s.start, s.term),
      term: s.term,
      rate: s.rate,
      frequency: s.freq,
      notes: "Condiciones de ejemplo. Rendimientos ilustrativos, no calculados con reglas reales.",
    });
    const base = { investmentId: id, method: s.channel, status: "Emitido (demo)" as const, notes: "" };
    const ref = (d: string) => (s.channel === "transferencia" ? { bank: "Banco Demo Uno", reference: `INV-REF-${d.replace(/-/g, "")}` } : {});
    movements.push({ ...base, type: "Aportación", recordedAt: s.start, paidAt: s.start, amountCents: s.principal * 100, ...ref(s.start) });
    for (const [d, amt] of s.extra ?? []) movements.push({ ...base, type: "Aportación", recordedAt: d, paidAt: d, amountCents: amt * 100, notes: "Aportación adicional (ejemplo)", ...ref(d) });
    const step = s.freq === "Mensual" ? 1 : s.freq === "Trimestral" ? 3 : s.term;
    let capital = s.principal * 100;
    for (let k = step; k <= s.term; k += step) {
      const d = addMonths(s.start, k);
      if (d > CUTOFF) break;
      for (const [wd, amt] of s.withdrawals ?? []) if (wd <= d && wd > addMonths(s.start, k - step)) capital -= amt * 100;
      const rend = Math.round(capital * monthlyRate(s.rate) * step);
      movements.push({ ...base, type: "Rendimiento", recordedAt: d, paidAt: d, amountCents: rend, ...ref(d) });
    }
    for (const [d, amt] of s.withdrawals ?? []) movements.push({ ...base, type: "Retiro de capital", recordedAt: d, paidAt: d, amountCents: amt * 100, notes: "Retiro parcial solicitado (ejemplo)", ...ref(d) });
  });
  movements.sort((x, y) => x.paidAt.localeCompare(y.paidAt));
  const investmentMovements: InvestmentMovement[] = movements.map((mv, i) => ({ ...mv, id: `im${String(i + 1).padStart(3, "0")}`, folio: `MI-D${String(500 + i + 1)}` }));
  return { investments, investmentMovements };
}

function buildCash(
  credits: Credit[],
  clients: Client[],
  collections: Collection[],
  investments: Investment[],
  investors: Investor[],
  invMovs: InvestmentMovement[],
) {
  type Raw = Omit<CashMovement, "id" | "folio">;
  const raw: Raw[] = [];
  const clientName = (creditId: string) => clients.find((c) => c.id === credits.find((x) => x.id === creditId)!.clientId)!.name;
  for (const c of collections) {
    if (c.method !== "efectivo" || c.paidAt < CASH_HISTORY_START) continue;
    const credit = credits.find((x) => x.id === c.creditId)!;
    const amt = c.allocations.reduce((s, a2) => s + a2.toBalanceCents + a2.toLateFeeCents, 0);
    raw.push({ date: c.paidAt, time: "10:15", direction: "entrada", origin: "Cobro", concept: `Cobro ${credit.key}`, party: clientName(c.creditId), reference: c.folio, sourceType: "collection", sourceId: c.id, amountCents: amt, operator: "Caja demo" });
  }
  for (const cr of credits) {
    if (cr.channel !== "efectivo" || cr.startDate < CASH_HISTORY_START) continue;
    raw.push({ date: cr.startDate, time: "12:30", direction: "salida", origin: "Desembolso", concept: `Desembolso ${cr.key}`, party: clientName(cr.id), reference: cr.key, sourceType: "credit", sourceId: cr.id, amountCents: cr.principalCents, operator: "Caja demo" });
  }
  for (const mv of invMovs) {
    if (mv.method !== "efectivo" || mv.paidAt < CASH_HISTORY_START) continue;
    const inv = investments.find((x) => x.id === mv.investmentId)!;
    const investor = investors.find((x) => x.id === inv.investorId)!;
    raw.push({
      date: mv.paidAt,
      time: mv.type === "Aportación" ? "11:05" : "13:20",
      direction: mv.type === "Aportación" ? "entrada" : "salida",
      origin: mv.type === "Aportación" ? "Inversión" : mv.type === "Rendimiento" ? "Rendimiento" : "Retiro",
      concept: `${mv.type} ${inv.key}`,
      party: investor.name,
      reference: mv.folio,
      sourceType: "investmentMovement",
      sourceId: mv.id,
      amountCents: mv.amountCents,
      operator: "Caja demo",
    });
  }
  raw.push({ date: CUTOFF, time: "16:40", direction: "salida", origin: "Ajuste", concept: "Gastos varios de oficina (ejemplo)", party: "Apsara (interno)", reference: "AJ-D014", amountCents: 150000, operator: "Caja demo" });
  // Gastos semanales de ejemplo
  for (let d = CASH_HISTORY_START; addDays(d, 1) < CUTOFF; d = addDays(d, 7)) {
    raw.push({ date: addDays(d, 1), time: "09:30", direction: "salida", origin: "Ajuste", concept: "Papelería y mensajería (ejemplo)", party: "Apsara (interno)", reference: `AJ-D${d.slice(5, 7)}${d.slice(8)}`, amountCents: 85000, operator: "Caja demo" });
  }
  raw.sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));

  // Traspasos a banco para mantener un saldo operativo; el saldo al cierre del 24/11 queda en $35,000.00
  const opening = 3_000_000;
  const out: Raw[] = [];
  let bal = opening;
  const before = raw.filter((r) => r.date < CUTOFF);
  const today = raw.filter((r) => r.date >= CUTOFF);
  let cursor = CASH_HISTORY_START;
  let ti = 0;
  const flushDay = (day: string) => {
    while (ti < before.length && before[ti].date === day) {
      const r = before[ti++];
      if (r.direction === "salida" && bal - r.amountCents < 500000) {
        const need = Math.ceil((r.amountCents - bal + 1_500_000) / 100000) * 100000;
        out.push({ date: day, time: "08:45", direction: "entrada", origin: "Traspaso", concept: "Fondeo de caja desde banco (ejemplo)", party: "Apsara (interno)", reference: `TB-D${day.replace(/-/g, "").slice(2)}`, amountCents: need, operator: "Caja demo" });
        bal += need;
      }
      out.push(r);
      bal += r.direction === "entrada" ? r.amountCents : -r.amountCents;
    }
    const isLast = day === addDays(CUTOFF, -1);
    if (isLast) {
      const diff = bal - 3_500_000;
      if (diff !== 0)
        out.push({ date: day, time: "19:00", direction: diff > 0 ? "salida" : "entrada", origin: "Traspaso", concept: diff > 0 ? "Depósito a banco (ejemplo)" : "Fondeo de caja desde banco (ejemplo)", party: "Apsara (interno)", reference: `TB-D${day.replace(/-/g, "").slice(2)}`, amountCents: Math.abs(diff), operator: "Caja demo" });
      bal = 3_500_000;
    } else if (weekday(day) === 5 && bal > 4_000_000) {
      const amt = Math.floor((bal - 3_000_000) / 100000) * 100000;
      out.push({ date: day, time: "18:30", direction: "salida", origin: "Traspaso", concept: "Depósito a banco (ejemplo)", party: "Apsara (interno)", reference: `TB-D${day.replace(/-/g, "").slice(2)}`, amountCents: amt, operator: "Caja demo" });
      bal -= amt;
    }
  };
  while (cursor < CUTOFF) {
    flushDay(cursor);
    cursor = addDays(cursor, 1);
  }
  out.push(...today);
  const cashMovements: CashMovement[] = out.map((r, i) => ({ ...r, id: `cj${String(i + 1).padStart(4, "0")}`, folio: `CJ-D${String(2000 + i + 1)}` }));
  return { cashMovements, cashOpeningCents: opening };
}

function buildCuts(cash: CashMovement[], opening: number): CashCut[] {
  const cuts: CashCut[] = [];
  let bal = opening;
  const byDay = new Map<string, number>();
  for (const c of cash) byDay.set(c.date, (byDay.get(c.date) ?? 0) + (c.direction === "entrada" ? c.amountCents : -c.amountCents));
  for (let d = CASH_HISTORY_START; d < CUTOFF; d = addDays(d, 1)) {
    bal += byDay.get(d) ?? 0;
    const wd = weekday(d);
    if (wd === 0 || d < "2026-10-01") continue;
    const diff = wd === 3 && d.endsWith("8") ? -5000 : 0;
    cuts.push({ id: `cc-${d}`, date: d, countedCents: bal + diff, status: "Cerrado (demo)", operator: "Caja demo", notes: diff ? "Diferencia menor documentada (ejemplo)." : "" });
  }
  return cuts;
}

const ROLES: Role[] = ["Administrador", "Operación", "Cobranza", "Consulta/Dirección"];
export const PERMISSION_MODULES = ["Panel ejecutivo", "Créditos", "Clientes", "Garantías", "Cobranza", "Inversiones", "Caja", "Documentos", "Reportes", "Configuración"];
export const SENSITIVE_MODULES = ["Cobranza", "Inversiones", "Caja"];

function buildPermissions(): PermissionMatrix {
  const mtx = {} as PermissionMatrix;
  for (const role of ROLES) {
    mtx[role] = {};
    for (const mod of PERMISSION_MODULES) {
      const all = role === "Administrador";
      const set = (v: boolean, c = v, e = v, x = v, f = false): Record<PermissionAction, boolean> => ({ ver: v, crear: c, editar: e, exportar: x, configurar: f });
      let p: Record<PermissionAction, boolean>;
      if (all) p = set(true, true, true, true, true);
      else if (role === "Operación") p = mod === "Configuración" ? set(false) : set(true, true, true, true);
      else if (role === "Cobranza") p = ["Cobranza", "Clientes", "Créditos", "Documentos", "Panel ejecutivo"].includes(mod) ? set(true, mod === "Cobranza", mod === "Cobranza", true) : set(mod !== "Configuración", false, false, false);
      else p = mod === "Configuración" ? set(false) : set(true, false, false, true);
      mtx[role][mod] = p;
    }
  }
  return mtx;
}

const USERS: DemoUser[] = [
  { id: "u1", username: "admin.demo", name: "Administrador Demo", role: "Administrador", email: "admin.demo@example.com", status: "Activo", createdAt: "2026-01-10", lastActivity: "2026-11-25 09:12" },
  { id: "u2", username: "operacion.demo", name: "Operador Demo", role: "Operación", email: "operacion.demo@example.com", status: "Activo", createdAt: "2026-01-12", lastActivity: "2026-11-25 10:41" },
  { id: "u3", username: "cobranza.demo", name: "Cobranza Demo", role: "Cobranza", email: "cobranza.demo@example.com", status: "Activo", createdAt: "2026-02-03", lastActivity: "2026-11-25 11:05" },
  { id: "u4", username: "caja.demo", name: "Caja Demo", role: "Operación", email: "caja.demo@example.com", status: "Activo", createdAt: "2026-03-18", lastActivity: "2026-11-24 18:55" },
  { id: "u5", username: "direccion.demo", name: "Dirección Demo", role: "Consulta/Dirección", email: "direccion.demo@example.com", status: "Activo", createdAt: "2026-04-01", lastActivity: "2026-11-22 13:30" },
  { id: "u6", username: "socio.demo", name: "Socio Demo", role: "Consulta/Dirección", email: "socio.demo@example.com", status: "Suspendido", createdAt: "2026-05-20", lastActivity: "2026-10-30 17:02" },
];

function buildDocuments(credits: Credit[], collections: Collection[], invMovs: InvestmentMovement[]): DocumentRecord[] {
  const lastCollections = collections.slice(-2);
  const rend = invMovs.find((x) => x.investmentId === "in05" && x.type === "Rendimiento" && x.paidAt === CUTOFF) ?? invMovs[0];
  const list: [DocumentRecord["type"], string, string][] = [
    ["solicitud", "cr21", credits[20].startDate],
    ["pagare", "cr21", credits[20].startDate],
    ["solicitud", "cr23", credits[22].startDate],
    ["pagare", "cr23", credits[22].startDate],
    ["pagare", "cr01", credits[0].startDate],
    ["estado-credito", "cr01", CUTOFF],
    ["estado-credito", "cr13", CUTOFF],
    ["recibo-cobro", lastCollections[0].id, lastCollections[0].paidAt],
    ["recibo-cobro", lastCollections[1].id, lastCollections[1].paidAt],
    ["estado-inversion", "in01", CUTOFF],
    ["recibo-inversion", rend.id, rend.paidAt],
    ["corte-caja", addDays(CUTOFF, -1), addDays(CUTOFF, -1)],
  ];
  return list.map(([type, sourceId, date]) => ({ id: `${type}--${sourceId}`, type, sourceId, date, version: "v1.0", status: "Generado (demo)" }));
}

function buildAudit(): AuditEvent[] {
  const ev: [string, string, string, string, string, string, AuditEvent["result"]][] = [
    ["2026-11-25 09:12", "Administrador Demo", "Sesión", "Inicio de sesión (demo)", "—", "Acceso a entorno de demostración", "Consulta"],
    ["2026-11-25 09:40", "Caja Demo", "Cobranza", "Cobro registrado", "CR-D014", "Pago parcial en efectivo de $4,000.00", "Éxito (demo)"],
    ["2026-11-25 10:05", "Caja Demo", "Inversiones", "Aportación registrada", "INV-D009", "Aportación adicional en efectivo", "Éxito (demo)"],
    ["2026-11-25 10:41", "Operador Demo", "Créditos", "Consulta de expediente", "CR-D001", "Consulta de estado de cuenta", "Consulta"],
    ["2026-11-25 13:20", "Caja Demo", "Inversiones", "Pago de rendimiento", "INV-D005", "Rendimiento mensual en efectivo", "Éxito (demo)"],
    ["2026-11-24 19:00", "Caja Demo", "Caja", "Corte diario cerrado", "CC-20261124", "Corte sin diferencias (demo)", "Éxito (demo)"],
    ["2026-11-20 12:10", "Operador Demo", "Créditos", "Alta de crédito", "CR-D022", "Crédito por transferencia", "Éxito (demo)"],
    ["2026-11-12 12:30", "Operador Demo", "Créditos", "Alta de crédito", "CR-D023", "Desembolso en efectivo", "Éxito (demo)"],
    ["2026-11-03 11:00", "Operador Demo", "Inversiones", "Alta de inversión", "INV-D012", "Inversión por transferencia", "Éxito (demo)"],
    ["2026-06-01 10:30", "Operador Demo", "Inversiones", "Retiro de capital", "INV-D001", "Retiro parcial de $50,000.00", "Éxito (demo)"],
  ];
  return ev.map(([at, actor, module, action, folio, detail, result], i) => ({ id: `ev${i + 1}`, at, actor, module, action, folio, detail, result }));
}

export function buildDemoState(): DemoState {
  const clients = buildClients();
  const { credits, installments } = buildCredits(clients);
  const guarantors = buildGuarantors(credits);
  const guarantees = buildGuarantees(credits);
  const collections = buildCollections(credits, installments, clients);
  const investors = buildInvestors();
  const { investments, investmentMovements } = buildInvestments();
  const { cashMovements, cashOpeningCents } = buildCash(credits, clients, collections, investments, investors, investmentMovements);
  const cashCuts = buildCuts(cashMovements, cashOpeningCents);
  return {
    version: DEMO_VERSION,
    clients,
    guarantors,
    promoters: PROMOTERS,
    credits,
    installments,
    guarantees,
    collections,
    investors,
    investments,
    investmentMovements,
    cashMovements,
    cashOpeningCents,
    cashCuts,
    documents: buildDocuments(credits, collections, investmentMovements),
    audit: buildAudit(),
    users: USERS,
    permissions: buildPermissions(),
    seq: {
      collection: collections.length,
      cash: cashMovements.length,
      invMov: investmentMovements.length,
      credit: credits.length,
      client: clients.length,
      investor: investors.length,
      investment: investments.length,
      guarantee: guarantees.length,
      audit: 10,
    },
  };
}

export const ROLES_LIST = ROLES;
