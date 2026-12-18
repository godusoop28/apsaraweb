# Pendientes por parte de la empresa

Son insumos que solo APSARA / ASHIR pueden entregar. Mientras no lleguen, el sistema funciona con los valores indicados y no inventa contenido.

| # | Pendiente | Para qué se necesita | Mientras tanto |
|---|---|---|---|
| 1 | CSV bancario oficial (uno por banco y cuenta) | Probar y fijar el mapeo de la importación | Mapeo configurable en 5 pasos |
| 2 | Excel de la contadora | Comparar saldos y reportes; confirmar categorías de gastos administrativos | Reportes con la lógica del sistema y los montos de Access |
| 3 | Contrato de préstamo | Plantilla oficial | Borrador estructural sin cláusulas; documentos «Prueba sin validez» |
| 4 | Carátula | Plantilla oficial | Igual que el punto 3 |
| 5 | Pagaré | Plantilla oficial | Resuelto: formato oficial de Word de cada empresa incluido en el sistema (ver DOCUMENTOS_OFICIALES.md) |
| 6 | Solicitud de préstamo | Plantilla oficial | Resuelto: solicitudes de crédito PF y PM oficiales incluidas en el sistema |
| 7 | Contrato de inversión | Plantilla oficial | Resuelto: contrato de mutuo y solicitud de inversión oficiales incluidos en el sistema |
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

## Pendientes de la reunión del 11/12/2026

| # | Pendiente | Para qué se necesita | Mientras tanto |
|---|---|---|---|
| 13 | Ejemplos resueltos de Rosalía (crédito con abonos a capital, pagos fijos, inversión con incremento y con retiro) | Validar al centavo el prorrateo y los pagos fijos | Pruebas con los ejemplos de la reunión ($2,640, $2,600, $14,000) |
| 14 | Criterio de redondeo | Decidir si se imita el redondeo bancario de Access (4 decimales) | Centavos con redondeo «mitad hacia arriba» y un solo redondeo por partida |
| 15 | Abono a capital después del día 30 en meses de 31 días | Access produce un tramo negativo en ese caso | Se limita a 30 días y la partida queda marcada para revisión |
| 16 | Cambio de tasa, capital o retiro a mitad de mes en inversiones | Saber si se prorratea por días (Access `ActRendMen2A/2B`) | Resuelto (12/2026): capital y tasa se prorratean por tramos de días (base 30); plazo y frecuencia rigen desde el mes siguiente |
| 17 | Pagos fijos: abono extraordinario | Decidir si reduce el plazo o el pago fijo, y si el IVA forma parte del pago fijo | Se recalcula el interés por tramos; el crédito queda «Pendiente de validar» |
| 18 | Primer y último periodo de créditos nuevos | APSARA prorratea el mes 0 y el cierre y vence a fin de mes; ASHIR vence el mismo día | Periodos completos; regla pendiente de confirmar |
| 19 | Reinversión con IVA o retención | Regla fiscal de la contadora | La reinversión se rechaza en esas inversiones |
| 20 | Inversiones con frecuencia «Por confirmar» (valor de Access sin equivalencia, p. ej. ACTIVO) | Asignar la frecuencia real | Sus rendimientos nunca se marcan exigibles |
| 21 | Inversiones históricas: ¿se recalculan con el motor nuevo (opción B) o conservan los importes de Access (opción A)? | Decisión de negocio | Opción A: se conservan; sólo se recalculan los meses posteriores a movimientos registrados en el sistema |
| 22 | Machotes oficiales en Word (contrato, solicitud, pagaré, carátula, addendum) | Plantillas definitivas | Borradores; nunca se inventan cláusulas |
| 23 | Cotizador de arrendamiento | Implementarlo | **No implementado.** Se necesita: fórmula de la renta (anualidad, valor residual, opción de compra), tasa y su periodicidad, IVA de la renta y de los intereses, depósito en garantía, comisión por apertura, seguro y GPS, plazos permitidos y un ejemplo resuelto |
| 24 | Personas separadas por la corrección de identidades | Verificar domicilio, contacto y beneficiarios | Marcadas con `identityReview` |
