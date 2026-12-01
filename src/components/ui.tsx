"use client";

import Link from "next/link";
import { forwardRef, useId } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, CheckCircle2, CalendarClock, Clock, Circle, Info, Inbox, XCircle, MinusCircle } from "lucide-react";
import { cn, money } from "@/lib/format";

/* ---------- Botones ---------- */
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type BtnSize = "sm" | "md";
const btnBase = "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none select-none";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover shadow-[0_1px_0_rgba(0,0,0,0.08)]",
  secondary: "bg-white text-ink border border-line hover:bg-canvas hover:border-[#c8d4d8]",
  outline: "bg-white text-primary border border-primary/40 hover:bg-primary-soft",
  ghost: "text-ink-2 hover:bg-canvas hover:text-ink",
  danger: "bg-bad text-white hover:bg-[#861d25]",
};
const btnSizes: Record<BtnSize, string> = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-4 text-sm" };

export function buttonClass(variant: BtnVariant = "secondary", size: BtnSize = "md", extra?: string) {
  return cn(btnBase, btnVariants[variant], btnSizes[size], extra);
}

export const Button = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize; icon?: LucideIcon }>(
  function Button({ variant = "secondary", size = "md", icon: Icon, className, children, type = "button", ...rest }, ref) {
    return (
      <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...rest}>
        {Icon && <Icon size={size === "sm" ? 15 : 16} strokeWidth={1.9} aria-hidden />}
        {children}
      </button>
    );
  },
);

export function LinkButton({ href, variant = "secondary", size = "md", icon: Icon, className, children }: { href: string; variant?: BtnVariant; size?: BtnSize; icon?: LucideIcon; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {Icon && <Icon size={size === "sm" ? 15 : 16} strokeWidth={1.9} aria-hidden />}
      {children}
    </Link>
  );
}

export function IconButton({ label, icon: Icon, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon }) {
  return (
    <button type="button" aria-label={label} title={label} className={cn("inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-canvas hover:text-ink transition-colors", className)} {...rest}>
      <Icon size={18} strokeWidth={1.9} aria-hidden />
    </button>
  );
}

/* ---------- Tarjetas ---------- */
export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-xl border border-line bg-panel shadow-[var(--shadow-card)]", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionCard({ title, subtitle, icon: Icon, actions, className, bodyClass, children }: { title: React.ReactNode; subtitle?: React.ReactNode; icon?: LucideIcon; actions?: React.ReactNode; className?: string; bodyClass?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div className="flex min-w-0 items-start gap-2.5">
          {Icon && <Icon size={18} strokeWidth={1.9} className="mt-0.5 shrink-0 text-primary" aria-hidden />}
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold leading-tight text-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div className={cn("min-w-0 flex-1 px-5 pb-5", bodyClass)}>{children}</div>
    </Card>
  );
}

