"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, Notice, PageHeader, SelectField, StatusBadge, TextField } from "@/components/ui";
import { ROLES_LIST } from "@/lib/demo-data";
import { fdate } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { DemoUser, Role } from "@/lib/types";

export default function UsuariosPage() {
  const { state, actions } = useDemo();
  const toast = useToast();
  const [edit, setEdit] = useState<Partial<DemoUser> | null>(null);
  const [tried, setTried] = useState(false);
  const [viewRole, setViewRole] = useState<Role>("Administrador");

  const save = () => {
    setTried(true);
    if (!edit?.name || !edit.username || !edit.email?.endsWith("@example.com")) return;
    actions.upsertUser({ id: edit.id, name: edit.name, username: edit.username, email: edit.email, role: (edit.role ?? "Consulta/Dirección") as Role, status: edit.status ?? "Activo" });
    toast({ title: "Simulación completada", body: "Usuario guardado en la demostración (sin contraseñas)." });
    setEdit(null);
    setTried(false);
  };

  return (
    <div className="anim-fade">
      <PageHeader
        title="Usuarios"
        subtitle="Administración de usuarios de ejemplo"
        meta={<Badge tone="warn">Roles de ejemplo por validar</Badge>}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setEdit({ role: "Operación", status: "Activo", email: "@example.com" })}>
            Nuevo usuario
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="p-4">
          <DataTable<DemoUser>
            caption="Usuarios"
            rows={state.users}
            rowKey={(u) => u.id}
            paginate={false}
            columns={[
              { key: "u", header: "Usuario", render: (u) => <span className="font-semibold">{u.username}</span> },
              { key: "n", header: "Nombre", render: (u) => u.name },
              { key: "r", header: "Rol", render: (u) => <Badge tone="info">{u.role}</Badge> },
              { key: "e", header: "Correo", render: (u) => <span className="text-ink-2">{u.email}</span> },
              { key: "s", header: "Estado", render: (u) => <StatusBadge status={u.status} /> },
              { key: "c", header: "Alta", render: (u) => fdate(u.createdAt) },
              { key: "l", header: "Última actividad (ficticia)", render: (u) => <span className="text-ink-2">{u.lastActivity}</span> },
              { key: "a", header: <span className="sr-only">Editar</span>, align: "right", render: (u) => <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(u)} aria-label={`Editar ${u.username}`}>Editar</Button> },
            ]}
          />
        </Card>
        <Card className="h-fit p-4">
          <p className="text-[14px] font-semibold">Vista por rol</p>
          <p className="mt-0.5 text-[12.5px] text-muted">Simula qué botones vería cada rol. No es un control de seguridad.</p>
          <SelectField label="Rol" className="mt-3" value={viewRole} onChange={(e) => setViewRole(e.target.value as Role)}>
            {ROLES_LIST.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </SelectField>
          <ul className="mt-3 space-y-1.5 text-[12.5px]">
            {Object.entries(state.permissions[viewRole]).map(([mod, p]) => (
              <li key={mod} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-1.5">
                <span>{mod}</span>
                <span className="text-muted">{p.ver ? [p.crear && "crear", p.editar && "editar", p.exportar && "exportar", p.configurar && "configurar"].filter(Boolean).join(" · ") || "solo ver" : "sin acceso"}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Drawer
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit?.id ? "Editar usuario" : "Nuevo usuario"}
        description="Sin contraseñas: la autenticación real corresponde al sistema definitivo."
        footer={
          <>
            <Button onClick={() => setEdit(null)}>Cancelar</Button>
            <Button variant="primary" onClick={save}>
              Guardar (demo)
            </Button>
          </>
        }
      >
        {edit && (
          <div className="grid gap-3">
            <TextField label="Nombre" required value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} error={tried && !edit.name ? "Requerido." : undefined} />
            <TextField label="Usuario" required value={edit.username ?? ""} onChange={(e) => setEdit({ ...edit, username: e.target.value })} error={tried && !edit.username ? "Requerido." : undefined} />
            <TextField label="Correo (dominio example.com)" required value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} error={tried && !edit.email?.endsWith("@example.com") ? "Usa un correo @example.com." : undefined} />
            <SelectField label="Rol" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}>
              {ROLES_LIST.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </SelectField>
            <SelectField label="Estado" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as DemoUser["status"] })}>
              <option>Activo</option>
              <option>Suspendido</option>
            </SelectField>
            <Notice>Roles de ejemplo por validar; no representan los roles vigentes de Apsara.</Notice>
          </div>
        )}
      </Drawer>
    </div>
  );
}
