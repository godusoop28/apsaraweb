"use client";

import { useMemo } from "react";
import { AlertTriangle, CheckCircle2, Circle, Clock, Database, FlaskConical, GitCompare, ListChecks, Scale } from "lucide-react";
import { COMPANY_LABEL, CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { Badge, Card, Notice, PageHeader, Tabs } from "@/components/ui";
import { ENTITY_MAP, PENDING_RULES, STAGES, STRUCTURAL_DIFFS, type StageStatus } from "@/features/migration/data";
import { cn, integer, money } from "@/lib/format";
import { financialMovements } from "@/lib/movements";
import { cashBalanceAt, scopeState, summarizeAll, summarizeInvestment, collectionTotal, isVoid } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { CompanyId } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

const ST_ICON: Record<StageStatus, [typeof Circle, string]> = {
  "Completada (demo)": [CheckCircle2, "text-ok"],
  "En curso (demo)": [Clock, "text-warn"],
  Pendiente: [Circle, "text-muted"],
};
// Diferencias FICTICIAS para ilustrar la conciliación (centavos)
const FAKE_DIFF: Record<string, Partial<Record<CompanyId, number>>> = {
  "Capital pendiente": { apsara: 125000, ashir: 0 },
  Intereses: { apsara: 0, ashir: -4130 },
  Moratorios: { apsara: 30000, ashir: 0 },
  Rendimientos: { ashir: 1250 * 100 },
  Caja: { apsara: -5000 },
};

export default function MigracionPage() {
  const { fullState, prefs } = useDemo();
  const [q, setQ] = useQueryState({ tab: "etapas" });
  const companies: CompanyId[] = prefs.company === "consolidado" ? ["apsara", "ashir"] : [prefs.company];

  const recon = useMemo(() => {
    return companies.map((cid) => {
      const s = scopeState(fullState, cid);
      const sm = summarizeAll(s);
      const inv = s.investments.map((i) => summarizeInvestment(i, s.investmentMovements));
      const movs = financialMovements(s);
      const lines: [string, number][] = [
        ["Capital original", sm.reduce((a, x) => a + x.credit.principalCents, 0)],
        ["Capital pendiente", sm.reduce((a, x) => a + x.capitalBalance, 0)],
        ["Intereses", sm.reduce((a, x) => a + x.interestPending, 0)],
        ["Moratorios", sm.reduce((a, x) => a + x.lateFee, 0)],
        ["Cobros", s.collections.filter((c) => !isVoid(c.status)).reduce((a, c) => a + collectionTotal(c), 0)],
        ["Capital de inversiones", inv.reduce((a, x) => a + x.capital, 0)],
        ["Rendimientos", inv.reduce((a, x) => a + x.yieldsPaid, 0)],
        ["Retiros", inv.reduce((a, x) => a + x.withdrawn, 0)],
        ["Caja", s.companies.find((c) => c.id === cid)!.cashEnabled ? cashBalanceAt(s, "2026-11-25") : 0],
        ["Movimientos por cuenta (neto)", movs.filter((m) => m.accountId && !m.accountId.startsWith("caja-")).reduce((a, m) => a + m.inCents - m.outCents, 0)],
      ];
      return { cid, rows: lines.map(([concept, target]) => ({ concept, target, source: target + (FAKE_DIFF[concept]?.[cid] ?? 0) })) };
    });
  }, [fullState, companies.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="anim-fade">
      <PageHeader title="Diagnóstico y migración" subtitle="Representación visual del futuro proceso (parte del alcance definitivo). No se ha ejecutado ninguna migración real." />
      <Notice tone="warn" icon={FlaskConical} className="mb-3">
        <b>Todos los conteos, diferencias y resultados son datos de demostración.</b> El prototipo no abre, carga ni lee bases de datos reales, archivos MDB ni credenciales.
      </Notice>
      <Tabs
        value={q.tab as "etapas" | "estructuras" | "conciliacion" | "reglas"}
        onChange={(v) => setQ({ tab: v })}
        tabs={[
          { value: "etapas", label: "Etapas", icon: ListChecks },
          { value: "estructuras", label: "Estructuras y mapeo", icon: Database },
          { value: "conciliacion", label: "Conciliación", icon: Scale },
          { value: "reglas", label: "Reglas pendientes", icon: GitCompare, count: PENDING_RULES.length },
        ]}
      />
      <div className="mt-3">
        {q.tab === "etapas" && (
          <div className="grid gap-3 xl:grid-cols-2">
            {companies.map((cid) => (
              <Card key={cid} className="p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[13.5px] font-semibold">Asistente de diagnóstico</p>
                  <CompanyBadge id={cid} />
                </div>
                <ol className="space-y-1.5">
                  {STAGES.map((st) => {
                    const status = st.status[cid];
                    const [Icon, cls] = ST_ICON[status];
                    return (
                      <li key={st.n} className={cn("flex items-start gap-2.5 rounded-lg border px-3 py-2", status === "En curso (demo)" ? "border-warn/30 bg-warn-bg/40" : "border-line")}>
                        <Icon size={16} className={cn("mt-0.5 shrink-0", cls)} aria-hidden />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-semibold">
                            {st.n}. {st.name}
                          </p>
                          <p className="text-[11.5px] text-muted">{st.desc}</p>
                        </div>
                        <span className={cn("whitespace-nowrap text-[11px] font-medium", cls)}>{status}</span>
                      </li>
                    );
                  })}
                </ol>
              </Card>
            ))}
          </div>
        )}

        {q.tab === "estructuras" && (
          <div className="space-y-3">
            <Card className="p-3">
              <p className="mb-2 text-[13.5px] font-semibold">Mapeo de entidades (ilustrativo)</p>
              <DataTable
                caption="Mapeo de entidades"
                rows={ENTITY_MAP}
                rowKey={(e) => e.entity}
                paginate={false}
                columns={[
                  { key: "e", header: "Entidad", render: (e) => <span className="font-semibold">{e.entity}</span> },
                  { key: "s", header: "Campos de origen", render: (e) => <span className="block max-w-[260px] truncate text-ink-2" title={e.source}>{e.source}</span> },
                  { key: "t", header: "Entidad de destino", render: (e) => <span className="block max-w-[240px] truncate font-mono text-[11.5px]" title={e.target}>{e.target}</span> },
                  ...companies.flatMap((cid) => [
                    { key: `r-${cid}`, header: `Reg. ${COMPANY_LABEL[cid]}`, align: "right" as const, render: (e: (typeof ENTITY_MAP)[number]) => integer(e.records[cid]) },
                    { key: `p-${cid}`, header: `Proc. ${COMPANY_LABEL[cid]}`, align: "right" as const, render: (e: (typeof ENTITY_MAP)[number]) => integer(e.processed[cid]) },
                    { key: `d-${cid}`, header: `Dif. ${COMPANY_LABEL[cid]}`, align: "right" as const, render: (e: (typeof ENTITY_MAP)[number]) => { const d = e.records[cid] - e.processed[cid]; return <span className={d ? "font-semibold text-bad" : "text-ok"}>{d}</span>; } },
                  ]),
                  { key: "o", header: "Observaciones", render: (e) => <span className="block max-w-[280px] truncate text-ink-2" title={e.notes}>{e.notes}</span> },
                  { key: "v", header: "Validación", render: (e) => <Badge tone={e.validation === "Requiere revisión" ? "bad" : "warn"}>{e.validation}</Badge> },
                ]}
              />
              <p className="mt-2 text-[11.5px] text-muted">Registros “de ejemplo”: cifras inventadas para mostrar el formato del reporte de migración.</p>
            </Card>
            <Card className="p-3">
              <p className="mb-2 text-[13.5px] font-semibold">Diferencias estructurales entre empresas</p>
              <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {STRUCTURAL_DIFFS.map((d) => (
                  <div key={d.area} className="rounded-lg border border-line p-3">
                    <p className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                      <AlertTriangle size={13} className="text-warn" aria-hidden /> {d.area}
                    </p>
                    <p className="mt-1 text-[12px] text-ink-2">{d.detail}</p>
                    <p className="mt-1 text-[11.5px] text-primary">Propuesta: {d.approach}</p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11.5px] text-muted">Modelo común con campos opcionales por empresa. No se fuerzan equivalencias ni se eliminan campos por existir en una sola base.</p>
            </Card>
          </div>
        )}

        {q.tab === "conciliacion" && (
          <div className="grid gap-3 xl:grid-cols-2">
            {recon.map(({ cid, rows }) => (
              <Card key={cid} className="p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[13.5px] font-semibold">Conciliación visual · origen vs. destino</p>
                  <CompanyBadge id={cid} />
                </div>
                <div className="overflow-x-auto rounded-lg border border-line">
                  <table className="w-full text-[12px]">
                    <caption className="sr-only">Conciliación {cid}</caption>
                    <thead className="bg-[#f6f8f9] text-[11px] text-ink-2">
                      <tr>
                        <th className="px-2.5 py-2 text-left font-semibold">Concepto</th>
                        <th className="px-2.5 py-2 text-right font-semibold">Origen (ejemplo)</th>
                        <th className="px-2.5 py-2 text-right font-semibold">Destino (demo)</th>
                        <th className="px-2.5 py-2 text-right font-semibold">Diferencia</th>
                        <th className="px-2.5 py-2 text-left font-semibold">Estatus</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const d = r.source - r.target;
                        return (
                          <tr key={r.concept} className="border-t border-line-soft">
                            <td className="px-2.5 py-1.5">{r.concept}</td>
                            <td className="tnum px-2.5 py-1.5 text-right">{money(r.source)}</td>
                            <td className="tnum px-2.5 py-1.5 text-right">{money(r.target)}</td>
                            <td className={cn("tnum px-2.5 py-1.5 text-right", d ? "font-semibold text-bad" : "text-ok")}>{d ? money(d) : "0.00"}</td>
                            <td className="px-2.5 py-1.5">{d ? <Badge tone="bad">Diferencia ficticia</Badge> : <Badge tone="ok">Cuadra (demo)</Badge>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[11.5px] text-muted">“Destino” se calcula con los datos sintéticos de la demo; “origen” agrega diferencias inventadas para ilustrar cómo se reportarán.</p>
              </Card>
            ))}
          </div>
        )}

        {q.tab === "reglas" && (
          <Card className="p-3">
            <DataTable
              caption="Reglas pendientes"
              rows={PENDING_RULES.filter((r) => r.company === "Ambas" || companies.includes(r.company))}
              rowKey={(r) => r.rule}
              paginate={false}
              columns={[
                { key: "r", header: "Regla", render: (r) => <span className="font-semibold">{r.rule}</span> },
                { key: "e", header: "Empresa", render: (r) => (r.company === "Ambas" ? <Badge tone="neutral">Ambas</Badge> : <CompanyBadge id={r.company} />) },
                { key: "m", header: "Módulo", render: (r) => r.module },
                { key: "d", header: "Descripción", render: (r) => <span className="block max-w-[260px] truncate" title={r.desc}>{r.desc}</span> },
                { key: "s", header: "Estado", render: (r) => <Badge tone={r.status === "Pendiente" ? "neutral" : "warn"}>{r.status}</Badge> },
                { key: "ev", header: "Evidencia requerida", render: (r) => <span className="block max-w-[260px] truncate text-ink-2" title={r.evidence}>{r.evidence}</span> },
                { key: "ex", header: "Resultado esperado", render: (r) => <span className="block max-w-[200px] truncate text-ink-2" title={r.expected}>{r.expected}</span> },
                { key: "v", header: "Validación", render: () => <Badge tone="warn">Pendiente</Badge> },
              ]}
            />
            <p className="mt-2 text-[11.5px] text-muted">Detalle completo en docs/reglas-financieras-pendientes.md.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
