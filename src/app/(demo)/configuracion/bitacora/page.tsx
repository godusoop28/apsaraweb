"use client";

import { useMemo } from "react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { FilterBar, MiniSelect, SearchInput } from "@/components/filters";
import { Badge, Card, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { useDemo } from "@/lib/store";
import type { AuditEvent } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

export default function BitacoraPage() {
  const { state, prefs } = useDemo();
  const [f, setF] = useQueryState({ q: "", modulo: "", usuario: "", tipo: "" });
  const modules = Array.from(new Set(state.audit.map((a) => a.module))).sort();
  const users = Array.from(new Set(state.audit.map((a) => a.actor))).sort();
  const rows = useMemo(() => {
    const t = f.q.toLowerCase();
    return state.audit.filter((a) => (!f.modulo || a.module === f.modulo) && (!f.usuario || a.actor === f.usuario) && (!f.tipo || a.result === f.tipo) && (!t || [a.action, a.folio, a.detail].some((x) => x.toLowerCase().includes(t))));
  }, [state.audit, f.q, f.modulo, f.usuario, f.tipo]);

  return (
    <div className="anim-fade">
      <PageHeader title="Bitácora" subtitle={`Fecha, usuario, empresa, módulo, acción, folio, descripción y resultado · ${prefs.company === "consolidado" ? "todas las empresas" : `eventos de ${prefs.company.toUpperCase()} y del sistema`}`} meta={<Badge>{state.audit.length} eventos</Badge>} />
      <Card className="p-4">
        <FilterBar className="mb-4">
          <SearchInput value={f.q} onChange={(v) => setF({ q: v })} placeholder="Acción, folio o detalle…" />
          <MiniSelect label="Módulo" value={f.modulo} onChange={(v) => setF({ modulo: v })} options={[{ value: "", label: "Todos" }, ...modules.map((m) => ({ value: m, label: m }))]} />
          <MiniSelect label="Usuario" value={f.usuario} onChange={(v) => setF({ usuario: v })} options={[{ value: "", label: "Todos" }, ...users.map((m) => ({ value: m, label: m }))]} />
          <MiniSelect label="Tipo" value={f.tipo} onChange={(v) => setF({ tipo: v })} options={[{ value: "", label: "Todos" }, { value: "Éxito (demo)", label: "Éxito (demo)" }, { value: "Simulación", label: "Simulación" }, { value: "Consulta", label: "Consulta" }, { value: "Rechazado (demo)", label: "Rechazado (demo)" }]} />
        </FilterBar>
        <DataTable<AuditEvent>
          caption="Bitácora de operaciones"
          rows={rows}
          rowKey={(a) => a.id}
          pageSize={25}
          columns={[
            { key: "at", header: "Fecha / hora", sort: (a) => a.at, render: (a) => <span className="tnum">{a.at}</span> },
            { key: "u", header: "Usuario demo", render: (a) => a.actor },
            { key: "e", header: "Empresa", render: (a) => (a.companyId === "apsara" || a.companyId === "ashir" ? <CompanyBadge id={a.companyId} /> : <Badge tone="neutral">{a.companyId === "consolidado" ? "Consolidado" : "Sistema"}</Badge>) },
            { key: "m", header: "Módulo", render: (a) => <Badge tone="info">{a.module}</Badge> },
            { key: "ac", header: "Acción", render: (a) => <span className="font-medium">{a.action}</span> },
            { key: "f", header: "Folio", render: (a) => a.folio },
            { key: "d", header: "Detalle", render: (a) => <span className="block max-w-[320px] truncate text-ink-2">{a.detail}</span> },
            { key: "r", header: "Resultado", render: (a) => <StatusBadge status={a.result} /> },
          ]}
        />
        <Notice className="mt-3">Las acciones simuladas en la demo agregan eventos aquí. Esta bitácora es ilustrativa y no constituye evidencia inviolable.</Notice>
      </Card>
    </div>
  );
}
