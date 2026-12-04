"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Download } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, Money, PageHeader, StatusBadge } from "@/components/ui";
import { fdate, money, monthLabel } from "@/lib/format";
import { centsPlain, exportCsv } from "@/lib/export";
import { matchContext } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { InvestmentMovement } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

export default function InvMovimientosPage() {
  const { state, prefs } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useQueryState({ q: "", mes: "", tipo: "", forma: "", estatus: "", desde: "", hasta: "", inversion: "" });

  const months = useMemo(() => Array.from(new Set(state.investmentMovements.map((m) => m.paidAt.slice(0, 7)))).sort().reverse(), [state.investmentMovements]);
  const info = (m: InvestmentMovement) => {
    const inv = state.investments.find((i) => i.id === m.investmentId)!;
    return { inv, investor: state.investors.find((x) => x.id === inv.investorId)! };
  };
  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.investmentMovements
      .filter((m) => {
        if (!matchContext(prefs.context, m.method)) return false;
        if (f.mes && !m.paidAt.startsWith(f.mes)) return false;
        if (f.tipo && m.type !== f.tipo) return false;
        if (f.forma && m.method !== f.forma) return false;
        if (f.estatus && m.status !== f.estatus) return false;
        if (f.desde && m.paidAt < f.desde) return false;
        if (f.hasta && m.paidAt > f.hasta) return false;
        if (f.inversion && m.investmentId !== f.inversion) return false;
        const { inv, investor } = info(m);
        if (t && ![m.folio, inv.key, investor.name, investor.key].some((x) => x.toLowerCase().includes(t))) return false;
        return true;
      })
      .sort((a, b) => b.paidAt.localeCompare(a.paidAt) || b.folio.localeCompare(a.folio));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, prefs.context, f.q, f.mes, f.tipo, f.forma, f.estatus, f.desde, f.hasta, f.inversion]);
  const active = rows.filter((m) => m.status !== "Cancelado");

  const entradas = active.filter((m) => m.type === "Aportación").reduce((x, m) => x + m.amountCents, 0);
  const salidasCap = active.filter((m) => m.type.startsWith("Retiro")).reduce((x, m) => x + m.amountCents, 0);
  const salidasRend = active.filter((m) => m.type === "Rendimiento").reduce((x, m) => x + m.amountCents, 0);

  return (
    <div className="anim-fade">
      <PageHeader
        title="Movimientos de inversiones"
        subtitle="Aportaciones, pagos de rendimiento y retiros de capital"
        actions={
          <Button
            icon={Download}
            onClick={() => {
              exportCsv(`movimientos-inversiones-${f.mes || f.desde || "todos"}`, ["Folio", "Fecha registro", "Fecha pago", "Estatus", "Inversor", "Clave", "Inversión", "Plazo", "Concepto", "Importe", "Forma de pago", "Referencia"], rows.map((m) => { const { inv, investor } = info(m); return [m.folio, m.recordedAt, m.paidAt, m.status, investor.name, investor.key, inv.key, `${inv.term} meses`, m.type, centsPlain(m.amountCents), m.method, m.reference ?? ""]; }));
              toast({ title: "Exportación generada", body: `CSV con ${rows.length} movimientos.` });
            }}
          >
            Exportar
          </Button>
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="px-4 py-3">
          <p className="text-[12px] text-muted">Entradas · aportaciones</p>
          <p className="tnum text-[20px] font-semibold text-ok">{money(entradas)}</p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-[12px] text-muted">Salidas · retiros de capital</p>
          <p className="tnum text-[20px] font-semibold text-bad">{money(salidasCap)}</p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-[12px] text-muted">Salidas · rendimientos pagados</p>
          <p className="tnum text-[20px] font-semibold text-ink">{money(salidasRend)}</p>
        </Card>
      </div>
      <Card className="p-4">
        <FilterBar className="mb-4">
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Folio, inversor o clave…" />
          <MiniSelect label="Mes" value={f.mes} onChange={(v) => setF({ mes: v })} options={[{ value: "", label: "Todos" }, ...months.map((m) => ({ value: m, label: monthLabel(m) }))]} />
          <MiniSelect label="Concepto" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, { value: "Aportación", label: "Aportación" }, { value: "Rendimiento", label: "Rendimiento" }, { value: "Retiro de capital", label: "Retiro de capital" }, { value: "Retiro total", label: "Retiro total" }, { value: "Vencimiento", label: "Vencimiento" }]} />
          <MiniSelect label="Estatus" value={f.estatus} onChange={(v) => setF({ estatus: v })} options={[{ value: "", label: "Todos" }, ...Array.from(new Set(state.investmentMovements.map((m) => m.status))).map((s) => ({ value: s, label: s }))]} />
          <DateRange label="Fecha de pago" from={f.desde} to={f.hasta} onChange={(a, b) => setF({ desde: a, hasta: b })} />
          <MiniSelect label="Forma de pago" value={f.forma} onChange={(v) => setF({ forma: v })} options={[{ value: "", label: "Todas" }, { value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
        </FilterBar>
        <DataTable<InvestmentMovement>
          caption="Movimientos de inversiones"
          rows={rows}
          rowKey={(m) => m.id}
          pageSize={25}
          onRowClick={(m) => router.push(`/documentos/recibo-inversion--${m.id}`)}
          columns={[
            { key: "f", header: "Folio", sort: (m) => m.folio, render: (m) => <span className="font-semibold text-primary">{m.folio}</span>, footer: `${rows.length} movimientos` },
            { key: "fr", header: "Fecha registro", render: (m) => fdate(m.recordedAt) },
            { key: "fp", header: "Fecha pago", sort: (m) => m.paidAt, render: (m) => fdate(m.paidAt) },
            { key: "st", header: "Estatus", render: (m) => <StatusBadge status={m.status} /> },
            { key: "iv", header: "Inversor", render: (m) => <span className="block max-w-[180px] truncate">{info(m).investor.name}</span> },
            { key: "k", header: "Clave", render: (m) => info(m).investor.key },
            { key: "inv", header: "Inversión", render: (m) => <Link onClick={(e) => e.stopPropagation()} href={`/inversiones/${m.investmentId}`} className="text-primary hover:underline">{info(m).inv.key}</Link> },
            { key: "pl", header: "Plazo", render: (m) => `${info(m).inv.term} meses` },
            { key: "c", header: "Concepto", render: (m) => <Badge tone={m.type === "Aportación" ? "ok" : m.type.startsWith("Retiro") ? "bad" : m.type === "Vencimiento" ? "neutral" : "info"}>{m.type}</Badge> },
            { key: "a", header: "Pago / saldo", align: "right", sort: (m) => m.amountCents, render: (m) => <Money cents={m.amountCents} dir={m.type === "Aportación" ? "in" : "out"} />, footer: <span className="text-[11.5px]">Entradas {money(entradas)} · Salidas {money(salidasCap + salidasRend)}</span> },
            { key: "fm", header: "Forma de pago", render: (m) => <ChannelBadge channel={m.method} /> },
            { key: "r", header: "Referencia", render: (m) => <span className="text-ink-2">{m.reference ?? "—"}</span> },
          ]}
        />
      </Card>
    </div>
  );
}
