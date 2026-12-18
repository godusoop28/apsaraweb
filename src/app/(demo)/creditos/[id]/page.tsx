"use client";

import { ScheduleReviewNotice } from "@/features/credits/schedule-review";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarClock, ChevronLeft, ChevronRight, ClipboardList, FileSignature, FileText, History, Layers, ListChecks, MessageSquareText, Pencil, Printer, Repeat, ScrollText, ShieldCheck, UserCheck, Users, Wallet, Files, ReceiptText } from "lucide-react";
import { CompanyBadge, NotInCompany } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { Modal } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, EmptyState, LinkButton, Notice, StatusBadge, Tabs } from "@/components/ui";
import { CuotasPanel } from "@/features/credits/cuotas-panel";
import { ChronoStatement } from "@/features/credits/chrono-statement";
import { ContractDocs } from "@/features/documents/contract-docs";
import { ExpensesPanel } from "@/features/expenses/expenses-panel";
import { CREDIT_TEMPLATES } from "@/lib/templates";
import { CUTOFF, diffDays, fdate, initials, money, rateLabel } from "@/lib/format";
import { MODE_LABEL } from "@/lib/schedule";
import { collectionBreakdown, collectionTotal, isVoid, summarizeCredit } from "@/lib/selectors";
import { accessAforo, accessPosition } from "@/lib/finance";
import { useDemo } from "@/lib/store";
import { usePerm } from "@/lib/use-perm";
import { CreditAdminModal, CreditTermsModal } from "@/features/credits/credit-edit";
import { useQueryState } from "@/lib/use-query-state";
import type { Collection } from "@/lib/types";

type Tab = "registro" | "cuotas" | "estado-cuenta" | "movimientos" | "gastos" | "contratos";

function Section({ title, icon: Icon, children, className, aside }: { title: string; icon: typeof Layers; children: React.ReactNode; className?: string; aside?: React.ReactNode }) {
  return (
    <Card className={`p-3.5 ${className ?? ""}`}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon size={15} className="text-primary" aria-hidden />
          <h3 className="text-[12.5px] font-semibold uppercase tracking-[0.05em] text-ink-2">{title}</h3>
        </div>
        {aside}
      </div>
      {children}
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "bad" | "warn" | "ok" }) {
  return (
    <div className={`min-w-0 rounded-lg px-2.5 py-1.5 ${tone === "bad" ? "bg-bad-bg" : tone === "warn" ? "bg-warn-bg" : tone === "ok" ? "bg-ok-bg" : "bg-canvas"}`}>
      <p className={`truncate text-[10.5px] font-semibold uppercase tracking-[0.04em] ${tone === "bad" ? "text-bad" : tone === "warn" ? "text-warn" : tone === "ok" ? "text-ok" : "text-muted"}`}>{label}</p>
      <p className="tnum truncate text-[14px] font-semibold text-ink">{value}</p>
    </div>
  );
}

