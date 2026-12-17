# SICE — Etapa 3: atención, titular, renovación, caja y recibos (versión 0.4.0)

Aprobada por Glo el 17/12/2026 ("ok").

## Qué incluye

- **Configuración** (solo la Asesoría):
  - **Tarifas** de renovación (tierra, nicho ataúd, nicho urna), con fecha "vigente desde" y ordenanza. Las tarifas no se borran: una nueva reemplaza a la anterior desde su fecha.
  - **Numeración de recibos:** se fija **una sola vez**, antes del primer recibo, indicando el acta de cierre del talonario de papel. Después la numeración es correlativa y sin saltos.
  - **Anulación:** por defecto los cajeros solo anulan el mismo día y antes de cerrar la caja; después, solo la Asesoría.
- **Caja** (quien tenga el permiso *caja*): abrir, ver los recibos del día, anular con motivo, cerrar. Al cerrar se imprime la **planilla de caja diaria** con totales por medio de pago y firmas: Cajero/a, Control (Supervisión de Administración) y Tesorería.
- **Atención** (desde la ficha): se inicia con nombre y DNI de quien viene y se cierra con el resultado (renovó, pagó, solo consultó, turno, actualizó datos, otro). Si queda abierta al cerrar la caja, se cierra como "sin cerrar" y genera alerta.
- **Titular:** la primera carga exige nombre y DNI; después solo se actualizan los datos de contacto y queda el historial.
- **Renovación y cobro:** el sistema calcula tipo, número de renovación, período, vencimiento anterior, nuevo vencimiento e importe. Bloquea si falta titular, tarifa, numeración, caja abierta, o si hay bloqueo judicial. En tierra hay una sola renovación (máximo 7 años) salvo excepción autorizada por la Asesoría.
- **Recibo** por triplicado (Contribuyente, Tesorería, Archivo) en una hoja A4, con importe en letras y código de verificación, más el **formulario de renovación** con firmas y talón para el deudo. Desde la segunda impresión sale con la marca **DUPLICADO**; los anulados, con **ANULADO**. En lo impreso figura el rol, nunca el nombre de la persona.
- **Alertas** (solo la Asesoría): consultas de expedientes vencidos sin recibo, atenciones sin cerrar, anulaciones. Las de fin de semana salen con prioridad alta. Cada alerta se cierra escribiendo qué se verificó. Incluye el **informe de anulados** pendientes de aprobación.

## Base de datos

- `0006_atencion_caja_recibos.sql` y `0007_rol_en_recibo.sql`, aplicadas el 17/12/2026. Verificadas con 27 pruebas en una transacción deshecha.
- Todo pasa por funciones que verifican el permiso y dejan rastro en la auditoría.

## Pruebas de pantalla (17/12/2026)

Con datos simulados, en PC y celular: configuración, atención, titular, renovación con bloqueos y avisos, cobro, impresión (3 ejemplares + formulario en A4), reimpresión con DUPLICADO, anulación con motivo, cierre de caja y planilla, alertas e informe de anulados. Se corrigió que en el celular las tablas anchas agrandaban toda la pantalla.

## Pendiente de Glo

- Tarifas vigentes y ordenanza (se cargan en Configuración).
- Número del primer recibo del sistema y acta de cierre del talonario.
- Foto de un recibo actual, para ajustar el formato institucional.
- Nichos vencidos hace mucho: la renovación hoy cuenta desde el vencimiento anterior (p. ej. 2015 → 2020, sigue vencido). Confirmar si es así o si debe contar desde hoy.
