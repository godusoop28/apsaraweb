"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Eye, FileDown, FilePlus2, Printer } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useDemo } from "@/lib/store";
import { usePerm } from "@/lib/use-perm";
import { Modal, useConfirm, useToast } from "@/components/overlay";
import { Badge, Button, Card, Field, Input, Notice, Select } from "@/components/ui";
import { OFFICIAL_FORMATS, OFFICIAL_TYPES, officialAvailable, pickWordTemplate, resolveOfficialDoc, type OfficialContext, type OfficialDocType, type ResolvedField } from "@/lib/officialdocs";
import type { CompanyId, DocTemplate, GeneratedDoc } from "@/lib/types";

/* --------------------------------------------- Comunicación con la API --------------------------------------------- */

async function postJson<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "X-Apsara-Request": "1", "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "No hay conexión con el servidor.");
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Error ${res.status}`);
  return data;
}

async function getBlob(path: string): Promise<Blob> {
  const res = await fetch(`/api${path}`, { credentials: "same-origin", cache: "no-store", headers: { "X-Apsara-Request": "1" } });
  if (!res.ok) {
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, d.error ?? `Error ${res.status}`);
  }
  return res.blob();
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const b64ToBytes = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));

/** Muestra el DOCX real (no una pantalla genérica) con docx-preview. */
async function renderDocx(el: HTMLElement, data: Blob | ArrayBuffer | Uint8Array) {
  const { renderAsync } = await import("docx-preview");
  el.innerHTML = "";
  await renderAsync(data instanceof Uint8Array ? new Blob([data as BlobPart]) : data, el, undefined, { inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: false, experimental: true });
}

function printPreview(el: HTMLElement | null, title: string) {
  if (!el) return;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!doctype html><html><head><title>${title.replace(/[<>&]/g, "")}</title><style>@page{margin:0} body{margin:0} .docx-wrapper{background:none!important;padding:0!important} .docx-wrapper>section.docx{box-shadow:none!important;margin:0 auto!important}</style></head><body>${el.innerHTML}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}

export async function downloadGeneratedDoc(d: GeneratedDoc, kind: "docx" | "pdf") {
  const blob = await getBlob(`/documents/${encodeURIComponent(d.id)}/${kind}`);
  saveBlob(blob, (kind === "pdf" ? d.files?.pdfName : d.files?.docxName) ?? `${d.folio}.${kind}`);
}

/* ------------------------------------------------------ Estado ----------------------------------------------------- */

export function templateStatusLabel(t?: DocTemplate): { label: string; tone: "ok" | "warn" | "bad" | "neutral" } {
  if (!t) return { label: "Instalando formato…", tone: "neutral" };
  if (t.status === "Oficial") return { label: `Oficial · v${t.version}`, tone: "ok" };
  if (t.issues?.length) return { label: `Con problemas técnicos · v${t.version}`, tone: "bad" };
  return { label: `Pendiente de aprobación · v${t.version}`, tone: "warn" };
}

/** Formatos oficiales disponibles para un expediente (empresa, tipo de persona, plantilla). */
export function useOfficialFormats(sourceType: "credit" | "investment", sourceId: string) {
  const { state } = useDemo();
  return useMemo(() => {
    const src = sourceType === "credit" ? state.credits.find((c) => c.id === sourceId) : state.investments.find((i) => i.id === sourceId);
    if (!src) return [];
    const cid = src.companyId as CompanyId;
    const personType = sourceType === "credit" ? state.clients.find((c) => c.id === (src as { clientId: string }).clientId)?.personType : undefined;
    return OFFICIAL_TYPES.filter((t) => OFFICIAL_FORMATS[t].source === sourceType && officialAvailable(t, cid) && (!OFFICIAL_FORMATS[t].personType || OFFICIAL_FORMATS[t].personType === personType)).map((t) => ({ type: t, template: pickWordTemplate(state.templates ?? [], cid, t) }));
  }, [state, sourceType, sourceId]);
}

/* -------------------------------------------- Generador de documentos ---------------------------------------------- */

const ORIGIN_SECTIONS: { title: string; origins: ResolvedField["origin"][] }[] = [
  { title: "Datos del expediente", origins: ["Automático", "Calculado"] },
  { title: "Condiciones de la operación", origins: ["Financiero"] },
  { title: "Campos adicionales", origins: ["Manual"] },
];

function inputValue(f: ResolvedField): string {
  if (!f.raw) return "";
  if (f.kind === "money") return (Number(f.raw) / 100).toFixed(2);
  return f.raw;
}

/** Valor que el expediente propone para el campo (antes de cualquier captura manual). */
function systemValue(f: ResolvedField): string {
  const raw = f.overridden ? (f.systemRaw ?? "") : f.raw;
  return inputValue({ ...f, raw });
}

export interface OfficialDocModalProps {
  type: OfficialDocType;
  /** Expedientes entre los que se elige (desde Clientes o Inversionistas puede haber varios). */
  sources: { id: string; label: string }[];
  initialSourceId?: string;
  preset?: { guaranteeId?: string; operationId?: string };
  context: string;
  onClose: () => void;
}

export function OfficialDocModal({ type, sources, initialSourceId, preset, context, onClose }: OfficialDocModalProps) {
  const { state, prefs, reload } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const fmt = OFFICIAL_FORMATS[type];
  const [sourceId, setSourceId] = useState(initialSourceId ?? (sources.length === 1 ? sources[0].id : ""));
  const [guaranteeId, setGuaranteeId] = useState(preset?.guaranteeId ?? "");
  const [operationId, setOperationId] = useState(preset?.operationId ?? "");
  const [guarantorId, setGuarantorId] = useState("");
  const [asOf, setAsOf] = useState("");
  const [manual, setManual] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"" | "preview" | "generate">("");
  const [preview, setPreview] = useState<{ pdf: string | null; pdfAvailable: boolean } | null>(null);
  const [generated, setGenerated] = useState<{ id: string; status: string; pdfAvailable: boolean; pdfError?: string } | null>(null);
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const company = prefs.company;

  const ctx: OfficialContext = useMemo(
    () => ({ type, sourceId, guaranteeId: guaranteeId || undefined, operationId: operationId || undefined, guarantorId: guarantorId || undefined, asOf: asOf || undefined, manual: Object.keys(manual).length ? manual : undefined }),
    [type, sourceId, guaranteeId, operationId, guarantorId, asOf, manual],
  );
  const r = useMemo(() => (sourceId ? resolveOfficialDoc(state, company, ctx) : null), [state, company, ctx, sourceId]);
  const tpl = r && !r.error ? pickWordTemplate(state.templates ?? [], r.companyId, type) : undefined;
  const official = tpl?.status === "Oficial";
  const officialBlocked = !!r && (r.missing.length > 0 || r.officialBlockers.length > 0);
  const canCreate = can("Documentos", "crear");
  const disabled = !r || !!r.error || !r.ok || !tpl || !canCreate || (official && officialBlocked);

  // Cualquier cambio invalida la vista previa y el documento generado.
  useEffect(() => {
    setPreview(null);
    setGenerated(null);
    setError("");
    if (box.current) box.current.innerHTML = "";
  }, [ctx]);

  const body = () => ({ company, ctx, context });
  const runPreview = async () => {
    setBusy("preview");
    setError("");
    try {
      const d = await postJson<{ docxBase64: string; pdfBase64: string | null; pdfAvailable: boolean }>("/documents/preview", body());
      setPreview({ pdf: d.pdfBase64, pdfAvailable: d.pdfAvailable });
      if (box.current) await renderDocx(box.current, b64ToBytes(d.docxBase64));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No fue posible generar la vista previa.");
    } finally {
      setBusy("");
    }
  };
  const runGenerate = async () => {
    setBusy("generate");
    setError("");
    try {
      const d = await postJson<{ id: string; status: string; pdfAvailable: boolean; pdfError?: string }>("/documents/generate", body());
      setGenerated(d);
      toast({ title: d.status === "Emitido" ? "Documento emitido" : "Documento de prueba generado", body: `${fmt.label}${d.pdfError ? ` · ${d.pdfError}` : d.pdfAvailable ? "" : " · El PDF no está disponible: el servidor no tiene conversor configurado."}` });
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No fue posible generar el documento.");
    } finally {
      setBusy("");
    }
  };
  const doc = generated ? state.generatedDocs.find((x) => x.id === generated.id) : undefined;
  const st = templateStatusLabel(tpl);

  const editableInput = (f: ResolvedField) => {
    const v = manual[f.id] ?? inputValue(f);
    // Si el valor vuelve a ser el del expediente, deja de ser una captura manual.
    const set = (x: string) =>
      setManual((m) => {
        const n = { ...m };
        if (x === systemValue(f)) delete n[f.id];
        else n[f.id] = x;
        return n;
      });
    if (f.kind === "date") return <Input type="date" value={v} onChange={(e) => set(e.target.value)} />;
    const numeric = f.kind === "money" || f.kind === "rate" || f.kind === "percent" || f.kind === "int";
    return <Input value={v} inputMode={numeric ? "decimal" : undefined} maxLength={200} onChange={(e) => set(e.target.value)} placeholder={f.kind === "money" ? "0.00" : f.kind === "rate" || f.kind === "percent" ? "0.00 (%)" : ""} />;
  };
  const edited = Object.keys(manual).length;

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title="Generar documento"
      description={`${fmt.label} · ${(r?.companyId ?? (company === "consolidado" ? "" : company)).toUpperCase()}${r?.sourceKey ? ` · expediente ${r.sourceKey}` : ""}`}
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button icon={Eye} onClick={runPreview} disabled={!r || !!r.error || !r.ok || !tpl || !canCreate || !!busy}>{busy === "preview" ? "Preparando…" : "Generar vista previa"}</Button>
          {preview && <Button icon={Printer} onClick={() => printPreview(box.current, fmt.label)}>Imprimir vista previa</Button>}
          {!generated ? (
            <Button variant="primary" icon={FilePlus2} onClick={runGenerate} disabled={disabled || !!busy}>{busy === "generate" ? "Generando…" : official ? "Generar documento" : "Generar documento de prueba"}</Button>
          ) : (
            <>
              <Button variant="primary" icon={Download} disabled={!doc} onClick={() => doc && downloadGeneratedDoc(doc, "docx").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>Descargar Word</Button>
              <Button icon={FileDown} disabled={!doc?.files?.pdf} onClick={() => doc && downloadGeneratedDoc(doc, "pdf").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>{doc?.files?.pdf ? "Descargar PDF" : "PDF no disponible"}</Button>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
          <span>Plantilla:</span>
          <Badge tone={st.tone}>{st.label}</Badge>
          {tpl?.source && <span>· archivo de la empresa «{tpl.source.name}»</span>}
        </div>
        {!tpl && r && !r.error && <Notice tone="info">El formato oficial se instala automáticamente al iniciar el servidor. Recargue la página en unos segundos.</Notice>}
        {tpl && !official && <Notice tone="warn">El formato está pendiente de aprobación: el documento se genera como prueba sin validez, con una leyenda visible.</Notice>}

        {sources.length > 1 && (
          <Field label={fmt.source === "credit" ? "Expediente de crédito" : "Inversión"} required>
            <Select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              <option value="">Seleccione…</option>
              {sources.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </Select>
          </Field>
        )}
        {!sourceId && <Notice tone="info">Seleccione el expediente: los datos financieros se toman únicamente de ese expediente.</Notice>}
        {r?.error && <Notice tone="bad">{r.error}</Notice>}

        {r && !r.error && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {r.options.vehicles && (
                <Field label="Vehículo de la compraventa" required hint="Sólo los vehículos registrados en este crédito">
                  <Select value={guaranteeId} onChange={(e) => setGuaranteeId(e.target.value)}>
                    <option value="">Seleccione el vehículo…</option>
                    {r.options.vehicles.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </Select>
                </Field>
              )}
              {r.options.disbursements && (type === "recibo-efectivo" || r.options.disbursements.length > 0) && (
                <Field label="Entrega de efectivo" required={type === "recibo-efectivo"} hint="Operación registrada en caja o en la cuenta interna de capital">
                  <Select value={operationId} onChange={(e) => setOperationId(e.target.value)}>
                    <option value="">{type === "recibo-efectivo" ? "Seleccione la entrega…" : "Sin entrega registrada (importe del crédito)"}</option>
                    {r.options.disbursements.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </Select>
                </Field>
              )}
              {r.options.guarantors && r.options.guarantors.length > 1 && (
                <Field label="Aval de la solicitud" required>
                  <Select value={guarantorId} onChange={(e) => setGuarantorId(e.target.value)}>
                    <option value="">Seleccione…</option>
                    {r.options.guarantors.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </Select>
                </Field>
              )}
              {r.options.versions && r.options.versions.length > 1 && (
                <Field label="Condiciones de la inversión" hint="Versión de capital, tasa, plazo y frecuencia que refleja el documento">
                  <Select value={asOf || r.refs.asOf || ""} onChange={(e) => setAsOf(e.target.value)}>
                    {r.options.versions.map((x) => <option key={x.date} value={x.date}>{x.label}</option>)}
                  </Select>
                </Field>
              )}
            </div>

            {r.blockers.length > 0 && <Notice tone="bad">{r.blockers.join(" ")}</Notice>}
            {(r.missing.length > 0 || r.officialBlockers.length > 0) && (
              <Notice tone={official ? "bad" : "warn"}>
                {r.missing.length > 0 && <>Datos obligatorios pendientes: {r.missing.join(", ")}. Complételos en el expediente{r.fields.some((x) => x.editable && x.missing) ? " o en los campos de este documento" : ""}. </>}
                {r.officialBlockers.join(" ")}
                {official ? " No se puede emitir el documento oficial hasta resolverlo." : " El documento de prueba los dejará en blanco."}
              </Notice>
            )}
            {r.warnings.map((w) => <Notice key={w} tone="info">{w}</Notice>)}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] text-muted">Todos los campos se llenan con los datos del expediente y pueden corregirse a mano. Los cambios sólo aplican a este documento; el expediente no se modifica.</p>
              {edited > 0 && <Button size="sm" variant="ghost" onClick={() => setManual({})}>Restablecer {edited} campo{edited === 1 ? "" : "s"} editado{edited === 1 ? "" : "s"}</Button>}
            </div>
            {ORIGIN_SECTIONS.map((sec) => {
              const list = r.fields.filter((x) => sec.origins.includes(x.origin));
              if (!list.length) return null;
              return (
                <Card key={sec.title} className="p-3">
                  <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink-2">{sec.title}</p>
                  <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                    {list.map((x) => (
                      <Field key={x.id} label={`${x.label}${x.id in manual ? " · editado" : ""}`} required={x.required} hint={x.missing ? "Falta: captúrelo aquí o en el expediente" : x.source}>
                        {editableInput(x)}
                      </Field>
                    ))}
                  </div>
                </Card>
              );
            })}
            {r.rows.garantias && (
              <Card className="p-3">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-ink-2">Garantías del expediente ({r.rows.garantias.length})</p>
                {r.rows.garantias.length ? (
                  <table className="w-full text-[12px]">
                    <thead><tr className="text-left text-muted"><th>Tipo</th><th>Documento</th><th>Valor</th><th>Descripción</th></tr></thead>
                    <tbody>{r.rows.garantias.map((g, i) => <tr key={i} className="border-t border-line-soft"><td>{g.Tipo}</td><td>{g.Documento}</td><td>{g.Valor}</td><td>{g.Descripcion}</td></tr>)}</tbody>
                  </table>
                ) : (
                  <p className="text-[12px] text-muted">Sin garantías registradas: la tabla del formato conserva su encabezado y filas vacías.</p>
                )}
              </Card>
            )}
          </>
        )}

        {error && <Notice tone="bad">{error}</Notice>}
        {preview && !preview.pdfAvailable && <Notice tone="info">Vista previa del archivo Word. El PDF todavía no está disponible: el servidor no tiene un conversor configurado. Para imprimir con fidelidad total use el Word descargado.</Notice>}
        {preview?.pdf && (
          <Button size="sm" icon={FileDown} onClick={() => saveBlob(new Blob([b64ToBytes(preview.pdf!) as BlobPart], { type: "application/pdf" }), "vista-previa.pdf")}>Ver PDF de la vista previa</Button>
        )}
        {generated && <Notice tone="ok">Documento registrado en el historial ({doc?.folio ?? generated.id}) · {generated.status}. Generarlo no registró movimientos financieros.</Notice>}
        <div ref={box} className="max-h-[70vh] overflow-auto rounded-lg border border-line bg-neutral-100" />
      </div>
    </Modal>
  );
}

/* ------------------------------------------ Lista dentro de un expediente ------------------------------------------ */

export function OfficialDocsPanel({ sourceType, sourceId, context }: { sourceType: "credit" | "investment"; sourceId: string; context: string }) {
  const can = usePerm();
  const formats = useOfficialFormats(sourceType, sourceId);
  const [open, setOpen] = useState<OfficialDocType | null>(null);
  if (!formats.length) return null;
  return (
    <Card className="p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[13px] font-semibold">Formatos oficiales de la empresa (Word)</p>
        <span className="text-[11.5px] text-muted">Datos tomados del expediente · sin Access ni macros</span>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {formats.map(({ type, template }) => {
          const st = templateStatusLabel(template);
          return (
            <li key={type} className="flex flex-col gap-2 rounded-lg border border-line p-3">
              <div>
                <p className="text-[13px] font-semibold">{OFFICIAL_FORMATS[type].label}</p>
                <p className="text-[11.5px] text-muted">{OFFICIAL_FORMATS[type].description}</p>
                <p className="mt-1 text-[11.5px]"><Badge tone={st.tone}>{st.label}</Badge></p>
              </div>
              <Button size="sm" icon={FilePlus2} disabled={!can("Documentos", "crear") || !template} onClick={() => setOpen(type)}>Generar</Button>
            </li>
          );
        })}
      </ul>
      {open && <OfficialDocModal type={open} sources={[{ id: sourceId, label: "" }]} initialSourceId={sourceId} context={context} onClose={() => setOpen(null)} />}
    </Card>
  );
}

/** Visor de un documento Word ya emitido: muestra el archivo guardado (no se regenera con datos actuales). */
export function WordDocViewer({ doc, onClose }: { doc: GeneratedDoc; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true;
    getBlob(`/documents/${encodeURIComponent(doc.id)}/docx`)
      .then((b) => {
        if (alive && box.current) return renderDocx(box.current, b);
      })
      .catch((e: Error) => {
        if (alive) setErr(e.message);
      });
    return () => {
      alive = false;
    };
  }, [doc.id]);
  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title={`${doc.folio} · ${OFFICIAL_FORMATS[doc.type as OfficialDocType]?.label ?? doc.type}`}
      description={`Plantilla v${doc.templateVersion} (${doc.templateStatus}) · generado ${doc.generatedAt} por ${doc.generatedBy}${doc.context ? ` · desde ${doc.context}` : ""} · archivo emitido, no se regenera`}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button icon={Printer} onClick={() => printPreview(box.current, doc.folio)}>Imprimir</Button>
          <Button icon={Download} onClick={() => downloadGeneratedDoc(doc, "docx").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>Descargar Word</Button>
          <Button icon={FileDown} disabled={!doc.files?.pdf} onClick={() => downloadGeneratedDoc(doc, "pdf").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>{doc.files?.pdf ? "Descargar PDF" : "PDF no disponible"}</Button>
          <Button variant="primary" onClick={onClose}>Cerrar</Button>
        </div>
      }
    >
      {doc.status === "Cancelado" && <Notice tone="bad" className="mb-2">Documento cancelado{doc.cancelReason ? `: ${doc.cancelReason}` : ""}{doc.cancelledBy ? ` (${doc.cancelledBy}, ${doc.cancelledAt})` : ""}.</Notice>}
      {doc.manual && Object.keys(doc.manual).length > 0 && <Notice tone="info" className="mb-2">Campos capturados en el documento: {Object.keys(doc.manual).join(", ")}.</Notice>}
      {err && <Notice tone="bad">{err}</Notice>}
      <div ref={box} className="max-h-[70vh] overflow-auto rounded-lg border border-line bg-neutral-100" />
    </Modal>
  );
}

/* ---------------------------------------- Centro de documentos (módulo Documentos) ---------------------------------------- */

const STATUS_TONE: Record<string, "ok" | "warn" | "bad" | "neutral"> = { Emitido: "ok", "Prueba sin validez": "warn", Cancelado: "bad" };

/**
 * Generación desde el módulo Documentos: se elige el formato y el expediente (siempre por identificador, nunca por nombre),
 * e historial de los documentos de Word con filtros, descarga y cancelación documental con motivo.
 */
export function OfficialDocsCenter() {
  const { state, prefs, actions } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const ask = useConfirm();
  const cid = prefs.company === "consolidado" ? null : (prefs.company as CompanyId);
  const [type, setType] = useState<OfficialDocType | "">("");
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState({ type: "", status: "", q: "" });
  const [view, setView] = useState<GeneratedDoc | null>(null);
  const [cancel, setCancel] = useState<GeneratedDoc | null>(null);
  const [reason, setReason] = useState("");

  const sources = useMemo(() => {
    if (!type || !cid) return [];
    const fmt = OFFICIAL_FORMATS[type];
    if (fmt.source === "credit")
      return state.credits
        .filter((c) => c.companyId === cid)
        .filter((c) => !fmt.personType || state.clients.find((x) => x.id === c.clientId)?.personType === fmt.personType)
        .map((c) => ({ id: c.id, label: `${c.key} · ${state.clients.find((x) => x.id === c.clientId)?.name ?? "—"}` }));
    return state.investments.filter((i) => i.companyId === cid).map((i) => ({ id: i.id, label: `${i.key} · ${state.investors.find((x) => x.id === i.investorId)?.name ?? "—"}` }));
  }, [type, cid, state]);

  const sourceKey = (d: GeneratedDoc) => (d.sourceType === "credit" ? state.credits.find((c) => c.id === d.sourceId)?.key : state.investments.find((i) => i.id === d.sourceId)?.key) ?? d.sourceId;
  const docs = useMemo(() => {
    const q = filter.q.trim().toLowerCase();
    return (state.generatedDocs ?? [])
      .filter((d) => d.format === "word" && (!cid || d.companyId === cid))
      .filter((d) => (!filter.type || d.type === filter.type) && (!filter.status || d.status === filter.status))
      .filter((d) => !q || `${d.folio} ${sourceKey(d)} ${d.snapshot?.Nombre ?? ""}`.toLowerCase().includes(q))
      .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.generatedDocs, cid, filter]);

  const doCancel = async () => {
    if (!cancel) return;
    if (!(await ask({ title: "¿Cancelar el documento?", body: "El documento quedará cancelado (se conserva en el historial).", confirmLabel: "Sí, cancelar documento", danger: true }))) return;
    const r = actions.cancelGeneratedDoc(cancel.id, reason.trim());
    if (r.ok) {
      toast({ title: "Documento cancelado", body: "Sólo se canceló el documento; el expediente, cobros y movimientos no cambian." });
      setCancel(null);
      setReason("");
    } else toast({ tone: "bad", title: "No se canceló", body: r.reason });
  };

  return (
    <Card className="p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[14px] font-semibold">Formatos oficiales de Word</p>
        <span className="text-[11.5px] text-muted">Generados en el servidor con los datos del expediente · historial inmutable</span>
      </div>
      {!cid ? (
        <Notice tone="info">Seleccione APSARA o ASHIR para generar documentos: cada expediente pertenece a una sola empresa.</Notice>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Formato" className="min-w-[260px]">
            <Select value={type} onChange={(e) => setType(e.target.value as OfficialDocType)}>
              <option value="">Seleccione…</option>
              {OFFICIAL_TYPES.map((t) => (
                <option key={t} value={t} disabled={!officialAvailable(t, cid)}>
                  {OFFICIAL_FORMATS[t].label}{officialAvailable(t, cid) ? "" : " (no existe formato oficial)"}
                </option>
              ))}
            </Select>
          </Field>
          <Button variant="primary" icon={FilePlus2} disabled={!type || !sources.length || !can("Documentos", "crear")} onClick={() => setOpen(true)}>Generar documento</Button>
          {type && !sources.length && <span className="text-[12px] text-muted">No hay expedientes de este tipo en {cid.toUpperCase()}.</span>}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-end gap-2">
        <Field label="Buscar (folio, expediente, nombre)" className="min-w-[220px] flex-1">
          <Input value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
        </Field>
        <Field label="Tipo">
          <Select value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.target.value })}>
            <option value="">Todos</option>
            {OFFICIAL_TYPES.map((t) => <option key={t} value={t}>{OFFICIAL_FORMATS[t].label}</option>)}
          </Select>
        </Field>
        <Field label="Estado">
          <Select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="">Todos</option>
            <option>Emitido</option>
            <option>Prueba sin validez</option>
            <option>Cancelado</option>
          </Select>
        </Field>
      </div>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1">Folio</th><th>Formato</th><th>Expediente</th><th>Persona</th><th>Plantilla</th><th>Generado</th><th>Estado</th><th className="text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.id} className="border-t border-line-soft">
                <td className="py-1.5 font-medium">{d.folio}</td>
                <td>{OFFICIAL_FORMATS[d.type as OfficialDocType]?.label ?? d.type}</td>
                <td>{sourceKey(d)}</td>
                <td>{d.snapshot?.Nombre ?? "—"}</td>
                <td>v{d.templateVersion}</td>
                <td>{d.generatedAt.slice(0, 16)} · {d.generatedBy}</td>
                <td><Badge tone={STATUS_TONE[d.status] ?? "neutral"}>{d.status}</Badge></td>
                <td className="whitespace-nowrap text-right">
                  <Button size="sm" variant="ghost" onClick={() => setView(d)}>Ver</Button>
                  <Button size="sm" variant="ghost" icon={Download} onClick={() => downloadGeneratedDoc(d, "docx").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>Word</Button>
                  {d.files?.pdf && <Button size="sm" variant="ghost" icon={FileDown} onClick={() => downloadGeneratedDoc(d, "pdf").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>PDF</Button>}
                  {d.status !== "Cancelado" && can("Documentos", "cancelar") && <Button size="sm" variant="ghost" onClick={() => setCancel(d)}>Cancelar</Button>}
                </td>
              </tr>
            ))}
            {!docs.length && (
              <tr><td colSpan={8} className="py-3 text-center text-muted">Sin documentos de Word generados{cid ? ` en ${cid.toUpperCase()}` : ""}.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {open && type && <OfficialDocModal type={type} sources={sources} context="Documentos" onClose={() => setOpen(false)} />}
      {view && <WordDocViewer doc={view} onClose={() => setView(null)} />}
      {cancel && (
        <Modal
          open
          onOpenChange={(o) => !o && setCancel(null)}
          title={`Cancelar ${cancel.folio}`}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCancel(null)}>Volver</Button>
              <Button variant="danger" disabled={reason.trim().length < 5} onClick={doCancel}>Cancelar documento</Button>
            </div>
          }
        >
          <div className="space-y-2 text-[13px]">
            <Notice tone="warn">La cancelación es sólo documental: no cancela el crédito, la inversión, cobros ni movimientos. El documento se conserva en el historial.</Notice>
            <Field label="Motivo" required>
              <Input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
        </Modal>
      )}
    </Card>
  );
}

/** Botón que abre el generador con el expediente (y la garantía u operación) ya identificados. */
export function OfficialDocButton({ type, sources, preset, context, label, size = "sm" }: { type: OfficialDocType; sources: { id: string; label: string }[]; preset?: { guaranteeId?: string; operationId?: string }; context: string; label?: string; size?: "sm" | "md" }) {
  const { prefs } = useDemo();
  const can = usePerm();
  const [open, setOpen] = useState(false);
  const cid = prefs.company === "consolidado" ? null : (prefs.company as CompanyId);
  if (!cid || !officialAvailable(type, cid) || !sources.length) return null;
  return (
    <>
      <Button size={size} icon={FilePlus2} disabled={!can("Documentos", "crear")} onClick={() => setOpen(true)}>{label ?? OFFICIAL_FORMATS[type].label}</Button>
      {open && <OfficialDocModal type={type} sources={sources} initialSourceId={sources.length === 1 ? sources[0].id : undefined} preset={preset} context={context} onClose={() => setOpen(false)} />}
    </>
  );
}
