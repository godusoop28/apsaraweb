/**
 * Infraestructura central de reportes (PDF y Excel).
 * Un reporte se describe una sola vez (ReportDoc) y se exporta a PDF (jsPDF + autoTable) y a XLSX (ExcelJS):
 *  - PDF: fondo blanco, encabezado institucional, KPI ejecutivos, tablas con encabezado repetido,
 *    importes alineados a la derecha, totales, pie con "Página X de Y" y aviso de confidencialidad.
 *  - XLSX: valores numéricos y fechas reales, formato MXN, encabezado congelado y autofiltro;
 *    los textos se protegen contra inyección de fórmulas.
 * Se generan con TODOS los registros que cumplen los filtros (no sólo la página visible).
 */
import { fdateShort, money, nowStamp } from "@/lib/format";
import { safeCell } from "@/lib/recon";

export type ColType = "text" | "money" | "date" | "number" | "pct";

export interface ReportColumn {
  key: string;
  label: string;
  type?: ColType;
  /** Ancho relativo (PDF) y en caracteres (Excel). */
  width?: number;
}

export type Cell = string | number | null | undefined;

export interface ReportSection {
  title?: string;
  /** Nombre de la hoja en Excel (máx. 31 caracteres). */
  sheet?: string;
  columns: ReportColumn[];
  rows: Record<string, Cell>[];
  totals?: Record<string, Cell>;
  note?: string;
}

export interface ReportDoc {
  title: string;
  subtitle?: string;
  companyName: string;
  logoUrl?: string;
  period?: string;
  cutoff: string;
  user: string;
  filters: [string, string][];
  kpis?: { label: string; value: string }[];
  sections: ReportSection[];
  orientation?: "portrait" | "landscape";
  notes?: string[];
  fileName: string;
}

export const CONFIDENTIAL = "Documento confidencial de uso interno. Contiene información financiera y datos personales protegidos.";

export function fmtCell(v: Cell, type: ColType = "text"): string {
  if (v === null || v === undefined || v === "") return "—";
  if (type === "money") return typeof v === "number" ? money(v) : String(v);
  if (type === "date") return typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? fdateShort(v.slice(0, 10)) : String(v);
  if (type === "number") return typeof v === "number" ? v.toLocaleString("es-MX") : String(v);
  if (type === "pct") return typeof v === "number" ? `${v.toLocaleString("es-MX", { maximumFractionDigits: 2 })}%` : String(v);
  return String(v);
}

function slug(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function loadImage(url: string): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const data = await new Promise<string>((ok, ko) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.onerror = ko;
      r.readAsDataURL(blob);
    });
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = ko;
      i.src = data;
    });
    return { data, w: img.naturalWidth, h: img.naturalHeight };
  } catch {
    return null;
  }
}

/**
 * Anchos de columna: ninguna palabra, fecha o importe se parte en dos renglones (mínimo = su texto indivisible
 * más largo, incluidos encabezado y totales); el espacio restante se reparte entre las columnas de texto
 * según su peso, hasta el ancho que necesitan.
 */
function columnWidths(pdf: { getStringUnitWidth: (t: string) => number }, sec: ReportSection, numeric: boolean[], avail: number, fontSize: number): number[] {
  const pad = 8;
  const tw = (t: string, bold = false) => pdf.getStringUnitWidth(t) * fontSize * (bold ? 1.08 : 1) + pad;
  const cells = (c: ReportColumn) => [...sec.rows.map((r) => fmtCell(r[c.key], c.type)), ...(sec.totals?.[c.key] !== undefined ? [fmtCell(sec.totals[c.key], c.type)] : [])];
  const min: number[] = [];
  const pref: number[] = [];
  sec.columns.forEach((c, i) => {
    const vals = cells(c);
    const whole = numeric[i] || c.type === "date";
    let mn = Math.max(...c.label.split(/\s+/).map((w) => tw(w, true)));
    let pf = tw(c.label, true);
    for (const v of vals) {
      const full = tw(v);
      pf = Math.max(pf, full);
      mn = Math.max(mn, whole ? full : Math.max(...v.split(/\s+/).map((w) => tw(w))));
    }
    min.push(Math.min(mn, avail * 0.3));
    pref.push(Math.min(Math.max(pf, mn), avail * 0.45));
  });
  const sumMin = min.reduce((x, v) => x + v, 0);
  if (sumMin >= avail) return min.map((v) => (v * avail) / sumMin);
  const w = [...min];
  let extra = avail - sumMin;
  for (let pass = 0; pass < 4 && extra > 0.5; pass++) {
    const open = sec.columns.map((c, i) => (!numeric[i] && w[i] < pref[i] ? c.width ?? 1 : 0));
    const tot = open.reduce((x, v) => x + v, 0);
    if (!tot) break;
    let used = 0;
    open.forEach((o, i) => {
      if (!o) return;
      const add = Math.min((extra * o) / tot, pref[i] - w[i]);
      w[i] += add;
      used += add;
    });
    extra -= used;
  }
  if (extra > 0.5) {
    const wt = sec.columns.reduce((x, c, i) => x + (numeric[i] ? 0.35 : c.width ?? 1), 0);
    sec.columns.forEach((c, i) => (w[i] += (extra * (numeric[i] ? 0.35 : c.width ?? 1)) / wt));
  }
  return w;
}

