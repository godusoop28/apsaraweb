"use client";

import { useMemo, useState } from "react";
import { BellRing, CalendarRange, Eye, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { ConfirmDialog, useToast } from "@/components/overlay";
import { Badge, Button, Card, Field, Input, LinkButton, Notice, Select, Tabs } from "@/components/ui";
import { addMonths, centsToInput, cn, fdate, money, parseMoney, rateLabel } from "@/lib/format";
import { buildSchedule, MODE_LABEL, MODE_SHORT } from "@/lib/schedule";
import type { Credit, ExtraConcept, Installment, PlanMode } from "@/lib/types";
import { InstallmentsTable, ToneLegend } from "./installments-table";

const MODES: PlanMode[] = ["capital_total", "saldos_insolutos", "pago_fijo"];

export function CuotasPanel({ credit, rows }: { credit: Credit; rows: Installment[] }) {
  const toast = useToast();
  const [mode, setMode] = useState<PlanMode>(credit.mode);
  const [resultTab, setResultTab] = useState<PlanMode>(credit.mode);
  const [params, setParams] = useState({
    importe: centsToInput(credit.principalCents),
    pagos: String(credit.term),
    frecuencia: "Mensual",
    inicio: addMonths(credit.startDate, 1),
    tasa: String(credit.rate.value),
    periodo: credit.rate.period,
    morat: String(credit.lateRate.value),
  });
  const gpsRow = rows.find((r) => r.kind === "gps");
  const [concepts, setConcepts] = useState<ExtraConcept[]>(() => [
    ...(gpsRow ? [{ id: "gps", label: gpsRow.concept, cents: gpsRow.originalCents }] : []),
    ...credit.extraConcepts,
  ]);
  const [toRemove, setToRemove] = useState<ExtraConcept | null>(null);
  const [preview, setPreview] = useState<Installment[] | null>(null);
  const [dirty, setDirty] = useState(false);

  const finalDate = addMonths(params.inicio, Math.max(0, Number(params.pagos || 0) - 1));
  const setP = (patch: Partial<typeof params>) => {
    setParams((p) => ({ ...p, ...patch }));
    setDirty(true);
  };

  const comparison = useMemo(() => {
    if (resultTab === credit.mode && !preview) return null;
    const base = preview ?? null;
    if (base && resultTab === mode) return base;
    return buildSchedule({ creditId: `${credit.id}-cmp`, mode: resultTab, principalCents: credit.principalCents, term: credit.term, rate: credit.rate, startDate: credit.startDate });
  }, [resultTab, credit, preview, mode]);

  const shown = comparison ?? rows;
  const isIllustrative = !!comparison;
  const sumBy = (k: Installment["kind"]) => shown.filter((r) => r.kind === k).reduce((x, r) => x + r.originalCents, 0);

  const doPreview = () => {
    const principal = parseMoney(params.importe);
    const n = Math.max(1, Math.min(120, Number(params.pagos) || 1));
    const rows2 = buildSchedule({ creditId: `${credit.id}-pv`, mode, principalCents: principal, term: n, rate: { value: Number(params.tasa) || 0, period: params.periodo as "mensual" | "anual" }, startDate: addMonths(params.inicio, -1) });
    setPreview(rows2);
    setResultTab(mode);
    toast({ title: "Vista previa ilustrativa", body: "Tabla generada con los parámetros capturados. Reglas por validar.", tone: "info" });
  };

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <Card className="p-4 xl:col-span-5">
        <div className="mb-3 flex items-center gap-2">
          <SlidersHorizontal size={17} className="text-primary" aria-hidden />
          <h3 className="text-[15px] font-semibold">Condiciones y parámetros</h3>
        </div>
        <Tabs value={mode} onChange={(v) => { setMode(v); setDirty(true); }} tabs={MODES.map((m) => ({ value: m, label: <span className="text-[12.5px]" title={MODE_LABEL[m]}>{m === "capital_total" ? "Int. s/ capital total" : m === "saldos_insolutos" ? "Int. s/ saldos insolutos" : "Pagos fijos"}</span> }))} />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Importe" htmlFor="p-imp">
            <Input id="p-imp" inputMode="decimal" className="tnum text-right" value={params.importe} onChange={(e) => setP({ importe: e.target.value })} />
          </Field>
          <Field label="Núm. de pagos" htmlFor="p-pag">
            <Input id="p-pag" type="number" min={1} max={120} className="tnum text-right" value={params.pagos} onChange={(e) => setP({ pagos: e.target.value })} />
          </Field>
          <Field label="Frecuencia" htmlFor="p-frec">
            <Select id="p-frec" value={params.frecuencia} onChange={(e) => setP({ frecuencia: e.target.value })}>
              <option>Mensual</option>
              <option disabled>Quincenal (por validar)</option>
            </Select>
          </Field>
          <Field label="Fecha inicial de pago" htmlFor="p-ini">
            <Input id="p-ini" type="date" value={params.inicio} onChange={(e) => setP({ inicio: e.target.value || params.inicio })} />
          </Field>
          <Field label="Tasa de interés" htmlFor="p-tasa">
            <Input id="p-tasa" inputMode="decimal" className="tnum text-right" value={params.tasa} onChange={(e) => setP({ tasa: e.target.value })} />
          </Field>
          <Field label="Periodicidad de tasa" htmlFor="p-per">
            <Select id="p-per" value={params.periodo} onChange={(e) => setP({ periodo: e.target.value as "mensual" | "anual" })}>
              <option value="mensual">Mensual</option>
              <option value="anual">Anual</option>
            </Select>
          </Field>
          <Field label="Tasa moratoria (mensual)" htmlFor="p-mor">
            <Input id="p-mor" inputMode="decimal" className="tnum text-right" value={params.morat} onChange={(e) => setP({ morat: e.target.value })} />
          </Field>
          <Field label="Fecha final" htmlFor="p-fin">
            <Input id="p-fin" value={fdate(finalDate)} readOnly disabled />
          </Field>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-semibold text-ink">Conceptos a generar</p>
            <Button
              size="sm"
              variant="ghost"
              icon={Plus}
              onClick={() => {
                setConcepts((c) => [...c, { id: `x${Date.now()}`, label: "Seguro (ejemplo)", cents: 150000 }]);
                setDirty(true);
              }}
            >
              Añadir concepto
            </Button>
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] text-[12.5px]">
              <caption className="sr-only">Conceptos a generar en el plan</caption>
              <thead className="bg-[#f6f8f9] text-[11.5px] text-ink-2">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-semibold">Concepto</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Importe</th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">Pagos</th>
                  <th scope="col" className="px-2 py-2 text-left font-semibold">Frec</th>
                  <th scope="col" className="px-2 py-2 text-left font-semibold">Fcha pag</th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">Tasa int</th>
                  <th scope="col" className="px-2 py-2 text-right font-semibold">Int morat</th>
                  <th scope="col" className="w-10 px-2 py-2"><span className="sr-only">Quitar</span></th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-line-soft bg-primary-soft/40 font-medium">
                  <td className="px-3 py-2">Capital</td>
                  <td className="tnum px-3 py-2 text-right">{money(parseMoney(params.importe))}</td>
                  <td className="tnum px-2 py-2 text-right">{params.pagos}</td>
                  <td className="px-2 py-2">{params.frecuencia}</td>
                  <td className="whitespace-nowrap px-2 py-2">{fdate(params.inicio)}</td>
                  <td className="tnum px-2 py-2 text-right">{params.tasa}%{params.periodo === "anual" ? " a" : " m"}</td>
                  <td className="tnum px-2 py-2 text-right">{params.morat}%</td>
                  <td />
                </tr>
                {concepts.map((c) => (
                  <tr key={c.id} className="border-t border-line-soft">
                    <td className="px-2 py-1.5">
                      <input aria-label="Nombre del concepto" value={c.label} onChange={(e) => setConcepts((cs) => cs.map((x) => (x.id === c.id ? { ...x, label: e.target.value } : x)))} className="h-8 w-full rounded-md border border-transparent px-2 hover:border-line focus:border-primary focus:outline-none" />
                    </td>
                    <td className="px-2 py-1.5">
                      <input aria-label={`Importe de ${c.label}`} inputMode="decimal" defaultValue={centsToInput(c.cents)} onBlur={(e) => setConcepts((cs) => cs.map((x) => (x.id === c.id ? { ...x, cents: parseMoney(e.target.value) } : x)))} className="tnum h-8 w-full rounded-md border border-transparent px-2 text-right hover:border-line focus:border-primary focus:outline-none" />
                    </td>
                    <td className="tnum px-2 py-1.5 text-right text-ink-2">1</td>
                    <td className="px-2 py-1.5 text-ink-2">Único</td>
                    <td className="whitespace-nowrap px-2 py-1.5 text-ink-2">{fdate(params.inicio)}</td>
                    <td className="px-2 py-1.5 text-right text-ink-2">—</td>
                    <td className="px-2 py-1.5 text-right text-ink-2">—</td>
                    <td className="px-2 py-1.5 text-center">
                      <button type="button" aria-label={`Quitar ${c.label}`} onClick={() => setToRemove(c)} className="rounded p-1 text-muted hover:bg-bad-bg hover:text-bad">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#eef3f2] font-semibold">
                <tr>
                  <td className="px-3 py-2">Total conceptos adicionales</td>
                  <td className="tnum px-3 py-2 text-right">{money(concepts.reduce((x, c) => x + c.cents, 0))}</td>
                  <td colSpan={6} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-canvas p-3 text-[12.5px]">
          <p className="font-semibold text-ink">Resumen capturado</p>
          <p className="mt-1 text-ink-2">
            {MODE_LABEL[mode]} · {money(parseMoney(params.importe))} · {params.pagos} pagos {params.frecuencia.toLowerCase()}es · {params.tasa}% {params.periodo} · moratoria {params.morat}% mensual · del {fdate(params.inicio)} al {fdate(finalDate)}
          </p>
        </div>
        {dirty && <Notice tone="warn" className="mt-3">Vista previa ilustrativa; reglas por validar. Los cambios no modifican el crédito.</Notice>}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" icon={Eye} onClick={doPreview}>
            Generar tabla
          </Button>
          {preview && (
            <Button
              onClick={() => {
                setPreview(null);
                setResultTab(credit.mode);
                setDirty(false);
              }}
            >
              Volver al plan registrado
            </Button>
          )}
        </div>
      </Card>

      <Card className="p-4 xl:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarRange size={17} className="text-primary" aria-hidden />
            <h3 className="text-[15px] font-semibold">Plan de pagos y vencimientos</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isIllustrative ? <Badge tone="warn">Escenario ilustrativo</Badge> : <Badge tone="ok">Plan registrado · {credit.planCode}</Badge>}
            <LinkButton size="sm" href="/mejoras" icon={BellRing}>
              Aviso de vencimiento (WhatsApp · por definir)
            </LinkButton>
          </div>
        </div>
        <Tabs
          value={resultTab}
          onChange={setResultTab}
          tabs={MODES.map((m) => ({ value: m, label: <span className="text-[12.5px]">{MODE_SHORT[m]}{m === credit.mode && !preview ? " ✓" : ""}</span> }))}
        />
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Capital", sumBy("capital")],
            ["Intereses", sumBy("interes")],
            ["GPS / otros", sumBy("gps") + sumBy("otro")],
            ["Total del plan", shown.reduce((x, r) => x + r.originalCents, 0)],
          ].map(([l, v], i) => (
            <div key={String(l)} className={cn("rounded-lg border border-line px-3 py-2", i === 3 && "border-primary/30 bg-primary-soft")}>
              <p className="text-[11.5px] text-muted">{l}</p>
              <p className="tnum text-[14.5px] font-semibold text-ink">{money(Number(v))}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <ToneLegend />
          <span className="text-[11.5px] text-muted">Tasa {rateLabel(credit.rate)} · moratoria {rateLabel(credit.lateRate)}</span>
        </div>
        <div className="mt-2">
          <InstallmentsTable credit={credit} rows={shown} maxHeight="520px" />
        </div>
        {isIllustrative && <p className="mt-2 text-[12px] text-muted">Escenario generado solo para comparar modalidades. No corresponde a la fórmula de Apsara; las reglas reales se validarán contra el sistema Access.</p>}
      </Card>

      <ConfirmDialog
        open={!!toRemove}
        onOpenChange={(o) => !o && setToRemove(null)}
        title="Quitar concepto"
        confirmLabel="Quitar"
        danger
        onConfirm={() => {
          setConcepts((c) => c.filter((x) => x.id !== toRemove!.id));
          setToRemove(null);
          setDirty(true);
        }}
      >
        ¿Quitar “{toRemove?.label}” de la vista previa? Esta acción solo afecta la simulación.
      </ConfirmDialog>
    </div>
  );
}
