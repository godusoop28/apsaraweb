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
