"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Download, Eye, FileText, Plus, Receipt, UserPlus, Wallet, Pencil } from "lucide-react";
import { DataTable, type Column } from "@/components/data-table";
import { ActiveChips, DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, LinkButton, Money, PageHeader, Segmented, StatusBadge, Notice } from "@/components/ui";
import { CUTOFF, fdate, integer, money, pct, rateLabel } from "@/lib/format";
import { centsPlain, exportCsv } from "@/lib/export";
import { MODE_LABEL } from "@/lib/schedule";
import { matchContext, summarizeAll, type CreditSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";
import { useToast } from "@/components/overlay";

const DEFAULTS = { q: "", estatus: "", plan: "", persona: "", desde: "", hasta: "", vdesde: "", vhasta: "", vista: "esencial" };

export default function CreditosPage() {
  const { state, prefs, setPrefs } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const [f, setF, clear] = useQueryState(DEFAULTS);
  const [quick, setQuick] = useState<CreditSummary | null>(null);
  const [selected, setSelected] = useState<string>();

  const rows = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    return summarizeAll(state).filter((s) => {
      const c = s.credit;
      const cl = state.clients.find((x) => x.id === c.clientId)!;
      if (!matchContext(prefs.context, c.channel)) return false;
      if (t && !(c.key.toLowerCase().includes(t) || cl.name.toLowerCase().includes(t) || cl.key.toLowerCase().includes(t))) return false;
      if (f.estatus === "vigentes" && s.status === "Liquidado") return false;
      if (f.estatus && f.estatus !== "vigentes" && s.status !== f.estatus) return false;
      if (f.plan && c.mode !== f.plan) return false;
      if (f.persona && cl.personType !== f.persona) return false;
      if (f.desde && c.startDate < f.desde) return false;
      if (f.hasta && c.startDate > f.hasta) return false;
      if (f.vdesde && c.dueDate < f.vdesde) return false;
      if (f.vhasta && c.dueDate > f.vhasta) return false;
      return true;
    });
  }, [state, prefs.context, f.q, f.estatus, f.plan, f.persona, f.desde, f.hasta, f.vdesde, f.vhasta]);

  const totals = useMemo(
    () => ({
      principal: rows.reduce((x, s) => x + s.credit.principalCents, 0),
      balance: rows.reduce((x, s) => x + s.capitalBalance, 0),
      pending: rows.reduce((x, s) => x + s.pendingTotal, 0),
      capPaid: rows.reduce((x, s) => x + s.capitalPaid, 0),
      intPaid: rows.reduce((x, s) => x + s.interestPaid, 0),
      totalPaid: rows.reduce((x, s) => x + s.totalPaid, 0),
    }),
    [rows],
  );

  const name = (s: CreditSummary) => state.clients.find((x) => x.id === s.credit.clientId)!.name;
  const full = f.vista === "completa";

  const cols: Column<CreditSummary>[] = [
    {
      key: "key",
      header: "Clave · Cliente",
      sticky: true,
      width: "250px",
      sort: (s) => s.credit.key,
      render: (s) => (
        <div className="flex items-center gap-2">
          {s.status === "En mora" && <span className="h-6 w-1 shrink-0 rounded-full bg-bad" aria-hidden />}
          <div className="min-w-0">
            <Link href={`/creditos/${s.credit.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-ink hover:text-primary hover:underline">
              {s.credit.key}
            </Link>
            <p className="max-w-[200px] truncate text-[12px] text-muted">{name(s)}</p>
          </div>
        </div>
      ),
      footer: `${integer(rows.length)} créditos`,
    },
    { key: "fecha", header: "Fecha", sort: (s) => s.credit.startDate, render: (s) => fdate(s.credit.startDate) },
    { key: "monto", header: "Monto", align: "right", sort: (s) => s.credit.principalCents, render: (s) => money(s.credit.principalCents), footer: money(totals.principal) },
    { key: "plazo", header: "Plazo", align: "right", sort: (s) => s.credit.term, render: (s) => `${s.credit.term} meses` },
    { key: "tasa", header: "Tasa de interés", title: "Tasa con periodicidad explícita", sort: (s) => s.credit.rate.value, render: (s) => rateLabel(s.credit.rate) },
    ...(full
      ? ([
          { key: "intmes", header: "Int. mensual / pago fijo", align: "right", sort: (s: CreditSummary) => s.monthlyPayment, render: (s: CreditSummary) => money(s.monthlyPayment) },
          { key: "renov", header: "Renovación", render: (s: CreditSummary) => fdate(s.credit.renewalDate) },
          { key: "prestamo", header: "Préstamo (saldo total)", title: "Capital e intereses pendientes", align: "right", sort: (s: CreditSummary) => s.pendingTotal, render: (s: CreditSummary) => money(s.pendingTotal), footer: money(totals.pending) },
          { key: "cappag", header: "Pago de capital", align: "right", sort: (s: CreditSummary) => s.capitalPaid, render: (s: CreditSummary) => money(s.capitalPaid), footer: money(totals.capPaid) },
        ] as Column<CreditSummary>[])
      : []),
    { key: "saldo", header: "Saldo de capital", align: "right", sort: (s) => s.capitalBalance, render: (s) => <span className="font-semibold">{money(s.capitalBalance)}</span>, footer: money(totals.balance) },
    ...(full
      ? ([
          { key: "intpag", header: "Pago de interés", align: "right", sort: (s: CreditSummary) => s.interestPaid, render: (s: CreditSummary) => money(s.interestPaid), footer: money(totals.intPaid) },
          { key: "pagotot", header: "Pago total", align: "right", sort: (s: CreditSummary) => s.totalPaid, render: (s: CreditSummary) => money(s.totalPaid), footer: money(totals.totalPaid) },
          { key: "part", header: "% cartera", title: "Saldo de capital / saldo de capital filtrado", align: "right", sort: (s: CreditSummary) => s.capitalBalance, render: (s: CreditSummary) => (totals.balance ? pct((s.capitalBalance / totals.balance) * 100) : "—"), footer: totals.balance ? "100.0%" : "" },
        ] as Column<CreditSummary>[])
      : []),
    { key: "venc", header: "Vencimiento", sort: (s) => s.credit.dueDate, render: (s) => fdate(s.credit.dueDate) },
    ...(full ? ([{ key: "canal", header: "Contexto", render: (s: CreditSummary) => <ChannelBadge channel={s.credit.channel} /> }] as Column<CreditSummary>[]) : []),
    { key: "status", header: "Estatus", sort: (s) => s.status, render: (s) => <StatusBadge status={s.status} /> },
    {
      key: "acc",
      header: <span className="sr-only">Acciones</span>,
      align: "right",
      render: (s) => (
        <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
          <button type="button" title="Vista rápida" aria-label={`Vista rápida ${s.credit.key}`} onClick={() => setQuick(s)} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas hover:text-ink">
            <Eye size={15} />
          </button>
          <Link href={`/creditos/${s.credit.id}?tab=estado-cuenta`} title="Estado de cuenta" aria-label={`Estado de cuenta ${s.credit.key}`} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas hover:text-ink">
            <FileText size={15} />
          </Link>
          {s.status !== "Liquidado" && (
            <Link href={`/cobranza/nuevo?credito=${s.credit.id}`} title="Registrar cobro" aria-label={`Registrar cobro ${s.credit.key}`} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas hover:text-primary">
              <Receipt size={15} />
            </Link>
          )}
          <button type="button" title="Editar datos (demo)" aria-label={`Editar datos (demo) ${s.credit.key}`} onClick={() => toast({ title: "Vista de demostración", body: "La edición se habilitará en el sistema definitivo.", tone: "info" })} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas hover:text-ink">
            <Pencil size={15} />
          </button>
        </div>
      ),
    },
  ];

  const chips = [
    f.q && { label: `Búsqueda: ${f.q}`, onRemove: () => setF({ q: "" }) },
    f.estatus && { label: `Estatus: ${f.estatus === "vigentes" ? "Activos y en mora" : f.estatus}`, onRemove: () => setF({ estatus: "" }) },
    f.plan && { label: `Plan: ${MODE_LABEL[f.plan as keyof typeof MODE_LABEL]}`, onRemove: () => setF({ plan: "" }) },
    f.persona && { label: f.persona, onRemove: () => setF({ persona: "" }) },
    (f.desde || f.hasta) && { label: `Otorgado: ${f.desde ? fdate(f.desde) : "…"} – ${f.hasta ? fdate(f.hasta) : "…"}`, onRemove: () => setF({ desde: "", hasta: "" }) },
    (f.vdesde || f.vhasta) && { label: `Vence: ${f.vdesde ? fdate(f.vdesde) : "…"} – ${f.vhasta ? fdate(f.vhasta) : "…"}`, onRemove: () => setF({ vdesde: "", vhasta: "" }) },
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  const doExport = () => {
    exportCsv(
      `cartera-creditos-demo-${CUTOFF}`,
      ["Clave", "Cliente", "Contexto", "Fecha", "Monto", "Plazo (meses)", "Tasa", "Saldo de capital", "Préstamo (saldo total)", "Capital pagado", "Interés pagado", "Vencimiento", "Estatus"],
      rows.map((s) => [s.credit.key, name(s), s.credit.channel, s.credit.startDate, centsPlain(s.credit.principalCents), s.credit.term, rateLabel(s.credit.rate), centsPlain(s.capitalBalance), centsPlain(s.pendingTotal), centsPlain(s.capitalPaid), centsPlain(s.interestPaid), s.credit.dueDate, s.status]),
    );
    toast({ title: "Exportación generada", body: `CSV con ${rows.length} créditos ficticios.` });
  };

  const q = quick;
  const qGuar = q ? state.guarantees.filter((g) => g.creditId === q.credit.id) : [];
  const qGuarVal = qGuar.reduce((x, g) => x + g.valueCents, 0);

  return (
    <div className="anim-fade">
      <PageHeader
        title="Cartera de créditos"
        subtitle="Consulta y administra los créditos de la operación"
        actions={
          <>
            <Button icon={Download} onClick={doExport}>
              Exportar vista
            </Button>
            <LinkButton href="/clientes?nuevo=1" icon={UserPlus}>
              Nuevo cliente
            </LinkButton>
            <LinkButton href="/creditos/nuevo" variant="primary" icon={Plus}>
              Nuevo crédito
            </LinkButton>
          </>
        }
      />

      <Card className="p-4">
        <FilterBar>
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Buscar por clave, cliente o folio…" />
          <MiniSelect
            label="Estatus"
            value={f.estatus}
            onChange={(v) => setF({ estatus: v })}
            options={[
              { value: "", label: "Todos" },
              { value: "vigentes", label: "Activos y en mora" },
              { value: "Activo", label: "Activo" },
              { value: "En mora", label: "En mora" },
              { value: "Liquidado", label: "Liquidado" },
            ]}
          />
          <MiniSelect
            label="Plan"
            value={f.plan}
            onChange={(v) => setF({ plan: v })}
            options={[{ value: "", label: "Todos" }, ...Object.entries(MODE_LABEL).map(([value, label]) => ({ value, label }))]}
          />
          <MiniSelect
            label="Tipo de persona"
            value={f.persona}
            onChange={(v) => setF({ persona: v })}
            options={[
              { value: "", label: "Todas" },
              { value: "Persona física", label: "Persona física" },
              { value: "Persona moral", label: "Persona moral" },
            ]}
          />
          <DateRange label="Otorgamiento" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
          <DateRange label="Vencimiento" from={f.vdesde} to={f.vhasta} onChange={(a, b) => setF({ vdesde: a, vhasta: b })} />
          <Button size="sm" variant="ghost" className="h-9" onClick={clear}>
            Limpiar
          </Button>
        </FilterBar>
        <ActiveChips chips={chips} onClear={clear} />
      </Card>

      <Card className="mt-4 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="font-semibold text-ink">{integer(rows.length)} créditos</span>
            <span className="text-muted">·</span>
            <span className="text-ink-2">
              Saldo de capital filtrado <span className="tnum font-semibold text-ink">{money(totals.balance)}</span>
            </span>
            {prefs.context !== "todas" && <Badge tone="info">Contexto: {prefs.context === "efectivo" ? "Efectivo" : "Transferencia"}</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              size="sm"
              label="Columnas"
              value={f.vista as "esencial" | "completa"}
              onChange={(v) => setF({ vista: v })}
              options={[
                { value: "esencial", label: "Esencial" },
                { value: "completa", label: "Vista detallada" },
              ]}
            />
            <Segmented
              size="sm"
              label="Densidad"
              value={prefs.density}
              onChange={(v) => setPrefs({ density: v })}
              options={[
                { value: "comoda", label: "Cómoda" },
                { value: "compacta", label: "Compacta" },
              ]}
            />
          </div>
        </div>
        <DataTable
          caption="Cartera de créditos"
          rows={rows}
          columns={cols}
          rowKey={(s) => s.credit.id}
          selectedKey={selected}
          onRowClick={(s) => {
            setSelected(s.credit.id);
            setQuick(s);
          }}
          rowClassName={(s) => (s.status === "Liquidado" ? "!text-ok" : s.status === "En mora" ? "!text-bad" : undefined)}
          initialSort={{ key: "key", dir: "asc" }}
          maxHeight="calc(100vh - 360px)"
        />
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {[
            ["Monto total", totals.principal, 100],
            ["Préstamo (saldo total)", totals.pending, null],
            ["Pago de capital", totals.capPaid, totals.principal ? (totals.capPaid / totals.principal) * 100 : 0],
            ["Saldo de capital", totals.balance, totals.principal ? (totals.balance / totals.principal) * 100 : 0],
            ["Pago de interés", totals.intPaid, null],
            ["Pago total", totals.totalPaid, null],
          ].map(([l, v, p]) => (
            <div key={String(l)} className="rounded-lg border border-line bg-canvas/60 px-3 py-2">
              <p className="text-[11px] text-muted">{l}</p>
              <p className="tnum text-[13.5px] font-semibold">{money(Number(v))}</p>
              {p !== null && <p className="tnum text-[11px] text-ink-2">Part. {pct(Number(p))} del monto</p>}
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-bad" aria-hidden /> En mora (texto rojo)</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-ok" aria-hidden /> Liquidado (texto verde)</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-ink" aria-hidden /> Activo</span>
          <span>· Clic en una fila para vista rápida. Columnas y colores tomados de la tabla de clientes del sistema actual.</span>
        </div>
      </Card>

      <Drawer
        open={!!q}
        onOpenChange={(o) => !o && setQuick(null)}
        title={q ? q.credit.key : ""}
        description={q ? name(q) : undefined}
        footer={
          q && (
            <>
              {q.status !== "Liquidado" && (
                <LinkButton href={`/cobranza/nuevo?credito=${q.credit.id}`} icon={Wallet}>
                  Registrar cobro
                </LinkButton>
              )}
              <Button variant="primary" onClick={() => router.push(`/creditos/${q.credit.id}`)}>
                Ver expediente
              </Button>
            </>
          )
        }
      >
        {q && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              <StatusBadge status={q.status} />
              <ChannelBadge channel={q.credit.channel} />
              <Badge tone="neutral">{MODE_LABEL[q.credit.mode]}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-canvas p-3">
                <p className="text-[12px] text-muted">Saldo de capital</p>
                <p className="tnum text-[20px] font-semibold text-ink">{money(q.capitalBalance)}</p>
              </div>
              <div className={`rounded-xl p-3 ${q.overdue ? "bg-bad-bg" : "bg-canvas"}`}>
                <p className={`text-[12px] ${q.overdue ? "text-bad" : "text-muted"}`}>Saldo vencido</p>
                <p className={`tnum text-[20px] font-semibold ${q.overdue ? "text-bad" : "text-ink"}`}>{money(q.overdue)}</p>
              </div>
            </div>
            <DefList
              items={[
                ["Cliente", name(q)],
                ["Monto original", money(q.credit.principalCents)],
                ["Plazo", `${q.credit.term} meses`],
                ["Tasa de interés", rateLabel(q.credit.rate)],
                ["Siguiente vencimiento", q.nextDue ? `${fdate(q.nextDue.date)} · ${money(q.nextDue.amount)}` : "—"],
                ["Moratorios", <Money key="m" cents={q.lateFee} />],
                ["Garantías", qGuar.length ? `${qGuar.length} · ${money(qGuarVal)}` : "Sin garantías"],
                ["Aforo (garantía ÷ préstamo)", qGuarVal && q.pendingTotal ? `${(qGuarVal / q.pendingTotal).toFixed(2)}×` : "—"],
              ]}
            />
            <Notice>Aforo = valor de las garantías contra el préstamo (saldo total), como se mostró en la reunión. Cifras ficticias.</Notice>
          </div>
        )}
      </Drawer>
    </div>
  );
}
