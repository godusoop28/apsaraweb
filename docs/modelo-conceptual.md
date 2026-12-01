# Modelo conceptual de la demostración

Modelo **visual normalizado propuesto** (`src/lib/types.ts`). No es el esquema definitivo de MySQL ni una reproducción del esquema heredado de Access.

## Principios
- Toda entidad operativa tiene `companyId` (`apsara` | `ashir`) y un `legacyId` opcional ilustrativo.
- Los `legacyId` **no son únicos** entre empresas (la demo repite a propósito "1001", "101", etc.).
- IDs internos únicos; claves y folios con prefijo de empresa (`AP-`, `AS-`).
- Importes en **centavos enteros**; formato monetario MXN.
- Conceptos siempre separados: capital, interés ordinario, moratorio, GPS, seguro, gastos, otros, IVA, retención.
- Campos fiscales opcionales: importe base, IVA, retención, bruto y neto separados.
- El consolidado es una vista de lectura: `scopeState()` filtra todo por empresa activa.

## Entidades

| Entidad propuesta | En la demo | Notas |
|---|---|---|
| Company | `CompanyProfile` | Perfil provisional: caja, campos fiscales, retenciones, factores ilustrativos, prefijo de folios |
| Client | `Client` | Generales, persona física/moral, situación familiar |
| RelatedPerson | `RelatedPerson` | Tipo de relación: Aval, Segundo titular, Obligado solidario, Otra (por clasificar) |
| ClientReference | `ClientReference` | Hasta 3 |
| EmploymentProfile / EconomicProfile | idem | Laboral y económica |
| ClientDocument | `ClientDocument` | Estados: Disponible, Pendiente, En revisión, No aplica |
| Credit / CreditCondition | `Credit` | Condiciones embebidas en la demo |
| CreditPlan | catálogo `planes-credito` | Equivalencia con modalidad pendiente |
| CreditRenewal | `CreditRenewal` | Simulación, no altera saldos |
| ScheduledConcept / Installment | `Installment` (`kind`) | Incluye `vatCents`/`vatPaidCents` |
| Guarantee / VehicleGuarantee | `Guarantee` + `VehicleDetails` | Varias por crédito |
| Collection / CollectionAllocation | `Collection` + `Allocation` | Pago a saldo, moratorio e IVA por partida; reversa rastreable |
| Investor / InvestorBeneficiary | idem | Beneficiarios con porcentaje |
| Investment / InvestmentCondition | `Investment` | |
| InvestmentInstallment | calculado (`investmentSchedule`) | Ilustrativo |
| InvestmentPayment / Allocation | `InvestmentMovement` | Bruto, IVA, retención, neto |
| Bank / FinancialAccount | idem | Ficticios, enmascarados |
| FinancialMovement | **derivado** (`financialMovements()`) | Cada operación una sola vez; no se duplica en totales |
| CashMovement / CashCut | idem | Sólo empresa con caja habilitada |
| DocumentRecord | idem | Categorías: expedientes, contratos, recibos, estados, cortes |
| AuditEvent | idem | Incluye empresa y resultado (incl. *Rechazado*) |
| User / Permission | `DemoUser` / `PermissionMatrix` | Empresas asignadas + acceso a consolidado |
| MigrationValidation | `src/features/migration/data.ts` | Datos demostrativos |

## Relaciones principales
```
Company 1─* Client 1─* Credit 1─* Installment
                         ├─* Guarantee (VehicleDetails?)
                         ├─* RelatedPerson
                         └─* Collection 1─* Allocation ─→ Installment
Company 1─* Investor 1─* Investment 1─* InvestmentMovement
Company 1─* Bank 1─* FinancialAccount ←─ Collection / InvestmentMovement (transferencia)
Company 1─* CashMovement (sólo si cashEnabled) · CashCut
FinancialMovement = vista derivada de Collection + Credit (desembolso) + InvestmentMovement + CashMovement sin origen
```

## Persistencia de la demo
`localStorage` con clave versionada `apsara-demo-state-v4`; versiones anteriores se descartan automáticamente. Preferencias (empresa, forma de pago, menú) en `apsara-demo-prefs-v2`.
