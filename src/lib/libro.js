// =====================================================================
// SICE — Lectura del Libro Cementerio (Hoja1) para la importación.
// Reglas: diseño, sección 21. Se importa TODO; lo dudoso entra marcado
// "Para revisar" y NO se corrige. El Excel original no se modifica.
// Este archivo no usa nada del navegador: se puede probar con Node.
// =====================================================================

// Cifras conocidas del Libro revisado el 17/12/2026 (para comparar).
export const ESPERADO = {
  expedientes: 13031,
  rojas: 2112,
  rojasSinFecha: 211,
  celestes: 1028,
  parcelasDobles: 766,
  faltantes: [7208],
  repetidos: [3012, 5223]
}

// Columnas de la Hoja1 (desde 0 = columna A).
export const COLUMNAS = [
  'Fecha de inhumación', 'N° de orden', 'Fallecido', 'DNI', 'Edad', 'Fecha de fallecimiento',
  'Parcela', 'Pasillo / Fila', 'Sector', 'Nivel', 'Destino', 'Nicho ataúd', 'Nicho urna',
  '1.ª renovación', '1.er vencimiento', '1.er recibo', '2.ª renovación', '2.º vencimiento', '2.º recibo',
  'Fecha de exhumación', 'Traslado interno', 'Osario', 'Crematorio', 'Cochería (exhumación)', 'Traslado',
  'Cochería', 'Observaciones / forma de pago', 'Teléfono del deudo', 'Vínculo'
]
const N_COL = COLUMNAS.length // 29

export const TIPOS_REVISION = {
  fecha_imposible: 'Fecha imposible',
  fecha_ilegible: 'Fecha que no se pudo leer',
  fallecimiento_posterior: 'Fallecimiento posterior a la inhumación',
  sin_orden: 'Sin N° de orden',
  orden_repetido: 'N° de orden repetido',
  dni_repetido: 'DNI repetido en otro expediente',
  sector_no_reconocido: 'Sector no reconocido',
  destino_no_reconocido: 'Destino no reconocido',
  roja_sin_fecha: 'Posible exhumado (fila roja sin fecha de exhumación)',
  exhumacion_sin_rojo: 'Fecha de exhumación en fila que no está en rojo',
  celeste_anterior: 'Celeste gestión anterior – a verificar',
  doble_ocupacion: 'Doble ocupación a verificar',
  fila_sin_datos_clave: 'Fila sin N° de orden ni nombre'
}

// ---------- texto ----------
export function normalizar(t) {
  return String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim()
}
const mayus = (t) => normalizar(t).toUpperCase()

// Valor de una celda de ExcelJS → texto o Date, sin interpretar.
export function valorPlano(v) {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return v
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text).join('').trim()
    if ('result' in v) return valorPlano(v.result)
    if ('text' in v) return valorPlano(v.text)
    if ('error' in v) return String(v.error)
    return ''
  }
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v)
  return String(v).trim()
}
const textoDe = (v) => (v instanceof Date ? arDe(v) : v)

// ---------- fechas ----------
const isoDe = (d) => d.toISOString().slice(0, 10)
const arDe = (d) => isoDe(d).split('-').reverse().join('/')
const HOY = new Date().toISOString().slice(0, 10)

function serialAFecha(n) {
  // Serial de Excel (sistema 1900) → fecha UTC
  const ms = Math.round((n - 25569) * 86400000)
  return new Date(ms)
}

// Devuelve { fecha: 'aaaa-mm-dd' | null, original: texto, problema: null|'ilegible' }
export function leerFecha(v) {
  if (v === '' || v === null || v === undefined) return { fecha: null, original: '', problema: null }
  if (v instanceof Date && !isNaN(v)) return { fecha: isoDe(v), original: arDe(v), problema: null }
  const s = String(v).trim()
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const n = Number(s)
    if (n > 3000 && n < 80000) {
      const d = serialAFecha(n)
      return { fecha: isoDe(d), original: s, problema: null }
    }
  }
  const m = s.match(/^(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{2}|\d{4})$/)
  if (m) {
    const dia = +m[1], mes = +m[2]
    let anio = +m[3]
    if (m[3].length === 2) anio += anio <= 30 ? 2000 : 1900
    const d = new Date(Date.UTC(anio, mes - 1, dia))
    if (mes >= 1 && mes <= 12 && d.getUTCDate() === dia) {
      return { fecha: isoDe(d), original: s, problema: null }
    }
  }
  return { fecha: null, original: s, problema: 'ilegible' }
}

