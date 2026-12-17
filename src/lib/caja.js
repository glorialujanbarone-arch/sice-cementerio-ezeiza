// Utilidades de caja: importes, medios de pago, resultados de atención.

export const MEDIOS = { efectivo: 'Efectivo', transferencia: 'Transferencia', tarjeta: 'Tarjeta de débito' }
// Medios que se ofrecen al cobrar: los del recibo provisorio oficial (docs/modelos/caja).
export const MEDIOS_COBRO = { efectivo: 'Efectivo', transferencia: 'Transferencia' }
export const MEDIO_CORTO = { efectivo: 'EF', transferencia: 'TR', tarjeta: 'TD' }

export const RESULTADOS = {
  renovo: 'Renovó',
  pago: 'Pagó',
  solo_consulto: 'Solo consultó',
  turno: 'Se le dio turno',
  actualizo_datos: 'Actualizó datos',
  otro: 'Otro',
  sin_cerrar: 'Quedó sin cerrar'
}

export const CONCEPTOS = {
  renovacion_tierra: 'Renovación — Tierra (2 años)',
  renovacion_nicho_ataud: 'Renovación — Nicho ataúd (5 años)',
  renovacion_nicho_urna: 'Renovación — Nicho urna (5 años)'
}

export const ALERTAS = {
  atencion_vencido_sin_recibo: 'Atención de expediente vencido sin recibo',
  consulta_vencido_sin_recibo: 'Consulta de expediente vencido sin recibo',
  atencion_sin_cerrar: 'Atención sin cerrar al cerrar la caja'
}

export function pesos(n) {
  return Number(n || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 })
}

export function hora(iso) {
  return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
}

export const numeroRecibo = (n) => (n == null ? '' : String(n))

// ---- Importe en letras (para el recibo) ----
const UNIDADES = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce',
  'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós',
  'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos',
  'ochocientos', 'novecientos']

function hasta999(n) {
  if (n === 0) return ''
  if (n === 100) return 'cien'
  const c = Math.floor(n / 100), r = n % 100
  let t = CENTENAS[c]
  if (r) {
    const d = r < 30 ? UNIDADES[r] : DECENAS[Math.floor(r / 10)] + (r % 10 ? ' y ' + UNIDADES[r % 10] : '')
    t = (t ? t + ' ' : '') + d
  }
  return t
}

// "uno" → "un" delante de "mil", "millones" y "pesos"
const apocope = (t) => t.replace(/(^|\s)uno$/, '$1un').replace(/veintiuno$/, 'veintiún')

function entero(n) {
  if (n === 0) return 'cero'
  const millones = Math.floor(n / 1e6), miles = Math.floor((n % 1e6) / 1000), resto = n % 1000
  const partes = []
  if (millones) partes.push(millones === 1 ? 'un millón' : apocope(entero(millones)) + ' millones')
  if (miles) partes.push(miles === 1 ? 'mil' : apocope(hasta999(miles)) + ' mil')
  if (resto) partes.push(hasta999(resto))
  return partes.join(' ')
}

export function importeEnLetras(importe) {
  const total = Math.round(Number(importe || 0) * 100)
  const p = Math.floor(total / 100), c = total % 100
  const texto = apocope(entero(p))
  const de = p >= 1e6 && p % 1e6 === 0 ? ' de' : ''
  return `${texto.charAt(0).toUpperCase()}${texto.slice(1)}${de} ${p === 1 ? 'peso' : 'pesos'} con ${String(c).padStart(2, '0')}/100`
}

export function iniciales(nombre) {
  return (nombre || '').split(/\s+/).filter(Boolean).map((p) => p[0].toUpperCase() + '.').join('')
}

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
