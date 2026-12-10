"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Modal, useToast } from "@/components/overlay";
import { Button, Notice, SelectField, TextArea, TextField } from "@/components/ui";
import { cashModeOf } from "@/lib/config";
import { useDemo } from "@/lib/store";
import type { Credit, PaymentMethod } from "@/lib/types";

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
          <Button variant="primary" icon={Save} onClick={save}>
            Guardar cambios
          </Button>
        </>
      }
    >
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
