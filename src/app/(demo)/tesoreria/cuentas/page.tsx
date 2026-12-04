"use client";

import { useMemo } from "react";
import { CompanyBadge } from "@/components/company";
import { MiniSelect } from "@/components/filters";
import { Card, LinkButton, Notice, PageHeader } from "@/components/ui";
import { AccountsTable } from "@/features/treasury/accounts";
import { addMonths, cn, money, monthLabel, monthStart } from "@/lib/format";
import { financialMovements } from "@/lib/movements";
import { useDemo } from "@/lib/store";
import { useQueryState } from "@/lib/use-query-state";


export default function CuentasPage() {
  const { state } = useDemo();
  const [f, setF] = useQueryState({ vista: "neto" });
  const MONTHS = Array.from({ length: 6 }, (_, k) => addMonths(monthStart(), k - 5).slice(0, 7));
  const movs = useMemo(() => financialMovements(state), [state]);
  const accounts = [...state.accounts.map((a) => ({ id: a.id, label: `${a.alias} ${a.masked}`, companyId: a.companyId })), ...state.companies.filter((c) => c.cashEnabled && state.cashMovements.some((m) => m.companyId === c.id)).map((c) => ({ id: `caja-${c.id}`, label: `Caja física ${c.shortName}`, companyId: c.id }))];
  const cell = (acc: string, ym: string) => {
    const xs = movs.filter((m) => m.accountId === acc && m.date.startsWith(ym));
    const i = xs.reduce((x, m) => x + m.inCents, 0);
    const o = xs.reduce((x, m) => x + m.outCents, 0);
    return f.vista === "entradas" ? i : f.vista === "salidas" ? o : i - o;
  };
  return (
    <div className="anim-fade">
      <PageHeader title="Cuentas" subtitle="Cuentas financieras y resumen de movimientos por cuenta y periodo" actions={<LinkButton size="sm" href="/tesoreria/bancos">Bancos</LinkButton>} />
      <Card className="mb-3 p-3">
        <AccountsTable />
      </Card>
      <Card className="p-3">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <p className="text-[13px] font-semibold">Resumen por cuenta y mes</p>
          <MiniSelect label="Mostrar" value={f.vista} onChange={(v) => setF({ vista: v })} options={[{ value: "neto", label: "Neto (entradas − salidas)" }, { value: "entradas", label: "Entradas" }, { value: "salidas", label: "Salidas" }]} />
        </div>
        <div className="overflow-auto rounded-lg border border-line">
          <table className="w-full text-[12px]">
            <caption className="sr-only">Movimientos por cuenta y mes</caption>
            <thead className="bg-[#f6f8f9] text-[11px] text-ink-2">
              <tr>
                <th className="px-2.5 py-2 text-left font-semibold">Cuenta</th>
                {MONTHS.map((m) => (
                  <th key={m} className="px-2.5 py-2 text-right font-semibold">
                    {monthLabel(m)}
                  </th>
                ))}
                <th className="px-2.5 py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const vals = MONTHS.map((m) => cell(a.id, m));
                return (
                  <tr key={a.id} className="border-t border-line-soft">
                    <td className="whitespace-nowrap px-2.5 py-1.5">
                      <span className="mr-1.5">
                        <CompanyBadge id={a.companyId} />
                      </span>
                      {a.label}
                    </td>
                    {vals.map((v, i) => (
                      <td key={i} className={cn("tnum px-2.5 py-1.5 text-right", v < 0 && "text-bad")}>
                        {v ? money(v) : "—"}
                      </td>
                    ))}
                    <td className="tnum px-2.5 py-1.5 text-right font-semibold">{money(vals.reduce((x, v) => x + v, 0))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Notice className="mt-2">Saldos y totales calculados a partir del libro de movimientos del sistema (cada operación cuenta una sola vez). Sin conexión bancaria.</Notice>
      </Card>
    </div>
  );
}
