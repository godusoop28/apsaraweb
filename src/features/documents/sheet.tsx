"use client";

import { Monogram } from "@/components/layout/logo";
import { CreditStatementTable } from "@/features/credits/statement";
import { InvestmentScheduleTable } from "@/features/investments/schedule-table";
import { CUTOFF, cn, fdate, fdateLong, money, rateLabel } from "@/lib/format";
import { MODE_LABEL } from "@/lib/schedule";
import { capitalBalanceAround, collectionBreakdown, collectionToBalance, collectionToLate, collectionToVat, collectionTotal, dayCashSummary, frequencyLabel, scopeState, summarizeCredit, summarizeInvestment } from "@/lib/selectors";
import type { CompanyId, DemoState, DocType } from "@/lib/types";
import { accessPosition } from "@/lib/finance";

export const DOC_LABEL: Record<DocType, string> = {
  solicitud: "Solicitud de crédito",
  pagare: "Pagaré",
  "contrato-credito": "Contrato de crédito",
  "contrato-inversion": "Contrato de inversión",
  "estado-credito": "Estado de cuenta de crédito",
  "recibo-cobro": "Recibo de cobro",
  "estado-inversion": "Estado de cuenta de inversión",
  "recibo-inversion": "Recibo de pago a inversionista",
  "corte-caja": "Corte de caja",
  expediente: "Documentos del expediente",
};

export type DocCategory = "expedientes" | "contratos" | "recibos" | "estados" | "cortes";
export const DOC_CATEGORY: Record<DocType, DocCategory> = {
  solicitud: "expedientes",
  expediente: "expedientes",
  pagare: "contratos",
  "contrato-credito": "contratos",
  "contrato-inversion": "contratos",
  "recibo-cobro": "recibos",
  "recibo-inversion": "recibos",
  "estado-credito": "estados",
  "estado-inversion": "estados",
  "corte-caja": "cortes",
};
export const CATEGORY_LABEL: Record<DocCategory, string> = { expedientes: "Expedientes documentales", contratos: "Contratos y pagarés", recibos: "Recibos", estados: "Estados de cuenta", cortes: "Cortes de caja" };

export function parseDocId(id: string): { type: DocType; sourceId: string } | null {
  const [type, sourceId] = decodeURIComponent(id).split("--");
  if (!type || !sourceId || !(type in DOC_LABEL)) return null;
  return { type: type as DocType, sourceId };
}

const isCreditDoc = (t: DocType) => t === "solicitud" || t === "pagare" || t === "estado-credito" || t === "contrato-credito" || t === "expediente";
const isInvDoc = (t: DocType) => t === "estado-inversion" || t === "contrato-inversion";
const cutParts = (sourceId: string) => {
  const [cid, date] = sourceId.includes("~") ? sourceId.split("~") : ["apsara", sourceId];
  return { cid: cid as CompanyId, date };
};

export function docExists(s: DemoState, type: DocType, sourceId: string) {
  if (isCreditDoc(type)) return s.credits.some((c) => c.id === sourceId);
  if (isInvDoc(type)) return s.investments.some((c) => c.id === sourceId);
  // El recibo necesita también el crédito / la inversión: un rol puede ver cobros (Tesorería) sin tener acceso a créditos.
  if (type === "recibo-cobro") return s.collections.some((c) => c.id === sourceId && s.credits.some((cr) => cr.id === c.creditId && s.clients.some((cl) => cl.id === cr.clientId)));
  if (type === "recibo-inversion") return s.investmentMovements.some((c) => c.id === sourceId && s.investments.some((i) => i.id === c.investmentId && s.investors.some((v) => v.id === i.investorId)));
  const { cid, date } = cutParts(sourceId);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= CUTOFF && s.companies.some((c) => c.id === cid && c.cashEnabled) && s.cashMovements.some((m) => m.companyId === cid);
}

