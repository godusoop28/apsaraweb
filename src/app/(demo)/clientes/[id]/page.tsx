"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileText, Layers, MapPin, Phone, Plus, ShieldCheck, UserCheck } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Avatar, Badge, Card, ChannelBadge, DefList, EmptyState, LinkButton, PageHeader, SectionCard, StatusBadge } from "@/components/ui";
import { CUTOFF, fdate, initials, money, rateLabel } from "@/lib/format";
import { summarizeAll, type CreditSummary } from "@/lib/selectors";
import { useDemo } from "@/lib/store";

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state } = useDemo();
  const client = state.clients.find((c) => c.id === id);
  if (!client)
    return (
      <Card className="mt-8">
        <EmptyState icon={AlertTriangle} title="Cliente no encontrado" action={<LinkButton href="/clientes" variant="primary">Volver a clientes</LinkButton>} />
      </Card>
    );
  const sums = summarizeAll(state).filter((s) => s.credit.clientId === client.id);
  const creditIds = sums.map((s) => s.credit.id);
  const guarantees = state.guarantees.filter((g) => creditIds.includes(g.creditId));
  const guarantors = state.guarantors.filter((g) => creditIds.includes(g.creditId));
  const docs = sums.flatMap((s) => [
    { id: `solicitud--${s.credit.id}`, name: `Solicitud · ${s.credit.key}`, date: s.credit.startDate },
    { id: `pagare--${s.credit.id}`, name: `Pagaré · ${s.credit.key}`, date: s.credit.startDate },
    { id: `estado-credito--${s.credit.id}`, name: `Estado de cuenta · ${s.credit.key}`, date: CUTOFF },
  ]);

  return (
    <div className="anim-fade">
      <PageHeader
        title={client.name}
        subtitle={`${client.key} · ${client.personType}`}
        back={
          <button type="button" onClick={() => router.back()} aria-label="Volver" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </button>
        }
        meta={client.demo ? <Badge tone="warn">Registro creado en la demo</Badge> : undefined}
        actions={<LinkButton href="/creditos/nuevo" variant="primary" icon={Plus}>Nuevo crédito</LinkButton>}
      />
      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Avatar text={initials(client.name)} className="h-14 w-14 text-[17px]" />
              <div>
                <p className="text-[15px] font-semibold text-ink">{client.name}</p>
                <p className="text-[12.5px] text-muted">Cliente desde {fdate(client.createdAt)}</p>
              </div>
            </div>
            <DefList
              className="mt-4"
              items={[
                ["RFC", client.rfc],
                ["CURP", client.curp],
                ["Sexo", client.sex ?? "No aplica"],
                ["Fecha nac.", fdate(client.birthDate)],
                ["Lugar de nac.", client.birthPlace ?? "—"],
              ]}
            />
          </Card>
          <SectionCard title="Contacto y domicilio" icon={Phone}>
            <DefList
              items={[
                ["Celular", client.contact.mobile],
                ["WhatsApp", client.contact.whatsapp || "—"],
                ["Tel. casa", client.contact.home || "—"],
                ["Correo", client.contact.email],
              ]}
            />
            <p className="mt-3 flex items-start gap-2 text-[13px] text-ink-2">
              <MapPin size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              {client.address.street}, {client.address.colony}, {client.address.municipality}, {client.address.state}, CP {client.address.zip}
            </p>
          </SectionCard>
        </div>
        <div className="min-w-0 space-y-4">
          <SectionCard title="Créditos relacionados" subtitle={`${sums.length} crédito(s)`} icon={Layers}>
            <DataTable<CreditSummary>
              caption="Créditos del cliente"
              rows={sums}
              rowKey={(s) => s.credit.id}
              paginate={false}
              onRowClick={(s) => router.push(`/creditos/${s.credit.id}`)}
              empty={<EmptyState title="Sin créditos" description="Este cliente aún no tiene créditos en la demostración." action={<LinkButton href="/creditos/nuevo" size="sm">Nuevo crédito</LinkButton>} />}
              columns={[
                { key: "k", header: "Clave", render: (s) => <Link href={`/creditos/${s.credit.id}`} className="font-semibold text-primary hover:underline">{s.credit.key}</Link> },
                { key: "f", header: "Fecha", render: (s) => fdate(s.credit.startDate) },
                { key: "m", header: "Monto", align: "right", render: (s) => money(s.credit.principalCents) },
                { key: "t", header: "Tasa", render: (s) => rateLabel(s.credit.rate) },
                { key: "s", header: "Saldo de capital", align: "right", render: (s) => <b>{money(s.capitalBalance)}</b> },
                { key: "v", header: "Saldo vencido", align: "right", render: (s) => <span className={s.overdue ? "text-bad" : ""}>{money(s.overdue)}</span> },
                { key: "c", header: "Contexto", render: (s) => <ChannelBadge channel={s.credit.channel} /> },
                { key: "e", header: "Estatus", render: (s) => <StatusBadge status={s.status} /> },
              ]}
            />
          </SectionCard>
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Garantías y avales" icon={ShieldCheck}>
              <ul className="space-y-2">
                {guarantees.map((g) => (
                  <li key={g.id} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-[12.5px]">
                    <span>
                      <span className="block font-medium text-ink">{g.description}</span>
                      <span className="text-muted">
                        {g.type} · {state.credits.find((c) => c.id === g.creditId)?.key}
                      </span>
                    </span>
                    <span className="tnum font-semibold">{money(g.valueCents)}</span>
                  </li>
                ))}
                {guarantors.map((g) => (
                  <li key={g.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[12.5px]">
                    <UserCheck size={15} className="text-primary" aria-hidden />
                    <span className="font-medium text-ink">{g.name}</span>
                    <span className="text-muted">· Aval de {state.credits.find((c) => c.id === g.creditId)?.key}</span>
                  </li>
                ))}
                {guarantees.length + guarantors.length === 0 && <li className="text-[13px] text-muted">Sin garantías ni avales vinculados.</li>}
              </ul>
            </SectionCard>
            <SectionCard title="Documentos" icon={FileText}>
              <ul className="space-y-1">
                {docs.slice(0, 6).map((d) => (
                  <li key={d.id}>
                    <Link href={`/documentos/${d.id}`} className="flex items-center justify-between rounded-lg px-2 py-2 text-[12.5px] hover:bg-canvas">
                      <span className="font-medium text-ink">{d.name}</span>
                      <span className="text-muted">{fdate(d.date)}</span>
                    </Link>
                  </li>
                ))}
                {docs.length === 0 && <li className="text-[13px] text-muted">Sin documentos.</li>}
              </ul>
            </SectionCard>
          </div>
        </div>
      </div>
    </div>
  );
}
