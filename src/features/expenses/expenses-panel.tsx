"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { Ban, CheckCircle2, CircleDollarSign, Download, FileDown, HandCoins, Hourglass, Paperclip, Plus, ReceiptText, Undo2 } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { ConfirmDialog, Modal, useToast } from "@/components/overlay";
import { Badge, Button, EmptyState, Field, Input, KpiCard, Notice, Select, TextArea } from "@/components/ui";
import { CUTOFF, fdateShort, money, parseMoney } from "@/lib/format";
import { expenseTotals, listExpenses, type ExpenseRow } from "@/lib/finance";
import { ACCEPTED_FILES, checkFile, downloadFile, uploadFile } from "@/lib/files";
import { useDemo } from "@/lib/store";
import type { ExpenseStatus, PaymentMethod } from "@/lib/types";
import { usePerm } from "@/lib/use-perm";
import { reportExpenses, reportFilterFields } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";

const TONE: Record<ExpenseStatus, "ok" | "warn" | "neutral" | "bad"> = { Pendiente: "warn", "Parcialmente recuperado": "neutral", Recuperado: "ok", Cancelado: "bad" };
const STATUSES: ("todos" | ExpenseStatus)[] = ["todos", "Pendiente", "Parcialmente recuperado", "Recuperado", "Cancelado"];

/**
 * Gastos y gestiones recuperables. Se usa en el detalle del cliente, en el detalle del crédito
 * y en la pantalla general. No generan interés ni moratorio y no alteran el capital.
 */
