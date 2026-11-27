"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, Camera, BellRing, Percent, RefreshCw, CalendarClock, ChevronLeft, ChevronRight, ClipboardList, FileSignature, FileText, Layers, ListChecks, MessageSquareText, Pencil, Printer, Receipt, ScrollText, ShieldCheck, User, UserCheck, Users, Wallet } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, EmptyState, LinkButton, Money, Notice, StatusBadge, Tabs } from "@/components/ui";
import { CuotasPanel } from "@/features/credits/cuotas-panel";
import { CreditStatementTable } from "@/features/credits/statement";
import { CUTOFF, CUTOFF_LABEL, diffDays, fdate, initials, money, rateLabel } from "@/lib/format";
import { MODE_LABEL } from "@/lib/schedule";
import { collectionToBalance, collectionToLate, collectionTotal, summarizeCredit } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";
import type { Collection } from "@/lib/types";

type Tab = "registro" | "cuotas" | "estado-cuenta" | "movimientos" | "contratos";

function age(birth?: string) {
  if (!birth) return "—";
  const [y, m, d] = birth.split("-").map(Number);
  const [cy, cm, cd] = CUTOFF.split("-").map(Number);
  return String(cy - y - (cm < m || (cm === m && cd < d) ? 1 : 0));
}

function Panel({ title, icon: Icon, children, className }: { title: string; icon: typeof User; children: React.ReactNode; className?: string }) {
  return (
    <Card className={`p-4 ${className ?? ""}`}>
      <div className="mb-3 flex items-center gap-2">
        <Icon size={16} className="text-primary" aria-hidden />
        <h3 className="text-[14px] font-semibold uppercase tracking-[0.04em] text-ink-2">{title}</h3>
      </div>
      {children}
    </Card>
  );
}

