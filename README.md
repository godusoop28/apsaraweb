# Apsara — Gestión financiera (front Next.js)

Sistema de gestión financiera multiempresa **APSARA / ASHIR**: créditos, cobranza, garantías, inversiones, tesorería, caja, documentos, reportes y administración. Consume la API [apsaraapi](https://github.com/godusoop28/apsaraapi) (Node + PostgreSQL) con los datos migrados de los sistemas Access.

## Arquitectura
- **Next.js 15** (App Router) · React 19 · TypeScript · Tailwind v4.
- El navegador sólo habla con este dominio: `next.config.ts` reenvía `/api/*` al backend (`API_URL`). La cookie de sesión es de primera parte, **httpOnly, Secure, SameSite=Strict**.
- `src/lib/store.tsx` carga el estado del servidor tras iniciar sesión. Cada operación se aplica al instante en pantalla y se envía a la API, que la valida, la ejecuta con las mismas reglas (`src/lib/actions.ts`) y la guarda; al confirmar, la pantalla queda exactamente igual a lo guardado. Si el servidor rechaza algo, se muestra un aviso y se revierte.
- Las reglas compartidas (`types`, `actions`, `selectors`, `schedule`, `format`, `config`) se copian al backend con `npm run sync-domain` (en apsaraapi).
- Cabeceras de seguridad: CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.

## Ejecutar
```bash
npm install
API_URL=http://localhost:4000 npm run dev   # requiere la API corriendo
npm run build && npm start
npm run lint
```

## Acceso
Login con usuario y contraseña (Argon2id en el servidor, bloqueo tras 5 intentos, sesión de 60 min de inactividad / 12 h máximo). Los administradores gestionan usuarios en **Administración › Usuarios** (alta con contraseña temporal, roles, empresas, suspensión y restablecimiento). Cada usuario puede cambiar su contraseña desde el menú del avatar.

## Despliegue (Render)
Web Service Node: build `npm ci --include=dev && npm run build`, start `npm start`, variable `API_URL=https://apsaraapi.onrender.com`.

## Documentación
Carpeta [`docs/`](docs/) (alcance, matriz de pantallas, reglas financieras por validar, plan de migración).

## Seguridad del repositorio
`.gitignore` excluye bases Access, respaldos, exportaciones de datos reales, credenciales y archivos de entorno.
