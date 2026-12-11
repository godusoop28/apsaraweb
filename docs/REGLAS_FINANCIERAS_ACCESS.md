# Reglas financieras identificadas en Access

Los porcentajes indican cuántos registros reales reproduce cada fórmula. El detalle está en `VALIDACION_FINANCIERA.md`. **Una regla con menos del 100 % no se considera validada.**

| # | Regla | Fórmula | Evidencia | Estado | Aplicación en el sistema |
|---|---|---|---|---|---|
| R1 | Interés ordinario mensual | Monto × TasaInteres | 48.8 % APSARA, 67.8 % ASHIR | Parcial | Historial: importe de Access. Créditos nuevos: generador del sistema |
| R2 | Interés del mes 0 | Monto × Tasa / 30 × (30 − día de otorgamiento); vence a fin de mes | 4 de 13 casos; las 13 vencen a fin de mes | Parcial | Pendiente de confirmar |
| R3 | Interés de cierre | Monto × Tasa / 30 × día de otorgamiento | 50 % APSARA, 0 % ASHIR | Parcial / distinta en ASHIR | Pendiente |
| R4 | Recálculo tras abono a capital | ActIntMen1A / ProrrateoIntereses (ver abajo) | Explica las diferencias de R1 | Recuperada de las consultas | Cobros nuevos: tramos de 30 días. El historial migrado no se recalcula |
| R5 | Moratorio | SaldoVencido × IntMoratorio, si el pago es posterior al vencimiento + 10 días | 45.2 % / 74.6 % | Parcial | Registrado: se suma al adeudo una sola vez. Estimado: se informa aparte |
| R6 | IVA | (PagoSaldo + PagoMorat) × 16 % | 418 de 418 en APSARA | **Validada** (APSARA) | Se conserva por aplicación |
| R7 | Gastos | Sin interés ni moratorio | 62 partidas en total, 0 con moratorio | **Validada** | Gastos sin interés ni moratorio y no capitalizables |
| R8 | Cargos sueltos | Cobro con IdDocumento = 0 | 47 cargos | Identificada | Conceptos del cobro, revisables |
| R9 | Rendimiento | Monto × TasaRend (× 2 si es bimestral) | 92.1 % / 77.8 % | Parcial | Calendario migrado de Access |
| R10 | Capital de inversión | Se devuelve al vencimiento; los retiros lo reducen | Pagos / DetallePagos | Identificada | Capital y rendimientos se calculan por separado |
| R11 | Libro de tesorería | Cada depósito o retiro con cuenta, referencia y estatus | Movimientos | Identificada | `ledgerMovements`; no se suma al libro global porque replica cobros |

## Conversión de datos

- **Currency:** se convierte a centavos enteros. Ningún cálculo usa punto flotante acumulado.
- **Valores nulos:** un nulo no equivale a cero. Los campos sin dato se muestran como «pendiente de captura».
- **Fechas:** se guardan sin hora ni zona horaria, para que no se recorran un día.
- **Claves y folios:** se tratan como texto y conservan sus ceros a la izquierda.

## Estado tras la auditoría final (diciembre de 2026)

**Confirmadas contra los datos**
- IVA de APSARA = (PagoSaldo + PagoMorat) × 0.16.
- Los gastos no generan moratorio.
- Rendimiento = monto × tasa × M.

**Explican la mayoría del interés ordinario:** monto × tasa, la generación de partidas y el recálculo 1A/1B.

**Pendientes**
- El recálculo secuencial tras abonos a capital y renovaciones depende del orden físico de captura (`Last()`).
- La regla del moratorio: en la práctica se aplicaba a criterio del operador.

**Créditos e inversiones nuevos:** su calendario queda «Pendiente de validar» hasta que alguien con permiso de autorizar lo apruebe.

Ver [`AUDITORIA_FINAL_APSARA_ASHIR.md`](AUDITORIA_FINAL_APSARA_ASHIR.md).

## Reglas recuperadas de las consultas de Access (11/12/2026)

Lectura en modo de solo lectura de las consultas guardadas de `APSARA.mdb` y `ASHIR.mdb`. No se modificó ningún archivo original. Las macros y el código VBA no se pudieron exportar sin abrir Access, así que no se recuperaron.

| Regla | Consulta de Access | Fórmula | Aplicación en el sistema |
|---|---|---|---|
| Intereses normales | `AnexarCapital` + `AnexarIntMesN1` | CAPITAL = Monto a Fecha + Plazo; INT MES = Monto × Tasa por Plazo meses | `buildSchedule` (capital_total) |
| Saldos insolutos | `AnexarCapital1B` + `AnexarIntMesN1` | CAPITAL = Monto / Plazo cada mes; INT MES = Monto × Tasa, y luego se recalcula con cada pago a capital | `buildSchedule` + `recalcCreditInterest` |
| Pagos fijos | `AnexarCapital1C` / `AnexarIntMesNC` | NumPagos = Round(−Log(1 − Monto×Tasa/PagoFijo) / Log(1+Tasa)); primer capital = PagoFijo − Monto×Tasa | `accessFixedPaymentTerm`. El resto del reparto está en VBA no recuperado: el sistema usa interés = saldo × tasa y capital = pago − interés (pendiente de validar) |
| Mes 0 y cierre (APSARA) | `AnexarIntMes0` / `AnexarIntMesF` | Monto × Tasa / 30 × (30 − día) y Monto × Tasa / 30 × día; vence a fin de mes | Pendiente de confirmar (los créditos nuevos usan periodos completos) |
| Prorrateo por abono | `ActIntMen1A` (`1B` para aumentos), `ProrrateoIntereses` | Saldo × Tasa + PagoUltimo × Tasa / 30 × días desde (Vencimiento − 1 mes) hasta el abono, sólo en INT MES sin pagos y no vencidas | `periodInterest` / `recalcCreditInterest`, generalizado a varios abonos. Access sólo tomaba el último abono (`Last()`) |
| Saldo de crédito | `SaldoCliente` | Monto − Σ PagoSaldo de CAPITAL con estatus EMITIDO | `capitalEvents` (sólo cobros emitidos) |
| Rendimiento | `AnexarIntMesN2` / `N2B` | Monto × TasaRend (× 2 en REND BIM) | `monthlyInterestCents` (interés simple mensual) |
| Capital de inversión | `ConSaldoCapital2` | Monto − Σ PagoSaldo de CAPITAL; los negativos son **aumentos** y los positivos **disminuciones** | Importador y `correcciones-reunion.ts`: negativo → «Aportación» |
| Prorrateo de inversiones | `ActRendMen2A` / `2B` | Prorrateo por días tras un cambio de capital (2A usa /30 aun en BIM: inconsistente) | **No se aplica**: el cambio rige desde el mes siguiente. Pendiente de confirmar |
| Frecuencias | Tabla `Frecuencias` | MEN 1, BIM 2, TRIM 3, QTM 4, SEM 6, ANUAL 12, UNICA 0 | Mapeo del importador; un valor desconocido queda «Por confirmar» |

**Redondeo en Access:** los importes son Currency (4 decimales) y Jet redondea con redondeo bancario (`CCur(0.00025) = 0.0002`). Las tasas se guardan en precisión simple (`0.035 → 0.0350000001490116`). 875 importes de APSARA y 3,011 de ASHIR tienen más de dos decimales. El sistema usa centavos enteros, tasa exacta y redondeo «mitad hacia arriba». Puede haber una diferencia de 1 centavo por partida en casos de medio centavo exacto: pendiente de confirmar si se debe imitar el redondeo de Access.
