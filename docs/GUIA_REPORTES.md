# Guía de reportes

Todos los reportes usan la misma infraestructura, que ya produce encabezados, totales, formatos de celda y sanitización iguales para todos:

- **`features/reports/engine.ts`:**
  - **PDF** (jsPDF, tamaño carta):
    - Horizontal automático con más de 7 columnas.
    - Logotipo de la empresa o su nombre.
    - Recuadros de indicadores y encabezado de tabla repetido en cada página.
    - Pie con «Página X de Y» y aviso de confidencialidad.
  - **XLSX** (ExcelJS):
    - Una hoja por sección más «Resumen ejecutivo».
    - Importes numéricos con formato MXN y fechas reales.
    - Encabezado fijo y autofiltro.
    - Protección contra fórmulas.
- **`features/reports/report-modal.tsx`:** ventana reutilizable para elegir tipo, periodo, estatus, filtros adicionales y formato, con vista previa de 25 renglones.
- **`features/reports/builders.ts`:** un constructor por reporte. Cada uno toma **todos** los registros de la empresa activa que cumplen los filtros del reporte, no solo la página visible de la tabla.

## Catálogo

| Clave | Reporte | Dónde se genera | Constructor |
|---|---|---|---|
| A | Estado de cuenta del crédito | Crédito › Estado de cuenta › «PDF / Excel» | `reportStatement` |
| B | Resumen financiero del cliente (todos o solo vigentes; filtro por crédito, tipo, modalidad y forma de pago) | Cliente › Historial › «Generar resumen financiero», y Cartera › «Resumen por cliente» | `reportClientSummary` |
| C | Cartera: general, vigente, vencida, próximos vencimientos, por cliente, saldos, intereses y gastos | Cartera de créditos › «Generar reporte» | `reportCartera` |
| D | Vencimientos de créditos | dentro de C («próximos») | `reportMaturities` |
| E | Garantías: seguro y GPS | Garantías › «Generar reporte de garantías» | `reportGuarantees` |
| F | Gastos y gestiones | Gastos › Reporte (también desde cliente y crédito) | `reportExpenses` |
| G | Inversiones: general, vigentes, capital por vencer, rendimientos por pagar y por inversionista | Inversiones › «Generar reporte» | `reportInvestments` |
| H | Mensual de obligaciones con inversionistas | Inversiones › «Generar reporte» › Mensual | `reportInvestments` |
| I | Estado de cuenta del inversionista: todas sus inversiones o una sola, con periodo, estatus, frecuencia y forma de pago | Inversionista › «Estado de cuenta», e Inversiones › «Estado de cuenta por inversionista» | `reportInvestorStatement` |
| J | Conciliación bancaria (hojas Resumen, Conciliados, Pendientes y Diferencias) | Conciliación › «Exportar Excel» | `reportReconciliation` |
| K | Agenda de vencimientos | Agenda › Reporte | `reportAgenda` |

## Filtros por persona y por atributo

`reportFilterFields(s, kinds, consolidado)` en `builders.ts` arma los selectores de filtro.

| Clase | Filtra | Reportes |
|---|---|---|
| `company` | Empresa, en el consolidado | Cartera, Inversiones, Garantías |
| `client` | Un cliente (todos sus créditos) | Cartera, Garantías, Gastos |
| `investor` | Un inversionista (todas sus inversiones) | Inversiones, incluido el reporte mensual |
| `person` | Cliente o inversionista | Agenda de vencimientos |
| `creditType`, `mode`, `channel` | Tipo, modalidad y forma de pago del crédito | Cartera, historial del cliente, Garantías, Gastos |
| `frequency`, `channel` | Frecuencia del rendimiento y forma de pago de la inversión | Inversiones y estado de cuenta del inversionista |

- Las listas solo muestran personas con operaciones.
- Con más de 12 opciones, el selector añade un buscador que ignora los acentos.
- Si un reporte necesita una persona y no se elige ninguna, la vista previa lo indica y la exportación se desactiva.
- Los filtros aplicados aparecen en el encabezado del PDF y del XLSX.

## Convenciones

- **Formato:** MXN con 2 decimales y separador de miles; fechas DD/MM/AAAA.
- **Empresa:**
  - Cada reporte indica empresa, usuario, fecha de corte y filtros aplicados.
  - En el consolidado los reportes son informativos y se separan por empresa cuando aplica.
- **Montos de Access:** se reportan tal como se migraron (ver `VALIDACION_FINANCIERA.md`).

## Agregar un reporte nuevo

1. Escribir un constructor en `builders.ts` que devuelva un `ReportDoc`. Define:
   - `sections`: columnas tipadas (`money`, `date`, `text`, `number`, `pct`) y filas.
   - `kpis`.
   - `filters`.
2. Abrir `ReportModal` con `build={(o, meta) => miReporte(state, o, meta)}`.
3. No dar formato a los importes dentro del constructor: el motor lo hace según el tipo de columna.
