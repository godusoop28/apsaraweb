"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Download, Upload } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { toBase64 } from "@/lib/files";
import { useDemo } from "@/lib/store";
import { usePerm } from "@/lib/use-perm";
import { Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, Field, Input, Notice, TextArea } from "@/components/ui";
import { OFFICIAL_FORMATS, OFFICIAL_TYPES, officialAvailable, type OfficialDocType } from "@/lib/officialdocs";
import type { CompanyId, DocTemplate } from "@/lib/types";
import { templateStatusLabel } from "./official-docs";

type Report = { tokens: string[]; issues: string[]; observations: string[]; removed: string[] };

async function downloadTemplate(t: DocTemplate) {
  const res = await fetch(`/api/templates/${encodeURIComponent(t.id)}/file`, { credentials: "same-origin", cache: "no-store", headers: { "X-Apsara-Request": "1" } });
  if (!res.ok) throw new ApiError(res.status, ((await res.json().catch(() => ({}))) as { error?: string }).error ?? `Error ${res.status}`);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `${t.companyId.toString().toUpperCase()}-plantilla-${t.type}-v${t.version}.docx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Formatos oficiales de Word entregados por la empresa. Se incorporan normalizados (sin macros ni conexión a Access),
 * quedan «pendientes de aprobación» y sólo un administrador los aprueba como oficiales tras revisar el resultado.
 */
export function WordTemplatesSection() {
  const { state, prefs, reload, actions } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const canEdit = can("Plantillas", "administrar");
  const cid = prefs.company === "consolidado" ? null : (prefs.company as CompanyId);
  const [upload, setUpload] = useState<OfficialDocType | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<(Report & { type: OfficialDocType }) | null>(null);
  const [approve, setApprove] = useState<DocTemplate | null>(null);
  const [note, setNote] = useState("");
  const [detail, setDetail] = useState<DocTemplate | null>(null);

  const rows = useMemo(
    () =>
      OFFICIAL_TYPES.map((type) => ({
        type,
        versions: (state.templates ?? []).filter((t) => t.format === "word" && t.type === type && (!cid || t.companyId === cid)).sort((a, b) => Number.parseFloat(b.version) - Number.parseFloat(a.version)),
      })),
    [state.templates, cid],
  );

  const send = async () => {
    if (!upload || !file || !cid) return;
    if (!/\.(docx|docm)$/i.test(file.name)) return toast({ tone: "bad", title: "Seleccione el archivo de Word (.docx o .docm)" });
    if (file.size > 6 * 1024 * 1024) return toast({ tone: "bad", title: "El archivo excede 6 MB" });
    setBusy(true);
    try {
      const r = await api<{ id: string; report: Report }>("/templates/word", { body: { company: cid, type: upload, name: file.name, contentBase64: await toBase64(file) } });
      await reload();
      setReport({ ...r.report, type: upload });
      setUpload(null);
      setFile(null);
    } catch (e) {
      toast({ tone: "bad", title: "No se incorporó el formato", body: e instanceof Error ? e.message : "" });
    } finally {
      setBusy(false);
    }
  };

  const doApprove = () => {
    if (!approve) return;
    const r = actions.approveTemplate(approve.id, note);
    if (r.ok) {
      toast({ title: "Formato aprobado como oficial", body: `${OFFICIAL_FORMATS[approve.type as OfficialDocType].label} · v${approve.version}` });
      setApprove(null);
      setNote("");
    } else toast({ tone: "bad", title: "No se aprobó", body: r.reason });
  };

  return (
    <Card className="p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[14px] font-semibold">Formatos oficiales de Word {cid ? `· ${cid.toUpperCase()}` : ""}</p>
        <span className="text-[11.5px] text-muted">Se guardan normalizados: sin macros, sin conexión a Access y sin los datos del último cliente combinado</span>
      </div>
      {!cid && <Notice tone="info">Seleccione APSARA o ASHIR para incorporar o aprobar formatos: cada empresa tiene los suyos.</Notice>}
      <ul className="divide-y divide-line-soft text-[12.5px]">
        {rows.map(({ type, versions }) => {
          const fmt = OFFICIAL_FORMATS[type];
          const available = cid ? officialAvailable(type, cid) : true;
          const last = versions[0];
          const st = templateStatusLabel(last);
          return (
            <li key={type} className="flex flex-wrap items-center gap-2 py-2">
              <div className="min-w-[220px] flex-1">
                <p className="font-medium">{fmt.label}</p>
                <p className="text-[11.5px] text-muted">{cid ? (available ? `Archivo de la empresa: ${fmt.files[cid]}` : "La empresa no entregó este formato: no existe formato oficial (no se usa el de la otra empresa).") : fmt.description}</p>
              </div>
              {available && <Badge tone={st.tone}>{st.label}</Badge>}
              {last && (
                <Button size="sm" variant="ghost" onClick={() => setDetail(last)}>
                  Revisión
                </Button>
              )}
              {last && (
                <Button size="sm" variant="ghost" icon={Download} onClick={() => downloadTemplate(last).catch((e) => toast({ tone: "bad", title: "No se descargó", body: e.message }))}>
                  Plantilla
                </Button>
              )}
              {canEdit && cid && available && last && last.status !== "Oficial" && (
                <Button size="sm" icon={CheckCircle2} disabled={!!last.issues?.length} title={last.issues?.length ? "Tiene problemas técnicos sin resolver" : ""} onClick={() => setApprove(last)}>
                  Aprobar
                </Button>
              )}
              {canEdit && cid && available && (
                <Button size="sm" icon={Upload} onClick={() => setUpload(type)}>
                  {last ? "Nueva versión" : "Incorporar"}
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {upload && cid && (
        <Modal
          open
          onOpenChange={(o) => !o && setUpload(null)}
          title={`Incorporar formato · ${OFFICIAL_FORMATS[upload].label}`}
          description={`${cid.toUpperCase()} · archivo esperado: ${OFFICIAL_FORMATS[upload].files[cid]}`}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setUpload(null)}>Cancelar</Button>
              <Button variant="primary" icon={Upload} disabled={!file || busy} onClick={send}>{busy ? "Procesando…" : "Incorporar"}</Button>
            </div>
          }
        >
          <div className="space-y-2 text-[13px]">
            <Notice tone="info">El archivo original no se modifica ni se guarda: se conserva su huella (SHA-256) y una copia normalizada. Las macros no se ejecutan. El formato queda pendiente de aprobación.</Notice>
            <Field label="Documento de Word" required>
              <Input type="file" accept=".docx,.docm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Field>
          </div>
        </Modal>
      )}

      {report && (
        <Modal open onOpenChange={(o) => !o && setReport(null)} size="lg" title={`Formato incorporado · ${OFFICIAL_FORMATS[report.type].label}`} footer={<Button variant="primary" onClick={() => setReport(null)}>Entendido</Button>}>
          <ReportView report={report} />
        </Modal>
      )}

      {detail && (
        <Modal open onOpenChange={(o) => !o && setDetail(null)} size="lg" title={`${OFFICIAL_FORMATS[detail.type as OfficialDocType]?.label} · v${detail.version}`} description={`${templateStatusLabel(detail).label} · ${detail.source?.name ?? ""} · incorporado ${detail.updatedAt} por ${detail.updatedBy}${detail.approvedBy ? ` · aprobado por ${detail.approvedBy} (${detail.approvedAt}): ${detail.approvalNote}` : ""}`} footer={<Button variant="primary" onClick={() => setDetail(null)}>Cerrar</Button>}>
          <ReportView report={{ tokens: detail.tokens ?? [], issues: detail.issues ?? [], observations: detail.observations ?? [], removed: [] }} />
          <p className="mt-2 break-all text-[11px] text-muted">SHA-256 original {detail.source?.sha256} · normalizada {detail.sha256}</p>
        </Modal>
      )}

      {approve && (
        <Modal
          open
          onOpenChange={(o) => !o && setApprove(null)}
          title="Aprobar formato como oficial"
          description={`${OFFICIAL_FORMATS[approve.type as OfficialDocType].label} · ${String(approve.companyId).toUpperCase()} · v${approve.version}`}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setApprove(null)}>Cancelar</Button>
              <Button variant="primary" icon={CheckCircle2} disabled={note.trim().length < 3} onClick={doApprove}>Aprobar</Button>
            </div>
          }
        >
          <div className="space-y-2 text-[13px]">
            <Notice tone="warn">Apruebe sólo después de generar un documento de prueba y compararlo con el formato original de la empresa. Al aprobarlo, los documentos dejan de llevar la leyenda «sin validez».</Notice>
            {(approve.observations ?? []).map((o) => <Notice key={o} tone="info">{o}</Notice>)}
            <TextArea label="Autorización (quién aprobó y referencia)" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </div>
        </Modal>
      )}
    </Card>
  );
}

function ReportView({ report }: { report: Report }) {
  return (
    <div className="space-y-2 text-[12.5px]">
      {report.issues.length ? (
        <Notice tone="bad">Problemas técnicos (impiden aprobarlo): {report.issues.join(" · ")}</Notice>
      ) : (
        <Notice tone="ok">Todos los campos del formato tienen equivalencia en el sistema; no quedan macros ni conexiones a Access.</Notice>
      )}
      {report.removed.length > 0 && <p className="text-muted">Partes retiradas del paquete: {report.removed.join(", ")}</p>}
      <p><span className="font-medium">Campos detectados ({report.tokens.length}):</span> <span className="text-muted">{report.tokens.join(", ")}</span></p>
      {report.observations.length > 0 && (
        <div>
          <p className="font-medium">Observaciones pendientes de confirmar con la empresa</p>
          <ul className="ml-4 list-disc text-muted">{report.observations.map((o) => <li key={o}>{o}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
