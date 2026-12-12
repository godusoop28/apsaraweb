"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FilePlus2, FileSignature, FileSpreadsheet, FileText, FolderOpen, Landmark, Receipt, ScrollText, Wallet } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Badge, Button, Card, Notice, PageHeader, StatusBadge, Tabs } from "@/components/ui";
import { CATEGORY_LABEL, DEMO_MARK, DOC_CATEGORY, DOC_LABEL, docEntity, type DocCategory } from "@/features/documents/sheet";
import { addDays, addMonths, CUTOFF, fdate, monthLabel, monthStart } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { DocType, DocumentRecord } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";
import { OfficialDocsCenter } from "@/features/documents/official-docs";

const ICON: Record<DocType, typeof FileText> = {
  solicitud: ScrollText,
  expediente: FolderOpen,
  pagare: FileSignature,
  "contrato-credito": FileSignature,
  "contrato-inversion": FileSignature,
  "recibo-cobro": Receipt,
  "recibo-inversion": Wallet,
  "estado-credito": FileText,
  "estado-inversion": FileSpreadsheet,
  "corte-caja": Landmark,
};
const DESC: Record<DocType, string> = {
  solicitud: "Generales del cliente, crédito solicitado, aval y garantías.",
  expediente: "Carátula con el checklist documental del expediente.",
  pagare: "Plantilla visual del pagaré con datos del crédito (sin texto legal).",
  "contrato-credito": "Espacios para declaraciones y cláusulas; datos del crédito.",
  "contrato-inversion": "Condiciones de la inversión y beneficiarios; sin texto jurídico.",
  "recibo-cobro": "Comprobante del cobro con desglose de capital, interés, moratorio y otros.",
  "recibo-inversion": "Pago de rendimiento o retiro con importe bruto, impuestos opcionales y neto.",
  "estado-credito": "Saldos, vencidos, moratorios y tabla de pagos.",
  "estado-inversion": "Aportaciones, rendimientos, retiros y saldo de capital.",
  "corte-caja": "Resumen imprimible del corte diario de caja.",
};
const CATS: (DocCategory | "todas")[] = ["todas", "expedientes", "contratos", "recibos", "estados", "cortes"];

