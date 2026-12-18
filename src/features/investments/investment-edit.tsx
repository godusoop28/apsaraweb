"use client";

import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import { ConfirmDialog, Modal, useToast } from "@/components/overlay";
import { Button, Notice, SelectField, TextArea, TextField } from "@/components/ui";
import { cashModeOf } from "@/lib/config";
import { fdate, money, nowStamp, parseMoney } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { Investment, InvestmentFrequency, PaymentMethod } from "@/lib/types";
import { correctInvestmentCapture, INVESTMENT_FREQUENCIES, investmentSchedule } from "@/lib/selectors";

/** Datos administrativos de la inversión (Express: Modificar.Inversor sobre Inversores1). No cambia importes. */
export function InvestmentAdminModal({ inv, open, onClose }: { inv: Investment; open: boolean; onClose: () => void }) {
  const { state, actions, companyOf } = useDemo();
  const toast = useToast();
  const init = () => ({ key: inv.key, channel: inv.channel, promoterId: inv.promoterId ?? "", advisor: inv.advisor ?? "", notes: inv.notes ?? "", notesOps: inv.notesOps ?? "", relatedInvestmentId: inv.relatedInvestmentId ?? "", vat: !!inv.vatApplies, ret: !!inv.withholdingApplies });
  const [f, setF] = useState(init);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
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
    const r = actions.updateInvestment(inv.id, { key: f.key, channel: f.channel, promoterId: f.promoterId || undefined, advisor: f.advisor, notes: f.notes, notesOps: f.notesOps, relatedInvestmentId: f.relatedInvestmentId || undefined, vatApplies: f.vat, withholdingApplies: f.ret });
    if (!r.ok) return setError(r.reason);
    toast({ title: "Inversión actualizada", body: "Los cambios quedaron en la bitácora con sus valores anteriores." });
    onClose();
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Editar datos de la inversión"
      description={`${inv.key} · datos administrativos e impuestos; no modifica capital, tasa, plazo ni pagos ya registrados`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Save} onClick={() => setConfirm(true)}>
            Guardar cambios
          </Button>
        </>
      }
    >
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="¿Guardar los cambios de la inversión?" confirmLabel="Sí, guardar" onConfirm={() => { setConfirm(false); save(); }}>
        <p className="text-[13px]">Se actualizarán los datos administrativos de {inv.key}. Los valores anteriores quedan en la bitácora.</p>
      </ConfirmDialog>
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
        <SelectField label="IVA sobre rendimientos" value={f.vat ? "1" : "0"} onChange={(e) => setF({ ...f, vat: e.target.value === "1" })}>
          <option value="0">No aplica</option>
          <option value="1">Aplica</option>
        </SelectField>
        <SelectField label="Retención (ISR)" value={f.ret ? "1" : "0"} onChange={(e) => setF({ ...f, ret: e.target.value === "1" })}>
          <option value="0">No aplica</option>
          <option value="1">Aplica</option>
        </SelectField>
        <TextArea label="Observaciones generales" className="sm:col-span-2" rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        <TextArea label="Observaciones operativas" className="sm:col-span-2" rows={2} value={f.notesOps} onChange={(e) => setF({ ...f, notesOps: e.target.value })} />
      </div>
    </Modal>
  );
}

/**
 * Corrección de captura de las condiciones financieras (capital, tasa, plazo, fechas, frecuencia). No es un movimiento
 * de dinero: las partidas ya pagadas o reinvertidas se conservan y el resto del calendario se recalcula. Muestra una
 * vista previa (antes / después) y pide confirmación. Para cambios reales con fecha efectiva (incremento, retiro,
 * cambio de tasa a partir de una fecha) se usa «Gestión de inversión», que prorratea el periodo afectado.
 */
