"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeftRight, CheckCircle2, ClipboardList, FileText, Printer, Receipt, Save, Search, Wallet } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, Field, Input, LinkButton, Notice, PageHeader, Segmented, Select, SelectField, StatusBadge } from "@/components/ui";
import { ToneLegend } from "@/features/credits/installments-table";
import { CUTOFF, cn, fdate, money, parseMoney, rateLabel } from "@/lib/format";
import { KIND_LABEL } from "@/lib/schedule";
import { cashModeOf } from "@/lib/config";
import { lateFeeDue } from "@/lib/finance";
import { balanceOf, collectionTotal, installmentStatus, isVoid, lateOf, pendingOf, summarizeCredit, vatOf } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Collection, ConceptKind, Installment, PaymentMethod } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

/** Tipo de concepto según su descripción en el catálogo Conceptos de Express (GPS, SEGURO, GTOS…). */
const kindOfConcept = (name: string): ConceptKind => (/GPS/i.test(name) ? "gps" : /SEGURO/i.test(name) ? "seguro" : /GTO|GASTO/i.test(name) ? "gastos" : "otro");

type Cell = { bal: string; late: string; vat: string };

export default function NuevoCobroPage() {
  const { state, actions, company } = useDemo();
  const toast = useToast();
  const [q, setQ] = useQueryState({ credito: "" });
  const credit = state.credits.find((c) => c.id === q.credito);
  const lostCredit = !!q.credito && !credit;
  const sum = useMemo(() => (credit ? summarizeCredit(credit, state.installments) : null), [credit, state.installments]);
  const profile = company;
  const showVat = !!profile?.taxFieldsEnabled;
  const accounts = state.accounts.filter((a) => a.status !== "Inactiva");

  const [revealed, setRevealed] = useState(false);
  const [alloc, setAlloc] = useState<Record<string, Cell>>({});
  const [extras, setExtras] = useState<string[]>([]);
  const [extraVat, setExtraVat] = useState<Record<string, string>>({});
  const [extraAmt, setExtraAmt] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [accountId, setAccountId] = useState("");
  const [reference, setReference] = useState("");
  const [invoice, setInvoice] = useState("");
  const [movementType, setMovementType] = useState<Collection["movementType"]>("Cobro de cuota");
  const [paidAt, setPaidAt] = useState(CUTOFF);
  const [time, setTime] = useState("12:00");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [ackDup, setAckDup] = useState(false);
  const [done, setDone] = useState<{ id: string; total: number } | null>(null);
  const [error, setError] = useState("");

  // Al cambiar de empresa con el formulario abierto se descarta la captura
  useEffect(() => {
    setRevealed(false);
    setAlloc({});
    setExtras([]);
    setMethod(null);
    setAccountId("");
    setReference("");
    setDone(null);
    setError("");
  }, [company?.id]);

  const effMethod: PaymentMethod = method ?? credit?.channel ?? profile?.defaultPaymentMethod ?? "efectivo";
  const cashMode = cashModeOf(profile);
  const cashAllowed = cashMode !== "ninguno";
  /** Moratorio vigente de la partida con la regla de Express (DetalleSaldosX). */
  const lateDue = (r: Installment) => (credit ? lateFeeDue(r, credit).cents : lateOf(r));
  const rows = useMemo(() => (sum && credit ? sum.rows.filter((r) => pendingOf(r) > 0 || lateFeeDue(r, credit).cents > 0) : []), [sum, credit]);
  const unscheduled = useMemo(
    () => (state.catalogs["conceptos-cobro"] ?? []).filter((c) => c.companyId === profile?.id && c.status === "Activo").map((c) => ({ id: c.id, label: c.name, kind: kindOfConcept(c.name), hint: c.notes })),
    [state.catalogs, profile?.id],
  );
  const provisional = profile ? `${profile.folioPrefix}-CB-${1000 + state.seq[profile.id].collection + 1}` : "—";
  const draft = credit ? state.drafts.find((d) => d.creditId === credit.id) : undefined;

  const val = (id: string, k: keyof Cell) => parseMoney(alloc[id]?.[k] ?? "");
  const errors = rows.filter((r) => val(r.id, "bal") > balanceOf(r) || val(r.id, "late") > lateDue(r) || val(r.id, "vat") > vatOf(r)).map((r) => r.id);
  const byKind = (k: ConceptKind) => rows.filter((r) => r.kind === k).reduce((x, r) => x + val(r.id, "bal"), 0);
  const selectedExtras = unscheduled.filter((u) => extras.includes(u.id)).map((u) => ({ ...u, cents: parseMoney(extraAmt[u.id] ?? "") }));
  const extraCents = (k?: ConceptKind) => selectedExtras.filter((u) => (k ? u.kind === k : true)).reduce((x, u) => x + u.cents, 0);
  const extrasVat = selectedExtras.reduce((x, u) => x + parseMoney(extraVat[u.id] ?? ""), 0);
  const breakdown = {
    capital: byKind("capital"),
    interes: byKind("interes") + extraCents("interes"),
    moratorio: rows.reduce((x, r) => x + val(r.id, "late"), 0),
    otros: byKind("gps") + byKind("seguro") + byKind("gastos") + byKind("otro") + selectedExtras.filter((u) => u.kind !== "interes").reduce((x, u) => x + u.cents, 0),
    iva: rows.reduce((x, r) => x + val(r.id, "vat"), 0) + extrasVat,
  };
  const total = breakdown.capital + breakdown.interes + breakdown.moratorio + breakdown.otros + breakdown.iva;

  // Prevención de doble registro
  const sameRef = reference.trim() ? state.collections.find((c) => !isVoid(c.status) && c.reference?.toLowerCase() === reference.trim().toLowerCase()) : undefined;
  const sameDay = credit ? state.collections.find((c) => !isVoid(c.status) && c.creditId === credit.id && c.paidAt === paidAt && collectionTotal(c) === total && total > 0) : undefined;
  // Efectivo en cuentas internas: los conceptos sin cuenta por concepto (no son capital, interés, GPS ni gastos) piden la cuenta.
  const needsFallback = effMethod === "efectivo" && cashMode === "cuentas" && (rows.some((r) => r.kind === "otro" && val(r.id, "bal") > 0) || selectedExtras.some((u) => u.kind === "otro"));
  const needsAccount = effMethod === "transferencia" || needsFallback;
  const problems = [
    !credit && "Selecciona un crédito.",
    total <= 0 && "Distribuye un importe mayor a cero.",
    errors.length > 0 && "Hay aplicaciones que exceden el saldo o el moratorio vigente.",
    selectedExtras.some((u) => u.cents <= 0) && "Captura el importe de cada concepto no programado seleccionado.",
    needsAccount && !accountId && (needsFallback ? "Selecciona la cuenta interna para los conceptos sin cuenta asignada." : "Selecciona la cuenta bancaria de la empresa."),
    effMethod === "transferencia" && reference.trim().length < 3 && "Captura la referencia bancaria.",
    effMethod === "efectivo" && !cashAllowed && `${profile?.shortName} no tiene habilitados los cobros en efectivo.`,
    !!sameRef && `La referencia ya fue usada en ${sameRef.folio}.`,
    !!sameDay && !ackDup && `Posible doble registro: ${sameDay.folio} tiene el mismo crédito, fecha e importe.`,
  ].filter(Boolean) as string[];
  const canConfirm = problems.length === 0 && !done;

  const reset = () => {
    setRevealed(false);
    setAlloc({});
    setExtras([]);
    setExtraVat({});
    setExtraAmt({});
    setMethod(null);
    setReference("");
    setInvoice("");
    setNotes("");
    setDone(null);
    setAckDup(false);
    setError("");
  };

  const submit = () => {
    if (!credit || !canConfirm) return;
    const res = actions.registerCollection({
      creditId: credit.id,
      paidAt,
      time,
      method: effMethod,
      accountId: needsAccount ? accountId : undefined,
      reference: reference.trim() || undefined,
      invoice: invoice.trim() || undefined,
      movementType,
      allocations: rows.map((r) => ({ installmentId: r.id, concept: r.concept, dueDate: r.dueDate, kind: r.kind, toBalanceCents: val(r.id, "bal"), toLateFeeCents: val(r.id, "late"), toVatCents: val(r.id, "vat") })),
      extras: selectedExtras.map((u) => ({ id: u.id, label: u.label, cents: u.cents, kind: u.kind, vatCents: parseMoney(extraVat[u.id] ?? "") || undefined })),
      notes,
    });
    setConfirm(false);
    if (!res.ok) {
      setError(res.reason);
      return;
    }
    setDone({ id: res.id, total });
    toast({ title: "Cobro registrado", body: effMethod === "efectivo" ? (cashMode === "cuentas" ? "Efectivo asentado en las cuentas internas por concepto (CAP, ORD, MOR…), como en Express." : "Se agregó una entrada a la caja de la empresa.") : "Transferencia aplicada a la cuenta bancaria; la caja física no cambia." });
  };

  const saveDraft = () => {
    if (!credit) return;
    const res = actions.saveCollectionDraft(credit.id, JSON.stringify({ alloc, extras, extraVat, extraAmt, method, accountId, reference, invoice, movementType, paidAt, time, notes }));
    toast(res.ok ? { title: "Borrador guardado", body: "Se conserva localmente; no afecta saldos ni caja.", tone: "info" } : { title: "No se guardó", body: res.reason, tone: "info" });
  };
  const loadDraft = () => {
    if (!draft) return;
    const d = JSON.parse(draft.payload) as { alloc: Record<string, Cell>; extras: string[]; extraVat: Record<string, string>; extraAmt?: Record<string, string>; method: PaymentMethod | null; accountId: string; reference: string; invoice: string; movementType: Collection["movementType"]; paidAt: string; time: string; notes: string };
    setAlloc(d.alloc);
    setExtras(d.extras);
    setExtraVat(d.extraVat ?? {});
    setExtraAmt(d.extraAmt ?? {});
    setMethod(d.method);
    setAccountId(d.accountId);
    setReference(d.reference);
    setInvoice(d.invoice);
    setMovementType(d.movementType);
    setPaidAt(d.paidAt);
    setTime(d.time);
    setNotes(d.notes);
    setRevealed(true);
  };

  const setCell = (id: string, k: keyof Cell, v: string) => setAlloc((a) => ({ ...a, [id]: { bal: a[id]?.bal ?? "", late: a[id]?.late ?? "", vat: a[id]?.vat ?? "", [k]: v.replace(/[^0-9.]/g, "") } }));
  const client = credit ? state.clients.find((c) => c.id === credit.clientId) : undefined;
  const doneCol = done ? state.collections.find((c) => c.id === done.id) : undefined;

  return (
    <div className="anim-fade">
      <PageHeader title="Registrar cobro" subtitle="Captura de pago con distribución manual a saldo, moratorio e IVA" actions={<LinkButton size="sm" href="/cobranza">Volver a cobranza</LinkButton>} />

      {lostCredit && (
        <Notice tone="warn" className="mb-3">
          El crédito que estaba en captura no pertenece a la empresa activa ({profile?.shortName}). Por aislamiento se descartó la captura. <button className="font-semibold underline" onClick={() => setQ({ credito: "" })}>Iniciar nueva captura</button>
        </Notice>
      )}
      {error && (
        <Notice tone="bad" icon={AlertTriangle} className="mb-3">
          {error}
        </Notice>
      )}

      {done && doneCol ? (
        <Card className="mx-auto max-w-2xl p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ok-bg text-ok">
            <CheckCircle2 size={26} />
          </div>
          <h2 className="mt-3 font-serif text-[22px] font-semibold">Cobro confirmado</h2>
          <p className="mt-1 text-[14px] text-ink-2">
            <b>{doneCol.folio}</b> por <b>{money(done.total)}</b> · {effMethod === "efectivo" ? (cashMode === "cuentas" ? "efectivo (cuentas internas)" : "efectivo (caja)") : `transferencia (${doneCol.bank ?? "cuenta"})`} · {credit?.key}
          </p>
          <p className="mt-1 text-[12.5px] text-muted">Se actualizaron cartera, movimientos financieros{effMethod === "efectivo" ? (cashMode === "cuentas" ? " y cuentas internas" : " y caja") : " y cuenta bancaria"} de {profile?.shortName}, y se registró en bitácora.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <LinkButton href={`/cobranza/${done.id}`} variant="primary" icon={Receipt}>
              Ver recibo
            </LinkButton>
            <LinkButton href={`/documentos/recibo-cobro--${done.id}`} icon={Printer}>
              Imprimir
            </LinkButton>
            <LinkButton href={`/tesoreria/movimientos?q=${doneCol.folio}`} icon={ArrowLeftRight}>
              Consultar movimiento
            </LinkButton>
            <LinkButton href={`/creditos/${credit?.id}?tab=estado-cuenta`} icon={FileText}>
              Volver al estado de cuenta
            </LinkButton>
            {effMethod === "efectivo" && cashMode === "caja" && <LinkButton href="/caja">Ver caja</LinkButton>}
            <Button onClick={reset}>Registrar otro cobro</Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-3">
            {/* Cabecera */}
            <Card className="p-3">
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 xl:grid-cols-6">
                <Field label="Empresa">
                  <div className="flex h-9 items-center">{profile && <CompanyBadge id={profile.id} />}</div>
                </Field>
                <Field label="Folio (provisional)">
                  <Input value={provisional} readOnly disabled className="h-9 font-semibold" />
                </Field>
                <SelectField
                  label="Cliente · crédito"
                  className="col-span-2"
                  value={q.credito}
                  onChange={(e) => {
                    reset();
                    setQ({ credito: e.target.value });
                  }}
                >
                  <option value="">Selecciona un crédito…</option>
                  {state.credits
                    .filter((c) => summarizeCredit(c, state.installments).status !== "Liquidado")
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {state.clients.find((x) => x.id === c.clientId)?.name} · {c.key}
                      </option>
                    ))}
                </SelectField>
                <SelectField label="Tipo de movimiento" value={movementType} onChange={(e) => setMovementType(e.target.value as Collection["movementType"])}>
                  <option>Cobro de cuota</option>
                  <option>Abono a capital</option>
                  <option>Pago de conceptos</option>
                </SelectField>
                <Field label="Estatus">
                  <div className="flex h-9 items-center">
                    <StatusBadge status="Borrador" />
                  </div>
                </Field>
                <Field label="Fecha de registro">
                  <Input value={fdate(CUTOFF)} readOnly disabled className="h-9" />
                </Field>
                <Field label="Fecha efectiva del pago" htmlFor="fp">
                  <Input id="fp" type="date" className="h-9" value={paidAt} max={CUTOFF} onChange={(e) => setPaidAt(e.target.value || CUTOFF)} />
                </Field>
                <Field label="Hora" htmlFor="hr">
                  <Input id="hr" type="time" className="h-9" value={time} onChange={(e) => setTime(e.target.value || "12:00")} />
                </Field>
                <Field label="Forma de pago">
                  <Segmented size="sm" label="Forma de pago" value={effMethod} onChange={(v) => setMethod(v)} options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
                </Field>
                <Field label="Banco · cuenta" htmlFor="acc" className="col-span-2">
                  <Select id="acc" className="h-9" disabled={!needsAccount} value={needsAccount ? accountId : ""} onChange={(e) => setAccountId(e.target.value)}>
                    <option value="">{needsAccount ? (needsFallback ? "Cuenta interna para conceptos sin cuenta…" : "Selecciona la cuenta…") : effMethod === "efectivo" && cashMode === "cuentas" ? "Cuentas internas por concepto (automático)" : "Caja física (no aplica cuenta)"}</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {state.banks.find((b) => b.id === a.bankId)?.name} · {a.alias} {a.masked}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Referencia" htmlFor="rf">
                  <Input id="rf" className="h-9" placeholder={needsAccount ? "REF-00000" : "Opcional"} value={reference} onChange={(e) => setReference(e.target.value)} />
                </Field>
                {showVat && (
                  <Field label="Factura (opcional)" htmlFor="fa">
                    <Input id="fa" className="h-9" placeholder="FAC-0000" value={invoice} onChange={(e) => setInvoice(e.target.value)} />
                  </Field>
                )}
                <Field label="Observaciones" htmlFor="ob" className={showVat ? "col-span-2" : "col-span-2 xl:col-span-3"}>
                  <Input id="ob" className="h-9" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </Field>
              </div>
              {credit && sum && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-canvas px-3 py-2 text-[12px] text-ink-2">
                  <span>
                    <b className="text-ink">{client?.name}</b> · {credit.key}
                  </span>
                  <span>Monto {money(credit.principalCents)}</span>
                  <span>Tasa {rateLabel(credit.rate)}</span>
                  <span className={sum.overdue ? "font-semibold text-bad" : ""}>Vencido {money(sum.overdue)}</span>
                  <span className={rows.some((r) => lateDue(r) > 0) ? "font-semibold text-bad" : ""}>Moratorios {money(rows.reduce((x, r) => x + lateDue(r), 0))}</span>
                  <span className="text-warn">Cobranza: {credit.notesCollection.text}</span>
                </div>
              )}
            </Card>

            {/* Conceptos programados */}
            <Card className="p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ClipboardList size={15} className="text-primary" aria-hidden />
                  <h2 className="text-[13.5px] font-semibold">Conceptos programados · aplicación del pago</h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draft && (
                    <Button size="sm" onClick={loadDraft}>
                      Recuperar borrador ({draft.savedAt.slice(11)})
                    </Button>
                  )}
                  <Button size="sm" variant="primary" icon={Search} disabled={!credit} onClick={() => setRevealed(true)}>
                    Consultar saldos pendientes
                  </Button>
                </div>
              </div>
              {!credit ? (
                <EmptyState icon={ClipboardList} title="Selecciona un crédito" description="Sólo se listan créditos de la empresa activa." />
              ) : !revealed ? (
                <EmptyState icon={Search} title="Saldos listos para consultar" description={`${rows.length} partidas con saldo en ${credit.key}. Presiona “Consultar saldos pendientes”.`} />
              ) : rows.length === 0 ? (
                <EmptyState title="Sin saldos pendientes" description="Este crédito no tiene conceptos por cobrar." />
              ) : (
                <>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <ToneLegend />
                    <span className="text-[11.5px] text-muted">El operador distribuye manualmente; nada se aplica automáticamente a capital. Orden de aplicación pendiente de validar.</span>
                  </div>
                  <div className="max-h-[440px] overflow-auto rounded-lg border border-line">
                    <table className="w-full text-[12px]">
                      <caption className="sr-only">Distribución del pago por partida</caption>
                      <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-[11px] text-ink-2">
                        <tr>
                          {[
                            ["Part.", ""],
                            ["Documento", ""],
                            ["Venc.", "Vencimiento"],
                            ["Concepto", ""],
                            ["Importe", "Importe original"],
                            ["Sdo. pend.", "Saldo pendiente"],
                            ["Sdo. venc.", "Saldo vencido"],
                            ["Morat.", "Moratorio vigente (Express: SaldoMorat o saldo × tasa moratoria después de 10 días)"],
                            ...(showVat ? [["IVA", "IVA pendiente (campo opcional)"]] : []),
                            ["Pago saldo", "Pago a saldo"],
                            ["Pago morat.", "Pago a moratorio"],
                            ...(showVat ? [["Pago IVA", "Pago a IVA"]] : []),
                            ["Sdo. restante", "Saldo restante de la partida"],
                          ].map(([h, t], i) => (
                            <th key={h} scope="col" title={t || undefined} className={cn("whitespace-nowrap border-b border-line px-2 py-1.5 font-semibold", i < 4 ? "text-left" : "text-right")}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const st = installmentStatus(r);
                          const tone = st === "Vencida" ? "text-bad bg-[#fdf1f0]" : st === "Programada" ? "text-future" : "font-semibold text-ink";
                          const b = val(r.id, "bal"),
                            l = val(r.id, "late"),
                            v = val(r.id, "vat");
                          const inp = (k: keyof Cell, max: number, w: string) => (
                            <input
                              aria-label={`${k === "bal" ? "Pago a saldo" : k === "late" ? "Pago a moratorio" : "Pago a IVA"} ${r.concept}`}
                              inputMode="decimal"
                              disabled={max <= 0}
                              value={alloc[r.id]?.[k] ?? ""}
                              onChange={(e) => setCell(r.id, k, e.target.value)}
                              placeholder={max > 0 ? "0.00" : "—"}
                              className={cn("tnum h-7 rounded border bg-white px-1.5 text-right text-[12px] text-ink focus:outline-none focus:ring-2 disabled:bg-canvas", w, val(r.id, k) > max ? "border-bad focus:ring-bad/20" : "border-line focus:border-primary focus:ring-primary/15")}
                            />
                          );
                          return (
                            <tr key={r.id} className={cn("border-b border-line-soft last:border-0", tone)}>
                              <td className="px-2 py-1">{r.n}</td>
                              <td className="whitespace-nowrap px-2 py-1 font-mono text-[10.5px]">{r.docId}</td>
                              <td className="whitespace-nowrap px-2 py-1">{fdate(r.dueDate)}</td>
                              <td className="whitespace-nowrap px-2 py-1" title={KIND_LABEL[r.kind]}>
                                {r.concept}
                              </td>
                              <td className="tnum px-2 py-1 text-right">{money(r.originalCents)}</td>
                              <td className="tnum px-2 py-1 text-right">{money(balanceOf(r))}</td>
                              <td className="tnum px-2 py-1 text-right">{r.dueDate < CUTOFF && balanceOf(r) ? money(balanceOf(r)) : ""}</td>
                              <td className="tnum px-2 py-1 text-right" title={credit ? (lateOf(r) > 0 ? "Moratorio registrado pendiente (SaldoMorat)" : lateDue(r) > 0 ? `Calculado: ${money(balanceOf(r))} × ${lateFeeDue(r, credit).ratePct} % (vencido hace ${lateFeeDue(r, credit).days} días)` : undefined) : undefined}>
                                {lateDue(r) ? money(lateDue(r)) : ""}
                              </td>
                              {showVat && <td className="tnum px-2 py-1 text-right">{vatOf(r) ? money(vatOf(r)) : ""}</td>}
                              <td className="px-1 py-0.5 text-right">{inp("bal", balanceOf(r), "w-[92px]")}</td>
                              <td className="px-1 py-0.5 text-right">{inp("late", lateDue(r), "w-[80px]")}</td>
                              {showVat && <td className="px-1 py-0.5 text-right">{inp("vat", vatOf(r), "w-[76px]")}</td>}
                              <td className="tnum px-2 py-1 text-right">{money(Math.max(0, balanceOf(r) - b) + Math.max(0, lateDue(r) - l) + Math.max(0, vatOf(r) - v))}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
                        <tr>
                          <td className="px-2 py-1.5" colSpan={4}>
                            Total
                          </td>
                          <td className="tnum px-2 py-1.5 text-right">{money(rows.reduce((x, r) => x + r.originalCents, 0))}</td>
                          <td className="tnum px-2 py-1.5 text-right">{money(rows.reduce((x, r) => x + balanceOf(r), 0))}</td>
                          <td className="tnum px-2 py-1.5 text-right">{money(rows.filter((r) => r.dueDate < CUTOFF).reduce((x, r) => x + balanceOf(r), 0))}</td>
                          <td className="tnum px-2 py-1.5 text-right">{money(rows.reduce((x, r) => x + lateDue(r), 0))}</td>
                          {showVat && <td className="tnum px-2 py-1.5 text-right">{money(rows.reduce((x, r) => x + vatOf(r), 0))}</td>}
                          <td className="tnum px-2 py-1.5 text-right">{money(breakdown.capital + byKind("interes") + byKind("gps") + byKind("seguro") + byKind("gastos") + byKind("otro"))}</td>
                          <td className="tnum px-2 py-1.5 text-right">{money(breakdown.moratorio)}</td>
                          {showVat && <td className="tnum px-2 py-1.5 text-right">{money(rows.reduce((x, r) => x + val(r.id, "vat"), 0))}</td>}
                          <td className="tnum px-2 py-1.5 text-right">{money(rows.reduce((x, r) => x + balanceOf(r) + lateDue(r) + vatOf(r), 0) - rows.reduce((x, r) => x + val(r.id, "bal") + val(r.id, "late") + val(r.id, "vat"), 0))}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              )}
            </Card>
          </div>

          {/* Lateral: no programados + resumen */}
          <aside className="space-y-3">
            <Card className="p-3">
              <p className="text-[13px] font-semibold text-ink">Conceptos no programados</p>
              <p className="text-[11.5px] text-muted">Catálogo Conceptos de la empresa (Express) · captura el importe cobrado</p>
              {unscheduled.length === 0 && <p className="mt-2 text-[12px] text-muted">La empresa no tiene conceptos activos en el catálogo.</p>}
              <ul className="mt-2 space-y-1">
                {unscheduled.map((u) => {
                  const on = extras.includes(u.id);
                  return (
                    <li key={u.id}>
                      <label title={u.hint || undefined} className={cn("flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors", on ? "border-primary/40 bg-primary-soft" : "border-line hover:bg-canvas")}>
                        <input type="checkbox" checked={on} onChange={() => setExtras((x) => (on ? x.filter((y) => y !== u.id) : [...x, u.id]))} className="h-3.5 w-3.5 accent-[#087F65]" />
                        <span className="flex-1 text-ink">{u.label}</span>
                      </label>
                      {on && (
                        <input aria-label={`Importe de ${u.label}`} inputMode="decimal" placeholder="Importe" value={extraAmt[u.id] ?? ""} onChange={(e) => setExtraAmt((x) => ({ ...x, [u.id]: e.target.value.replace(/[^0-9.]/g, "") }))} className="tnum mt-1 h-7 w-full rounded border border-line px-2 text-right text-[11.5px]" />
                      )}
                      {on && showVat && (
                        <input aria-label={`IVA de ${u.label}`} inputMode="decimal" placeholder="IVA manual (opcional)" value={extraVat[u.id] ?? ""} onChange={(e) => setExtraVat((x) => ({ ...x, [u.id]: e.target.value.replace(/[^0-9.]/g, "") }))} className="tnum mt-1 h-7 w-full rounded border border-line px-2 text-right text-[11.5px]" />
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card className="p-3 2xl:sticky 2xl:top-0">
              <p className="mb-2 text-[13px] font-semibold text-ink">Resumen del cobro</p>
              <dl className="space-y-1 text-[12.5px]">
                {[
                  ["Capital", breakdown.capital],
                  ["Intereses", breakdown.interes],
                  ["Moratorios", breakdown.moratorio],
                  ["Otros conceptos", breakdown.otros],
                  ...(showVat ? ([["Impuestos (IVA)", breakdown.iva]] as [string, number][]) : []),
                ].map(([l, v]) => (
                  <div key={String(l)} className="flex justify-between">
                    <dt className="text-ink-2">{l}</dt>
                    <dd className="tnum font-medium">{money(Number(v))}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-2 rounded-lg bg-petrol-900 px-3 py-2 text-white">
                <p className="text-[11px] text-white/60">Total recibido</p>
                <p className="tnum text-[20px] font-semibold">{money(total)}</p>
              </div>
              {sameDay && (
                <label className="mt-2 flex items-start gap-2 rounded-lg bg-warn-bg px-2.5 py-2 text-[11.5px] text-warn">
                  <input type="checkbox" checked={ackDup} onChange={(e) => setAckDup(e.target.checked)} className="mt-0.5 h-3.5 w-3.5" />
                  Confirmo que no es un doble registro de {sameDay.folio}.
                </label>
              )}
              {problems.length > 0 && revealed && (
                <ul className="mt-2 space-y-0.5 text-[11.5px] text-bad">
                  {problems.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                </ul>
              )}
              <div className="mt-3 grid gap-1.5">
                <Button variant="primary" icon={Wallet} disabled={!canConfirm} onClick={() => setConfirm(true)}>
                  Confirmar cobro
                </Button>
                <Button icon={Save} disabled={!credit} onClick={saveDraft}>
                  Guardar borrador
                </Button>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button size="sm" icon={Receipt} disabled title="Disponible después de confirmar">
                    Ver recibo
                  </Button>
                  <Button size="sm" icon={Printer} disabled title="Disponible después de confirmar">
                    Imprimir
                  </Button>
                </div>
                {credit && (
                  <Link href={`/creditos/${credit.id}?tab=estado-cuenta`} className="text-center text-[12px] font-medium text-primary hover:underline">
                    Volver al estado de cuenta de {credit.key}
                  </Link>
                )}
              </div>
            </Card>
          </aside>
        </div>
      )}

      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title="Confirmar cobro"
        size="sm"
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancelar</Button>
            <Button variant="primary" onClick={submit} disabled={!canConfirm}>
              Confirmar cobro
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-[13px]">
          <div className="rounded-xl bg-canvas p-4 text-center">
            <p className="text-[12px] text-muted">Total recibido</p>
            <p className="tnum font-serif text-[28px] font-semibold">{money(total)}</p>
            <div className="mt-1 flex flex-wrap justify-center gap-1.5">
              {profile && <CompanyBadge id={profile.id} />}
              <Badge tone={effMethod === "efectivo" ? "primary" : "info"}>{effMethod === "efectivo" ? "Efectivo" : "Transferencia"}</Badge>
              {credit && <Badge>{credit.key}</Badge>}
            </div>
          </div>
          <p className="text-ink-2">
            Capital {money(breakdown.capital)} · interés {money(breakdown.interes)} · moratorio {money(breakdown.moratorio)} · otros {money(breakdown.otros)}
            {showVat ? ` · IVA ${money(breakdown.iva)}` : ""}. {effMethod === "efectivo" ? (cashMode === "cuentas" ? "Se asentará en las cuentas internas por concepto (capital → CAP, interés → ORD, moratorio → MOR, GPS, gastos), como en Express; no hay caja física." : "Se agregará una entrada a la caja.") : "Se registrará en la cuenta bancaria seleccionada; no afecta la caja física."}
          </p>
          <Notice tone="warn">El cobro se guardará y afectará saldos. Si hay un error, se corrige con una reversión con motivo.</Notice>
        </div>
      </Modal>
    </div>
  );
}
