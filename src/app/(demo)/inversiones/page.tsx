"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowDownCircle, CalendarClock, Coins, PiggyBank, Plus, UserPlus } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useToast } from "@/components/overlay";
import { Button, Card, ChannelBadge, KpiCard, LinkButton, PageHeader, StatusBadge, Tabs, TextArea, TextField, SelectField } from "@/components/ui";
import { fdate, integer, money, rateLabel } from "@/lib/format";
import { matchContext, summarizeInvestment, type InvestmentSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { PersonType } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

export default function InversionesPage() {
  const { state, prefs, actions, canWrite, company } = useDemo();
  const consolidated = prefs.company === "consolidado";
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useQueryState({ tab: "inversiones", q: "", estado: "", desde: "", hasta: "", plazo: "" });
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
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sums, f.q, f.estado, f.desde, f.hasta, f.plazo]);

  const investors = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.investors
      .map((iv) => {
        const mine = sums.filter((s) => s.investment.investorId === iv.id);
        const next = mine.map((s) => s.nextYield?.date).filter(Boolean).sort()[0];
        return { iv, count: mine.length, capital: mine.reduce((x, s) => x + s.capital, 0), yields: mine.reduce((x, s) => x + s.yieldsPaid, 0), next };
      })
      .filter((r) => (!t || r.iv.name.toLowerCase().includes(t) || r.iv.key.toLowerCase().includes(t)) && (prefs.context === "todas" || r.count > 0));
  }, [state.investors, sums, f.q, prefs.context]);

  const vig = sums.filter((s) => s.status === "Vigente");
  const monthMovs = state.investmentMovements.filter((m) => m.paidAt.startsWith("2026-11") && matchContext(prefs.context, m.method));
  const nextDates = vig.map((s) => s.nextYield).filter(Boolean).sort((a, b) => a!.date.localeCompare(b!.date));

  const saveInvestor = () => {
    setTried(true);
    if (form.name.trim().length < 3) return;
    if (!canWrite) return;
    actions.addInvestor({ name: form.name.trim(), personType: form.personType, contact: { home: "", work: "", mobile: form.mobile || "33 **** 0000", whatsapp: form.mobile, email: form.email || "inversionista@example.com" }, address: { street: form.street || "Por capturar", colony: "—", municipality: form.municipality || "—", state: "Jalisco", zip: "—" }, notes: form.notes });
    toast({ title: "Simulación completada", body: "Inversionista registrado en la demostración." });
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
        <KpiCard label="Retiros de capital" value={money(state.investmentMovements.filter((m) => m.type.startsWith("Retiro") && matchContext(prefs.context, m.method)).reduce((x, m) => x + m.amountCents, 0))} sub="Acumulado en la demostración" icon={ArrowDownCircle} tone="warn" />
        <KpiCard label="Próximo rendimiento" value={nextDates[0] ? fdate(nextDates[0].date) : "—"} sub={nextDates[0] ? `${money(nextDates.filter((n) => n!.date === nextDates[0]!.date).reduce((x, n) => x + n!.amount, 0))} programado (muestra)` : ""} icon={CalendarClock} tone="ok" />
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
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Nombre o clave…" />
          {f.tab === "inversiones" && (
            <>
              <MiniSelect label="Estado" value={f.estado} onChange={(v) => setF({ estado: v })} options={[{ value: "", label: "Todos" }, { value: "Vigente", label: "Vigente" }, { value: "Vencida", label: "Vencida" }, { value: "Liquidada", label: "Liquidada" }]} />
              <MiniSelect label="Plazo" value={f.plazo} onChange={(v) => setF({ plazo: v })} options={[{ value: "", label: "Todos" }, { value: "corto", label: "Hasta 12 meses" }, { value: "largo", label: "Más de 12 meses" }]} />
              <DateRange label="Fecha de inicio" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
            </>
          )}
        </FilterBar>
        {f.tab === "inversionistas" ? (
          <DataTable
            caption="Inversionistas"
            rows={investors}
            rowKey={(r) => r.iv.id}
            onRowClick={(r) => router.push(`/inversionistas/${r.iv.id}`)}
            initialSort={{ key: "k", dir: "asc" }}
            columns={[
              { key: "k", header: "Clave", sort: (r) => r.iv.key, render: (r) => <Link href={`/inversionistas/${r.iv.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-primary hover:underline">{r.iv.key}</Link> },
              ...(consolidated ? [{ key: "e", header: "Empresa", render: (r: (typeof investors)[number]) => <CompanyBadge id={r.iv.companyId} /> }] : []),
              { key: "n", header: "Inversionista", sort: (r) => r.iv.name, render: (r) => r.iv.name },
              { key: "t", header: "Tipo", render: (r) => r.iv.personType },
              { key: "c", header: "Contratos", align: "right", sort: (r) => r.count, render: (r) => r.count },
              { key: "cap", header: "Capital acumulado", align: "right", sort: (r) => r.capital, render: (r) => <b>{money(r.capital)}</b>, footer: money(investors.reduce((x, r) => x + r.capital, 0)) },
              { key: "y", header: "Rendimientos pagados (muestra)", align: "right", render: (r) => money(r.yields) },
              { key: "nx", header: "Próxima fecha", render: (r) => fdate(r.next) },
              {
                key: "a",
                header: <span className="sr-only">Acción</span>,
                align: "right",
                render: (r) => <LinkButton size="sm" href={`/inversionistas/${r.iv.id}`}>Ver expediente</LinkButton>,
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
              { key: "r", header: "Rendimiento esperado", title: "Monto de muestra del siguiente rendimiento", align: "right", render: (s) => (s.nextYield ? money(s.nextYield.amount) : "—") },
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

      <Drawer
        open={newInv && canWrite}
        onOpenChange={setNewInv}
        title="Nuevo inversionista"
        description={company ? `Clave asignada automáticamente (${company.folioPrefix}-IN-${String(state.seq[company.id].investor + 1).padStart(3, "0")}).` : ""}
        footer={
          <>
            <Button onClick={() => setNewInv(false)}>Cancelar</Button>
            <Button variant="primary" onClick={saveInvestor}>
              Guardar inversionista (demo)
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <TextField label="Nombre o razón social (ficticio)" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={tried && form.name.trim().length < 3 ? "Requerido." : undefined} />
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

