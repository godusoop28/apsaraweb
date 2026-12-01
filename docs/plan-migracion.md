# Plan de migración (propuesta)

La migración histórica y la conciliación financiera **forman parte del alcance definitivo** (Flutter + Spring Boot + MySQL). El prototipo sólo la representa visualmente en `/configuracion/migracion`; **no se abrió ni procesó ninguna base real**.

## Principios
1. Trabajar sólo con copias autorizadas por el cliente, en un equipo controlado, nunca en el repositorio de este prototipo (`.gitignore` excluye `*.mdb`, `*.accdb`, respaldos y exportaciones).
2. Migrar cada empresa por separado; los identificadores heredados se conservan como `legacyId` junto con la empresa, porque no son únicos entre bases.
3. Modelo común con campos opcionales: no se eliminan campos que sólo existan en una base ni se fuerzan equivalencias.
4. Toda regla se valida con evidencia antes de usarse para recalcular (ver `reglas-financieras-pendientes.md`).

## Etapas
| # | Etapa | Entregable | Criterio de salida |
|---|---|---|---|
| 1 | Inventario de bases | Lista de archivos, versiones, tamaño, responsable | Copias autorizadas identificadas |
| 2 | Identificación de estructuras | Diccionario de datos por empresa | Diferencias estructurales documentadas |
| 3 | Revisión de formularios | Mapa formulario → campos | Aprobado por operación |
| 4 | Consultas y macros | Inventario de lógica | Reglas candidatas listadas |
| 5 | Reglas y fórmulas | Reglas con evidencia | Casos de prueba al centavo |
| 6 | Mapeo de entidades | Tabla origen → destino | Sin campos huérfanos |
| 7 | Migración de prueba | Carga en entorno de pruebas | Conteos completos |
| 8 | Conciliación | Reporte origen vs. destino por concepto | Diferencias explicadas o corregidas |
| 9 | Pruebas paralelas | Periodo operando ambos sistemas | Resultados iguales |
| 10 | Validación del cliente | Acta firmada | Aprobación de saldos |
| 11 | Migración final | Corte definitivo | Arranque en producción |

## Conciliación mínima por empresa
Capital original, capital pendiente, intereses, moratorios, cobros, capital de inversiones, rendimientos, retiros, caja y movimientos por cuenta.

## Diferencias estructurales conocidas (a documentar con detalle)
Campos fiscales de créditos, IVA en conceptos y movimientos, retenciones de inversiones, detalle de pagos a inversionistas, cantidad de cuentas por partida y estructuras de inversionistas de significado incierto.

## Riesgos
- Reglas no documentadas en macros → mitigación: pruebas paralelas.
- Datos incompletos o inconsistentes → reporte de excepciones por entidad.
- Identificadores repetidos entre empresas → llave compuesta (empresa + legacyId).
