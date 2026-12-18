"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { makeActions, type WriteResult } from "./actions";
import { api, ApiError } from "./api";
import { baseCatalogs, buildPermissions, COMPANIES } from "./config";
import { CUTOFF, refreshCutoff } from "./format";
import { scopeState } from "./selectors";
import type { AuditEvent, CatalogItem, CatalogName, CompanyContext, CompanyId, CompanyProfile, ContextFilter, DemoState, Role } from "./types";

export type { WriteResult };

const PREF_KEY = "apsara-prefs-v3";

export interface Prefs {
  company: CompanyContext;
  /** Filtro de forma de pago; independiente de la empresa. */
  context: ContextFilter;
  collapsed: boolean;
  density: "comoda" | "compacta";
}

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: Role;
  companies: CompanyId[];
  consolidatedAccess: boolean;
  mustChangePassword: boolean;
}

export type SessionStatus = "loading" | "anon" | "authed" | "must-change" | "error";

const ENTITY_KEYS = [
  "clients", "guarantors", "promoters", "credits", "installments", "guarantees", "collections", "investors", "investments",
  "investmentMovements", "banks", "accounts", "cashMovements", "cashCuts", "documents", "drafts",
  "ledgerMovements", "bankImports", "bankLines", "reconciliations", "files", "notificationReads", "generatedDocs",
] as const;
type EntityKey = (typeof ENTITY_KEYS)[number];

interface Patch {
  upserts: Partial<Record<EntityKey, { id: string }[]>>;
  deletes: Partial<Record<EntityKey, string[]>>;
  meta: Partial<Pick<DemoState, "companies" | "permissions" | "catalogs" | "seq" | "cashOpening" | "templates">>;
  audit: AuditEvent[];
}

function emptyState(): DemoState {
  const z = { collection: 0, cash: 0, invMov: 0, credit: 0, client: 0, investor: 0, investment: 0, guarantee: 0 };
  const catalogs = { ...baseCatalogs(), "tipos-credito": [], "tipos-inversion": [], frecuencias: [], "conceptos-cobro": [], "conceptos-pago": [], estados: [], proveedores: [], "promotores-credito": [], "promotores-inversion": [] } as Record<CatalogName, CatalogItem[]>;
  return {
    version: 0, companies: COMPANIES, clients: [], guarantors: [], promoters: [], credits: [], installments: [], guarantees: [], collections: [],
    investors: [], investments: [], investmentMovements: [], banks: [], accounts: [], cashMovements: [], cashOpening: { apsara: 0, ashir: 0 },
    cashOpeningCents: 0, cashCuts: [], documents: [], audit: [], users: [], permissions: buildPermissions(), catalogs, drafts: [],
    seq: { apsara: { ...z }, ashir: { ...z }, audit: 0, ids: 0 },
    ledgerMovements: [], bankImports: [], bankLines: [], reconciliations: [], files: [], notificationReads: [], generatedDocs: [], templates: [],
  };
}

function applyPatch(s: DemoState, p: Patch): DemoState {
  const next: DemoState = { ...s, ...p.meta };
  for (const k of ENTITY_KEYS) {
    const ups = p.upserts[k];
    const dels = p.deletes[k];
    if (!ups?.length && !dels?.length) continue;
    const list = (s[k] as unknown as { id: string }[]).slice();
    const idx = new Map(list.map((x, i) => [x.id, i]));
    for (const u of ups ?? []) {
      const i = idx.get(u.id);
      if (i === undefined) {
        idx.set(u.id, list.length);
        list.push(u);
      } else list[i] = u;
    }
    const gone = new Set(dels ?? []);
    (next as unknown as Record<string, unknown>)[k] = gone.size ? list.filter((x) => !gone.has(x.id)) : list;
  }
  if (p.audit?.length) {
    const known = new Set(s.audit.map((e) => e.id));
    next.audit = [...p.audit.filter((e) => !known.has(e.id)), ...s.audit].slice(0, 3000);
  }
  next.cashOpeningCents = next.cashOpening.apsara + next.cashOpening.ashir;
  return next;
}

