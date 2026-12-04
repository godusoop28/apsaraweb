"use client";

import { useRef, useState } from "react";
import { CheckCircle2, CircleDashed, Clock, Download, Eye, MinusCircle, RefreshCw, Upload } from "lucide-react";
import { Modal, useToast } from "@/components/overlay";
import { Button, Field, Notice, Select, TextArea } from "@/components/ui";
import { cn, fdateShort } from "@/lib/format";
import { ACCEPTED_FILES, checkFile, downloadFile, uploadFile, viewFile } from "@/lib/files";
import { useDemo } from "@/lib/store";
import type { Client, ClientDocument, DocStatus } from "@/lib/types";
import { usePerm } from "@/lib/use-perm";
import { Panel } from "./blocks";

const ICON: Record<DocStatus, [typeof CheckCircle2, string]> = {
  Disponible: [CheckCircle2, "text-ok"],
  Pendiente: [CircleDashed, "text-muted"],
  "En revisión": [Clock, "text-warn"],
  "No aplica": [MinusCircle, "text-muted"],
};

/**
 * Checklist documental con archivos reales (§4): cargar, ver, descargar, reemplazar (con autorización)
 * y marcar como pendiente. Muestra fecha de carga y usuario. Los archivos se sirven sólo por la ruta autenticada.
 */
export function ClientDocuments({ client }: { client: Client }) {
  const { state, actions, reload } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const [target, setTarget] = useState<ClientDocument | null>(null);
  const [statusDoc, setStatusDoc] = useState<ClientDocument | null>(null);
  const files = state.files.filter((f) => f.entityType === "client" && f.entityId === client.id);
  const canUpload = can("Documentos", "crear");
  const canReplace = can("Documentos", "autorizar");
  const canEdit = can("Documentos", "editar");
  const groups = Array.from(new Set(client.documents.map((d) => d.group)));
  const count = (st: DocStatus) => client.documents.filter((d) => d.status === st).length;
  const fail = (e: unknown) => toast({ tone: "bad", title: "No se pudo abrir el archivo", body: e instanceof Error ? e.message : "" });

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 text-[12px]">
        {(Object.keys(ICON) as DocStatus[]).map((st) => {
          const [Icon, cls] = ICON[st];
          return (
            <span key={st} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1">
              <Icon size={13} className={cls} aria-hidden /> {st}: <b>{count(st)}</b>
            </span>
          );
        })}
        <span className="flex items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1 text-muted">PDF, PNG, JPG o WEBP · máximo 6 MB</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <Panel key={g} title={g}>
            <ul className="space-y-1">
              {client.documents
                .filter((d) => d.group === g)
                .map((d) => {
                  const [Icon, cls] = ICON[d.status];
                  const file = files.find((f) => f.id === d.fileId && f.status === "Vigente") ?? files.find((f) => f.docId === d.id && f.status === "Vigente");
                  const history = files.filter((f) => f.docId === d.id && f.status === "Reemplazado").length;
                  return (
                    <li key={d.id} className="rounded-md px-1.5 py-1.5 text-[12.5px] hover:bg-canvas">
                      <div className="flex items-center gap-2">
                        <Icon size={14} className={cls} aria-hidden />
                        <span className="flex-1 text-ink">{d.label}</span>
                        <span className={cn("text-[11.5px] font-medium", cls)}>{d.status}</span>
                      </div>
                      <div className="ml-6 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-muted">
                        {file ? (
                          <span>
                            {file.name} · {fdateShort(file.uploadedAt.slice(0, 10))} · {file.uploadedBy}
                            {history ? ` · ${history} versión(es) anterior(es)` : ""}
                          </span>
                        ) : d.updatedAt && d.status !== "No aplica" ? (
                          <span>Actualizado {fdateShort(d.updatedAt)}{d.uploadedBy ? ` · ${d.uploadedBy}` : ""}</span>
                        ) : (
                          <span>Sin archivo cargado</span>
                        )}
                        {d.notes && <span className="italic">{d.notes}</span>}
                        <span className="ml-auto flex gap-2">
                          {file && (
                            <>
                              <button type="button" className="hover:text-primary" title="Ver" aria-label={`Ver ${d.label}`} onClick={() => viewFile(file.id).catch(fail)}>
                                <Eye size={14} />
                              </button>
                              <button type="button" className="hover:text-primary" title="Descargar" aria-label={`Descargar ${d.label}`} onClick={() => downloadFile(file.id, file.name).catch(fail)}>
                                <Download size={14} />
                              </button>
                            </>
                          )}
                          {canUpload && (!file || canReplace) && (
                            <button type="button" className="hover:text-primary" title={file ? "Reemplazar (requiere autorización)" : "Cargar"} aria-label={`${file ? "Reemplazar" : "Cargar"} ${d.label}`} onClick={() => setTarget(d)}>
                              {file ? <RefreshCw size={14} /> : <Upload size={14} />}
                            </button>
                          )}
                          {canEdit && (
                            <button type="button" className="hover:text-primary" title="Cambiar estatus" onClick={() => setStatusDoc(d)}>
                              Estatus
                            </button>
                          )}
                        </span>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </Panel>
        ))}
      </div>
      <UploadModal client={client} doc={target} replacing={!!target && files.some((f) => f.docId === target.id && f.status === "Vigente")} onClose={() => setTarget(null)} onDone={reload} />
      <StatusModal
        doc={statusDoc}
        onClose={() => setStatusDoc(null)}
        onSave={(st, notes) => {
          const r = actions.setClientDocStatus(client.id, statusDoc!.id, st, notes);
          if (r.ok) toast({ title: "Estatus actualizado", body: `${statusDoc!.label}: ${st}` });
          else toast({ tone: "bad", title: "No se actualizó", body: r.reason });
          setStatusDoc(null);
        }}
      />
    </div>
  );
}

