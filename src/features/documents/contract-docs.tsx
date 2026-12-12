"use client";

import { useMemo, useState } from "react";
import { Ban, Eye, FileDown, FilePlus2, Printer } from "lucide-react";
import { allTemplates } from "@/lib/actions";
import { ConfirmDialog, Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, Field, Input, Notice, TextArea } from "@/components/ui";
import { CUTOFF, fdateShort } from "@/lib/format";
import { useDemo } from "@/lib/store";
import { missingFields, pickTemplate, renderTemplate, templateData, TEMPLATE_FIELDS, TEMPLATE_LABEL } from "@/lib/templates";
import type { GeneratedDoc, TemplateType } from "@/lib/types";
import { usePerm } from "@/lib/use-perm";
import { CONFIDENTIAL } from "@/features/reports/engine";
import { downloadGeneratedDoc, OfficialDocsPanel, WordDocViewer } from "./official-docs";
import { OFFICIAL_FORMATS, OFFICIAL_TYPES, pickWordTemplate } from "@/lib/officialdocs";
import type { CompanyId } from "@/lib/types";

const WATERMARK = "BORRADOR · SIN VALIDEZ CONTRACTUAL";

/** Convierte el texto de la plantilla (# título, ## sección, - renglón, > nota) en bloques para pantalla y PDF. */
function blocks(text: string) {
  return text.split(/\r?\n/).map((l) => {
    if (l.startsWith("## ")) return { kind: "h2" as const, text: l.slice(3) };
    if (l.startsWith("# ")) return { kind: "h1" as const, text: l.slice(2) };
    if (l.startsWith("> ")) return { kind: "note" as const, text: l.slice(2) };
    if (l.startsWith("- ")) return { kind: "li" as const, text: l.slice(2) };
    return { kind: "p" as const, text: l };
  });
}

