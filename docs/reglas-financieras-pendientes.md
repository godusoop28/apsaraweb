# Reglas financieras pendientes de confirmación

Este documento lista cada regla de negocio que el prototipo **no** conoce con certeza. El prototipo muestra simulaciones matemáticas para que se entienda la experiencia de uso, pero **ninguna fórmula de `src/lib/schedule.ts` ni de `src/lib/selectors.ts` es definitiva**. No se rellenaron vacíos inventando reglas.

Para cada regla se indica: qué está documentado, qué muestra la demo, qué falta confirmar, qué evidencia se necesita y qué casos de prueba hay que preparar.

> Fuente documentada: reunión del 25/11/2026 (minuta y grabación con el sistema Access en pantalla) y el megaprompt V2. Nada proviene de bases de datos reales.

---

## 1. Modalidades de crédito
- **Documentado:** existen tres modalidades operativas: intereses normales, saldos insolutos y pagos fijos.
- **Demo:** `buildSchedule` genera tablas ilustrativas: interés sobre capital original (normales), interés sobre saldo (insolutos) y cuota nivelada (fijos).
- **Falta confirmar:** fórmula exacta de cada modalidad, tratamiento de la última cuota y créditos "a medida".
- **Evidencia:** consultas y macros de Access que generan la tabla; tres expedientes reales con su tabla impresa (uno por modalidad), proporcionados por el cliente.
- **Casos de prueba:** mismo monto/plazo/tasa en las tres modalidades; comparar al centavo contra Access.

## 2. Códigos de producto (planes)
- **Documentado:** en Access existen claves de plan (p. ej. PF100/PF200/PF300).
- **Demo:** se muestran como "PLAN-A/B/C (ejemplo)"; el catálogo marca la relación como pendiente.
- **Falta confirmar:** si cada clave corresponde a una modalidad o a otra cosa (tasa, producto comercial).
- **Evidencia:** catálogo de planes y su uso en consultas.
- **Casos:** un crédito por cada clave existente.

## 3. Base de cálculo de interés
- **Documentado:** tasas mensuales y anuales.
- **Demo:** tasa anual ÷ 12; sin días reales ni año comercial.
- **Falta confirmar:** año de 360/365, días exactos vs. meses, tasa con o sin IVA.
- **Evidencia:** fórmula de Access y un estado de cuenta real.
- **Casos:** crédito con tasa anual y otro con tasa mensual; meses de 28, 30 y 31 días.

## 4. Periodicidades
- **Documentado:** mensual.
- **Demo:** sólo mensual; quincenal aparece deshabilitada "por validar".
- **Falta confirmar:** si existen quincenales, semanales u otras.
- **Evidencia:** catálogo de frecuencias.
- **Casos:** un crédito por periodicidad existente.

## 5. Redondeos
- **Demo:** redondeo al centavo por partida (`Math.round`), ajuste en la última cuota.
- **Falta confirmar:** redondeo por partida o por total, al peso o al centavo, dónde se absorbe la diferencia.
- **Evidencia:** tabla de Access con montos no redondos.
- **Casos:** monto $100,000.01, plazo 7.

## 6. Prorrateos
- **Documentado:** en cobranza aparecen "intereses prorrateados" como concepto no programado.
- **Demo:** importe fijo de ejemplo marcado "regla por validar".
- **Falta confirmar:** cuándo se prorratea (primer periodo, liquidación) y cómo.
- **Evidencia:** expediente con prorrateo.
- **Casos:** crédito iniciado a mitad de mes.

## 7. Fechas de corte
- **Demo:** fecha de corte única fija `2026-11-25` (`CUTOFF`) usada por todas las pantallas.
- **Falta confirmar:** si el corte es diario, fin de mes, o por fecha de consulta; hora de corte de caja.
- **Evidencia:** reportes de Access con su fecha de corte.
- **Casos:** consulta el día de un vencimiento y el día siguiente.

## 8. Intereses moratorios
- **Documentado:** existe tasa moratoria y moratorio por partida vencida.
- **Demo:** valor **ilustrativo** (saldo × tasa × meses × factor) en los fixtures; no se recalcula.
- **Falta confirmar:** base (capital, cuota o saldo vencido), días de gracia, capitalización, tope.
- **Evidencia:** cobros con moratorio y estado de cuenta.
- **Casos:** partida vencida 1, 15, 31 y 90 días.

## 9. Pagos parciales
- **Demo:** se permiten; una partida sólo queda "Pagada" si no conserva saldo, moratorio ni IVA (corrección respecto al prototipo anterior).
- **Falta confirmar:** si un pago parcial genera nuevo moratorio sobre el resto y cómo se muestra.
- **Casos:** pagar 50 % de una cuota vencida.

## 10. Orden de aplicación de pagos
- **Documentado:** en la reunión el operador distribuye el pago manualmente ("puedo manipularlo").
- **Demo:** distribución 100 % manual por partida (saldo / moratorio / IVA); nada se aplica automáticamente a capital.
- **Falta confirmar:** si existe un orden sugerido (moratorio → IVA → interés → capital) y si se puede alterar.
- **Evidencia:** procedimiento del operador; cinco cobros reales.
- **Casos:** pago insuficiente para cubrir lo vencido.