const anio = (iso) => +iso.slice(0, 4)

// ---------- colores ----------
const PALETA_INDEXADA = ['000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF',
  '000000', 'FFFFFF', 'FF0000', '00FF00', '0000FF', 'FFFF00', 'FF00FF', '00FFFF', '800000', '008000',
  '000080', '808000', '800080', '008080', 'C0C0C0', '808080', '9999FF', '993366', 'FFFFCC', 'CCFFFF',
  '660066', 'FF8080', '0066CC', 'CCCCFF', '000080', 'FF00FF', 'FFFF00', '00FFFF', '800080', '800000',
  '008080', '0000FF', '00CCFF', 'CCFFFF', 'CCFFCC', 'FFFF99', '99CCFF', 'FF99CC', 'CC99FF', 'FFCC99',
  '3366FF', '33CCCC', '99CC00', 'FFCC00', 'FF9900', 'FF6600', '666699', '969696', '003366', '339966',
  '003300', '333300', '993300', '993366', '333399', '333333']

// Colores del tema de Office (por si el archivo no trae el suyo).
const TEMA_OFFICE = ['FFFFFF', '000000', 'E7E6E6', '44546A', '4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47']

// Lee los colores del tema que trae el propio archivo.
export function temaDelLibro(workbook) {
  const xml = workbook?._themes && Object.values(workbook._themes)[0]
  if (!xml) return TEMA_OFFICE
  const leer = (nombre) => {
    const m = xml.match(new RegExp(`<a:${nombre}>\\s*<a:(?:srgbClr val|sysClr[^>]*lastClr)="([0-9A-Fa-f]{6})"`))
    return m ? m[1].toUpperCase() : null
  }
  // orden de Excel: lt1, dk1, lt2, dk2, accent1..6
  const t = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'].map(leer)
  // en el XML, lt1/dk1 suelen venir como sysClr
  const lt1 = leer('lt1') || 'FFFFFF', dk1 = leer('dk1') || '000000'
  t[0] = lt1; t[1] = dk1
  return t.map((c, i) => c || TEMA_OFFICE[i])
}

function aplicarTinte(hex, tinte) {
  if (!tinte) return hex
  let [h, s, l] = rgbAHsl(hex)
  l = tinte < 0 ? l * (1 + tinte) : l * (1 - tinte) + tinte
  return hslAHex(h, s, l)
}

export function colorAHex(c, tema) {
  if (!c) return null
  if (c.argb) return c.argb.slice(-6).toUpperCase()
  if (c.theme !== undefined) {
    const base = (tema || TEMA_OFFICE)[c.theme]
    return base ? aplicarTinte(base, c.tint) : null
  }
  if (c.indexed !== undefined) return c.indexed === 64 ? null : PALETA_INDEXADA[c.indexed] || null
  return null
}

export function rgbAHsl(hex) {
  const r = parseInt(hex.slice(0, 2), 16) / 255, g = parseInt(hex.slice(2, 4), 16) / 255, b = parseInt(hex.slice(4, 6), 16) / 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0))
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h * 60, s, l]
}
function hslAHex(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }
  return (f(0) + f(8) + f(4)).toUpperCase()
}

// Sugerencia automática; Glo la confirma en la vista previa.
export function clasificarColor(hex) {
  if (!hex) return 'ninguno'
  const [h, s, l] = rgbAHsl(hex)
  if (s < 0.25 || l > 0.96 || l < 0.08) return 'ninguno'
  if (h <= 15 || h >= 340) return 'rojo'
  if (h >= 165 && h <= 205) return 'celeste'
  return 'ninguno'
}

