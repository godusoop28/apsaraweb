"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, CheckCheck, MapPinned, Settings2, ShieldAlert } from "lucide-react";
import { ConsolidatedNotice } from "@/components/company";
import { useToast } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, KpiCard, Notice, PageHeader, Segmented } from "@/components/ui";
import { cn, fdateShort } from "@/lib/format";
import { DEFAULT_ALERT_DAYS } from "@/lib/finance";
import { useDemo } from "@/lib/store";
import { usePerm } from "@/lib/use-perm";
import { useNotifications } from "@/features/notifications/use-notifications";

const OPTIONS = [60, 45, 30, 15, 7, 3, 1];

export default function NotificacionesPage() {
  const { items, unread, markRead, canMark } = useNotifications();
  const { company, actions } = useDemo();
  const can = usePerm();
  const toast = useToast();
  const [view, setView] = useState<"todas" | "sin-leer" | "seguro" | "gps">("sin-leer");
  const current = company?.alertDays?.length ? company.alertDays : DEFAULT_ALERT_DAYS;
  const [days, setDays] = useState<number[] | null>(null);
  const editing = days ?? current;
  const shown = items.filter((i) => (view === "sin-leer" ? !i.read : view === "todas" ? true : i.kind === view));
  const canConfig = !!company && can("Catálogos", "administrar");

  const saveDays = () => {
    if (!company || !editing.length) return;
    actions.updateCompany(company.id, { alertDays: [...editing].sort((a, b) => b - a) });
    toast({ title: "Avisos actualizados", body: `${company.shortName}: ${[...editing].sort((a, b) => b - a).join(", ")} días antes` });
    setDays(null);
  };

  return (
    <div className="anim-fade space-y-3">
      <PageHeader
        title="Notificaciones"
        subtitle="Vencimientos de pólizas de seguro y servicios GPS de las garantías · avisos internos (no se envían por WhatsApp ni correo)"
        actions={
          unread.length > 0 && canMark ? (
            <Button size="sm" icon={CheckCheck} onClick={() => markRead(unread.map((i) => i.key))}>
              Marcar todas como leídas
            </Button>
          ) : undefined
        }
      />
      <ConsolidatedNotice />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Sin leer" value={String(unread.length)} icon={BellRing} tone={unread.length ? "warn" : "ok"} />
        <KpiCard label="Vencidas" value={String(items.filter((i) => i.stage === "vencido").length)} icon={ShieldAlert} tone={items.some((i) => i.stage === "vencido") ? "bad" : "ok"} />
        <KpiCard label="Seguros" value={String(items.filter((i) => i.kind === "seguro").length)} icon={ShieldAlert} tone="info" />
        <KpiCard label="GPS" value={String(items.filter((i) => i.kind === "gps").length)} icon={MapPinned} tone="info" />
      </div>
      <div className="grid gap-3 xl:grid-cols-[1fr_320px]">
        <Card className="p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Segmented
              label="Filtro"
              size="sm"
              value={view}
              onChange={setView}
              options={[
                { value: "sin-leer", label: `Sin leer (${unread.length})` },
                { value: "todas", label: `Todas (${items.length})` },
                { value: "seguro", label: "Seguros" },
                { value: "gps", label: "GPS" },
              ]}
            />
          </div>
          {!shown.length ? (
            <EmptyState title="Sin notificaciones" description="Las alertas se generan a partir de las fechas de vencimiento de seguro y GPS capturadas en Garantías." />
          ) : (
            <ul className="divide-y divide-line-soft">
              {shown.map((n) => (
                <li key={n.key} className={cn("flex flex-wrap items-center gap-3 py-2.5", n.read && "opacity-60")}>
                  <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", n.tone === "bad" ? "bg-bad" : n.tone === "warn" ? "bg-[#d99a1e]" : "bg-info")} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-ink">{n.title}</p>
                    <p className="text-[12px] text-muted">
                      {n.sub} · vence {fdateShort(n.expiresAt)}
                    </p>
                  </div>
                  <Badge tone={n.read ? "neutral" : "warn"}>{n.read ? "Leída" : "Sin leer"}</Badge>
                  <Link href={n.href} className="text-[12.5px] font-semibold text-primary hover:underline">
                    Ver garantía
                  </Link>
                  {!n.read && canMark && (
                    <button type="button" className="text-[12.5px] font-semibold text-ink-2 hover:text-primary" onClick={() => markRead([n.key])}>
                      Marcar leída
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="h-fit p-3">
          <p className="mb-1 flex items-center gap-2 text-[13px] font-semibold">
            <Settings2 size={15} className="text-primary" /> Días de anticipación
          </p>
          {company ? (
            <>
              <p className="mb-2 text-[12px] text-muted">Avisos de {company.shortName}. Cada umbral genera una sola alerta por vencimiento; si la fecha cambia, se genera la alerta nueva.</p>
              <div className="flex flex-wrap gap-1.5">
                {OPTIONS.map((d) => {
                  const on = editing.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={!canConfig}
                      aria-pressed={on}
                      onClick={() => setDays(on ? editing.filter((x) => x !== d) : [...editing, d])}
                      className={cn("rounded-lg border px-2.5 py-1 text-[12.5px] font-medium", on ? "border-primary bg-primary-soft text-primary" : "border-line text-ink-2 hover:bg-canvas", !canConfig && "cursor-not-allowed opacity-60")}
                    >
                      {d} {d === 1 ? "día" : "días"}
                    </button>
                  );
                })}
              </div>
              {canConfig && days && (
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="primary" onClick={saveDays} disabled={!editing.length}>
                    Guardar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDays(null)}>
                    Descartar
                  </Button>
                </div>
              )}
            </>
          ) : (
            <Notice>Selecciona APSARA o ASHIR para configurar los días de aviso.</Notice>
          )}
        </Card>
      </div>
    </div>
  );
}
