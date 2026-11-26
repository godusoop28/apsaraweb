"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";
import { ConfirmDialog, useToast } from "@/components/overlay";
import { Button, Card, Field, Notice, PageHeader, Segmented, SelectField, TextArea, TextField } from "@/components/ui";
import { addMonths, CUTOFF, fdate, money, parseMoney } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { Channel, InvestmentFrequency } from "@/lib/types";

export default function NuevaInversionPage() {
  const { state, actions } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ investorId: "", amount: "100000.00", start: CUTOFF, term: "12", frequency: "Mensual" as InvestmentFrequency, rate: "1.50", period: "mensual" as "mensual" | "anual", channel: "transferencia" as Channel, bank: "Banco Demo Uno", reference: "", notes: "" });
  const [tried, setTried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const amount = parseMoney(f.amount);
  const errs = { investorId: !f.investorId ? "Selecciona un inversionista." : "", amount: amount <= 0 ? "Monto inválido." : "", term: !(Number(f.term) >= 1) ? "Plazo inválido." : "" };
  const valid = !Object.values(errs).some(Boolean);
  const investor = state.investors.find((i) => i.id === f.investorId);

  const save = () => {
    const id = actions.addInvestment(
      { investorId: f.investorId, principalCents: amount, channel: f.channel, startDate: f.start, term: Number(f.term), rate: { value: Number(f.rate) || 0, period: f.period }, frequency: f.frequency, notes: f.notes || "Inversión registrada en la demostración." },
      f.channel === "transferencia" ? f.bank : undefined,
      f.channel === "transferencia" ? f.reference || "REF-DEMO" : undefined,
    );
    toast({ title: "Simulación completada", body: f.channel === "efectivo" ? "Inversión recibida en efectivo: se registró entrada en caja demo." : "Inversión por transferencia: no afecta la caja física." });
    router.push(`/inversiones/${id}`);
  };

  return (
    <div className="anim-fade">
      <PageHeader title="Nueva inversión" subtitle="Registro de inversión recibida · simulación local" />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectField label="Inversionista" required className="sm:col-span-2" value={f.investorId} onChange={(e) => setF({ ...f, investorId: e.target.value })} hint={tried && errs.investorId ? errs.investorId : "¿No existe? Regístralo desde Inversiones › Nuevo inversionista."}>
              <option value="">Selecciona…</option>
              {state.investors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.key} · {i.name}
                </option>
              ))}
            </SelectField>
            <TextField label="Monto" required inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} error={tried ? errs.amount : undefined} hint={money(amount)} />
            <TextField label="Fecha de inicio" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value || f.start })} />
            <TextField label="Plazo (meses)" required type="number" min={1} value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} error={tried ? errs.term : undefined} />
            <SelectField label="Frecuencia de rendimiento" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as InvestmentFrequency })}>
              <option>Mensual</option>
              <option>Trimestral</option>
              <option>Al vencimiento</option>
            </SelectField>
            <TextField label="Tasa demo (%)" inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
            <SelectField label="Periodicidad de la tasa" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value as "mensual" | "anual" })}>
              <option value="mensual">Mensual</option>
              <option value="anual">Anual</option>
            </SelectField>
            <Field label="Método de recepción">
              <Segmented label="Método" value={f.channel} onChange={(v) => setF({ ...f, channel: v })} options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
            </Field>
            {f.channel === "transferencia" && (
              <>
                <SelectField label="Banco" value={f.bank} onChange={(e) => setF({ ...f, bank: e.target.value })}>
                  <option>Banco Demo Uno</option>
                  <option>Banco Demo Dos</option>
                </SelectField>
                <TextField label="Referencia (ficticia)" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} />
              </>
            )}
            <TextArea label="Observaciones" className="sm:col-span-3" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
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
              ["Inversionista", investor?.name ?? "—"],
              ["Monto", money(amount)],
              ["Inicio", fdate(f.start)],
              ["Vencimiento", fdate(addMonths(f.start, Number(f.term) || 0))],
              ["Tasa", `${f.rate}% ${f.period}`],
              ["Frecuencia", f.frequency],
              ["Recepción", f.channel === "efectivo" ? "Efectivo (entra a caja)" : "Transferencia (sin caja)"],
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
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Guardar inversión (simulación)" confirmLabel="Guardar simulación" onConfirm={save}>
        Se registrará la inversión de <b>{investor?.name}</b> por <b>{money(amount)}</b>. No se realizará ninguna operación real.
      </ConfirmDialog>
    </div>
  );
}