export default function CreditDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state, canWrite, companyOf } = useDemo();
  const [q, setQ] = useQueryState({ tab: "registro" });
  const [modal, setModal] = useState<"renovacion" | "docs" | null>(null);
  const [editCredit, setEditCredit] = useState(false);
  const [editTerms, setEditTerms] = useState(false);
  const can = usePerm();
  const [navList, setNavList] = useState<string[] | null>(null);
  const tab = q.tab as Tab;

  const credit = state.credits.find((c) => c.id === id);
  const sum = useMemo(() => (credit ? summarizeCredit(credit, state.installments) : null), [credit, state.installments]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("apsara-nav-creditos");
      if (raw) setNavList(JSON.parse(raw) as string[]);
    } catch {}
  }, []);

  if (!credit || !sum) return <NotInCompany kind="credits" id={id} backHref="/creditos" backLabel="Volver a cartera" />;

  const profile = companyOf(credit.companyId);
  const client = state.clients.find((c) => c.id === credit.clientId)!;
  const related = state.guarantors.filter((g) => g.creditId === credit.id);
  const guarantees = state.guarantees.filter((g) => g.creditId === credit.id);
  const gValue = guarantees.filter((g) => g.status !== "Liberada").reduce((x, g) => x + g.valueCents, 0);
  const promoters = state.promoters.filter((p) => credit.promoterIds.includes(p.id));
  const collections = state.collections.filter((c) => c.creditId === credit.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt) || b.folio.localeCompare(a.folio));

  // Anterior / siguiente: respeta empresa y, si existe, la lista filtrada de la cartera
  const scopedIds = state.credits.map((c) => c.id);
  const list = navList && navList.includes(credit.id) ? navList.filter((x) => scopedIds.includes(x)) : scopedIds;
  const idx = list.indexOf(credit.id);
  const prev = state.credits.find((c) => c.id === list[idx - 1]);
  const next = state.credits.find((c) => c.id === list[idx + 1]);

  const docs = [
    { id: `solicitud--${credit.id}`, name: "Solicitud de crédito", date: credit.startDate, status: "Generado" },
    { id: `contrato-credito--${credit.id}`, name: "Contrato de crédito (plantilla visual)", date: credit.startDate, status: "Generado" },
    { id: `pagare--${credit.id}`, name: "Pagaré (plantilla visual)", date: credit.startDate, status: "Generado" },
    { id: `estado-credito--${credit.id}`, name: "Estado de cuenta", date: CUTOFF, status: "Generado" },
    { id: `expediente--${credit.id}`, name: "Carátula del expediente documental", date: CUTOFF, status: "Generado" },
  ];

  const tabs: { value: Tab; label: React.ReactNode; icon: typeof Layers; count?: number }[] = [
    { value: "registro", label: <span>Registro</span>, icon: ClipboardList },
    { value: "cuotas", label: <span title="Cuotas y vencimientos">Cuotas y venc.</span>, icon: CalendarClock },
    { value: "estado-cuenta", label: <span>Estado de cuenta</span>, icon: FileText },
    { value: "movimientos", label: <span title="Movimientos realizados">Mvtos realizados</span>, icon: ListChecks, count: collections.length },
    { value: "gastos", label: <span>Gastos</span>, icon: ReceiptText },
    { value: "contratos", label: <span>Contratos</span>, icon: FileSignature },
  ];
  const liquid = accessPosition(sum).pagoLiquid;
  const aforo = accessAforo(gValue, liquid);

  return (
    <div className="anim-fade">
      {/* Encabezado permanente */}
      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <button type="button" onClick={() => router.back()} aria-label="Volver" className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
              <ArrowLeft size={16} />
            </button>
            <div className="flex h-12 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-line bg-canvas text-[14px] font-semibold text-primary" title="Fotografía de ejemplo (no se almacenan imágenes reales)">
              {initials(client.name)}
            </div>
            <div className="min-w-0">
              <Link href={`/clientes/${client.id}`} className="block truncate font-serif text-[22px] font-semibold leading-tight text-ink hover:text-primary">
                {client.name}
              </Link>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="rounded-md border border-line bg-white px-2 py-px text-[12.5px] font-semibold text-ink">{credit.key}</span>
                <button
                  type="button"
                  aria-label="Modificar la clave del crédito"
                  title={canWrite ? "Modificar la clave (Express)" : "Selecciona APSARA o ASHIR (no la vista consolidada) para modificar la clave"}
                  disabled={!canWrite || !can("Créditos", "editar")}
                  onClick={() => setEditCredit(true)}
                  className="rounded p-0.5 text-muted hover:bg-canvas hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Pencil size={13} />
                </button>
                <CompanyBadge id={credit.companyId} />
                <StatusBadge status={sum.status} />
                <ChannelBadge channel={credit.channel} />
                <Badge tone="neutral">{MODE_LABEL[credit.mode]}</Badge>
                <span className="text-[11.5px] text-muted" title="Identificador heredado ilustrativo; no es único entre empresas">Legado {credit.legacyId ?? "—"}</span>
                {credit.renewal && <Badge tone="warn">Renovación</Badge>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {prev ? (
              <Link href={`/creditos/${prev.id}?tab=${tab}`} aria-label={`Anterior: ${prev.key}`} title={`Anterior: ${prev.key}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
                <ChevronLeft size={16} />
              </Link>
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted/40" aria-hidden>
                <ChevronLeft size={16} />
              </span>
            )}
            <span className="px-1 text-[12px] text-muted" title={navList && navList.includes(credit.id) ? "Según los filtros activos de la cartera" : `Créditos de ${profile.shortName}`}>
              {idx + 1} de {list.length}
            </span>
            {next ? (
              <Link href={`/creditos/${next.id}?tab=${tab}`} aria-label={`Siguiente: ${next.key}`} title={`Siguiente: ${next.key}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
                <ChevronRight size={16} />
              </Link>
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-muted/40" aria-hidden>
                <ChevronRight size={16} />
              </span>
            )}
          </div>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-7">
          <Stat label="Monto original" value={money(credit.principalCents)} />
          <Stat label="Saldo de capital" value={money(sum.capitalBalance)} />
          <Stat label="Saldo vencido" value={money(sum.overdue)} tone={sum.overdue ? "bad" : undefined} />
          <Stat label="Intereses pendientes" value={money(sum.interestPending)} />
          <Stat label="Moratorios" value={money(sum.lateFee)} tone={sum.lateFee ? "warn" : undefined} />
          <Stat label="Próximo vencimiento" value={sum.nextDue ? `${fdate(sum.nextDue.date)}` : "—"} tone={sum.nextDue ? "ok" : undefined} />
          <Stat label="Importe próximo" value={sum.nextDue ? money(sum.nextDue.amount) : "—"} />
        </div>
        {/* Barra de acciones */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-line-soft pt-2.5">
          <Button size="sm" icon={Pencil} disabled={!canWrite || !can("Créditos", "editar")} onClick={() => setEditCredit(true)}>
            Editar
          </Button>
          {can("Créditos", "autorizar") && !credit.closedStatus && (
            <Button size="sm" icon={Pencil} disabled={!canWrite} onClick={() => setEditTerms(true)}>
              Condiciones financieras
            </Button>
          )}
          
          {sum.status !== "Liquidado" && canWrite && (
            <LinkButton size="sm" href={`/cobranza/nuevo?credito=${credit.id}`} variant="primary" icon={Wallet}>
              Registrar cobro
            </LinkButton>
          )}
          <Button size="sm" icon={FileText} onClick={() => setQ({ tab: "estado-cuenta" })}>
            Ver estado de cuenta
          </Button>
          <LinkButton size="sm" href={`/documentos/estado-credito--${credit.id}`} icon={Printer}>
            Imprimir
          </LinkButton>
          <Button size="sm" icon={Files} onClick={() => setModal("docs")}>
            Generar documentos
          </Button>
          <Button size="sm" icon={Repeat} onClick={() => setModal("renovacion")}>
            Consultar renovación
          </Button>
        </div>
      </Card>

      <ScheduleReviewNotice kind="credit" id={credit.id} review={credit.scheduleReview} />
      <Tabs value={tab} onChange={(v) => setQ({ tab: v })} tabs={tabs} />
      <div className="mt-3">
        {tab === "registro" && (
          <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            <Section title="Condiciones del crédito" icon={Layers} className="2xl:row-span-2">
              <DefList
                items={[
                  ["Tipo de crédito", credit.creditType],
                  ["Clave del plan", <span key="p" title="Equivalencia con modalidad de cálculo pendiente">{credit.planCode}</span>],
                  ["Modalidad", MODE_LABEL[credit.mode]],
                  ["Monto", money(credit.principalCents)],
                  ["Plazo", `${credit.term} meses`],
                  ["Fecha inicial", fdate(credit.startDate)],
                  ["Primer vencimiento", fdate(credit.firstDueDate)],
                  ["Vencimiento final", fdate(credit.dueDate)],
                  ["Fecha programada de pago", credit.paymentDay ? `Día ${credit.paymentDay} de cada mes` : "—"],
                  ["Tasa ordinaria", rateLabel(credit.rate)],
                  ["Tasa moratoria", rateLabel(credit.lateRate)],
                  [credit.mode === "pago_fijo" ? "Pago fijo" : "Interés mensual", money(sum.monthlyPayment)],
                  ["Forma de pago habitual", credit.channel === "efectivo" ? "Efectivo" : "Transferencia"],
                ]}
              />
              {credit.fixedConditions && (
                <div className="mt-2.5 rounded-lg bg-canvas px-3 py-2 text-[12.5px]">
                  <p className="font-semibold text-ink-2">Condiciones particulares de pagos fijos</p>
                  <p className="mt-0.5 text-ink">{credit.fixedConditions}</p>
                </div>
              )}
              {profile.taxFieldsEnabled && <Notice className="mt-2.5">Perfil {profile.shortName}: campos fiscales del crédito visibles como opcionales; sin porcentaje definido.</Notice>}
            </Section>

            <Section title="Personas relacionadas" icon={UserCheck}>
              {related.length === 0 ? (
                <EmptyState icon={UserCheck} title="Sin personas relacionadas" description="Este crédito no tiene aval ni otros relacionados en el sistema." />
              ) : (
                <ul className="space-y-2">
                  {related.map((g) => (
                    <li key={g.id} className="rounded-lg border border-line px-3 py-2 text-[12.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">{g.name}</span>
                        <Badge tone={g.relation === "Aval" ? "primary" : g.mappingPending ? "warn" : "info"}>{g.relation}</Badge>
                      </div>
                      <p className="mt-0.5 text-muted">
                        RFC {g.rfc} · {g.contact.mobile} · {g.address.municipality}, {g.address.state}
                      </p>
                      {g.mappingPending && <p className="mt-0.5 text-[11.5px] text-warn">Equivalencia con campos secundarios de Access pendiente de clasificar.</p>}
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="Garantías y aforo" icon={ShieldCheck} aside={<Link href={`/garantias?credito=${credit.id}`} className="text-[12px] font-semibold text-primary hover:underline">Ver garantías</Link>}>
              <div className="overflow-hidden rounded-lg border border-line">
                <table className="w-full text-[12px]">
                  <caption className="sr-only">Garantías del crédito</caption>
                  <thead className="bg-[#f6f8f9] text-ink-2">
                    <tr>
                      <th scope="col" className="px-2.5 py-1.5 text-left font-semibold">Tipo</th>
                      <th scope="col" className="px-2.5 py-1.5 text-left font-semibold">Descripción</th>
                      <th scope="col" className="px-2.5 py-1.5 text-right font-semibold">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guarantees.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-2.5 py-3 text-center text-muted">
                          Sin garantías
                        </td>
                      </tr>
                    )}
                    {guarantees.map((g) => (
                      <tr key={g.id} className="border-t border-line-soft">
                        <td className="px-2.5 py-1.5">{g.type}</td>
                        <td className="px-2.5 py-1.5">
                          <span className="block max-w-[180px] truncate">{g.description}</span>
                          <span className="text-[11px] text-muted">
                            {g.key} · {g.status}
                          </span>
                        </td>
                        <td className="tnum px-2.5 py-1.5 text-right">{money(g.valueCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <DefList
                className="mt-2"
                items={[
                  ["Valor de garantías vigentes", money(gValue)],
                  ["Monto del préstamo", money(credit.principalCents)],
                  ["Pago de liquidación (Access)", money(liquid)],
                  ["Aforo", aforo !== null ? `${aforo.toFixed(2)}×` : "—"],
                ]}
              />
              <p className="mt-1.5 text-[11px] text-warn">Aforo como en la consulta ConCliente1 de Access: valor de garantías ÷ pago de liquidación (saldo de capital + intereses vencidos + moratorios).</p>
            </Section>

            <Section title="Promotores" icon={Users}>
              <ul className="space-y-1.5">
                {promoters.length === 0 && <li className="text-[12.5px] text-muted">Sin promotor asignado.</li>}
                {promoters.map((p) => (
                  <li key={p.id} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-1.5 text-[12.5px]">
                    <span className="font-medium text-ink">{p.name}</span>
                    <span className="text-muted">
                      {p.key} · {p.commissionPct.toFixed(2)}% informativo
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11.5px] text-muted">La comisión se muestra sólo como dato informativo; el cálculo automatizado de comisiones es una mejora futura fuera del alcance.</p>
            </Section>

            <Section title="Observaciones" icon={MessageSquareText}>
              <div className="space-y-2">
                <div className="rounded-lg border border-line bg-white px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-muted">Generales</p>
                  <p className="mt-0.5 text-[12.5px] text-ink">{credit.notesGeneral.text}</p>
                  <p className="text-[11px] text-muted">
                    {credit.notesGeneral.author} · {fdate(credit.notesGeneral.date)}
                  </p>
                </div>
                <div className="rounded-lg border border-[#f0dfb4] bg-[#fffbf0] px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-warn">Cobranza</p>
                  <p className="mt-0.5 text-[12.5px] text-ink">{credit.notesCollection.text}</p>
                  <p className="text-[11px] text-muted">
                    {credit.notesCollection.author} · {fdate(credit.notesCollection.date)}
                  </p>
                </div>
              </div>
            </Section>

            <Section title="Renovación" icon={History} className="lg:col-span-2 2xl:col-span-2">
              {credit.renewal ? (
                <>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    <Stat label="Fecha de renovación" value={fdate(credit.renewal.date)} />
                    <Stat label="Importe renovado" value={money(credit.renewal.amountCents)} />
                    <Stat label="Nuevo vencimiento" value={fdate(credit.renewal.newDueDate)} />
                    <Stat label="Tasa renovada" value={rateLabel(credit.renewal.rate)} />
                    <Stat label="Moratoria renovada" value={rateLabel(credit.renewal.lateRate)} />
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-line px-3 py-2 text-[12.5px]">
                      <p className="text-[11px] font-semibold uppercase text-muted">Condiciones anteriores</p>
                      <p>{credit.renewal.previous}</p>
                    </div>
                    <div className="rounded-lg border border-primary/30 bg-primary-soft px-3 py-2 text-[12.5px]">
                      <p className="text-[11px] font-semibold uppercase text-primary">Condiciones nuevas</p>
                      <p>{credit.renewal.next}</p>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-[12.5px] text-muted">Este expediente no tiene renovación registrada. Usa “Consultar renovación” para ver una simulación.</p>
              )}
              <Notice tone="warn" className="mt-2">
                Simulación visual: sus efectos financieros reales (saldos, intereses, historial) están pendientes de definir. No se sobrescribe el historial ni se modifican saldos.
              </Notice>
            </Section>
          </div>
        )}

        {tab === "cuotas" && <CuotasPanel credit={credit} rows={sum.rows} />}

        {tab === "estado-cuenta" && <ChronoStatement credit={credit} />}

        {tab === "gastos" && <ExpensesPanel clientId={credit.clientId} creditId={credit.id} />}

        {tab === "movimientos" && (
          <Card className="p-3">
            <DataTable<Collection>
              caption="Movimientos realizados"
              rows={collections}
              rowKey={(c) => c.id}
              onRowClick={(c) => router.push(`/cobranza/${c.id}`)}
              empty={<EmptyState title="Sin movimientos" description="Aún no hay cobros registrados para este crédito." />}
              columns={[
                { key: "folio", header: "Folio", sort: (c) => c.folio, render: (c) => <span className="font-semibold text-primary">{c.folio}</span> },
                { key: "reg", header: "Registro", sort: (c) => c.recordedAt, render: (c) => fdate(c.recordedAt) },
                { key: "pago", header: "Fecha efectiva", sort: (c) => c.paidAt, render: (c) => fdate(c.paidAt) },
                { key: "tipo", header: "Tipo", render: (c) => c.movementType },
                { key: "cap", header: "Capital", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).capital) },
                { key: "int", header: "Interés", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).interes) },
                { key: "mor", header: "Moratorio", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).moratorio) },
                { key: "otr", header: "Otros", title: "GPS, seguros, gastos y otros conceptos", align: "right", render: (c) => money(collectionBreakdown(c, state.installments).otros) },
                ...(profile.taxFieldsEnabled ? [{ key: "iva", header: "IVA", align: "right" as const, render: (c: Collection) => money(collectionBreakdown(c, state.installments).iva) }] : []),
                { key: "tot", header: "Total", align: "right", sort: (c) => collectionTotal(c), render: (c) => <span className={isVoid(c.status) ? "text-muted line-through" : "font-semibold"}>{money(collectionTotal(c))}</span> },
                { key: "met", header: "Forma de pago", render: (c) => <ChannelBadge channel={c.method} /> },
                { key: "ref", header: "Referencia", render: (c) => c.reference ?? "—" },
                { key: "st", header: "Estatus", render: (c) => <StatusBadge status={c.status} /> },
              ]}
            />
          </Card>
        )}

        {tab === "contratos" && (
          <div className="space-y-3">
          <ContractDocs sourceType="credit" sourceId={credit.id} types={CREDIT_TEMPLATES} />
          <Card className="p-3">
            <p className="mb-1 text-[13px] font-semibold">Formatos operativos del sistema</p>
            <ul className="divide-y divide-line-soft">
              {docs.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-info-bg text-info">
                    <ScrollText size={17} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-ink">{d.name}</p>
                    <p className="text-[11.5px] text-muted">{fdate(d.date)} · v1.0</p>
                  </div>
                  <StatusBadge status={d.status} />
                  <LinkButton size="sm" href={`/documentos/${d.id}`}>
                    Vista previa
                  </LinkButton>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11.5px] text-muted">Plantillas visuales sin texto jurídico definitivo. La redacción final usará los documentos que el cliente autorice.</p>
          </Card>
          </div>
        )}
      </div>

      <Modal open={modal === "renovacion"} onOpenChange={(o) => !o && setModal(null)} title="Consultar renovación" description={`${credit.key} · ${client.name}`} size="md" footer={<Button onClick={() => setModal(null)}>Cerrar</Button>}>
        <div className="space-y-3 text-[13px]">
          <DefList
            items={[
              ["Saldo de capital actual", money(sum.capitalBalance)],
              ["Intereses vencidos", money(sum.interestOverdue)],
              ["Moratorios", money(sum.lateFee)],
              ["Vencimiento actual", fdate(credit.dueDate)],
              ["Días a vencimiento", String(Math.max(0, diffDays(credit.dueDate, CUTOFF)))],
              ["Renovación registrada", credit.renewal ? `${fdate(credit.renewal.date)} · ${money(credit.renewal.amountCents)}` : "No"],
            ]}
          />
          <Notice tone="warn">Consulta ilustrativa. Cómo se trasladan saldos, intereses y moratorios a la renovación es una regla pendiente de validar con el cliente.</Notice>
        </div>
      </Modal>

      <Modal open={modal === "docs"} onOpenChange={(o) => !o && setModal(null)} title="Generar documentos" description="Vista previa de plantillas" size="sm" footer={<Button onClick={() => setModal(null)}>Cerrar</Button>}>
        <ul className="space-y-1.5">
          {docs.map((d) => (
            <li key={d.id}>
              <Link href={`/documentos/${d.id}`} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-[13px] hover:bg-canvas">
                {d.name} <ChevronRight size={14} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </Modal>
      <CreditAdminModal credit={credit} open={editCredit} onClose={() => setEditCredit(false)} />
      <CreditTermsModal credit={credit} open={editTerms} onClose={() => setEditTerms(false)} />
    </div>
  );
}
