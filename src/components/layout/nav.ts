import type { LucideIcon } from "lucide-react";
import { Banknote, BarChart3, Calendar, FileText, Home, Layers, PiggyBank, Settings, ShieldCheck, Sparkles, Users, Wallet } from "lucide-react";

export interface NavChild {
  label: string;
  href: string;
}
export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  match: string[];
  children?: NavChild[];
}

export const NAV: NavItem[] = [
  { label: "Panel ejecutivo", href: "/dashboard", icon: Home, match: ["/dashboard"] },
  {
    label: "Créditos",
    href: "/creditos",
    icon: Layers,
    match: ["/creditos"],
    children: [
      { label: "Cartera", href: "/creditos" },
      { label: "Nuevo crédito", href: "/creditos/nuevo" },
      { label: "Cuotas y vencimientos", href: "/creditos/cr01/cuotas" },
    ],
  },
  { label: "Clientes", href: "/clientes", icon: Users, match: ["/clientes"] },
  { label: "Garantías", href: "/garantias", icon: ShieldCheck, match: ["/garantias"] },
  {
    label: "Cobranza",
    href: "/cobranza",
    icon: Calendar,
    match: ["/cobranza", "/vencimientos"],
    children: [
      { label: "Vencimientos", href: "/vencimientos" },
      { label: "Registrar cobro", href: "/cobranza/nuevo" },
      { label: "Historial", href: "/cobranza?tab=cobros" },
    ],
  },
  {
    label: "Inversiones",
    href: "/inversiones",
    icon: PiggyBank,
    match: ["/inversiones"],
    children: [
      { label: "Inversionistas", href: "/inversiones?tab=inversionistas" },
      { label: "Cartera", href: "/inversiones?tab=inversiones" },
      { label: "Movimientos", href: "/inversiones/movimientos" },
    ],
  },
  {
    label: "Caja",
    href: "/caja",
    icon: Wallet,
    match: ["/caja"],
    children: [
      { label: "Movimientos", href: "/caja" },
      { label: "Corte diario", href: "/caja/corte" },
    ],
  },
  { label: "Documentos", href: "/documentos", icon: FileText, match: ["/documentos"] },
  { label: "Reportes", href: "/reportes", icon: BarChart3, match: ["/reportes"] },
  {
    label: "Configuración",
    href: "/configuracion/usuarios",
    icon: Settings,
    match: ["/configuracion"],
    children: [
      { label: "Usuarios", href: "/configuracion/usuarios" },
      { label: "Permisos", href: "/configuracion/permisos" },
      { label: "Bitácora", href: "/configuracion/bitacora" },
      { label: "Respaldo", href: "/configuracion/respaldo" },
    ],
  },
];

export const NAV_FOOTER = { label: "Próximas mejoras", href: "/mejoras", icon: Sparkles };
export const CASH_ICON = Banknote;

export const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Panel ejecutivo",
  creditos: "Créditos",
  nuevo: "Nuevo",
  nueva: "Nueva",
  cuotas: "Cuotas y vencimientos",
  clientes: "Clientes",
  garantias: "Garantías",
  cobranza: "Cobranza",
  vencimientos: "Vencimientos",
  inversiones: "Inversiones",
  movimientos: "Movimientos",
  caja: "Caja",
  corte: "Corte diario",
  documentos: "Documentos",
  reportes: "Reportes",
  configuracion: "Configuración",
  usuarios: "Usuarios",
  permisos: "Permisos",
  bitacora: "Bitácora",
  respaldo: "Respaldo",
  mejoras: "Próximas mejoras",
};
