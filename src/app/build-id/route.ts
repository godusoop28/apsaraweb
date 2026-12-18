/** Versión publicada del front: el navegador la compara con la suya y se actualiza solo tras un despliegue. */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ build: process.env.NEXT_PUBLIC_BUILD_ID ?? "local" }, { headers: { "Cache-Control": "no-store" } });
}
