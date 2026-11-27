"use client";

import { useState } from "react";
import { Archive, Database, ShieldCheck, GitCompareArrows, History, Route } from "lucide-react";
import { Drawer } from "@/components/overlay";
import { Badge, Button, Card, Notice, PageHeader, SectionCard } from "@/components/ui";
import { integer } from "@/lib/format";
import { useDemo } from "@/lib/store";

const STAGES = [
  ["Copia de Access", "Copia controlada del archivo actual, sin interrumpir la operación."],
  ["Extracción", "Lectura de tablas: clientes, créditos, cuotas, cobros, inversiones, caja y documentos."],
  ["Mapeo", "Correspondencia de campos Access con el modelo MySQL definitivo; reglas de créditos a medida."],
  ["Conciliación", "Validación de saldos, pagos, intereses, moratorios y prorrateos contra el sistema actual."],
  ["Aceptación", "Revisión con Apsara y firma de conformidad antes de operar en el nuevo sistema."],
];

export default function RespaldoPage() {
  const { state } = useDemo();
  const [open, setOpen] = useState(false);
  const sets = [
    ["Clientes", state.clients.length],
    ["Créditos", state.credits.length],
    ["Cuotas y vencimientos", state.installments.length],
    ["Garantías", state.guarantees.length],
    ["Cobros", state.collections.length],
    ["Inversiones y movimientos", state.investments.length + state.investmentMovements.length],
    ["Caja", state.cashMovements.length],
    ["Documentos", state.documents.length],
  ] as const;
  return (
    <div className="anim-fade">
      <PageHeader title="Respaldo y migración" subtitle="Visualización conceptual del respaldo y de la futura migración desde Access" meta={<Badge tone="warn">Vista conceptual · nada se ejecuta</Badge>} actions={<Button variant="primary" icon={Route} onClick={() => setOpen(true)}>Ver plan de migración</Button>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Último respaldo de ejemplo" icon={Archive}>
          <p className="tnum text-[22px] font-semibold">24 nov 2026 · 19:05</p>
          <p className="text-[12.5px] text-muted">Respaldo ficticio de la base de demostración.</p>
        </SectionCard>
        <SectionCard title="Historial" icon={History}>
          <ul className="space-y-1.5 text-[13px]">
            {["24 nov 2026", "17 nov 2026", "10 nov 2026"].map((d) => (
              <li key={d} className="flex justify-between">
                <span>{d}</span>
                <span className="text-muted">Ejemplo</span>
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="Migración prevista" icon={GitCompareArrows}>
          <p className="text-[22px] font-semibold">Pendiente</p>
          <p className="text-[12.5px] text-muted">Sujeta a la decisión de los socios. 0 de 5 etapas iniciadas.</p>
        </SectionCard>
      </div>
      <Card className="mt-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-[15px] font-semibold">
            <ShieldCheck size={17} className="text-primary" /> Control de la información
          </p>
          <Badge tone="info">Acordado en la reunión · por formalizar en la propuesta</Badge>
        </div>
        <ul className="mt-3 grid gap-2 text-[13px] text-ink-2 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Código fuente", "Se entrega a Apsara; cualquier programador podrá dar mantenimiento."],
            ["Base de datos", "Bajo control de Apsara, con respaldos sin borrar historial."],
            ["Cuentas y credenciales", "Creadas con correos de Apsara."],
            ["Sin recaptura", "Se aprovechan los datos actuales de Access y se concilian saldos."],
          ].map(([t, d]) => (
            <li key={t} className="rounded-lg border border-line bg-canvas/60 px-3 py-2.5">
              <p className="font-semibold text-ink">{t}</p>
              <p className="mt-0.5 text-[12.5px]">{d}</p>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="mt-4 p-4">
        <p className="mb-3 flex items-center gap-2 text-[15px] font-semibold">
          <Database size={17} className="text-primary" /> Conjuntos de datos
        </p>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-[13px]">
            <caption className="sr-only">Conjuntos de datos y estado de validación</caption>
            <thead className="bg-[#f6f8f9] text-[12px] text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left font-semibold">Conjunto</th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold">Registros en la demo</th>
                <th scope="col" className="px-4 py-2.5 text-left font-semibold">Origen futuro</th>
                <th scope="col" className="px-4 py-2.5 text-left font-semibold">Estado</th>
                <th scope="col" className="px-4 py-2.5 text-left font-semibold">Validación</th>
              </tr>
            </thead>
            <tbody>
              {sets.map(([n, c]) => (
                <tr key={n} className="border-t border-line-soft">
                  <td className="px-4 py-2.5 font-medium">{n}</td>
                  <td className="tnum px-4 py-2.5 text-right">{integer(c)}</td>
                  <td className="px-4 py-2.5 text-ink-2">Tablas Access (por identificar)</td>
                  <td className="px-4 py-2.5"><Badge tone="future">Pendiente</Badge></td>
                  <td className="px-4 py-2.5"><Badge tone="warn">Por validar con Apsara</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Notice className="mt-3">No se ejecutan respaldos ni se cargan archivos de producción. Las cifras corresponden únicamente a los datos ficticios de esta demo.</Notice>
      </Card>
      <Drawer open={open} onOpenChange={setOpen} title="Plan de migración" description="Etapas propuestas · todas pendientes">
        <ol className="relative space-y-5 border-l border-line pl-6">
          {STAGES.map(([t, d], i) => (
            <li key={t}>
              <span className="absolute -left-[11px] flex h-[22px] w-[22px] items-center justify-center rounded-full border border-line bg-white text-[11px] font-semibold text-muted">{i + 1}</span>
              <p className="flex items-center gap-2 text-[14px] font-semibold">
                {t} <Badge tone="future">Pendiente</Badge>
              </p>
              <p className="mt-0.5 text-[13px] text-ink-2">{d}</p>
            </li>
          ))}
        </ol>
        <Notice className="mt-6">Requisito de Apsara: aprovechar los datos existentes sin recapturarlos y verificar que saldos, pagos, intereses, moratorios y prorrateos coincidan tras la migración.</Notice>
      </Drawer>
    </div>
  );
}
