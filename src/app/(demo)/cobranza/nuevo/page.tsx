"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Printer, ChevronDown, ChevronUp, ClipboardList, ListChecks, Receipt, Search, Sparkles, Wallet } from "lucide-react";
import { Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, EmptyState, Field, Input, LinkButton, Notice, PageHeader, Segmented, Select, SelectField, StatusBadge } from "@/components/ui";
import { ToneLegend } from "@/features/credits/installments-table";
import { CUTOFF, cn, fdate, money, parseMoney, rateLabel } from "@/lib/format";
import { balanceOf, installmentStatus, lateOf, summarizeCredit } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Channel, ExtraConcept } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

const UNSCHEDULED: ExtraConcept[] = [
  { id: "u1", label: "GPS anual (ejemplo)", cents: 380000 },
  { id: "u2", label: "Seguro (ejemplo)", cents: 125000 },
  { id: "u3", label: "Estacionamiento (ejemplo)", cents: 10000 },
  { id: "u4", label: "Comisión por apertura (informativa)", cents: 130000 },
  { id: "u5", label: "Gastos varios (ejemplo)", cents: 51000 },
  { id: "u6", label: "Intereses prorrateados 16–31 oct (ejemplo)", cents: 74100 },
  { id: "u7", label: "Placas, mantenimiento y limpieza (ejemplo)", cents: 138700 },
  { id: "u8", label: "Comisión del vendedor (informativa)", cents: 500000 },
];
const BANKS = ["Banco Demo Uno", "Banco Demo Dos", "Banco Demo Tres"];