/** Empresa a la que pertenece el documento. */
export function docCompany(s: DemoState, type: DocType, sourceId: string): CompanyId | undefined {
  if (isCreditDoc(type)) return s.credits.find((c) => c.id === sourceId)?.companyId;
  if (isInvDoc(type)) return s.investments.find((c) => c.id === sourceId)?.companyId;
  if (type === "recibo-cobro") return s.collections.find((c) => c.id === sourceId)?.companyId;
  if (type === "recibo-inversion") return s.investmentMovements.find((c) => c.id === sourceId)?.companyId;
  return cutParts(sourceId).cid;
}

export function docEntity(s: DemoState, type: DocType, sourceId: string): string {
  if (isCreditDoc(type)) {
    const c = s.credits.find((x) => x.id === sourceId);
    return c ? `${c.key} · ${s.clients.find((x) => x.id === c.clientId)?.name}` : sourceId;
  }
  if (type === "recibo-cobro") {
    const c = s.collections.find((x) => x.id === sourceId);
    const cr = c && s.credits.find((x) => x.id === c.creditId);
    return c && cr ? `${c.folio} · ${cr.key}` : sourceId;
  }
  if (isInvDoc(type)) {
    const i = s.investments.find((x) => x.id === sourceId);
    return i ? `${i.key} · ${s.investors.find((x) => x.id === i.investorId)?.name}` : sourceId;
  }
  if (type === "recibo-inversion") {
    const m = s.investmentMovements.find((x) => x.id === sourceId);
    const i = m && s.investments.find((x) => x.id === m.investmentId);
    return m && i ? `${m.folio} · ${i.key}` : sourceId;
  }
  const { cid, date } = cutParts(sourceId);
  return `Caja ${cid.toUpperCase()} · ${fdate(date)}`;
}

export const DEMO_MARK = "DEMOSTRACIÓN — SIN VALIDEZ LEGAL";

