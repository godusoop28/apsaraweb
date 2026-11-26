"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileText, Printer } from "lucide-react";
import { Card, ChannelBadge, DefList, EmptyState, LinkButton, PageHeader, StatusBadge } from "@/components/ui";
import { fdate, money } from "@/lib/format";
import { collectionToBalance, collectionToLate, collectionTotal } from "@/lib/selectors";
import { useDemo } from "@/lib/store";

export default function CobroDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state } = useDemo();
  const c = state.collections.find((x) => x.id === id);
  if (!c)
    return (
      <Card className="mt-8">
        <EmptyState icon={AlertTriangle} title="Cobro no encontrado" action={<LinkButton href="/cobranza?tab=cobros" variant="primary">Volver a cobranza</LinkButton>} />
      </Card>
    );
  const credit = state.credits.find((x) => x.id === c.creditId)!;
  const client = state.clients.find((x) => x.id === credit.clientId)!;
  return (
    <div className="anim-fade">
      <PageHeader
        title={`Cobro ${c.folio}`}
        subtitle="Comprobante visual del cobro"
        back={
          <button type="button" onClick={() => router.back()} aria-label="Volver" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </button>
        }
        meta={
          <>
            <StatusBadge status={c.status} />
            <ChannelBadge channel={c.method} />
          </>
        }
        actions={
          <>
            <LinkButton href={`/creditos/${credit.id}?tab=estado-cuenta`} icon={FileText}>
              Estado de cuenta
            </LinkButton>
            <LinkButton href={`/documentos/recibo-cobro--${c.id}`} variant="primary" icon={Printer}>
              Ver recibo
            </LinkButton>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold">Distribución del pago</h2>
          <div className="mt-3 overflow-hidden rounded-lg border border-line">
            <table className="w-full text-[12.5px]">
              <caption className="sr-only">Distribución del pago</caption>
              <thead className="bg-[#f6f8f9] text-[12px] text-ink-2">
                <tr>
                  <th scope="col" className="px-3 py-2.5 text-left font-semibold">Concepto</th>
                  <th scope="col" className="px-3 py-2.5 text-left font-semibold">Vencimiento</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Pago a saldo</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Pago a moratorio</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {c.allocations.map((a) => (
                  <tr key={a.installmentId} className="border-t border-line-soft">
                    <td className="px-3 py-2.5">{a.concept}</td>
                    <td className="px-3 py-2.5">{fdate(a.dueDate)}</td>
                    <td className="tnum px-3 py-2.5 text-right">{money(a.toBalanceCents)}</td>
                    <td className="tnum px-3 py-2.5 text-right">{money(a.toLateFeeCents)}</td>
                    <td className="tnum px-3 py-2.5 text-right font-semibold">{money(a.toBalanceCents + a.toLateFeeCents)}</td>
                  </tr>
                ))}
                {c.extras.map((e) => (
                  <tr key={e.id} className="border-t border-line-soft">
                    <td className="px-3 py-2.5">{e.label} <span className="text-[11px] text-muted">(no programado)</span></td>
                    <td className="px-3 py-2.5">—</td>
                    <td className="tnum px-3 py-2.5 text-right">{money(e.cents)}</td>
                    <td className="tnum px-3 py-2.5 text-right">{money(0)}</td>
                    <td className="tnum px-3 py-2.5 text-right font-semibold">{money(e.cents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#eef3f2] font-semibold">
                <tr>
                  <td className="px-3 py-2.5" colSpan={2}>Total</td>
                  <td className="tnum px-3 py-2.5 text-right">{money(collectionToBalance(c) + c.extras.reduce((x, e) => x + e.cents, 0))}</td>
                  <td className="tnum px-3 py-2.5 text-right">{money(collectionToLate(c))}</td>
                  <td className="tnum px-3 py-2.5 text-right">{money(collectionTotal(c))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {c.notes && <p className="mt-3 text-[13px] text-ink-2">Observaciones: {c.notes}</p>}
        </Card>
        <Card className="p-5">
          <div className="rounded-xl bg-petrol-900 px-4 py-4 text-white">
            <p className="text-[12px] text-white/60">Importe del cobro</p>
            <p className="tnum font-serif text-[28px] font-semibold">{money(collectionTotal(c))}</p>
          </div>
          <DefList
            className="mt-4"
            items={[
              ["Folio", c.folio],
              ["Fecha de registro", fdate(c.recordedAt)],
              ["Fecha de pago", fdate(c.paidAt)],
              ["Cliente", <Link key="c" href={`/clientes/${client.id}`} className="text-primary hover:underline">{client.name}</Link>],
              ["Crédito", <Link key="k" href={`/creditos/${credit.id}`} className="text-primary hover:underline">{credit.key}</Link>],
              ["Método", c.method === "efectivo" ? "Efectivo" : "Transferencia"],
              ["Banco", c.bank ?? "—"],
              ["Referencia (ficticia)", c.reference ?? "—"],
              ["Operador", c.operator],
            ]}
          />
          <p className="mt-3 text-[12px] text-muted">{c.method === "efectivo" ? "Cobro en efectivo: reflejado en la caja de demostración." : "Transferencia: no afecta la caja física."}</p>
        </Card>
      </div>
    </div>
  );
}
