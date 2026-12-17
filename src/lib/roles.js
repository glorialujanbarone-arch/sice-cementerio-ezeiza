// Nombres formales de los roles (en documentos figura el rol, nunca el nombre).
export const ROLES = {
  asesora: 'Asesoría Legal y Técnica con Auditoría',
  director: 'Dirección',
  jefe_gabinete: 'Jefatura de Gabinete',
  supervisora_admin: 'Supervisión de Administración',
  supervisor_campo: 'Supervisión de Campo',
  administrativo: 'Administración y Caja',
  pozero: 'Personal de Campo'
}

// Lo que cada rol va a encontrar en su inicio (diseño, sección 20).
export const INICIO_POR_ROL = {
  asesora: ['Aprobaciones pendientes', 'Tablero general'],
  director: ['Tablero con gráficos', 'Consulta de expedientes (solo lectura)'],
  jefe_gabinete: ['Tablero con gráficos', 'Consulta de expedientes (solo lectura)'],
  supervisora_admin: ['Validación del día', 'Configuración de la guardia', 'Planes de pago'],
  supervisor_campo: ['Revisión de marcas de campo', 'Exhumaciones confirmadas en vivo'],
  administrativo: ['Turnos del día'],
  pozero: ['Tareas del día', 'Rastrillaje']
}

export const ACCIONES = {
  alta_cuenta: 'Alta de cuenta',
  ingreso: 'Ingreso al sistema',
  salida: 'Salida del sistema',
  cierre_por_inactividad: 'Cierre por inactividad',
  ingreso_rechazado_inactivo: 'Ingreso de usuario no habilitado',
  cambio_de_clave: 'Cambio de contraseña',
  modificacion_usuario: 'Modificación de usuario',
  permiso_individual: 'Cambio de permiso individual',
  alta_usuario: 'Alta de usuario',
  restablecimiento_de_clave: 'Restablecimiento de contraseña',
  importacion_libro_inicio: 'Inicio de importación del Libro',
  importacion_libro: 'Importación del Libro',
  importacion_libro_descartada: 'Importación del Libro descartada',
  correccion_expediente: 'Corrección de expediente',
  correccion_renovacion: 'Corrección de renovación',
  revision_resuelta: 'Revisión resuelta',
  tarifa_cargada: 'Tarifa cargada',
  parametro_cambiado: 'Cambio de configuración',
  numeracion_recibos: 'Numeración de recibos fijada',
  bloqueo_judicial: 'Bloqueo judicial',
  desbloqueo_judicial: 'Bloqueo judicial levantado',
  excepcion_autorizada: 'Renovación de excepción autorizada',
  caja_abierta: 'Apertura de caja',
  caja_cerrada: 'Cierre de caja',
  titular_cargado: 'Titular cargado',
  titular_actualizado: 'Datos del titular actualizados',
  recibo_emitido: 'Recibo emitido',
  recibo_reimpreso: 'Recibo reimpreso (DUPLICADO)',
  recibo_anulado: 'Recibo anulado',
  anulacion_aprobada: 'Anulación aprobada',
  alerta_cerrada: 'Alerta cerrada'
}

// El personal sin email entra con un nombre de usuario. Por dentro se usa un
// dominio reservado (.invalid) que nunca puede recibir correos.
export const DOMINIO_USUARIOS = 'sice.invalid'
export function aEmail(entrada) {
  const t = entrada.trim().toLowerCase()
  return t.includes('@') ? t : `${t}@${DOMINIO_USUARIOS}`
}

export function fechaHora(iso) {
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}
