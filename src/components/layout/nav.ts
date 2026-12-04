import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardList,
  Coins,
  Database,
  FilePlus2,
  FileSignature,
  FileText,
  FolderOpen,
  History,
  Home,
  KeyRound,
  Landmark,
  Layers,
  ListChecks,
  PiggyBank,
  Plus,
  Receipt,
  ScrollText,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  Workflow,
  CreditCard,
  Scissors,
  Bell,
  FileCog,
  GitCompareArrows,
  ReceiptText,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Rutas que activan el elemento. Si href tiene query, se compara la URL completa. */
  match?: string[];
  /** Operación de escritura: se deshabilita en consolidado. */
  write?: boolean;
  future?: boolean;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
  future?: boolean;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "General",
    items: [
      { label: "Panel ejecutivo", href: "/dashboard", icon: Home },
      { label: "Agenda de vencimientos", href: "/vencimientos", icon: CalendarDays },
      { label: "Notificaciones", href: "/notificaciones", icon: Bell },
    ],
  },
  {
    label: "Operación de créditos",
    items: [
      { label: "Clientes", href: "/clientes", icon: Users, match: ["/clientes"] },
      { label: "Cartera de créditos", href: "/creditos", icon: Layers, match: ["/creditos"] },
      { label: "Nuevo crédito", href: "/creditos/nuevo", icon: Plus, write: true },
      { label: "Garantías", href: "/garantias", icon: ShieldCheck, match: ["/garantias"] },
      { label: "Gastos y gestiones", href: "/gastos", icon: ReceiptText, match: ["/gastos"] },
      { label: "Cobranza", href: "/cobranza", icon: Wallet, match: ["/cobranza"] },
      { label: "Historial de cobros", href: "/cobranza?tab=cobros", icon: History },
    ],
  },
  {
    label: "Inversiones",
    items: [
      { label: "Inversionistas", href: "/inversiones?tab=inversionistas", icon: Users, match: ["/inversionistas"] },
      { label: "Cartera de inversiones", href: "/inversiones?tab=inversiones", icon: PiggyBank, match: ["/inversiones"] },
      { label: "Nueva inversión", href: "/inversiones/nueva", icon: FilePlus2, write: true },
      { label: "Rendimientos y vencimientos", href: "/inversiones/rendimientos", icon: TrendingUp, match: ["/inversiones/rendimientos", "/inversiones/pagos"] },
      { label: "Movimientos de inversiones", href: "/inversiones/movimientos", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Tesorería",
    items: [
      { label: "Bancos y cuentas", href: "/tesoreria/bancos", icon: Landmark, match: ["/tesoreria/bancos", "/tesoreria/cuentas"] },
      { label: "Conciliación bancaria", href: "/tesoreria/conciliacion", icon: GitCompareArrows, match: ["/tesoreria/conciliacion"] },
      { label: "Movimientos financieros", href: "/tesoreria/movimientos", icon: CreditCard, match: ["/tesoreria/movimientos"] },
      { label: "Caja", href: "/caja", icon: Coins },
      { label: "Cortes", href: "/caja/corte", icon: Scissors },
    ],
  },
  {
    label: "Documentación",
    items: [
      { label: "Expedientes documentales", href: "/documentos?cat=expedientes", icon: FolderOpen },
      { label: "Contratos", href: "/documentos?cat=contratos", icon: FileSignature },
      { label: "Recibos", href: "/documentos?cat=recibos", icon: Receipt },
      { label: "Estados de cuenta", href: "/documentos?cat=estados", icon: ScrollText },
      { label: "Reportes", href: "/reportes", icon: BarChart3, match: ["/reportes"] },
    ],
  },
  {
    label: "Administración",
    items: [
      { label: "Catálogos", href: "/configuracion/catalogos", icon: BookOpen },
      { label: "Usuarios", href: "/configuracion/usuarios", icon: UserCog },
      { label: "Plantillas documentales", href: "/configuracion/plantillas", icon: FileCog },
      { label: "Roles y permisos", href: "/configuracion/permisos", icon: KeyRound },
      { label: "Bitácora", href: "/configuracion/bitacora", icon: ListChecks },
      { label: "Respaldos", href: "/configuracion/respaldo", icon: Database },
      { label: "Diagnóstico y migración", href: "/configuracion/migracion", icon: Workflow },
    ],
  },
  {
    label: "Mejoras futuras · fuera de alcance",
    future: true,
    items: [
      { label: "Comisiones automatizadas", href: "/mejoras#comisiones", icon: Sparkles, future: true },
      { label: "Integración administrativa", href: "/mejoras#integracion", icon: Building2, future: true },
    ],
  },
];

/** Rutas de escritura: se bloquean en la vista consolidada. */
export const WRITE_ROUTES = ["/creditos/nuevo", "/cobranza/nuevo", "/inversiones/nueva", "/inversiones/pagos/nuevo"];

export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Panel ejecutivo",
  creditos: "Cartera de créditos",
  nuevo: "Nuevo",
  nueva: "Nueva",
  cuotas: "Cuotas y vencimientos",
  clientes: "Clientes",
  garantias: "Garantías",
  cobranza: "Cobranza",
  vencimientos: "Agenda de vencimientos",
  inversiones: "Inversiones",
  inversionistas: "Inversionistas",
  rendimientos: "Rendimientos y vencimientos",
  pagos: "Pagos a inversionistas",
  movimientos: "Movimientos",
  tesoreria: "Tesorería",
  bancos: "Bancos y cuentas",
  cuentas: "Cuentas",
  caja: "Caja",
  corte: "Cortes",
  documentos: "Documentos",
  reportes: "Reportes",
  configuracion: "Administración",
  catalogos: "Catálogos",
  usuarios: "Usuarios",
  permisos: "Roles y permisos",
  bitacora: "Bitácora",
  respaldo: "Respaldos",
  migracion: "Diagnóstico y migración",
  mejoras: "Mejoras futuras",
  notificaciones: "Notificaciones",
  gastos: "Gastos y gestiones",
  conciliacion: "Conciliación bancaria",
  plantillas: "Plantillas documentales",
};

export const NAV_ICON_FALLBACK = ClipboardList;
export const DOC_ICON = FileText;
