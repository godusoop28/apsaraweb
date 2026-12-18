"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, ChevronDown, ChevronRight, CircleHelp, KeyRound, Loader2, Lock, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck, X } from "lucide-react";
import { CUTOFF_LABEL, cn, fdate, money } from "@/lib/format";
import { useDemo } from "@/lib/store";
import { useNotifications } from "@/features/notifications/use-notifications";
import type { CompanyId, ContextFilter } from "@/lib/types";
import { NAV_GROUPS, SEGMENT_LABELS, WRITE_ROUTES, type NavItem } from "./nav";
import { COMPANY_COLOR, COMPANY_LABEL, CompanyBadge, CompanySwitcher, ReadOnlyBlock } from "../company";
import { Wordmark } from "./logo";
import { FestiveGarland, FestiveGreeting, FestiveSidebar } from "./festive";
import { useToast } from "../overlay";

function useActive() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const full = pathname + (sp.toString() ? `?${sp.toString()}` : "");
  return { pathname, full };
}

function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { pathname, full } = useActive();
  const { canWrite, company } = useDemo();
  const activeHref = useMemo(() => {
    let best: { href: string; score: number } = { href: "", score: 0 };
    for (const g of NAV_GROUPS)
      for (const it of g.items) {
        const base = it.href.split(/[?#]/)[0];
        let score = 0;
        if (it.href === full) score = 1000;
        else if (!it.href.includes("?") && !it.href.includes("#") && pathname === base) score = 900;
        else for (const m of it.match ?? []) if (pathname === m || pathname.startsWith(m + "/")) score = Math.max(score, m.length);
        if (score > best.score) best = { href: it.href, score };
      }
    return best.href;
  }, [pathname, full]);
  const isActive = (it: NavItem) => it.href === activeHref;
  const activeGroup = NAV_GROUPS.find((g) => g.items.some(isActive))?.label;
  const [open, setOpen] = useState<Record<string, boolean>>({});

  return (
    <nav aria-label="Navegación principal" className="sidebar-bg relative flex h-full flex-col text-white/80">
      <div className={cn("flex h-[56px] shrink-0 items-center", collapsed ? "justify-center px-2" : "px-5")}>
        <Link href="/dashboard" aria-label="Panel ejecutivo" onClick={onNavigate}>
          <Wordmark collapsed={collapsed} logoUrl={company?.logoUrl} />
        </Link>
      </div>
      <FestiveSidebar collapsed={collapsed} />
      {!collapsed && (
        <div className="mx-3 mb-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-white/45">Empresa activa</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold text-white">
            <span className="h-2 w-2 rounded-full" style={{ background: company ? COMPANY_COLOR[company.id] : "#C9A76D" }} aria-hidden />
            {company ? company.shortName : "Consolidado (consulta)"}
          </p>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3">
        {NAV_GROUPS.map((g) => {
          const expanded = open[g.label] ?? (g.label === "General" || g.label === activeGroup);
          return (
            <div key={g.label} className={cn("mb-1", g.future && "mt-2 border-t border-white/10 pt-2")}>
              {!collapsed && (
                <button type="button" onClick={() => setOpen((o) => ({ ...o, [g.label]: !expanded }))} aria-expanded={expanded} className={cn("flex h-7 w-full items-center justify-between rounded-md px-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] hover:text-white", g.future ? "text-gold/80" : "text-white/40")}>
                  {g.label}
                  <ChevronRight size={13} className={cn("transition-transform", expanded && "rotate-90")} aria-hidden />
                </button>
              )}
              {(collapsed || expanded) && (
                <ul className="flex flex-col gap-px">
                  {g.items.map((it) => {
                    const active = isActive(it);
                    const disabled = it.write && !canWrite;
                    const Icon = it.icon;
                    return (
                      <li key={it.href}>
                        <Link
                          href={it.href}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          aria-disabled={disabled || undefined}
                          title={collapsed ? it.label : disabled ? "Sólo disponible al operar una empresa" : undefined}
                          className={cn(
                            "group flex h-8 items-center gap-2.5 rounded-md text-[13px] transition-colors",
                            collapsed ? "justify-center px-0" : "px-2.5",
                            active ? "bg-nav-active font-semibold text-white" : "hover:bg-white/[0.06] hover:text-white",
                            disabled && "opacity-45",
                          )}
                        >
                          <Icon size={16} strokeWidth={1.8} className={active ? "text-[#7fe0c4]" : it.future ? "text-gold/80" : "text-white/55 group-hover:text-white/90"} aria-hidden />
                          {!collapsed && <span className="truncate">{it.label}</span>}
                          {!collapsed && it.future && <span className="ml-auto rounded bg-white/10 px-1 text-[9.5px] uppercase tracking-wide text-white/55">Futuro</span>}
                          {!collapsed && disabled && <Lock size={11} className="ml-auto text-white/50" aria-hidden />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {!collapsed && (
        <div className="shrink-0 border-t border-white/10 p-3">
          <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-white/80">
            <ShieldCheck size={13} className="text-gold" aria-hidden /> Sistema en línea
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-white/45">Datos guardados en servidor · {CUTOFF_LABEL}</p>
        </div>
      )}
    </nav>
  );
}

function Breadcrumbs() {
  const pathname = usePathname();
  const { state } = useDemo();
  const segs = pathname.split("/").filter(Boolean);
  const label = (s: string) => {
    if (SEGMENT_LABELS[s]) return SEGMENT_LABELS[s];
    const credit = state.credits.find((c) => c.id === s);
    if (credit) return credit.key;
    const client = state.clients.find((c) => c.id === s);
    if (client) return client.key;
    const inv = state.investments.find((c) => c.id === s);
    if (inv) return inv.key;
    const col = state.collections.find((c) => c.id === s);
    if (col) return col.folio;
    const iv = state.investors.find((c) => c.id === s);
    if (iv) return iv.key;
    if (s.includes("--")) return "Vista previa";
    return decodeURIComponent(s).replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  };
  return (
    <nav aria-label="Ruta de navegación" className="hidden min-w-0 items-center gap-1.5 text-[13px] md:flex">
      <Link href="/dashboard" className="shrink-0 text-ink-2 hover:text-ink">
        Inicio
      </Link>
      {segs.map((s, i) => {
        const href = "/" + segs.slice(0, i + 1).join("/");
        const last = i === segs.length - 1;
        const linkable = !["configuracion", "tesoreria", "pagos"].includes(s) && !(segs[0] === "creditos" && i === 2) && !(segs[0] === "inversionistas" && i === 0);
        return (
          <span key={href} className="flex min-w-0 items-center gap-1.5">
            <ChevronRight size={13} className="shrink-0 text-muted" aria-hidden />
            {last || !linkable ? (
              <span className={cn("truncate", last ? "font-medium text-ink" : "text-ink-2")} aria-current={last ? "page" : undefined}>
                {label(s)}
              </span>
            ) : (
              <Link href={href} className="truncate text-ink-2 hover:text-ink">
                {label(s)}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

function PaymentFilter() {
  const { prefs, setPrefs } = useDemo();
  return (
    <div className="hidden items-center gap-1.5 xl:flex" title="Filtro de forma de pago. No representa empresa.">
      <label htmlFor="pay-filter" className="text-[11.5px] text-muted">
        Forma de pago
      </label>
      <select id="pay-filter" value={prefs.context} onChange={(e) => setPrefs({ context: e.target.value as ContextFilter })} className="h-8 rounded-lg border border-line bg-white px-2 text-[12.5px] text-ink">
        <option value="todas">Todas</option>
        <option value="efectivo">Efectivo</option>
        <option value="transferencia">Transferencia</option>
      </select>
    </div>
  );
}

function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, prefs } = useDemo();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      setQ("");
      setIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [] as { kind: string; title: string; sub: string; href: string; companyId: CompanyId }[];
    const out: { kind: string; title: string; sub: string; href: string; companyId: CompanyId }[] = [];
    const hit = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(t));
    for (const c of state.credits) {
      const cl = state.clients.find((x) => x.id === c.clientId)!;
      if (hit(c.key, cl.name, c.legacyId && `legado ${c.legacyId}`)) out.push({ kind: "Crédito", title: `${c.key} · ${cl.name}`, sub: `${money(c.principalCents)} · legado ${c.legacyId ?? "—"}`, href: `/creditos/${c.id}`, companyId: c.companyId });
    }
    // En Express la clave pertenece al expediente: la persona se encuentra también por las claves de sus créditos/inversiones.
    for (const c of state.clients) {
      const ks = state.credits.filter((x) => x.clientId === c.id).map((x) => x.key);
      if (hit(c.key, c.name, c.rfc, c.previousKey, ...ks)) out.push({ kind: "Cliente", title: c.name, sub: `${ks.length ? `Express ${ks.join(" · ")} · ` : ""}${c.personType}`, href: `/clientes/${c.id}`, companyId: c.companyId });
    }
    for (const v of state.investors) {
      const ks = state.investments.filter((x) => x.investorId === v.id).map((x) => x.key);
      if (hit(v.key, v.name, v.previousKey, ...ks)) out.push({ kind: "Inversionista", title: v.name, sub: ks.length ? `Express ${ks.join(" · ")}` : "Sin inversiones", href: `/inversionistas/${v.id}`, companyId: v.companyId });
    }
    for (const i of state.investments) {
      const iv = state.investors.find((x) => x.id === i.investorId)!;
      if (hit(i.key, iv.name)) out.push({ kind: "Inversión", title: `${i.key} · ${iv.name}`, sub: money(i.principalCents), href: `/inversiones/${i.id}`, companyId: i.companyId });
    }
    for (const c of state.collections) if (hit(c.folio, c.reference)) out.push({ kind: "Cobro", title: c.folio, sub: `${fdate(c.paidAt)}${c.reference ? ` · ${c.reference}` : ""}`, href: `/cobranza/${c.id}`, companyId: c.companyId });
    return out.slice(0, 10);
  }, [q, state]);

  if (!open) return null;
  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-petrol-950/40 px-4 pt-[12vh] anim-fade" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Buscar en Apsara" className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-pop)]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((i) => Math.min(i + 1, results.length - 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((i) => Math.max(i - 1, 0));
              }
              if (e.key === "Enter" && results[idx]) go(results[idx].href);
            }}
            placeholder={`Buscar en ${COMPANY_LABEL[prefs.company]}: créditos, clientes, inversionistas, folios…`}
            aria-label="Buscar en Apsara"
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-line px-1.5 text-[11px] text-muted">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {q && results.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-muted">Sin coincidencias para “{q}”.</li>}
          {!q && <li className="px-3 py-6 text-center text-[13px] text-muted">Prueba con “CR-001”, “Andrea” o “legado 1001”. La búsqueda respeta la empresa activa.</li>}
          {results.map((r, i) => (
            <li key={r.href + i} role="option" aria-selected={i === idx}>
              <button type="button" onMouseEnter={() => setIdx(i)} onClick={() => go(r.href)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left", i === idx ? "bg-primary-soft" : "")}>
                <span className="w-[86px] shrink-0 text-[11px] font-semibold uppercase tracking-wide text-primary">{r.kind}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-ink">{r.title}</span>
                  <span className="block truncate text-[12px] text-muted">{r.sub}</span>
                </span>
                <CompanyBadge id={r.companyId} />
                <ChevronRight size={15} className="text-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Popover({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    setTimeout(() => document.addEventListener("mousedown", h), 0);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={ref} className={cn("absolute right-0 top-[calc(100%+8px)] z-40 rounded-xl border border-line bg-white shadow-[var(--shadow-pop)] anim-fade", className)}>
      {children}
    </div>
  );
}

function Alerts() {
  const { items, unread, markRead, canMark } = useNotifications();
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-label={`Notificaciones: ${unread.length} sin leer`} title="Notificaciones" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="relative flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas hover:text-ink">
        <Bell size={18} strokeWidth={1.9} />
        {unread.length > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-semibold text-white ring-2 ring-white">{unread.length > 99 ? "99+" : unread.length}</span>}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[min(360px,calc(100vw-24px))] max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[66px] max-sm:w-auto">
        <div className="flex items-start justify-between gap-2 border-b border-line px-4 py-3">
          <div>
            <p className="text-[14px] font-semibold text-ink">Notificaciones</p>
            <p className="text-[12px] text-muted">Vencimientos de seguros y GPS · avisos internos</p>
          </div>
          {unread.length > 0 && canMark && (
            <button type="button" className="text-[12px] font-semibold text-primary hover:underline" onClick={() => markRead(unread.map((i) => i.key))}>
              Marcar todas como leídas
            </button>
          )}
        </div>
        <ul className="max-h-[360px] overflow-y-auto p-1.5">
          {items.slice(0, 8).map((it) => (
            <li key={it.key}>
              <Link href={it.href} onClick={() => { setOpen(false); if (!it.read) markRead([it.key]); }} className={cn("flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-canvas", it.read && "opacity-60")}>
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", it.tone === "bad" ? "bg-bad" : it.tone === "warn" ? "bg-[#d99a1e]" : "bg-info")} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-ink">{it.title}</span>
                  <span className="block truncate text-[12px] text-muted">{it.sub}</span>
                </span>
              </Link>
            </li>
          ))}
          {!items.length && <li className="px-3 py-6 text-center text-[12.5px] text-muted">Sin notificaciones. Las alertas aparecen al capturar vigencias de seguro y GPS en Garantías.</li>}
        </ul>
        <div className="border-t border-line px-4 py-2 text-right">
          <Link href="/notificaciones" onClick={() => setOpen(false)} className="text-[12.5px] font-semibold text-primary hover:underline">
            Ver todas
          </Link>
        </div>
      </Popover>
    </div>
  );
}

function Help() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative hidden sm:block">
      <button type="button" aria-label="Ayuda" title="Ayuda" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas hover:text-ink">
        <CircleHelp size={18} strokeWidth={1.9} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[320px] p-4">
        <p className="text-[14px] font-semibold text-ink">Tips de navegación</p>
        <ul className="mt-2 space-y-2 text-[12.5px] text-ink-2">
          <li>
            <kbd className="rounded border border-line px-1 text-[11px]">Ctrl</kbd> + <kbd className="rounded border border-line px-1 text-[11px]">K</kbd> abre la búsqueda global.
          </li>
          <li>El selector APSARA / ASHIR / Consolidado define la empresa activa. Cada empresa tiene sus propios clientes, créditos, folios, cuentas y caja.</li>
          <li>El consolidado es sólo de consulta: no permite registrar operaciones.</li>
          <li>“Forma de pago” es un filtro independiente (efectivo / transferencia); no equivale a empresa.</li>
          <li>Los expedientes conservan las pestañas de Access: Registro, Cuotas y venc., Estado de cuenta, Mvtos realizados y Contratos.</li>
          <li>Cada operación se guarda en el servidor y queda registrada en la bitácora con tu usuario.</li>
          <li>Desde el avatar puedes cambiar tu contraseña o cerrar sesión.</li>
        </ul>
      </Popover>
    </div>
  );
}

function UserMenu() {
  const { session, logout, pending } = useDemo();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const u = session.user;
  const initials = (u?.name ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <div className="relative">
      <button type="button" aria-label={`Sesión: ${u?.name ?? ""}`} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-2 rounded-lg pl-1 pr-2 hover:bg-canvas">
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-petrol-900 text-[12px] font-semibold text-white">
          {initials}
          {pending > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-gold ring-2 ring-white" title="Guardando…" />}
        </span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-[12.5px] font-semibold text-ink">{u?.name}</span>
          <span className="block text-[11px] text-muted">{u?.role}</span>
        </span>
        <ChevronDown size={14} className="hidden text-muted xl:block" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[240px] p-1.5">
        <div className="border-b border-line px-3 pb-2 pt-1.5">
          <p className="truncate text-[13px] font-semibold text-ink">{u?.name}</p>
          <p className="truncate text-[11.5px] text-muted">@{u?.username} · {u?.role}</p>
        </div>
        <Link href="/cambiar-contrasena" className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-ink hover:bg-canvas" onClick={() => setOpen(false)}>
          <KeyRound size={15} className="text-muted" /> Cambiar contraseña
        </Link>
        <button
          type="button"
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-ink hover:bg-canvas"
          onClick={async () => {
            setOpen(false);
            await logout();
            router.replace("/login");
          }}
        >
          <LogOut size={15} className="text-muted" /> Cerrar sesión
        </button>
      </Popover>
    </div>
  );
}

/** Pantalla mientras se valida la sesión o se cargan los datos. */
function Gate({ children }: { children: React.ReactNode }) {
  const { session, hydrated, reload } = useDemo();
  const router = useRouter();
  useEffect(() => {
    if (session.status === "anon") router.replace("/login");
    if (session.status === "must-change") router.replace("/cambiar-contrasena");
  }, [session.status, router]);
  if (session.status === "error")
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-canvas px-6 text-center">
        <p className="text-[15px] font-semibold text-ink">No fue posible conectar con el servidor</p>
        <p className="max-w-md text-[13px] text-ink-2">{session.error}</p>
        <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-primary px-4 py-2 text-[13px] font-semibold text-white">Reintentar</button>
      </div>
    );
  if (session.status !== "authed" || !hydrated)
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-canvas" role="status">
        <Loader2 size={26} className="animate-spin text-primary" aria-hidden />
        <p className="text-[13px] text-ink-2">{session.status === "authed" ? "Cargando información…" : "Verificando sesión…"}</p>
        {session.status === "authed" && <button type="button" onClick={() => reload()} className="text-[12px] text-muted underline">Reintentar</button>}
      </div>
    );
  return <>{children}</>;
}

/** Muestra como aviso los rechazos del servidor al guardar. */
function SyncErrors() {
  const { syncError } = useDemo();
  const toast = useToast();
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (syncError && syncError.id !== last.current) {
      last.current = syncError.id;
      toast({ title: "No se guardó la operación", body: syncError.message, tone: "bad" });
    }
  }, [syncError, toast]);
  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Gate>
      <SyncErrors />
      <Shell>{children}</Shell>
    </Gate>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { prefs, setPrefs, canWrite, company } = useDemo();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const pathname = usePathname();

  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const collapsed = prefs.collapsed;
  return (
    <div className="print-shell flex h-screen overflow-hidden bg-canvas">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Saltar al contenido
      </a>
      <aside className={cn("no-print hidden shrink-0 transition-[width] duration-150 lg:block", collapsed ? "w-[64px]" : "w-[236px]")}>
        <Sidebar collapsed={collapsed} />
      </aside>
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-petrol-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative h-full w-[264px] anim-slide">
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
            <button aria-label="Cerrar menú" onClick={() => setMobileOpen(false)} className="absolute right-2 top-5 rounded-md p-1.5 text-white/70 hover:text-white">
              <X size={18} />
            </button>
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-[52px] shrink-0 items-center gap-1.5 border-b border-line bg-white/85 px-3 backdrop-blur sm:gap-3 sm:px-4 xl:px-6">
          <button type="button" className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas lg:hidden" aria-label="Abrir menú" onClick={() => setMobileOpen(true)}>
            <Menu size={19} />
          </button>
          <button type="button" className="hidden h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas lg:flex" aria-label={collapsed ? "Expandir menú lateral" : "Colapsar menú lateral"} title={collapsed ? "Expandir menú" : "Colapsar menú"} onClick={() => setPrefs({ collapsed: !collapsed })}>
            {collapsed ? <PanelLeftOpen size={19} strokeWidth={1.8} /> : <PanelLeftClose size={19} strokeWidth={1.8} />}
          </button>
          <div className="hidden h-6 w-px bg-line md:block" aria-hidden />
          <div className="min-w-0 flex-1">
            <Breadcrumbs />
            <Link href="/dashboard" className="flex items-center gap-2 md:hidden" aria-label="Apsara — inicio">
              <span className="font-serif text-[18px] font-semibold text-ink">Apsara</span>
            </Link>
          </div>
          <CompanySwitcher />
          <PaymentFilter />
          <button type="button" onClick={() => setSearch(true)} className="hidden h-9 w-[220px] items-center gap-2 rounded-lg border border-line bg-canvas/60 px-3 text-[13px] text-muted hover:border-[#c5d1d5] md:flex 2xl:w-[280px]" aria-label="Buscar en Apsara (Ctrl+K)">
            <Search size={15} aria-hidden />
            <span className="flex-1 truncate whitespace-nowrap text-left">Buscar en Apsara…</span>
            <kbd className="rounded border border-line bg-white px-1.5 text-[10.5px] font-medium text-ink-2">Ctrl K</kbd>
          </button>
          <button type="button" onClick={() => setSearch(true)} aria-label="Buscar" className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas md:hidden">
            <Search size={18} />
          </button>
          <FestiveGreeting />
          <span className="hidden items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1 text-[12px] font-medium text-ink-2 2xl:inline-flex" title="Fecha de operación">
            Hoy: {CUTOFF_LABEL}
          </span>
          <Alerts />
          <Help />
          <UserMenu />
        </header>
        <FestiveGarland />
        <div className="no-print h-[3px] shrink-0" style={{ background: company ? COMPANY_COLOR[company.id] : "linear-gradient(90deg,#087F65 0 50%,#2F5D8A 50% 100%)" }} aria-hidden />
        {!canWrite && (
          <div role="status" className="no-print flex shrink-0 items-center gap-2 border-b border-[#f0dfb4] bg-[#fffbf0] px-4 py-1.5 text-[12px] text-warn xl:px-6">
            <Lock size={13} aria-hidden />{" "}
            {prefs.company === "consolidado" ? "Vista consolidada APSARA + ASHIR · sólo consulta. Los totales se presentan diferenciados por empresa; no representan saldos disponibles para operar." : "Tu rol tiene acceso de sólo consulta."}
          </div>
        )}
        <main id="contenido" className="print-area min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1760px] px-3 py-3 sm:px-4 sm:py-4 xl:px-5">{!canWrite && WRITE_ROUTES.some((r) => pathname === r || pathname.startsWith(r + "/")) ? <ReadOnlyBlock /> : children}</div>
        </main>
      </div>
      <SearchPalette open={search} onClose={() => setSearch(false)} />
    </div>
  );
}
