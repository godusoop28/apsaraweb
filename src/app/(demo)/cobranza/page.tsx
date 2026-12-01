"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { AlertTriangle, CalendarClock, Download, HandCoins, Receipt, Wallet } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, KpiCard, LinkButton, PageHeader, StatusBadge, Tabs } from "@/components/ui";
import { CUTOFF, CUTOFF_LABEL, diffDays, fdate, integer, money } from "@/lib/format";
import { centsPlain, exportCsv } from "@/lib/export";
import { balanceOf, collectionBreakdown, collectionTotal, installmentStatus, isVoid, lateOf, matchContext, summarizeAll } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Collection, Installment } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

interface Pending {
  key: string;
  creditId: string;
  creditKey: string;
  client: string;
  date: string;
  concepts: string;
  amount: number;
  overdue: number;
  late: number;
  balance: number;
  status: "Vencida" | "Próxima" | "Parcial" | "Programada";
  channel: "efectivo" | "transferencia";
}

export default function CobranzaPage() {
  const { state, prefs, canWrite } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useQueryState({ tab: "pendientes", q: "", estatus: "", concepto: "", forma: "", desde: "", hasta: "" });

  const sums = useMemo(() => summarizeAll(state), [state]);

  const pending = useMemo<Pending[]>(() => {
    const out: Pending[] = [];
    for (const s of sums) {
      if (!matchContext(prefs.context, s.credit.channel) || s.status === "Liquidado") continue;
      const client = state.clients.find((c) => c.id === s.credit.clientId)!.name;
      const groups = new Map<string, Installment[]>();
      for (const r of s.rows) {
        if (balanceOf(r) + lateOf(r) <= 0) continue;
        if (r.dueDate > CUTOFF && diffDays(r.dueDate, CUTOFF) > 31) continue;
        groups.set(r.dueDate, [...(groups.get(r.dueDate) ?? []), r]);
      }
      for (const [date, rows] of groups) {
        const st = rows.some((r) => installmentStatus(r) === "Vencida") ? "Vencida" : rows.some((r) => installmentStatus(r) === "Parcial") ? "Parcial" : rows.some((r) => installmentStatus(r) === "Próxima") ? "Próxima" : "Programada";
        out.push({
          key: `${s.credit.id}|${date}`,
          creditId: s.credit.id,
          creditKey: s.credit.key,
          client,
          date,
          concepts: rows.map((r) => r.concept).join(" + "),
          amount: rows.reduce((x, r) => x + r.originalCents, 0),
          overdue: date < CUTOFF ? rows.reduce((x, r) => x + balanceOf(r), 0) : 0,
          late: rows.reduce((x, r) => x + lateOf(r), 0),
          balance: rows.reduce((x, r) => x + balanceOf(r) + lateOf(r), 0),
          status: st as Pending["status"],
          channel: s.credit.channel,
        });
      }
    }
    const t = f.q.toLowerCase();
    return out
      .filter((p) => (!t || p.client.toLowerCase().includes(t) || p.creditKey.toLowerCase().includes(t)) && (!f.estatus || p.status === f.estatus) && (!f.concepto || p.concepts.toLowerCase().includes(f.concepto)) && (!f.desde || p.date >= f.desde) && (!f.hasta || p.date <= f.hasta))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [sums, state.clients, prefs.context, f.q, f.estatus, f.concepto, f.desde, f.hasta]);

  const collections = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.collections
      .filter((c) => {
        if (!matchContext(prefs.context, c.method)) return false;
        const cr = state.credits.find((x) => x.id === c.creditId)!;
        const cl = state.clients.find((x) => x.id === cr.clientId)!;
        if (t && ![c.folio, cr.key, cl.name].some((s) => s.toLowerCase().includes(t))) return false;
        if (f.forma && c.method !== f.forma) return false;
        if (f.desde && c.paidAt < f.desde) return false;
        if (f.hasta && c.paidAt > f.hasta) return false;
        return true;
      })
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt) || b.folio.localeCompare(a.folio));
  }, [state, prefs.context, f.q, f.forma, f.desde, f.hasta]);

  const today = state.collections.filter((c) => c.paidAt === CUTOFF && matchContext(prefs.context, c.method) && !isVoid(c.status));
  const valid = collections.filter((c) => !isVoid(c.status));
  const allPending = sums.filter((s) => matchContext(prefs.context, s.credit.channel));
  const overdueTotal = allPending.reduce((x, s) => x + s.overdue, 0);
  const upcoming7 = state.installments.filter((r) => {
    const cr = state.credits.find((c) => c.id === r.creditId)!;
    return matchContext(prefs.context, cr.channel) && balanceOf(r) > 0 && r.dueDate >= CUTOFF && diffDays(r.dueDate, CUTOFF) <= 7;
  });
  const credit = (c: Collection) => state.credits.find((x) => x.id === c.creditId)!;
  const clientOf = (c: Collection) => state.clients.find((x) => x.id === credit(c).clientId)!.name;

  const exportCols = () => {
    exportCsv(`cobros-${prefs.company}-${CUTOFF}`, ["Empresa", "Folio", "Fecha de registro", "Fecha efectiva", "Crédito", "Cliente", "Forma de pago", "Referencia", "Capital", "Interés", "Moratorio", "Otros", "IVA", "Total", "Estatus"], collections.map((c) => { const b = collectionBreakdown(c, state.installments); return [c.companyId.toUpperCase(), c.folio, c.recordedAt, c.paidAt, credit(c).key, clientOf(c), c.method, c.reference ?? "", centsPlain(b.capital), centsPlain(b.interes), centsPlain(b.moratorio), centsPlain(b.otros), centsPlain(b.iva), centsPlain(collectionTotal(c)), c.status]; }));
    toast({ title: "Exportación generada", body: `CSV con ${collections.length} cobros ficticios.` });
  };

  return (
    <div className="anim-fade">
      <PageHeader
        title="Cobranza"
        subtitle={`Saldos pendientes, cobros registrados y vencimientos · corte ${CUTOFF_LABEL}`}
        meta={prefs.context !== "todas" ? <Badge tone="info">Forma de pago: {prefs.context === "efectivo" ? "Efectivo" : "Transferencia"}</Badge> : undefined}
        actions={
          <>
            <LinkButton href="/vencimientos" icon={CalendarClock}>
              Agenda de vencimientos
            </LinkButton>
            {canWrite && (
              <LinkButton href="/cobranza/nuevo" variant="primary" icon={Receipt}>
                Registrar cobro
              </LinkButton>
            )}
          </>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Pagos del día" value={money(today.reduce((x, c) => x + collectionTotal(c), 0))} sub={`${today.length} cobros · ${CUTOFF_LABEL}`} icon={HandCoins} tone="ok" />
        <KpiCard label="Saldo vencido" value={money(overdueTotal)} sub={`${allPending.filter((s) => s.status === "En mora").length} créditos en mora`} icon={AlertTriangle} tone="bad" />
        <KpiCard label="Por vencer (7 días)" value={money(upcoming7.reduce((x, r) => x + balanceOf(r), 0))} sub={`${new Set(upcoming7.map((r) => r.creditId)).size} créditos`} icon={CalendarClock} tone="warn" />
        <KpiCard label="Saldo pendiente total" value={money(allPending.reduce((x, s) => x + s.pendingTotal, 0))} sub="Capital e intereses programados" icon={Wallet} tone="info" />
      </div>
      <Card className="p-4">
        <Tabs
          value={f.tab as "pendientes" | "cobros" | "vencimientos"}
          onChange={(v) => (v === "vencimientos" ? router.push("/vencimientos") : setF({ tab: v }))}
          tabs={[
            { value: "pendientes", label: "Saldos pendientes", count: pending.length },
            { value: "cobros", label: "Cobros registrados", count: collections.length },
            { value: "vencimientos", label: "Vencimientos" },
          ]}
        />
        <FilterBar className="my-4">
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Cliente, clave o folio…" />
          {f.tab === "pendientes" ? (
            <>
              <MiniSelect label="Estatus" value={f.estatus} onChange={(v) => setF({ estatus: v })} options={[{ value: "", label: "Todos" }, { value: "Vencida", label: "Vencida" }, { value: "Parcial", label: "Parcial" }, { value: "Próxima", label: "Próxima" }, { value: "Programada", label: "Programada" }]} />
              <MiniSelect label="Concepto" value={f.concepto} onChange={(v) => setF({ concepto: v })} options={[{ value: "", label: "Todos" }, { value: "capital", label: "Capital" }, { value: "interés", label: "Interés" }, { value: "gps", label: "GPS" }]} />
            </>
          ) : (
            <MiniSelect label="Forma de pago" value={f.forma} onChange={(v) => setF({ forma: v })} options={[{ value: "", label: "Todas" }, { value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
          )}
          <DateRange label="Fecha" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
          {f.tab === "cobros" && (
            <Button size="sm" icon={Download} className="h-9" onClick={exportCols}>
              Exportar
            </Button>
          )}
        </FilterBar>

        {f.tab === "pendientes" ? (
          <DataTable<Pending>
            caption="Saldos pendientes"
            rows={pending}
            rowKey={(p) => p.key}
            onRowClick={(p) => router.push(`/creditos/${p.creditId}?tab=estado-cuenta`)}
            rowClassName={(p) => (p.status === "Vencida" ? "!bg-bad-bg/40" : undefined)}
            columns={[
              { key: "cl", header: "Cliente", sort: (p) => p.client, render: (p) => <span className="block max-w-[200px] truncate font-medium">{p.client}</span> },
              { key: "cr", header: "Crédito", sort: (p) => p.creditKey, render: (p) => <Link onClick={(e) => e.stopPropagation()} href={`/creditos/${p.creditId}`} className="font-semibold text-primary hover:underline">{p.creditKey}</Link> },
              { key: "co", header: "Concepto", render: (p) => <span className="block max-w-[200px] truncate text-ink-2">{p.concepts}</span> },
              { key: "f", header: "Vencimiento", sort: (p) => p.date, render: (p) => fdate(p.date) },
              { key: "imp", header: "Importe", align: "right", render: (p) => money(p.amount) },
              { key: "sv", header: "Saldo vencido", align: "right", sort: (p) => p.overdue, render: (p) => <span className={p.overdue ? "font-semibold text-bad" : "text-muted"}>{money(p.overdue)}</span>, footer: money(pending.reduce((x, p) => x + p.overdue, 0)) },
              { key: "mo", header: "Moratorio", align: "right", render: (p) => (p.late ? money(p.late) : "—"), footer: money(pending.reduce((x, p) => x + p.late, 0)) },
              { key: "sa", header: "Saldo actual", align: "right", sort: (p) => p.balance, render: (p) => <b>{money(p.balance)}</b>, footer: money(pending.reduce((x, p) => x + p.balance, 0)) },
              { key: "st", header: "Estatus", render: (p) => <StatusBadge status={p.status} /> },
              { key: "ch", header: "Forma de pago", render: (p) => <ChannelBadge channel={p.channel} /> },
              ...(canWrite ? [{ key: "a", header: <span className="sr-only">Acción</span>, align: "right" as const, render: (p: Pending) => <LinkButton size="sm" variant="outline" href={`/cobranza/nuevo?credito=${p.creditId}`}>Registrar cobro</LinkButton> }] : []),
            ]}
          />
        ) : (
          <DataTable<Collection>
            caption="Cobros registrados"
            rows={collections}
            rowKey={(c) => c.id}
            onRowClick={(c) => router.push(`/cobranza/${c.id}`)}
            columns={[
              { key: "fo", header: "Folio", sort: (c) => c.folio, render: (c) => <span className="font-semibold text-primary">{c.folio}</span>, footer: `${integer(collections.length)} cobros` },
              { key: "fr", header: "Fecha reg.", render: (c) => fdate(c.recordedAt) },
              { key: "fp", header: "Fecha de pago", sort: (c) => c.paidAt, render: (c) => fdate(c.paidAt) },
              { key: "cr", header: "Clave", render: (c) => credit(c).key },
              { key: "cl", header: "Cliente", render: (c) => <span className="block max-w-[200px] truncate">{clientOf(c)}</span> },
              ...(prefs.company === "consolidado" ? [{ key: "emp", header: "Empresa", render: (c: Collection) => <CompanyBadge id={c.companyId} /> }] : []),
              { key: "fm", header: "Forma de pago", render: (c) => <ChannelBadge channel={c.method} /> },
              { key: "ref", header: "Referencia", render: (c) => <span className="text-ink-2">{c.reference ?? "—"}</span> },
              { key: "cap", header: "Capital", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).capital), footer: money(valid.reduce((x, c) => x + collectionBreakdown(c, state.installments).capital, 0)) },
              { key: "int", header: "Interés", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).interes), footer: money(valid.reduce((x, c) => x + collectionBreakdown(c, state.installments).interes, 0)) },
              { key: "mor", header: "Moratorio", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).moratorio), footer: money(valid.reduce((x, c) => x + collectionBreakdown(c, state.installments).moratorio, 0)) },
              { key: "otr", header: "Otros", title: "GPS, seguros, gastos y otros conceptos", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).otros), footer: money(valid.reduce((x, c) => x + collectionBreakdown(c, state.installments).otros, 0)) },
              { key: "tot", header: "Total", align: "right", sort: (c) => collectionTotal(c), render: (c) => <b className={isVoid(c.status) ? "text-muted line-through" : ""}>{money(collectionTotal(c))}</b>, footer: money(valid.reduce((x, c) => x + collectionTotal(c), 0)) },
              { key: "st", header: "Estatus", render: (c) => <StatusBadge status={c.status} /> },
            ]}
          />
        )}
      </Card>
    </div>
  );
}
