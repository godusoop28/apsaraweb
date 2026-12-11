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

## Reunión del 11 de diciembre de 2026: correcciones

Lógica compartida en `src/lib` (copiada a la API con `npm run sync-domain`; se agregó `money.ts` a la lista). La API valida cada operación (zod en `apsaraapi/src/state/validation.ts`) y es la autoridad.

| # | Punto | Estado | Dónde |
|---|---|---|---|
| 1 | Incrementos de capital | Implementado | «Gestión de inversión › Incremento de capital»; `registerInvestmentMovement` (Aportación con capital antes/después) |
| 2 | Retiros parciales anticipados | Implementado | «Gestión de inversión › Retiro parcial»; nunca deja capital negativo en ninguna fecha |
| 3 | Pago de rendimientos | Implementado | `/inversiones/pagos/nuevo`: pago por fecha exigible con aplicación a cada mes (`applications`) |
| 4 | Reinversión | Implementado | `reinvestYields`: atómica, idempotente (`requestId`), sin caja, banco ni conciliación |
| 5 | Interés simple mensual | Implementado | `investmentSchedule` en `lib/selectors.ts` |
| 6 | Generado vs. exigible | Implementado | Estatus Programado / Generado / Exigible / Vencido / Parcial / Liquidado |
| 7 | Frecuencias | Implementado | Mensual, Bimestral, Trimestral (histórica), Semestral, Anual, Al vencimiento, Personalizada (1–12) y «Por confirmar» para valores de Access sin equivalencia |
| 8 | Plazo editable | Implementado | `modifyInvestmentConditions` (permiso autorizar) |
| 9 | Tasa editable con vigencia | Implementado | `modifyInvestmentConditions` con fecha efectiva |
| 10 | Historial de condiciones | Implementado | `Investment.conditions` + estado de cuenta (`investmentHistory`) |
| 11 | Homónimos de apellido mezclados | Corregido | Importador (`identity_splits`) y `src/scripts/correcciones-reunion.ts --identidades` |
| 12 | Claves de Access (P0025, I0025…) | Implementado | Se conservan como texto; las nuevas siguen la nomenclatura de la empresa (`legacyStyleKey`) |
| 13 | Tres modalidades de crédito | Implementado según consultas de Access | `buildSchedule` en `lib/schedule.ts` |
| 14 | Base de 30 días | Implementado | `FIN_MONTH_DAYS` en `lib/money.ts` |
| 15 | Prorrateo por tramos en abonos a capital | Implementado | `recalcCreditInterest` (al cobrar y al revertir) |
| 16 | Dos decimales | Implementado | Centavos enteros; aritmética racional exacta y un solo redondeo por partida |
| 17 | Contratos y solicitudes desde machotes | Sin cambio de alcance | Se usan las plantillas cargadas; sin machote oficial quedan como borrador y nunca se inventan cláusulas |
| 18 | Cotizador de arrendamiento | **Pendiente** (sólo documentado) | Ver `PENDIENTES_CLIENTE.md` |
| 19 | Importador | Corregido | `apsaraapi/tools/migrate_access.py` |

### Inversiones

- **Rendimiento del mes k** = capital vigente al inicio del mes k × tasa mensual vigente al inicio del mes k. Los rendimientos no generan rendimientos.
- **Fecha exigible:** la frecuencia agrupa los meses (bimestral = cada 2, semestral = cada 6, al vencimiento = a la fecha de vencimiento). Si el plazo no es múltiplo de la frecuencia, el último pago se agrupa al vencimiento (marcado con «*»).
- Un rendimiento **generado** no se muestra en rojo: sólo se marca **vencido** si pasó su fecha exigible sin liquidarse.
- **Movimientos fuera de la fecha mensual:** el cambio de capital o de tasa rige desde el mes siguiente (sin prorrateo) y queda marcado `offPeriod`.
- **Inversiones migradas:** conservan los importes de Access. Sólo los meses no pagados posteriores a un movimiento o cambio registrado en el sistema se recalculan (capital × tasa × meses de la partida).
- **Gestión de inversión** (detalle de la inversión): incremento, retiro parcial, reinversión, cambio de tasa, de plazo y de frecuencia, con vista previa (condición actual y nueva, fecha efectiva, importe y efecto en el rendimiento).
- La reinversión se rechaza si la inversión tiene IVA o retención: la regla fiscal está pendiente de la contadora.

### Créditos: prorrateo por abonos a capital

Regla de Access (consultas `ActIntMen1A` y `ProrrateoIntereses`), generalizada a varios abonos:

```
interés del periodo = Σ capital del tramo × tasa mensual × días del tramo / 30
```

- Cada abono a capital abre un tramo. Los días de cada tramo son días naturales entre eventos; el último completa 30.
- Sólo cuenta lo aplicado a **capital**. Los pagos a interés, moratorio, IVA o gastos no cambian la base.
- Se recalculan las partidas de interés **sin pagos** y **no vencidas** a la fecha del abono. Las pagadas, parcialmente pagadas o vencidas conservan su importe.
- Al revertir el cobro, las partidas se recalculan sin ese abono.
- Cada partida recalculada guarda su traza (`interestCalc`: tramos, capital, días, importe anterior). Se ve en la tabla de partidas («prorrateado 12/18 días»).
- Pagos fijos: el abono extraordinario recalcula el interés por tramos, pero no cambia el plazo ni el pago fijo. El crédito queda «Pendiente de validar».

### Pruebas

`apsaraapi/test/reunion.test.ts`: los 32 casos de la reunión con datos ficticios, más claves, frecuencias y modalidades. Total del proyecto: `npm test` con 57 pruebas.
