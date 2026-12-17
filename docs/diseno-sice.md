# SICE — Sistema Integral Cementerio Ezeiza
## Documento de diseño (versión 1 — 17/12/2026)

Documento maestro para construir el SICE en **Claude Code**. Reúne todo lo que Gloria Barone (Glo, asesora legal y técnica con auditoría del Cementerio Municipal de Ezeiza) definió entre el 4 y el 17 de diciembre de 2026. **Leerlo completo antes de escribir código.**

- Reemplaza como guía general a `claude/diseno-app-cementerio.md`. Ese documento sigue valiendo como **referencia técnica del módulo de rastrillaje y planos** (geometría CAD, Sector 17, orden de sectores).
- Se construye **de cero**, en un **repositorio nuevo**. La app anterior (`app-cementerio-ezeiza`) queda solo como referencia.
- Nombre en pantalla e ícono: **SICE — Sistema Integral Cementerio Ezeiza**.
- **Documentos y formularios:** la lista completa de lo que emite cada proceso está en `docs/anexo-documentos.md`, y los modelos reales (en blanco, sin datos personales) en `docs/modelos/`. **Usarlos antes de pedir fotos a Glo.**

---

## 0. Reglas que mandan sobre todo el sistema

1. **Lenguaje formal** en todo el sistema. Ejemplo: el botón es "Nuevo ingreso", no "llegó uno nuevo".
2. **Todo deja rastro:** cada consulta, carga, cambio, exporte, anulación y aprobación se registra con usuario, fecha y hora. El registro no se puede borrar.
3. **Nada que salga hacia afuera sin aprobación de Glo:** notificaciones, oficios, pases a Legales, pedidos de cremación. Las excepciones son el listado de La Palabra y el de Jefatura, que puede aprobar cualquiera de los 3 administrativos.
4. **El sistema nunca corrige datos solo.** Marca las discrepancias y propone; la corrección la decide Glo.
5. **Cada proceso trae su propio control y mejora.** El objetivo es mejorar la administración, no copiar el papel.
6. **Los datos personales no se pierden ni se exponen:** contraseñas nunca en el código ni en el repositorio, y datos de deudos protegidos por usuario.
7. **Exportable:** todo módulo y todo listado se puede exportar (Excel, CSV, PDF), según los permisos (ver sección 17).
8. **El sistema asiste, no suma trabajo.** Cada pantalla tiene que ahorrarle pasos al personal.

---

## 1. Tecnología

- **PWA instalable** en celular y PC (no es una página web común): funciona offline y se actualiza sola.
- **Base de datos, autenticación y archivos livianos:** Supabase, plan gratuito.
- **Fotos de expedientes:** Google Drive de la cuenta del cementerio, `expedientesautomatizados@gmail.com`. El sistema guarda el link y el ID de cada foto.
- **Hosting:** Cloudflare Pages o Netlify (gratis).
- **Librerías:**
  - Excel: SheetJS.
  - PDF: jsPDF o vistas imprimibles.
  - Notificaciones push: Web Push.
- **Herramientas solo gratuitas.** No sumar suscripciones pagas.
- **Seguridad:**
  - Row Level Security en Supabase, por rol y por permisos individuales.
  - Las claves van en variables de entorno, nunca en el repositorio.
  - El Libro con datos de deudos **no se sube al repositorio**.

---

## 2. Roles y permisos

Glo administra los usuarios y habilita o quita capacidades a cada uno según su criterio. Además de los permisos por rol, hay **permisos individuales**.

| Rol | Quién | Puede | No puede |
|---|---|---|---|
| **Asesora legal y técnica con auditoría** | Glo | Todo. Área exclusiva de auditoría y alertas. Aprueba todo lo que sale. Única que anula expedientes, emite orden a Osario, firma actas de suspensión de cocherías, exporta e informes (salvo excepciones) | — |
| **Director** | Jorge Hernán Rodríguez | Solo lectura de todo, incluidos datos de deudos y fotos de expedientes; ve el tablero | Modificar, exportar, ver el área de auditoría |
| **Jefe de Gabinete** | Pablo Trombetta | Igual que el Director | Igual que el Director |
| **Supervisora de administración** | Débora | Validar el día, configurar la guardia, aprobar planes de pago, **exportar el Libro completo** (respaldo cuando Glo no está) | Área de auditoría |
| **Supervisor de campo** | Leal | Revisar las marcas de los pozeros antes de que pasen a administración; ver el histórico y las anotaciones de cada parcela; ver en vivo los turnos de exhumación confirmados | Caja, área de auditoría |
| **Administrativo / cajero** | Ceci, Ariel, Débora (como cajera) | Atención, nuevo ingreso, renovaciones, caja, turnos, notificaciones (preparar), cargar fotos, exportar listados de su trabajo diario | Aprobar lo que sale (salvo La Palabra y Jefatura), anular expedientes, informes |
| **Pozero** | Plantel de campo | Tareas del día, marcar inhumación o exhumación realizada, rastrillaje, constatación ocular | Datos de deudos, fotos de expedientes, caja |
| **Cochería** | Portal externo | Pedir turnos de inhumación con su documentación | Todo lo demás |

