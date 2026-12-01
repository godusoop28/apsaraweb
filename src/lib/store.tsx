"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { makeActions, type WriteResult } from "./actions";
import { buildDemoState, DEMO_VERSION } from "./demo-data";
import { scopeState } from "./selectors";
import type { CompanyContext, CompanyId, CompanyProfile, ContextFilter, DemoState } from "./types";

export type { WriteResult };

/** Clave versionada: datos de versiones anteriores se descartan automáticamente. */
const KEY = `apsara-demo-state-v${DEMO_VERSION}`;
const LEGACY_KEYS = ["apsara-demo-state", "apsara-demo-state-v1", "apsara-demo-state-v2", "apsara-demo-state-v3"];
const PREF_KEY = "apsara-demo-prefs-v2";

export interface Prefs {
  company: CompanyContext;
  /** Filtro de forma de pago; independiente de la empresa. */
  context: ContextFilter;
  collapsed: boolean;
  density: "comoda" | "compacta";
}

interface Ctx {
  /** Estado limitado a la empresa activa (o ambas en consolidado). */
  state: DemoState;
  /** Estado completo, sólo para el consolidado y validaciones de aislamiento. */
  fullState: DemoState;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  hydrated: boolean;
  /** Perfil de la empresa activa; null en consolidado. */
  company: CompanyProfile | null;
  canWrite: boolean;
  companyOf: (id: CompanyId) => CompanyProfile;
  actions: ReturnType<typeof makeActions>;
}

const StoreContext = createContext<Ctx | null>(null);

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [full, setFull] = useState<DemoState>(() => buildDemoState());
  const [prefs, setPrefsState] = useState<Prefs>({ company: "apsara", context: "todas", collapsed: false, density: "compacta" });
  const [hydrated, setHydrated] = useState(false);
  const ref = useRef(full);
  const companyRef = useRef<CompanyContext>("apsara");

  useEffect(() => {
    try {
      for (const k of LEGACY_KEYS) localStorage.removeItem(k);
      localStorage.removeItem("apsara-demo-prefs");
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && parsed.version === DEMO_VERSION && Array.isArray(parsed.credits) && Array.isArray(parsed.companies)) {
          ref.current = parsed;
          setFull(parsed);
        } else localStorage.removeItem(KEY);
      }
      const p = localStorage.getItem(PREF_KEY);
      if (p) {
        const pp = JSON.parse(p) as Partial<Prefs>;
        if (pp.company && !["apsara", "ashir", "consolidado"].includes(pp.company)) delete pp.company;
        companyRef.current = pp.company ?? "apsara";
        setPrefsState((old) => ({ ...old, ...pp }));
      }
    } catch {
      /* datos inválidos: se conservan los fixtures */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(full));
    } catch {
      /* almacenamiento no disponible */
    }
  }, [full, hydrated]);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    if (p.company) companyRef.current = p.company;
    setPrefsState((old) => {
      const next = { ...old, ...p };
      try {
        localStorage.setItem(PREF_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const actions = useMemo(
    () =>
      makeActions(
        (fn) => {
          const next = fn(ref.current);
          ref.current = next;
          setFull(next);
        },
        () => companyRef.current,
      ),
    [],
  );

  const scoped = useMemo(() => scopeState(full, prefs.company), [full, prefs.company]);
  const company = prefs.company === "consolidado" ? null : full.companies.find((c) => c.id === prefs.company) ?? null;
  const companyOf = useCallback((id: CompanyId) => full.companies.find((c) => c.id === id)!, [full.companies]);
  const value = useMemo(
    () => ({ state: scoped, fullState: full, prefs, setPrefs, hydrated, actions, company, canWrite: prefs.company !== "consolidado", companyOf }),
    [scoped, full, prefs, setPrefs, hydrated, actions, company, companyOf],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useDemo() {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useDemo fuera de DemoProvider");
  return c;
}
