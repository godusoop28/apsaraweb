"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, ArrowDownCircle, ArrowLeft, Coins, FileText, Printer } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Modal, useToast } from "@/components/overlay";
import { Badge, Button, Card, ChannelBadge, DefList, EmptyState, Field, Input, LinkButton, Notice, PageHeader, Segmented, StatusBadge, Tabs, TextField } from "@/components/ui";
import { addMonths, CUTOFF, cn, fdate, money, parseMoney, rateLabel } from "@/lib/format";
import { summarizeInvestment } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import type { Channel, InvestmentMovement } from "@/lib/types";
import { useQueryState } from "@/lib/use-query-state";

type Kind = "Rendimiento" | "Retiro de capital";

export default function InvestmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { state, actions } = useDemo();
  const [q, setQ] = useQueryState({ tab: "estado-cuenta" });
  const [modal, setModal] = useState<Kind | null>(null);
  const [step, setStep] = useState<"form" | "review">("form");
  const [form, setForm] = useState({ date: CUTOFF, amount: "", method: "transferencia" as Channel, reference: "", notes: "" });
  const [busy, setBusy] = useState(false);

  const inv = state.investments.find((i) => i.id === id);
  if (!inv)
    return (
      <Card className="mt-8">
        <EmptyState icon={AlertTriangle} title="Inversión no encontrada" action={<LinkButton href="/inversiones?tab=inversiones" variant="primary">Volver a inversiones</LinkButton>} />
      </Card>
    );
  const s = summarizeInvestment(inv, state.investmentMovements);
  const investor = state.investors.find((x) => x.id === inv.investorId)!;
  const amount = parseMoney(form.amount);
  const overCap = modal === "Retiro de capital" && amount > s.capital;

  // Calendario de rendimientos (muestra): pagados + programados
  const step0 = inv.frequency === "Mensual" ? 1 : inv.frequency === "Trimestral" ? 3 : inv.term;
  const schedule: { date: string; concept: string; expected: number; paid?: InvestmentMovement }[] = [];
  const paidYields = s.movements.filter((m) => m.type === "Rendimiento");
  for (let k = step0, i = 0; k <= inv.term; k += step0, i++) {
    const d = addMonths(inv.startDate, k);
    const paid = paidYields.find((m) => m.paidAt === d) ?? (d <= CUTOFF ? paidYields[i] : undefined);
    schedule.push({ date: d, concept: `Rendimiento ${i + 1}`, expected: paid?.amountCents ?? s.nextYield?.amount ?? 0, paid });
  }

  const openModal = (k: Kind) => {
    setModal(k);
    setStep("form");
    setForm({ date: CUTOFF, amount: k === "Rendimiento" && s.nextYield ? (s.nextYield.amount / 100).toFixed(2) : "", method: inv.channel, reference: "", notes: "" });
  };
  const confirm = () => {
    if (busy || !modal) return;
    setBusy(true);
    actions.registerInvestmentMovement({ investmentId: inv.id, type: modal, paidAt: form.date, amountCents: amount, method: form.method, bank: form.method === "transferencia" ? "Banco Demo Uno" : undefined, reference: form.method === "transferencia" ? form.reference || "REF-DEMO" : undefined, notes: form.notes });
    toast({ title: "Simulación completada", body: `${modal} registrado${form.method === "efectivo" ? " · salida en caja demo" : " · sin efecto en caja física"}.` });
    setModal(null);
    setBusy(false);
    setQ({ tab: "movimientos" });
  };

  let running = 0;
  const statementRows = s.movements.map((m) => {
    if (m.type === "Aportación") running += m.amountCents;
    if (m.type === "Retiro de capital") running -= m.amountCents;
    return { m, after: running };
  });

  return (
    <div className="anim-fade">
      <PageHeader
        title={`Inversión ${inv.key}`}
        subtitle={investor.name}
        back={
          <button type="button" onClick={() => router.back()} aria-label="Volver" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </button>
        }
        meta={
          <>
            <StatusBadge status={s.status} />
            <ChannelBadge channel={inv.channel} />
            {inv.demo && <Badge tone="warn">Creada en la demo</Badge>}
          </>
        }
        actions={
          s.status !== "Liquidada" && (
            <>
              <Button icon={ArrowDownCircle} onClick={() => openModal("Retiro de capital")}>
                Registrar retiro de capital
              </Button>
              <Button variant="primary" icon={Coins} onClick={() => openModal("Rendimiento")}>
                Registrar pago de rendimiento
              </Button>
            </>
          )
        }
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[
          ["Capital aportado", s.contributed, ""],
          ["Capital retirado", s.withdrawn, ""],
          ["Capital vigente", s.capital, "primary"],
          ["Rendimientos pagados", s.yieldsPaid, ""],
          ["Próximo rendimiento (muestra)", s.nextYield?.amount ?? 0, ""],
        ].map(([l, v, t]) => (
          <Card key={String(l)} className={cn("px-4 py-3", t === "primary" && "border-primary/30 bg-gradient-to-br from-primary-soft to-white")}>
            <p className="text-[12px] text-muted">{l}</p>
            <p className="tnum text-[20px] font-semibold text-ink">{money(Number(v))}</p>
            {l === "Próximo rendimiento (muestra)" && <p className="text-[11.5px] text-muted">{s.nextYield ? fdate(s.nextYield.date) : "Sin pagos programados"}</p>}
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <Card className="min-w-0 p-4">
          <Tabs
            value={q.tab as "estado-cuenta" | "rendimientos" | "movimientos" | "documentos"}
            onChange={(v) => setQ({ tab: v })}
            tabs={[
              { value: "estado-cuenta", label: "Estado de cuenta" },
              { value: "rendimientos", label: "Rendimientos" },
              { value: "movimientos", label: "Movimientos", count: s.movements.length },
              { value: "documentos", label: "Documentos" },
            ]}
          />
          <div className="mt-4">
            {q.tab === "estado-cuenta" && (
              <>
                <div className="mb-3 flex justify-end">
                  <LinkButton size="sm" href={`/documentos/estado-inversion--${inv.id}`} icon={Printer}>
                    Vista de impresión
                  </LinkButton>
                </div>
                <div className="overflow-auto rounded-lg border border-line">
                  <table className="w-full text-[12.5px]">
                    <caption className="sr-only">Estado de cuenta de inversión</caption>
                    <thead className="bg-[#f6f8f9] text-[12px] text-ink-2">
                      <tr>
                        {["Fecha", "Folio", "Concepto", "Aportación", "Retiro", "Rendimiento", "Saldo de capital"].map((h, i) => (
                          <th key={h} scope="col" className={cn("whitespace-nowrap px-3 py-2.5 font-semibold", i >= 3 ? "text-right" : "text-left")}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {statementRows.map(({ m, after }) => (
                        <tr key={m.id} className="border-t border-line-soft">
                          <td className="whitespace-nowrap px-3 py-2">{fdate(m.paidAt)}</td>
                          <td className="px-3 py-2">{m.folio}</td>
                          <td className="px-3 py-2">{m.type}</td>
                          <td className="tnum px-3 py-2 text-right text-ok">{m.type === "Aportación" ? money(m.amountCents) : ""}</td>
                          <td className="tnum px-3 py-2 text-right text-bad">{m.type === "Retiro de capital" ? money(m.amountCents) : ""}</td>
                          <td className="tnum px-3 py-2 text-right">{m.type === "Rendimiento" ? money(m.amountCents) : ""}</td>
                          <td className="tnum px-3 py-2 text-right font-semibold">{money(after)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-[#eef3f2] font-semibold">
                      <tr>
                        <td className="px-3 py-2.5" colSpan={3}>
                          Totales
                        </td>
                        <td className="tnum px-3 py-2.5 text-right">{money(s.contributed)}</td>
                        <td className="tnum px-3 py-2.5 text-right">{money(s.withdrawn)}</td>
                        <td className="tnum px-3 py-2.5 text-right">{money(s.yieldsPaid)}</td>
                        <td className="tnum px-3 py-2.5 text-right">{money(s.capital)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="mt-2 text-[12px] text-muted">Los rendimientos se muestran separados del capital; no modifican el saldo de capital.</p>
              </>
            )}
            {q.tab === "rendimientos" && (
              <div className="max-h-[480px] overflow-auto rounded-lg border border-line">
                <table className="w-full text-[12.5px]">
                  <caption className="sr-only">Calendario de rendimientos</caption>
                  <thead className="sticky top-0 bg-[#f6f8f9] text-[12px] text-ink-2">
                    <tr>
                      {["Fecha prevista", "Concepto", "Monto de muestra", "Fecha de pago", "Importe pagado", "Estado"].map((h, i) => (
                        <th key={h} scope="col" className={cn("whitespace-nowrap px-3 py-2.5 font-semibold", i === 2 || i === 4 ? "text-right" : "text-left")}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {schedule.map((r) => {
                      const pending = !r.paid;
                      const late = pending && r.date < CUTOFF;
                      return (
                        <tr key={r.date} className={cn("border-t border-line-soft", pending && !late && r.date <= addMonths(CUTOFF, 1) && "bg-warn-bg/50 font-semibold", late && "bg-bad-bg/50")}>
                          <td className="px-3 py-2">{fdate(r.date)}</td>
                          <td className="px-3 py-2">{r.concept}</td>
                          <td className="tnum px-3 py-2 text-right">{money(r.expected)}</td>
                          <td className="px-3 py-2">{r.paid ? fdate(r.paid.paidAt) : "—"}</td>
                          <td className="tnum px-3 py-2 text-right">{r.paid ? money(r.paid.amountCents) : "—"}</td>
                          <td className="px-3 py-2">{r.paid ? <StatusBadge status="Pagada" /> : late ? <StatusBadge status="Vencida" label="Pendiente" /> : r.date <= addMonths(CUTOFF, 1) ? <StatusBadge status="Próxima" /> : <StatusBadge status="Programada" />}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {q.tab === "movimientos" && (
              <DataTable<InvestmentMovement>
                caption="Movimientos de la inversión"
                rows={[...s.movements].reverse()}
                rowKey={(m) => m.id}
                onRowClick={(m) => router.push(`/documentos/recibo-inversion--${m.id}`)}
                columns={[
                  { key: "f", header: "Folio", render: (m) => <span className="font-semibold text-primary">{m.folio}</span> },
                  { key: "fr", header: "Fecha registro", render: (m) => fdate(m.recordedAt) },
                  { key: "fp", header: "Fecha pago", render: (m) => fdate(m.paidAt) },
                  { key: "t", header: "Concepto", render: (m) => <Badge tone={m.type === "Aportación" ? "ok" : m.type === "Retiro de capital" ? "bad" : "info"}>{m.type}</Badge> },
                  { key: "mt", header: "Forma", render: (m) => <ChannelBadge channel={m.method} /> },
                  { key: "r", header: "Referencia", render: (m) => m.reference ?? "—" },
                  { key: "a", header: "Importe", align: "right", render: (m) => <b>{money(m.amountCents)}</b> },
                  { key: "st", header: "Estatus", render: (m) => <StatusBadge status={m.status} /> },
                ]}
              />
            )}
            {q.tab === "documentos" && (
              <ul className="divide-y divide-line-soft">
                <li className="flex items-center justify-between py-3">
                  <span className="flex items-center gap-2 text-[13.5px] font-medium">
                    <FileText size={16} className="text-info" /> Estado de cuenta de inversión
                  </span>
                  <LinkButton size="sm" href={`/documentos/estado-inversion--${inv.id}`}>
                    Vista previa
                  </LinkButton>
                </li>
                {s.movements
                  .filter((m) => m.type !== "Aportación")
                  .slice(-6)
                  .reverse()
                  .map((m) => (
                    <li key={m.id} className="flex items-center justify-between py-3">
                      <span className="text-[13px]">
                        Recibo {m.folio} · {m.type} · {fdate(m.paidAt)}
                      </span>
                      <LinkButton size="sm" href={`/documentos/recibo-inversion--${m.id}`}>
                        Vista previa
                      </LinkButton>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </Card>
        <div className="space-y-4">
          <Card className="p-4">
            <p className="mb-2 text-[13px] font-semibold">Condiciones</p>
            <DefList
              items={[
                ["Fecha de inicio", fdate(inv.startDate)],
                ["Plazo", `${inv.term} meses`],
                ["Tasa (ejemplo)", rateLabel(inv.rate)],
                ["Frecuencia", inv.frequency],
                ["Vencimiento", fdate(inv.dueDate)],
                ["Monto inicial", money(inv.principalCents)],
              ]}
            />
          </Card>
          <Card className="p-4">
            <p className="mb-2 text-[13px] font-semibold">Inversionista</p>
            <DefList
              items={[
                ["Nombre", investor.name],
                ["Clave", investor.key],
                ["Tipo", investor.personType],
                ["Celular", investor.contact.mobile],
                ["Correo", investor.contact.email],
              ]}
            />
            <p className="mt-3 text-[12.5px] text-ink-2">{inv.notes}</p>
            <Link href={`/inversiones?tab=inversionistas&q=${encodeURIComponent(investor.key)}`} className="mt-2 inline-block text-[12.5px] font-medium text-primary hover:underline">
              Ver inversionista
            </Link>
          </Card>
        </div>
      </div>

      <Modal
        open={!!modal}
        onOpenChange={(o) => !o && !busy && setModal(null)}
        title={modal === "Rendimiento" ? "Registrar pago de rendimiento" : "Registrar retiro de capital"}
        description={`${inv.key} · capital vigente ${money(s.capital)}`}
        footer={
          step === "form" ? (
            <>
              <Button onClick={() => setModal(null)}>Cancelar</Button>
              <Button variant="primary" disabled={amount <= 0 || overCap} onClick={() => setStep("review")}>
                Revisar
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => setStep("form")} disabled={busy}>
                Atrás
              </Button>
              <Button variant="primary" onClick={confirm} disabled={busy}>
                Confirmar simulación
              </Button>
            </>
          )
        }
      >
        {step === "form" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Fecha" type="date" value={form.date} max={CUTOFF} onChange={(e) => setForm({ ...form, date: e.target.value || CUTOFF })} />
            <TextField label="Monto" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, "") })} error={overCap ? `El retiro no puede superar el capital vigente de muestra (${money(s.capital)}).` : undefined} hint={modal === "Rendimiento" ? "Monto de muestra; no es un cálculo real." : undefined} />
            <Field label="Método">
              <Segmented label="Método" value={form.method} onChange={(v) => setForm({ ...form, method: v })} options={[{ value: "efectivo", label: "Efectivo" }, { value: "transferencia", label: "Transferencia" }]} />
            </Field>
            {form.method === "transferencia" && <TextField label="Referencia (ficticia)" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />}
            <Field label="Observaciones" htmlFor="obs" className="sm:col-span-2">
              <Input id="obs" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl bg-canvas p-4 text-center">
              <p className="text-[12px] text-muted">{modal}</p>
              <p className="tnum font-serif text-[28px] font-semibold">{money(amount)}</p>
              <p className="text-[12.5px] text-ink-2">
                {fdate(form.date)} · {form.method === "efectivo" ? "Efectivo (egreso de caja demo)" : "Transferencia (sin caja física)"}
              </p>
            </div>
            {modal === "Retiro de capital" && <p className="text-[13px] text-ink-2">Capital vigente después del retiro: <b>{money(s.capital - amount)}</b></p>}
            <Notice tone="warn">No se transferirán fondos ni se realizará ninguna operación real.</Notice>
          </div>
        )}
      </Modal>
    </div>
  );
}
