"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, FileDown, FileUp, Gauge, History, Link2, Lock, Scale, Unlink } from "lucide-react";
import { ConsolidatedNotice } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { ConfirmDialog, Drawer, Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, Field, Input, KpiCard, Notice, PageHeader, Select, TextArea } from "@/components/ui";
import { CUTOFF, cn, fdateShort, money } from "@/lib/format";
import { accountMovements, matchCandidates, monthRange, reconSummary, type AccountMovement } from "@/lib/finance";
import { bankFingerprint, DEFAULT_MAPPING, guessDelimiter, interpretCsv, MAX_CSV_BYTES, MAX_CSV_ROWS, splitCsv, type ParsedLine } from "@/lib/recon";
import { useDemo } from "@/lib/store";
import type { BankLine, CsvMapping, ReconStatus } from "@/lib/types";
import { usePerm } from "@/lib/use-perm";
import { useQueryState } from "@/lib/use-query-state";
import { reportReconciliation } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";

const STATUS_TONE: Record<ReconStatus, "ok" | "warn" | "bad" | "neutral" | "info"> = { Conciliado: "ok", Pendiente: "neutral", "Diferencia detectada": "bad", "No identificado": "warn", "Requiere revisión": "info" };
const STATUSES: ReconStatus[] = ["Pendiente", "Conciliado", "Diferencia detectada", "No identificado", "Requiere revisión"];
const TYPE_LABEL: Record<AccountMovement["type"], string> = { collection: "Cobro", investmentMovement: "Inversión", ledger: "Libro de bancos", cash: "Caja", expense: "Gasto" };

