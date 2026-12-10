"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDownCircle, CalendarClock, Coins, FileDown, PiggyBank, Plus, UserPlus } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useToast } from "@/components/overlay";
import { Button, Card, ChannelBadge, KpiCard, LinkButton, PageHeader, StatusBadge, Tabs, TextArea, TextField, SelectField } from "@/components/ui";
import { CUTOFF, fdate, integer, money, rateLabel } from "@/lib/format";
import { investmentObligations, investmentRates, monthRange, nextMonthRange } from "@/lib/finance";
import { INVESTMENT_TYPES, reportFilterFields, reportInvestments } from "@/features/reports/builders";
import { ReportModal } from "@/features/reports/report-modal";
import { matchContext, summarizeInvestment, type InvestmentSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { PersonType } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

export default function InversionesPage() {
  const { state, prefs, actions, canWrite, company } = useDemo();
  const consolidated = prefs.company === "consolidado";
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useQueryState({ tab: "inversiones", q: "", estado: "", desde: "", hasta: "", plazo: "", periodo: "", pdesde: "", phasta: "", per: "" });
  const [report, setReport] = useState(false);
  // Periodo de obligaciones (§11/§12): por defecto todos los registros; filtra por fechas de pago de rendimiento o vencimiento de capital.
  const period = f.periodo === "mes" ? monthRange(CUTOFF) : f.periodo === "siguiente" ? nextMonthRange(CUTOFF) : f.periodo === "rango" && (f.pdesde || f.phasta) ? { from: f.pdesde || "0000-01-01", to: f.phasta || "9999-12-31" } : null;
  const obligations = useMemo(() => (period ? investmentObligations({ ...state, investments: state.investments.filter((i) => matchContext(prefs.context, i.channel)) }, period.from, period.to) : null), [state, prefs.context, period?.from, period?.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const inPeriod = useMemo(() => (obligations ? new Set([...obligations.capital, ...obligations.yields].map((e) => e.sourceId)) : null), [obligations]);
  const [newInv, setNewInv] = useState(false);
  const [form, setForm] = useState({ name: "", personType: "Persona física" as PersonType, mobile: "", email: "", street: "", municipality: "", notes: "" });
  const [tried, setTried] = useState(false);

  const sums = useMemo(() => state.investments.filter((i) => matchContext(prefs.context, i.channel)).map((i) => summarizeInvestment(i, state.investmentMovements)), [state, prefs.context]);
  const investorName = (id: string) => state.investors.find((x) => x.id === id)?.name ?? "";

  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return sums.filter((s) => {
      const inv = s.investment;
      if (t && !(inv.key.toLowerCase().includes(t) || investorName(inv.investorId).toLowerCase().includes(t))) return false;
      if (f.estado && s.status !== f.estado) return false;
      if (f.desde && inv.startDate < f.desde) return false;
      if (f.hasta && inv.startDate > f.hasta) return false;
      if (f.plazo === "corto" && inv.term > 12) return false;
      if (f.plazo === "largo" && inv.term <= 12) return false;
      if (f.per && inv.rate.period !== f.per) return false;
      if (inPeriod && !inPeriod.has(inv.id)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sums, f.q, f.estado, f.desde, f.hasta, f.plazo, f.per, inPeriod]);

  const investors = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.investors
      .map((iv) => {
        const mine = sums.filter((s) => s.investment.investorId === iv.id);
        const next = mine.map((s) => s.nextYield?.date).filter(Boolean).sort()[0];
        const due = obligations ? [...obligations.capital, ...obligations.yields].filter((e) => mine.some((s) => s.investment.id === e.sourceId)) : [];
        const keys = mine.map((s) => s.investment.key).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
        return { iv, keys, count: mine.length, capital: mine.reduce((x, s) => x + s.capital, 0), yields: mine.reduce((x, s) => x + s.yieldsPaid, 0), next, rates: investmentRates(mine.map((s) => s.investment)), due: due.reduce((x, e) => x + e.amount, 0), dueCount: due.length };
      })
      .filter((r) => (!t || r.iv.name.toLowerCase().includes(t) || r.iv.key.toLowerCase().includes(t) || (r.iv.previousKey ?? "").toLowerCase().includes(t) || r.keys.some((k) => k.toLowerCase().includes(t))) && (prefs.context === "todas" || r.count > 0) && (!obligations || r.dueCount > 0));
  }, [state.investors, sums, f.q, prefs.context, obligations]);

  const vig = sums.filter((s) => s.status === "Vigente");
  const monthMovs = state.investmentMovements.filter((m) => m.paidAt.startsWith(CUTOFF.slice(0, 7)) && matchContext(prefs.context, m.method));
  const nextDates = vig.map((s) => s.nextYield).filter(Boolean).sort((a, b) => a!.date.localeCompare(b!.date));

  const saveInvestor = () => {
    setTried(true);
    if (form.name.trim().length < 3) return;
    if (!canWrite) return;
    actions.addInvestor({ name: form.name.trim(), personType: form.personType, contact: { home: "", work: "", mobile: form.mobile || "33 **** 0000", whatsapp: form.mobile, email: form.email || "inversionista@example.com" }, address: { street: form.street || "Por capturar", colony: "—", municipality: form.municipality || "—", state: "Jalisco", zip: "—" }, notes: form.notes });
    toast({ title: "Inversionista registrado", body: form.name.trim() });
    setNewInv(false);
    setTried(false);
    setForm({ name: "", personType: "Persona física", mobile: "", email: "", street: "", municipality: "", notes: "" });
    setF({ tab: "inversionistas" });
  };

  return (
    <div className="anim-fade">
      <PageHeader
        title="Inversiones"
        subtitle="Inversionistas, contratos de inversión, rendimientos y retiros de capital"
        actions={
          <>
            <Button size="sm" icon={FileDown} onClick={() => setReport(true)}>
              Generar reporte
            </Button>
            <LinkButton size="sm" href="/inversiones/rendimientos" icon={Coins}>
              Rendimientos y vencimientos
            </LinkButton>
            {canWrite && (
              <>
                <Button size="sm" icon={UserPlus} onClick={() => setNewInv(true)}>
                  Nuevo inversionista
                </Button>
                <LinkButton size="sm" href="/inversiones/nueva" variant="primary" icon={Plus}>
                  Nueva inversión
                </LinkButton>
              </>
            )}
          </>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Capital vigente" value={money(vig.reduce((x, s) => x + s.capital, 0))} sub={`${vig.length} inversiones vigentes`} icon={PiggyBank} tone="ok" />
        <KpiCard label="Rendimientos del mes" value={money(monthMovs.filter((m) => m.type === "Rendimiento").reduce((x, m) => x + (m.grossCents ?? m.amountCents), 0))} sub="Noviembre 2026 · pagados (bruto)" icon={Coins} tone="info" />
        <KpiCard label="Retiros de capital" value={money(state.investmentMovements.filter((m) => m.type.startsWith("Retiro") && matchContext(prefs.context, m.method)).reduce((x, m) => x + m.amountCents, 0))} sub="Acumulado registrado" icon={ArrowDownCircle} tone="warn" />
        <KpiCard label="Próximo rendimiento" value={nextDates[0] ? fdate(nextDates[0].date) : "—"} sub={nextDates[0] ? `${money(nextDates.filter((n) => n!.date === nextDates[0]!.date).reduce((x, n) => x + n!.amount, 0))} programado` : ""} icon={CalendarClock} tone="ok" />
      </div>
      <Card className="p-4">
        <Tabs
          value={f.tab as "inversionistas" | "inversiones" | "movimientos"}
          onChange={(v) => (v === "movimientos" ? router.push("/inversiones/movimientos") : setF({ tab: v }))}
          tabs={[
            { value: "inversionistas", label: "Inversionistas", count: investors.length },
            { value: "inversiones", label: "Inversiones", count: rows.length },
            { value: "movimientos", label: "Movimientos" },
          ]}
        />
        <FilterBar className="my-4">
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Nombre o clave de Express (INVF0020, I0051)…" />
          <MiniSelect label="Obligaciones en" value={f.periodo} onChange={(v) => setF({ periodo: v })} options={[{ value: "", label: "Todos los registros" }, { value: "mes", label: "Este mes" }, { value: "siguiente", label: "Próximo mes" }, { value: "rango", label: "Rango de fechas" }]} />
          {f.periodo === "rango" && <DateRange label="Periodo" from={f.pdesde} to={f.phasta} onChange={(a, b) => setF({ pdesde: a, phasta: b })} />}
          {f.tab === "inversiones" && (
            <>
              <MiniSelect label="Estado" value={f.estado} onChange={(v) => setF({ estado: v })} options={[{ value: "", label: "Todos" }, { value: "Vigente", label: "Vigente" }, { value: "Vencida", label: "Vencida" }, { value: "Liquidada", label: "Liquidada" }]} />
              <MiniSelect label="Periodicidad de tasa" value={f.per} onChange={(v) => setF({ per: v })} options={[{ value: "", label: "Todas" }, ...Array.from(new Set(state.investments.map((i) => i.rate.period))).map((p) => ({ value: p, label: p }))]} />
              <MiniSelect label="Plazo" value={f.plazo} onChange={(v) => setF({ plazo: v })} options={[{ value: "", label: "Todos" }, { value: "corto", label: "Hasta 12 meses" }, { value: "largo", label: "Más de 12 meses" }]} />
              <DateRange label="Fecha de inicio" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
            </>
          )}
        </FilterBar>
        {obligations && period && (
          <div className="mb-3 grid gap-2 rounded-lg border border-line bg-canvas/60 p-3 text-[12.5px] sm:grid-cols-4">
            <div>
              <p className="text-muted">Periodo</p>
              <p className="font-semibold">{fdate(period.from)} – {fdate(period.to)}</p>
            </div>
            <div>
              <p className="text-muted">Rendimientos por pagar</p>
              <p className="tnum font-semibold">{money(obligations.yieldsDue)} <span className="font-normal text-muted">· {obligations.yields.length} pagos</span></p>
            </div>
            <div>
              <p className="text-muted">Capital por vencer</p>
              <p className="tnum font-semibold">{money(obligations.capitalDue)} <span className="font-normal text-muted">· {obligations.capitalCount} inversiones</span></p>
            </div>
            <div>
              <p className="text-muted">Total de obligaciones</p>
              <p className="tnum font-semibold">{money(obligations.total)}</p>
            </div>
            <p className="text-[11.5px] text-muted sm:col-span-4">Capital y rendimientos se calculan por separado: el capital se devuelve al vencimiento y no se mezcla con los rendimientos.</p>
          </div>
        )}
        {f.tab === "inversionistas" ? (
          <DataTable
            caption="Inversionistas"
            rows={investors}
            rowKey={(r) => r.iv.id}
            onRowClick={(r) => router.push(`/inversionistas/${r.iv.id}`)}
            initialSort={{ key: "k", dir: "asc" }}
            columns={[
              {
                key: "k",
                header: "Claves Express (inversiones)",
                title: "En Express la clave (Inversores.Clave) es de cada inversión; la clave interna identifica a la persona en el sistema",
                sort: (r) => r.keys[0] ?? r.iv.key,
                render: (r) => (
                  <div>
                    <Link href={`/inversionistas/${r.iv.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-primary hover:underline">
                      {r.keys.length ? r.keys.join(" · ") : "Sin inversiones"}
                    </Link>
                    <p className="text-[11px] text-muted">interna {r.iv.key}{r.iv.previousKey ? ` (antes ${r.iv.previousKey})` : ""}</p>
                  </div>
                ),
              },
              ...(consolidated ? [{ key: "e", header: "Empresa", render: (r: (typeof investors)[number]) => <CompanyBadge id={r.iv.companyId} /> }] : []),
              { key: "n", header: "Inversionista", sort: (r) => r.iv.name, render: (r) => r.iv.name },
              { key: "t", header: "Tipo", render: (r) => r.iv.personType },
              { key: "c", header: "Contratos", align: "right", sort: (r) => r.count, render: (r) => r.count },
              { key: "ta", header: "Tasas", render: (r) => <span className="text-ink-2">{r.rates}</span> },
              ...(obligations ? [{ key: "du", header: "A pagar en el periodo", align: "right" as const, sort: (r: (typeof investors)[number]) => r.due, render: (r: (typeof investors)[number]) => <b>{money(r.due)}</b> }] : []),
              { key: "cap", header: "Capital acumulado", align: "right", sort: (r) => r.capital, render: (r) => <b>{money(r.capital)}</b>, footer: money(investors.reduce((x, r) => x + r.capital, 0)) },
              { key: "y", header: "Rendimientos pagados", align: "right", render: (r) => money(r.yields) },
              { key: "nx", header: "Próxima fecha", render: (r) => fdate(r.next) },
              {
                key: "a",
                header: <span className="sr-only">Acción</span>,
                align: "right",
                render: (r) => <LinkButton size="sm" href={`/inversionistas/${r.iv.id}`}>Ver detalle</LinkButton>,
              },
            ]}
          />
        ) : (
          <DataTable<InvestmentSummary>
            caption="Cartera de inversiones"
            rows={rows}
            rowKey={(s) => s.investment.id}
            onRowClick={(s) => router.push(`/inversiones/${s.investment.id}`)}
            initialSort={{ key: "k", dir: "asc" }}
            columns={[
              { key: "k", header: "Clave", sort: (s) => s.investment.key, render: (s) => <Link href={`/inversiones/${s.investment.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-primary hover:underline">{s.investment.key}</Link>, footer: `${integer(rows.length)} inversiones` },
              ...(consolidated ? [{ key: "e", header: "Empresa", render: (s: InvestmentSummary) => <CompanyBadge id={s.investment.companyId} /> }] : []),
              { key: "n", header: "Inversionista", render: (s) => <span className="block max-w-[200px] truncate">{investorName(s.investment.investorId)}</span> },
              { key: "ty", header: "Tipo de inversión", render: (s) => s.investment.investmentType },
              { key: "i", header: "Inicio", sort: (s) => s.investment.startDate, render: (s) => fdate(s.investment.startDate) },
              { key: "m", header: "Monto de inversión", align: "right", sort: (s) => s.investment.principalCents, render: (s) => money(s.investment.principalCents) },
              { key: "p", header: "Plazo", align: "right", render: (s) => `${s.investment.term} meses` },
              { key: "t", header: "Tasa de rendimiento", render: (s) => rateLabel(s.investment.rate) },
              { key: "fr", header: "Periodicidad", render: (s) => s.investment.frequency },
              { key: "r", header: "Próximo rendimiento", title: "Monto del siguiente rendimiento programado", align: "right", render: (s) => (s.nextYield ? money(s.nextYield.amount) : "—") },
              { key: "c", header: "Capital vigente", align: "right", sort: (s) => s.capital, render: (s) => <b>{money(s.capital)}</b>, footer: money(rows.reduce((x, s) => x + s.capital, 0)) },
              { key: "pc", header: "Pago capital", title: "Retiros de capital", align: "right", render: (s) => (s.withdrawn ? <span className="text-bad">−{money(s.withdrawn)}</span> : "—"), footer: money(rows.reduce((x, s) => x + s.withdrawn, 0)) },
              { key: "pr", header: "Pago rend.", align: "right", render: (s) => money(s.yieldsPaid), footer: money(rows.reduce((x, s) => x + s.yieldsPaid, 0)) },
              { key: "nx", header: "Próximo pago", render: (s) => fdate(s.nextYield?.date) },
              { key: "v", header: "Vencimiento", sort: (s) => s.investment.dueDate, render: (s) => fdate(s.investment.dueDate) },
              { key: "ch", header: "Forma de pago", render: (s) => <ChannelBadge channel={s.investment.channel} /> },
              { key: "st", header: "Estado", render: (s) => <StatusBadge status={s.status} /> },
            ]}
          />
        )}
      </Card>

      <ReportModal
        open={report}
        onOpenChange={setReport}
        title="Reporte de inversiones"
        types={INVESTMENT_TYPES}
        range
        defaultRange={period ? { from: period.from, to: period.to } : undefined}
        statuses={[{ value: "todos", label: "Todos" }, { value: "Vigente", label: "Vigente" }, { value: "Vencida", label: "Vencida" }, { value: "Liquidada", label: "Liquidada" }]}
        fields={reportFilterFields(state, ["company", "investor", "frequency", "channel"], consolidated)}
        detail
        build={(o, meta) => reportInvestments(state, o, meta)}
      />

      <Drawer
        open={newInv && canWrite}
        onOpenChange={setNewInv}
        title="Nuevo inversionista"
        description={company ? `Clave asignada automáticamente (${company.folioPrefix}-IN-${String(state.seq[company.id].investor + 1).padStart(3, "0")}).` : ""}
        footer={
          <>
            <Button onClick={() => setNewInv(false)}>Cancelar</Button>
            <Button variant="primary" onClick={saveInvestor}>
              Guardar inversionista
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <TextField label="Nombre o razón social" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={tried && form.name.trim().length < 3 ? "Requerido." : undefined} />
          <SelectField label="Tipo de persona" value={form.personType} onChange={(e) => setForm({ ...form, personType: e.target.value as PersonType })}>
            <option>Persona física</option>
            <option>Persona moral</option>
          </SelectField>
          <TextField label="Celular (enmascarado)" placeholder="33 **** 0000" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
          <TextField label="Correo" placeholder="nombre@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <TextField label="Domicilio" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
          <TextField label="Municipio" value={form.municipality} onChange={(e) => setForm({ ...form, municipality: e.target.value })} />
          <TextArea label="Observaciones" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Drawer>
    </div>
  );
}