/* ---------- Encabezado de página ---------- */
export function PageHeader({ title, subtitle, actions, meta, back }: { title: React.ReactNode; subtitle?: React.ReactNode; actions?: React.ReactNode; meta?: React.ReactNode; back?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:gap-4">
      <div className="min-w-0 max-w-full">
        <div className="flex items-center gap-3">
          {back}
          <h1 className="font-serif text-[24px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[30px] xl:text-[32px]">{title}</h1>
        </div>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
        {meta && <div className="mt-2.5 flex flex-wrap items-center gap-2">{meta}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Estados ---------- */
type Tone = "ok" | "warn" | "bad" | "info" | "neutral" | "future" | "primary";
const toneCls: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  bad: "bg-bad-bg text-bad",
  info: "bg-info-bg text-info",
  neutral: "bg-[#eef2f3] text-ink-2",
  future: "bg-[#eef2f5] text-future",
  primary: "bg-primary-soft text-primary",
};

export function Badge({ tone = "neutral", icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold leading-5", toneCls[tone], className)}>
      {Icon && <Icon size={12.5} strokeWidth={2.2} aria-hidden />}
      {children}
    </span>
  );
}

const STATUS_MAP: Record<string, [Tone, LucideIcon]> = {
  Activo: ["ok", CheckCircle2],
  Vigente: ["ok", CheckCircle2],
  Pagada: ["ok", CheckCircle2],
  "Emitido (demo)": ["ok", CheckCircle2],
  "Cerrado (demo)": ["ok", CheckCircle2],
  "Generado (demo)": ["ok", CheckCircle2],
  "Éxito (demo)": ["ok", CheckCircle2],
  "En mora": ["bad", AlertTriangle],
  Vencida: ["bad", AlertTriangle],
  Parcial: ["warn", MinusCircle],
  Próxima: ["warn", CalendarClock],
  "Por vencer": ["warn", CalendarClock],
  "En revisión": ["warn", Clock],
  Simulación: ["info", Info],
  Consulta: ["neutral", Circle],
  Programada: ["future", Clock],
  Liquidado: ["neutral", CheckCircle2],
  Liquidada: ["neutral", CheckCircle2],
  Liberada: ["neutral", CheckCircle2],
  "Cancelado (demo)": ["neutral", XCircle],
  "Revertido (demo)": ["warn", XCircle],
  "Rechazado (demo)": ["bad", XCircle],
  "Aplicado (demo)": ["ok", CheckCircle2],
  Pendiente: ["neutral", Circle],
  Disponible: ["ok", CheckCircle2],
  Suspendido: ["neutral", XCircle],
  Borrador: ["neutral", Circle],
  Abierto: ["info", Clock],
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const [tone, icon] = STATUS_MAP[status] ?? ["neutral", Circle];
  return (
    <Badge tone={tone} icon={icon}>
      {label ?? status}
    </Badge>
  );
}

export function ChannelBadge({ channel }: { channel: "efectivo" | "transferencia" }) {
  return <Badge tone={channel === "efectivo" ? "primary" : "info"}>{channel === "efectivo" ? "Efectivo" : "Transferencia"}</Badge>;
}

export function DemoChip({ children = "Datos de demostración" }: { children?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-ink-2">
      <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden />
      {children}
    </span>
  );
}

/* ---------- KPI ---------- */
export function KpiCard({ label, value, sub, icon: Icon, tone = "ok", href, footnote }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon: LucideIcon; tone?: "ok" | "info" | "warn" | "bad"; href?: string; footnote?: React.ReactNode }) {
  const iconTone = { ok: "bg-ok-bg text-ok", info: "bg-info-bg text-info", warn: "bg-warn-bg text-warn", bad: "bg-bad-bg text-bad" }[tone];
  const inner = (
    <div className="flex h-full items-start gap-3.5 p-4">
      <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", iconTone)}>
        <Icon size={20} strokeWidth={1.8} aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink-2">{label}</p>
        <p className="tnum mt-0.5 text-[clamp(20px,1.55vw,28px)] font-semibold leading-tight tracking-[-0.01em] text-ink">{value}</p>
        {sub && <p className="tnum mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-muted">{sub}</p>}
        {footnote && <div className="mt-1.5">{footnote}</div>}
      </div>
    </div>
  );
  return (
    <Card className={cn("transition-shadow", href && "hover:shadow-[var(--shadow-pop)]", tone === "bad" && "border-[#f1cfcd] bg-gradient-to-br from-white to-[#fdf3f2]")}>
      {href ? (
        <Link href={href} className="block h-full rounded-xl">
          {inner}
        </Link>
      ) : (
        inner
      )}
    </Card>
  );
}

export function Money({ cents, className, signed, dir }: { cents: number; className?: string; signed?: boolean; dir?: "in" | "out" }) {
  const s = money(Math.abs(cents));
  const prefix = dir === "in" ? "+" : dir === "out" ? "−" : signed && cents < 0 ? "−" : "";
  return <span className={cn("tnum whitespace-nowrap", dir === "in" && "text-ok", dir === "out" && "text-bad", className)}>{prefix}{s}</span>;
}

/* ---------- Formularios ---------- */
export function Field({ label, required, hint, error, children, className, htmlFor }: { label: string; required?: boolean; hint?: string; error?: string; children: React.ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[12.5px] font-medium text-ink-2">
        {label}
        {required && <span className="ml-0.5 text-bad" aria-hidden> *</span>}
      </label>
      {children}
      {error ? <p className="text-[12px] text-bad">{error}</p> : hint ? <p className="text-[12px] text-muted">{hint}</p> : null}
    </div>
  );
}

const inputCls = "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink placeholder:text-muted/80 transition-colors hover:border-[#c5d1d5] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-canvas disabled:text-muted";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(inputCls, className)} {...rest} />;
});

