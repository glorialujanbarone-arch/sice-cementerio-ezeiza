import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAviso } from '../lib/aviso.jsx'
import { ANIOS_PLAZO_INICIAL, ESTADOS, fecha, semaforo, ubicacion, vencimientoInicial } from '../lib/expedientes.js'
import { COLUMNAS, TIPOS_REVISION } from '../lib/libro.js'
import { RecibosExpediente, TarjetaAtencion, TarjetaTitular } from './Atencion.jsx'

export default function Ficha({ id, perfil, volver, atencion, caja, recargarAtencion, imprimir, irACaja }) {
  const [e, setE] = useState(null)
  const [renov, setRenov] = useState([])
  const [deudo, setDeudo] = useState(null)
  const [revisiones, setRevisiones] = useState([])
  const [original, setOriginal] = useState(null)
  const [noExiste, setNoExiste] = useState(false)
  const [titular, setTitular] = useState(null)
  const [historial, setHistorial] = useState([])
  const [version, setVersion] = useState(0)
  const aviso = useAviso()
  const asesora = perfil.rol === 'asesora'
  const verDeudo = perfil.permisos?.includes('ver_datos_deudos')
  const cajero = perfil.permisos?.includes('caja')
  const verCaja = cajero || asesora || ['director', 'jefe_gabinete'].includes(perfil.rol)

  const cargar = useCallback(async () => {
    const pedidos = [
      supabase.from('expedientes').select('*').eq('id', id).maybeSingle(),
      supabase.from('renovaciones').select('*').eq('expediente_id', id).order('numero'),
      verDeudo ? supabase.from('expedientes_deudo').select('*').eq('expediente_id', id).maybeSingle() : Promise.resolve({ data: null }),
      asesora ? supabase.from('revisiones').select('*').eq('expediente_id', id).order('estado').order('id') : Promise.resolve({ data: [] }),
      asesora ? supabase.from('expedientes_original').select('*').eq('expediente_id', id).maybeSingle() : Promise.resolve({ data: null })
    ]
    pedidos.push(verDeudo
      ? supabase.from('titularidades').select('vinculo, desde, personas(*)').eq('expediente_id', id).is('hasta', null).maybeSingle()
      : Promise.resolve({ data: null }))
    const [a, b, c, d, o, t] = await Promise.all(pedidos)
    if (!a.data) { setNoExiste(true); return }
    setE(a.data); setRenov(b.data || []); setDeudo(c.data); setRevisiones(d.data || []); setOriginal(o.data)
    const tit = t.data ? { ...t.data.personas, vinculo: t.data.vinculo, desde: t.data.desde } : null
    setTitular(tit)
    if (tit) {
      const h = await supabase.from('personas_historial').select('*').eq('persona_id', tit.id).order('fecha', { ascending: false })
      setHistorial(h.data || [])
    } else setHistorial([])
    setVersion((v) => v + 1)
  }, [id, verDeudo, asesora])

  useEffect(() => {
    cargar()
    supabase.rpc('registrar_consulta', { p_expediente: id }).then(() => {})
  }, [id, cargar])

  if (noExiste) return <section className="tarjeta"><p>El expediente no existe.</p><button className="boton-secundario" onClick={volver}>Volver</button></section>
  if (!e) return <section className="tarjeta"><p>Cargando expediente…</p></section>

  const inicial = vencimientoInicial(e.fecha_inhumacion)
  const ultimo = renov.filter((r) => !r.anulada).map((r) => r.vencimiento).filter(Boolean).sort().pop() || inicial
  const s = semaforo(e.estado, ultimo)
  const pendientes = revisiones.filter((r) => r.estado === 'pendiente')
  const dudoso = (valor, original) => (!valor && original ? <span className="dudoso">“{original}” (no se pudo leer)</span> : valor)

  return (
    <>
      <section className="tarjeta bienvenida ficha-cabecera">
        <button className="boton-volver" onClick={volver}>← Volver</button>
        <p className="sigla-expediente">Expediente N° {e.nro_orden ?? 's/n'}</p>
        <h1>{e.fallecido || 'Sin nombre'}</h1>
        <div className="chips">
          <span className={`chip semaforo-chip ${s.color}`}><span className={`semaforo ${s.color}`} aria-hidden="true" />{s.texto}</span>
          {e.estado !== 'activo' && s.texto !== ESTADOS[e.estado] && <span className="chip">{ESTADOS[e.estado]}</span>}
          {e.color_libro && <span className="chip">Fila {e.color_libro} en el Libro</span>}
          {e.bloqueo_judicial && <span className="chip rojo">Bloqueo judicial</span>}
          {asesora && pendientes.length > 0 && <span className="chip aviso">{pendientes.length} para revisar</span>}
        </div>
      </section>

      <section className="grilla-ficha">
        <article className="tarjeta">
          <h2>Datos</h2>
          <dl className="datos">
            <dt>Fecha de inhumación</dt><dd>{dudoso(fecha(e.fecha_inhumacion), e.fecha_inhumacion_original) || '—'}</dd>
            <dt>DNI</dt><dd>{e.dni || '—'}</dd>
            <dt>Edad</dt><dd>{e.edad || '—'}</dd>
            <dt>Fecha de fallecimiento</dt><dd>{dudoso(fecha(e.fecha_fallecimiento), e.fecha_fallecimiento_original) || '—'}</dd>
            <dt>Forma de pago</dt><dd>{e.forma_pago || e.forma_pago_original || '—'}</dd>
            <dt>Cochería</dt><dd>{e.cocheria || '—'}</dd>
          </dl>
        </article>
        <article className="tarjeta">
          <h2>Ubicación</h2>
          <dl className="datos">
            <dt>Tipo</dt><dd>{e.tipo_ubicacion === 'tierra' ? 'Tierra' : e.tipo_ubicacion === 'nicho' ? 'Nicho' : '—'}</dd>
            <dt>Ubicación</dt><dd>{ubicacion(e)}</dd>
            <dt>Destino</dt><dd>{e.destino || e.destino_original || '—'}</dd>
          </dl>
        </article>
        {verDeudo && (
          <article className="tarjeta">
            <h2>Deudo</h2>
            <dl className="datos">
              <dt>Teléfono</dt><dd>{deudo?.telefono || '—'}</dd>
              <dt>Vínculo</dt><dd>{deudo?.vinculo || '—'}</dd>
            </dl>
            <p className="nota">En los registros viejos del Libro, "Vínculo" puede contener el nombre del deudo.
              Los datos completos se cargarán con la digitalización de los expedientes.</p>
          </article>
        )}
      </section>

      {cajero && (
        <TarjetaAtencion e={e} titular={titular} atencion={atencion} caja={caja} aviso={aviso} irACaja={irACaja}
          recargarAtencion={recargarAtencion} alCobrar={(rid) => { cargar(); recargarAtencion(); imprimir(rid) }} />
      )}
      {verDeudo && (
        <TarjetaTitular e={e} titular={titular} historial={historial} puedeEditar={cajero} alGuardar={cargar} aviso={aviso} />
      )}

      <section className="tarjeta">
        <h2>Línea de tiempo</h2>
        <ol className="linea-tiempo">
          <li><b>Inhumación</b> {dudoso(fecha(e.fecha_inhumacion), e.fecha_inhumacion_original) || 'sin fecha'}
            {inicial && <> — vence {fecha(inicial)} ({ANIOS_PLAZO_INICIAL} años)</>}</li>
          {renov.map((r) => (
            <li key={r.id} className={r.anulada ? 'anulada' : ''}>
              <b>{r.numero}.ª renovación</b>{r.anulada && ' (ANULADA)'} {dudoso(fecha(r.fecha), r.fecha_original) || 'sin fecha'}
              {' — vence '}{dudoso(fecha(r.vencimiento), r.vencimiento_original) || 'sin dato'}
              {r.recibo && <> — recibo {r.recibo}</>}{r.excepcion && ' — excepción autorizada'}
            </li>
          ))}
          {(e.fecha_exhumacion || e.fecha_exhumacion_original) && (
            <li>
              <b>Exhumación</b> {fecha(e.fecha_exhumacion) || `“${e.fecha_exhumacion_original}”`}
              {[['Traslado interno', e.exh_traslado_interno], ['Osario', e.exh_osario], ['Crematorio', e.exh_crematorio],
                ['Cochería', e.exh_cocheria], ['Traslado', e.exh_traslado]].filter(([, v]) => v)
                .map(([k, v]) => ` — ${k}: ${v}`).join('')}
            </li>
          )}
        </ol>
      </section>

      {verCaja && <RecibosExpediente expedienteId={e.id} version={version} imprimir={cajero || asesora ? imprimir : null} />}
      {asesora && <Excepciones e={e} alGuardar={cargar} aviso={aviso} />}
      {asesora && revisiones.length > 0 && (
        <Revisiones revisiones={revisiones} alCambiar={cargar} aviso={aviso} />
      )}
      {asesora && <Corregir e={e} renov={renov} alGuardar={cargar} aviso={aviso} />}
      {asesora && original && (
        <section className="tarjeta">
          <details>
            <summary>Fila original del Libro (fila {original.fila_excel} del Excel)</summary>
            <table className="tabla tabla-compacta">
              <tbody>
                {COLUMNAS.map((c, i) => (original.valores[i] ? <tr key={c}><th>{c}</th><td>{original.valores[i]}</td></tr> : null))}
                {original.color && <tr><th>Color de la fila</th><td>{original.color}</td></tr>}
              </tbody>
            </table>
          </details>
        </section>
      )}
    </>
  )
}

