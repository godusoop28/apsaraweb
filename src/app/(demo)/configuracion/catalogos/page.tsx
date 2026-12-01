"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, Building2, Pencil, Plus } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, Field, Input, Notice, PageHeader, SelectField, StatusBadge, Switch, TextArea, TextField } from "@/components/ui";
import { CATALOG_META } from "@/lib/demo-data";
import { cn } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { CatalogItem, CatalogName, CompanyProfile } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

const NAMES = Object.keys(CATALOG_META) as CatalogName[];

function CompanyProfiles() {
  const { fullState, actions, canWrite } = useDemo();
  const toast = useToast();
  const [edit, setEdit] = useState<CompanyProfile | null>(null);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {fullState.companies.map((c) => (
        <Card key={c.id} className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-primary" aria-hidden />
              <p className="text-[14px] font-semibold">{c.name}</p>
              <CompanyBadge id={c.id} />
            </div>
            <Badge tone="warn">{c.configurationStatus === "pending-validation" ? "Pendiente de validación" : "Demo"}</Badge>
          </div>
          <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px]">
            {[
              ["Prefijo de folios", c.folioPrefix],
              ["Caja física", c.cashEnabled ? "Habilitada" : "No habilitada"],
              ["Campos fiscales (IVA)", c.taxFieldsEnabled ? "Visibles (opcionales)" : "Ocultos"],
              ["Retenciones", c.withholdingFieldsEnabled ? "Visibles (opcionales)" : "Ocultas"],
              ["Factor IVA ilustrativo", c.demoVatPct === null ? "Sin definir" : `${c.demoVatPct}% (ilustrativo)`],
              ["Factor retención ilustrativo", c.demoWithholdingPct === null ? "Sin definir" : `${c.demoWithholdingPct}% (ilustrativo)`],
              ["Forma de pago predeterminada", c.defaultPaymentMethod === "efectivo" ? "Efectivo" : "Transferencia"],
            ].map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[11.5px] text-ink-2">{c.notes}</p>
          {canWrite && (
            <Button size="sm" icon={Pencil} className="mt-2" onClick={() => setEdit({ ...c })}>
              Editar perfil (simulación)
            </Button>
          )}
        </Card>
      ))}
      <Drawer
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={`Perfil de ${edit?.shortName ?? ""}`}
        description="Configuración provisional modificable; no define reglas fiscales."
        footer={
          edit && (
            <>
              <Button onClick={() => setEdit(null)}>Cancelar</Button>
              <Button
                variant="primary"
                onClick={() => {
                  actions.updateCompany(edit.id, edit);
                  toast({ title: "Perfil actualizado (simulación)", body: "Las pantallas se adaptan al nuevo perfil." });
                  setEdit(null);
                }}
              >
                Guardar
              </Button>
            </>
          )
        }
      >
        {edit && (
          <div className="grid gap-3 text-[13px]">
            {(
              [
                ["cashEnabled", "Caja física habilitada"],
                ["taxFieldsEnabled", "Mostrar campos de IVA (opcionales)"],
                ["withholdingFieldsEnabled", "Mostrar campos de retención (opcionales)"],
              ] as [keyof CompanyProfile, string][]
            ).map(([k, l]) => (
              <label key={k} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                {l}
                <Switch label={l} checked={!!edit[k]} onChange={(v) => setEdit({ ...edit, [k]: v })} />
              </label>
            ))}
            <Field label="Factor IVA ilustrativo (%) · vacío = sin definir" htmlFor="vat">
              <Input id="vat" inputMode="decimal" value={edit.demoVatPct ?? ""} onChange={(e) => setEdit({ ...edit, demoVatPct: e.target.value === "" ? null : Number(e.target.value.replace(/[^0-9.]/g, "")) })} />
            </Field>
            <Field label="Factor retención ilustrativo (%) · vacío = sin definir" htmlFor="wh">
              <Input id="wh" inputMode="decimal" value={edit.demoWithholdingPct ?? ""} onChange={(e) => setEdit({ ...edit, demoWithholdingPct: e.target.value === "" ? null : Number(e.target.value.replace(/[^0-9.]/g, "")) })} />
            </Field>
            <SelectField label="Forma de pago predeterminada" value={edit.defaultPaymentMethod} onChange={(e) => setEdit({ ...edit, defaultPaymentMethod: e.target.value as CompanyProfile["defaultPaymentMethod"] })}>
              <option value="efectivo">Efectivo</option>
              <option value="transferencia">Transferencia</option>
            </SelectField>
            <Notice tone="warn">Los factores son números que el usuario captura para ilustrar la pantalla; no son porcentajes fiscales reales ni reglas del negocio. Sólo afectan tablas generadas después del cambio.</Notice>
          </div>
        )}
      </Drawer>
    </div>
  );
}

