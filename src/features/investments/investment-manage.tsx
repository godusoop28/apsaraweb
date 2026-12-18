"use client";

import { useEffect, useMemo, useState } from "react";
import { Settings2 } from "lucide-react";
import { Modal, useConfirm, useToast } from "@/components/overlay";
import { Button, Field, Input, Notice, Segmented, Select, SelectField, TextArea, TextField } from "@/components/ui";
import { cashModeOf } from "@/lib/config";
import { addMonths, CUTOFF, fdate, money, parseMoney, rateLabel } from "@/lib/format";
import { monthlyInterestCents } from "@/lib/money";
import { frequencyLabel, INVESTMENT_FREQUENCIES, investmentCapitalAt, investmentSchedule, isInvestmentBoundary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Investment, InvestmentFrequency, PaymentMethod } from "@/lib/types";

export type ManageKind = "incremento" | "retiro" | "reinversion" | "tasa" | "plazo" | "frecuencia";

export const MANAGE_LABEL: Record<ManageKind, string> = {
  incremento: "Incremento de capital",
  retiro: "Retiro parcial anticipado",
  reinversion: "Reinversión de rendimientos",
  tasa: "Cambio de tasa",
  plazo: "Cambio de plazo",
  frecuencia: "Cambio de frecuencia de pago",
};

