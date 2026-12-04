# Cambios de la reunión: APSARA / ASHIR

Este documento resume qué se implementó, dónde está y qué queda pendiente. Hay un solo frontend (este repositorio), una sola API (`apsaraapi`) y una sola base de datos. El aislamiento por empresa se aplica en el servidor (`scopeForUser`, `sanitize`, validación por acción). El consolidado es solo de consulta.

## Resumen por sección

| § | Tema | Estado | Ubicación principal |
|---|---|---|---|
| 3 | Agenda de vencimientos | Implementado | `src/app/(demo)/vencimientos/page.tsx`, `lib/finance.ts` (`agendaEvents`) |
| 4 | Checklist documental con archivos | Implementado | `features/people/doc-manager.tsx`, API `routes/files.ts` |
| 5 | Historial financiero del cliente | Implementado | `features/clients/financial-history.tsx` (`clientFinancials`) |
| 6 | Gastos y gestiones | Implementado | `/gastos`, pestaña en cliente y crédito, `features/expenses/expenses-panel.tsx` |
| 7 | Estado de cuenta cronológico | Implementado | `features/credits/chrono-statement.tsx` (`creditStatement`, `filterStatement`) |
| 8 | Garantías: seguro y GPS | Implementado | `src/app/(demo)/garantias/page.tsx` |
| 9 | Notificaciones | Implementado | campana en `app-shell.tsx`, `/notificaciones` |
| 10 | Reporte de cartera | Implementado | botón «Generar reporte» en `/creditos` |
| 11 | Inversionistas | Implementado | `/inversiones?tab=inversionistas`, `/inversionistas/[id]` |
| 12 | Inversiones: periodos y reportes | Implementado | `/inversiones` |
| 13 | Movimientos de inversión | Implementado | `/inversiones/movimientos`: sin mes fijo, con filtros por estatus y fechas |
| 14 | Tesorería | Implementado | `/tesoreria/movimientos`: libro único y registro manual |
| 15 | Conciliación bancaria | Implementado | `/tesoreria/conciliacion` |
| 16 | Caja: gastos administrativos y recuperables | Implementado | columna «Categoría» en `/caja` |
| 17 | Documentos de crédito | Implementado con plantillas borrador | pestaña «Contratos» del crédito, `features/documents/contract-docs.tsx` |
| 18 | Contrato y addendum de inversión | Implementado con plantillas borrador | pestaña «Contratos y documentos» de la inversión |
| 19 | Infraestructura de reportes PDF/XLSX | Implementado | `features/reports/engine.ts`, `report-modal.tsx`, `builders.ts` |
| 20 | Reportes A–K | Implementado | ver `GUIA_REPORTES.md` |
| 21 | Reglas, pruebas y matriz | Implementado; reglas de Access sin validar del todo | `VALIDACION_FINANCIERA.md`, `apsaraapi/test/finance.test.ts` |
| 22 | Permisos nuevos | Implementado | `lib/config.ts`, migración `002` |
| 23 | Logotipos | Punto de conexión listo; faltan los logotipos oficiales | `CompanyProfile.logoUrl` (ruta `/branding/...`), `Wordmark` |
| 24 | Solicitud externa | **No aprobada:** desactivada (`FEATURE_EXTERNAL_APPLICATIONS=false`, rutas en 404); no se habilita sin confirmación | `apsaraapi/src/routes/applications.ts` |
| 25–27 | Migraciones, aislamiento y seguridad | Implementado | `apsaraapi/src/migrate.ts` (migración `002`) |

## Detalle de reglas aplicadas

### Gastos y gestiones (§6)

- **Cálculo:**
  - Se guardan como partidas `kind: "gastos"` con el bloque `expense`: folio `XX-GG-0001`, origen, usuario, salida y comprobante.
  - No generan interés ni moratorio. No se capitalizan y no alteran el capital.
  - Se suman al adeudo total.
- **Estatus:** se derivan del saldo y no se capturan a mano. Son cuatro: Pendiente, Parcialmente recuperado, Recuperado y Cancelado.
- **Recuperación:** se hace desde Cobranza con el tipo «Recuperación de gastos». El servidor rechaza recuperar más del saldo y rechaza recuperar un gasto cancelado.
- **Cancelación:**
  - Exige un motivo y conserva el registro, que deja de contar en el adeudo.
  - Se rechaza si el gasto ya tiene recuperaciones.
  - Si hubo salida de dinero, se cancela el movimiento del libro o se agrega una entrada compensatoria en caja.
