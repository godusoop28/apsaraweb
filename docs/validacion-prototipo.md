# Validación técnica del prototipo

Fecha de la verificación: 30/11/2026.

## Comprobaciones automáticas ejecutadas
| Comando | Resultado |
|---|---|
| `npm run lint` | Sin errores ni advertencias |
| `npx tsc --noEmit` | Sin errores |
| `npm run build` | Exitoso: 35 páginas generadas (rutas estáticas y dinámicas) |
| `npm run verify` (`scripts/verify-demo.ts`) | 100 verificaciones correctas, 0 fallidas |

## Qué cubre `npm run verify`
- **Aislamiento empresarial:** toda entidad tiene `companyId`; `scopeState` no deja pasar registros de otra empresa; créditos, cobros y cuentas referencian sólo registros de su empresa.
- **Identificadores heredados duplicados:** existen `legacyId` repetidos entre APSARA y ASHIR y apuntan a registros distintos.
- **Folios por empresa:** prefijos `AP-`/`AS-` en folios y claves.
- **Casos de demostración:** vigente, vencido, liquidado, parcial, varias garantías, renovado, inversión vigente/vencida/con retiro, rendimientos pendientes, cobro efectivo/transferencia, corte, documento pendiente, expediente completo.
- **Correcciones de cálculo:** intereses pagados sin GPS; una partida con moratorio pendiente no es "Pagada"; el desglose de un cobro suma su total.
- **Movimientos sin duplicados** en el libro financiero.
- **Distribución de pagos y consistencia de caja:** un cobro en efectivo reduce el saldo de la partida, aumenta la caja de su empresa, aparece en el libro y en bitácora; la reversa restituye saldo y caja sin borrar historial.
- **Consolidado de sólo lectura** y rechazo registrado en bitácora; no se opera un crédito de otra empresa ni con cuenta de otra empresa; transferencia no altera caja.
- **Retiro de capital** no supera el disponible; pago a inversionista con bruto/retención/neto separados.
- **Caja:** ASHIR no registra caja; APSARA sí; corte con documento.
- **Restablecimiento** de la demostración.

## Comprobaciones manuales pendientes
No se pudieron completar en esta sesión (el servidor de desarrollo fue detenido por falta de memoria del equipo antes de abrir el navegador):
- Recorrido visual de todas las rutas y ausencia de errores de hidratación en consola.
- Legibilidad de tablas a 1366 × 768 y 1920 × 1080.
- Impresión de documentos y reportes.
- Cambio de empresa con el formulario de cobro abierto (la lógica descarta la captura; falta verlo en pantalla).
- Exportación CSV abierta en Excel.

Procedimiento sugerido: `npm run dev`, recorrer `docs/demo-script.md` en ambas resoluciones con la consola abierta.
