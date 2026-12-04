# Alcance, supuestos y limitaciones (V2)

## Base documental
- Reunión del 25/11/2026 (minuta y grabación con el sistema Access en pantalla).
- Megaprompt V2 "Modernización de los prototipos visuales basada en Microsoft Access".
- **No** se usaron bases de datos reales, archivos MDB, credenciales, expedientes ni documentos contractuales. Todos los datos son sintéticos y creados desde cero.

## Arquitectura
- Prototipo: Next.js 15 + React 19 + TypeScript + Tailwind v4, estado en `localStorage`.
- Definitiva (contratada): aplicación de escritorio Windows en **Flutter**, API **Spring Boot**, base **MySQL**. Este prototipo es la referencia visual y funcional.

## Incluido (alcance contratado, representado visualmente)
Multiempresa (APSARA / ASHIR / consolidado de consulta), clientes y expediente integral, cartera, expediente de crédito con pestañas de Access, cuotas y vencimientos, garantías (generales y vehiculares) y aforo ilustrativo, cobranza con distribución manual, estado de cuenta, inversionistas y beneficiarios, inversiones, rendimientos, pagos a inversionistas, retiros, bancos y cuentas, movimientos financieros, caja y cortes, documentos, reportes, catálogos, usuarios, permisos, bitácora, respaldos, diagnóstico y migración.

## Fuera de alcance
Comisiones automatizadas, WhatsApp e integración administrativa. La página `/mejoras` se retiró en diciembre de 2026: lo que no está en Access ni en la reunión no se muestra (ver `TRAZABILIDAD_REQUERIMIENTOS.md`).

## Clasificación de lo que se muestra
| Tipo | Ejemplos |
|---|---|
| **Confirmado** (visto en la reunión) | Pestañas del expediente, tres modalidades de cuotas, cobro con saldos pendientes y no programados, caja con corte diario, inversiones con rendimientos y retiros, vaciado de documentos, matriz de intereses pendientes |
| **Propuesta de diseño** | Panel ejecutivo, búsqueda global, columnas configurables, libro de movimientos derivado, flujo guiado de corte, roles propuestos, catálogos editables, asistente de migración |
| **Regla pendiente** | Fórmulas de interés y moratorio, orden de aplicación, liquidación, renovación, aforo, IVA, retenciones, cancelaciones (ver `reglas-financieras-pendientes.md`) |

## Supuestos provisionales (pendientes de aprobación)
- APSARA opera con caja física; ASHIR se orienta a transferencias. Configurable en Catálogos › Empresas.
- Los campos fiscales (IVA, retención) se muestran como opcionales en el perfil de ASHIR, sin porcentaje definido. **No** se afirma que alguna empresa esté exenta o sujeta.
- Las claves de plan no se asocian a modalidades de forma definitiva.
- Roles y permisos son propuestas; los permisos del frontend no son una medida de seguridad.

## Limitaciones
- Sin servidor, autenticación real, conexión bancaria, SPEI ni mensajería.
- Fecha de corte fija (25/11/2026).
- Exportación en CSV compatible con Excel (no XLSX nativo).
