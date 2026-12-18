"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/format";
import { Button } from "./ui";

export function Modal({ open, onOpenChange, title, description, children, footer, size = "md" }: { open: boolean; onOpenChange: (o: boolean) => void; title: React.ReactNode; description?: React.ReactNode; children?: React.ReactNode; footer?: React.ReactNode; size?: "sm" | "md" | "lg" }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-petrol-950/45 backdrop-blur-[2px] anim-fade" />
        <Dialog.Content className={cn("fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-line bg-white shadow-[var(--shadow-pop)] anim-fade", size === "sm" ? "max-w-md" : size === "md" ? "max-w-xl" : "max-w-3xl")}>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div>
              <Dialog.Title className="font-serif text-[20px] font-semibold text-ink">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-0.5 text-[13px] text-muted">{description}</Dialog.Description> : <Dialog.Description className="sr-only">Diálogo</Dialog.Description>}
            </div>
            <Dialog.Close className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label="Cerrar">
              <X size={18} />
            </Dialog.Close>
          </div>
          {children && <div className="px-6 py-5">{children}</div>}
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-canvas/60 px-6 py-3.5">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Drawer({ open, onOpenChange, title, description, children, footer, width = "max-w-[460px]" }: { open: boolean; onOpenChange: (o: boolean) => void; title: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; width?: string }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-petrol-950/35 anim-fade" />
        <Dialog.Content className={cn("fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-line bg-white shadow-[var(--shadow-pop)] anim-slide", width)}>
          <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div className="min-w-0">
              <Dialog.Title className="font-serif text-[20px] font-semibold text-ink">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-0.5 text-[13px] text-muted">{description}</Dialog.Description> : <Dialog.Description className="sr-only">Panel lateral</Dialog.Description>}
            </div>
            <Dialog.Close className="rounded-lg p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label="Cerrar">
              <X size={18} />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-canvas/60 px-6 py-3.5">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmDialog({ open, onOpenChange, title, children, confirmLabel = "Confirmar", onConfirm, danger }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; children: React.ReactNode; confirmLabel?: string; onConfirm: () => void; danger?: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        if (!busy) onOpenChange(o);
        if (!o) setBusy(false);
      }}
      title={title}
      size="sm"
      footer={
        <>
          <Button onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            disabled={busy}
            onClick={() => {
              if (busy) return;
              setBusy(true);
              onConfirm();
              setTimeout(() => setBusy(false), 300);
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm text-ink-2">{children}</div>
    </Modal>
  );
}

/* ---------- Confirmación previa a una acción ---------- */
export interface ConfirmRequest {
  title: string;
  body: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}
const ConfirmCtx = createContext<(r: ConfirmRequest) => Promise<boolean>>(() => Promise.resolve(true));

/** Pantalla de confirmación reutilizable: `if (!(await ask({ title, body }))) return;` antes de ejecutar la acción. */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [req, setReq] = useState<ConfirmRequest | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const ask = useCallback(
    (r: ConfirmRequest) =>
      new Promise<boolean>((resolve) => {
        resolver.current?.(false);
        resolver.current = resolve;
        setReq(r);
      }),
    [],
  );
  const close = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setReq(null);
  };
  return (
    <ConfirmCtx.Provider value={ask}>
      {children}
      <ConfirmDialog open={!!req} onOpenChange={(o) => !o && close(false)} title={req?.title ?? ""} confirmLabel={req?.confirmLabel ?? "Sí, continuar"} danger={req?.danger} onConfirm={() => close(true)}>
        {req?.body}
      </ConfirmDialog>
    </ConfirmCtx.Provider>
  );
}
export const useConfirm = () => useContext(ConfirmCtx);

/* ---------- Toasts ---------- */
interface ToastItem {
  id: number;
  title: string;
  body?: string;
  tone: "ok" | "info" | "bad";
}
const ToastCtx = createContext<(t: Omit<ToastItem, "id" | "tone"> & { tone?: "ok" | "info" | "bad" }) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((t: Omit<ToastItem, "id" | "tone"> & { tone?: "ok" | "info" | "bad" }) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, tone: "ok", ...t }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), t.tone === "bad" ? 9000 : 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" role="status" className="no-print pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[360px] max-w-[calc(100vw-32px)] flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-white px-4 py-3 shadow-[var(--shadow-pop)] anim-slide">
            {t.tone === "ok" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-ok" aria-hidden /> : <Info size={18} className={t.tone === "bad" ? "mt-0.5 shrink-0 text-bad" : "mt-0.5 shrink-0 text-info"} aria-hidden />}
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-ink">{t.title}</p>
              {t.body && <p className="mt-0.5 text-[12.5px] text-muted">{t.body}</p>}
            </div>
            <button aria-label="Cerrar aviso" className="text-muted hover:text-ink" onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))}>
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
