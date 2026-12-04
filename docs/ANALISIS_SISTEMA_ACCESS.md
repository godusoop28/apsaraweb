# Análisis del sistema original en Microsoft Access

**Fuente:** APSARA.mdb y ASHIR.mdb, analizados **en modo de solo lectura** sobre copias verificadas por SHA-256.

- Los archivos originales no se modificaron.
- Ningún MDB, CSV con datos reales ni respaldo forma parte de los repositorios. `apsaraapi/.gitignore` excluye `*.mdb`, `*.accdb`, `*.csv`, `*.xlsx`, `migracion*.json`, `data/`, `private/` y `.env`.

## Estructura

Las dos bases comparten el mismo esquema: 37 tablas, con una tabla adicional en ASHIR (`Inversores1`). Cada empresa tiene su propio archivo; el sistema web mantiene esa separación con `companyId` en cada registro.

| Tabla | Contenido | Registros APSARA | Registros ASHIR |
|---|---|---:|---:|
| Entidades | Personas (clientes, avales, inversionistas) | 34 | 218 |
| Clientes / DetalleClientes | Expediente del crédito (Clave, monto, tasa, plazo) y datos del cliente | 25 / 96 | 189 / 197 |
| DetalleDocumentos | Partidas del calendario: CAPITAL, INT MES n, GTOS, NOTARIO, comisiones… | 1202 | 5521 |
| DetalleDocumentos2 | Calendario de rendimientos de inversiones | 282 | 346 |
| Cobros / DetalleCobros | Encabezado de cobro y aplicación por partida (saldo, moratorio, IVA) | 318 / 535 | 1357 / 2816 |
| Inversores / DetalleInversores | Inversiones (Clave, monto, TasaRend, frecuencia) y datos del inversionista | 28 / 56 | 43 / 88 |
| Pagos / DetallePagos | Pagos de rendimiento y retiros de capital | 111 / 135 | 180 / 277 |
| Garantias / DetalleGarantias | Garantías y datos vehiculares | 8 / 0 | 95 / 60 |
| Movimientos | Libro de tesorería (depósitos y retiros por cuenta) | 97 | 536 |
| Bancos / DetalleBancos | Bancos y cuentas | 1 / 9 | — / 14 |
| Creditos / Inversiones | Catálogo de tipos de crédito e inversión | 1 / 1 | 1 / 2 |
| Conceptos / Conceptos2 | Conceptos de cobro y de pago | 3 / 0 | 15 / 0 |
| Frecuencias, Estados | Catálogos | 7, 32 | 7, 32 |
| Promotores / Promotores2, Comisiones… | Promotores y comisiones | 0 | 2, 1–4 |
| Personal / Usuarios | Personal y usuarios | 3 / 0 | 5 / 0 |

**Seguridad:**

- La columna `Personal.Contraseña` y la tabla `Usuarios` **no se migran**.
- Las contraseñas del sistema web se crean nuevas y se guardan con hash en la API.

## Terminología conservada

Las pantallas usan los nombres de Access:

- **Pestañas del expediente:** Registro, Cuotas y venc., Estado de cuenta, Mvtos realizados y Contratos.
- **Conceptos de partida:** CAPITAL, INT MES n, GTOS, NOTARIO.
- **Tipos de movimiento:** Cobro de cuota, Recuperación de gastos, Pago de conceptos.
- **Claves de expediente:** el campo `Clave` de Access se conserva tal cual, con sus ceros a la izquierda y sufijos.
- **Folios:** se derivan del identificador original (`APS-CB-n`, `APS-MV-n`).
- **Identificador original:** cada registro migrado guarda `legacyId`.

## Lógica identificada (macros y consultas)

| Proceso en Access | Comportamiento | Estado en el sistema web |
|---|---|---|
| AnexarIntMes0 / AnexarIntMesN / AnexarIntMesF | Genera intereses del mes 0 (prorrateado), mensuales y de cierre | Se conservan los importes migrados; el prorrateo está pendiente (ver `REGLAS_FINANCIERAS_ACCESS.md`) |
| ActualizarIntereses / ProrrateoIntereses | Recalcula intereses tras abonos a capital | Pendiente de reglas; no se recalcula el historial |
| DetalleSaldosX / DetalleSaldosZ | Saldo vencido, moratorio (+10 días) e IVA | IVA validado al 100 % (APSARA); moratorio informado aparte |
| TransPagoIVA | IVA del pago | Conservado en cada aplicación (`vatCents`) |
| Cobros con IdDocumento = 0 | Cargos sueltos del catálogo | Conceptos del cobro (`extras`) marcados para revisión |
| Movimientos | Libro de tesorería | `ledgerMovements`; categoría administrativa por palabras clave (nómina, quincena, servicios, utilidades) |

## Clasificación de funciones

| Clase | Funciones |
|---|---|
| **Se conserva** | Claves y folios; pestañas del expediente; calendario de partidas; aplicación por partida con moratorio e IVA; libro de tesorería; garantías vehiculares |
| **Se corrige** | Gastos sin moratorio ni capitalización y con estatus propio; estado de cuenta en orden cronológico estable; cancelaciones sin borrar |
| **Se moderniza** | Reportes PDF/XLSX centralizados; checklist con archivos reales; agenda; permisos por módulo; bitácora |
| **Nuevo** | Conciliación bancaria; notificaciones de seguro y GPS; plantillas versionadas; solicitud externa (apagada) |
| **Pendiente** | Reglas de prorrateo; regla de cierre de ASHIR; prelación general de pagos; comisiones (tablas vacías o con 1–4 registros) |
