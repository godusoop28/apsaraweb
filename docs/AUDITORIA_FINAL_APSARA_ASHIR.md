# Auditoría final y corrección de compatibilidad financiera — APSARA / ASHIR

Fecha de la auditoría: 4 de diciembre de 2026.

**Fuentes**
- Los archivos `APSARA.mdb` y `ASHIR.mdb` se leyeron **en modo de solo lectura**: se exportaron a archivos temporales fuera del repositorio y no se modificaron.
- El código revisado está en `apsaraweb` (frontend y dominio compartido) y en `apsaraapi` (servidor, validación y persistencia).

**Lo que no está en el repositorio:** ningún MDB, ninguna exportación con datos reales, ninguna credencial y ningún expediente.
- Las pruebas usan datos ficticios.
- Las cifras de este documento son conteos y totales agregados.

**Cómo leer las etiquetas**
- **Confirmado**: la regla o el resultado se verificó contra los datos o con una prueba.
- **Probable**: los datos lo sugieren, pero falta que el cliente lo confirme.
- **Pendiente**: no se puede decidir sin el cliente.

---

## 1. Validación financiera contra las consultas de Access

**Método**
1. Para cada partida de interés, moratorio y rendimiento se buscó qué regla la explica, al centavo.
2. **No se ajustó ninguna fórmula** para aumentar el porcentaje de coincidencia. Las partidas sin explicación se reportan como tales.
3. Cada coincidencia se clasifica en uno de tres grupos:
   - **Regla verificada:** la fórmula está escrita en una consulta o macro de Access (`AnexarIntMesN`, `Generacion*` sobre `DetalleClientes`/`DetalleInversores`, `ActIntMen1A/1B`, `ActRendMen2A/2B`, `DetalleSaldosX`).
   - **Interpretación:** el importe coincide con un cálculo que yo propuse a partir de los registros históricos, pero **ninguna consulta de Access lo contiene así**. Ejemplos: saldo × tasa, amortización programada, capital documentado menos abonos, prorrateos por días.
   - **Sin explicación.**

Las interpretaciones **no se implementan como reglas**. Solo describen los datos y quedan pendientes de confirmar.

### 1.1 Interés ordinario

| Empresa | Partidas | Regla verificada | Interpretación | Sin explicación |
|---|---|---|---|---|
| APSARA | 1,065 | 848 (79.6 %) | 103 (9.7 %) | 114 (10.7 %) |
| ASHIR | 5,011 | 4,241 (84.6 %) | 430 (8.6 %) | 340 (6.8 %) |

**Desglose de las reglas verificadas**
- **APSARA:** generación de partida desde `DetalleClientes` 536, recálculo tras abono `ActIntMen1A` 310 y `ActIntMen1B` 2. En APSARA ninguna partida coincide con monto × tasa sin pasar por la generación de partidas.
- **ASHIR:** generación de partida 1,887, monto × tasa (`AnexarIntMesN`) 1,348, `ActIntMen1A` 999 y `ActIntMen1B` 7.

**Desglose de las interpretaciones**
- **APSARA:** saldo × tasa 46, capital documentado menos abonos 28, prorrateo por días 23, prorrateo de cierre 5, prorrateo del mes 0 1.
- **ASHIR:** saldo × tasa 195, amortización programada 192, prorrateo de cierre 32, prorrateo por días 8, y 1 caso de cada uno de mes 0, renovación y saldo al vencimiento.
- Las consultas `AnexarIntMes0` y `AnexarIntMesF` existen, pero no queda claro cómo prorratean. Por eso estos casos se dejan como interpretación.

**Dónde se concentran las partidas sin explicación**
- Están en pocos clientes con muchas renovaciones o con muchos abonos a capital. En ASHIR, 48 créditos tienen renovaciones y 105 tienen abonos a capital.
- Access recalcula esas partidas una por una, en el orden físico de la tabla (`Last()`), así que el resultado depende del orden de captura.
- **No se puede reconstruir con seguridad. Estado: pendiente.**

**Decisión: el historial migrado no se recalcula.** Las partidas de Access son la fuente de verdad.

### 1.2 Moratorio

**Regla verificada (consulta `DetalleSaldosX`):** el moratorio de cada partida de interés vencida se calcula así:
- si la partida tiene moratorio arrastrado (`SaldoMorat > 0`), se usa ese importe;
- si no, y han pasado más de 10 días desde el vencimiento con saldo de al menos $0.50, es saldo × `IntMoratorio`.

