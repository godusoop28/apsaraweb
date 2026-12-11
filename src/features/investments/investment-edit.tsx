"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Modal, useToast } from "@/components/overlay";
import { Button, Notice, SelectField, TextArea, TextField } from "@/components/ui";
import { cashModeOf } from "@/lib/config";
import { fdate, money, parseMoney } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { Investment, InvestmentFrequency, PaymentMethod } from "@/lib/types";
import { INVESTMENT_FREQUENCIES } from "@/lib/selectors";

/** Datos administrativos de la inversión (Express: Modificar.Inversor sobre Inversores1). No cambia importes. */
export function InvestmentAdminModal({ inv, open, onClose }: { inv: Investment; open: boolean; onClose: () => void }) {
  const { state, actions, companyOf } = useDemo();
  const toast = useToast();
  const init = () => ({ key: inv.key, channel: inv.channel, promoterId: inv.promoterId ?? "", advisor: inv.advisor ?? "", notes: inv.notes ?? "", notesOps: inv.notesOps ?? "", relatedInvestmentId: inv.relatedInvestmentId ?? "" });
  const [f, setF] = useState(init);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setF(init());
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inv.id]);
  const cash = cashModeOf(companyOf(inv.companyId)) !== "ninguno";
  const others = state.investments.filter((x) => x.investorId === inv.investorId && x.id !== inv.id);
  const promoters = state.promoters.filter((p) => p.companyId === inv.companyId);
  const save = () => {
    const r = actions.updateInvestment(inv.id, { key: f.key, channel: f.channel, promoterId: f.promoterId || undefined, advisor: f.advisor, notes: f.notes, notesOps: f.notesOps, relatedInvestmentId: f.relatedInvestmentId || undefined });
    if (!r.ok) return setError(r.reason);
    toast({ title: "Inversión actualizada", body: "Los cambios quedaron en la bitácora con sus valores anteriores." });
    onClose();
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Editar datos de la inversión"
      description={`${inv.key} · datos administrativos; no modifica capital, tasa, plazo ni pagos`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Save} onClick={save}>
            Guardar cambios
          </Button>
        </>
      }
    >
      <div className="grid gap-3 text-[13px] sm:grid-cols-2">
        {error && <Notice tone="warn" className="sm:col-span-2">{error}</Notice>}
        <TextField label="Clave (Express)" value={f.key} onChange={(e) => setF({ ...f, key: e.target.value.toUpperCase() })} hint="Corrige la clave para que coincida con la de Express; debe ser única en la empresa." />
        <SelectField label="Forma de pago habitual" value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value as PaymentMethod })}>
          {cash && <option value="efectivo">Efectivo</option>}
          <option value="transferencia">Transferencia</option>
        </SelectField>
        <SelectField label="Promotor" value={f.promoterId} onChange={(e) => setF({ ...f, promoterId: e.target.value })}>
          <option value="">Sin promotor</option>
          {promoters.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} · {p.name}
            </option>
          ))}
        </SelectField>
        <TextField label="Asesor" value={f.advisor} onChange={(e) => setF({ ...f, advisor: e.target.value })} />
        <SelectField label="Reinversión de" className="sm:col-span-2" value={f.relatedInvestmentId} onChange={(e) => setF({ ...f, relatedInvestmentId: e.target.value })}>
          <option value="">No es reinversión</option>
          {others.map((x) => (
            <option key={x.id} value={x.id}>
              {x.key} · {money(x.principalCents)} · vence {fdate(x.dueDate)}
            </option>
          ))}
        </SelectField>
        <TextArea label="Observaciones generales" className="sm:col-span-2" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        <TextArea label="Observaciones operativas" className="sm:col-span-2" rows={2} value={f.notesOps} onChange={(e) => setF({ ...f, notesOps: e.target.value })} />
      </div>
    </Modal>
  );
}

/**
 * Modificación controlada de condiciones financieras. El servidor la rechaza si ya hay rendimientos o retiros, si la
 * inversión conserva el calendario histórico de Express, o si se intenta cambiar el capital con la aportación ya
 * registrada. El calendario vuelve a «Pendiente de validar». Requiere permiso de autorizar en Inversiones.
 */
export function InvestmentTermsModal({ inv, open, onClose }: { inv: Investment; open: boolean; onClose: () => void }) {
  const { state, actions } = useDemo();
  const toast = useToast();
  const init = () => ({ principal: (inv.principalCents / 100).toFixed(2), rate: String(inv.rate.value), period: inv.rate.period, term: String(inv.term), start: inv.startDate, first: inv.firstPaymentDate ?? "", frequency: inv.frequency, months: String(inv.frequencyMonths ?? 1), reason: "" });
  const [f, setF] = useState(init);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setF(init());
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inv.id]);
  const paid = state.investmentMovements.some((m) => m.investmentId === inv.id && m.status === "Emitido" && m.type !== "Aportación");
  const historic = !!inv.schedule?.some((r) => r.docId);
  const blocked = paid || historic;
  const save = () => {
    const r = actions.updateInvestmentTerms(
      inv.id,
      { principalCents: parseMoney(f.principal), rate: { value: Number(f.rate) || 0, period: f.period }, term: Number(f.term) || 0, startDate: f.start, firstPaymentDate: f.first || undefined, frequency: f.frequency, frequencyMonths: f.frequency === "Personalizada" ? Number(f.months) : undefined },
      f.reason,
    );
    if (!r.ok) return setError(r.reason);
    toast({ title: "Condiciones modificadas", body: "El calendario quedó pendiente de validar; los valores anteriores quedaron en la bitácora." });
    onClose();
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Modificar condiciones financieras"
      description={`${inv.key} · corrección de captura antes de cualquier pago. Para cambiar tasa, plazo o frecuencia con fecha efectiva usa «Gestión de inversión».`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Save} onClick={save} disabled={blocked || f.reason.trim().length < 5}>
            Guardar condiciones
          </Button>
        </>
      }
    >
      <div className="grid gap-3 text-[13px] sm:grid-cols-3">
        {blocked && <Notice tone="warn" className="sm:col-span-3">{paid ? "La inversión ya tiene rendimientos o retiros registrados: sus condiciones no se modifican para no alterar pagos históricos." : "La inversión conserva el calendario histórico de Express: sus condiciones no se modifican aquí."}</Notice>}
        {error && <Notice tone="warn" className="sm:col-span-3">{error}</Notice>}
        <TextField label="Capital" inputMode="decimal" disabled={blocked} value={f.principal} onChange={(e) => setF({ ...f, principal: e.target.value })} hint="No cambia si la aportación ya está registrada." />
        <TextField label="Tasa (%)" inputMode="decimal" disabled={blocked} value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
        <SelectField label="Periodo de la tasa" disabled={blocked} value={f.period} onChange={(e) => setF({ ...f, period: e.target.value as "mensual" | "anual" })}>
          <option value="mensual">Mensual</option>
          <option value="anual">Anual</option>
        </SelectField>
        <TextField label="Plazo (meses)" type="number" min={1} disabled={blocked} value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} />
        <TextField label="Fecha de apertura" type="date" disabled={blocked} value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
        <TextField label="Primer pago" type="date" disabled={blocked} value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} />
        <SelectField label="Periodicidad" disabled={blocked} value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as InvestmentFrequency })}>
          {INVESTMENT_FREQUENCIES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </SelectField>
        {f.frequency === "Personalizada" && <TextField label="Pagar cada (meses)" type="number" min={1} max={12} disabled={blocked} value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })} />}
        <TextArea label="Motivo del cambio *" className="sm:col-span-3" rows={2} disabled={blocked} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
      </div>
    </Modal>
  );
}
