"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, Save, Trash2 } from "lucide-react";
import { ConfirmDialog, useToast } from "@/components/overlay";
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Segmented, Select, SelectField, TextArea, TextField } from "@/components/ui";
import { InstallmentsTable } from "@/features/credits/installments-table";
import { addMonths, centsToInput, CUTOFF, cn, fdate, money, parseMoney } from "@/lib/format";
import { buildSchedule, MODE_LABEL } from "@/lib/schedule";
import { useDemo } from "@/lib/store";
import { cashModeOf } from "@/lib/config";
import { useQueryState } from "@/lib/use-query-state";
import type { Channel, ExtraConcept, GuaranteeType, PlanMode } from "@/lib/types";

const STEPS = ["Cliente y operación", "Condiciones", "Aval, garantías y conceptos", "Cuotas y revisión"];
const DRAFT_KEY = "apsara-credit-draft";

interface Draft {
  clientMode: "existente" | "nuevo";
  clientId: string;
  newName: string;
  newType: "Persona física" | "Persona moral";
  newPhone: string;
  channel: Channel;
  mode: PlanMode;
  capitalAtMaturity?: boolean;
  /** Pago fijo mensual contractual (sólo pagos fijos). Vacío = se calcula con la fórmula de anualidad. */
  fixedPayment?: string;
  creditType: string;
  amount: string;
  start: string;
  term: string;
  frequency: string;
  rate: string;
  ratePeriod: "mensual" | "anual";
  lateRate: string;
  renewal: string;
  hasGuarantor: boolean;
  guarantorName: string;
  guarantorPhone: string;
  guarantees: { type: GuaranteeType; description: string; value: string; ref: string }[];
  gps: string;
  /** Clave del expediente en Express (Clientes.Clave), capturada a mano como en Access. */
  legacyKey: string;
  extras: ExtraConcept[];
  promoterId: string;
  notes: string;
  cashOut: boolean;
  disbursementAccountId: string;
}

const EMPTY: Draft = {
  clientMode: "existente",
  clientId: "",
  newName: "",
  newType: "Persona física",
  newPhone: "",
  channel: "efectivo",
  mode: "saldos_insolutos",
  creditType: "Crédito a medida",
  amount: "",
  start: CUTOFF,
  term: "",
  frequency: "Mensual",
  rate: "",
  ratePeriod: "mensual",
  lateRate: "",
  renewal: "",
  hasGuarantor: true,
  guarantorName: "",
  guarantorPhone: "",
  // Sin importes de ejemplo: antes se precargaban un vehículo de $150,000 y un GPS de $3,800 que podían guardarse como reales.
  guarantees: [],
  gps: "",
  legacyKey: "",
  extras: [],
  promoterId: "",
  notes: "",
  cashOut: true,
  disbursementAccountId: "",
};

