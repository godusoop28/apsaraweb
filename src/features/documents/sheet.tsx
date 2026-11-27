"use client";

import { Monogram } from "@/components/layout/logo";
import { CreditStatementTable } from "@/features/credits/statement";
import { InvestmentScheduleTable } from "@/features/investments/schedule-table";
import { CUTOFF, cn, fdate, fdateLong, money, rateLabel } from "@/lib/format";
import { MODE_LABEL } from "@/lib/schedule";
import { collectionToBalance, collectionToLate, collectionTotal, dayCashSummary, summarizeCredit, summarizeInvestment } from "@/lib/selectors";
import type { DemoState, DocType } from "@/lib/types";

export const DOC_LABEL: Record<DocType, string> = {
  solicitud: "Solicitud de crédito",
  pagare: "Pagaré",
  "estado-credito": "Estado de cuenta de crédito",
  "recibo-cobro": "Recibo de cobro",
  "estado-inversion": "Estado de cuenta de inversión",
  "recibo-inversion": "Recibo de rendimiento / retiro",
  "corte-caja": "Corte de caja",
};

export function parseDocId(id: string): { type: DocType; sourceId: string } | null {
  const [type, sourceId] = decodeURIComponent(id).split("--");
  if (!type || !sourceId || !(type in DOC_LABEL)) return null;
  return { type: type as DocType, sourceId };
}

export function docExists(s: DemoState, type: DocType, sourceId: string) {
  switch (type) {
    case "solicitud":
    case "pagare":
    case "estado-credito":
      return s.credits.some((c) => c.id === sourceId);
    case "recibo-cobro":
      return s.collections.some((c) => c.id === sourceId);
    case "estado-inversion":
      return s.investments.some((c) => c.id === sourceId);
    case "recibo-inversion":
      return s.investmentMovements.some((c) => c.id === sourceId);
    case "corte-caja":
      return /^\d{4}-\d{2}-\d{2}$/.test(sourceId) && sourceId <= CUTOFF;
  }
}

export function docEntity(s: DemoState, type: DocType, sourceId: string): string {
  if (type === "solicitud" || type === "pagare" || type === "estado-credito") {
    const c = s.credits.find((x) => x.id === sourceId);
    return c ? `${c.key} · ${s.clients.find((x) => x.id === c.clientId)?.name}` : sourceId;
  }
  if (type === "recibo-cobro") {
    const c = s.collections.find((x) => x.id === sourceId);
    const cr = c && s.credits.find((x) => x.id === c.creditId);
    return c && cr ? `${c.folio} · ${cr.key}` : sourceId;
  }
  if (type === "estado-inversion") {
    const i = s.investments.find((x) => x.id === sourceId);
    return i ? `${i.key} · ${s.investors.find((x) => x.id === i.investorId)?.name}` : sourceId;
  }
  if (type === "recibo-inversion") {
    const m = s.investmentMovements.find((x) => x.id === sourceId);
    const i = m && s.investments.find((x) => x.id === m.investmentId);
    return m && i ? `${m.folio} · ${i.key}` : sourceId;
  }
  return `Caja · ${fdate(sourceId)}`;
}

