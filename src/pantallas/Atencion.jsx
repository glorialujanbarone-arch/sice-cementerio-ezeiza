import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { fecha } from '../lib/expedientes.js'
import { MEDIOS, MEDIOS_COBRO, RESULTADOS, hora, numeroRecibo, pesos } from '../lib/caja.js'

// ---------------------------------------------------------------------
// Atención en el mostrador (diseño, sección 4) + renovación con recibo.
// ---------------------------------------------------------------------
export function TarjetaAtencion({ e, titular, atencion, caja, recargarAtencion, alCobrar, aviso, irACaja }) {
  const [nombre, setNombre] = useState('')
  const [dni, setDni] = useState('')
  const [esTitular, setEsTitular] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const [renovando, setRenovando] = useState(false)
  const [enviando, setEnviando] = useState(false)

  const aqui = atencion && atencion.expediente_id === e.id
  const otra = atencion && !aqui

  useEffect(() => {
    if (esTitular && titular) { setNombre(titular.nombre); setDni(titular.dni || '') }
  }, [esTitular, titular])

  async function iniciar(ev) {
    ev.preventDefault()
    if (!nombre.trim()) return aviso('Escriba el nombre de quien viene.', 'error')
    setEnviando(true)
    const { error } = await supabase.rpc('iniciar_atencion',
      { p_expediente: e.id, p_nombre: nombre, p_dni: dni, p_es_titular: esTitular })
    setEnviando(false)
    if (error) return aviso(error.message, 'error')
    setNombre(''); setDni(''); setEsTitular(false)
    await recargarAtencion()
    aviso('Atención iniciada')
  }

  if (otra) {
    return (
      <section className="tarjeta atencion">
        <h2>Atención</h2>
        <p>Tiene una atención abierta en otro expediente (N° {atencion.nro_orden ?? 's/n'}). Ciérrela antes de atender este.</p>
      </section>
    )
  }

  if (!aqui) {
    return (
      <form className="tarjeta atencion" onSubmit={iniciar}>
        <h2>Atención</h2>
        <p className="nota">Antes de cualquier trámite, registre quién viene.</p>
        <div className="campos">
          <label className="casilla">
            <input type="checkbox" checked={esTitular} onChange={(ev) => setEsTitular(ev.target.checked)} disabled={!titular} />
            Es el titular{!titular && ' (todavía no hay titular cargado)'}
          </label>
          <label>Nombre y apellido de quien viene
            <input value={nombre} onChange={(ev) => setNombre(ev.target.value)} />
          </label>
          <label>DNI
            <input value={dni} onChange={(ev) => setDni(ev.target.value)} inputMode="numeric" />
          </label>
        </div>
        <div className="acciones">
          <button className="boton-primario" disabled={enviando}>{enviando ? 'Iniciando…' : 'Iniciar atención'}</button>
        </div>
      </form>
    )
  }

  return (
    <section className="tarjeta atencion en-curso">
      <h2>Atención en curso</h2>
      <p>Viene: <b>{atencion.visitante_nombre}</b>{atencion.visitante_dni && ` (DNI ${atencion.visitante_dni})`}
        {atencion.es_titular ? ' — es el titular' : ' — no es el titular'} · desde las {hora(atencion.inicio)}</p>
      {!renovando && !cerrando && (
        <div className="acciones">
          <button className="boton-primario" onClick={() => setRenovando(true)}>Renovar</button>
          <button className="boton-secundario" onClick={() => setCerrando(true)}>Cerrar atención</button>
        </div>
      )}
      {renovando && (
        <Renovar e={e} atencion={atencion} caja={caja} aviso={aviso} irACaja={irACaja}
          cancelar={() => setRenovando(false)}
          alCobrar={(id) => { setRenovando(false); alCobrar(id) }} />
      )}
      {cerrando && (
        <CerrarAtencion atencion={atencion} aviso={aviso} cancelar={() => setCerrando(false)}
          alCerrar={async () => { setCerrando(false); await recargarAtencion() }} />
      )}
    </section>
  )
}

