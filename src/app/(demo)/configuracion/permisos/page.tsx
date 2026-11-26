"use client";

import { useEffect, useState } from "react";
import { Lock, Save } from "lucide-react";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, Notice, PageHeader, Segmented, Switch } from "@/components/ui";
import { PERMISSION_MODULES, ROLES_LIST, SENSITIVE_MODULES } from "@/lib/demo-data";
import { cn } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { PermissionAction, PermissionMatrix, Role } from "@/lib/types";

const ACTIONS: { k: PermissionAction; l: string }[] = [
  { k: "ver", l: "Ver" },
  { k: "crear", l: "Crear" },
  { k: "editar", l: "Editar" },
  { k: "exportar", l: "Exportar" },
  { k: "configurar", l: "Configurar" },
];

export default function PermisosPage() {
  const { state, actions } = useDemo();
  const toast = useToast();
  const [role, setRole] = useState<Role>("Operación");
  const [draft, setDraft] = useState<PermissionMatrix>(state.permissions);
  useEffect(() => setDraft(state.permissions), [state.permissions]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(state.permissions);

  return (
    <div className="anim-fade">
      <PageHeader
        title="Permisos"
        subtitle="Matriz visual por módulo y acción"
        meta={<Badge tone="warn">Permisos ilustrativos</Badge>}
        actions={
          <Button
            variant="primary"
            icon={Save}
            disabled={!dirty}
            onClick={() => {
              actions.setPermissions(draft);
              toast({ title: "Simulación completada", body: "Permisos guardados en la demostración." });
            }}
          >
            Guardar cambios
          </Button>
        }
      />
      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Rol" value={role} onChange={setRole} options={ROLES_LIST.map((r) => ({ value: r, label: r }))} />
          {dirty && <Badge tone="info">Cambios sin guardar</Badge>}
        </div>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-[13px]">
            <caption className="sr-only">Matriz de permisos para {role}</caption>
            <thead className="bg-[#f6f8f9] text-[12px] text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-semibold">Módulo</th>
                {ACTIONS.map((a) => (
                  <th key={a.k} scope="col" className="px-4 py-3 text-center font-semibold">
                    {a.l}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_MODULES.map((mod) => {
                const sensitive = SENSITIVE_MODULES.includes(mod);
                return (
                  <tr key={mod} className={cn("border-t border-line-soft", sensitive && "bg-warn-bg/30")}>
                    <th scope="row" className="px-4 py-2.5 text-left font-medium text-ink">
                      <span className="flex items-center gap-2">
                        {mod}
                        {sensitive && (
                          <Badge tone="warn" icon={Lock}>
                            Acción financiera sensible
                          </Badge>
                        )}
                      </span>
                    </th>
                    {ACTIONS.map((a) => (
                      <td key={a.k} className="px-4 py-2.5 text-center">
                        <span className="inline-flex">
                          <Switch
                            label={`${a.l} en ${mod} para ${role}`}
                            checked={draft[role][mod][a.k]}
                            disabled={role === "Administrador"}
                            onChange={(v) => setDraft((d) => ({ ...d, [role]: { ...d[role], [mod]: { ...d[role][mod], [a.k]: v } } }))}
                          />
                        </span>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Notice className="mt-4">Permisos ilustrativos; la autorización real será responsabilidad del backend definitivo. El rol Administrador se muestra con acceso total y no es editable.</Notice>
      </Card>
    </div>
  );
}
