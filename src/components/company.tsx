"use client";

import { AlertTriangle, Building2, Eye, Lock } from "lucide-react";
import { cn } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { CompanyContext, CompanyId } from "@/lib/types";
import { Button, Card, EmptyState, LinkButton, Notice } from "./ui";

export const COMPANY_COLOR: Record<CompanyId, string> = { apsara: "#087F65", ashir: "#2F5D8A" };
export const COMPANY_LABEL: Record<CompanyContext, string> = { apsara: "APSARA", ashir: "ASHIR", consolidado: "Consolidado" };

export function CompanyBadge({ id, className }: { id: CompanyId; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-px text-[11px] font-semibold tracking-wide", className)} style={{ color: COMPANY_COLOR[id], borderColor: `${COMPANY_COLOR[id]}55`, background: `${COMPANY_COLOR[id]}0d` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: COMPANY_COLOR[id] }} aria-hidden />
      {COMPANY_LABEL[id]}
    </span>
  );
}

/** Selector permanente de empresa (barra superior). */
export function CompanySwitcher() {
  const { prefs, setPrefs } = useDemo();
  const opts: CompanyContext[] = ["apsara", "ashir", "consolidado"];
  return (
    <>
      <label className="sr-only" htmlFor="company-mobile">
        Empresa activa
      </label>
      <select id="company-mobile" value={prefs.company} onChange={(e) => setPrefs({ company: e.target.value as CompanyContext })} className="h-8 rounded-lg border border-line bg-white px-2 text-[12.5px] font-semibold text-ink lg:hidden">
        {opts.map((o) => (
          <option key={o} value={o}>
            {COMPANY_LABEL[o]}
          </option>
        ))}
      </select>
      <div role="radiogroup" aria-label="Empresa activa" className="hidden items-center rounded-lg border border-line bg-white p-0.5 lg:inline-flex">
        {opts.map((o) => {
          const on = prefs.company === o;
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={on}
              title={o === "consolidado" ? "Vista consolidada: sólo consulta" : `Operar como ${COMPANY_LABEL[o]}`}
              onClick={() => setPrefs({ company: o })}
              className={cn("flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-semibold tracking-wide transition-colors", on ? "text-white" : "text-ink-2 hover:bg-canvas")}
              style={on ? { background: o === "consolidado" ? "#12252E" : COMPANY_COLOR[o] } : undefined}
            >
              {o === "consolidado" ? <Eye size={13} aria-hidden /> : <span className="h-1.5 w-1.5 rounded-full" style={{ background: on ? "#fff" : COMPANY_COLOR[o] }} aria-hidden />}
              {COMPANY_LABEL[o]}
            </button>
          );
        })}
      </div>
    </>
  );
}

/** Pantalla de bloqueo para rutas de escritura en la vista consolidada. */
export function ReadOnlyBlock() {
  const { setPrefs } = useDemo();
  return (
    <Card className="mx-auto mt-8 max-w-xl">
      <EmptyState
        icon={Lock}
        title="Operación no disponible en la vista consolidada"
        description="El consolidado es sólo de consulta. Para registrar créditos, cobros, inversiones o pagos selecciona la empresa con la que vas a operar."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => setPrefs({ company: "apsara" })}>
              Operar como APSARA
            </Button>
            <Button onClick={() => setPrefs({ company: "ashir" })}>Operar como ASHIR</Button>
          </div>
        }
      />
    </Card>
  );
}

type Kind = "credits" | "clients" | "investors" | "investments" | "collections" | "guarantees";
const KIND_LABEL: Record<Kind, string> = { credits: "Crédito", clients: "Cliente", investors: "Inversionista", investments: "Inversión", collections: "Cobro", guarantees: "Garantía" };

/** Respuesta cuando un expediente no pertenece a la empresa activa: no se muestran sus datos. */
export function NotInCompany({ kind, id, backHref, backLabel }: { kind: Kind; id: string; backHref: string; backLabel: string }) {
  const { fullState, setPrefs, prefs } = useDemo();
  const rec = (fullState[kind] as { id: string; companyId: CompanyId }[]).find((x) => x.id === id);
  if (rec && prefs.company !== "consolidado" && rec.companyId !== prefs.company) {
    return (
      <Card className="mx-auto mt-8 max-w-xl">
        <EmptyState
          icon={Building2}
          title={`${KIND_LABEL[kind]} de otra empresa`}
          description={`Este expediente pertenece a ${COMPANY_LABEL[rec.companyId]}. Por aislamiento entre empresas no se muestra mientras operas como ${COMPANY_LABEL[prefs.company]}.`}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => setPrefs({ company: rec.companyId })}>
                Cambiar a {COMPANY_LABEL[rec.companyId]}
              </Button>
              <LinkButton href={backHref}>{backLabel}</LinkButton>
            </div>
          }
        />
      </Card>
    );
  }
  return (
    <Card className="mx-auto mt-8 max-w-xl">
      <EmptyState icon={AlertTriangle} title={`${KIND_LABEL[kind]} no encontrado`} description="El expediente no existe en los datos de demostración o fue restablecido." action={<LinkButton href={backHref} variant="primary">{backLabel}</LinkButton>} />
    </Card>
  );
}

/** Aviso estándar para acciones de escritura deshabilitadas. */
export function ConsolidatedNotice({ className }: { className?: string }) {
  const { canWrite } = useDemo();
  if (canWrite) return null;
  return (
    <Notice tone="warn" icon={Eye} className={className}>
      Vista consolidada de <b>sólo consulta</b>: los totales se muestran diferenciados por empresa y las operaciones de escritura están deshabilitadas.
    </Notice>
  );
}

export const WRITE_DISABLED_TITLE = "No disponible en la vista consolidada";
