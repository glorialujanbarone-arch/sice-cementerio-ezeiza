import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAviso } from '../lib/aviso.jsx'
import { ESTADOS, fecha } from '../lib/expedientes.js'
import { COLUMNAS, ESPERADO, REGLAS_COLOR, TIPOS_REVISION, aplicarRegla, coloresEncontrados, compararReglas, interpretar, leerHoja } from '../lib/libro.js'

const LOTE = 250
const letra = (i) => (i < 26 ? String.fromCharCode(65 + i) : 'A' + String.fromCharCode(65 + i - 26))
const num = (n) => Number(n).toLocaleString('es-AR')

// Importación del Libro (solo la Asesoría). El archivo se lee en este
// navegador: no pasa por GitHub ni por ningún otro lado. Hoja2 y Hoja3 no
// se envían. Antes de guardar se muestra un resumen para aprobar.
export default function ImportarLibro({ irARevisar }) {
  const [previa, setPrevia] = useState(undefined) // importación ya existente
  const [archivo, setArchivo] = useState(null)
  const [leyendo, setLeyendo] = useState(false)
  const [hoja, setHoja] = useState(null)
  const [mapa, setMapa] = useState({})
  const [regla, setRegla] = useState('minimo:2')
  const [avance, setAvance] = useState(null)
  const [terminado, setTerminado] = useState(false)
  const aviso = useAviso()

  async function cargarPrevia() {
    const { data } = await supabase.from('importaciones').select('*').in('estado', ['en_curso', 'completa'])
      .order('id', { ascending: false }).limit(1)
    setPrevia(data?.[0] || null)
  }
  useEffect(() => { cargarPrevia() }, [])

  const crudas = useMemo(() => (hoja ? aplicarRegla(hoja.crudas, regla) : []), [hoja, regla])
  const colores = useMemo(() => coloresEncontrados(crudas), [crudas])
  const reglas = useMemo(() => (hoja ? compararReglas(hoja.crudas, mapa) : []), [hoja, mapa])
  const resultado = useMemo(() => (hoja ? interpretar(crudas, mapa) : null), [hoja, crudas, mapa])

  async function elegir(ev) {
    const f = ev.target.files?.[0]
    if (!f) return
    setLeyendo(true); setHoja(null); setArchivo(null)
    try {
      const buffer = await f.arrayBuffer()
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)))
        .map((b) => b.toString(16).padStart(2, '0')).join('')
      const mod = await import('exceljs/dist/exceljs.min.js')
      const ExcelJS = mod.default || mod
      const wb = new ExcelJS.Workbook()
      await wb.xlsx.load(buffer)
      const h = leerHoja(wb)
      setMapa({})
      const coincide = compararReglas(h.crudas, {}).find((r) => r.rojas === ESPERADO.rojas && r.celestes === ESPERADO.celestes)
      setRegla(coincide ? coincide.id : 'minimo:2')
      setHoja(h)
      setArchivo({ nombre: f.name, tamano: f.size, hash })
    } catch (e) {
      aviso('No se pudo leer el archivo. Verifique que sea el Excel del Libro (.xlsx).', 'error')
      console.error(e)
    } finally {
      setLeyendo(false)
      ev.target.value = ''
    }
  }

  async function importar() {
    const { filas, resumen } = resultado
    if (!window.confirm(`¿Importar ${num(filas.length)} expedientes al SICE?\n\nEl Excel original no se modifica.`)) return
    setAvance({ hechos: 0, total: filas.length })
    const ini = await supabase.rpc('importar_libro_iniciar', {
      p_archivo: archivo.nombre, p_sha256: archivo.hash, p_filas: filas.length,
      p_resumen: { ...resumen, faltantes: resumen.faltantes.slice(0, 200), colores: mapa, regla_color: regla }
    })
    if (ini.error) { setAvance(null); return aviso(ini.error.message, 'error') }
    for (let i = 0; i < filas.length; i += LOTE) {
      const { error } = await supabase.rpc('importar_libro_lote', { p_importacion: ini.data, p_filas: filas.slice(i, i + LOTE) })
      if (error) {
        setAvance(null); await cargarPrevia()
        return aviso(`Se interrumpió la importación: ${error.message}. Descártela y vuelva a intentar.`, 'error')
      }
      setAvance({ hechos: Math.min(i + LOTE, filas.length), total: filas.length })
    }
    const fin = await supabase.rpc('importar_libro_finalizar', { p_importacion: ini.data })
    if (fin.error) { setAvance(null); await cargarPrevia(); return aviso(fin.error.message, 'error') }
    setTerminado(true); setHoja(null); await cargarPrevia()
    aviso('Libro importado')
  }

  async function descartar() {
    if (!window.confirm('¿Descartar la importación? Se borran los expedientes importados para poder importar de nuevo. Queda registrado en la auditoría.')) return
    const { error } = await supabase.rpc('importar_libro_descartar', { p_importacion: previa.id })
    if (error) return aviso(error.message, 'error')
    aviso('Importación descartada'); setTerminado(false); cargarPrevia()
  }

  if (previa === undefined) return <section className="tarjeta"><p>Cargando…</p></section>

  if (previa) {
    const completa = previa.estado === 'completa'
    return (
      <section className="tarjeta bienvenida">
        <h1>Importar Libro</h1>
        {completa ? (
          <>
            <p className="destacado-ok">{terminado ? 'Importación terminada.' : 'El Libro ya está importado.'}</p>
            <dl className="datos">
              <dt>Fecha</dt><dd>{fecha(previa.fecha)}</dd>
              <dt>Archivo</dt><dd>{previa.archivo}</dd>
              <dt>Expedientes</dt><dd>{num(previa.filas)}</dd>
            </dl>
            <div className="acciones">
              <button className="boton-primario" onClick={irARevisar}>Ir a "Para revisar"</button>
              <button className="boton-secundario peligro" onClick={descartar}>Descartar importación</button>
            </div>
            <p className="nota">Se puede descartar solo mientras no se haya hecho ninguna corrección.</p>
          </>
        ) : (
          <>
            <p className="destacado">Hay una importación que no terminó ({num(previa.filas)} expedientes, {fecha(previa.fecha)}).</p>
            <p>Descártela para volver a importar desde el principio.</p>
            <button className="boton-primario" onClick={descartar}>Descartar e intentar de nuevo</button>
          </>
        )}
      </section>
    )
  }

  if (avance) {
    const pct = Math.round((avance.hechos / avance.total) * 100)
    return (
      <section className="tarjeta bienvenida">
        <h1>Importando el Libro…</h1>
        <div className="progreso" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
          <div style={{ width: `${pct}%` }} />
        </div>
        <p>{num(avance.hechos)} de {num(avance.total)} expedientes ({pct}%). No cierre esta ventana.</p>
      </section>
    )
  }

  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Importar Libro</h1>
        <ol className="pasos">
          <li>Elija el archivo Excel del Libro Cementerio que está en su computadora.</li>
          <li>El sistema lo lee <b>en esta computadora</b> y le muestra un resumen. Todavía no guarda nada.</li>
          <li>Si el resumen está bien, toque <i>Importar</i>. Se carga solo la <b>Hoja1</b>; la Hoja2 y la Hoja3 no se envían.</li>
        </ol>
        <label className="boton-primario boton-archivo">
          {leyendo ? 'Leyendo el archivo…' : 'Elegir el archivo del Libro'}
          <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={elegir} disabled={leyendo} hidden />
        </label>
        {leyendo && <p className="nota">Puede tardar unos segundos.</p>}
      </section>

      {hoja && resultado && <VistaPrevia archivo={archivo} hoja={hoja} colores={colores} mapa={mapa} setMapa={setMapa}
        resultado={resultado} importar={importar} reglas={reglas} regla={regla} setRegla={setRegla} />}
    </>
  )
}

