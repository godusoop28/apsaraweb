# Reglas financieras identificadas en Access

Los porcentajes indican cuántos registros reales reproduce cada fórmula. El detalle está en `VALIDACION_FINANCIERA.md`. **Una regla con menos del 100 % no se considera validada.**

| # | Regla | Fórmula | Evidencia | Estado | Aplicación en el sistema |
|---|---|---|---|---|---|
| R1 | Interés ordinario mensual | Monto × TasaInteres | 48.8 % APSARA, 67.8 % ASHIR | Parcial | Historial: importe de Access. Créditos nuevos: generador del sistema |
| R2 | Interés del mes 0 | Monto × Tasa / 30 × (30 − día de otorgamiento); vence a fin de mes | 4 de 13 casos; las 13 vencen a fin de mes | Parcial | Pendiente de confirmar |
| R3 | Interés de cierre | Monto × Tasa / 30 × día de otorgamiento | 50 % APSARA, 0 % ASHIR | Parcial / distinta en ASHIR | Pendiente |
| R4 | Recálculo tras abono a capital | ActualizarIntereses / ProrrateoIntereses | Explica las diferencias de R1 | No documentada | No se recalcula el historial |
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