- **En documentos impresos figura el rol, nunca el nombre de Débora** ("Supervisión de Administración").
- **No existe un rol de "encargado"**: por encima de los supervisores está Glo.

---

## 3. Arquitectura general

- **Un solo Libro (base de expedientes)**, con N° de orden = N° de expediente. La numeración continúa la del Libro Cementerio.
- **Módulos de trabajo:** son **vistas filtradas** del Libro, cada una con sus herramientas. Todos los usuarios los ven, y Glo aprueba lo que sale. Son:
  - Traumáticos
  - Causas judiciales no traumáticas
  - Bebés
  - Abandonados
  - Legales
  - Cocherías con pendientes
  - (Tribunal de Cuentas **no** es módulo.)
- **Portal de cocherías:** una entrada aparte (link o app) **sobre la misma base de datos**. Se construye junto con el resto del sistema.
- **Inicio distinto según el rol** (ver sección 20).

---

## 4. Atención y consulta (primera actividad del administrativo)

- **Se registra siempre quién viene:** nombre y DNI, y si es el titular o un tercero.
- **Buscador único e instantáneo:** apellido o nombre sin tildes ni mayúsculas, parcela (exacta o que empiece con), N° de orden y DNI con o sin puntos.
- **Ficha del expediente:**
  - **Semáforo:** verde al día, amarillo a 60 días del vencimiento, rojo vencido.
  - Línea de tiempo del expediente.
  - Fotos, anotaciones, pagos, planes, notificaciones y doble ocupación vinculada.
- **Acciones disponibles según el estado:** Nuevo ingreso, Renovación, Exhumación, Cambio de titularidad, Actualización de datos del deudo, Agregar fotos, Plan de pagos.
- **Cierre de la atención:** se registra el resultado (renovó, pagó cuota, solo consultó, se le dio turno…).
- **Registro silencioso de consultas,** conocido por el personal (ya se les avisó).
- **Alerta "consulta de expediente vencido o con plan sin cobro":** si alguien consulta un expediente vencido o con un plan impago y en esa atención no se emite recibo, se genera una alerta para Glo. **Prioridad en fines de semana y feriados**, cuando la guardia tiene un solo cajero.
  - *Motivo:* hubo faltantes en renovaciones de fin de semana; reimprimían recibos ya usados desde un PDF.
- **El Excel del Libro:** durante el piloto queda en solo lectura, y después se retira. Cada exporte queda registrado.
- **Para el deudo:** carnet de pagos y recibo con el estado del plan.

---

## 5. Inhumación (Nuevo ingreso)

**Circuito:**
1. Llega el deudo con la cochería y el turno ya confirmado (ver sección 11).
2. La parcela la eligen administración y pozeros juntos, entre las disponibles; al pozero se le avisa de palabra.
3. **Se cobra en el momento.** No existe "inhumar y pagar después", salvo plan de pagos o exención (indigente o acción social).
4. Se emite la **Orden de inhumación**. Su número es el próximo N° de orden.
5. **Título:** se entrega en el momento o, si hay plan, con la última cuota.
6. El pozero marca la inhumación como realizada, administración valida el día y **Glo autoriza después de auditar**.
7. **El sistema reemplaza la carga doble en el Libro:** lo que se carga queda en la base. Si se usa contingencia, se carga en el día o al día siguiente.
8. **Acta con troquel:** hay 30 días para presentarla. Pasado ese plazo, aviso para notificar a la cochería.
9. **Solo Glo anula.**

**Formulario de Orden de inhumación (nuevo):**
- **Tipo** (casillas): inhumación nueva / segundo ingreso (vinculado a la orden anterior) / traslado / otros.
- **Forma de pago** (casillas): pago / indigente / acción social / abandonado / exento. El recibo provisorio lo emite el sistema.
- **Fallecido:** nombre, **DNI y CUIL por separado**, fecha de nacimiento, edad, fecha y lugar del fallecimiento, estado civil, nacionalidad, domicilio.
- **Causa de muerte:** Natural / Traumática / Fetal.
- **Ingreso por abandono:** NN / hospital / morgue judicial.
- **Traslado desde:** otro cementerio o jurisdicción. Para CABA, el acta digital con QR.
- **Acta de defunción estructurada:** Delegación, Tomo, Acta, Año; para CABA, el N° de trámite. El **Certificado Médico va aparte**: es transitorio y no reemplaza al acta.
- **Deudo/titular:** nombre, DNI y CUIL por separado, domicilio, localidad, **teléfono actual con historial**, email y vínculo.
- **Otros contactos:** varios, más un **contacto con domicilio en el partido de Ezeiza** (el correo solo notifica dentro del distrito).
- **Ubicación:** tierra (sector, pasillo, parcela) o nicho (sector, fila, nivel, N° de nicho; ataúd, urna, restos o cenizas).
- **Cochería**, hora solicitada y hora autorizada, pozero asignado.
- **Checklist de documentación:** Certificado Médico, Acta con troquel, DNI del fallecido, DNI del deudo, Solicitud de cochería. Para indigentes, además: informe social, informe socioeconómico y nota de exención.
- **Firmas.**
- **Pendiente:** confirmar si se agrega el campo "Licencia de inhumación N°".

