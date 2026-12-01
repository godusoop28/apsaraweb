# Guion de demostración para directivos (≈15 min)

Antes de empezar: avatar › **Restablecer demostración**. Empresa activa: **APSARA**.

Mensaje central: *se conserva la lógica operativa de Access (mismas pestañas, mismos conceptos, distribución manual del pago) sin sus limitaciones (lentitud, borrar caja cada mes, una base por empresa sin vista conjunta).*

## Flujo A · Crédito (3 min)
1. **Clientes** › *Andrea Solís Demo* (AP-CL-001): recorrer las 6 pestañas; en *Documentación* el expediente completo; en *Aval y referencias* la relación "por clasificar".
2. **Historial financiero** › AP-CR-001. Encabezado permanente con saldos separados.
3. **Registro**: condiciones, personas relacionadas, **garantías y aforo** (criterio ilustrativo), renovación simulada.
4. **Cuotas y venc.**: cambiar modalidad, agregar un GPS, **Generar tabla** → aparece la advertencia de partidas con pagos y la propuesta de revisión. Aviso permanente de fórmulas no conciliadas.
5. **Estado de cuenta**: cargos y abonos con fecha de registro, efectiva y de vencimiento; liquidación marcada como simulación.

## Flujo B · Cobranza (3 min)
1. En AP-CR-001 › **Registrar cobro** › *Consultar saldos pendientes* › *Cargar ejemplo de distribución*.
2. Forma de pago *Efectivo* › revisar el **Resumen del cobro** (capital / intereses / moratorios / otros por separado) › **Confirmar cobro simulado**.
3. **Ver recibo** › **Consultar movimiento** (aparece una sola vez en el libro) › **Volver al estado de cuenta**.
4. Opcional: en el recibo, **Revertir (simulación)**: el cobro no se borra, queda *Revertido*.

## Flujo C · Inversión (2 min)
1. **Inversiones** › Inversionistas › *Fondo Familiar Robles Demo* (8 pestañas, beneficiarios con %).
2. AP-INV-001 › *Cuotas y vencimientos* › **Registrar pago** de un periodo vencido › recibo › verificar en Movimientos financieros.
3. Intentar un **retiro** mayor al capital: el sistema lo impide.

## Flujo D · Caja (2 min)
1. **Caja** › *Operación del día* › **Registrar operación de ejemplo**.
2. **Cortes**: capturar efectivo contado con diferencia → observación obligatoria → confirmar → documento de corte.
3. *Historial* y *Cortes anteriores*: nada se borra para cambiar de periodo.

## Flujo E · Bancos (1 min)
**Bancos y cuentas** › *Resumen por cuenta* › **Movimientos financieros** › filtrar por cuenta y periodo › abrir un movimiento › ir al expediente relacionado.

## Flujo F · Reportes (1 min)
**Reportes** › Créditos › *Cobros por periodo* › cambiar rango › revisar totales en el pie › **Exportar CSV**. Mostrar la **matriz de intereses pendientes**.

## Flujo G · Multiempresa (2 min)
1. Cambiar a **ASHIR**: cambian clientes, folios (AS-), cuentas; **Caja** indica que no está habilitada; en cobros aparecen campos de IVA opcionales.
2. Buscar "Andrea" (Ctrl+K): en ASHIR existe otra *Andrea Solís Demo* con expediente independiente; el crédito "legado 1001" existe en ambas empresas y son registros distintos.
3. Abrir con ASHIR activo un enlace de APSARA (p. ej. `/creditos/cr01`): se muestra "Crédito de otra empresa".
4. **Consolidado**: banda de sólo consulta, comparativo en el panel, "Nuevo crédito" y "Registrar cobro" deshabilitados; `/cobranza/nuevo` muestra el bloqueo.

## Flujo H · Migración (1 min)
**Diagnóstico y migración**: etapas por empresa, mapeo de entidades con diferencias, conciliación con diferencias **ficticias**, reglas pendientes. Recalcar: no se ha migrado nada real.

## Preguntas frecuentes
- *¿WhatsApp, comisiones, integración administrativa?* → **Mejoras futuras**, fuera de la cotización.
- *¿Las cifras son reales?* → No; todo es sintético y las fórmulas se validarán contra Access (`docs/reglas-financieras-pendientes.md`).
