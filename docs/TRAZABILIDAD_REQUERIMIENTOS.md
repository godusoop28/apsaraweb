# Trazabilidad de requerimientos — APSARA / ASHIR

Fecha: 4 de diciembre de 2026.

## Regla de alcance

Solo hay tres fuentes válidas para funcionalidades, atributos, cálculos y reglas de negocio:

| Clave | Fuente |
|---|---|
| **A** | `APSARA.mdb` (tablas, campos y consultas) |
| **S** | `ASHIR.mdb` (tablas, campos y consultas) |
| **R** | Requerimiento solicitado o aprobado por el cliente en la reunión del 25/11/2026. El número corresponde a la lista de abajo. |

Lo que no viene de una de las tres fuentes se clasifica así:

| Clave | Clasificación |
|---|---|
| **T** | Necesario técnicamente para implementar un requerimiento confirmado: seguridad, persistencia, auditoría o integridad. No cambia reglas de negocio. |
| **P** | Pendiente de confirmación con el cliente. |
| **X** | No respaldado por ninguna fuente. Se **retira de la interfaz** sin borrar datos históricos. |

**El código actual no es una fuente.** Las fórmulas se citan con la consulta de Access que las origina.

### Requerimientos de la reunión (R)

1. Calendario con créditos y rendimientos de inversiones.
2. Carga y consulta de documentación de clientes.
3. Múltiples créditos y garantías por cliente.
4. Resumen consolidado de capital, intereses y gastos pendientes.
5. Registro y recuperación de gastos o gestiones, sin interés ni capitalización.
6. Orden cronológico correcto del estado de cuenta.
7. Reportes generales e individuales de garantías.
8. Filtros de vencimientos de pólizas y GPS.
9. Notificaciones de vencimientos de pólizas y GPS.
10. Reportes de cartera y cartera vencida.
11. Filtros de inversiones por mes actual, mes próximo y rango de fechas.
12. Totales de capital por vencer y rendimientos por pagar.
13. Verificación de cálculos y prorrateos originales.
14. Captura de gastos desde caja.
15. Conciliación bancaria con importación CSV.
16. Consulta de movimientos bancarios.
17. Exportación de conciliaciones a Excel.
18. Generación de solicitudes, contratos, carátulas y pagarés de préstamos.
19. Contratos y addendums de inversiones.
20. Logotipos oficiales.
21. Conservación de usuarios, permisos y bitácora.

**Fuera de alcance o no aprobados:**
- La solicitud mediante enlace externo está desactivada. `FEATURE_EXTERNAL_APPLICATIONS=false` y todas sus rutas responden 404.
- La separación física de APSARA y ASHIR no forma parte de este trabajo.

### Rutas de código

- **Front (FE):** `apsaraweb/src`.
- **Back (BE):** `apsaraapi/src`.
- **Acciones:** se ejecutan en el navegador para la vista inmediata y se **repiten en el servidor** con `state/engine.ts › runAction`, con validación por acción en `state/validation.ts`. El dominio compartido vive en `apsaraweb/src/lib` y se copia a `apsaraapi/src/domain` con `npm run sync-domain`.

**Estado de validación:**
- **Validado Access:** coincide con los datos de las bases.
- **Prueba:** cubierto en `apsaraapi/test/finance.test.ts`.
- **PG local:** probado en Postgres local aislado.
- **Pendiente:** requiere al cliente.

---

