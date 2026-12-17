import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { fecha } from '../lib/expedientes.js'
import { MEDIOS, hora, numeroRecibo, pesos } from '../lib/caja.js'

// Caja diaria del cajero (diseño, sección 10).
export default function Caja({ caja, recargarCaja, imprimir, imprimirPlanilla, imprimirTesoreria, aviso }) {
  const [recibos, setRecibos] = useState([])
  const [cerrando, setCerrando] = useState(false)
  const [obs, setObs] = useState('')
  const [anulando, setAnulando] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [ultimas, setUltimas] = useState([])

  const cargar = useCallback(async () => {
    if (caja) {
      const { data } = await supabase.from('recibos').select('*').eq('caja_id', caja.id).order('numero')
      setRecibos(data || [])
    } else {
      const { data } = await supabase.from('cajas').select('*').not('cerrada_en', 'is', null)
        .order('id', { ascending: false }).limit(5)
      setUltimas(data || [])
    }
  }, [caja])
  useEffect(() => { cargar() }, [cargar])

  async function abrir() {
    const { error } = await supabase.rpc('abrir_caja')
    if (error) return aviso(error.message, 'error')
    aviso('Caja abierta'); recargarCaja()
  }
  async function cerrar() {
    if (!window.confirm('¿Cerrar la caja? Después no se puede emitir ni anular recibos en esta caja.')) return
    const id = caja.id
    const { error } = await supabase.rpc('cerrar_caja', { p_observaciones: obs })
    if (error) return aviso(error.message, 'error')
    aviso('Caja cerrada'); setCerrando(false); await recargarCaja(); imprimirPlanilla(id)
  }
  async function anular() {
    if (!motivo.trim()) return aviso('Indique el motivo de la anulación.', 'error')
    const { error } = await supabase.rpc('anular_recibo', { p_recibo: anulando.id, p_motivo: motivo })
    if (error) return aviso(error.message, 'error')
    aviso('Recibo anulado'); setAnulando(null); setMotivo(''); cargar()
  }

  if (!caja) {
    return (
      <>
        <section className="tarjeta bienvenida">
          <h1>Caja</h1>
          <p>Su caja está cerrada. Ábrala para poder cobrar y emitir recibos.</p>
          <div className="acciones">
            <button className="boton-primario" onClick={abrir}>Abrir caja</button>
            <button className="boton-secundario" onClick={imprimirTesoreria}>Planilla de entrega a Tesorería</button>
          </div>
        </section>
        {ultimas.length > 0 && (
          <section className="tarjeta">
            <h2>Últimas cajas cerradas</h2>
            <ul className="lista-simple">
              {ultimas.map((c) => (
                <li key={c.id}>{fecha(c.fecha)} — cerrada a las {hora(c.cerrada_en)}{' '}
                  <button className="enlace" onClick={() => imprimirPlanilla(c.id)}>Ver planilla</button></li>
              ))}
            </ul>
          </section>
        )}
      </>
    )
  }

  const emitidos = recibos.filter((r) => r.estado === 'emitido')
  const total = emitidos.reduce((a, r) => a + Number(r.importe), 0)
  const porMedio = Object.keys(MEDIOS).map((m) => [m, emitidos.filter((r) => r.medio === m).reduce((a, r) => a + Number(r.importe), 0)])

  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Caja del {fecha(caja.fecha)}</h1>
        <p>Abierta a las {hora(caja.abierta_en)} · {emitidos.length} recibo(s) emitido(s) — total <b>{pesos(total)}</b>.</p>
        <p className="nota">{porMedio.filter(([, v]) => v > 0).map(([m, v]) => `${MEDIOS[m]}: ${pesos(v)}`).join(' · ') || 'Todavía sin cobros.'}</p>
        {!cerrando ? (
          <div className="acciones">
            <button className="boton-secundario" onClick={() => setCerrando(true)}>Cerrar caja</button>
            <button className="boton-secundario" onClick={imprimirTesoreria}>Planilla de entrega a Tesorería</button>
          </div>
        ) : (
          <div className="subpanel">
            <label className="motivo">Observaciones (opcional)
              <input value={obs} onChange={(ev) => setObs(ev.target.value)} />
            </label>
            <div className="acciones">
              <button className="boton-primario" onClick={cerrar}>Cerrar caja e imprimir planilla</button>
              <button className="boton-secundario" onClick={() => setCerrando(false)}>Cancelar</button>
            </div>
          </div>
        )}
      </section>

      <section className="tarjeta">
        <h2>Recibos de esta caja</h2>
        {recibos.length === 0 ? <p className="nota">Para cobrar, busque el expediente, inicie la atención y toque "Renovar".</p> : (
          <div className="tabla-contenedor">
            <table className="tabla tabla-compacta">
              <thead><tr><th>N°</th><th>Hora</th><th>Expediente</th><th>Titular</th><th>Concepto</th><th>Medio</th><th>Importe</th><th></th></tr></thead>
              <tbody>
                {recibos.map((r) => (
                  <tr key={r.id} className={r.estado === 'anulado' ? 'anulado' : ''}>
                    <td>{numeroRecibo(r.numero)}</td><td>{hora(r.emitido_en)}</td><td>{r.nro_orden ?? 's/n'}</td>
                    <td>{r.titular_nombre}</td><td>{r.concepto}</td><td>{MEDIOS[r.medio]}</td>
                    <td>{pesos(r.importe)}{r.estado === 'anulado' && ' (ANULADO)'}</td>
                    <td className="sin-corte">
                      <button className="enlace" onClick={() => imprimir(r.id)}>Imprimir</button>
                      {r.estado === 'emitido' && <> · <button className="enlace peligro" onClick={() => { setAnulando(r); setMotivo('') }}>Anular</button></>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {anulando && (
          <div className="subpanel">
            <h3>Anular el recibo {numeroRecibo(anulando.numero)} ({pesos(anulando.importe)})</h3>
            <p className="nota">La anulación queda en el informe de anulados, que aprueba la Asesoría. Si era una renovación, también se anula.</p>
            <label className="motivo">Motivo (obligatorio)
              <input value={motivo} onChange={(ev) => setMotivo(ev.target.value)} />
            </label>
            <div className="acciones">
              <button className="boton-primario peligro-lleno" onClick={anular}>Anular recibo</button>
              <button className="boton-secundario" onClick={() => setAnulando(null)}>Cancelar</button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