**Solicitud de cochería:** la siguen trayendo firmada. Se mejora el PDF y se les envía por email. Antes de usarlo hay que verificar los artículos contra la ordenanza fiscal vigente.

---

## 6. Segundo ingreso / doble ocupación

- Es una **nueva orden con N° propio**, en la misma parcela o nicho y con el mismo deudo. Pasa en tierra y en nicho. Se hace **título nuevo**.
- **Cada orden vence según su propia fecha de inhumación.**
- Se **exhuman juntos**, cuando los dos están en condiciones.
- **Un cambio de titular se aplica a las dos órdenes.**
- **Cuando el primero llega al plazo máximo,** pasa a un caso especial para Glo: ella da renovaciones de excepción de 1 o 2 años con su autorización. **No se notifica automáticamente.**

---

## 7. Renovación

- **Formulario:**
  - Tipo (tierra / nicho ataúd / nicho urna).
  - Renovación N° (1.ª, 2.ª, 3.ª…). **Sin límite**: el Libro tenía lugar solo para 2.
  - Vencimientos calculados.
  - Período: tierra 2 años, única; nicho 5 años; excepción autorizada por Glo.
  - Importe tomado de la tarifa vigente, forma de pago y recibo.
  - Firmas del deudo, el cajero y el administrativo.
  - **Talón para el deudo.**
- **Bloqueos y alertas:**
  - Se bloquea si hay cuotas impagas.
  - Se bloquea si hay **bloqueo judicial**.
  - Alerta cuando se llega al **máximo** (tierra 7 años).
- **Renovar o pagar puede cualquier persona,** pero el recibo sale **a nombre del titular**.

---

## 8. Cambio de titularidad y actualización de datos

**Son dos formularios separados, cada uno con su propio título,** para que el personal no se confunda.

**Cambio de titularidad:**
- **No se cobra.** No exige deuda al día: el nuevo titular asume la deuda, y la ficha se la muestra.
- **No hay título nuevo:** se entrega **copia del cambio de titularidad** firmada.
- **Datos del expediente:** automáticos.
- **Situación del titular actual:**
  - vive y presta conformidad (firma),
  - fallecido (acta de defunción),
  - vive y no presta conformidad → **se eleva**,
  - paradero desconocido → **se eleva**.
- **Nuevo titular:** nombre, DNI, CUIL, domicilio, localidad, teléfonos, email, vínculo y contacto en Ezeiza.
- **Conformidad de otros familiares:** lista con nombre, DNI, vínculo y firma.
- **Prioridad por filiación, no obligatoria.** La casilla "sin familiar directo disponible" pide un motivo, y en ese caso la **DDJJ** deja la responsabilidad en quien firma. El texto de la DDJJ va siempre en el formulario.
- **Checklist de documentación:** DNI del nuevo titular, acta de defunción del titular anterior, partida que pruebe el vínculo, nota de cesión, otra.
- **Resolución:**
  - "Aprobado por administración", o
  - "Elevado a Dirección": el sistema arma el **pase a Mesa de Entradas / Legales** con el modelo usado en los casos Basualdo y Belski.
- **Casos que se elevan:** titular vivo sin conformidad o con paradero desconocido, familiar no directo o sin prueba de vínculo, titular incapaz, causa judicial, documentación extranjera.
- **Si hay doble ocupación,** el cambio se aplica a las dos órdenes.

**Actualización de datos del deudo (DDJJ):** domicilio, teléfonos, email y contactos. El historial se conserva.

---

## 9. Exhumación y turnos de exhumación

**Reglas:**
- **Solo el titular** la pide.
- La deuda tiene que estar al día o pagarse junto con la exhumación. **No se puede marcar realizada si no está paga.**
- **El destino es obligatorio:**
  - cremación,
  - nicho de urna,
  - nicho de cenizas,
  - osario,
  - traslado,
  - **retiro por la familia: solo bebés**, con acta de entrega. En adultos está **prohibido**.
- **Restos no reducidos:** se renueva por 2 años, con pago.
- **Solo días hábiles** (no se exhuma sábados, domingos ni feriados). No hay cupo fijo por día.

