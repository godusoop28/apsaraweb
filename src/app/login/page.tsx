"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, Eye, ShieldCheck } from "lucide-react";
import { Wordmark } from "@/components/layout/logo";
import { CUTOFF_LABEL } from "@/lib/format";
import { useDemo } from "@/lib/store";
import type { CompanyContext } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const { setPrefs } = useDemo();
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <section className="login-bg relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <Wordmark />
        <div className="max-w-[520px]">
          <p className="mb-4 text-[12px] font-semibold uppercase tracking-[0.22em] text-gold">Prototipo de modernización</p>
          <h1 className="font-serif text-[46px] font-semibold leading-[1.08]">Gestión financiera, en un solo lugar.</h1>
          <p className="mt-5 text-[15px] leading-relaxed text-white/65">Créditos, cobranza, inversiones, caja y reportes con la misma lógica de operación que ya conoce su equipo, ahora más clara, ágil y preparada para crecer.</p>
          <div className="mt-10 grid grid-cols-3 gap-4">
            {[
              ["Créditos a medida", "Planes y cuotas personalizables"],
              ["Historial completo", "Caja consultable por periodos"],
              ["Reportes", "Exportación para socios"],
            ].map(([t, d]) => (
              <div key={t} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-[13.5px] font-semibold">{t}</p>
                <p className="mt-1 text-[12px] text-white/55">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-[12px] text-white/40">Entorno de demostración · Datos ficticios · Corte {CUTOFF_LABEL}</p>
        <svg className="pointer-events-none absolute -bottom-24 -right-24 opacity-[0.07]" width="520" height="520" viewBox="0 0 48 48" aria-hidden>
          <path d="M24 5 6.5 40h7.2L24 18.6 34.3 40h7.2L24 5Z" fill="#fff" />
        </svg>
      </section>

      <section className="flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden">
            <div className="inline-flex rounded-xl bg-petrol-900 px-4 py-3">
              <Wordmark />
            </div>
          </div>
          <h2 className="font-serif text-[30px] font-semibold text-ink">Inicio rápido</h2>
          <p className="mt-1 text-sm text-ink-2">Elija la empresa con la que desea entrar a la demostración. No se requiere usuario ni contraseña.</p>

          <div className="mt-8 space-y-2.5">
            {(
              [
                { id: "apsara", title: "Entrar como APSARA", sub: "Operación con caja física (perfil demo)", color: "#087F65" },
                { id: "ashir", title: "Entrar como ASHIR", sub: "Operación por transferencias (perfil demo)", color: "#2F5D8A" },
                { id: "consolidado", title: "Vista consolidada", sub: "Ambas empresas · sólo consulta", color: "#12252E" },
              ] as { id: CompanyContext; title: string; sub: string; color: string }[]
            ).map((o, i) => (
              <button
                key={o.id}
                type="button"
                autoFocus={i === 0}
                onClick={() => {
                  setPrefs({ company: o.id });
                  router.push("/dashboard");
                }}
                className="group flex w-full items-center gap-3 rounded-xl border border-line bg-white px-4 py-3.5 text-left transition-colors hover:border-primary/40 hover:bg-[#f7faf9] focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: o.color }}>
                  {o.id === "consolidado" ? <Eye size={18} aria-hidden /> : <Building2 size={18} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px] font-semibold text-ink">{o.title}</span>
                  <span className="block text-[12.5px] text-muted">{o.sub}</span>
                </span>
                <ArrowRight size={17} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
              </button>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-lg border border-line bg-white px-3.5 py-3 text-[12.5px] text-ink-2">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
            Acceso rápido de demostración: no hay usuarios ni contraseñas. La autenticación real por usuario se implementará en el sistema definitivo.
          </div>
          <Link href="/dashboard" className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline">
            <ArrowLeft size={14} /> Volver a la demostración
          </Link>
        </div>
      </section>
    </div>
  );
}
