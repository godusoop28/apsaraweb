"use client";

import { useEffect, useState } from "react";
import { Lock, Save } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, Notice, PageHeader, Select, Switch } from "@/components/ui";
import { PERMISSION_ACTIONS, PERMISSION_MODULES, ROLES_LIST, SENSITIVE_MODULES } from "@/lib/config";
import { cn } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { CompanyId, PermissionMatrix, Role } from "@/lib/types";

export default function PermisosPage() {
  const { fullState: state, actions } = useDemo();
  const toast = useToast();
  const [role, setRole] = useState<Role>("Cobranza");
  const [draft, setDraft] = useState<PermissionMatrix>(state.permissions);
  useEffect(() => setDraft(state.permissions), [state.permissions]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.permissions);
  const companies: CompanyId[] = ["apsara", "ashir"];

  return (
    <div className="anim-fade">
      <PageHeader
        title="Roles y permisos"
        subtitle="Permisos por empresa, módulo y acción · roles propuestos, no definitivos"
        meta={<Badge tone="warn">Simulación visual: no es una medida de seguridad</Badge>}
        actions={
          <Button
            size="sm"
            variant="primary"
            icon={Save}
            disabled={!dirty}
            onClick={() => {
              actions.setPermissions(draft);
              toast({ title: "Permisos guardados", body: "La matriz se aplica en el servidor a lecturas y escrituras." });
            }}
          >
            Guardar cambios
          </Button>
        }
      />
      <div className="grid gap-3 2xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card className="p-3">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <div className="flex items-end gap-2">
              <label className="text-[12px] text-muted" htmlFor="rol">
                Rol propuesto
              </label>
              <Select id="rol" className="h-9 w-[220px]" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLES_LIST.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </div>
            {dirty && <Badge tone="info">Cambios sin guardar</Badge>}
          </div>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-[12.5px]">
              <caption className="sr-only">Matriz de permisos para {role}</caption>
              <thead className="sticky top-0 bg-[#f6f8f9] text-[11px] text-ink-2">
                <tr>
                  <th scope="col" className="px-3 py-2 text-left font-semibold">
                    Módulo
                  </th>
                  {PERMISSION_ACTIONS.map((a) => (
                    <th key={a.key} scope="col" className="px-2 py-2 text-center font-semibold">
                      {a.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_MODULES.map((mod) => {
                  const sensitive = SENSITIVE_MODULES.includes(mod);
                  return (
                    <tr key={mod} className={cn("border-t border-line-soft", sensitive && "bg-warn-bg/30")}>
                      <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-left font-medium text-ink">
                        <span className="flex items-center gap-1.5">
                          {mod}
                          {sensitive && <Lock size={12} className="text-warn" aria-label="Acción financiera sensible" />}
                        </span>
                      </th>
                      {PERMISSION_ACTIONS.map((a) => (
                        <td key={a.key} className="px-2 py-1.5 text-center">
                          <span className="inline-flex">
                            <Switch label={`${a.label} en ${mod} para ${role}`} checked={draft[role][mod][a.key]} disabled={role === "Administrador"} onChange={(v) => setDraft((d) => ({ ...d, [role]: { ...d[role], [mod]: { ...d[role][mod], [a.key]: v } } }))} />
                          </span>
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Notice className="mt-2">Los permisos del frontend sólo ilustran qué vería cada perfil. La autorización real será responsabilidad del API Spring Boot. El rol Administrador no es editable.</Notice>
        </Card>
        <Card className="h-fit p-3">
          <p className="text-[13.5px] font-semibold">Acceso por empresa</p>
          <p className="text-[12px] text-muted">Qué empresas puede operar cada usuario y si puede consultar el consolidado.</p>
          <div className="mt-2 overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-[12px]">
              <caption className="sr-only">Acceso por empresa</caption>
              <thead className="bg-[#f6f8f9] text-[11px] text-ink-2">
                <tr>
                  <th className="px-2.5 py-2 text-left font-semibold">Usuario</th>
                  {companies.map((c) => (
                    <th key={c} className="px-2 py-2 text-center font-semibold">
                      <CompanyBadge id={c} />
                    </th>
                  ))}
                  <th className="px-2 py-2 text-center font-semibold">Consolidado</th>
                </tr>
              </thead>
              <tbody>
                {state.users.map((u) => (
                  <tr key={u.id} className="border-t border-line-soft">
                    <td className="px-2.5 py-1.5">
                      <span className="block font-medium">{u.username}</span>
                      <span className="text-[11px] text-muted">{u.role}</span>
                    </td>
                    {companies.map((c) => (
                      <td key={c} className="px-2 py-1.5 text-center">
                        <span className="inline-flex">
                          <Switch label={`${u.username} opera ${c}`} checked={u.companies.includes(c)} onChange={(v) => actions.upsertUser({ ...u, companies: v ? [...u.companies, c] : u.companies.filter((x) => x !== c) })} />
                        </span>
                      </td>
                    ))}
                    <td className="px-2 py-1.5 text-center">
                      <span className="inline-flex">
                        <Switch label={`${u.username} consulta consolidado`} checked={u.consolidatedAccess} onChange={(v) => actions.upsertUser({ ...u, consolidatedAccess: v })} />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11.5px] text-muted">El consolidado siempre es de sólo consulta, aun con acceso habilitado.</p>
        </Card>
      </div>
    </div>
  );
}