export function ExpensesPanel({ clientId, creditId, showClient }: { clientId?: string; creditId?: string; showClient?: boolean }) {
  const { state, actions, reload } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("todos");
  const [open, setOpen] = useState(false);
  const [cancel, setCancel] = useState<ExpenseRow | null>(null);
  const [reason, setReason] = useState("");
  const [report, setReport] = useState(false);
  const all = useMemo(() => listExpenses(state, { clientId, creditId }), [state, clientId, creditId]);
  const rows = status === "todos" ? all : all.filter((r) => r.status === status);
  const t = expenseTotals(all);
  const canRegister = can("Gastos y gestiones", "registrar");
  const canCancel = can("Gastos y gestiones", "cancelar");
  const canRecover = can("Cobranza", "registrar");
  const canCorrect = can("Tesorería", "autorizar");
  const canRefund = can("Tesorería", "registrar");
  const [treasury, setTreasury] = useState<{ mode: "corregir" | "reembolso"; row: ExpenseRow } | null>(null);
  const build = useCallback((o: Parameters<typeof reportExpenses>[1], meta: Parameters<typeof reportExpenses>[2]) => reportExpenses(state, o, meta, { clientId, creditId }), [state, clientId, creditId]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total registrado" value={money(t.registered)} icon={ReceiptText} tone="info" sub={t.cancelled ? `${t.cancelled} cancelado(s) no incluidos` : "Sin cancelados"} />
        <KpiCard label="Recuperado" value={money(t.recovered)} icon={CheckCircle2} tone="ok" />
        <KpiCard label="Pendiente de recuperar" value={money(t.pending)} icon={CircleDollarSign} tone={t.pending ? "warn" : "ok"} />
        <KpiCard label="Gastos pendientes" value={String(t.pendingCount)} icon={Hourglass} tone={t.pendingCount ? "warn" : "ok"} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Estatus" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-auto">
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === "todos" ? "Todos los estatus" : s}
            </option>
          ))}
        </Select>
        <div className="ml-auto flex gap-2">
          <Button icon={FileDown} onClick={() => setReport(true)}>
            Reporte
          </Button>
          {canRegister && (
            <Button variant="primary" icon={Plus} onClick={() => setOpen(true)}>
              Registrar gasto o gestión
            </Button>
          )}
        </div>
      </div>
      <DataTable
        caption="Gastos y gestiones"
        rows={rows}
        rowKey={(r) => r.row.id}
        empty={<EmptyState icon={ReceiptText} title="Sin gastos registrados" description="Los gastos y gestiones recuperables del acreditado aparecerán aquí." />}
        columns={[
          { key: "folio", header: "Folio", sort: (r) => r.folio, render: (r) => <span className="font-medium">{r.folio}</span> },
          { key: "date", header: "Fecha", sort: (r) => r.date, render: (r) => fdateShort(r.date) },
          { key: "exp", header: "Expediente", sort: (r) => r.credit.key, render: (r) => <Link className="text-primary hover:underline" href={`/creditos/${r.credit.id}?tab=gastos`}>{r.credit.key}</Link> },
          ...(showClient ? [{ key: "client", header: "Cliente", sort: (r: ExpenseRow) => r.client?.name ?? "", render: (r: ExpenseRow) => r.client?.name ?? "—" }] : []),
          { key: "concept", header: "Concepto", sort: (r) => r.concept, render: (r) => r.concept },
          { key: "desc", header: "Descripción", render: (r) => <span className="line-clamp-2 text-[12.5px] text-ink-2">{r.description || "—"}</span> },
          { key: "amt", header: "Importe", align: "right", sort: (r) => r.original, render: (r) => <span className="tnum">{money(r.original)}</span> },
          { key: "rec", header: "Recuperado", align: "right", sort: (r) => r.recovered, render: (r) => <span className="tnum">{money(r.recovered)}</span> },
          { key: "bal", header: "Saldo", align: "right", sort: (r) => r.pending, render: (r) => <span className="tnum font-semibold">{money(r.pending)}</span> },
          { key: "st", header: "Estado", sort: (r) => r.status, render: (r) => <Badge tone={TONE[r.status]}>{r.status}</Badge> },
          { key: "user", header: "Usuario", render: (r) => <span className="text-[12.5px] text-muted">{r.createdBy}</span> },
          {
            key: "act",
            header: "",
            render: (r) => (
              <div className="flex justify-end gap-1.5">
                {r.row.expense?.attachmentId && (
                  <button type="button" className="text-muted hover:text-primary" aria-label="Descargar comprobante" title="Descargar comprobante" onClick={() => downloadFile(r.row.expense!.attachmentId!, `comprobante-${r.folio}`).catch((e) => toast({ tone: "bad", title: "No se pudo descargar", body: e.message }))}>
                    <Download size={15} />
                  </button>
                )}
                {r.pending > 0 && canRecover && (
                  <Link href={`/cobranza/nuevo?credito=${r.credit.id}`} className="text-[12.5px] font-semibold text-primary hover:underline">
                    Recuperar
                  </Link>
                )}
                {r.row.expense?.outflow && !r.row.expense.outflow.corrected && (r.row.expense.outflow.ledgerMovementId || r.row.expense.outflow.cashMovementId) && canCorrect && (
                  <button type="button" className="text-muted hover:text-warn" aria-label="Corregir registro de tesorería erróneo" title="Corregir registro de tesorería erróneo" onClick={() => setTreasury({ mode: "corregir", row: r })}>
                    <Undo2 size={15} />
                  </button>
                )}
                {r.row.expense?.outflow && canRefund && (
                  <button type="button" className="text-muted hover:text-ok" aria-label="Registrar reembolso recibido" title="Registrar reembolso recibido (entrada real)" onClick={() => setTreasury({ mode: "reembolso", row: r })}>
                    <HandCoins size={15} />
                  </button>
                )}
                {r.status === "Pendiente" && canCancel && (
                  <button type="button" className="text-muted hover:text-bad" aria-label="Cancelar gasto" title="Cancelar" onClick={() => { setReason(""); setCancel(r); }}>
                    <Ban size={15} />
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />
      <ExpenseForm open={open} onOpenChange={setOpen} clientId={clientId} creditId={creditId} onDone={reload} />
      <ConfirmDialog
        open={!!cancel}
        onOpenChange={(o) => !o && setCancel(null)}
        title="Cancelar gasto o gestión"
        danger
        confirmLabel="Cancelar gasto"
        onConfirm={() => {
          if (!cancel) return;
          if (reason.trim().length < 3) {
            toast({ tone: "bad", title: "Indica el motivo de la cancelación" });
            return;
          }
          const r = actions.cancelExpense(cancel.row.id, reason.trim());
          if (r.ok) toast({ title: "Gasto cancelado", body: `${cancel.folio} deja de sumar al adeudo; el registro se conserva.` });
          else toast({ tone: "bad", title: "No se pudo cancelar", body: r.reason });
          setCancel(null);
        }}
      >
        <p>
          El gasto <b>{cancel?.folio}</b> por <b>{cancel ? money(cancel.original) : ""}</b> dejará de cobrarse al cliente (el registro se conserva).
        </p>
        <p className="mt-2 text-[12.5px] text-muted">
          La salida de caja o banco <b>no se revierte</b>: el dinero sí salió. Si la salida se registró por error, usa «Corregir registro de tesorería»; si un tercero devolvió el dinero, usa «Registrar reembolso».
        </p>
        <TextArea label="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-3" />
      </ConfirmDialog>
      {treasury && <TreasuryDialog mode={treasury.mode} row={treasury.row} onClose={() => setTreasury(null)} />}
      <ReportModal open={report} onOpenChange={setReport} title="Reporte de gastos y gestiones" range statuses={STATUSES.map((s) => ({ value: s, label: s === "todos" ? "Todos" : s }))} fields={creditId ? undefined : reportFilterFields(state, clientId ? ["creditType"] : ["client", "creditType"])} build={build} />
    </div>
  );
}

/** Corrección de un registro de tesorería erróneo o registro de un reembolso real (operaciones distintas a cancelar el cobro). */
function TreasuryDialog({ mode, row, onClose }: { mode: "corregir" | "reembolso"; row: ExpenseRow; onClose: () => void }) {
  const { state, actions } = useDemo();
  const toast = useToast();
  const o = row.row.expense?.outflow;
  const refunded = (row.row.expense?.refunds ?? []).reduce((x, f) => x + f.amountCents, 0);
  const [reason, setReason] = useState("");
  const [f, setF] = useState({ date: CUTOFF, amount: "", method: (o?.method ?? "transferencia") as PaymentMethod, accountId: o?.accountId ?? "", reference: "", notes: "" });
  const accounts = state.accounts.filter((a) => a.companyId === row.row.companyId);
  const save = () => {
    const r =
      mode === "corregir"
        ? actions.correctExpenseOutflow(row.row.id, reason.trim())
        : actions.registerExpenseRefund(row.row.id, { date: f.date, amountCents: parseMoney(f.amount), method: f.method, accountId: f.method === "transferencia" ? f.accountId : undefined, reference: f.reference.trim(), notes: f.notes.trim() });
    if (r.ok) {
      toast({ title: mode === "corregir" ? "Registro de tesorería corregido" : "Reembolso registrado", body: row.folio });
      onClose();
    } else toast({ tone: "bad", title: "No se pudo guardar", body: r.reason });
  };
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      title={mode === "corregir" ? "Corregir registro de tesorería erróneo" : "Registrar reembolso recibido"}
      description={`${row.folio} · ${row.concept} · ${money(row.original)}`}
      footer={
        <>
          <Button onClick={onClose}>Cerrar</Button>
          <Button variant="primary" onClick={save} disabled={mode === "corregir" ? reason.trim().length < 3 : !parseMoney(f.amount)}>
            Guardar
          </Button>
        </>
      }
    >
      {mode === "corregir" ? (
        <>
          <Notice tone="warn">
            Úsalo sólo si la salida <b>nunca ocurrió</b> o se capturó mal. Banco: el movimiento queda «Cancelado» (no se borra). Caja: se registra un ajuste identificado como corrección. No cambia lo que el cliente debe.
          </Notice>
          <TextArea label="Motivo de la corrección" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-3" />
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Notice tone="info" className="sm:col-span-2">
            Entrada <b>real</b> de dinero devuelta por un tercero (p. ej. el proveedor). Reembolsado hasta hoy: {money(refunded)}. No cancela el cobro al cliente.
          </Notice>
          <Field label="Fecha">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Importe">
            <Input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="0.00" />
          </Field>
          <Field label="Forma de pago">
            <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as PaymentMethod })}>
              <option value="transferencia">Transferencia</option>
              <option value="efectivo">Efectivo</option>
            </Select>
          </Field>
          {f.method === "transferencia" && (
            <Field label="Cuenta que recibe">
              <Select value={f.accountId} onChange={(e) => setF({ ...f, accountId: e.target.value })}>
                <option value="">Selecciona…</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.alias} · {a.masked}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Referencia">
            <Input value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
          </Field>
          <Field label="Quién reembolsa / notas" className="sm:col-span-2">
            <Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          </Field>
        </div>
      )}
    </Modal>
  );
}

const CONCEPTS = ["GTOS NOTARIA", "GTOS GESTORÍA", "GTOS SEGURO", "GTOS GPS", "GTOS COBRANZA", "GTOS ESTACIONAMIENTO", "GTOS TRASLADO", "GTOS LEGALES", "OTRO"];

function ExpenseForm({ open, onOpenChange, clientId, creditId, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; clientId?: string; creditId?: string; onDone: () => Promise<void> }) {
  const { state, actions, prefs, company, flush } = useDemo();
  const toast = useToast();
  const credits = state.credits.filter((c) => (!clientId || c.clientId === clientId) && !c.closedStatus);
  const [f, setF] = useState({ creditId: creditId ?? "", concept: CONCEPTS[0], custom: "", kind: "gastos" as "gastos" | "gps" | "seguro", date: CUTOFF, amount: "", vat: "", description: "", notes: "", paid: "ninguno" as "ninguno" | PaymentMethod, accountId: "", reference: "" });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const amountCents = parseMoney(f.amount);
  const vatCents = parseMoney(f.vat);
  const accounts = state.accounts.filter((a) => a.status !== "Inactiva");
  const cash = company?.cashEnabled;
  const cid = credits.find((c) => c.id === (f.creditId || creditId))?.companyId;
  const errors = {
    credit: !(f.creditId || creditId) ? "Selecciona el crédito" : undefined,
    amount: !(amountCents > 0) ? "Captura un importe mayor a cero" : undefined,
    concept: f.concept === "OTRO" && !f.custom.trim() ? "Indica el concepto" : undefined,
    account: f.paid === "transferencia" && !f.accountId ? "Selecciona la cuenta de salida" : undefined,
    file: file ? checkFile(file) ?? undefined : undefined,
  };
  const valid = !Object.values(errors).some(Boolean);

  const submit = async () => {
    if (!valid || busy || prefs.company === "consolidado" || !cid) return;
    setBusy(true);
    try {
      const concept = f.concept === "OTRO" ? f.custom.trim().toUpperCase() : f.concept;
      const r = actions.registerExpense({
        creditId: f.creditId || creditId!,
        concept,
        kind: concept.includes("GPS") ? "gps" : concept.includes("SEGURO") ? "seguro" : f.kind,
        date: f.date,
        description: f.description.trim(),
        notes: f.notes.trim(),
        amountCents,
        vatCents: vatCents || undefined,
        outflow: f.paid === "ninguno" ? undefined : { method: f.paid, accountId: f.paid === "transferencia" ? f.accountId : undefined, reference: f.reference || undefined },
      });
      if (!r.ok) {
        toast({ tone: "bad", title: "No se registró el gasto", body: r.reason });
        return;
      }
      if (file) {
        // El comprobante se adjunta cuando el servidor confirmó el gasto.
        await flush();
        try {
          await uploadFile({ company: cid, entityType: "expense", entityId: r.id, file });
          await onDone();
        } catch (e) {
          toast({ tone: "bad", title: "El gasto se registró, pero el comprobante no se cargó", body: e instanceof Error ? e.message : "" });
        }
      }
      toast({ title: "Gasto registrado", body: `${concept} · ${money(amountCents)}` });
      setF({ ...f, amount: "", vat: "", description: "", notes: "", reference: "" });
      setFile(null);
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !busy && onOpenChange(o)}
      title="Registrar gasto o gestión"
      description="El importe se suma al adeudo del cliente como concepto independiente: no genera interés ni moratorio y no modifica el capital."
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={submit} disabled={!valid || busy || prefs.company === "consolidado"}>
            {busy ? "Guardando…" : "Registrar"}
          </Button>
        </>
      }
    >
      {prefs.company === "consolidado" && <Notice tone="warn" className="mb-3">Selecciona APSARA o ASHIR para registrar.</Notice>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Crédito (expediente)" required error={errors.credit}>
          <Select value={f.creditId || creditId || ""} disabled={!!creditId} onChange={(e) => setF({ ...f, creditId: e.target.value })}>
            <option value="">Selecciona…</option>
            {credits.map((c) => (
              <option key={c.id} value={c.id}>
                {c.key} · {state.clients.find((x) => x.id === c.clientId)?.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Fecha del gasto" required>
          <Input type="date" value={f.date} max={CUTOFF} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Concepto" required error={errors.concept}>
          <Select value={f.concept} onChange={(e) => setF({ ...f, concept: e.target.value })}>
            {CONCEPTS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        {f.concept === "OTRO" ? (
          <Field label="Concepto (otro)" required>
            <Input value={f.custom} maxLength={80} onChange={(e) => setF({ ...f, custom: e.target.value })} />
          </Field>
        ) : (
          <div />
        )}
        <Field label="Importe" required error={errors.amount}>
          <Input inputMode="decimal" placeholder="0.00" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
        </Field>
        {company?.taxFieldsEnabled ? (
          <Field label="IVA trasladado (opcional)" hint="En Access el IVA de gastos se cobraba al recuperar (APSARA).">
            <Input inputMode="decimal" placeholder="0.00" value={f.vat} onChange={(e) => setF({ ...f, vat: e.target.value })} />
          </Field>
        ) : (
          <div />
        )}
        <TextArea label="Descripción" value={f.description} maxLength={1000} onChange={(e) => setF({ ...f, description: e.target.value })} className="sm:col-span-2" />
        <Field label="¿La empresa pagó el gasto?" hint="Registra la salida real una sola vez, vinculada a este gasto.">
          <Select value={f.paid} onChange={(e) => setF({ ...f, paid: e.target.value as typeof f.paid })}>
            <option value="ninguno">No / ya registrado en tesorería</option>
            {cash && <option value="efectivo">Sí, en efectivo (caja)</option>}
            <option value="transferencia">Sí, por transferencia</option>
          </Select>
        </Field>
        {f.paid === "transferencia" ? (
          <Field label="Cuenta de salida" required error={errors.account}>
            <Select value={f.accountId} onChange={(e) => setF({ ...f, accountId: e.target.value })}>
              <option value="">Selecciona…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.alias} {a.masked}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <div />
        )}
        {f.paid !== "ninguno" && (
          <Field label="Referencia">
            <Input value={f.reference} maxLength={100} onChange={(e) => setF({ ...f, reference: e.target.value })} />
          </Field>
        )}
        <Field label="Comprobante (opcional)" hint="PDF, PNG, JPG o WEBP · máximo 6 MB" error={errors.file}>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-[13px] text-ink-2 hover:bg-canvas">
            <Paperclip size={14} /> {file ? file.name : "Seleccionar archivo"}
            <input type="file" accept={ACCEPTED_FILES} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </Field>
        <TextArea label="Observaciones" value={f.notes} maxLength={2000} onChange={(e) => setF({ ...f, notes: e.target.value })} className="sm:col-span-2" />
      </div>
    </Modal>
  );
}
