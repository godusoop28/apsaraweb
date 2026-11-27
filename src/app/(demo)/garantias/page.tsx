"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Car, Home, Package, Plus } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, DefList, KpiCard, LinkButton, Notice, PageHeader, SelectField, StatusBadge, TextArea, TextField } from "@/components/ui";
import { CUTOFF, fdate, integer, money, parseMoney } from "@/lib/format";
import { summarizeCredit } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Guarantee, GuaranteeType } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

const ICON = { Vehículo: Car, Inmueble: Home, Otro: Package };

export default function GarantiasPage() {
  const { state, actions } = useDemo();
  const toast = useToast();
  const [f, setF] = useQueryState({ q: "", tipo: "", rango: "" });
  const [sel, setSel] = useState<Guarantee | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ creditId: "", type: "Vehículo" as GuaranteeType, description: "", identifier: "", value: "", ref: "", notes: "" });
  const [tried, setTried] = useState(false);

  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.guarantees.filter((g) => {
      const c = state.credits.find((x) => x.id === g.creditId)!;
      const cl = state.clients.find((x) => x.id === c.clientId)!;
      if (t && ![g.key, g.description, c.key, cl.name].some((s) => s.toLowerCase().includes(t))) return false;
      if (f.tipo && g.type !== f.tipo) return false;
      if (f.rango === "lt300" && g.valueCents >= 30000000) return false;
      if (f.rango === "300to1m" && (g.valueCents < 30000000 || g.valueCents > 100000000)) return false;
      if (f.rango === "gt1m" && g.valueCents <= 100000000) return false;
      return true;
    });
  }, [state, f.q, f.tipo, f.rango]);

  const info = (g: Guarantee) => {
    const c = state.credits.find((x) => x.id === g.creditId)!;
    return { credit: c, client: state.clients.find((x) => x.id === c.clientId)!, sum: summarizeCredit(c, state.installments) };
  };
  const total = rows.reduce((x, g) => x + g.valueCents, 0);

  const save = () => {
    setTried(true);
    if (!form.creditId || !form.description.trim() || parseMoney(form.value) <= 0) return;
    actions.addGuarantee({ creditId: form.creditId, type: form.type, description: form.description, identifier: form.identifier || "Por capturar", valueCents: parseMoney(form.value), appraisalDate: CUTOFF, documentRef: form.ref || "—", status: "En revisión", risk: "Medio", notes: form.notes || "Alta desde la demostración." });
    toast({ title: "Simulación completada", body: "Garantía agregada en la demostración." });
    setAdding(false);
    setTried(false);
    setForm({ creditId: "", type: "Vehículo", description: "", identifier: "", value: "", ref: "", notes: "" });
  };

  return (
    <div className="anim-fade">
      <PageHeader title="Garantías" subtitle="Avales, valores de referencia, relación con el préstamo y documentación" actions={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>Agregar garantía</Button>} />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        {(["Vehículo", "Inmueble", "Otro"] as GuaranteeType[]).map((t) => {
          const list = state.guarantees.filter((g) => g.type === t);
          return <KpiCard key={t} label={t === "Otro" ? "Otras garantías" : `${t}s`} value={integer(list.length)} sub={`Valor de referencia ${money(list.reduce((x, g) => x + g.valueCents, 0))}`} icon={ICON[t]} tone={t === "Inmueble" ? "info" : "ok"} />;
        })}
      </div>
      <Card className="p-4">
        <FilterBar className="mb-4">
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Buscar por clave, descripción, crédito o cliente…" />
          <MiniSelect label="Tipo" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, { value: "Vehículo", label: "Vehículo" }, { value: "Inmueble", label: "Inmueble" }, { value: "Otro", label: "Otro" }]} />
          <MiniSelect label="Rango de valor" value={f.rango} onChange={(v) => setF({ rango: v })} options={[{ value: "", label: "Todos" }, { value: "lt300", label: "Menos de $300 mil" }, { value: "300to1m", label: "$300 mil – $1 M" }, { value: "gt1m", label: "Más de $1 M" }]} />
        </FilterBar>
        <DataTable<Guarantee>
          caption="Garantías"
          rows={rows}
          rowKey={(g) => g.id}
          selectedKey={sel?.id}
          onRowClick={setSel}
          initialSort={{ key: "key", dir: "asc" }}
          columns={[
            { key: "key", header: "Clave", sort: (g) => g.key, render: (g) => <span className="font-semibold">{g.key}</span>, footer: `${rows.length} garantías` },
            { key: "cl", header: "Cliente", render: (g) => <span className="block max-w-[200px] truncate">{info(g).client.name}</span> },
            { key: "cr", header: "Crédito", render: (g) => <Link onClick={(e) => e.stopPropagation()} href={`/creditos/${g.creditId}?tab=registro`} className="font-medium text-primary hover:underline">{info(g).credit.key}</Link> },
            { key: "tipo", header: "Tipo", sort: (g) => g.type, render: (g) => g.type },
            { key: "desc", header: "Descripción", render: (g) => <span className="block max-w-[220px] truncate">{g.description}</span> },
            { key: "val", header: "Valor de referencia", align: "right", sort: (g) => g.valueCents, render: (g) => money(g.valueCents), footer: money(total) },
            { key: "pres", header: "Préstamo (saldo)", align: "right", render: (g) => money(info(g).sum.pendingTotal) },
            { key: "rel", header: "Aforo", title: "Valor de garantía ÷ préstamo (saldo total)", align: "right", render: (g) => (info(g).sum.pendingTotal ? `${(g.valueCents / info(g).sum.pendingTotal).toFixed(2)}×` : "Liquidado") },
            { key: "doc", header: "Documento", render: (g) => <span className="text-ink-2">{g.documentRef}</span> },
            { key: "st", header: "Estado", render: (g) => <StatusBadge status={g.status} /> },
          ]}
        />
        <p className="mt-2 text-[12px] text-muted">Aforo = valor de la garantía contra el préstamo (saldo total), como se explicó en la reunión. Valores ficticios.</p>
      </Card>

      <Drawer open={!!sel} onOpenChange={(o) => !o && setSel(null)} title={sel?.key ?? ""} description={sel?.description} footer={sel && <LinkButton href={`/creditos/${sel.creditId}?tab=registro`} variant="primary">Ver crédito vinculado</LinkButton>}>
        {sel && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <StatusBadge status={sel.status} />
              <Badge>{sel.type}</Badge>
              <Badge tone={sel.risk === "Alto" ? "bad" : sel.risk === "Medio" ? "warn" : "ok"}>Riesgo {sel.risk.toLowerCase()} (demo)</Badge>
            </div>
            <DefList
              items={[
                ["Identificación (ejemplo)", sel.identifier],
                ["Descripción", sel.description],
                ["Valor de referencia", money(sel.valueCents)],
                ["Fecha de avalúo", fdate(sel.appraisalDate)],
                ["Documento", sel.documentRef],
                ["Crédito", info(sel).credit.key],
                ["Cliente", info(sel).client.name],
                ["Monto original", money(info(sel).credit.principalCents)],
                ["Saldo de capital", money(info(sel).sum.capitalBalance)],
                ["Aforo (valor ÷ préstamo)", info(sel).sum.pendingTotal ? `${(sel.valueCents / info(sel).sum.pendingTotal).toFixed(2)}×` : "Liquidado"],
              ]}
            />
            <div className="rounded-lg border border-dashed border-line bg-canvas p-4 text-center text-[12.5px] text-muted">Documento ficticio · {sel.documentRef}.pdf (vista no disponible en la demo)</div>
            <Notice>{sel.notes} La demo no verifica propiedad ni valores.</Notice>
          </div>
        )}
      </Drawer>

      <Drawer
        open={adding}
        onOpenChange={setAdding}
        title="Agregar garantía"
        description="Formulario local de demostración."
        footer={
          <>
            <Button onClick={() => setAdding(false)}>Cancelar</Button>
            <Button variant="primary" onClick={save}>
              Guardar garantía (demo)
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <SelectField label="Crédito vinculado" required value={form.creditId} onChange={(e) => setForm({ ...form, creditId: e.target.value })} hint={tried && !form.creditId ? "Selecciona un crédito." : undefined}>
            <option value="">Selecciona…</option>
            {state.credits.map((c) => (
              <option key={c.id} value={c.id}>
                {c.key} · {state.clients.find((x) => x.id === c.clientId)?.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Tipo" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as GuaranteeType })}>
            <option>Vehículo</option>
            <option>Inmueble</option>
            <option>Otro</option>
          </SelectField>
          <TextField label="Descripción" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} error={tried && !form.description.trim() ? "Requerido." : undefined} />
          <TextField label="Identificación (enmascarada)" placeholder="VIN ****0000" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
          <TextField label="Valor de referencia" required inputMode="decimal" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} error={tried && parseMoney(form.value) <= 0 ? "Captura un valor mayor a cero." : undefined} />
          <TextField label="Documento de referencia" value={form.ref} onChange={(e) => setForm({ ...form, ref: e.target.value })} />
          <TextArea label="Notas" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Drawer>
    </div>
  );
}