function UploadModal({ client, doc, replacing, onClose, onDone }: { client: Client; doc: ClientDocument | null; replacing: boolean; onClose: () => void; onDone: () => Promise<void> }) {
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const err = file ? checkFile(file) : null;
  const ok = !!file && !err && (!replacing || reason.trim().length >= 3);
  const close = () => {
    if (busy) return;
    setFile(null);
    setReason("");
    onClose();
  };
  const submit = async () => {
    if (!ok || !doc || busy) return;
    setBusy(true);
    try {
      await uploadFile({ company: client.companyId, entityType: "client", entityId: client.id, docId: doc.id, file: file!, replaceReason: replacing ? reason.trim() : undefined });
      await onDone();
      toast({ title: replacing ? "Archivo reemplazado" : "Archivo cargado", body: doc.label });
      setBusy(false);
      close();
    } catch (e) {
      toast({ tone: "bad", title: "No se cargó el archivo", body: e instanceof Error ? e.message : "" });
      setBusy(false);
    }
  };
  return (
    <Modal
      open={!!doc}
      onOpenChange={(o) => !o && close()}
      title={replacing ? `Reemplazar: ${doc?.label}` : `Cargar: ${doc?.label}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit} disabled={!ok || busy}>
            {busy ? "Cargando…" : replacing ? "Reemplazar" : "Cargar"}
          </Button>
        </>
      }
    >
      {replacing && <Notice tone="warn" className="mb-3">El archivo actual se conservará como versión reemplazada. El reemplazo queda registrado en la bitácora.</Notice>}
      <Field label="Archivo" required error={err ?? undefined} hint="PDF, PNG, JPG o WEBP · máximo 6 MB">
        <button type="button" onClick={() => input.current?.click()} className="flex items-center gap-2 rounded-lg border border-dashed border-line px-3 py-3 text-left text-[13px] text-ink-2 hover:bg-canvas">
          <Upload size={15} /> {file ? `${file.name} · ${(file.size / 1024).toFixed(0)} KB` : "Seleccionar archivo"}
        </button>
        <input ref={input} type="file" accept={ACCEPTED_FILES} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </Field>
      {replacing && <TextArea label="Motivo del reemplazo" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-3" />}
    </Modal>
  );
}

function StatusModal({ doc, onClose, onSave }: { doc: ClientDocument | null; onClose: () => void; onSave: (st: "Pendiente" | "En revisión" | "No aplica", notes: string) => void }) {
  const [st, setSt] = useState<"Pendiente" | "En revisión" | "No aplica">("Pendiente");
  const [notes, setNotes] = useState("");
  return (
    <Modal
      open={!!doc}
      onOpenChange={(o) => !o && onClose()}
      title={`Estatus: ${doc?.label ?? ""}`}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={() => onSave(st, notes.trim())}>
            Guardar
          </Button>
        </>
      }
    >
      <Field label="Estatus">
        <Select value={st} onChange={(e) => setSt(e.target.value as typeof st)}>
          <option>Pendiente</option>
          <option>En revisión</option>
          <option>No aplica</option>
        </Select>
      </Field>
      <TextArea label="Observaciones" value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-3" />
      <p className="mt-2 text-[12px] text-muted">El estatus «Disponible» se asigna automáticamente al cargar el archivo.</p>
    </Modal>
  );
}
