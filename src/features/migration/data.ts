/**
 * Datos DEMOSTRATIVOS del futuro proceso de diagnóstico y migración.
 * Ningún conteo proviene de una base real; no se ejecutó ninguna migración.
 */
import type { CompanyId } from "@/lib/types";

export type StageStatus = "Completada (demo)" | "En curso (demo)" | "Pendiente";

export const STAGES: { n: number; name: string; desc: string; status: Record<CompanyId, StageStatus> }[] = [
  { n: 1, name: "Inventario de bases de datos", desc: "Ubicar archivos, versiones y copias autorizadas de cada empresa.", status: { apsara: "Completada (demo)", ashir: "Completada (demo)" } },
  { n: 2, name: "Identificación de estructuras", desc: "Tablas, campos, tipos y llaves; diferencias entre empresas.", status: { apsara: "Completada (demo)", ashir: "En curso (demo)" } },
  { n: 3, name: "Revisión de formularios", desc: "Pantallas de captura y su relación con los campos.", status: { apsara: "En curso (demo)", ashir: "Pendiente" } },
  { n: 4, name: "Revisión de consultas y macros", desc: "Consultas, macros y módulos que calculan saldos o generan documentos.", status: { apsara: "Pendiente", ashir: "Pendiente" } },
  { n: 5, name: "Revisión de reglas y fórmulas", desc: "Intereses, moratorios, aplicación de pagos, rendimientos.", status: { apsara: "Pendiente", ashir: "Pendiente" } },
  { n: 6, name: "Mapeo de entidades", desc: "Equivalencia entre estructuras heredadas y el modelo común.", status: { apsara: "En curso (demo)", ashir: "Pendiente" } },
  { n: 7, name: "Migración de prueba", desc: "Carga en un entorno de pruebas con datos autorizados.", status: { apsara: "Pendiente", ashir: "Pendiente" } },
  { n: 8, name: "Conciliación", desc: "Comparación de saldos origen vs. destino por concepto.", status: { apsara: "Pendiente", ashir: "Pendiente" } },
  { n: 9, name: "Pruebas paralelas", desc: "Operar ambos sistemas un periodo y comparar resultados.", status: { apsara: "Pendiente", ashir: "Pendiente" } },
  { n: 10, name: "Validación del cliente", desc: "Aprobación formal de saldos, reglas y pantallas.", status: { apsara: "Pendiente", ashir: "Pendiente" } },
  { n: 11, name: "Migración final", desc: "Corte definitivo y arranque en Flutter + Spring Boot + MySQL.", status: { apsara: "Pendiente", ashir: "Pendiente" } },
];

export interface EntityMap {
  entity: string;
  source: string;
  target: string;
  records: Record<CompanyId, number>;
  processed: Record<CompanyId, number>;
  notes: string;
  validation: "Por validar" | "Equivalencia parcial" | "Requiere revisión";
}

export const ENTITY_MAP: EntityMap[] = [
  { entity: "Clientes", source: "Clave, nombre, RFC, CURP, domicilio, teléfonos, laborales…", target: "Client + EmploymentProfile + EconomicProfile", records: { apsara: 120, ashir: 64 }, processed: { apsara: 118, ashir: 64 }, notes: "2 registros de ejemplo con campos obligatorios vacíos.", validation: "Por validar" },
  { entity: "Aval / segundo titular", source: "Campos secundarios del expediente", target: "RelatedPerson (con tipo de relación)", records: { apsara: 96, ashir: 41 }, processed: { apsara: 90, ashir: 41 }, notes: "No todos los campos secundarios corresponden a aval: clasificación pendiente.", validation: "Requiere revisión" },
  { entity: "Créditos", source: "Expediente, plan, monto, plazo, tasas, fechas", target: "Credit + CreditCondition", records: { apsara: 210, ashir: 88 }, processed: { apsara: 210, ashir: 87 }, notes: "Códigos de plan sin equivalencia confirmada con modalidad.", validation: "Equivalencia parcial" },
  { entity: "Cuotas y conceptos", source: "Partidas programadas por concepto", target: "ScheduledConcept + Installment", records: { apsara: 5400, ashir: 2100 }, processed: { apsara: 5388, ashir: 2100 }, notes: "ASHIR incluye columnas de IVA en conceptos; APSARA no (diferencia estructural).", validation: "Equivalencia parcial" },
  { entity: "Garantías", source: "Registro general + detalle vehicular", target: "Guarantee + VehicleDetails", records: { apsara: 150, ashir: 52 }, processed: { apsara: 150, ashir: 52 }, notes: "—", validation: "Por validar" },
  { entity: "Cobros", source: "Movimientos de cobro y aplicación", target: "Collection + CollectionAllocation", records: { apsara: 3900, ashir: 1450 }, processed: { apsara: 3897, ashir: 1450 }, notes: "3 cobros de ejemplo sin partida asociada.", validation: "Requiere revisión" },
  { entity: "Inversionistas", source: "Datos generales, beneficiarios", target: "Investor + InvestorBeneficiary", records: { apsara: 34, ashir: 19 }, processed: { apsara: 34, ashir: 18 }, notes: "Existe una estructura adicional de inversionistas en una base cuyo significado debe revisarse.", validation: "Requiere revisión" },
  { entity: "Inversiones y pagos", source: "Contratos, rendimientos, retenciones", target: "Investment + InvestmentPayment + Allocation", records: { apsara: 48, ashir: 27 }, processed: { apsara: 48, ashir: 27 }, notes: "Retenciones y detalle de pagos difieren entre empresas.", validation: "Equivalencia parcial" },
  { entity: "Bancos y cuentas", source: "Bancos, cuentas, partidas", target: "Bank + FinancialAccount", records: { apsara: 6, ashir: 5 }, processed: { apsara: 6, ashir: 5 }, notes: "Cantidad de cuentas asociadas a partidas distinta por empresa.", validation: "Por validar" },
  { entity: "Caja", source: "Movimientos y cortes de caja", target: "CashMovement + CashCut", records: { apsara: 8200, ashir: 0 }, processed: { apsara: 8190, ashir: 0 }, notes: "ASHIR sin caja física en el perfil demo.", validation: "Por validar" },
];

