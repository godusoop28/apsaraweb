# Documentos oficiales de Word (APSARA / ASHIR)

Generación automática de los formatos de Word entregados por la empresa, con los datos del expediente. Sustituye la combinación de correspondencia de Access: no se ejecutan macros, no se usa Access y no se reconstruyen los documentos desde cero. El sistema llena **la copia normalizada del Word original**.

## 1. Inventario

| Formato | APSARA | ASHIR |
|---|---|---|
| Solicitud de crédito · persona física | CRED P FISICA.docm | CRED P FISICA.docm |
| Solicitud de crédito · persona moral | CRED P MORAL.docm | CRED P MORAL.docm |
| Pagaré | PAGARÉ.docm | PAGARÉ.docm |
| Contrato de compraventa de vehículo | CONT COMPRA-VENTA.docm | CONT COMPRA-VENTA.docm |
| Autorización de entrega de efectivo | AUT ENT EFECTIVO.docm | AUT ENT EFECTIVO.docm |
| Recibo de efectivo (disposición de préstamo) | RECIBO DE EFECTIVO.docm | RECIBO DE EFECTIVO.docm |
| Solicitud de inversión | INVERSION.docm | INVERSION.docm |
| Contrato de mutuo con interés | CONT DE MUTUO.docx | CONT DE MUTUO.docx |

Son 16 formatos (8 por empresa). **Vienen incluidos en el sistema**: la API trae la copia normalizada de cada Word (carpeta `templates/` de apsaraapi, sin macros, sin conexión a Access, sin datos residuales y con las identificaciones del cuerpo sustituidas por imágenes en blanco) y al arrancar los instala como plantilla **Oficial** en cada empresa que todavía no la tenga. No hay que incorporarlos ni aprobarlos: desde el primer momento se pueden generar los documentos. Los originales `.docm/.docx` no se guardan; sólo su huella SHA-256.

La empresa entregó un único contrato de compraventa (ASHIR CONT COMPRA-VENTA.docm). No menciona a la empresa y sus partes fijas son las mismas que en los pagarés de ambas, así que APSARA usa ese mismo formato.

Un administrador puede seguir incorporando una versión nueva desde *Configuración › Plantillas* (queda pendiente de aprobación hasta que la apruebe); si la empresa ya tiene una plantilla oficial incorporada a mano, el arranque no la sustituye.

Para actualizar los formatos de fábrica: `npx tsx tools/bundle-templates.ts <carpeta con los Word>` en apsaraapi, y desplegar.

## 2. Dónde se genera cada documento

| Formato | Ubicación |
|---|---|
| Solicitudes de crédito (PF / PM según el cliente) | Ficha del cliente › «Generar solicitud de crédito» (elegir el crédito) · Crédito › Contratos y documentos · Documentos |
| Pagaré | Crédito › Contratos y documentos · Documentos |
| Compraventa | Garantías › detalle de un vehículo · Crédito › Contratos y documentos · Documentos |
| Autorización y recibo de efectivo | Caja › fila de desembolso · Crédito › Contratos y documentos · Documentos |
| Solicitud de inversión y contrato de mutuo | Ficha del inversionista · Inversión › Contratos y documentos · Documentos |
| Historial, descarga y cancelación | Documentos › Formatos oficiales de Word · historial del expediente |

## 3. Flujo

1. **Formatos de fábrica**: instalados como oficiales al arrancar la API (ver §1). **Incorporar una versión nueva** (Plantillas › Incorporar): la API normaliza el Word: retira macros (vbaProject), la conexión de combinación a Access, comentarios, metadatos y los valores residuales del último registro combinado; sustituye cada campo por un marcador; valida que todos los campos tengan equivalencia y que estén los obligatorios. Rechaza un formato de otra empresa (por su consulta de Access). Se guarda la copia normalizada y sólo la huella SHA-256 del original.
2. La plantilla queda **Borrador · Pendiente de aprobación**: genera documentos **«Prueba sin validez»** con leyenda roja.
3. **Aprobar** (sólo administrador, sin problemas técnicos y con nota de autorización): la versión pasa a **Oficial**. Cada nueva carga crea una versión nueva; los documentos ya emitidos conservan la suya.
4. **Generar**: se elige el expediente (por identificador, nunca por nombre) y, si aplica, el vehículo, la entrega de efectivo, el aval o la versión de condiciones. Vista previa del Word real → Generar → descarga Word (y PDF si el servidor tiene conversor).
5. Con plantilla oficial, textos fijos del machote que contradicen el expediente (ver §4 bis), faltantes obligatorios, calendario **pendiente de validar**, tasas no mensuales, más de dos beneficiarios o entrega no registrada **bloquean** la emisión.

Generar, descargar, imprimir o cancelar un documento **no modifica** saldos, calendarios, cobros, caja ni el expediente. Cancelar es sólo documental y exige motivo.

## 4. Datos que captura el usuario (manuales)

**Todos los campos de todos los formatos se pueden editar a mano** en la ventana «Generar documento»: se llenan con los datos del expediente y el usuario puede corregir cualquiera (o completar los que falten). La corrección sólo aplica a ese documento —el expediente, los saldos y los calendarios no cambian— y queda guardada en el historial del documento. Si se cambia un dato financiero (monto, tasa, fechas del crédito) se muestra una advertencia con el valor del expediente. Importes, fechas, tasas y números se validan en el servidor.

