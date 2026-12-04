"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Banknote, FileDown, Layers, Percent, ReceiptText, Scale } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Button, Card, EmptyState, KpiCard, Notice, Select, StatusBadge } from "@/components/ui";
import { fdateShort, money } from "@/lib/format";
import { clientFinancials, type ClientCreditRow } from "@/lib/finance";
import { useDemo } from "@/lib/store";
import { reportClientSummary, reportFilterFields } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";

const STATUSES = ["Todos", "Activo", "En mora", "Liquidado", "Cancelado", "Reestructurado"];

/** Historial financiero del cliente (§5): adeudo por concepto, sin duplicar moratorios. */
export function ClientFinancialHistory({ clientId }: { clientId: string }) {
  const { state } = useDemo();
  const router = useRouter();
  const fin = useMemo(() => clientFinancials(state, clientId), [state, clientId]);
  const [status, setStatus] = useState("Todos");
  const [summary, setSummary] = useState(false);
  const rows = status === "Todos" ? fin.rows : fin.rows.filter((r) => r.status === status);
  const t = fin.total;
  const build = useCallback((o: { type: string; extra: Record<string, string> }, meta: Parameters<typeof reportClientSummary>[3]) => reportClientSummary(state, clientId, o.type === "vigentes", meta, o.extra), [state, clientId]);
  const fields = useMemo(() => [{ key: "credit", label: "Crédito", options: [{ value: "todos", label: "Todos sus créditos" }, ...fin.rows.map((r) => ({ value: r.summary.credit.id, label: `${r.summary.credit.key} · ${r.status}` }))] }, ...reportFilterFields(state, ["creditType", "mode", "channel"])], [state, fin]);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard label="Capital pendiente" value={money(t.capital)} icon={Banknote} tone="info" />
        <KpiCard label="Intereses pendientes" value={money(t.interest)} icon={Percent} tone={t.interest ? "warn" : "ok"} sub={t.interestFuture ? `Programados a futuro: ${money(t.interestFuture)}` : "Exigibles a la fecha"} />
        <KpiCard label="Gastos pendientes" value={money(t.expenses)} icon={ReceiptText} tone={t.expenses ? "warn" : "ok"} />
        <KpiCard label="Adeudo total" value={money(t.total)} icon={Scale} tone={t.total ? "bad" : "ok"} sub={`Moratorios ${money(t.late)}${t.vat ? ` · IVA ${money(t.vat)}` : ""}${t.other ? ` · Otros ${money(t.other)}` : ""}`} />
        <KpiCard label="Créditos vigentes" value={String(fin.activeCount)} icon={Layers} tone="info" sub={`${fin.rows.length} en total`} />
      </div>
      {t.lateEstimated > 0 && (
        <Notice tone="warn" icon={AlertTriangle}>
          Moratorio estimado con la regla de Access (saldo vencido × tasa moratoria después de 10 días): {money(t.lateEstimated)}. Se muestra por separado y no se suma al adeudo hasta validarse.
        </Notice>
      )}
      <Card className="p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <p className="text-[13px] font-semibold">Créditos</p>
          <Select aria-label="Estatus" className="ml-auto w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Button icon={FileDown} onClick={() => setSummary(true)}>
            Generar resumen financiero
          </Button>
        </div>
        <DataTable<ClientCreditRow>
          caption="Créditos del cliente"
          rows={rows}
          rowKey={(r) => r.summary.credit.id}
          paginate={false}
          empty={<EmptyState title="Sin créditos con este estatus" />}
          columns={[
            { key: "k", header: "Clave", sort: (r) => r.summary.credit.key, render: (r) => <span className="font-semibold text-primary">{r.summary.credit.key}</span> },
            { key: "f", header: "Fecha", sort: (r) => r.summary.credit.startDate, render: (r) => fdateShort(r.summary.credit.startDate) },
            { key: "m", header: "Monto", align: "right", sort: (r) => r.summary.credit.principalCents, render: (r) => <span className="tnum">{money(r.summary.credit.principalCents)}</span> },
            { key: "c", header: "Saldo capital", align: "right", sort: (r) => r.debt.capital, render: (r) => <span className="tnum">{money(r.debt.capital)}</span> },
            { key: "i", header: "Intereses", align: "right", sort: (r) => r.debt.interest, render: (r) => <span className="tnum">{money(r.debt.interest)}</span> },
            { key: "g", header: "Gastos", align: "right", sort: (r) => r.debt.expenses, render: (r) => <span className="tnum">{money(r.debt.expenses)}</span> },
            { key: "mo", header: "Moratorios", align: "right", sort: (r) => r.debt.late, render: (r) => <span className="tnum">{money(r.debt.late)}</span> },
            { key: "a", header: "Adeudo", align: "right", sort: (r) => r.debt.total, render: (r) => <span className="tnum font-semibold">{money(r.debt.total)}</span> },
            { key: "p", header: "Próximo vencimiento", sort: (r) => r.nextDue?.date ?? "9", render: (r) => (r.nextDue ? `${fdateShort(r.nextDue.date)} · ${money(r.nextDue.amount)}` : "—") },
            { key: "s", header: "Estado", sort: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
            {
              key: "x",
              header: "",
              render: (r) => (
                <div className="flex justify-end gap-2 text-[12.5px] font-semibold">
                  <Link className="text-primary hover:underline" href={`/creditos/${r.summary.credit.id}?tab=estado-cuenta`}>
                    Estado de cuenta
                  </Link>
                  {r.debt.total > 0 && (
                    <button type="button" className="text-primary hover:underline" onClick={() => router.push(`/cobranza/nuevo?credito=${r.summary.credit.id}`)}>
                      Cobrar
                    </button>
                  )}
                </div>
              ),
            },
          ]}
        />
        <p className="mt-2 text-[12px] text-muted">El adeudo = capital + intereses exigibles + moratorios registrados + gastos pendientes + IVA. Cada concepto se suma una sola vez; los intereses futuros no se incluyen.</p>
      </Card>
      <ReportModal
        open={summary}
        onOpenChange={setSummary}
        title="Resumen financiero del cliente"
        types={[
          { value: "todos", label: "Todos los créditos" },
          { value: "vigentes", label: "Sólo créditos vigentes" },
        ]}
        fields={fields}
        build={build}
      />
    </div>
  );
}