function Cifra({ nombre, valor, esperado }) {
  const igual = esperado === undefined || Number(valor) === Number(esperado)
  return (
    <tr className={igual ? '' : 'diferencia'}>
      <th>{nombre}</th><td>{num(valor)}</td>
      <td>{esperado === undefined ? '—' : num(esperado)}</td>
      <td>{esperado === undefined ? '' : igual ? '✓' : '⚠ distinto'}</td>
    </tr>
  )
}

function VistaPrevia({ archivo, hoja, colores, mapa, setMapa, resultado, importar, reglas, regla, setRegla }) {
  const { filas, resumen } = resultado
  const otras = hoja.hojas.filter((h) => h !== hoja.hojaLeida)
  return (
    <>
      <section className="tarjeta">
        <h2>1. Archivo</h2>
        <dl className="datos">
          <dt>Nombre</dt><dd>{archivo.nombre} ({(archivo.tamano / 1048576).toFixed(1)} MB)</dd>
          <dt>Hoja que se importa</dt><dd>{hoja.hojaLeida}</dd>
          <dt>Hojas que NO se envían</dt><dd>{otras.join(', ') || '—'}</dd>
          <dt>Títulos en la fila</dt><dd>{hoja.filaTitulos || 'no se encontraron'}</dd>
        </dl>
      </section>

      <section className="tarjeta">
        <h2>2. Cifras</h2>
        <p className="nota">Se comparan con lo que se contó al revisar el Libro el 17/12/2026. Si algo dice "distinto", avíseme antes de importar.</p>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead><tr><th>Dato</th><th>En el archivo</th><th>Esperado</th><th></th></tr></thead>
            <tbody>
              <Cifra nombre="Expedientes" valor={resumen.expedientes} esperado={ESPERADO.expedientes} />
              <Cifra nombre="Filas en rojo (exhumados)" valor={resumen.rojas} esperado={ESPERADO.rojas} />
              <Cifra nombre="Rojas sin fecha de exhumación" valor={resumen.rojasSinFecha} esperado={ESPERADO.rojasSinFecha} />
              <Cifra nombre="Filas en celeste" valor={resumen.celestes} esperado={ESPERADO.celestes} />
              <Cifra nombre="Parcelas de tierra con doble ocupación" valor={resumen.parcelasDobles} esperado={ESPERADO.parcelasDobles} />
              <Cifra nombre="Último N° de orden" valor={resumen.maximo} />
              <Cifra nombre="Renovaciones" valor={resumen.renovaciones} />
              <Cifra nombre="Cocherías distintas (sin unificar)" valor={resumen.cocherias} />
            </tbody>
          </table>
        </div>
        <p>N° de orden repetidos: <b>{resumen.repetidos.join(', ') || 'ninguno'}</b> (esperados: {ESPERADO.repetidos.join(', ')}).<br />
          N° de orden que faltan: <b>{resumen.faltantes.slice(0, 30).join(', ') || 'ninguno'}{resumen.faltantes.length > 30 ? ` y ${resumen.faltantes.length - 30} más` : ''}</b> (esperado: {ESPERADO.faltantes.join(', ')}).</p>
        <p>Destinos: {Object.entries(resumen.destinos).map(([k, v]) => `${k}: ${num(v)}`).join(' · ')}</p>
      </section>

      <section className="tarjeta">
        <h2>3. Colores de las filas</h2>
        <p><b>¿Cuándo se considera pintada una fila?</b> Cada regla da cifras distintas. Se marca con ✓ la que coincide con lo esperado
          ({num(ESPERADO.rojas)} rojas, {num(ESPERADO.rojasSinFecha)} sin fecha, {num(ESPERADO.celestes)} celestes).</p>
        <div className="tabla-contenedor">
          <table className="tabla tabla-compacta">
            <thead><tr><th></th><th>Regla</th><th>Rojas</th><th>Rojas sin fecha</th><th>Celestes</th><th></th></tr></thead>
            <tbody>
              {reglas.map((r) => {
                const ok = r.rojas === ESPERADO.rojas && r.celestes === ESPERADO.celestes
                return (
                  <tr key={r.id} className={regla === r.id ? 'elegida' : ''} onClick={() => setRegla(r.id)}>
                    <td><input type="radio" name="regla" checked={regla === r.id} onChange={() => setRegla(r.id)} aria-label={r.texto} /></td>
                    <td>{r.texto}</td><td>{num(r.rojas)}</td><td>{num(r.rojasSinFecha)}</td><td>{num(r.celestes)}</td>
                    <td>{ok ? '✓ coincide' : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="nota">Colores encontrados con la regla elegida. El sistema sugiere qué es rojo y qué es celeste; si alguno está mal, cámbielo y las cifras se recalculan.</p>
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead><tr><th>Color</th><th>Dónde</th><th>Filas</th><th>Se toma como</th></tr></thead>
            <tbody>
              {colores.map((c) => (
                <tr key={c.clave}>
                  <td><span className="muestra-color" style={{ background: `#${c.hex}` }} /> #{c.hex}</td>
                  <td>{c.origen === 'relleno' ? 'Relleno' : 'Letra'}</td>
                  <td>{num(c.cantidad)}</td>
                  <td>
                    <select value={mapa[c.clave] || c.sugerido} onChange={(e) => setMapa({ ...mapa, [c.clave]: e.target.value })}>
                      <option value="rojo">Rojo (exhumado)</option>
                      <option value="celeste">Celeste (a verificar)</option>
                      <option value="ninguno">Sin significado</option>
                    </select>
                  </td>
                </tr>
              ))}
              {colores.length === 0 && <tr><td colSpan="4">No se encontraron filas pintadas.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta">
        <h2>4. Columnas</h2>
        <p className="nota">Verifique que cada título del Excel corresponda con el dato del SICE.</p>
        <div className="tabla-contenedor">
          <table className="tabla tabla-compacta">
            <thead><tr><th>Col.</th><th>Título en el Excel</th><th>Se carga como</th><th>Ejemplo (1.ª fila)</th></tr></thead>
            <tbody>
              {COLUMNAS.map((c, i) => (
                <tr key={c}>
                  <td>{letra(i)}</td><td>{hoja.titulos[i] || <i>(vacío)</i>}</td><td>{c}</td>
                  <td>{filas[0]?.original.valores[i] || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta">
        <h2>5. Para revisar</h2>
        <p>{num(resumen.conRevision)} expedientes entran marcados. Nada se corrige solo: usted decide caso por caso.</p>
        <ul>
          {Object.entries(resumen.revisiones).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
            <li key={k}>{TIPOS_REVISION[k] || k}: <b>{num(v)}</b></li>
          ))}
        </ul>
      </section>

      <section className="tarjeta">
        <h2>6. Primeros expedientes, tal como quedarían</h2>
        <div className="tabla-contenedor">
          <table className="tabla tabla-compacta">
            <thead><tr><th>N°</th><th>Inhumación</th><th>Fallecido</th><th>DNI</th><th>Ubicación</th><th>Destino</th><th>Estado</th></tr></thead>
            <tbody>
              {filas.slice(0, 8).map((f) => (
                <tr key={f.fila_excel}>
                  <td>{f.exp.nro_orden ?? f.exp.nro_orden_original ?? 's/n'}</td>
                  <td>{fecha(f.exp.fecha_inhumacion) || f.exp.fecha_inhumacion_original}</td>
                  <td>{f.exp.fallecido}</td><td>{f.exp.dni}</td>
                  <td>{[f.exp.sector && `S ${f.exp.sector}`, f.exp.fila && `F ${f.exp.fila}`, f.exp.parcela && `P ${f.exp.parcela}`, f.exp.nivel && `N ${f.exp.nivel}`].filter(Boolean).join(' · ')}</td>
                  <td>{f.exp.destino || f.exp.destino_original}</td><td>{ESTADOS[f.exp.estado]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tarjeta">
        <div className="acciones">
          <button className="boton-primario" onClick={importar}>Importar {num(filas.length)} expedientes</button>
        </div>
        <p className="nota">La importación queda registrada en la auditoría con el nombre del archivo y su huella digital (SHA-256).</p>
      </section>
    </>
  )
}