const INK: [number, number, number] = [28, 37, 46];
const MUTED: [number, number, number] = [110, 118, 128];
const LINE: [number, number, number] = [222, 226, 230];
const HEAD: [number, number, number] = [36, 52, 66];

export async function downloadPdf(doc: ReportDoc) {
  const logo = doc.logoUrl && !doc.logoUrl.endsWith(".svg") ? await loadImage(doc.logoUrl) : null;
  download(await buildPdf(doc, logo), `${slug(doc.fileName)}.pdf`);
}

/** Genera el PDF como Blob (sin descargar): lo usan la descarga y las pruebas de formato. */
export async function buildPdf(doc: ReportDoc, logo: { data: string; w: number; h: number } | null = null): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const landscape = doc.orientation === "landscape" || doc.sections.some((s) => s.columns.length > 7);
  const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "letter" });
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();
  const M = 36;
  const generated = nowStamp();

  // ---------- encabezado (primera página) ----------
  let y = M;
  if (logo) {
    const h = 34;
    const w = Math.min(140, (logo.w / logo.h) * h);
    pdf.addImage(logo.data, logo.data.includes("image/png") ? "PNG" : "JPEG", M, y, w, h);
  } else {
    pdf.setFont("helvetica", "bold").setFontSize(13).setTextColor(...INK).text(doc.companyName, M, y + 14);
  }
  pdf.setFont("helvetica", "normal").setFontSize(8).setTextColor(...MUTED);
  pdf.text([`Generado: ${generated}`, `Usuario: ${doc.user}`, `Fecha de corte: ${fdateShort(doc.cutoff)}`], W - M, y + 6, { align: "right" });
  y += 48;
  pdf.setFont("helvetica", "bold").setFontSize(15).setTextColor(...INK).text(doc.title, M, y);
  y += 16;
  if (doc.subtitle) {
    pdf.setFont("helvetica", "normal").setFontSize(10).setTextColor(...MUTED).text(doc.subtitle, M, y);
    y += 14;
  }
  const meta = [doc.companyName && logo ? `Empresa: ${doc.companyName}` : "", doc.period ? `Periodo: ${doc.period}` : "", ...doc.filters.map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join("   ·   ");
  if (meta) {
    const lines = pdf.setFontSize(8).splitTextToSize(meta, W - 2 * M);
    pdf.setTextColor(...MUTED).text(lines, M, y);
    y += lines.length * 10 + 4;
  }
  pdf.setDrawColor(...LINE).setLineWidth(0.6).line(M, y, W - M, y);
  y += 12;

  // ---------- KPI ----------
  if (doc.kpis?.length) {
    const per = Math.min(doc.kpis.length, landscape ? 6 : 4);
    const bw = (W - 2 * M - (per - 1) * 8) / per;
    doc.kpis.forEach((k, i) => {
      const col = i % per;
      const row = Math.floor(i / per);
      const x = M + col * (bw + 8);
      const yy = y + row * 46;
      pdf.setDrawColor(...LINE).setFillColor(250, 250, 249).roundedRect(x, yy, bw, 38, 3, 3, "FD");
      pdf.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...MUTED).text(k.label.toUpperCase(), x + 8, yy + 13);
      pdf.setFont("helvetica", "bold").setFontSize(11).setTextColor(...INK).text(k.value, x + 8, yy + 29);
    });
    y += Math.ceil(doc.kpis.length / per) * 46 + 6;
  }

  // ---------- secciones ----------
  for (const sec of doc.sections) {
    if (y > H - 120) {
      pdf.addPage();
      y = M;
    }
    if (sec.title) {
      pdf.setFont("helvetica", "bold").setFontSize(10.5).setTextColor(...INK).text(sec.title, M, y + 4);
      y += 12;
    }
    const avail = W - 2 * M;
    const fontSize = sec.columns.length > 9 ? 6.8 : 7.8;
    const numeric = sec.columns.map((c) => c.type === "money" || c.type === "number" || c.type === "pct");
    const widths = columnWidths(pdf, sec, numeric, avail, fontSize);
    const body = sec.rows.length ? sec.rows.map((r) => sec.columns.map((c) => fmtCell(r[c.key], c.type))) : [[{ content: "Sin registros con los filtros seleccionados.", colSpan: sec.columns.length, styles: { halign: "center" as const, textColor: MUTED } }]];
    const foot = sec.totals ? [sec.columns.map((c) => (sec.totals![c.key] === undefined ? "" : fmtCell(sec.totals![c.key], c.type)))] : undefined;
    autoTable(pdf, {
      startY: y,
      head: [sec.columns.map((c) => c.label)],
      body,
      foot,
      showHead: "everyPage",
      showFoot: "lastPage",
      rowPageBreak: "avoid",
      margin: { left: M, right: M, top: M + 6, bottom: 48 },
      theme: "plain",
      styles: { font: "helvetica", fontSize, cellPadding: 3.5, textColor: INK, lineColor: LINE, lineWidth: { bottom: 0.4 }, overflow: "linebreak" },
      headStyles: { fillColor: HEAD, textColor: [255, 255, 255], fontStyle: "bold", lineWidth: 0 },
      footStyles: { fillColor: [244, 245, 246], textColor: INK, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [252, 252, 251] },
      columnStyles: Object.fromEntries(sec.columns.map((_c, i) => [i, { halign: numeric[i] ? ("right" as const) : ("left" as const), cellWidth: widths[i] }])),
      // Encabezado, cuerpo y totales con la misma alineación; los importes nunca se parten en dos renglones.
      didParseCell: (d) => {
        if (numeric[d.column.index] && !(d.section === "body" && !sec.rows.length)) {
          d.cell.styles.halign = "right";
          if (d.section !== "head") d.cell.styles.overflow = "visible";
        }
      },
    });
    y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    if (sec.note) {
      const lines = pdf.setFont("helvetica", "italic").setFontSize(7.5).splitTextToSize(sec.note, W - 2 * M);
      pdf.setTextColor(...MUTED).text(lines, M, y + 4);
      y += lines.length * 9 + 8;
    }
    y += 8;
  }
  if (doc.notes?.length) {
    if (y > H - 90) {
      pdf.addPage();
      y = M;
    }
    const lines = pdf.setFont("helvetica", "normal").setFontSize(7.5).splitTextToSize(doc.notes.map((n) => `• ${n}`).join("\n"), W - 2 * M);
    pdf.setTextColor(...MUTED).text(lines, M, y + 4);
  }

  // ---------- pie en todas las páginas ----------
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(...LINE).setLineWidth(0.5).line(M, H - 34, W - M, H - 34);
    pdf.setFont("helvetica", "normal").setFontSize(7).setTextColor(...MUTED);
    pdf.text(`${doc.companyName} · ${doc.title}`, M, H - 22);
    pdf.text(CONFIDENTIAL, M, H - 13);
    pdf.text(`Página ${p} de ${pages}`, W - M, H - 22, { align: "right" });
  }
  return pdf.output("blob");
}