**Módulo de turnos:**
- El pedido llega por WhatsApp a 2 celulares de administración. El administrativo verifica el expediente y asigna el día.
- **Horario:** desde las 8 hs por orden de llegada, hasta las 11 hs. Se puede exceptuar.
- **Recordatorio** el día anterior (link de WhatsApp preparado).
- **Si el titular no viene, debe pedir turno de nuevo.** Los administrativos pueden cancelar, indicando el motivo.
- **Calendario mensual imprimible** para la pared, que se sigue usando.
- **El supervisor de campo ve en vivo** la cantidad de exhumaciones confirmadas.
- **Constatación ocular previa:**
  - El día antes o el mismo día.
  - Siempre la parcela objetivo **más 5 parcelas a cada lado**.
  - La firman el pozero, el encargado y un administrativo.
  - Se imprime, se firma a mano y se adjunta al expediente.
  - Fotos optativas, con un botón "Pedir foto" para que Glo pida la de alguna placa.
  - Si hay una anomalía, el turno pasa a "En revisión" y se avisa a Glo.
- **Acta de Exhumación y Traslado:** formulario único por duplicado.

---

## 10. Caja y recibos

- **Recibo por triplicado,** impreso por el sistema desde la PC de caja.
  - La numeración **continúa desde el último recibo de papel**, con un acta de cierre del lote de papel.
  - **Reimpresiones marcadas "DUPLICADO".** No existen lotes en PDF para reimprimir.
  - **Código de verificación** en cada recibo.
- **El recibo sale a nombre del titular,** sin "abonado por".
- **Anulación:** cualquier cajero puede anular, con motivo. **Solo Glo aprueba el informe de anulados.**
  - *Sugerencia pendiente de confirmar:* anulación solo en el día y antes del cierre; después, con autorización de Glo.
- **Comprobante de transferencia:** se sigue imprimiendo para Tesorería.
- **Alerta RAFAM:** recibo no devuelto a los 4 días hábiles.
- **Validación:** planilla de caja diaria, planilla de entrega a Tesorería y control entre los 3 cajeros, como hoy, pero en el sistema.
- **Cruce con el RECURSO 908 (RAFAM):** cuando Glo lo consigue en Cómputos, lo importa (no hay frecuencia fija) y el sistema lo cruza contra los recibos. Marca:
  - recibos que no figuran en RAFAM,
  - ingresos de RAFAM sin recibo,
  - diferencias de importe.

  Muestra la fecha del último cruce.

---

## 11. Turnos de cocherías

**Modelo A + B:** un **portal o link para las cocherías** con preguntas paso a paso, más una **app asistida en los celulares de administración**. El sistema prepara el WhatsApp de confirmación.

- **Tipo de servicio:** inhumación nueva / **reapertura** (doble sepultura).
- **Destino:** tierra / nicho de ataúd / nicho de restos / nicho de cenizas.
- **Tipo de cuerpo:** Bebé / Párvulo / Adulto / **Semi** (fallecido muy grande).
  - El semi va siempre en una parcela más grande.
  - **El semi entra en un nicho de ataúd común.**
- **Documentación mínima** para confirmar: Certificado Médico, DNI del fallecido, DNI del deudo y Solicitud firmada.
- **Anticipación:** 12 horas. Se admiten turnos con menos, marcados **URGENTE** y con aviso inmediato.
- **Horarios:** los define administración día a día.
- **Fines de semana y feriados:** confirma el **administrativo de guardia**. Si a las 2 horas no se confirmó, el aviso pasa a otro.
- **Todas las cocherías usan el link desde el inicio.**
- **Suspensión de una cochería:** solo con un **Acta de Suspensión** de Glo, con los días detallados.
  - Bloquea los turnos del portal esos días.
  - Si la cochería intenta pedir turno, se avisa a Glo.
  - Se levanta sola al terminar el plazo.

---

## 12. Planes de pago

- **Para cualquier cobro:** servicios, renovaciones, etc.
- **Cuotas:** lo habitual son 4 a 6; hasta 12 en casos excepcionales. **Pueden pasar el fin del ejercicio.**
- **Aprueba administración:** la supervisora de administración o Glo.
- **Importes:** los define libremente administración al cargar el plan. Pueden ser distintos entre sí. **Sin intereses** (hoy se condonan) y **sin anticipo mínimo**.
- **La primera cuota se paga en el momento.** El título se entrega con la última cuota.
- **Estados:** al día / cuota vencida (amarillo) / **posible plan caído a los 6 meses de atraso** / caído / cancelado.
- **Plan caído:** el sistema **no lo da de baja solo**. Lo evalúan el administrativo y Glo, y queda registrada la decisión (caído / prórroga / reformulado) con quién, cuándo y por qué.
- **Sección "Planes de pago"** con todos los planes y sus estados, más el filtro **"Planes caídos a notificar"** dentro de Notificaciones.
- **Carnet de cuotas** para el deudo.
- **Planes existentes:** están en papel dentro de cada expediente.
  - Entran con la digitalización: si la lectura detecta una planilla de cuotas, propone cargar el plan y Glo aprueba.
  - También hay un botón "Cargar plan existente".

---

## 13. Notificaciones

- **Lote:**
  1. El sistema propone expedientes vencidos, con deuda o con posible plan caído.
  2. Glo selecciona y aprueba.
  3. Sale un **PDF con 3 copias de cada cédula** (2 para el correo, 1 para el expediente) y el **borrador del email** a `cementeriomunicipal@ezeiza.gob.ar`, que **envía Glo**.
