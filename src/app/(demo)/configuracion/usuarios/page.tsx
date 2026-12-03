"use client";

import { useState } from "react";
import { KeyRound, Pencil, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { DataTable } from "@/components/data-table";
import { Drawer, useToast } from "@/components/overlay";
import { Badge, Button, Card, Notice, PageHeader, SelectField, StatusBadge, TextField } from "@/components/ui";
import { ROLES_LIST } from "@/lib/config";
import { fdate } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { CompanyId, DemoUser, Role } from "@/lib/types";
import { CompanyBadge } from "@/components/company";

export default function UsuariosPage() {
  const { fullState: state, reload, session } = useDemo();
  const toast = useToast();
  const [edit, setEdit] = useState<(Partial<DemoUser> & { password?: string }) | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [reset, setReset] = useState<{ user: DemoUser; password: string } | null>(null);
  const [viewRole, setViewRole] = useState<Role>("Administrador");
  const isAdmin = session.user?.role === "Administrador";
  const emailOk = (e?: string) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  const save = async () => {
    setTried(true);
    setErr(null);
    if (!edit?.name || !edit.username || !emailOk(edit.email) || (!edit.id && !edit.password)) return;
    const body = { name: edit.name, email: edit.email ?? "", role: (edit.role ?? "Consulta") as Role, status: edit.status ?? "Activo", companies: edit.companies ?? ["apsara"], consolidatedAccess: edit.consolidatedAccess ?? false };
    setBusy(true);
    try {
      if (edit.id) await api(`/users/${edit.id}`, { method: "PATCH", body });
      else await api("/users", { body: { ...body, username: edit.username.trim().toLowerCase(), password: edit.password, mustChangePassword: true } });
      await reload();
      toast({ title: edit.id ? "Usuario actualizado" : "Usuario creado", body: edit.id ? edit.username : "Deberá cambiar su contraseña al entrar por primera vez." });
      setEdit(null);
      setTried(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo guardar");
    } finally {
      setBusy(false);
    }
  };

  const doReset = async () => {
    if (!reset) return;
    setBusy(true);
    setErr(null);
    try {
      await api(`/users/${reset.user.id}/reset-password`, { body: { password: reset.password } });
      toast({ title: "Contraseña restablecida", body: `${reset.user.username} deberá cambiarla al entrar.` });
      setReset(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "No se pudo restablecer");
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) return <Notice>Sólo un administrador puede gestionar usuarios.</Notice>;

  return (
    <div className="anim-fade">
      <PageHeader
        title="Usuarios"
        subtitle="Cuentas de acceso, roles y empresas asignadas"
        meta={<Badge tone="info">{state.users.length} usuarios</Badge>}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => setEdit({ role: "Cobranza", status: "Activo", email: "", companies: ["apsara"], consolidatedAccess: false })}>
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
              { key: "emp", header: "Empresas", render: (u) => <span className="flex gap-1">{u.companies.map((c) => <CompanyBadge key={c} id={c} />)}</span> },
              { key: "con", header: "Consolidado", render: (u) => (u.consolidatedAccess ? <Badge tone="neutral">Consulta</Badge> : "—") },
              { key: "e", header: "Correo", render: (u) => <span className="text-ink-2">{u.email}</span> },
              { key: "s", header: "Estado", render: (u) => <StatusBadge status={u.status} /> },
              { key: "c", header: "Alta", render: (u) => fdate(u.createdAt) },
              { key: "l", header: "Última actividad", render: (u) => <span className="text-ink-2">{u.lastActivity}</span> },
              { key: "a", header: <span className="sr-only">Editar</span>, align: "right", render: (u) => (
                  <span className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" icon={KeyRound} onClick={() => { setErr(null); setReset({ user: u, password: "" }); }} aria-label={`Restablecer contraseña de ${u.username}`}>Contraseña</Button>
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => { setErr(null); setEdit(u); }} aria-label={`Editar ${u.username}`}>Editar</Button>
                  </span>
                ) },
            ]}
          />
        </Card>
        <Card className="h-fit p-4">
          <p className="text-[14px] font-semibold">Vista por rol</p>
          <p className="mt-0.5 text-[12.5px] text-muted">Permisos efectivos de cada rol; el servidor los aplica en cada operación.</p>
          <SelectField label="Rol" className="mt-3" value={viewRole} onChange={(e) => setViewRole(e.target.value as Role)}>
            {ROLES_LIST.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </SelectField>
          <ul className="mt-3 space-y-1.5 text-[12.5px]">
            {Object.entries(state.permissions[viewRole]).map(([mod, p]) => (
              <li key={mod} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-1.5">
                <span>{mod}</span>
                <span className="text-right text-muted">{p.consultar ? [p.crear && "crear", p.editar && "editar", p.registrar && "registrar", p.autorizar && "autorizar", p.cancelar && "cancelar", p.exportar && "exportar", p.administrar && "administrar"].filter(Boolean).join(" · ") || "sólo consultar" : "sin acceso"}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Drawer
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit?.id ? "Editar usuario" : "Nuevo usuario"}
        description="La contraseña se guarda cifrada (Argon2id); nadie puede verla después."
        footer={
          <>
            <Button onClick={() => setEdit(null)}>Cancelar</Button>
            <Button variant="primary" onClick={save} disabled={busy}>
              {busy ? "Guardando…" : "Guardar"}
            </Button>
          </>
        }
      >
        {edit && (
          <div className="grid gap-3">
            <TextField label="Nombre" required value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} error={tried && !edit.name ? "Requerido." : undefined} />
            <TextField label="Usuario" required disabled={!!edit.id} autoComplete="off" value={edit.username ?? ""} onChange={(e) => setEdit({ ...edit, username: e.target.value })} error={tried && !edit.username ? "Requerido." : undefined} hint="Minúsculas, números, punto o guion (3 a 40)." />
            <TextField label="Correo" value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} error={tried && !emailOk(edit.email) ? "Correo inválido." : undefined} />
            {!edit.id && <TextField label="Contraseña temporal" type="password" required autoComplete="new-password" value={edit.password ?? ""} onChange={(e) => setEdit({ ...edit, password: e.target.value })} error={tried && !edit.password ? "Requerida." : undefined} hint="12+ caracteres con letras y números. Se le pedirá cambiarla al entrar." />}
            <SelectField label="Rol" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}>
              {ROLES_LIST.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </SelectField>
            <SelectField label="Estado" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value as DemoUser["status"] })}>
              <option>Activo</option>
              <option>Suspendido</option>
            </SelectField>
            <fieldset className="flex flex-wrap gap-3 text-[13px]">
              <legend className="mb-1 text-[12.5px] font-medium text-ink-2">Empresas que puede operar</legend>
              {(["apsara", "ashir"] as CompanyId[]).map((c) => (
                <label key={c} className="flex items-center gap-1.5">
                  <input type="checkbox" className="h-4 w-4 accent-[#087F65]" checked={(edit.companies ?? []).includes(c)} onChange={(e) => setEdit({ ...edit, companies: e.target.checked ? [...(edit.companies ?? []), c] : (edit.companies ?? []).filter((x) => x !== c) })} />
                  <CompanyBadge id={c} />
                </label>
              ))}
              <label className="flex items-center gap-1.5">
                <input type="checkbox" className="h-4 w-4 accent-[#087F65]" checked={!!edit.consolidatedAccess} onChange={(e) => setEdit({ ...edit, consolidatedAccess: e.target.checked })} />
                Consulta consolidada
              </label>
            </fieldset>
            {err && <Notice tone="bad">{err}</Notice>}
          </div>
        )}
      </Drawer>
      <Drawer
        open={!!reset}
        onOpenChange={(o) => !o && setReset(null)}
        title="Restablecer contraseña"
        description={reset ? `Usuario ${reset.user.username}: se cerrarán sus sesiones y deberá cambiarla al entrar.` : ""}
        footer={
          <>
            <Button onClick={() => setReset(null)}>Cancelar</Button>
            <Button variant="primary" onClick={doReset} disabled={busy || !reset?.password}>Restablecer</Button>
          </>
        }
      >
        {reset && (
          <div className="grid gap-3">
            <TextField label="Contraseña temporal" type="password" autoComplete="new-password" value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value })} hint="12+ caracteres con letras y números." />
            {err && <Notice tone="bad">{err}</Notice>}
          </div>
        )}
      </Drawer>
    </div>
  );
}
