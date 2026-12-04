"use client";

import { FileDown, FileSpreadsheet, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Modal, useToast } from "@/components/overlay";
import { Button, Field, Input, Notice, Segmented, Select } from "@/components/ui";
import { CUTOFF } from "@/lib/format";
import { useDemo } from "@/lib/store";
import { downloadPdf, downloadXlsx, fmtCell, type ReportDoc } from "./engine";

export interface ReportOptions {
  type: string;
  from: string;
  to: string;
  status: string;
  detail: "resumen" | "detallado";
  extra: Record<string, string>;
}

export interface ReportField {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

/** Datos institucionales comunes a todos los reportes. */
export function useReportMeta() {
  const { company, session } = useDemo();
  return {
    companyName: company?.name ?? "APSARA y ASHIR · vista consolidada",
    logoUrl: company?.logoUrl || undefined,
    user: session.user?.name ?? "Usuario",
    cutoff: CUTOFF,
  };
}
export type ReportMeta = ReturnType<typeof useReportMeta>;

/**
 * Modal reutilizable para generar reportes: tipo, rango, estatus, filtros adicionales,
 * resumen o detallado, vista previa y exportación a PDF o Excel.
 */
export function ReportModal({
  open,
  onOpenChange,
  title,
  description,
  types,
  range,
  defaultRange,
  statuses,
  fields,
  detail,
  formats = ["pdf", "xlsx"],
  build,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  types?: { value: string; label: string }[];
  range?: boolean;
  defaultRange?: { from: string; to: string };
  statuses?: { value: string; label: string }[];
  fields?: ReportField[];
  detail?: boolean;
  formats?: ("pdf" | "xlsx")[];
  build: (o: ReportOptions, meta: ReportMeta) => ReportDoc;
}) {
  const meta = useReportMeta();
  const toast = useToast();
  const [o, setO] = useState<ReportOptions>({
    type: types?.[0]?.value ?? "general",
    from: defaultRange?.from ?? "",
    to: defaultRange?.to ?? "",
    status: statuses?.[0]?.value ?? "todos",
    detail: "detallado",
    extra: Object.fromEntries((fields ?? []).map((f) => [f.key, f.options[0]?.value ?? ""])),
  });
  const [busy, setBusy] = useState<"" | "pdf" | "xlsx">("");
  const [search, setSearch] = useState<Record<string, string>>({});
  const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const invalidRange = !!(o.from && o.to && o.from > o.to);

  const doc = useMemo(() => {
    if (!open || invalidRange) return null;
    try {
      return build(o, meta);
    } catch (e) {
      console.error(e);
      return null;
    }
  }, [open, o, meta, build, invalidRange]);

  const run = async (fmt: "pdf" | "xlsx") => {
    if (!doc?.sections.length || busy) return;
    setBusy(fmt);
    try {
      if (fmt === "pdf") await downloadPdf(doc);
      else await downloadXlsx(doc);
      toast({ tone: "ok", title: "Reporte generado", body: `${doc.title} (${fmt.toUpperCase()})` });
    } catch (e) {
      console.error(e);
      toast({ tone: "bad", title: "No se pudo generar el reporte", body: e instanceof Error ? e.message : "" });
    } finally {
      setBusy("");
    }
  };

  const first = doc?.sections[0];
  const totalRows = doc?.sections.reduce((x, s) => x + s.rows.length, 0) ?? 0;

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size="lg"
      footer={
        <>
          <span className="mr-auto text-xs text-muted">{doc ? `${totalRows.toLocaleString("es-MX")} registro(s) · todos los que cumplen los filtros` : ""}</span>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          {formats.includes("xlsx") && (
            <Button icon={busy === "xlsx" ? Loader2 : FileSpreadsheet} disabled={!doc?.sections.length || !!busy} onClick={() => run("xlsx")}>
              Excel
            </Button>
          )}
          {formats.includes("pdf") && (
            <Button variant="primary" icon={busy === "pdf" ? Loader2 : FileDown} disabled={!doc?.sections.length || !!busy} onClick={() => run("pdf")}>
              PDF
            </Button>
          )}
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {types && types.length > 1 && (
          <Field label="Tipo de reporte" className="sm:col-span-2 lg:col-span-1">
            <Select value={o.type} onChange={(e) => setO({ ...o, type: e.target.value })}>
              {types.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {range && (
          <>
            <Field label="Desde">
              <Input type="date" value={o.from} onChange={(e) => setO({ ...o, from: e.target.value })} />
            </Field>
            <Field label="Hasta" error={invalidRange ? "La fecha final es anterior a la inicial" : undefined}>
              <Input type="date" value={o.to} onChange={(e) => setO({ ...o, to: e.target.value })} />
            </Field>
          </>
        )}
        {statuses && (
          <Field label="Estatus">
            <Select value={o.status} onChange={(e) => setO({ ...o, status: e.target.value })}>
              {statuses.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {fields?.map((f) => {
          const long = f.options.length > 12;
          const q = norm(search[f.key] ?? "");
          const opts = long && q ? f.options.filter((t, i) => i === 0 || t.value === o.extra[f.key] || norm(t.label).includes(q)) : f.options;
          return (
            <Field key={f.key} label={f.label} className={long ? "sm:col-span-2" : undefined}>
              <div className={long ? "grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]" : undefined}>
                {long && <Input type="search" aria-label={`Buscar ${f.label.toLowerCase()}`} placeholder={`Buscar ${f.label.toLowerCase()}…`} value={search[f.key] ?? ""} onChange={(e) => setSearch({ ...search, [f.key]: e.target.value })} />}
                <Select aria-label={f.label} value={o.extra[f.key] ?? ""} onChange={(e) => setO({ ...o, extra: { ...o.extra, [f.key]: e.target.value } })}>
                  {opts.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
            </Field>
          );
        })}
        {detail && (
          <Field label="Nivel de detalle">
            <Segmented
              label="Nivel de detalle"
              size="sm"
              value={o.detail}
              onChange={(v) => setO({ ...o, detail: v })}
              options={[
                { value: "resumen", label: "Resumen" },
                { value: "detallado", label: "Detallado" },
              ]}
            />
          </Field>
        )}
      </div>

      <div className="mt-4 rounded-lg border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-3 py-2 text-xs">
          <span className="font-semibold">Vista previa</span>
          <span className="text-muted">{doc ? `${meta.companyName} · corte ${fmtCell(meta.cutoff, "date")}` : ""}</span>
        </div>
        {!doc ? (
          <p className="p-4 text-sm text-muted">{invalidRange ? "Corrige el rango de fechas." : "Selecciona los filtros del reporte."}</p>
        ) : !doc.sections.length ? (
          <p className="p-4 text-sm text-muted">{doc.notes?.[0] ?? "Selecciona los filtros del reporte."}</p>
        ) : (
          <div className="max-h-[42vh] overflow-auto p-3">
            <p className="text-sm font-semibold">{doc.title}</p>
            {doc.subtitle && <p className="text-xs text-muted">{doc.subtitle}</p>}
            {!!doc.kpis?.length && (
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {doc.kpis.map((k) => (
                  <div key={k.label} className="rounded-md border border-line px-2 py-1.5">
                    <p className="text-[10px] uppercase tracking-wide text-muted">{k.label}</p>
                    <p className="text-sm font-semibold tabular-nums">{k.value}</p>
                  </div>
                ))}
              </div>
            )}
            {first && (
              <table className="mt-3 w-full text-xs">
                <thead>
                  <tr className="border-b border-line text-left text-muted">
                    {first.columns.map((c) => (
                      <th key={c.key} className={c.type === "money" || c.type === "number" ? "px-1.5 py-1 text-right" : "px-1.5 py-1"}>
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {first.rows.slice(0, 25).map((r, i) => (
                    <tr key={i} className="border-b border-line/60">
                      {first.columns.map((c) => (
                        <td key={c.key} className={c.type === "money" || c.type === "number" ? "px-1.5 py-1 text-right tabular-nums" : "px-1.5 py-1"}>
                          {fmtCell(r[c.key], c.type)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {!first.rows.length && (
                    <tr>
                      <td colSpan={first.columns.length} className="px-1.5 py-3 text-center text-muted">
                        Sin registros con los filtros seleccionados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
            {first && first.rows.length > 25 && <p className="mt-2 text-xs text-muted">Se muestran 25 de {first.rows.length.toLocaleString("es-MX")} filas; el archivo incluye todas.</p>}
            {doc.sections.length > 1 && <p className="mt-1 text-xs text-muted">El reporte contiene {doc.sections.length} secciones.</p>}
          </div>
        )}
      </div>
      {doc?.notes?.length ? (
        <Notice className="mt-3" tone="info">
          {doc.notes[0]}
        </Notice>
      ) : null}
    </Modal>
  );
}
