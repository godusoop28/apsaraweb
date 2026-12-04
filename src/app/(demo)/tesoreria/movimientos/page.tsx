"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, Ban, Download, ExternalLink, Plus, Scale } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { ActiveChips, DateRange, FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, KpiCard, LinkButton, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { CUTOFF, fdate, integer, money, parseMoney } from "@/lib/format";
import { monthRange } from "@/lib/finance";
import { usePerm } from "@/lib/use-perm";
import type { CashCategory } from "@/lib/types";
import { ConfirmDialog } from "@/components/overlay";
import { Segmented, SelectField, TextArea, TextField } from "@/components/ui";
import { centsPlain, exportCsv } from "@/lib/export";
import { financialMovements, type FinancialMovement, type FinancialType } from "@/lib/movements";
import { matchContext } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";

const TYPES: FinancialType[] = ["Cobro", "Reversa de cobro", "Desembolso", "Aportación", "Rendimiento", "Retiro de capital", "Retiro total", "Ajuste de caja", "Traspaso caja/banco", "Gasto recuperable", "Movimiento bancario"];
type LedgerForm = { type: "deposito" | "retiro"; accountId: string; date: string; concept: string; party: string; reference: string; amount: string; category: CashCategory };

export default function MovimientosFinancierosPage() {
  const { state, prefs, actions } = useDemo();
  const toast = useToast();
  const can = usePerm();
  const [f, setF, clear] = useQueryState({ q: "", tipo: "", cuenta: "", forma: "", desde: monthRange(CUTOFF).from, hasta: CUTOFF });
  const [lf, setLf] = useState<LedgerForm | null>(null);
  const [tried, setTried] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const ledgerOf = (id?: string) => (state.ledgerMovements ?? []).find((l) => l.id === id);
  const saveLedger = () => {
    if (!lf) return;
    setTried(true);
    const cents = parseMoney(lf.amount);
    if (!lf.accountId || !lf.concept.trim() || cents <= 0 || !lf.date) return;
    const r = actions.addLedgerMovement({ type: lf.type, accountId: lf.accountId, date: lf.date, concept: lf.concept.trim(), party: lf.party.trim(), reference: lf.reference.trim(), amountCents: cents, category: lf.category, method: "transferencia" });
    if (r.ok) {
      toast({ title: "Movimiento registrado", body: `${lf.type === "deposito" ? "Depósito" : "Retiro"} · ${money(cents)}` });
      setLf(null);
      setTried(false);
    } else toast({ tone: "bad", title: "No se registró", body: r.reason });
  };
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
          <>
          {can("Tesorería", "registrar") && (
            <Button size="sm" variant="primary" icon={Plus} onClick={() => { setTried(false); setLf({ type: "retiro", accountId: state.accounts.find((a) => a.status === "Activa")?.id ?? "", date: CUTOFF, concept: "", party: "", reference: "", amount: "", category: "administrativo" }); }}>
              Registrar movimiento
            </Button>
          )}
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
          </>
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
              { key: "st", header: "Estatus", render: (m) => <StatusBadge status={m.status === "Aplicado" ? "Emitido" : m.status} label={m.status} /> },
            ]}
          />
        </div>
        <Notice className="mt-2">Una transferencia afecta la cuenta bancaria correspondiente y no la caja física. El libro histórico de bancos de Access no se suma aquí porque replica cobros y pagos ya migrados; se consulta por cuenta en Conciliación bancaria.</Notice>
      </Card>

      <Drawer
        open={!!sel}
        onOpenChange={(o) => !o && setSel(null)}
        title={sel?.folio ?? ""}
        description={sel?.concept}
        footer={
          sel && (
            <>
              {sel.entity === "Banco" && ledgerOf(sel.id)?.sourceType === "manual" && can("Tesorería", "cancelar") && (
                <Button variant="danger" icon={Ban} onClick={() => { setCancelReason(""); setCancelOpen(true); }}>
                  Cancelar movimiento
                </Button>
              )}
              {sel.entity !== "Banco" && (
                <LinkButton href={sel.href} variant="primary" icon={ExternalLink}>
                  Abrir {sel.entity === "Cobro" ? "cobro" : sel.entity === "Crédito" ? "crédito" : sel.entity === "Inversión" ? "inversión" : "caja"}
                </LinkButton>
              )}
            </>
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
                ...(sel.category ? [["Categoría", sel.category === "administrativo" ? "Gasto administrativo" : sel.category === "gasto-recuperable" ? "Gasto recuperable del cliente" : "Operativo"] as [string, string]] : []),
                ...(ledgerOf(sel.id) ? [["Capturado por", ledgerOf(sel.id)!.operator] as [string, string]] : []),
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

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancelar movimiento"
        danger
        confirmLabel="Cancelar movimiento"
        onConfirm={() => {
          if (!sel || cancelReason.trim().length < 3) {
            toast({ tone: "bad", title: "Indica el motivo" });
            return;
          }
          const r = actions.cancelLedgerMovement(sel.id, cancelReason.trim());
          if (r.ok) {
            toast({ title: "Movimiento cancelado", body: sel.folio });
            setSel(null);
          } else toast({ tone: "bad", title: "No se canceló", body: r.reason });
          setCancelOpen(false);
        }}
      >
        <p>El movimiento se conserva con estatus cancelado; no se elimina.</p>
        <TextArea label="Motivo" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className="mt-3" />
      </ConfirmDialog>

      <Drawer
        open={!!lf}
        onOpenChange={(o) => !o && setLf(null)}
        title="Registrar movimiento bancario"
        description="Depósito o retiro de una cuenta que no proviene de un cobro, crédito o inversión (p. ej. comisiones, nómina, servicios)."
        footer={
          <>
            <Button onClick={() => setLf(null)}>Cancelar</Button>
            <Button variant="primary" onClick={saveLedger}>
              Registrar
            </Button>
          </>
        }
      >
        {lf && (
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Segmented label="Tipo" value={lf.type} onChange={(v) => setLf({ ...lf, type: v })} options={[{ value: "retiro", label: "Retiro" }, { value: "deposito", label: "Depósito" }]} />
            </div>
            <SelectField className="col-span-2" label="Cuenta" required value={lf.accountId} onChange={(e) => setLf({ ...lf, accountId: e.target.value })} hint={tried && !lf.accountId ? "Selecciona la cuenta." : undefined}>
              <option value="">Selecciona…</option>
              {state.accounts.filter((a) => a.status === "Activa").map((a) => (
                <option key={a.id} value={a.id}>
                  {a.alias} {a.masked}
                </option>
              ))}
            </SelectField>
            <TextField label="Fecha" type="date" required value={lf.date} max={CUTOFF} onChange={(e) => setLf({ ...lf, date: e.target.value })} />
            <TextField label="Importe" required inputMode="decimal" value={lf.amount} onChange={(e) => setLf({ ...lf, amount: e.target.value })} error={tried && parseMoney(lf.amount) <= 0 ? "Mayor a cero." : undefined} />
            <TextField className="col-span-2" label="Concepto" required value={lf.concept} maxLength={300} onChange={(e) => setLf({ ...lf, concept: e.target.value })} error={tried && !lf.concept.trim() ? "Requerido." : undefined} />
            <TextField label="Contraparte" value={lf.party} maxLength={200} onChange={(e) => setLf({ ...lf, party: e.target.value })} />
            <TextField label="Referencia" value={lf.reference} maxLength={120} onChange={(e) => setLf({ ...lf, reference: e.target.value })} />
            <SelectField className="col-span-2" label="Categoría" value={lf.category} onChange={(e) => setLf({ ...lf, category: e.target.value as CashCategory })}>
              <option value="administrativo">Gasto administrativo de la empresa</option>
              <option value="operativo">Operativo</option>
            </SelectField>
            <p className="col-span-2 text-[12px] text-muted">Los gastos recuperables de un cliente se registran desde «Gastos y gestiones» para que se sumen a su adeudo. Este registro no crea cobros.</p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
