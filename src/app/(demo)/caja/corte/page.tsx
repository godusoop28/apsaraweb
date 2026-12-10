"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Calculator, Check, Eye, Landmark, Printer } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { ConfirmDialog, useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, Field, Input, LinkButton, Money, Notice, PageHeader, StatusBadge, TextArea } from "@/components/ui";
import { CASH_HISTORY_START } from "@/lib/config";
import { CUTOFF, cn, fdate, money, parseMoney, centsToInput } from "@/lib/format";
import { dayCashSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { cashModeOf } from "@/lib/config";
import type { CashCut, CashOrigin } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

export default function CortePage() {
  const { state, actions, company, canWrite } = useDemo();
  const cid = company?.id ?? "apsara";
  const toast = useToast();
  const [q, setQ] = useQueryState({ fecha: CUTOFF });
  const date = q.fecha;
  const d = useMemo(() => dayCashSummary(state, date), [state, date]);
  const cut = state.cashCuts.find((c) => c.date === date);
  const [counted, setCounted] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const countedCents = counted === "" ? (cut ? cut.countedCents : d.expected) : parseMoney(counted);
  const diff = countedCents - d.expected;
  const needsNote = diff !== 0 && notes.trim().length < 5;
  const step = cut ? 6 : counted === "" ? 1 : diff !== 0 && needsNote ? 3 : 4;
  const docId = `corte-caja--${cid}~${date}`;
  const STEPS = ["Revisar movimientos", "Capturar efectivo contado", "Mostrar diferencia", "Agregar observación", "Confirmar corte", "Generar documento"];

  if (company && !company.cashEnabled)
    return (
      <div className="anim-fade">
        <PageHeader title="Cortes" subtitle="Corte de caja física" />
        <Card>
          <EmptyState icon={Landmark} title={cashModeOf(company) === "cuentas" ? `${company.shortName} no hace cortes de caja` : `${company.shortName} no tiene caja física habilitada`} description={cashModeOf(company) === "cuentas" ? "Como en Express, esta empresa registra su efectivo en cuentas internas por concepto y no hace cortes de caja. Revisa los saldos por cuenta en Tesorería." : "Los cortes de caja sólo aplican a la empresa con caja en el perfil de la empresa. Las transferencias se concilian por cuenta bancaria."} action={<LinkButton href="/tesoreria/cuentas" variant="primary">Ver cuentas</LinkButton>} />
        </Card>
      </div>
    );

  const byOrigin = (dir: "entrada" | "salida") => {
    const m = new Map<CashOrigin, number>();
    for (const r of d.rows.filter((x) => x.direction === dir)) m.set(r.origin, (m.get(r.origin) ?? 0) + r.amountCents);
    return Array.from(m.entries());
  };

  return (
    <div className="anim-fade">
      <PageHeader
        title="Corte de caja"
        subtitle="Saldo inicial, entradas y salidas por origen, saldo esperado, efectivo contado y diferencia"
        meta={
          <>
            {company ? <CompanyBadge id={company.id} /> : <Badge tone="warn">Consolidado · sólo consulta</Badge>}
            <Badge tone="primary">Efectivo</Badge>
            <Badge tone="neutral">Operador: Caja</Badge>
          </>
        }
        actions={
          <>
            <div className="flex items-center gap-2">
              <label htmlFor="fecha" className="text-[12.5px] text-muted">
                Fecha
              </label>
              <Input id="fecha" type="date" className="h-10 w-[160px]" value={date} min={CASH_HISTORY_START} max={CUTOFF} onChange={(e) => { setCounted(""); setQ({ fecha: e.target.value || CUTOFF }); }} />
            </div>
            <LinkButton href={`/documentos/${docId}`} icon={Printer}>
              Previsualizar corte
            </LinkButton>
          </>
        }
      />
      <ol className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-6" aria-label="Flujo del corte">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const doneStep = n < step || (cut && n <= 6);
          const current = n === step && !cut;
          return (
            <li key={label} className={cn("flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12px]", doneStep ? "border-ok/30 bg-ok-bg text-ok" : current ? "border-primary/40 bg-primary-soft font-semibold text-primary" : "border-line bg-white text-muted")} aria-current={current ? "step" : undefined}>
              <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold", doneStep ? "bg-ok text-white" : current ? "bg-primary text-white" : "bg-canvas")}>{doneStep ? <Check size={12} /> : n}</span>
              {label}
            </li>
          );
        })}
      </ol>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className="p-4">
              <p className="text-[13px] font-semibold text-ok">Entradas por origen</p>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {byOrigin("entrada").map(([o, v]) => (
                  <li key={o} className="flex justify-between"><span className="text-ink-2">{o}</span><span className="tnum font-medium">{money(v)}</span></li>
                ))}
                {byOrigin("entrada").length === 0 && <li className="text-muted">Sin entradas</li>}
              </ul>
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-[13.5px] font-semibold"><span>Subtotal entradas</span><span className="tnum text-ok">{money(d.inC)}</span></div>
            </Card>
            <Card className="p-4">
              <p className="text-[13px] font-semibold text-warn">Salidas por origen</p>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {byOrigin("salida").map(([o, v]) => (
                  <li key={o} className="flex justify-between"><span className="text-ink-2">{o === "Ajuste" ? "Ajuste (ejemplo)" : o}</span><span className="tnum font-medium">{money(v)}</span></li>
                ))}
                {byOrigin("salida").length === 0 && <li className="text-muted">Sin salidas</li>}
              </ul>
              <div className="mt-2 flex justify-between border-t border-line pt-2 text-[13.5px] font-semibold"><span>Subtotal salidas</span><span className="tnum text-warn">{money(d.outC)}</span></div>
            </Card>
          </div>
          <Card className="p-4">
            <p className="mb-3 text-[15px] font-semibold">Movimientos del día</p>
            {d.rows.length === 0 ? (
              <EmptyState title="Sin movimientos" description="No hubo movimientos de efectivo en esta fecha." />
            ) : (
              <DataTable
                caption="Movimientos del día"
                rows={d.rows}
                rowKey={(r) => r.id}
                paginate={false}
                columns={[
                  { key: "f", header: "Folio", render: (r) => <b>{r.folio}</b> },
                  { key: "h", header: "Hora", render: (r) => r.time },
                  { key: "o", header: "Origen", render: (r) => r.origin },
                  { key: "c", header: "Concepto", render: (r) => <span className="block max-w-[240px] truncate">{r.concept}</span> },
                  { key: "p", header: "Cliente / inversionista", render: (r) => <span className="block max-w-[180px] truncate text-ink-2">{r.party}</span> },
                  { key: "a", header: "Importe", align: "right", render: (r) => <Money cents={r.amountCents} dir={r.direction === "entrada" ? "in" : "out"} className="font-semibold" /> },
                ]}
              />
            )}
          </Card>
          <Card className="p-4">
            <p className="mb-3 text-[15px] font-semibold">Histórico de cortes</p>
            <DataTable<CashCut>
              caption="Histórico de cortes"
              rows={[...state.cashCuts].reverse()}
              rowKey={(c) => c.id}
              selectedKey={cut?.id}
              onRowClick={(c) => { setCounted(""); setQ({ fecha: c.date }); }}
              columns={[
                { key: "d", header: "Fecha", render: (c) => fdate(c.date) },
                { key: "e", header: "Saldo esperado", align: "right", render: (c) => money(c.expectedCents ?? dayCashSummary(state, c.date).expected) },
                { key: "c", header: "Efectivo contado", align: "right", render: (c) => money(c.countedCents) },
                { key: "x", header: "Diferencia", align: "right", render: (c) => { const v = c.countedCents - (c.expectedCents ?? dayCashSummary(state, c.date).expected); return <span className={v ? "font-semibold text-bad" : "text-ok"}>{money(v)}</span>; } },
                { key: "s", header: "Estado", render: (c) => <StatusBadge status={c.status} /> },
                { key: "v", header: <span className="sr-only">Ver</span>, align: "right", render: (c) => <Link onClick={(e) => e.stopPropagation()} href={`/documentos/corte-caja--${c.companyId}~${c.date}`} className="text-[12.5px] font-medium text-primary hover:underline">Vista</Link> },
              ]}
            />
          </Card>
        </div>

        <Card className="h-fit p-5 xl:sticky xl:top-0">
          <div className="flex items-center justify-between">
            <p className="font-serif text-[20px] font-semibold">{fdate(date)}</p>
            {cut ? <StatusBadge status={cut.status} /> : <StatusBadge status="Abierto" />}
          </div>
          <dl className="mt-4 space-y-2.5 text-[13.5px]">
            <div className="flex justify-between"><dt className="text-ink-2">Saldo inicial</dt><dd className="tnum font-medium">{money(d.opening)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">+ Entradas</dt><dd className="tnum font-medium text-ok">{money(d.inC)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">− Salidas</dt><dd className="tnum font-medium text-warn">{money(d.outC)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2.5 text-[15px]"><dt className="font-semibold">Saldo esperado</dt><dd className="tnum font-semibold">{money(d.expected)}</dd></div>
          </dl>
          <Field label="Efectivo contado" htmlFor="cnt" className="mt-4">
            <Input id="cnt" inputMode="decimal" className="tnum text-right text-[15px]" placeholder={centsToInput(d.expected)} value={counted === "" ? centsToInput(countedCents) : counted} onChange={(e) => setCounted(e.target.value.replace(/[^0-9.]/g, ""))} />
          </Field>
          <div className={cn("mt-3 flex justify-between rounded-lg px-3 py-2.5 text-[14px] font-semibold", diff === 0 ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad")}>
            <span>Diferencia (contado − esperado)</span>
            <span className="tnum">{money(diff)}</span>
          </div>
          <TextArea label={diff !== 0 ? "Observación (obligatoria si hay diferencia)" : "Observación"} className="mt-3" value={notes} onChange={(e) => setNotes(e.target.value)} />
          {needsNote && <p className="mt-1 text-[11.5px] text-bad">Explica la diferencia antes de confirmar.</p>}
          <div className="mt-4 flex flex-col gap-2">
            <LinkButton href={`/documentos/${docId}`} icon={Eye}>
              {cut ? "Ver documento del corte" : "Previsualizar corte"}
            </LinkButton>
            {canWrite && (
              <Button variant="primary" icon={Calculator} disabled={needsNote || !!cut} onClick={() => setConfirm(true)}>
                {cut ? "Corte ya registrado" : "Confirmar corte"}
              </Button>
            )}
          </div>
          <Notice className="mt-3">Al confirmar, el servidor vuelve a calcular el saldo inicial, las entradas, las salidas y el esperado; si no coinciden con lo mostrado, el corte se rechaza. Sólo se registra un corte por día.</Notice>
        </Card>
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Confirmar corte de caja"
        confirmLabel="Confirmar corte"
        onConfirm={() => {
          const r = actions.saveCashCut(date, countedCents, notes, d.expected, d.opening);
          setConfirm(false);
          toast(r.ok ? { title: "Corte confirmado", body: `Corte del ${fdate(date)} guardado; documento generado (formato de demostración). Los movimientos se conservan.` } : { title: "No se guardó", body: r.reason, tone: "info" });
        }}
      >
        Saldo esperado {money(d.expected)} · contado {money(countedCents)} · diferencia {money(diff)}. Se guardará el corte con el usuario y la hora.
      </ConfirmDialog>
    </div>
  );
}
