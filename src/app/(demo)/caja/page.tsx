"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, ArrowDownLeft, ArrowUpRight, Banknote, Calculator, Landmark, Plus, Scale, Wallet } from "lucide-react";
import { CompanyBadge, COMPANY_LABEL } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, Modal } from "@/components/overlay";
import { Badge, Button, Card, DefList, EmptyState, Field, Input, KpiCard, LinkButton, Money, Notice, PageHeader, Segmented, StatusBadge } from "@/components/ui";
import { addDays, CUTOFF, CUTOFF_LABEL, fdate, money, monthLabel, monthStart, parseMoney } from "@/lib/format";
import { cashBalanceAt, cashWithRunning } from "@/lib/selectors";
import { CASH_HISTORY_START } from "@/lib/config";
import { useDemo } from "@/lib/store";
import { cashModeOf } from "@/lib/config";
import type { CashMovement } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";
import { exportCsv } from "@/lib/export";
import { useConfirm, useToast } from "@/components/overlay";
import { OfficialDocButton } from "@/features/documents/official-docs";

type Row = CashMovement & { after: number };

export default function CajaPage() {
  const { state, prefs, company, canWrite, actions, fullState } = useDemo();
  const [f, setF] = useQueryState({ vista: "dia", rango: "mes", tipo: "", origen: "", q: "", desde: "", hasta: "" });
  const [sel, setSel] = useState<Row | null>(null);
  const [op, setOp] = useState<{ direction: "entrada" | "salida"; concept: string; party: string; reference: string; amount: string; time: string } | null>(null);
  const toast = useToast();
  const ask = useConfirm();
  const effRango = f.vista === "dia" && !f.q ? "hoy" : f.q ? "historico" : f.rango;

  const range = useMemo(() => {
    if (effRango === "hoy") return { from: CUTOFF, to: CUTOFF, label: `Operación del día · ${CUTOFF_LABEL}` };
    if (effRango === "semana") return { from: addDays(CUTOFF, -6), to: CUTOFF, label: "Últimos 7 días" };
    if (effRango === "mes") return { from: monthStart(), to: CUTOFF, label: monthLabel(CUTOFF.slice(0, 7)) };
    if (effRango === "rango") return { from: f.desde || monthStart(), to: f.hasta || CUTOFF, label: "Rango personalizado" };
    return { from: CASH_HISTORY_START, to: CUTOFF, label: `Histórico desde ${fdate(CASH_HISTORY_START)}` };
  }, [effRango, f.desde, f.hasta]);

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

  const cashCompanies = fullState.companies.filter((c) => c.cashEnabled);
  if ((company && !company.cashEnabled) || prefs.context === "transferencia")
    return (
      <div className="anim-fade">
        <PageHeader title="Caja" subtitle="Caja física" />
        <Card>
          <EmptyState
            icon={Landmark}
            title={company && cashModeOf(company) === "cuentas" ? `${company.shortName} registra su efectivo en cuentas internas` : company && !company.cashEnabled ? `${company.shortName} no tiene caja física habilitada` : "El filtro de transferencias no utiliza caja física"}
            description={company && cashModeOf(company) === "cuentas" ? `${company.shortName} sí recibe y paga en efectivo, pero —como en Express— no lleva caja física ni cortes: cada operación en efectivo se asienta en sus cuentas internas por concepto (CAP, ORD, MOR, GPS, GTOS, REND…). Consulta esos movimientos en Tesorería.` : company && !company.cashEnabled ? "Según el perfil de la empresa, esta empresa no maneja efectivo. Sus cobros y pagos se reflejan en las cuentas bancarias." : "Las transferencias se reflejan en cuentas bancarias, no en la caja física."}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <LinkButton href="/tesoreria/movimientos" variant="primary">Ver movimientos bancarios</LinkButton>
                <LinkButton href="/configuracion/catalogos?cat=empresas">Ver perfil de empresa</LinkButton>
              </div>
            }
          />
        </Card>
      </div>
    );
  const cuts = [...state.cashCuts].sort((a, b) => b.date.localeCompare(a.date));

  const sourceHref = (r: Row) => (r.sourceType === "collection" ? `/cobranza/${r.sourceId}` : r.sourceType === "credit" ? `/creditos/${r.sourceId}` : r.sourceType === "investmentMovement" ? `/documentos/recibo-inversion--${r.sourceId}` : undefined);

  return (
    <div className="anim-fade">
      <PageHeader
        title="Caja"
        subtitle="Caja física de la empresa con caja habilitada · el historial se conserva completo, sin borrar movimientos para cambiar de periodo"
        meta={
          <>
            {company ? <CompanyBadge id={company.id} /> : cashCompanies.map((c) => <CompanyBadge key={c.id} id={c.id} />)}
            <Badge tone="primary" icon={Banknote}>Efectivo</Badge>
            <Badge tone="neutral">Corte {CUTOFF_LABEL}</Badge>
            <Badge tone="neutral">Operador: Caja</Badge>
          </>
        }
        actions={
          <>
            <Button
              icon={Download}
              onClick={() => {
                exportCsv(`caja-${company?.id ?? "consolidado"}-${range.from}-a-${range.to}`, ["Folio", "Fecha", "Hora", "Tipo", "Origen", "Categoría", "Concepto", "Cliente / inversionista", "Referencia", "Importe", "Saldo posterior"], inRange.map((r) => [r.folio, r.date, r.time, r.direction, r.origin, r.category ?? "operativo", r.concept, r.party, r.reference, (r.amountCents / 100).toFixed(2), (r.after / 100).toFixed(2)]));
                toast({ title: "Respaldo del periodo exportado", body: "Los movimientos siguen en el historial; ya no es necesario borrarlos cada mes." });
              }}
            >
              Exportar periodo (respaldo)
            </Button>
            {canWrite && (
              <Button icon={Plus} onClick={() => setOp({ direction: "salida", concept: "", party: "", reference: "", amount: "", time: "12:00" })}>
                Registrar operación de caja
              </Button>
            )}
            {canWrite && <LinkButton href="/caja/corte" variant="primary" icon={Calculator}>Corte diario</LinkButton>}
          </>
        }
      />
      {!company && <Notice className="mb-3">Vista consolidada: se muestra la caja de {cashCompanies.map((c) => COMPANY_LABEL[c.id]).join(", ")} (única con caja habilitada). Sólo consulta.</Notice>}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          label="Vista"
          value={f.vista as "dia" | "historial" | "cortes"}
          onChange={(v) => setF({ vista: v })}
          options={[
            { value: "dia", label: "Operación del día" },
            { value: "historial", label: "Historial" },
            { value: "cortes", label: `Cortes anteriores (${cuts.length})` },
          ]}
        />
      </div>
      {f.vista === "historial" && (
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
            <input aria-label="Desde" type="date" value={f.desde || monthStart()} min={CASH_HISTORY_START} max={CUTOFF} onChange={(e) => setF({ desde: e.target.value })} className="h-9 rounded-lg border border-line bg-white px-2 text-[12.5px]" />
            <span className="text-muted">–</span>
            <input aria-label="Hasta" type="date" value={f.hasta || CUTOFF} min={CASH_HISTORY_START} max={CUTOFF} onChange={(e) => setF({ hasta: e.target.value })} className="h-9 rounded-lg border border-line bg-white px-2 text-[12.5px]" />
          </div>
        )}
        <span className="text-[12.5px] text-muted">{range.label}</span>
      </div>
      )}
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Saldo inicial del periodo" value={money(opening)} sub={`Al cierre del ${fdate(addDays(range.from, -1))}`} icon={Wallet} tone="info" />
        <KpiCard label="Entradas" value={money(inC)} sub={`${inRange.filter((r) => r.direction === "entrada").length} movimientos`} icon={ArrowDownLeft} tone="ok" />
        <KpiCard label="Salidas" value={money(outC)} sub={`${inRange.filter((r) => r.direction === "salida").length} movimientos`} icon={ArrowUpRight} tone="warn" />
        <KpiCard label="Saldo final" value={money(closing)} sub="Inicial + entradas − salidas · al instante, sin botón de cálculo" icon={Scale} tone="ok" />
      </div>
      {closing < 0 && (
        <Notice tone="warn" className="mb-4">
          El saldo de caja del periodo es negativo por un desembolso en efectivo. En la operación real se registraría un fondeo de caja.
        </Notice>
      )}
      {f.vista === "cortes" ? (
        <Card className="p-3">
          <DataTable
            caption="Cortes anteriores"
            rows={cuts}
            rowKey={(c) => c.id}
            pageSize={25}
            columns={[
              { key: "d", header: "Fecha", sort: (c) => c.date, render: (c) => fdate(c.date) },
              { key: "o", header: "Saldo inicial", align: "right", render: (c) => money(c.openingCents ?? 0) },
              { key: "e", header: "Saldo esperado", align: "right", render: (c) => money(c.expectedCents ?? cashBalanceAt(state, c.date)) },
              { key: "c", header: "Efectivo contado", align: "right", render: (c) => money(c.countedCents) },
              { key: "df", header: "Diferencia", align: "right", render: (c) => { const d = c.countedCents - (c.expectedCents ?? cashBalanceAt(state, c.date)); return <span className={d ? "font-semibold text-bad" : "text-ok"}>{d ? money(d) : "Sin diferencia"}</span>; } },
              { key: "op", header: "Operador", render: (c) => c.operator },
              { key: "n", header: "Observación", render: (c) => <span className="block max-w-[220px] truncate text-ink-2">{c.notes || "—"}</span> },
              { key: "st", header: "Estatus", render: (c) => <StatusBadge status={c.status} /> },
              { key: "doc", header: "Documento", render: (c) => <Link className="text-primary hover:underline" href={`/documentos/corte-caja--${c.companyId}~${c.date}`}>Ver corte</Link> },
            ]}
          />
          <p className="mt-2 text-[11.5px] text-muted">Cortes de caja. Cerrar un corte no elimina movimientos: el historial completo sigue disponible.</p>
        </Card>
      ) : (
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
            { key: "cat", header: "Categoría", sort: (r) => r.category ?? "", render: (r) => (r.category === "administrativo" ? <Badge tone="neutral">Gasto administrativo</Badge> : r.category === "gasto-recuperable" ? <Badge tone="info">Gasto recuperable</Badge> : <span className="text-muted">Operativo</span>) },
            { key: "c", header: "Concepto", render: (r) => <span className="block max-w-[220px] truncate">{r.concept}</span> },
            { key: "p", header: "Cliente / inversionista", render: (r) => <span className="block max-w-[180px] truncate text-ink-2">{r.party}</span> },
            { key: "r", header: "Referencia", render: (r) => <span className="text-ink-2">{r.reference}</span> },
            { key: "m", header: "Método", render: () => "Efectivo" },
            { key: "a", header: "Importe", align: "right", sort: (r) => r.amountCents, render: (r) => <Money cents={r.amountCents} dir={r.direction === "entrada" ? "in" : "out"} className="font-semibold" />, footer: <span className="text-[11.5px]">+{money(fIn)} · −{money(fOut)}</span> },
            { key: "s", header: "Saldo posterior", align: "right", render: (r) => money(r.after) },
            { key: "op", header: "Operador", render: (r) => <span className="text-ink-2">{r.operator}</span> },
            {
              key: "docs",
              header: "Documentos",
              render: (r) =>
                r.origin === "Desembolso" && r.direction === "salida" && r.sourceType === "credit" && r.sourceId ? (
                  <span className="flex gap-1">
                    <OfficialDocButton type="autorizacion-efectivo" label="Autorización" context="Caja" sources={[{ id: r.sourceId, label: r.reference }]} preset={{ operationId: r.id }} />
                    <OfficialDocButton type="recibo-efectivo" label="Recibo" context="Caja" sources={[{ id: r.sourceId, label: r.reference }]} preset={{ operationId: r.id }} />
                  </span>
                ) : null,
            },
          ]}
        />
        <p className="mt-2 text-[12px] text-muted">Totales filtrados en el pie; el saldo posterior corresponde al saldo global de caja. Las transferencias no se incluyen en caja física.</p>
      </Card>
      )}

      <Modal
        open={!!op}
        onOpenChange={(o) => !o && setOp(null)}
        title="Registrar operación de caja"
        description={`${company?.shortName ?? ""} · ${CUTOFF_LABEL}`}
        size="sm"
        footer={
          op && (
            <>
              <Button onClick={() => setOp(null)}>Cancelar</Button>
              <Button
                variant="primary"
                disabled={parseMoney(op.amount) <= 0 || op.concept.trim().length < 3}
                onClick={async () => {
                  if (!(await ask({ title: "¿Registrar la operación de caja?", body: `${op.direction === "entrada" ? "Entrada" : "Salida"} de ${money(parseMoney(op.amount))} · ${op.concept.trim()}` }))) return;
                  const r = actions.addCashOperation({ direction: op.direction, concept: op.concept.trim(), party: op.party, reference: op.reference || `${company?.folioPrefix}-OP-${Date.now() % 10000}`, amountCents: parseMoney(op.amount), time: op.time });
                  setOp(null);
                  toast(r.ok ? { title: "Operación registrada", body: "Se agregó al día en curso de la caja." } : { title: "No se registró", body: r.reason, tone: "info" });
                }}
              >
                Registrar
              </Button>
            </>
          )
        }
      >
        {op && (
          <div className="grid gap-3">
            <Field label="Tipo">
              <Segmented size="sm" label="Tipo" value={op.direction} onChange={(v) => setOp({ ...op, direction: v })} options={[{ value: "entrada", label: "Entrada" }, { value: "salida", label: "Salida" }]} />
            </Field>
            <Field label="Concepto" htmlFor="op-c">
              <Input id="op-c" value={op.concept} onChange={(e) => setOp({ ...op, concept: e.target.value })} />
            </Field>
            <Field label="Origen / contraparte" htmlFor="op-p">
              <Input id="op-p" value={op.party} onChange={(e) => setOp({ ...op, party: e.target.value })} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Importe" htmlFor="op-a">
                <Input id="op-a" inputMode="decimal" className="tnum text-right" value={op.amount} onChange={(e) => setOp({ ...op, amount: e.target.value.replace(/[^0-9.]/g, "") })} />
              </Field>
              <Field label="Hora" htmlFor="op-t">
                <Input id="op-t" type="time" value={op.time} onChange={(e) => setOp({ ...op, time: e.target.value })} />
              </Field>
              <Field label="Referencia" htmlFor="op-r">
                <Input id="op-r" value={op.reference} onChange={(e) => setOp({ ...op, reference: e.target.value })} />
              </Field>
            </div>
            <Notice tone="warn">Operación de caja. Las reglas de movimientos de caja entre cuentas están pendientes de aprobación.</Notice>
          </div>
        )}
      </Modal>

      <Drawer open={!!sel} onOpenChange={(o) => !o && setSel(null)} title={sel?.folio ?? ""} description={sel?.concept} footer={sel && sourceHref(sel) && <LinkButton href={sourceHref(sel)!} variant="primary">Ver movimiento origen</LinkButton>}>
        {sel && (
          <div className="space-y-4">
            <div className="rounded-xl bg-canvas p-4 text-center">
              <Money cents={sel.amountCents} dir={sel.direction === "entrada" ? "in" : "out"} className="font-serif text-[28px] font-semibold" />
              <p className="text-[12.5px] text-muted">{sel.direction === "entrada" ? "Entrada" : "Salida"} · {sel.origin}</p>
            </div>
            <DefList items={[["Fecha", fdate(sel.date)], ["Hora", sel.time], ["Concepto", sel.concept], ["Cliente / inversionista", sel.party], ["Referencia", sel.reference], ["Saldo posterior", money(sel.after)], ["Operador", sel.operator]]} />
            <Notice>Los movimientos de caja no se editan desde esta pantalla. No existe conciliación automática.</Notice>
            {sel.sourceType === "collection" && <Link href={`/documentos/recibo-cobro--${sel.sourceId}`} className="text-[13px] font-medium text-primary hover:underline">Ver recibo de cobro</Link>}
          </div>
        )}
      </Drawer>
    </div>
  );
}