## 11. Renovaciones
- **Demo:** sección visual con fecha, importe, nuevas tasas y condiciones anterior/nueva; **no** modifica saldos ni historial.
- **Falta confirmar:** si se liquida el crédito anterior y se abre uno nuevo, qué pasa con intereses y moratorios, folios.
- **Evidencia:** expediente renovado antes/después.
- **Casos:** renovación con saldo vencido y sin él.

## 12. Liquidaciones anticipadas
- **Demo:** "Liquidación ilustrativa" = capital pendiente + conceptos vencidos + moratorios + IVA vencido. **No incluye intereses futuros.**
- **Falta confirmar:** intereses del periodo en curso, penalización, descuentos, comisiones.
- **Evidencia:** política y un finiquito real.
- **Casos:** liquidar a mitad de periodo.

## 13. Aforo
- **Documentado:** "valor de la garantía contra el préstamo".
- **Demo:** dos relaciones ilustrativas: valor de garantías vigentes ÷ monto original y ÷ saldo de capital.
- **Falta confirmar:** numerador (¿garantías liberadas?), denominador, umbrales.
- **Evidencia:** política de garantías.
- **Casos:** crédito con varias garantías, una liberada.

## 14. Rendimientos de inversiones
- **Demo:** capital vigente × tasa mensual × meses del periodo; rendimientos pendientes estimados.
- **Falta confirmar:** base (capital inicial o vigente), días, capitalización, pago al vencimiento.
- **Evidencia:** recibos de rendimiento y estados de cuenta.
- **Casos:** inversión mensual, trimestral y al vencimiento; con retiro parcial a mitad de periodo.

## 15. Retiros de capital
- **Demo:** no se permite retirar más capital que el vigente; retiro parcial y total.
- **Falta confirmar:** preaviso, penalización, efecto en el rendimiento del periodo.
- **Casos:** retiro total antes del vencimiento.

## 16. IVA
- **Documentado:** una de las bases tiene columnas de IVA en conceptos y movimientos; la otra no.
- **Demo:** IVA como campo **opcional** por perfil de empresa (ASHIR provisional), importe base e IVA separados. Sin porcentaje definido; captura manual o factor "ilustrativo" que el usuario escribe en Catálogos.
- **Falta confirmar:** qué conceptos llevan IVA, base, tasa, empresa a la que aplica.
- **Evidencia:** opinión contable del cliente.
- **Casos:** cobro de interés con y sin IVA.

## 17. Retenciones
- **Documentado:** diferencias en retenciones de inversiones entre empresas.
- **Demo:** bruto, retención y neto separados; retención capturada manualmente (importes de ejemplo, no calculados).
- **Falta confirmar:** cuándo aplica, a quién, porcentaje y constancias.
- **Evidencia:** opinión contable y recibos.
- **Casos:** persona física vs. moral.

## 18. Cancelaciones
- **Demo:** "Revertir (simulación)": el cobro queda como *Revertido*, se restituyen saldos y, si fue en efectivo, se registra salida compensatoria en caja. No se borra historial.
- **Falta confirmar:** quién autoriza, plazo, si se reutiliza el folio, documentos.
- **Casos:** reversa del mismo día y de días anteriores (con corte cerrado).

## 19. Movimientos de caja
- **Demo:** caja física sólo para la empresa con caja habilitada (APSARA, provisional). Efectivo entra/sale de caja; transferencia no. Traspasos caja↔banco ficticios.
- **Falta confirmar:** fondeos, depósitos, gastos menores, quién autoriza ajustes.
- **Evidencia:** cortes de caja reales y estados bancarios.
- **Casos:** corte con diferencia.

## 20. Movimientos bancarios
- **Demo:** saldos simulados por cuenta (saldo inicial ficticio + movimientos de la demo). Sin conexión bancaria ni SPEI.
- **Falta confirmar:** partidas y cuentas asociadas (cantidad distinta por empresa), conciliación bancaria.
- **Casos:** cobro por transferencia a cuenta incorrecta.

## 21. Definición de saldos
- **Demo:** se separan siempre capital, interés ordinario, moratorio, GPS, seguro, gastos, otros, IVA y retenciones (corrección de `selectors.ts`: GPS ya no cuenta como interés).
- **Falta confirmar:** qué entiende el cliente por "saldo", "saldo vencido", "préstamo" y "pago requerido".
- **Casos:** comparar los indicadores del panel contra los reportes de Access.

## 22. Conciliación histórica
- **Demo:** pantalla de conciliación con diferencias **ficticias**.
- **Falta confirmar:** periodo a migrar, tolerancias, quién firma la conciliación.
- **Evidencia:** saldos de cierre aprobados por el cliente.
- **Casos:** ver `docs/plan-migracion.md`.
