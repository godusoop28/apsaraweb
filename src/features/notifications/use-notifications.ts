"use client";

import { useCallback, useMemo } from "react";
import { DEFAULT_ALERT_DAYS, guaranteeAlerts, type GuaranteeAlert } from "@/lib/finance";
import { useDemo } from "@/lib/store";

export interface NotificationItem extends GuaranteeAlert {
  read: boolean;
  title: string;
  sub: string;
  href: string;
  tone: "bad" | "warn" | "info";
}

/**
 * Notificaciones internas reales: vencimientos de seguros y GPS de garantías.
 * Se derivan de las fechas capturadas (si una fecha cambia, la alerta anterior desaparece y se genera la nueva)
 * y las marcas de lectura se guardan por usuario. No se envían por WhatsApp ni correo.
 */
export function useNotifications() {
  const { state, companyOf, actions, prefs } = useDemo();
  const items = useMemo<NotificationItem[]>(() => {
    const read = new Set(state.notificationReads.map((r) => r.key));
    const out: NotificationItem[] = [];
    for (const cid of ["apsara", "ashir"] as const) {
      const days = companyOf(cid).alertDays?.length ? companyOf(cid).alertDays! : DEFAULT_ALERT_DAYS;
      const scoped = { ...state, guarantees: state.guarantees.filter((g) => g.companyId === cid) };
      for (const a of guaranteeAlerts(scoped, days)) {
        const what = a.kind === "seguro" ? "Seguro" : "GPS";
        out.push({
          ...a,
          read: read.has(a.key),
          title: a.stage === "vencido" ? `${what} vencido · ${a.guaranteeKey}` : a.stage === "hoy" ? `${what} vence hoy · ${a.guaranteeKey}` : `${what} vence en ${a.days} día${a.days === 1 ? "" : "s"} · ${a.guaranteeKey}`,
          sub: `${a.client} · ${a.creditKey}${a.detail ? ` · ${a.detail}` : ""}`,
          href: `/garantias?q=${encodeURIComponent(a.guaranteeKey)}`,
          tone: a.stage === "vencido" ? "bad" : a.stage === "hoy" || a.days <= 7 ? "warn" : "info",
        });
      }
    }
    return out.sort((a, b) => Number(a.read) - Number(b.read) || a.days - b.days);
  }, [state, companyOf]);
  const unread = items.filter((i) => !i.read);
  const canMark = prefs.company !== "consolidado";
  const markRead = useCallback((keys: string[]) => (keys.length && canMark ? actions.markNotificationsRead(keys) : null), [actions, canMark]);
  return { items, unread, markRead, canMark };
}
