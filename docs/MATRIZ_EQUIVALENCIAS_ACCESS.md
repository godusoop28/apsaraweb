# Matriz de equivalencias Access → sistema web

La versión tabular está en [`MATRIZ_EQUIVALENCIAS_ACCESS.csv`](MATRIZ_EQUIVALENCIAS_ACCESS.csv). El script de migración es `apsaraapi/tools/migrate_access.py`.

| Access (tabla.campo) | Sistema web (entidad.campo) | Conversión | Clasificación |
|---|---|---|---|
| Entidades.IdEntidad | clients/investors.legacyId | Texto; clave `XXX-C0000` con ceros a la izquierda | Se conserva |
| Clientes.Clave | credits.key | Se copia tal cual (incluye sufijos) | Se conserva |
| Clientes.Monto (Currency) | credits.principalCents | Decimal → centavos enteros (redondeo a 2 decimales) | Se conserva |
| Clientes.TasaInteres | credits.rate.value | Porcentaje mensual sin redondear | Se conserva |
| Clientes.IntMoratorio | credits.lateRate.value | Porcentaje | Se conserva |
| Clientes.Fecha | credits.startDate | Fecha sin hora (AAAA-MM-DD), sin conversión de zona horaria | Se conserva |
| DetalleDocumentos.Concepto | installments.concept / kind | CAPITAL→capital, INT→interés, GTOS/NOTARIO/…→gastos (con bloque `expense`, origen access) | Se corrige (gastos) |
| DetalleDocumentos.Importe | installments.originalCents | Centavos; un nulo se conserva como «sin dato», no como 0 | Se conserva |
| DetalleDocumentos.Vencimiento | installments.dueDate | Fecha sin hora | Se conserva |
| Cobros.IdCobro | collections.legacyId / folio `XXX-CB-n` | Folio derivado; sufijo si se repite | Se conserva |
| Cobros.Factura | collections.invoice | Texto | Se conserva |
| DetalleCobros.PagoSaldo | collections.allocations[].toBalanceCents | Centavos | Se conserva |
| DetalleCobros.PagoMorat | allocations[].toLateFeeCents | Centavos | Se conserva |
| DetalleCobros.PagoIVA | allocations[].vatCents | Centavos | Se conserva |
| DetalleCobros (IdDocumento=0) | collections.extras[] | Concepto del cobro; `legacyReview` si el tipo no es claro | Se moderniza |
| Inversores.Clave | investments.key | Tal cual | Se conserva |
| Inversores.TasaRend | investments.rate | Porcentaje y periodicidad | Se conserva |
| DetalleDocumentos2 | investments.schedule[] | Calendario de rendimientos | Se conserva |
| Pagos / DetallePagos | investmentMovements | Rendimiento / Retiro de capital / Retiro total | Se conserva |
| Garantias / DetalleGarantias | guarantees (+ vehicle) | Datos vehiculares; seguro y GPS se capturan en el sistema | Se conserva + nuevo |
| Movimientos | ledgerMovements (`XXX-mv-n`, folio `XXX-MV-n`) | TipoMov DEP→depósito; Status CANC→Cancelado; categoría por palabras clave | Se conserva |
| Bancos / DetalleBancos | banks / accounts | Número de cuenta enmascarado | Se conserva |
| Conceptos / Conceptos2 / Frecuencias / Estados | catalogs.* | Catálogos | Se conserva |
| Personal | staff (sin Contraseña ni Clave) | Se omiten las columnas secretas | Se conserva (parcial) |
| Usuarios | — | No se migra | Excluido por seguridad |
| Comisiones / ComPagada / DetalleCom* | — | Volumen mínimo; reglas no documentadas | Pendiente |
