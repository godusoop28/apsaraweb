"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Download, ExternalLink, Scale } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { ActiveChips, DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, KpiCard, LinkButton, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { CUTOFF, fdate, integer, money } from "@/lib/format";
import { centsPlain, exportCsv } from "@/lib/export";
import { financialMovements, type FinancialMovement, type FinancialType } from "@/lib/movements";
import { matchContext } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";

const TYPES: FinancialType[] = ["Cobro", "Reversa de cobro", "Desembolso", "Aportación", "Rendimiento", "Retiro de capital", "Retiro total", "Ajuste de caja", "Traspaso caja/banco"];

export default function MovimientosFinancierosPage() {
  const { state, prefs } = useDemo();
  const toast = useToast();
  const [f, setF, clear] = useQueryState({ q: "", tipo: "", cuenta: "", forma: "", desde: "2026-11-01", hasta: CUTOFF });
  const [sel, setSel] = useState<FinancialMovement | null>(null);
  const all = useMemo(() => financialMovements(state), [state]);
  const accLabel = (id?: string) => {
    if (!id) return "—";
    if (id.startsWith("caja-")) return `Caja ${id.slice(5).toUpperCase()}`;
    const a = state.accounts.find((x) => x.id === id);
    return a ? `${a.alias} ${a.masked}` : id;
  };
  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return all.filter((m) => {
      if (!matchContext(prefs.context, m.method)) return false;
      if (t && ![m.folio, m.key, m.party, m.reference ?? "", m.concept].some((x) => x.toLowerCase().includes(t))) return false;
      if (f.tipo && m.type !== f.tipo) return false;
      if (f.cuenta && m.accountId !== f.cuenta) return false;
      if (f.forma && m.method !== f.forma) return false;
      if (!t && f.desde && m.date < f.desde) return false;
      if (!t && f.hasta && m.date > f.hasta) return false;
      return true;
    });
  }, [all, prefs.context, f.q, f.tipo, f.cuenta, f.forma, f.desde, f.hasta]);
  const inC = rows.reduce((x, m) => x + m.inCents, 0);
  const outC = rows.reduce((x, m) => x + m.outCents, 0);
  const accountOpts = [...state.accounts.map((a) => ({ value: a.id, label: `${a.alias} ${a.masked}` })), ...state.companies.filter((c) => c.cashEnabled && (prefs.company === "consolidado" || prefs.company === c.id)).map((c) => ({ value: `caja-${c.id}`, label: `Caja física ${c.shortName}` }))];

  const chips = [
    f.q && { label: `Búsqueda: ${f.q} (ignora fechas)`, onRemove: () => setF({ q: "" }) },
    f.tipo && { label: `Tipo: ${f.tipo}`, onRemove: () => setF({ tipo: "" }) },
    f.cuenta && { label: `Cuenta: ${accLabel(f.cuenta)}`, onRemove: () => setF({ cuenta: "" }) },
    f.forma && { label: `Forma: ${f.forma}`, onRemove: () => setF({ forma: "" }) },
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  return (
    <div className="anim-fade">
      <PageHeader
        title="Movimientos financieros"
        subtitle="Libro único derivado de cobros, desembolsos, inversiones y caja: cada operación aparece una sola vez"
        actions={
          <Button
            size="sm"
            icon={Download}
            onClick={() => {
              exportCsv(`movimientos-financieros-${prefs.company}-${f.desde}-${f.hasta}`, ["Empresa", "Folio", "Fecha", "Hora", "Vencimiento relacionado", "Tipo", "Concepto", "Forma de pago", "Banco", "Cuenta", "Referencia", "Entidad", "Clave", "Contraparte", "Entrada", "Salida", "Estatus"], rows.map((m) => [m.companyId.toUpperCase(), m.folio, m.date, m.time, m.dueDate ?? "", m.type, m.concept, m.method, m.bank ?? "", accLabel(m.accountId), m.reference ?? "", m.entity, m.key, m.party, centsPlain(m.inCents), centsPlain(m.outCents), m.status]));
              toast({ title: "CSV generado", body: `${rows.length} movimientos · compatible con Excel.` });
            }}
          >
            Exportar CSV
          </Button>
        }
      />
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <KpiCard label="Entradas" value={money(inC)} sub={`${rows.filter((m) => m.inCents).length} movimientos`} icon={ArrowDownCircle} tone="ok" />
        <KpiCard label="Salidas" value={money(outC)} sub={`${rows.filter((m) => m.outCents).length} movimientos`} icon={ArrowUpCircle} tone="bad" />
        <KpiCard label="Neto del filtro" value={money(inC - outC)} sub={prefs.company === "consolidado" ? "Informativo · no es saldo disponible" : "Entradas − salidas"} icon={Scale} tone="info" />
      </div>
      <Card className="p-3">
        <FilterBar>
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Folio, clave, contraparte o referencia…" />
          <MiniSelect label="Tipo de movimiento" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, ...TYPES.map((t) => ({ value: t, label: t }))]} />
          <MiniSelect label="Banco · cuenta" value={f.cuenta} onChange={(v) => setF({ cuenta: v })} options={[{ value: "", label: "Todas" }, ...accountOpts]} />
          <MiniSelect label="Forma de pago" value={f.forma} onChange={(v) => setF({ forma: v })} options={[{ value: "", label: "Todas" }, { value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
          <DateRange label="Periodo" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
          <Button size="sm" variant="ghost" className="h-9" onClick={clear}>
            Limpiar
          </Button>
        </FilterBar>
        <ActiveChips chips={chips} onClear={clear} />
        <div className="mt-3">
          <DataTable<FinancialMovement>
            caption="Movimientos financieros"
            rows={rows}
            rowKey={(m) => m.id}
            onRowClick={setSel}
            selectedKey={sel?.id}
            pageSize={25}
            maxHeight="calc(100vh - 380px)"
            columns={[
              { key: "fo", header: "Folio", sort: (m) => m.folio, render: (m) => <span className="font-semibold">{m.folio}</span>, footer: `${integer(rows.length)} movs.` },
              ...(prefs.company === "consolidado" ? [{ key: "e", header: "Empresa", render: (m: FinancialMovement) => <CompanyBadge id={m.companyId} /> }] : []),
              { key: "d", header: "Fecha", sort: (m) => m.date + m.time, render: (m) => fdate(m.date) },
              { key: "h", header: "Hora", render: (m) => m.time },
              { key: "v", header: "Venc. relacionado", render: (m) => (m.dueDate ? fdate(m.dueDate) : "—") },
              { key: "t", header: "Tipo", sort: (m) => m.type, render: (m) => <Badge tone={m.inCents ? "ok" : m.type.includes("Traspaso") ? "neutral" : "warn"}>{m.type}</Badge> },
              { key: "c", header: "Concepto", render: (m) => <span className="block max-w-[200px] truncate">{m.concept}</span> },
              { key: "fp", header: "Forma", render: (m) => <ChannelBadge channel={m.method} /> },
              { key: "b", header: "Banco", render: (m) => m.bank ?? "—" },
              { key: "ac", header: "Cuenta", render: (m) => <span className="text-ink-2">{accLabel(m.accountId)}</span> },
              { key: "r", header: "Referencia", render: (m) => <span className="text-ink-2">{m.reference ?? "—"}</span> },
              { key: "en", header: "Entidad", render: (m) => <span className="block max-w-[160px] truncate">{m.entity} · {m.party}</span> },
              { key: "k", header: "Clave", render: (m) => <Link href={m.href} onClick={(e) => e.stopPropagation()} className="text-primary hover:underline">{m.key}</Link> },
              { key: "in", header: "Entrada", align: "right", sort: (m) => m.inCents, render: (m) => (m.inCents ? <span className="text-ok">{money(m.inCents)}</span> : ""), footer: money(inC) },
              { key: "out", header: "Salida", align: "right", sort: (m) => m.outCents, render: (m) => (m.outCents ? <span className="text-bad">{money(m.outCents)}</span> : ""), footer: money(outC) },
              { key: "st", header: "Estatus", render: (m) => <StatusBadge status={m.status === "Aplicado (demo)" ? "Emitido (demo)" : m.status} label={m.status} /> },
            ]}
          />
        </div>
        <Notice className="mt-2">Una transferencia afecta la cuenta bancaria correspondiente y no la caja física. Las reglas de traspasos entre cuentas y excepciones están pendientes de aprobación.</Notice>
      </Card>

      <Drawer
        open={!!sel}
        onOpenChange={(o) => !o && setSel(null)}
        title={sel?.folio ?? ""}
        description={sel?.concept}
        footer={
          sel && (
            <LinkButton href={sel.href} variant="primary" icon={ExternalLink}>
              Abrir {sel.entity === "Cobro" ? "cobro" : sel.entity === "Crédito" ? "crédito" : sel.entity === "Inversión" ? "inversión" : "caja"}
            </LinkButton>
          )
        }
      >
        {sel && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <CompanyBadge id={sel.companyId} />
              <Badge>{sel.type}</Badge>
              <ChannelBadge channel={sel.method} />
            </div>
            <DefList
              items={[
                ["Fecha y hora", `${fdate(sel.date)} · ${sel.time}`],
                ["Vencimiento relacionado", sel.dueDate ? fdate(sel.dueDate) : "—"],
                ["Contraparte", sel.party],
                ["Entidad relacionada", `${sel.entity} · ${sel.key}`],
                ["Banco", sel.bank ?? "—"],
                ["Cuenta", accLabel(sel.accountId)],
                ["Referencia", sel.reference ?? "—"],
                ["Entrada", money(sel.inCents)],
                ["Salida", money(sel.outCents)],
                ["Estatus", sel.status],
              ]}
            />
            {sel.entity === "Cobro" && (
              <LinkButton href={`/documentos/recibo-cobro--${sel.id.replace(/-rev$/, "")}`} size="sm">
                Ver recibo
              </LinkButton>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