## 1. Datos maestros (clientes, inversionistas, catálogos)

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Datos generales del cliente (nombre, tipo de persona, sexo, RFC, CURP, nacimiento, estado civil, cónyuge, régimen, dependientes, representante legal, fecha de constitución) | Clientes | A, S | `Clientes.Nombre, Tipo, Sexo, RFC, CURP, FchaNac, LugarNac, EdoCivil, Conyuge, RegMat, DepEco, RepLegal, FchaConst`; `Entidades` | — | `app/(demo)/clientes/[id]` | `domain/types.ts › Client`; tabla `clients` | Implementado | Migración (conteos) | Mapeo campo por campo en `MATRIZ_EQUIVALENCIAS_ACCESS.csv` |
| Domicilio y contacto | Clientes, Inversionistas | A, S | `Direccion, Colonia, Municipio, IdEstado, CP, TelCasa, TelTrabajo, TelMovil, Whats, Mail` (+ `Estados`) | — | Expediente › Datos generales | `Client.address/contact` | Implementado | Migración | — |
| Datos laborales y económicos | Clientes, Inversionistas | A, S | `Formacion, Ocupacion, Talento/Actividad, Experiencia, Empresa, Giro, *Emp, Web, SueldoAnual, Aguinaldo, Utilidades, OtrasRentas, OrigenRec` | — | Expediente › Laboral / Económica | `employment`, `economic` | Implementado | Migración | — |
| Referencias personales (3) | Clientes | A, S | `NombreRP1-3 … MailRP1-3, ContactoRP3, PuestoRP3` | — | Expediente › Referencias | `Client.references` | Implementado | Migración | — |
| Aval o persona relacionada | Créditos | A, S | `Nombre2, RFC2, CURP2, Direccion2 … Mail2` | — | Crédito › Aval | `related_persons` | Implementado | Migración | — |
| Beneficiarios (2) | Inversionistas | A, S | `Inversores.NombreB1-2 … MailB1-2, PorcentB1-2` | — | Inversionista › Beneficiarios | `Investor.beneficiaries` | Implementado | Migración | — |
| Checklist documental | Expedientes | A, S + R2 | `Clientes/Inversores.INE, Pasaporte, Licencia, Luz, Agua, Telefono, Predial, RFCDoc, CURPDoc, SATDoc, EstadosCuenta, InfoAval, Garantias` (sí/no) | R2 | `features/people/doc-manager.tsx` | `routes/files.ts`, tabla `file_blobs` | Implementado | PG local (carga, 415, 403, nosniff) | Access solo tenía la marca sí/no; la carga del archivo es R2 |
| Fotos e identificaciones binarias | Expedientes | A, S | `Photo, IDAnverso, IDReverso, DetalleGarantias.Fotos` | R2 | Carga de archivos | `file_blobs` | No se migran (binario) | — | Se vuelven a cargar como archivos (R2) |
| Bancos y cuentas | Tesorería | A, S | `Bancos`, `DetalleBancos` | R16 | `tesoreria/bancos`, `tesoreria/cuentas` | `banks`, `accounts` | Implementado | Migración | Número de cuenta enmascarado (T) |
| Catálogos: tipos de crédito e inversión, frecuencias, conceptos, estados | Catálogos | A, S | `Creditos, Inversiones, Frecuencias, Conceptos, Conceptos2, Estados` | — | `configuracion/catalogos` | `catalogs` | Implementado | Migración | — |
| Promotores | Catálogos | S | `Promotores`, `DetalleCom` | — | Copia fiel | `legacy_rows` | Solo se conservan | — | Sin módulo nuevo (ver sección 9) |
| Personal | Administración | A, S | `Personal` sin `Contraseña` | R21 | — | `legacy_rows` | Se conserva sin contraseña | Prueba (bitácora sin contraseñas) | Los usuarios se crean en el sistema |

