# Alcance, supuestos y limitaciones

## Base documental
- Reunión del 25/11/2026 (transcripción y minuta) y grabación de la sesión, donde se compartió en pantalla el sistema Access: expediente con pestañas Registro / Cuotas y venc. / Estado de cuenta / Mvtos realizados / Contratos; cobro con saldos pendientes y conceptos no programados; tres modalidades de cuotas.
- Megaprompt «Apsara_Mega_Prompt_Claude_NextJS».

## Incluido en la demo (alcance base cotizado)
Clientes, créditos en efectivo y por transferencia, garantías y aforo (relación ilustrativa), cobranza, cuotas, intereses y moratorios mostrados con fixtures, inversiones, rendimientos, retiros de capital, caja, cortes, estados de cuenta, solicitudes, pagarés, recibos, exportación a Excel (CSV), usuarios, permisos, bitácora y respaldo (conceptual).

## Fuera de alcance (pantalla `/mejoras`)
Comisiones, integración administrativa y avisos por WhatsApp. Se muestran solo como conceptos «Por definir» y no tienen ningún cálculo ni integración.

## Decisiones de diseño propuestas (no son requisitos confirmados)
Dashboard ejecutivo, búsqueda global con Ctrl+K, selector de contexto Todas/Efectivo/Transferencia, roles de ejemplo (Administrador, Operación, Cobranza, Consulta/Dirección), filtros avanzados, densidad cómoda/compacta, asistente de alta de crédito, calendario de vencimientos, alertas internas, vista de migración y monograma «A» como logotipo provisional.

## Supuestos provisionales
- Los planes PF100/PF200/PF300 se asocian a las tres modalidades, pero esa relación es ilustrativa.
- La relación de garantía se calcula como valor de la garantía ÷ monto original o saldo total (el criterio va indicado en cada pantalla). La definición real de aforo está por validar.
- Los planes de pago se generan con fórmulas ilustrativas (`src/lib/schedule.ts`) y **no** replican las reglas de Access.
- Los traspasos a banco que aparecen en caja son ficticios. Solo sirven para mantener un saldo operativo coherente.
- Promotores y comisión % se muestran como datos informativos heredados.

## Limitaciones
- No hay persistencia en servidor: el estado vive en `localStorage` de cada navegador.
- No existe seguridad real. La pantalla de acceso es ilustrativa.
- Las fórmulas de intereses, moratorios y prorrateos deben validarse contra los archivos de Access durante la migración.
