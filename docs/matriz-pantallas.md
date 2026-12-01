# Matriz de pantallas

Empresa aplicable: **A** = APSARA, **S** = ASHIR, **C** = consolidado (sólo consulta). "Escritura" indica si la pantalla registra operaciones (bloqueadas en consolidado).

| Ruta | Módulo | Objetivo | Campos principales | Acciones | Empresa | Relación con Access | Supuestos | Pendientes de validación |
|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Panel ejecutivo | Indicadores y gráficas al corte | 12 KPI con definición, 7 gráficas, actividad | Navegar a reporte/módulo | A · S · C (comparativo) | No existía; agrupa reportes | Corte fijo 25/11/2026 | Definición de cada indicador |
| `/vencimientos` | Agenda | Vencimientos por fecha | Fecha, crédito, concepto, importe | Ir a cobro | A · S · C | Consulta de vencimientos | — | Ventana de días |
| `/clientes` | Clientes | Directorio por empresa | Clave, id heredado, tipo, docs, saldo | Alta (escritura) | A · S · C | Tabla de clientes | Mismo nombre en dos empresas = expedientes distintos | — |
| `/clientes/[id]` | Expediente cliente | Expediente integral en 6 pestañas | Generales, domicilio, laboral/económica, aval y referencias, documentación, historial | Nuevo crédito | A · S | Formulario de cliente | Fotos y documentos son marcadores | Equivalencia campos secundarios ↔ aval |
| `/creditos` | Cartera | Vista resumida/detallada | 20 columnas configurables, totales, % s/ filtrado | Exportar CSV, vista rápida | A · S · C | Tabla de clientes/créditos | % cartera sobre filtrados | — |
| `/creditos/nuevo` | Alta de crédito | Asistente 4 pasos | Cliente, condiciones, aval, garantías, conceptos | Guardar (escritura) | A · S | Registro | Tabla ilustrativa | Fórmulas |
| `/creditos/[id]` | Expediente crédito | Registro · Cuotas y venc. · Estado de cuenta · Mvtos realizados · Contratos | Encabezado con saldos; condiciones; relacionados; garantías/aforo; promotores; renovación | Editar, actualizar, cobrar, imprimir, documentos, renovación, anterior/siguiente | A · S | Pestañas idénticas a Access | Anterior/siguiente respeta filtros | Renovación, aforo |
| `/creditos/[id]/cuotas` | Cuotas | Configurar y generar tabla | Condiciones, rejilla por concepto (IVA, cuenta), tabla con 12 columnas, resumen | Generar tabla (propuesta) | A · S | Cuotas y venc. | No modifica partidas con pagos | Fórmulas, IVA |
| `/garantias` | Garantías | Tabla general, tarjetas vehiculares, aforo | Tipo, descripción, valor, vehículo, fotos | Agregar/editar (escritura) | A · S · C | Registro de garantías | Aforo con dos criterios | Fórmula de aforo |
| `/cobranza` | Cobranza | Pendientes e historial | Saldos por vencimiento, desglose de cobros | Exportar, registrar | A · S · C | Saldos pendientes | — | — |
| `/cobranza/nuevo` | Registro de cobro | Captura con distribución manual | Cabecera (empresa, folio, fechas, hora, forma, cuenta, referencia, factura), partidas con pago a saldo/moratorio/IVA, no programados | Borrador, confirmar, recibo | A · S (bloqueada en C) | Pantalla de cobro | Comisiones informativas | Orden de aplicación |
| `/cobranza/[id]` | Recibo | Comprobante y reversa | Desglose, cuenta | Revertir (simulación), imprimir, ver movimiento | A · S | Recibo | Reversa rastreable | Política de cancelación |
| `/inversiones` | Inversiones | Inversionistas y cartera | Capital, tasa, periodicidad | Alta | A · S · C | Inversiones | — | — |
| `/inversionistas/[id]` | Expediente inversionista | 8 pestañas | Generales, domicilio, laboral, beneficiarios (%), docs, inversiones, movimientos, observaciones | Nueva inversión | A · S | Formulario de inversionista | Beneficiarios sin efectos jurídicos | Reglas de beneficiarios |
| `/inversiones/nueva` | Alta de inversión | Registrar aportación | Tipo, promotor, cuenta | Guardar (escritura) | A · S | Registro | — | — |
| `/inversiones/[id]` | Expediente inversión | 5 pestañas | Condiciones, rejilla de rendimientos, calendario, estado de cuenta, movimientos | Retiro parcial/total, pagar rendimiento | A · S | Pestañas de inversión | No retirar más del capital | Fórmula de rendimiento |
| `/inversiones/rendimientos` | Rendimientos y vencimientos | Pendientes y vencimientos de capital | Periodo, capital base, estatus | Pagar | A · S · C | Consulta | Estimación ilustrativa | Base de cálculo |
| `/inversiones/pagos/nuevo` | Pago a inversionista | Pago con bruto/IVA/retención/neto | Folio, vencimiento, cuenta, referencia | Confirmar, recibo | A · S (bloqueada en C) | Pago de rendimiento | Fiscales opcionales sin % | IVA y retención |
| `/inversiones/movimientos` | Movimientos de inversión | Historial | Tipo, importe, forma | — | A · S · C | — | — | Renovación |
| `/tesoreria/bancos` | Bancos y cuentas | Bancos ficticios | Identificador, sucursal, contacto, teléfono | — | A · S · C | Catálogo de bancos | Saldos simulados | — |
| `/tesoreria/cuentas` | Cuentas | Resumen por cuenta y mes | Banco, cuenta enmascarada, titular, partida | — | A · S · C | Cuentas/partidas | — | Significado de partidas |
| `/tesoreria/movimientos` | Movimientos financieros | Libro único | Folio, fecha, hora, venc., tipo, cuenta, referencia, entidad, entrada/salida | Navegar al origen, CSV | A · S · C | Movimientos | Derivado, sin duplicados | Traspasos |
| `/caja` | Caja | Día · historial · cortes anteriores | Inicial, entradas, salidas, saldo | Operación de ejemplo, CSV | A (S sin caja) · C | Caja | Caja sólo si perfil la habilita | Fondeos/depósitos |
| `/caja/corte` | Cortes | Flujo de 6 pasos | Esperado, contado, diferencia, observación | Confirmar corte, documento | A | Corte diario | Observación obligatoria con diferencia | Política de diferencias |
| `/documentos` | Documentos | Gestor por categoría | Plantillas, generados | Generar vista previa | A · S · C | Vaciado de Word | Sin texto jurídico | Plantillas autorizadas |
| `/documentos/[id]` | Vista previa | Carta, impresión limpia | Marca "DEMOSTRACIÓN — SIN VALIDEZ LEGAL" | Imprimir | A · S | Documentos Word | — | — |
| `/reportes`, `/reportes/[tipo]` | Reportes | 25 reportes en 4 áreas | Empresa, corte, rango, filtros, totales | Imprimir, CSV | A · S · C | Reportes de Access (incl. matriz de intereses) | CSV, no XLSX | Formatos oficiales |
| `/configuracion/catalogos` | Catálogos | 12 catálogos + perfil de empresa | Clave, nombre, empresa, clave heredada, estatus | Agregar/editar | A · S · C | Catálogos | Factores fiscales ilustrativos | Significados |
| `/configuracion/usuarios` | Usuarios | Usuarios ficticios | Rol, empresas, consolidado | Alta/edición | Sistema | Usuarios | Sin contraseñas | Roles |
| `/configuracion/permisos` | Roles y permisos | Empresa × módulo × acción | 7 roles, 13 módulos, 9 acciones | Guardar | Sistema | — | No es seguridad real | Perfiles definitivos |
| `/configuracion/bitacora` | Bitácora | Eventos simulados | Fecha, usuario, empresa, módulo, acción, folio, resultado | Filtrar | A · S · C | — | — | — |
| `/configuracion/respaldo` | Respaldos | Concepto de respaldo | — | — | Sistema | Respaldo manual mensual | — | Política |
| `/configuracion/migracion` | Diagnóstico y migración | 11 etapas, mapeo, conciliación, reglas | Datos demostrativos | — | A · S · C | Bases Access | Ninguna migración ejecutada | Todo el proceso |
| `/mejoras` | Mejoras futuras | Fuera de alcance | Comisiones, WhatsApp, integración | — | — | Comisiones incompletas | No productivo | Cotización aparte |
