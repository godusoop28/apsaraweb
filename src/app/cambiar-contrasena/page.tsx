"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { useDemo } from "@/lib/store";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { session, reload, logout } = useDemo();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (session.status === "anon") router.replace("/login");
  }, [session.status, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (next !== confirm) return setMsg({ ok: false, text: "La confirmación no coincide." });
    setBusy(true);
    try {
      await api("/auth/change-password", { body: { current, next } });
      setMsg({ ok: true, text: "Contraseña actualizada. Se cerraron tus otras sesiones." });
      setCurrent("");
      setNext("");
      setConfirm("");
      if (session.status === "must-change") {
        window.location.href = "/dashboard";
        return;
      }
      await reload();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "No se pudo cambiar la contraseña" });
    } finally {
      setBusy(false);
    }
  }

  const field = "h-11 w-full rounded-lg border border-line bg-white px-3 text-[14px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <form onSubmit={submit} className="w-full max-w-[420px] rounded-2xl border border-line bg-white p-7 shadow-sm">
        <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound size={20} />
        </div>
        <h1 className="font-serif text-[24px] font-semibold text-ink">Cambiar contraseña</h1>
        <p className="mt-1 text-[13px] text-ink-2">
          {session.status === "must-change" ? "Por seguridad debes definir una contraseña nueva antes de continuar." : "Mínimo 12 caracteres, combinando letras y números, con mayúsculas y minúsculas o un símbolo."}
        </p>
        <label className="mt-5 block text-[13px] font-medium" htmlFor="cur">Contraseña actual</label>
        <input id="cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={`mt-1.5 ${field}`} required />
        <label className="mt-4 block text-[13px] font-medium" htmlFor="new">Contraseña nueva</label>
        <input id="new" type="password" autoComplete="new-password" minLength={12} maxLength={128} value={next} onChange={(e) => setNext(e.target.value)} className={`mt-1.5 ${field}`} required />
        <label className="mt-4 block text-[13px] font-medium" htmlFor="conf">Confirmar contraseña nueva</label>
        <input id="conf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={`mt-1.5 ${field}`} required />
        {msg && <p role="status" className={`mt-4 rounded-lg px-3 py-2 text-[13px] ${msg.ok ? "bg-primary/10 text-primary" : "bg-bad-bg text-bad"}`}>{msg.text}</p>}
        <button type="submit" disabled={busy} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary text-[14px] font-semibold text-white hover:bg-primary/90 disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" />} Guardar
        </button>
        <div className="mt-4 flex justify-between text-[13px]">
          {session.status === "authed" ? (
            <button type="button" onClick={() => router.back()} className="text-primary hover:underline">Volver</button>
          ) : (
            <span />
          )}
          <button type="button" onClick={() => logout().then(() => router.replace("/login"))} className="text-muted hover:underline">Cerrar sesión</button>
        </div>
      </form>
    </div>
  );
}