export default function NuevoCobroPage() {
  const { state, actions } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useQueryState({ credito: "" });
  const credit = state.credits.find((c) => c.id === q.credito);
  const sum = useMemo(() => (credit ? summarizeCredit(credit, state.installments) : null), [credit, state.installments]);

  const [revealed, setRevealed] = useState(false);
  const [alloc, setAlloc] = useState<Record<string, { bal: string; late: string }>>({});
  const [extras, setExtras] = useState<string[]>([]);
  const [custom, setCustom] = useState<ExtraConcept[]>([]);
  const [newConcept, setNewConcept] = useState({ label: "", amount: "" });
  const allConcepts = [...UNSCHEDULED, ...custom];
  const [method, setMethod] = useState<Channel | null>(null);
  const [bank, setBank] = useState(BANKS[0]);
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(CUTOFF);
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const effMethod: Channel = method ?? credit?.channel ?? "efectivo";
  const rows = useMemo(() => (sum ? sum.rows.filter((r) => balanceOf(r) + lateOf(r) > 0) : []), [sum]);
  const provisional = `CB-D${1000 + state.seq.collection + 1}`;

  const val = (id: string, k: "bal" | "late") => parseMoney(alloc[id]?.[k] ?? "");
  const errors = rows.filter((r) => val(r.id, "bal") > balanceOf(r) || val(r.id, "late") > lateOf(r)).map((r) => r.id);
  const toBalance = rows.reduce((x, r) => x + val(r.id, "bal"), 0);
  const toLate = rows.reduce((x, r) => x + val(r.id, "late"), 0);
  const extrasTotal = allConcepts.filter((u) => extras.includes(u.id)).reduce((x, u) => x + u.cents, 0);
  const total = toBalance + toLate + extrasTotal;
  const canConfirm = !!credit && total > 0 && errors.length === 0 && (effMethod === "efectivo" || reference.trim().length > 2) && !done;

  const reset = () => {
    setRevealed(false);
    setAlloc({});
    setExtras([]);
    setMethod(null);
    setReference("");
    setNotes("");
    setDone(null);
  };

  const loadExample = () => {
    if (!sum) return;
    const next: Record<string, { bal: string; late: string }> = {};
    const capV = sum.rows.find((r) => r.kind === "capital" && installmentStatus(r) === "Vencida");
    const intV = sum.rows.find((r) => r.kind === "interes" && installmentStatus(r) === "Vencida");
    if (capV) next[capV.id] = { bal: "2000.00", late: "100.00" };
    if (intV) next[intV.id] = { bal: "1000.00", late: "" };
    setAlloc(next);
    setRevealed(true);
  };

  const submit = () => {
    if (!credit || busy || done) return;
    setBusy(true);
    const id = actions.registerCollection({
      creditId: credit.id,
      paidAt,
      method: effMethod,
      bank: effMethod === "transferencia" ? bank : undefined,
      reference: effMethod === "transferencia" ? reference : undefined,
      allocations: rows.map((r) => ({ installmentId: r.id, concept: r.concept, dueDate: r.dueDate, toBalanceCents: val(r.id, "bal"), toLateFeeCents: val(r.id, "late") })),
      extras: allConcepts.filter((u) => extras.includes(u.id)),
      notes,
    });
    setDone(id);
    setConfirm(false);
    setBusy(false);
    toast({ title: "Cobro simulado registrado", body: effMethod === "efectivo" ? "Se agregó una entrada a la caja de demostración." : "Transferencia: la caja física no cambia." });
  };

  const setCell = (id: string, k: "bal" | "late", v: string) => setAlloc((a) => ({ ...a, [id]: { bal: a[id]?.bal ?? "", late: a[id]?.late ?? "", [k]: v.replace(/[^0-9.]/g, "") } }));

  return (
    <div className="anim-fade">
      <PageHeader title="Registrar cobro" subtitle="Captura de pago con distribución manual a saldos y moratorios · simulación local" actions={<LinkButton href="/cobranza">Volver a cobranza</LinkButton>} />

      {done ? (
        <Card className="mx-auto max-w-xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-ok-bg text-ok">
            <CheckCircle2 size={28} />
          </div>
          <h2 className="mt-4 font-serif text-[24px] font-semibold">Simulación completada</h2>
          <p className="mt-1 text-[14px] text-ink-2">
            Cobro <b>{state.collections.find((c) => c.id === done)?.folio}</b> por <b>{money(total)}</b> en {effMethod === "efectivo" ? "efectivo" : "transferencia"} aplicado a {credit?.key}.
          </p>
          <p className="mt-2 text-[12.5px] text-muted">{effMethod === "efectivo" ? "La caja de demostración registró la entrada." : "Las transferencias no afectan la caja física."} No se realizó ninguna operación real.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <LinkButton href={`/cobranza/${done}`} variant="primary" icon={Receipt}>
              Ver recibo
            </LinkButton>
            <LinkButton href={`/documentos/recibo-cobro--${done}`} icon={Printer}>
              Láser (imprimir recibo)
            </LinkButton>
            <LinkButton href={`/creditos/${credit?.id}?tab=estado-cuenta`}>Ver estado de cuenta</LinkButton>
            {effMethod === "efectivo" && <LinkButton href="/caja">Ver caja</LinkButton>}
            <Button onClick={() => router.push("/cobranza")}>Volver a cobranza</Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-4">
            {/* Cabecera de captura */}
            <Card className="p-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Field label="Folio (provisional)">
                  <Input value={provisional} readOnly disabled className="font-semibold" />
                </Field>
                <Field label="Fecha de registro">
                  <Input value={fdate(CUTOFF)} readOnly disabled />
                </Field>
                <Field label="Fecha de pago" htmlFor="fp">
                  <Input id="fp" type="date" value={paidAt} max={CUTOFF} onChange={(e) => setPaidAt(e.target.value || CUTOFF)} />
                </Field>
                <Field label="Estatus">
                  <div className="flex h-10 items-center">
                    <StatusBadge status="Borrador" />
                  </div>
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
                <Field label="Clave">
                  <Input value={credit?.key ?? "—"} readOnly disabled />
                </Field>
                <Field label="Contexto">
                  <div className="flex h-10 items-center">{credit ? <ChannelBadge channel={credit.channel} /> : "—"}</div>
                </Field>
                <Field label="Monto del crédito">
                  <Input value={credit ? money(credit.principalCents) : "—"} readOnly disabled className="tnum" />
                </Field>
                <Field label="Plazo">
                  <Input value={credit ? `${credit.term} meses` : "—"} readOnly disabled />
                </Field>
                <Field label="Tasa de interés">
                  <Input value={credit ? rateLabel(credit.rate) : "—"} readOnly disabled />
                </Field>
                <Field label="Saldo vencido · moratorios">
                  <Input value={sum ? `${money(sum.overdue)} · ${money(sum.lateFee)}` : "—"} readOnly disabled className={sum?.overdue ? "tnum !text-bad" : "tnum"} />
                </Field>
              </div>
              {credit && (
                <div className="mt-3">
                  <button type="button" onClick={() => setShowNotes((s) => !s)} aria-expanded={showNotes} className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink-2 hover:text-ink">
                    {showNotes ? <ChevronUp size={14} /> : <ChevronDown size={14} />} Observaciones generales y para cobranza
                  </button>
                  {showNotes && (
                    <div className="mt-2 grid gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-line bg-canvas px-3 py-2 text-[12.5px]">
                        <p className="font-semibold text-ink-2">Generales</p>
                        <p className="mt-0.5">{credit.notesGeneral.text}</p>
                      </div>
                      <div className="rounded-lg border border-[#f0dfb4] bg-[#fffbf0] px-3 py-2 text-[12.5px]">
                        <p className="font-semibold text-warn">Para cobranza</p>
                        <p className="mt-0.5">{credit.notesCollection.text}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Saldos pendientes */}
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks size={17} className="text-primary" aria-hidden />
                  <h2 className="text-[15px] font-semibold">Saldos pendientes</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {credit?.id === "cr01" && (
                    <Button size="sm" icon={Sparkles} onClick={loadExample}>
                      Cargar ejemplo de la guía ($3,100)
                    </Button>
                  )}
                  <Button size="sm" icon={Printer} disabled title="Disponible después de confirmar el cobro">
                    Láser
                  </Button>
                  <Button size="sm" variant="primary" icon={Search} disabled={!credit} onClick={() => setRevealed(true)}>
                    Consultar saldos pendientes
                  </Button>
                </div>
              </div>
              {!credit ? (
                <EmptyState icon={ClipboardList} title="Selecciona un crédito" description="El selector carga el crédito de ejemplo y sus saldos." />
              ) : !revealed ? (
                <EmptyState icon={Search} title="Saldos listos para consultar" description={`${rows.length} conceptos con saldo en ${credit.key}. Presiona “Consultar saldos pendientes”.`} />
              ) : rows.length === 0 ? (
                <EmptyState title="Sin saldos pendientes" description="Este crédito no tiene conceptos por cobrar." />
              ) : (
                <>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <ToneLegend />
                    <span className="text-[11.5px] text-muted">El operador distribuye el importe manualmente; la demo no impone prioridad de aplicación.</span>
                  </div>
                  <div className="max-h-[440px] overflow-auto rounded-lg border border-line">
                    <table className="w-full text-[12.5px]">
                      <caption className="sr-only">Saldos pendientes y distribución del pago</caption>
                      <thead className="sticky top-0 z-10 bg-[#f6f8f9] text-[11.5px] text-ink-2">
                        <tr>
                          {[
                            ["Venc.", "Vencimiento"],
                            ["Concepto", "Concepto"],
                            ["Importe", "Importe original"],
                            ["Sdo. último", "Saldo último"],
                            ["Sdo. venc.", "Saldo vencido"],
                            ["Morat.", "Moratorios"],
                            ["Pago saldo", "Pago a saldo"],
                            ["Pago morat.", "Pago a moratorio"],
                            ["Pago total", "Pago total"],
                            ["Saldo nvo.", "Saldo nuevo"],
                            ["Saldo morat.", "Saldo moratorio"],
                          ].map(([h, t], i) => (
                            <th key={h} scope="col" title={t} className={cn("whitespace-nowrap border-b border-line px-2.5 py-2 font-semibold", i < 2 ? "sticky bg-[#f6f8f9] text-left" : "text-right", i === 0 && "left-0", i === 1 && "left-[88px]")}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const st = installmentStatus(r);
                          const tone = st === "Vencida" ? "text-bad" : st === "Programada" ? "text-future" : "font-semibold text-ink";
                          const bg = st === "Vencida" ? "bg-[#fdf1f0]" : "bg-white";
                          const b = val(r.id, "bal");
                          const l = val(r.id, "late");
                          const err = errors.includes(r.id);
                          return (
                            <tr key={r.id} className={cn("border-b border-line-soft last:border-0", bg, tone)}>
                              <td className={cn("sticky left-0 w-[88px] whitespace-nowrap px-2.5 py-1.5", bg)}>{fdate(r.dueDate)}</td>
                              <td className={cn("sticky left-[88px] whitespace-nowrap px-2.5 py-1.5", bg)}>{r.concept}</td>
                              <td className="tnum px-2.5 py-1.5 text-right">{money(r.originalCents)}</td>
                              <td className="tnum px-2.5 py-1.5 text-right">{money(balanceOf(r))}</td>
                              <td className="tnum px-2.5 py-1.5 text-right">{r.dueDate < CUTOFF ? money(balanceOf(r)) : ""}</td>
                              <td className="tnum px-2.5 py-1.5 text-right">{lateOf(r) ? money(lateOf(r)) : ""}</td>
                              <td className="px-1.5 py-1">
                                <input aria-label={`Pago a saldo ${r.concept}`} inputMode="decimal" value={alloc[r.id]?.bal ?? ""} onChange={(e) => setCell(r.id, "bal", e.target.value)} placeholder="0.00" className={cn("tnum h-8 w-[100px] rounded-md border bg-white px-2 text-right text-[12.5px] text-ink focus:outline-none focus:ring-2", err && b > balanceOf(r) ? "border-bad focus:ring-bad/20" : "border-line focus:border-primary focus:ring-primary/15")} />
                              </td>
                              <td className="px-1.5 py-1">
                                <input aria-label={`Pago a moratorio ${r.concept}`} inputMode="decimal" disabled={!lateOf(r)} value={alloc[r.id]?.late ?? ""} onChange={(e) => setCell(r.id, "late", e.target.value)} placeholder={lateOf(r) ? "0.00" : "—"} className={cn("tnum h-8 w-[90px] rounded-md border bg-white px-2 text-right text-[12.5px] text-ink focus:outline-none focus:ring-2 disabled:bg-canvas", err && l > lateOf(r) ? "border-bad focus:ring-bad/20" : "border-line focus:border-primary focus:ring-primary/15")} />
                              </td>
                              <td className="tnum px-2.5 py-1.5 text-right">{b + l ? money(b + l) : ""}</td>
                              <td className="tnum px-2.5 py-1.5 text-right">{money(Math.max(0, balanceOf(r) - b))}</td>
                              <td className="tnum px-2.5 py-1.5 text-right">{lateOf(r) ? money(Math.max(0, lateOf(r) - l)) : ""}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="sticky bottom-0 bg-[#eef3f2] font-semibold">
                        <tr>
                          <td className="sticky left-0 bg-[#eef3f2] px-2.5 py-2" colSpan={2}>
                            Total
                          </td>
                          <td className="tnum px-2.5 py-2 text-right">{money(rows.reduce((x, r) => x + r.originalCents, 0))}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(rows.reduce((x, r) => x + balanceOf(r), 0))}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(rows.filter((r) => r.dueDate < CUTOFF).reduce((x, r) => x + balanceOf(r), 0))}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(rows.reduce((x, r) => x + lateOf(r), 0))}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(toBalance)}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(toLate)}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(toBalance + toLate)}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(rows.reduce((x, r) => x + balanceOf(r), 0) - toBalance)}</td>
                          <td className="tnum px-2.5 py-2 text-right">{money(rows.reduce((x, r) => x + lateOf(r), 0) - toLate)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                  {errors.length > 0 && (
                    <Notice tone="bad" icon={AlertTriangle} className="mt-3">
                      Hay importes que exceden el saldo simulado del concepto. Corrige los campos marcados en rojo.
                    </Notice>
                  )}
                </>
              )}
            </Card>

            {/* Pie de pago */}
            <Card className="z-10 p-4 lg:sticky lg:bottom-0 lg:shadow-[0_-8px_24px_rgba(7,26,34,0.06)]">
              <div className="grid gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))_auto] lg:grid-cols-[repeat(3,minmax(0,140px))_minmax(0,1fr)_auto]">
                <div className="rounded-lg bg-petrol-900 px-3 py-2 text-white">
                  <p className="text-[11.5px] text-white/60">Pago total</p>
                  <p className="tnum text-[18px] font-semibold">{money(total)}</p>
                </div>
                <div className="rounded-lg border border-line px-3 py-2">
                  <p className="text-[11.5px] text-muted">Pago a saldo</p>
                  <p className="tnum text-[15px] font-semibold">{money(toBalance)}</p>
                </div>
                <div className="rounded-lg border border-line px-3 py-2">
                  <p className="text-[11.5px] text-muted">Pago a moratorio</p>
                  <p className="tnum text-[15px] font-semibold">{money(toLate)}</p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="Forma de pago">
                    <Segmented size="sm" label="Forma de pago" value={effMethod} onChange={(v) => setMethod(v)} options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
                  </Field>
                  {effMethod === "transferencia" && (
                    <>
                      <Field label="Banco" htmlFor="bk">
                        <Select id="bk" className="h-9 w-[150px]" value={bank} onChange={(e) => setBank(e.target.value)}>
                          {BANKS.map((b) => (
                            <option key={b}>{b}</option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Referencia" htmlFor="rf">
                        <Input id="rf" className="h-9 w-[140px]" placeholder="REF-D00000" value={reference} onChange={(e) => setReference(e.target.value)} />
                      </Field>
                    </>
                  )}
                  <Field label="Observaciones" htmlFor="ob" className="min-w-[160px] flex-1">
                    <Input id="ob" className="h-9" value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </Field>
                </div>
                <div className="flex items-end">
                  <Button variant="primary" icon={Wallet} disabled={!canConfirm} onClick={() => setConfirm(true)}>
                    Confirmar cobro simulado
                  </Button>
                </div>
              </div>
              {effMethod === "transferencia" && reference.trim().length <= 2 && total > 0 && <p className="mt-2 text-[12px] text-warn">Captura una referencia ficticia para transferencias.</p>}
            </Card>
          </div>

          {/* Conceptos no programados */}
          <aside>
            <Card className="p-4 2xl:sticky 2xl:top-0">
              <p className="text-[14px] font-semibold text-ink">Conceptos no programados</p>
              <p className="mt-0.5 text-[12px] text-muted">Selección opcional · conceptos demo</p>
              <ul className="mt-3 space-y-1.5">
                {allConcepts.map((u) => {
                  const on = extras.includes(u.id);
                  return (
                    <li key={u.id}>
                      <label className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-[12.5px] transition-colors", on ? "border-primary/40 bg-primary-soft" : "border-line hover:bg-canvas")}>
                        <input type="checkbox" checked={on} onChange={() => setExtras((x) => (on ? x.filter((y) => y !== u.id) : [...x, u.id]))} className="h-4 w-4 accent-[#087F65]" />
                        <span className="flex-1 text-ink">{u.label}</span>
                        <span className="tnum font-medium">{money(u.cents)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex gap-1.5">
                <label className="sr-only" htmlFor="nc-label">Nuevo concepto</label>
                <input id="nc-label" placeholder="Otro concepto…" value={newConcept.label} onChange={(e) => setNewConcept({ ...newConcept, label: e.target.value })} className="h-8 min-w-0 flex-1 rounded-md border border-line px-2 text-[12.5px] focus:border-primary focus:outline-none" />
                <label className="sr-only" htmlFor="nc-amt">Importe</label>
                <input id="nc-amt" inputMode="decimal" placeholder="0.00" value={newConcept.amount} onChange={(e) => setNewConcept({ ...newConcept, amount: e.target.value.replace(/[^0-9.]/g, "") })} className="tnum h-8 w-[80px] rounded-md border border-line px-2 text-right text-[12.5px] focus:border-primary focus:outline-none" />
                <Button
                  size="sm"
                  disabled={!newConcept.label.trim() || parseMoney(newConcept.amount) <= 0}
                  onClick={() => {
                    const id = `c${custom.length + 1}`;
                    setCustom((c) => [...c, { id, label: `${newConcept.label.trim()} (demo)`, cents: parseMoney(newConcept.amount) }]);
                    setExtras((x) => [...x, id]);
                    setNewConcept({ label: "", amount: "" });
                  }}
                >
                  Agregar
                </Button>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[13px]">
                <span className="text-ink-2">Total seleccionado</span>
                <span className="tnum font-semibold">{money(extrasTotal)}</span>
              </div>
              <Notice className="mt-3">Comisiones (apertura, vendedor) son informativas; no se calculan comisiones nuevas. El prorrateo mostrado es un ejemplo, la regla real se validará.</Notice>
              {credit && (
                <Link href={`/creditos/${credit.id}`} className="mt-3 block text-[12.5px] font-medium text-primary hover:underline">
                  Abrir expediente de {credit.key}
                </Link>
              )}
            </Card>
          </aside>
        </div>
      )}

      <Modal
        open={confirm}
        onOpenChange={(o) => !busy && setConfirm(o)}
        title="Confirmar cobro simulado"
        size="sm"
        footer={
          <>
            <Button onClick={() => setConfirm(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button variant="primary" onClick={submit} disabled={busy}>
              Confirmar simulación
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-[13.5px]">
          <div className="rounded-xl bg-canvas p-4 text-center">
            <p className="text-[12px] text-muted">Monto</p>
            <p className="tnum font-serif text-[28px] font-semibold">{money(total)}</p>
            <div className="mt-1 flex justify-center gap-2">
              <ChannelBadge channel={effMethod} />
              {credit && <Badge>{credit.key}</Badge>}
            </div>
          </div>
          <p className="text-ink-2">
            Pago a saldo {money(toBalance)} · moratorio {money(toLate)}
            {extrasTotal ? ` · conceptos ${money(extrasTotal)}` : ""}. {effMethod === "efectivo" ? "Se agregará una entrada a la caja demo." : "No afecta la caja física."}
          </p>
          <Notice tone="warn">No se realizará ninguna operación real.</Notice>
        </div>
      </Modal>
    </div>
  );
}
