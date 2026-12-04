"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Download, Eye, FileText, Plus, Receipt, UserPlus, Wallet } from "lucide-react";
import { ColumnPicker, usePersistentState } from "@/components/column-picker";
import { CompanyBadge, ConsolidatedNotice } from "@/components/company";
import { DataTable, type Column } from "@/components/data-table";
import { ActiveChips, DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, LinkButton, Money, Notice, PageHeader, Segmented, StatusBadge } from "@/components/ui";
import { CUTOFF, fdate, integer, money, parseMoney, pct, rateLabel } from "@/lib/format";
import { centsPlain, exportCsv } from "@/lib/export";
import { MODE_SHORT } from "@/lib/schedule";
import { matchContext, summarizeAll, type CreditSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";
import { CARTERA_TYPES, reportCartera } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";

const DEFAULTS = { q: "", estatus: "", plan: "", persona: "", promotor: "", desde: "", hasta: "", vdesde: "", vhasta: "", min: "", max: "" };

const ALL_COLS: { key: string; label: string; locked?: boolean }[] = [
  { key: "key", label: "Clave · Cliente", locked: true },
  { key: "empresa", label: "Empresa" },
  { key: "tipo", label: "Tipo de crédito" },
  { key: "modalidad", label: "Modalidad" },
  { key: "inicio", label: "Fecha de inicio" },
  { key: "venc", label: "Fecha de vencimiento" },
  { key: "plazo", label: "Plazo" },
  { key: "monto", label: "Monto original" },
  { key: "tasa", label: "Tasa de interés" },
  { key: "mora", label: "Tasa moratoria" },
  { key: "cappag", label: "Capital pagado" },
  { key: "intpag", label: "Intereses pagados" },
  { key: "saldo", label: "Saldo de capital" },
  { key: "vencido", label: "Saldo vencido" },
  { key: "morat", label: "Moratorios" },
  { key: "prox", label: "Próximo vencimiento" },
  { key: "part", label: "Participación en cartera" },
  { key: "forma", label: "Forma de pago" },
  { key: "legado", label: "Id. heredado" },
  { key: "status", label: "Estatus" },
];
const SUMMARY = ["key", "empresa", "modalidad", "monto", "saldo", "vencido", "prox", "status"];
const DETAIL = ALL_COLS.map((c) => c.key);

export default function CreditosPage() {
  const { state, prefs, canWrite } = useDemo();
  const [report, setReport] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const [f, setF, clear] = useQueryState(DEFAULTS);
  const [quick, setQuick] = useState<CreditSummary | null>(null);
  const [selected, setSelected] = useState<string>();
  const [visible, setVisible] = usePersistentState<string[]>("apsara-cols-creditos", SUMMARY);
  const consolidated = prefs.company === "consolidado";

  const rows = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    const min = f.min ? parseMoney(f.min) : 0;
    const max = f.max ? parseMoney(f.max) : Infinity;
    return summarizeAll(state).filter((s) => {
      const c = s.credit;
      const cl = state.clients.find((x) => x.id === c.clientId)!;
      if (!matchContext(prefs.context, c.channel)) return false;
      if (t && !(c.key.toLowerCase().includes(t) || cl.name.toLowerCase().includes(t) || cl.key.toLowerCase().includes(t) || (c.legacyId ?? "").includes(t))) return false;
      if (f.estatus === "vigentes" && s.status === "Liquidado") return false;
      if (f.estatus && f.estatus !== "vigentes" && s.status !== f.estatus) return false;
      if (f.plan && c.mode !== f.plan) return false;
      if (f.persona && cl.personType !== f.persona) return false;
      if (f.promotor && !c.promoterIds.includes(f.promotor)) return false;
      if (f.desde && c.startDate < f.desde) return false;
      if (f.hasta && c.startDate > f.hasta) return false;
      if (f.vdesde && c.dueDate < f.vdesde) return false;
      if (f.vhasta && c.dueDate > f.vhasta) return false;
      if (c.principalCents < min || c.principalCents > max) return false;
      return true;
    });
  }, [state, prefs.context, f.q, f.estatus, f.plan, f.persona, f.promotor, f.desde, f.hasta, f.vdesde, f.vhasta, f.min, f.max]);

  useEffect(() => {
    try {
      sessionStorage.setItem("apsara-nav-creditos", JSON.stringify(rows.map((s) => s.credit.id)));
    } catch {}
  }, [rows]);

  const totals = useMemo(() => {
    const sum = (fn: (s: CreditSummary) => number) => rows.reduce((x, s) => x + fn(s), 0);
    return {
      principal: sum((s) => s.credit.principalCents),
      balance: sum((s) => s.capitalBalance),
      capPaid: sum((s) => s.capitalPaid),
      intPaid: sum((s) => s.interestPaid),
      overdue: sum((s) => s.overdue),
      late: sum((s) => s.lateFee),
      intPending: sum((s) => s.interestPending),
    };
  }, [rows]);

  const name = (s: CreditSummary) => state.clients.find((x) => x.id === s.credit.clientId)!.name;
  const has = (k: string) => visible.includes(k);
  const r = "right" as const;

  const defs: Record<string, Column<CreditSummary>> = {
    key: {
      key: "key",
      header: "Clave · Cliente",
      sticky: true,
      width: "230px",
      sort: (s) => s.credit.key,
      render: (s) => (
        <div className="flex items-center gap-2">
          {s.status === "En mora" && <span className="h-6 w-1 shrink-0 rounded-full bg-bad" aria-hidden />}
          <div className="min-w-0">
            <Link href={`/creditos/${s.credit.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-ink hover:text-primary hover:underline">
              {s.credit.key}
            </Link>
            <p className="max-w-[190px] truncate text-[11.5px] text-muted">{name(s)}</p>
          </div>
        </div>
      ),
      footer: `${integer(rows.length)} créditos`,
    },
    empresa: { key: "empresa", header: "Empresa", sort: (s) => s.credit.companyId, render: (s) => <CompanyBadge id={s.credit.companyId} /> },
    tipo: { key: "tipo", header: "Tipo de crédito", render: (s) => s.credit.creditType },
    modalidad: { key: "modalidad", header: "Modalidad", sort: (s) => s.credit.mode, render: (s) => MODE_SHORT[s.credit.mode] },
    inicio: { key: "inicio", header: "Inicio", sort: (s) => s.credit.startDate, render: (s) => fdate(s.credit.startDate) },
    venc: { key: "venc", header: "Vencimiento", sort: (s) => s.credit.dueDate, render: (s) => fdate(s.credit.dueDate) },
    plazo: { key: "plazo", header: "Plazo", align: r, sort: (s) => s.credit.term, render: (s) => `${s.credit.term} m` },
    monto: { key: "monto", header: "Monto original", align: r, sort: (s) => s.credit.principalCents, render: (s) => money(s.credit.principalCents), footer: money(totals.principal) },
    tasa: { key: "tasa", header: "Tasa", sort: (s) => s.credit.rate.value, render: (s) => rateLabel(s.credit.rate) },
    mora: { key: "mora", header: "Tasa morat.", render: (s) => rateLabel(s.credit.lateRate) },
    cappag: { key: "cappag", header: "Capital pagado", align: r, sort: (s) => s.capitalPaid, render: (s) => money(s.capitalPaid), footer: money(totals.capPaid) },
    intpag: { key: "intpag", header: "Intereses pagados", title: "Sólo interés ordinario; no incluye GPS ni otros conceptos", align: r, sort: (s) => s.interestPaid, render: (s) => money(s.interestPaid), footer: money(totals.intPaid) },
    saldo: { key: "saldo", header: "Saldo de capital", align: r, sort: (s) => s.capitalBalance, render: (s) => <span className="font-semibold">{money(s.capitalBalance)}</span>, footer: money(totals.balance) },
    vencido: { key: "vencido", header: "Saldo vencido", align: r, sort: (s) => s.overdue, render: (s) => (s.overdue ? <span className="text-bad">{money(s.overdue)}</span> : "—"), footer: money(totals.overdue) },
    morat: { key: "morat", header: "Moratorios", align: r, sort: (s) => s.lateFee, render: (s) => (s.lateFee ? money(s.lateFee) : "—"), footer: money(totals.late) },
    prox: { key: "prox", header: "Próximo venc.", sort: (s) => s.nextDue?.date ?? "9", render: (s) => (s.nextDue ? <span>{fdate(s.nextDue.date)} <span className="text-muted">· {money(s.nextDue.amount)}</span></span> : "—") },
    part: { key: "part", header: "% cartera", title: "Saldo de capital ÷ saldo de capital de los créditos filtrados", align: r, sort: (s) => s.capitalBalance, render: (s) => (totals.balance ? pct((s.capitalBalance / totals.balance) * 100) : "—"), footer: totals.balance ? "100.0%" : "" },
    forma: { key: "forma", header: "Forma de pago", render: (s) => <ChannelBadge channel={s.credit.channel} /> },
    legado: { key: "legado", header: "Id. heredado", title: "Identificador ilustrativo de Access; no es único entre empresas", render: (s) => <span className="text-muted">{s.credit.legacyId ?? "—"}</span> },
    status: { key: "status", header: "Estatus", sort: (s) => s.status, render: (s) => <StatusBadge status={s.status} /> },
  };

  const cols: Column<CreditSummary>[] = [
    ...ALL_COLS.filter((c) => has(c.key) && (c.key !== "empresa" || consolidated || has("empresa"))).map((c) => defs[c.key]),
    {
      key: "acc",
      header: <span className="sr-only">Acciones</span>,
      align: r,
      render: (s) => (
        <div className="flex justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
          <button type="button" title="Vista rápida" aria-label={`Vista rápida ${s.credit.key}`} onClick={() => setQuick(s)} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas hover:text-ink">
            <Eye size={15} />
          </button>
          <Link href={`/creditos/${s.credit.id}?tab=estado-cuenta`} title="Estado de cuenta" aria-label={`Estado de cuenta ${s.credit.key}`} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas hover:text-ink">
            <FileText size={15} />
          </Link>
          {s.status !== "Liquidado" && canWrite && (
            <Link href={`/cobranza/nuevo?credito=${s.credit.id}`} title="Registrar cobro" aria-label={`Registrar cobro ${s.credit.key}`} className="rounded-md p-1.5 text-ink-2 hover:bg-canvas hover:text-primary">
              <Receipt size={15} />
            </Link>
          )}
        </div>
      ),
    },
  ];

  const promoters = state.promoters.filter((p) => p.scope === "Créditos");
  const chips = [
    f.q && { label: `Búsqueda: ${f.q}`, onRemove: () => setF({ q: "" }) },
    f.estatus && { label: `Estatus: ${f.estatus === "vigentes" ? "Activos y en mora" : f.estatus}`, onRemove: () => setF({ estatus: "" }) },
    f.plan && { label: `Modalidad: ${MODE_SHORT[f.plan as keyof typeof MODE_SHORT]}`, onRemove: () => setF({ plan: "" }) },
    f.persona && { label: f.persona, onRemove: () => setF({ persona: "" }) },
    f.promotor && { label: `Promotor: ${promoters.find((p) => p.id === f.promotor)?.name ?? f.promotor}`, onRemove: () => setF({ promotor: "" }) },
    (f.desde || f.hasta) && { label: `Inicio: ${f.desde ? fdate(f.desde) : "…"} – ${f.hasta ? fdate(f.hasta) : "…"}`, onRemove: () => setF({ desde: "", hasta: "" }) },
    (f.vdesde || f.vhasta) && { label: `Vence: ${f.vdesde ? fdate(f.vdesde) : "…"} – ${f.vhasta ? fdate(f.vhasta) : "…"}`, onRemove: () => setF({ vdesde: "", vhasta: "" }) },
    (f.min || f.max) && { label: `Monto: ${f.min || "0"} – ${f.max || "∞"}`, onRemove: () => setF({ min: "", max: "" }) },
  ].filter(Boolean) as { label: string; onRemove: () => void }[];

  const doExport = () => {
    exportCsv(
      `cartera-creditos-${prefs.company}-${CUTOFF}`,
      ["Empresa", "Clave", "Id heredado", "Cliente", "Tipo", "Modalidad", "Forma de pago", "Inicio", "Vencimiento", "Plazo (meses)", "Monto original", "Tasa", "Tasa moratoria", "Capital pagado", "Intereses pagados", "Saldo de capital", "Saldo vencido", "Moratorios", "Próximo vencimiento", "% cartera (s/ filtrado)", "Estatus"],
      rows.map((s) => [s.credit.companyId.toUpperCase(), s.credit.key, s.credit.legacyId ?? "", name(s), s.credit.creditType, MODE_SHORT[s.credit.mode], s.credit.channel, s.credit.startDate, s.credit.dueDate, s.credit.term, centsPlain(s.credit.principalCents), rateLabel(s.credit.rate), rateLabel(s.credit.lateRate), centsPlain(s.capitalPaid), centsPlain(s.interestPaid), centsPlain(s.capitalBalance), centsPlain(s.overdue), centsPlain(s.lateFee), s.nextDue?.date ?? "", totals.balance ? ((s.capitalBalance / totals.balance) * 100).toFixed(2) : "", s.status]),
    );
    toast({ title: "Exportación CSV generada", body: `${rows.length} créditos · compatible con Excel.` });
  };

  const q = quick;
  const qGuar = q ? state.guarantees.filter((g) => g.creditId === q.credit.id) : [];
  const qGuarVal = qGuar.reduce((x, g) => x + g.valueCents, 0);
  const byCompany = consolidated ? (["apsara", "ashir"] as const).map((cid) => ({ cid, n: rows.filter((s) => s.credit.companyId === cid).length, bal: rows.filter((s) => s.credit.companyId === cid).reduce((x, s) => x + s.capitalBalance, 0) })) : [];

  return (
    <div className="anim-fade">
      <ReportModal
        open={report}
        onOpenChange={setReport}
        title="Reporte de cartera"
        description="Incluye todos los registros de la empresa activa que cumplan los filtros del reporte, no sólo la página visible."
        types={CARTERA_TYPES}
        range
        statuses={[{ value: "todos", label: "Todos" }, { value: "Activo", label: "Activo" }, { value: "En mora", label: "En mora" }, { value: "Liquidado", label: "Liquidado" }, { value: "Cancelado", label: "Cancelado" }]}
        fields={[{ key: "channel", label: "Forma de pago", options: [{ value: "todos", label: "Todas" }, { value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }] }]}
        build={(o, meta) => reportCartera(state, o, meta)}
      />
      <PageHeader
        title="Cartera de créditos"
        subtitle="Vista resumida o detallada de los expedientes de crédito de la empresa activa"
        actions={
          <>
            <Button size="sm" variant="primary" icon={FileText} onClick={() => setReport(true)}>
              Generar reporte
            </Button>
            <Button size="sm" icon={Download} onClick={doExport}>
              Exportar CSV
            </Button>
            {canWrite && (
              <>
                <LinkButton size="sm" href="/clientes?nuevo=1" icon={UserPlus}>
                  Nuevo cliente
                </LinkButton>
                <LinkButton size="sm" href="/creditos/nuevo" variant="primary" icon={Plus}>
                  Nuevo crédito
                </LinkButton>
              </>
            )}
          </>
        }
      />
      <ConsolidatedNotice className="mb-3" />

      <Card className="p-3">
        <FilterBar>
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Clave, cliente o id. heredado…" />
          <MiniSelect label="Estatus" value={f.estatus} onChange={(v) => setF({ estatus: v })} options={[{ value: "", label: "Todos" }, { value: "vigentes", label: "Activos y en mora" }, { value: "Activo", label: "Activo" }, { value: "En mora", label: "En mora" }, { value: "Liquidado", label: "Liquidado" }]} />
          <MiniSelect label="Modalidad" value={f.plan} onChange={(v) => setF({ plan: v })} options={[{ value: "", label: "Todas" }, ...Object.entries(MODE_SHORT).map(([value, label]) => ({ value, label }))]} />
          <MiniSelect label="Promotor" value={f.promotor} onChange={(v) => setF({ promotor: v })} options={[{ value: "", label: "Todos" }, ...promoters.map((p) => ({ value: p.id, label: p.name }))]} />
          <MiniSelect label="Tipo de persona" value={f.persona} onChange={(v) => setF({ persona: v })} options={[{ value: "", label: "Todas" }, { value: "Persona física", label: "Física" }, { value: "Persona moral", label: "Moral" }]} />
          <DateRange label="Inicio" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
          <DateRange label="Vencimiento" from={f.vdesde} to={f.vhasta} onChange={(a, b) => setF({ vdesde: a, vhasta: b })} />
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-[11.5px] font-medium text-muted">Monto original</legend>
            <div className="flex items-center gap-1">
              <input aria-label="Monto mínimo" inputMode="decimal" placeholder="Mín." value={f.min} onChange={(e) => setF({ min: e.target.value.replace(/[^0-9.]/g, "") })} className="tnum h-9 w-[96px] rounded-lg border border-line bg-white px-2 text-right text-[12.5px]" />
              <span className="text-muted">–</span>
              <input aria-label="Monto máximo" inputMode="decimal" placeholder="Máx." value={f.max} onChange={(e) => setF({ max: e.target.value.replace(/[^0-9.]/g, "") })} className="tnum h-9 w-[96px] rounded-lg border border-line bg-white px-2 text-right text-[12.5px]" />
            </div>
          </fieldset>
          <Button size="sm" variant="ghost" className="h-9" onClick={clear}>
            Limpiar
          </Button>
        </FilterBar>
        <ActiveChips chips={chips} onClear={clear} />
      </Card>

      <Card className="mt-3 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[13px]">
            <span className="font-semibold text-ink">{integer(rows.length)} créditos</span>
            <span className="text-muted">·</span>
            <span className="text-ink-2">
              Saldo de capital filtrado <span className="tnum font-semibold text-ink">{money(totals.balance)}</span>
            </span>
            {prefs.context !== "todas" && <Badge tone="info">Forma de pago: {prefs.context === "efectivo" ? "Efectivo" : "Transferencia"}</Badge>}
            {byCompany.map((b) => (
              <span key={b.cid} className="flex items-center gap-1.5 text-[12px] text-ink-2">
                <CompanyBadge id={b.cid} /> {b.n} · <span className="tnum font-semibold">{money(b.bal)}</span>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Segmented size="sm" label="Vista" value={visible.length > SUMMARY.length + 2 ? "det" : "res"} onChange={(v) => setVisible(v === "det" ? DETAIL : SUMMARY)} options={[{ value: "res", label: "Resumida" }, { value: "det", label: "Detallada" }]} />
            <ColumnPicker all={ALL_COLS} visible={visible} onChange={setVisible} presets={[{ label: "Resumida", keys: SUMMARY }, { label: "Detallada", keys: DETAIL }]} />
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
          pageSize={25}
          maxHeight="calc(100vh - 330px)"
        />
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {[
            ["Monto original", totals.principal],
            ["Capital pagado", totals.capPaid],
            ["Saldo de capital", totals.balance],
            ["Saldo vencido", totals.overdue],
            ["Intereses pagados", totals.intPaid],
            ["Intereses pendientes", totals.intPending],
            ["Moratorios pendientes", totals.late],
          ].map(([l, v]) => (
            <div key={String(l)} className="rounded-lg border border-line bg-canvas/60 px-3 py-1.5">
              <p className="text-[11px] text-muted">{l}</p>
              <p className="tnum text-[13px] font-semibold">{money(Number(v))}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] text-muted">
          % cartera = saldo de capital del crédito ÷ saldo de capital de los {integer(rows.length)} créditos filtrados ({money(totals.balance)}). Los intereses pagados excluyen GPS, seguros, gastos y moratorios. Texto rojo: en mora · verde: liquidado.
        </p>
      </Card>

      <Drawer
        open={!!q}
        onOpenChange={(o) => !o && setQuick(null)}
        title={q ? q.credit.key : ""}
        description={q ? name(q) : undefined}
        footer={
          q && (
            <>
              {q.status !== "Liquidado" && canWrite && (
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
              <CompanyBadge id={q.credit.companyId} />
              <StatusBadge status={q.status} />
              <ChannelBadge channel={q.credit.channel} />
              <Badge tone="neutral">{MODE_SHORT[q.credit.mode]}</Badge>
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
                ["Id. heredado", q.credit.legacyId ?? "—"],
                ["Monto original", money(q.credit.principalCents)],
                ["Plazo", `${q.credit.term} meses`],
                ["Tasa de interés", rateLabel(q.credit.rate)],
                ["Intereses pendientes", money(q.interestPending)],
                ["Siguiente vencimiento", q.nextDue ? `${fdate(q.nextDue.date)} · ${money(q.nextDue.amount)}` : "—"],
                ["Moratorios", <Money key="m" cents={q.lateFee} />],
                ["Garantías", qGuar.length ? `${qGuar.length} · ${money(qGuarVal)}` : "Sin garantías"],
              ]}
            />
            <Notice>El criterio de aforo se muestra en el expediente y en Garantías como ilustrativo, pendiente de validación.</Notice>
          </div>
        )}
      </Drawer>
    </div>
  );
}
