# Apsara — Gestión Financiera (prototipo visual)

Demostración navegable de alta fidelidad para presentar a los socios de Apsara cómo se modernizaría su sistema actual en Microsoft Access.

> **Alcance:** solo frontend en Next.js con **datos 100 % ficticios**. No hay backend, base de datos, autenticación real, conexiones bancarias ni mensajería. Toda acción financiera es una **simulación local** en el navegador. La arquitectura definitiva que se ofreció comercialmente es **Flutter + Spring Boot + MySQL**. Este proyecto sirve para validar el diseño antes de ese desarrollo.

## Ejecutar

```bash
npm install
npm run dev      # http://localhost:3000 (abre en /dashboard)
npm run build    # build de producción
npm run start
npm run lint
npx tsc --noEmit # verificación de tipos
```

Requiere Node 20 o superior.

## Stack

Next.js 15 (App Router) · TypeScript estricto · Tailwind CSS v4 · Radix Dialog (modales y drawers accesibles) · lucide-react · Recharts. Las fuentes Lora e Inter se sirven desde el propio sitio con `next/font`, así que no dependen de un CDN durante la demo.

## Rutas

| Módulo | Rutas |
|---|---|
| Acceso (opcional) | `/login` |
| Panel ejecutivo | `/dashboard` |
| Créditos | `/creditos`, `/creditos/nuevo`, `/creditos/[id]?tab=registro\|cuotas\|estado-cuenta\|movimientos\|contratos`, `/creditos/[id]/cuotas` |
| Clientes | `/clientes` (`?nuevo=1` abre alta), `/clientes/[id]` |
| Garantías | `/garantias` |
| Cobranza | `/cobranza?tab=pendientes\|cobros`, `/cobranza/nuevo?credito=cr01`, `/cobranza/[id]`, `/vencimientos` |
| Inversiones | `/inversiones?tab=inversionistas\|inversiones`, `/inversiones/nueva`, `/inversiones/[id]`, `/inversiones/movimientos` |
| Caja | `/caja`, `/caja/corte?fecha=AAAA-MM-DD` |
| Documentos | `/documentos`, `/documentos/[tipo]--[id]` (por ejemplo `estado-credito--cr01`) |
| Reportes | `/reportes`, `/reportes/[cartera\|vencidos\|cobros\|vencimientos\|inversiones\|rendimientos\|movimientos\|intereses\|corte]` |
| Configuración | `/configuracion/usuarios`, `/permisos`, `/bitacora`, `/respaldo` |
| Fuera de alcance | `/mejoras` (comisiones, integración administrativa, WhatsApp) |

## Datos y estado

- Los fixtures son deterministas, con fecha de corte fija **25 nov 2026** (`src/lib/demo-data.ts`). Incluyen 24 créditos, 18 clientes, 13 garantías, 9 inversionistas, 12 inversiones y más de 100 cobros, además de caja, documentos y bitácora.
- Los importes se guardan en centavos y se muestran con `Intl.NumberFormat('es-MX', MXN)`.
- Los cobros, altas, retiros y cortes simulados se guardan en `localStorage` (clave `apsara-demo-state`, versionada).
- **Restablecer la demo:** avatar «Operador demo» › *Restablecer demostración*.
- Casos de ejemplo de la guía:
  - **CR-D001:** capital vencido $5,000, interés vencido $2,000 y moratorio $300. Al aplicar el botón «Cargar ejemplo de la guía» se registra un cobro de $3,100 y el saldo de capital pasa de $90,000 a $88,000.
  - **INV-D001:** $250,000 de capital inicial, retiro de $50,000, capital vigente de $200,000 y rendimiento de muestra de $3,500.
  - **Caja 25/11:** saldo inicial $35,000, entradas $10,000 y salidas $5,000. Con el cobro en efectivo de $3,100 las entradas suben a $13,100 y el saldo final a $43,100.

## Fidelidad con el sistema actual (grabación del 25/11/2026)

- **Tabla de clientes/créditos:** mismas columnas (clave, fecha, monto, plazo, tasa, int. mensual, vencimiento, renovación, préstamo, pagos de capital e interés, saldo), filas en rojo (mora) o verde (liquidado), totales y «Part. %».
- **Expediente:** bloques Cliente y Crédito, botones Actualizar / Recordatorio / Ajuste de intereses, observaciones generales y de cobranza, las cinco pestañas y la barra de saldos (inicial, pagado, pendiente, vencido, moratorios).
- **Cuotas y vencimientos:** rejilla de conceptos (concepto, importe, pagos, frec, fcha pag, tasa int, int morat) y las tres modalidades.
- **Estado de cuenta impreso:** bloques Datos del cliente, Datos del préstamo y Situación actual.
- **Cobro:** folio, fechas, estatus, saldos pendientes, conceptos no programados, forma de pago, banco, referencia y botón «Láser».
- **Inversores:** expediente con bloques Inversor e Inversión, calendario Capital + Rend. 1…n con leyenda (pagados / vencidos / por pagar) y estado de cuenta impreso.
- **Listados de cobros y pagos a inversionistas**, y el reporte «Intereses pendientes de cobro» en matriz mensual.

## Responsivo

El diseño se adapta a escritorio (1920, 1440 y 1280), tableta (1024 y 820) y celular (390). En celular el menú lateral pasa a un cajón, el contexto se elige con un selector, las tablas se desplazan dentro de su contenedor y los documentos tamaño carta se reducen para verse completos.

## Acciones simuladas

Registro de cobros (efectivo o transferencia), alta de crédito, cliente, garantía, inversionista e inversión, pago de rendimiento, retiro de capital, corte de caja, edición de permisos y usuarios, y exportación CSV (UTF-8 con BOM, compatible con Excel). Los documentos se imprimen con `@media print` en tamaño carta y llevan la marca «DOCUMENTO DE DEMOSTRACIÓN — SIN VALIDEZ».

Más detalle en [`docs/scope.md`](docs/scope.md) y en el guion de presentación [`docs/demo-script.md`](docs/demo-script.md).