**Lo que muestran los registros de cobro (`DetalleCobros.Morat`):**

| Empresa | Líneas con saldo vencido | Coinciden con la regla | Arrastre | Dentro de la gracia, sin moratorio | Capturado en 0 pese a la regla | Otro importe | Condonado o parcial |
|---|---|---|---|---|---|---|---|
| APSARA | 330 | 120 | 1 | — | 157 | 52 | 5 arrastres parciales |
| ASHIR | 1,464 | 329 | 33 | 372 | 701 | 29 | 9 condonados y 43 arrastres parciales |

**Interpretación (no es una regla de Access):** en la práctica el operador capturó 0 o un importe distinto en muchos casos. Esto sugiere que el moratorio se aplicaba a criterio. **Pendiente** de confirmar con el cliente.

**En el sistema:**
- el moratorio registrado se suma al adeudo una sola vez;
- el moratorio calculado con la regla de `DetalleSaldosX` se muestra aparte y no se suma al adeudo;
- **no hay condonación automática**, y un moratorio capturado en 0 no se reinterpreta.

### 1.3 Rendimientos de inversión

| Empresa | Partidas | Regla verificada | Interpretación | Sin explicación |
|---|---|---|---|---|
| APSARA | 254 | 249: monto × tasa 234, `ActRendMen2A` 14, `ActRendMen2B` 1 | 0 | 5 |
| ASHIR | 304 | 289: monto × tasa 226, generación de partida 36, `ActRendMen2A` 23, `ActRendMen2B` 4 | 9 (prorrateos por días) | 6 |

### 1.4 IVA, gastos y residuos

- **IVA de APSARA:** 418 de 418 líneas son (PagoSaldo + PagoMorat) × 0.16. **Confirmado.**
- **IVA de ASHIR:** la base no tiene columnas de IVA.
- **Gastos:** ninguna partida de gastos generó moratorio en ninguna de las dos empresas. **Confirmado.**
- **Residuos menores a $0.50:** hay 3 en ASHIR. Se conservan sin ajuste; la decisión es del cliente.

### 1.5 Corrección aplicada al estado de cuenta

El concepto de interés ya no duplica el prefijo.
- Antes: «Interés INT MES 3».
- Ahora: «INT MES 3» se muestra tal cual.

---

## 2. Protección de créditos e inversiones nuevos

El generador de calendario del sistema aplica reglas de prorrateo que **no están confirmadas**: el mes 0, el cierre y el recálculo tras un abono. Para que un calendario no confirmado no se use como oficial:

1. **Al crear:** `addCredit` y `addInvestment` marcan `scheduleReview.status = "Pendiente de validar"` con la lista de reglas sin confirmar (`pendingCreditRules` y `pendingInvestmentRules`).
   - El servidor fija el estado **después** de los datos del cliente, así que el cliente no puede enviarlo como «Autorizado».
   - Se comprobó en Postgres local.
2. **En la ficha:** el crédito y la inversión muestran el aviso `ScheduleReviewNotice` con esas reglas.
3. **Autorización:** las acciones `authorizeCreditSchedule` y `authorizeInvestmentSchedule` requieren el permiso «autorizar» del módulo. Guardan quién autorizó, cuándo y sus notas.
4. **Documentos:** mientras el calendario está pendiente se pueden generar borradores, pero **no plantillas oficiales**.
5. **Reportes:** el estado de cuenta incluye una advertencia cuando el calendario está pendiente.
6. **Créditos migrados:** no se marcan; su calendario es el de Access.

---

## 3. Matriz exhaustiva de atributos

El archivo [`MATRIZ_EQUIVALENCIAS_ACCESS.csv`](MATRIZ_EQUIVALENCIAS_ACCESS.csv) sustituye a la versión anterior de 27 filas. Tiene **1,259 atributos**: todos los campos de todas las tablas de usuario de las dos bases.

Columnas de la matriz:
- empresa, tabla, atributo, tipo, longitud, precisión, nulable y valor por defecto;
- llave o relación;
- entidad de Postgres, campo web y ubicación en la interfaz;
- uso en reglas y número de consultas de Access que lo usan;
- registros con dato y registros de la tabla;
- clasificación, estado de migración y justificación.