export const STRUCTURAL_DIFFS: { area: string; detail: string; approach: string }[] = [
  { area: "Campos fiscales de créditos", detail: "Una empresa registra campos fiscales asociados a créditos que la otra no tiene.", approach: "Campo opcional habilitado por perfil de empresa; sin regla fiscal implícita." },
  { area: "IVA en conceptos y movimientos", detail: "Columnas de IVA presentes sólo en una de las bases.", approach: "Importe base e IVA separados; IVA opcional; porcentaje no definido." },
  { area: "Retenciones de inversiones", detail: "Retenciones registradas de forma distinta.", approach: "Bruto, retención y neto separados; captura manual hasta validar." },
  { area: "Detalle de pagos a inversionistas", detail: "Diferente nivel de detalle en la aplicación de pagos.", approach: "InvestmentPaymentAllocation flexible por concepto." },
  { area: "Cuentas asociadas a partidas", detail: "Número distinto de cuentas por partida.", approach: "Relación partida–cuentas de uno a muchos; significado pendiente." },
  { area: "Estructuras de inversionistas", detail: "Tablas adicionales cuyo propósito no está claro.", approach: "Se documentan; no se migran hasta confirmar significado." },
];

export const PENDING_RULES: { rule: string; company: "Ambas" | CompanyId; module: string; desc: string; status: "Pendiente" | "En revisión" | "Evidencia solicitada"; evidence: string; expected: string }[] = [
  { rule: "Cálculo de interés por modalidad", company: "Ambas", module: "Créditos", desc: "Fórmula exacta de intereses normales, saldos insolutos y pagos fijos.", status: "En revisión", evidence: "Consultas/macros de Access + 3 expedientes con su tabla impresa.", expected: "Tabla idéntica al centavo." },
  { rule: "Interés moratorio", company: "Ambas", module: "Cobranza", desc: "Base, días, tasa y momento de cálculo.", status: "Pendiente", evidence: "Ejemplos de cobro con moratorio y estado de cuenta.", expected: "Moratorio igual al del sistema actual." },
  { rule: "Orden de aplicación de pagos", company: "Ambas", module: "Cobranza", desc: "¿Moratorio → interés → capital? ¿Manual?", status: "Pendiente", evidence: "Procedimiento del operador y 5 cobros reales anonimizados por el cliente.", expected: "Misma distribución que Access." },
  { rule: "Liquidación anticipada", company: "Ambas", module: "Créditos", desc: "Si incluye intereses futuros, descuentos o comisiones.", status: "Pendiente", evidence: "Política escrita + ejemplo de finiquito.", expected: "Importe de liquidación validado." },
  { rule: "IVA en conceptos", company: "ashir", module: "Créditos", desc: "Qué conceptos llevan IVA y con qué base.", status: "Evidencia solicitada", evidence: "Opinión contable del cliente.", expected: "Configuración de IVA por concepto aprobada." },
  { rule: "Retención en rendimientos", company: "ashir", module: "Inversiones", desc: "Cuándo y cómo se retiene.", status: "Evidencia solicitada", evidence: "Opinión contable + recibos de pago.", expected: "Bruto/retención/neto igual al actual." },
  { rule: "Movimientos de caja entre cuentas", company: "apsara", module: "Tesorería", desc: "Fondeos y depósitos caja ↔ banco.", status: "Pendiente", evidence: "Cortes de caja y estados de cuenta bancarios.", expected: "Saldo de caja y banco conciliados." },
  { rule: "Renovaciones", company: "Ambas", module: "Créditos / Inversiones", desc: "Traslado de saldos, intereses y nuevas condiciones.", status: "Pendiente", evidence: "Expedientes renovados con antes/después.", expected: "Historial y saldos coherentes." },
  { rule: "Cancelaciones", company: "Ambas", module: "Todos", desc: "Quién autoriza y cómo se revierte.", status: "Pendiente", evidence: "Política de cancelaciones.", expected: "Reversión rastreable sin borrar historial." },
  { rule: "Aforo", company: "Ambas", module: "Garantías", desc: "Fórmula y umbrales.", status: "Pendiente", evidence: "Política de garantías.", expected: "Indicador aprobado." },
];
