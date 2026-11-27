"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BellRing, CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { DataTable } from "@/components/data-table";
import { Card, ChannelBadge, EmptyState, LinkButton, Notice, PageHeader, Segmented, StatusBadge } from "@/components/ui";
import { addMonths, CUTOFF, cn, fdate, money, monthLong, weekday } from "@/lib/format";
import { balanceOf, installmentStatus, lateOf, matchContext } from "@/lib/selectors";
import { useDemo } from "@/lib/store";

interface Due {
  key: string;
  creditId: string;
  creditKey: string;
  client: string;
  date: string;
  amount: number;
  late: number;
  status: string;
  channel: "efectivo" | "transferencia";
}

export default function VencimientosPage() {
  const { state, prefs } = useDemo();
  const [view, setView] = useState<"calendario" | "lista">("calendario");
  const [month, setMonth] = useState("2026-11-01");
  const [day, setDay] = useState<string>(CUTOFF);

  const dues = useMemo<Due[]>(() => {
    const map = new Map<string, Due>();
    for (const r of state.installments) {
      if (balanceOf(r) + lateOf(r) <= 0) continue;
      const cr = state.credits.find((c) => c.id === r.creditId)!;
      if (!matchContext(prefs.context, cr.channel)) continue;
      const k = `${r.creditId}|${r.dueDate}`;
      const st = installmentStatus(r);
      const cur = map.get(k) ?? { key: k, creditId: cr.id, creditKey: cr.key, client: state.clients.find((c) => c.id === cr.clientId)!.name, date: r.dueDate, amount: 0, late: 0, status: st, channel: cr.channel };
      cur.amount += balanceOf(r);
      cur.late += lateOf(r);
      if (st === "Vencida") cur.status = "Vencida";
      map.set(k, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [state, prefs.context]);

  const inMonth = dues.filter((d) => d.date.startsWith(month.slice(0, 7)));
  const overdueBefore = dues.filter((d) => d.date < month && d.status === "Vencida");
  const byDay = new Map<string, Due[]>();
  for (const d of inMonth) byDay.set(d.date, [...(byDay.get(d.date) ?? []), d]);

  const first = weekday(month);
  const offset = (first + 6) % 7; // semana inicia lunes
  const daysIn = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysIn }, (_, i) => `${month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);
  const selected = byDay.get(day) ?? [];

  return (
    <div className="anim-fade">
      <PageHeader
        title="Vencimientos"
        subtitle="Calendario mensual de cuotas por cobrar y vencidas"
        actions={
          <>
            <Segmented label="Vista" value={view} onChange={setView} options={[{ value: "calendario", label: <span className="flex items-center gap-1.5"><CalendarDays size={14} /> Calendario</span> }, { value: "lista", label: <span className="flex items-center gap-1.5"><List size={14} /> Lista</span> }]} />
            <LinkButton href="/mejoras" icon={BellRing}>
              Avisos por WhatsApp (por definir)
            </LinkButton>
          </>
        }
      />
      {view === "calendario" ? (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <button type="button" aria-label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))} className="flex h-9 w-9 items-center justify-center rounded-lg border border-line hover:bg-canvas">
                <ChevronLeft size={16} />
              </button>
              <h2 className="font-serif text-[20px] font-semibold capitalize">{monthLong(month.slice(0, 7))}</h2>
              <button type="button" aria-label="Mes siguiente" onClick={() => setMonth(addMonths(month, 1))} className="flex h-9 w-9 items-center justify-center rounded-lg border border-line hover:bg-canvas">
                <ChevronRight size={16} />
              </button>
            </div>
            {overdueBefore.length > 0 && (
              <Notice tone="bad" className="mb-3">
                {overdueBefore.length} vencimientos de meses anteriores siguen pendientes · {money(overdueBefore.reduce((x, d) => x + d.amount, 0))}
              </Notice>
            )}
            <div className="grid grid-cols-7 gap-1 text-center sm:gap-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {cells.map((c, i) => {
                if (!c) return <div key={i} className="h-[56px] rounded-lg bg-canvas/40 sm:h-[92px]" />;
                const list = byDay.get(c) ?? [];
                const overdue = list.some((d) => d.status === "Vencida");
                const amt = list.reduce((x, d) => x + d.amount, 0);
                const isSel = c === day;
                const isToday = c === CUTOFF;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDay(c)}
                    aria-pressed={isSel}
                    aria-label={`${fdate(c)}: ${list.length} vencimientos`}
                    className={cn("flex h-[56px] flex-col rounded-lg border p-1 text-left transition-colors sm:h-[92px] sm:p-2", isSel ? "border-primary bg-primary-soft" : "border-line bg-white hover:border-[#c5d1d5]", c < CUTOFF && !list.length && "bg-canvas/50")}
                  >
                    <span className={cn("flex h-6 w-6 items-center justify-center rounded-full text-[12.5px] font-semibold", isToday ? "bg-petrol-900 text-white" : "text-ink")}>{Number(c.slice(8))}</span>
                    {list.length > 0 && (
                      <span className="mt-auto">
                        <span className={cn("inline-flex rounded-full px-1.5 text-[10px] font-semibold sm:text-[11px]", overdue ? "bg-bad-bg text-bad" : c <= addMonths(CUTOFF, 0) || c.slice(0, 7) === CUTOFF.slice(0, 7) ? "bg-warn-bg text-warn" : "bg-[#eef2f5] text-future")}>
                          {list.length}<span className="hidden sm:inline">&nbsp;{list.length === 1 ? "crédito" : "créditos"}</span>
                        </span>
                        <span className="tnum mt-0.5 hidden truncate text-[11px] text-ink-2 sm:block">{money(amt)}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-[11.5px] text-ink-2">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-bad-bg ring-1 ring-bad/40" /> Con vencidos</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-warn-bg ring-1 ring-warn/40" /> Por cobrar este mes</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#eef2f5] ring-1 ring-future/40" /> Futuro</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-petrol-900" /> Fecha de corte</span>
            </div>
          </Card>
          <Card className="h-fit p-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">Detalle del día</p>
            <p className="font-serif text-[20px] font-semibold">{fdate(day)}</p>
            {selected.length === 0 ? (
              <EmptyState title="Sin vencimientos" description="Selecciona otro día del calendario." />
            ) : (
              <ul className="mt-3 space-y-2">
                {selected.map((d) => (
                  <li key={d.key} className="rounded-lg border border-line p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link href={`/creditos/${d.creditId}?tab=cuotas`} className="font-semibold text-ink hover:text-primary hover:underline">
                          {d.creditKey}
                        </Link>
                        <p className="truncate text-[12px] text-muted">{d.client}</p>
                      </div>
                      <StatusBadge status={d.status} />
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="tnum text-[15px] font-semibold">{money(d.amount)}</span>
                      <LinkButton size="sm" variant="outline" href={`/cobranza/nuevo?credito=${d.creditId}`}>
                        Registrar cobro
                      </LinkButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <Notice className="mt-3">Avisos internos de demostración. El envío por WhatsApp está fuera del alcance actual.</Notice>
          </Card>
        </div>
      ) : (
        <Card className="p-4">
          <DataTable<Due>
            caption="Lista de vencimientos"
            rows={dues.filter((d) => d.date <= addMonths(CUTOFF, 2))}
            rowKey={(d) => d.key}
            initialSort={{ key: "f", dir: "asc" }}
            rowClassName={(d) => (d.status === "Vencida" ? "!bg-bad-bg/40" : undefined)}
            columns={[
              { key: "f", header: "Vencimiento", sort: (d) => d.date, render: (d) => fdate(d.date) },
              { key: "cr", header: "Crédito", sort: (d) => d.creditKey, render: (d) => <Link href={`/creditos/${d.creditId}`} className="font-semibold text-primary hover:underline">{d.creditKey}</Link> },
              { key: "cl", header: "Cliente", render: (d) => d.client },
              { key: "m", header: "Importe pendiente", align: "right", sort: (d) => d.amount, render: (d) => <b>{money(d.amount)}</b> },
              { key: "mo", header: "Moratorio", align: "right", render: (d) => (d.late ? money(d.late) : "—") },
              { key: "ch", header: "Contexto", render: (d) => <ChannelBadge channel={d.channel} /> },
              { key: "st", header: "Estatus", render: (d) => <StatusBadge status={d.status} /> },
              { key: "a", header: <span className="sr-only">Acción</span>, align: "right", render: (d) => <LinkButton size="sm" variant="outline" href={`/cobranza/nuevo?credito=${d.creditId}`}>Registrar cobro</LinkButton> },
            ]}
          />
          <p className="mt-2 text-[12px] text-muted">Se muestran vencidos y cuotas hasta dos meses después del corte.</p>
        </Card>
      )}
    </div>
  );
}
