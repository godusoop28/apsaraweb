"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { ConfirmDialog, useToast } from "@/components/overlay";
import { Button, Card, Field, Notice, PageHeader, Segmented, SelectField, TextArea, TextField } from "@/components/ui";
import { addMonths, CUTOFF, fdate, money, parseMoney } from "@/lib/format";
import { useDemo } from "@/lib/store";
import { cashModeOf } from "@/lib/config";
import { useQueryState } from "@/lib/use-query-state";
import type { Channel, InvestmentFrequency } from "@/lib/types";
import { frequencyStep, INVESTMENT_FREQUENCIES } from "@/lib/selectors";

export default function NuevaInversionPage() {
  const { state, actions, company } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const [qp] = useQueryState({ inversionista: "" });
  const accounts = state.accounts.filter((a) => a.status !== "Inactiva");
  // Sin importes ni tasas precargados: se capturan del contrato (antes había $100,000.00 y 1.50 % de ejemplo).
  const [f, setF] = useState({ investorId: "", amount: "", start: CUTOFF, term: "", frequency: "Mensual" as InvestmentFrequency, months: "1", rate: "", period: "mensual" as "mensual" | "anual", channel: "transferencia" as Channel, bank: "", reference: "", notes: "", type: "Inversión a plazo fijo", promoterId: "", notesOps: "", legacyKey: "", relatedInvestmentId: "" });
  const cashMode = cashModeOf(company);
  useEffect(() => {
    setF((x) => ({ ...x, investorId: state.investors.some((i) => i.id === qp.inversionista) ? qp.inversionista : "", channel: cashModeOf(company) !== "ninguno" ? (company?.defaultPaymentMethod ?? x.channel) : "transferencia", bank: accounts.find((a) => a.alias.startsWith("Inversi"))?.id ?? accounts[0]?.id ?? "" }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id, qp.inversionista]);
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const amount = parseMoney(f.amount);
  const keyTaken = f.legacyKey.trim() && state.investments.some((i) => i.key.toUpperCase() === f.legacyKey.trim().toUpperCase());
  const errs = { investorId: !f.investorId ? "Selecciona un inversionista." : "", amount: amount <= 0 ? "Monto inválido." : "", term: !(Number(f.term) >= 1) ? "Plazo inválido." : "", rate: f.rate.trim() === "" || !(Number(f.rate) >= 0) ? "Captura la tasa del contrato." : "", legacyKey: keyTaken ? "Esa clave ya existe en la empresa." : "", months: f.frequency === "Personalizada" && !(Number.isInteger(Number(f.months)) && Number(f.months) >= 1 && Number(f.months) <= 12) ? "De 1 a 12 meses" : "" };
  const valid = !Object.values(errs).some(Boolean);
  const investor = state.investors.find((i) => i.id === f.investorId);
  const previous = state.investments.filter((i) => i.investorId === f.investorId);

  const save = () => {
    const id = actions.addInvestment(
      { investorId: f.investorId, principalCents: amount, channel: f.channel, startDate: f.start, firstPaymentDate: addMonths(f.start, Math.min(Number(f.term) || 1, frequencyStep(f.frequency, Number(f.term) || 1, Number(f.months)) ?? 1)), term: Number(f.term), rate: { value: Number(f.rate) || 0, period: f.period }, frequency: f.frequency, frequencyMonths: f.frequency === "Personalizada" ? Number(f.months) : undefined, investmentType: f.type, promoterId: f.promoterId || undefined, notes: f.notes || "Inversión registrada en el sistema.", notesOps: f.notesOps || undefined, legacyKey: f.legacyKey.trim() || undefined, relatedInvestmentId: f.relatedInvestmentId || undefined },
      f.channel === "transferencia" ? f.bank : undefined,
      f.channel === "transferencia" ? f.reference || "REF" : undefined,
    );
    toast({ title: "Inversión registrada", body: f.channel === "efectivo" ? (cashMode === "cuentas" ? "Inversión de capital en efectivo asentada en la cuenta interna CAP, como en Express." : "Inversión recibida en efectivo: se registró entrada en la caja de la empresa.") : "Inversión por transferencia: no afecta la caja física." });
    router.push(`/inversiones/${id}`);
  };

  return (
    <div className="anim-fade">
      <PageHeader title="Nueva inversión" subtitle="Registro de inversión recibida" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField label="Inversionista" required className="sm:col-span-2" value={f.investorId} onChange={(e) => setF({ ...f, investorId: e.target.value })} hint={tried && errs.investorId ? errs.investorId : "Sólo inversionistas de la empresa activa."}>
              <option value="">Selecciona…</option>
              {state.investors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.key} · {i.name}
                </option>
              ))}
            </SelectField>
            <TextField label="Clave de la inversión (Express)" placeholder="Ej. INVF052 · I0062 (opcional)" value={f.legacyKey} onChange={(e) => setF({ ...f, legacyKey: e.target.value.toUpperCase() })} error={tried ? errs.legacyKey : keyTaken ? errs.legacyKey : undefined} hint="Si se deja vacía, el sistema asigna la siguiente clave con la nomenclatura de Access de la empresa (mismo prefijo y ceros a la izquierda)." />
            <SelectField label="Reinversión de (opcional)" value={f.relatedInvestmentId} onChange={(e) => setF({ ...f, relatedInvestmentId: e.target.value })} hint="En Express una reinversión se registraba como una nueva inversión del mismo inversionista. Aquí se deja la relación; los retiros o pagos de la inversión anterior se registran por separado.">
              <option value="">No es reinversión</option>
              {previous.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.key} · {money(i.principalCents)} · vence {fdate(i.dueDate)}
                </option>
              ))}
            </SelectField>
            <TextField label="Monto" required inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} error={tried ? errs.amount : undefined} hint={money(amount)} />
            <TextField label="Fecha de inicio" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value || f.start })} />
            <TextField label="Plazo (meses)" required type="number" min={1} value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} error={tried ? errs.term : undefined} />
            <SelectField label="Frecuencia de pago de rendimientos" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as InvestmentFrequency })} hint="El rendimiento se genera cada mes; la frecuencia indica cuándo se paga.">
              {INVESTMENT_FREQUENCIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SelectField>
            {f.frequency === "Personalizada" && <TextField label="Pagar cada (meses)" required type="number" min={1} max={12} value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })} error={!(Number(f.months) >= 1 && Number(f.months) <= 12 && Number.isInteger(Number(f.months))) ? "De 1 a 12 meses" : undefined} />}
            <TextField label="Tasa de rendimiento (%)" required inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} error={tried ? errs.rate : undefined} />
            <SelectField label="Periodicidad de la tasa" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value as "mensual" | "anual" })}>
              <option value="mensual">Mensual</option>
              <option value="anual">Anual</option>
            </SelectField>
            <SelectField label="Tipo de inversión" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              {state.catalogs["tipos-inversion"].filter((c) => c.companyId === "ambas" || c.companyId === company?.id).map((c) => (
                <option key={c.id}>{c.name}</option>
              ))}
            </SelectField>
            <SelectField label="Promotor" value={f.promoterId} onChange={(e) => setF({ ...f, promoterId: e.target.value })}>
              <option value="">Sin promotor</option>
              {state.promoters.filter((p) => p.scope === "Inversiones").map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
            <Field label="Forma de pago (recepción)">
              <Segmented label="Forma de pago" value={f.channel} onChange={(v) => setF({ ...f, channel: v })} options={[...(cashMode !== "ninguno" ? [{ value: "efectivo" as const, label: "Efectivo" }] : []), { value: "transferencia" as const, label: "Transferencia" }]} />
            </Field>
            {f.channel === "transferencia" && (
              <>
                <SelectField label="Banco · cuenta" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {state.banks.find((b) => b.id === a.bankId)?.name} · {a.alias} {a.masked}
                    </option>
                  ))}
                </SelectField>
                <TextField label="Referencia" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
              </>
            )}
            <TextArea label="Observaciones generales" className="sm:col-span-3" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            <TextArea label="Observaciones operativas" className="sm:col-span-3" value={f.notesOps} onChange={(e) => setF({ ...f, notesOps: e.target.value })} />
          </div>
          <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
            <Button onClick={() => router.back()}>Cancelar</Button>
            <Button
              variant="primary"
              icon={Check}
              onClick={() => {
                setTried(true);
                if (valid) setConfirm(true);
              }}
            >
              Revisar y guardar
            </Button>
          </div>
        </Card>
        <Card className="h-fit p-5">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Revisión</p>
          <dl className="mt-3 space-y-2 text-[13px]">
            {[
              ["Empresa", company?.shortName ?? "—"],
              ["Inversionista", investor?.name ?? "—"],
              ["Tipo", f.type],
              ["Monto", money(amount)],
              ["Inicio", fdate(f.start)],
              ["Vencimiento", fdate(addMonths(f.start, Number(f.term) || 0))],
              ["Tasa", `${f.rate}% ${f.period}`],
              ["Frecuencia", f.frequency === "Personalizada" ? `Cada ${f.months} mes(es)` : f.frequency],
              ["Recepción", f.channel === "efectivo" ? (cashMode === "cuentas" ? "Efectivo (cuenta interna CAP)" : "Efectivo (entra a caja)") : "Transferencia (sin caja)"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-line-soft pb-2 last:border-0">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <Notice className="mt-3">Rendimientos ilustrativos. No se calculan rendimientos reales ni se transfieren fondos.</Notice>
        </Card>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Guardar inversión" confirmLabel="Guardar inversión" onConfirm={save}>
        Se registrará la inversión de <b>{investor?.name}</b> por <b>{money(amount)}</b>. La operación se guardará y afectará los saldos.
      </ConfirmDialog>
    </div>
  );
}
