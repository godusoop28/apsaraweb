/**
 * Datos 100% SINTÉTICOS y deterministas, creados desde cero para la demostración.
 * No provienen de ninguna base real ni son registros anonimizados.
 * Dos empresas: APSARA (perfil demo con caja física) y ASHIR (perfil demo orientado a transferencias).
 * Fecha de corte fija: 2026-11-25.
 */
import { addDays, addMonths, CUTOFF, diffDays, monthlyRate, weekday } from "./format";
import { buildSchedule } from "./schedule";
import type {
  Address,
  AuditEvent,
  Bank,
  CashCut,
  CashMovement,
  CatalogItem,
  CatalogName,
  Client,
  ClientDocument,
  ClientReference,
  Collection,
  CompanyId,
  CompanyProfile,
  CompanySeq,
  Contact,
  Credit,
  DemoState,
  DemoUser,
  DocStatus,
  DocumentRecord,
  EconomicProfile,
  EmploymentProfile,
  FinancialAccount,
  Guarantee,
  Installment,
  Investment,
  InvestmentFrequency,
  InvestmentMovement,
  Investor,
  InvestorBeneficiary,
  PaymentMethod,
  PermissionAction,
  PermissionMatrix,
  PlanMode,
  Promoter,
  Rate,
  RelatedPerson,
  Role,
  VehicleDetails,
} from "./types";

export const DEMO_VERSION = 4;
export const CASH_HISTORY_START = "2026-09-01";
export const OPERATORS = ["Operador demo", "Cobranza demo", "Caja demo"];

/* ====================================================================== */
/* Empresas (perfiles provisionales, pendientes de aprobación)            */
/* ====================================================================== */
export const COMPANIES: CompanyProfile[] = [
  {
    id: "apsara",
    name: "APSARA (demo)",
    shortName: "APSARA",
    folioPrefix: "AP",
    cashEnabled: true,
    taxFieldsEnabled: false,
    withholdingFieldsEnabled: false,
    demoVatPct: null,
    demoWithholdingPct: null,
    defaultPaymentMethod: "efectivo",
    configurationStatus: "pending-validation",
    notes: "Perfil provisional: la documentación de la demo indica operación con caja física. Pendiente de aprobación.",
  },
  {
    id: "ashir",
    name: "ASHIR (demo)",
    shortName: "ASHIR",
    folioPrefix: "AS",
    cashEnabled: false,
    taxFieldsEnabled: true,
    withholdingFieldsEnabled: true,
    demoVatPct: null,
    demoWithholdingPct: null,
    defaultPaymentMethod: "transferencia",
    configurationStatus: "pending-validation",
    notes: "Perfil provisional orientado a transferencias. Los campos fiscales se muestran como opcionales; ningún porcentaje está definido.",
  },
];

const STATES = ["Jalisco", "Jalisco", "Jalisco", "Michoacán", "Nayarit", "Colima"];
const MUNIS = ["Zapopan", "Guadalajara", "Tlaquepaque", "Tonalá", "Tlajomulco", "Zapopan"];
const COLONIES = ["Col. Jardines Demo", "Col. Arboledas Demo", "Col. Centro Demo", "Col. Mirador Demo", "Col. Las Fuentes Demo", "Col. Del Bosque Demo"];
const pad = (n: number, w = 3) => String(n).padStart(w, "0");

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
function address(i: number): Address {
  return {
    street: `Calle Ficticia ${100 + i * 17} #${((i * 37) % 900) + 10}`,
    colony: COLONIES[i % COLONIES.length],
    municipality: MUNIS[i % MUNIS.length],
    state: STATES[i % STATES.length],
    zip: `45${String((i * 131) % 1000).padStart(3, "0")}`,
  };
}
function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/(^\.|\.$)/g, "")
    .slice(0, 24);
}

const m = (v: number): Rate => ({ value: v, period: "mensual" });
const a = (v: number): Rate => ({ value: v, period: "anual" });

/* ---------- Checklist documental reutilizable ---------- */
export const CLIENT_DOC_TEMPLATE: [string, ClientDocument["group"]][] = [
  ["Identificación oficial", "Identificación"],
  ["Anverso", "Identificación"],
  ["Reverso", "Identificación"],
  ["Pasaporte", "Identificación"],
  ["Licencia", "Identificación"],
  ["Comprobante de domicilio", "Domicilio"],
  ["Recibo de luz", "Domicilio"],
  ["Recibo de agua", "Domicilio"],
  ["Teléfono", "Domicilio"],
  ["Predial", "Domicilio"],
  ["RFC", "Fiscal"],
  ["CURP", "Fiscal"],
  ["Constancia fiscal", "Fiscal"],
  ["Estados de cuenta", "Financiero"],
  ["Documentación del aval", "Aval"],
  ["Documentación de garantías", "Garantías"],
];
const DOC_CYCLE: DocStatus[] = ["Disponible", "Disponible", "Disponible", "Pendiente", "Disponible", "En revisión", "No aplica"];

function docsFor(seed: number, complete: boolean, extra: [string, ClientDocument["group"]][] = []): ClientDocument[] {
  return [...CLIENT_DOC_TEMPLATE, ...extra].map(([label, group], j) => ({
    id: `d${j}`,
    label,
    group,
    status: complete ? (label === "Pasaporte" ? "No aplica" : "Disponible") : DOC_CYCLE[(seed * 3 + j) % DOC_CYCLE.length],
    updatedAt: addDays(CUTOFF, -((seed * 11 + j * 5) % 200)),
  }));
}

const OCCUPATIONS = ["Comerciante", "Ingeniera civil", "Transportista", "Contador", "Médica general", "Productor agrícola", "Diseñador", "Administradora"];
const INDUSTRIES = ["Comercio al por menor", "Construcción", "Transporte de carga", "Servicios profesionales", "Salud", "Agricultura", "Manufactura ligera", "Servicios inmobiliarios"];

function employment(i: number): EmploymentProfile {
  return {
    education: ["Licenciatura", "Preparatoria", "Maestría", "Carrera técnica"][i % 4],
    occupation: OCCUPATIONS[i % OCCUPATIONS.length],
    experience: `${3 + (i % 18)} años`,
    activity: INDUSTRIES[(i + 2) % INDUSTRIES.length],
    company: `Empresa Ficticia ${String.fromCharCode(65 + (i % 26))} Demo`,
    industry: INDUSTRIES[i % INDUSTRIES.length],
    address: address(i + 20),
    phone: `33 **** ${String(2000 + i * 13).slice(0, 4)}`,
    extension: String(100 + i),
    website: `www.empresa-demo-${i}.example`,
    email: `contacto${i}@empresa-demo.example`,
  };
}
function economic(i: number, moral: boolean): EconomicProfile {
  const base = moral ? 2_400_000_00 : 360_000_00;
  return {
    annualSalaryCents: Math.round(base * (0.7 + ((i * 13) % 9) / 10)),
    bonusCents: moral ? 0 : Math.round(base * 0.05),
    profitSharingCents: moral ? 0 : Math.round(base * 0.03),
    otherIncomeCents: (i % 3) * 48_000_00,
    fundsOrigin: ["Actividad empresarial", "Sueldos y salarios", "Rentas", "Ahorro personal"][i % 4],
  };
}
function references(i: number): ClientReference[] {
  const names = ["Referencia Demo Alfa", "Referencia Demo Beta", "Referencia Demo Gamma"];
  const rels = ["Familiar", "Comercial", "Personal"];
  return names.slice(0, 1 + (i % 3)).map((name, k) => ({
    id: `rf${k + 1}`,
    name,
    relation: rels[k],
    yearsKnown: `${2 + ((i + k) % 12)} años`,
    address: address(i + 30 + k),
    phones: `33 **** ${String(3000 + i * 7 + k).slice(0, 4)}`,
    whatsapp: `33 **** ${String(3000 + i * 7 + k).slice(0, 4)}`,
    email: `${slugify(name)}${i}@example.com`,
    contact: k === 1 ? "Gerencia de compras (ficticio)" : undefined,
    position: k === 1 ? "Gerente" : undefined,
  }));
}

/* ====================================================================== */
/* Semillas por empresa                                                   */
/* ====================================================================== */
type ClientSeed = [string, "f" | "m", "Mujer" | "Hombre" | null];

