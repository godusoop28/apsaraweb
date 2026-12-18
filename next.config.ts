import type { NextConfig } from "next";

/** URL del backend (apsaraapi). En Render se define como variable de entorno API_URL. */
const API_URL = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const dev = process.env.NODE_ENV !== "production";
/** Identificador del despliegue (commit en Render/Vercel); permite que las pestañas abiertas se actualicen solas. */
const BUILD_ID = (process.env.RENDER_GIT_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now())).slice(0, 12);

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BUILD_ID: BUILD_ID },
  // El navegador sólo habla con este dominio; Next reenvía /api/* al backend.
  // Así la cookie de sesión es de primera parte (httpOnly, Secure, SameSite=Strict).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" }]),
        ],
      },
    ];
  },
};

export default nextConfig;