- **Cédulas sin número.**
- **Tipos de cédula:**
  - recordatorio de vencimiento del plazo inicial,
  - intimación por mora / regularización de deuda,
  - segunda y última intimación,
  - última intimación y su reiteración,
  - vencimiento del plazo máximo,
  - deuda de nicho.
- **Contenido:** dicen "vencido", pero **nunca** mencionan la fecha de la última renovación ni los montos.
- **Domicilios:** una cédula por **cada domicilio del expediente dentro del partido**. Si no hay ninguno, va el del fallecido; si tampoco hay, queda como "solo WhatsApp".
- **Destinatario:** "Sr./Sra. [DEUDO] y/o familiares de [FALLECIDO] y/o quien corresponda".
- **Traumáticos:** llevan la línea de Fiscalía.
- **Escalamiento:**
  - Cuando vence el plazo de una cédula (30 días hábiles), el sistema propone la siguiente.
  - Después de 3 o 4 notificaciones, sugiere la marca **"Pre-exhumado – a verificar"**, que pone Glo.
  - La espera la decide Glo caso por caso. Luego solo Glo emite la orden a Osario.
- **Cuando el deudo se presenta,** la ficha muestra la última notificación. Si regulariza, el ciclo **se cierra solo**.
- **Acuses:** estados enviada / recibida / rechazada / sin respuesta.
  - **Listo pero opcional:** no traba ningún proceso.
  - "Rechazada" avisa que hay que buscar otro domicilio.
  - Se puede cargar por lote más adelante.
- **WhatsApp a deudos:** solo Glo, desde su celular, cuando lo pide. El sistema prepara el link `wa.me` con el mensaje y la cédula. **Nunca se envía nada sin su confirmación.**

---

## 14. Listados semanales

**Diario La Palabra:**
- **Día:** sin día fijo. Lo envía por WhatsApp cualquiera de los 3 administrativos, como **nota institucional en PDF**. Lo aprueba cualquiera de los 3.
- **Datos:** nombre, fecha de nacimiento y fecha de fallecimiento.
- **Entran:** servicios pagos, indigentes (no abandonados), nichos de ataúd, segundos ingresos o reaperturas, y fallecidos en otra jurisdicción (por ejemplo, un hospital de CABA) que se inhuman aquí por primera vez.
- **No entran:** bebés, nichos de restos y de cenizas, traslados desde otro cementerio, abandonados (NN, hospital, morgue judicial).
- **Menores:** se marcan "Menor – revisar"; el listado queda pendiente para poder editarlo.
- **Las familias no pueden pedir no figurar.**
- **Alerta:** si no se envió en 7 días.

**Jefatura de Gabinete:**
- **Contenido:** todos los ingresos de la semana, con domicilio del fallecido y causa de muerte (natural / traumática / fetal).
- **Envío:** por WhatsApp, lo manda cualquiera de los 3 administrativos, como nota institucional en PDF.

---

## 15. Archivo digital de expedientes

- **Una carpeta de Drive por expediente**, dentro de la carpeta de su bibliorato:
  - Ejemplo: `Archivo digital expedientes / Bibliorato 001 / 00186 - CAMPOS GRACIANA ISABEL /`.
  - El número va con 5 dígitos.
  - Si no se conoce el número, la carpeta se nombra `SN - APELLIDO`. El sistema propone el número según el Libro, Glo confirma y la carpeta se renombra.
- **Dentro de cada carpeta, las fotos pueden estar en cualquier orden.**
- **Mientras el sistema no exista:** fotos con la cámara del celular, subidas con la app de Drive a carpetas creadas a mano.
- **Con el sistema:** botón **"Agregar fotos"** en la ficha.
  - Cámara o galería.
  - El sistema **comprime cada foto a unos 200–300 KB**, crea la carpeta, la nombra y guarda la foto.
  - Registra quién subió cada foto y cuándo.
  - **Las fotos no se borran;** solo Glo puede anularlas, con motivo.
- **Importación:** el sistema importa las carpetas existentes leyendo el número del nombre de la carpeta.
- **Cargan fotos:** Glo y los administrativos. **Ven fotos:** todos menos los pozeros.
- **Lectura con IA, gratis:** Gemini en chat común, con la actividad desactivada.
  - **Un chat nuevo cada 3 a 5 expedientes** y **una carpeta por mensaje**. Las instrucciones se pegan cada vez.
  - Gemini devuelve un CSV de 29 columnas.
  - Gemini **informa la primera y la última foto recibida** en cada mensaje.
  - El sistema genera el lote y las instrucciones listas para copiar.
