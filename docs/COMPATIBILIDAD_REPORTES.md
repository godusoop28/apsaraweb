# Compatibilidad de reportes con Access

| Reporte de Access | Equivalente en el sistema web | Compatibilidad | Notas |
|---|---|---|---|
| Estado de cuenta del cliente o expediente | A · Estado de cuenta (`reportStatement`) | Mismos movimientos e importes migrados | Orden cronológico estable; saldos ascendentes; filtros con saldo inicial |
| Cuotas y vencimientos | Pestaña «Cuotas y venc.» y K · Agenda | Mismas partidas | La agenda agrega inversiones y estatus por color |
| Movimientos realizados | Pestaña «Mvtos realizados» | Igual | — |
| Cartera / saldos | C · Cartera (8 tipos) | Montos de Access | Incluye gastos e intereses por separado |
| Pagos de inversión | I · Estado de cuenta del inversionista, H · Mensual | Igual | Capital y rendimientos separados |
| Libro de bancos (Movimientos) | Conciliación por cuenta y Tesorería | Igual por cuenta | No se suma al libro global para no duplicar cobros |
| Recibos de cobro y de inversión | `/documentos/recibo-…` | Igual | — |
| Contratos y pagarés | Pestaña «Contratos» y plantillas | **Pendiente** | Requiere los formatos oficiales; hoy solo borradores sin validez |

**Pendiente:** comparar uno a uno contra los reportes impresos de Access y contra el Excel de la contadora una vez que se entreguen.

## Auditoría final (diciembre de 2026)

**PDF y XLSX inspeccionados visualmente, con estas correcciones:**
- ancho de columna según el texto más largo;
- números alineados a la derecha, incluidos los totales;
- filas que no se cortan entre páginas;
- concepto de interés sin prefijo duplicado.

**Filtros nuevos:** empresa, cliente, inversionista, persona, tipo de crédito, modalidad, forma de pago y frecuencia.

**Reportes nuevos**
- **Resumen por cliente:** todos los créditos de una persona.
- **Estado de cuenta por inversionista:** todas las inversiones de una persona y sus movimientos.

El encabezado del reporte indica los filtros aplicados.
