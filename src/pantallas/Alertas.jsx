import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { fecha } from '../lib/expedientes.js'
import { aprobado } from '../lib/documentos.js'
import { ALERTAS, hora, numeroRecibo, pesos } from '../lib/caja.js'

// Área de la Asesoría: alertas e informe de anulados (diseño, secciones 4 y 10).
export default function Alertas({ abrir, aviso, imprimirInforme }) {
  const [alertas, setAlertas] = useState(null)
  const [anulados, setAnulados] = useState([])
  const [notas, setNotas] = useState({})
  const [nombres, setNombres] = useState({})

  const cargar = useCallback(async () => {
    await supabase.rpc('actualizar_alertas')
    const [a, r, p] = await Promise.all([
      supabase.from('alertas').select('*, expedientes(nro_orden, fallecido)').eq('estado', 'nueva')
        .order('prioridad', { ascending: true }).order('creada_en', { ascending: false }).limit(300),
      supabase.from('recibos').select('*').eq('estado', 'anulado').is('anulacion_aprobada_en', null).order('numero'),
      supabase.from('perfiles').select('id, nombre_completo, usuario')
    ])
    setAlertas(a.data || []); setAnulados(r.data || [])
    setNombres(Object.fromEntries((p.data || []).map((x) => [x.id, x.nombre_completo || x.usuario])))
  }, [])
  useEffect(() => { cargar() }, [cargar])

  async function cerrar(al) {
    const nota = (notas[al.id] || '').trim()
    if (!nota) return aviso('Escriba qué se verificó.', 'error')
    const { error } = await supabase.rpc('cerrar_alerta', { p_id: al.id, p_nota: nota })
    if (error) return aviso(error.message, 'error')
    aviso('Alerta cerrada'); cargar()
  }
  async function aprobar(r) {
    const { error } = await supabase.rpc('aprobar_anulacion', { p_recibo: r.id })
    if (error) return aviso(error.message, 'error')
    aviso('Anulación aprobada'); cargar()
  }

  if (!alertas) return <section className="tarjeta"><p>Cargando alertas…</p></section>
  // prioridad alta primero
  const ordenadas = [...alertas].sort((a, b) => (a.prioridad === b.prioridad ? 0 : a.prioridad === 'alta' ? -1 : 1))

  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Alertas</h1>
        <p>{ordenadas.length === 0 ? 'No hay alertas nuevas.' : `${ordenadas.length} alerta(s) nueva(s).`}
          {' '}Las de fin de semana aparecen primero, marcadas como prioridad alta.</p>
      </section>

      {ordenadas.length > 0 && (
        <section className="tarjeta">
          <ul className="lista-revisiones">
            {ordenadas.map((al) => (
              <li key={al.id} className={al.prioridad === 'alta' ? 'alta' : ''}>
                <p><b>{ALERTAS[al.tipo] || al.tipo}</b>{al.prioridad === 'alta' && <span className="etiqueta-inline aviso">Prioridad alta</span>}</p>
                <p>{al.detalle}</p>
                <p className="nota">{fecha(al.creada_en)} {hora(al.creada_en)} · {nombres[al.usuario_id] || '—'}
                  {al.expediente_id && <> · <button className="enlace" onClick={() => abrir(al.expediente_id)}>
                    Abrir expediente N° {al.expedientes?.nro_orden ?? 's/n'}</button></>}</p>
                <div className="resolver">
                  <input placeholder="Qué se verificó" value={notas[al.id] || ''}
                    onChange={(e) => setNotas({ ...notas, [al.id]: e.target.value })} />
                  <button className="boton-secundario" onClick={() => cerrar(al)}>Cerrar alerta</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="tarjeta">
        <h2>Informe de anulados pendientes de aprobación</h2>
        {anulados.length > 0 && aprobado('informe_anulados') && (
          <div className="acciones"><button className="boton-secundario" onClick={imprimirInforme}>Imprimir informe de anulados</button></div>
        )}
        {anulados.length === 0 ? <p className="nota">No hay anulaciones pendientes.</p> : (
          <div className="tabla-contenedor">
            <table className="tabla tabla-compacta">
              <thead><tr><th>Recibo</th><th>Fecha</th><th>Importe</th><th>Anuló</th><th>Motivo</th><th></th></tr></thead>
              <tbody>
                {anulados.map((r) => (
                  <tr key={r.id}>
                    <td>{numeroRecibo(r.numero)}</td><td>{fecha(r.fecha)}</td><td>{pesos(r.importe)}</td>
                    <td>{nombres[r.anulado_por] || '—'} ({fecha(r.anulado_en)} {hora(r.anulado_en)})</td>
                    <td>{r.motivo_anulacion}</td>
                    <td><button className="boton-secundario" onClick={() => aprobar(r)}>Aprobar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
