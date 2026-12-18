"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import { ConfirmDialog, Modal, useToast } from "@/components/overlay";
import { Button, Notice, SelectField, TextArea, TextField } from "@/components/ui";
import { cashModeOf } from "@/lib/config";
import { CUTOFF, fdate, money, nowStamp, parseMoney } from "@/lib/format";
import { MODE_LABEL, planCreditTermsChange, type CreditTermsPatch } from "@/lib/schedule";
import { useDemo } from "@/lib/store";
import type { Credit, PaymentMethod, PlanMode } from "@/lib/types";

/**
 * Modificar.Credito (Express abre el expediente en modo edición): datos administrativos del crédito.
 * No cambia monto, tasa, plazo ni calendario: esas condiciones financieras siguen pendientes de una regla autorizada.
 */
export function CreditAdminModal({ credit, open, onClose }: { credit: Credit; open: boolean; onClose: () => void }) {
  const { state, actions, companyOf } = useDemo();
  const toast = useToast();
  const init = () => ({ key: credit.key, channel: credit.channel, promoterId: credit.promoterIds[0] ?? "", paymentDay: credit.paymentDay ? String(credit.paymentDay) : "", fixedConditions: credit.fixedConditions ?? "", notesGeneral: credit.notesGeneral.text, notesCollection: credit.notesCollection.text });
  const [f, setF] = useState(init);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (open) {
      setF(init());
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, credit.id]);
  const cash = cashModeOf(companyOf(credit.companyId)) !== "ninguno";
  const promoters = state.promoters.filter((p) => p.companyId === credit.companyId && p.scope === "Créditos");
  const save = () => {
    const r = actions.updateCredit(credit.id, {
      key: f.key,
      channel: f.channel,
      promoterIds: f.promoterId ? [f.promoterId] : [],
      paymentDay: f.paymentDay ? Number(f.paymentDay) : undefined,
      fixedConditions: f.fixedConditions,
      notesGeneral: f.notesGeneral,
      notesCollection: f.notesCollection,
    });
    if (!r.ok) return setError(r.reason);
    toast({ title: "Crédito actualizado", body: "Los cambios quedaron en la bitácora." });
    onClose();
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Editar datos del crédito"
      description={`${credit.key} · datos administrativos; no modifica monto, tasa, plazo ni calendario`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Save} onClick={() => setConfirm(true)}>
            Guardar cambios
          </Button>
        </>
      }
    >
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="¿Guardar los cambios del crédito?" confirmLabel="Sí, guardar" onConfirm={() => { setConfirm(false); save(); }}>
        <p className="text-[13px]">Se actualizarán los datos de {credit.key}. Los valores anteriores quedan en la bitácora.</p>
      </ConfirmDialog>
      <div className="grid gap-3 text-[13px] sm:grid-cols-2">
        {error && <Notice tone="warn" className="sm:col-span-2">{error}</Notice>}
        <TextField label="Clave del expediente (Express)" value={f.key} onChange={(e) => setF({ ...f, key: e.target.value.toUpperCase() })} hint="Debe ser única en la empresa." />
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
        <TextField label="Día de pago" type="number" min={1} max={31} value={f.paymentDay} onChange={(e) => setF({ ...f, paymentDay: e.target.value })} />
        <TextArea label="Condiciones (texto del expediente)" className="sm:col-span-2" rows={2} value={f.fixedConditions} onChange={(e) => setF({ ...f, fixedConditions: e.target.value })} />
        <TextArea label="Observaciones generales" className="sm:col-span-2" rows={2} value={f.notesGeneral} onChange={(e) => setF({ ...f, notesGeneral: e.target.value })} />
        <TextArea label="Observaciones de cobranza" className="sm:col-span-2" rows={2} value={f.notesCollection} onChange={(e) => setF({ ...f, notesCollection: e.target.value })} />
      </div>
    </Modal>
  );
}

/**
 * Condiciones financieras del crédito: corrección de captura (error de registro) o modificación con fecha efectiva
 * (cambio real de tasa). Muestra la vista previa de las partidas afectadas y pide confirmación antes de aplicar.
 */
