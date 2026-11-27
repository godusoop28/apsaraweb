"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, ChevronDown, ChevronRight, CircleHelp, FlaskConical, LogIn, Menu, PanelLeftClose, PanelLeftOpen, RotateCcw, Search, X } from "lucide-react";
import { CUTOFF_LABEL, cn, fdate, money } from "@/lib/format";
import { useDemo } from "@/lib/store";
import { installmentStatus, balanceOf, summarizeAll } from "@/lib/selectors";
import type { ContextFilter } from "@/lib/types";
import { NAV, NAV_FOOTER, SEGMENT_LABELS } from "./nav";
import { Wordmark } from "./logo";
import { ConfirmDialog, useToast } from "../overlay";

function useActive() {
  const pathname = usePathname();
  const sp = useSearchParams();
  const full = pathname + (sp.toString() ? `?${sp.toString()}` : "");
  return { pathname, full };
}

function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { pathname, full } = useActive();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isActive = (match: string[]) => match.some((m) => pathname === m || pathname.startsWith(m + "/"));

  return (
    <nav aria-label="Navegación principal" className="sidebar-bg flex h-full flex-col text-white/80">
      <div className={cn("flex h-[72px] shrink-0 items-center", collapsed ? "justify-center px-2" : "px-6")}>
        <Link href="/dashboard" aria-label="Apsara — Panel ejecutivo" onClick={onNavigate}>
          <Wordmark collapsed={collapsed} />
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-3 pt-2">
        <ul className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = isActive(item.match);
            const expanded = open[item.label] ?? active;
            const Icon = item.icon;
            return (
              <li key={item.label}>
                <div className="flex items-center">
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group flex h-10 flex-1 items-center gap-3 rounded-lg text-[13.5px] font-medium transition-colors",
                      collapsed ? "justify-center px-0" : "px-3",
                      active ? "bg-nav-active text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]" : "hover:bg-white/[0.06] hover:text-white",
                    )}
                  >
                    <Icon size={18} strokeWidth={1.8} className={active ? "text-[#7fe0c4]" : "text-white/60 group-hover:text-white/90"} aria-hidden />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                  {!collapsed && item.children && (
                    <button type="button" aria-label={`${expanded ? "Contraer" : "Expandir"} ${item.label}`} aria-expanded={expanded} onClick={() => setOpen((o) => ({ ...o, [item.label]: !expanded }))} className="ml-1 flex h-8 w-8 items-center justify-center rounded-md text-white/50 hover:bg-white/[0.06] hover:text-white">
                      <ChevronRight size={15} className={cn("transition-transform", expanded && "rotate-90")} />
                    </button>
                  )}
                </div>
                {!collapsed && item.children && expanded && (
                  <ul className="mb-1 ml-[22px] mt-0.5 flex flex-col border-l border-white/10 pl-3">
                    {item.children.map((c) => {
                      const cActive = c.href.includes("?") ? full === c.href : pathname === c.href && !full.includes("tab=");
                      return (
                        <li key={c.href}>
                          <Link href={c.href} onClick={onNavigate} aria-current={cActive ? "page" : undefined} className={cn("flex h-8 items-center rounded-md px-2.5 text-[13px] transition-colors", cActive ? "font-semibold text-white" : "text-white/55 hover:text-white")}>
                            {cActive && <span className="mr-2 h-1.5 w-1.5 rounded-full bg-[#7fe0c4]" aria-hidden />}
                            {c.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="shrink-0 border-t border-white/10 p-3">
        <Link href={NAV_FOOTER.href} onClick={onNavigate} title={collapsed ? NAV_FOOTER.label : undefined} aria-current={pathname === NAV_FOOTER.href ? "page" : undefined} className={cn("flex h-10 items-center gap-3 rounded-lg text-[13px] font-medium transition-colors", collapsed ? "justify-center" : "px-3", pathname === NAV_FOOTER.href ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/[0.06] hover:text-white")}>
          <NAV_FOOTER.icon size={17} strokeWidth={1.8} className="text-gold" aria-hidden />
          {!collapsed && (
            <span className="flex flex-1 items-center justify-between">
              {NAV_FOOTER.label}
              <span className="rounded bg-white/10 px-1.5 text-[10px] uppercase tracking-wide text-white/60">Por definir</span>
            </span>
          )}
        </Link>
        {!collapsed && (
          <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-white/80">
              <FlaskConical size={13} className="text-gold" aria-hidden /> Entorno de demostración
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-white/45">Datos ficticios · corte {CUTOFF_LABEL}. Sin operaciones reales.</p>
          </div>
        )}
      </div>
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
    if (s.includes("--")) return "Vista previa";
    return decodeURIComponent(s).replace(/-/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  };
  return (
    <nav aria-label="Ruta de navegación" className="hidden min-w-0 items-center gap-1.5 text-[13px] md:flex">
      <Link href="/dashboard" className="shrink-0 text-ink-2 hover:text-ink">
        Gestión financiera
      </Link>
      {segs.map((s, i) => {
        const href = "/" + segs.slice(0, i + 1).join("/");
        const last = i === segs.length - 1;
        const linkable = !["configuracion"].includes(s) && !(segs[0] === "creditos" && i === 2) && !(segs[0] === "reportes" && i === 1 && false);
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

function ContextSwitch() {
  const { prefs, setPrefs } = useDemo();
  const opts: { v: ContextFilter; l: string }[] = [
    { v: "todas", l: "Todas" },
    { v: "efectivo", l: "Efectivo" },
    { v: "transferencia", l: "Transferencia" },
  ];
  return (
    <>
    <label className="sr-only" htmlFor="ctx-mobile">Contexto de operación</label>
    <select id="ctx-mobile" value={prefs.context} onChange={(e) => setPrefs({ context: e.target.value as ContextFilter })} className="h-9 max-w-[118px] rounded-lg border border-line bg-white px-2 text-[12.5px] font-medium text-ink xl:hidden">
      {opts.map((o) => (
        <option key={o.v} value={o.v}>{o.l}</option>
      ))}
    </select>
    <div role="radiogroup" aria-label="Contexto de operación" title="Efectivo: módulo con caja · Transferencia: módulo sin caja" className="hidden items-center rounded-lg border border-line bg-white p-0.5 xl:inline-flex">
      {opts.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={prefs.context === o.v} onClick={() => setPrefs({ context: o.v })} className={cn("h-7 rounded-md px-2.5 text-[12.5px] font-medium transition-colors", prefs.context === o.v ? "bg-petrol-900 text-white" : "text-ink-2 hover:bg-canvas")}>
          {o.l}
        </button>
      ))}
    </div>
    </>
  );
}

function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useDemo();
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
    if (!t) return [] as { kind: string; title: string; sub: string; href: string }[];
    const out: { kind: string; title: string; sub: string; href: string }[] = [];
    for (const c of state.credits) {
      const cl = state.clients.find((x) => x.id === c.clientId)!;
      if (c.key.toLowerCase().includes(t) || cl.name.toLowerCase().includes(t)) out.push({ kind: "Crédito", title: `${c.key} · ${cl.name}`, sub: `${money(c.principalCents)} · ${c.channel === "efectivo" ? "Efectivo" : "Transferencia"}`, href: `/creditos/${c.id}` });
    }
    for (const c of state.clients) if (c.key.toLowerCase().includes(t) || c.name.toLowerCase().includes(t)) out.push({ kind: "Cliente", title: c.name, sub: `${c.key} · ${c.personType}`, href: `/clientes/${c.id}` });
    for (const i of state.investments) {
      const iv = state.investors.find((x) => x.id === i.investorId)!;
      if (i.key.toLowerCase().includes(t) || iv.name.toLowerCase().includes(t)) out.push({ kind: "Inversión", title: `${i.key} · ${iv.name}`, sub: money(i.principalCents), href: `/inversiones/${i.id}` });
    }
    for (const c of state.collections) if (c.folio.toLowerCase().includes(t)) out.push({ kind: "Cobro", title: c.folio, sub: fdate(c.paidAt), href: `/cobranza/${c.id}` });
    return out.slice(0, 8);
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
            placeholder="Buscar créditos, clientes, inversiones o folios…"
            aria-label="Buscar en Apsara"
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          />
          <kbd className="rounded border border-line px-1.5 text-[11px] text-muted">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {q && results.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-muted">Sin coincidencias para “{q}”.</li>}
          {!q && <li className="px-3 py-6 text-center text-[13px] text-muted">Prueba con “CR-D001”, “Andrea” o “INV-D005”.</li>}
          {results.map((r, i) => (
            <li key={r.href + i} role="option" aria-selected={i === idx}>
              <button type="button" onMouseEnter={() => setIdx(i)} onClick={() => go(r.href)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left", i === idx ? "bg-primary-soft" : "")}>
                <span className="w-[70px] shrink-0 text-[11px] font-semibold uppercase tracking-wide text-primary">{r.kind}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium text-ink">{r.title}</span>
                  <span className="block truncate text-[12px] text-muted">{r.sub}</span>
                </span>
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
  const { state } = useDemo();
  const [open, setOpen] = useState(false);
  const items = useMemo(() => {
    const sums = summarizeAll(state);
    const mora = sums.filter((s) => s.status === "En mora").slice(0, 3);
    const upcoming = state.installments.filter((r) => installmentStatus(r) === "Próxima" && balanceOf(r) > 0);
    const dates = Array.from(new Set(upcoming.map((r) => r.creditId))).slice(0, 3);
    return [
      ...mora.map((s) => ({ href: `/creditos/${s.credit.id}`, title: `${s.credit.key} con saldo vencido`, sub: `${money(s.overdue)} · ${s.overdueDays} días`, tone: "bad" as const })),
      ...dates.map((cid) => {
        const c = state.credits.find((x) => x.id === cid)!;
        const r = upcoming.find((x) => x.creditId === cid)!;
        return { href: `/creditos/${cid}?tab=cuotas`, title: `${c.key} vence el ${fdate(r.dueDate)}`, sub: "Vencimiento próximo", tone: "warn" as const };
      }),
      { href: "/caja/corte", title: "Corte diario pendiente", sub: `Caja del ${CUTOFF_LABEL}`, tone: "info" as const },
    ];
  }, [state]);
  return (
    <div className="relative">
      <button type="button" aria-label="Alertas internas" title="Alertas internas" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="relative flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas hover:text-ink">
        <Bell size={18} strokeWidth={1.9} />
        <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-white" aria-hidden />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[min(340px,calc(100vw-24px))] max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[66px] max-sm:w-auto">
        <div className="border-b border-line px-4 py-3">
          <p className="text-[14px] font-semibold text-ink">Alertas internas</p>
          <p className="text-[12px] text-muted">Avisos de demostración, no se envían al cliente.</p>
        </div>
        <ul className="max-h-[360px] overflow-y-auto p-1.5">
          {items.map((it, i) => (
            <li key={i}>
              <Link href={it.href} onClick={() => setOpen(false)} className="flex items-start gap-3 rounded-lg px-3 py-2.5 hover:bg-canvas">
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", it.tone === "bad" ? "bg-bad" : it.tone === "warn" ? "bg-[#d99a1e]" : "bg-info")} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-ink">{it.title}</span>
                  <span className="block text-[12px] text-muted">{it.sub}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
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
          <li>El selector Todas / Efectivo / Transferencia une en un solo sistema los dos módulos actuales: créditos en efectivo (con caja) y créditos por transferencia (sin caja).</li>
          <li>Los expedientes conservan sus cinco pestañas: Registro, Cuotas, Estado de cuenta, Movimientos y Contratos.</li>
          <li>Toda acción financiera es una simulación local; nada se envía ni se guarda en servidores.</li>
          <li>Desde el avatar puedes restablecer la demostración.</li>
        </ul>
      </Popover>
    </div>
  );
}

function UserMenu() {
  const { actions } = useDemo();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-label="Sesión: Operador demo" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-9 items-center gap-2 rounded-lg pl-1 pr-2 hover:bg-canvas">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-petrol-900 text-[12px] font-semibold text-white">OD</span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-[12.5px] font-semibold text-ink">Operador demo</span>
          <span className="block text-[11px] text-muted">Administrador</span>
        </span>
        <ChevronDown size={14} className="hidden text-muted xl:block" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} className="w-[240px] p-1.5">
        <Link href="/login" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-ink hover:bg-canvas" onClick={() => setOpen(false)}>
          <LogIn size={15} className="text-muted" /> Ver pantalla de acceso
        </Link>
        <button
          type="button"
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] text-ink hover:bg-canvas"
          onClick={() => {
            setOpen(false);
            setConfirm(true);
          }}
        >
          <RotateCcw size={15} className="text-muted" /> Restablecer demostración
        </button>
      </Popover>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Restablecer demostración"
        confirmLabel="Restablecer"
        onConfirm={() => {
          actions.reset();
          setConfirm(false);
          toast({ title: "Demostración restablecida", body: "Se restauraron los datos ficticios originales." });
        }}
      >
        Se descartarán los cobros, altas y cambios simulados en este navegador y se restaurarán los datos de demostración originales.
      </ConfirmDialog>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { prefs, setPrefs } = useDemo();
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
      <aside className={cn("no-print hidden shrink-0 transition-[width] duration-150 lg:block", collapsed ? "w-[72px]" : "w-[244px]")}>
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
        <header className="no-print flex h-[62px] shrink-0 items-center gap-1.5 border-b border-line bg-white/85 px-3 backdrop-blur sm:gap-3 sm:px-4 xl:px-6">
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
          <ContextSwitch />
          <button type="button" onClick={() => setSearch(true)} className="hidden h-9 w-[220px] items-center gap-2 rounded-lg border border-line bg-canvas/60 px-3 text-[13px] text-muted hover:border-[#c5d1d5] md:flex 2xl:w-[280px]" aria-label="Buscar en Apsara (Ctrl+K)">
            <Search size={15} aria-hidden />
            <span className="flex-1 truncate whitespace-nowrap text-left">Buscar en Apsara…</span>
            <kbd className="rounded border border-line bg-white px-1.5 text-[10.5px] font-medium text-ink-2">Ctrl K</kbd>
          </button>
          <button type="button" onClick={() => setSearch(true)} aria-label="Buscar" className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas md:hidden">
            <Search size={18} />
          </button>
          <span className="hidden items-center gap-1.5 rounded-lg bg-canvas px-2.5 py-1 text-[12px] font-medium text-ink-2 2xl:inline-flex" title="Fecha de corte fija de la demostración">
            Corte: {CUTOFF_LABEL}
          </span>
          <Alerts />
          <Help />
          <UserMenu />
        </header>
        <main id="contenido" className="print-area min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1680px] px-3 py-4 sm:px-4 sm:py-5 xl:px-6 xl:py-6">{children}</div>
        </main>
      </div>
      <SearchPalette open={search} onClose={() => setSearch(false)} />
    </div>
  );
}