Campos que no existen en el expediente y siempre se capturan:

| Formato | Campo | Motivo |
|---|---|---|
| Compraventa | Precio, importe del pago, fecha del pago, fecha de firma | En el machote eran texto fijo ($000,000.00 / DD de MMMM de YYYY); no se suponen iguales al crédito ni al valor de la garantía |
| Mutuo | Representante del mutuario | Access imprimía el asesor comercial; el sistema no lo usa: debe capturarse el representante confirmado por la empresa |
| Pagaré | Fecha de suscripción (editable) | En Access casi nunca se capturó; se propone la fecha del crédito |
| Mutuo | Fecha de firma (editable) | Se propone la fecha de la inversión |
| Autorización | Fecha e importe (editables) | Se toman de la entrega seleccionada o del crédito |

La API vuelve a resolver el documento desde el expediente más las correcciones capturadas y verifica un resumen de los datos antes de registrarlo.

## 4 bis. Imágenes y textos fijos de los machotes

**Identificaciones incrustadas.** El pagaré (3 imágenes) y la compraventa (2) de ambas empresas traían en el cuerpo identificaciones (INE/pasaporte) de operaciones anteriores, con capa HD Photo. Al incorporar la plantilla, la API:

- conserva las imágenes de encabezados y pies (logotipos);
- sustituye las del cuerpo por una imagen en blanco del mismo tamaño de dibujo, retira la capa HD, el texto alternativo y los títulos;
- revisa comentarios, revisiones, propiedades y objetos incrustados (`word/embeddings`, ActiveX), y valida que el XML resultante sea correcto;
- deja la observación para que **la empresa apruebe** la sustitución. No se insertan identificaciones ficticias ni la del cliente.

El servidor **rechaza** (HTTP 423) la vista previa y la generación, también de prueba, si una plantilla conserva imágenes del cuerpo sin sanitizar.

**Textos fijos que pueden contradecir el expediente.** Ningún machote se modificó. La emisión **oficial** se bloquea (el borrador sigue disponible) cuando:

- la solicitud de crédito imprime «Forma de pago: Efectivo» y el crédito está registrado como transferencia;
- imprime «Garantía o Aval: Sí» y el crédito no tiene garantías ni aval;
- la autorización o el recibo de efectivo se piden para un crédito por transferencia sin una salida de caja seleccionada.

## 5. PDF

La conversión usa LibreOffice (`soffice --headless`) en el servidor, con:

- una conversión a la vez;
- perfil y archivos temporales propios, que se eliminan siempre;
- límite de 90 s;
- sin shell;
- validación de la cabecera `%PDF-`.

No se envían documentos a servicios externos ni se reconstruyen con jsPDF.

**Estado en producción: PENDIENTE.** El servicio de Render usa el runtime nativo de Node en el plan gratuito (512 MB), donde no se puede instalar LibreOffice. Para habilitarlo hace falta:

- cambiar el servicio a Docker, con una imagen que incluya LibreOffice y las fuentes Calibri/Carlito;
- disponer de un plan con más memoria (LibreOffice usa unos 150–250 MB por conversión);
- tolerar un arranque en frío más lento.

Esto requiere autorización de la empresa porque cambia el alojamiento. Mientras tanto, el sistema indica «PDF no disponible» y entrega el Word, que es fiel al original y se puede imprimir o guardar como PDF desde Word.

La prueba automática de conversión real se ejecuta sólo donde LibreOffice está instalado; si no lo está, se reporta como *omitida*. En la revisión visual de los 16 formatos se usó Microsoft Word.

## 6. Almacenamiento y permisos

- Plantillas y documentos generados: tabla `file_blobs` (sin migración nueva). Los documentos generados no se mezclan con los adjuntos del expediente.
- Incorporar y aprobar: *Plantillas / administrar*. Generar: *Documentos / crear* y consultar el módulo del expediente. Descargar: *Documentos / consultar*. Cancelar: *Documentos / cancelar*.
- Cada empresa sólo ve y genera con sus plantillas y expedientes; en vista consolidada no se genera.

## 7. Diferencias intencionales frente a Access

- Cantidad con letra correcta para montos de un millón o más («Un millón quinientos mil pesos», donde Word producía «Uno millones Quinientos mil»).
- La fórmula de tasa del contrato de mutuo, que en Word daba «Expression is faulty», se sustituye por el valor con formato «0.00 %».
- Se corrigió el artefacto tipográfico «bajo MERGEprotesta» de la solicitud de persona física de APSARA, y la concatenación literal del domicilio en la compraventa de ASHIR. No se modificó ninguna cláusula.

- Compraventa: la empresa entregó un solo formato (el de ASHIR) y ambas empresas lo usan (ver §1).

## 8. Matriz de campos

### Solicitud de crédito · persona física (`solicitud-credito-pf`)

