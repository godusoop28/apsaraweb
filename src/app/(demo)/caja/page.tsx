"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, ArrowDownLeft, ArrowUpRight, Banknote, Calculator, Landmark, Scale, Wallet } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer } from "@/components/overlay";
import { Badge, Button, Card, DefList, EmptyState, KpiCard, LinkButton, Money, Notice, PageHeader, Segmented } from "@/components/ui";
import { addDays, CUTOFF, CUTOFF_LABEL, fdate, money } from "@/lib/format";
import { cashBalanceAt, cashWithRunning } from "@/lib/selectors";
import { CASH_HISTORY_START } from "@/lib/demo-data";
import { useDemo } from "@/lib/store";
import type { CashMovement } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";
import { exportCsv } from "@/lib/export";
import { useToast } from "@/components/overlay";

type Row = CashMovement & { after: number };

export default function CajaPage() {
  const { state, prefs } = useDemo();
  const [f, setF] = useQueryState({ rango: "hoy", tipo: "", origen: "", q: "", desde: "", hasta: "" });
  const [sel, setSel] = useState<Row | null>(null);
  const toast = useToast();

  const range = useMemo(() => {
    if (f.rango === "hoy") return { from: CUTOFF, to: CUTOFF, label: CUTOFF_LABEL };
    if (f.rango === "semana") return { from: addDays(CUTOFF, -6), to: CUTOFF, label: "Últimos 7 días" };
    if (f.rango === "mes") return { from: "2026-11-01", to: CUTOFF, label: "Noviembre 2026" };
    if (f.rango === "rango") return { from: f.desde || "2026-11-01", to: f.hasta || CUTOFF, label: "Rango personalizado" };
    return { from: CASH_HISTORY_START, to: CUTOFF, label: `Histórico desde ${fdate(CASH_HISTORY_START)}` };
  }, [f.rango, f.desde, f.hasta]);

  const all = useMemo(() => cashWithRunning(state), [state]);
  const inRange = all.filter((r) => r.date >= range.from && r.date <= range.to);
  const t = f.q.toLowerCase();
  const rows = inRange.filter((r) => (!f.tipo || r.direction === f.tipo) && (!f.origen || r.origin === f.origen) && (!t || [r.folio, r.concept, r.party, r.reference].some((x) => x.toLowerCase().includes(t)))).reverse();

  const opening = cashBalanceAt(state, addDays(range.from, -1));
  const inC = inRange.filter((r) => r.direction === "entrada").reduce((x, r) => x + r.amountCents, 0);
  const outC = inRange.filter((r) => r.direction === "salida").reduce((x, r) => x + r.amountCents, 0);
  const closing = opening + inC - outC;
  const fIn = rows.filter((r) => r.direction === "entrada").reduce((x, r) => x + r.amountCents, 0);
  const fOut = rows.filter((r) => r.direction === "salida").reduce((x, r) => x + r.amountCents, 0);

  if (prefs.context === "transferencia")
    return (
      <div className="anim-fade">
        <PageHeader title="Caja" subtitle="Operación en efectivo" />
        <Card>
          <EmptyState icon={Landmark} title="Este contexto no utiliza caja física" description="Las operaciones por transferencia no generan entradas ni salidas de efectivo. Cambia el contexto a Todas o Efectivo, o consulta los reportes de transferencias." action={<LinkButton href="/reportes/movimientos?contexto=transferencia" variant="primary">Ver reportes de transferencias</LinkButton>} />
        </Card>
      </div>
    );

  const sourceHref = (r: Row) => (r.sourceType === "collection" ? `/cobranza/${r.sourceId}` : r.sourceType === "credit" ? `/creditos/${r.sourceId}` : r.sourceType === "investmentMovement" ? `/documentos/recibo-inversion--${r.sourceId}` : undefined);

  return (
    <div className="anim-fade">
      <PageHeader
        title="Caja"
        subtitle="Entradas, salidas e historial completo consultable por periodos — sin borrar movimientos cada mes"
        meta={
          <>
            <Badge tone="primary" icon={Banknote}>Operación en efectivo</Badge>
            <Badge tone="neutral">Corte {CUTOFF_LABEL}</Badge>
          </>
        }
        actions={
          <>
            <Button
              icon={Download}
              onClick={() => {
                exportCsv(`caja-${range.from}-a-${range.to}-demo`, ["Folio", "Fecha", "Hora", "Tipo", "Origen", "Concepto", "Cliente / inversionista", "Referencia", "Importe", "Saldo posterior"], inRange.map((r) => [r.folio, r.date, r.time, r.direction, r.origin, r.concept, r.party, r.reference, (r.amountCents / 100).toFixed(2), (r.after / 100).toFixed(2)]));
                toast({ title: "Respaldo del periodo exportado", body: "Los movimientos siguen en el historial; ya no es necesario borrarlos cada mes." });
              }}
            >
              Exportar periodo (respaldo)
            </Button>
            <LinkButton href="/caja/corte" variant="primary" icon={Calculator}>Corte diario</LinkButton>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          label="Periodo"
          value={f.rango as "hoy" | "semana" | "mes" | "historico" | "rango"}
          onChange={(v) => setF({ rango: v })}
          options={[
            { value: "hoy", label: "Hoy" },
            { value: "semana", label: "7 días" },
            { value: "mes", label: "Mes" },
            { value: "historico", label: "Histórico" },
            { value: "rango", label: "Rango" },
          ]}
        />
        {f.rango === "rango" && (
          <div className="flex items-center gap-1">
            <input aria-label="Desde" type="date" value={f.desde || "2026-11-01"} min={CASH_HISTORY_START} max={CUTOFF} onChange={(e) => setF({ desde: e.target.value })} className="h-9 rounded-lg border border-line bg-white px-2 text-[12.5px]" />
            <span className="text-muted">–</span>
            <input aria-label="Hasta" type="date" value={f.hasta || CUTOFF} min={CASH_HISTORY_START} max={CUTOFF} onChange={(e) => setF({ hasta: e.target.value })} className="h-9 rounded-lg border border-line bg-white px-2 text-[12.5px]" />
          </div>
        )}
        <span className="text-[12.5px] text-muted">{range.label}</span>
      </div>
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Saldo inicial del periodo" value={money(opening)} sub={`Al cierre del ${fdate(addDays(range.from, -1))}`} icon={Wallet} tone="info" />
        <KpiCard label="Entradas" value={money(inC)} sub={`${inRange.filter((r) => r.direction === "entrada").length} movimientos`} icon={ArrowDownLeft} tone="ok" />
        <KpiCard label="Salidas" value={money(outC)} sub={`${inRange.filter((r) => r.direction === "salida").length} movimientos`} icon={ArrowUpRight} tone="warn" />
        <KpiCard label="Saldo final" value={money(closing)} sub="Inicial + entradas − salidas · al instante, sin botón de cálculo" icon={Scale} tone="ok" />
      </div>
      {closing < 0 && (
        <Notice tone="warn" className="mb-4">
          El saldo de caja del periodo es negativo por un desembolso simulado en efectivo. En la operación real se registraría un fondeo de caja.
        </Notice>
      )}
      <Card className="p-4">
        <FilterBar className="mb-4">
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Folio, concepto, cliente o referencia…" />
          <MiniSelect label="Tipo" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, { value: "entrada", label: "Entradas" }, { value: "salida", label: "Salidas" }]} />
          <MiniSelect label="Origen" value={f.origen} onChange={(v) => setF({ origen: v })} options={[{ value: "", label: "Todos" }, ...["Cobro", "Desembolso", "Inversión", "Rendimiento", "Retiro", "Traspaso", "Ajuste"].map((o) => ({ value: o, label: o === "Ajuste" ? "Ajuste (ejemplo)" : o }))]} />
        </FilterBar>
        <DataTable<Row>
          caption="Movimientos de caja"
          rows={rows}
          rowKey={(r) => r.id}
          pageSize={25}
          selectedKey={sel?.id}
          onRowClick={setSel}
          empty={<EmptyState title="Sin movimientos" description="No hay movimientos de caja con estos filtros." />}
          columns={[
            { key: "f", header: "Folio", sort: (r) => r.folio, render: (r) => <span className="font-semibold">{r.folio}</span>, footer: `${rows.length} mov. filtrados` },
            { key: "d", header: "Fecha / hora", sort: (r) => r.date + r.time, render: (r) => <span>{fdate(r.date)} <span className="text-muted">{r.time}</span></span> },
            { key: "t", header: "Tipo", render: (r) => <Badge tone={r.direction === "entrada" ? "ok" : "warn"} icon={r.direction === "entrada" ? ArrowDownLeft : ArrowUpRight}>{r.direction === "entrada" ? "Entrada" : "Salida"}</Badge> },
            { key: "o", header: "Origen", sort: (r) => r.origin, render: (r) => r.origin },
            { key: "c", header: "Concepto", render: (r) => <span className="block max-w-[220px] truncate">{r.concept}</span> },
            { key: "p", header: "Cliente / inversionista", render: (r) => <span className="block max-w-[180px] truncate text-ink-2">{r.party}</span> },
            { key: "r", header: "Referencia", render: (r) => <span className="text-ink-2">{r.reference}</span> },
            { key: "m", header: "Método", render: () => "Efectivo" },
            { key: "a", header: "Importe", align: "right", sort: (r) => r.amountCents, render: (r) => <Money cents={r.amountCents} dir={r.direction === "entrada" ? "in" : "out"} className="font-semibold" />, footer: <span className="text-[11.5px]">+{money(fIn)} · −{money(fOut)}</span> },
            { key: "s", header: "Saldo posterior", align: "right", render: (r) => money(r.after) },
            { key: "op", header: "Operador", render: (r) => <span className="text-ink-2">{r.operator}</span> },
          ]}
        />
        <p className="mt-2 text-[12px] text-muted">Totales filtrados en el pie; el saldo posterior corresponde al saldo global de caja. Las transferencias no se incluyen en caja física.</p>
      </Card>

      <Drawer open={!!sel} onOpenChange={(o) => !o && setSel(null)} title={sel?.folio ?? ""} description={sel?.concept} footer={sel && sourceHref(sel) && <LinkButton href={sourceHref(sel)!} variant="primary">Ver movimiento origen</LinkButton>}>
        {sel && (
          <div className="space-y-4">
            <div className="rounded-xl bg-canvas p-4 text-center">
              <Money cents={sel.amountCents} dir={sel.direction === "entrada" ? "in" : "out"} className="font-serif text-[28px] font-semibold" />
              <p className="text-[12.5px] text-muted">{sel.direction === "entrada" ? "Entrada" : "Salida"} · {sel.origin}</p>
            </div>
            <DefList items={[["Fecha", fdate(sel.date)], ["Hora", sel.time], ["Concepto", sel.concept], ["Cliente / inversionista", sel.party], ["Referencia", sel.reference], ["Saldo posterior", money(sel.after)], ["Operador", sel.operator]]} />
            <Notice>Los movimientos de caja no se editan desde la demo. No existe conciliación automática.</Notice>
            {sel.sourceType === "collection" && <Link href={`/documentos/recibo-cobro--${sel.sourceId}`} className="text-[13px] font-medium text-primary hover:underline">Ver recibo de cobro</Link>}
          </div>
        )}
      </Drawer>
    </div>
  );
}
