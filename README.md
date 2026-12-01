# Apsara Financiera V2 — prototipo visual multiempresa

Demostración navegable de alta fidelidad que muestra cómo se modernizará el sistema financiero actual en Microsoft Access, para que directivos y operadores validen pantallas, campos, operaciones y reglas **antes** del desarrollo definitivo.

> **Sólo prototipo.** Frontend Next.js con **datos 100 % sintéticos** creados desde cero. Sin backend, base de datos, autenticación real, conexiones bancarias, SPEI ni mensajería. Toda acción financiera es una **simulación local** en el navegador. La arquitectura contratada es **Flutter (escritorio Windows) + Spring Boot + MySQL**.

## Ejecutar

```bash
npm install
npm run dev        # http://localhost:3000 (abre en el inicio rápido /login)
npm run build
npm run lint
npx tsc --noEmit
npm run verify     # 100 verificaciones de consistencia sobre los datos de la demo
```

Requiere Node 20 o superior.

## Stack
Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Radix Dialog · lucide-react · Recharts. Persistencia de la simulación en `localStorage` versionado (`apsara-demo-state-v4`). No se agregaron dependencias nuevas; `npm run verify` usa `jiti`, ya presente en la cadena de herramientas.

## Multiempresa
- Selector permanente **APSARA / ASHIR / Consolidado** en la barra superior; la empresa activa se ve en el menú lateral y en una franja de color.
- `useDemo().state` entrega siempre el estado **filtrado por empresa** (`scopeState`), de modo que tablas, indicadores, alertas, búsqueda, formularios y reportes no mezclan registros.
- **Consolidado** = sólo consulta: no se pueden crear créditos, registrar cobros, pagar rendimientos ni mover caja (bloqueado en UI, en rutas y en las acciones, con registro en bitácora).
- Folios y claves con prefijo por empresa (`AP-`, `AS-`); `legacyId` ilustrativo que se repite entre empresas a propósito.
- Perfil provisional por empresa (Catálogos › Empresas): caja física, campos de IVA y retención opcionales, factores ilustrativos. *Forma de pago* es un filtro aparte y no equivale a empresa.

## Rutas

| Área | Rutas |
|---|---|
| General | `/dashboard`, `/vencimientos` |
| Créditos | `/clientes`, `/clientes/[id]`, `/creditos`, `/creditos/nuevo`, `/creditos/[id]?tab=registro\|cuotas\|estado-cuenta\|movimientos\|contratos`, `/creditos/[id]/cuotas`, `/garantias`, `/cobranza`, `/cobranza/nuevo`, `/cobranza/[id]` |
| Inversiones | `/inversiones?tab=inversionistas\|inversiones`, `/inversionistas/[id]`, `/inversiones/nueva`, `/inversiones/[id]`, `/inversiones/rendimientos`, `/inversiones/pagos/nuevo`, `/inversiones/movimientos` |
| Tesorería | `/tesoreria/bancos`, `/tesoreria/cuentas`, `/tesoreria/movimientos`, `/caja`, `/caja/corte` |
| Documentación | `/documentos?cat=expedientes\|contratos\|recibos\|estados\|cortes`, `/documentos/[tipo]--[id]`, `/reportes`, `/reportes/[slug]` (25 reportes) |
| Administración | `/configuracion/catalogos`, `/usuarios`, `/permisos`, `/bitacora`, `/respaldo`, `/migracion` |
| Fuera de alcance | `/mejoras` (comisiones, WhatsApp, integración administrativa) |

## Datos de demostración
APSARA: 18 clientes, 24 créditos, 15 garantías, 9 inversionistas, 12 inversiones, caja física con historial desde sep-2026. ASHIR: 8 clientes, 10 créditos, 6 garantías, 5 inversionistas, 6 inversiones, sin caja. Fecha de corte fija **25/11/2026**. Restablecer: avatar › *Restablecer demostración*.

## Documentación
- [`docs/scope.md`](docs/scope.md) — alcance, confirmados vs. propuestas vs. pendientes
- [`docs/demo-script.md`](docs/demo-script.md) — guion para directivos (flujos A–H)
- [`docs/matriz-pantallas.md`](docs/matriz-pantallas.md) — ruta, objetivo, campos, acciones, empresa, relación con Access
- [`docs/modelo-conceptual.md`](docs/modelo-conceptual.md) — entidades propuestas
- [`docs/reglas-financieras-pendientes.md`](docs/reglas-financieras-pendientes.md) — reglas por confirmar con evidencia y casos de prueba
- [`docs/validacion-prototipo.md`](docs/validacion-prototipo.md) — verificaciones ejecutadas y pendientes
- [`docs/plan-migracion.md`](docs/plan-migracion.md) — propuesta de diagnóstico, migración y conciliación

## Seguridad del repositorio
`.gitignore` excluye bases Access (`*.mdb`, `*.accdb`, `*.ldb`, `*.laccdb`), respaldos y volcados, exportaciones de datos reales, credenciales, archivos de entorno y documentos privados. No se agregan archivos confidenciales a `public`, `src` ni fixtures.