- **Salida de dinero:**
  - En efectivo se registra en caja con la categoría `gasto-recuperable`.
  - Por transferencia se registra en el libro de bancos, vinculado al gasto.
  - En ambos casos se registra una sola vez.
- **Access:**
  - Las partidas GTOS, NOTARIO, etc. migran como gastos con origen `access`.
  - Los cargos sueltos de `DetalleCobros` con `IdDocumento = 0` migran como `extras` del cobro y se marcan para revisión (`legacyReview`) cuando el concepto no es claro.

### Estado de cuenta (§7)

- **Orden en una misma fecha** (estable): Otorgamiento, Interés, Gasto u Otro, Moratorio, Pago histórico, Pago, Reversa, Cancelación.
- **Saldos:** se calculan en orden ascendente y se muestran del más reciente al más antiguo.
- **Filtros:** el filtro de fechas conserva el saldo inicial. El filtro por tipo (Pagos, Capital, Intereses o Gastos) no altera los saldos.
- **PDF y Excel:** usan la misma función (`reportStatement`).

### Notificaciones (§9)

- **Origen:** se derivan de `insurance.expiresAt` y `gps.expiresAt` de cada garantía.
- **Umbrales:** se configuran por empresa (`alertDays`; por defecto 30, 15, 7 y 1).
- **Sin duplicados:** la clave de alerta incluye garantía, tipo, fecha y umbral. Si la fecha cambia, se genera la alerta nueva y la anterior desaparece.
- **Lectura:** las marcas de lectura son por usuario (`notification_reads`, índice único).
- **Canales:** no se envía nada por WhatsApp ni correo. La tarjeta de WhatsApp de «Mejoras futuras», que tenía un botón inactivo, se eliminó.

### Documentos contractuales (§17–18)

- **Plantillas incluidas:**
  - Son **borradores estructurales** (versión `0.1-borrador`), sin cláusulas legales inventadas.
  - Todo documento generado con ellas queda como «Prueba sin validez», con marca de agua «BORRADOR · SIN VALIDEZ CONTRACTUAL».
- **Copia inmutable:** cada documento guarda una copia de los datos usados (`snapshot`), con folio, versión de plantilla, usuario y fecha.
- **Plantillas oficiales:** el administrador puede cargar una versión «Oficial» en `/configuracion/plantillas`, confirmando que el texto es el entregado por la empresa. Con una plantilla oficial no se generan documentos si faltan campos obligatorios.
- **Addendum:** documenta la modificación y **no** cambia tasa, capital ni calendario.

### Permisos (§22)

- **Módulos nuevos:** Gastos y gestiones, Conciliación bancaria, Plantillas y Notificaciones.
- **Asignación:** no se otorgan a todos.
  - **Plantillas:** solo el Administrador las administra; Dirección las consulta.
  - **Tesorería:** concilia.
  - **Operación de créditos:** registra gastos.
  - **Cobranza:** consulta gastos.
- **Migración `002`:** agrega los valores por defecto sin modificar permisos ya personalizados.
- **Bitácora:** registra cada acción sin contraseñas ni tokens.

## Seguridad aplicada

- **Archivos:**
  - Se guardan en `file_blobs` (bytea) con un límite de 6 MB.
  - El tipo se valida por los primeros bytes del contenido (PDF, PNG, JPEG o WEBP) y se calcula su SHA-256.
  - La descarga es autenticada, con `Content-Disposition: attachment`, `nosniff` y `no-store`.
- **CSV bancario:** límite de 2 MB y 5000 renglones; el mismo archivo no se importa dos veces (hash) y las líneas duplicadas se detectan por huella.
- **Exportaciones:** se protegen contra inyección de fórmulas (`safeCell`).
- **Solicitud externa:** devuelve 404 salvo con `FEATURE_EXTERNAL_APPLICATIONS=true`; tiene límite de 5 por hora y un campo trampa (honeypot); nunca crea créditos.

## Verificación realizada

- Web: `npx tsc --noEmit`, `eslint` y `npm run build`, sin errores.
- API: `npm run sync-domain`, `npx tsc --noEmit` y `npm test`, con 14 pruebas aprobadas.
- No se probó contra Postgres en este equipo porque no hay base de datos local. La migración `002` se aplica al iniciar la API en Render. Ver `AUDITORIA_MIGRACION.md`.
