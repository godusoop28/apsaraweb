"use client";

import { useMemo, useState } from "react";
import { FilePlus2, Pencil } from "lucide-react";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Select, TextArea } from "@/components/ui";
import { allTemplates } from "@/lib/actions";
import { useDemo } from "@/lib/store";
import { TEMPLATE_FIELDS, TEMPLATE_LABEL } from "@/lib/templates";
import type { CompanyId, DocTemplate, TemplateType } from "@/lib/types";
import { usePerm } from "@/lib/use-perm";
import { isOfficialType } from "@/lib/officialdocs";
import { WordTemplatesSection } from "@/features/documents/word-templates";

type Form = { type: TemplateType; companyId: CompanyId | "ambas"; title: string; body: string; requiredFields: string[]; status: "Borrador" | "Oficial" };

export default function PlantillasPage() {
  const { state, actions, prefs } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [confirmOfficial, setConfirmOfficial] = useState(false);
  const templates = useMemo(() => allTemplates(state), [state]);
  const canEdit = can("Plantillas", "administrar");
  const types = (Object.keys(TEMPLATE_LABEL) as TemplateType[]).filter((t) => !isOfficialType(t));
  const vars = useMemo(() => Array.from(new Set((form?.body.match(/\{\{\s*([a-z0-9_]+)\s*\}\}/g) ?? []).map((m) => m.replace(/[{}\s]/g, "")))), [form?.body]);
  const unknown = vars.filter((v) => !TEMPLATE_FIELDS[v]);

  const open = (t: DocTemplate) => {
    setConfirmOfficial(false);
    setForm({ type: t.type, companyId: prefs.company === "consolidado" ? "ambas" : t.companyId === "ambas" ? prefs.company : t.companyId, title: t.title, body: t.body, requiredFields: [...t.requiredFields], status: t.status });
  };
  const save = () => {
    if (!form) return;
    if (form.title.trim().length < 3 || form.body.trim().length < 10) return toast({ tone: "bad", title: "Completa el título y el texto" });
    if (unknown.length) return toast({ tone: "bad", title: "Variables desconocidas", body: unknown.join(", ") });
    if (form.status === "Oficial" && !confirmOfficial) return toast({ tone: "bad", title: "Confirma que el texto es el formato oficial entregado por la empresa" });
    const r = actions.saveTemplate({ ...form, title: form.title.trim(), requiredFields: form.requiredFields.filter((f) => vars.includes(f)) });
    if (r.ok) {
      toast({ title: "Plantilla guardada", body: "Se creó una nueva versión; los documentos ya generados conservan su versión." });
      setForm(null);
    } else toast({ tone: "bad", title: "No se guardó", body: r.reason });
  };

  return (
    <div className="anim-fade space-y-3">
      <PageHeader title="Plantillas documentales" subtitle="Formatos oficiales de Word de cada empresa · borradores estructurales de texto · versiones" />
      <WordTemplatesSection />
      <Notice tone="warn">
        Borradores estructurales de texto (SIN cláusulas legales): generan documentos de prueba sin validez contractual. Se ocultan en los expedientes cuando la empresa tiene incorporado el formato oficial de Word que los reemplaza.
      </Notice>
      <div className="grid gap-3 lg:grid-cols-2">
        {types.map((type) => {
          const list = templates.filter((t) => t.type === type).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          return (
            <Card key={type} className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[13.5px] font-semibold">{TEMPLATE_LABEL[type]}</p>
                {canEdit && list[0] && (
                  <Button size="sm" icon={FilePlus2} onClick={() => open(list[0])}>
                    Nueva versión
                  </Button>
                )}
              </div>
              <ul className="divide-y divide-line-soft text-[12.5px]">
                {list.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center gap-2 py-1.5">
                    <span className="font-medium">{t.version}</span>
                    <Badge tone={t.status === "Oficial" ? "ok" : "warn"}>{t.status}</Badge>
                    <span className="text-muted">{t.companyId === "ambas" ? "Ambas empresas" : t.companyId.toUpperCase()}</span>
                    <span className="ml-auto text-muted">
                      {t.updatedAt.slice(0, 10).split("-").reverse().join("/")} · {t.updatedBy}
                    </span>
                    {canEdit && (
                      <button type="button" aria-label="Editar como nueva versión" title="Editar como nueva versión" className="text-muted hover:text-primary" onClick={() => open(t)}>
                        <Pencil size={14} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Drawer
        open={!!form}
        onOpenChange={(o) => !o && setForm(null)}
        title={form ? `Nueva versión: ${TEMPLATE_LABEL[form.type]}` : ""}
        description="Guardar crea una versión nueva; las anteriores se conservan."
        width="max-w-[860px]"
        footer={
          <>
            <Button onClick={() => setForm(null)}>Cancelar</Button>
            <Button variant="primary" onClick={save}>
              Guardar versión
            </Button>
          </>
        }
      >
        {form && (
          <div className="grid gap-3 lg:grid-cols-[1fr_260px]">
            <div className="space-y-3">
              <Field label="Título">
                <Input value={form.title} maxLength={200} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Empresa">
                  <Select value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value as Form["companyId"] })}>
                    {prefs.company === "consolidado" ? <option value="ambas">Ambas empresas</option> : <option value={prefs.company}>{prefs.company.toUpperCase()}</option>}
                  </Select>
                </Field>
                <Field label="Estatus">
                  <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Form["status"] })}>
                    <option>Borrador</option>
                    <option>Oficial</option>
                  </Select>
                </Field>
              </div>
              {form.status === "Oficial" && (
                <label className="flex items-start gap-2 rounded-lg bg-warn-bg p-2 text-[12.5px]">
                  <input type="checkbox" checked={confirmOfficial} onChange={(e) => setConfirmOfficial(e.target.checked)} className="mt-0.5" />
                  Confirmo que este texto es el formato oficial entregado y autorizado por la empresa.
                </label>
              )}
              <TextArea label="Texto (# título, ## sección, - renglón, > nota; variables {{campo}})" value={form.body} rows={22} maxLength={60000} onChange={(e) => setForm({ ...form, body: e.target.value })} className="font-mono text-[12px]" />
              {unknown.length > 0 && <Notice tone="bad">Variables no reconocidas: {unknown.join(", ")}</Notice>}
            </div>
            <div>
              <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-ink-2">Variables usadas</p>
              <p className="mb-2 text-[11.5px] text-muted">Marca las obligatorias: un documento oficial no se genera si faltan.</p>
              <ul className="space-y-1 text-[12px]">
                {vars.filter((v) => TEMPLATE_FIELDS[v]).map((v) => (
                  <li key={v}>
                    <label className="flex items-start gap-2">
                      <input type="checkbox" className="mt-0.5" checked={form.requiredFields.includes(v)} onChange={(e) => setForm({ ...form, requiredFields: e.target.checked ? [...form.requiredFields, v] : form.requiredFields.filter((x) => x !== v) })} />
                      <span>
                        <code className="text-[11px]">{v}</code>
                        <span className="block text-muted">{TEMPLATE_FIELDS[v]}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <details className="mt-3 text-[12px]">
                <summary className="cursor-pointer font-semibold text-primary">Todas las variables disponibles</summary>
                <ul className="mt-1 max-h-[300px] space-y-0.5 overflow-auto">
                  {Object.entries(TEMPLATE_FIELDS).map(([k, l]) => (
                    <li key={k}>
                      <code className="text-[11px]">{`{{${k}}}`}</code> <span className="text-muted">{l}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
