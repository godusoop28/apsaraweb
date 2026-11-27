"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { buildDemoState, DEMO_VERSION } from "./demo-data";
import { addMonths, CUTOFF } from "./format";
import { buildSchedule } from "./schedule";
import type {
  Allocation,
  AuditEvent,
  CashMovement,
  Channel,
  Client,
  Collection,
  ContextFilter,
  Credit,
  DemoState,
  DemoUser,
  ExtraConcept,
  Guarantee,
  Guarantor,
  Investment,
  InvestmentMovement,
  Investor,
  PermissionMatrix,
} from "./types";

const KEY = "apsara-demo-state";
const PREF_KEY = "apsara-demo-prefs";

export interface Prefs {
  context: ContextFilter;
  collapsed: boolean;
  density: "comoda" | "compacta";
}

interface Ctx {
  state: DemoState;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  hydrated: boolean;
  actions: ReturnType<typeof makeActions>;
}

const StoreContext = createContext<Ctx | null>(null);

const pad = (n: number, w = 4) => String(n).padStart(w, "0");
const nowTime = () => "12:00";

function makeActions(set: (fn: (s: DemoState) => DemoState) => void, get: () => DemoState) {
  const audit = (s: DemoState, e: Omit<AuditEvent, "id" | "at"> & { at?: string }): DemoState => {
    const n = s.seq.audit + 1;
    return { ...s, seq: { ...s.seq, audit: n }, audit: [{ id: `ev${n}`, at: e.at ?? `${CUTOFF} ${nowTime()}`, ...e }, ...s.audit] };
  };
  const addCash = (s: DemoState, c: Omit<CashMovement, "id" | "folio">): DemoState => {
    const n = s.seq.cash + 1;
    return { ...s, seq: { ...s.seq, cash: n }, cashMovements: [...s.cashMovements, { ...c, id: `cj${pad(n)}`, folio: `CJ-D${2000 + n}` }] };
  };

  return {
    reset() {
      set(() => buildDemoState());
    },

    registerCollection(input: {
      creditId: string;
      paidAt: string;
      method: Channel;
      bank?: string;
      reference?: string;
      allocations: Allocation[];
      extras: ExtraConcept[];
      notes: string;
    }): string {
      let id = "";
      set((s0) => {
        let s = s0;
        const n = s.seq.collection + 1;
        id = `cb${pad(n)}`;
        const folio = `CB-D${1000 + n}`;
        const credit = s.credits.find((c) => c.id === input.creditId)!;
        const client = s.clients.find((c) => c.id === credit.clientId)!;
        const col: Collection = {
          id,
          folio,
          creditId: input.creditId,
          recordedAt: CUTOFF,
          paidAt: input.paidAt,
          method: input.method,
          bank: input.bank,
          reference: input.reference,
          allocations: input.allocations.filter((a) => a.toBalanceCents > 0 || a.toLateFeeCents > 0),
          extras: input.extras,
          notes: input.notes,
          status: "Emitido (demo)",
          operator: "Operador demo",
        };
        const installments = s.installments.map((r) => {
          const a = col.allocations.find((x) => x.installmentId === r.id);
          if (!a) return r;
          return { ...r, paidCents: r.paidCents + a.toBalanceCents, lateFeePaidCents: r.lateFeePaidCents + a.toLateFeeCents, paidAt: input.paidAt };
        });
        s = { ...s, seq: { ...s.seq, collection: n }, collections: [...s.collections, col], installments };
        const total = col.allocations.reduce((x, a) => x + a.toBalanceCents + a.toLateFeeCents, 0) + col.extras.reduce((x, e) => x + e.cents, 0);
        if (input.method === "efectivo") {
          s = addCash(s, { date: input.paidAt, time: "17:10", direction: "entrada", origin: "Cobro", concept: `Cobro ${credit.key}`, party: client.name, reference: folio, sourceType: "collection", sourceId: id, amountCents: total, operator: "Operador demo" });
        }
        s = audit(s, { actor: "Operador Demo", module: "Cobranza", action: "Cobro simulado registrado", folio, detail: `${credit.key} · ${input.method === "efectivo" ? "Efectivo" : "Transferencia"} · $${(total / 100).toLocaleString("es-MX", { minimumFractionDigits: 2 })}`, result: "Simulación" });
        s = { ...s, documents: [{ id: `recibo-cobro--${id}`, type: "recibo-cobro", sourceId: id, date: input.paidAt, version: "v1.0", status: "Generado (demo)" }, ...s.documents] };
        return s;
      });
      return id;
    },

    addClient(c: Omit<Client, "id" | "key" | "createdAt">): string {
      let id = "";
      set((s) => {
        const n = s.seq.client + 1;
        id = `cl${pad(n, 2)}`;
        const key = `CL-D${pad(n, 3)}`;
        const ns = { ...s, seq: { ...s.seq, client: n }, clients: [...s.clients, { ...c, id, key, createdAt: CUTOFF, demo: true }] };
        return audit(ns, { actor: "Operador Demo", module: "Clientes", action: "Alta de cliente (demo)", folio: key, detail: c.name, result: "Simulación" });
      });
      return id;
    },

    addCredit(input: {
      credit: Omit<Credit, "id" | "key" | "dueDate" | "notesGeneral" | "notesCollection" | "extraConcepts" | "planCode"> & { notes?: string };
      guarantor?: Omit<Guarantor, "id" | "creditId">;
      guarantees: Omit<Guarantee, "id" | "key" | "creditId">[];
      extras: ExtraConcept[];
      gpsCents?: number;
      cashDisbursement?: boolean;
    }): string {
      let id = "";
      set((s0) => {
        let s = s0;
        const n = s.seq.credit + 1;
        id = `cr${pad(n, 2)}`;
        const key = `CR-D${pad(n, 3)}`;
        const { notes, ...rest } = input.credit;
        const credit: Credit = {
          ...rest,
          id,
          key,
          planCode: rest.mode === "capital_total" ? "PF100" : rest.mode === "saldos_insolutos" ? "PF200" : "PF300",
          dueDate: addMonths(rest.startDate, rest.term),
          notesGeneral: { text: notes || "Crédito creado en la demostración (plantilla demo).", author: "Operador demo", date: CUTOFF },
          notesCollection: { text: "Sin observaciones de cobranza.", author: "Cobranza demo", date: CUTOFF },
          extraConcepts: input.extras,
          demo: true,
        };
        const rows = buildSchedule({ creditId: id, mode: credit.mode, principalCents: credit.principalCents, term: credit.term, rate: credit.rate, startDate: credit.startDate, gps: input.gpsCents ? { label: "GPS (ejemplo)", cents: input.gpsCents } : undefined });
        let gseq = s.seq.guarantee;
        const guarantees = input.guarantees.map((g) => {
          gseq += 1;
          return { ...g, id: `ga${pad(gseq, 2)}`, key: `GA-D${pad(gseq, 3)}`, creditId: id };
        });
        s = {
          ...s,
          seq: { ...s.seq, credit: n, guarantee: gseq },
          credits: [...s.credits, credit],
          installments: [...s.installments, ...rows],
          guarantees: [...s.guarantees, ...guarantees],
          guarantors: input.guarantor ? [...s.guarantors, { ...input.guarantor, id: `av-${id}`, creditId: id }] : s.guarantors,
        };
        if (credit.channel === "efectivo" && input.cashDisbursement) {
          const client = s.clients.find((c) => c.id === credit.clientId);
          s = addCash(s, { date: credit.startDate, time: "17:00", direction: "salida", origin: "Desembolso", concept: `Desembolso ${key}`, party: client?.name ?? "", reference: key, sourceType: "credit", sourceId: id, amountCents: credit.principalCents, operator: "Operador demo" });
        }
        return audit(s, { actor: "Operador Demo", module: "Créditos", action: "Alta de crédito (demo)", folio: key, detail: `${credit.channel === "efectivo" ? "Efectivo" : "Transferencia"} · plantilla demo`, result: "Simulación" });
      });
      return id;
    },

    addGuarantee(g: Omit<Guarantee, "id" | "key">) {
      set((s) => {
        const n = s.seq.guarantee + 1;
        const key = `GA-D${pad(n, 3)}`;
        const ns = { ...s, seq: { ...s.seq, guarantee: n }, guarantees: [...s.guarantees, { ...g, id: `ga${pad(n, 2)}`, key }] };
        return audit(ns, { actor: "Operador Demo", module: "Garantías", action: "Alta de garantía (demo)", folio: key, detail: g.description, result: "Simulación" });
      });
    },

    addInvestor(v: Omit<Investor, "id" | "key" | "createdAt">): string {
      let id = "";
      set((s) => {
        const n = s.seq.investor + 1;
        id = `iv${n}`;
        const key = `IN-D${pad(n, 3)}`;
        const ns = { ...s, seq: { ...s.seq, investor: n }, investors: [...s.investors, { ...v, id, key, createdAt: CUTOFF }] };
        return audit(ns, { actor: "Operador Demo", module: "Inversiones", action: "Alta de inversionista (demo)", folio: key, detail: v.name, result: "Simulación" });
      });
      return id;
    },

    addInvestment(v: Omit<Investment, "id" | "key" | "dueDate">, bank?: string, reference?: string): string {
      let id = "";
      set((s0) => {
        let s = s0;
        const n = s.seq.investment + 1;
        id = `in${pad(n, 2)}`;
        const key = `INV-D${pad(n, 3)}`;
        const inv: Investment = { ...v, id, key, dueDate: addMonths(v.startDate, v.term), demo: true };
        const mn = s.seq.invMov + 1;
        const mv: InvestmentMovement = { id: `im${pad(mn, 3)}`, folio: `MI-D${500 + mn}`, investmentId: id, type: "Aportación", recordedAt: CUTOFF, paidAt: v.startDate, amountCents: v.principalCents, method: v.channel, bank, reference, status: "Emitido (demo)", notes: "Inversión recibida (simulación)" };
        s = { ...s, seq: { ...s.seq, investment: n, invMov: mn }, investments: [...s.investments, inv], investmentMovements: [...s.investmentMovements, mv] };
        if (v.channel === "efectivo") {
          const investor = s.investors.find((x) => x.id === v.investorId);
          s = addCash(s, { date: v.startDate, time: "17:20", direction: "entrada", origin: "Inversión", concept: `Aportación ${key}`, party: investor?.name ?? "", reference: mv.folio, sourceType: "investmentMovement", sourceId: mv.id, amountCents: v.principalCents, operator: "Operador demo" });
        }
        return audit(s, { actor: "Operador Demo", module: "Inversiones", action: "Alta de inversión (demo)", folio: key, detail: v.channel === "efectivo" ? "Recibida en efectivo" : "Recibida por transferencia", result: "Simulación" });
      });
      return id;
    },

    registerInvestmentMovement(v: { investmentId: string; type: "Rendimiento" | "Retiro de capital"; paidAt: string; amountCents: number; method: Channel; bank?: string; reference?: string; notes: string }): string {
      let id = "";
      set((s0) => {
        let s = s0;
        const mn = s.seq.invMov + 1;
        id = `im${pad(mn, 3)}`;
        const inv = s.investments.find((x) => x.id === v.investmentId)!;
        const investor = s.investors.find((x) => x.id === inv.investorId)!;
        const mv: InvestmentMovement = { id, folio: `MI-D${500 + mn}`, investmentId: v.investmentId, type: v.type, recordedAt: CUTOFF, paidAt: v.paidAt, amountCents: v.amountCents, method: v.method, bank: v.bank, reference: v.reference, status: "Emitido (demo)", notes: v.notes };
        s = { ...s, seq: { ...s.seq, invMov: mn }, investmentMovements: [...s.investmentMovements, mv], documents: [{ id: `recibo-inversion--${id}`, type: "recibo-inversion", sourceId: id, date: v.paidAt, version: "v1.0", status: "Generado (demo)" }, ...s.documents] };
        if (v.method === "efectivo") {
          s = addCash(s, { date: v.paidAt, time: "17:30", direction: "salida", origin: v.type === "Rendimiento" ? "Rendimiento" : "Retiro", concept: `${v.type} ${inv.key}`, party: investor.name, reference: mv.folio, sourceType: "investmentMovement", sourceId: id, amountCents: v.amountCents, operator: "Operador demo" });
        }
        return audit(s, { actor: "Operador Demo", module: "Inversiones", action: v.type === "Rendimiento" ? "Pago de rendimiento (simulado)" : "Retiro de capital (simulado)", folio: inv.key, detail: `${mv.folio} · $${(v.amountCents / 100).toLocaleString("es-MX", { minimumFractionDigits: 2 })}`, result: "Simulación" });
      });
      return id;
    },

    saveCashCut(date: string, countedCents: number, notes: string) {
      set((s) => {
        const others = s.cashCuts.filter((c) => c.date !== date);
        const ns = { ...s, cashCuts: [...others, { id: `cc-${date}`, date, countedCents, status: "Cerrado (demo)" as const, operator: "Operador demo", notes }].sort((a, b) => a.date.localeCompare(b.date)) };
        return audit(ns, { actor: "Operador Demo", module: "Caja", action: "Corte diario (simulación)", folio: `CC-${date.replace(/-/g, "")}`, detail: "Vista de demostración; no cierra caja real", result: "Simulación" });
      });
    },

    setPermissions(p: PermissionMatrix) {
      set((s) => audit({ ...s, permissions: p }, { actor: "Administrador Demo", module: "Configuración", action: "Permisos actualizados (demo)", folio: "—", detail: "Matriz ilustrativa", result: "Simulación" }));
    },

    upsertUser(u: Omit<DemoUser, "id" | "createdAt" | "lastActivity"> & { id?: string }) {
      set((s) => {
        if (u.id) return audit({ ...s, users: s.users.map((x) => (x.id === u.id ? { ...x, ...u, id: x.id } : x)) }, { actor: "Administrador Demo", module: "Configuración", action: "Usuario editado (demo)", folio: u.username, detail: u.role, result: "Simulación" });
        const id = `u${s.users.length + 1}`;
        return audit({ ...s, users: [...s.users, { ...u, id, createdAt: CUTOFF, lastActivity: "—" }] }, { actor: "Administrador Demo", module: "Configuración", action: "Usuario creado (demo)", folio: u.username, detail: u.role, result: "Simulación" });
      });
    },

    logView(module: string, folio: string, detail: string) {
      void get;
      set((s) => audit(s, { actor: "Operador Demo", module, action: "Consulta", folio, detail, result: "Consulta" }));
    },
  };
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState>(() => buildDemoState());
  const [prefs, setPrefsState] = useState<Prefs>({ context: "todas", collapsed: false, density: "comoda" });
  const [hydrated, setHydrated] = useState(false);
  const ref = useRef(state);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DemoState;
        if (parsed && parsed.version === DEMO_VERSION && Array.isArray(parsed.credits)) {
          ref.current = parsed;
          setState(parsed);
        }
        else localStorage.removeItem(KEY);
      }
      const p = localStorage.getItem(PREF_KEY);
      if (p) setPrefsState((old) => ({ ...old, ...(JSON.parse(p) as Partial<Prefs>) }));
    } catch {
      /* datos inválidos: se conservan los fixtures */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* almacenamiento no disponible */
    }
  }, [state, hydrated]);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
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
          setState(next);
        },
        () => ref.current,
      ),
    [],
  );
  const value = useMemo(() => ({ state, prefs, setPrefs, hydrated, actions }), [state, prefs, setPrefs, hydrated, actions]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useDemo() {
  const c = useContext(StoreContext);
  if (!c) throw new Error("useDemo fuera de DemoProvider");
  return c;
}