function CerrarAtencion({ atencion, aviso, cancelar, alCerrar }) {
  const [resultado, setResultado] = useState('')
  const [notas, setNotas] = useState('')
  async function cerrar() {
    if (!resultado) return aviso('Elija el resultado de la atención.', 'error')
    const { error } = await supabase.rpc('cerrar_atencion', { p_id: atencion.id, p_resultado: resultado, p_notas: notas })
    if (error) return aviso(error.message, 'error')
    aviso('Atención cerrada'); alCerrar()
  }
  return (
    <div className="subpanel">
      <h3>Cerrar atención</h3>
      <div className="campos">
        <label>Resultado
          <select value={resultado} onChange={(ev) => setResultado(ev.target.value)}>
            <option value="">— Elija —</option>
            {Object.entries(RESULTADOS).filter(([k]) => k !== 'sin_cerrar').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Notas (opcional)
          <input value={notas} onChange={(ev) => setNotas(ev.target.value)} />
        </label>
      </div>
      <div className="acciones">
        <button className="boton-primario" onClick={cerrar}>Cerrar atención</button>
        <button className="boton-secundario" onClick={cancelar}>Volver</button>
      </div>
    </div>
  )
}

function Renovar({ e, atencion, caja, aviso, cancelar, alCobrar, irACaja }) {
  const [d, setD] = useState(null)
  const [medio, setMedio] = useState('efectivo')
  const [referencia, setReferencia] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    supabase.rpc('datos_renovacion', { p_expediente: e.id }).then(({ data, error }) => {
      if (error) aviso(error.message, 'error')
      setD(data)
    })
  }, [e.id, aviso])

  async function cobrar() {
    if (!window.confirm(`¿Emitir el recibo por ${pesos(d.importe)} (${MEDIOS[medio]})?`)) return
    setEnviando(true)
    const { data, error } = await supabase.rpc('renovar_y_cobrar',
      { p_atencion: atencion.id, p_medio: medio, p_referencia: referencia })
    setEnviando(false)
    if (error) return aviso(error.message, 'error')
    aviso('Recibo emitido'); alCobrar(data)
  }

  if (!d) return <div className="subpanel"><p>Calculando…</p></div>
  const bloqueado = d.bloqueos.length > 0
  const tipo = { tierra: 'Tierra', nicho_ataud: 'Nicho ataúd', nicho_urna: 'Nicho urna' }[d.tipo] || '—'
  return (
    <div className="subpanel">
      <h3>Renovación</h3>
      <dl className="datos">
        <dt>Tipo</dt><dd>{tipo}</dd>
        <dt>Renovación N°</dt><dd>{d.numero}.ª{d.excepcion && ' (excepción autorizada)'}</dd>
        <dt>Vencimiento anterior</dt><dd>{fecha(d.vencimiento_anterior) || '—'}</dd>
        <dt>Período</dt><dd>{d.periodo ? `${d.periodo} año(s)` : '—'}</dd>
        <dt>Nuevo vencimiento</dt><dd>{fecha(d.nuevo_vencimiento) || '—'}</dd>
        <dt>Importe (tarifa vigente)</dt><dd className="importe">{d.importe != null ? pesos(d.importe) : '—'}</dd>
      </dl>
      {d.bloqueos.map((b) => <p key={b} className="bloqueo">⛔ {b}</p>)}
      {d.avisos.map((a) => <p key={a} className="destacado">⚠ {a}</p>)}
      {!bloqueado && !caja && (
        <p className="bloqueo">⛔ Su caja está cerrada. <button className="enlace" onClick={irACaja}>Abrir la caja</button></p>
      )}
      {!bloqueado && caja && (
        <div className="campos">
          <label>Medio de pago
            <select value={medio} onChange={(ev) => setMedio(ev.target.value)}>
              {Object.entries(MEDIOS_COBRO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {medio === 'transferencia' && (
            <label>N° de transferencia
              <input value={referencia} onChange={(ev) => setReferencia(ev.target.value)} />
            </label>
          )}
        </div>
      )}
      <div className="acciones">
        {!bloqueado && caja && (
          <button className="boton-primario" disabled={enviando} onClick={cobrar}>
            {enviando ? 'Emitiendo…' : `Cobrar ${pesos(d.importe)} y emitir recibo`}
          </button>
        )}
        <button className="boton-secundario" onClick={cancelar}>Volver</button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------
// Titular: primera carga y actualización de datos de contacto (DDJJ).
// ---------------------------------------------------------------------
export function TarjetaTitular({ e, titular, historial, puedeEditar, alGuardar, aviso }) {
  const [editando, setEditando] = useState(false)
  const vacio = { nombre: '', dni: '', cuil: '', domicilio: '', localidad: '', telefono: '', email: '' }
  const [datos, setDatos] = useState(vacio)
  const [vinculo, setVinculo] = useState('')

  function abrir() {
    setDatos(titular ? { ...vacio, domicilio: titular.domicilio || '', localidad: titular.localidad || '',
      telefono: titular.telefono || '', email: titular.email || '', cuil: titular.cuil || '' } : vacio)
    setVinculo('')
    setEditando(true)
  }
  async function guardar() {
    const { error } = await supabase.rpc('guardar_titular', { p_expediente: e.id, p_datos: datos, p_vinculo: vinculo })
    if (error) return aviso(error.message, 'error')
    setEditando(false); aviso(titular ? 'Datos actualizados' : 'Titular cargado'); alGuardar()
  }
  const campo = (k, etiqueta, extra = {}) => (
    <label key={k}>{etiqueta}
      <input value={datos[k]} onChange={(ev) => setDatos({ ...datos, [k]: ev.target.value })} {...extra} />
    </label>
  )

  return (
    <section className="tarjeta">
      <h2>Titular</h2>
      {titular ? (
        <dl className="datos">
          <dt>Nombre</dt><dd>{titular.nombre}</dd>
          <dt>DNI</dt><dd>{titular.dni || '—'}</dd>
          <dt>CUIL</dt><dd>{titular.cuil || '—'}</dd>
          <dt>Vínculo</dt><dd>{titular.vinculo || '—'}</dd>
          <dt>Domicilio</dt><dd>{[titular.domicilio, titular.localidad].filter(Boolean).join(', ') || '—'}</dd>
          <dt>Teléfono</dt><dd>{titular.telefono || '—'}</dd>
          <dt>Email</dt><dd>{titular.email || '—'}</dd>
          <dt>Desde</dt><dd>{fecha(titular.desde)}</dd>
        </dl>
      ) : <p className="nota">Todavía no hay titular cargado en el sistema.</p>}
      {historial.length > 0 && (
        <details className="ayuda">
          <summary>Historial de datos de contacto ({historial.length})</summary>
          <ul>
            {historial.map((h) => (
              <li key={h.id}>{fecha(h.fecha)}: {Object.keys(h.despues).filter((k) => h.antes[k] !== h.despues[k])
                .map((k) => `${k} "${h.antes[k] ?? '—'}" → "${h.despues[k] ?? '—'}"`).join(', ')}</li>
            ))}
          </ul>
        </details>
      )}
      {puedeEditar && !editando && (
        <div className="acciones">
          <button className="boton-secundario" onClick={abrir}>{titular ? 'Actualizar datos de contacto' : 'Cargar titular'}</button>
        </div>
      )}
      {editando && (
        <div className="subpanel">
          {titular && <p className="nota">El nombre y el DNI no se cambian acá: el cambio de titular es otro trámite.</p>}
          <div className="campos">
            {!titular && campo('nombre', 'Nombre y apellido')}
            {!titular && campo('dni', 'DNI', { inputMode: 'numeric' })}
            {(!titular || !titular.cuil) && campo('cuil', 'CUIL', { inputMode: 'numeric' })}
            {campo('domicilio', 'Domicilio')}
            {campo('localidad', 'Localidad')}
            {campo('telefono', 'Teléfono', { inputMode: 'tel' })}
            {campo('email', 'Email', { type: 'email' })}
            {!titular && (
              <label>Vínculo con el fallecido
                <input value={vinculo} onChange={(ev) => setVinculo(ev.target.value)} />
              </label>
            )}
          </div>
          <div className="acciones">
            <button className="boton-primario" onClick={guardar}>Guardar</button>
            <button className="boton-secundario" onClick={() => setEditando(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------
// Recibos del expediente
// ---------------------------------------------------------------------
export function RecibosExpediente({ expedienteId, imprimir, version }) {
  const [lista, setLista] = useState([])
  const cargar = useCallback(async () => {
    const { data } = await supabase.from('recibos').select('id, numero, fecha, concepto, importe, medio, estado, impresiones')
      .eq('expediente_id', expedienteId).order('numero', { ascending: false })
    setLista(data || [])
  }, [expedienteId])
  useEffect(() => { cargar() }, [cargar, version])
  if (lista.length === 0) return null
  return (
    <section className="tarjeta">
      <h2>Recibos emitidos por el sistema</h2>
      <div className="tabla-contenedor">
        <table className="tabla tabla-compacta">
          <thead><tr><th>N°</th><th>Fecha</th><th>Concepto</th><th>Importe</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {lista.map((r) => (
              <tr key={r.id} className={r.estado === 'anulado' ? 'anulado' : ''}>
                <td>{numeroRecibo(r.numero)}</td><td>{fecha(r.fecha)}</td><td>{r.concepto}</td>
                <td>{pesos(r.importe)}</td><td>{r.estado === 'anulado' ? 'Anulado' : 'Emitido'}</td>
                <td>{imprimir && <button className="enlace" onClick={() => imprimir(r.id)}>Ver / imprimir</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
