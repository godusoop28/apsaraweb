"use client";

import { useEffect, useMemo, useState } from "react";
import { Database } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { Badge, Card, Notice, PageHeader, SelectField } from "@/components/ui";
import { api } from "@/lib/api";
import { integer } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { CompanyId } from "@/lib/types";
import { ExtrasReview } from "@/features/treasury/extras-review";

interface LegacyTable {
  company_id: CompanyId;
  table_name: string;
  rows: number;
}

const ENTITIES: [string, string][] = [
  ["clients", "Clientes"],
  ["credits", "Créditos"],
  ["installments", "Cuotas / documentos"],
  ["collections", "Cobros"],
  ["guarantees", "Garantías"],
  ["guarantors", "Avales / relacionados"],
  ["investors", "Inversionistas"],
  ["investments", "Inversiones"],
  ["investmentMovements", "Movimientos de inversión"],
  ["banks", "Bancos"],
  ["accounts", "Cuentas"],
  ["documents", "Documentos"],
];

export default function MigracionPage() {
  const { fullState, prefs } = useDemo();
  const companies: CompanyId[] = prefs.company === "consolidado" ? ["apsara", "ashir"] : [prefs.company];
  const [tables, setTables] = useState<LegacyTable[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [sel, setSel] = useState<string>("");
  const [rows, setRows] = useState<{ row_n: number; data: Record<string, unknown> }[]>([]);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    api<{ tables: LegacyTable[] }>("/legacy/tables").then((r) => setTables(r.tables)).catch((e) => setErr(e.message));
  }, []);

  const visible = tables.filter((t) => companies.includes(t.company_id));
  useEffect(() => {
    if (!sel) return setRows([]);
    const [c, t] = sel.split("/");
    api<{ rows: { row_n: number; data: Record<string, unknown> }[] }>(`/legacy/${c}/${encodeURIComponent(t)}?offset=${offset}&limit=100`).then((r) => setRows(r.rows)).catch((e) => setErr(e.message));
  }, [sel, offset]);

  const cols = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) for (const k of Object.keys(r.data)) if (set.size < 40) set.add(k);
    return [...set];
  }, [rows]);
  const selRows = visible.find((t) => `${t.company_id}/${t.table_name}` === sel)?.rows ?? 0;

  return (
    <div className="anim-fade">
      <PageHeader title="Migración desde Access" subtitle="Datos importados de las bases APSARA.mdb y ASHIR.mdb y copia fiel de sus tablas" meta={<Badge tone="ok">Migración aplicada</Badge>} />
      {err && <Notice tone="bad" className="mb-3">{err}</Notice>}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-4">
          <p className="text-[14px] font-semibold">Registros en la plataforma</p>
          <table className="mt-3 w-full text-[13px]">
            <thead>
              <tr className="text-left text-[12px] text-muted">
                <th className="py-1.5 font-medium">Entidad</th>
                {companies.map((c) => (
                  <th key={c} className="py-1.5 text-right font-medium"><CompanyBadge id={c} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ENTITIES.map(([k, label]) => (
                <tr key={k} className="border-t border-line-soft">
                  <td className="py-1.5">{label}</td>
                  {companies.map((c) => (
                    <td key={c} className="py-1.5 text-right tabular-nums">{integer((fullState[k as keyof typeof fullState] as { companyId: string }[]).filter((x) => x.companyId === c).length)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-[12px] text-muted">No se migraron contraseñas de la tabla Personal ni imágenes (fotografías e identificaciones escaneadas).</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-2 text-[14px] font-semibold"><Database size={16} className="text-primary" /> Tablas originales de Access</p>
          <div className="mt-3 max-h-[420px] overflow-y-auto">
            <table className="w-full text-[13px]">
              <tbody>
                {visible.map((t) => (
                  <tr key={`${t.company_id}/${t.table_name}`} className="border-t border-line-soft">
                    <td className="py-1.5"><CompanyBadge id={t.company_id} /></td>
                    <td className="py-1.5">
                      <button type="button" className="text-primary hover:underline" onClick={() => { setOffset(0); setSel(`${t.company_id}/${t.table_name}`); }}>{t.table_name}</button>
                    </td>
                    <td className="py-1.5 text-right tabular-nums">{integer(t.rows)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <Card className="mt-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <SelectField label="Ver tabla" value={sel} onChange={(e) => { setOffset(0); setSel(e.target.value); }} className="w-[320px]">
            <option value="">Selecciona…</option>
            {visible.map((t) => (
              <option key={`${t.company_id}/${t.table_name}`} value={`${t.company_id}/${t.table_name}`}>{t.company_id.toUpperCase()} · {t.table_name} ({t.rows})</option>
            ))}
          </SelectField>
          {sel && (
            <div className="flex items-center gap-2 text-[12.5px]">
              <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 100))} className="rounded border border-line px-2 py-1 disabled:opacity-40">Anterior</button>
              <span>{offset + 1}–{Math.min(offset + 100, selRows)} de {integer(selRows)}</span>
              <button type="button" disabled={offset + 100 >= selRows} onClick={() => setOffset(offset + 100)} className="rounded border border-line px-2 py-1 disabled:opacity-40">Siguiente</button>
            </div>
          )}
        </div>
        {sel && (
          <div className="mt-3 max-h-[560px] overflow-auto rounded-lg border border-line">
            <table className="w-max min-w-full text-[12px]">
              <thead className="sticky top-0 bg-canvas">
                <tr>
                  {cols.map((c) => (
                    <th key={c} className="whitespace-nowrap px-2 py-1.5 text-left font-semibold">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.row_n} className="border-t border-line-soft">
                    {cols.map((c) => (
                      <td key={c} className="max-w-[280px] truncate whitespace-nowrap px-2 py-1" title={String(r.data[c] ?? "")}>{r.data[c] === null || r.data[c] === undefined ? "" : String(r.data[c])}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <ExtrasReview />
    </div>
  );
}