## 2. Créditos y calendario

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Condiciones del crédito (clave, monto, plazo, tasa, tasa moratoria, pago fijo, comisión %, fecha, primer pago) | Créditos | A, S | `Clientes.Clave, Monto, Plazo, TasaInteres, IntMoratorio, IntMesPagoFijo, Comision, Fecha, FchaPag, IdCredito` | — | `creditos/[id]` | `Credit` | Implementado | Migración | — |
| Varios créditos por cliente | Créditos | R3 | Access: un registro de `Clientes` por crédito (misma `IdEntidad`) | R3 | `clientes/[id]`, `creditos/nuevo` | `Credit.clientId` | Implementado | Migración (agrupación por entidad) | — |
| Partidas del calendario (CAPITAL, INT MES n, gastos) | Créditos | A, S | `DetalleDocumentos` (Vencimiento, Concepto, Importe, TasaInteres, IntMoratorio, IVA) | — | `creditos/[id]/cuotas` | `installments` | Implementado; el historial no se recalcula | Validado Access (`AUDITORIA_FINAL` §1) | Las partidas de Access son la fuente de verdad |
| Generación de calendario para créditos nuevos | Créditos | A, S | Macros `AnexarCapital`, `AnexarIntMes0/N/F`, `AnexarCuotas`; plantillas `DetalleClientes/DetalleCreditos` | R13 | `creditos/nuevo`, `features/credits/cuotas-panel.tsx` (vista previa, no se guarda) | `domain/schedule.ts › buildSchedule` | Implementado con estado «Pendiente de validar» | Parcial: monto × tasa validado; mes 0, cierre y recálculo **pendientes** | Ver la fila siguiente |
| Calendario «Pendiente de validar» y su autorización | Créditos, Inversiones | T (R13) | — | R13 | `features/credits/schedule-review.tsx` | Acciones `authorizeCreditSchedule`, `authorizeInvestmentSchedule`; `scheduleReview` | Implementado | Prueba; PG local | Evita que un calendario con reglas no confirmadas se use como oficial |
| Renovación (consulta) | Créditos | A, S | `Clientes.FechaRenov, ImporteRenov, VencRenov, TasaIntRenov, IntMoratRenov` | — | Crédito › Consultar renovación | `Credit.renewal` | Solo consulta | Migración | Cómo se trasladan los saldos a la renovación: **P** |
| Cuenta de desembolso | Créditos | T (R15, R16) | `Movimientos.IdCuenta` | R15 | `creditos/nuevo` | `addCredit`; `Credit.disbursementAccountId` | Implementado | Prueba | Ya no se supone una cuenta «Operativa» |