function Header({ title, folio, date }: { title: string; folio: string; date: string }) {
  return (
    <div className="flex items-start justify-between border-b-2 border-[#09242B] pb-4">
      <div className="flex items-center gap-3">
        <Monogram size={40} />
        <div>
          <p className="font-serif text-[22px] font-semibold leading-none text-[#09242B]">Apsara</p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-[#52656C]">Gestión financiera · logotipo conceptual</p>
        </div>
      </div>
      <div className="text-right">
        <p className="font-serif text-[18px] font-semibold text-[#09242B]">{title}</p>
        <p className="mt-1 text-[11px] text-[#52656C]">
          Folio <b className="text-[#12252E]">{folio}</b>
        </p>
        <p className="text-[11px] text-[#52656C]">{fdateLong(date)}</p>
      </div>
    </div>
  );
}

function Grid({ items, cols = 2 }: { items: [string, string][]; cols?: 2 | 3 }) {
  return (
    <dl className={cn("mt-4 grid gap-x-6 gap-y-1.5 text-[11.5px]", cols === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {items.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2 border-b border-dotted border-[#cfd9dc] pb-1">
          <dt className="text-[#52656C]">{k}</dt>
          <dd className="tnum text-right font-medium text-[#12252E]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Blocks({ cols }: { cols: { title: string; items: [string, string][] }[] }) {
  return (
    <div className="mt-5 grid grid-cols-3 gap-5 text-[10.5px]">
      {cols.map((c) => (
        <div key={c.title}>
          <p className="mb-1.5 font-bold text-[#09242B]">{c.title}</p>
          <dl className="space-y-1">
            {c.items.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <dt className="font-semibold uppercase tracking-[0.02em] text-[#52656C]">{k}</dt>
                <dd className="tnum text-right text-[#12252E]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

function Signatures({ labels }: { labels: string[] }) {
  return (
    <div className={cn("mt-14 grid gap-10", labels.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
      {labels.map((l) => (
        <div key={l} className="text-center">
          <div className="mx-auto h-px w-full bg-[#12252E]" />
          <p className="mt-1.5 text-[10.5px] text-[#52656C]">{l}</p>
        </div>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <div className="absolute inset-x-[0.65in] bottom-[0.45in] border-t border-[#DCE4E7] pt-2 text-center text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[#A1242D]">
      Documento de demostración — sin validez · datos ficticios
    </div>
  );
}

function Watermark() {
  return <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"><span className="rotate-[-28deg] select-none font-serif text-[120px] font-bold text-[#09242B]/[0.035]">DEMO</span></div>;
}

function SimpleTable({ head, rows, foot }: { head: string[]; rows: (string | number)[][]; foot?: (string | number)[] }) {
  return (
    <table className="mt-4 w-full text-[11px]">
      <thead>
        <tr className="bg-[#09242B] text-white">
          {head.map((h, i) => (
            <th key={h} className={cn("px-2 py-1.5 font-semibold", i === 0 ? "text-left" : "text-right")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-[#eaf0f2]">
            {r.map((c, j) => (
              <td key={j} className={cn("tnum px-2 py-1.5", j === 0 ? "text-left" : "text-right")}>
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {foot && (
        <tfoot>
          <tr className="bg-[#eef3f2] font-semibold">
            {foot.map((c, j) => (
              <td key={j} className={cn("tnum px-2 py-1.5", j === 0 ? "text-left" : "text-right")}>
                {c}
              </td>
            ))}
          </tr>
        </tfoot>
      )}
    </table>
  );
}

export function DocumentSheet({ state, type, sourceId }: { state: DemoState; type: DocType; sourceId: string }) {
  let body: React.ReactNode = null;

  if (type === "solicitud" || type === "pagare" || type === "estado-credito") {
    const credit = state.credits.find((c) => c.id === sourceId)!;
    const client = state.clients.find((c) => c.id === credit.clientId)!;
    const sum = summarizeCredit(credit, state.installments);
    const guarantor = state.guarantors.find((g) => g.creditId === credit.id);
    const guarantees = state.guarantees.filter((g) => g.creditId === credit.id);
    if (type === "solicitud") {
      body = (
        <>
          <Header title="Solicitud de crédito" folio={`SOL-${credit.key}`} date={credit.startDate} />
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Datos del solicitante</h3>
          <Grid items={[["Nombre", client.name], ["Clave", client.key], ["Tipo de persona", client.personType], ["RFC", client.rfc], ["CURP", client.curp], ["Celular", client.contact.mobile], ["Correo", client.contact.email], ["Domicilio", `${client.address.street}, ${client.address.colony}`], ["Municipio / Estado", `${client.address.municipality}, ${client.address.state}`], ["CP", client.address.zip]]} />
          <h3 className="mt-6 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Crédito solicitado</h3>
          <Grid items={[["Monto", money(credit.principalCents)], ["Plazo", `${credit.term} meses`], ["Modalidad", MODE_LABEL[credit.mode]], ["Tasa de interés", rateLabel(credit.rate)], ["Tasa moratoria", rateLabel(credit.lateRate)], ["Contexto", credit.channel === "efectivo" ? "Efectivo" : "Transferencia"]]} />
          <h3 className="mt-6 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Aval y garantías</h3>
          <Grid items={[["Aval", guarantor?.name ?? "Sin aval"], ["Garantías", guarantees.length ? guarantees.map((g) => g.description).join("; ") : "Sin garantías"]]} />
          <p className="mt-6 text-[10.5px] leading-relaxed text-[#52656C]">Esqueleto visual de la solicitud. El contenido legal definitivo se integrará a partir de las plantillas Word actuales de Apsara.</p>
          <Signatures labels={["Firma del solicitante (visual)", "Firma del aval (visual)", "Recibe Apsara (visual)"]} />
        </>
      );
    } else if (type === "pagare") {
      body = (
        <>
          <Header title="Pagaré" folio={`PAG-${credit.key}`} date={credit.startDate} />
          <div className="mt-8 rounded-lg border border-[#DCE4E7] p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-[12px] text-[#52656C]">Bueno por</span>
              <span className="tnum font-serif text-[26px] font-semibold text-[#09242B]">{money(credit.principalCents)}</span>
            </div>
            <div className="mt-6 space-y-3 text-[11.5px] leading-relaxed text-[#12252E]">
              <div className="h-3 w-full rounded bg-[#eef2f3]" />
              <div className="h-3 w-[94%] rounded bg-[#eef2f3]" />
              <div className="h-3 w-[97%] rounded bg-[#eef2f3]" />
              <div className="h-3 w-[70%] rounded bg-[#eef2f3]" />
            </div>
            <p className="mt-5 text-[10.5px] italic text-[#52656C]">[Texto legal del pagaré por integrar desde la plantilla autorizada de Apsara. Esta vista no redacta obligaciones.]</p>
          </div>
          <Grid items={[["Suscriptor", client.name], ["Clave", client.key], ["Lugar de suscripción", `${client.address.municipality}, ${client.address.state}`], ["Fecha de suscripción", fdate(credit.startDate)], ["Vencimiento", fdate(credit.dueDate)], ["Plazo", `${credit.term} meses`], ["Tasa ordinaria", rateLabel(credit.rate)], ["Tasa moratoria", rateLabel(credit.lateRate)]]} />
          <Signatures labels={["Suscriptor (visual)", guarantor ? `Aval: ${guarantor.name} (visual)` : "Aval (visual)"]} />
        </>
      );
    } else {
      body = (
        <>
          <Header title="Crédito · Estado de cuenta" folio={`EC-${credit.key}`} date={CUTOFF} />
          <Blocks
            cols={[
              { title: "Datos del cliente", items: [["Clave", credit.key], ["Nombre", client.name], ["Dirección", client.address.street], ["Colonia", client.address.colony], ["Municipio", `${client.address.municipality}, ${client.address.state}`], ["Teléfono", client.contact.mobile]] },
              { title: "Datos del préstamo", items: [["Fecha de emisión", fdate(credit.startDate)], ["Monto inicial", money(credit.principalCents)], ["Plazo", `${credit.term} meses`], ["Tasa de interés", rateLabel(credit.rate)], ["Interés moratorio", rateLabel(credit.lateRate)], ["Interés mensual", money(sum.monthlyPayment)], ["Gastos apertura", "—"]] },
              { title: "Situación actual", items: [["Fecha del reporte", fdate(CUTOFF)], ["Aumento capital", money(0)], ["Disminución capital", money(sum.capitalPaid)], ["Saldo capital", money(sum.capitalBalance)], ["Intereses vencidos", money(Math.max(0, sum.overdue - sum.rows.filter((r) => r.kind === "capital" && r.dueDate < CUTOFF).reduce((x, r) => x + Math.max(0, r.originalCents - r.paidCents), 0)))], ["Moratorios", money(sum.lateFee)], ["Gastos diversos", money(0)], ["Pago requerido", money(sum.overdue + sum.lateFee + (sum.nextDue && sum.nextDue.date === CUTOFF ? sum.nextDue.amount : 0))]] },
            ]}
          />
          <div className="mt-4">
            <CreditStatementTable summary={sum} collections={state.collections} compact linkReceipts={false} />
          </div>
          <p className="mt-2 text-[9.5px] text-[#52656C]">Rojo: vencido · negritas: vigente · gris azulado: futuro. Liquidación ilustrativa con corte {fdate(CUTOFF)}.</p>
        </>
      );
    }
  } else if (type === "recibo-cobro") {
    const c = state.collections.find((x) => x.id === sourceId)!;
    const credit = state.credits.find((x) => x.id === c.creditId)!;
    const client = state.clients.find((x) => x.id === credit.clientId)!;
    body = (
      <>
        <Header title="Recibo de cobro" folio={c.folio} date={c.paidAt} />
        <Grid items={[["Cliente", client.name], ["Crédito", credit.key], ["Fecha de registro", fdate(c.recordedAt)], ["Fecha de pago", fdate(c.paidAt)], ["Forma de pago", c.method === "efectivo" ? "Efectivo" : "Transferencia"], ["Banco / referencia", c.method === "transferencia" ? `${c.bank} · ${c.reference}` : "—"], ["Estatus", c.status], ["Operador", c.operator]]} />
        <SimpleTable
          head={["Concepto", "Vencimiento", "Pago a saldo", "Pago a moratorio", "Total"]}
          rows={[...c.allocations.map((a) => [a.concept, fdate(a.dueDate), money(a.toBalanceCents), money(a.toLateFeeCents), money(a.toBalanceCents + a.toLateFeeCents)]), ...c.extras.map((e) => [e.label, "—", money(e.cents), money(0), money(e.cents)])]}
          foot={["Total recibido", "", money(collectionToBalance(c) + c.extras.reduce((x, e) => x + e.cents, 0)), money(collectionToLate(c)), money(collectionTotal(c))]}
        />
        <div className="mt-6 flex justify-end">
          <div className="rounded-lg bg-[#09242B] px-5 py-3 text-right text-white">
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/60">Importe recibido</p>
            <p className="tnum font-serif text-[24px] font-semibold">{money(collectionTotal(c))}</p>
          </div>
        </div>
        <Signatures labels={["Recibió (visual)", "Cliente (visual)"]} />
      </>
    );
  } else if (type === "estado-inversion" || type === "recibo-inversion") {
    const mv = type === "recibo-inversion" ? state.investmentMovements.find((m) => m.id === sourceId)! : null;
    const inv = state.investments.find((i) => i.id === (mv ? mv.investmentId : sourceId))!;
    const investor = state.investors.find((x) => x.id === inv.investorId)!;
    const sum = summarizeInvestment(inv, state.investmentMovements);
    if (mv) {
      body = (
        <>
          <Header title={mv.type === "Rendimiento" ? "Recibo de rendimiento" : mv.type === "Retiro de capital" ? "Recibo de retiro de capital" : "Recibo de aportación"} folio={mv.folio} date={mv.paidAt} />
          <Grid items={[["Inversionista", investor.name], ["Inversión", inv.key], ["Fecha de pago", fdate(mv.paidAt)], ["Forma", mv.method === "efectivo" ? "Efectivo" : "Transferencia"], ["Referencia", mv.reference ?? "—"], ["Concepto", mv.type], ["Capital vigente", money(sum.capital)], ["Estatus", mv.status]]} />
          <div className="mt-8 flex justify-end">
            <div className="rounded-lg bg-[#09242B] px-5 py-3 text-right text-white">
              <p className="text-[10px] uppercase tracking-[0.14em] text-white/60">Importe</p>
              <p className="tnum font-serif text-[24px] font-semibold">{money(mv.amountCents)}</p>
            </div>
          </div>
          <p className="mt-4 text-[10.5px] text-[#52656C]">Rendimiento de muestra, separado del capital. No representa un cálculo real.</p>
          <Signatures labels={["Entrega Apsara (visual)", "Recibe inversionista (visual)"]} />
        </>
      );
    } else {
      body = (
        <>
          <Header title="Inversión · Estado de cuenta" folio={`EI-${inv.key}`} date={CUTOFF} />
          <Blocks
            cols={[
              { title: "Datos del inversor", items: [["Clave", investor.key], ["Nombre", investor.name], ["Teléfono", investor.contact.mobile]] },
              { title: "Datos de la inversión", items: [["Fecha de emisión", fdate(inv.startDate)], ["Monto inicial", money(inv.principalCents)], ["Plazo", `${inv.term} meses`], ["Tasa de rend.", rateLabel(inv.rate)], ["Rend. mensual", sum.nextYield ? money(sum.nextYield.amount) : "—"]] },
              { title: "Situación actual", items: [["Fecha del reporte", fdate(CUTOFF)], ["Aumento capital", money(sum.contributed - inv.principalCents)], ["Disminución capital", money(sum.withdrawn)], ["Saldo capital", money(sum.capital)], ["Rend. pagados", money(sum.yieldsPaid)]] },
            ]}
          />
          <InvestmentScheduleTable inv={inv} movements={sum.movements} capital={sum.capital} compact />
          {(() => {
            let cap = 0;
            const rows = sum.movements.map((m) => {
              if (m.type === "Aportación") cap += m.amountCents;
              if (m.type === "Retiro de capital") cap -= m.amountCents;
              return [`${m.folio} · ${m.type}`, fdate(m.paidAt), m.type === "Aportación" ? money(m.amountCents) : "", m.type === "Retiro de capital" ? money(m.amountCents) : "", m.type === "Rendimiento" ? money(m.amountCents) : "", money(cap)];
            });
            return <><p className="mt-5 text-[10.5px] font-bold text-[#09242B]">Movimientos registrados</p><SimpleTable head={["Movimiento", "Fecha", "Aportación", "Retiro", "Rendimiento", "Saldo de capital"]} rows={rows} foot={["Totales", "", money(sum.contributed), money(sum.withdrawn), money(sum.yieldsPaid), money(sum.capital)]} /></>;
          })()}
        </>
      );
    }
  } else if (type === "corte-caja") {
    const d = dayCashSummary(state, sourceId);
    const cut = state.cashCuts.find((c) => c.date === sourceId);
    body = (
      <>
        <Header title="Corte de caja" folio={`CC-${sourceId.replace(/-/g, "")}`} date={sourceId} />
        <Grid items={[["Saldo inicial", money(d.opening)], ["Entradas", money(d.inC)], ["Salidas", money(d.outC)], ["Saldo esperado", money(d.expected)], ["Efectivo contado (demo)", cut ? money(cut.countedCents) : "Pendiente"], ["Diferencia (contado − esperado)", cut ? money(cut.countedCents - d.expected) : "—"]]} />
        <SimpleTable head={["Folio · concepto", "Hora", "Entrada", "Salida"]} rows={d.rows.map((r) => [`${r.folio} · ${r.concept}`, r.time, r.direction === "entrada" ? money(r.amountCents) : "", r.direction === "salida" ? money(r.amountCents) : ""])} foot={["Totales del día", "", money(d.inC), money(d.outC)]} />
        <p className="mt-4 text-[11px] font-semibold text-[#A1242D]">DEMO — sin validez operativa. No cierra la caja de producción.</p>
        <Signatures labels={["Elaboró (visual)", "Revisó (visual)"]} />
      </>
    );
  }

  return (
    <article className="sheet mx-auto" aria-label={DOC_LABEL[type]}>
      <Watermark />
      <div className="relative">{body}</div>
      <Footer />
    </article>
  );
}
