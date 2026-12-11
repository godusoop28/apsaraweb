# Validación financiera

> **Las reglas financieras de Access NO están validadas por completo.** La comparación contra los registros reales muestra coincidencias parciales, que se explican por recálculos y prorrateos que aún deben confirmarse con la empresa. Hasta entonces el sistema conserva los importes migrados de Access y **no recalcula** el historial.

## Método

- **Script:** `apsaraapi/tools/validar_reglas_access.ps1`.
  - Abre los MDB **en modo de solo lectura** (los archivos originales no se modifican).
  - Recalcula cada regla sobre todos los registros y produce solo conteos agregados, sin datos personales.
- **Base de comparación:** copias de APSARA.mdb y ASHIR.mdb. Su SHA-256 coincide con el de los archivos entregados.
- **Aritmética:** se hace en centavos enteros. La moneda de Access (Currency) se convierte con redondeo a centavos y nunca con punto flotante acumulado.

## Resultados contra Access

| Regla | Fórmula supuesta (fuente en Access) | APSARA | ASHIR | Lectura |
|---|---|---|---|---|
| Interés ordinario | INT MES n = Monto × TasaInteres (`AnexarIntMesN`) | 457 de 937 (48.8 %) | 3062 de 4518 (67.8 %) | Las diferencias provienen de cuotas recalculadas tras abonos a capital (`ActualizarIntereses` / `ProrrateoIntereses`). |
| Interés del mes 0 | Monto × Tasa / 30 × (30 − día de otorgamiento), vence a fin de mes (`AnexarIntMes0`) | 4 de 13 (30.8 %); las 13 vencen a fin de mes | Sin casos | El prorrateo exacto no está confirmado. |
| Interés de cierre | Monto × Tasa / 30 × día de otorgamiento (`AnexarIntMesF`) | 9 de 18 (50 %) | 0 de 118 | ASHIR usa otra regla de cierre: pendiente. |
| Moratorio | SaldoVenc × IntMoratorio, si el cobro supera el vencimiento + 10 días | 70 de 155 (45.2 %) | 217 de 291 (74.6 %) | No validado: el sistema muestra el moratorio **estimado aparte** y no lo suma al adeudo. |
| IVA | (PagoSaldo + PagoMorat) × 0.16 | 418 de 418 (100 %) | No tiene columnas de IVA | Validado en APSARA. |
| Gastos sin interés | Las partidas de gastos no generan moratorio | 5 partidas ($33,072.42), 0 con moratorio | 57 partidas ($277,557.61), 0 con moratorio | Validado. |
| Cargos sueltos | `DetalleCobros` con `IdDocumento = 0` | 4 ($8,151.72) | 43 ($204,417.55) | Migran como conceptos del cobro y se marcan para revisión. |
| Rendimientos | REND = Monto × TasaRend (× 2 si es bimestral) | 234 de 254 (92.1 %) | 207 de 266 (77.8 %) | Las diferencias corresponden a capital modificado y periodos irregulares. |
| Residuos de pago | Saldos menores a $0.50 después del último pago | 0 | 3 | Se conservan tal cual; no se ajustan. |

## Decisiones derivadas

1. **Historial:** los importes de cuotas, pagos, moratorios e IVA migrados de Access son la fuente de verdad. No se recalculan.
2. **Créditos nuevos:** usan el generador de calendario del sistema. Sus reglas de prorrateo están en `PENDIENTES_CLIENTE.md`.
3. **Moratorio:** el registrado en Access o capturado se suma al adeudo una sola vez. El estimado se informa por separado y nunca se suma.
4. **Gastos:** no generan interés ni moratorio, no se capitalizan y se suman al adeudo.

## Matriz de 14 casos

| # | Caso | Resultado esperado | Cómo se verifica | Estado |
|---|---|---|---|---|
| 1 | Estado de cuenta con varios movimientos en la misma fecha | Orden estable: cargo antes que pago; saldos ascendentes | prueba «orden cronológico estable» | Aprobado |
| 2 | Filtro por periodo | Conserva el saldo inicial y los totales del periodo | prueba «el filtro conserva el saldo inicial» | Aprobado |
| 3 | Cobro cancelado | No reduce saldos | prueba «un cobro cancelado no reduce saldos» | Aprobado |
| 4 | Gasto parcialmente recuperado | Estatus derivado y saldo correcto, sin interés | prueba «gastos: no generan interés…» | Aprobado |
| 5 | Gasto pagado por transferencia | Una sola salida, en el libro de bancos | prueba «salida por transferencia una sola vez» | Aprobado |
| 6 | Recuperación mayor al saldo | Rechazada por el servidor | prueba «no se recupera más del saldo» | Aprobado |
| 7 | Cancelación de gasto | Se conserva el registro y sale del adeudo; se rechaza si tiene recuperaciones | prueba «la cancelación conserva el registro» | Aprobado |
| 8 | Operación desde el consolidado o sobre otra empresa | Rechazada | prueba «aislamiento» | Aprobado |
| 9 | CSV bancario con duplicados y montos iguales | Duplicados omitidos; ninguna sugerencia si es ambiguo | prueba «conciliación» | Aprobado |
| 10 | Exportación con celdas `=`, `+`, `-` o `@` | Prefijo de texto, sin fórmula | prueba «inyección de fórmulas» | Aprobado |
| 11 | Plantilla borrador con datos faltantes | Documento de prueba con «[campo: sin dato]»; una plantilla oficial bloquea la generación | prueba «plantillas» | Aprobado |
| 12 | Vigencia de seguro y GPS | Vigente / Por vencer / Vencido / Sin fecha según umbrales | prueba «garantías» | Aprobado |
| 13 | Moratorio registrado más moratorio estimado | El registrado se suma una sola vez y el estimado queda fuera del total | prueba «moratorios» | Aprobado |
| 14 | Inversionista con varias tasas | Cada inversión conserva su tasa individual | prueba «tasas individuales» | Aprobado |