- Archivos de la empresa: APSARA: APSARA CRED P FISICA.docm · ASHIR: ASHIR CRED P FISICA.docm
- Origen: expediente de crédito (persona física) · Consulta Access: ApsaraContratos / AshirContratos
- Dónde se genera: Cliente (persona física); Crédito › Contratos y documentos

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Fecha | Fecha del préstamo | Financiero | Sí | Sí | Crédito · fecha de otorgamiento | ApsaraContratos/AshirContratos.Fecha (Clientes.Fecha) |
| Plazo | Plazo (meses) | Financiero | Sí | Sí | Crédito · plazo | ApsaraContratos/AshirContratos.Plazo |
| Monto | Monto del préstamo | Financiero | Sí | Sí | Crédito · monto otorgado | ApsaraContratos/AshirContratos.Monto |
| TasaInteres | Tasa de interés mensual | Financiero | Sí | Sí | Crédito · tasa ordinaria (mensual) | ApsaraContratos/AshirContratos.TasaInteres |
| IntMoratorio | Interés moratorio mensual | Financiero | Sí | Sí | Crédito · tasa moratoria (mensual) | ApsaraContratos/AshirContratos.IntMoratorio |
| Nombre | Nombre | Automático | Sí | Sí | Cliente · nombre | ApsaraContratos/AshirContratos.Nombre |
| Clave | Clave del expediente | Automático | Sí | Sí | Crédito · clave original (Access) | ApsaraContratos/AshirContratos.Clave |
| FchaNac | Fecha de nacimiento | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.FchaNac |
| EdoCivil | Estado civil | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.EdoCivil |
| LugarNac | Lugar de nacimiento | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.LugarNac |
| Conyuge | Cónyuge | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.Conyuge |
| CURP | CURP | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.CURP |
| RegMat | Régimen matrimonial | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.RegMat |
| RFC | RFC | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.RFC |
| DepEco | Dependientes económicos | Automático | No | Sí | Cliente | ApsaraContratos/AshirContratos.DepEco |
| Direccion | Dirección | Automático | Sí | Sí | Persona · domicilio (calle y número) | ApsaraContratos/AshirContratos.Direccion |
| Colonia | Colonia | Automático | No | Sí | Persona · domicilio (colonia) | ApsaraContratos/AshirContratos.Colonia |
| Municipio | Municipio | Automático | Sí | Sí | Persona · domicilio (municipio) | ApsaraContratos/AshirContratos.Municipio |
| Estado | Estado | Automático | Sí | Sí | Persona · domicilio (estado) | ApsaraContratos/AshirContratos.Estado (Estados.Estado) |
| CP | Código postal | Automático | No | Sí | Persona · domicilio (C.P.) | ApsaraContratos/AshirContratos.CP |
| TelCasa | Teléfono de casa | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.TelCasa |
| TelTrabajo | Teléfono de trabajo / fijo | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.TelTrabajo |
| TelMovil | Teléfono móvil | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.TelMovil |
| Whats | WhatsApp | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.Whats |
| Mail | Correo | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.Mail |
| Formacion | Formación | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.Formacion |
| Empresa | Empresa | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.Empresa |
| Ocupacion | Ocupación | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.Ocupacion |
| Giro | Giro | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.Giro |
| Talento | Talento | Automático | No | Sí | Cliente · perfil laboral (actividad) | ApsaraContratos/AshirContratos.Talento |
| DireccionEmp | Dirección del empleo | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.DireccionEmp |
| Experiencia | Experiencia | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.Experiencia |
| MunicipioEmp | Municipio del empleo | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.MunicipioEmp |
| SueldoAnual | Sueldo anual | Automático | No | Sí | Cliente · perfil económico | ApsaraContratos/AshirContratos.SueldoAnual |
| TelEmp | Teléfono del empleo | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.TelEmp |
| NombreRP1 | Referencia 1 · nombre | Automático | No | Sí | Cliente · referencia personal 1 | ApsaraContratos/AshirContratos.NombreRP1 |
| RelacionRP1 | Referencia 1 · relación | Automático | No | Sí | Cliente · referencia personal 1 | ApsaraContratos/AshirContratos.RelacionRP1 |
| AntiguedadRP1 | Referencia 1 · antigüedad | Automático | No | Sí | Cliente · referencia personal 1 | ApsaraContratos/AshirContratos.AntiguedadRP1 |
| EstadoRP1 | Referencia 1 · estado | Automático | No | Sí | Cliente · referencia personal 1 (domicilio) | ApsaraContratos/AshirContratos.EstadoRP1 |
| TelMovilRP1 | Referencia 1 · teléfono | Automático | No | Sí | Cliente · referencia personal 1 (teléfonos registrados) | ApsaraContratos/AshirContratos.TelMovilRP1 |
| NombreRP2 | Referencia 2 · nombre | Automático | No | Sí | Cliente · referencia personal 2 | ApsaraContratos/AshirContratos.NombreRP2 |
| RelacionRP2 | Referencia 2 · relación | Automático | No | Sí | Cliente · referencia personal 2 | ApsaraContratos/AshirContratos.RelacionRP2 |
| AntiguedadRP2 | Referencia 2 · antigüedad | Automático | No | Sí | Cliente · referencia personal 2 | ApsaraContratos/AshirContratos.AntiguedadRP2 |
| EstadoRP2 | Referencia 2 · estado | Automático | No | Sí | Cliente · referencia personal 2 (domicilio) | ApsaraContratos/AshirContratos.EstadoRP2 |
| TelMovilRP2 | Referencia 2 · teléfono | Automático | No | Sí | Cliente · referencia personal 2 (teléfonos registrados) | ApsaraContratos/AshirContratos.TelMovilRP2 |
| Nombre2 | Aval · nombre | Automático | No | Sí | Crédito · persona relacionada (aval) | ApsaraContratos/AshirContratos.Nombre2 |
| Direccion2 | Aval · dirección | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Direccion2 |
| CURP2 | Aval · CURP | Automático | No | Sí | Aval | ApsaraContratos/AshirContratos.CURP2 |
| Colonia2 | Aval · colonia | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Colonia2 |
| RFC2 | Aval · RFC | Automático | No | Sí | Aval | ApsaraContratos/AshirContratos.RFC2 |
| Municipio2 | Aval · municipio | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Municipio2 |
| TelMovil2 | Aval · teléfono móvil | Automático | No | Sí | Aval · contacto | ApsaraContratos/AshirContratos.TelMovil2 |
| Estado2 | Aval · estado | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Estado2 |
| Mail2 | Aval · correo | Automático | No | Sí | Aval · contacto | ApsaraContratos/AshirContratos.Mail2 |
| CP2 | Aval · código postal | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.CP2 |

