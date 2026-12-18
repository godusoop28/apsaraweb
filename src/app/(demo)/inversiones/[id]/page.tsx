"use client";

import { ScheduleReviewNotice } from "@/features/credits/schedule-review";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ContractDocs } from "@/features/documents/contract-docs";
import { INVESTMENT_TEMPLATES } from "@/lib/templates";
import { Pencil, SlidersHorizontal, ArrowDownCircle, ArrowLeft, CalendarClock, ClipboardList, Coins, FileSignature, FileText, ListChecks, Printer, ScrollText } from "lucide-react";
import { CompanyBadge, NotInCompany } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { Modal, useConfirm, useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, Field, Input, LinkButton, Notice, Segmented, Select, StatusBadge, Tabs } from "@/components/ui";
import { InvestmentScheduleTable } from "@/features/investments/schedule-table";
import { CUTOFF, fdate, initials, money, parseMoney, rateLabel } from "@/lib/format";
import { frequencyLabel, frequencyStep, investmentHistory, summarizeInvestment, type InvestmentHistoryRow } from "@/lib/selectors";
import { InvestmentManageModal, MANAGE_LABEL, type ManageKind } from "@/features/investments/investment-manage";
import { useDemo } from "@/lib/store";
import type { InvestmentMovement, PaymentMethod } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";
import { cashModeOf } from "@/lib/config";
import { usePerm } from "@/lib/use-perm";
import { InvestmentAdminModal, InvestmentTermsModal } from "@/features/investments/investment-edit";

type Tab = "registro" | "cuotas" | "estado" | "movimientos" | "contratos";
type WKind = "Retiro de capital" | "Retiro total";

function Stat({ label, value, tone }: { label: string; value: string; tone?: "bad" | "ok" | "warn" }) {
  return (
    <div className={`rounded-lg px-2.5 py-1.5 ${tone === "bad" ? "bg-bad-bg" : tone === "ok" ? "bg-ok-bg" : tone === "warn" ? "bg-warn-bg" : "bg-canvas"}`}>
      <p className="truncate text-[10.5px] font-semibold uppercase tracking-[0.04em] text-muted">{label}</p>
      <p className="tnum truncate text-[14px] font-semibold text-ink">{value}</p>
    </div>
  );
}

