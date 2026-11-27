"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Download, Printer } from "lucide-react";
import { useToast } from "@/components/overlay";
import { Button, Card, EmptyState } from "@/components/ui";
import { Monogram } from "@/components/layout/logo";
import { CUTOFF_LABEL, cn, money } from "@/lib/format";
import { exportCsv } from "@/lib/export";
import type { DemoState, ContextFilter } from "@/lib/types";
import { interestMatrix } from "./reports";

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export function InterestMatrix({ state, year, ctx }: { state: DemoState; year: string; ctx: ContextFilter }) {
  const toast = useToast();
  const rows = useMemo(() => interestMatrix(state, year, ctx), [state, year, ctx]);
  const monthTotals = MONTHS.map((_, m) => rows.reduce((x, r) => x + (r.cells[m] && r.cells[m]!.state !== "pagado" ? r.cells[m]!.amount : 0), 0));
  const total = rows.reduce((x, r) => x + r.pending, 0);
  const dd = (iso: string) => `${iso.slice(8)}-${MONTHS[Number(iso.slice(5, 7)) - 1].toLowerCase()}`;

  return (
    <Card className="p-4 sm:p-6 print:border-0 print:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <Monogram size={36} />
          <div>
            <p className="font-serif text-[20px] font-semibold">Intereses pendientes de cobro {year}</p>
            <p className="text-[12.5px] text-muted">
              Al {CUTOFF_LABEL} · {rows.length} créditos · pendiente {money(total)}
            </p>
          </div>
        </div>
        <div className="no-print flex gap-2">
          <Button size="sm" icon={Printer} onClick={() => window.print()}>
            Imprimir
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={Download}
            onClick={() => {
              exportCsv(`intereses-pendientes-${year}-demo`, ["Clave", "Cliente", ...MONTHS, "Total pendiente"], rows.map((r) => [r.key, r.client, ...r.cells.map((c) => (c ? (c.amount / 100).toFixed(2) : "")), (r.pending / 100).toFixed(2)]));
              toast({ title: "Exportación generada", body: `CSV con ${rows.length} filas ficticias.` });
            }}
          >
            Exportar CSV
          </Button>
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Sin intereses programados" description="No hay intereses en el año y contexto seleccionados." />
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-[11.5px]">
            <caption className="sr-only">Intereses pendientes de cobro {year}</caption>
            <thead className="bg-[#09242B] text-white">
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-[#09242B] px-2.5 py-2 text-left font-semibold">
                  Clave
                </th>
                <th scope="col" className="px-2.5 py-2 text-left font-semibold">
                  Cliente
                </th>
                {MONTHS.map((m) => (
                  <th key={m} scope="col" className="px-2 py-2 text-right font-semibold">
                    {m}
                  </th>
                ))}
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.creditId} className="border-t border-line-soft align-top">
                  <td className="sticky left-0 whitespace-nowrap bg-white px-2.5 py-1.5 font-semibold">
                    <Link href={`/creditos/${r.creditId}?tab=cuotas`} className="text-primary hover:underline">
                      {r.key}
                    </Link>
                  </td>
                  <td className="max-w-[180px] truncate px-2.5 py-1.5">{r.client}</td>
                  {r.cells.map((c, i) => (
                    <td key={i} className={cn("tnum whitespace-nowrap px-2 py-1.5 text-right", c?.state === "pagado" && "text-muted line-through decoration-muted/40", c?.state === "vencido" && "bg-bad-bg/50 text-bad")}>
                      {c ? (
                        <>
                          <span className="block">{(c.amount / 100).toLocaleString("es-MX", { minimumFractionDigits: 2 })}</span>
                          <span className="block text-[10px] opacity-70">{dd(c.due)}</span>
                        </>
                      ) : (
                        ""
                      )}
                    </td>
                  ))}
                  <td className="tnum px-2.5 py-1.5 text-right font-semibold">{money(r.pending)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#eef3f2] font-semibold">
              <tr>
                <td className="sticky left-0 bg-[#eef3f2] px-2.5 py-2" colSpan={2}>
                  Total pendiente
                </td>
                {monthTotals.map((t, i) => (
                  <td key={i} className="tnum px-2 py-2 text-right">
                    {t ? (t / 100).toLocaleString("es-MX", { maximumFractionDigits: 0 }) : ""}
                  </td>
                ))}
                <td className="tnum px-2.5 py-2 text-right">{money(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-4 text-[11.5px] text-ink-2">
        <span>Tachado: interés pagado</span>
        <span className="text-bad">Rojo: vencido sin pagar</span>
        <span>Normal: pendiente por vencer</span>
      </div>
    </Card>
  );
}