export function CreditTermsModal({ credit, open, onClose }: { credit: Credit; open: boolean; onClose: () => void }) {
  const { state, actions, companyOf } = useDemo();
  const toast = useToast();
  const init = () => ({
    kind: "captura" as "captura" | "modificacion",
    effective: CUTOFF,
    principal: (credit.principalCents / 100).toFixed(2),
    rate: String(credit.rate.value),
    period: credit.rate.period,
    lateRate: String(credit.lateRate.value),
    latePeriod: credit.lateRate.period,
    term: String(credit.term),
    start: credit.startDate,
    first: credit.firstDueDate ?? "",
    mode: credit.mode,
    atMaturity: !!credit.capitalAtMaturity,
    fixed: credit.fixedPaymentCents ? (credit.fixedPaymentCents / 100).toFixed(2) : "",
    reason: "",
  });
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
  }, [open, credit.id]);
  const mod = f.kind === "modificacion";
  const patch = useMemo<CreditTermsPatch>(() => {
    const p: CreditTermsPatch = {
      rate: { value: Number(f.rate) || 0, period: f.period },
      lateRate: { value: Number(f.lateRate) || 0, period: f.latePeriod },
      term: Number(f.term) || 0,
      mode: f.mode,
      capitalAtMaturity: f.mode === "pago_fijo" ? credit.capitalAtMaturity : f.atMaturity,
    };
    if (f.mode === "pago_fijo" && f.fixed) p.fixedPaymentCents = parseMoney(f.fixed);
    if (!mod) Object.assign(p, { principalCents: parseMoney(f.principal), startDate: f.start, firstDueDate: f.first || undefined });
    return p;
  }, [f, mod, credit.capitalAtMaturity]);
  const profile = companyOf(credit.companyId);
  const plan = useMemo(() => {
    if (!open) return null;
    try {
      return planCreditTermsChange(credit, state.installments, state.collections, patch, { kind: f.kind, effectiveDate: mod ? f.effective : undefined, vatPct: profile?.taxFieldsEnabled ? profile.demoVatPct : null, at: nowStamp(), reason: "vista previa" });
    } catch {
      return null;
    }
  }, [open, credit, state.installments, state.collections, patch, f.kind, f.effective, mod, profile]);
  const save = () => {
    const r = actions.updateCreditTerms(credit.id, patch, f.reason, { kind: f.kind, effectiveDate: mod ? f.effective : undefined });
    if (!r.ok) return setError(r.reason);
    toast({ title: mod ? "Modificación aplicada" : "Captura corregida", body: "Las partidas afectadas se recalcularon; los pagos realizados y el historial se conservaron." });
    onClose();
  };
  const cmp = (a: number | null, b: number | null) => `${a === null ? "—" : money(a)} → ${b === null ? "—" : money(b)}`;
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title="Condiciones financieras del crédito"
      description={`${credit.key} · ${credit.demo ? "crédito del sistema" : "crédito migrado de Access: su calendario histórico se conserva"}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Save} onClick={() => setConfirm(true)} disabled={f.reason.trim().length < 5 || !plan || !!plan.error}>
            Revisar y guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-3 text-[13px] sm:grid-cols-3">
        {error && <Notice tone="warn" className="sm:col-span-3">{error}</Notice>}
        <SelectField label="Tipo de cambio" className="sm:col-span-2" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as "captura" | "modificacion" })}>
          <option value="captura">Corrección de captura (error de registro, desde el inicio)</option>
          <option value="modificacion">Modificación financiera (desde una fecha efectiva)</option>
        </SelectField>
        {mod && <TextField label="Fecha efectiva" type="date" value={f.effective} onChange={(e) => setF({ ...f, effective: e.target.value })} />}
        {!mod && <TextField label="Monto original (capital)" inputMode="decimal" value={f.principal} onChange={(e) => setF({ ...f, principal: e.target.value })} hint="Corrección del monto capturado; no es desembolso, abono ni incremento." />}
        {mod && (
          <Notice tone="info" className="sm:col-span-3">
            Para cambiar el capital vigente registra el movimiento real:{" "}
            <Link className="font-semibold text-primary hover:underline" href={`/cobranza/nuevo?credito=${credit.id}`}>
              abono a capital en Cobranza
            </Link>
            . Los intereses posteriores se recalculan solos con prorrateo por días.
          </Notice>
        )}
        <TextField label="Tasa ordinaria (%)" inputMode="decimal" value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
        <SelectField label="Periodo de la tasa" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value as "mensual" | "anual" })}>
          <option value="mensual">Mensual</option>
          <option value="anual">Anual</option>
        </SelectField>
        <TextField label="Tasa moratoria (%)" inputMode="decimal" value={f.lateRate} onChange={(e) => setF({ ...f, lateRate: e.target.value })} />
        <TextField label="Plazo / número de pagos" type="number" min={1} value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} />
        {!mod && (
          <>
            <TextField label="Fecha de inicio" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            <TextField label="Primer vencimiento" type="date" value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} />
          </>
        )}
        {(
          <>
            <SelectField label="Modalidad" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as PlanMode })}>
              {(Object.keys(MODE_LABEL) as PlanMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_LABEL[m]}
                </option>
              ))}
            </SelectField>
            {f.mode === "pago_fijo" ? (
              <TextField label="Pago fijo mensual" inputMode="decimal" value={f.fixed} onChange={(e) => setF({ ...f, fixed: e.target.value })} />
            ) : (
              f.mode === "saldos_insolutos" && (
                <SelectField label="Capital" value={f.atMaturity ? "1" : "0"} onChange={(e) => setF({ ...f, atMaturity: e.target.value === "1" })}>
                  <option value="0">En partes iguales</option>
                  <option value="1">Al vencimiento</option>
                </SelectField>
              )
            )}
          </>
        )}
        <TextArea label="Motivo del cambio *" className="sm:col-span-3" rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        {plan?.error && <Notice tone="warn" className="sm:col-span-3">{plan.error}</Notice>}
        {plan && !plan.error && (
          <div className="sm:col-span-3">
            <p className="mb-1 text-[12px] font-semibold">
              Vista previa: {plan.regenerated ? `se reprograman las partidas pendientes (${plan.changes.length} cambios); las partidas con pagos y anteriores se conservan` : `${plan.changes.length} partida(s) de interés sin pagos se ajustan`}
              {plan.headerOnly.length ? ` · se corrige el encabezado (${plan.headerOnly.join(", ")}): ya coincide con el calendario, que se conserva` : ""}
            </p>
            {plan.changes.length > 0 && (
              <div className="max-h-[220px] overflow-auto rounded-lg border border-line">
                <table className="w-full text-[11.5px]">
                  <thead className="sticky top-0 bg-[#f6f8f9]">
                    <tr className="text-left">
                      <th className="px-2 py-1">Partida</th>
                      <th className="px-2 py-1">Vencimiento</th>
                      <th className="px-2 py-1 text-right">Antes → después</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.changes.map((c) => (
                      <tr key={c.id} className="border-t border-line-soft">
                        <td className="px-2 py-1">{c.concept}</td>
                        <td className="px-2 py-1">{fdate(c.dueDate)}</td>
                        <td className="tnum px-2 py-1 text-right">{cmp(c.beforeCents, c.afterCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={mod ? "¿Aplicar la modificación financiera?" : "¿Aplicar la corrección de captura?"} confirmLabel="Sí, aplicar" onConfirm={() => { setConfirm(false); save(); }}>
        <p className="text-[13px]">
          {credit.key}: {plan?.regenerated ? "se reprogramarán las partidas pendientes" : `se ajustarán ${plan?.changes.length ?? 0} partida(s)`}{mod ? ` a partir del ${fdate(f.effective)}` : ""}. Los pagos realizados no se modifican y el cambio queda en la bitácora con sus valores anteriores. Motivo: «{f.reason.trim()}».
        </p>
      </ConfirmDialog>
    </Modal>
  );
}
