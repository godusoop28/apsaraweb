"use client";

import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { FileSignature, FileSpreadsheet, FileText, Receipt, ScrollText, Wallet, Landmark } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Badge, Card, LinkButton, PageHeader, StatusBadge, Tabs } from "@/components/ui";
import { DOC_LABEL, docEntity } from "@/features/documents/sheet";
import { CUTOFF, addDays, fdate } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { DocType, DocumentRecord } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

const TEMPLATES: { type: DocType; icon: typeof FileText; desc: string; origin: "Flujo actual" | "Propuesta"; sample: string }[] = [
  { type: "solicitud", icon: ScrollText, desc: "Generales del cliente, crédito solicitado, aval y garantías.", origin: "Flujo actual", sample: "solicitud--cr21" },
  { type: "pagare", icon: FileSignature, desc: "Esqueleto visual del pagaré con datos del crédito.", origin: "Flujo actual", sample: "pagare--cr01" },
  { type: "estado-credito", icon: FileText, desc: "Saldos, vencidos, moratorios y tabla de pagos.", origin: "Flujo actual", sample: "estado-credito--cr01" },
  { type: "recibo-cobro", icon: Receipt, desc: "Comprobante por cobro con distribución del pago.", origin: "Propuesta", sample: "" },
  { type: "estado-inversion", icon: FileSpreadsheet, desc: "Aportaciones, rendimientos, retiros y saldo de capital.", origin: "Propuesta", sample: "estado-inversion--in01" },
  { type: "recibo-inversion", icon: Wallet, desc: "Recibo de pago de rendimiento o retiro de capital.", origin: "Propuesta", sample: "" },
  { type: "corte-caja", icon: Landmark, desc: "Resumen imprimible del corte diario de caja.", origin: "Propuesta", sample: `corte-caja--${addDays(CUTOFF, -1)}` },
];

export default function DocumentosPage() {
  const { state } = useDemo();
  const router = useRouter();
  const [f, setF] = useQueryState({ tab: "plantillas", q: "", tipo: "", periodo: "" });
  const lastCol = state.collections[state.collections.length - 1];
  const lastRend = [...state.investmentMovements].reverse().find((m) => m.type !== "Aportación");

  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.documents.filter((d) => (!f.tipo || d.type === f.tipo) && (!f.periodo || d.date.startsWith(f.periodo)) && (!t || docEntity(state, d.type, d.sourceId).toLowerCase().includes(t)));
  }, [state, f.q, f.tipo, f.periodo]);

  return (
    <div className="anim-fade">
      <PageHeader title="Documentos" subtitle="Plantillas internas y documentos de ejemplo generados con datos ficticios" />
      <Card className="p-4">
        <Tabs
          value={f.tab as "plantillas" | "generados"}
          onChange={(v) => setF({ tab: v })}
          tabs={[
            { value: "plantillas", label: "Plantillas", count: TEMPLATES.length },
            { value: "generados", label: "Documentos de ejemplo", count: state.documents.length },
          ]}
        />
        {f.tab === "plantillas" ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {TEMPLATES.map((t) => {
              const sample = t.sample || (t.type === "recibo-cobro" ? `recibo-cobro--${lastCol.id}` : `recibo-inversion--${lastRend?.id}`);
              const Icon = t.icon;
              return (
                <Card key={t.type} className="flex flex-col p-4 transition-shadow hover:shadow-[var(--shadow-pop)]">
                  <div className="flex items-start justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Icon size={20} strokeWidth={1.8} />
                    </span>
                    <Badge tone={t.origin === "Flujo actual" ? "ok" : "info"}>{t.origin}</Badge>
                  </div>
                  <p className="mt-3 text-[14.5px] font-semibold text-ink">{DOC_LABEL[t.type]}</p>
                  <p className="mt-1 flex-1 text-[12.5px] text-muted">{t.desc}</p>
                  <LinkButton size="sm" href={`/documentos/${sample}`} className="mt-3 self-start">
                    Vista previa
                  </LinkButton>
                </Card>
              );
            })}
          </div>
        ) : (
          <>
            <FilterBar className="my-4">
              <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Cliente, inversionista o folio…" />
              <MiniSelect label="Tipo" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, ...Object.entries(DOC_LABEL).map(([value, label]) => ({ value, label }))]} />
              <MiniSelect label="Periodo" value={f.periodo} onChange={(v) => setF({ periodo: v })} options={[{ value: "", label: "Todos" }, { value: "2026-11", label: "Noviembre 2026" }, { value: "2026-10", label: "Octubre 2026" }]} />
            </FilterBar>
            <DataTable<DocumentRecord>
              caption="Documentos de ejemplo"
              rows={rows}
              rowKey={(d) => d.id}
              onRowClick={(d) => router.push(`/documentos/${d.id}`)}
              columns={[
                { key: "t", header: "Tipo", sort: (d) => d.type, render: (d) => <span className="font-medium">{DOC_LABEL[d.type]}</span> },
                { key: "e", header: "Entidad relacionada", render: (d) => <span className="block max-w-[280px] truncate">{docEntity(state, d.type, d.sourceId)}</span> },
                { key: "f", header: "Fecha", sort: (d) => d.date, render: (d) => fdate(d.date) },
                { key: "v", header: "Versión", render: (d) => d.version },
                { key: "s", header: "Estado", render: (d) => <StatusBadge status={d.status} /> },
                { key: "a", header: <span className="sr-only">Acción</span>, align: "right", render: (d) => <LinkButton size="sm" href={`/documentos/${d.id}`}>Vista previa</LinkButton> },
              ]}
            />
          </>
        )}
      </Card>
    </div>
  );
}