| Estado de migración | Atributos |
|---|---|
| Migrado a una entidad del sistema | 788 |
| Solo en la copia fiel (`legacy_rows`, visible en Configuración › Migración) | 446 |
| No migrado: imágenes binarias (Photo, IDAnverso, IDReverso, Fotos) | 17 |
| No migrado por seguridad: Personal.Contraseña y Usuarios | 8 |

| Clasificación | Atributos |
|---|---|
| operativo | 785 |
| técnico (llaves, banderas `Trans*`, partidas contables `IdCuenta*`, hora, ruta) | 292 |
| obsoleto (sin datos y sin uso en consultas) | 170 |
| calculado (snapshots de saldo y moratorio en el cobro) | 12 |

**Ningún dato operativo se pierde.** Cada fila de Access, salvo `Usuarios`, se conserva íntegra en `legacy_rows` y se puede consultar desde el sistema.

Atributos operativos con datos que **solo** están en la copia fiel (103 en total):
- **Plantillas y planes de partidas:** `DetalleClientes`, `DetalleCreditos`, `DetalleInversores` y `DetalleInversiones`, que alimentan las macros `AnexarCuotas` y `AnexarCapital`. El sistema conserva el calendario resultante y no la plantilla.
- **Snapshots** en el pago de inversión: `DetallePagos.Importe`, `SaldoPend` y los factores.
- **`Inversores1`:** copia histórica de `Inversores` en ASHIR, sin uso en las consultas operativas.
- **Comisiones:** ver la sección 4.
- **Datos menores sin captura en la web:** sexo del inversionista, persona relacionada del inversionista (1 caso), `IDNumero` (1 caso) y facturas por partida de APSARA.

Ninguno interviene en los saldos.

**Cómo regenerar la matriz:** la genera un script a partir de la estructura de los MDB y del mapeo de `tools/migrate_access.py`. Solo contiene metadatos y conteos, no datos personales.

---

## 4. Comisiones

| Tabla | APSARA | ASHIR |
|---|---|---|
| Comisiones | 0 | 1 |
| ComPagada | 0 | 2 |
| DetalleCom | 0 | 1 |
| DetalleComB | 0 | 1 |
| DetalleComisiones | 0 | 4 ($20,000) |
| Promotores | 0 | 2 |
| Clientes con % de comisión | 2 | 13 |

**Conclusión:** el volumen es mínimo y no hay una regla de cálculo verificable. Los porcentajes de los clientes no producen los importes de `DetalleComisiones` con una fórmula única.

**Qué se hizo:**
- todas las tablas se conservan en `legacy_rows`;
- el % de comisión por cliente se migró;
- el % y la comisión por línea de cobro se conservan en el detalle de Access.

No se inventó ningún módulo de cálculo. Estado: **pendiente** (pregunta 4).

---

## 5. Cargos sueltos (`DetalleCobros` con `IdDocumento = 0`)

**APSARA: 4 cargos.**
- ANUALIDAD GPS 2026-2027, dos veces;
- COMISIÓN POR APERTURA 1 %;
- REVISIÓN ROLEX.

**ASHIR: 142 filas.**
- 93 no tienen cobro y 99 tienen concepto vacío con importe 0: son restos de captura.
- 49 son cargos emitidos: GPS, PAGO DE SEGURO, ARREGLO DE CAMIONETA, GASTOS CDMX, UBER, COMISIÓN DEL VENDEDOR, etc.

**Corrección: revisión con trazabilidad.**
- Nueva acción `reviewCollectionExtra`, con permiso Cobranza·editar.
- Reclasifica el concepto (gasto recuperable, comisión, seguro, GPS, otro) **sin cambiar el importe**.
- Guarda quién revisó, cuándo, la nota y la clasificación anterior.
- Pantalla: Configuración › Migración › «Cargos sueltos por revisar» (`ExtrasReview`).

---

## 6. Garantías

**APSARA:** 8 garantías (inmueble 4, vehículo 3, otro 1). Ninguna menciona póliza.

**ASHIR:** 95 garantías y 60 renglones de detalle. Menciones en el texto libre:
- POLIZA 4, SEGURO 4, GPS 1;
- SERIE 41, PLACAS 33, MOTOR 35.

**Qué se migró:**
- los datos vehiculares de `Clientes` (Tipo1-4, Marca, Modelo, Año, Serie, Motor, Placas, Factura, Valor), a garantías vehiculares;
- el detalle de `DetalleGarantias`, a notas.