export function InvestmentTermsModal({ inv, open, onClose }: { inv: Investment; open: boolean; onClose: () => void }) {
  const { state, actions } = useDemo();
  const toast = useToast();
  const init = () => ({ principal: (inv.principalCents / 100).toFixed(2), rate: String(inv.rate.value), period: inv.rate.period, term: String(inv.term), start: inv.startDate, first: inv.firstPaymentDate ?? "", frequency: inv.frequency, months: String(inv.frequencyMonths ?? 1), reason: "" });
  const [f, setF] = useState(init);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (open) {
      setF(init());
      setError("");
      setConfirm(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, inv.id]);
  const patch = useMemo(
    () => ({ principalCents: parseMoney(f.principal), rate: { value: Number(f.rate) || 0, period: f.period }, term: Number(f.term) || 0, startDate: f.start, firstPaymentDate: f.first || undefined, frequency: f.frequency, frequencyMonths: f.frequency === "Personalizada" ? Number(f.months) : undefined }),
    [f],
  );
  const preview = useMemo(() => {
    if (!open || !(patch.principalCents > 0) || !(patch.term > 0) || !patch.startDate) return null;
    try {
      const before = investmentSchedule(inv, state.investmentMovements);
      const fix = correctInvestmentCapture(inv, state.investmentMovements, patch, { at: nowStamp(), reason: "vista previa" });
      const after = investmentSchedule(fix.inv, fix.movs);
      const n = Math.max(before.length, after.length);
      const rows = Array.from({ length: n }, (_, k) => ({ n: k + 1, b: before[k], a: after[k] })).filter((x) => !x.a || !x.b || x.a.amount !== x.b.amount || x.a.date !== x.b.date || x.a.capital !== x.b.capital);
      return { rows, frozen: fix.frozen, totalBefore: before.reduce((x, r) => x + r.amount, 0), totalAfter: after.reduce((x, r) => x + r.amount, 0), opening: !!fix.openingId };
    } catch {
      return null;
    }
  }, [open, inv, state.investmentMovements, patch]);
  const save = () => {
    const r = actions.updateInvestmentTerms(inv.id, patch, f.reason);
    if (!r.ok) return setError(r.reason);
    toast({ title: "Condiciones corregidas", body: "El calendario se recalculó; los pagos realizados se conservaron y el cambio quedó en la bitácora." });
    onClose();
  };
  const cmp = (a?: number, b?: number) => (a === undefined ? "—" : money(a)) + " → " + (b === undefined ? "—" : money(b));
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title="Corregir condiciones financieras (captura)"
      description={`${inv.key} · corrige un error de registro. No registra incrementos ni retiros: para cambios con fecha efectiva usa «Gestión de inversión».`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Save} onClick={() => setConfirm(true)} disabled={f.reason.trim().length < 5 || !preview}>
            Revisar y guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-3 text-[13px] sm:grid-cols-3">
        {error && <Notice tone="warn" className="sm:col-span-3">{error}</Notice>}
        <TextField label="Capital" inputMode="decimal" value={f.principal} onChange={(e) => setF({ ...f, principal: e.target.value })} hint="Corrige el importe de la aportación inicial (no es incremento ni retiro)." />
        <TextField label="Tasa (%)" inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
        <SelectField label="Periodo de la tasa" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value as "mensual" | "anual" })}>
          <option value="mensual">Mensual</option>
          <option value="anual">Anual</option>
        </SelectField>
        <TextField label="Plazo / número de pagos (meses)" type="number" min={1} value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} />
        <TextField label="Fecha de apertura" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
        <TextField label="Primer pago" type="date" value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} />
        <SelectField label="Periodicidad" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as InvestmentFrequency })}>
          {INVESTMENT_FREQUENCIES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </SelectField>
        {f.frequency === "Personalizada" && <TextField label="Pagar cada (meses)" type="number" min={1} max={12} value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })} />}
        <TextArea label="Motivo del cambio *" className="sm:col-span-3" rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        {preview && (
          <div className="sm:col-span-3">
            <p className="mb-1 text-[12px] font-semibold">
              Vista previa: {preview.rows.length ? `${preview.rows.length} mensualidad(es) cambian` : "el calendario no cambia"} · total de rendimientos {cmp(preview.totalBefore, preview.totalAfter)}
              {preview.frozen ? ` · ${preview.frozen} partida(s) con pagos se conservan` : ""}
              {preview.opening ? " · se ajusta la aportación inicial" : ""}
            </p>
            {preview.rows.length > 0 && (
              <div className="max-h-[220px] overflow-auto rounded-lg border border-line">
                <table className="w-full text-[11.5px]">
                  <thead className="sticky top-0 bg-[#f6f8f9]">
                    <tr className="text-left">
                      <th className="px-2 py-1">Mes</th>
                      <th className="px-2 py-1">Pago exigible</th>
                      <th className="px-2 py-1 text-right">Capital base</th>
                      <th className="px-2 py-1 text-right">Rendimiento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((x) => (
                      <tr key={x.n} className="border-t border-line-soft">
                        <td className="px-2 py-1">{x.n}</td>
                        <td className="px-2 py-1">{x.b?.date ? fdate(x.b.date) : "—"} → {x.a?.date ? fdate(x.a.date) : "—"}</td>
                        <td className="tnum px-2 py-1 text-right">{cmp(x.b?.capital, x.a?.capital)}</td>
                        <td className="tnum px-2 py-1 text-right">{cmp(x.b?.amount, x.a?.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="¿Confirmas la corrección de condiciones?" confirmLabel="Sí, aplicar corrección" onConfirm={() => { setConfirm(false); save(); }}>
        <p className="text-[13px]">
          Se recalculará el calendario de {inv.key}{preview?.rows.length ? ` (${preview.rows.length} mensualidades cambian)` : ""}. Los pagos ya realizados no se modifican. Motivo: «{f.reason.trim()}».
        </p>
      </ConfirmDialog>
    </Modal>
  );
}