async function docPdf(d: Pick<GeneratedDoc, "folio" | "templateStatus" | "templateVersion" | "generatedAt" | "generatedBy" | "type">, text: string, company: string, open: boolean) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "pt", format: "letter" });
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();
  const M = 56;
  let y = M;
  const ensure = (h: number) => {
    if (y + h > H - 60) {
      pdf.addPage();
      y = M;
    }
  };
  pdf.setFont("helvetica", "bold").setFontSize(10).setTextColor(60).text(company, M, y);
  pdf.setFont("helvetica", "normal").setFontSize(8).setTextColor(120).text(`Folio ${d.folio} · plantilla ${d.templateVersion}`, W - M, y, { align: "right" });
  y += 28;
  for (const b of blocks(text)) {
    if (!b.text.trim()) {
      y += 6;
      continue;
    }
    const size = b.kind === "h1" ? 15 : b.kind === "h2" ? 11 : 9.5;
    pdf.setFont("helvetica", b.kind === "h1" || b.kind === "h2" ? "bold" : b.kind === "note" ? "italic" : "normal").setFontSize(size).setTextColor(b.kind === "note" ? 150 : 30);
    const lines = pdf.splitTextToSize(b.kind === "li" ? `• ${b.text}` : b.text, W - 2 * M);
    ensure(lines.length * size * 1.3 + 6);
    if (b.kind === "h2") y += 6;
    pdf.text(lines, M, y);
    y += lines.length * size * 1.3 + (b.kind === "h1" ? 8 : 3);
  }
  const pages = pdf.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    pdf.setPage(p);
    if (d.templateStatus === "Borrador") {
      pdf.setFont("helvetica", "bold").setFontSize(30).setTextColor(225, 205, 205);
      pdf.text(WATERMARK, W / 2, H / 2, { align: "center", angle: 35 });
    }
    pdf.setFont("helvetica", "normal").setFontSize(7).setTextColor(130);
    pdf.text(`Generado ${d.generatedAt} por ${d.generatedBy}. ${CONFIDENTIAL}`, M, H - 30, { maxWidth: W - 2 * M - 70 });
    pdf.text(`Página ${p} de ${pages}`, W - M, H - 30, { align: "right" });
  }
  const blob = pdf.output("blob");
  const url = URL.createObjectURL(blob);
  if (open) window.open(url, "_blank");
  else {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${d.folio}-${d.type}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Rendered({ text, draft }: { text: string; draft: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-line bg-white p-5 text-[13px] leading-relaxed">
      {draft && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[28px] font-bold tracking-wide text-bad/10 [transform:rotate(-25deg)]">{WATERMARK}</div>}
      {blocks(text).map((b, i) =>
        b.kind === "h1" ? (
          <h2 key={i} className="mb-2 font-serif text-[19px] font-semibold">{b.text}</h2>
        ) : b.kind === "h2" ? (
          <h3 key={i} className="mt-3 text-[12.5px] font-semibold uppercase tracking-wide text-ink-2">{b.text}</h3>
        ) : b.kind === "note" ? (
          <p key={i} className="rounded-md bg-bad-bg px-2 py-1 text-[12px] font-semibold text-bad">{b.text}</p>
        ) : b.kind === "li" ? (
          <p key={i} className={b.text.includes("sin dato]") ? "text-warn" : ""}>• {b.text}</p>
        ) : (
          <p key={i}>{b.text}</p>
        ),
      )}
    </div>
  );
}

/**
 * Documentos de la operación (§17 crédito, §18 inversión): generación desde plantilla versionada,
 * copia inmutable de datos, vista previa, PDF, impresión e historial. Las plantillas incluidas son
 * borradores estructurales SIN validez contractual hasta cargar los formatos oficiales.
 */
export function ContractDocs({ sourceType, sourceId, types: allTypes }: { sourceType: "credit" | "investment"; sourceId: string; types: TemplateType[] }) {
  const { state, actions, company } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const [gen, setGen] = useState<TemplateType | null>(null);
  const [view, setView] = useState<GeneratedDoc | null>(null);
  const [wordView, setWordView] = useState<GeneratedDoc | null>(null);
  const [cancel, setCancel] = useState<GeneratedDoc | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [addendum, setAddendum] = useState({ reason: "", effectiveDate: CUTOFF, changes: "" });
  const src = sourceType === "credit" ? state.credits.find((c) => c.id === sourceId) : state.investments.find((i) => i.id === sourceId);
  const templates = useMemo(() => allTemplates(state), [state]);
  const history = state.generatedDocs.filter((d) => d.sourceType === sourceType && d.sourceId === sourceId).sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
  const companyName = company?.name ?? state.companies.find((c) => c.id === src?.companyId)?.name ?? "";
  const canCreate = can("Documentos", "crear");
  if (!src) return null;
  // El borrador estructural se oculta cuando la empresa ya incorporó el formato oficial que lo reemplaza.
  const types = allTypes.filter((t) => !OFFICIAL_TYPES.some((o) => OFFICIAL_FORMATS[o].supersedes === t && pickWordTemplate(state.templates ?? [], src.companyId as CompanyId, o)));

  const tpl = gen ? pickTemplate(templates, src.companyId, gen) : undefined;
  const extra = gen === "addendum-inversion" ? { addendum_motivo: addendum.reason, addendum_vigencia: addendum.effectiveDate ? fdateShort(addendum.effectiveDate) : "", addendum_cambios: addendum.changes } : undefined;
  const data = gen ? templateData(state, sourceType, sourceId, extra) : {};
  const missing = tpl ? missingFields(tpl, data) : [];
  const blockOfficial = tpl?.status === "Oficial" && missing.length > 0;
  const addendumInvalid = gen === "addendum-inversion" && (!addendum.reason.trim() || !addendum.changes.trim() || !addendum.effectiveDate);

  const generate = () => {
    if (!gen || blockOfficial || addendumInvalid) return;
    const r = actions.generateDocument({ sourceType, sourceId, type: gen, addendum: gen === "addendum-inversion" ? addendum : undefined });
    if (r.ok) toast({ title: "Documento generado", body: `${TEMPLATE_LABEL[gen]}${tpl?.status === "Borrador" ? " · prueba sin validez contractual" : ""}` });
    else toast({ tone: "bad", title: "No se generó el documento", body: r.reason });
    setGen(null);
  };
  const textOf = (d: GeneratedDoc) => renderTemplate(templates.find((t) => t.id === d.templateId)?.body ?? `# ${TEMPLATE_LABEL[d.type]}`, d.snapshot);

  return (
    <div className="space-y-3">
      <OfficialDocsPanel sourceType={sourceType} sourceId={sourceId} context={sourceType === "credit" ? "Crédito" : "Inversión"} />
      {types.length > 0 && (
      <Card className="p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[13px] font-semibold">Borradores estructurales {sourceType === "credit" ? "del crédito" : "de la inversión"}</p>
          <span className="text-[11.5px] text-muted">Plantilla vigente por tipo · versión y estatus</span>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {types.map((t) => {
            const p = pickTemplate(templates, src.companyId, t);
            return (
              <li key={t} className="flex flex-col gap-2 rounded-lg border border-line p-3">
                <div>
                  <p className="text-[13px] font-semibold">{TEMPLATE_LABEL[t]}</p>
                  <p className="text-[11.5px] text-muted">
                    Plantilla {p?.version ?? "—"} · <Badge tone={p?.status === "Oficial" ? "ok" : "warn"}>{p?.status ?? "Sin plantilla"}</Badge>
                  </p>
                </div>
                <Button size="sm" icon={FilePlus2} disabled={!canCreate || !p} onClick={() => setGen(t)}>
                  Generar
                </Button>
              </li>
            );
          })}
        </ul>
        {templates.filter((t) => types.includes(t.type)).every((t) => t.status === "Borrador") && (
          <Notice tone="warn" className="mt-3">
            Estas plantillas son borradores estructurales sin formato oficial entregado por la empresa: los documentos generados son pruebas SIN validez contractual.
          </Notice>
        )}
      </Card>
      )}
      <Card className="p-3">
        <p className="mb-2 text-[13px] font-semibold">Historial de documentos generados</p>
        {!history.length ? (
          <EmptyState title="Sin documentos generados" description="Cada documento conserva una copia inmutable de los datos usados al generarlo." />
        ) : (
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-line text-left text-[11.5px] uppercase tracking-wide text-muted">
                <th className="py-1.5">Folio</th>
                <th>Documento</th>
                <th>Plantilla</th>
                <th>Generado</th>
                <th>Usuario</th>
                <th>Estatus</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {history.map((d) => (
                <tr key={d.id} className="border-b border-line-soft">
                  <td className="py-1.5 font-medium">{d.folio}</td>
                  <td>{TEMPLATE_LABEL[d.type]}{d.addendum ? ` · ${d.addendum.reason}` : ""}{d.format === "word" ? <span className="ml-1 text-[11px] text-muted">(Word)</span> : null}</td>
                  <td>{d.templateVersion}</td>
                  <td>{d.generatedAt}</td>
                  <td>{d.generatedBy}</td>
                  <td>
                    <Badge tone={d.status === "Emitido" ? "ok" : d.status === "Cancelado" ? "bad" : "warn"}>{d.status}</Badge>
                  </td>
                  <td>
                    <div className="flex justify-end gap-2 text-muted">
                      {d.format === "word" ? (
                        <>
                          <button type="button" title="Ver e imprimir" aria-label="Ver documento" className="hover:text-primary" onClick={() => setWordView(d)}>
                            <Eye size={15} />
                          </button>
                          <button type="button" title="Descargar Word" aria-label="Descargar Word" className="hover:text-primary" onClick={() => downloadGeneratedDoc(d, "docx").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>
                            <FileDown size={15} />
                          </button>
                          {d.files?.pdf && (
                            <button type="button" title="Descargar PDF" aria-label="Descargar PDF" className="hover:text-primary" onClick={() => downloadGeneratedDoc(d, "pdf").catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>
                              <Printer size={15} />
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <button type="button" title="Vista previa" aria-label="Vista previa" className="hover:text-primary" onClick={() => setView(d)}>
                            <Eye size={15} />
                          </button>
                          <button type="button" title="Imprimir" aria-label="Imprimir" className="hover:text-primary" onClick={() => docPdf(d, textOf(d), companyName, true)}>
                            <Printer size={15} />
                          </button>
                          <button type="button" title="Descargar PDF" aria-label="Descargar PDF" className="hover:text-primary" onClick={() => docPdf(d, textOf(d), companyName, false)}>
                            <FileDown size={15} />
                          </button>
                        </>
                      )}
                      {d.status !== "Cancelado" && can("Documentos", "cancelar") && (
                        <button type="button" title="Cancelar" aria-label="Cancelar documento" className="hover:text-bad" onClick={() => { setCancelReason(""); setCancel(d); }}>
                          <Ban size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Modal
        open={!!gen}
        onOpenChange={(o) => !o && setGen(null)}
        title={gen ? `Generar: ${TEMPLATE_LABEL[gen]}` : ""}
        description={tpl ? `Plantilla ${tpl.version} · ${tpl.status}` : ""}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setGen(null)}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={generate} disabled={blockOfficial || addendumInvalid}>
              {tpl?.status === "Borrador" ? "Generar documento de prueba" : "Generar documento"}
            </Button>
          </>
        }
      >
        {gen === "addendum-inversion" && (
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <Field label="Motivo de la modificación" required>
              <Input value={addendum.reason} maxLength={200} onChange={(e) => setAddendum({ ...addendum, reason: e.target.value })} />
            </Field>
            <Field label="Fecha efectiva" required>
              <Input type="date" value={addendum.effectiveDate} onChange={(e) => setAddendum({ ...addendum, effectiveDate: e.target.value })} />
            </Field>
            <TextArea label="Condiciones modificadas" value={addendum.changes} maxLength={4000} onChange={(e) => setAddendum({ ...addendum, changes: e.target.value })} className="sm:col-span-2" />
            <Notice tone="info" className="sm:col-span-2">
              El addendum documenta la modificación; no cambia la tasa, el capital ni el calendario registrados de la inversión. Esos cambios se registran por separado y con autorización.
            </Notice>
          </div>
        )}
        {missing.length > 0 && (
          <Notice tone={blockOfficial ? "bad" : "warn"} className="mb-3">
            Datos faltantes: {missing.map((m) => TEMPLATE_FIELDS[m] ?? m).join(", ")}.{blockOfficial ? " Complétalos en el expediente antes de generar un documento oficial." : " El documento de prueba los marcará como «sin dato»."}
          </Notice>
        )}
        {tpl && <Rendered text={renderTemplate(tpl.body, data)} draft={tpl.status === "Borrador"} />}
      </Modal>

      <Modal open={!!view} onOpenChange={(o) => !o && setView(null)} title={view ? `${view.folio} · ${TEMPLATE_LABEL[view.type]}` : ""} description={view ? `Plantilla ${view.templateVersion} · generado ${view.generatedAt} por ${view.generatedBy} · datos congelados al generar` : ""} size="lg" footer={<Button onClick={() => setView(null)}>Cerrar</Button>}>
        {view && <Rendered text={textOf(view)} draft={view.templateStatus === "Borrador"} />}
      </Modal>

      {wordView && <WordDocViewer doc={wordView} onClose={() => setWordView(null)} />}

      <ConfirmDialog
        open={!!cancel}
        onOpenChange={(o) => !o && setCancel(null)}
        title="Cancelar documento"
        danger
        confirmLabel="Cancelar documento"
        onConfirm={() => {
          if (!cancel || cancelReason.trim().length < 3) {
            toast({ tone: "bad", title: "Indica el motivo" });
            return;
          }
          const r = actions.cancelGeneratedDoc(cancel.id, cancelReason.trim());
          if (!r.ok) toast({ tone: "bad", title: "No se canceló", body: r.reason });
          setCancel(null);
        }}
      >
        <p>El documento {cancel?.folio} quedará como cancelado; se conserva en el historial. La cancelación es sólo documental: no cancela el crédito, la inversión, cobros ni movimientos.</p>
        <TextArea label="Motivo" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className="mt-3" />
      </ConfirmDialog>
    </div>
  );
}