export default function CatalogosPage() {
  const { fullState, prefs, actions, canWrite } = useDemo();
  const toast = useToast();
  const [f, setF] = useQueryState({ cat: "empresas" });
  const cat = (NAMES.includes(f.cat as CatalogName) ? f.cat : "empresas") as CatalogName;
  const [edit, setEdit] = useState<(Omit<CatalogItem, "id"> & { id?: string }) | null>(null);
  const items = fullState.catalogs[cat].filter((i) => prefs.company === "consolidado" || i.companyId === "ambas" || i.companyId === prefs.company);
  const meta = CATALOG_META[cat];

  return (
    <div className="anim-fade">
      <PageHeader title="Catálogos" subtitle="Catálogos operativos editables mediante simulación local · las claves heredadas son identificadores de ejemplo" />
      <div className="grid gap-3 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="h-fit p-1.5">
          <ul>
            {NAMES.map((n) => (
              <li key={n}>
                <button type="button" onClick={() => setF({ cat: n })} className={cn("flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-[13px]", n === cat ? "bg-primary-soft font-semibold text-primary" : "text-ink hover:bg-canvas")}>
                  {CATALOG_META[n].label}
                  <span className="text-[11px] text-muted">{fullState.catalogs[n].length}</span>
                </button>
              </li>
            ))}
            <li className="mt-1 border-t border-line-soft pt-1">
              <Link href="/tesoreria/bancos" className="flex rounded-lg px-3 py-1.5 text-[13px] text-ink hover:bg-canvas">
                Bancos → Tesorería
              </Link>
              <Link href="/tesoreria/cuentas" className="flex rounded-lg px-3 py-1.5 text-[13px] text-ink hover:bg-canvas">
                Cuentas → Tesorería
              </Link>
            </li>
          </ul>
        </Card>
        <div className="space-y-3">
          <Card className="p-3">
            <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 text-[14px] font-semibold">
                  <BookOpen size={15} className="text-primary" aria-hidden /> {meta.label}
                </p>
                <p className="text-[12px] text-muted">{meta.description}</p>
              </div>
              {canWrite && cat !== "empresas" && (
                <Button size="sm" variant="primary" icon={Plus} onClick={() => setEdit({ companyId: prefs.company === "consolidado" ? "ambas" : prefs.company, key: "", name: "", legacyKey: "", status: "Pendiente de aprobación", notes: "" })}>
                  Agregar
                </Button>
              )}
            </div>
            {meta.scopeNote && (
              <Notice tone="warn" className="mb-2">
                {meta.scopeNote}
              </Notice>
            )}
            <DataTable<CatalogItem>
              caption={meta.label}
              rows={items}
              rowKey={(i) => i.id}
              paginate={false}
              columns={[
                { key: "k", header: "Clave", render: (i) => <span className="font-semibold">{i.key}</span> },
                { key: "n", header: "Nombre", render: (i) => i.name },
                { key: "e", header: "Empresa", render: (i) => (i.companyId === "ambas" ? <Badge tone="neutral">Ambas</Badge> : <CompanyBadge id={i.companyId} />) },
                { key: "l", header: "Clave heredada (ejemplo)", title: "Ilustrativa; puede repetirse entre empresas", render: (i) => <span className="text-muted">{i.legacyKey || "—"}</span> },
                { key: "s", header: "Estatus", render: (i) => <StatusBadge status={i.status === "Activo" ? "Activo" : i.status === "Inactivo" ? "Suspendido" : "En revisión"} label={i.status} /> },
                { key: "o", header: "Observaciones", render: (i) => <span className="block max-w-[320px] truncate text-ink-2">{i.notes || "—"}</span> },
                ...(canWrite && cat !== "empresas" ? [{ key: "ed", header: <span className="sr-only">Editar</span>, render: (i: CatalogItem) => <Button size="sm" variant="ghost" icon={Pencil} aria-label={`Editar ${i.key}`} onClick={() => setEdit({ ...i })}>Editar</Button> }] : []),
              ]}
            />
            <p className="mt-2 text-[11.5px] text-muted">No se asignan significados definitivos a partidas, claves contables ni relaciones no confirmadas. No se modela nómina ni recursos humanos.</p>
          </Card>
          {cat === "empresas" && <CompanyProfiles />}
        </div>
      </div>
      <Drawer
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit?.id ? "Editar elemento" : "Agregar elemento"}
        description={meta.label}
        footer={
          edit && (
            <>
              <Button onClick={() => setEdit(null)}>Cancelar</Button>
              <Button
                variant="primary"
                disabled={!edit.key.trim() || !edit.name.trim()}
                onClick={() => {
                  actions.upsertCatalogItem(cat, edit);
                  toast({ title: "Catálogo actualizado (simulación)" });
                  setEdit(null);
                }}
              >
                Guardar
              </Button>
            </>
          )
        }
      >
        {edit && (
          <div className="grid gap-3">
            <TextField label="Clave" required value={edit.key} onChange={(e) => setEdit({ ...edit, key: e.target.value })} />
            <TextField label="Nombre" required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            <SelectField label="Empresa" value={edit.companyId} onChange={(e) => setEdit({ ...edit, companyId: e.target.value as CatalogItem["companyId"] })}>
              <option value="ambas">Ambas</option>
              <option value="apsara">APSARA</option>
              <option value="ashir">ASHIR</option>
            </SelectField>
            <TextField label="Clave heredada (ejemplo)" value={edit.legacyKey ?? ""} onChange={(e) => setEdit({ ...edit, legacyKey: e.target.value })} />
            <SelectField label="Estatus" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as CatalogItem["status"] })}>
              <option>Activo</option>
              <option>Inactivo</option>
              <option>Pendiente de aprobación</option>
            </SelectField>
            <TextArea label="Observaciones" value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} />
          </div>
        )}
      </Drawer>
    </div>
  );
}
