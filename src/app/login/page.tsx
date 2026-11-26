"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User } from "lucide-react";
import { Wordmark } from "@/components/layout/logo";
import { CUTOFF_LABEL } from "@/lib/format";

export default function LoginPage() {
  const router = useRouter();
  const [show, setShow] = useState(false);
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
          <h2 className="font-serif text-[30px] font-semibold text-ink">Bienvenido</h2>
          <p className="mt-1 text-sm text-ink-2">Ingrese a la demostración del nuevo sistema Apsara.</p>

          <form
            className="mt-8 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              router.push("/dashboard");
            }}
          >
            <div>
              <label htmlFor="u" className="text-[12.5px] font-medium text-ink-2">
                Usuario
              </label>
              <div className="relative mt-1.5">
                <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                <input id="u" defaultValue="operador.demo" autoComplete="off" className="h-11 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15" />
              </div>
            </div>
            <div>
              <label htmlFor="p" className="text-[12.5px] font-medium text-ink-2">
                Contraseña
              </label>
              <div className="relative mt-1.5">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                <input id="p" type={show ? "text" : "password"} defaultValue="demostracion" autoComplete="off" className="h-11 w-full rounded-lg border border-line bg-white pl-9 pr-10 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15" />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-ink">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-primary to-[#0a6f5a] text-sm font-semibold text-white shadow-sm hover:from-primary-hover hover:to-primary-hover">
              Entrar a la demostración <ArrowRight size={16} />
            </button>
          </form>

          <div className="mt-6 flex items-start gap-2.5 rounded-lg border border-line bg-white px-3.5 py-3 text-[12.5px] text-ink-2">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
            Pantalla ilustrativa: no valida credenciales ni almacena contraseñas. La autenticación real se implementará en el sistema definitivo.
          </div>
          <Link href="/dashboard" className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary hover:underline">
            <ArrowLeft size={14} /> Volver a la demostración
          </Link>
        </div>
      </section>
    </div>
  );
}