- **Columnas de lectura (29):** N° de orden; Fallecido; DNI fallecido; Fecha nacimiento; Fecha fallecimiento; Fecha inhumación; Lugar fallecimiento; Causa de muerte; Tipo; Sector; Pasillo o fila; Parcela o N° de nicho; Nivel; Cochería; Deudo; DNI deudo; Vínculo; Domicilio; Localidad; Origen domicilio; Teléfonos; Títulos y renovaciones; Pagos y recibos; Notificaciones previas; Anotaciones a mano (solo lo manuscrito, textual, indicando la hoja); Traumático; Discrepancias; Dudosos; Fotos (separadas con coma).
- **Pantalla de importación de la lectura:**
  - Controla la cantidad de columnas.
  - Cruza N° de orden con fallecido contra el Libro.
  - Controla que cada domicilio pertenezca a una persona de ese expediente.
  - Muestra **solo lo dudoso o lo que no coincide**.
  - **Nada cambia el expediente sin la aprobación de Glo.**
- **Errores de Gemini detectados en la prueba (16/12)**, que el sistema tiene que atrapar:
  - mezcla de datos entre expedientes en chats largos,
  - domicilios asignados a la persona equivocada,
  - apellido elegido de una nota manuscrita en vez del DNI,
  - CSV roto por separadores.
- **Estado de digitalización por expediente:** ⚪ sin digitalizar / 🟡 fotos cargadas / 🟠 leído por IA / 🟢 revisado por Glo.
- **Tablero de avance por bibliorato.**
- **Copia de seguridad:**
  - Descarga a disco o pendrive.
  - Segunda cuenta con acceso de **solo lectura**.
  - Aviso mensual.
- **Espacio:** con la compresión del sistema, el Drive rinde unas 10 veces más. Si no alcanza, se crea otra cuenta.
- **Lectura automática por API paga:** queda prevista pero desactivada. Se activa solo si un día hay presupuesto.

---

## 16. Osario y cremación de oficio

- **Ingreso al osario:**
  - Solo con orden de Glo, después de "Pre-exhumado – a verificar" y de la exhumación (turno + constatación ocular).
  - Estado: **"En Osario – no reclamable"**, con fecha y foto opcional del cartel.
  - **Una vez que los restos entran al osario, nadie puede reclamarlos ni pedir nada.** El sistema bloquea cualquier trámite sobre esos restos.
- **El osario es general:** un cuarto abierto sin ubicaciones. Cada resto tiene un cartel con sus datos.
- **Carga inicial:** desde el **inventario del Osario en Excel**.
- **Cremación de oficio:** es el circuito que Glo está creando para ordenar el osario y reducir el espacio. **Las familias no participan.**
  - **Lotes:** se pueden armar desde ya. El sistema **excluye solos** los restos con causa judicial y los traumáticos sin liberación de Fiscalía (art. 97, Ley 14.078).
  - **Tiempo mínimo en el osario:** es un parámetro configurable, todavía sin definir.
  - **Emisión del pedido:** bloqueada hasta que se cargue la **ordenanza aprobada** (N° y fecha). La cremación de restos del osario requiere ordenanza del Concejo Deliberante.
  - **Pedido al crematorio:** nota con listado, aprobada por Glo. Cada pedido queda justificado. *(Las 270 órdenes de 2025 pendientes de justificar se resuelven por fuera del sistema.)*
  - **Constancia del crematorio:** se carga, y cada expediente pasa a "Cremado" con fecha y N° de pedido.
  - **Destino de las cenizas:** a definir (posible cinerario común; ver el proyecto "Creación de cinerario").
- **Cremación pedida por el titular** (como destino de una exhumación, antes del osario): sigue el circuito de exhumación (sección 9). Requiere prueba del vínculo o autorización judicial.

---

## 17. Exportes, informes y RAFAM

- **Formatos:** Excel, CSV y PDF. **Siempre completos,** con todos los datos.
- **Exporta solo Glo.** Excepciones:
  - **Los administrativos** pueden exportar los listados de su trabajo diario: turnos, caja del día, La Palabra y Jefatura.
  - **La supervisora de administración** puede exportar el **Libro completo**.
  - Glo puede habilitar más permisos por usuario.
- **Informes fijos (solo Glo):**
  - caja diaria y entrega a Tesorería,
  - recaudación mensual por concepto,
  - vencimientos y deudores,
  - ingresos del período,
  - exhumaciones y traslados a Osario,
  - ocupación por sector,
  - planes de pago,
  - **informe mensual de tareas de Glo** (para facturar).