// Pintura de una fila: qué columnas tienen cada color de relleno y de letra.
function pinturaDeFila(fila, tema) {
  const rellenos = {}, letras = {}, conDatos = []
  for (let c = 1; c <= N_COL; c++) {
    const celda = fila.getCell(c)
    const tieneDato = celda.value !== null && celda.value !== undefined && celda.value !== ''
    if (tieneDato) conDatos.push(c - 1)
    const f = celda.fill
    if (f && f.type === 'pattern' && f.pattern && f.pattern !== 'none') {
      const hex = colorAHex(f.fgColor, tema)
      if (hex && hex !== 'FFFFFF') (rellenos[hex] = rellenos[hex] || []).push(c - 1)
    }
    const fc = celda.font?.color
    const hexL = fc && colorAHex(fc, tema)
    if (hexL && hexL !== '000000' && tieneDato) (letras[hexL] = letras[hexL] || []).push(c - 1)
  }
  return { rellenos, letras, conDatos }
}

// Reglas posibles para decidir si una fila "está pintada".
// Se ofrecen todas en la vista previa y Glo elige la que coincide con
// las cifras conocidas del Libro.
export const REGLAS_COLOR = [
  { id: 'minimo:2', texto: 'Al menos 2 celdas pintadas' },
  { id: 'minimo:5', texto: 'Al menos 5 celdas pintadas' },
  { id: 'minimo:10', texto: 'Al menos 10 celdas pintadas' },
  { id: 'minimo:15', texto: 'Al menos 15 celdas pintadas' },
  { id: 'minimo:20', texto: 'Al menos 20 celdas pintadas' },
  { id: 'minimo:29', texto: 'Las 29 columnas pintadas (fila entera)' },
  { id: 'datos', texto: 'Todas las celdas con datos pintadas' },
  { id: 'columna:0', texto: 'Celda de la fecha (columna A) pintada' },
  { id: 'columna:1', texto: 'Celda del N° de orden (columna B) pintada' },
  { id: 'columna:2', texto: 'Celda del fallecido (columna C) pintada' }
]

function colorSegunRegla(p, regla) {
  if (!p) return null
  const [tipo, n] = regla.split(':')
  for (const [origen, mapa] of [['relleno', p.rellenos], ['letra', p.letras]]) {
    const lista = Object.entries(mapa).sort((a, b) => b[1].length - a[1].length)
    let elegido = null
    if (tipo === 'minimo') elegido = lista.find(([, cols]) => cols.length >= Math.max(2, +n))
    else if (tipo === 'columna') elegido = lista.find(([, cols]) => cols.includes(+n))
    else if (tipo === 'datos') elegido = p.conDatos.length >= 2 && lista.find(([, cols]) => p.conDatos.every((c) => cols.includes(c)))
    if (elegido) return `${origen}:${elegido[0]}`
  }
  return null
}

// Devuelve las filas con el color decidido según la regla.
export function aplicarRegla(crudas, regla) {
  return crudas.map((f) => ({ ...f, color: colorSegunRegla(f.pintura, regla) }))
}

// Cuántas rojas, rojas sin fecha y celestes da cada regla.
export function compararReglas(crudas, mapa) {
  return REGLAS_COLOR.map((r) => {
    let rojas = 0, rojasSinFecha = 0, celestes = 0
    for (const f of crudas) {
      const c = colorSegunRegla(f.pintura, r.id)
      const t = c ? mapa[c] || clasificarColor(c.split(':')[1]) : 'ninguno'
      if (t === 'rojo') { rojas++; if (texto(f.valores[19]) === '') rojasSinFecha++ }
      else if (t === 'celeste') celestes++
    }
    return { ...r, rojas, rojasSinFecha, celestes }
  })
}

// ---------- 1) lectura cruda de la hoja ----------
// Devuelve las filas tal cual (texto/Date) + color, y los títulos de columna.
export function leerHoja(workbook) {
  const hoja = workbook.getWorksheet('Hoja1') || workbook.worksheets[0]
  const tema = temaDelLibro(workbook)
  const crudas = []
  let titulos = null, filaTitulos = 0
  hoja.eachRow({ includeEmpty: false }, (fila, n) => {
    const valores = []
    for (let c = 1; c <= N_COL; c++) valores.push(valorPlano(fila.getCell(c).value))
    const texto = valores.map((v) => (v instanceof Date ? '' : normalizar(v))).join(' ')
    if (!titulos && n <= 15 && /fallecid|orden|parcela/.test(texto) && !valores.some((v) => v instanceof Date)) {
      titulos = valores.map((v) => String(v)); filaTitulos = n
      return
    }
    if (valores.every((v) => v === '')) return
    crudas.push({ fila_excel: n, valores, pintura: pinturaDeFila(fila, tema), color: null })
  })
  return {
    hojaLeida: hoja.name,
    hojas: workbook.worksheets.map((h) => h.name),
    titulos: titulos || [], filaTitulos, crudas
  }
}

