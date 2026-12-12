"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Briefcase, FileDown, FolderCheck, HeartHandshake, ListChecks, MapPin, MessageSquareText, PiggyBank, Plus, User } from "lucide-react";
import { CompanyBadge, NotInCompany } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { Badge, Button, Card, ChannelBadge, DefList, EmptyState, LinkButton, Notice, StatusBadge, Tabs } from "@/components/ui";
import { addressRows, contactRows, DocChecklist, EmploymentBlocks, Panel } from "@/features/people/blocks";
import { fdate, initials, money, pct, rateLabel } from "@/lib/format";
import { summarizeInvestment, type InvestmentSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { InvestmentMovement } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";
import { useState } from "react";
import { investmentRates } from "@/lib/finance";
import { reportFilterFields, reportInvestorStatement } from "@/features/reports/builders";
import { PersonEditModal } from "@/features/people/person-edit";
import { usePerm } from "@/lib/use-perm";
import { ReportModal } from "@/features/reports/report-modal";
import { OfficialDocButton } from "@/features/documents/official-docs";

type Tab = "generales" | "domicilio" | "laboral" | "beneficiarios" | "documentacion" | "inversiones" | "movimientos" | "observaciones";

export default function InvestorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state, canWrite } = useDemo();
  const [report, setReport] = useState(false);
  const [edit, setEdit] = useState(false);
  const can = usePerm();
  const [q, setQ] = useQueryState({ tab: "generales" });
  const iv = state.investors.find((x) => x.id === id);
  if (!iv) return <NotInCompany kind="investors" id={id} backHref="/inversiones?tab=inversionistas" backLabel="Volver a inversionistas" />;
  const tab = q.tab as Tab;
  const moral = iv.personType === "Persona moral";
  const sums = state.investments.filter((i) => i.investorId === iv.id).map((i) => summarizeInvestment(i, state.investmentMovements));
  const movs = state.investmentMovements.filter((m) => sums.some((s) => s.investment.id === m.investmentId)).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const pctTotal = iv.beneficiaries.reduce((x, b) => x + b.pct, 0);

  return (
    <div className="anim-fade">
      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <button type="button" onClick={() => router.back()} aria-label="Volver" className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
              <ArrowLeft size={16} />
            </button>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-[15px] font-semibold text-primary">{initials(iv.name)}</div>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-[22px] font-semibold leading-tight text-ink">{iv.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
                {sums.length > 0 && <span className="rounded-md border border-primary/30 bg-primary-soft px-2 py-px font-mono font-semibold text-primary" title="Claves de Express de sus inversiones (Inversores.Clave)">{sums.map((s) => s.investment.key).sort((a, b) => a.localeCompare(b, "es", { numeric: true })).join(" · ")}</span>}
                <span className="rounded-md border border-line bg-white px-2 py-px font-semibold" title="Clave interna de la persona en el sistema">interna {iv.key}</span>
                {iv.previousKey && <span className="text-muted" title="La clave generada en la migración coincidía con la de otra persona; se corrigió sin fusionar registros">antes {iv.previousKey}</span>}
                <CompanyBadge id={iv.companyId} />
                <Badge tone="neutral">{iv.personType}</Badge>
                <span className="text-muted">Legado {iv.legacyId ?? "—"} · alta {fdate(iv.createdAt)}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg bg-canvas px-3 py-1">
                <p className="text-[10.5px] text-muted">Inversiones</p>
                <p className="text-[14px] font-semibold">{sums.length}</p>
              </div>
              <div className="rounded-lg bg-canvas px-3 py-1">
                <p className="text-[10.5px] text-muted">Capital vigente</p>
                <p className="tnum text-[14px] font-semibold">{money(sums.reduce((x, s) => x + s.capital, 0))}</p>
              </div>
              <div className="rounded-lg bg-canvas px-3 py-1">
                <p className="text-[10.5px] text-muted">Rend. pagados</p>
                <p className="tnum text-[14px] font-semibold">{money(sums.reduce((x, s) => x + s.yieldsPaid, 0))}</p>
              </div>
              <p className="col-span-3 text-[11px] text-muted">Tasas: {investmentRates(sums.map((s) => s.investment))}</p>
            </div>
            <Button size="sm" icon={FileDown} onClick={() => setReport(true)}>
              Estado de cuenta
            </Button>
            <OfficialDocButton type="solicitud-inversion" label="Formato de inversión" context="Inversionista" sources={sums.map((s) => ({ id: s.investment.id, label: `${s.investment.key} · ${money(s.investment.principalCents)} · ${fdate(s.investment.startDate)}` }))} />
            <OfficialDocButton type="contrato-mutuo" label="Contrato de mutuo" context="Inversionista" sources={sums.map((s) => ({ id: s.investment.id, label: `${s.investment.key} · ${money(s.investment.principalCents)} · ${fdate(s.investment.startDate)}` }))} />
            {canWrite && can("Inversiones", "editar") && (
              <Button size="sm" icon={Pencil} onClick={() => setEdit(true)}>
                Editar datos
              </Button>
            )}
            {canWrite && (
              <LinkButton size="sm" variant="primary" icon={Plus} href={`/inversiones/nueva?inversionista=${iv.id}`}>
                Nueva inversión
              </LinkButton>
            )}
          </div>
        </div>
      </Card>
      <ReportModal
        open={report}
        onOpenChange={setReport}
        title="Estado de cuenta del inversionista"
        description={`${iv.key} · ${iv.name} · el rango filtra los movimientos`}
        range
        statuses={[{ value: "todos", label: "Todos" }, { value: "Vigente", label: "Vigente" }, { value: "Vencida", label: "Vencida" }, { value: "Liquidada", label: "Liquidada" }]}
        fields={[
          { key: "investment", label: "Inversión", options: [{ value: "todos", label: "Todas sus inversiones" }, ...state.investments.filter((i) => i.investorId === iv.id).map((i) => ({ value: i.id, label: `${i.key} · ${money(i.principalCents)}` }))] },
          ...reportFilterFields(state, ["frequency", "channel"]),
        ]}
        build={(o, meta) => reportInvestorStatement(state, iv.id, meta, o)}
      />

      <Tabs
        value={tab}
        onChange={(v) => setQ({ tab: v })}
        tabs={[
          { value: "generales", label: "Datos generales", icon: User },
          { value: "domicilio", label: "Domicilio y contacto", icon: MapPin },
          { value: "laboral", label: "Laboral y económica", icon: Briefcase },
          { value: "beneficiarios", label: "Beneficiarios", icon: HeartHandshake, count: iv.beneficiaries.length },
          { value: "documentacion", label: "Documentación", icon: FolderCheck },
          { value: "inversiones", label: "Inversiones", icon: PiggyBank, count: sums.length },
          { value: "movimientos", label: "Movimientos", icon: ListChecks, count: movs.length },
          { value: "observaciones", label: "Observaciones", icon: MessageSquareText },
        ]}
      />
      <div className="mt-3">
        {tab === "generales" && (
          <div className="grid gap-3 lg:grid-cols-3">
            <Panel title="Identificación">
              <DefList items={[["Clave", iv.key], ["Tipo de persona", iv.personType], [moral ? "Razón social" : "Nombre", iv.name], ["RFC", iv.rfc], ["CURP", iv.curp], ["Fecha de registro", fdate(iv.createdAt)]]} />
            </Panel>
            <Panel title={moral ? "Persona moral" : "Persona física"}>
              <DefList
                items={
                  moral
                    ? [
                        ["Fecha de constitución", fdate(iv.constitutionDate)],
                        ["Representante legal", iv.legalRep ?? "—"],
                      ]
                    : [
                        ["Fecha de nacimiento", fdate(iv.birthDate)],
                        ["Estado civil", iv.maritalStatus ?? "—"],
                        ["Régimen matrimonial", iv.maritalRegime ?? "—"],
                      ]
                }
              />
            </Panel>
            <Panel title="Actividad y recursos">
              <DefList
                items={[
                  ["Actividad", iv.employment?.activity ?? "—"],
                  ["Formación", iv.employment?.education ?? "—"],
                  ["Origen de recursos", iv.economic?.fundsOrigin ?? "Por capturar"],
                  ["Empresa", iv.employment?.company ?? "—"],
                  ["Giro", iv.employment?.industry ?? "—"],
                ]}
              />
            </Panel>
          </div>
        )}
        {tab === "domicilio" && (
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel title="Domicilio">
              <DefList items={addressRows(iv.address)} />
            </Panel>
            <Panel title="Contacto">
              <DefList items={contactRows(iv.contact)} />
            </Panel>
          </div>
        )}
        {tab === "laboral" && <EmploymentBlocks employment={iv.employment} economic={iv.economic} />}
        {tab === "beneficiarios" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={pctTotal === 100 ? "ok" : "warn"}>Porcentaje capturado: {pct(pctTotal, 0)}</Badge>
              <span className="text-[12px] text-muted">{iv.beneficiaries.length} de 2 beneficiarios de ejemplo (ampliable).</span>
            </div>
            <Notice tone="warn">Los efectos jurídicos y las reglas definitivas de distribución entre beneficiarios no están definidos; se muestran sólo como captura visual.</Notice>
            <div className="grid gap-3 lg:grid-cols-2">
              {iv.beneficiaries.length === 0 && (
                <Card className="lg:col-span-2">
                  <EmptyState icon={HeartHandshake} title="Sin beneficiarios" description={moral ? "Persona moral: la designación de beneficiarios puede no aplicar (por validar)." : "No hay beneficiarios capturados."} />
                </Card>
              )}
              {iv.beneficiaries.map((b) => (
                <Panel key={b.id} title={b.name} aside={<Badge tone="primary">{pct(b.pct, 0)}</Badge>}>
                  <DefList items={[["Relación", b.relation], ["Porcentaje", pct(b.pct, 0)], ["RFC", b.rfc], ["CURP", b.curp], ...addressRows(b.address), ["Teléfonos", b.phones], ["WhatsApp", b.whatsapp], ["Correo", b.email]]} />
                </Panel>
              ))}
            </div>
          </div>
        )}
        {tab === "documentacion" && <DocChecklist documents={iv.documents} />}
        {tab === "inversiones" && (
          <Card className="p-3">
            <DataTable<InvestmentSummary>
              caption="Inversiones del inversionista"
              rows={sums}
              rowKey={(s) => s.investment.id}
              onRowClick={(s) => router.push(`/inversiones/${s.investment.id}`)}
              paginate={false}
              columns={[
                { key: "k", header: "Clave", render: (s) => <span className="font-semibold text-primary">{s.investment.key}</span> },
                { key: "t", header: "Tipo", render: (s) => s.investment.investmentType },
                { key: "i", header: "Apertura", render: (s) => fdate(s.investment.startDate) },
                { key: "c0", header: "Capital inicial", align: "right", render: (s) => money(s.investment.principalCents) },
                { key: "c", header: "Capital vigente", align: "right", render: (s) => <b>{money(s.capital)}</b> },
                { key: "r", header: "Tasa individual", render: (s) => rateLabel(s.investment.rate) },
                { key: "fr", header: "Periodicidad", render: (s) => s.investment.frequency },
                { key: "nx", header: "Próximo rendimiento", render: (s) => (s.nextYield ? `${fdate(s.nextYield.date)} · ${money(s.nextYield.amount)}` : "—") },
                { key: "y", header: "Rend. pagados", align: "right", render: (s) => money(s.yieldsPaid) },
                { key: "v", header: "Vencimiento", render: (s) => fdate(s.investment.dueDate) },
                { key: "ch", header: "Forma", render: (s) => <ChannelBadge channel={s.investment.channel} /> },
                { key: "st", header: "Estado", render: (s) => <StatusBadge status={s.status} /> },
              ]}
            />
          </Card>
        )}
        {tab === "movimientos" && (
          <Card className="p-3">
            <DataTable<InvestmentMovement>
              caption="Movimientos del inversionista"
              rows={movs}
              rowKey={(m) => m.id}
              columns={[
                { key: "f", header: "Folio", render: (m) => m.folio },
                { key: "d", header: "Fecha", render: (m) => fdate(m.paidAt) },
                { key: "i", header: "Inversión", render: (m) => <Link className="text-primary hover:underline" href={`/inversiones/${m.investmentId}`}>{state.investments.find((x) => x.id === m.investmentId)?.key}</Link> },
                { key: "t", header: "Tipo", render: (m) => m.type },
                { key: "a", header: "Importe neto", align: "right", render: (m) => money(m.amountCents) },
                { key: "ch", header: "Forma", render: (m) => <ChannelBadge channel={m.method} /> },
                { key: "st", header: "Estatus", render: (m) => <StatusBadge status={m.status} /> },
              ]}
            />
          </Card>
        )}
        {tab === "observaciones" && (
          <Panel title="Observaciones">
            <p className="text-[12.5px]">{iv.notes}</p>
          </Panel>
        )}
      </div>
      <PersonEditModal kind="investor" person={iv} open={edit} onClose={() => setEdit(false)} />
    </div>
  );
}