## 3. Reglas financieras

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Interés ordinario | Créditos | A, S | `AnexarIntMesN` (Monto × TasaInteres), `ActIntMen1A/1B`, `Generacion*` sobre `DetalleClientes` | R13 | Cuotas | `schedule.ts` | Historial migrado; créditos nuevos pendientes de validar | Regla verificada: APSARA 848/1,065 y ASHIR 4,241/5,011. Por interpretación: 103 y 430. Sin explicar: 114 y 340 | Las interpretaciones no se implementan. El recálculo tras abonos y renovaciones es **P** |
| Prorrateo del mes 0 y del cierre | Créditos | A, S | `AnexarIntMes0`, `AnexarIntMesF` | R13 | — | `pendingCreditRules` | Marcado como pendiente | **P** | No se inventó ninguna fórmula |
| Saldo vencido | Créditos | A, S | `DetalleSaldosX.SaldoVenc`: `Date() > Vencimiento` y saldo ≥ $0.50 | R10 | Cartera, estado de cuenta | `finance.ts › accessPosition` | Implementado | Fórmula leída de la consulta | Access ignora saldos menores a $0.50 |
| Moratorio | Créditos, Cobranza | A, S | `DetalleSaldosX.Morat` = `SaldoMorat` si es > 0; si no, saldo × IntMoratorio cuando `Date() > Vencimiento + 10` y saldo ≥ $0.50; se captura en `DetalleCobros.Morat/PagoMorat` | R13 | Estado de cuenta, historial del cliente | `finance.ts › creditDebt/accessPosition`, `LATE_GRACE_DAYS = 10` | El registrado se suma al adeudo; el calculado se muestra aparte | Regla leída; en la práctica se capturó en 0 muchas veces | Decidir si un 0 es condonación: **P** |
| Pago pendiente | Créditos | A, S | `ConCliente.PagoPend` = SaldoVenc + Moratorios | R4 | Estado de cuenta (resumen e impreso) | `accessPosition().pagoPend` | Implementado | Fórmula leída | Sustituye al «Importe requerido (ejemplo)», que era inventado |
| Pago de liquidación | Créditos | A, S | `ConCliente.PagoLiquid` = SaldoCapital + SaldoVenc + Moratorios | R4 | Estado de cuenta, crédito, garantías | `accessPosition().pagoLiquid` | Implementado | Fórmula leída | Sustituye a la «Liquidación ilustrativa», que era inventada; excluye gastos e IVA, como Access |
| Adeudo total del cliente (distinto del pago de liquidación) | Créditos, Clientes | R4 | Partidas de `DetalleDocumentos` (capital, INT MES vencidos, gastos, IVA) y moratorio registrado | R4, R5 | Estado de cuenta cronológico (Capital, Interés exigible, Moratorios, Gastos pendientes, IVA pendiente, Adeudo total), historial del cliente | `finance.ts › creditDebt` | Implementado | Prueba | Los gastos y el IVA pendientes siempre se muestran. El pago de liquidación de Access los excluye y se muestra aparte, con su nombre |
| Aforo | Garantías | A, S | `ConCliente1.Aforo` = Garantia ÷ PagoLiquid; `Garantia` = Σ `ConGarantias.Valor` | R7 | `garantias` (vista Aforo), `creditos/[id]`, reporte de garantías | `finance.ts › accessAforo` | Implementado | Fórmula leída | Sustituye las dos relaciones «ilustrativas» (÷ monto y ÷ saldo) |
| IVA | Créditos, Cobranza | A | `DetalleCobros.PagoIVA` = (PagoSaldo + PagoMorat) × 0.16 | R13 | Cobranza | `vatOf`, perfil de empresa | Implementado | Validado APSARA 418/418 | ASHIR no tiene columnas de IVA: **P** |
| Rendimiento de inversión | Inversiones | A, S | REND = Monto × TasaRend × M (`DetalleDocumentos2`, `ActRendMen2A/2B`) | R12 | `inversiones/[id]`, `inversiones/rendimientos` | `selectors.ts › investmentSchedule` | Implementado (calendario de Access o regla para inversiones nuevas) | Regla verificada: APSARA 249/254 y ASHIR 289/304. Por interpretación: 0 y 9. Sin explicar: 5 y 6 | — |
| Retención ISR del rendimiento | Inversiones | A | `DetallePagos.RETISR`, `Inversores.RET` | — | `inversiones/pagos/nuevo` (captura manual) | `withholdingCents` | Captura manual | — | El factor del perfil de empresa es una ayuda opcional: **P** |
| Gastos sin interés y sin capitalización | Gastos | A, S + R5 | Partidas GTOS, NOTARIA y COM APERTURA en `DetalleDocumentos`; 0 con moratorio | R5 | `gastos`, pestaña Gastos | Acciones `registerExpense` y `registerCollection` (recuperación); `creditDebt` | Implementado | Prueba; Validado Access | — |
| Aplicación de pagos (prelación) | Cobranza | A, S | `DetalleCobros.PagoSaldo/PagoMorat/PagoIVA` por partida, capturados a mano | — | `cobranza/nuevo` (distribución manual) | Acción `registerCollection` | Captura manual por partida | Prueba (sin sobrepago) | No existe una regla automática en Access: **P** |
| Comisiones | — | S (volumen mínimo) | `Comisiones`, `ComPagada`, `DetalleCom*`, `DetalleComisiones` (4 filas), `Clientes.Comision`, `DetalleCobros.Com` | — | Copia fiel | `legacy_rows` | Solo se conservan | **P** | Sin módulo de cálculo |
| Residuos menores a $0.50 | Créditos | A, S | Umbral `≥ 0.5` en `DetalleSaldosX` | — | `accessPosition` | — | Aplicado en pago pendiente, liquidación y aforo | Fórmula leída | El estatus por partida aún muestra el residuo: confirmar si se aplica en todas las vistas (**P**) |

## 4. Cobranza, gastos y caja

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Cobro con detalle por partida | Cobranza | A, S | `Cobros`, `DetalleCobros` | — | `cobranza/*` | Acción `registerCollection` | Implementado | Prueba; PG local (concurrencia) | Se rechazan sobrepagos y cobros en cero (T) |
| Cancelación de cobro | Cobranza | A, S | `Cobros.Status` (CANCELADO) | — | `cobranza/[id]` | Acción `reverseCollection` | Implementado | Prueba | Quién autoriza: **P** |
| Cargos sueltos (`IdDocumento = 0`) | Cobranza | A, S | `DetalleCobros` con `IdDocumento = 0` | — | `configuracion/migracion` › Cargos sueltos | Acción `reviewCollectionExtra` | Revisión sin cambiar el importe | Prueba | Clasificar los 49 cargos de ASHIR: **P** |
| Registro y recuperación de gastos | Gastos | R5 | Partidas de gastos en `DetalleDocumentos` | R5, R14 | `features/expenses/expenses-panel.tsx` | `registerExpense`; recuperación con `registerCollection` | Implementado | Prueba | — |
| Cancelar el derecho de cobro de un gasto | Gastos | R5 + T | `DetalleDocumentos` (la partida se conserva) | R5 | Botón Cancelar | `cancelExpense` | No mueve tesorería | Prueba; PG local | — |
| Corregir una salida de tesorería errónea | Gastos, Tesorería | A, S (Movimientos.Status = CANC) + T | `Movimientos.Status` | R14, R16 | Botón Corregir | `correctExpenseOutflow` | Implementado | Prueba | Equivale a cancelar el movimiento en Access |
| Registrar un reembolso de proveedor (botón dedicado) | Gastos | — | — | — | **Retirado de la interfaz** | `registerExpenseRefund` (inactivo en la interfaz) | **X** | — | Una devolución real se registra como depósito manual en Tesorería (R16) |
| Caja y corte diario | Caja | R14 (corte visto en la reunión, según `scope.md`) | — | R14 | `caja`, `caja/corte` | `cashMovements`, `cashCuts` | Implementado | — | Access no tiene tabla de caja |

