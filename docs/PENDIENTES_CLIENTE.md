# Pendientes por parte de la empresa

Son insumos que solo APSARA / ASHIR pueden entregar. Mientras no lleguen, el sistema funciona con los valores indicados y no inventa contenido.

| # | Pendiente | Para qué se necesita | Mientras tanto |
|---|---|---|---|
| 1 | CSV bancario oficial (uno por banco y cuenta) | Probar y fijar el mapeo de la importación | Mapeo configurable en 5 pasos |
| 2 | Excel de la contadora | Comparar saldos y reportes; confirmar categorías de gastos administrativos | Reportes con la lógica del sistema y los montos de Access |
| 3 | Contrato de préstamo | Plantilla oficial | Borrador estructural sin cláusulas; documentos «Prueba sin validez» |
| 4 | Carátula | Plantilla oficial | Igual que el punto 3 |
| 5 | Pagaré | Plantilla oficial | Igual que el punto 3 |
| 6 | Solicitud de préstamo | Plantilla oficial | Igual que el punto 3 |
| 7 | Contrato de inversión | Plantilla oficial | Igual que el punto 3 |
| 8 | Addendum de inversión | Plantilla oficial | Borrador que documenta cambios sin modificar términos financieros |
| 9 | Access actualizado (APSARA.mdb y ASHIR.mdb a la fecha de arranque) | Importación incremental de registros nuevos | `npm run import:merge` en modo de prueba (dry-run) y luego `--apply`: solo inserta registros nuevos, nunca sobrescribe |
| 10 | Reglas de prorrateo (interés del mes 0, cierre y recálculo tras abonos a capital) | Validar al 100 % los intereses | Se conservan los importes de Access; ver `VALIDACION_FINANCIERA.md` |
| 11 | Logotipos oficiales (SVG o PNG con fondo transparente) | Barra lateral y encabezado de PDF | Monograma genérico y nombre de la empresa; se configuran con `logoUrl` (ruta `/branding/...`) |
| 12 | Confirmación de la solicitud externa | Decidir si se publica el formulario | Ruta `/api/public/applications` apagada (`FEATURE_EXTERNAL_APPLICATIONS=false`) |

También deben confirmarse:

- la regla del moratorio: base, tasa y días de gracia (hoy coincide con Access en 45–75 %);
- la prelación de un pago entre capital, interés, moratorio, gastos e IVA;
- el tratamiento de comisiones bancarias en la conciliación;
- la regla de cierre de ASHIR.
