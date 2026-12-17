// Utilidades de expedientes: semáforo, fechas y etiquetas.

export const ESTADOS = {
  activo: 'Activo',
  exhumado: 'Exhumado',
  posible_exhumado: 'Posible exhumado – a verificar'
}

export const COINCIDE = {
  orden: 'N° de orden',
  dni: 'DNI',
  parcela: 'Parcela',
  parcela_inicio: 'Parcela (empieza con)',
  nombre: 'Nombre'
}

// 'aaaa-mm-dd' → 'dd/mm/aaaa'
export function fecha(iso) {
  if (!iso) return ''
  const [a, m, d] = String(iso).slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

function hoyISO() {
  const d = new Date()
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}

// Semáforo (diseño, sección 4): verde al día, amarillo a 60 días del
// vencimiento, rojo vencido. Solo con vencimientos registrados.
export function semaforo(estado, ultimoVencimiento) {
  if (estado === 'exhumado') return { color: 'gris', texto: 'Exhumado' }
  if (estado === 'posible_exhumado') return { color: 'gris', texto: 'Posible exhumado – a verificar' }
  if (!ultimoVencimiento) return { color: 'gris', texto: 'Sin vencimiento registrado' }
  const [a, m, d] = ultimoVencimiento.split('-').map(Number)
  const dias = Math.round((Date.UTC(a, m - 1, d) - hoyISO()) / 86400000)
  if (dias < 0) return { color: 'rojo', texto: `Vencido el ${fecha(ultimoVencimiento)}` }
  if (dias <= 60) return { color: 'amarillo', texto: `Vence el ${fecha(ultimoVencimiento)} (en ${dias} días)` }
  return { color: 'verde', texto: `Al día — vence el ${fecha(ultimoVencimiento)}` }
}

export function ubicacion(e) {
  const partes = []
  if (e.sector) partes.push(`Sector ${e.sector}`)
  if (e.fila) partes.push(`${e.tipo_ubicacion === 'nicho' ? 'Fila' : 'Pasillo/fila'} ${e.fila}`)
  if (e.parcela) partes.push(`${e.tipo_ubicacion === 'nicho' ? 'Nicho' : 'Parcela'} ${e.parcela}`)
  if (e.nivel) partes.push(`Nivel ${e.nivel}`)
  return partes.join(' · ') || 'Sin ubicación'
}

// Plazo inicial (confirmado por Glo el 17/12/2026): tierra y nicho, 5 años
// desde la inhumación. Si hay renovaciones, manda el último vencimiento.
export const ANIOS_PLAZO_INICIAL = 5
export function vencimientoInicial(fechaInhumacion) {
  if (!fechaInhumacion) return null
  const [a, m, d] = fechaInhumacion.split('-').map(Number)
  const f = new Date(Date.UTC(a + ANIOS_PLAZO_INICIAL, m - 1, d))
  if (f.getUTCMonth() !== m - 1) f.setUTCDate(0) // 29/02 → 28/02
  return f.toISOString().slice(0, 10)
}