## 5. Garantías y notificaciones

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Garantías generales | Garantías | A, S | `Garantias.Tipo, Documento, Valor, Descripcion`; `DetalleGarantias` | R3, R7 | `garantias` | `guarantees` | Implementado | Migración | — |
| Garantías vehiculares | Garantías | A, S | `Clientes.Tipo1-4, Marca, Modelo, Año, Serie, Motor, Placas, Factura, Valor` | R3, R7 | Garantías › Vehículos | `Guarantee.vehicle` | Implementado | Migración | — |
| Póliza de seguro y GPS con vigencias | Garantías | R8 | Access solo tiene texto libre (POLIZA, GPS) | R8 | Ficha de garantía | `insurance`, `gps` | Captura manual | Prueba (umbrales) | — |
| Notificaciones de vencimiento de póliza y GPS | Notificaciones | R9 | — | R9 | Campana, `notificaciones` | `notification_reads` | Implementado | Prueba | No envía WhatsApp ni correo |
| «Riesgo» y «fecha de registro de valor» de la garantía | Garantías | — | No existen en Access | — | **Retirados de la interfaz** | Se conservan en el tipo para no alterar registros | **X** | — | No se muestran ni se capturan |
| Reportes general e individual de garantías | Reportes | R7 | — | R7 | Garantías › Generar reporte | `builders.ts › reportGuarantees` | Implementado | Inspección visual | Incluye el aforo de Access |

## 6. Inversiones

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Inversión (clave, monto, plazo, tasa, periodicidad, fechas, IVA, retención, asesor) | Inversiones | A, S | `Inversores.Clave, Monto, Plazo, TasaRend, PagoRend, Fecha, Fecha1Pago, IVA, RET, IdPersonal` | — | `inversiones/[id]` | `Investment` | Implementado | Migración | Tasa individual por inversión (prueba) |
| Calendario de rendimientos | Inversiones | A, S | `DetalleDocumentos2` | R1, R12 | Calendario | `investmentSchedule` | Implementado | Validado Access | — |
| Pagos, retiros y aportaciones | Inversiones | A, S | `Pagos`, `DetallePagos` | — | `inversiones/movimientos`, `inversiones/pagos/nuevo` | `investment_movements` | Implementado | Migración | — |
| Filtros por mes actual, mes próximo y rango | Inversiones | R11 | — | R11 | `inversiones` | — | Implementado | — | — |
| Totales de capital por vencer y rendimientos por pagar | Inversiones | R12 | — | R12 | `inversiones`, reportes | `reportInvestments` | Implementado | — | — |
| Contrato y addendum de inversión | Documentos | R19 | — | R19 | Inversión › Contratos | `generateDocument` | Plantillas borrador | — | Los formatos oficiales los entrega la empresa (**P**) |