- **RAFAM:** los lotes exportados quedan marcados "enviado a RAFAM". Formato estándar Excel o CSV (ya conversado con Cómputos).
- **Cada exporte queda en el log.**
- **Exportar en TODAS las pantallas** (decidido el 17/12/2026):
  - Botón **"Exportar"** igual en toda pantalla que muestre datos (listas, búsquedas, Para revisar, alertas, caja, recibos y anulados, auditoría, consultas, turnos, planes, notificaciones, osario, usuarios, y cada módulo futuro).
  - **Formatos:** Excel (título, fecha, filtros aplicados; si es "todo", una hoja por tipo más una hoja de resumen), PDF institucional con membrete y CSV.
  - **Exporta TODOS los registros del filtro**, no solo la página visible.
  - **"Para revisar" como planilla de trabajo:** tipo de error, N° de orden, fallecido, dato del Libro, problema detectado, y columna en blanco "Corrección / verificado".
  - **Devolver correcciones:** se sube la planilla de "Para revisar" corregida, el sistema muestra cambio por cambio, Glo aprueba y se aplica con registro en la auditoría.
  - **Ficha del expediente en PDF completo:** datos, línea de tiempo, renovaciones, pagos, planes, notificaciones, anotaciones y fotos vinculadas.
  - **Permisos:** el botón aparece solo para quien puede exportar esa pantalla (ver arriba). Sin sección "Mis exportes": el registro queda solo en la auditoría.
  - **Nombres de archivo:** `SICE_<Pantalla>_<Filtro>_<AAAA-MM-DD>.<ext>`.

---

## 18. Contingencia (modo manual)

- **Kit en papel:** formularios en blanco que genera el sistema: orden de inhumación, renovación, caja diaria, turnos.
- **Recibos provisorios de contingencia con serie propia,** aparte de los provisorios comunes, que empiezan en el N° 5000.
- **Consulta sin internet con todos los datos:**
  - Copia local en la PC y en los celulares, actualizada cada vez que hay conexión.
  - **PIN o contraseña obligatoria** para abrir la app.
  - Al dar de baja un usuario, **la copia de su dispositivo se borra** en la próxima conexión.
- **Contingencia:** el administrativo marca el inicio (o lo anota en papel) y se avisa a Glo. Al volver el sistema, marca el fin.
- **Carga posterior:** pantalla "Carga de contingencia".
  - **Plazo de 48 horas;** si no se carga, alerta.
  - Se controla que no falten números en la serie de contingencia.
  - Todo queda marcado "cargado en contingencia".
- **Si se cae el sistema, llaman solo a Glo.** Su contacto aparece en la pantalla de contingencia.
- **Backup del Libro:**
  - Envío **automático semanal por email** al correo oficial del cementerio, en Excel **con contraseña**.
  - Botón para enviarlo a mano.

---

## 19. Rastrillaje y planos (pozeros)

Se mantiene todo lo definido en `claude/diseno-app-cementerio.md`:
- marcas en campo con foto, funcionamiento offline y fotos por wifi,
- aprobación de las marcas (ahora con revisión previa del **supervisor de campo**),
- historial de la parcela y discrepancias en PDF,
- plano real desde el CAD (piloto en el Sector 17, orden de sectores, tramos).

Este módulo se integra con el plano interactivo del sistema (sección 20).

---

## 20. Estética e interactividad

- **Estilo A, Institucional moderno:**
  - fondo claro y azul municipal,
  - tarjetas con sombras suaves e íconos simples,
  - formal y prolijo.
- **Sin modo oscuro.**
- **Las 9 funciones interactivas:**
  1. **Plano interactivo del cementerio:** colores por estado (libre / ocupada / vencida / doble / en osario). Al tocar una parcela se abre la ficha.
  2. **Línea de tiempo del expediente:** inhumación → renovaciones → pagos → notificaciones → exhumación / osario.
  3. **Inicio según el rol:**
     - Glo: alertas y auditoría,
     - administrativo: buscador y turnos del día,
     - pozero: tareas del día,
     - Director y Jefatura: tablero.
  4. **Tablero con gráficos:** recaudación, vencimientos, ocupación, digitalización.
  5. **Buscador instantáneo** mientras se escribe.
  6. **Calendario de turnos para arrastrar.**
  7. **Galería de fotos con zoom.**
  8. **Avisos emergentes suaves** ("Recibo emitido", "Turno confirmado").
  9. **Versión celular con botones grandes** para los pozeros y la guardia.

---

## 21. Importación del Libro Cementerio (Libro_Cementerio__9.xlsx, revisado el 17/12/2026)

**Contenido:**
- **Hoja1:** 13.031 expedientes, del N° 1 (12/05/2005) al **N° 13029** (15/12/2026).
- **Hoja2:** 14 filas que ya están en Hoja1. **No se importa.**
- **Hoja3:** lista de usuarios con DNI, legajo y **contraseñas**. **NO SE IMPORTA NUNCA.** Se recomendó a Glo eliminarla del Excel y cambiar esas claves.

**Mapeo (Hoja1, índice desde 0):**