**Qué no hay en Access:** campos dedicados a la vigencia del seguro o del GPS. Esos datos se capturan en el sistema, con alertas Vigente / Por vencer / Vencido / Sin fecha.

---

## 7. Gastos: la cancelación ya no crea entradas ficticias

**Problema encontrado:** cancelar un gasto pagado registraba una entrada en caja o un movimiento contrario en bancos. Eso es un ingreso que nunca ocurrió.

**Corrección:** se separaron tres operaciones distintas.

| Operación | Acción | Efecto en tesorería | Permiso |
|---|---|---|---|
| Cancelar el derecho de cobro al cliente | `cancelExpense` | **Ninguno.** El gasto sale del adeudo y la salida de dinero sigue siendo real. | Gastos·cancelar |
| Corregir un registro de tesorería erróneo | `correctExpenseOutflow(id, motivo)` | Libro de bancos: la salida pasa a Cancelado (se rechaza si ya está conciliada). Caja: asiento de «Ajuste: Corrección de registro erróneo». Solo una vez. | Tesorería·autorizar |
| Registrar una devolución real del proveedor | Depósito manual en Tesorería | Entrada real en el libro de bancos o en caja. El botón dedicado (`registerExpenseRefund`) se retiró de la interfaz porque no tiene respaldo en Access ni en la reunión (ver `TRAZABILIDAD_REQUERIMIENTOS.md`). | Tesorería·registrar |

**Pantalla:** el panel de gastos tiene botones para cancelar y para corregir, y el diálogo de cancelación explica que no mueve tesorería.

**Pruebas:**
- `test/finance.test.ts`: «cancelación sin entrada» y «corrección contra devolución»;
- Postgres local: cancelar no crea movimientos.

---

## 8. Reportes

### 8.1 Inspección de PDF y XLSX

Se generaron los PDF y XLSX de todos los reportes con datos anónimos. Los PDF se convirtieron a imagen y se revisaron uno por uno.

**Problemas encontrados y corregidos:**
- Los importes grandes se partían en dos líneas. Ahora el ancho de cada columna se calcula con su texto más largo (`columnWidths`).
- Los totales quedaban alineados a la izquierda. Ahora los números van a la derecha en el encabezado, el cuerpo y el pie.
- Algunas filas se cortaban entre páginas. Ahora se usa `rowPageBreak: "avoid"`.
- El concepto de interés aparecía duplicado en el estado de cuenta (sección 1.5).

**XLSX:**
- importes y fechas son celdas tipadas;
- encabezados fijos y autofiltro;
- prefijo de texto contra la inyección de fórmulas.

### 8.2 Nuevos filtros y reportes por persona (solicitud del cliente)

**Filtros nuevos al generar un reporte**, según el reporte:
- empresa;
- cliente;
- inversionista;
- persona (cliente o inversionista, en la agenda de vencimientos);
- tipo de crédito;
- modalidad;
- forma de pago;
- frecuencia de rendimiento.

Cómo funcionan:
- las listas solo muestran personas con operaciones;
- las listas largas tienen un buscador que ignora los acentos;
- el encabezado del reporte indica los filtros aplicados.

**Reportes nuevos:**
- **Créditos › «Resumen por cliente»:** todos los créditos de una persona, con sus saldos, cobros y garantías.
- **Inversiones › «Estado de cuenta por inversionista»:** todas las inversiones de una persona y sus movimientos del periodo. Se puede filtrar por inversión, estatus, frecuencia y forma de pago.
- Desde la ficha del inversionista y el historial del cliente, los mismos reportes, con selector de inversión o crédito.

Detalle en [`GUIA_REPORTES.md`](GUIA_REPORTES.md) y [`COMPATIBILIDAD_REPORTES.md`](COMPATIBILIDAD_REPORTES.md).

---

## 9. Conciliación bancaria

**Problemas encontrados y corregidos:**
- `confirmMatch` rechaza ahora:
  - los movimientos de un periodo cerrado;
  - los que ya están conciliados;
  - los que tienen dirección contraria (un cargo bancario contra un depósito del sistema, o al revés).
- Deshacer una conciliación (`unmatchLine`) exige un motivo y se rechaza en periodos cerrados. La pantalla pide el motivo.
- `classifyLine` se rechaza en periodos cerrados.
- `closeReconciliation` rechaza periodos inválidos o que se traslapan con un cierre anterior.