interface Ctx {
  /** Estado limitado a la empresa activa (o ambas en consolidado). */
  state: DemoState;
  /** Estado completo visible para el usuario. */
  fullState: DemoState;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  /** true cuando ya se cargaron los datos del servidor. */
  hydrated: boolean;
  company: CompanyProfile | null;
  canWrite: boolean;
  companyOf: (id: CompanyId) => CompanyProfile;
  actions: ReturnType<typeof makeActions>;
  session: { status: SessionStatus; user: SessionUser | null; error?: string };
  /** Operaciones enviadas que el servidor aún no confirma. */
  pending: number;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
  /** Espera a que el servidor confirme todas las operaciones enviadas. */
  flush: () => Promise<void>;
  /** Último error del servidor al guardar (se muestra como aviso). */
  syncError: { id: number; message: string } | null;
}

const StoreContext = createContext<Ctx | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [full, setFull] = useState<DemoState>(emptyState);
  const [prefs, setPrefsState] = useState<Prefs>({ company: "apsara", context: "todas", collapsed: false, density: "compacta" });
  const [hydrated, setHydrated] = useState(false);
  const [session, setSession] = useState<Ctx["session"]>({ status: "loading", user: null });
  const [pending, setPending] = useState(0);
  const [syncError, setSyncError] = useState<Ctx["syncError"]>(null);
  /** Estado mostrado (incluye operaciones optimistas). */
  const ref = useRef(full);
  /** Último estado confirmado por el servidor. */
  const base = useRef(full);
  const companyRef = useRef<CompanyContext>("apsara");
  const userRef = useRef<SessionUser | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inflight = useRef(0);
  const serverVersion = useRef(-1);

  const show = useCallback((s: DemoState) => {
    ref.current = s;
    setFull(s);
  }, []);

  const pickCompany = useCallback((u: SessionUser, wanted?: CompanyContext): CompanyContext => {
    const all: CompanyId[] = u.role === "Administrador" ? ["apsara", "ashir"] : u.companies;
    if (wanted === "consolidado" && (u.consolidatedAccess || u.role === "Administrador")) return "consolidado";
    if (wanted && wanted !== "consolidado" && all.includes(wanted)) return wanted;
    return all[0] ?? "apsara";
  }, []);

  const handleAuthError = useCallback((e: unknown): boolean => {
    if (e instanceof ApiError && e.status === 401) {
      userRef.current = null;
      setSession({ status: "anon", user: null });
      show(emptyState());
      base.current = ref.current;
      setHydrated(false);
      return true;
    }
    if (e instanceof ApiError && e.status === 428) {
      setSession((s) => ({ status: "must-change", user: s.user }));
      return true;
    }
    return false;
  }, [show]);

  const loadState = useCallback(async () => {
    refreshCutoff();
    const r = await api<{ version: number; state: DemoState }>("/state");
    serverVersion.current = r.version;
    base.current = { ...emptyState(), ...r.state };
    if (inflight.current === 0) show(r.state);
    setHydrated(true);
  }, [show]);

  const boot = useCallback(async () => {
    try {
      const me = await api<{ user: SessionUser }>("/auth/me");
      userRef.current = me.user;
      let stored: Partial<Prefs> = {};
      try {
        stored = JSON.parse(localStorage.getItem(PREF_KEY) ?? "{}");
      } catch {}
      const company = pickCompany(me.user, stored.company);
      companyRef.current = company;
      setPrefsState((old) => ({ ...old, ...stored, company }));
      if (me.user.mustChangePassword) {
        setSession({ status: "must-change", user: me.user });
        return;
      }
      setSession({ status: "authed", user: me.user });
      await loadState();
    } catch (e) {
      if (handleAuthError(e)) return;
      setSession({ status: "error", user: null, error: e instanceof Error ? e.message : "Error de conexión" });
    }
  }, [handleAuthError, loadState, pickCompany]);

  useEffect(() => {
    boot();
  }, [boot]);

  // Tiempo real: cada 5 s se consulta sólo la versión del estado; si otro usuario guardó algo, se recarga solo.
  // Al volver a la pestaña también se verifica. Sin botones de «actualizar».
  useEffect(() => {
    if (session.status !== "authed") return;
    let busy = false;
    let n = 0;
    const tick = async () => {
      if (busy || document.visibilityState !== "visible" || inflight.current !== 0) return;
      busy = true;
      try {
        // Cambio de día: los saldos exigibles, vencidos y moratorios se recalculan solos con la nueva fecha.
        const day = CUTOFF;
        if (refreshCutoff() !== day) {
          await loadState();
          return;
        }
        // Nueva versión del sistema publicada: se recarga sola cuando no hay nada abierto ni guardándose.
        if (n++ % 6 === 0) {
          const b = await fetch("/build-id", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
          const mine = process.env.NEXT_PUBLIC_BUILD_ID;
          const editing = !!document.querySelector('[role="dialog"]') || ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "");
          if (b?.build && mine && b.build !== mine && inflight.current === 0 && !editing) {
            window.location.reload();
            return;
          }
        }
        const v = await api<{ version: number }>("/state/version");
        if (v.version !== serverVersion.current && inflight.current === 0) await loadState();
      } catch (e) {
        handleAuthError(e);
      } finally {
        busy = false;
      }
    };
    const iv = window.setInterval(tick, 5_000);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [session.status, loadState, handleAuthError]);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    if (p.company && userRef.current) p = { ...p, company: pickCompany(userRef.current, p.company) };
    if (p.company) companyRef.current = p.company;
    setPrefsState((old) => {
      const next = { ...old, ...p };
      try {
        localStorage.setItem(PREF_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, [pickCompany]);

  const actions = useMemo(() => {
    const local = makeActions(
      (fn) => show(fn(ref.current)),
      () => companyRef.current,
      () => userRef.current?.name ?? "Usuario",
      () => userRef.current?.id ?? "anon",
    );
    const wrapped = {} as Record<string, (...args: unknown[]) => unknown>;
    for (const [name, fn] of Object.entries(local) as [string, (...a: unknown[]) => unknown][]) {
      wrapped[name] = (...args: unknown[]) => {
        const company = companyRef.current;
        const result = fn(...args); // respuesta inmediata en pantalla
        inflight.current++;
        setPending((n) => n + 1);
        const send = async () => {
          try {
            const r = await api<{ result: unknown; patch: Patch; version?: number }>(`/actions/${name}`, { body: { company, args } });
            base.current = applyPatch(base.current, r.patch);
            // Sólo se adopta la versión si es la siguiente a la conocida; si otro usuario guardó en medio, el sondeo recarga.
            if (typeof r.version === "number" && r.version === serverVersion.current + 1) serverVersion.current = r.version;
            const res = r.result as WriteResult | null;
            if (res && typeof res === "object" && "ok" in res && !res.ok) setSyncError({ id: Date.now(), message: res.reason });
          } catch (e) {
            if (!handleAuthError(e)) setSyncError({ id: Date.now(), message: e instanceof Error ? e.message : "No se pudo guardar la operación" });
          } finally {
            inflight.current--;
            setPending((n) => n - 1);
            // Al vaciarse la cola se muestra exactamente lo confirmado por el servidor.
            if (inflight.current === 0) show(base.current);
          }
        };
        queue.current = queue.current.then(send, send);
        return result;
      };
    }
    return wrapped as unknown as ReturnType<typeof makeActions>;
  }, [show, handleAuthError]);

  const login = useCallback(async (username: string, password: string) => {
    await api("/auth/login", { body: { username, password } });
    setSession({ status: "loading", user: null });
    await boot();
  }, [boot]);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { body: {} });
    } catch {}
    userRef.current = null;
    show(emptyState());
    base.current = ref.current;
    setHydrated(false);
    setSession({ status: "anon", user: null });
  }, [show]);

  const flush = useCallback(async () => {
    await queue.current.catch(() => undefined);
  }, []);

  const reload = useCallback(async () => {
    try {
      await loadState();
    } catch (e) {
      handleAuthError(e);
    }
  }, [loadState, handleAuthError]);

  const scoped = useMemo(() => scopeState(full, prefs.company), [full, prefs.company]);
  const company = prefs.company === "consolidado" ? null : full.companies.find((c) => c.id === prefs.company) ?? null;
  const companyOf = useCallback((id: CompanyId) => full.companies.find((c) => c.id === id) ?? COMPANIES.find((c) => c.id === id)!, [full.companies]);
  const canWrite = prefs.company !== "consolidado" && session.user?.role !== "Consulta" && session.user?.role !== "Dirección";
  const value = useMemo(
    () => ({ state: scoped, fullState: full, prefs, setPrefs, hydrated, actions, company, canWrite, companyOf, session, pending, login, logout, reload, flush, syncError }),
    [scoped, full, prefs, setPrefs, hydrated, actions, company, canWrite, companyOf, session, pending, login, logout, reload, flush, syncError],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useDemo() {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useDemo fuera de DemoProvider");
  return c;
}
