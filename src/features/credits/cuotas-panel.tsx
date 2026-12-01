"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarRange, FlaskConical, Play, Plus, SlidersHorizontal, Trash2, Undo2 } from "lucide-react";
import { ConfirmDialog, useToast } from "@/components/overlay";
import { Badge, Button, Card, Field, Input, Notice, Select } from "@/components/ui";
import { addMonths, centsToInput, cn, CUTOFF, fdate, money, parseMoney } from "@/lib/format";
import { buildSchedule, KIND_LABEL, MODE_LABEL } from "@/lib/schedule";
import { balanceOf, lateOf, vatOf } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { ConceptKind, Credit, Installment, PlanMode } from "@/lib/types";
import { InstallmentsTable, ToneLegend } from "./installments-table";

const MODES: PlanMode[] = ["capital_total", "saldos_insolutos", "pago_fijo"];

interface ConceptRow {
  id: string;
  kind: ConceptKind;
  label: string;
  amount: string;
  payments: string;
  frequency: string;
  date: string;
  rate: string;
  lateRate: string;
  vat: string;
  account: string;
}

export function CuotasPanel({ credit, rows }: { credit: Credit; rows: Installment[] }) {
  const toast = useToast();
  const { state, companyOf } = useDemo();
  const profile = companyOf(credit.companyId);
  const showVat = profile.taxFieldsEnabled;
  const accounts = state.accounts.filter((a) => a.companyId === credit.companyId);
  const [p, setP] = useState({
    importe: centsToInput(credit.principalCents),
    pagos: String(credit.term),
    modo: credit.mode,
    tasa: String(credit.rate.value),
    periodo: credit.rate.period,
    morat: String(credit.lateRate.value),
    frecuencia: "Mensual",
    inicio: credit.startDate,
    primer: credit.firstDueDate ?? addMonths(credit.startDate, 1),
    condiciones: credit.fixedConditions ?? "",
  });
  const gpsRow = rows.find((r) => r.kind === "gps");
  const [concepts, setConcepts] = useState<ConceptRow[]>(() => [
    ...(gpsRow ? [{ id: "gps", kind: "gps" as ConceptKind, label: gpsRow.concept, amount: centsToInput(gpsRow.originalCents), payments: "1", frequency: "Único", date: gpsRow.dueDate, rate: "—", lateRate: "—", vat: gpsRow.vatCents ? centsToInput(gpsRow.vatCents) : "", account: "" }] : []),
  ]);
  const [toRemove, setToRemove] = useState<ConceptRow | null>(null);
  const [preview, setPreview] = useState<Installment[] | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);

  const paidRows = rows.filter((r) => r.paidCents + r.lateFeePaidCents + (r.vatPaidCents ?? 0) > 0);
  const lockedIds = new Set(paidRows.map((r) => r.id));
  const finalDate = addMonths(p.primer, Math.max(0, Number(p.pagos || 0) - 1));
  const set = (patch: Partial<typeof p>) => setP((o) => ({ ...o, ...patch }));
  const setC = (id: string, patch: Partial<ConceptRow>) => setConcepts((cs) => cs.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const generate = () => {
    const principal = parseMoney(p.importe);
    const n = Math.max(1, Math.min(120, Number(p.pagos) || 1));
    const generated = buildSchedule({
      creditId: credit.id,
      companyId: credit.companyId,
      mode: p.modo,
      principalCents: principal,
      term: n,
      rate: { value: Number(p.tasa) || 0, period: p.periodo },
      startDate: p.inicio,
      firstDueDate: p.primer,
      concepts: concepts.map((c) => ({ label: c.label, kind: c.kind, cents: parseMoney(c.amount), payments: Number(c.payments) || 1 })),
      vatPct: showVat ? profile.demoVatPct : null,
    });
    // Propuesta de revisión: las partidas con pagos aplicados se conservan tal cual.
    const merged = generated.map((g) => {
      const old = rows.find((r) => r.id === g.id);
      return old && lockedIds.has(old.id) ? old : g;
    });
    for (const old of paidRows) if (!merged.some((m) => m.id === old.id)) merged.push(old);
    merged.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.n - b.n || a.kind.localeCompare(b.kind));
    setPreview(merged);
    setConfirmRegen(false);
    toast({ title: "Tabla ilustrativa generada", body: paidRows.length ? `Se conservaron ${paidRows.length} partidas con pagos aplicados.` : "Simulación determinista; no modifica el crédito.", tone: "info" });
  };

  const shown = preview ?? rows;
  const sum = useMemo(() => {
    const byKind = (k: ConceptKind) => shown.filter((r) => r.kind === k).reduce((x, r) => x + r.originalCents, 0);
    return {
      capital: byKind("capital"),
      interes: byKind("interes"),
      otros: byKind("gps") + byKind("seguro") + byKind("gastos") + byKind("otro"),
      iva: shown.reduce((x, r) => x + (r.vatCents ?? 0), 0),
      pendiente: shown.reduce((x, r) => x + balanceOf(r), 0),
      vencido: shown.filter((r) => r.dueDate < CUTOFF).reduce((x, r) => x + balanceOf(r), 0),
      moratorio: shown.reduce((x, r) => x + lateOf(r), 0),
      restante: shown.reduce((x, r) => x + balanceOf(r) + lateOf(r) + vatOf(r), 0),
      total: shown.reduce((x, r) => x + r.originalCents + (r.vatCents ?? 0), 0),
    };
  }, [shown]);

  const th = "whitespace-nowrap px-2 py-1.5 text-left font-semibold";
  const cell = "h-7 w-full rounded border border-transparent bg-transparent px-1.5 text-[12px] hover:border-line focus:border-primary focus:bg-white focus:outline-none";

  return (
    <div className="space-y-3">
      <Notice tone="warn" icon={FlaskConical}>
        <b>Fórmulas pendientes de conciliación contra Access.</b> La tabla es una simulación matemática ilustrativa de las tres modalidades documentadas (intereses normales, saldos insolutos y pagos fijos). No se asignan códigos de producto definitivos.
      </Notice>
      <div className="grid gap-3 xl:grid-cols-12">
        {/* Zona izquierda: condiciones y configuración */}
        <Card className="p-3 xl:col-span-5 2xl:col-span-4">
          <div className="mb-2 flex items-center gap-2">
            <SlidersHorizontal size={15} className="text-primary" aria-hidden />
            <h3 className="text-[13.5px] font-semibold">Condiciones y configuración</h3>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Field label="Monto" htmlFor="p-imp">
              <Input id="p-imp" inputMode="decimal" className="tnum h-8 text-right text-[13px]" value={p.importe} onChange={(e) => set({ importe: e.target.value })} />
            </Field>
            <Field label="Plazo (pagos)" htmlFor="p-pag">
              <Input id="p-pag" type="number" min={1} max={120} className="tnum h-8 text-right text-[13px]" value={p.pagos} onChange={(e) => set({ pagos: e.target.value })} />
            </Field>
            <Field label="Periodicidad" htmlFor="p-frec">
              <Select id="p-frec" className="h-8 text-[13px]" value={p.frecuencia} onChange={(e) => set({ frecuencia: e.target.value })}>
                <option>Mensual</option>
                <option disabled>Quincenal (por validar)</option>
              </Select>
            </Field>
            <Field label="Modalidad" htmlFor="p-mod" className="col-span-2 sm:col-span-3">
              <Select id="p-mod" className="h-8 text-[13px]" value={p.modo} onChange={(e) => set({ modo: e.target.value as PlanMode })}>
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {MODE_LABEL[m]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Tasa ordinaria" htmlFor="p-tasa">
              <Input id="p-tasa" inputMode="decimal" className="tnum h-8 text-right text-[13px]" value={p.tasa} onChange={(e) => set({ tasa: e.target.value })} />
            </Field>
            <Field label="Periodo de tasa" htmlFor="p-per">
              <Select id="p-per" className="h-8 text-[13px]" value={p.periodo} onChange={(e) => set({ periodo: e.target.value as "mensual" | "anual" })}>
                <option value="mensual">Mensual</option>
                <option value="anual">Anual</option>
              </Select>
            </Field>
            <Field label="Tasa moratoria (mens.)" htmlFor="p-mor">
              <Input id="p-mor" inputMode="decimal" className="tnum h-8 text-right text-[13px]" value={p.morat} onChange={(e) => set({ morat: e.target.value })} />
            </Field>
            <Field label="Fecha inicial" htmlFor="p-ini">
              <Input id="p-ini" type="date" className="h-8 text-[13px]" value={p.inicio} onChange={(e) => set({ inicio: e.target.value || p.inicio })} />
            </Field>
            <Field label="Primer vencimiento" htmlFor="p-pri">
              <Input id="p-pri" type="date" className="h-8 text-[13px]" value={p.primer} onChange={(e) => set({ primer: e.target.value || p.primer })} />
            </Field>
            <Field label="Último vencimiento" htmlFor="p-fin">
              <Input id="p-fin" className="h-8 text-[13px]" value={fdate(finalDate)} readOnly disabled />
            </Field>
            <Field label="Condiciones particulares" htmlFor="p-cond" className="col-span-2 sm:col-span-3">
              <Input id="p-cond" className="h-8 text-[13px]" placeholder="p. ej. pagos fijos con ajuste en la última cuota (ejemplo)" value={p.condiciones} onChange={(e) => set({ condiciones: e.target.value })} />
            </Field>
          </div>

          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[12.5px] font-semibold text-ink">Configuración por concepto</p>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => setConcepts((c) => [...c, { id: `x${c.length}-${Date.now() % 1000}`, kind: "gps", label: "GPS (ejemplo)", amount: "3800.00", payments: "1", frequency: "Único", date: p.primer, rate: "—", lateRate: "—", vat: "", account: "" }])}>
                  GPS
                </Button>
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => setConcepts((c) => [...c, { id: `x${c.length}-${Date.now() % 1000}`, kind: "seguro", label: "Seguro (ejemplo)", amount: "1500.00", payments: "1", frequency: "Único", date: p.primer, rate: "—", lateRate: "—", vat: "", account: "" }])}>
                  Concepto
                </Button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[720px] text-[12px]">
                <caption className="sr-only">Rejilla de configuración por concepto</caption>
                <thead className="bg-[#f6f8f9] text-[11px] text-ink-2">
                  <tr>
                    <th className={th}>Part.</th>
                    <th className={th}>Concepto</th>
                    <th className={cn(th, "text-right")}>Importe</th>
                    <th className={cn(th, "text-right")}>Pagos</th>
                    <th className={th}>Frecuencia</th>
                    <th className={th}>Fecha pago</th>
                    <th className={cn(th, "text-right")}>Tasa int.</th>
                    <th className={cn(th, "text-right")}>Tasa mor.</th>
                    {showVat && <th className={cn(th, "text-right")}>IVA</th>}
                    <th className={th}>Cuenta asociada</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-line-soft bg-primary-soft/40 font-medium">
                    <td className="px-2 py-1.5">1</td>
                    <td className="px-2 py-1.5">Capital + interés ordinario</td>
                    <td className="tnum px-2 py-1.5 text-right">{money(parseMoney(p.importe))}</td>
                    <td className="tnum px-2 py-1.5 text-right">{p.pagos}</td>
                    <td className="px-2 py-1.5">{p.frecuencia}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{fdate(p.primer)}</td>
                    <td className="tnum px-2 py-1.5 text-right">
                      {p.tasa}% {p.periodo === "anual" ? "a" : "m"}
                    </td>
                    <td className="tnum px-2 py-1.5 text-right">{p.morat}%</td>
                    {showVat && <td className="px-2 py-1.5 text-right text-muted">{profile.demoVatPct === null ? "Pend." : `${profile.demoVatPct}% ilustr.`}</td>}
                    <td className="px-2 py-1.5 text-muted">{accounts[0] ? `${accounts[0].alias} ${accounts[0].masked}` : "—"}</td>
                    <td />
                  </tr>
                  {concepts.map((c, i) => (
                    <tr key={c.id} className="border-t border-line-soft">
                      <td className="px-2 py-1">{i + 2}</td>
                      <td className="px-1 py-1">
                        <div className="flex items-center gap-1">
                          <select aria-label="Tipo de concepto" value={c.kind} onChange={(e) => setC(c.id, { kind: e.target.value as ConceptKind })} className="h-7 rounded border border-line bg-white px-1 text-[11px]">
                            {(["gps", "seguro", "gastos", "otro"] as ConceptKind[]).map((k) => (
                              <option key={k} value={k}>
                                {KIND_LABEL[k]}
                              </option>
                            ))}
                          </select>
                          <input aria-label="Nombre del concepto" value={c.label} onChange={(e) => setC(c.id, { label: e.target.value })} className={cell} />
                        </div>
                      </td>
                      <td className="px-1 py-1">
                        <input aria-label={`Importe de ${c.label}`} inputMode="decimal" value={c.amount} onChange={(e) => setC(c.id, { amount: e.target.value.replace(/[^0-9.]/g, "") })} className={cn(cell, "tnum w-[88px] text-right")} />
                      </td>
                      <td className="px-1 py-1">
                        <input aria-label={`Pagos de ${c.label}`} type="number" min={1} max={60} value={c.payments} onChange={(e) => setC(c.id, { payments: e.target.value })} className={cn(cell, "tnum w-[48px] text-right")} />
                      </td>
                      <td className="px-2 py-1 text-ink-2">{Number(c.payments) > 1 ? "Mensual" : "Único"}</td>
                      <td className="whitespace-nowrap px-2 py-1 text-ink-2">{fdate(p.primer)}</td>
                      <td className="px-2 py-1 text-right text-muted">—</td>
                      <td className="px-2 py-1 text-right text-muted">—</td>
                      {showVat && (
                        <td className="px-1 py-1">
                          <input aria-label={`IVA de ${c.label}`} inputMode="decimal" placeholder="Manual" value={c.vat} onChange={(e) => setC(c.id, { vat: e.target.value.replace(/[^0-9.]/g, "") })} className={cn(cell, "tnum w-[70px] text-right")} />
                        </td>
                      )}
                      <td className="px-1 py-1">
                        <select aria-label="Cuenta asociada" value={c.account} onChange={(e) => setC(c.id, { account: e.target.value })} className="h-7 w-[130px] rounded border border-line bg-white px-1 text-[11px]">
                          <option value="">Sin cuenta</option>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.alias} {a.masked}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-1 py-1 text-center">
                        <button type="button" aria-label={`Quitar ${c.label}`} onClick={() => setToRemove(c)} className="rounded p-1 text-muted hover:bg-bad-bg hover:text-bad">
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-1.5 text-[11px] text-muted">Las cuentas asociadas y partidas son ilustrativas; su significado contable está pendiente de confirmar. {showVat ? "IVA: campo opcional del perfil; sin porcentaje definido salvo factor ilustrativo en Catálogos." : ""}</p>
          </div>

          {paidRows.length > 0 && (
            <Notice tone="warn" icon={AlertTriangle} className="mt-3">
              Este plan tiene <b>{paidRows.length} partidas con pagos aplicados</b>. Generar la tabla produce una <b>propuesta de revisión</b>: esas partidas se conservan sin cambios y nada se guarda en el expediente.
            </Notice>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" icon={Play} onClick={() => (paidRows.length ? setConfirmRegen(true) : generate())}>
              Generar tabla
            </Button>
            {preview && (
              <Button icon={Undo2} onClick={() => setPreview(null)}>
                Volver al plan registrado
              </Button>
            )}
          </div>
        </Card>

        {/* Zona derecha: tabla generada + resumen lateral */}
        <Card className="p-3 xl:col-span-7 2xl:col-span-8">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarRange size={15} className="text-primary" aria-hidden />
              <h3 className="text-[13.5px] font-semibold">Tabla de cuotas y vencimientos</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {preview ? <Badge tone="warn">Propuesta ilustrativa · no guardada</Badge> : <Badge tone="ok">Plan registrado · {credit.planCode}</Badge>}
              <ToneLegend />
            </div>
          </div>
          <div className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_200px]">
            <InstallmentsTable credit={credit} rows={shown} maxHeight="560px" showVat={showVat} lockedIds={preview ? lockedIds : undefined} />
            <aside className="grid grid-cols-2 content-start gap-1.5 sm:grid-cols-4 2xl:grid-cols-1" aria-label="Resumen financiero">
              {[
                ["Capital", sum.capital],
                ["Interés ordinario", sum.interes],
                ["GPS / otros conceptos", sum.otros],
                ...(showVat ? ([["IVA", sum.iva]] as [string, number][]) : []),
                ["Total del plan", sum.total],
                ["Saldo pendiente", sum.pendiente],
                ["Saldo vencido", sum.vencido],
                ["Moratorios", sum.moratorio],
                ["Saldo restante", sum.restante],
              ].map(([l, v]) => (
                <div key={String(l)} className={cn("rounded-lg border px-2.5 py-1.5", l === "Total del plan" ? "border-primary/30 bg-primary-soft" : l === "Saldo vencido" && Number(v) > 0 ? "border-bad/25 bg-bad-bg" : "border-line")}>
                  <p className="text-[10.5px] text-muted">{l}</p>
                  <p className="tnum text-[13px] font-semibold text-ink">{money(Number(v))}</p>
                </div>
              ))}
            </aside>
          </div>
        </Card>
      </div>

      <ConfirmDialog open={confirmRegen} onOpenChange={setConfirmRegen} title="Regenerar plan con movimientos" confirmLabel="Generar propuesta" onConfirm={generate}>
        El crédito tiene partidas con pagos aplicados. Se generará una propuesta de revisión que conserva esas partidas sin modificarlas. La regeneración real requerirá autorización y reglas validadas.
      </ConfirmDialog>
      <ConfirmDialog
        open={!!toRemove}
        onOpenChange={(o) => !o && setToRemove(null)}
        title="Quitar concepto"
        confirmLabel="Quitar"
        danger
        onConfirm={() => {
          setConcepts((c) => c.filter((x) => x.id !== toRemove!.id));
          setToRemove(null);
        }}
      >
        ¿Quitar “{toRemove?.label}” de la configuración? Sólo afecta la simulación.
      </ConfirmDialog>
    </div>
  );
}