const NUM_FMT: Record<ColType, string | undefined> = { money: '"$"#,##0.00;[Red]-"$"#,##0.00', date: "dd/mm/yyyy", number: "#,##0", pct: '0.00"%"', text: undefined };

function excelValue(v: Cell, type: ColType = "text"): string | number | Date | null {
  if (v === null || v === undefined || v === "") return null;
  if (type === "money" && typeof v === "number") return Math.round(v) / 100;
  if (type === "date" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) {
    const [y, m, d] = v.slice(0, 10).split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)); // fecha sin hora: evita corrimientos por zona horaria
  }
  if ((type === "number" || type === "pct") && typeof v === "number") return v;
  return safeCell(String(v));
}

export async function buildXlsx(doc: ReportDoc): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = doc.user;
  wb.created = new Date();
  const used = new Set<string>();
  const sheetName = (raw: string) => {
    let n = raw.replace(/[\\/*?:[\]]/g, " ").slice(0, 31) || "Hoja";
    let i = 2;
    while (used.has(n.toLowerCase())) n = `${raw.slice(0, 27)} (${i++})`;
    used.add(n.toLowerCase());
    return n;
  };
  doc.sections.forEach((sec, idx) => {
    const ws = wb.addWorksheet(sheetName(sec.sheet ?? sec.title ?? (idx === 0 ? "Reporte" : `Sección ${idx + 1}`)));
    const head: string[][] = [
      [safeCell(doc.companyName)],
      [safeCell(doc.title + (sec.title && sec.title !== doc.title ? ` · ${sec.title}` : ""))],
      [`Fecha de corte: ${fdateShort(doc.cutoff)} · Generado: ${nowStamp()} · Usuario: ${safeCell(doc.user)}`],
      [safeCell([doc.period ? `Periodo: ${doc.period}` : "", ...doc.filters.map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(" · "))],
    ];
    head.forEach((r) => ws.addRow(r));
    ws.getRow(1).font = { bold: true, size: 12 };
    ws.getRow(2).font = { bold: true, size: 11 };
    ws.getRow(3).font = { color: { argb: "FF6E7680" }, size: 9 };
    ws.getRow(4).font = { color: { argb: "FF6E7680" }, size: 9 };
    ws.addRow([]);
    const headerRow = ws.addRow(sec.columns.map((c) => c.label));
    const hr = headerRow.number;
    headerRow.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF243442" } };
      c.alignment = { vertical: "middle" };
    });
    for (const r of sec.rows) ws.addRow(sec.columns.map((c) => excelValue(r[c.key], c.type)));
    if (sec.totals) {
      const tr = ws.addRow(sec.columns.map((c) => excelValue(sec.totals![c.key], c.type)));
      tr.font = { bold: true };
      tr.eachCell((c) => (c.border = { top: { style: "thin" } }));
    }
    sec.columns.forEach((c, i) => {
      const col = ws.getColumn(i + 1);
      col.width = Math.max(10, Math.min(60, (c.width ?? 1) * 14));
      const f = NUM_FMT[c.type ?? "text"];
      if (f) col.numFmt = f;
      if (c.type === "money" || c.type === "number" || c.type === "pct") col.alignment = { horizontal: "right" };
    });
    ws.views = [{ state: "frozen", ySplit: hr }];
    ws.autoFilter = { from: { row: hr, column: 1 }, to: { row: hr + Math.max(sec.rows.length, 1), column: sec.columns.length } };
    if (sec.note) ws.addRow([]).getCell(1);
    if (sec.note) ws.addRow([safeCell(sec.note)]).font = { italic: true, size: 9 };
  });
  if (doc.kpis?.length || doc.notes?.length) {
    const ws = wb.addWorksheet(sheetName("Resumen ejecutivo"));
    ws.addRow([safeCell(doc.title)]).font = { bold: true, size: 12 };
    ws.addRow([]);
    for (const k of doc.kpis ?? []) ws.addRow([safeCell(k.label), safeCell(k.value)]);
    ws.addRow([]);
    for (const n of doc.notes ?? []) ws.addRow([safeCell(n)]);
    ws.addRow([CONFIDENTIAL]).font = { italic: true, size: 9 };
    ws.getColumn(1).width = 42;
    ws.getColumn(2).width = 24;
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function downloadXlsx(doc: ReportDoc) {
  download(await buildXlsx(doc), `${slug(doc.fileName)}.xlsx`);
}
