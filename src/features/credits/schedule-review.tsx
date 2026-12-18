"use client";

import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { useConfirm, useToast } from "@/components/overlay";
import { Button, Notice, TextArea } from "@/components/ui";
import { fdate } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { ScheduleReview } from "@/lib/types";
import { usePerm } from "@/lib/use-perm";

/**
 * Aviso de calendario generado por el sistema y pendiente de validar (operaciones nuevas).
 * Muestra las reglas de Access que el generador no reproduce con certeza y permite la revisión autorizada.
 * Mientras esté pendiente, los documentos oficiales se bloquean (sólo borradores).
 */
export function ScheduleReviewNotice({ kind, id, review }: { kind: "credit" | "investment"; id: string; review?: ScheduleReview }) {
  const { actions } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const ask = useConfirm();
  const [notes, setNotes] = useState("");
  const [open, setOpen] = useState(false);
  if (!review) return null;
  const mod = kind === "credit" ? "Créditos" : "Inversiones";
  if (review.status === "Autorizado")
    return (
      <Notice tone="ok" className="mb-3">
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <ShieldCheck size={14} aria-hidden /> Calendario autorizado
        </span>{" "}
        por {review.authorizedBy} el {fdate(review.authorizedAt?.slice(0, 10))}. {review.notes}
      </Notice>
    );
  const authorize = async () => {
    if (!(await ask({ title: "¿Autorizar el calendario?", body: "El calendario quedará como autorizado con tu usuario y la fecha de hoy." }))) return;
    const r = kind === "credit" ? actions.authorizeCreditSchedule(id, notes.trim()) : actions.authorizeInvestmentSchedule(id, notes.trim());
    if (r.ok) toast({ title: "Calendario autorizado" });
    else toast({ tone: "bad", title: "No se pudo autorizar", body: r.reason });
  };
  return (
    <Notice tone="warn" className="mb-3">
      <p className="inline-flex items-center gap-1.5 font-semibold">
        <ShieldAlert size={14} aria-hidden /> Calendario generado por el sistema · pendiente de validar
      </p>
      <p className="mt-1 text-[12.5px]">Es una simulación: los importes pueden diferir de Access. Hasta que se autorice sólo pueden generarse documentos en borrador. Reglas por confirmar:</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[12.5px]">
        {review.rules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {can(mod, "autorizar") &&
        (open ? (
          <div className="mt-2 grid gap-2">
            <TextArea label="Qué se revisó" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. importes de intereses confirmados contra la tabla de la empresa" />
            <div className="flex gap-2">
              <Button size="sm" variant="primary" disabled={notes.trim().length < 3} onClick={authorize}>
                Autorizar calendario
              </Button>
              <Button size="sm" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" className="mt-2" icon={ShieldCheck} onClick={() => setOpen(true)}>
            Revisar y autorizar
          </Button>
        ))}
    </Notice>
  );
}