Observaciones pendientes de confirmación:
- «Forma de pago: Efectivo» y «Garantía o Aval: Sí» son texto fijo del formato; no dependen del expediente.

### Solicitud de crédito · persona moral (`solicitud-credito-pm`)

- Archivos de la empresa: APSARA: APSARA CRED P MORAL.docm · ASHIR: ASHIR CRED P MORAL.docm
- Origen: expediente de crédito (persona moral) · Consulta Access: ApsaraContratos / AshirContratos
- Dónde se genera: Cliente (persona moral); Crédito › Contratos y documentos

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Fecha | Fecha del préstamo | Financiero | Sí | Sí | Crédito · fecha de otorgamiento | ApsaraContratos/AshirContratos.Fecha (Clientes.Fecha) |
| Plazo | Plazo (meses) | Financiero | Sí | Sí | Crédito · plazo | ApsaraContratos/AshirContratos.Plazo |
| Monto | Monto del préstamo | Financiero | Sí | Sí | Crédito · monto otorgado | ApsaraContratos/AshirContratos.Monto |
| TasaInteres | Tasa de interés mensual | Financiero | Sí | Sí | Crédito · tasa ordinaria (mensual) | ApsaraContratos/AshirContratos.TasaInteres |
| IntMoratorio | Interés moratorio mensual | Financiero | Sí | Sí | Crédito · tasa moratoria (mensual) | ApsaraContratos/AshirContratos.IntMoratorio |
| Nombre | Razón social | Automático | Sí | Sí | Cliente · razón social | ApsaraContratos/AshirContratos.Nombre |
| Clave | Clave del expediente | Automático | Sí | Sí | Crédito · clave original (Access) | ApsaraContratos/AshirContratos.Clave |
| Giro | Giro / actividad | Automático | No | Sí | Cliente · giro | ApsaraContratos/AshirContratos.Giro |
| RepLegal | Apoderado legal | Automático | Sí | Sí | Cliente · representante legal | ApsaraContratos/AshirContratos.RepLegal |
| FchaConst | Fecha de constitución | Automático | No | Sí | Cliente · fecha de constitución | ApsaraContratos/AshirContratos.FchaConst |
| RFC | RFC | Automático | Sí | Sí | Cliente · RFC | ApsaraContratos/AshirContratos.RFC |
| Direccion | Dirección | Automático | Sí | Sí | Persona · domicilio (calle y número) | ApsaraContratos/AshirContratos.Direccion |
| Colonia | Colonia | Automático | No | Sí | Persona · domicilio (colonia) | ApsaraContratos/AshirContratos.Colonia |
| Municipio | Municipio | Automático | Sí | Sí | Persona · domicilio (municipio) | ApsaraContratos/AshirContratos.Municipio |
| Estado | Estado | Automático | Sí | Sí | Persona · domicilio (estado) | ApsaraContratos/AshirContratos.Estado (Estados.Estado) |
| CP | Código postal | Automático | No | Sí | Persona · domicilio (C.P.) | ApsaraContratos/AshirContratos.CP |
| TelTrabajo | Teléfono de trabajo / fijo | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.TelTrabajo |
| TelMovil | Teléfono móvil | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.TelMovil |
| Whats | WhatsApp | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.Whats |
| Mail | Correo | Automático | No | Sí | Persona · contacto | ApsaraContratos/AshirContratos.Mail |
| Empresa | Empresa (ingresos) | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.Empresa |
| SueldoAnual | Ingresos anuales | Automático | No | Sí | Cliente · perfil económico | ApsaraContratos/AshirContratos.SueldoAnual |
| DireccionEmp | Dirección (ingresos) | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.DireccionEmp |
| MunicipioEmp | Municipio (ingresos) | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.MunicipioEmp |
| TelEmp | Teléfono (ingresos) | Automático | No | Sí | Cliente · perfil laboral | ApsaraContratos/AshirContratos.TelEmp |
| NombreRP1 | Referencia 1 · nombre | Automático | No | Sí | Cliente · referencia personal 1 | ApsaraContratos/AshirContratos.NombreRP1 |
| RelacionRP1 | Referencia 1 · relación | Automático | No | Sí | Cliente · referencia personal 1 | ApsaraContratos/AshirContratos.RelacionRP1 |
| AntiguedadRP1 | Referencia 1 · antigüedad | Automático | No | Sí | Cliente · referencia personal 1 | ApsaraContratos/AshirContratos.AntiguedadRP1 |
| EstadoRP1 | Referencia 1 · estado | Automático | No | Sí | Cliente · referencia personal 1 (domicilio) | ApsaraContratos/AshirContratos.EstadoRP1 |
| TelMovilRP1 | Referencia 1 · teléfono | Automático | No | Sí | Cliente · referencia personal 1 (teléfonos registrados) | ApsaraContratos/AshirContratos.TelMovilRP1 |
| NombreRP2 | Referencia 2 · nombre | Automático | No | Sí | Cliente · referencia personal 2 | ApsaraContratos/AshirContratos.NombreRP2 |
| RelacionRP2 | Referencia 2 · relación | Automático | No | Sí | Cliente · referencia personal 2 | ApsaraContratos/AshirContratos.RelacionRP2 |
| AntiguedadRP2 | Referencia 2 · antigüedad | Automático | No | Sí | Cliente · referencia personal 2 | ApsaraContratos/AshirContratos.AntiguedadRP2 |
| EstadoRP2 | Referencia 2 · estado | Automático | No | Sí | Cliente · referencia personal 2 (domicilio) | ApsaraContratos/AshirContratos.EstadoRP2 |
| TelMovilRP2 | Referencia 2 · teléfono | Automático | No | Sí | Cliente · referencia personal 2 (teléfonos registrados) | ApsaraContratos/AshirContratos.TelMovilRP2 |
| Nombre2 | Aval · nombre | Automático | No | Sí | Crédito · persona relacionada (aval) | ApsaraContratos/AshirContratos.Nombre2 |
| Direccion2 | Aval · dirección | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Direccion2 |
| CURP2 | Aval · CURP | Automático | No | Sí | Aval | ApsaraContratos/AshirContratos.CURP2 |
| Colonia2 | Aval · colonia | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Colonia2 |
| RFC2 | Aval · RFC | Automático | No | Sí | Aval | ApsaraContratos/AshirContratos.RFC2 |
| Municipio2 | Aval · municipio | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Municipio2 |
| TelMovil2 | Aval · teléfono móvil | Automático | No | Sí | Aval · contacto | ApsaraContratos/AshirContratos.TelMovil2 |
| Estado2 | Aval · estado | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.Estado2 |
| Mail2 | Aval · correo | Automático | No | Sí | Aval · contacto | ApsaraContratos/AshirContratos.Mail2 |
| CP2 | Aval · código postal | Automático | No | Sí | Aval · domicilio | ApsaraContratos/AshirContratos.CP2 |