export default function CreditDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { state } = useDemo();
  const [q, setQ] = useQueryState({ tab: "registro" });
  const [modal, setModal] = useState<"recordatorio" | "ajuste" | null>(null);
  const tab = q.tab as Tab;

  const credit = state.credits.find((c) => c.id === id);
  const sum = useMemo(() => (credit ? summarizeCredit(credit, state.installments) : null), [credit, state.installments]);

  if (!credit || !sum) {
    return (
      <Card className="mt-8">
        <EmptyState
          icon={AlertTriangle}
          title="Crédito no encontrado"
          description="El expediente solicitado no existe en los datos de demostración o fue restablecido."
          action={
            <LinkButton href="/creditos" variant="primary">
              Volver a cartera
            </LinkButton>
          }
        />
      </Card>
    );
  }

  const client = state.clients.find((c) => c.id === credit.clientId)!;
  const guarantor = state.guarantors.find((g) => g.creditId === credit.id);
  const guarantees = state.guarantees.filter((g) => g.creditId === credit.id);
  const gValue = guarantees.reduce((x, g) => x + g.valueCents, 0);
  const promoters = state.promoters.filter((p) => credit.promoterIds.includes(p.id));
  const collections = state.collections.filter((c) => c.creditId === credit.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const idx = state.credits.findIndex((c) => c.id === credit.id);
  const prev = state.credits[idx - 1];
  const next = state.credits[idx + 1];

  const docs = [
    { id: `solicitud--${credit.id}`, name: "Solicitud de crédito", date: credit.startDate, version: "v1.0", status: "Generado (demo)" },
    { id: `pagare--${credit.id}`, name: "Pagaré", date: credit.startDate, version: "v1.0", status: "Generado (demo)" },
    { id: `estado-credito--${credit.id}`, name: "Estado de cuenta", date: CUTOFF, version: "v1.0", status: "Generado (demo)" },
    ...(guarantees.length ? [{ id: `pagare--${credit.id}`, name: "Anexo de garantías (plantilla por definir)", date: credit.startDate, version: "borrador", status: "Borrador" }] : []),
  ];

  const contactRows = (c: typeof client.contact) => [
    ["Tel. casa", c.home || "—"],
    ["Tel. trabajo", c.work || "—"],
    ["Celular", c.mobile || "—"],
    ["WhatsApp", c.whatsapp || "—"],
    ["Correo", c.email],
  ] as [string, string][];

  return (
    <div className="anim-fade">
      {/* Encabezado */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => router.back()} aria-label="Volver" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
              <ArrowLeft size={17} />
            </button>
            <h1 className="font-serif text-[30px] font-semibold leading-tight text-ink">Expediente de crédito</h1>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-12">
            <span className="rounded-lg border border-line bg-white px-2.5 py-0.5 text-[14px] font-semibold text-ink">{credit.key}</span>
            <StatusBadge status={sum.status} />
            <ChannelBadge channel={credit.channel} />
            <Badge tone="neutral">{MODE_LABEL[credit.mode]}</Badge>
            {credit.demo && <Badge tone="warn">Plantilla demo</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {prev ? (
              <Link href={`/creditos/${prev.id}?tab=${tab}`} aria-label={`Anterior: ${prev.key}`} title={`Anterior: ${prev.key}`} className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
                <ChevronLeft size={17} />
              </Link>
            ) : null}
            <span className="px-1 text-[12.5px] text-muted">
              {idx + 1} de {state.credits.length}
            </span>
            {next ? (
              <Link href={`/creditos/${next.id}?tab=${tab}`} aria-label={`Siguiente: ${next.key}`} title={`Siguiente: ${next.key}`} className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
                <ChevronRight size={17} />
              </Link>
            ) : null}
          </div>
          <Button icon={RefreshCw} onClick={() => toast({ title: "Expediente actualizado", body: "Saldos recalculados con los datos de la demostración.", tone: "info" })}>
            Actualizar
          </Button>
          <Button icon={BellRing} onClick={() => setModal("recordatorio")}>
            Recordatorio
          </Button>
          <Button icon={Percent} onClick={() => setModal("ajuste")}>
            Ajuste de intereses
          </Button>
          <Button icon={Pencil} onClick={() => toast({ title: "Vista de demostración", body: "La edición de expedientes se habilitará en el sistema definitivo.", tone: "info" })}>
            Editar (demo)
          </Button>
          <Button icon={FileText} onClick={() => setQ({ tab: "estado-cuenta" })}>
            Estado de cuenta
          </Button>
          {sum.status !== "Liquidado" && (
            <LinkButton href={`/cobranza/nuevo?credito=${credit.id}`} variant="primary" icon={Wallet}>
              Registrar cobro
            </LinkButton>
          )}
        </div>
      </div>

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0 space-y-4">
          {/* Bloque superior persistente */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-[72px] w-[62px] shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-canvas text-muted" title="Foto del cliente (opcional, como en el sistema actual)">
                  <span className="text-[15px] font-semibold text-primary">{initials(client.name)}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-wide"><Camera size={11} aria-hidden /> Foto</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">Cliente</p>
                  <Link href={`/clientes/${client.id}`} className="block truncate text-[16px] font-semibold text-ink hover:text-primary hover:underline">
                    {client.name}
                  </Link>
                  <p className="text-[12.5px] text-ink-2">
                    {client.key} · {client.personType} · {credit.creditType}
                  </p>
                </div>
              </div>
              <DefList
                cols={2}
                className="mt-3"
                items={[
                  ["Sexo", client.sex ?? "No aplica"],
                  ["Fecha nac.", client.birthDate ? fdate(client.birthDate) : "—"],
                  ["Edad (ejemplo)", age(client.birthDate)],
                  ["Lugar de nac.", client.birthPlace ?? "—"],
                  ["CURP", client.curp],
                  ["RFC", client.rfc],
                ]}
              />
            </Card>
            <Card className="p-4">
              <p className="mb-2 flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-muted">
                <Layers size={14} className="text-primary" aria-hidden /> Crédito
              </p>
              <DefList
                cols={2}
                items={[
                  ["Fecha", fdate(credit.startDate)],
                  ["Plan de crédito", credit.planCode],
                  ["Monto", money(credit.principalCents)],
                  ["Plazo", `${credit.term} meses`],
                  ["Tasa de interés", rateLabel(credit.rate)],
                  ["Int. moratorio", rateLabel(credit.lateRate)],
                  [credit.mode === "pago_fijo" ? "Pago fijo" : "Interés mensual", money(sum.monthlyPayment)],
                  ["Comisión % (informativa)", credit.commissionPct ? `${credit.commissionPct.toFixed(2)}%` : "—"],
                ]}
              />
            </Card>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-line bg-white px-4 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
                <MessageSquareText size={14} aria-hidden /> Observaciones en general
              </p>
              <p className="mt-1.5 text-[13px] text-ink">{credit.notesGeneral.text}</p>
              <p className="mt-1 text-[11.5px] text-muted">
                {credit.notesGeneral.author} · {fdate(credit.notesGeneral.date)}
              </p>
            </div>
            <div className="rounded-xl border border-[#f0dfb4] bg-[#fffbf0] px-4 py-3">
              <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.05em] text-warn">
                <MessageSquareText size={14} aria-hidden /> Observaciones para cobranza
              </p>
              <p className="mt-1.5 text-[13px] text-ink">{credit.notesCollection.text}</p>
              <p className="mt-1 text-[11.5px] text-muted">
                {credit.notesCollection.author} · {fdate(credit.notesCollection.date)}
              </p>
            </div>
          </div>

          <Tabs
            value={tab}
            onChange={(v) => setQ({ tab: v })}
            tabs={[
              { value: "registro", label: "Registro", icon: ClipboardList },
              { value: "cuotas", label: "Cuotas y vencimientos", icon: CalendarClock },
              { value: "estado-cuenta", label: "Estado de cuenta", icon: FileText },
              { value: "movimientos", label: "Movimientos realizados", icon: ListChecks, count: collections.length },
              { value: "contratos", label: "Contratos", icon: FileSignature },
            ]}
          />

          {tab === "registro" && (
            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-4">
              <Panel title="Cliente" icon={User}>
                <DefList
                  items={[
                    ["Nombre", client.name],
                    ["RFC", client.rfc],
                    ["CURP", client.curp],
                    ["Dirección", client.address.street],
                    ["Colonia", client.address.colony],
                    ["Municipio", client.address.municipality],
                    ["Estado", client.address.state],
                    ["CP", client.address.zip],
                    ...contactRows(client.contact),
                  ]}
                />
              </Panel>
              <Panel title="Aval" icon={UserCheck}>
                {guarantor ? (
                  <DefList
                    items={[
                      ["Nombre", guarantor.name],
                      ["RFC", guarantor.rfc],
                      ["CURP", guarantor.curp],
                      ["Dirección", guarantor.address.street],
                      ["Colonia", guarantor.address.colony],
                      ["Municipio", guarantor.address.municipality],
                      ["Estado", guarantor.address.state],
                      ["CP", guarantor.address.zip],
                      ...contactRows(guarantor.contact),
                    ]}
                  />
                ) : (
                  <EmptyState icon={UserCheck} title="Sin aval registrado" description="Este crédito no tiene aval en los datos de demostración." />
                )}
              </Panel>
              <Panel title="Garantías" icon={ShieldCheck}>
                <DefList
                  items={[
                    ["Préstamo (saldo total)", money(sum.pendingTotal)],
                    ["Valor garantía", money(gValue)],
                    ["Aforo (valor ÷ préstamo)", sum.pendingTotal && gValue ? `${(gValue / sum.pendingTotal).toFixed(2)}×` : "—"],
                    ["Riesgo (dato demo)", guarantees[0]?.risk ?? "—"],
                  ]}
                />
                <div className="mt-3 overflow-hidden rounded-lg border border-line">
                  <table className="w-full text-[12px]">
                    <caption className="sr-only">Garantías del crédito</caption>
                    <thead className="bg-[#f6f8f9] text-ink-2">
                      <tr>
                        <th scope="col" className="px-2.5 py-2 text-left font-semibold">Tipo</th>
                        <th scope="col" className="px-2.5 py-2 text-left font-semibold">Descripción</th>
                        <th scope="col" className="px-2.5 py-2 text-right font-semibold">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {guarantees.length === 0 && (
                        <tr>
                          <td colSpan={3} className="px-2.5 py-3 text-center text-muted">Sin garantías</td>
                        </tr>
                      )}
                      {guarantees.map((g) => (
                        <tr key={g.id} className="border-t border-line-soft">
                          <td className="px-2.5 py-2">{g.type}</td>
                          <td className="px-2.5 py-2">
                            <span className="block max-w-[150px] truncate">{g.description}</span>
                            <span className="text-[11px] text-muted">Doc. {g.documentRef}</span>
                          </td>
                          <td className="tnum px-2.5 py-2 text-right">{money(g.valueCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-[11.5px] text-muted">Aforo: valor de la garantía contra el préstamo, como en el sistema actual.</p>
              </Panel>
              <Panel title="Promotores" icon={Users}>
                <DefList
                  items={[
                    [credit.mode === "pago_fijo" ? "Pago fijo" : "Interés mensual", money(sum.monthlyPayment)],
                    ["Tasa de interés", rateLabel(credit.rate)],
                    ["Comisión % (informativa)", credit.commissionPct ? `${credit.commissionPct.toFixed(2)}%` : "—"],
                    ["Monto", money(credit.principalCents)],
                  ]}
                />
                <ul className="mt-3 space-y-1.5">
                  {promoters.length === 0 && <li className="text-[12.5px] text-muted">Sin promotor asignado.</li>}
                  {promoters.map((p) => (
                    <li key={p.id} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-[12.5px]">
                      <span className="font-medium text-ink">{p.name}</span>
                      <span className="text-muted">{p.key}</span>
                    </li>
                  ))}
                </ul>
                <Notice className="mt-3" tone="warn">
                  El módulo de comisiones está pendiente de definición. Dato visual de referencia.
                </Notice>
              </Panel>
            </div>
          )}

          {tab === "cuotas" && <CuotasPanel credit={credit} rows={sum.rows} />}

          {tab === "estado-cuenta" && (
            <Card className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold">Estado de cuenta</h3>
                  <p className="text-[12.5px] text-muted">Vista preliminar · fecha de corte {CUTOFF_LABEL} · liquidación de ejemplo {money(sum.liquidation)}</p>
                </div>
                <LinkButton href={`/documentos/estado-credito--${credit.id}`} icon={Printer}>
                  Vista de impresión
                </LinkButton>
              </div>
              <CreditStatementTable summary={sum} collections={state.collections} />
            </Card>
          )}

          {tab === "movimientos" && (
            <Card className="p-4">
              <DataTable<Collection>
                caption="Movimientos realizados"
                rows={collections}
                rowKey={(c) => c.id}
                onRowClick={(c) => router.push(`/cobranza/${c.id}`)}
                empty={<EmptyState title="Sin movimientos" description="Aún no hay cobros registrados para este crédito en el periodo de demostración." />}
                columns={[
                  { key: "folio", header: "Folio", sort: (c) => c.folio, render: (c) => <span className="font-semibold text-primary">{c.folio}</span> },
                  { key: "reg", header: "Fecha registro", sort: (c) => c.recordedAt, render: (c) => fdate(c.recordedAt) },
                  { key: "pago", header: "Fecha pago", sort: (c) => c.paidAt, render: (c) => fdate(c.paidAt) },
                  { key: "concepto", header: "Concepto", render: (c) => c.allocations.map((a) => a.concept).join(", ").slice(0, 46) },
                  { key: "cap", header: "Capital", align: "right", render: (c) => money(c.allocations.filter((a) => a.concept.startsWith("Capital")).reduce((x, a) => x + a.toBalanceCents, 0)) },
                  { key: "int", header: "Interés / otros", align: "right", render: (c) => money(collectionToBalance(c) - c.allocations.filter((a) => a.concept.startsWith("Capital")).reduce((x, a) => x + a.toBalanceCents, 0)) },
                  { key: "mor", header: "Moratorio", align: "right", render: (c) => money(collectionToLate(c)) },
                  { key: "tot", header: "Total", align: "right", sort: (c) => collectionTotal(c), render: (c) => <span className="font-semibold">{money(collectionTotal(c))}</span> },
                  { key: "met", header: "Método", render: (c) => <ChannelBadge channel={c.method} /> },
                  { key: "st", header: "Estatus", render: (c) => <StatusBadge status={c.status} /> },
                ]}
              />
            </Card>
          )}

          {tab === "contratos" && (
            <Card className="p-4">
              <ul className="divide-y divide-line-soft">
                {docs.map((d, i) => (
                  <li key={d.name + i} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-info-bg text-info">
                      <ScrollText size={18} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold text-ink">{d.name}</p>
                      <p className="text-[12px] text-muted">
                        {fdate(d.date)} · {d.version}
                      </p>
                    </div>
                    <StatusBadge status={d.status} />
                    {d.status === "Borrador" ? (
                      <span className="text-[12px] text-muted">Plantilla por definir</span>
                    ) : (
                      <LinkButton size="sm" href={`/documentos/${d.id}`}>
                        Vista previa
                      </LinkButton>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[12px] text-muted">Documentos de muestra con datos ficticios. Las plantillas Word actuales se migrarán en el sistema definitivo.</p>
            </Card>
          )}
          {/* Barra de saldos del sistema actual */}
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-white p-2 shadow-[var(--shadow-card)] sm:grid-cols-5 lg:sticky lg:bottom-0 lg:z-10" aria-label="Resumen de saldos">
            {[
              ["Saldo inicial", sum.rows.reduce((x, r) => x + r.originalCents, 0), ""],
              ["Pagado", sum.totalPaid, "ok"],
              ["Saldo pendiente", sum.pendingTotal, ""],
              ["Saldo vencido", sum.overdue, sum.overdue ? "bad" : ""],
              ["Moratorios", sum.lateFee, sum.lateFee ? "warn" : ""],
            ].map(([l, v, t]) => (
              <div key={String(l)} className={`rounded-lg px-3 py-2 ${t === "bad" ? "bg-bad-bg" : t === "warn" ? "bg-warn-bg" : t === "ok" ? "bg-ok-bg" : "bg-canvas"}`}>
                <p className={`text-[11px] font-semibold uppercase tracking-[0.04em] ${t === "bad" ? "text-bad" : t === "warn" ? "text-warn" : t === "ok" ? "text-ok" : "text-muted"}`}>{l}</p>
                <p className="tnum text-[15px] font-semibold text-ink">{money(Number(v))}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Rail de resumen */}
        <aside className="space-y-3" aria-label="Resumen del crédito">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-primary-soft to-white px-4 py-4">
              <p className="flex items-center gap-2 text-[12.5px] font-medium text-ink-2">
                <Layers size={15} className="text-primary" aria-hidden /> Saldo de capital
              </p>
              <p className="tnum mt-1 font-serif text-[28px] font-semibold text-ink">{money(sum.capitalBalance)}</p>
              <p className="text-[11.5px] text-muted">Al {CUTOFF_LABEL}</p>
            </div>
            <div className="space-y-2 p-3">
              <div className={`flex items-center justify-between rounded-lg px-3 py-2.5 ${sum.overdue ? "bg-bad-bg text-bad" : "bg-canvas text-ink-2"}`}>
                <span className="flex items-center gap-2 text-[13px] font-medium">
                  <AlertTriangle size={15} aria-hidden /> Saldo vencido
                </span>
                <span className="tnum text-[14px] font-semibold">{money(sum.overdue)}</span>
              </div>
              <div className={`flex items-center justify-between rounded-lg px-3 py-2.5 ${sum.lateFee ? "bg-warn-bg text-warn" : "bg-canvas text-ink-2"}`}>
                <span className="flex items-center gap-2 text-[13px] font-medium">
                  <Receipt size={15} aria-hidden /> Moratorios
                </span>
                <span className="tnum text-[14px] font-semibold">{money(sum.lateFee)}</span>
              </div>
              <div className="rounded-lg bg-ok-bg px-3 py-2.5 text-ok">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[13px] font-medium">
                    <CalendarClock size={15} aria-hidden /> Próximo pago
                  </span>
                  <span className="tnum text-[14px] font-semibold">{sum.nextDue ? money(sum.nextDue.amount) : "—"}</span>
                </div>
                {sum.nextDue && (
                  <p className="mt-0.5 text-right text-[11.5px]">
                    {fdate(sum.nextDue.date)} {diffDays(sum.nextDue.date, CUTOFF) === 0 ? "(vence hoy)" : `(en ${diffDays(sum.nextDue.date, CUTOFF)} días)`}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5">
                <span className="text-[13px] font-medium text-ink-2">Liquidación de ejemplo</span>
                <Money cents={sum.liquidation} className="text-[14px] font-semibold" />
              </div>
              <p className="px-1 text-[11px] leading-snug text-muted">Liquidación ilustrativa = capital pendiente + intereses vencidos + moratorios, con corte {CUTOFF_LABEL}.</p>
            </div>
            <div className="space-y-2 border-t border-line p-3">
              {sum.status !== "Liquidado" && (
                <LinkButton href={`/cobranza/nuevo?credito=${credit.id}`} variant="primary" icon={Wallet} className="w-full">
                  Registrar cobro
                </LinkButton>
              )}
              <LinkButton href={`/documentos/pagare--${credit.id}`} icon={FileSignature} className="w-full">
                Generar pagaré (vista previa)
              </LinkButton>
              <LinkButton href={`/documentos/estado-credito--${credit.id}`} icon={Printer} className="w-full">
                Imprimir estado de cuenta
              </LinkButton>
            </div>
          </Card>
          <Card className="p-4">
            <p className="text-[13px] font-semibold text-ink">Últimos movimientos</p>
            <ul className="mt-2 space-y-2">
              {collections.slice(0, 4).map((c) => (
                <li key={c.id}>
                  <Link href={`/cobranza/${c.id}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[12.5px] hover:bg-canvas">
                    <span>
                      <span className="block font-medium text-ink">{c.folio}</span>
                      <span className="block text-[11.5px] text-muted">{fdate(c.paidAt)}</span>
                    </span>
                    <span className="tnum font-semibold text-ok">{money(collectionTotal(c))}</span>
                  </Link>
                </li>
              ))}
              {collections.length === 0 && <li className="text-[12.5px] text-muted">Sin cobros en el periodo de demostración.</li>}
            </ul>
          </Card>
        </aside>
      </div>

      <Modal open={modal === "recordatorio"} onOpenChange={(o) => !o && setModal(null)} title="Recordatorio de pago" description={`${credit.key} · ${client.name}`} size="sm" footer={<><LinkButton href="/mejoras">Ver propuesta WhatsApp</LinkButton><Button variant="primary" onClick={() => { setModal(null); toast({ title: "Recordatorio interno creado (demo)", body: "Se agregó a las alertas internas; no se envía al cliente." }); }}>Crear recordatorio interno</Button></>}>
        <div className="space-y-3 text-[13px]">
          <p className="text-ink-2">Próximo vencimiento: <b>{sum.nextDue ? `${fdate(sum.nextDue.date)} · ${money(sum.nextDue.amount)}` : "Sin vencimientos"}</b>{sum.overdue ? <> · saldo vencido <b className="text-bad">{money(sum.overdue)}</b></> : null}</p>
          <div className="rounded-xl bg-[#ece5dd] p-3">
            <div className="ml-auto max-w-[92%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[13px] text-[#111b21]">Hola, {client.name.split(" ")[0]}. Te recordamos que tu pago de {sum.nextDue ? money(sum.nextDue.amount) : "tu crédito"} vence el {sum.nextDue ? fdate(sum.nextDue.date) : "—"}. Apsara.</div>
          </div>
          <Notice tone="warn">El envío automático por WhatsApp está por definir y no forma parte de la cotización actual.</Notice>
        </div>
      </Modal>

      <Modal open={modal === "ajuste"} onOpenChange={(o) => !o && setModal(null)} title="Ajuste de intereses" description={`${credit.key} · tasa ${rateLabel(credit.rate)}`} size="sm" footer={<><Button onClick={() => setModal(null)}>Cerrar</Button><Button variant="primary" onClick={() => { setModal(null); setQ({ tab: "cuotas" }); }}>Abrir cuotas y vencimientos</Button></>}>
        <div className="space-y-3 text-[13px] text-ink-2">
          <p>En el sistema actual este botón recalcula intereses de un crédito a medida. En la versión nueva se conservará, con bitácora de quién y cuándo hizo el ajuste.</p>
          <DefList items={[["Interés mensual / pago fijo", money(sum.monthlyPayment)], ["Intereses pagados", money(sum.interestPaid)], ["Moratorios pendientes", money(sum.lateFee)]]} />
          <Notice>Vista ilustrativa: las reglas de recálculo se validarán contra Access antes de implementarse.</Notice>
        </div>
      </Modal>
    </div>
  );
}
