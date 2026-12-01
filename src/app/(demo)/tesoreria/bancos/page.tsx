"use client";

import { useState } from "react";
import { ArrowRight, Landmark, Phone, User, Wallet } from "lucide-react";
import { CompanyBadge } from "@/components/company";
import { Card, DefList, KpiCard, LinkButton, Notice, PageHeader, Segmented } from "@/components/ui";
import { AccountsTable, useAccountBalances } from "@/features/treasury/accounts";
import { CUTOFF_LABEL, money } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { Bank } from "@/lib/types";

export default function BancosPage() {
  const { state, prefs } = useDemo();
  const [view, setView] = useState<"bancos" | "cuentas">("bancos");
  const balances = useAccountBalances();
  const consolidated = prefs.company === "consolidado";

  return (
    <div className="anim-fade">
      <PageHeader
        title="Bancos y cuentas"
        subtitle={`Bancos y cuentas financieras ficticias de la empresa activa · saldos simulados al ${CUTOFF_LABEL}`}
        actions={
          <>
            <Segmented size="sm" label="Vista" value={view} onChange={setView} options={[{ value: "bancos", label: "Bancos" }, { value: "cuentas", label: "Cuentas" }]} />
            <LinkButton size="sm" href="/tesoreria/cuentas" icon={Wallet}>
              Resumen por cuenta
            </LinkButton>
            <LinkButton size="sm" variant="primary" href="/tesoreria/movimientos" icon={ArrowRight}>
              Movimientos financieros
            </LinkButton>
          </>
        }
      />
      <Notice tone="warn" className="mb-3">
        Bancos, contactos y cuentas son ficticios; los números se muestran enmascarados. Los saldos son simulados a partir de los movimientos de la demo: no hay conexión bancaria, SPEI ni transferencias reales.
      </Notice>
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <KpiCard label="Bancos" value={String(state.banks.length)} sub={consolidated ? "Ambas empresas, separados" : "De la empresa activa"} icon={Landmark} tone="info" />
        <KpiCard label="Cuentas" value={String(state.accounts.length)} sub={`${state.accounts.filter((a) => a.status === "Activa").length} activas`} icon={Wallet} tone="ok" />
        <KpiCard label="Saldo simulado en cuentas" value={money(balances.reduce((x, b) => x + b.balance, 0))} sub={consolidated ? "Suma informativa; no es saldo disponible para operar" : "Ilustrativo, sin conciliación"} icon={Wallet} tone="warn" />
      </div>

      {view === "bancos" ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {state.banks.map((b: Bank) => {
            const accs = balances.filter((x) => x.account.bankId === b.id);
            return (
              <Card key={b.id} className="p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-info-bg text-info">
                      <Landmark size={17} aria-hidden />
                    </span>
                    <div>
                      <p className="text-[14px] font-semibold">{b.name}</p>
                      <p className="text-[11.5px] text-muted">
                        {b.key} · {b.branch}
                      </p>
                    </div>
                  </div>
                  <CompanyBadge id={b.companyId} />
                </div>
                <DefList
                  className="mt-2.5"
                  items={[
                    ["Identificador", b.key],
                    ["Sucursal", b.branch],
                    ["Ubicación", b.location],
                    ["Contacto", <span key="c" className="inline-flex items-center gap-1"><User size={12} aria-hidden /> {b.contact}</span>],
                    ["Puesto", b.position],
                    ["Teléfono", <span key="t" className="inline-flex items-center gap-1"><Phone size={12} aria-hidden /> {b.phone}</span>],
                  ]}
                />
                <ul className="mt-2 space-y-1">
                  {accs.map((x) => (
                    <li key={x.account.id} className="flex items-center justify-between rounded-lg bg-canvas px-2.5 py-1.5 text-[12px]">
                      <span>
                        {x.account.alias} <span className="text-muted">{x.account.masked}</span>
                      </span>
                      <span className="tnum font-semibold">{money(x.balance)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="p-3">
          <AccountsTable />
        </Card>
      )}
    </div>
  );
}
