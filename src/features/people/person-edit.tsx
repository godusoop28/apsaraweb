"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Modal, useToast } from "@/components/overlay";
import { Button, Notice, SelectField, TextArea, TextField } from "@/components/ui";
import { useDemo } from "@/lib/store";
import type { Address, Client, Contact, EmploymentProfile, Investor, InvestorBeneficiary } from "@/lib/types";

/**
 * Edición de datos de una persona (Express: Modificar.Cliente abre Clientes1 y Modificar.Inversor abre Inversores1
 * en modo edición). Sólo el nombre es obligatorio, como en Access (Nombre: requerido); los demás datos pueden
 * completarse después. No modifica créditos, inversiones, saldos ni movimientos.
 */
type Person = Client | Investor;
const emptyAddress: Address = { street: "", colony: "", municipality: "", state: "", zip: "" };
const emptyContact: Contact = { home: "", work: "", mobile: "", whatsapp: "", email: "" };
const emptyEmployment: EmploymentProfile = { education: "", occupation: "", experience: "", activity: "", company: "", industry: "", address: emptyAddress, phone: "", extension: "", website: "", email: "" };

export function PersonEditModal({ kind, person, open, onClose }: { kind: "client" | "investor"; person: Person; open: boolean; onClose: () => void }) {
  const { actions } = useDemo();
  const toast = useToast();
  const [f, setF] = useState<Person>(person);
  const [error, setError] = useState("");
  useEffect(() => {
    if (open) {
      setF(person);
      setError("");
    }
  }, [open, person]);

  const set = <K extends keyof Person>(k: K, v: Person[K]) => setF((x) => ({ ...x, [k]: v }) as Person);
  const contact = { ...emptyContact, ...f.contact };
  const address = { ...emptyAddress, ...f.address };
  const emp = { ...emptyEmployment, ...f.employment, address: { ...emptyAddress, ...f.employment?.address } };
  const inv = kind === "investor" ? (f as Investor) : null;
  const cli = kind === "client" ? (f as Client) : null;
  const bens = inv?.beneficiaries ?? [];
  const pctTotal = bens.reduce((x, b) => x + (Number(b.pct) || 0), 0);

  const save = () => {
    const base = {
      name: f.name,
      personType: f.personType,
      rfc: f.rfc,
      curp: f.curp,
      birthDate: f.birthDate || undefined,
      constitutionDate: f.constitutionDate || undefined,
      legalRep: f.legalRep,
      maritalStatus: f.maritalStatus,
      maritalRegime: f.maritalRegime,
      contact,
      address,
      employment: emp,
      notes: f.notes,
    };
    const r =
      kind === "investor"
        ? actions.updateInvestor(person.id, { ...base, sex: inv!.sex, status: inv!.status, beneficiaries: bens, economic: { ...{ annualSalaryCents: 0, bonusCents: 0, profitSharingCents: 0, otherIncomeCents: 0 }, ...inv!.economic } })
        : actions.updateClient(person.id, { ...base, sex: cli!.sex, status: cli!.status, birthPlace: cli!.birthPlace, spouse: cli!.spouse, dependents: cli!.dependents });
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    toast({ title: "Datos guardados", body: `${person.key}: cambios registrados en la bitácora.` });
    onClose();
  };

  const T = (label: string, value: string | undefined, on: (v: string) => void, props: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {}) => <TextField label={label} value={value ?? ""} onChange={(e) => on(e.target.value)} {...props} />;

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      size="lg"
      title={kind === "investor" ? "Editar inversionista" : "Editar cliente"}
      description={`${person.key} · los campos vacíos pueden completarse después`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Save} onClick={save} disabled={f.name.trim().length < 3}>
            Guardar cambios
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-[13px]">
        {error && <Notice tone="warn">{error}</Notice>}
        <section>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Identificación</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {T("Nombre", f.name, (v) => set("name", v), { className: "col-span-2", required: true })}
            <SelectField label="Tipo de persona" value={f.personType} onChange={(e) => set("personType", e.target.value as Person["personType"])}>
              <option>Persona física</option>
              <option>Persona moral</option>
            </SelectField>
            {T("RFC", f.rfc, (v) => set("rfc", v.toUpperCase()), { maxLength: 13 })}
            {T("CURP", f.curp, (v) => set("curp", v.toUpperCase()), { maxLength: 18 })}
            <SelectField label="Sexo" value={(inv ? inv.sex : cli?.sex) ?? ""} onChange={(e) => setF((x) => ({ ...x, sex: e.target.value || undefined }) as Person)}>
              <option value="">Sin capturar</option>
              <option>Mujer</option>
              <option>Hombre</option>
            </SelectField>
            <SelectField label="Status" value={(inv ? inv.status : cli?.status) ?? ""} onChange={(e) => setF((x) => ({ ...x, status: e.target.value }) as Person)}>
              {inv && <option value="">Sin capturar</option>}
              <option>Activo</option>
              <option>Inactivo</option>
              {cli && <option>En revisión</option>}
            </SelectField>
            {T("Fecha de nacimiento", f.birthDate, (v) => set("birthDate", v), { type: "date" })}
            {cli && T("Lugar de nacimiento", cli.birthPlace, (v) => setF((x) => ({ ...x, birthPlace: v }) as Person))}
            {f.personType === "Persona moral" && T("Fecha de constitución", f.constitutionDate, (v) => set("constitutionDate", v), { type: "date" })}
            {f.personType === "Persona moral" && T("Representante legal", f.legalRep, (v) => set("legalRep", v))}
            {T("Estado civil", f.maritalStatus, (v) => set("maritalStatus", v))}
            {cli && T("Cónyuge", cli.spouse, (v) => setF((x) => ({ ...x, spouse: v }) as Person))}
            {T("Régimen matrimonial", f.maritalRegime, (v) => set("maritalRegime", v))}
            {cli && T("Dependientes económicos", cli.dependents == null ? "" : String(cli.dependents), (v) => setF((x) => ({ ...x, dependents: v === "" ? undefined : Math.max(0, parseInt(v, 10) || 0) }) as Person), { inputMode: "numeric" })}
          </div>
        </section>
        <section>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Contacto</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {T("Teléfono casa", contact.home, (v) => set("contact", { ...contact, home: v }))}
            {T("Teléfono trabajo", contact.work, (v) => set("contact", { ...contact, work: v }))}
            {T("Celular", contact.mobile, (v) => set("contact", { ...contact, mobile: v }))}
            {T("WhatsApp", contact.whatsapp, (v) => set("contact", { ...contact, whatsapp: v }))}
            {T("Correo", contact.email, (v) => set("contact", { ...contact, email: v }), { type: "email", className: "col-span-2" })}
          </div>
        </section>
        <section>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Domicilio</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {T("Dirección", address.street, (v) => set("address", { ...address, street: v }), { className: "col-span-2" })}
            {T("Colonia", address.colony, (v) => set("address", { ...address, colony: v }))}
            {T("Municipio", address.municipality, (v) => set("address", { ...address, municipality: v }))}
            {T("Estado", address.state, (v) => set("address", { ...address, state: v }))}
            {T("C.P.", address.zip, (v) => set("address", { ...address, zip: v }), { maxLength: 5, inputMode: "numeric" })}
          </div>
        </section>
        <section>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">{kind === "investor" ? "Actividad económica" : "Información laboral"}</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {T("Formación", emp.education, (v) => set("employment", { ...emp, education: v }))}
            {T(kind === "investor" ? "Actividad" : "Ocupación", kind === "investor" ? emp.activity : emp.occupation, (v) => set("employment", kind === "investor" ? { ...emp, activity: v } : { ...emp, occupation: v }))}
            {T("Empresa", emp.company, (v) => set("employment", { ...emp, company: v }))}
            {T("Giro", emp.industry, (v) => set("employment", { ...emp, industry: v }))}
            {T("Teléfono de la empresa", emp.phone, (v) => set("employment", { ...emp, phone: v }))}
            {T("Correo de la empresa", emp.email, (v) => set("employment", { ...emp, email: v }))}
            {inv && T("Origen de los recursos", inv.economic?.fundsOrigin ?? "", (v) => setF((x) => ({ ...x, economic: { annualSalaryCents: 0, bonusCents: 0, profitSharingCents: 0, otherIncomeCents: 0, ...(x as Investor).economic, fundsOrigin: v } }) as Person), { className: "col-span-2" })}
          </div>
        </section>
        {inv && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Beneficiarios · suman {pctTotal} %</p>
              <Button size="sm" icon={Plus} disabled={bens.length >= 2} onClick={() => setF((x) => ({ ...x, beneficiaries: [...bens, { id: `bn-${person.id}-${Date.now()}`, name: "", relation: "", pct: 0, rfc: "", curp: "", address: emptyAddress, phones: "", whatsapp: "", email: "" } as InvestorBeneficiary] }) as Person)}>
                Agregar
              </Button>
            </div>
            <p className="mb-2 text-[11.5px] text-muted">Express registra hasta dos beneficiarios (NombreB1/B2, RelacionB1/B2, PorcentB1/B2). La suma no puede exceder 100 %.</p>
            {bens.map((b, i) => {
              const upd = (p: Partial<InvestorBeneficiary>) => setF((x) => ({ ...x, beneficiaries: bens.map((y, j) => (j === i ? { ...y, ...p } : y)) }) as Person);
              return (
                <div key={b.id} className="mb-2 grid grid-cols-[2fr_1fr_90px_36px] items-end gap-2">
                  <TextField label={`Beneficiario ${i + 1}`} value={b.name} onChange={(e) => upd({ name: e.target.value })} />
                  <TextField label="Relación" value={b.relation} onChange={(e) => upd({ relation: e.target.value })} />
                  <TextField label="%" inputMode="decimal" value={String(b.pct ?? "")} onChange={(e) => upd({ pct: Number(e.target.value.replace(/[^0-9.]/g, "")) || 0 })} />
                  <Button size="sm" aria-label={`Quitar beneficiario ${i + 1}`} icon={Trash2} onClick={() => setF((x) => ({ ...x, beneficiaries: bens.filter((_, j) => j !== i) }) as Person)} />
                </div>
              );
            })}
            {pctTotal > 100 && <Notice tone="warn">Los porcentajes suman {pctTotal} %: no pueden exceder 100 %.</Notice>}
          </section>
        )}
        <section>
          <TextArea label="Observaciones" rows={3} value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
        </section>
      </div>
    </Modal>
  );
}