// Colores distintos encontrados, con cantidad y sugerencia.
export function coloresEncontrados(crudas) {
  const m = {}
  for (const f of crudas) if (f.color) m[f.color] = (m[f.color] || 0) + 1
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([clave, cantidad]) => {
    const [origen, hex] = clave.split(':')
    return { clave, origen, hex, cantidad, sugerido: clasificarColor(hex) }
  })
}

// ---------- 2) interpretación ----------
const SI = (v) => /^(si|sí|x)$/i.test(String(v).trim())

function destinoNormal(texto, ataud, urna) {
  const t = mayus(texto)
  if (t) {
    if (t.includes('OSARIO')) return 'OSARIO'
    if (t.includes('TIERRA')) return 'TIERRA'
    if (/URNA|RESTO|CENIZA/.test(t)) return 'NICHO URNA'
    if (/NICHO|ATAUD/.test(t)) return 'NICHO ATAÚD'
    return undefined // no reconocido
  }
  if (SI(urna)) return 'NICHO URNA'
  if (SI(ataud)) return 'NICHO ATAÚD'
  return null
}

function tipoUbicacion(sector) {
  const s = mayus(sector).replace(/\s|-/g, '')
  if (!s) return null
  if (/^\d+$/.test(s) && +s >= 1 && +s <= 17) return 'tierra'
  if (/^(A([2-9]|10)?|B|C1?)$/.test(s)) return 'nicho'
  return undefined
}

const FORMAS_PAGO = ['POR ORDEN DEL MUNICIPIO', 'ARANCEL MINIMO', 'SIN COBRO', 'INDIGENTE', 'ABANDONADO']
function formaPago(t) {
  const n = mayus(t)
  if (!n) return null
  for (const f of FORMAS_PAGO) if (n.includes(f)) return f === 'ARANCEL MINIMO' ? 'ARANCEL MÍNIMO' : f
  if (n === 'PAGO' || n.startsWith('PAGO ') || n === 'PAGADO') return 'PAGO'
  return null
}

const texto = (v) => String(textoDe(v) ?? '').trim()
const numeroTexto = (v) => texto(v).replace(/\.0+$/, '')