Para ejecutarlas: `cd apsaraapi && npm test`. Los datos de prueba son ficticios y anónimos.

## Lo que esta validación NO cubre

- La comparación saldo por saldo de cada crédito contra los reportes impresos de Access.
- Las reglas de prorrateo tras un abono a capital.
- La regla de cierre de ASHIR.
- La aplicación de un pago entre conceptos (prelación). El sistema usa la prelación capturada en cada cobro; la regla general debe confirmarse.

## Auditoría final (diciembre de 2026)

La auditoría final amplió la validación: probó cada partida contra todas las reglas candidatas de Access, sin forzar fórmulas.

| Regla | APSARA | ASHIR |
|---|---|---|
| Interés ordinario | 848 de 1,065 con regla verificada, 103 por interpretación, 114 sin explicar | 4,241 de 5,011 con regla verificada, 430 por interpretación, 340 sin explicar |
| Moratorio | 120 de 330 coinciden con la regla; 157 capturadas en 0 | 329 de 1,464 coinciden; 701 en 0; 372 dentro de la gracia |
| Rendimientos | 249 de 254 con regla verificada, 5 sin explicar | 289 de 304 con regla verificada, 9 por interpretación, 6 sin explicar |

- **Interés:** las partidas sin explicación se concentran en créditos con renovaciones o con abonos a capital.
- **Moratorio:** se aplicaba de forma discrecional.

Detalle en [`AUDITORIA_FINAL_APSARA_ASHIR.md`](AUDITORIA_FINAL_APSARA_ASHIR.md).

Pruebas nuevas:
- la cancelación de un gasto no crea una entrada;
- corrección de registro contra devolución real;
- dirección, periodo cerrado y traslape en la conciliación;
- calendario pendiente de validar y su autorización;
- revisión de cargos sueltos.

## Validación de la reunión del 11/12/2026

Pruebas automáticas en `apsaraapi/test/reunion.test.ts` (datos ficticios; `npm test`). Todas pasan.

| Caso | Esperado | Resultado |
|---|---|---|
| Inversión mensual $100,000 al 2 % por 6 meses | $2,000 × 6 = $12,000; capital $100,000 | ✔ |
| Pago semestral | Generado sin vencer; $12,000 exigibles el día de pago | ✔ |
| Incremento de $500,000 tras el primer mes | $2,000 y luego $12,000 | ✔ |
| Retiro de $50,000 sobre $600,000 | $11,000 | ✔ |
| Reinversión de $12,000 | Capital $112,000, siguiente $2,240, sin caja ni banco | ✔ |
| Tasa 2 %, 2 %, 1.8 % | $5,800 | ✔ |
| Bimestral con incremento en el segundo mes | $14,000 (no $24,000) | ✔ |
| Cambio de frecuencia y de plazo | Meses anteriores intactos, sin duplicar ni perder importes | ✔ |
| Pago agrupado y pago parcial | Aplicación por mes; un parcial no liquida | ✔ |
| Retiro mayor al capital; reinversión duplicada | Rechazado; no duplica | ✔ |
| Homónimos, varias inversiones, misma clave en dos empresas, `I0025` | Separados y conservados | ✔ |
| Crédito sin abono | $3,000 | ✔ |
| Abono de $20,000 a los 12 días | $2,640 (ahorro $360) | ✔ |
| Tres tramos de 10 días con abonos de $10,000 y $20,000 | $2,600; capital $70,000 | ✔ |
| Cobro sólo a interés o a gastos; cobro revertido | No reduce capital; la reversión restituye | ✔ |
| Mismo día, febrero, bisiesto y meses de 31 días | Orden estable; 30 días financieros | ✔ |
| Precisión (tasas decimales, medio centavo, tramos) | Un solo redondeo por partida | ✔ |
| Importes históricos de Access | Sin cambios | ✔ |
| Documentos, aislamiento por empresa, consistencia agenda/calendario, doble envío, sincronización del dominio | Correctos | ✔ |

**Sin validar contra datos reales:** no hay PostgreSQL local en este equipo, así que la persistencia (incrementos, retiros, reinversiones, cambios de condiciones y ajustes de interés) se probó con el mismo motor de acciones que ejecuta la API, pero no contra la base. `validar_reglas_access.ps1` no se volvió a ejecutar.
