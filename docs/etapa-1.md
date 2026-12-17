# Etapa 1 — Usuarios, permisos y registro de auditoría

## Qué incluye

- **Ingreso con usuario y contraseña.**
  - Con email: la persona escribe su email.
  - Sin email (por ejemplo, pozeros): escribe solo su nombre de usuario (`jperez`). Por dentro se usa `jperez@sice.invalid`, un dominio reservado que nunca recibe correos.
- **Nadie se registra solo.** Las cuentas las crea Glo; cada cuenta nueva aparece "pendiente de habilitación" y no ve nada hasta que Glo le asigna rol y la habilita.
- **Contraseña inicial obligatoria de cambiar** en el primer ingreso (mínimo 8 caracteres). Nadie más la conoce.
- **Cierre de sesión automático a los 30 minutos sin uso** (también si se cierra la app y se vuelve a abrir después).
- **Roles** (sección 2 del diseño): Asesoría Legal y Técnica con Auditoría, Dirección, Jefatura de Gabinete, Supervisión de Administración, Supervisión de Campo, Administración y Caja, Personal de Campo. El rol Cochería se suma con el portal de cocherías.
- **Permisos por rol + permisos individuales:** Glo puede agregar o quitar cualquier permiso a una persona, sin cambiar su rol.
- **Panel "Usuarios"** (solo con el permiso `administrar_usuarios`).
- **Registro de auditoría inalterable** (solo con el permiso `ver_auditoria`): alta de cuentas, ingresos, salidas, cierres por inactividad, intentos de usuarios no habilitados, cambios de contraseña, cambios de rol, habilitación y permisos. Ni siquiera el administrador de la base puede modificarlo o borrarlo.
- **Inicio según el rol** (por ahora, la bienvenida y lo que cada rol va a tener).

## Permisos por rol (valores por defecto)

| Permiso | Asesoría | Dirección / Jefatura | Sup. Administración | Sup. Campo | Administración y Caja | Personal de Campo |
|---|---|---|---|---|---|---|
| Ver datos de deudos | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Ver fotos de expedientes | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Cargar fotos | ✓ | | ✓ | | ✓ | |
| Caja | ✓ | | ✓ | | ✓ | |
| Exportar listados del trabajo diario | ✓ | | ✓ | | ✓ | |
| Exportar el Libro completo | ✓ | | ✓ | | | |
| Exportar todo | ✓ | | | | | |
| Aprobar La Palabra y Jefatura | ✓ | | ✓ | | ✓ | |
| Aprobar lo que sale | ✓ | | | | | |
| Anular | ✓ | | | | | |
| Validar el día / guardia | ✓ | | ✓ | | | |
| Aprobar planes de pago | ✓ | | ✓ | | | |
| Revisar marcas de campo | ✓ | | | ✓ | | |
| Tareas de campo | ✓ | | | ✓ | | ✓ |
| Ver tablero | ✓ | ✓ | | | | |
| Ver auditoría | ✓ | | | | | |
| Administrar usuarios | ✓ | | | | | |

> A confirmar con Glo: si la Supervisión de Campo debe ver datos de deudos (el diseño no lo dice; hoy está habilitado).

## Cómo dar de alta a una persona (desde el SICE, versión 0.2.1)

1. *Usuarios* → **Nuevo usuario**: usuario (inicial + apellido, minúsculas, sin tildes: `jperez`; si existe, `jperez2`), nombre y apellido, rol.
2. El sistema crea la cuenta **ya habilitada** y muestra una contraseña temporal (ej. `kpw7-m3ta-hx9e`) **una sola vez**. No se guarda en ningún lado.
3. Entregarle usuario y contraseña en persona. Al entrar, el sistema le obliga a elegir una contraseña propia.

**Si alguien olvida su contraseña:** en su ficha, **Restablecer contraseña**. Se genera una temporal nueva, se cierran sus sesiones abiertas y debe cambiarla al entrar. Nadie puede restablecer su propia contraseña por esta vía (para eso está *Cambiar contraseña*).

Ambas acciones quedan en la auditoría (*Alta de usuario*, *Restablecimiento de contraseña*), sin la contraseña.

Para **dar de baja**: destildar *Habilitado* (la cuenta no se borra, para conservar el rastro).

## Base de datos

- `supabase/migrations/0001_usuarios_permisos_auditoria.sql`, `0002_perfiles_email.sql` y `0003_alta_y_restablecimiento.sql`, aplicadas el 17/12/2026 en el proyecto `sice`.
- 0003 verificada con 11 pruebas en una transacción deshecha: la cuenta creada tiene la misma estructura que las del panel de Supabase y la contraseña temporal es válida; rechaza usuarios repetidos, con tildes o espacios; la Asesoría no puede restablecer la suya; la Supervisión de Administración no puede crear usuarios ni restablecer contraseñas; ambas acciones quedan en la auditoría.
- Toda modificación pasa por funciones que verifican el permiso y dejan rastro; las tablas no admiten escrituras directas desde la app.
- Verificado con 18 pruebas de seguridad en una transacción que se deshizo (no quedaron datos de prueba): cuentas nuevas pendientes, cada rol ve solo lo suyo, nadie escribe la auditoría directo, nadie se cambia el propio rol, la asesora no puede deshabilitarse a sí misma, el anónimo no ve nada, el registro no se puede modificar ni borrar.
