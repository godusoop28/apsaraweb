"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Building2, Landmark, Layers, PiggyBank } from "lucide-react";
import { Card, Notice, PageHeader } from "@/components/ui";
import { REPORTS, type ReportArea } from "@/features/reports/reports";
import { CUTOFF_LABEL } from "@/lib/format";
import { useDemo } from "@/lib/store";

const AREAS: { area: ReportArea; icon: typeof Layers }[] = [
  { area: "Créditos", icon: Layers },
  { area: "Inversiones", icon: PiggyBank },
  { area: "Tesorería", icon: Landmark },
  { area: "Gerenciales", icon: Building2 },
];

export default function ReportesPage() {
  const { company } = useDemo();
  return (
    <div className="anim-fade">
      <PageHeader title="Reportes" subtitle={`Reportes por área de ${company ? company.shortName : "ambas empresas (consolidado)"} · fecha de corte ${CUTOFF_LABEL} · vista previa, impresión y CSV compatible con Excel`} />
      <Notice className="mb-3">La exportación es CSV (UTF-8 con BOM) que Excel abre directamente; no es un archivo XLSX nativo. Todos los datos son ficticios.</Notice>
      <div className="space-y-4">
        {AREAS.map(({ area, icon: Icon }) => (
          <section key={area}>
            <h2 className="mb-2 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-ink-2">
              <Icon size={15} className="text-primary" aria-hidden /> {area}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
              {REPORTS.filter((r) => r.area === area).map((r) => (
                <Link key={r.slug} href={`/reportes/${r.slug}`} className="group block rounded-xl focus-visible:outline-2">
                  <Card className="flex h-full flex-col p-3 transition-shadow group-hover:shadow-[var(--shadow-pop)]">
                    <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
                      <BarChart3 size={14} className="text-primary" aria-hidden /> {r.title}
                    </p>
                    <p className="mt-1 flex-1 text-[12px] text-muted">{r.desc}</p>
                    <p className="mt-2 text-[11px] font-medium text-ink-2">{r.sums}</p>
                    <span className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-primary">
                      Abrir <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