function Revisiones({ revisiones, alCambiar, aviso }) {
  const [textos, setTextos] = useState({})
  async function resolver(r) {
    const t = (textos[r.id] || '').trim()
    if (!t) return aviso('Escriba qué se resolvió.', 'error')
    const { error } = await supabase.rpc('resolver_revision', { p_id: r.id, p_resolucion: t })
    if (error) return aviso(error.message, 'error')
    aviso('Revisión resuelta'); alCambiar()
  }
  return (
    <section className="tarjeta">
      <h2>Para revisar</h2>
      <ul className="lista-revisiones">
        {revisiones.map((r) => (
          <li key={r.id} className={r.estado}>
            <p><b>{TIPOS_REVISION[r.tipo] || r.tipo}</b>{r.detalle ? ` — ${r.detalle}` : ''}</p>
            {r.estado === 'resuelta' ? (
              <p className="nota">Resuelta{r.resuelto_en ? ` el ${fecha(r.resuelto_en)}` : ''}: {r.resolucion}</p>
            ) : (
              <div className="resolver">
                <input placeholder="Qué se verificó o corrigió" value={textos[r.id] || ''}
                  onChange={(ev) => setTextos({ ...textos, [r.id]: ev.target.value })} />
                <button className="boton-secundario" onClick={() => resolver(r)}>Marcar resuelta</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

const CAMPOS = [
  ['nro_orden', 'N° de orden', 'number'], ['fallecido', 'Fallecido', 'text'], ['fecha_inhumacion', 'Fecha de inhumación', 'date'],
  ['dni', 'DNI', 'text'], ['edad', 'Edad', 'text'], ['fecha_fallecimiento', 'Fecha de fallecimiento', 'date'],
  ['sector', 'Sector', 'text'], ['fila', 'Pasillo / fila', 'text'], ['parcela', 'Parcela / nicho', 'text'], ['nivel', 'Nivel', 'text'],
  ['tipo_ubicacion', 'Tipo', ['', 'tierra', 'nicho']], ['destino', 'Destino', ['', 'TIERRA', 'NICHO ATAÚD', 'NICHO URNA', 'OSARIO']],
  ['fecha_exhumacion', 'Fecha de exhumación', 'date'], ['cocheria', 'Cochería', 'text'],
  ['forma_pago', 'Forma de pago', ['', 'PAGO', 'INDIGENTE', 'ARANCEL MÍNIMO', 'SIN COBRO', 'ABANDONADO', 'POR ORDEN DEL MUNICIPIO']],
  ['estado', 'Estado', ['activo', 'exhumado', 'posible_exhumado']]
]
const aTexto = (v) => (v === null || v === undefined ? '' : String(v))

function Corregir({ e, renov, alGuardar, aviso }) {
  const [abierto, setAbierto] = useState(false)
  const [valores, setValores] = useState({})
  const [renValores, setRenValores] = useState({})
  const [motivo, setMotivo] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    setValores(Object.fromEntries(CAMPOS.map(([k]) => [k, aTexto(e[k])])))
    setRenValores(Object.fromEntries(renov.map((r) => [r.id, { fecha: aTexto(r.fecha), vencimiento: aTexto(r.vencimiento), recibo: aTexto(r.recibo) }])))
  }, [e, renov])

  const cambios = Object.fromEntries(CAMPOS.filter(([k]) => valores[k] !== aTexto(e[k]))
    .map(([k, , t]) => [k, valores[k] === '' ? null : t === 'number' ? Number(valores[k]) : valores[k]]))
  const cambiosRen = renov.map((r) => {
    const v = renValores[r.id] || {}
    const c = Object.fromEntries(['fecha', 'vencimiento', 'recibo'].filter((k) => (v[k] ?? '') !== aTexto(r[k]))
      .map((k) => [k, v[k] === '' ? null : v[k]]))
    return [r, c]
  }).filter(([, c]) => Object.keys(c).length)
  const hay = Object.keys(cambios).length > 0 || cambiosRen.length > 0

  async function guardar() {
    if (!motivo.trim()) return aviso('Indique el motivo de la corrección.', 'error')
    setGuardando(true)
    if (Object.keys(cambios).length) {
      const { error } = await supabase.rpc('corregir_expediente', { p_id: e.id, p_cambios: cambios, p_motivo: motivo })
      if (error) { setGuardando(false); return aviso(error.message, 'error') }
    }
    for (const [r, c] of cambiosRen) {
      const { error } = await supabase.rpc('corregir_renovacion', { p_id: r.id, p_cambios: c, p_motivo: motivo })
      if (error) { setGuardando(false); return aviso(error.message, 'error') }
    }
    setGuardando(false); setMotivo(''); setAbierto(false)
    aviso('Corrección guardada'); alGuardar()
  }

  if (!abierto) {
    return (
      <section className="tarjeta">
        <button className="boton-secundario" onClick={() => setAbierto(true)}>Corregir datos</button>
        <p className="nota">Cada corrección queda en la auditoría con el dato anterior, el nuevo y el motivo.</p>
      </section>
    )
  }
  return (
    <section className="tarjeta">
      <h2>Corregir datos</h2>
      <div className="campos campos-ficha">
        {CAMPOS.map(([k, etiqueta, tipo]) => (
          <label key={k} className={valores[k] !== aTexto(e[k]) ? 'cambiado' : ''}>{etiqueta}
            {Array.isArray(tipo) ? (
              <select value={valores[k] ?? ''} onChange={(ev) => setValores({ ...valores, [k]: ev.target.value })}>
                {tipo.map((o) => <option key={o} value={o}>{o === '' ? '— Sin dato —' : (ESTADOS[o] || o)}</option>)}
              </select>
            ) : (
              <input type={tipo} value={valores[k] ?? ''} onChange={(ev) => setValores({ ...valores, [k]: ev.target.value })} />
            )}
          </label>
        ))}
      </div>
      {renov.map((r) => (
        <fieldset key={r.id} className="campos campos-ficha">
          <legend>{r.numero}.ª renovación</legend>
          {[['fecha', 'Fecha', 'date'], ['vencimiento', 'Vencimiento', 'date'], ['recibo', 'Recibo', 'text']].map(([k, et, t]) => (
            <label key={k} className={(renValores[r.id]?.[k] ?? '') !== aTexto(r[k]) ? 'cambiado' : ''}>{et}
              <input type={t} value={renValores[r.id]?.[k] ?? ''}
                onChange={(ev) => setRenValores({ ...renValores, [r.id]: { ...renValores[r.id], [k]: ev.target.value } })} />
            </label>
          ))}
        </fieldset>
      ))}
      <label className="motivo">Motivo de la corrección (obligatorio)
        <input value={motivo} onChange={(ev) => setMotivo(ev.target.value)} placeholder="Ej.: según expediente en papel" />
      </label>
      <div className="acciones">
        <button className="boton-primario" disabled={!hay || guardando} onClick={guardar}>
          {guardando ? 'Guardando…' : 'Guardar corrección'}
        </button>
        <button className="boton-secundario" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </section>
  )
}

// Solo la Asesoría: bloqueo judicial y autorización de renovación de excepción.
function Excepciones({ e, alGuardar, aviso }) {
  const [abierto, setAbierto] = useState(false)
  const [anios, setAnios] = useState('1')
  const [motivo, setMotivo] = useState('')
  async function autorizar() {
    const { error } = await supabase.rpc('autorizar_excepcion', { p_expediente: e.id, p_anios: Number(anios), p_motivo: motivo })
    if (error) return aviso(error.message, 'error')
    aviso('Excepción autorizada'); setMotivo(''); setAbierto(false); alGuardar()
  }
  async function bloqueo() {
    if (!motivo.trim()) return aviso('Indique el motivo.', 'error')
    const { error } = await supabase.rpc('bloquear_expediente', { p_id: e.id, p_bloqueado: !e.bloqueo_judicial, p_motivo: motivo })
    if (error) return aviso(error.message, 'error')
    aviso(e.bloqueo_judicial ? 'Bloqueo levantado' : 'Expediente bloqueado'); setMotivo(''); setAbierto(false); alGuardar()
  }
  if (!abierto) {
    return (
      <section className="tarjeta">
        <button className="boton-secundario" onClick={() => setAbierto(true)}>Autorizaciones y bloqueo judicial</button>
        {e.bloqueo_judicial && <p className="nota">Bloqueado: {e.bloqueo_motivo}</p>}
      </section>
    )
  }
  return (
    <section className="tarjeta">
      <h2>Autorizaciones y bloqueo judicial</h2>
      <div className="campos">
        <label>Motivo (obligatorio)
          <input value={motivo} onChange={(ev) => setMotivo(ev.target.value)} />
        </label>
        <label>Renovación de excepción (tierra)
          <select value={anios} onChange={(ev) => setAnios(ev.target.value)}>
            <option value="1">1 año</option>
            <option value="2">2 años</option>
          </select>
        </label>
      </div>
      <div className="acciones">
        <button className="boton-primario" onClick={autorizar}>Autorizar excepción</button>
        <button className="boton-secundario peligro" onClick={bloqueo}>{e.bloqueo_judicial ? 'Levantar bloqueo judicial' : 'Poner bloqueo judicial'}</button>
        <button className="boton-secundario" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </section>
  )
}