interface CreditSeed {
  client: number;
  channel: PaymentMethod;
  mode: PlanMode;
  principal: number;
  term: number;
  rate: Rate;
  start: string;
  overdue?: number;
  partialToday?: number;
  gps?: number;
  promoters?: string[];
  renewal?: boolean;
}

type GuaranteeSeed = [number, Guarantee["type"], string, string, number, Guarantee["status"], Guarantee["risk"], VehicleDetails?];

interface InvSeed {
  investor: number;
  principal: number;
  channel: PaymentMethod;
  start: string;
  term: number;
  rate: Rate;
  freq: InvestmentFrequency;
  type?: string;
  withdrawals?: [string, number][];
  extra?: [string, number][];
  /** Retención de ejemplo capturada manualmente (no calculada). */
  sampleWithholding?: number;
}

interface CompanySeedSet {
  id: CompanyId;
  P: string;
  idp: string;
  clients: ClientSeed[];
  credits: CreditSeed[];
  guarantees: GuaranteeSeed[];
  investors: string[];
  investments: InvSeed[];
  banks: Omit<Bank, "companyId">[];
  accounts: Omit<FinancialAccount, "companyId">[];
  promoters: Omit<Promoter, "companyId">[];
}

const veh = (vehicleType: string, brand: string, model: string, year: number, tail: string): VehicleDetails => ({
  vehicleType,
  brand,
  model,
  year,
  serial: `DEMO${year}VIN****${tail}`,
  engine: `MTR-****${tail}`,
  plates: `DEMO-${tail.slice(0, 3)}`,
  invoice: `FAC-DEMO-${tail}`,
});

const APSARA_SEED: CompanySeedSet = {
  id: "apsara",
  P: "AP",
  idp: "",
  clients: [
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
  ],
  credits: [
    { client: 1, channel: "efectivo", mode: "capital_total", principal: 120000, term: 24, rate: a(20), start: "2026-03-25", overdue: 1, gps: 3800, promoters: ["pr1"] },
    { client: 2, channel: "transferencia", mode: "pago_fijo", principal: 250000, term: 36, rate: m(2.5), start: "2025-08-10", promoters: ["pr2"] },
    { client: 3, channel: "efectivo", mode: "saldos_insolutos", principal: 80000, term: 12, rate: m(3), start: "2026-02-15", overdue: 2 },
    { client: 4, channel: "transferencia", mode: "capital_total", principal: 500000, term: 48, rate: a(24), start: "2024-11-05", gps: 7000, promoters: ["pr1", "pr3"] },
    { client: 5, channel: "efectivo", mode: "pago_fijo", principal: 45000, term: 12, rate: m(3.5), start: "2025-06-20", renewal: true },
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
  ],
  guarantees: [
    [1, "Vehículo", "Sedán compacto 2022 (ejemplo)", "VIN ****4821", 242100, "Vigente", "Bajo", veh("Automóvil", "Marca Demo A", "Sedán compacto", 2022, "4821")],
    [1, "Otro", "Equipo de cómputo y mobiliario (ejemplo)", "Factura ****1180", 38000, "Vigente", "Medio"],
    [2, "Inmueble", "Local comercial 80 m² (ejemplo)", "Folio real ****1290", 680000, "Vigente", "Bajo"],
    [3, "Maquinaria", "Maquinaria ligera (ejemplo)", "Factura ****0331", 95000, "En revisión", "Medio"],
    [4, "Vehículo", "Tractocamión 2020 (ejemplo)", "VIN ****7710", 1150000, "Vigente", "Bajo", veh("Tractocamión", "Marca Demo B", "Quinta rueda", 2020, "7710")],
    [4, "Vehículo", "Caja seca 53 pies (ejemplo)", "VIN ****7715", 320000, "Vigente", "Medio", veh("Remolque", "Marca Demo C", "Caja seca 53'", 2019, "7715")],
    [6, "Inmueble", "Terreno agrícola 2 ha (ejemplo)", "Folio real ****5512", 820000, "Vigente", "Medio"],
    [8, "Vehículo", "Camioneta de reparto 2021 (ejemplo)", "VIN ****3398", 310000, "Vigente", "Medio", veh("Camioneta", "Marca Demo A", "Reparto 3.5 t", 2021, "3398")],
    [11, "Inmueble", "Bodega industrial (ejemplo)", "Folio real ****8873", 1900000, "Vigente", "Bajo"],
    [13, "Maquinaria", "Equipo médico (ejemplo)", "Factura ****2044", 260000, "En revisión", "Alto"],
    [14, "Vehículo", "SUV 2023 (ejemplo)", "VIN ****6102", 410000, "Vigente", "Bajo", veh("SUV", "Marca Demo D", "SUV mediana", 2023, "6102")],
    [15, "Inmueble", "Departamento 95 m² (ejemplo)", "Folio real ****4407", 2600000, "Vigente", "Bajo"],
    [17, "Vehículo", "Grúa plataforma 2019 (ejemplo)", "VIN ****9035", 520000, "Vigente", "Medio", veh("Grúa", "Marca Demo E", "Plataforma", 2019, "9035")],
    [24, "Inmueble", "Casa habitación (ejemplo)", "Folio real ****7781", 1350000, "Vigente", "Bajo"],
    [5, "Vehículo", "Motocicleta 2021 (ejemplo)", "VIN ****1150", 52000, "Liberada", "Bajo", veh("Motocicleta", "Marca Demo F", "Trabajo 150 cc", 2021, "1150")],
  ],
  investors: [
    "Fondo Familiar Robles Demo",
    "Elena Márquez Demo",
    "Ricardo Velasco Demo",
    "Inversiones Laguna Demo S.A.",
    "Sofía Herrera Demo",
    "Arturo Campos Demo",
    "Patrimonial Cedros Demo",
    "Gabriela Ruiz Demo",
    "Inversionista Demo 09",
  ],
  investments: [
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
  ],
  banks: [
    { id: "bk1", key: "AP-BK-01", name: "Banco Demo Uno", branch: "Sucursal Centro Demo", location: "Guadalajara, Jal.", contact: "Ejecutivo Demo Uno", position: "Ejecutivo empresarial", phone: "33 **** 7001" },
    { id: "bk2", key: "AP-BK-02", name: "Banco Demo Dos", branch: "Sucursal Américas Demo", location: "Zapopan, Jal.", contact: "Ejecutiva Demo Dos", position: "Gerente de sucursal", phone: "33 **** 7002" },
  ],
  accounts: [
    { id: "ac1", bankId: "bk1", alias: "Operativa cobranza", masked: "****4410", holder: "APSARA (titular ficticio)", partida: "P-01 (ilustrativa)", openingCents: 185_000_000, status: "Activa" },
    { id: "ac2", bankId: "bk2", alias: "Inversionistas", masked: "****8823", holder: "APSARA (titular ficticio)", partida: "P-02 (ilustrativa)", openingCents: 320_000_000, status: "Activa" },
    { id: "ac3", bankId: "bk1", alias: "Concentradora (depósitos de caja)", masked: "****1057", holder: "APSARA (titular ficticio)", partida: "P-03 (pendiente)", openingCents: 60_000_000, status: "Pendiente de validar" },
  ],
  promoters: [
    { id: "pr1", key: "AP-PR-01", name: "Promotor Demo A", scope: "Créditos", commissionPct: 1.0 },
    { id: "pr2", key: "AP-PR-02", name: "Promotor Demo B", scope: "Créditos", commissionPct: 0.75 },
    { id: "pr3", key: "AP-PR-03", name: "Promotor Demo C", scope: "Créditos", commissionPct: 0.5 },
    { id: "pi1", key: "AP-PI-01", name: "Promotor Inversiones Demo A", scope: "Inversiones", commissionPct: 0.25 },
  ],
};

