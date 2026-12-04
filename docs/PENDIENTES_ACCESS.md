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
