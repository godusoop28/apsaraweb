"use client";

import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileDown, Printer } from "lucide-react";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, DefList, EmptyState, LinkButton, Notice } from "@/components/ui";
import { DOC_LABEL, DocumentSheet, docEntity, docExists, parseDocId } from "@/features/documents/sheet";
import { useDemo } from "@/lib/store";

export default function DocumentPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { state } = useDemo();
  const parsed = parseDocId(id);
  if (!parsed || !docExists(state, parsed.type, parsed.sourceId))
    return (
      <Card className="mt-8">
        <EmptyState icon={AlertTriangle} title="Documento no encontrado" description="El documento no existe en los datos de demostración." action={<LinkButton href="/documentos" variant="primary">Volver a documentos</LinkButton>} />
      </Card>
    );
  const { type, sourceId } = parsed;
  const related =
    type === "solicitud" || type === "pagare" || type === "estado-credito"
      ? `/creditos/${sourceId}`
      : type === "recibo-cobro"
        ? `/cobranza/${sourceId}`
        : type === "estado-inversion"
          ? `/inversiones/${sourceId}`
          : type === "recibo-inversion"
            ? `/inversiones/${state.investmentMovements.find((m) => m.id === sourceId)?.investmentId}`
            : `/caja/corte?fecha=${sourceId}`;

  return (
    <div className="anim-fade">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => router.back()} aria-label="Volver" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </button>
          <div>
            <h1 className="font-serif text-[26px] font-semibold leading-tight">{DOC_LABEL[type]}</h1>
            <p className="text-[13px] text-ink-2">{docEntity(state, type, sourceId)}</p>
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
            <Badge tone="warn">Sin validez</Badge>
            <Badge>Datos ficticios</Badge>
          </div>
          <Notice className="mt-3">Esqueleto visual. Los textos legales definitivos provienen de las plantillas autorizadas de Apsara.</Notice>
        </Card>
        <div className="sheet-wrap min-w-0 overflow-x-auto rounded-xl bg-[#e7ecee] p-2 sm:p-4 print:bg-white print:p-0">
          <DocumentSheet state={state} type={type} sourceId={sourceId} />
        </div>
      </div>
    </div>
  );
}