const ASHIR_SEED: CompanySeedSet = {
  id: "ashir",
  P: "AS",
  idp: "s",
  clients: [
    ["Comercializadora Del Pacífico Demo S.A. de C.V.", "m", null],
    ["Alejandra Domínguez Demo", "f", "Mujer"],
    ["Logística Tapatía Demo S.A.", "m", null],
    ["Fernando Ríos Demo", "f", "Hombre"],
    ["Agroindustrias Los Altos Demo S.P.R.", "m", null],
    ["Claudia Méndez Demo", "f", "Mujer"],
    ["Clínica Dental Sonrisa Demo", "m", null],
    // Mismo nombre que un cliente de APSARA: expedientes independientes por empresa.
    ["Andrea Solís Demo", "f", "Mujer"],
  ],
  credits: [
    { client: 1, channel: "transferencia", mode: "pago_fijo", principal: 400000, term: 36, rate: m(2.2), start: "2025-09-15", promoters: ["spr1"] },
    { client: 2, channel: "transferencia", mode: "saldos_insolutos", principal: 150000, term: 18, rate: m(2.6), start: "2026-03-10", overdue: 1 },
    { client: 3, channel: "transferencia", mode: "capital_total", principal: 850000, term: 48, rate: a(19), start: "2024-10-01", gps: 7000, promoters: ["spr1", "spr2"] },
    { client: 4, channel: "transferencia", mode: "pago_fijo", principal: 60000, term: 12, rate: m(3), start: "2025-11-20", renewal: true },
    { client: 5, channel: "transferencia", mode: "saldos_insolutos", principal: 500000, term: 24, rate: m(2), start: "2026-06-05", promoters: ["spr2"] },
    { client: 6, channel: "transferencia", mode: "pago_fijo", principal: 85000, term: 12, rate: m(3.1), start: "2025-08-28", overdue: 2 },
    { client: 7, channel: "transferencia", mode: "capital_total", principal: 230000, term: 24, rate: m(2.4), start: "2026-08-12" },
    { client: 8, channel: "transferencia", mode: "pago_fijo", principal: 120000, term: 24, rate: m(2.5), start: "2026-02-25", partialToday: 3000 },
    { client: 1, channel: "transferencia", mode: "saldos_insolutos", principal: 300000, term: 12, rate: m(1.9), start: "2026-10-30" },
    { client: 3, channel: "transferencia", mode: "pago_fijo", principal: 45000, term: 6, rate: m(3), start: "2026-05-15" },
  ],
  guarantees: [
    [1, "Inmueble", "Nave comercial 400 m² (ejemplo)", "Folio real ****3320", 1450000, "Vigente", "Bajo"],
    [3, "Vehículo", "Tractocamión 2021 (ejemplo)", "VIN ****5501", 1250000, "Vigente", "Bajo", veh("Tractocamión", "Marca Demo B", "Quinta rueda", 2021, "5501")],
    [3, "Vehículo", "Tractocamión 2018 (ejemplo)", "VIN ****5502", 780000, "Vigente", "Medio", veh("Tractocamión", "Marca Demo G", "Quinta rueda", 2018, "5502")],
    [5, "Maquinaria", "Empacadora industrial (ejemplo)", "Factura ****7781", 690000, "En revisión", "Medio"],
    [7, "Vehículo", "Unidad móvil equipada (ejemplo)", "VIN ****8840", 410000, "Vigente", "Medio", veh("Camioneta", "Marca Demo A", "Van equipada", 2022, "8840")],
    [8, "Vehículo", "Hatchback 2020 (ejemplo)", "VIN ****2214", 175000, "Vigente", "Bajo", veh("Automóvil", "Marca Demo H", "Hatchback", 2020, "2214")],
  ],
  investors: [
    "Fideicomiso Familiar Encino Demo",
    "Mauricio Lara Demo",
    "Rosa Elvira Cantú Demo",
    "Grupo Patrimonial Sierra Demo S.A.",
    // Mismo nombre que un inversionista de APSARA: registros separados.
    "Elena Márquez Demo",
  ],
  investments: [
    { investor: 1, principal: 900000, channel: "transferencia", start: "2025-10-01", term: 24, rate: m(1.6), freq: "Mensual", type: "Inversión a plazo fijo", sampleWithholding: 1250 },
    { investor: 2, principal: 250000, channel: "transferencia", start: "2026-01-15", term: 12, rate: m(1.7), freq: "Mensual", withdrawals: [["2026-08-15", 60000]], type: "Inversión a plazo fijo" },
    { investor: 3, principal: 180000, channel: "transferencia", start: "2025-03-01", term: 12, rate: m(1.5), freq: "Trimestral", type: "Inversión con rendimiento trimestral" },
    { investor: 4, principal: 1500000, channel: "transferencia", start: "2026-04-01", term: 36, rate: a(17.5), freq: "Mensual", type: "Inversión empresarial", sampleWithholding: 2100 },
    { investor: 5, principal: 120000, channel: "transferencia", start: "2026-07-20", term: 12, rate: m(1.55), freq: "Mensual", type: "Inversión a plazo fijo" },
    { investor: 1, principal: 300000, channel: "transferencia", start: "2026-11-10", term: 12, rate: m(1.6), freq: "Al vencimiento", type: "Inversión al vencimiento" },
  ],
  banks: [
    { id: "sbk1", key: "AS-BK-01", name: "Banco Demo Tres", branch: "Sucursal Chapultepec Demo", location: "Guadalajara, Jal.", contact: "Ejecutivo Demo Tres", position: "Banca empresarial", phone: "33 **** 7103" },
    { id: "sbk2", key: "AS-BK-02", name: "Banco Demo Uno", branch: "Sucursal Providencia Demo", location: "Guadalajara, Jal.", contact: "Ejecutiva Demo Cuatro", position: "Ejecutiva de cuenta", phone: "33 **** 7104" },
  ],
  accounts: [
    { id: "sac1", bankId: "sbk1", alias: "Operativa créditos", masked: "****2290", holder: "ASHIR (titular ficticio)", partida: "P-01 (ilustrativa)", openingCents: 240_000_000, status: "Activa" },
    { id: "sac2", bankId: "sbk2", alias: "Inversiones", masked: "****7731", holder: "ASHIR (titular ficticio)", partida: "P-02 · P-04 (cuentas múltiples, por validar)", openingCents: 410_000_000, status: "Activa" },
  ],
  promoters: [
    { id: "spr1", key: "AS-PR-01", name: "Promotora Demo Norte", scope: "Créditos", commissionPct: 0.8 },
    { id: "spr2", key: "AS-PR-02", name: "Promotor Demo Sur", scope: "Créditos", commissionPct: 0.6 },
    { id: "spi1", key: "AS-PI-01", name: "Promotora Inversiones Demo", scope: "Inversiones", commissionPct: 0.3 },
  ],
};

/* ====================================================================== */
/* Constructores                                                          */
/* ====================================================================== */
function buildClients(S: CompanySeedSet): Client[] {
  return S.clients.map(([name, t, sex], idx) => {
    const i = idx + 1;
    const seedN = i + (S.id === "ashir" ? 40 : 0);
    const letters = name.replace(/[^A-Z]/g, "").padEnd(4, "X").slice(0, 4);
    const birthYear = 1968 + ((seedN * 7) % 30);
    const moral = t === "m";
    const complete = i === 1;
    return {
      id: `${S.idp}cl${pad(i, 2)}`,
      companyId: S.id,
      legacyId: String(100 + i),
      key: `${S.P}-CL-${pad(i)}`,
      name,
      personType: moral ? "Persona moral" : "Persona física",
      sex: sex ?? undefined,
      birthDate: !moral ? `${birthYear}-${String(((seedN * 5) % 12) + 1).padStart(2, "0")}-${String(((seedN * 11) % 27) + 1).padStart(2, "0")}` : undefined,
      birthPlace: !moral ? MUNIS[seedN % MUNIS.length] + ", " + STATES[seedN % STATES.length] : undefined,
      constitutionDate: moral ? `${2002 + (seedN % 18)}-0${(seedN % 9) + 1}-15` : undefined,
      legalRep: moral ? `Representante Legal Demo ${i}` : undefined,
      maritalStatus: !moral ? ["Casado(a)", "Soltero(a)", "Unión libre", "Divorciado(a)"][seedN % 4] : undefined,
      spouse: !moral && seedN % 4 === 0 ? `Cónyuge Demo ${i}` : undefined,
      maritalRegime: !moral && seedN % 4 === 0 ? ["Sociedad conyugal", "Separación de bienes"][seedN % 2] : undefined,
      dependents: !moral ? seedN % 4 : undefined,
      status: i % 9 === 0 ? "En revisión" : "Activo",
      rfc: `${letters}${String(birthYear).slice(2)}****`.slice(0, 13),
      curp: !moral ? `${letters}${String(birthYear).slice(2)}****${sex === "Mujer" ? "M" : "H"}JC****` : "No aplica",
      contact: contact(seedN, slugify(name)),
      address: address(seedN),
      employment: employment(seedN),
      economic: economic(seedN, moral),
      references: references(seedN),
      documents: docsFor(seedN, complete),
      notes: complete ? "Expediente completo de ejemplo (todos los documentos en estado disponible)." : "Registro ficticio para demostración.",
      createdAt: addMonths("2023-06-01", i + (S.id === "ashir" ? 3 : 0)),
    };
  });
}