export default function DocumentosPage() {
  const { state, prefs, company } = useDemo();
  const router = useRouter();
  const [f, setF] = useQueryState({ cat: "todas", q: "", tipo: "", periodo: "" });
  const cat = f.cat as DocCategory | "todas";
  const types = (Object.keys(DOC_LABEL) as DocType[]).filter((t) => (cat === "todas" || DOC_CATEGORY[t] === cat) && (t !== "corte-caja" || state.cashMovements.length > 0));

  const sampleFor = (t: DocType): string | undefined => {
    const c = state.credits[0];
    const i = state.investments[0];
    if (t === "recibo-cobro") return state.collections.length ? `recibo-cobro--${state.collections[state.collections.length - 1].id}` : undefined;
    if (t === "recibo-inversion") {
      const m = [...state.investmentMovements].reverse().find((x) => x.type === "Rendimiento");
      return m ? `recibo-inversion--${m.id}` : undefined;
    }
    if (t === "estado-inversion" || t === "contrato-inversion") return i ? `${t}--${i.id}` : undefined;
    if (t === "corte-caja") {
      const cid = state.cashMovements[0]?.companyId;
      return cid ? `corte-caja--${cid}~${addDays(CUTOFF, -1)}` : undefined;
    }
    return c ? `${t}--${c.id}` : undefined;
  };

  const [gen, setGen] = useState<{ type: DocType; source: string }>({ type: "solicitud", source: "" });
  const investmentDoc = gen.type === "estado-inversion" || gen.type === "contrato-inversion";
  const sources = investmentDoc ? state.investments.map((i) => ({ value: i.id, label: `${i.key} · ${state.investors.find((x) => x.id === i.investorId)?.name}` })) : state.credits.map((c) => ({ value: c.id, label: `${c.key} · ${state.clients.find((x) => x.id === c.clientId)?.name}` }));
  const source = sources.some((x) => x.value === gen.source) ? gen.source : sources[0]?.value ?? "";

  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.documents.filter((d) => (cat === "todas" || DOC_CATEGORY[d.type] === cat) && (!f.tipo || d.type === f.tipo) && (!f.periodo || d.date.startsWith(f.periodo)) && (!t || docEntity(state, d.type, d.sourceId).toLowerCase().includes(t)));
  }, [state, cat, f.q, f.tipo, f.periodo]);

  return (
    <div className="anim-fade">
      <PageHeader title={cat === "todas" ? "Expedientes y documentos" : CATEGORY_LABEL[cat]} subtitle={`Gestor documental visual por expediente · ${company ? company.shortName : "ambas empresas"} · todos los documentos llevan la marca “${DEMO_MARK}”`} />
      <Tabs value={cat} onChange={(v) => setF({ cat: v, tipo: "" })} tabs={CATS.map((c) => ({ value: c, label: c === "todas" ? "Todas" : CATEGORY_LABEL[c], count: c === "todas" ? state.documents.length : state.documents.filter((d) => DOC_CATEGORY[d.type] === c).length }))} />

      <div className="mt-3">
        <OfficialDocsCenter />
      </div>
      <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-3">
            {types.map((t) => {
              const Icon = ICON[t];
              const sample = sampleFor(t);
              return (
                <Card key={t} className="flex flex-col p-3">
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-bg text-info">
                      <Icon size={17} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold">{DOC_LABEL[t]}</p>
                      <p className="text-[11.5px] text-muted">{CATEGORY_LABEL[DOC_CATEGORY[t]]}</p>
                    </div>
                  </div>
                  <p className="mt-2 flex-1 text-[12px] text-ink-2">{DESC[t]}</p>
                  {sample ? (
                    <Link href={`/documentos/${sample}`} className="mt-2 text-[12px] font-semibold text-primary hover:underline">
                      Vista previa tamaño carta →
                    </Link>
                  ) : (
                    <span className="mt-2 text-[12px] text-muted">Sin registro de ejemplo en esta empresa</span>
                  )}
                </Card>
              );
            })}
          </div>
          <Card className="p-3">
            <FilterBar className="mb-2">
              <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Expediente, cliente, folio…" />
              <MiniSelect label="Tipo" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, ...types.map((t) => ({ value: t, label: DOC_LABEL[t] }))]} />
              <MiniSelect label="Periodo" value={f.periodo} onChange={(v) => setF({ periodo: v })} options={[{ value: "", label: "Todos" }, { value: CUTOFF.slice(0, 7), label: monthLabel(CUTOFF.slice(0, 7)) }, { value: addMonths(monthStart(), -1).slice(0, 7), label: monthLabel(addMonths(monthStart(), -1).slice(0, 7)) }, { value: CUTOFF.slice(0, 4), label: CUTOFF.slice(0, 4) }]} />
            </FilterBar>
            <DataTable<DocumentRecord>
              caption="Documentos generados"
              rows={rows}
              rowKey={(d) => d.id}
              onRowClick={(d) => router.push(`/documentos/${d.id}`)}
              initialSort={{ key: "f", dir: "desc" }}
              columns={[
                { key: "t", header: "Documento", sort: (d) => DOC_LABEL[d.type], render: (d) => <span className="font-medium">{DOC_LABEL[d.type]}</span> },
                ...(prefs.company === "consolidado" ? [{ key: "e", header: "Empresa", render: (d: DocumentRecord) => <CompanyBadge id={d.companyId} /> }] : []),
                { key: "c", header: "Categoría", render: (d) => <Badge tone="neutral">{CATEGORY_LABEL[DOC_CATEGORY[d.type]]}</Badge> },
                { key: "en", header: "Expediente / folio", render: (d) => <span className="block max-w-[260px] truncate">{docEntity(state, d.type, d.sourceId)}</span> },
                { key: "f", header: "Fecha", sort: (d) => d.date, render: (d) => fdate(d.date) },
                { key: "v", header: "Versión", render: (d) => d.version },
                { key: "s", header: "Estado", render: (d) => <StatusBadge status={d.status === "Pendiente" ? "En revisión" : d.status} label={d.status} /> },
              ]}
            />
          </Card>
        </div>

        <Card className="h-fit p-3 xl:sticky xl:top-0">
          <div className="flex items-center gap-2">
            <FilePlus2 size={16} className="text-primary" aria-hidden />
            <h2 className="text-[13.5px] font-semibold">Generar desde plantilla</h2>
          </div>
          <p className="mt-0.5 text-[12px] text-muted">Se elige la plantilla y el expediente; el sistema vacía los datos del cliente y del crédito o inversión.</p>
          <div className="mt-3 grid gap-2.5">
            <MiniSelect label="Plantilla" value={gen.type} onChange={(v) => setGen({ type: v as DocType, source: "" })} options={(["solicitud", "contrato-credito", "pagare", "estado-credito", "expediente", "contrato-inversion", "estado-inversion"] as DocType[]).map((t) => ({ value: t, label: DOC_LABEL[t] }))} />
            <MiniSelect label={investmentDoc ? "Inversión" : "Crédito"} value={source} onChange={(v) => setGen({ ...gen, source: v })} options={sources} />
            <Button variant="primary" icon={FilePlus2} disabled={!source} onClick={() => router.push(`/documentos/${gen.type}--${source}`)}>
              Generar vista previa
            </Button>
          </div>
          <Notice tone="warn" className="mt-3">
            No se inventan textos jurídicos: contratos y pagarés son plantillas visuales con espacios. La redacción definitiva usará los documentos que el cliente autorice y valide.
          </Notice>
        </Card>
      </div>
    </div>
  );
}
