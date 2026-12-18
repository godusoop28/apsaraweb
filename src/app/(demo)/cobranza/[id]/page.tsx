"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowLeftRight, FileText, Printer, Undo2 } from "lucide-react";
import { CompanyBadge, NotInCompany } from "@/components/company";
import { Modal, useConfirm, useToast } from "@/components/overlay";
import { Button, Card, ChannelBadge, DefList, Input, LinkButton, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { fdate, money } from "@/lib/format";
import { KIND_LABEL } from "@/lib/schedule";
import { capitalBalanceAround, collectionBreakdown, collectionTotal } from "@/lib/selectors";
import { useDemo } from "@/lib/store";

export default function CobroDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const ask = useConfirm();
  const { state, actions, canWrite, companyOf } = useDemo();
  const [rev, setRev] = useState(false);
  const [note, setNote] = useState("");
  const c = state.collections.find((x) => x.id === id);
  if (!c) return <NotInCompany kind="collections" id={id} backHref="/cobranza?tab=cobros" backLabel="Volver a cobranza" />;
  const credit = state.credits.find((x) => x.id === c.creditId)!;
  const client = state.clients.find((x) => x.id === credit.clientId)!;
  const b = collectionBreakdown(c, state.installments);
  const cap = capitalBalanceAround(c, credit, state.installments, state.collections);
  const profile = companyOf(c.companyId);
  const acc = state.accounts.find((a) => a.id === c.accountId);
  const kind = (iid: string, k?: string) => KIND_LABEL[(k ?? state.installments.find((r) => r.id === iid)?.kind ?? "otro") as keyof typeof KIND_LABEL];

  return (
    <div className="anim-fade">
      <PageHeader
        title={`Cobro ${c.folio}`}
        subtitle="Comprobante del cobro"
        back={
          <button type="button" onClick={() => router.back()} aria-label="Volver" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </button>
        }
        meta={
          <>
            <CompanyBadge id={c.companyId} />
            <StatusBadge status={c.status} />
            <ChannelBadge channel={c.method} />
          </>
        }
        actions={
          <>
            <LinkButton size="sm" href={`/creditos/${credit.id}?tab=estado-cuenta`} icon={FileText}>
              Estado de cuenta
            </LinkButton>
            <LinkButton size="sm" href={`/tesoreria/movimientos?q=${c.folio}`} icon={ArrowLeftRight}>
              Consultar movimiento
            </LinkButton>
            {canWrite && c.status === "Emitido" && (
              <Button size="sm" icon={Undo2} onClick={() => setRev(true)}>
                Revertir
              </Button>
            )}
            <LinkButton size="sm" href={`/documentos/recibo-cobro--${c.id}`} variant="primary" icon={Printer}>
              Ver recibo
            </LinkButton>
          </>
        }
      />
      {c.status === "Revertido" && (
        <Notice tone="warn" className="mb-3">
          Cobro revertido el {fdate(c.reversedAt)}. Se conserva en el historial; sus importes se compensaron en saldos{c.method === "efectivo" ? " y caja" : ""}. Motivo: {c.reversalNote || "—"}. Reglas definitivas de cancelación pendientes.
        </Notice>
      )}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-4">
          <h2 className="text-[14px] font-semibold">Aplicación del pago</h2>
          <div className="mt-2 overflow-auto rounded-lg border border-line">
            <table className="w-full text-[12.5px]">
              <caption className="sr-only">Aplicación del pago</caption>
              <thead className="bg-[#f6f8f9] text-[11.5px] text-ink-2">
                <tr>
                  {["Concepto", "Tipo", "Vencimiento", "Pago a saldo", "Pago a moratorio", ...(profile.taxFieldsEnabled ? ["Pago a IVA"] : []), "Total"].map((h, i) => (
                    <th key={h} scope="col" className={`px-3 py-2 font-semibold ${i >= 3 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.allocations.map((a) => (
                  <tr key={a.installmentId} className="border-t border-line-soft">
                    <td className="px-3 py-2">{a.concept}</td>
                    <td className="px-3 py-2 text-ink-2">{kind(a.installmentId, a.kind)}</td>
                    <td className="px-3 py-2">{fdate(a.dueDate)}</td>
                    <td className="tnum px-3 py-2 text-right">{money(a.toBalanceCents)}</td>
                    <td className="tnum px-3 py-2 text-right">{money(a.toLateFeeCents)}</td>
                    {profile.taxFieldsEnabled && <td className="tnum px-3 py-2 text-right">{money(a.toVatCents ?? 0)}</td>}
                    <td className="tnum px-3 py-2 text-right font-semibold">{money(a.toBalanceCents + a.toLateFeeCents + (a.toVatCents ?? 0))}</td>
                  </tr>
                ))}
                {c.extras.map((e) => (
                  <tr key={e.id} className="border-t border-line-soft">
                    <td className="px-3 py-2">
                      {e.label} <span className="text-[11px] text-muted">(no programado)</span>
                    </td>
                    <td className="px-3 py-2 text-ink-2">{KIND_LABEL[e.kind ?? "otro"]}</td>
                    <td className="px-3 py-2">—</td>
                    <td className="tnum px-3 py-2 text-right">{money(e.cents)}</td>
                    <td className="tnum px-3 py-2 text-right">{money(0)}</td>
                    {profile.taxFieldsEnabled && <td className="tnum px-3 py-2 text-right">{money(e.vatCents ?? 0)}</td>}
                    <td className="tnum px-3 py-2 text-right font-semibold">{money(e.cents + (e.vatCents ?? 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-6">
            {[
              ["Capital", b.capital],
              ["Intereses", b.interes],
              ["Moratorios", b.moratorio],
              ["Otros conceptos", b.otros],
              ...(profile.taxFieldsEnabled ? ([["IVA", b.iva]] as [string, number][]) : []),
              ["Total recibido", b.total],
            ].map(([l, v]) => (
              <div key={String(l)} className={`rounded-lg border px-2.5 py-1.5 ${l === "Total recibido" ? "border-primary/30 bg-primary-soft" : "border-line"}`}>
                <p className="text-[11px] text-muted">{l}</p>
                <p className="tnum text-[13.5px] font-semibold">{money(Number(v))}</p>
              </div>
            ))}
          </div>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {([["Saldo de capital anterior", cap.before], ["Abono a capital", b.capital], ["Nuevo saldo de capital", cap.after]] as [string, number][]).map(([l, v]) => (
              <div key={l} className={`rounded-lg border px-2.5 py-1.5 ${l === "Nuevo saldo de capital" ? "border-primary/30 bg-primary-soft" : "border-line"}`}>
                <p className="text-[11px] text-muted">{l}</p>
                <p className="tnum text-[13.5px] font-semibold">{money(v)}</p>
              </div>
            ))}
          </div>
          {c.notes && <p className="mt-3 text-[12.5px] text-ink-2">Observaciones: {c.notes}</p>}
        </Card>
        <Card className="p-4">
          <div className="rounded-xl bg-petrol-900 px-4 py-3 text-white">
            <p className="text-[12px] text-white/60">Importe del cobro</p>
            <p className="tnum font-serif text-[26px] font-semibold">{money(collectionTotal(c))}</p>
          </div>
          <DefList
            className="mt-3"
            items={[
              ["Empresa", profile.shortName],
              ["Folio", c.folio],
              ["Tipo de movimiento", c.movementType],
              ["Fecha de registro", fdate(c.recordedAt)],
              ["Fecha efectiva", `${fdate(c.paidAt)} · ${c.time}`],
              ["Cliente", <Link key="c" href={`/clientes/${client.id}`} className="text-primary hover:underline">{client.name}</Link>],
              ["Crédito", <Link key="k" href={`/creditos/${credit.id}`} className="text-primary hover:underline">{credit.key}</Link>],
              ["Forma de pago", c.method === "efectivo" ? "Efectivo (caja)" : "Transferencia"],
              ["Banco · cuenta", acc ? `${c.bank ?? ""} · ${acc.alias} ${acc.masked}` : c.bank ?? "—"],
              ["Referencia", c.reference ?? "—"],
              ...(c.invoice ? ([["Factura", c.invoice]] as [string, string][]) : []),
              ["Operador", c.operator],
            ]}
          />
          <p className="mt-3 text-[11.5px] text-muted">{c.method === "efectivo" ? "Efectivo: reflejado en la caja física de la empresa." : "Transferencia: reflejada en la cuenta bancaria; no altera la caja física."}</p>
        </Card>
      </div>

      <Modal
        open={rev}
        onOpenChange={setRev}
        title="Revertir cobro"
        description={`${c.folio} · ${money(collectionTotal(c))}`}
        size="sm"
        footer={
          <>
            <Button onClick={() => setRev(false)}>Cancelar</Button>
            <Button
              variant="danger"
              disabled={note.trim().length < 4}
              onClick={async () => {
                if (!(await ask({ title: "¿Revertir este cobro?", body: `El cobro ${c.folio} quedará como Revertido y sus importes regresarán a las partidas. Motivo: «${note.trim()}».`, confirmLabel: "Sí, revertir", danger: true }))) return;
                const r = actions.reverseCollection(c.id, note.trim());
                setRev(false);
                toast(r.ok ? { title: "Reversión registrada", body: "El cobro se conserva en el historial con estatus Revertido." } : { title: "No se revirtió", body: r.reason, tone: "info" });
              }}
            >
              Registrar reversión
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-[13px]">
          <p className="text-ink-2">No se borra el historial: el cobro queda marcado como revertido, se restituyen los saldos de las partidas y, si fue en efectivo, se registra una salida compensatoria en caja.</p>
          <Input aria-label="Motivo de la reversión" placeholder="Motivo (mínimo 4 caracteres)" value={note} onChange={(e) => setNote(e.target.value)} />
          <Notice tone="warn">Regla ilustrativa: autorización y efectos definitivos de las cancelaciones están pendientes de validar.</Notice>
        </div>
      </Modal>
    </div>
  );
}
