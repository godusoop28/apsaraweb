"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, ShieldCheck, User } from "lucide-react";
import { Wordmark } from "@/components/layout/logo";
import { useDemo } from "@/lib/store";
import { api } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { login, session } = useDemo();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // PROVISIONAL: acceso de prueba con un botón (solo lectura), mientras se verifica la publicación. La API lo apaga sola al vencer.
  const [testAccess, setTestAccess] = useState(false);

  useEffect(() => {
    api<{ enabled: boolean }>("/auth/test-login")
      .then((r) => setTestAccess(Boolean(r?.enabled)))
      .catch(() => setTestAccess(false));
  }, []);

  async function enterTest() {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await api("/auth/test-login", { body: {} });
      window.location.assign("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo entrar");
      setBusy(false);
    }
  }

  useEffect(() => {
    if (session.status === "authed") router.replace("/dashboard");
    if (session.status === "must-change") router.replace("/cambiar-contrasena");
  }, [session.status, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await login(username.trim().toLowerCase(), password);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <section className="login-bg relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <Wordmark />
        <div className="max-w-[520px]">
          <p className="mb-4 text-[12px] font-semibold uppercase tracking-[0.22em] text-gold">APSARA · ASHIR</p>
          <h1 className="font-serif text-[46px] font-semibold leading-[1.08]">Gestión financiera, en un solo lugar.</h1>
          <p className="mt-5 text-[15px] leading-relaxed text-white/65">Créditos, cobranza, inversiones, caja y reportes con la misma lógica de operación que ya conoce su equipo.</p>
          <div className="mt-10 grid grid-cols-3 gap-4">
            {[
              ["Créditos", "Planes, cuotas y cobranza"],
              ["Inversiones", "Rendimientos y retiros"],
              ["Reportes", "Estados de cuenta y cortes"],
            ].map(([t, d]) => (
              <div key={t} className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-[13.5px] font-semibold">{t}</p>
                <p className="mt-1 text-[12px] text-white/55">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-[12px] text-white/40">Acceso restringido a personal autorizado. Toda actividad queda registrada.</p>
        <svg className="pointer-events-none absolute -bottom-24 -right-24 opacity-[0.07]" width="520" height="520" viewBox="0 0 48 48" aria-hidden>
          <path d="M24 5 6.5 40h7.2L24 18.6 34.3 40h7.2L24 5Z" fill="#fff" />
        </svg>
      </section>

      <section className="flex flex-col items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-[400px]" noValidate>
          <div className="mb-8 lg:hidden">
            <div className="inline-flex rounded-xl bg-petrol-900 px-4 py-3">
              <Wordmark />
            </div>
          </div>
          <h2 className="font-serif text-[30px] font-semibold text-ink">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-ink-2">Ingresa con tu usuario y contraseña.</p>

          <label className="mt-8 block text-[13px] font-medium text-ink" htmlFor="username">
            Usuario
          </label>
          <div className="relative mt-1.5">
            <User size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id="username"
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              required
              maxLength={40}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-11 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[14px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <label className="mt-4 block text-[13px] font-medium text-ink" htmlFor="password">
            Contraseña
          </label>
          <div className="relative mt-1.5">
            <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-lg border border-line bg-white pl-9 pr-10 text-[14px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-ink">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-lg border border-bad/30 bg-bad-bg px-3 py-2 text-[13px] text-bad">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !username || !password}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" />} Entrar
          </button>

          {testAccess && (
            <button
              type="button"
              onClick={enterTest}
              disabled={busy}
              className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-primary text-[14px] font-semibold text-primary transition-colors hover:bg-primary/5 disabled:opacity-60"
            >
              Entrar sin contraseña (prueba, solo lectura)
            </button>
          )}

          <div className="mt-6 flex items-start gap-2.5 rounded-lg border border-line bg-white px-3.5 py-3 text-[12.5px] text-ink-2">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
            Conexión cifrada. Tras 5 intentos fallidos la cuenta se bloquea 15 minutos. La sesión se cierra tras 60 minutos sin actividad.
          </div>
        </form>
      </section>
    </div>
  );
}
