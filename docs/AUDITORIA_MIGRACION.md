# Auditoría de la migración

## Herramientas

| Herramienta | Qué hace | Modifica datos |
|---|---|---|
| `apsaraapi/tools/migrate_access.py` | Lee los MDB (solo lectura) y genera el JSON de migración, que nunca se versiona | No |
| `apsaraapi/tools/validar_reglas_access.ps1` | Recalcula reglas y entrega conteos agregados | No |
| `npm run import:merge` | Compara el JSON contra la base de datos: modo de prueba (dry-run) por defecto, diferencias y totales por empresa | Solo con `--apply` |
| `npm run import:merge -- --apply` | Inserta **solo registros nuevos**; no borra ni sobrescribe nada capturado en el sistema web | Inserta |
| `npm run import:merge -- --fill expense,extras` | Completa los campos nuevos (gastos y cargos sueltos) en registros ya migrados, solo si faltan y si las aplicaciones coinciden | Completa |

## Conteos de origen

Son conteos de las tablas de Access usados como referencia para reconciliar la migración:

| Tabla | APSARA | ASHIR |
|---|---:|---:|
| Clientes (expedientes) | 25 | 189 |
| DetalleDocumentos (partidas) | 1202 | 5521 |
| Cobros / DetalleCobros | 318 / 535 | 1357 / 2816 |
| Inversores (inversiones) | 28 | 43 |
| DetalleDocumentos2 (rendimientos) | 282 | 346 |
| Pagos / DetallePagos | 111 / 135 | 180 / 277 |
| Garantias | 8 | 95 |
| Movimientos | 97 | 536 |

## Procedimiento recomendado para la carga incremental

1. Obtener los MDB actualizados y **trabajar sobre copias**. Registrar su SHA-256.
2. Ejecutar `python tools/migrate_access.py` para generar `migracion.json` localmente. El archivo queda excluido de git.
3. Ejecutar `npm run import:merge -- --report` contra la base de datos de producción **en modo de prueba**. Revisar:
   - registros nuevos y registros con diferencias;
   - totales por empresa: capital, cobros e inversiones.
4. Comparar esos totales con Access, por ejemplo con los reportes de saldos y el Excel de la contadora.
5. Solo con la aprobación de la empresa, ejecutar `--apply`. El evento queda en la bitácora.

## Limitaciones de esta entrega

- La migración `002` y `import:merge` (modo simulación) **se probaron en un Postgres local aislado** con datos sintéticos el 4 de diciembre de 2026. Resultado: sin pérdida de registros, migración idempotente y 0 registros nuevos en las tablas existentes. Detalle en [`AUDITORIA_FINAL_APSARA_ASHIR.md`](AUDITORIA_FINAL_APSARA_ASHIR.md), sección 10.
- No se ejecutó nada contra la base de producción de Render.
- **Pendiente:** después del despliegue hay que ejecutar el paso 3 y anexar el reporte de diferencias a este documento.
- No se debe afirmar que la migración está validada mientras no se comparen los totales con Access.