function Header({ title, folio, date, company }: { title: string; folio: string; date: string; company?: string }) {
  return (
    <div className="flex items-start justify-between border-b-2 border-[#09242B] pb-4">
      <div className="flex items-center gap-3">
        <Monogram size={40} />
        <div>
          <p className="font-serif text-[22px] font-semibold leading-none text-[#09242B]">{company ?? "Empresa"}</p>
          <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-[#52656C]">Plantilla de documento</p>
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
      {DEMO_MARK}
    </div>
  );
}

function Watermark() {
  return <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"><span className="rotate-[-28deg] select-none whitespace-nowrap font-serif text-[46px] font-bold text-[#A1242D]/[0.07]">{DEMO_MARK}</span></div>;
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
  const cname = state.companies.find((c) => c.id === docCompany(state, type, sourceId))?.shortName;
  const H = (props: { title: string; folio: string; date: string }) => <Header {...props} company={cname} />;
  const Placeholder = ({ lines = 4, note }: { lines?: number; note: string }) => (
    <div className="mt-4 rounded-lg border border-[#DCE4E7] p-4">
      <div className="space-y-2.5">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="h-2.5 rounded bg-[#eef2f3]" style={{ width: `${[100, 94, 97, 70, 88, 76][i % 6]}%` }} />
        ))}
      </div>
      <p className="mt-3 text-[10.5px] italic text-[#52656C]">{note}</p>
    </div>
  );

  if (isCreditDoc(type)) {
    const credit = state.credits.find((c) => c.id === sourceId)!;
    const client = state.clients.find((c) => c.id === credit.clientId)!;
    const sum = summarizeCredit(credit, state.installments);
    const guarantor = state.guarantors.find((g) => g.creditId === credit.id);
    const guarantees = state.guarantees.filter((g) => g.creditId === credit.id);
    if (type === "solicitud") {
      body = (
        <>
          <H title="Solicitud de crédito" folio={`SOL-${credit.key}`} date={credit.startDate} />
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Datos del solicitante</h3>
          <Grid items={[["Nombre", client.name], ["Clave", client.key], ["Tipo de persona", client.personType], ["RFC", client.rfc], ["CURP", client.curp], ["Celular", client.contact.mobile], ["Correo", client.contact.email], ["Domicilio", `${client.address.street}, ${client.address.colony}`], ["Municipio / Estado", `${client.address.municipality}, ${client.address.state}`], ["CP", client.address.zip]]} />
          <h3 className="mt-6 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Crédito solicitado</h3>
          <Grid items={[["Monto", money(credit.principalCents)], ["Plazo", `${credit.term} meses`], ["Modalidad", MODE_LABEL[credit.mode]], ["Tasa de interés", rateLabel(credit.rate)], ["Tasa moratoria", rateLabel(credit.lateRate)], ["Forma de pago", credit.channel === "efectivo" ? "Efectivo" : "Transferencia"]]} />
          <h3 className="mt-6 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Aval y garantías</h3>
          <Grid items={[["Aval", guarantor?.name ?? "Sin aval"], ["Garantías", guarantees.length ? guarantees.map((g) => g.description).join("; ") : "Sin garantías"]]} />
          <p className="mt-6 text-[10.5px] leading-relaxed text-[#52656C]">Esqueleto visual de la solicitud. El contenido definitivo se integrará con las plantillas que el cliente autorice y valide.</p>
          <Signatures labels={["Firma del solicitante (visual)", "Firma del aval (visual)", "Recibe Apsara (visual)"]} />
        </>
      );
    } else if (type === "pagare") {
      body = (
        <>
          <H title="Pagaré" folio={`PAG-${credit.key}`} date={credit.startDate} />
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
            <p className="mt-5 text-[10.5px] italic text-[#52656C]">[Texto del pagaré por integrar desde la plantilla autorizada por el cliente. Esta vista no redacta obligaciones.]</p>
          </div>
          <Grid items={[["Suscriptor", client.name], ["Clave", client.key], ["Lugar de suscripción", `${client.address.municipality}, ${client.address.state}`], ["Fecha de suscripción", fdate(credit.startDate)], ["Vencimiento", fdate(credit.dueDate)], ["Plazo", `${credit.term} meses`], ["Tasa ordinaria", rateLabel(credit.rate)], ["Tasa moratoria", rateLabel(credit.lateRate)]]} />
          <Signatures labels={["Suscriptor (visual)", guarantor ? `Aval: ${guarantor.name} (visual)` : "Aval (visual)"]} />
        </>
      );
    } else if (type === "contrato-credito") {
      body = (
        <>
          <H title="Contrato de crédito" folio={`CTO-${credit.key}`} date={credit.startDate} />
          <Grid items={[["Acreditado", client.name], ["Clave", client.key], ["RFC", client.rfc], ["Domicilio", `${client.address.street}, ${client.address.municipality}`], ["Monto", money(credit.principalCents)], ["Plazo", `${credit.term} meses`], ["Modalidad", MODE_LABEL[credit.mode]], ["Tasa ordinaria", rateLabel(credit.rate)], ["Tasa moratoria", rateLabel(credit.lateRate)], ["Vencimiento", fdate(credit.dueDate)]]} />
          <h3 className="mt-6 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Declaraciones</h3>
          <Placeholder lines={3} note="[Espacio para declaraciones. Redacción definitiva pendiente de la plantilla autorizada.]" />
          <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Cláusulas</h3>
          <Placeholder lines={6} note="[Espacio para cláusulas. Este prototipo no inventa texto jurídico.]" />
          <Grid items={[["Garantías", guarantees.length ? guarantees.map((g) => `${g.key} ${g.description}`).join("; ") : "Sin garantías"], ["Aval", guarantor?.name ?? "Sin aval"]]} />
          <Signatures labels={["Acreditado (visual)", guarantor ? "Aval (visual)" : "Testigo (visual)", `Por ${cname ?? "la empresa"} (visual)`]} />
        </>
      );
    } else if (type === "expediente") {
      body = (
        <>
          <H title="Carátula de expediente documental" folio={`EXP-${credit.key}`} date={CUTOFF} />
          <Grid items={[["Cliente", client.name], ["Clave cliente", client.key], ["Crédito", credit.key], ["Id. heredado", credit.legacyId ?? "—"], ["Tipo de persona", client.personType], ["Estatus del cliente", client.status]]} />
          <SimpleTable head={["Documento", "Grupo", "Estado"]} rows={client.documents.map((d) => [d.label, d.group, d.status])} foot={["Disponibles", "", `${client.documents.filter((d) => d.status === "Disponible").length} de ${client.documents.length}`]} />
          <p className="mt-3 text-[10.5px] text-[#52656C]">Checklist documental capturado en el sistema.</p>
        </>
      );
    } else {
      body = (
        <>
          <H title="Crédito · Estado de cuenta" folio={`EC-${credit.key}`} date={CUTOFF} />
          <Blocks
            cols={[
              { title: "Datos del cliente", items: [["Clave", credit.key], ["Nombre", client.name], ["Dirección", client.address.street], ["Colonia", client.address.colony], ["Municipio", `${client.address.municipality}, ${client.address.state}`], ["Teléfono", client.contact.mobile]] },
              { title: "Datos del préstamo", items: [["Fecha de emisión", fdate(credit.startDate)], ["Monto inicial", money(credit.principalCents)], ["Plazo", `${credit.term} meses`], ["Tasa de interés", rateLabel(credit.rate)], ["Interés moratorio", rateLabel(credit.lateRate)], ["Interés mensual", money(sum.monthlyPayment)], ["Gastos apertura", "—"]] },
              { title: "Situación actual", items: [["Fecha del reporte", fdate(CUTOFF)], ["Aumento capital", money(0)], ["Disminución capital", money(sum.capitalPaid)], ["Saldo capital", money(sum.capitalBalance)], ["Intereses pagados", money(sum.interestPaid)], ["Intereses pendientes", money(sum.interestPending)], ["Saldo vencido", money(sum.overdue)], ["Moratorios", money(sum.lateFee)], ["Otros conceptos", money(sum.otherPending)], ["Pago pendiente", money(accessPosition(sum).pagoPend)], ["Pago de liquidación", money(accessPosition(sum).pagoLiquid)]] },
            ]}
          />
          <div className="mt-4">
            <CreditStatementTable summary={sum} collections={state.collections} compact linkReceipts={false} />
          </div>
          <p className="mt-2 text-[9.5px] text-[#52656C]">Rojo: vencido · negritas: vigente · gris azulado: futuro. Pago pendiente y pago de liquidación con la consulta ConCliente de Access al {fdate(CUTOFF)}: intereses vencidos y moratorios (registrados o calculados con la regla de Access); la liquidación suma el saldo de capital y no incluye intereses futuros, gastos ni IVA.</p>
        </>
      );
    }
  } else if (type === "recibo-cobro") {
    const c = state.collections.find((x) => x.id === sourceId)!;
    const credit = state.credits.find((x) => x.id === c.creditId)!;
    const client = state.clients.find((x) => x.id === credit.clientId)!;
    body = (
      <>
        <H title="Recibo de cobro" folio={c.folio} date={c.paidAt} />
        <Grid items={[["Cliente", client.name], ["Crédito", credit.key], ["Fecha de registro", fdate(c.recordedAt)], ["Fecha de pago", fdate(c.paidAt)], ["Forma de pago", c.method === "efectivo" ? "Efectivo" : "Transferencia"], ["Banco / referencia", c.method === "transferencia" ? `${c.bank} · ${c.reference}` : "—"], ["Estatus", c.status], ["Operador", c.operator]]} />
        {c.status === "Revertido" && <p className="mt-2 text-[11px] font-semibold text-[#A1242D]">COBRO REVERTIDO el {fdate(c.reversedAt)}.</p>}
        <SimpleTable
          head={["Concepto", "Vencimiento", "Pago a saldo", "Pago a moratorio", "Pago a IVA", "Total"]}
          rows={[...c.allocations.map((a) => [a.concept, fdate(a.dueDate), money(a.toBalanceCents), money(a.toLateFeeCents), money(a.toVatCents ?? 0), money(a.toBalanceCents + a.toLateFeeCents + (a.toVatCents ?? 0))]), ...c.extras.map((e) => [e.label, "—", money(e.cents), money(0), money(e.vatCents ?? 0), money(e.cents + (e.vatCents ?? 0))])]}
          foot={["Total recibido", "", money(collectionToBalance(c) + c.extras.reduce((x, e) => x + e.cents, 0)), money(collectionToLate(c)), money(collectionToVat(c)), money(collectionTotal(c))]}
        />
        {(() => {
          const b = collectionBreakdown(c, state.installments);
          const cap = capitalBalanceAround(c, credit, state.installments, state.collections);
          return (
            <>
              <Grid cols={3} items={[["Capital", money(b.capital)], ["Intereses", money(b.interes)], ["Moratorios", money(b.moratorio)], ["Otros conceptos", money(b.otros)], ["IVA", money(b.iva)], ["Total", money(b.total)]]} />
              <Grid cols={3} items={[["Saldo de capital anterior", money(cap.before)], ["Abono a capital", money(b.capital)], ["Nuevo saldo de capital", money(cap.after)]]} />
            </>
          );
        })()}
        <div className="mt-6 flex justify-end">
          <div className="rounded-lg bg-[#09242B] px-5 py-3 text-right text-white">
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/60">Importe recibido</p>
            <p className="tnum font-serif text-[24px] font-semibold">{money(collectionTotal(c))}</p>
          </div>
        </div>
        <Signatures labels={["Recibió (visual)", "Cliente (visual)"]} />
      </>
    );
  } else if (type === "contrato-inversion") {
    const inv = state.investments.find((i) => i.id === sourceId)!;
    const investor = state.investors.find((x) => x.id === inv.investorId)!;
    body = (
      <>
        <H title="Contrato de inversión" folio={`CTI-${inv.key}`} date={inv.startDate} />
        <Grid items={[["Inversionista", investor.name], ["Clave", investor.key], ["RFC", investor.rfc], ["Tipo de inversión", inv.investmentType], ["Capital", money(inv.principalCents)], ["Plazo", `${inv.term} meses`], ["Tasa de rendimiento", rateLabel(inv.rate)], ["Frecuencia de pago", frequencyLabel(inv)], ["Apertura", fdate(inv.startDate)], ["Vencimiento", fdate(inv.dueDate)]]} />
        <h3 className="mt-5 text-[12px] font-bold uppercase tracking-[0.1em] text-[#087F65]">Beneficiarios</h3>
        <Grid items={investor.beneficiaries.length ? investor.beneficiaries.map((b) => [b.name, `${b.relation} · ${b.pct}%`] as [string, string]) : [["Beneficiarios", "No capturados"]]} />
        <Placeholder lines={6} note="[Espacio para cláusulas del contrato de inversión. Redacción definitiva pendiente de plantilla autorizada.]" />
        <Signatures labels={["Inversionista (visual)", `Por ${cname ?? "la empresa"} (visual)`]} />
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
          <H title={mv.type === "Rendimiento" ? "Recibo de pago de rendimiento" : mv.type.startsWith("Retiro") ? "Recibo de retiro de capital" : "Recibo de aportación"} folio={mv.folio} date={mv.paidAt} />
          <Grid items={[["Inversionista", investor.name], ["Inversión", inv.key], ["Fecha de pago", fdate(mv.paidAt)], ["Vencimiento", fdate(mv.dueDate)], ["Forma", mv.method === "efectivo" ? "Efectivo" : "Transferencia"], ["Banco / referencia", mv.bank ? `${mv.bank} · ${mv.reference ?? ""}` : "—"], ["Concepto", mv.type], ["Capital vigente", money(sum.capital)], ["Estatus", mv.status]]} />
          {mv.grossCents !== undefined && <Grid cols={3} items={[["Importe bruto", money(mv.grossCents)], ["IVA (opcional)", money(mv.vatCents ?? 0)], ["Retención (opcional)", money(mv.withholdingCents ?? 0)]]} />}
          <div className="mt-8 flex justify-end">
            <div className="rounded-lg bg-[#09242B] px-5 py-3 text-right text-white">
              <p className="text-[10px] uppercase tracking-[0.14em] text-white/60">Importe neto</p>
              <p className="tnum font-serif text-[24px] font-semibold">{money(mv.amountCents)}</p>
            </div>
          </div>
          <p className="mt-4 text-[10.5px] text-[#52656C]">Importes de muestra. Los campos fiscales son opcionales según el perfil de empresa y no aplican porcentajes definidos.</p>
          <Signatures labels={["Entrega Apsara (visual)", "Recibe inversionista (visual)"]} />
        </>
      );
    } else {
      body = (
        <>
          <H title="Inversión · Estado de cuenta" folio={`EI-${inv.key}`} date={CUTOFF} />
          <Blocks
            cols={[
              { title: "Datos del inversor", items: [["Clave", investor.key], ["Nombre", investor.name], ["Teléfono", investor.contact.mobile]] },
              { title: "Datos de la inversión", items: [["Fecha de emisión", fdate(inv.startDate)], ["Monto inicial", money(inv.principalCents)], ["Plazo", `${inv.term} meses`], ["Tasa de rend.", rateLabel(inv.rate)], ["Rend. mensual", money(sum.monthlyYield)]] },
              { title: "Situación actual", items: [["Fecha del reporte", fdate(CUTOFF)], ["Aumento capital", money(sum.contributed - inv.principalCents)], ["Disminución capital", money(sum.withdrawn)], ["Saldo capital", money(sum.capital)], ["Rend. pagados", money(sum.yieldsPaid)]] },
            ]}
          />
          <InvestmentScheduleTable inv={inv} movements={state.investmentMovements} compact />
          {(() => {
            let cap = 0;
            const rows = sum.movements.map((m) => {
              if (m.type === "Aportación" || m.type === "Reinversión") cap += m.amountCents;
              if (m.type.startsWith("Retiro")) cap -= m.amountCents;
              return [`${m.folio} · ${m.type}`, fdate(m.paidAt), m.type === "Aportación" || m.type === "Reinversión" ? money(m.amountCents) : "", m.type.startsWith("Retiro") ? money(m.amountCents) : "", m.type === "Rendimiento" ? money(m.amountCents) : "", money(cap)];
            });
            return <><p className="mt-5 text-[10.5px] font-bold text-[#09242B]">Movimientos registrados</p><SimpleTable head={["Movimiento", "Fecha", "Aportación", "Retiro", "Rendimiento", "Saldo de capital"]} rows={rows} foot={["Totales", "", money(sum.contributed + sum.reinvested), money(sum.withdrawn), money(sum.yieldsPaid), money(sum.capital)]} /></>;
          })()}
        </>
      );
    }
  } else if (type === "corte-caja") {
    const { cid, date } = cutParts(sourceId);
    const cs = scopeState(state, cid);
    const d = dayCashSummary(cs, date);
    const cut = cs.cashCuts.find((c) => c.date === date);
    body = (
      <>
        <H title="Corte de caja" folio={`${cid === "ashir" ? "AS" : "AP"}-CC-${date.replace(/-/g, "")}`} date={date} />
        <Grid items={[["Saldo inicial", money(d.opening)], ["Entradas", money(d.inC)], ["Salidas", money(d.outC)], ["Saldo esperado", money(d.expected)], ["Efectivo contado", cut ? money(cut.countedCents) : "Pendiente"], ["Diferencia (contado − esperado)", cut ? money(cut.countedCents - d.expected) : "—"], ["Operador", cut?.operator ?? "Caja"], ["Observación", cut?.notes || "—"]]} />
        <SimpleTable head={["Folio · concepto", "Hora", "Entrada", "Salida"]} rows={d.rows.map((r) => [`${r.folio} · ${r.concept}`, r.time, r.direction === "entrada" ? money(r.amountCents) : "", r.direction === "salida" ? money(r.amountCents) : ""])} foot={["Totales del día", "", money(d.inC), money(d.outC)]} />
        <p className="mt-4 text-[11px] font-semibold text-[#A1242D]">{DEMO_MARK}. No cierra ninguna caja real.</p>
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
