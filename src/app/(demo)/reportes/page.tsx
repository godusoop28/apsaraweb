"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Grid3x3, CalendarClock, Coins, FileSpreadsheet, Layers, Scale, ArrowLeftRight, AlertTriangle } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { REPORTS } from "@/features/reports/reports";

const ICONS = { cartera: Layers, vencidos: AlertTriangle, cobros: BarChart3, vencimientos: CalendarClock, inversiones: FileSpreadsheet, rendimientos: Coins, movimientos: ArrowLeftRight, corte: Scale, intereses: Grid3x3 } as const;

export default function ReportesPage() {
  return (
    <div className="anim-fade">
      <PageHeader title="Reportes" subtitle="Consultas con filtros, vista de impresión y exportación CSV (compatible con Excel) de datos ficticios" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {REPORTS.map((r) => {
          const Icon = ICONS[r.slug as keyof typeof ICONS];
          return (
            <Link key={r.slug} href={`/reportes/${r.slug}`} className="group block rounded-xl focus-visible:outline-2">
              <Card className="flex h-full flex-col p-5 transition-shadow group-hover:shadow-[var(--shadow-pop)]">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <Icon size={20} strokeWidth={1.8} />
                </span>
                <p className="mt-3 text-[15px] font-semibold text-ink">{r.title}</p>
                <p className="mt-1 flex-1 text-[12.5px] text-muted">{r.desc}</p>
                <p className="mt-3 text-[11.5px] font-medium text-ink-2">{r.sums}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-primary">
                  Abrir reporte <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