Observaciones pendientes de confirmación:
- «Forma de pago: Efectivo» y «Garantía o Aval: Sí» son texto fijo del formato; no dependen del expediente.

### Pagaré (`pagare-oficial`)

- Archivos de la empresa: APSARA: APSARA PAGARÉ.docm · ASHIR: ASHIR PAGARÉ.docm
- Origen: expediente de crédito · Consulta Access: ApsaraContratos / AshirContratos
- Dónde se genera: Crédito › Contratos y documentos

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Clave | Clave del expediente | Automático | Sí | Sí | Crédito · clave original (Access) | ApsaraContratos/AshirContratos.Clave |
| VencInicio | Vencimiento del pagaré | Financiero | Sí | Sí | Crédito · fecha de vencimiento (Access: Clientes.VencInicio = Fecha + Plazo) | ApsaraContratos/AshirContratos.VencInicio |
| Monto | Importe del pagaré | Financiero | Sí | Sí | Crédito · monto otorgado (Clientes.Monto) | ApsaraContratos/AshirContratos.Monto |
| TasaInteres | Interés mensual | Financiero | Sí | Sí | Crédito · tasa ordinaria (mensual) | ApsaraContratos/AshirContratos.TasaInteres |
| IntMoratorio | Interés moratorio mensual | Financiero | Sí | Sí | Crédito · tasa moratoria (mensual) | ApsaraContratos/AshirContratos.IntMoratorio |
| FchaPag | Fecha de suscripción («Zapopan, Jalisco, a …») | Financiero | Sí | Sí | Crédito · fecha de otorgamiento; puede corregirse en el documento | ApsaraContratos/AshirContratos.FchaPag (en Access casi siempre vacío; el único caso registrado es igual a Clientes.Fecha) |
| Nombre | Suscriptor | Automático | Sí | Sí | Cliente · nombre | ApsaraContratos/AshirContratos.Nombre |
| Direccion | Dirección | Automático | Sí | Sí | Persona · domicilio (calle y número) | ApsaraContratos/AshirContratos.Direccion |
| Colonia | Colonia | Automático | No | Sí | Persona · domicilio (colonia) | ApsaraContratos/AshirContratos.Colonia |
| Municipio | Municipio | Automático | Sí | Sí | Persona · domicilio (municipio) | ApsaraContratos/AshirContratos.Municipio |
| Estado | Estado | Automático | Sí | Sí | Persona · domicilio (estado) | ApsaraContratos/AshirContratos.Estado (Estados.Estado) |
| CP | Código postal | Automático | No | Sí | Persona · domicilio (C.P.) | ApsaraContratos/AshirContratos.CP |