export function TextField({ label, required, hint, error, className, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <Field label={label} required={required} hint={hint} error={error} className={className} htmlFor={id}>
      <Input id={id} required={required} aria-invalid={!!error} {...rest} />
    </Field>
  );
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputCls, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2352656C%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:14px] bg-[right_10px_center] bg-no-repeat pr-8", className)} {...rest}>
      {children}
    </select>
  );
}

export function SelectField({ label, required, hint, className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <Field label={label} required={required} hint={hint} className={className} htmlFor={id}>
      <Select id={id} required={required} {...rest}>
        {children}
      </Select>
    </Field>
  );
}

export function TextArea({ label, className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <Field label={label} className={className} htmlFor={id}>
      <textarea id={id} className={cn(inputCls, "h-auto min-h-[76px] py-2")} {...rest} />
    </Field>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn("relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors", checked ? "bg-primary" : "bg-[#cfd9dc]", disabled && "opacity-50")}
    >
      <span className={cn("inline-block h-4 w-4 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}

/* ---------- Segmentado / Tabs ---------- */
export function Segmented<T extends string>({ value, onChange, options, label, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; label: string; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-white p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("shrink-0 whitespace-nowrap rounded-md font-medium transition-colors", size === "sm" ? "h-7 px-2.5 text-[12.5px]" : "h-8 px-3 text-[13px]", value === o.value ? "bg-petrol-900 text-white" : "text-ink-2 hover:bg-canvas")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs, className }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: React.ReactNode; icon?: LucideIcon; count?: number }[]; className?: string }) {
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    onChange(next.value);
    const el = (e.currentTarget.parentElement?.querySelectorAll('[role="tab"]')[tabs.indexOf(next)] as HTMLElement) ?? null;
    el?.focus();
  };
  return (
    <div role="tablist" className={cn("flex gap-1 overflow-x-auto border-b border-line", className)}>
      {tabs.map((t, i) => {
        const active = t.value === value;
        const Icon = t.icon;
        return (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => onKey(e, i)}
            onClick={() => onChange(t.value)}
            className={cn("relative -mb-px inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3.5 text-[13.5px] font-medium transition-colors", active ? "border-primary text-primary" : "border-transparent text-ink-2 hover:text-ink")}
          >
            {Icon && <Icon size={16} strokeWidth={1.9} aria-hidden />}
            {t.label}
            {t.count !== undefined && <span className={cn("rounded-full px-1.5 text-[11px] font-semibold", active ? "bg-primary-soft text-primary" : "bg-canvas text-muted")}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Vacío / misc ---------- */
export function EmptyState({ title, description, action, icon: Icon = Inbox }: { title: string; description?: string; action?: React.ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-canvas text-muted">
        <Icon size={22} strokeWidth={1.7} aria-hidden />
      </div>
      <p className="mt-1 text-[15px] font-semibold text-ink">{title}</p>
      {description && <p className="max-w-sm text-[13px] text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function DefList({ items, cols = 1, className }: { items: [React.ReactNode, React.ReactNode][]; cols?: 1 | 2 | 3; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-2.5", cols === 2 && "sm:grid-cols-2", cols === 3 && "sm:grid-cols-3", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-line-soft pb-2 text-[13px] last:border-0">
          <dt className="shrink-0 text-muted">{k}</dt>
          <dd className="tnum min-w-0 truncate text-right font-medium text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Notice({ tone = "info", children, icon: Icon = Info, className }: { tone?: "info" | "warn" | "ok" | "bad"; children: React.ReactNode; icon?: LucideIcon; className?: string }) {
  return (
    <div role="note" className={cn("flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-[13px]", toneCls[tone], className)}>
      <Icon size={16} strokeWidth={2} className="mt-0.5 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Avatar({ text, className }: { text: string; className?: string }) {
  return <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft font-semibold text-primary", className)}>{text}</div>;
}
