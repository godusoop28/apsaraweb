"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, CheckCircle2, Coins, Printer, Receipt } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, Field, Input, LinkButton, Notice, PageHeader, Segmented, Select, SelectField, StatusBadge } from "@/components/ui";
import { CUTOFF, cn, fdate, money, parseMoney, centsToInput } from "@/lib/format";
import { investmentSchedule, summarizeInvestment } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { cashModeOf } from "@/lib/config";
import type { PaymentMethod } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

export default function PagoInversionistaPage() {
  const { state, actions, company } = useDemo();
  const toast = useToast();
  const [q, setQ] = useQueryState({ inversion: "", venc: "" });
  const inv = state.investments.find((i) => i.id === q.inversion);
  const investor = inv ? state.investors.find((x) => x.id === inv.investorId) : undefined;
  const sched = useMemo(() => (inv ? investmentSchedule(inv, state.investmentMovements) : []), [inv, state.investmentMovements]);
  const pending = sched.filter((r) => !r.paid && r.status !== "Programada");
  const sum = inv ? summarizeInvestment(inv, state.investmentMovements) : null;
  const showVat = !!company?.taxFieldsEnabled;
  const showWh = !!company?.withholdingFieldsEnabled;
  const accounts = state.accounts.filter((a) => a.status !== "Inactiva");

  const [due, setDue] = useState("");
  const [toBalance, setToBalance] = useState("");
  const [vat, setVat] = useState("");
  const [wh, setWh] = useState("");
  const [date, setDate] = useState(CUTOFF);
  const [method, setMethod] = useState<PaymentMethod>("transferencia");
  const [accountId, setAccountId] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const target = pending.find((r) => r.date === q.venc) ?? pending[0];
    setDue(target?.date ?? "");
    setToBalance(target ? centsToInput(target.amount) : "");
    setVat("");
    setWh(company?.demoWithholdingPct && target ? centsToInput(Math.round((target.amount * company.demoWithholdingPct) / 100)) : "");
    setMethod(cashModeOf(company) !== "ninguno" && inv?.channel === "efectivo" ? "efectivo" : "transferencia");
    setAccountId(accounts.find((a) => a.alias.startsWith("Inversi"))?.id ?? accounts[0]?.id ?? "");
    setDone(null);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.inversion, q.venc, company?.id]);

  const period = sched.find((r) => r.date === due);
  const gross = parseMoney(toBalance);
  const vatC = showVat ? parseMoney(vat) : 0;
  const whC = showWh ? parseMoney(wh) : 0;
  const net = gross + vatC - whC;
  const overdue = pending.filter((r) => r.status === "Vencida").reduce((x, r) => x + r.amount, 0);
  const pendingTotal = pending.reduce((x, r) => x + r.amount, 0);
  const folio = company ? `${company.folioPrefix}-MI-${500 + state.seq[company.id].invMov + 1}` : "—";
  const problems = [
    !inv && "Selecciona una inversión.",
    !due && "No hay vencimientos pendientes para pagar.",
    gross <= 0 && "El pago a saldo debe ser mayor a cero.",
    period && gross > period.amount && "El pago excede el saldo pendiente del periodo.",
    whC > gross && "La retención no puede exceder el importe bruto.",
    method === "transferencia" && !accountId && "Selecciona banco y cuenta.",
    method === "transferencia" && reference.trim().length < 3 && "Captura la referencia.",
    method === "efectivo" && cashModeOf(company) === "ninguno" && "La empresa no tiene habilitado el efectivo.",
  ].filter(Boolean) as string[];

  const submit = () => {
    if (!inv || problems.length) return;
    const r = actions.registerInvestmentMovement({ investmentId: inv.id, type: "Rendimiento", paidAt: date, dueDate: due, amountCents: net, grossCents: showVat || showWh ? gross : undefined, vatCents: showVat ? vatC : undefined, withholdingCents: showWh ? whC : undefined, method, accountId: method === "transferencia" ? accountId : undefined, reference: reference.trim() || undefined, notes: notes || (whC ? "Retención capturada manualmente (ejemplo)." : "") });
    setConfirm(false);
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    setDone(r.id);
    toast({ title: "Pago a inversionista", body: method === "efectivo" ? (cashModeOf(company) === "cuentas" ? "Salida en efectivo asentada en la cuenta interna REND, como en Express." : "Salida registrada en caja.") : "Salida registrada en la cuenta bancaria." });
  };
  const doneMv = done ? state.investmentMovements.find((m) => m.id === done) : undefined;

  return (
    <div className="anim-fade">
      <PageHeader title="Registro de pagos a inversionistas" subtitle="Pago de rendimientos con desglose bruto / impuestos / neto" actions={<LinkButton size="sm" href="/inversiones/rendimientos">Rendimientos y vencimientos</LinkButton>} />
      {error && (
        <Notice tone="bad" className="mb-3">
          {error}
        </Notice>
      )}
      {done && doneMv ? (
        <Card className="mx-auto max-w-xl p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ok-bg text-ok">
            <CheckCircle2 size={26} />
          </div>
          <h2 className="mt-3 font-serif text-[22px] font-semibold">Pago registrado</h2>
          <p className="mt-1 text-[14px] text-ink-2">
            <b>{doneMv.folio}</b> · neto <b>{money(doneMv.amountCents)}</b> · {inv?.key}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <LinkButton href={`/documentos/recibo-inversion--${done}`} variant="primary" icon={Receipt}>
              Ver recibo
            </LinkButton>
            <LinkButton href={`/documentos/recibo-inversion--${done}`} icon={Printer}>
              Imprimir
            </LinkButton>
            <LinkButton href={`/tesoreria/movimientos?q=${doneMv.folio}`} icon={ArrowLeftRight}>
              Verificar movimiento
            </LinkButton>
            <LinkButton href={`/inversiones/${inv?.id}?tab=movimientos`}>Ver inversión</LinkButton>
          </div>
        </Card>
      ) : (
        <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-3">
            <Card className="p-3">
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                <Field label="Empresa">
                  <div className="flex h-9 items-center">{company && <CompanyBadge id={company.id} />}</div>
                </Field>
                <Field label="Folio (provisional)">
                  <Input value={folio} readOnly disabled className="h-9 font-semibold" />
                </Field>
                <SelectField label="Inversionista · inversión" className="col-span-2" value={q.inversion} onChange={(e) => setQ({ inversion: e.target.value, venc: "" })}>
                  <option value="">Selecciona…</option>
                  {state.investments
                    .filter((i) => summarizeInvestment(i, state.investmentMovements).capital > 0)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {state.investors.find((x) => x.id === i.investorId)?.name} · {i.key}
                      </option>
                    ))}
                </SelectField>
                <Field label="Fecha de pago" htmlFor="d">
                  <Input id="d" type="date" className="h-9" max={CUTOFF} value={date} onChange={(e) => setDate(e.target.value || CUTOFF)} />
                </Field>
                <Field label="Vencimiento que se paga" htmlFor="v">
                  <Select id="v" className="h-9" value={due} onChange={(e) => {
                    setDue(e.target.value);
                    const p = sched.find((r) => r.date === e.target.value);
                    if (p) setToBalance(centsToInput(p.amount));
                  }}>
                    {pending.length === 0 && <option value="">Sin pendientes</option>}
                    {pending.map((r) => (
                      <option key={r.date} value={r.date}>
                        {fdate(r.date)} · {r.status}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Forma de pago">
                  <Segmented size="sm" label="Forma de pago" value={method} onChange={setMethod} options={[...(cashModeOf(company) !== "ninguno" ? [{ value: "efectivo" as const, label: "Efectivo" }] : []), { value: "transferencia" as const, label: "Transferencia" }]} />
                </Field>
                <Field label="Banco · cuenta" htmlFor="acc">
                  <Select id="acc" className="h-9" disabled={method !== "transferencia"} value={method === "transferencia" ? accountId : ""} onChange={(e) => setAccountId(e.target.value)}>
                    <option value="">{method === "transferencia" ? "Selecciona…" : "Caja física"}</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {state.banks.find((b) => b.id === a.bankId)?.name} · {a.alias} {a.masked}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Referencia" htmlFor="ref">
                  <Input id="ref" className="h-9" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="REF-00000" />
                </Field>
                <Field label="Observaciones" htmlFor="obs" className="col-span-2 md:col-span-3">
                  <Input id="obs" className="h-9" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </Field>
              </div>
            </Card>

            <Card className="p-3">
              <p className="mb-2 text-[13px] font-semibold">Conceptos pendientes</p>
              {!inv ? (
                <EmptyState icon={Coins} title="Selecciona una inversión" description="Sólo se listan inversiones de la empresa activa." />
              ) : (
                <div className="overflow-auto rounded-lg border border-line">
                  <table className="w-full text-[12px]">
                    <caption className="sr-only">Rendimientos pendientes</caption>
                    <thead className="bg-[#f6f8f9] text-[11px] text-ink-2">
                      <tr>
                        {["No.", "Vencimiento", "Concepto", "Importe", "Saldo pendiente", "Saldo vencido", "Estatus"].map((h, i) => (
                          <th key={h} className={cn("px-2.5 py-1.5 font-semibold", i >= 3 && i <= 5 ? "text-right" : "text-left")}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pending.length === 0 && (
                        <tr>
                          <td colSpan={7} className="px-2.5 py-4 text-center text-muted">
                            Sin rendimientos vencidos o próximos por pagar.
                          </td>
                        </tr>
                      )}
                      {pending.map((r) => (
                        <tr key={r.date} onClick={() => { setDue(r.date); setToBalance(centsToInput(r.amount)); }} className={cn("cursor-pointer border-t border-line-soft", r.date === due ? "bg-primary-soft" : "hover:bg-canvas", r.status === "Vencida" && "text-bad")}>
                          <td className="px-2.5 py-1.5">{r.n}</td>
                          <td className="px-2.5 py-1.5">{fdate(r.date)}</td>
                          <td className="px-2.5 py-1.5">Rendimiento {r.n}</td>
                          <td className="tnum px-2.5 py-1.5 text-right">{money(r.amount)}</td>
                          <td className="tnum px-2.5 py-1.5 text-right">{money(r.amount)}</td>
                          <td className="tnum px-2.5 py-1.5 text-right">{r.status === "Vencida" ? money(r.amount) : "—"}</td>
                          <td className="px-2.5 py-1.5">
                            <StatusBadge status={r.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {sum && (
                <p className="mt-2 text-[11.5px] text-muted">
                  {investor?.name} · capital vigente {money(sum.capital)} · pendiente total {money(pendingTotal)} · vencido {money(overdue)}. Importes ilustrativos.
                </p>
              )}
            </Card>
          </div>

          <Card className="h-fit p-3 xl:sticky xl:top-0">
            <p className="mb-2 text-[13px] font-semibold">Desglose del pago</p>
            <div className="grid gap-2">
              <Field label="Pago a saldo (importe bruto)" htmlFor="g">
                <Input id="g" inputMode="decimal" className="tnum h-9 text-right" value={toBalance} onChange={(e) => setToBalance(e.target.value.replace(/[^0-9.]/g, ""))} />
              </Field>
              {showVat && (
                <Field label="Pago de IVA (opcional, manual)" htmlFor="iva" hint="Sin porcentaje definido.">
                  <Input id="iva" inputMode="decimal" placeholder="0.00" className="tnum h-9 text-right" value={vat} onChange={(e) => setVat(e.target.value.replace(/[^0-9.]/g, ""))} />
                </Field>
              )}
              {showWh && (
                <Field label="Retención de ISR (opcional, manual)" htmlFor="wh" hint={company?.demoWithholdingPct ? `Factor ilustrativo de catálogo: ${company.demoWithholdingPct}%` : "Sin porcentaje definido."}>
                  <Input id="wh" inputMode="decimal" placeholder="0.00" className="tnum h-9 text-right" value={wh} onChange={(e) => setWh(e.target.value.replace(/[^0-9.]/g, ""))} />
                </Field>
              )}
            </div>
            <dl className="mt-3 space-y-1 border-t border-line pt-2 text-[12.5px]">
              <div className="flex justify-between">
                <dt className="text-ink-2">Importe bruto</dt>
                <dd className="tnum">{money(gross)}</dd>
              </div>
              {showVat && (
                <div className="flex justify-between">
                  <dt className="text-ink-2">+ IVA</dt>
                  <dd className="tnum">{money(vatC)}</dd>
                </div>
              )}
              {showWh && (
                <div className="flex justify-between">
                  <dt className="text-ink-2">− Retención</dt>
                  <dd className="tnum">{money(whC)}</dd>
                </div>
              )}
            </dl>
            <div className="mt-2 rounded-lg bg-petrol-900 px-3 py-2 text-white">
              <p className="text-[11px] text-white/60">Importe neto a pagar</p>
              <p className="tnum text-[20px] font-semibold">{money(net)}</p>
            </div>
            {!showVat && !showWh && <p className="mt-2 text-[11.5px] text-muted">El perfil de {company?.shortName} no muestra campos fiscales en pagos a inversionistas (configuración provisional).</p>}
            {problems.length > 0 && inv && (
              <ul className="mt-2 space-y-0.5 text-[11.5px] text-bad">
                {problems.map((p) => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
            )}
            <Button variant="primary" icon={Coins} className="mt-3 w-full" disabled={problems.length > 0} onClick={() => setConfirm(true)}>
              Confirmar pago
            </Button>
            {inv && (
              <Link href={`/inversiones/${inv.id}?tab=cuotas`} className="mt-2 block text-center text-[12px] text-primary hover:underline">
                Ver calendario de {inv.key}
              </Link>
            )}
          </Card>
        </div>
      )}
      <Modal open={confirm} onOpenChange={setConfirm} title="Confirmar pago a inversionista" size="sm" footer={<><Button onClick={() => setConfirm(false)}>Cancelar</Button><Button variant="primary" onClick={submit}>Confirmar pago</Button></>}>
        <div className="space-y-2 text-[13px]">
          <p>
            {investor?.name} · {inv?.key} · vencimiento {fdate(due)}
          </p>
          <p className="tnum">
            Bruto {money(gross)} {showVat ? `· IVA ${money(vatC)}` : ""} {showWh ? `· retención ${money(whC)}` : ""} · <b>neto {money(net)}</b>
          </p>
          <div className="flex gap-1.5">
            {company && <CompanyBadge id={company.id} />}
            <Badge tone={method === "efectivo" ? "primary" : "info"}>{method === "efectivo" ? "Efectivo" : "Transferencia"}</Badge>
          </div>
          <Notice tone="warn">No se realiza ningún pago real ni SPEI.</Notice>
        </div>
      </Modal>
    </div>
  );
}