const newRequestId = () => `rq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * Operaciones de gestión de una inversión vigente. Cada una muestra, antes de confirmar, la condición actual, la nueva,
 * la fecha efectiva, el importe y el efecto en el siguiente rendimiento. La API valida y registra todo (es la autoridad).
 */
export function InvestmentManageModal({ inv, kind, open, onClose, canAuthorize }: { inv: Investment; kind: ManageKind; open: boolean; onClose: () => void; canAuthorize: boolean }) {
  const { state, actions, companyOf } = useDemo();
  const toast = useToast();
  const ask = useConfirm();
  const profile = companyOf(inv.companyId);
  const accounts = state.accounts.filter((a) => a.companyId === inv.companyId && a.status !== "Inactiva");
  const init = () => ({
    date: CUTOFF,
    amount: "",
    method: (cashModeOf(profile) !== "ninguno" ? inv.channel : "transferencia") as PaymentMethod,
    accountId: accounts.find((a) => a.alias.startsWith("Inversi"))?.id ?? accounts[0]?.id ?? "",
    reference: "",
    reason: "",
    rate: String(inv.rate.value),
    period: inv.rate.period,
    term: String(inv.term),
    frequency: inv.frequency === "Por confirmar" ? ("Mensual" as InvestmentFrequency) : inv.frequency,
    months: String(inv.frequencyMonths ?? 1),
    selected: [] as number[],
  });
  const [f, setF] = useState(init);
  const [error, setError] = useState("");
  const [requestId, setRequestId] = useState(newRequestId);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setF(init());
      setError("");
      setRequestId(newRequestId());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kind, inv.id]);

  const rows = useMemo(() => investmentSchedule(inv, state.investmentMovements, f.date > CUTOFF ? f.date : CUTOFF), [inv, state.investmentMovements, f.date]);
  const reinvestable = rows.filter((r) => r.pending > 0 && r.due && r.date <= f.date);
  const capitalAt = investmentCapitalAt(inv.id, state.investmentMovements, f.date);
  const amount = kind === "reinversion" ? reinvestable.filter((r) => f.selected.includes(r.n)).reduce((x, r) => x + r.pending, 0) : parseMoney(f.amount);
  const boundary = isInvestmentBoundary(inv, f.date);
  const nextRow = rows.find((r) => r.from >= f.date);
  const effectiveFrom = nextRow?.from;

  const capitalAfter = kind === "incremento" || kind === "reinversion" ? capitalAt + amount : kind === "retiro" ? capitalAt - amount : capitalAt;
  const newRate = kind === "tasa" ? { value: Number(f.rate), period: f.period } : inv.rate;
  const newTerm = kind === "plazo" ? Number(f.term) : inv.term;
  const yieldNow = monthlyInterestCents(Math.max(0, capitalAt), inv.rate);
  const yieldNext = monthlyInterestCents(Math.max(0, capitalAfter), newRate.value > 0 ? newRate : inv.rate);

  const problems = [
    (kind === "incremento" || kind === "retiro") && amount <= 0 && "Captura un importe mayor a cero.",
    kind === "retiro" && amount > capitalAt && `El retiro excede el capital vigente a esa fecha (${money(capitalAt)}).`,
    kind === "reinversion" && amount <= 0 && "Selecciona al menos un rendimiento exigible.",
    kind === "reinversion" && (inv.vatApplies || inv.withholdingApplies) && "La inversión tiene IVA o retención: la regla fiscal de la reinversión está pendiente de confirmar.",
    (kind === "incremento" || kind === "retiro") && f.method === "transferencia" && !f.accountId && "Selecciona la cuenta.",
    kind === "tasa" && !(Number(f.rate) > 0) && "Captura la nueva tasa.",
    kind === "tasa" && Number(f.rate) === inv.rate.value && f.period === inv.rate.period && "La tasa es igual a la vigente.",
    kind === "plazo" && !(Number.isInteger(Number(f.term)) && Number(f.term) >= 1) && "Plazo inválido.",
    kind === "plazo" && Number(f.term) === inv.term && "El plazo es igual al vigente.",
    kind === "plazo" && addMonths(inv.startDate, Number(f.term) || 0) <= f.date && "El nuevo vencimiento debe ser posterior a la fecha efectiva.",
    kind === "frecuencia" && f.frequency === inv.frequency && (f.frequency !== "Personalizada" || Number(f.months) === inv.frequencyMonths) && "La frecuencia es igual a la vigente.",
    kind === "frecuencia" && f.frequency === "Personalizada" && !(Number.isInteger(Number(f.months)) && Number(f.months) >= 1 && Number(f.months) <= 12) && "La frecuencia personalizada debe ser de 1 a 12 meses.",
    (kind === "tasa" || kind === "plazo" || kind === "frecuencia" || kind === "reinversion") && f.reason.trim().length < 5 && "Indica el motivo (mínimo 5 caracteres).",
    (kind === "tasa" || kind === "plazo" || kind === "frecuencia") && !canAuthorize && "Requiere permiso de autorizar en Inversiones.",
  ].filter(Boolean) as string[];

  const submit = async () => {
    if (problems.length || busy) return;
    if (!(await ask({ title: `¿Aplicar: ${MANAGE_LABEL[kind]}?`, body: `${inv.key} · fecha efectiva ${f.date}. Los rendimientos del periodo afectado y posteriores se recalcularán; los pagos realizados no cambian.` }))) return;
    setBusy(true);
    let r: { ok: boolean; reason?: string } = { ok: false };
    if (kind === "incremento" || kind === "retiro") {
      r = actions.registerInvestmentMovement({
        investmentId: inv.id,
        type: kind === "incremento" ? "Aportación" : "Retiro de capital",
        paidAt: f.date,
        amountCents: amount,
        method: f.method,
        accountId: f.method === "transferencia" ? f.accountId : undefined,
        reference: f.reference.trim() || undefined,
        notes: f.reason.trim() || (kind === "incremento" ? "Incremento de capital" : "Retiro parcial anticipado"),
        requestId,
      });
    } else if (kind === "reinversion") {
      r = actions.reinvestYields({ investmentId: inv.id, effectiveDate: f.date, applications: reinvestable.filter((x) => f.selected.includes(x.n)).map((x) => ({ n: x.n, cents: x.pending })), reason: f.reason, reference: f.reference.trim() || undefined, requestId });
    } else {
      r = actions.modifyInvestmentConditions({
        investmentId: inv.id,
        effectiveDate: f.date,
        rate: kind === "tasa" ? { value: Number(f.rate), period: f.period } : undefined,
        term: kind === "plazo" ? Number(f.term) : undefined,
        frequency: kind === "frecuencia" ? f.frequency : undefined,
        frequencyMonths: kind === "frecuencia" && f.frequency === "Personalizada" ? Number(f.months) : undefined,
        reason: f.reason,
        reference: f.reference.trim() || undefined,
      });
    }
    setBusy(false);
    if (!r.ok) return setError(r.reason ?? "No se pudo registrar.");
    toast({ title: MANAGE_LABEL[kind], body: kind === "reinversion" ? "Rendimientos capitalizados sin movimiento de dinero." : "Operación registrada; el historial conserva las condiciones anteriores." });
    onClose();
  };

  const freqPreview = (fr: InvestmentFrequency, m: string) => frequencyLabel({ frequency: fr, frequencyMonths: Number(m) || 1, legacyFrequency: inv.legacyFrequency });
  const preview: [string, string, string][] =
    kind === "tasa"
      ? [["Tasa", rateLabel(inv.rate), rateLabel(newRate)], ["Rendimiento mensual", money(yieldNow), money(yieldNext)]]
      : kind === "plazo"
        ? [["Plazo", `${inv.term} meses`, `${newTerm || "—"} meses`], ["Vencimiento", fdate(inv.dueDate), newTerm ? fdate(addMonths(inv.startDate, newTerm)) : "—"]]
        : kind === "frecuencia"
          ? [["Frecuencia de pago", frequencyLabel(inv), freqPreview(f.frequency, f.months)]]
          : [["Capital", money(capitalAt), money(capitalAfter)], ["Rendimiento mensual", money(yieldNow), money(yieldNext)]];

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={MANAGE_LABEL[kind]}
      description={`${inv.key} · capital vigente a la fecha ${money(capitalAt)}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Settings2} disabled={problems.length > 0 || busy} onClick={submit}>
            Confirmar
          </Button>
        </>
      }
    >
      <div className="grid gap-3 text-[13px] sm:grid-cols-2">
        <Field label="Fecha efectiva" htmlFor="mg-d" hint={boundary ? "Coincide con el inicio de un mes de la inversión." : "No coincide con el inicio de un mes: el rendimiento de ese mes se prorratea por días (capital/tasa anterior y nuevo, base 30). Un cambio de plazo o frecuencia rige desde el mes siguiente."}>
          <Input id="mg-d" type="date" min={inv.startDate} max={kind === "incremento" || kind === "retiro" || kind === "reinversion" ? CUTOFF : undefined} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value || CUTOFF, selected: [] })} />
        </Field>
        {(kind === "incremento" || kind === "retiro") && (
          <Field label="Importe" htmlFor="mg-a">
            <Input id="mg-a" inputMode="decimal" className="tnum text-right" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^0-9.]/g, "") })} />
          </Field>
        )}
        {kind === "tasa" && (
          <>
            <TextField label="Nueva tasa (%)" inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
            <SelectField label="Periodo de la tasa" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value as "mensual" | "anual" })}>
              <option value="mensual">Mensual</option>
              <option value="anual">Anual</option>
            </SelectField>
          </>
        )}
        {kind === "plazo" && <TextField label="Nuevo plazo total (meses desde la apertura)" type="number" min={1} value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} />}
        {kind === "frecuencia" && (
          <>
            <SelectField label="Nueva frecuencia de pago" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as InvestmentFrequency })}>
              {INVESTMENT_FREQUENCIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SelectField>
            {f.frequency === "Personalizada" && <TextField label="Pagar cada (meses)" type="number" min={1} max={12} value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })} />}
          </>
        )}
        {(kind === "incremento" || kind === "retiro") && (
          <>
            <Field label="Forma de pago">
              <Segmented size="sm" label="Forma de pago" value={f.method} onChange={(v) => setF({ ...f, method: v })} options={[...(cashModeOf(profile) !== "ninguno" ? [{ value: "efectivo" as const, label: "Efectivo" }] : []), { value: "transferencia" as const, label: "Transferencia" }]} />
            </Field>
            {f.method === "transferencia" && (
              <Field label="Cuenta" htmlFor="mg-acc">
                <Select id="mg-acc" value={f.accountId} onChange={(e) => setF({ ...f, accountId: e.target.value })}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.alias} {a.masked}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </>
        )}
        {kind === "reinversion" && (
          <div className="sm:col-span-2">
            <p className="mb-1 text-[12px] font-semibold">Rendimientos exigibles a la fecha efectiva</p>
            {reinvestable.length === 0 ? (
              <p className="text-[12px] text-muted">No hay rendimientos exigibles pendientes a esa fecha.</p>
            ) : (
              <ul className="max-h-48 space-y-1 overflow-auto rounded-lg border border-line p-2">
                {reinvestable.map((r) => (
                  <li key={r.n}>
                    <label className="flex items-center gap-2 text-[12.5px]">
                      <input type="checkbox" checked={f.selected.includes(r.n)} onChange={(e) => setF({ ...f, selected: e.target.checked ? [...f.selected, r.n] : f.selected.filter((x) => x !== r.n) })} />
                      Mes {r.n} · generado {fdate(r.accrualDate)} · exigible {fdate(r.date)} · <b className="tnum">{money(r.pending)}</b>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <TextField label="Referencia / addendum (opcional)" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
        <TextArea label={kind === "incremento" || kind === "retiro" ? "Observaciones" : "Motivo *"} className="sm:col-span-2" rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />

        <div className="rounded-lg border border-line bg-canvas p-2.5 sm:col-span-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">Vista previa</p>
          <table className="w-full text-[12.5px]">
            <thead className="text-[11px] text-ink-2">
              <tr>
                <th className="text-left font-semibold">Concepto</th>
                <th className="text-right font-semibold">Actual</th>
                <th className="text-right font-semibold">Nuevo</th>
              </tr>
            </thead>
            <tbody>
              {preview.map(([k, a, b]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td className="tnum text-right">{a}</td>
                  <td className="tnum text-right font-semibold">{b}</td>
                </tr>
              ))}
              {(kind === "incremento" || kind === "retiro" || kind === "reinversion") && (
                <tr>
                  <td>Importe</td>
                  <td />
                  <td className="tnum text-right font-semibold">{money(amount)}</td>
                </tr>
              )}
            </tbody>
          </table>
          <p className="mt-1.5 text-[11.5px] text-ink-2">
            Rige desde el mes que inicia {effectiveFrom ? fdate(effectiveFrom) : "—"}. Los meses anteriores conservan su capital, tasa y fecha de pago.
            {kind === "reinversion" && " No se registra entrada ni salida de dinero."}
          </p>
        </div>
        {error && (
          <Notice tone="bad" className="sm:col-span-2">
            {error}
          </Notice>
        )}
        {problems.length > 0 && (
          <ul className="space-y-0.5 text-[11.5px] text-bad sm:col-span-2">
            {problems.map((p) => (
              <li key={p}>• {p}</li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
