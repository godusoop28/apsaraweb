"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { CompanyBadge, ConsolidatedNotice } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Drawer, useToast } from "@/components/overlay";
import { Avatar, Badge, Button, Card, PageHeader, SelectField, StatusBadge, TextField, TextArea } from "@/components/ui";
import { fdate, initials, integer, money } from "@/lib/format";
import { collectionTotal, summarizeAll } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Client, PersonType } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

interface Row {
  client: Client;
  /** Claves de expediente de Express (Clientes.Clave), una por crédito. */
  keys: string[];
  credits: number;
  balance: number;
  last?: string;
  status: "Activo" | "En mora" | "Liquidado";
}

export default function ClientesPage() {
  const { state, actions, canWrite, prefs } = useDemo();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useQueryState({ q: "", tipo: "", nuevo: "" });

  const rows = useMemo<Row[]>(() => {
    const sums = summarizeAll(state);
    const t = f.q.toLowerCase();
    return state.clients
      .map((c) => {
        const mine = sums.filter((s) => s.credit.clientId === c.id);
        const cols = state.collections.filter((x) => mine.some((s) => s.credit.id === x.creditId)).map((x) => x.paidAt);
        const last = [...cols, ...mine.map((s) => s.credit.startDate)].sort().pop();
        return {
          client: c,
          keys: mine.map((s) => s.credit.key).sort((a, b) => a.localeCompare(b, "es", { numeric: true })),
          credits: mine.length,
          balance: mine.reduce((x, s) => x + s.capitalBalance, 0),
          last,
          status: mine.some((s) => s.status === "En mora") ? "En mora" : mine.some((s) => s.status === "Activo") ? "Activo" : "Liquidado",
        } as Row;
      })
      .filter((r) => (!t || r.client.name.toLowerCase().includes(t) || r.client.key.toLowerCase().includes(t) || (r.client.previousKey ?? "").toLowerCase().includes(t) || r.keys.some((k) => k.toLowerCase().includes(t)) || r.client.rfc.toLowerCase().includes(t) || (r.client.legacyId ?? "").includes(t)) && (!f.tipo || r.client.personType === f.tipo));
  }, [state, f.q, f.tipo]);

  void collectionTotal;
  const open = f.nuevo === "1" && canWrite;
  const [form, setForm] = useState({ name: "", personType: "Persona física" as PersonType, rfc: "", curp: "", mobile: "", email: "", street: "", colony: "", municipality: "", state: "Jalisco", zip: "", notes: "" });
  const [tried, setTried] = useState(false);
  const nameErr = tried && form.name.trim().length < 3 ? "Requerido." : undefined;
  const save = () => {
    setTried(true);
    if (form.name.trim().length < 3) return;
    const id = actions.addClient({
      name: form.name.trim(),
      personType: form.personType,
      rfc: form.rfc ? form.rfc.slice(0, 4).toUpperCase() + "******" : "XAXX******",
      curp: form.personType === "Persona física" ? (form.curp ? form.curp.slice(0, 4).toUpperCase() + "******" : "XEXX******") : "No aplica",
      contact: { home: "", work: "", mobile: form.mobile || "33 **** 0000", whatsapp: form.mobile, email: form.email || "cliente@example.com" },
      address: { street: form.street || "Por capturar", colony: form.colony || "—", municipality: form.municipality || "—", state: form.state, zip: form.zip || "—" },
      notes: form.notes,
    });
    toast({ title: "Cliente registrado", body: "El expediente quedó en revisión; los datos faltantes pueden completarse con «Editar datos»." });
    setF({ nuevo: "" });
    router.push(`/clientes/${id}`);
  };

  return (
    <div className="anim-fade">
      <PageHeader title="Clientes" subtitle="Directorio por empresa: un cliente puede tener varios créditos. El mismo nombre en otra empresa es un expediente independiente." actions={canWrite ? <Button variant="primary" icon={Plus} onClick={() => setF({ nuevo: "1" })}>Nuevo cliente</Button> : undefined} />
      <ConsolidatedNotice className="mb-3" />
      <Card className="p-4">
        <FilterBar className="mb-4">
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Nombre, clave de Express (P0063), RFC o id. heredado…" />
          <MiniSelect label="Tipo de persona" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todas" }, { value: "Persona física", label: "Persona física" }, { value: "Persona moral", label: "Persona moral" }]} />
          <span className="ml-auto self-center text-[13px] text-ink-2">{integer(rows.length)} clientes</span>
        </FilterBar>
        <DataTable<Row>
          caption="Directorio de clientes"
          rows={rows}
          rowKey={(r) => r.client.id}
          onRowClick={(r) => router.push(`/clientes/${r.client.id}`)}
          initialSort={{ key: "key", dir: "asc" }}
          columns={[
            {
              key: "key",
              header: "Cliente",
              sort: (r) => r.client.key,
              render: (r) => (
                <div className="flex items-center gap-2.5">
                  <Avatar text={initials(r.client.name)} className="h-8 w-8 rounded-lg text-[11.5px]" />
                  <div>
                    <Link href={`/clientes/${r.client.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-ink hover:text-primary hover:underline">
                      {r.client.name}
                    </Link>
                    <p className="text-[11.5px] text-muted" title="Claves de expediente de Express (una por crédito) · clave interna de la persona en el sistema">
                      {r.keys.length ? <b className="font-mono text-ink-2">{r.keys.join(" · ")}</b> : "Sin expedientes"} <span className="text-muted">· interna {r.client.key}</span>
                    </p>
                  </div>
                </div>
              ),
            },
            ...(prefs.company === "consolidado" ? [{ key: "emp", header: "Empresa", sort: (r: Row) => r.client.companyId, render: (r: Row) => <CompanyBadge id={r.client.companyId} /> }] : []),
            { key: "leg", header: "Id. heredado", title: "Ilustrativo; se repite entre empresas", sort: (r) => r.client.legacyId ?? "", render: (r) => <span className="text-muted">{r.client.legacyId ?? "—"}</span> },
            { key: "tipo", header: "Tipo de persona", sort: (r) => r.client.personType, render: (r) => r.client.personType },
            { key: "docs", header: "Documentación", render: (r) => { const ok = r.client.documents.filter((d) => d.status === "Disponible" || d.status === "No aplica").length; return <span className={ok === r.client.documents.length ? "text-ok" : "text-warn"}>{ok}/{r.client.documents.length}</span>; } },
            { key: "cont", header: "Contacto", render: (r) => <span className="text-ink-2">{r.client.contact.mobile} · {r.client.contact.email}</span> },
            { key: "cred", header: "Créditos", align: "right", sort: (r) => r.credits, render: (r) => r.credits },
            { key: "saldo", header: "Saldo de capital", align: "right", sort: (r) => r.balance, render: (r) => <span className="font-semibold">{money(r.balance)}</span> },
            { key: "ult", header: "Última operación", sort: (r) => r.last ?? "", render: (r) => fdate(r.last) },
            { key: "st", header: "Estatus", render: (r) => (r.credits ? <StatusBadge status={r.status} /> : <Badge>Sin créditos</Badge>) },
          ]}
        />
      </Card>

      <Drawer
        open={open}
        onOpenChange={(o) => !o && setF({ nuevo: "" })}
        title="Nuevo cliente"
        description="Captura los datos del cliente."
        width="max-w-[560px]"
        footer={
          <>
            <Button onClick={() => setF({ nuevo: "" })}>Cancelar</Button>
            <Button variant="primary" onClick={save}>
              Guardar cliente
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          <section>
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.05em] text-muted">Generales</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Nombre o razón social" required className="sm:col-span-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={nameErr} />
              <SelectField label="Tipo de persona" value={form.personType} onChange={(e) => setForm({ ...form, personType: e.target.value as PersonType })}>
                <option>Persona física</option>
                <option>Persona moral</option>
              </SelectField>
              <TextField label="RFC (se enmascara)" value={form.rfc} onChange={(e) => setForm({ ...form, rfc: e.target.value })} />
              {form.personType === "Persona física" && <TextField label="CURP (se enmascara)" value={form.curp} onChange={(e) => setForm({ ...form, curp: e.target.value })} />}
            </div>
          </section>
          <section>
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.05em] text-muted">Contacto</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Celular / WhatsApp" placeholder="33 **** 0000" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
              <TextField label="Correo" type="email" placeholder="nombre@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
          </section>
          <section>
            <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.05em] text-muted">Domicilio</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Calle y número" className="sm:col-span-2" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
              <TextField label="Colonia" value={form.colony} onChange={(e) => setForm({ ...form, colony: e.target.value })} />
              <TextField label="Municipio" value={form.municipality} onChange={(e) => setForm({ ...form, municipality: e.target.value })} />
              <TextField label="Estado" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              <TextField label="CP" value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} />
            </div>
          </section>
          <TextArea label="Observaciones" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Drawer>
    </div>
  );
}