Observaciones pendientes de confirmación:
- La cantidad con letra de Word producía «Uno millones …» para montos de un millón o más; el sistema escribe «Un millón …». Aplica a todos los formatos con cantidad con letra. Es la única diferencia intencional de redacción frente al resultado de Access.
- «FchaPag» se imprime como fecha de suscripción. En Access casi nunca se capturó; el sistema propone la fecha de otorgamiento del crédito y permite corregirla.
- El formato trae incrustadas, como imágenes fijas, credenciales de elector junto a las firmas (la del suscriptor parece un ejemplo y la del obligado solidario es real). Se imprimen en todos los pagarés: la empresa debe confirmar si se conservan. No se modificaron.

### Contrato de compraventa de automóvil (`compraventa-vehiculo`)

- Archivos de la empresa: APSARA: APSARA CONT COMPRA-VENTA.docm · ASHIR: ASHIR CONT COMPRA-VENTA.docm
- Origen: expediente de crédito · Consulta Access: ApsaraContratos / AshirContratos
- Dónde se genera: Crédito › Contratos y documentos; Crédito › Garantías (vehículo)

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Nombre | Parte vendedora | Automático | Sí | Sí | Cliente del crédito (el formato lo identifica como la VENDEDORA) | ApsaraContratos/AshirContratos.Nombre |
| Vehiculo1 | Automóvil | Automático | Sí | Sí | Garantía vehicular seleccionada: tipo, marca, modelo, año, serie, motor y placas | ApsaraContratos/AshirContratos.Vehiculo1 = Tipo1 & Marca1 & Modelo1 & Año1 & " SERIE " & Serie1 & " MOTOR " & Motor1 & " PLACAS " & Placas1 |
| DirComp | Domicilio convencional de la vendedora | Calculado | Sí | Sí | Cliente · domicilio completo | ApsaraContratos/AshirContratos.Direccion & Colonia & Municipio & Estado & " CP " & CP (la plantilla mostraba los símbolos & de la fórmula) |
| PrecioCompraventa | Precio de compraventa | Manual | Sí | Sí | Capturado en el documento (no se asume igual al monto del crédito ni al valor de la garantía) | Texto fijo $000,000.00 del machote |
| ImportePago | Importe del pago | Manual | Sí | Sí | Capturado en el documento | Texto fijo $000,000.00 del machote |
| FechaPago | Fecha del pago | Manual | Sí | Sí | Capturada en el documento | Texto fijo «DD de MMMM de YYYY» |
| FechaFirma | Fecha de firma | Manual | Sí | Sí | Capturada en el documento | Texto fijo «DD de MMMM de YYYY» |

Observaciones pendientes de confirmación:
- La parte VENDEDORA es el cliente y la COMPRADORA la persona fija del formato; no se invierten los roles. La empresa debe confirmar en qué momento del crédito se usa.
- El formato trae incrustadas, como imágenes fijas, una identificación del comprador y la identificación (pasaporte) de una tercera persona en la posición de la vendedora, aparentemente de una operación anterior. Se imprimirían en todos los contratos: la empresa debe confirmar si se retiran antes de aprobar el formato. No se modificaron.

### Autorización de entrega de efectivo (`autorizacion-efectivo`)

- Archivos de la empresa: APSARA: APSARA AUT ENT EFECTIVO.docm · ASHIR: ASHIR AUT ENT EFECTIVO.docm
- Origen: expediente de crédito · Consulta Access: ApsaraContratos / AshirContratos
- Dónde se genera: Crédito › Contratos y documentos; Caja (desembolso del crédito)

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Clave | Clave del expediente | Automático | Sí | Sí | Crédito · clave original (Access) | ApsaraContratos/AshirContratos.Clave |
| Nombre | Nombre | Automático | Sí | Sí | Cliente del crédito | ApsaraContratos/AshirContratos.Nombre |
| Monto | Importe autorizado | Financiero | Sí | Sí | Entrega seleccionada; sin entrega registrada, el monto del crédito (como en Access). Puede corregirse si la entrega autorizada es distinta | ApsaraContratos/AshirContratos.Monto |
| Fecha | Fecha | Financiero | Sí | Sí | Fecha de la entrega seleccionada o del crédito | ApsaraContratos/AshirContratos.Fecha |

### Recibo de efectivo (disposición de préstamo) (`recibo-efectivo`)

- Archivos de la empresa: APSARA: APSARA RECIBO DE EFECTIVO.docm · ASHIR: ASHIR RECIBO DE EFECTIVO.docm
- Origen: expediente de crédito · Consulta Access: ApsaraContratos / AshirContratos
- Dónde se genera: Crédito › Contratos y documentos; Caja (desembolso del crédito)

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Fecha | Fecha de la entrega | Financiero | Sí | Sí | Entrega de efectivo registrada | ApsaraContratos/AshirContratos.Fecha |
| Monto | Importe entregado | Financiero | Sí | Sí | Entrega de efectivo registrada (no el monto original si la entrega fue distinta) | ApsaraContratos/AshirContratos.Monto |
| Nombre | Recibe | Automático | Sí | Sí | Cliente del crédito (firma «Recibe») | ApsaraContratos/AshirContratos.Nombre |

### Solicitud de inversión (`solicitud-inversion`)

