"use client";

import { useMemo, useState } from "react";
import { DataTable } from "@/components/data-table";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, Input, Select } from "@/components/ui";
import { fdateShort, money } from "@/lib/format";
import { KIND_LABEL } from "@/lib/schedule";
import { useDemo } from "@/lib/store";
import type { ConceptKind } from "@/lib/types";
import { usePerm } from "@/lib/use-perm";
import { ListChecks } from "lucide-react";

/**
 * Cargos sueltos de Access (cobros con IdDocumento = 0): se conservan con su importe original.
 * La revisión sólo reclasifica el concepto (GPS, seguro, gastos…) y deja constancia en bitácora.
 */
export function ExtrasReview() {
  const { state, actions } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const [onlyPending, setOnlyPending] = useState(true);
  const [edit, setEdit] = useState<Record<string, { kind: ConceptKind; note: string }>>({});
  const rows = useMemo(
    () =>
      state.collections.flatMap((c) =>
        (c.extras ?? [])
          .filter((e) => e.legacyReview || e.review || (c.operator === "Sistema Access" && (e.kind ?? "otro") === "otro"))
          .map((e) => ({ c, e, credit: state.credits.find((x) => x.id === c.creditId), key: `${c.id}|${e.id}` })),
      ),
    [state],
  );
  const list = onlyPending ? rows.filter((r) => !r.e.review) : rows;
  const canEdit = can("Cobranza", "editar");
  return (
    <Card className="mt-4 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[14px] font-semibold">Cargos sueltos de Access por revisar</p>
          <p className="text-[12.5px] text-muted">Cobros sin partida de cuota (IdDocumento = 0). El importe y el recibo no cambian: sólo se clasifica el concepto.</p>
        </div>
        <Select aria-label="Mostrar" value={onlyPending ? "p" : "t"} onChange={(e) => setOnlyPending(e.target.value === "p")} className="w-[180px]">
          <option value="p">Sólo pendientes</option>
          <option value="t">Todos (incluye revisados)</option>
        </Select>
      </div>
      <DataTable
        caption="Cargos sueltos"
        rows={list}
        rowKey={(r) => r.key}
        empty={<EmptyState icon={ListChecks} title="Sin cargos por revisar" description="Todos los cargos sueltos migrados están clasificados." />}
        columns={[
          { key: "f", header: "Fecha", sort: (r) => r.c.paidAt, render: (r) => fdateShort(r.c.paidAt) },
          { key: "fo", header: "Recibo", render: (r) => r.c.folio },
          { key: "cr", header: "Expediente", render: (r) => r.credit?.key ?? "—" },
          { key: "co", header: "Concepto original", render: (r) => r.e.label || <span className="text-muted">(sin concepto en Access)</span> },
          { key: "im", header: "Importe", align: "right", render: (r) => <span className="tnum">{money(r.e.cents)}</span> },
          { key: "k", header: "Clasificación", render: (r) => (r.e.review ? <Badge tone="ok">{KIND_LABEL[r.e.kind ?? "otro"]}</Badge> : <Badge tone="warn">{KIND_LABEL[r.e.kind ?? "otro"]}</Badge>) },
          {
            key: "a",
            header: "",
            render: (r) =>
              r.e.review ? (
                <span className="text-[12px] text-muted" title={r.e.review.note}>
                  {r.e.review.by} · {r.e.review.at.slice(0, 10)}
                </span>
              ) : canEdit ? (
                <div className="flex items-center gap-1.5">
                  <Select aria-label="Nueva clasificación" value={edit[r.key]?.kind ?? r.e.kind ?? "otro"} onChange={(ev) => setEdit({ ...edit, [r.key]: { kind: ev.target.value as ConceptKind, note: edit[r.key]?.note ?? "" } })} className="w-[130px]">
                    {(["gps", "seguro", "gastos", "interes", "capital", "otro"] as ConceptKind[]).map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABEL[k]}
                      </option>
                    ))}
                  </Select>
                  <Input aria-label="Motivo" placeholder="Motivo" value={edit[r.key]?.note ?? ""} onChange={(ev) => setEdit({ ...edit, [r.key]: { kind: edit[r.key]?.kind ?? r.e.kind ?? "otro", note: ev.target.value } })} className="w-[160px]" />
                  <Button
                    size="sm"
                    disabled={(edit[r.key]?.note ?? "").trim().length < 3}
                    onClick={() => {
                      const v = edit[r.key];
                      const res = actions.reviewCollectionExtra(r.c.id, r.e.id, { kind: v?.kind ?? r.e.kind ?? "otro", note: v?.note ?? "" });
                      if (!res.ok) toast({ tone: "bad", title: "No se guardó", body: res.reason });
                    }}
                  >
                    Guardar
                  </Button>
                </div>
              ) : null,
          },
        ]}
      />
    </Card>
  );
}