function buildPromoters(S: CompanySeedSet): Promoter[] {
  return S.promoters.map((p) => ({ ...p, companyId: S.id }));
}

const PLAN_CODE: Record<PlanMode, string> = { capital_total: "PLAN-A (ejemplo)", saldos_insolutos: "PLAN-B (ejemplo)", pago_fijo: "PLAN-C (ejemplo)" };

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

function buildCredits(S: CompanySeedSet, clients: Client[], promoters: Promoter[]) {
  const credits: Credit[] = [];
  const installments: Installment[] = [];
  S.credits.forEach((s, idx) => {
    const i = idx + 1;
    const id = `${S.idp}cr${pad(i, 2)}`;
    const lateRate = m(5);
    const due = addMonths(s.start, s.term);
    const promo = s.promoters?.length ? promoters.find((p) => p.id === s.promoters![0]) : undefined;
    const credit: Credit = {
      id,
      companyId: S.id,
      legacyId: String(1000 + i),
      key: `${S.P}-CR-${pad(i)}`,
      clientId: clients[s.client - 1].id,
      channel: s.channel,
      planCode: PLAN_CODE[s.mode],
      mode: s.mode,
      creditType: s.mode === "pago_fijo" ? "Crédito simple (ejemplo)" : "Crédito a medida (ejemplo)",
      startDate: s.start,
      firstDueDate: addMonths(s.start, 1),
      dueDate: due,
      paymentDay: Number(s.start.slice(8)),
      principalCents: s.principal * 100,
      term: s.term,
      termUnit: "meses",
      rate: s.rate,
      lateRate,
      fixedConditions: s.mode === "pago_fijo" ? "Pago fijo mensual; condiciones particulares por validar contra el expediente físico." : undefined,
      commissionPct: promo?.commissionPct,
      promoterIds: s.promoters ?? [],
      notesGeneral: { text: NOTES_GENERAL[i % 4], author: "Operador demo", date: addDays(s.start, 1) },
      notesCollection: { text: NOTES_COLLECTION[S.id === "ashir" && i % 4 === 2 ? 1 : i % 4], author: "Cobranza demo", date: addDays(CUTOFF, -((i * 3) % 20)) },
      extraConcepts: [],
    };
    if (s.renewal) {
      credit.renewalDate = due;
      credit.renewal = {
        date: due,
        amountCents: Math.round(s.principal * 0.6) * 100,
        newDueDate: addMonths(due, 12),
        rate: { ...s.rate, value: Math.max(0.5, s.rate.value - 0.2) },
        lateRate,
        previous: `${s.term} meses · ${s.rate.value}% ${s.rate.period}`,
        next: `12 meses · ${Math.max(0.5, s.rate.value - 0.2).toFixed(2)}% ${s.rate.period}`,
        status: "Simulación pendiente de validar",
      };
    }
    credits.push(credit);

    const rows = buildSchedule({
      creditId: id,
      companyId: S.id,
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
    if (S.id === "apsara" && i === 1) {
      for (const r of rows) if (r.dueDate < CUTOFF && r.paidCents === 0 && r.kind !== "gps") r.lateFeeCents = r.kind === "capital" ? 30000 : 0;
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

function buildRelated(S: CompanySeedSet, credits: Credit[]): RelatedPerson[] {
  const names = ["Aval Demo Ramírez", "Aval Demo Torres", "Aval Demo Gutiérrez", "Aval Demo Medina", "Aval Demo Cortés", "Aval Demo Silva", "Aval Demo Peña", "Aval Demo Rosales"];
  const off = S.id === "ashir" ? 50 : 0;
  const list: RelatedPerson[] = credits
    .filter((_, i) => i % 3 !== 2)
    .slice(0, 14)
    .map((c, i) => ({
      id: `${S.idp}av${i + 1}`,
      companyId: S.id,
      creditId: c.id,
      relation: "Aval",
      name: names[(i + off) % names.length],
      rfc: `AVDM${70 + i}****`,
      curp: `AVDM${70 + i}****HJC****`,
      contact: contact(i + 40 + off, `aval${S.idp}${i + 1}`),
      address: address(i + 3 + off),
    }));
  // Segundo titular y relación por clasificar (equivalencia con campos secundarios del legado pendiente)
  if (credits[0]) {
    list.push({ id: `${S.idp}st1`, companyId: S.id, creditId: credits[0].id, relation: "Segundo titular", name: "Segundo Titular Demo", rfc: "STDM80****", curp: "STDM80****MJC****", contact: contact(91 + off, `titular2${S.idp}`), address: address(9 + off) });
    list.push({ id: `${S.idp}ot1`, companyId: S.id, creditId: credits[0].id, relation: "Otra (por clasificar)", name: "Persona Relacionada Demo", rfc: "PRDM85****", curp: "No capturado", contact: contact(92 + off, `relacion${S.idp}`), address: address(11 + off), mappingPending: true });
  }
  return list;
}

function buildGuarantees(S: CompanySeedSet, credits: Credit[]): Guarantee[] {
  return S.guarantees.map(([ci, type, description, identifier, value, status, risk, vehicle], i) => ({
    id: `${S.idp}ga${pad(i + 1, 2)}`,
    companyId: S.id,
    legacyId: String(500 + i + 1),
    key: `${S.P}-GA-${pad(i + 1)}`,
    creditId: credits[ci - 1].id,
    type,
    description,
    identifier,
    valueCents: value * 100,
    appraisalDate: addDays(credits[ci - 1].startDate, -10),
    documentRef: type === "Inmueble" ? `ESC-DEMO-${300 + i}` : type === "Vehículo" ? `FAC-DEMO-${500 + i}` : `DOC-DEMO-${700 + i}`,
    status,
    risk,
    photos: type === "Vehículo" ? 4 : type === "Inmueble" ? 2 : 1,
    vehicle,
    notes: "Valor de referencia ficticio.",
  }));
}

function buildCollections(S: CompanySeedSet, credits: Credit[], installments: Installment[], accounts: FinancialAccount[], banks: Bank[]): Collection[] {
  const groups = new Map<string, Installment[]>();
  for (const r of installments) {
    if (!r.paidAt || r.paidCents === 0) continue;
    if (r.paidAt < "2026-05-01") continue;
    const k = `${r.creditId}|${r.paidAt}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const keys = Array.from(groups.keys()).sort((x, y) => x.split("|")[1].localeCompare(y.split("|")[1]) || x.localeCompare(y));
  const opAccounts = accounts.filter((x) => !x.alias.startsWith("Inversi") && !x.alias.startsWith("Concentradora"));
  return keys.map((k, idx) => {
    const [creditId, paidAt] = k.split("|");
    const credit = credits.find((c) => c.id === creditId)!;
    const rows = groups.get(k)!;
    const n = idx + 1;
    const acc = credit.channel === "transferencia" ? opAccounts[n % opAccounts.length] : undefined;
    return {
      id: `${S.idp}cb${pad(n, 4)}`,
      companyId: S.id,
      folio: `${S.P}-CB-${1000 + n}`,
      creditId,
      movementType: "Cobro de cuota",
      recordedAt: paidAt,
      paidAt,
      time: credit.channel === "efectivo" ? "10:15" : "09:30",
      method: credit.channel,
      accountId: acc?.id,
      bank: acc ? banks.find((b) => b.id === acc.bankId)?.name : undefined,
      reference: credit.channel === "transferencia" ? `REF-${S.P}-${48000 + n * 7}` : undefined,
      allocations: rows.map((r) => ({ installmentId: r.id, concept: r.concept, dueDate: r.dueDate, kind: r.kind, toBalanceCents: r.paidCents, toLateFeeCents: 0, toVatCents: 0 })),
      extras: [],
      notes: "",
      status: "Emitido (demo)",
      operator: credit.channel === "efectivo" ? "Caja demo" : "Cobranza demo",
    };
  });
}

function buildInvestors(S: CompanySeedSet): Investor[] {
  return S.investors.map((name, idx) => {
    const i = idx + 1;
    const seedN = i + 60 + (S.id === "ashir" ? 30 : 0);
    const moral = /S\.A\.|Fondo|Patrimonial|Fideicomiso|Grupo/.test(name);
    const bens: InvestorBeneficiary[] = moral
      ? []
      : [
          { id: "b1", name: `Beneficiario Demo ${i}-A`, relation: "Hijo(a)", pct: i % 2 ? 60 : 100, rfc: `BNDM${80 + i}****`, curp: `BNDM${80 + i}****HJC****`, address: address(seedN + 1), phones: `33 **** ${4000 + i}`, whatsapp: `33 **** ${4000 + i}`, email: `beneficiario${S.idp}${i}a@example.com` },
          ...(i % 2 ? [{ id: "b2", name: `Beneficiario Demo ${i}-B`, relation: "Cónyuge", pct: 40, rfc: `BNDM${90 + i}****`, curp: `BNDM${90 + i}****MJC****`, address: address(seedN + 2), phones: `33 **** ${5000 + i}`, whatsapp: `33 **** ${5000 + i}`, email: `beneficiario${S.idp}${i}b@example.com` }] : []),
        ];
    return {
      id: `${S.idp}iv${i}`,
      companyId: S.id,
      legacyId: String(200 + i),
      key: `${S.P}-IN-${pad(i)}`,
      name,
      personType: moral ? "Persona moral" : "Persona física",
      contact: contact(seedN, slugify(name)),
      address: address(seedN - 52),
      rfc: `INVD${70 + i}****`,
      curp: moral ? "No aplica" : `INVD${70 + i}****HJC****`,
      birthDate: moral ? undefined : `${1960 + ((i * 5) % 25)}-0${(i % 9) + 1}-1${i % 9}`,
      constitutionDate: moral ? `${2005 + i}-03-01` : undefined,
      legalRep: moral ? `Representante Legal Demo ${S.P}-${i}` : undefined,
      maritalStatus: moral ? undefined : ["Casado(a)", "Soltero(a)", "Viudo(a)"][i % 3],
      maritalRegime: moral ? undefined : i % 3 === 0 ? "Sociedad conyugal" : undefined,
      employment: employment(seedN),
      economic: economic(seedN, moral),
      beneficiaries: bens,
      documents: docsFor(seedN, i === 1, [["Contrato de inversión firmado", "Inversión"], ["Designación de beneficiarios", "Inversión"]]).filter((d) => d.group !== "Aval" && d.group !== "Garantías"),
      notes: "Inversionista ficticio para demostración.",
      createdAt: addMonths("2024-02-01", idx),
    };
  });
}

function buildInvestments(S: CompanySeedSet, profile: CompanyProfile, accounts: FinancialAccount[], banks: Bank[], promoters: Promoter[]) {
  const investments: Investment[] = [];
  const movements: Omit<InvestmentMovement, "id" | "folio">[] = [];
  const invAcc = accounts.find((x) => x.alias.startsWith("Inversi")) ?? accounts[0];
  const invBank = banks.find((b) => b.id === invAcc.bankId)!;
  const promo = promoters.find((p) => p.scope === "Inversiones");
  S.investments.forEach((s, idx) => {
    const id = `${S.idp}in${pad(idx + 1, 2)}`;
    const step = s.freq === "Mensual" ? 1 : s.freq === "Trimestral" ? 3 : s.term;
    investments.push({
      id,
      companyId: S.id,
      legacyId: String(3000 + idx + 1),
      key: `${S.P}-INV-${pad(idx + 1)}`,
      investorId: `${S.idp}iv${s.investor}`,
      investmentType: s.type ?? "Inversión a plazo (ejemplo)",
      principalCents: s.principal * 100,
      channel: s.channel,
      startDate: s.start,
      firstPaymentDate: addMonths(s.start, step),
      dueDate: addMonths(s.start, s.term),
      term: s.term,
      rate: s.rate,
      frequency: s.freq,
      promoterId: idx % 2 === 0 ? promo?.id : undefined,
      notes: "Condiciones de ejemplo. Rendimientos ilustrativos, no calculados con reglas reales.",
      notesOps: idx % 3 === 0 ? "Confirmar cuenta de depósito antes de cada pago (ejemplo)." : undefined,
    });
    const base = { investmentId: id, companyId: S.id, method: s.channel, status: "Emitido (demo)" as const, notes: "" };
    const ref = (d: string) => (s.channel === "transferencia" ? { accountId: invAcc.id, bank: invBank.name, reference: `${S.P}-INV-REF-${d.replace(/-/g, "")}` } : {});
    movements.push({ ...base, type: "Aportación", recordedAt: s.start, paidAt: s.start, amountCents: s.principal * 100, ...ref(s.start) });
    for (const [d, amt] of s.extra ?? []) movements.push({ ...base, type: "Aportación", recordedAt: d, paidAt: d, amountCents: amt * 100, notes: "Aportación adicional (ejemplo)", ...ref(d) });
    let capital = s.principal * 100;
    for (let k = step; k <= s.term; k += step) {
      const d = addMonths(s.start, k);
      if (d > CUTOFF) break;
      for (const [wd, amt] of s.withdrawals ?? []) if (wd <= d && wd > addMonths(s.start, k - step)) capital -= amt * 100;
      const rend = Math.round(capital * monthlyRate(s.rate) * step);
      const wh = profile.withholdingFieldsEnabled && s.sampleWithholding ? s.sampleWithholding * 100 : 0;
      movements.push({
        ...base,
        type: "Rendimiento",
        recordedAt: d,
        paidAt: d,
        dueDate: d,
        grossCents: profile.withholdingFieldsEnabled ? rend : undefined,
        vatCents: profile.taxFieldsEnabled ? 0 : undefined,
        withholdingCents: profile.withholdingFieldsEnabled ? wh : undefined,
        amountCents: rend - wh,
        notes: wh ? "Retención: importe de ejemplo capturado manualmente, no calculado." : "",
        ...ref(d),
      });
    }
    for (const [d, amt] of s.withdrawals ?? []) movements.push({ ...base, type: "Retiro de capital", recordedAt: d, paidAt: d, amountCents: amt * 100, notes: "Retiro parcial solicitado (ejemplo)", ...ref(d) });
    const due = addMonths(s.start, s.term);
    if (due < CUTOFF) movements.push({ ...base, type: "Vencimiento", recordedAt: due, paidAt: due, amountCents: 0, notes: "Vencimiento registrado; liquidación de capital pendiente de instrucción (ejemplo).", ...ref(due) });
  });
  movements.sort((x, y) => x.paidAt.localeCompare(y.paidAt));
  const investmentMovements: InvestmentMovement[] = movements.map((mv, i) => ({ ...mv, id: `${S.idp}im${pad(i + 1)}`, folio: `${S.P}-MI-${500 + i + 1}` }));
  return { investments, investmentMovements };
}

/** Caja física: solo para la empresa con caja habilitada en el perfil demo (APSARA). */
function buildCash(S: CompanySeedSet, credits: Credit[], clients: Client[], collections: Collection[], investments: Investment[], investors: Investor[], invMovs: InvestmentMovement[]) {
  type Raw = Omit<CashMovement, "id" | "folio">;
  const raw: Raw[] = [];
  const cid = S.id;
  const clientName = (creditId: string) => clients.find((c) => c.id === credits.find((x) => x.id === creditId)!.clientId)!.name;
  for (const c of collections) {
    if (c.method !== "efectivo" || c.paidAt < CASH_HISTORY_START) continue;
    const credit = credits.find((x) => x.id === c.creditId)!;
    const amt = c.allocations.reduce((s, a2) => s + a2.toBalanceCents + a2.toLateFeeCents, 0);
    raw.push({ companyId: cid, date: c.paidAt, time: "10:15", direction: "entrada", origin: "Cobro", concept: `Cobro ${credit.key}`, party: clientName(c.creditId), reference: c.folio, sourceType: "collection", sourceId: c.id, amountCents: amt, operator: "Caja demo" });
  }
  for (const cr of credits) {
    if (cr.channel !== "efectivo" || cr.startDate < CASH_HISTORY_START) continue;
    raw.push({ companyId: cid, date: cr.startDate, time: "12:30", direction: "salida", origin: "Desembolso", concept: `Desembolso ${cr.key}`, party: clientName(cr.id), reference: cr.key, sourceType: "credit", sourceId: cr.id, amountCents: cr.principalCents, operator: "Caja demo" });
  }
  for (const mv of invMovs) {
    if (mv.method !== "efectivo" || mv.paidAt < CASH_HISTORY_START || mv.amountCents === 0) continue;
    const inv = investments.find((x) => x.id === mv.investmentId)!;
    const investor = investors.find((x) => x.id === inv.investorId)!;
    raw.push({
      companyId: cid,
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
  raw.push({ companyId: cid, date: CUTOFF, time: "16:40", direction: "salida", origin: "Ajuste", concept: "Gastos varios de oficina (ejemplo)", party: "APSARA (interno)", reference: `${S.P}-AJ-014`, amountCents: 150000, operator: "Caja demo" });
  for (let d = CASH_HISTORY_START; addDays(d, 1) < CUTOFF; d = addDays(d, 7)) {
    raw.push({ companyId: cid, date: addDays(d, 1), time: "09:30", direction: "salida", origin: "Ajuste", concept: "Papelería y mensajería (ejemplo)", party: "APSARA (interno)", reference: `${S.P}-AJ-${d.slice(5, 7)}${d.slice(8)}`, amountCents: 85000, operator: "Caja demo" });
  }
  raw.sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));

  const opening = 3_000_000;
  const out: Raw[] = [];
  let bal = opening;
  const before = raw.filter((r) => r.date < CUTOFF);
  const today = raw.filter((r) => r.date >= CUTOFF);
  let ti = 0;
  const tb = (day: string) => `${S.P}-TB-${day.replace(/-/g, "").slice(2)}`;
  const flushDay = (day: string) => {
    while (ti < before.length && before[ti].date === day) {
      const r = before[ti++];
      if (r.direction === "salida" && bal - r.amountCents < 500000) {
        const need = Math.ceil((r.amountCents - bal + 1_500_000) / 100000) * 100000;
        out.push({ companyId: cid, date: day, time: "08:45", direction: "entrada", origin: "Traspaso", concept: "Fondeo de caja desde banco (ejemplo)", party: "Cuenta concentradora ****1057", reference: tb(day), amountCents: need, operator: "Caja demo" });
        bal += need;
      }
      out.push(r);
      bal += r.direction === "entrada" ? r.amountCents : -r.amountCents;
    }
    if (day === addDays(CUTOFF, -1)) {
      const diff = bal - 3_500_000;
      if (diff !== 0)
        out.push({ companyId: cid, date: day, time: "19:00", direction: diff > 0 ? "salida" : "entrada", origin: "Traspaso", concept: diff > 0 ? "Depósito a banco (ejemplo)" : "Fondeo de caja desde banco (ejemplo)", party: "Cuenta concentradora ****1057", reference: tb(day), amountCents: Math.abs(diff), operator: "Caja demo" });
      bal = 3_500_000;
    } else if (weekday(day) === 5 && bal > 4_000_000) {
      const amt = Math.floor((bal - 3_000_000) / 100000) * 100000;
      out.push({ companyId: cid, date: day, time: "18:30", direction: "salida", origin: "Traspaso", concept: "Depósito a banco (ejemplo)", party: "Cuenta concentradora ****1057", reference: tb(day), amountCents: amt, operator: "Caja demo" });
      bal -= amt;
    }
  };
  for (let cursor = CASH_HISTORY_START; cursor < CUTOFF; cursor = addDays(cursor, 1)) flushDay(cursor);
  out.push(...today);
  const cashMovements: CashMovement[] = out.map((r, i) => ({ ...r, id: `${S.idp}cj${pad(i + 1, 4)}`, folio: `${S.P}-CJ-${2000 + i + 1}` }));
  return { cashMovements, opening };
}

function buildCuts(cid: CompanyId, cash: CashMovement[], opening: number): CashCut[] {
  const cuts: CashCut[] = [];
  let bal = opening;
  const byDay = new Map<string, number>();
  for (const c of cash) byDay.set(c.date, (byDay.get(c.date) ?? 0) + (c.direction === "entrada" ? c.amountCents : -c.amountCents));
  for (let d = CASH_HISTORY_START; d < CUTOFF; d = addDays(d, 1)) {
    const open = bal;
    bal += byDay.get(d) ?? 0;
    const wd = weekday(d);
    if (wd === 0 || d < "2026-10-01") continue;
    const diff = wd === 3 && d.endsWith("8") ? -5000 : 0;
    cuts.push({ id: `cc-${cid}-${d}`, companyId: cid, date: d, openingCents: open, expectedCents: bal, countedCents: bal + diff, status: "Cerrado (demo)", operator: "Caja demo", notes: diff ? "Diferencia menor documentada (ejemplo)." : "" });
  }
  return cuts;
}

/* ====================================================================== */
/* Usuarios, permisos, catálogos                                          */
/* ====================================================================== */
export const ROLES: Role[] = ["Administrador", "Dirección", "Operación de créditos", "Cobranza", "Inversiones", "Tesorería", "Consulta"];
export const PERMISSION_MODULES = ["Panel ejecutivo", "Clientes", "Créditos", "Garantías", "Cobranza", "Inversiones", "Tesorería", "Caja", "Documentos", "Reportes", "Catálogos", "Usuarios y permisos", "Migración"];
export const PERMISSION_ACTIONS: { key: PermissionAction; label: string }[] = [
  { key: "consultar", label: "Consultar" },
  { key: "crear", label: "Crear" },
  { key: "editar", label: "Editar" },
  { key: "registrar", label: "Registrar movimientos" },
  { key: "autorizar", label: "Autorizar" },
  { key: "cancelar", label: "Cancelar" },
  { key: "imprimir", label: "Imprimir" },
  { key: "exportar", label: "Exportar" },
  { key: "administrar", label: "Administrar" },
];
export const SENSITIVE_MODULES = ["Cobranza", "Inversiones", "Tesorería", "Caja"];

const ROLE_SCOPE: Record<Role, { full: string[]; read: string[]; register?: boolean; authorize?: boolean }> = {
  Administrador: { full: PERMISSION_MODULES, read: [], register: true, authorize: true },
  Dirección: { full: [], read: PERMISSION_MODULES.filter((x) => x !== "Usuarios y permisos"), authorize: true },
  "Operación de créditos": { full: ["Clientes", "Créditos", "Garantías", "Documentos"], read: ["Panel ejecutivo", "Cobranza", "Reportes"] },
  Cobranza: { full: ["Cobranza"], read: ["Panel ejecutivo", "Clientes", "Créditos", "Garantías", "Documentos", "Reportes"], register: true },
  Inversiones: { full: ["Inversiones"], read: ["Panel ejecutivo", "Documentos", "Reportes", "Tesorería"], register: true },
  Tesorería: { full: ["Tesorería", "Caja"], read: ["Panel ejecutivo", "Cobranza", "Inversiones", "Documentos", "Reportes"], register: true },
  Consulta: { full: [], read: ["Panel ejecutivo", "Clientes", "Créditos", "Garantías", "Cobranza", "Inversiones", "Reportes"] },
};

export function buildPermissions(): PermissionMatrix {
  const mtx = {} as PermissionMatrix;
  for (const role of ROLES) {
    mtx[role] = {};
    const sc = ROLE_SCOPE[role];
    for (const mod of PERMISSION_MODULES) {
      const full = sc.full.includes(mod);
      const read = full || sc.read.includes(mod);
      const p = {} as Record<PermissionAction, boolean>;
      for (const { key } of PERMISSION_ACTIONS) {
        if (key === "consultar") p[key] = read;
        else if (key === "imprimir" || key === "exportar") p[key] = read && role !== "Consulta" ? true : key === "imprimir" && read;
        else if (key === "administrar") p[key] = role === "Administrador";
        else if (key === "autorizar") p[key] = (full || read) && !!sc.authorize;
        else if (key === "registrar") p[key] = full && !!sc.register;
        else if (key === "cancelar") p[key] = role === "Administrador" && SENSITIVE_MODULES.includes(mod);
        else p[key] = full;
      }
      mtx[role][mod] = p;
    }
  }
  return mtx;
}

const USERS: DemoUser[] = [
  { id: "u1", username: "admin.demo", name: "Administrador Demo", role: "Administrador", email: "admin.demo@example.com", companies: ["apsara", "ashir"], consolidatedAccess: true, status: "Activo", createdAt: "2026-01-10", lastActivity: "2026-11-25 09:12" },
  { id: "u2", username: "direccion.demo", name: "Dirección Demo", role: "Dirección", email: "direccion.demo@example.com", companies: ["apsara", "ashir"], consolidatedAccess: true, status: "Activo", createdAt: "2026-01-12", lastActivity: "2026-11-24 13:30" },
  { id: "u3", username: "creditos.demo", name: "Operador Créditos Demo", role: "Operación de créditos", email: "creditos.demo@example.com", companies: ["apsara"], consolidatedAccess: false, status: "Activo", createdAt: "2026-02-03", lastActivity: "2026-11-25 10:41" },
  { id: "u4", username: "cobranza.demo", name: "Cobranza Demo", role: "Cobranza", email: "cobranza.demo@example.com", companies: ["apsara", "ashir"], consolidatedAccess: false, status: "Activo", createdAt: "2026-02-03", lastActivity: "2026-11-25 11:05" },
  { id: "u5", username: "inversiones.demo", name: "Inversiones Demo", role: "Inversiones", email: "inversiones.demo@example.com", companies: ["ashir"], consolidatedAccess: false, status: "Activo", createdAt: "2026-03-18", lastActivity: "2026-11-24 18:55" },
  { id: "u6", username: "caja.demo", name: "Caja Demo", role: "Tesorería", email: "caja.demo@example.com", companies: ["apsara"], consolidatedAccess: false, status: "Activo", createdAt: "2026-04-01", lastActivity: "2026-11-25 16:40" },
  { id: "u7", username: "consulta.demo", name: "Socio Consulta Demo", role: "Consulta", email: "consulta.demo@example.com", companies: ["apsara", "ashir"], consolidatedAccess: true, status: "Suspendido", createdAt: "2026-05-20", lastActivity: "2026-10-30 17:02" },
];

function cat(items: [CatalogItem["companyId"], string, string, string | undefined, CatalogItem["status"], string?][]): CatalogItem[] {
  return items.map(([companyId, key, name, legacyKey, status, notes], i) => ({ id: `c${i + 1}`, companyId, key, name, legacyKey, status, notes: notes ?? "" }));
}

export const CATALOG_META: Record<CatalogName, { label: string; description: string; scopeNote?: string }> = {
  empresas: { label: "Empresas", description: "Perfiles de operación por empresa." },
  "tipos-credito": { label: "Tipos de crédito", description: "Clasificación comercial del crédito." },
  "planes-credito": { label: "Planes de crédito", description: "Claves de plan. Las equivalencias con modalidades de cálculo están pendientes." },
  "tipos-inversion": { label: "Tipos de inversión", description: "Clasificación de contratos de inversión." },
  frecuencias: { label: "Frecuencias", description: "Periodicidad de cuotas y rendimientos." },
  "conceptos-cobro": { label: "Conceptos de cobro", description: "Conceptos que se cobran a acreditados." },
  "conceptos-pago": { label: "Conceptos de pago", description: "Conceptos pagados a inversionistas o terceros." },
  estados: { label: "Estados geográficos", description: "Entidades federativas para domicilios." },
  "tipos-garantia": { label: "Tipos de garantía", description: "Clasificación de garantías." },
  proveedores: { label: "Proveedores", description: "Proveedores de GPS, seguros u otros servicios.", scopeNote: "Puede implicar ampliación de alcance: pendiente de aprobación." },
  "promotores-credito": { label: "Promotores de créditos", description: "Promotores asociados a expedientes de crédito." },
  "promotores-inversion": { label: "Promotores de inversiones", description: "Promotores asociados a inversiones." },
};

function buildCatalogs(): Record<CatalogName, CatalogItem[]> {
  return {
    empresas: cat([
      ["apsara", "AP", "APSARA (demo)", "EMP-1", "Pendiente de aprobación", "Caja física habilitada (perfil provisional)."],
      ["ashir", "AS", "ASHIR (demo)", "EMP-1", "Pendiente de aprobación", "Orientada a transferencias (perfil provisional). Misma clave heredada que APSARA: se separa por empresa."],
    ]),
    "tipos-credito": cat([
      ["ambas", "TC-01", "Crédito simple (ejemplo)", "1", "Activo"],
      ["ambas", "TC-02", "Crédito a medida (ejemplo)", "2", "Activo"],
      ["ashir", "TC-03", "Crédito empresarial (ejemplo)", "3", "Pendiente de aprobación"],
    ]),
    "planes-credito": cat([
      ["ambas", "PLAN-A", "Plan A (ejemplo)", "PF100", "Pendiente de aprobación", "Relación con modalidad de cálculo sin confirmar."],
      ["ambas", "PLAN-B", "Plan B (ejemplo)", "PF200", "Pendiente de aprobación", "Relación con modalidad de cálculo sin confirmar."],
      ["ambas", "PLAN-C", "Plan C (ejemplo)", "PF300", "Pendiente de aprobación", "Relación con modalidad de cálculo sin confirmar."],
    ]),
    "tipos-inversion": cat([
      ["ambas", "TI-01", "Inversión a plazo fijo", "1", "Activo"],
      ["ashir", "TI-02", "Inversión empresarial", "2", "Activo"],
      ["ambas", "TI-03", "Inversión al vencimiento", "3", "Activo"],
    ]),
    frecuencias: cat([
      ["ambas", "MEN", "Mensual", "M", "Activo"],
      ["ambas", "TRI", "Trimestral", "T", "Activo"],
      ["ambas", "VEN", "Al vencimiento", "V", "Activo"],
      ["ambas", "QUI", "Quincenal", "Q", "Pendiente de aprobación", "No confirmada en el proceso actual."],
    ]),
    "conceptos-cobro": cat([
      ["ambas", "CAP", "Capital", "01", "Activo"],
      ["ambas", "INT", "Interés ordinario", "02", "Activo"],
      ["ambas", "MOR", "Interés moratorio", "03", "Activo"],
      ["ambas", "GPS", "GPS", "04", "Activo"],
      ["ambas", "SEG", "Seguro", "05", "Activo"],
      ["ambas", "GAS", "Gastos varios", "06", "Activo"],
      ["ashir", "IVA", "IVA (campo opcional)", "07", "Pendiente de aprobación", "No se define porcentaje."],
    ]),
    "conceptos-pago": cat([
      ["ambas", "REN", "Rendimiento", "11", "Activo"],
      ["ambas", "RET", "Retiro de capital", "12", "Activo"],
      ["ashir", "ISR", "Retención (campo opcional)", "13", "Pendiente de aprobación", "No se define porcentaje."],
    ]),
    estados: cat([
      ["ambas", "JAL", "Jalisco", "14", "Activo"],
      ["ambas", "MIC", "Michoacán", "16", "Activo"],
      ["ambas", "NAY", "Nayarit", "18", "Activo"],
      ["ambas", "COL", "Colima", "06", "Activo"],
    ]),
    "tipos-garantia": cat([
      ["ambas", "VEH", "Vehículo", "V", "Activo"],
      ["ambas", "INM", "Inmueble", "I", "Activo"],
      ["ambas", "MAQ", "Maquinaria", "M", "Activo"],
      ["ambas", "OTR", "Otro", "O", "Activo"],
    ]),
    proveedores: cat([
      ["ambas", "PRV-01", "Proveedor GPS Demo", "P1", "Pendiente de aprobación"],
      ["ambas", "PRV-02", "Aseguradora Demo", "P2", "Pendiente de aprobación"],
    ]),
    "promotores-credito": cat([
      ["apsara", "AP-PR-01", "Promotor Demo A", "1", "Activo"],
      ["apsara", "AP-PR-02", "Promotor Demo B", "2", "Activo"],
      ["apsara", "AP-PR-03", "Promotor Demo C", "3", "Activo"],
      ["ashir", "AS-PR-01", "Promotora Demo Norte", "1", "Activo", "Misma clave heredada que en APSARA."],
      ["ashir", "AS-PR-02", "Promotor Demo Sur", "2", "Activo"],
    ]),
    "promotores-inversion": cat([
      ["apsara", "AP-PI-01", "Promotor Inversiones Demo A", "1", "Activo"],
      ["ashir", "AS-PI-01", "Promotora Inversiones Demo", "1", "Activo"],
    ]),
  };
}

function buildDocuments(cid: CompanyId, P: string, idp: string, credits: Credit[], collections: Collection[], invMovs: InvestmentMovement[], hasCash: boolean): DocumentRecord[] {
  const last = collections.filter((c) => c.status === "Emitido (demo)").slice(-2);
  const rend = invMovs.filter((x) => x.type === "Rendimiento").slice(-1)[0];
  const c = (n: number) => credits[n - 1];
  const list: [DocumentRecord["type"], string, string, DocumentRecord["status"]?][] = [
    ["solicitud", c(credits.length - 1).id, c(credits.length - 1).startDate],
    ["pagare", c(credits.length - 1).id, c(credits.length - 1).startDate],
    ["contrato-credito", c(1).id, c(1).startDate],
    ["pagare", c(1).id, c(1).startDate],
    ["estado-credito", c(1).id, CUTOFF],
    ["estado-credito", c(Math.min(8, credits.length)).id, CUTOFF],
    ["contrato-inversion", `${idp}in01`, invMovs[0]?.paidAt ?? CUTOFF],
    ["estado-inversion", `${idp}in01`, CUTOFF],
    ["expediente", c(2).id, CUTOFF, "Pendiente"],
  ];
  for (const col of last) list.push(["recibo-cobro", col.id, col.paidAt]);
  if (rend) list.push(["recibo-inversion", rend.id, rend.paidAt]);
  if (hasCash) list.push(["corte-caja", `${cid}~${addDays(CUTOFF, -1)}`, addDays(CUTOFF, -1)]);
  void P;
  return list.map(([type, sourceId, date, status]) => ({ id: `${type}--${sourceId}`, companyId: cid, type, sourceId, date, version: status === "Pendiente" ? "—" : "v1.0", status: status ?? "Generado (demo)" }));
}

function buildAudit(): AuditEvent[] {
  const ev: [string, string, AuditEvent["companyId"], string, string, string, string, AuditEvent["result"]][] = [
    ["2026-11-25 09:12", "Administrador Demo", "sistema", "Sesión", "Inicio de sesión (demo)", "—", "Acceso a entorno de demostración", "Consulta"],
    ["2026-11-25 09:40", "Caja Demo", "apsara", "Cobranza", "Cobro registrado", "AP-CR-014", "Pago parcial en efectivo de $4,000.00", "Éxito (demo)"],
    ["2026-11-25 09:55", "Cobranza Demo", "ashir", "Cobranza", "Cobro registrado", "AS-CR-008", "Pago parcial por transferencia de $3,000.00", "Éxito (demo)"],
    ["2026-11-25 10:05", "Caja Demo", "apsara", "Inversiones", "Aportación registrada", "AP-INV-009", "Aportación adicional en efectivo", "Éxito (demo)"],
    ["2026-11-25 10:41", "Operador Créditos Demo", "apsara", "Créditos", "Consulta de expediente", "AP-CR-001", "Consulta de estado de cuenta", "Consulta"],
    ["2026-11-25 11:20", "Dirección Demo", "consolidado", "Panel ejecutivo", "Consulta consolidada", "—", "Vista comparativa de ambas empresas (solo lectura)", "Consulta"],
    ["2026-11-25 11:22", "Dirección Demo", "consolidado", "Cobranza", "Intento de registro bloqueado", "—", "Las operaciones no se permiten desde la vista consolidada", "Rechazado (demo)"],
    ["2026-11-25 13:20", "Caja Demo", "apsara", "Inversiones", "Pago de rendimiento", "AP-INV-005", "Rendimiento mensual en efectivo", "Éxito (demo)"],
    ["2026-11-24 19:00", "Caja Demo", "apsara", "Caja", "Corte diario cerrado", "CC-20261124", "Corte sin diferencias (demo)", "Éxito (demo)"],
    ["2026-11-20 12:10", "Operador Créditos Demo", "apsara", "Créditos", "Alta de crédito", "AP-CR-022", "Crédito por transferencia", "Éxito (demo)"],
    ["2026-11-10 12:00", "Inversiones Demo", "ashir", "Inversiones", "Alta de inversión", "AS-INV-006", "Inversión al vencimiento", "Éxito (demo)"],
    ["2026-11-03 11:00", "Inversiones Demo", "apsara", "Inversiones", "Alta de inversión", "AP-INV-012", "Inversión por transferencia", "Éxito (demo)"],
    ["2026-08-15 10:30", "Inversiones Demo", "ashir", "Inversiones", "Retiro de capital", "AS-INV-002", "Retiro parcial de $60,000.00", "Éxito (demo)"],
  ];
  return ev.map(([at, actor, companyId, module, action, folio, detail, result], i) => ({ id: `ev${i + 1}`, at, actor, companyId, module, action, folio, detail, result }));
}

/* ====================================================================== */
/* Estado completo                                                        */
/* ====================================================================== */
function buildCompany(S: CompanySeedSet, profile: CompanyProfile) {
  const banks = S.banks.map((b) => ({ ...b, companyId: S.id }));
  const accounts = S.accounts.map((x) => ({ ...x, companyId: S.id }));
  const clients = buildClients(S);
  const promoters = buildPromoters(S);
  const { credits, installments } = buildCredits(S, clients, promoters);
  const guarantors = buildRelated(S, credits);
  const guarantees = buildGuarantees(S, credits);
  const collections = buildCollections(S, credits, installments, accounts, banks);
  const investors = buildInvestors(S);
  const { investments, investmentMovements } = buildInvestments(S, profile, accounts, banks, promoters);
  const cash = profile.cashEnabled ? buildCash(S, credits, clients, collections, investments, investors, investmentMovements) : { cashMovements: [] as CashMovement[], opening: 0 };
  const cashCuts = profile.cashEnabled ? buildCuts(S.id, cash.cashMovements, cash.opening) : [];
  const documents = buildDocuments(S.id, S.P, S.idp, credits, collections, investmentMovements, profile.cashEnabled);
  const seq: CompanySeq = {
    collection: collections.length,
    cash: cash.cashMovements.length,
    invMov: investmentMovements.length,
    credit: credits.length,
    client: clients.length,
    investor: investors.length,
    investment: investments.length,
    guarantee: guarantees.length,
  };
  return { banks, accounts, clients, promoters, credits, installments, guarantors, guarantees, collections, investors, investments, investmentMovements, cash, cashCuts, documents, seq };
}

export function buildDemoState(): DemoState {
  const ap = buildCompany(APSARA_SEED, COMPANIES[0]);
  const as = buildCompany(ASHIR_SEED, COMPANIES[1]);
  const join = <K extends keyof typeof ap>(k: K) => [...(ap[k] as unknown[]), ...(as[k] as unknown[])];
  return {
    version: DEMO_VERSION,
    companies: COMPANIES.map((c) => ({ ...c })),
    clients: join("clients") as Client[],
    guarantors: join("guarantors") as RelatedPerson[],
    promoters: join("promoters") as Promoter[],
    credits: join("credits") as Credit[],
    installments: join("installments") as Installment[],
    guarantees: join("guarantees") as Guarantee[],
    collections: join("collections") as Collection[],
    investors: join("investors") as Investor[],
    investments: join("investments") as Investment[],
    investmentMovements: join("investmentMovements") as InvestmentMovement[],
    banks: join("banks") as Bank[],
    accounts: join("accounts") as FinancialAccount[],
    cashMovements: [...ap.cash.cashMovements, ...as.cash.cashMovements],
    cashOpening: { apsara: ap.cash.opening, ashir: as.cash.opening },
    cashOpeningCents: ap.cash.opening + as.cash.opening,
    cashCuts: [...ap.cashCuts, ...as.cashCuts],
    documents: join("documents") as DocumentRecord[],
    audit: buildAudit(),
    users: USERS,
    permissions: buildPermissions(),
    catalogs: buildCatalogs(),
    drafts: [],
    seq: { apsara: ap.seq, ashir: as.seq, audit: 13, ids: 0 },
  };
}

export const ROLES_LIST = ROLES;