- Archivos de la empresa: APSARA: APSARA INVERSION.docm · ASHIR: ASHIR INVERSION.docm
- Origen: inversión · Consulta Access: ApsaraInversiones / AshirInversiones
- Dónde se genera: Inversionista; Inversión › Contratos y documentos

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Fecha | Fecha de la inversión | Financiero | Sí | Sí | Inversión · fecha de apertura | ApsaraInversiones/AshirInversiones.Fecha |
| Plazo | Plazo (meses) | Financiero | Sí | Sí | Condiciones vigentes a la fecha elegida | ApsaraInversiones/AshirInversiones.Plazo |
| Monto | Monto | Financiero | Sí | Sí | Capital de la inversión a la fecha elegida | ApsaraInversiones/AshirInversiones.Monto |
| TasaRend | Tasa de rendimiento mensual | Financiero | Sí | Sí | Condiciones vigentes a la fecha elegida | ApsaraInversiones/AshirInversiones.TasaRend |
| PagoRend | Frecuencia de pago | Financiero | Sí | Sí | Condiciones vigentes a la fecha elegida | ApsaraInversiones/AshirInversiones.PagoRend (MES → MENSUAL, BIM → BIMESTRAL, otro → AL VENCIMIENTO) |
| Nombre | Nombre | Automático | Sí | Sí | Inversionista · nombre | ApsaraInversiones/AshirInversiones.Nombre |
| Clave | Clave de la inversión | Automático | Sí | Sí | Inversión · clave original (Access) | ApsaraInversiones/AshirInversiones.Clave |
| FchaNac | Fecha de nacimiento | Automático | No | Sí | Inversionista | ApsaraInversiones/AshirInversiones.FchaNac |
| EdoCivil | Estado civil | Automático | No | Sí | Inversionista | ApsaraInversiones/AshirInversiones.EdoCivil |
| LugarNac | Lugar de nacimiento | Automático | No | Sí | Inversionista (no se migró de Access: queda vacío si no está capturado) | ApsaraInversiones/AshirInversiones.LugarNac |
| Conyuge | Cónyuge | Automático | No | Sí | Inversionista (no se migró de Access: queda vacío si no está capturado) | ApsaraInversiones/AshirInversiones.Conyuge |
| CURP | CURP | Automático | No | Sí | Inversionista | ApsaraInversiones/AshirInversiones.CURP |
| RegMat | Régimen matrimonial | Automático | No | Sí | Inversionista | ApsaraInversiones/AshirInversiones.RegMat |
| RFC | RFC | Automático | No | Sí | Inversionista | ApsaraInversiones/AshirInversiones.RFC |
| Direccion | Dirección | Automático | Sí | Sí | Persona · domicilio (calle y número) | ApsaraInversiones/AshirInversiones.Direccion |
| Colonia | Colonia | Automático | No | Sí | Persona · domicilio (colonia) | ApsaraInversiones/AshirInversiones.Colonia |
| Municipio | Municipio | Automático | Sí | Sí | Persona · domicilio (municipio) | ApsaraInversiones/AshirInversiones.Municipio |
| Estado | Estado | Automático | Sí | Sí | Persona · domicilio (estado) | ApsaraInversiones/AshirInversiones.Estado (Estados.Estado) |
| CP | Código postal | Automático | No | Sí | Persona · domicilio (C.P.) | ApsaraInversiones/AshirInversiones.CP |
| TelCasa | Teléfono de casa | Automático | No | Sí | Persona · contacto | ApsaraInversiones/AshirInversiones.TelCasa |
| TelTrabajo | Teléfono de trabajo / fijo | Automático | No | Sí | Persona · contacto | ApsaraInversiones/AshirInversiones.TelTrabajo |
| TelMovil | Teléfono móvil | Automático | No | Sí | Persona · contacto | ApsaraInversiones/AshirInversiones.TelMovil |
| Whats | WhatsApp | Automático | No | Sí | Persona · contacto | ApsaraInversiones/AshirInversiones.Whats |
| Mail | Correo | Automático | No | Sí | Persona · contacto | ApsaraInversiones/AshirInversiones.Mail |
| Formacion | Formación | Automático | No | Sí | Inversionista · actividad profesional | ApsaraInversiones/AshirInversiones.Formacion |
| Empresa | Empresa | Automático | No | Sí | Inversionista · actividad profesional | ApsaraInversiones/AshirInversiones.Empresa |
| Actividad | Ocupación / actividad | Automático | No | Sí | Inversionista · actividad profesional | ApsaraInversiones/AshirInversiones.Actividad |
| Giro | Giro | Automático | No | Sí | Inversionista · actividad profesional | ApsaraInversiones/AshirInversiones.Giro |
| OrigenRec | Origen de los recursos | Automático | No | Sí | Inversionista · perfil económico | ApsaraInversiones/AshirInversiones.OrigenRec |
| DireccionEmp | Dirección del empleo | Automático | No | Sí | Inversionista · actividad profesional | ApsaraInversiones/AshirInversiones.DireccionEmp |
| MunicipioEmp | Municipio del empleo | Automático | No | Sí | Inversionista · actividad profesional | ApsaraInversiones/AshirInversiones.MunicipioEmp |
| TelEmp | Teléfono del empleo | Automático | No | Sí | Inversionista · actividad profesional | ApsaraInversiones/AshirInversiones.TelEmp |
| NombreB1 | Beneficiario 1 · nombre | Automático | No | Sí | Inversionista · beneficiario 1 | ApsaraInversiones/AshirInversiones.NombreB1 |
| RelacionB1 | Beneficiario 1 · relación | Automático | No | Sí | Inversionista · beneficiario 1 | ApsaraInversiones/AshirInversiones.RelacionB1 |
| PorcentB1 | Beneficiario 1 · porcentaje | Automático | No | Sí | Inversionista · beneficiario 1 | ApsaraInversiones/AshirInversiones.PorcentB1 |
| CURPB1 | Beneficiario 1 · CURP | Automático | No | Sí | Inversionista · beneficiario 1 | ApsaraInversiones/AshirInversiones.CURPB1 |
| TelMovilB1 | Beneficiario 1 · teléfono | Automático | No | Sí | Inversionista · beneficiario 1 (teléfonos registrados) | ApsaraInversiones/AshirInversiones.TelMovilB1 |
| NombreB2 | Beneficiario 2 · nombre | Automático | No | Sí | Inversionista · beneficiario 2 | ApsaraInversiones/AshirInversiones.NombreB2 |
| RelacionB2 | Beneficiario 2 · relación | Automático | No | Sí | Inversionista · beneficiario 2 | ApsaraInversiones/AshirInversiones.RelacionB2 |
| PorcentB2 | Beneficiario 2 · porcentaje | Automático | No | Sí | Inversionista · beneficiario 2 | ApsaraInversiones/AshirInversiones.PorcentB2 |
| CURPB2 | Beneficiario 2 · CURP | Automático | No | Sí | Inversionista · beneficiario 2 | ApsaraInversiones/AshirInversiones.CURPB2 |
| TelMovilB2 | Beneficiario 2 · teléfono | Automático | No | Sí | Inversionista · beneficiario 2 (teléfonos registrados) | ApsaraInversiones/AshirInversiones.TelMovilB2 |

