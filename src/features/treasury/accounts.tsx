"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CompanyBadge } from "@/components/company";
import { DataTable } from "@/components/data-table";
import { Badge, StatusBadge } from "@/components/ui";
import { money } from "@/lib/format";
import { financialMovements } from "@/lib/movements";
import { useDemo } from "@/lib/store";

/** Saldo simulado por cuenta: saldo inicial ficticio + entradas − salidas derivadas. Sin conexión bancaria. */
export function useAccountBalances() {
  const { state } = useDemo();
  return useMemo(() => {
    const movs = financialMovements(state);
    return state.accounts.map((a) => {
      const mine = movs.filter((m) => m.accountId === a.id);
      const inC = mine.reduce((x, m) => x + m.inCents, 0);
      const outC = mine.reduce((x, m) => x + m.outCents, 0);
      // Los depósitos de caja a banco se reflejan en la cuenta concentradora
      const fromCash = a.alias.startsWith("Concentradora") ? movs.filter((m) => m.type === "Traspaso caja/banco" && m.companyId === a.companyId).reduce((x, m) => x + m.outCents - m.inCents, 0) : 0;
      return { account: a, count: mine.length, inC, outC, balance: a.openingCents + inC - outC + fromCash, fromCash };
    });
  }, [state]);
}

export function AccountsTable() {
  const { state, prefs } = useDemo();
  const balances = useAccountBalances();
  type Row = (typeof balances)[number];
  return (
    <DataTable<Row>
      caption="Cuentas financieras"
      rows={balances}
      rowKey={(r) => r.account.id}
      paginate={false}
      columns={[
        { key: "a", header: "Cuenta", render: (r) => <Link href={`/tesoreria/movimientos?cuenta=${r.account.id}`} className="font-semibold text-primary hover:underline">{r.account.alias}</Link> },
        ...(prefs.company === "consolidado" ? [{ key: "e", header: "Empresa", render: (r: Row) => <CompanyBadge id={r.account.companyId} /> }] : []),
        { key: "b", header: "Banco asociado", render: (r) => state.banks.find((b) => b.id === r.account.bankId)?.name },
        { key: "m", header: "Cuenta (enmascarada)", render: (r) => <span className="font-mono">{r.account.masked}</span> },
        { key: "h", header: "Titular ficticio", render: (r) => r.account.holder },
        { key: "p", header: "Partida", title: "Significado contable pendiente de confirmar", render: (r) => <Badge tone={r.account.partida.includes("pendiente") || r.account.partida.includes("validar") ? "warn" : "neutral"}>{r.account.partida}</Badge> },
        { key: "o", header: "Saldo inicial (ficticio)", align: "right", render: (r) => money(r.account.openingCents) },
        { key: "i", header: "Entradas", align: "right", render: (r) => <span className="text-ok">{money(r.inC + Math.max(0, r.fromCash))}</span> },
        { key: "s", header: "Salidas", align: "right", render: (r) => <span className="text-bad">{money(r.outC + Math.max(0, -r.fromCash))}</span> },
        { key: "bal", header: "Saldo simulado", align: "right", render: (r) => <b>{money(r.balance)}</b>, footer: money(balances.reduce((x, r) => x + r.balance, 0)) },
        { key: "n", header: "Movs.", align: "right", render: (r) => r.count },
        { key: "st", header: "Estatus", render: (r) => <StatusBadge status={r.account.status === "Activa" ? "Activo" : r.account.status === "Inactiva" ? "Suspendido" : "En revisión"} label={r.account.status} /> },
      ]}
    />
  );
}

