import { fdateShort } from "@/lib/format";
import type { YieldStatus } from "@/lib/selectors";
import type { ReportDoc } from "@/features/reports/engine";
import type { ReportMeta } from "@/features/reports/report-modal";

/** Renglón de la tabla «Rendimientos y vencimientos». */
export interface YieldListRow {
  key: string;
  invId: string;
  invKey: string;
  investor: string;
  companyId: "apsara" | "ashir";
  n: number;
  date: string;
  capital: number;
  amount: number;
  pending: number;
  accrual: string;
  status: YieldStatus;
  folio?: string;
}

/** Nombre del archivo con el rango de «Pago exigible» seleccionado. */
export function yieldsFileName(company: string, from: string, to: string): string {
  const range = from && to ? `${from} a ${to}` : to ? `hasta ${to}` : from ? `desde ${from}` : "todas las fechas";
  return `rendimientos ${company} ${range}`;
}

/**
 * Reporte de Excel de «Rendimientos y vencimientos». Recibe los MISMOS renglones ya filtrados que muestra la tabla
 * (todas las páginas) y sólo les da formato: no filtra ni recalcula importes.
 */
export function buildYieldsReport(
  rows: YieldListRow[],
  o: { company: string; from: string; to: string; search: string; statusFilter: string; statusLabel: (s: YieldStatus) => string },
  meta: ReportMeta,
): ReportDoc {
  const period = o.from && o.to ? `${fdateShort(o.from)} al ${fdateShort(o.to)}` : o.to ? `Hasta el ${fdateShort(o.to)}` : o.from ? `Desde el ${fdateShort(o.from)}` : "Todas las fechas";
  return {
    ...meta,
    title: "Rendimientos y vencimientos",
    period: `${period} (pago exigible)`,
    filters: [["Estatus", o.statusFilter], ...(o.search ? [["Búsqueda", o.search] as [string, string]] : []), ["Registros", rows.length.toLocaleString("es-MX")]],
    fileName: yieldsFileName(o.company, o.from, o.to),
    sections: [
      {
        sheet: "Rendimientos",
        columns: [
          { key: "date", label: "Pago exigible", type: "date", width: 1.2 },
          { key: "accrual", label: "Generación", type: "date", width: 1 },
          ...(o.company === "consolidado" ? [{ key: "company", label: "Empresa", width: 0.9 }] : []),
          { key: "invKey", label: "Inversión", width: 1.2 },
          { key: "investor", label: "Inversionista", width: 4 },
          { key: "n", label: "Mes", type: "number", width: 0.75 },
          { key: "capital", label: "Capital base", type: "money", width: 1.3 },
          { key: "amount", label: "Rendimiento", type: "money", width: 1.3 },
          { key: "pending", label: "Pendiente", type: "money", width: 1.3 },
          { key: "status", label: "Estatus", width: 1.7 },
          { key: "folio", label: "Folio", width: 1.2 },
        ],
        rows: rows.map((r) => ({
          date: r.date || "Por confirmar",
          accrual: r.accrual,
          company: r.companyId.toUpperCase(),
          invKey: r.invKey,
          investor: r.investor,
          n: r.n,
          capital: Math.max(0, r.capital), // igual que en pantalla
          amount: r.amount,
          pending: r.pending,
          status: o.statusLabel(r.status),
          folio: r.folio,
        })),
        totals: { date: "Total", amount: rows.reduce((x, r) => x + r.amount, 0), pending: rows.reduce((x, r) => x + r.pending, 0) },
      },
    ],
  };
}
