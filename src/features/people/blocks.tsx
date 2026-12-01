"use client";

import { CheckCircle2, Circle, Clock, FileQuestion, MinusCircle } from "lucide-react";
import { Card, DefList } from "@/components/ui";
import { cn, fdate, money } from "@/lib/format";
import type { Address, ClientDocument, Contact, DocStatus, EconomicProfile, EmploymentProfile } from "@/lib/types";

export function Panel({ title, children, className, aside }: { title: string; children: React.ReactNode; className?: string; aside?: React.ReactNode }) {
  return (
    <Card className={cn("p-3.5", className)}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">{title}</h3>
        {aside}
      </div>
      {children}
    </Card>
  );
}

export const addressRows = (a: Address): [string, string][] => [
  ["Dirección", a.street],
  ["Colonia", a.colony],
  ["Municipio", a.municipality],
  ["Estado", a.state],
  ["Código postal", a.zip],
];
export const contactRows = (c: Contact): [string, string][] => [
  ["Teléfono particular", c.home || "—"],
  ["Teléfono laboral", c.work || "—"],
  ["Celular", c.mobile || "—"],
  ["WhatsApp", c.whatsapp || "—"],
  ["Correo electrónico", c.email || "—"],
];

export function EmploymentBlocks({ employment, economic }: { employment?: EmploymentProfile; economic?: EconomicProfile }) {
  if (!employment) return <p className="text-[12.5px] text-muted">Sin información laboral capturada.</p>;
  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <Panel title="Formación y actividad">
        <DefList
          items={[
            ["Formación", employment.education],
            ["Ocupación", employment.occupation],
            ["Experiencia", employment.experience],
            ["Habilidades / actividad", employment.activity],
          ]}
        />
      </Panel>
      <Panel title="Empresa donde labora">
        <DefList
          items={[
            ["Empresa", employment.company],
            ["Giro", employment.industry],
            ...addressRows(employment.address),
            ["Teléfono", employment.phone],
            ["Extensión", employment.extension],
            ["Página web", employment.website],
            ["Correo laboral", employment.email],
          ]}
        />
      </Panel>
      <Panel title="Información económica (ficticia)">
        {economic ? (
          <DefList
            items={[
              ["Sueldo anual", money(economic.annualSalaryCents)],
              ["Aguinaldo", money(economic.bonusCents)],
              ["Utilidades", money(economic.profitSharingCents)],
              ["Otras rentas", money(economic.otherIncomeCents)],
              ["Ingreso anual declarado", money(economic.annualSalaryCents + economic.bonusCents + economic.profitSharingCents + economic.otherIncomeCents)],
              ...(economic.fundsOrigin ? ([["Origen de recursos", economic.fundsOrigin]] as [string, string][]) : []),
            ]}
          />
        ) : (
          <p className="text-[12.5px] text-muted">Sin información económica.</p>
        )}
      </Panel>
    </div>
  );
}

const DOC_ICON: Record<DocStatus, [typeof Circle, string]> = {
  Disponible: [CheckCircle2, "text-ok"],
  Pendiente: [Circle, "text-bad"],
  "En revisión": [Clock, "text-warn"],
  "No aplica": [MinusCircle, "text-muted"],
};

/** Checklist documental (estados de demostración; no se almacenan archivos reales). */
export function DocChecklist({ documents }: { documents: ClientDocument[] }) {
  const groups = Array.from(new Set(documents.map((d) => d.group)));
  const count = (st: DocStatus) => documents.filter((d) => d.status === st).length;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 text-[12px]">
        {(Object.keys(DOC_ICON) as DocStatus[]).map((st) => {
          const [Icon, cls] = DOC_ICON[st];
          return (
            <span key={st} className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1">
              <Icon size={13} className={cls} aria-hidden /> {st}: <b>{count(st)}</b>
            </span>
          );
        })}
        <span className="flex items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1 text-muted">
          <FileQuestion size={13} aria-hidden /> Estados de demostración; sin archivos ni imágenes reales.
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <Panel key={g} title={g}>
            <ul className="space-y-1">
              {documents
                .filter((d) => d.group === g)
                .map((d) => {
                  const [Icon, cls] = DOC_ICON[d.status];
                  return (
                    <li key={d.id} className="flex items-center gap-2 rounded-md px-1.5 py-1 text-[12.5px] hover:bg-canvas">
                      <Icon size={14} className={cls} aria-hidden />
                      <span className="flex-1 text-ink">{d.label}</span>
                      <span className={cn("text-[11.5px] font-medium", cls)}>{d.status}</span>
                      <span className="w-[78px] text-right text-[11px] text-muted">{d.status === "No aplica" ? "" : fdate(d.updatedAt)}</span>
                    </li>
                  );
                })}
            </ul>
          </Panel>
        ))}
      </div>
    </div>
  );
}