| Col | Dato | Nota |
|---|---|---|
| 0 | Fecha de inhumación | 33 vienen como texto; 12 son imposibles (años 1900, 2055, 2105, 2108) |
| 1 | N° de orden | Repetidos: **3012** (Guelache / N. López, misma parcela) y **5223** (Sanucci / Pared, ubicaciones distintas). Falta el **7208**. "Encina Odulia" sin número ("*-") |
| 2 | Fallecido | |
| 3 | DNI | Número o texto; 606 "S/DNI", "FICHAS DAC", etc.; 460 repetidos en dos expedientes |
| 4 | Edad | "R/Nacido", etc. |
| 5 | Fecha de fallecimiento | 87 casos posteriores a la inhumación |
| 6–9 | Parcela, Pasillo/Fila, Sector, Nivel | Sector 1–17 = tierra; A, A2…A10, B, C, C1 = nichos |
| 10 | Destino | Escrito de muchas formas: normalizar a TIERRA / NICHO ATAÚD / NICHO URNA (restos o cenizas) / OSARIO |
| 11–12 | Nicho ataúd / Nicho urna | "SI" o "X" |
| 13–15 | 1.ª renovación, vencimiento, recibo | |
| 16–18 | 2.ª renovación, vencimiento, recibo | |
| 19 | Fecha de exhumación | Algunas son solo el año o texto ("REN.2025", "rojo") |
| 20–24 | Traslado interno, Osario, Crematorio, Cochería, Traslado | Destinos de la exhumación |
| 25 | Cochería de la inhumación | Normalizar (GABARELLA/GABARRELLA/GABRELLA…) |
| 26 | Observaciones = forma de pago | PAGO / INDIGENTE / ARANCEL MÍNIMO / SIN COBRO / ABANDONADO / POR ORDEN DEL MUNICIPIO |
| 27 | Teléfono del deudo | |
| 28 | "Vínculo" | En los registros viejos tiene el **nombre** del deudo; en los nuevos, el **parentesco** |

**Reglas de importación:**
- Se importa **todo**. Lo dudoso entra marcado en la lista **"Para revisar"**, y Glo lo corrige desde el sistema con registro de cada cambio.
- **No hay columna con el nombre del deudo:** los datos del deudo se completan con la digitalización de los expedientes.
- **Filas en rojo (claro u oscuro) = exhumados** (confirmado por Glo el 17/12/2026): son 2.112. Las **211 que no tienen fecha de exhumación** entran como "posible exhumado – a verificar".
- **Filas en celeste/turquesa:** 1.028 (1.006 sin fecha de exhumación). Vienen de la gestión anterior y **su significado es desconocido**: pueden ser activos, sin confirmar. Se importan **sin cambiar el estado**, con la marca "Celeste gestión anterior – a verificar", para revisarlas de a poco.
- **Tierra:** 766 parcelas con más de un fallecido activo. Se marcan como "doble ocupación a verificar".
- **Normalización:** solo en la base del sistema. **El Excel original no se toca.**

---

## 22. Modelo de datos (resumen)

- **expedientes**: N° de orden, fallecido y sus datos, causa, tipo de ingreso, forma de pago, ubicación, cochería, estado, segundo ingreso vinculado.
- **personas**: deudos, titulares y contactos, con historial de domicilios y teléfonos.
- **titularidades**: titular por período.
- **ubicaciones**: tierra y nichos; historial de ocupación.
- **renovaciones**, **planes_pago** + **cuotas**, **recibos**, **anulaciones**, **cajas_diarias**.
- **turnos_cocheria**, **turnos_exhumacion**, **constataciones**.
- **notificaciones** + **cedulas** + **acuses**.
- **fotos**: ID de Drive, expediente, autor, fecha, estado.
- **lecturas_ia**: CSV importado, diferencias, aprobación.
- **osario**, **lotes_cremacion**, **ordenanzas**.
- **cocherias**, **actas_suspension**.
- **atenciones** y **consultas**: registro silencioso.
- **alertas**, **log_auditoria** (inalterable), **exportes**, **contingencias**.
- **usuarios**, **roles**, **permisos_individuales**, **dispositivos**.
- **rastrillaje**: marcas, aprobaciones, discrepancias (como en el documento anterior).
- **parametros**: tarifas, plazos, tiempo mínimo en el osario, contactos.

---

## 23. Pendientes para confirmar con Glo

1. ~~Colores del Libro~~ → resuelto: rojo = exhumados; celeste = desconocido (se marca a verificar).
2. Si se agrega el campo "Licencia de inhumación N°" en la orden.
3. Si la anulación de recibos se restringe al mismo día antes del cierre.
4. Tiempo mínimo en el osario y destino de las cenizas de la cremación de oficio.
5. Artículos de la ordenanza fiscal para la Solicitud de cochería.

---

## 24. Reglas de trabajo con Glo (obligatorias)

1. **No construir sin su OK explícito.** Proponer, conversar y recién después hacer.
2. **Nunca corregir datos por cuenta propia,** ni dar por buena una lectura dudosa de una foto: marcar y preguntar.
3. **Nunca enviar WhatsApp ni emails sin su confirmación.**
4. **Contraseñas:** nunca pedirlas ni guardarlas.
5. **Herramientas gratuitas.**
6. **Formato institucional obligatorio** en los documentos oficiales.
7. **Hablarle en español rioplatense,** claro, paso a paso y sin tecnicismos.
8. **Verificar antes de entregar:** buscador (con y sin tildes, por parcela, orden y DNI), permisos por rol e impresiones.
