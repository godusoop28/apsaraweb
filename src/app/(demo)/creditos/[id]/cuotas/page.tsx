"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Card, ChannelBadge, EmptyState, LinkButton, PageHeader, Select, StatusBadge } from "@/components/ui";
import { CuotasPanel } from "@/features/credits/cuotas-panel";
import { summarizeCredit } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useRouter } from "next/navigation";

export default function CuotasPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state } = useDemo();
  const credit = state.credits.find((c) => c.id === id);
  if (!credit)
    return (
      <Card className="mt-8">
        <EmptyState icon={AlertTriangle} title="Crédito no encontrado" action={<LinkButton href="/creditos" variant="primary">Volver a cartera</LinkButton>} />
      </Card>
    );
  const sum = summarizeCredit(credit, state.installments);
  const client = state.clients.find((c) => c.id === credit.clientId)!;
  return (
    <div className="anim-fade">
      <PageHeader
        title="Cuotas y vencimientos"
        subtitle="Configura condiciones a la izquierda y consulta el control de pagos a la derecha, como en el sistema actual."
        back={
          <Link href={`/creditos/${credit.id}`} aria-label="Volver al expediente" className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-2 hover:bg-canvas">
            <ArrowLeft size={17} />
          </Link>
        }
        meta={
          <>
            <Link href={`/creditos/${credit.id}`} className="rounded-lg border border-line bg-white px-2.5 py-0.5 text-[13.5px] font-semibold text-ink hover:text-primary">
              {credit.key}
            </Link>
            <span className="text-[13px] text-ink-2">{client.name}</span>
            <StatusBadge status={sum.status} />
            <ChannelBadge channel={credit.channel} />
          </>
        }
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="sel-cr" className="text-[12.5px] text-muted">
              Crédito de ejemplo
            </label>
            <Select id="sel-cr" className="h-9 w-[260px]" value={credit.id} onChange={(e) => router.push(`/creditos/${e.target.value}/cuotas`)}>
              <option value="cr01">CR-D001 · Interés sobre capital total</option>
              <option value="cr03">CR-D003 · Saldos insolutos</option>
              <option value="cr02">CR-D002 · Pagos fijos</option>
              {!["cr01", "cr02", "cr03"].includes(credit.id) && <option value={credit.id}>{credit.key}</option>}
            </Select>
          </div>
        }
      />
      <CuotasPanel key={credit.id} credit={credit} rows={sum.rows} />
    </div>
  );
}
