# Guía de conciliación bancaria

Pantalla: **Tesorería › Conciliación bancaria** (`/tesoreria/conciliacion`).

Permisos (módulo «Conciliación bancaria»):

- **consultar:** ver la conciliación.
- **registrar:** importar el estado de cuenta, confirmar, deshacer y clasificar líneas.
- **autorizar:** cerrar el periodo.

## Flujo

1. **Elegir cuenta y periodo.** La conciliación siempre se hace por cuenta. Una cuenta de ASHIR nunca se mezcla con APSARA.
2. **Importar el CSV del banco** en 5 pasos:
   1. **Archivo:** .csv o .txt de hasta 2 MB y 5000 renglones. Si el mismo archivo ya se importó en la cuenta (mismo SHA-256), se rechaza.
   2. **Formato:**
      - Separador: coma, punto y coma, tabulador o barra.
      - Formato de fecha: DD/MM/AAAA, DD-MM-AAAA, AAAA-MM-DD o MM/DD/AAAA.
      - Si el primer renglón es encabezado.
      - Si los importes usan coma decimal.
   3. **Columnas:**
      - Obligatorias: fecha y concepto.
      - Opcionales: referencia y saldo.
      - Importe: columnas separadas de depósito y retiro, o una sola columna con signo. Los negativos entre paréntesis se reconocen.
   4. **Vista previa:** muestra las líneas válidas, las inválidas (con el motivo) y las ya importadas. Las ya importadas se detectan por huella: cuenta, fecha, importes, referencia, concepto y número de ocurrencia.
   5. **Resultado:** las líneas válidas quedan como «Pendiente». El mapeo se guarda y se propone en la siguiente importación.
3. **Revisar cada línea** (panel lateral):
   - **Comparación:** banco y sistema lado a lado.
   - **Sugerencia:** se propone un candidato con mismo importe exacto y misma dirección, dentro de ±5 días; una referencia coincidente suma puntaje.
     - Si dos candidatos empatan, **no se sugiere ninguno**.
     - **Ninguna coincidencia se confirma sola.**
   - **Importe distinto:** también se puede elegir un movimiento con importe cercano (±2 % o ±$1.00). Al confirmarlo, la línea queda como «Diferencia detectada».
   - **Sin coincidencia:** la línea se clasifica como «No identificado», «Requiere revisión» o «Pendiente», con clasificación y notas.
   - **Cobros:** la conciliación **nunca crea cobros**. Si el depósito corresponde a un cobro no registrado, se registra primero en Cobranza y después se concilia.
   - **Deshacer:** una línea conciliada vuelve a «Pendiente».
4. **Cerrar el periodo:** guarda una fotografía con líneas, conciliadas, pendientes, depósitos, retiros, diferencia, usuario y notas. Queda en el historial.
5. **Exportar:** XLSX con las hojas Resumen, Conciliados, Pendientes y Diferencias (también en PDF).

## Movimientos del sistema que participan

Los de la cuenta seleccionada:

- cobros con esa cuenta;
- movimientos de inversión con esa cuenta;
- movimientos del libro de bancos: los capturados en el sistema, las salidas de gastos por transferencia y el libro histórico de Access (tabla `Movimientos`).

Los movimientos cancelados no participan.

## Estatus

| Estatus | Significado |
|---|---|
| Pendiente | Importada, sin revisar |
| Conciliado | Confirmada contra un movimiento con el mismo importe |
| Diferencia detectada | Confirmada contra un movimiento con otro importe |
| No identificado | Sin movimiento en el sistema; con nota |
| Requiere revisión | Se debe aclarar con el banco o con contabilidad |

## Pendiente con la empresa

- El CSV oficial de cada banco. El mapeo es configurable, pero hay que probarlo con archivos reales.
- La regla de conciliación de comisiones e IVA bancario.
