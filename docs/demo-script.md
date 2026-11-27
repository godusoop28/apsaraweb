# Guion de presentación (8–10 min)

1. **Panel ejecutivo** (`/dashboard`): la información se conserva y se lee mejor. Cambia el contexto entre *Efectivo* y *Transferencia*, y el periodo entre *Este mes* y *Últimos 6 meses*.
2. **Cartera** (`/creditos`): activa *Vista detallada* para mostrar claves, plazos, tasas, saldos, préstamo, pagos de capital e interés y % de cartera, igual que en la tabla de Access.
3. **CR-D001 › Registro**: cliente, aval, garantías, promotores y las dos cajas de observaciones.
4. **Cuotas y vencimientos**: condiciones a la izquierda y plan a la derecha. Compara *Intereses normales / Saldos insolutos / Pagos fijos*. Aclara que la flexibilidad para créditos a medida se conserva y que las fórmulas se validarán contra Access.
5. **Registrar cobro** (botón en el expediente): «Cargar ejemplo de la guía ($3,100)» › forma *Efectivo* › *Confirmar cobro simulado* › *Ver recibo*.
6. **Estado de cuenta**: el saldo de capital pasa de $90,000 a $88,000. Imprime con la marca DEMO.
7. **Caja** (`/caja`): la entrada de $3,100 aparece en el día y el saldo final es $43,100. Cambia a *Histórico* para mostrar que ya no hay que borrar movimientos cada mes. Abre *Corte diario* y un corte anterior.
8. **Inversiones › INV-D001**: estado de cuenta, rendimientos y un retiro simulado (la demo no permite retirar más que el capital vigente).
9. **Reportes**: abre *Cobros por periodo* › *Exportar CSV* (se abre en Excel).
10. **Configuración**: usuarios, bitácora (aparece el cobro simulado) y *Respaldo › Ver plan de migración*.
11. Si preguntan por WhatsApp, comisiones o integración administrativa, abre **Próximas mejoras**: no están incluidas en la cotización actual.

Antes de presentar: avatar › *Restablecer demostración*.

## Lo que pidieron en la reunión y dónde se ve en la demo

| Lo que se dijo (25/11/2026) | Dónde mostrarlo |
|---|---|
| "Se vuelve súper lento cuando se carga de info"; el estado de cuenta "se tarda pensando" | Cambiar de expediente, pestaña o filtro es instantáneo, incluso en el estado de cuenta |
| Para que la caja no se cargue "tendría que eliminar todo y guardar mi archivo cada mes"; el saldo diario tardaba tanto que se volvió un botón | **Caja › Histórico** y **Exportar periodo (respaldo)**: el historial se conserva y el saldo se calcula al instante |
| Créditos en efectivo (módulo con caja) y créditos por transferencia (módulo sin caja, Apsara) | Selector **Todas / Efectivo / Transferencia**. Con *Transferencia*, Caja explica que no usa caja física |
| Registro con generales, aval, garantías y promotores; sacar solicitud y pagaré con "el vaciado" desde los Word | **Expediente › Registro** y **Documentos › Generar documento desde plantilla** |
| Aforo "de acuerdo al valor contra el préstamo" | Columna **Aforo** en Garantías y en el panel Garantías del expediente |
| Estado de cuenta: capital, si pagó o se incrementó, vencido, moratorios y "cuánto se requiere" para pagar | **Estado de cuenta** (pantalla e impreso: Situación actual, pago requerido y liquidación de ejemplo) |
| Inversiones: rendimientos, retiros de capital, estado de cuenta y recibo por cada pago | **Inversiones › INV-D001**: Cuotas y venc., retiro simulado, recibo |
| Todo lo que se paga, se presta o se recibe "se manda a caja" para el corte diario | Cobro en efectivo, inversión en efectivo y **crédito otorgado en efectivo** generan movimiento en Caja; **Corte diario** |
| Reportes por corte, por cuenta, por fechas; inversiones del mes para los socios; exportar a Excel | **Reportes** (incluye *Intereses pendientes de cobro* y *Inversiones recibidas por mes*) y el botón **Exportar CSV** |
| Cobro: saldos pendientes, rojo lo vencido, negrita lo vigente, "puedo manipularlo", forma de pago | **Registrar cobro**: distribución manual, leyenda de colores, efectivo o transferencia con banco y referencia, botón Láser |
| Cuotas: capturar condiciones (incluido GPS) y "generar la tabla" | **Cuotas y vencimientos › Generar tabla** y la rejilla de conceptos |
| Botón para avisar por WhatsApp del vencimiento | Botones **Recordatorio** (expediente) y **Aviso de vencimiento** (cuotas), que llevan a **Próximas mejoras** porque está por definir |
| Comisiones incompletas e integración administrativa | **Próximas mejoras** (fuera de la cotización actual) |
| No recapturar, validar recálculos, intereses y prorrateos; código y credenciales para Apsara | **Configuración › Respaldo**: Control de la información y Plan de migración |
| Ale se conecta desde España por VPN | Sistema web con diseño responsivo: se abre desde cualquier computadora o celular |