**Desembolsos:**
- se eliminó la cuenta «Operativa» que el sistema suponía;
- un desembolso por transferencia ahora pide la «Cuenta de desembolso», y el servidor valida que pertenece a la empresa.

**Doble registro:** los cobros y movimientos de inversión migrados no tienen cuenta; solo el libro `Movimientos` de Access la tiene. Por eso conciliar una cuenta con historial no cuenta dos veces. **Confirmado.**

**Movimientos de Access:**
- APSARA tiene 97 movimientos, reflejo de los cobros.
- ASHIR tiene 536; 94 no tienen origen en un cobro. Son gastos de operación: limpieza, agua, estacionamiento, pago de comisiones, retenciones de GPS o seguro.

---

## 10. PostgreSQL en un entorno local aislado

Las pruebas se hicieron en un Postgres local **embebido y temporal**, en el puerto 54329, con datos sintéticos. **No se usó la base de Render.**

| Verificación | Resultado |
|---|---|
| Esquema anterior (001, commit dc39a49) con datos sintéticos y después la migración 002 | Sin pérdida de registros en las 22 tablas |
| `migrate()` repetido | Idempotente; los permisos nuevos se fusionan con los existentes |
| `import:merge` en modo de simulación sobre los mismos datos | 0 registros nuevos en las tablas existentes (solo el libro de bancos, que no existía en 001); nada se escribió |
| Carga del estado desde Postgres | Correcta |
| Aislamiento de lectura por empresa | Correcto |
| Rol Consulta, otra empresa, referencia ajena, vista consolidada, Tesorería·autorizar | 403 / 409, según corresponda |
| Cancelación de gasto | Sin entrada en la base |
| 8 cobros simultáneos sobre la misma cuota | **Antes: los 8 se aplicaban (sobrepago).** Corregido: se aplica 1 |
| Folios con concurrencia | Sin duplicados |
| Crédito nuevo enviado como «Autorizado» | Queda «Pendiente de validar» |
| `file_blobs` | La restricción CHECK se cumple |
| Bitácora | Sin contraseñas; los rechazos 403 quedan registrados |
| HTTP: inicio de sesión, 401 sin sesión, CSRF | Correcto |
| HTTP: copia de Access para un rol sin Migración | 403 (antes cualquier usuario autenticado podía leerla) |
| HTTP: carga de PDF, formato no permitido (415), descarga sin permiso (403), `nosniff` | Correcto |

**Fallas reales encontradas y corregidas:**
1. **Sobrepago por concurrencia.** `registerCollection` validaba cada línea por separado. Ahora suma lo aplicado a cada cuota y rechaza el cobro si excede el saldo. También rechaza los cobros en cero.
2. **Rechazos sin auditar.** Los 403 de `runAction` ahora se registran como «Operación denegada».
3. **Copia de Access sin control de permisos.** `/legacy/*` ahora exige Migración·consultar.

---

## 11. Seguridad multiempresa y de estados

**Lo que funciona:**
- Cada acción valida empresa, módulo y permiso en el servidor.
- Se rechazan las referencias a registros de otra empresa (`foreignRef`) y las escrituras desde la vista consolidada.
- Las acciones se ejecutan en serie dentro de una transacción con candado (`pg_advisory_xact_lock`).
- Los estados no permiten transiciones inválidas: un cobro cancelado no se vuelve a cancelar; un gasto con recuperaciones no se cancela; una corrección no se repite; un periodo cerrado no se modifica.

**Riesgo pendiente:** `/state` filtra por empresa pero **no por permiso de lectura de módulo**. La interfaz oculta los módulos sin permiso, pero los datos llegan al navegador.
- Afecta a roles con acceso parcial, por ejemplo Inversiones sin Créditos.
- Se recomienda filtrar el estado por módulo antes de dar acceso a usuarios externos.

---

## 12. Revisión de los cambios de la reunión