export default function InvestmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const ask = useConfirm();
  const { state, actions, canWrite, companyOf } = useDemo();
  const [q, setQ] = useQueryState({ tab: "registro" });
  const [modal, setModal] = useState<WKind | null>(null);
  const [form, setForm] = useState({ date: CUTOFF, amount: "", method: "transferencia" as PaymentMethod, accountId: "", reference: "", notes: "" });
  const [error, setError] = useState("");
  const [editAdmin, setEditAdmin] = useState(false);
  const [editTerms, setEditTerms] = useState(false);
  const [manage, setManage] = useState<ManageKind | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const can = usePerm();

  const inv = state.investments.find((i) => i.id === id);
  if (!inv) return <NotInCompany kind="investments" id={id} backHref="/inversiones?tab=inversiones" backLabel="Volver a inversiones" />;
  const tab = q.tab as Tab;
  const profile = companyOf(inv.companyId);
  const showTax = profile.taxFieldsEnabled || profile.withholdingFieldsEnabled;
  const s = summarizeInvestment(inv, state.investmentMovements);
  const investor = state.investors.find((x) => x.id === inv.investorId)!;
  const promoter = state.promoters.find((p) => p.id === inv.promoterId);
  const accounts = state.accounts.filter((a) => a.companyId === inv.companyId);
  const amount = modal === "Retiro total" ? s.capital : parseMoney(form.amount);
  const overCap = amount > s.capital;
  const allMovs = state.investmentMovements.filter((m) => m.investmentId === inv.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt) || b.folio.localeCompare(a.folio));

  const openModal = (k: WKind) => {
    setModal(k);
    setError("");
    setForm({ date: CUTOFF, amount: k === "Retiro total" ? (s.capital / 100).toFixed(2) : "", method: cashModeOf(profile) !== "ninguno" ? inv.channel : "transferencia", accountId: accounts.find((a) => a.alias.startsWith("Inversi"))?.id ?? accounts[0]?.id ?? "", reference: "", notes: "" });
  };
  const confirm = async () => {
    if (!modal) return;
    if (!(await ask({ title: `¿Registrar ${modal.toLowerCase()}?`, body: `${inv.key} · ${money(amount)} con fecha ${fdate(form.date)}. Se recalcularán los rendimientos posteriores (prorrateo por días si es a mitad de mes).`, danger: true }))) return;
    const r = actions.registerInvestmentMovement({ investmentId: inv.id, type: modal, paidAt: form.date, amountCents: amount, method: form.method, accountId: form.method === "transferencia" ? form.accountId : undefined, reference: form.reference || undefined, notes: form.notes });
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    toast({ title: "Retiro registrado", body: form.method === "efectivo" ? (cashModeOf(profile) === "cuentas" ? "Salida en efectivo asentada en la cuenta interna CAP, como en Express." : "Salida registrada en la caja de la empresa.") : "Salida por transferencia; la caja física no cambia." });
    setModal(null);
    setQ({ tab: "movimientos" });
  };

  const history = investmentHistory(inv, state.investmentMovements);

  const docs = [
    { id: `contrato-inversion--${inv.id}`, name: "Contrato de inversión (plantilla visual)" },
    { id: `estado-inversion--${inv.id}`, name: "Estado de cuenta de inversión" },
    ...allMovs.filter((m) => m.type !== "Aportación" && m.amountCents > 0).slice(0, 4).map((m) => ({ id: `recibo-inversion--${m.id}`, name: `Recibo ${m.folio} · ${m.type}` })),
  ];

  return (
    <div className="anim-fade">
      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <button type="button" onClick={() => router.back()} aria-label="Volver" className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
              <ArrowLeft size={16} />
            </button>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[14px] font-semibold text-primary">{initials(investor.name)}</div>
            <div className="min-w-0">
              <Link href={`/inversionistas/${investor.id}`} className="block truncate font-serif text-[22px] font-semibold leading-tight text-ink hover:text-primary">
                {investor.name}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded-md border border-line bg-white px-2 py-px text-[12.5px] font-semibold">{inv.key}</span>
                <button
                  type="button"
                  aria-label="Modificar la clave de la inversión"
                  title={canWrite ? "Modificar la clave (Express)" : "Selecciona APSARA o ASHIR (no la vista consolidada) para modificar la clave"}
                  disabled={!canWrite || !can("Inversiones", "editar")}
                  onClick={() => setEditAdmin(true)}
                  className="rounded p-0.5 text-muted hover:bg-canvas hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Pencil size={13} />
                </button>
                <CompanyBadge id={inv.companyId} />
                <StatusBadge status={s.status} />
                <ChannelBadge channel={inv.channel} />
                <Badge tone="neutral">{inv.investmentType}</Badge>
                <span className="text-[11.5px] text-muted">Legado {inv.legacyId ?? "—"}</span>
                {inv.relatedInvestmentId && (
                  <Link href={`/inversiones/${inv.relatedInvestmentId}`} className="text-[11.5px] font-semibold text-primary hover:underline">
                    Reinversión de {state.investments.find((x) => x.id === inv.relatedInvestmentId)?.key ?? "inversión anterior"}
                  </Link>
                )}
              </div>
            </div>
          </div>
          {canWrite && can("Inversiones", "editar") && (
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" icon={Pencil} onClick={() => setEditAdmin(true)}>
                Editar datos
              </Button>
              {can("Inversiones", "autorizar") && (
                <Button size="sm" icon={SlidersHorizontal} onClick={() => setEditTerms(true)}>
                  Corregir captura
                </Button>
              )}
            </div>
          )}
          {s.status !== "Liquidada" && canWrite && (
            <div className="flex flex-wrap gap-1.5">
              <label className="sr-only" htmlFor="gestion">
                Gestión de inversión
              </label>
              <Select
                id="gestion"
                className="h-8 w-auto text-[12.5px] font-semibold"
                value=""
                onChange={(e) => {
                  const k = e.target.value as ManageKind;
                  if (!k) return;
                  setManage(k);
                  setManageOpen(true);
                }}
              >
                <option value="">Gestión de inversión…</option>
                {(Object.keys(MANAGE_LABEL) as ManageKind[])
                  .filter((k) => can("Inversiones", "autorizar") || !(k === "tasa" || k === "plazo" || k === "frecuencia"))
                  .map((k) => (
                    <option key={k} value={k}>
                      {MANAGE_LABEL[k]}
                    </option>
                  ))}
              </Select>
              <Button size="sm" icon={ArrowDownCircle} onClick={() => openModal("Retiro total")}>
                Retiro total
              </Button>
              <LinkButton size="sm" variant="primary" icon={Coins} href={`/inversiones/pagos/nuevo?inversion=${inv.id}`}>
                Registrar pago de rendimiento
              </LinkButton>
            </div>
          )}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-7">
          <Stat label="Capital vigente" value={money(s.capital)} tone="ok" />
          <Stat label="Tasa vigente" value={rateLabel(inv.rate)} />
          <Stat label="Rend. generados pendientes" value={money(s.yieldsAccrued)} tone={s.yieldsAccrued ? "warn" : undefined} />
          <Stat label="Rend. exigibles" value={money(s.yieldsPending)} tone={s.yieldsPending ? "bad" : undefined} />
          <Stat label="Próximo pago" value={s.nextYield ? `${fdate(s.nextYield.date)} · ${money(s.nextYield.amount)}` : "—"} />
          <Stat label="Frecuencia de pago" value={frequencyLabel(inv)} tone={inv.frequency === "Por confirmar" ? "warn" : undefined} />
          <Stat label="Vencimiento" value={fdate(inv.dueDate)} tone={s.status === "Vencida" ? "bad" : undefined} />
        </div>
      </Card>

      <ScheduleReviewNotice kind="investment" id={inv.id} review={inv.scheduleReview} />
      <Tabs
        value={tab}
        onChange={(v) => setQ({ tab: v })}
        tabs={[
          { value: "registro", label: "Registro", icon: ClipboardList },
          { value: "cuotas", label: "Cuotas y vencimientos", icon: CalendarClock },
          { value: "estado", label: "Estado de cuenta", icon: FileText },
          { value: "movimientos", label: "Movimientos realizados", icon: ListChecks, count: allMovs.length },
          { value: "contratos", label: "Contratos y documentos", icon: FileSignature },
        ]}
      />
      <div className="mt-3">
        {tab === "registro" && (
          <div className="grid gap-3 lg:grid-cols-3">
            <Card className="p-3.5 lg:col-span-2">
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">Condiciones de la inversión</p>
              <DefList
                cols={2}
                items={[
                  ["Empresa", profile.shortName],
                  ["Clave", inv.key],
                  ["Inversionista", investor.name],
                  ["Tipo de inversión", inv.investmentType],
                  ["Capital inicial", money(inv.principalCents)],
                  ["Fecha de apertura", fdate(inv.startDate)],
                  ["Primer pago", fdate(inv.firstPaymentDate)],
                  ["Plazo", `${inv.term} meses`],
                  ["Vencimiento", fdate(inv.dueDate)],
                  ["Tasa de rendimiento", rateLabel(inv.rate)],
                  ["Frecuencia de pago", frequencyLabel(inv)],
                  ["Capital vigente", money(s.capital)],
                  ["Aportaciones · reinversiones · retiros", `${money(s.contributed)} · ${money(s.reinvested)} · ${money(s.withdrawn)}`],
                  ["Cambios de condiciones", inv.conditions?.length ? `${inv.conditions.length} (ver estado de cuenta)` : "Ninguno"],
                  ["Forma de pago", inv.channel === "efectivo" ? "Efectivo" : "Transferencia"],
                  ["Promotor", promoter ? `${promoter.name} (${promoter.key})` : "—"],
                  ["Rendimiento mensual vigente", money(s.monthlyYield)],
                ]}
              />
            </Card>
            <div className="space-y-3">
              <Card className="p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">Observaciones generales</p>
                <p className="mt-1 text-[12.5px]">{inv.notes}</p>
              </Card>
              <Card className="p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-warn">Observaciones operativas</p>
                <p className="mt-1 text-[12.5px]">{inv.notesOps ?? "Sin observaciones operativas."}</p>
              </Card>
              {showTax && <Notice>Perfil {profile.shortName}: retención e IVA visibles como campos opcionales. Ningún porcentaje fiscal está definido.</Notice>}
            </div>
          </div>
        )}

        {tab === "cuotas" && (
          <div className="space-y-3">
            <Notice tone="info">Rendimiento mensual = capital vigente al inicio del mes × tasa mensual (interés simple). La frecuencia sólo agrupa los meses en su fecha de pago; un mes generado no se marca vencido antes de esa fecha. Los meses migrados conservan el importe de Access.</Notice>
            <Card className="p-3">
              <p className="mb-2 text-[13px] font-semibold">Configuración de rendimientos por concepto</p>
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full min-w-[760px] text-[12px]">
                  <caption className="sr-only">Rejilla de configuración de rendimientos</caption>
                  <thead className="bg-[#f6f8f9] text-[11px] text-ink-2">
                    <tr>
                      {["Part.", "Concepto", "Importe", "No. pagos", "Frecuencia", "Fecha", "Tasa de rendimiento", ...(profile.taxFieldsEnabled ? ["IVA"] : []), ...(profile.withholdingFieldsEnabled ? ["Retención"] : []), "Cuentas asociadas"].map((h) => (
                        <th key={h} className="whitespace-nowrap px-2.5 py-1.5 text-left font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t border-line-soft">
                      <td className="px-2.5 py-1.5">1</td>
                      <td className="px-2.5 py-1.5">Rendimiento</td>
                      <td className="tnum px-2.5 py-1.5">{money(inv.principalCents)}</td>
                      <td className="tnum px-2.5 py-1.5">{(() => {
                        const st = frequencyStep(inv.frequency, inv.term, inv.frequencyMonths);
                        return st ? Math.ceil(inv.term / st) : "—";
                      })()}</td>
                      <td className="px-2.5 py-1.5">{frequencyLabel(inv)}</td>
                      <td className="px-2.5 py-1.5">{fdate(inv.firstPaymentDate)}</td>
                      <td className="px-2.5 py-1.5">{rateLabel(inv.rate)}</td>
                      {profile.taxFieldsEnabled && <td className="px-2.5 py-1.5 text-muted">Opcional · sin %</td>}
                      {profile.withholdingFieldsEnabled && <td className="px-2.5 py-1.5 text-muted">Opcional · sin %</td>}
                      <td className="px-2.5 py-1.5 text-muted">{accounts.map((a) => `${a.alias} ${a.masked}`).join(" · ")}</td>
                    </tr>
                    <tr className="border-t border-line-soft">
                      <td className="px-2.5 py-1.5">2</td>
                      <td className="px-2.5 py-1.5">Devolución de capital</td>
                      <td className="tnum px-2.5 py-1.5">{money(s.capital)}</td>
                      <td className="tnum px-2.5 py-1.5">1</td>
                      <td className="px-2.5 py-1.5">Al vencimiento</td>
                      <td className="px-2.5 py-1.5">{fdate(inv.dueDate)}</td>
                      <td className="px-2.5 py-1.5">—</td>
                      {profile.taxFieldsEnabled && <td className="px-2.5 py-1.5">—</td>}
                      {profile.withholdingFieldsEnabled && <td className="px-2.5 py-1.5">—</td>}
                      <td className="px-2.5 py-1.5 text-muted">{accounts[accounts.length - 1]?.alias ?? "—"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Card>
            <Card className="p-3">
              <InvestmentScheduleTable inv={inv} movements={state.investmentMovements} showTax={showTax} linkPay={canWrite} />
            </Card>
          </div>
        )}

        {tab === "estado" && (
          <Card className="p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold">Estado de cuenta · corte {fdate(CUTOFF)}</p>
              <LinkButton size="sm" href={`/documentos/estado-inversion--${inv.id}`} icon={Printer}>
                Vista de impresión
              </LinkButton>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-6">
              <Stat label="Aportado" value={money(s.contributed)} />
              <Stat label="Reinvertido" value={money(s.reinvested)} />
              <Stat label="Retirado" value={money(s.withdrawn)} />
              <Stat label="Capital vigente" value={money(s.capital)} tone="ok" />
              <Stat label="Rendimientos (bruto)" value={money(s.yieldsPaid)} />
              <Stat label="Retenciones" value={money(s.withholdingPaid)} />
            </div>
            <DataTable<InvestmentHistoryRow & { i: number }>
              caption="Estado de cuenta de la inversión"
              rows={history.map((h, i) => ({ ...h, i }))}
              rowKey={(r) => `${r.i}`}
              paginate={false}
              maxHeight="440px"
              rowClassName={(r) => (r.status && r.status !== "Emitido" ? "text-muted line-through" : undefined)}
              columns={[
                { key: "f", header: "Fecha", render: (r) => fdate(r.date) },
                { key: "k", header: "Movimiento", render: (r) => r.kind },
                { key: "c", header: "Concepto", render: (r) => <span className="block max-w-[360px] truncate" title={r.concept}>{r.concept}</span> },
                { key: "fo", header: "Folio", render: (r) => r.ref ?? "" },
                { key: "cap", header: "Capital ±", align: "right", render: (r) => (r.capitalDelta ? money(r.capitalDelta) : "") },
                { key: "y", header: "Rendimiento ±", align: "right", render: (r) => (r.yieldDelta ? money(r.yieldDelta) : "") },
                { key: "a", header: "Capital después", align: "right", render: (r) => <b>{money(r.capitalAfter)}</b> },
                { key: "p", header: "Rend. pendiente", align: "right", render: (r) => money(r.yieldPendingAfter) },
              ]}
            />
          </Card>
        )}

        {tab === "movimientos" && (
          <Card className="p-3">
            <DataTable<InvestmentMovement>
              caption="Movimientos de la inversión"
              rows={allMovs}
              rowKey={(m) => m.id}
              columns={[
                { key: "fo", header: "Folio", render: (m) => <span className="font-semibold">{m.folio}</span> },
                { key: "f", header: "Fecha", render: (m) => fdate(m.paidAt) },
                { key: "t", header: "Tipo", render: (m) => <Badge tone={m.type === "Aportación" ? "primary" : m.type === "Rendimiento" ? "ok" : m.type === "Reinversión" ? "info" : m.type === "Vencimiento" ? "neutral" : "warn"}>{m.type}</Badge> },
                { key: "ap", header: "Aplicación", render: (m) => <span className="text-[11.5px] text-ink-2">{m.applications?.length ? `Meses ${m.applications.map((a) => a.n).join(", ")}` : m.capitalAfterCents !== undefined ? `Capital ${money(m.capitalBeforeCents ?? 0)} → ${money(m.capitalAfterCents)}${m.offPeriod ? " (mes siguiente)" : ""}` : "—"}</span> },
                ...(showTax ? [{ key: "g", header: "Bruto", align: "right" as const, render: (m: InvestmentMovement) => (m.grossCents !== undefined ? money(m.grossCents) : "—") }, { key: "w", header: "Retención", align: "right" as const, render: (m: InvestmentMovement) => (m.withholdingCents ? money(m.withholdingCents) : "—") }] : []),
                { key: "a", header: "Importe neto", align: "right", render: (m) => money(m.amountCents) },
                { key: "m", header: "Forma", render: (m) => <ChannelBadge channel={m.method} /> },
                { key: "b", header: "Banco · referencia", render: (m) => <span className="text-ink-2">{m.bank ? `${m.bank} · ${m.reference ?? ""}` : "—"}</span> },
                { key: "st", header: "Estatus", render: (m) => <StatusBadge status={m.status} /> },
                {
                  key: "r",
                  header: <span className="sr-only">Recibo</span>,
                  render: (m) =>
                    m.amountCents > 0 && m.type !== "Aportación" && m.type !== "Reinversión" ? (
                      <span className="flex gap-2 text-[11.5px]">
                        <Link className="font-semibold text-primary hover:underline" href={`/documentos/recibo-inversion--${m.id}`}>
                          Recibo
                        </Link>
                        <Link className="text-primary hover:underline" href={`/tesoreria/movimientos?q=${m.folio}`}>
                          Tesorería
                        </Link>
                      </span>
                    ) : null,
                },
              ]}
            />
            <p className="mt-2 text-[11.5px] text-muted">La renovación de inversiones se muestra como flujo pendiente de validar; no se ejecuta en el sistema.</p>
          </Card>
        )}

        {tab === "contratos" && (
          <div className="space-y-3">
          <ContractDocs sourceType="investment" sourceId={inv.id} types={INVESTMENT_TEMPLATES} />
          <Card className="p-3">
            <p className="mb-1 text-[13px] font-semibold">Formatos operativos del sistema</p>
            <ul className="divide-y divide-line-soft">
              {docs.map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-info-bg text-info">
                    <ScrollText size={17} aria-hidden />
                  </span>
                  <p className="flex-1 text-[13px] font-semibold">{d.name}</p>
                  <LinkButton size="sm" href={`/documentos/${d.id}`}>
                    Vista previa
                  </LinkButton>
                </li>
              ))}
            </ul>
          </Card>
          </div>
        )}
      </div>

      <Modal
        open={!!modal}
        onOpenChange={(o) => !o && setModal(null)}
        title={modal === "Retiro total" ? "Retiro total de capital" : "Retiro parcial de capital"}
        description={`${inv.key} · capital disponible ${money(s.capital)}`}
        size="sm"
        footer={
          <>
            <Button onClick={() => setModal(null)}>Cancelar</Button>
            <Button variant="primary" disabled={amount <= 0 || overCap || (form.method === "transferencia" && !form.accountId)} onClick={confirm}>
              Confirmar retiro
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="Fecha" htmlFor="w-d">
            <Input id="w-d" type="date" max={CUTOFF} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value || CUTOFF })} />
          </Field>
          <Field label="Importe" htmlFor="w-a" error={overCap ? `No puede exceder el capital disponible (${money(s.capital)}).` : undefined}>
            <Input id="w-a" inputMode="decimal" className="tnum text-right" disabled={modal === "Retiro total"} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, "") })} />
          </Field>
          <Field label="Forma de pago">
            <Segmented size="sm" label="Forma de pago" value={form.method} onChange={(v) => setForm({ ...form, method: v })} options={[...(cashModeOf(profile) !== "ninguno" ? [{ value: "efectivo" as const, label: "Efectivo" }] : []), { value: "transferencia" as const, label: "Transferencia" }]} />
          </Field>
          {form.method === "transferencia" && (
            <>
              <Field label="Cuenta de salida" htmlFor="w-acc">
                <Select id="w-acc" value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.alias} {a.masked}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Referencia" htmlFor="w-r">
                <Input id="w-r" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
              </Field>
            </>
          )}
          {error && <Notice tone="bad">{error}</Notice>}
          <Notice tone="warn">Simulación: no se realiza ninguna transferencia. Las reglas de retiro (penalizaciones, preaviso) están pendientes.</Notice>
        </div>
      </Modal>
      <InvestmentAdminModal inv={inv} open={editAdmin} onClose={() => setEditAdmin(false)} />
      <InvestmentTermsModal inv={inv} open={editTerms} onClose={() => setEditTerms(false)} />
      {manage && <InvestmentManageModal inv={inv} kind={manage} open={manageOpen} onClose={() => setManageOpen(false)} canAuthorize={can("Inversiones", "autorizar")} />}
    </div>
  );
}