## 7. Agenda, estado de cuenta y reportes

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Agenda de vencimientos (créditos e inversiones) | Agenda | R1 | `DetalleDocumentos`, `DetalleDocumentos2` | R1 | `vencimientos` | `finance.ts › agendaEvents` | Implementado | — | — |
| Estado de cuenta cronológico | Créditos | A, S + R6 | `RpteEdoCta`, `DetalleCobros` | R6 | `features/credits/chrono-statement.tsx` | `creditStatement`, `reportStatement` | Implementado | Prueba (orden estable) | El concepto de interés ya no duplica el prefijo |
| Resumen consolidado del cliente | Clientes | R4 | `ConCliente` | R4 | `features/clients/financial-history.tsx` | `clientFinancials`, `reportClientSummary` | Implementado | — | Capital, intereses y gastos por separado |
| Reportes de cartera y cartera vencida | Reportes | R10 | `ConCliente`, `ConVencimientos` | R10 | `creditos` › Generar reporte, `reportes` | `reportCartera`, `reports.ts` | Implementado | Inspección visual | — |
| Filtros por cliente, inversionista y atributo en los reportes | Reportes | R (consulta individual y general de créditos, garantías e inversiones) | — | R3, R7, R10, R11 | Ventana de reportes | `builders.ts › reportFilterFields` | Implementado | Inspección visual | Solo filtra datos existentes; no agrega reglas |
| Moratorios pendientes (tarjeta y reporte) | Reportes | A, S | `DetalleCobros.SaldoMorat` registrado | R10 | Panel, `reportes/moratorios` | `reports.ts` | Implementado | — | Solo el moratorio registrado; la etiqueta «ilustrativo» se corrigió |
| «Indicadores de cartera» con índice de morosidad | Reportes | — | No existe en Access | — | **Retirado** | — | **X** | — | Indicador inventado |
| Panel ejecutivo | General | R (mostrado en la reunión; se pidió ampliar su calendario con créditos y rendimientos) | Agrega datos de A y S | R1 | `dashboard` | — | Implementado | — | Totales de datos reales con fecha relativa a hoy. Se retiró su sección «Comparativo entre empresas» |
| Comparativo entre empresas (reporte y sección del panel) | Reportes | — | No existe en Access | No solicitado | **Retirado de la interfaz** | — | **X** | — | La vista consolidada de consulta sigue disponible; no se borró ningún dato |
| Cobranza mensual (antes «Indicadores de cobranza») | Reportes | A, S | `DetalleCobros.PagoSaldo` por concepto (CAPITAL, INT MES), `PagoMorat`, `PagoIVA`; `ConCliente.PagoCapital/PagoIntereses/PagoTotal` | R10 | `reportes/indicadores-cobranza` (área Créditos) | `reports.ts` | Implementado | — | Solo conceptos de Access. Se agregó la columna IVA para que el total coincida con la suma de las columnas |
| Resumen de inversiones | Reportes | R12 | `Inversores`, `Pagos`, `DetallePagos` | R11, R12 | `reportes/resumen-inversiones` (área Inversiones) e Inversiones › Generar reporte | `reports.ts`, `builders.ts › reportInvestments` | Implementado | Inspección visual | El capital por vencer y los rendimientos por pagar por periodo están en Inversiones › Generar reporte (tipos capital y rendimientos, con rango) y en «Rendimientos pendientes» y «Próximos vencimientos». El resumen por tipo muestra capital vigente, rendimientos pagados y retiros |
| Diseño de PDF y XLSX | Reportes | T (mejora visual permitida) | — | R10, R17 | `features/reports/engine.ts` | — | Implementado | Inspección visual | Solo presentación |
| Exportación de la conciliación a Excel | Tesorería | R17 | — | R17 | Conciliación › Exportar | `reportReconciliation` | Implementado | — | — |

## 8. Tesorería y conciliación

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Libro de movimientos bancarios y saldo por cuenta | Tesorería | A, S | `Movimientos` (TipoMov, Status, IdCuenta, Importe, Concepto, Referencia) | R16 | `tesoreria/movimientos`, `tesoreria/cuentas` | `ledger_movements` | Implementado | Migración | Saldo = 0 (Access no guarda saldo inicial) + entradas − salidas de la cuenta. Se retiró la suposición de que los depósitos de caja van a una cuenta «Concentradora» |
| Importación CSV y conciliación | Tesorería | R15 | — | R15 | `tesoreria/conciliacion` | `importBankStatement`, `confirmMatch`, `unmatchLine`, `classifyLine`, `closeReconciliation` | Implementado | Prueba | Dirección, periodo cerrado, traslape y motivo al deshacer (T) |

## 9. Documentos, administración y seguridad

