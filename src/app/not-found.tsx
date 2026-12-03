import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-6">
      <div className="max-w-md text-center">
        <p className="font-serif text-[64px] font-semibold leading-none text-primary">404</p>
        <h1 className="mt-3 font-serif text-[26px] font-semibold text-ink">Página no encontrada</h1>
        <p className="mt-2 text-sm text-ink-2">La ruta solicitada no existe en el sistemastración de Apsara.</p>
        <Link href="/dashboard" className="mt-6 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover">
          Volver al panel ejecutivo
        </Link>
      </div>
    </div>
  );
}