export default function ConciliacionPage() {
  const { state, actions, prefs } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const month = monthRange(CUTOFF);
  const [f, setF] = useQueryState({ cuenta: state.accounts.find((a) => a.status === "Activa")?.id ?? "", desde: month.from, hasta: month.to, estatus: "" });
  const [sel, setSel] = useState<BankLine | null>(null);
  const [importing, setImporting] = useState(false);
  const [report, setReport] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeNotes, setCloseNotes] = useState("");
  const account = state.accounts.find((a) => a.id === f.cuenta);

  const lines = useMemo(() => state.bankLines.filter((l) => l.accountId === f.cuenta && (!f.desde || l.date >= f.desde) && (!f.hasta || l.date <= f.hasta)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)), [state.bankLines, f.cuenta, f.desde, f.hasta]);
  const shown = f.estatus ? lines.filter((l) => l.status === f.estatus) : lines;
  const sum = reconSummary(lines);
  const taken = useMemo(() => new Set(state.bankLines.filter((l) => l.match).map((l) => `${l.match!.type}:${l.match!.id}`)), [state.bankLines]);
  const system = useMemo(() => (f.cuenta ? accountMovements(state, f.cuenta).filter((m) => m.status === "Emitido" && (!f.desde || m.date >= f.desde) && (!f.hasta || m.date <= f.hasta)) : []), [state, f.cuenta, f.desde, f.hasta]);
  const unmatchedSystem = system.filter((m) => !taken.has(`${m.type}:${m.id}`));
  const history = state.reconciliations.filter((r) => r.accountId === f.cuenta).sort((a, b) => b.closedAt.localeCompare(a.closedAt));
  const imports = state.bankImports.filter((i) => i.accountId === f.cuenta).sort((a, b) => b.importedAt.localeCompare(a.importedAt));
  const consolidated = prefs.company === "consolidado";
  const canImport = can("Conciliación bancaria", "registrar");
  const canClose = can("Conciliación bancaria", "autorizar");

  return (
    <div className="anim-fade space-y-3">
      <PageHeader
        title="Conciliación bancaria"
        subtitle="Compara el estado de cuenta del banco con los movimientos registrados. Las coincidencias se sugieren, pero siempre las confirma una persona."
        actions={
          <>
            <Button size="sm" icon={FileDown} onClick={() => setReport(true)} disabled={!account}>
              Exportar Excel
            </Button>
            {canImport && (
              <Button size="sm" variant="primary" icon={FileUp} onClick={() => setImporting(true)} disabled={!account}>
                Importar estado de cuenta (CSV)
              </Button>
            )}
          </>
        }
      />
      <ConsolidatedNotice />
      <Card className="p-3">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Cuenta bancaria">
            <Select value={f.cuenta} onChange={(e) => setF({ cuenta: e.target.value })} className="min-w-[260px]">
              <option value="">Selecciona…</option>
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {consolidated ? `${a.companyId.toUpperCase()} · ` : ""}
                  {a.alias} {a.masked}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Desde">
            <Input type="date" value={f.desde} onChange={(e) => setF({ desde: e.target.value })} />
          </Field>
          <Field label="Hasta">
            <Input type="date" value={f.hasta} onChange={(e) => setF({ hasta: e.target.value })} />
          </Field>
          <Field label="Estatus">
            <Select value={f.estatus} onChange={(e) => setF({ estatus: e.target.value })}>
              <option value="">Todos</option>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          {canClose && lines.length > 0 && (
            <Button className="ml-auto" icon={Lock} onClick={() => { setCloseNotes(""); setClosing(true); }}>
              Cerrar conciliación del periodo
            </Button>
          )}
        </div>
      </Card>

      {!account ? (
        <EmptyState title="Selecciona una cuenta" description="La conciliación se realiza por cuenta bancaria y periodo." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <KpiCard label="Depósitos del banco" value={money(sum.deposits)} icon={ArrowDownCircle} tone="ok" sub={`${lines.filter((l) => l.depositCents).length} líneas`} />
            <KpiCard label="Retiros del banco" value={money(sum.withdrawals)} icon={ArrowUpCircle} tone="bad" sub={`${lines.filter((l) => l.withdrawalCents).length} líneas`} />
            <KpiCard label="Conciliadas" value={`${sum.reconciled} de ${sum.count}`} icon={CheckCircle2} tone="ok" sub={`${sum.progress}% de avance`} />
            <KpiCard label="Pendientes" value={String(sum.pending)} icon={Gauge} tone={sum.pending ? "warn" : "ok"} sub={`${unmatchedSystem.length} movimientos del sistema sin línea bancaria`} />
            <KpiCard label="Diferencias" value={money(sum.difference)} icon={Scale} tone={sum.difference ? "bad" : "ok"} />
          </div>

          <Card className="p-3">
            <DataTable<BankLine>
              caption="Líneas del estado de cuenta"
              rows={shown}
              rowKey={(l) => l.id}
              selectedKey={sel?.id}
              onRowClick={setSel}
              pageSize={25}
              empty={<EmptyState title="Sin líneas bancarias en el periodo" description={canImport ? "Importa el CSV del banco para comenzar." : "Aún no se ha importado el estado de cuenta."} />}
              columns={[
                { key: "d", header: "Fecha", sort: (l) => l.date, render: (l) => fdateShort(l.date) },
                { key: "c", header: "Concepto del banco", render: (l) => <span className="block max-w-[280px] truncate">{l.concept}</span> },
                { key: "r", header: "Referencia", render: (l) => <span className="text-ink-2">{l.reference || "—"}</span> },
                { key: "dep", header: "Depósito", align: "right", sort: (l) => l.depositCents, render: (l) => (l.depositCents ? <span className="tnum text-ok">{money(l.depositCents)}</span> : ""), footer: money(shown.reduce((x, l) => x + l.depositCents, 0)) },
                { key: "ret", header: "Retiro", align: "right", sort: (l) => l.withdrawalCents, render: (l) => (l.withdrawalCents ? <span className="tnum text-bad">{money(l.withdrawalCents)}</span> : ""), footer: money(shown.reduce((x, l) => x + l.withdrawalCents, 0)) },
                { key: "m", header: "Movimiento del sistema", render: (l) => (l.match ? <span className="text-[12px]">{l.match.label}</span> : <span className="text-[12px] text-muted">{l.classification ?? "—"}</span>) },
                { key: "s", header: "Estatus", sort: (l) => l.status, render: (l) => <Badge tone={STATUS_TONE[l.status]}>{l.status}</Badge> },
              ]}
            />
          </Card>

          <div className="grid gap-3 xl:grid-cols-2">
            <Card className="p-3">
              <p className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
                <History size={15} className="text-primary" /> Historial de conciliaciones
              </p>
              {!history.length ? (
                <p className="text-[12.5px] text-muted">Sin conciliaciones cerradas para esta cuenta.</p>
              ) : (
                <ul className="divide-y divide-line-soft text-[12.5px]">
                  {history.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                      <b>{r.folio}</b>
                      <span>
                        {fdateShort(r.periodFrom)} – {fdateShort(r.periodTo)}
                      </span>
                      <span className="text-muted">
                        {r.reconciled}/{r.lines} conciliadas · diferencia {money(r.differenceCents)}
                      </span>
                      <span className="ml-auto text-muted">
                        {r.closedAt.slice(0, 10).split("-").reverse().join("/")} · {r.closedBy}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="p-3">
              <p className="mb-2 flex items-center gap-2 text-[13px] font-semibold">
                <FileUp size={15} className="text-primary" /> Importaciones
              </p>
              {!imports.length ? (
                <p className="text-[12.5px] text-muted">Sin importaciones para esta cuenta.</p>
              ) : (
                <ul className="divide-y divide-line-soft text-[12.5px]">
                  {imports.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-2 py-2">
                      <b>{i.folio}</b>
                      <span className="max-w-[200px] truncate">{i.fileName}</span>
                      <span className="text-muted">
                        {i.valid} válidas · {i.invalid} inválidas · {i.duplicates} duplicadas
                      </span>
                      <span className="ml-auto text-muted">{i.importedBy}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      <ReviewDrawer line={sel} onClose={() => setSel(null)} taken={taken} />
      {account && <ImportWizard open={importing} onClose={() => setImporting(false)} accountId={account.id} accountLabel={`${account.alias} ${account.masked}`} />}
      <ReportModal
        open={report}
        onOpenChange={setReport}
        title="Conciliación bancaria"
        description={account ? `${account.alias} ${account.masked}` : ""}
        range
        defaultRange={{ from: f.desde, to: f.hasta }}
        formats={["xlsx", "pdf"]}
        build={(o, meta) => reportReconciliation(state, f.cuenta, o.from || f.desde, o.to || f.hasta, meta)}
      />
      <ConfirmDialog
        open={closing}
        onOpenChange={setClosing}
        title="Cerrar conciliación"
        confirmLabel="Cerrar periodo"
        onConfirm={() => {
          const r = actions.closeReconciliation({ accountId: f.cuenta, periodFrom: f.desde, periodTo: f.hasta, notes: closeNotes.trim() });
          if (r.ok) toast({ title: "Conciliación cerrada", body: `${fdateShort(f.desde)} – ${fdateShort(f.hasta)}` });
          else toast({ tone: "bad", title: "No se cerró", body: r.reason });
          setClosing(false);
        }}
      >
        <p>
          Se guardará una fotografía del periodo: {sum.reconciled} de {sum.count} líneas conciliadas, {sum.pending} pendientes, diferencia {money(sum.difference)}.
        </p>
        <TextArea label="Observaciones" value={closeNotes} onChange={(e) => setCloseNotes(e.target.value)} className="mt-3" />
      </ConfirmDialog>
    </div>
  );
}

/* ---------- Revisión de una línea: comparación lado a lado ---------- */
function ReviewDrawer({ line, onClose, taken }: { line: BankLine | null; onClose: () => void; taken: Set<string> }) {
  const { state, actions } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const [pick, setPick] = useState<string>("");
  const [note, setNote] = useState("");
  const [unmatchReason, setUnmatchReason] = useState("");
  const [classify, setClassify] = useState<{ status: "Pendiente" | "No identificado" | "Requiere revisión"; classification: string; notes: string } | null>(null);
  const live = line ? state.bankLines.find((l) => l.id === line.id) ?? line : null;
  const sug = useMemo(() => (live && !live.match ? matchCandidates(state, live, taken) : null), [state, live, taken]);
  const wide = useMemo(() => {
    if (!live || live.match) return [];
    const amount = live.depositCents || live.withdrawalCents;
    const dir = live.depositCents ? "deposito" : "retiro";
    return accountMovements(state, live.accountId).filter((m) => m.status === "Emitido" && m.direction === dir && !taken.has(`${m.type}:${m.id}`) && Math.abs(m.amountCents - amount) <= Math.max(100, amount * 0.02));
  }, [state, live, taken]);
  const options = [...(sug?.candidates ?? []), ...wide.filter((w) => !sug?.candidates.some((c) => c.id === w.id && c.type === w.type))];
  const chosen = options.find((o) => `${o.type}:${o.id}` === (pick || (sug?.suggestion ? `${sug.suggestion.type}:${sug.suggestion.id}` : "")));
  const canEdit = can("Conciliación bancaria", "registrar");
  const close = () => {
    setPick("");
    setNote("");
    setClassify(null);
    onClose();
  };
  if (!live) return null;
  const amount = live.depositCents || live.withdrawalCents;
  const diff = chosen ? amount - chosen.amountCents : 0;

  return (
    <Drawer open={!!line} onOpenChange={(o) => !o && close()} title="Revisión de línea bancaria" description={`${fdateShort(live.date)} · ${live.concept}`} width="max-w-[760px]">
      <div className="space-y-3 text-[13px]">
        <Badge tone={STATUS_TONE[live.status]}>{live.status}</Badge>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-line p-3">
            <p className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-muted">Banco</p>
            <p>{fdateShort(live.date)}</p>
            <p className="font-medium">{live.concept}</p>
            <p className="text-ink-2">Ref. {live.reference || "—"}</p>
            <p className={cn("tnum mt-1 text-[16px] font-semibold", live.depositCents ? "text-ok" : "text-bad")}>
              {live.depositCents ? "+" : "−"}
              {money(amount)}
            </p>
          </div>
          <div className={cn("rounded-lg border p-3", chosen || live.match ? "border-primary/40 bg-primary-soft/40" : "border-dashed border-line")}>
            <p className="mb-1 text-[11.5px] font-semibold uppercase tracking-wide text-muted">Sistema</p>
            {live.match ? (
              <>
                <p className="font-medium">{live.match.label}</p>
                <p className="tnum mt-1 text-[16px] font-semibold">{money(live.match.amountCents)}</p>
                <p className="text-[12px] text-muted">
                  Confirmado por {live.match.confirmedBy} · {live.match.confirmedAt.slice(0, 16).replace("T", " ")}
                </p>
              </>
            ) : chosen ? (
              <>
                <p>{fdateShort(chosen.date)} · {TYPE_LABEL[chosen.type]}</p>
                <p className="font-medium">{chosen.label}</p>
                <p className="text-ink-2">{chosen.party} · Ref. {chosen.reference || "—"}</p>
                <p className="tnum mt-1 text-[16px] font-semibold">{money(chosen.amountCents)}</p>
              </>
            ) : (
              <p className="text-muted">Sin movimiento seleccionado.</p>
            )}
          </div>
        </div>

        {live.match ? (
          <>
            {live.status === "Diferencia detectada" && <Notice tone="bad">Diferencia de {money(amount - live.match.amountCents)} entre el banco y el sistema.</Notice>}
            {live.notes && <p className="text-[12.5px] text-ink-2">Nota: {live.notes}</p>}
            {canEdit && (
              <div className="flex flex-wrap items-end gap-2">
                <Input aria-label="Motivo para deshacer" placeholder="Motivo para deshacer (obligatorio)" value={unmatchReason} onChange={(e) => setUnmatchReason(e.target.value)} className="min-w-[220px] flex-1" />
                <Button
                  icon={Unlink}
                  disabled={unmatchReason.trim().length < 3}
                  onClick={() => {
                    const r = actions.unmatchLine(live.id, unmatchReason.trim());
                    if (!r.ok) toast({ tone: "bad", title: "No se deshizo", body: r.reason });
                    else setUnmatchReason("");
                  }}
                >
                  Deshacer conciliación
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            {sug?.ambiguous && <Notice tone="warn">Hay varios movimientos con el mismo importe y fecha cercana: no se sugiere ninguno automáticamente. Elige el correcto.</Notice>}
            {sug?.suggestion && !pick && <Notice tone="info">Sugerencia: mismo importe{sug.suggestion.dateDiff ? `, ${sug.suggestion.dateDiff} día(s) de diferencia` : ", misma fecha"}. Revísala antes de confirmar.</Notice>}
            {options.length > 0 ? (
              <Field label="Movimientos del sistema candidatos">
                <Select value={pick || (sug?.suggestion ? `${sug.suggestion.type}:${sug.suggestion.id}` : "")} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Selecciona…</option>
                  {options.map((o) => (
                    <option key={`${o.type}:${o.id}`} value={`${o.type}:${o.id}`}>
                      {fdateShort(o.date)} · {TYPE_LABEL[o.type]} · {o.label} · {money(o.amountCents)}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : (
              <Notice>No hay movimientos del sistema con importe similar en esta cuenta. Si es un cobro no registrado, regístralo primero en Cobranza; la conciliación nunca crea cobros.</Notice>
            )}
            {chosen && diff !== 0 && <Notice tone="bad">Los importes no coinciden: diferencia de {money(diff)}. Si confirmas, la línea quedará como «Diferencia detectada».</Notice>}
            {canEdit && (
              <>
                <TextArea label="Nota de confirmación (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    icon={Link2}
                    disabled={!chosen}
                    onClick={() => {
                      if (!chosen) return;
                      const r = actions.confirmMatch(live.id, { type: chosen.type, id: chosen.id }, note.trim() || undefined);
                      if (r.ok) toast({ title: diff ? "Registrada con diferencia" : "Línea conciliada" });
                      else toast({ tone: "bad", title: "No se confirmó", body: r.reason });
                      setPick("");
                      setNote("");
                    }}
                  >
                    Confirmar coincidencia
                  </Button>
                  <Button onClick={() => setClassify({ status: "No identificado", classification: live.classification ?? "", notes: live.notes ?? "" })}>Clasificar sin coincidencia</Button>
                  {live.depositCents > 0 && (
                    <Link href="/cobranza/nuevo" className="self-center text-[12.5px] font-semibold text-primary hover:underline">
                      Registrar cobro manualmente
                    </Link>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
      <Modal
        open={!!classify}
        onOpenChange={(o) => !o && setClassify(null)}
        title="Clasificar línea"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setClassify(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!classify) return;
                const r = actions.classifyLine(live.id, { ...classify, classification: classify.classification.trim(), notes: classify.notes.trim() });
                if (!r.ok) toast({ tone: "bad", title: "No se clasificó", body: r.reason });
                setClassify(null);
              }}
            >
              Guardar
            </Button>
          </>
        }
      >
        {classify && (
          <div className="space-y-3">
            <Field label="Estatus">
              <Select value={classify.status} onChange={(e) => setClassify({ ...classify, status: e.target.value as typeof classify.status })}>
                <option>No identificado</option>
                <option>Requiere revisión</option>
                <option>Pendiente</option>
              </Select>
            </Field>
            <Field label="Clasificación">
              <Input value={classify.classification} maxLength={120} placeholder="Comisión bancaria, depósito sin referencia…" onChange={(e) => setClassify({ ...classify, classification: e.target.value })} />
            </Field>
            <TextArea label="Notas" value={classify.notes} maxLength={1000} onChange={(e) => setClassify({ ...classify, notes: e.target.value })} />
          </div>
        )}
      </Modal>
    </Drawer>
  );
}

/* ---------- Importación de CSV en 5 pasos ---------- */
const STEPS = ["Archivo", "Formato", "Columnas", "Vista previa", "Resultado"];

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function ImportWizard({ open, onClose, accountId, accountLabel }: { open: boolean; onClose: () => void; accountId: string; accountLabel: string }) {
  const { state, actions } = useDemo();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const last = state.bankImports.filter((i) => i.accountId === accountId).sort((a, b) => b.importedAt.localeCompare(a.importedAt))[0];
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<{ name: string; text: string; hash: string } | null>(null);
  const [mapping, setMapping] = useState<CsvMapping>(last?.mapping ?? DEFAULT_MAPPING);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; duplicates: number; invalid: number } | null>(null);

  const rows = useMemo(() => (file ? splitCsv(file.text, mapping.delimiter) : []), [file, mapping.delimiter]);
  const parsed = useMemo<ParsedLine[]>(() => (rows.length ? interpretCsv(rows, mapping) : []), [rows, mapping]);
  const existing = useMemo(() => new Set(state.bankLines.filter((l) => l.accountId === accountId).map((l) => l.fingerprint)), [state.bankLines, accountId]);
  const preview = useMemo(() => {
    const seen = new Map<string, number>();
    return parsed.map((p) => {
      if (p.error) return { p, kind: "invalida" as const };
      const base = bankFingerprint(accountId, p, 0);
      const occ = seen.get(base) ?? 0;
      seen.set(base, occ + 1);
      return { p, kind: existing.has(bankFingerprint(accountId, p, occ)) ? ("duplicada" as const) : ("valida" as const) };
    });
  }, [parsed, existing, accountId]);
  const counts = { valid: preview.filter((x) => x.kind === "valida").length, invalid: preview.filter((x) => x.kind === "invalida").length, dup: preview.filter((x) => x.kind === "duplicada").length };
  const duplicateFile = !!file && state.bankImports.some((i) => i.accountId === accountId && i.fileHash === file.hash);
  const cols = rows[0]?.length ?? 0;
  const header = mapping.headerRow ? rows[0] ?? [] : [];
  const colOptions = [{ value: -1, label: "— No existe —" }, ...Array.from({ length: cols }, (_, i) => ({ value: i, label: `${i + 1}. ${header[i] || `Columna ${i + 1}`}` }))];

  const reset = () => {
    setStep(0);
    setFile(null);
    setError("");
    setResult(null);
    setBusy(false);
  };
  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };
  const pickFile = async (fl: File | undefined) => {
    setError("");
    if (!fl) return;
    if (!/\.(csv|txt)$/i.test(fl.name)) return setError("El archivo debe ser .csv o .txt.");
    if (fl.size > MAX_CSV_BYTES) return setError("El archivo excede 2 MB.");
    const text = await fl.text();
    if (text.includes("\u0000")) return setError("El archivo no parece ser texto CSV.");
    const lineCount = text.split(/\r?\n/).filter(Boolean).length;
    if (lineCount > MAX_CSV_ROWS + 1) return setError(`El archivo tiene más de ${MAX_CSV_ROWS} renglones; divídelo por periodo.`);
    setFile({ name: fl.name.slice(0, 200), text, hash: await sha256(text) });
    if (!last) setMapping((m) => ({ ...m, delimiter: guessDelimiter(text) }));
  };
  const mappingOk = mapping.date >= 0 && mapping.concept >= 0 && (mapping.amount >= 0 || mapping.deposit >= 0 || mapping.withdrawal >= 0);
  const submit = () => {
    if (!file || busy || !counts.valid) return;
    setBusy(true);
    const valid = preview.filter((x) => x.kind === "valida").map(({ p }) => ({ date: p.date, concept: p.concept, reference: p.reference, depositCents: p.depositCents, withdrawalCents: p.withdrawalCents, balanceCents: p.balanceCents }));
    const r = actions.importBankStatement({ accountId, fileName: file.name, fileHash: file.hash, mapping, invalid: counts.invalid, lines: valid });
    setBusy(false);
    if (!r.ok) {
      toast({ tone: "bad", title: "No se importó", body: r.reason });
      return;
    }
    setResult({ imported: r.imported ?? valid.length, duplicates: (r.duplicates ?? 0) + counts.dup, invalid: counts.invalid });
    setStep(4);
  };
  const canNext = step === 0 ? !!file && !duplicateFile : step === 1 ? rows.length > 0 : step === 2 ? mappingOk : false;
  const set = <K extends keyof CsvMapping>(k: K, v: CsvMapping[K]) => setMapping((m) => ({ ...m, [k]: v }));

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && close()}
      title="Importar estado de cuenta"
      description={accountLabel}
      size="lg"
      footer={
        step === 4 ? (
          <Button variant="primary" onClick={close}>
            Terminar
          </Button>
        ) : (
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Cancelar
            </Button>
            {step > 0 && (
              <Button onClick={() => setStep(step - 1)} disabled={busy}>
                Anterior
              </Button>
            )}
            {step < 3 ? (
              <Button variant="primary" onClick={() => setStep(step + 1)} disabled={!canNext}>
                Siguiente
              </Button>
            ) : (
              <Button variant="primary" onClick={submit} disabled={busy || !counts.valid}>
                {busy ? "Importando…" : `Importar ${counts.valid} líneas`}
              </Button>
            )}
          </>
        )
      }
    >
      <ol className="mb-4 flex flex-wrap gap-1.5 text-[12px]">
        {STEPS.map((s, i) => (
          <li key={s} className={cn("rounded-full px-2.5 py-0.5", i === step ? "bg-primary text-white" : i < step ? "bg-primary-soft text-primary" : "bg-canvas text-muted")}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="space-y-3">
          <button type="button" onClick={() => input.current?.click()} className="flex w-full items-center gap-2 rounded-lg border border-dashed border-line px-3 py-6 text-left text-[13px] text-ink-2 hover:bg-canvas">
            <FileUp size={16} /> {file ? `${file.name} · ${(file.text.length / 1024).toFixed(0)} KB` : "Seleccionar archivo CSV del banco (máximo 2 MB)"}
          </button>
          <input ref={input} type="file" accept=".csv,.txt,text/csv" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
          {error && <Notice tone="bad">{error}</Notice>}
          {duplicateFile && <Notice tone="bad">Este mismo archivo ya se importó en esta cuenta.</Notice>}
          <Notice>El formato oficial del banco está pendiente de recibir; el mapeo de columnas se guarda con cada importación y se reutiliza en la siguiente.</Notice>
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Separador">
            <Select value={mapping.delimiter} onChange={(e) => set("delimiter", e.target.value as CsvMapping["delimiter"])}>
              <option value=",">Coma ( , )</option>
              <option value=";">Punto y coma ( ; )</option>
              <option value={"\t"}>Tabulador</option>
              <option value="|">Barra ( | )</option>
            </Select>
          </Field>
          <Field label="Formato de fecha">
            <Select value={mapping.dateFormat} onChange={(e) => set("dateFormat", e.target.value as CsvMapping["dateFormat"])}>
              <option>DD/MM/AAAA</option>
              <option>DD-MM-AAAA</option>
              <option>AAAA-MM-DD</option>
              <option>MM/DD/AAAA</option>
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={mapping.headerRow} onChange={(e) => set("headerRow", e.target.checked)} /> El primer renglón contiene encabezados
          </label>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={mapping.decimalComma} onChange={(e) => set("decimalComma", e.target.checked)} /> Importes con coma decimal (1.234,56)
          </label>
          <div className="overflow-x-auto sm:col-span-2">
            <table className="w-full text-[12px]">
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i} className={cn("border-b border-line-soft", i === 0 && mapping.headerRow && "font-semibold")}>
                    {r.map((c, j) => (
                      <td key={j} className="max-w-[160px] truncate px-2 py-1">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["date", "Fecha *"],
              ["concept", "Concepto *"],
              ["reference", "Referencia"],
              ["deposit", "Depósito / abono"],
              ["withdrawal", "Retiro / cargo"],
              ["amount", "Importe con signo (si no hay columnas separadas)"],
              ["balance", "Saldo"],
            ] as [keyof CsvMapping, string][]
          ).map(([k, label]) => (
            <Field key={k} label={label}>
              <Select value={String(mapping[k])} onChange={(e) => set(k, Number(e.target.value) as never)}>
                {colOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Field>
          ))}
          {!mappingOk && <Notice tone="warn" className="sm:col-span-2">Indica al menos fecha, concepto y una columna de importe.</Notice>}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-[12.5px]">
            <Badge tone="ok">{counts.valid} válidas</Badge>
            <Badge tone="bad">{counts.invalid} inválidas</Badge>
            <Badge tone="warn">{counts.dup} ya importadas (se omiten)</Badge>
          </div>
          <div className="max-h-[360px] overflow-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th className="py-1">Renglón</th>
                  <th>Fecha</th>
                  <th>Concepto</th>
                  <th>Referencia</th>
                  <th className="text-right">Depósito</th>
                  <th className="text-right">Retiro</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(0, 200).map(({ p, kind }) => (
                  <tr key={p.row} className={cn("border-b border-line-soft", kind === "invalida" && "bg-bad-bg", kind === "duplicada" && "text-muted")}>
                    <td className="py-1">{p.row}</td>
                    <td>{p.date ? fdateShort(p.date) : "—"}</td>
                    <td className="max-w-[220px] truncate">{p.concept}</td>
                    <td>{p.reference}</td>
                    <td className="tnum text-right">{p.depositCents ? money(p.depositCents) : ""}</td>
                    <td className="tnum text-right">{p.withdrawalCents ? money(p.withdrawalCents) : ""}</td>
                    <td>{kind === "invalida" ? p.error : kind === "duplicada" ? "Duplicada" : "Válida"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.length > 200 && <p className="text-[12px] text-muted">Se muestran los primeros 200 renglones de {preview.length}.</p>}
          <p className="text-[12px] text-muted">Las líneas se importan como «Pendiente». La importación no concilia ni crea cobros: cada coincidencia se confirma manualmente.</p>
        </div>
      )}

      {step === 4 && result && (
        <div className="space-y-2 text-[13px]">
          <Notice tone="ok">Importación completada.</Notice>
          <p>Líneas importadas: <b>{result.imported}</b></p>
          <p>Duplicadas omitidas: <b>{result.duplicates}</b></p>
          <p>Inválidas (no importadas): <b>{result.invalid}</b></p>
        </div>
      )}
    </Modal>
  );
}
