"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Briefcase, FileText, FolderCheck, History, MapPin, Plus, User, Users } from "lucide-react";
import { CompanyBadge, NotInCompany } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { Badge, Card, ChannelBadge, DefList, EmptyState, LinkButton, Notice, StatusBadge, Tabs } from "@/components/ui";
import { addressRows, contactRows, DocChecklist, EmploymentBlocks, Panel } from "@/features/people/blocks";
import { CUTOFF, fdate, initials, money } from "@/lib/format";
import { collectionTotal, isVoid, summarizeAll, type CreditSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";
import type { Collection } from "@/lib/types";

type Tab = "generales" | "domicilio" | "laboral" | "aval" | "documentacion" | "historial";

function age(birth?: string) {
  if (!birth) return "—";
  const [y, m, d] = birth.split("-").map(Number);
  const [cy, cm, cd] = CUTOFF.split("-").map(Number);
  return `${cy - y - (cm < m || (cm === m && cd < d) ? 1 : 0)} años`;
}

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state, canWrite } = useDemo();
  const [q, setQ] = useQueryState({ tab: "generales" });
  const client = state.clients.find((c) => c.id === id);
  if (!client) return <NotInCompany kind="clients" id={id} backHref="/clientes" backLabel="Volver a clientes" />;

  const tab = q.tab as Tab;
  const moral = client.personType === "Persona moral";
  const sums = summarizeAll(state).filter((s) => s.credit.clientId === client.id);
  const creditIds = sums.map((s) => s.credit.id);
  const guarantees = state.guarantees.filter((g) => creditIds.includes(g.creditId));
  const related = state.guarantors.filter((g) => creditIds.includes(g.creditId));
  const collections = state.collections.filter((c) => creditIds.includes(c.creditId)).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const docsCount = client.documents.filter((d) => d.status === "Disponible" || d.status === "No aplica").length;
  const renewals = sums.filter((s) => s.credit.renewal);

  return (
    <div className="anim-fade">
      <Card className="mb-3 p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <button type="button" onClick={() => router.back()} aria-label="Volver" className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
              <ArrowLeft size={16} />
            </button>
            <div className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-canvas text-primary" title="Fotografía de ejemplo: no se usan imágenes reales">
              <span className="text-[15px] font-semibold">{initials(client.name)}</span>
              <span className="text-[8.5px] font-semibold uppercase text-muted">Foto demo</span>
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-[22px] font-semibold leading-tight text-ink">{client.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="rounded-md border border-line bg-white px-2 py-px font-semibold text-ink">{client.key}</span>
                <CompanyBadge id={client.companyId} />
                <Badge tone={client.status === "Activo" ? "ok" : "warn"}>{client.status}</Badge>
                <Badge tone="neutral">{client.personType}</Badge>
                <span className="text-muted">Legado {client.legacyId ?? "—"} · alta {fdate(client.createdAt)}</span>
                {client.demo && <Badge tone="warn">Creado en la demo</Badge>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg bg-canvas px-3 py-1">
                <p className="text-[10.5px] text-muted">Créditos</p>
                <p className="text-[14px] font-semibold">{sums.length}</p>
              </div>
              <div className="rounded-lg bg-canvas px-3 py-1">
                <p className="text-[10.5px] text-muted">Saldo capital</p>
                <p className="tnum text-[14px] font-semibold">{money(sums.reduce((x, s) => x + s.capitalBalance, 0))}</p>
              </div>
              <div className="rounded-lg bg-canvas px-3 py-1">
                <p className="text-[10.5px] text-muted">Documentos</p>
                <p className="text-[14px] font-semibold">
                  {docsCount}/{client.documents.length}
                </p>
              </div>
            </div>
            {canWrite && (
              <LinkButton size="sm" href={`/creditos/nuevo?cliente=${client.id}`} variant="primary" icon={Plus} className="self-center">
                Nuevo crédito
              </LinkButton>
            )}
          </div>
        </div>
      </Card>

      <Tabs
        value={tab}
        onChange={(v) => setQ({ tab: v })}
        tabs={[
          { value: "generales", label: "Datos generales", icon: User },
          { value: "domicilio", label: "Domicilio y contacto", icon: MapPin },
          { value: "laboral", label: "Laboral y económica", icon: Briefcase },
          { value: "aval", label: "Aval y referencias", icon: Users, count: related.length + client.references.length },
          { value: "documentacion", label: "Documentación", icon: FolderCheck },
          { value: "historial", label: "Historial financiero", icon: History, count: sums.length },
        ]}
      />

      <div className="mt-3">
        {tab === "generales" && (
          <div className="grid gap-3 lg:grid-cols-3">
            <Panel title="Identificación">
              <DefList
                items={[
                  ["Clave", client.key],
                  ["Tipo de persona", client.personType],
                  [moral ? "Razón social" : "Nombre completo", client.name],
                  ["RFC", client.rfc],
                  ["CURP", client.curp],
                  ["Estatus", client.status],
                  ["Fecha de registro", fdate(client.createdAt)],
                  ["Id. heredado (ilustrativo)", client.legacyId ?? "—"],
                ]}
              />
            </Panel>
            {moral ? (
              <Panel title="Persona moral">
                <DefList
                  items={[
                    ["Fecha de constitución", fdate(client.constitutionDate)],
                    ["Representante legal", client.legalRep ?? "—"],
                  ]}
                />
              </Panel>
            ) : (
              <Panel title="Persona física">
                <DefList
                  items={[
                    ["Sexo", client.sex ?? "—"],
                    ["Fecha de nacimiento", fdate(client.birthDate)],
                    ["Edad (ejemplo)", age(client.birthDate)],
                    ["Lugar de nacimiento", client.birthPlace ?? "—"],
                  ]}
                />
              </Panel>
            )}
            <Panel title="Situación familiar">
              {moral ? (
                <p className="text-[12.5px] text-muted">No aplica para persona moral.</p>
              ) : (
                <DefList
                  items={[
                    ["Estado civil", client.maritalStatus ?? "—"],
                    ["Cónyuge", client.spouse ?? "—"],
                    ["Régimen matrimonial", client.maritalRegime ?? "—"],
                    ["Dependientes económicos", String(client.dependents ?? "—")],
                  ]}
                />
              )}
            </Panel>
            <Panel title="Observaciones" className="lg:col-span-3">
              <p className="text-[12.5px] text-ink">{client.notes}</p>
            </Panel>
          </div>
        )}

        {tab === "domicilio" && (
          <div className="grid gap-3 lg:grid-cols-2">
            <Panel title="Domicilio">
              <DefList items={addressRows(client.address)} />
            </Panel>
            <Panel title="Contacto">
              <DefList items={contactRows(client.contact)} />
            </Panel>
          </div>
        )}

        {tab === "laboral" && <EmploymentBlocks employment={client.employment} economic={client.economic} />}

        {tab === "aval" && (
          <div className="space-y-3">
            <Notice>Las personas relacionadas se clasifican por tipo (aval, segundo titular, otra). La equivalencia de los campos secundarios del sistema actual con “aval” está pendiente de confirmar.</Notice>
            <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {related.length === 0 && (
                <Card className="lg:col-span-2">
                  <EmptyState icon={Users} title="Sin personas relacionadas" description="Ningún crédito de este cliente tiene aval u otros relacionados." />
                </Card>
              )}
              {related.map((g) => (
                <Panel
                  key={g.id}
                  title={g.name}
                  aside={
                    <div className="flex gap-1">
                      <Badge tone={g.relation === "Aval" ? "primary" : g.mappingPending ? "warn" : "info"}>{g.relation}</Badge>
                      <Badge tone="neutral">{state.credits.find((c) => c.id === g.creditId)?.key}</Badge>
                    </div>
                  }
                >
                  <DefList items={[["RFC", g.rfc], ["CURP", g.curp], ...addressRows(g.address), ...contactRows(g.contact)]} />
                  {g.mappingPending && <p className="mt-1.5 text-[11.5px] text-warn">Relación por clasificar (pendiente de validación).</p>}
                </Panel>
              ))}
            </div>
            <h3 className="pt-1 text-[13px] font-semibold text-ink">Referencias ({client.references.length} de 3)</h3>
            <div className="grid gap-3 lg:grid-cols-3">
              {client.references.map((r) => (
                <Panel key={r.id} title={r.name} aside={<Badge tone="neutral">{r.relation}</Badge>}>
                  <DefList
                    items={[
                      ["Antigüedad", r.yearsKnown],
                      ["Domicilio", `${r.address.street}, ${r.address.colony}`],
                      ["Municipio / estado", `${r.address.municipality}, ${r.address.state}`],
                      ["Teléfonos", r.phones],
                      ["WhatsApp", r.whatsapp],
                      ["Correo", r.email],
                      ...(r.contact ? ([["Contacto", r.contact], ["Puesto", r.position ?? "—"]] as [string, string][]) : []),
                    ]}
                  />
                </Panel>
              ))}
            </div>
          </div>
        )}

        {tab === "documentacion" && <DocChecklist documents={client.documents} />}

        {tab === "historial" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {[
                ["Créditos asociados", sums.length],
                ["Vigentes", sums.filter((s) => s.status !== "Liquidado").length],
                ["Liquidados", sums.filter((s) => s.status === "Liquidado").length],
                ["Garantías", guarantees.length],
                ["Cobros", collections.length],
                ["Renovaciones", renewals.length],
              ].map(([l, v]) => (
                <div key={String(l)} className="rounded-lg border border-line bg-white px-3 py-1.5">
                  <p className="text-[11px] text-muted">{l}</p>
                  <p className="text-[16px] font-semibold">{v}</p>
                </div>
              ))}
            </div>
            <Card className="p-3">
              <p className="mb-2 text-[13px] font-semibold">Créditos</p>
              <DataTable<CreditSummary>
                caption="Créditos del cliente"
                rows={sums}
                rowKey={(s) => s.credit.id}
                onRowClick={(s) => router.push(`/creditos/${s.credit.id}`)}
                paginate={false}
                empty={<EmptyState icon={FileText} title="Sin créditos" />}
                columns={[
                  { key: "k", header: "Clave", render: (s) => <span className="font-semibold text-primary">{s.credit.key}</span> },
                  { key: "f", header: "Inicio", render: (s) => fdate(s.credit.startDate) },
                  { key: "m", header: "Monto", align: "right", render: (s) => money(s.credit.principalCents) },
                  { key: "s", header: "Saldo de capital", align: "right", render: (s) => money(s.capitalBalance) },
                  { key: "v", header: "Saldo vencido", align: "right", render: (s) => money(s.overdue) },
                  { key: "c", header: "Forma de pago", render: (s) => <ChannelBadge channel={s.credit.channel} /> },
                  { key: "r", header: "Renovación", render: (s) => (s.credit.renewal ? fdate(s.credit.renewal.date) : "—") },
                  { key: "st", header: "Estatus", render: (s) => <StatusBadge status={s.status} /> },
                ]}
              />
            </Card>
            <div className="grid gap-3 xl:grid-cols-2">
              <Card className="p-3">
                <p className="mb-2 text-[13px] font-semibold">Cobros recientes</p>
                <DataTable<Collection>
                  caption="Cobros del cliente"
                  rows={collections}
                  rowKey={(c) => c.id}
                  pageSize={10}
                  onRowClick={(c) => router.push(`/cobranza/${c.id}`)}
                  columns={[
                    { key: "f", header: "Folio", render: (c) => <span className="font-medium text-primary">{c.folio}</span> },
                    { key: "d", header: "Fecha efectiva", render: (c) => fdate(c.paidAt) },
                    { key: "cr", header: "Crédito", render: (c) => state.credits.find((x) => x.id === c.creditId)?.key },
                    { key: "t", header: "Total", align: "right", render: (c) => <span className={isVoid(c.status) ? "text-muted line-through" : ""}>{money(collectionTotal(c))}</span> },
                    { key: "m", header: "Forma", render: (c) => <ChannelBadge channel={c.method} /> },
                  ]}
                />
              </Card>
              <Card className="p-3">
                <p className="mb-2 text-[13px] font-semibold">Garantías y documentos</p>
                <ul className="space-y-1.5 text-[12.5px]">
                  {guarantees.map((g) => (
                    <li key={g.id} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-1.5">
                      <span>
                        {g.key} · {g.description}
                      </span>
                      <span className="tnum font-medium">{money(g.valueCents)}</span>
                    </li>
                  ))}
                  {guarantees.length === 0 && <li className="text-muted">Sin garantías.</li>}
                </ul>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sums.map((s) => (
                    <Link key={s.credit.id} href={`/documentos/estado-credito--${s.credit.id}`} className="rounded-md border border-line px-2 py-1 text-[12px] text-primary hover:bg-canvas">
                      Estado de cuenta {s.credit.key}
                    </Link>
                  ))}
                </div>
                <p className="mt-3 text-[12px] text-muted">Observaciones: {sums[0]?.credit.notesCollection.text ?? "—"}</p>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