| Cambio solicitado | Dónde está | Estado |
|---|---|---|
| Gastos y gestiones por crédito, con recuperación y comprobantes | `features/expenses`, acciones `registerExpense`, `cancelExpense` y recuperación con `registerCollection` | Implementado; cancelación corregida (sección 7) |
| Estado de cuenta con cargos, abonos y saldo, filtrable por periodo | `finance.ts` (`statementOf`), reporte `estado-cuenta` | Implementado; concepto corregido |
| Conciliación bancaria con CSV, sugerencias y cierres | `tesoreria/conciliacion` | Implementado; controles reforzados (sección 9) |
| Reportes PDF y XLSX con logotipo | `features/reports` | Implementado; formato corregido y filtros ampliados (sección 8) |
| Documentos con plantillas borrador y oficiales | `generateDocument` | Implementado; las oficiales se bloquean con calendario pendiente |
| Seguro y GPS de garantías con vigencias | `garantias` | Implementado (captura manual) |
| Inversionistas con tasas individuales | `inversiones` | Implementado (prueba «tasas individuales») |
| APSARA y ASHIR en un solo sistema, con vista consolidada de solo lectura | Selector de empresa, `consolidatedAccess` | Implementado; las empresas no se separaron |

---

## 13. Preguntas para el cliente

1. **Recálculo de intereses tras abonos a capital y renovaciones.** ¿Qué regla debe usar el sistema para los créditos nuevos? Afecta a las 340 partidas sin explicación de ASHIR y a las 114 de APSARA.
2. **Prorrateo del mes 0 y de cierre.** ¿Se calcula por días naturales o con meses de 30 días? ¿La regla de cierre es la misma en las dos empresas?
3. **Moratorio.** La consulta `DetalleSaldosX` de Access define la regla: saldo de INT MES × IntMoratorio, después del vencimiento + 10 días, con saldo ≥ $0.50, o el moratorio arrastrado (`SaldoMorat`). Pero en la práctica muchas veces se capturó en 0. ¿Se cobra siempre o a criterio? ¿Un moratorio capturado en 0 debe registrarse como condonación?
4. **Comisiones.** ¿Cómo se calculan las comisiones de promotores y vendedores? ¿Deben gestionarse en el sistema?
5. **Prelación de pagos.** ¿En qué orden se aplica un pago parcial entre capital, interés, moratorio, gastos e IVA?
6. **Cargos sueltos.** ¿Cómo clasificar los 49 cargos emitidos de ASHIR (GPS, seguros, reparaciones, viáticos, comisión del vendedor)?
7. **Residuos menores a $0.50** (3 en ASHIR). Las consultas de Access (`DetalleSaldosX`) no los consideran saldo pendiente, y el sistema ya aplica ese umbral en el pago pendiente, la liquidación y el aforo. ¿Se aplica también en el estatus de cada partida?
8. **IVA de ASHIR.** ¿ASHIR causa IVA sobre los intereses? La base de Access no tiene columnas de IVA.
9. **Calendarios nuevos.** ¿Quién autoriza un calendario antes de emitir documentos oficiales?
10. **Fecha de corte.** ¿Cuándo se entrega el Access actualizado para la carga incremental (`import:merge`)?

---

## 14. Revisión de alcance y fidelidad a las fuentes

Se revisó cada funcionalidad, atributo y regla contra las tres fuentes autorizadas: `APSARA.mdb`, `ASHIR.mdb` y la reunión. El resultado completo está en [`TRAZABILIDAD_REQUERIMIENTOS.md`](TRAZABILIDAD_REQUERIMIENTOS.md).

**Retirado de la interfaz** (sin borrar datos):
- el menú y la página «Mejoras futuras»;
- el reporte con índice de morosidad;
- el botón de reembolso de gastos;
- la «fecha de registro de valor» de la garantía.

**Sustituido por la consulta de Access que lo define:**
- «Importe requerido» y «Liquidación ilustrativa» → `ConCliente.PagoPend` y `ConCliente.PagoLiquid`;
- el aforo «ilustrativo» → `ConCliente1.Aforo`.

**Segunda revisión**
- Se conservan el panel ejecutivo (mostrado en la reunión), los filtros por cliente e inversionista, el resumen de inversiones y la cobranza mensual. La cobranza mensual se limitó a conceptos de `DetalleCobros` y ahora muestra el IVA.
- Se retira el comparativo entre empresas.
- Las fechas fijas se cambiaron por fechas relativas a hoy.
- Se eliminó la suposición de la cuenta «Concentradora».
- La sección 1 separa las reglas verificadas de las interpretaciones de los registros.

## Verificación

- **API:** `npm test` (19 de 19 pruebas) y `tsc` sin errores.
- **Web:** `tsc`, eslint y `next build`.
- **Postgres local:** 21 de 21 verificaciones de estado y persistencia, y 11 de 11 verificaciones HTTP.
- **Antes del commit:** se revisó que no se incluyeran MDB, JSON con datos, `.env`, credenciales ni scripts temporales.