Observaciones pendientes de confirmación:
- El formato contenía una consulta DATABASE a AshirGarantias filtrada por IdInversor (también en el de APSARA). No se reproduce: no se imprimen garantías ni datos de otra empresa. Pendiente de que la empresa confirme si esa sección se usa.

### Contrato de mutuo con interés (`contrato-mutuo`)

- Archivos de la empresa: APSARA: APSARA CONT DE MUTUO.docx · ASHIR: ASHIR CONT DE MUTUO.docx
- Origen: inversión · Consulta Access: ApsaraInversiones / AshirInversiones
- Dónde se genera: Inversión › Contratos y documentos

| Campo Word | Descripción | Origen | Obligatorio | Editable | Fuente en el sistema | Equivalencia Access |
|---|---|---|---|---|---|---|
| Asesor | Representante del mutuario | Manual | Sí | Sí | Capturado y confirmado en el documento: representante con facultades indicado por la empresa (no se toma del asesor) | ApsaraInversiones/AshirInversiones.Asesor (Personal.Nombre por IdPersonal) |
| Nombre | Mutuante | Automático | Sí | Sí | Inversionista de la inversión | ApsaraInversiones/AshirInversiones.Nombre |
| DirComp | Domicilio convencional del mutuante | Calculado | Sí | Sí | Inversionista · domicilio completo | ApsaraInversiones/AshirInversiones.DirComp = Direccion & Colonia & Municipio & Estado & " CP " & CP |
| Monto | Monto del mutuo | Financiero | Sí | Sí | Capital de la inversión a la fecha de condiciones elegida | ApsaraInversiones/AshirInversiones.Monto |
| TasaRend | Tasa de interés ordinaria mensual | Financiero | Sí | Sí | Tasa mensual vigente a la fecha elegida (factor 0.015 = 1.50 %) | ApsaraInversiones/AshirInversiones.TasaRend (la carátula tenía «Expression is faulty») |
| PagoRend | Periodicidad de pago de intereses | Financiero | Sí | Sí | Frecuencia de pago vigente a la fecha elegida | ApsaraInversiones/AshirInversiones.PagoRend |
| Venc | Fecha límite para el pago del mutuo | Financiero | Sí | Sí | Vencimiento vigente a la fecha elegida | ApsaraInversiones/AshirInversiones.Venc = DateAdd("m", Plazo, Fecha) |
| Fecha | Fecha de firma | Financiero | Sí | Sí | Fecha de apertura (o de la versión de condiciones elegida); puede corregirse en el documento | ApsaraInversiones/AshirInversiones.Fecha |

Observaciones pendientes de confirmación:
- La carátula indica «Tasa de Interés Ordinaria Mensual», pero las cláusulas Tercera y Quinta hablan de «Tasa de Interés Ordinaria Anual» y de una tasa moratoria anual. No se modificó el texto jurídico: la empresa debe confirmar la redacción.
- «Asesor» se usaba como representante del mutuario en la carátula. El sistema no lo usa: exige capturar el representante confirmado por la empresa, porque un asesor comercial no necesariamente tiene facultades.
- Las cláusulas mencionan Plazo para el Uso del Mutuo, Gastos Administrativos y Pena Convencional «señalados en la Carátula», pero la carátula no los contiene.
