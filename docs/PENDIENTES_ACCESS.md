# Pendientes relacionados con Access

1. **Reglas de prorrateo** (R2, R3, R4): fórmulas exactas del interés del mes 0, del cierre y del recálculo tras abonos a capital.
2. **Regla de cierre de ASHIR**: 0 de 118 casos coinciden con la regla de APSARA.
3. **Moratorio** (R5): confirmar la base (saldo vencido o partida), los días de gracia (10) y si se calcula día por día.
4. **Prelación de pagos**: orden de aplicación entre capital, interés, moratorio, gastos e IVA cuando el pago es parcial.
5. **Cargos sueltos** (`IdDocumento = 0`): 4 en APSARA y 43 en ASHIR. Revisar los marcados con `legacyReview`.
6. **Comisiones** (tablas Comisiones, ComPagada, DetalleCom*): volumen mínimo y reglas no documentadas; no se implementaron.
7. **Residuos menores a $0.50** en ASHIR (3 casos): decidir si se condonan o se cobran.
8. **Libro Movimientos y movimientos de inversión con cuenta**: confirmar que no hay doble registro al conciliar cuentas con historial de Access.
9. **Access actualizado** a la fecha de arranque, para la carga incremental (`import:merge`).
10. **Comparación de totales** contra reportes impresos y contra el Excel de la contadora.

## Actualización de la auditoría final (diciembre de 2026)

- **Punto 5 (cargos sueltos):** ASHIR tiene 142 filas. 49 son cargos emitidos; el resto son restos de captura en 0. La revisión se hace en Configuración › Migración y conserva la trazabilidad.
- **Punto 6 (comisiones):** las tablas se conservan íntegras en la copia fiel. La regla sigue pendiente.
- **Punto 8 (doble registro):** confirmado que no hay. Los cobros migrados no tienen cuenta.
- **Matriz de atributos:** [`MATRIZ_EQUIVALENCIAS_ACCESS.csv`](MATRIZ_EQUIVALENCIAS_ACCESS.csv) cubre los 1,259 campos.

Las preguntas abiertas para el cliente están en [`AUDITORIA_FINAL_APSARA_ASHIR.md`](AUDITORIA_FINAL_APSARA_ASHIR.md), sección 13.

## Actualización del 11/12/2026

- **Punto 1 (prorrateo):** recuperado de las consultas guardadas. `ActIntMen1A` y `ProrrateoIntereses` dan el recálculo tras un abono. `AnexarIntMes0` y `AnexarIntMesF` dan el mes 0 y el cierre. Ver `REGLAS_FINANCIERAS_ACCESS.md`. Siguen pendientes:
  - Las **macros** (IntMensual, Partidas…) y el **código VBA** (`ProIntereses`) no se pudieron exportar sin abrir Access. Por eso no se confirmó cuándo se dispara cada consulta ni cómo se reparte el capital en pagos fijos después del primer periodo.
  - Access sólo considera el último abono del mes (`Last()`, `DLookUp`). Con dos abonos en el mismo mes cobraba de más; el sistema calcula un tramo por abono.
- **Identidades:** en APSARA dos inversionistas distintos comparten `IdEntidad` (mismos apellidos). La migración los fusionaba. En ASHIR dos clientes comparten `IdEntidad` con el mismo nombre escrito de dos formas: esos sí se fusionan.
- **Signo del capital de inversión:** según `ConSaldoCapital2`, un `PagoSaldo` negativo en una partida CAPITAL es un aumento. Casos: APSARA 2 negativos y 10 positivos; ASHIR 12 negativos, 28 positivos y 1 nulo (este queda para revisión).
- **Inversiones al vencimiento:** Access genera partidas REND mensuales aunque el pago sea al vencimiento. Por eso el sistema anterior las mostraba vencidas antes de tiempo. Ahora la fecha exigible es la de vencimiento.
- **PagoRend desconocido:** ASHIR tiene 1 inversión con `ACTIVO`. Queda «Por confirmar».