| Nombre | Módulo | Fuente | Access | Reunión | Frontend | Backend | Implementación | Validación | Observaciones |
|---|---|---|---|---|---|---|---|---|---|
| Solicitud, contrato, carátula y pagaré de crédito | Documentos | R18 | — | R18 | Crédito › Contratos | `generateDocument` | Plantillas borrador, «Prueba sin validez» | Prueba | Plantillas oficiales: las entrega la empresa (**P**). Bloqueadas mientras el calendario está pendiente de validar |
| Logotipos | Configuración | R20 | — | R20 | `CompanyProfile.logoUrl` | — | Punto de conexión listo | — | Faltan los archivos oficiales (**P**) |
| Usuarios, roles, permisos y bitácora | Administración | R21 | `Usuarios`, `Personal` (no se migran contraseñas) | R21 | `configuracion/*` | `users`, `audit_log`, `security/*` | Implementado | PG local | Los rechazos 403 quedan auditados (T) |
| Copia fiel de las tablas de Access | Migración | A, S + T | Todas las tablas salvo `Usuarios` | — | `configuracion/migracion` | `legacy_rows`, `/legacy/*` (Migración·consultar) | Implementado | PG local (403) | Conserva el historial sin pérdidas |
| Aislamiento por empresa y vista consolidada de solo lectura | Seguridad | T | — | — (sin separar APSARA y ASHIR) | Selector de empresa | `scopeForUser`, `ENTITY_ID_ARG`, `foreignRef` | Implementado | PG local | — |
| Respaldos | Administración | Alcance contratado (`scope.md`) | — | R21 | `configuracion/respaldo` | — | Implementado | — | — |
| Solicitud por enlace externo | Solicitudes | — | — | No aprobada | Sin interfaz | `routes/applications.ts` (responde 404) | Desactivada | — | No se habilita sin confirmación |
| Página y menú «Mejoras futuras» (comisiones automatizadas, integración administrativa) | — | — | — | — | **Retirados** | — | **X** | — | Fuera de alcance |

---

## Precisiones de la segunda revisión (diciembre de 2026)

**Se conserva**
- El panel ejecutivo, que se mostró en la reunión.
- Los filtros por cliente e inversionista.
- El resumen de inversiones.
- La cobranza mensual, limitada a conceptos de `DetalleCobros`.
- Las funcionalidades mostradas y aprobadas aunque no existieran en Access.

**Se retira de la interfaz:** el comparativo entre empresas, tanto el reporte como la sección del panel.

**Fechas:** ya no hay fechas fijas de noviembre de 2026 en filtros, periodos, años ni etiquetas. Todo se calcula a partir de la fecha de hoy (`CUTOFF` = hoy, `monthStart()`).

**Datos presentados como reales**
- Se eliminó el componente de estado de cuenta sin uso que hablaba de «simulaciones».
- Se eliminó el saldo de caja atribuido a una cuenta «Concentradora».
- Ya no se usa ningún archivo de datos ficticios; la información proviene de la API.

**Reglas sin respaldo suficiente:** no hay condonación, cancelación, recálculo, prorrateo, prelación ni cierre automáticos. El cálculo de interés por interpretación no se implementa.

**Validación:** cada regla se clasifica como regla verificada (consulta de Access), interpretación (solo registros históricos) o sin explicación. Ver `AUDITORIA_FINAL_APSARA_ASHIR.md` §1.


## Cambios de esta revisión

**Retirado de la interfaz.** Ningún dato se borró y no hubo migraciones.
- El menú y la página «Mejoras futuras».
- El reporte «Indicadores de cartera», que incluía un índice de morosidad inventado.
- El botón de reembolso de gastos. Una devolución se registra como depósito manual en Tesorería.
- La «fecha de registro de valor» en la ficha de garantía. El campo «riesgo» ya no se mostraba.

**Sustituido por la definición de Access**
- «Importe requerido (ejemplo)» → **Pago pendiente**: `ConCliente.PagoPend`.
- «Liquidación ilustrativa» → **Pago de liquidación**: `ConCliente.PagoLiquid`.
- Las dos relaciones «ilustrativas» de aforo → **Aforo**: `ConCliente1.Aforo` = garantías ÷ PagoLiquid.

**Etiquetas corregidas**
- La tarjeta y el reporte de moratorios muestran el moratorio registrado; no eran estimaciones.
- Los rendimientos pendientes salen del calendario de cada inversión.
