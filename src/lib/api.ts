/**
 * Cliente HTTP de la API. Las rutas /api/* se sirven desde el mismo dominio del front
 * (Next.js las reenvía al backend), así la cookie de sesión es de primera parte,
 * httpOnly y SameSite=Strict.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, opts: { method?: "GET" | "POST" | "PATCH"; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const method = opts.method ?? (opts.body === undefined ? "GET" : "POST");
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      signal: opts.signal,
      headers: { "X-Apsara-Request": "1", ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.");
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* respuesta no JSON (p. ej. servidor iniciando) */
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; code?: string };
    const msg = d.error ?? (res.status === 502 || res.status === 503 ? "El servidor se está iniciando, espera unos segundos." : `Error ${res.status}`);
    throw new ApiError(res.status, msg, d.code);
  }
  return data as T;
}
