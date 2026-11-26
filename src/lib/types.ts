export type Channel = "efectivo" | "transferencia";
export type ContextFilter = "todas" | Channel;

export type CreditStatus = "Activo" | "En mora" | "Liquidado";
export type InstallmentStatus = "Pagada" | "Parcial" | "Vencida" | "Próxima" | "Programada";
export type PlanMode = "capital_total" | "saldos_insolutos" | "pago_fijo";
export type PersonType = "Persona física" | "Persona moral";
export type MovementStatus = "Borrador" | "Emitido (demo)" | "Cancelado (demo)";

export interface Rate {
  value: number;
  period: "mensual" | "anual";
}

export interface Contact {
  home: string;
  work: string;
  mobile: string;
  whatsapp: string;
  email: string;
}

export interface Address {
  street: string;
  colony: string;
  municipality: string;
  state: string;
  zip: string;
}

export interface Note {
  text: string;
  author: string;
  date: string;
}

export interface Client {
  id: string;
  key: string;
  name: string;
  personType: PersonType;
  sex?: "Mujer" | "Hombre";
  birthDate?: string;
  birthPlace?: string;
  rfc: string;
  curp: string;
  contact: Contact;
  address: Address;
  notes: string;
  createdAt: string;
  demo?: boolean;
}

export interface Guarantor {
  id: string;
  creditId: string;
  name: string;
  rfc: string;
  curp: string;
  contact: Contact;
  address: Address;
}

export interface Promoter {
  id: string;
  key: string;
  name: string;
  commissionPct: number;
}

export interface ExtraConcept {
  id: string;
  label: string;
  cents: number;
}

export interface Credit {
  id: string;
  key: string;
  clientId: string;
  channel: Channel;
  planCode: string;
  mode: PlanMode;
  creditType: string;
  startDate: string;
  dueDate: string;
  renewalDate?: string;
  principalCents: number;
  term: number;
  termUnit: "meses";
  rate: Rate;
  lateRate: Rate;
  commissionPct?: number;
  promoterIds: string[];
  notesGeneral: Note;
  notesCollection: Note;
  extraConcepts: ExtraConcept[];
  demo?: boolean;
}

export type InstallmentKind = "capital" | "interes" | "gps" | "otro";

export interface Installment {
  id: string;
  creditId: string;
  n: number;
  concept: string;
  kind: InstallmentKind;
  dueDate: string;
  originalCents: number;
  paidCents: number;
  lateFeeCents: number;
  lateFeePaidCents: number;
  paidAt?: string;
}

export type GuaranteeType = "Vehículo" | "Inmueble" | "Otro";

export interface Guarantee {
  id: string;
  key: string;
  creditId: string;
  type: GuaranteeType;
  description: string;
  identifier: string;
  valueCents: number;
  appraisalDate: string;
  documentRef: string;
  status: "Vigente" | "En revisión" | "Liberada";
  risk: "Bajo" | "Medio" | "Alto";
  notes: string;
}

export interface Allocation {
  installmentId: string;
  concept: string;
  dueDate: string;
  toBalanceCents: number;
  toLateFeeCents: number;
}

export interface Collection {
  id: string;
  folio: string;
  creditId: string;
  recordedAt: string;
  paidAt: string;
  method: Channel;
  bank?: string;
  reference?: string;
  allocations: Allocation[];
  extras: ExtraConcept[];
  notes: string;
  status: MovementStatus;
  operator: string;
}

export interface Investor {
  id: string;
  key: string;
  name: string;
  personType: PersonType;
  contact: Contact;
  address: Address;
  notes: string;
  createdAt: string;
}

export type InvestmentFrequency = "Mensual" | "Trimestral" | "Al vencimiento";

export interface Investment {
  id: string;
  key: string;
  investorId: string;
  principalCents: number;
  channel: Channel;
  startDate: string;
  dueDate: string;
  term: number;
  rate: Rate;
  frequency: InvestmentFrequency;
  notes: string;
  demo?: boolean;
}

export type InvestmentMovementType = "Aportación" | "Rendimiento" | "Retiro de capital";

export interface InvestmentMovement {
  id: string;
  folio: string;
  investmentId: string;
  type: InvestmentMovementType;
  recordedAt: string;
  paidAt: string;
  amountCents: number;
  method: Channel;
  bank?: string;
  reference?: string;
  status: MovementStatus;
  notes: string;
}

export type CashOrigin =
  | "Cobro"
  | "Desembolso"
  | "Inversión"
  | "Rendimiento"
  | "Retiro"
  | "Traspaso"
  | "Ajuste";

export interface CashMovement {
  id: string;
  folio: string;
  date: string;
  time: string;
  direction: "entrada" | "salida";
  origin: CashOrigin;
  concept: string;
  party: string;
  reference: string;
  sourceType?: "collection" | "investmentMovement" | "credit";
  sourceId?: string;
  amountCents: number;
  operator: string;
}

export interface CashCut {
  id: string;
  date: string;
  countedCents: number;
  status: "Cerrado (demo)" | "Abierto";
  operator: string;
  notes: string;
}

export type DocType =
  | "solicitud"
  | "pagare"
  | "estado-credito"
  | "recibo-cobro"
  | "estado-inversion"
  | "recibo-inversion"
  | "corte-caja";

export interface DocumentRecord {
  id: string;
  type: DocType;
  sourceId: string;
  date: string;
  version: string;
  status: "Generado (demo)" | "Borrador";
}

export interface AuditEvent {
  id: string;
  at: string;
  actor: string;
  module: string;
  action: string;
  folio: string;
  detail: string;
  result: "Éxito (demo)" | "Simulación" | "Consulta";
}

export type Role = "Administrador" | "Operación" | "Cobranza" | "Consulta/Dirección";

export interface DemoUser {
  id: string;
  username: string;
  name: string;
  role: Role;
  email: string;
  status: "Activo" | "Suspendido";
  createdAt: string;
  lastActivity: string;
}

export type PermissionAction = "ver" | "crear" | "editar" | "exportar" | "configurar";
export type PermissionMatrix = Record<Role, Record<string, Record<PermissionAction, boolean>>>;

export interface DemoState {
  version: number;
  clients: Client[];
  guarantors: Guarantor[];
  promoters: Promoter[];
  credits: Credit[];
  installments: Installment[];
  guarantees: Guarantee[];
  collections: Collection[];
  investors: Investor[];
  investments: Investment[];
  investmentMovements: InvestmentMovement[];
  cashMovements: CashMovement[];
  cashOpeningCents: number;
  cashCuts: CashCut[];
  documents: DocumentRecord[];
  audit: AuditEvent[];
  users: DemoUser[];
  permissions: PermissionMatrix;
  seq: { collection: number; cash: number; invMov: number; credit: number; client: number; investor: number; investment: number; guarantee: number; audit: number };
}
