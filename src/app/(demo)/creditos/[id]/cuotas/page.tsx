"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CompanyBadge, NotInCompany } from "@/components/company";
import { ChannelBadge, PageHeader, Select, StatusBadge } from "@/components/ui";
import { MODE_SHORT } from "@/lib/schedule";
import { CuotasPanel } from "@/features/credits/cuotas-panel";
import { summarizeCredit } from "@/lib/selectors";
import { useDemo } from "@/lib/store";
import { useRouter } from "next/navigation";

export default function CuotasPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { state } = useDemo();
  const credit = state.credits.find((c) => c.id === id);
  if (!credit) return <NotInCompany kind="credits" id={id} backHref="/creditos" backLabel="Volver a cartera" />;
  const sum = summarizeCredit(credit, state.installments);
  const client = state.clients.find((c) => c.id === credit.clientId)!;
  return (
    <div className="anim-fade">
      <PageHeader
        title="Cuotas y vencimientos"
        subtitle="Equivale a la pestaña “Cuotas y venc.” de Access: condiciones a la izquierda, tabla generada a la derecha."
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
            <CompanyBadge id={credit.companyId} />
            <StatusBadge status={sum.status} />
            <ChannelBadge channel={credit.channel} />
          </>
        }
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="sel-cr" className="text-[12.5px] text-muted">
              Crédito
            </label>
            <Select id="sel-cr" className="h-9 w-[260px]" value={credit.id} onChange={(e) => router.push(`/creditos/${e.target.value}/cuotas`)}>
              {state.credits.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.key} · {MODE_SHORT[c.mode]}
                </option>
              ))}
            </Select>
          </div>
        }
      />
      <CuotasPanel key={credit.id} credit={credit} rows={sum.rows} />
    </div>
  );
}
