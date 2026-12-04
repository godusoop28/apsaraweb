"use client";

import { PageHeader } from "@/components/ui";
import { ExpensesPanel } from "@/features/expenses/expenses-panel";

export default function GastosPage() {
  return (
    <div className="anim-fade">
      <PageHeader title="Gastos y gestiones" subtitle="Gastos recuperables de los acreditados: notaría, gestoría, GPS, seguros y otros. No generan interés ni moratorio y no modifican el capital." />
      <ExpensesPanel showClient />
    </div>
  );
}