// mapaColores: { 'relleno:FF0000': 'rojo' | 'celeste' | 'ninguno', ... }
export function interpretar(crudas, mapaColores) {
  const filas = []
  for (const cr of crudas) {
    const v = cr.valores
    const rev = []
    const marcar = (tipo, detalle) => rev.push({ tipo, detalle })

    // N° de orden
    const ordenTxt = numeroTexto(v[1])
    const nro = /^\d+$/.test(ordenTxt) ? parseInt(ordenTxt, 10) : null
    const fallecido = texto(v[2])
    if (nro === null && !fallecido) marcar('fila_sin_datos_clave', `Fila ${cr.fila_excel} del Excel`)
    else if (nro === null) marcar('sin_orden', ordenTxt ? `Figura "${ordenTxt}"` : 'Celda vacía')

    // Fechas
    const fechas = {}
    const fecha = (clave, valor, etiqueta, desde, hasta) => {
      const r = leerFecha(valor)
      if (r.problema) marcar('fecha_ilegible', `${etiqueta}: "${r.original}"`)
      else if (r.fecha && (anio(r.fecha) < desde || r.fecha > hasta)) {
        marcar('fecha_imposible', `${etiqueta}: ${r.fecha.split('-').reverse().join('/')}`)
        r.fecha = null
      }
      fechas[clave] = r
      return r
    }
    const inh = fecha('inhumacion', v[0], 'Fecha de inhumación', 1990, HOY)
    const fal = fecha('fallecimiento', v[5], 'Fecha de fallecimiento', 1990, HOY)
    if (inh.fecha && fal.fecha && fal.fecha > inh.fecha) {
      marcar('fallecimiento_posterior', `Falleció ${fal.fecha.split('-').reverse().join('/')}, inhumado ${inh.fecha.split('-').reverse().join('/')}`)
    }

    // Exhumación: puede ser fecha, solo año o texto ("REN.2025", "rojo")
    const exhTxt = texto(v[19])
    const exh = leerFecha(v[19])
    let fechaExh = exh.fecha
    if (exh.problema) marcar('fecha_ilegible', `Fecha de exhumación: "${exh.original}"`)
    if (fechaExh && (anio(fechaExh) < 1990 || fechaExh > HOY)) {
      marcar('fecha_imposible', `Fecha de exhumación: ${fechaExh.split('-').reverse().join('/')}`)
      fechaExh = null
    }

    // Renovaciones
    const renovaciones = []
    for (const [numero, i] of [[1, 13], [2, 16]]) {
      if (![v[i], v[i + 1], v[i + 2]].some((x) => texto(x) !== '')) continue
      const fr = leerFecha(v[i]), vr = leerFecha(v[i + 1])
      if (fr.problema) marcar('fecha_ilegible', `${numero}.ª renovación: "${fr.original}"`)
      if (vr.problema) marcar('fecha_ilegible', `${numero}.º vencimiento: "${vr.original}"`)
      if (fr.fecha && (anio(fr.fecha) < 1990 || fr.fecha > HOY)) { marcar('fecha_imposible', `${numero}.ª renovación: ${fr.fecha.split('-').reverse().join('/')}`); fr.fecha = null }
      if (vr.fecha && (anio(vr.fecha) < 1990 || anio(vr.fecha) > 2050)) { marcar('fecha_imposible', `${numero}.º vencimiento: ${vr.fecha.split('-').reverse().join('/')}`); vr.fecha = null }
      renovaciones.push({
        numero, fecha: fr.fecha, fecha_original: fr.original,
        vencimiento: vr.fecha, vencimiento_original: vr.original, recibo: numeroTexto(v[i + 2]) || null
      })
    }

    // Ubicación
    const sector = numeroTexto(v[8])
    let tipo = tipoUbicacion(sector)
    if (tipo === undefined) { marcar('sector_no_reconocido', `Sector "${sector}"`); tipo = null }
    let destino = destinoNormal(v[10], v[11], v[12])
    if (destino === undefined) { marcar('destino_no_reconocido', `Destino "${texto(v[10])}"`); destino = null }

    // Color → estado
    const colorFila = cr.color ? (mapaColores[cr.color] || clasificarColor(cr.color.split(':')[1])) : 'ninguno'
    let estado = 'activo'
    if (colorFila === 'rojo') {
      if (exhTxt) estado = 'exhumado'
      else { estado = 'posible_exhumado'; marcar('roja_sin_fecha', 'Fila roja sin fecha de exhumación') }
    } else if (exhTxt) {
      marcar('exhumacion_sin_rojo', `Fecha de exhumación "${exhTxt}" en una fila que no está en rojo`)
    }
    if (colorFila === 'celeste') marcar('celeste_anterior', 'Marcada en celeste en la gestión anterior')

    const dniTxt = numeroTexto(v[3])
    const dniDig = dniTxt.replace(/[\s.]/g, '')
    const dniNumero = /^\d{6,9}$/.test(dniDig) ? dniDig : null

    filas.push({
      fila_excel: cr.fila_excel,
      exp: {
        nro_orden: nro, nro_orden_original: ordenTxt || null,
        fecha_inhumacion: inh.fecha, fecha_inhumacion_original: inh.original || null,
        fallecido, dni: dniTxt || null, dni_numero: dniNumero, edad: numeroTexto(v[4]) || null,
        fecha_fallecimiento: fal.fecha, fecha_fallecimiento_original: fal.original || null,
        parcela: numeroTexto(v[6]) || null, fila: numeroTexto(v[7]) || null, sector: sector || null, nivel: numeroTexto(v[9]) || null,
        tipo_ubicacion: tipo, destino, destino_original: texto(v[10]) || null,
        nicho_ataud: texto(v[11]) || null, nicho_urna: texto(v[12]) || null,
        fecha_exhumacion: fechaExh, fecha_exhumacion_original: exhTxt || null,
        exh_traslado_interno: texto(v[20]) || null, exh_osario: texto(v[21]) || null, exh_crematorio: texto(v[22]) || null,
        exh_cocheria: texto(v[23]) || null, exh_traslado: texto(v[24]) || null,
        cocheria: mayus(v[25]) || null, cocheria_original: texto(v[25]) || null,
        forma_pago: formaPago(v[26]), forma_pago_original: texto(v[26]) || null,
        estado, color_libro: colorFila === 'ninguno' ? null : colorFila
      },
      deudo: { telefono: texto(v[27]) || null, vinculo: texto(v[28]) || null },
      original: { valores: v.map(texto), color: cr.color },
      renovaciones,
      revisiones: rev
    })
  }

  // Repetidos de N° de orden
  const porOrden = agrupar(filas.filter((f) => f.exp.nro_orden !== null), (f) => f.exp.nro_orden)
  const repetidos = []
  for (const [n, g] of porOrden) if (g.length > 1) {
    repetidos.push(+n)
    for (const f of g) f.revisiones.push({ tipo: 'orden_repetido', detalle: `El N° ${n} figura ${g.length} veces (${g.map((x) => x.exp.fallecido || 'sin nombre').join(' / ')})` })
  }
  // DNI repetidos
  for (const [dni, g] of agrupar(filas.filter((f) => f.exp.dni_numero), (f) => f.exp.dni_numero)) if (g.length > 1) {
    for (const f of g) f.revisiones.push({ tipo: 'dni_repetido', detalle: `DNI ${dni} también en N° ${g.filter((x) => x !== f).map((x) => x.exp.nro_orden ?? 's/n').join(', ')}` })
  }
  // Doble ocupación en tierra (solo activos)
  let parcelasDobles = 0
  const tierra = filas.filter((f) => f.exp.tipo_ubicacion === 'tierra' && f.exp.estado === 'activo' && f.exp.parcela)
  for (const [, g] of agrupar(tierra, (f) => [f.exp.sector, f.exp.fila, f.exp.parcela].map(normalizar).join('|'))) if (g.length > 1) {
    parcelasDobles++
    for (const f of g) f.revisiones.push({ tipo: 'doble_ocupacion', detalle: `Sector ${f.exp.sector}, fila ${f.exp.fila || '-'}, parcela ${f.exp.parcela}: N° ${g.map((x) => x.exp.nro_orden ?? 's/n').join(', ')}` })
  }
  // Números que faltan en la secuencia
  const numeros = new Set(porOrden.keys())
  const max = Math.max(0, ...[...numeros].map(Number))
  const faltantes = []
  for (let i = 1; i <= max; i++) if (!numeros.has(i)) faltantes.push(i)

  return { filas, resumen: resumir(filas, { repetidos, faltantes, parcelasDobles, maximo: max }) }
}

function agrupar(lista, clave) {
  const m = new Map()
  for (const x of lista) { const k = clave(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x) }
  return m
}

function resumir(filas, extra) {
  const contar = (fn) => filas.filter(fn).length
  const porTipo = {}
  for (const f of filas) for (const r of f.revisiones) porTipo[r.tipo] = (porTipo[r.tipo] || 0) + 1
  const destinos = {}
  for (const f of filas) { const d = f.exp.destino || 'Sin dato'; destinos[d] = (destinos[d] || 0) + 1 }
  return {
    expedientes: filas.length,
    rojas: contar((f) => f.exp.color_libro === 'rojo'),
    rojasSinFecha: contar((f) => f.exp.estado === 'posible_exhumado'),
    celestes: contar((f) => f.exp.color_libro === 'celeste'),
    exhumados: contar((f) => f.exp.estado === 'exhumado'),
    activos: contar((f) => f.exp.estado === 'activo'),
    renovaciones: filas.reduce((a, f) => a + f.renovaciones.length, 0),
    conRevision: contar((f) => f.revisiones.length > 0),
    revisiones: porTipo,
    destinos,
    cocherias: new Set(filas.map((f) => f.exp.cocheria).filter(Boolean)).size,
    ...extra
  }
}
