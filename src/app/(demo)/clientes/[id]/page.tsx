"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Pencil, Briefcase, FolderCheck, History, MapPin, Plus, ReceiptText, User, Users } from "lucide-react";
import { CompanyBadge, NotInCompany } from "@/components/company";
import { Badge, Button, Card, DefList, EmptyState, LinkButton, Notice, Tabs } from "@/components/ui";
import { useState } from "react";
import { PersonEditModal } from "@/features/people/person-edit";
import { usePerm } from "@/lib/use-perm";
import { addressRows, contactRows, EmploymentBlocks, Panel } from "@/features/people/blocks";
import { ClientDocuments } from "@/features/people/doc-manager";
import { ClientFinancialHistory } from "@/features/clients/financial-history";
import { ExpensesPanel } from "@/features/expenses/expenses-panel";
import { clientFinancials } from "@/lib/finance";
import { CUTOFF, fdate, initials, money } from "@/lib/format";
import { summarizeAll } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";
import { OfficialDocButton } from "@/features/documents/official-docs";

type Tab = "generales" | "domicilio" | "laboral" | "aval" | "documentacion" | "historial" | "gastos";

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
  const [edit, setEdit] = useState(false);
  const can = usePerm();
  const client = state.clients.find((c) => c.id === id);
  if (!client) return <NotInCompany kind="clients" id={id} backHref="/clientes" backLabel="Volver a clientes" />;

  const tab = q.tab as Tab;
  const moral = client.personType === "Persona moral";
  const sums = summarizeAll(state).filter((s) => s.credit.clientId === client.id);
  const creditIds = sums.map((s) => s.credit.id);
  const related = state.guarantors.filter((g) => creditIds.includes(g.creditId));
  const docsCount = client.documents.filter((d) => d.status === "Disponible" || d.status === "No aplica").length;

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
              <span className="text-[8.5px] font-semibold uppercase text-muted">Foto</span>
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-serif text-[22px] font-semibold leading-tight text-ink">{client.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px]">
                {sums.length > 0 && <span className="rounded-md border border-primary/30 bg-primary-soft px-2 py-px font-mono font-semibold text-primary" title="Claves de expediente de Express (Clientes.Clave), una por crédito">{sums.map((s) => s.credit.key).sort((a, b) => a.localeCompare(b, "es", { numeric: true })).join(" · ")}</span>}
                <span className="rounded-md border border-line bg-white px-2 py-px font-semibold text-ink" title="Clave interna de la persona en el sistema">interna {client.key}</span>
                {client.previousKey && <span className="text-muted" title="La clave generada en la migración coincidía con la de otra persona; se corrigió sin fusionar registros">antes {client.previousKey}</span>}
                <CompanyBadge id={client.companyId} />
                <Badge tone={client.status === "Activo" ? "ok" : "warn"}>{client.status}</Badge>
                <Badge tone="neutral">{client.personType}</Badge>
                <span className="text-muted">Legado {client.legacyId ?? "—"} · alta {fdate(client.createdAt)}</span>
                {client.demo && <Badge tone="warn">Alta en el sistema</Badge>}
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
                <p className="text-[10.5px] text-muted">Adeudo total</p>
                <p className="tnum text-[14px] font-semibold">{money(clientFinancials(state, client.id).total.total)}</p>
              </div>
              <div className="rounded-lg bg-canvas px-3 py-1">
                <p className="text-[10.5px] text-muted">Documentos</p>
                <p className="text-[14px] font-semibold">
                  {docsCount}/{client.documents.length}
                </p>
              </div>
            </div>
            {canWrite && can("Clientes", "editar") && (
              <Button size="sm" icon={Pencil} className="self-center" onClick={() => setEdit(true)}>
                Editar datos
              </Button>
            )}
            <OfficialDocButton type={moral ? "solicitud-credito-pm" : "solicitud-credito-pf"} label="Generar solicitud de crédito" context="Cliente" sources={sums.map((s) => ({ id: s.credit.id, label: `${s.credit.key} · ${money(s.credit.principalCents)} · ${fdate(s.credit.startDate)}` }))} />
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
          { value: "gastos", label: "Gastos y gestiones", icon: ReceiptText },
        ]}
      />

      <div className="mt-3">
        {tab === "generales" && (
          <div className="grid gap-3 lg:grid-cols-3">
            <Panel title="Identificación">
              <DefList
                items={[
                  ["Claves de expediente (Express)", sums.map((s) => s.credit.key).join(" · ") || "—"],
                  ["Clave interna", client.key],
                  ["Tipo de persona", client.personType],
                  [moral ? "Razón social" : "Nombre completo", client.name],
                  ["RFC", client.rfc],
                  ["CURP", client.curp],
                  ["Estatus", client.status],
                  ["Fecha de registro", fdate(client.createdAt)],
                  ["Id. heredado", client.legacyId ?? "—"],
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

        {tab === "documentacion" && <ClientDocuments client={client} />}

        {tab === "historial" && <ClientFinancialHistory clientId={client.id} />}

        {tab === "gastos" && <ExpensesPanel clientId={client.id} />}
      </div>
      <PersonEditModal kind="client" person={client} open={edit} onClose={() => setEdit(false)} />
    </div>
  );
}
