"use client";

import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileDown, Printer } from "lucide-react";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, DefList, EmptyState, LinkButton, Notice } from "@/components/ui";
import { CompanyBadge } from "@/components/company";
import { DEMO_MARK, DOC_LABEL, DocumentSheet, docCompany, docEntity, docExists, parseDocId } from "@/features/documents/sheet";
import { useDemo } from "@/lib/store";

export default function DocumentPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { state, fullState, setPrefs } = useDemo();
  const parsed = parseDocId(id);
  if (!parsed || !docExists(state, parsed.type, parsed.sourceId)) {
    const other = parsed && docExists(fullState, parsed.type, parsed.sourceId) ? docCompany(fullState, parsed.type, parsed.sourceId) : undefined;
    return (
      <Card className="mt-8">
        <EmptyState
          icon={AlertTriangle}
          title={other ? "Documento de otra empresa" : "Documento no encontrado"}
          description={other ? `Pertenece a ${other.toUpperCase()}. Por aislamiento no se muestra en la empresa activa.` : "El documento no existe en los datos de demostración."}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {other && <Button variant="primary" onClick={() => setPrefs({ company: other })}>Cambiar a {other.toUpperCase()}</Button>}
              <LinkButton href="/documentos">Volver a documentos</LinkButton>
            </div>
          }
        />
      </Card>
    );
  }
  const { type, sourceId } = parsed;
  const cid = docCompany(state, type, sourceId);
  const related =
    type === "solicitud" || type === "pagare" || type === "estado-credito" || type === "contrato-credito" || type === "expediente"
      ? `/creditos/${sourceId}`
      : type === "recibo-cobro"
        ? `/cobranza/${sourceId}`
        : type === "estado-inversion" || type === "contrato-inversion"
          ? `/inversiones/${sourceId}`
          : type === "recibo-inversion"
            ? `/inversiones/${state.investmentMovements.find((m) => m.id === sourceId)?.investmentId}`
            : `/caja/corte?fecha=${sourceId.split("~").pop()}`;

  return (
    <div className="anim-fade">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => router.back()} aria-label="Volver" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </button>
          <div>
            <h1 className="font-serif text-[26px] font-semibold leading-tight">{DOC_LABEL[type]}</h1>
            <p className="flex items-center gap-2 text-[13px] text-ink-2">{cid && <CompanyBadge id={cid} />} {docEntity(state, type, sourceId)}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <LinkButton href={related}>Ver registro relacionado</LinkButton>
          <Button icon={FileDown} onClick={() => toast({ title: "Vista previa de plantilla Word", body: "La exportación a Word se implementará con las plantillas autorizadas. Usa Imprimir › Guardar como PDF.", tone: "info" })}>
            Plantilla Word
          </Button>
          <Button variant="primary" icon={Printer} onClick={() => window.print()}>
            Imprimir / PDF
          </Button>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[250px_minmax(0,1fr)]">
        <Card className="no-print h-fit p-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Variables del documento</p>
          <DefList
            className="mt-3"
            items={[
              ["Tipo", DOC_LABEL[type]],
              ["Entidad", docEntity(state, type, sourceId)],
              ["Formato", "Carta (8.5 × 11 in)"],
              ["Fuente de datos", "Fixtures de demostración"],
            ]}
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone="bad">{DEMO_MARK}</Badge>
            <Badge>Datos ficticios</Badge>
          </div>
          <Notice className="mt-3">Plantilla visual. La redacción definitiva usará los documentos que el cliente autorice y valide.</Notice>
        </Card>
        <div className="sheet-wrap min-w-0 overflow-x-auto rounded-xl bg-[#e7ecee] p-2 sm:p-4 print:bg-white print:p-0">
          <DocumentSheet state={state} type={type} sourceId={sourceId} />
        </div>
      </div>
    </div>
  );
}