export default function NuevoCreditoPage() {
  const { state, actions, company } = useDemo();
  const companyId = company?.id ?? "apsara";
  const cashMode = cashModeOf(company);
  const cashAllowed = cashMode !== "ninguno";
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(EMPTY);
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [qp] = useQueryState({ cliente: "" });
  useEffect(() => {
    if (qp.cliente && state.clients.some((c) => c.id === qp.cliente)) setD((x) => ({ ...x, clientMode: "existente", clientId: qp.cliente }));
  }, [qp.cliente, state.clients]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      const base = { ...EMPTY, channel: (company?.defaultPaymentMethod ?? "efectivo") as Channel };
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Draft> & { companyId?: string };
        // Un borrador de otra empresa no se carga: evita mezclar clientes entre empresas.
        setD(parsed.companyId === company?.id ? { ...base, ...parsed } : base);
      } else setD(base);
    } catch {}
  }, [company?.id, company?.defaultPaymentMethod]);

  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const principal = parseMoney(d.amount);
  const term = Math.max(1, Math.min(120, Number(d.term) || 0));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (step === 0) {
      if (d.clientMode === "existente" && !d.clientId) e.clientId = "Selecciona un cliente.";
      if (d.clientMode === "nuevo" && d.newName.trim().length < 3) e.newName = "Requerido.";
    }
    if (step === 1) {
      if (principal <= 0) e.amount = "El monto debe ser mayor a cero.";
      if (!Number(d.term) || Number(d.term) < 1) e.term = "Plazo inválido.";
      if (!(Number(d.rate) >= 0)) e.rate = "Tasa inválida.";
    }
    if (step === 2 && d.hasGuarantor && d.guarantorName.trim().length < 3) e.guarantorName = "Captura el nombre del aval o desactiva la opción.";
    return e;
  }, [step, d, principal]);

  const preview = useMemo(
    () => buildSchedule({ creditId: "nuevo", companyId, mode: d.mode, principalCents: principal, term, rate: { value: Number(d.rate) || 0, period: d.ratePeriod }, startDate: d.start, gps: parseMoney(d.gps) ? { label: "GPS", cents: parseMoney(d.gps) } : undefined, capitalAtMaturity: !!d.capitalAtMaturity && d.mode !== "pago_fijo", fixedPaymentCents: d.mode === "pago_fijo" && parseMoney(d.fixedPayment ?? "") > 0 ? parseMoney(d.fixedPayment ?? "") : undefined }),
    [companyId, d.mode, principal, term, d.rate, d.ratePeriod, d.start, d.gps, d.capitalAtMaturity, d.fixedPayment],
  );

  const next = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    setTried(false);
    setStep((s) => Math.min(3, s + 1));
  };

  const saveDraft = () => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...d, companyId }));
    } catch {}
    toast({ title: "Borrador guardado", body: "Se guardó localmente en el sistema.", tone: "info" });
  };

  const finish = () => {
    if (saving) return;
    setSaving(true);
    let clientId = d.clientId;
    if (d.clientMode === "nuevo") {
      clientId = actions.addClient({
        name: d.newName.trim(),
        personType: d.newType,
        rfc: "XAXX******",
        curp: d.newType === "Persona física" ? "XEXX******" : "No aplica",
        contact: { home: "", work: "", mobile: d.newPhone || "33 **** 0000", whatsapp: d.newPhone || "", email: "cliente.nuevo@example.com" },
        address: { street: "Por capturar", colony: "—", municipality: "—", state: "Jalisco", zip: "—" },
        notes: "Alta rápida desde nuevo crédito.",
      });
    }
    const id = actions.addCredit({
      credit: {
        clientId,
        channel: d.channel,
        disbursementAccountId: d.channel === "transferencia" && d.disbursementAccountId ? d.disbursementAccountId : undefined,
        mode: d.mode,
        capitalAtMaturity: !!d.capitalAtMaturity && d.mode !== "pago_fijo" ? true : undefined,
        fixedPaymentCents: d.mode === "pago_fijo" && parseMoney(d.fixedPayment ?? "") > 0 ? parseMoney(d.fixedPayment ?? "") : undefined,
        creditType: d.creditType,
        startDate: d.start,
        renewalDate: d.renewal || undefined,
        principalCents: principal,
        term,
        termUnit: "meses",
        rate: { value: Number(d.rate) || 0, period: d.ratePeriod },
        lateRate: { value: Number(d.lateRate) || 0, period: "mensual" },
        commissionPct: d.promoterId ? state.promoters.find((p) => p.id === d.promoterId)?.commissionPct : undefined,
        promoterIds: d.promoterId ? [d.promoterId] : [],
        notes: d.notes,
      },
      guarantor: d.hasGuarantor
        ? { name: d.guarantorName, rfc: "", curp: "", contact: { home: "", work: "", mobile: d.guarantorPhone, whatsapp: "", email: "" }, address: { street: "", colony: "", municipality: "", state: "", zip: "" } }
        : undefined,
      guarantees: d.guarantees
        .filter((g) => g.description.trim())
        .map((g) => ({ type: g.type, description: g.description, identifier: "", valueCents: parseMoney(g.value), appraisalDate: CUTOFF, documentRef: g.ref, status: "En revisión" as const, risk: "Medio" as const, notes: "Alta desde el registro de crédito." })),
      extras: d.extras,
      gpsCents: parseMoney(d.gps) || undefined,
      cashDisbursement: d.channel === "efectivo" && d.cashOut && cashAllowed,
      legacyKey: d.legacyKey.trim() || undefined,
    });
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    toast({ title: "Crédito registrado", body: id ? "El calendario quedó pendiente de validar." : "No se registró: revisa la clave del expediente." });
    if (id) router.push(`/creditos/${id}`);
  };

  const err = (k: string) => (tried ? errors[k] : undefined);
  const clientLabel = d.clientMode === "nuevo" ? d.newName || "Cliente nuevo" : state.clients.find((c) => c.id === d.clientId)?.name ?? "—";

  return (
    <div className="anim-fade">
      <PageHeader title="Nuevo crédito" subtitle="Alta guiada en cuatro pasos." actions={<Button icon={Save} onClick={saveDraft}>Guardar borrador</Button>} />

      <Card className="mb-4 px-5 py-4">
        <ol className="flex flex-wrap items-center gap-2" aria-label="Pasos">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <button type="button" onClick={() => i < step && setStep(i)} disabled={i > step} aria-current={i === step ? "step" : undefined} className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5", i < step && "hover:bg-canvas")}>
                <span className={cn("flex h-7 w-7 items-center justify-center rounded-full text-[12.5px] font-semibold", i < step ? "bg-primary text-white" : i === step ? "bg-petrol-900 text-white" : "bg-canvas text-muted")}>{i < step ? <Check size={14} /> : i + 1}</span>
                <span className={cn("text-[13px] font-medium", i === step ? "text-ink" : "text-ink-2")}>{s}</span>
              </button>
              {i < STEPS.length - 1 && <span className="hidden h-px w-10 bg-line sm:block" aria-hidden />}
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5">
          {step === 0 && (
            <div className="space-y-5">
              <h2 className="text-[16px] font-semibold">Cliente y operación</h2>
              <Segmented label="Cliente" value={d.clientMode} onChange={(v) => set({ clientMode: v })} options={[{ value: "existente", label: "Cliente existente" }, { value: "nuevo", label: "Alta rápida" }]} />
              {d.clientMode === "existente" ? (
                <SelectField label="Cliente" required value={d.clientId} onChange={(e) => set({ clientId: e.target.value })} hint={err("clientId") ? undefined : "Un cliente puede tener varios créditos."}>
                  <option value="">Selecciona…</option>
                  {state.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.key} · {c.name}
                    </option>
                  ))}
                </SelectField>
              ) : (
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label="Nombre" required value={d.newName} onChange={(e) => set({ newName: e.target.value })} error={err("newName")} className="sm:col-span-2" />
                  <SelectField label="Tipo de persona" value={d.newType} onChange={(e) => set({ newType: e.target.value as Draft["newType"] })}>
                    <option>Persona física</option>
                    <option>Persona moral</option>
                  </SelectField>
                  <TextField label="Celular (enmascarado)" placeholder="33 **** 0000" value={d.newPhone} onChange={(e) => set({ newPhone: e.target.value })} />
                </div>
              )}
              {err("clientId") && <p className="text-[12px] text-bad">{err("clientId")}</p>}
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Forma de pago del desembolso">
                  <Segmented label="Forma de pago" value={d.channel} onChange={(v) => set({ channel: v })} options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
                </Field>
                {d.channel === "transferencia" && (
                  <SelectField label="Cuenta de desembolso" value={d.disbursementAccountId} onChange={(e) => set({ disbursementAccountId: e.target.value })}>
                    <option value="">Sin cuenta asignada</option>
                    {state.accounts
                      .filter((a) => a.companyId === company?.id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.alias} · {a.masked}
                        </option>
                      ))}
                  </SelectField>
                )}
                {d.channel === "efectivo" && cashAllowed && (
                  <label className="flex items-center gap-2 self-end pb-2 text-[13px] text-ink-2 sm:col-span-3">
                    <input type="checkbox" checked={d.cashOut} onChange={(e) => set({ cashOut: e.target.checked })} className="h-4 w-4 accent-[#087F65]" />
                    Registrar el desembolso como salida de caja (crédito otorgado en efectivo)
                  </label>
                )}
                <SelectField label="Plan / modalidad" value={d.mode} onChange={(e) => set({ mode: e.target.value as PlanMode })}>
                  {Object.entries(MODE_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </SelectField>
                {d.mode === "pago_fijo" && (
                  <TextField label="Pago fijo mensual (contrato)" inputMode="decimal" placeholder="Opcional" value={d.fixedPayment ?? ""} onChange={(e) => set({ fixedPayment: e.target.value.replace(/[^0-9.]/g, "") })} hint="Con el pago fijo del contrato el plazo se calcula como en Access (NumPagos). Vacío: anualidad con el plazo capturado." />
                )}
                {d.mode !== "pago_fijo" && (
                  <label className="flex items-center gap-2 self-end pb-2 text-[13px] text-ink-2">
                    <input type="checkbox" checked={!!d.capitalAtMaturity} onChange={(e) => set({ capitalAtMaturity: e.target.checked })} />
                    Capital al vencimiento (un solo pago de capital al final, como CAPITAL con NumPagos = 1 en Express)
                  </label>
                )}
                <TextField label="Clave del expediente (Express)" placeholder="Ej. P0138 · PREF0058 (opcional)" value={d.legacyKey ?? ""} onChange={(e) => set({ legacyKey: e.target.value.toUpperCase() })} error={d.legacyKey && state.credits.some((c) => c.key.toUpperCase() === d.legacyKey.trim().toUpperCase()) ? "Esa clave ya existe en la empresa." : undefined} hint="Si se deja vacía, el sistema asigna la siguiente clave con la nomenclatura de Access de la empresa (mismo prefijo y ceros a la izquierda)." />
                <SelectField label="Tipo de crédito" value={d.creditType} onChange={(e) => set({ creditType: e.target.value })}>
                  <option>Crédito a medida</option>
                  <option>Crédito simple</option>
                </SelectField>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-[16px] font-semibold">Condiciones</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Monto" required inputMode="decimal" className="[&_input]:tnum [&_input]:text-right" value={d.amount} onChange={(e) => set({ amount: e.target.value })} error={err("amount")} hint={money(principal)} />
                <TextField label="Fecha de otorgamiento" type="date" value={d.start} onChange={(e) => set({ start: e.target.value || d.start })} />
                <TextField label="Plazo (meses)" required type="number" min={1} max={120} value={d.term} onChange={(e) => set({ term: e.target.value })} error={err("term")} />
                <SelectField label="Frecuencia" value={d.frequency} onChange={(e) => set({ frequency: e.target.value })}>
                  <option>Mensual</option>
                </SelectField>
                <TextField label="Tasa de interés (%)" required inputMode="decimal" value={d.rate} onChange={(e) => set({ rate: e.target.value })} error={err("rate")} />
                <SelectField label="Periodicidad de la tasa" value={d.ratePeriod} onChange={(e) => set({ ratePeriod: e.target.value as "mensual" | "anual" })}>
                  <option value="mensual">Mensual</option>
                  <option value="anual">Anual</option>
                </SelectField>
                <TextField label="Tasa moratoria mensual (%)" inputMode="decimal" value={d.lateRate} onChange={(e) => set({ lateRate: e.target.value })} />
                <TextField label="Renovación (opcional)" type="date" value={d.renewal} onChange={(e) => set({ renewal: e.target.value })} />
                <TextField label="Fecha final" value={fdate(addMonths(d.start, term))} disabled readOnly />
              </div>
              <Notice>Las tasas conservan su periodicidad explícita; el sistema no anualiza ni infiere reglas.</Notice>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-semibold">Aval</h2>
                  <label className="flex items-center gap-2 text-[13px] text-ink-2">
                    <input type="checkbox" checked={d.hasGuarantor} onChange={(e) => set({ hasGuarantor: e.target.checked })} className="h-4 w-4 accent-[#087F65]" /> Registrar aval
                  </label>
                </div>
                {d.hasGuarantor && (
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <TextField label="Nombre del aval" required value={d.guarantorName} onChange={(e) => set({ guarantorName: e.target.value })} error={err("guarantorName")} />
                    <TextField label="Celular (enmascarado)" placeholder="33 **** 0000" value={d.guarantorPhone} onChange={(e) => set({ guarantorPhone: e.target.value })} />
                  </div>
                )}
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-semibold">Garantías</h2>
                  <Button size="sm" variant="ghost" icon={Plus} onClick={() => set({ guarantees: [...d.guarantees, { type: "Otro", description: "", value: "", ref: "" }] })}>
                    Añadir garantía
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {d.guarantees.map((g, i) => (
                    <div key={i} className="grid items-end gap-2 rounded-lg border border-line p-3 sm:grid-cols-[130px_1fr_140px_120px_36px]">
                      <Field label="Tipo" htmlFor={`gt${i}`}>
                        <Select id={`gt${i}`} value={g.type} onChange={(e) => set({ guarantees: d.guarantees.map((x, j) => (j === i ? { ...x, type: e.target.value as GuaranteeType } : x)) })}>
                          <option>Vehículo</option>
                          <option>Inmueble</option>
                          <option>Otro</option>
                        </Select>
                      </Field>
                      <Field label="Descripción" htmlFor={`gd${i}`}>
                        <Input id={`gd${i}`} value={g.description} onChange={(e) => set({ guarantees: d.guarantees.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)) })} />
                      </Field>
                      <Field label="Valor" htmlFor={`gv${i}`}>
                        <Input id={`gv${i}`} inputMode="decimal" className="tnum text-right" value={g.value} onChange={(e) => set({ guarantees: d.guarantees.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                      </Field>
                      <Field label="Documento" htmlFor={`gr${i}`}>
                        <Input id={`gr${i}`} value={g.ref} onChange={(e) => set({ guarantees: d.guarantees.map((x, j) => (j === i ? { ...x, ref: e.target.value } : x)) })} />
                      </Field>
                      <button type="button" aria-label="Quitar garantía" onClick={() => set({ guarantees: d.guarantees.filter((_, j) => j !== i) })} className="mb-1 flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-bad-bg hover:text-bad">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField label="Cargo GPS" inputMode="decimal" value={d.gps} onChange={(e) => set({ gps: e.target.value })} hint="Se agrega como concepto al plan." />
                <SelectField label="Promotor (informativo)" value={d.promoterId} onChange={(e) => set({ promoterId: e.target.value })} hint="No calcula comisiones.">
                  <option value="">Sin promotor</option>
                  {state.promoters.filter((p) => p.scope === "Créditos").map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectField>
              </div>
              {d.extras.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {d.extras.map((x) => (
                    <li key={x.id}>
                      <Badge tone="info">
                        {x.label} · {money(x.cents)}
                        <button type="button" aria-label={`Quitar ${x.label}`} className="ml-1" onClick={() => set({ extras: d.extras.filter((y) => y.id !== x.id) })}>
                          ×
                        </button>
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
              <TextArea label="Observaciones generales" value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold">Cuotas y revisión</h2>
                <Segmented size="sm" label="Modalidad" value={d.mode} onChange={(v) => set({ mode: v })} options={(Object.keys(MODE_LABEL) as PlanMode[]).map((m) => ({ value: m, label: MODE_LABEL[m] }))} />
              </div>
              <Notice tone="warn">Vista previa ilustrativa; reglas por validar. El cálculo definitivo se validará contra el sistema actual.</Notice>
              <InstallmentsTable credit={{ id: "nuevo", key: "Nuevo", rate: { value: Number(d.rate) || 0, period: d.ratePeriod }, lateRate: { value: Number(d.lateRate) || 0, period: "mensual" } } as never} rows={preview} maxHeight="420px" />
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <Button icon={ChevronLeft} onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              Atrás
            </Button>
            {step < 3 ? (
              <Button variant="primary" onClick={next}>
                Continuar <ChevronRight size={16} />
              </Button>
            ) : (
              <Button variant="primary" icon={Check} onClick={() => setConfirm(true)} disabled={saving}>
                Guardar crédito
              </Button>
            )}
          </div>
        </Card>

        <Card className="h-fit p-5 xl:sticky xl:top-0">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Resumen</p>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            {[
              ["Cliente", clientLabel],
              ["Empresa", company?.shortName ?? "—"],
              ["Forma de pago", d.channel === "efectivo" ? "Efectivo" : "Transferencia"],
              ["Modalidad", MODE_LABEL[d.mode]],
              ["Monto", money(principal)],
              ["Plazo", `${term} meses`],
              ["Tasa", `${d.rate}% ${d.ratePeriod}`],
              ["Moratoria", `${d.lateRate}% mensual`],
              ["Aval", d.hasGuarantor ? d.guarantorName || "Por capturar" : "Sin aval"],
              ["Garantías", `${d.guarantees.length} · ${money(d.guarantees.reduce((x, g) => x + parseMoney(g.value), 0))}`],
              ["Total del plan", money(preview.reduce((x, r) => x + r.originalCents, 0))],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line-soft pb-2 last:border-0">
                <dt className="text-muted">{k}</dt>
                <dd className="tnum text-right font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[11.5px] text-muted">Sin buró, scoring ni firma electrónica: fuera del alcance observado.</p>
        </Card>
      </div>

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Guardar crédito" confirmLabel="Guardar crédito" onConfirm={finish}>
        Se creará el crédito para <b>{clientLabel}</b> por <b>{money(principal)}</b> y se guardará en el sistema con su tabla de pagos.
        <span className="mt-2 block text-[12px] text-muted">{centsToInput(principal) !== "0.00" && `Desembolso ${d.channel === "efectivo" ? (d.cashOut ? (cashMode === "cuentas" ? "en efectivo: se registrará un retiro de la cuenta interna CAP (como en Express)" : "en efectivo: se registrará una salida en la caja de la empresa") : "en efectivo sin movimiento de caja") : "por transferencia (no afecta caja física)"}.`}</span>
      </ConfirmDialog>
    </div>
  );
}
