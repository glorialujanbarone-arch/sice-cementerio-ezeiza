import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { TIPOS_REVISION } from '../lib/libro.js'

const POR_PAGINA = 100

// Lista "Para revisar": lo dudoso del Libro, agrupado por tipo.
export default function Revisar({ tipo, setTipo, abrir }) {
  const [resumen, setResumen] = useState(null)
  const [items, setItems] = useState([])
  const [hayMas, setHayMas] = useState(false)

  useEffect(() => {
    supabase.rpc('resumen_revisiones').then(({ data }) => setResumen(data || []))
  }, [])

  useEffect(() => { if (tipo) cargar(0) }, [tipo]) // eslint-disable-line react-hooks/exhaustive-deps

  async function cargar(desde) {
    const { data } = await supabase.from('revisiones')
      .select('id, tipo, detalle, expediente_id, expedientes(nro_orden, fallecido)')
      .eq('estado', 'pendiente').eq('tipo', tipo).order('id').range(desde, desde + POR_PAGINA - 1)
    const lista = data || []
    setItems(desde === 0 ? lista : [...items, ...lista])
    setHayMas(lista.length === POR_PAGINA)
  }

  if (!resumen) return <section className="tarjeta"><p>Cargando…</p></section>
  const total = resumen.reduce((a, r) => a + Number(r.pendientes), 0)

  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Para revisar</h1>
        {resumen.length === 0 ? (
          <p>Todavía no hay datos importados.</p>
        ) : (
          <>
            <p>{total.toLocaleString('es-AR')} casos pendientes. Elija un tipo para ver la lista.
              Cada caso se resuelve desde la ficha del expediente.</p>
            <div className="tipos-revision">
              {resumen.map((r) => (
                <button key={r.tipo} className={`tipo-revision ${tipo === r.tipo ? 'activo' : ''}`} onClick={() => setTipo(r.tipo)}>
                  <span>{TIPOS_REVISION[r.tipo] || r.tipo}</span>
                  <b>{Number(r.pendientes).toLocaleString('es-AR')}</b>
                  {Number(r.resueltas) > 0 && <small>{Number(r.resueltas).toLocaleString('es-AR')} resueltas</small>}
                </button>
              ))}
            </div>
          </>
        )}
      </section>

      {tipo && (
        <section className="tarjeta">
          <h2>{TIPOS_REVISION[tipo] || tipo}</h2>
          {items.length === 0 ? <p>No hay casos pendientes de este tipo.</p> : (
            <ul className="resultados">
              {items.map((r) => (
                <li key={r.id}>
                  <button className="resultado" onClick={() => abrir(r.expediente_id)}>
                    <span className="resultado-cuerpo">
                      <span className="resultado-titulo"><b>N° {r.expedientes?.nro_orden ?? 's/n'}</b> — {r.expedientes?.fallecido || 'Sin nombre'}</span>
                      <span className="resultado-detalle">{r.detalle}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {hayMas && <button className="boton-secundario" onClick={() => cargar(items.length)}>Ver más</button>}
        </section>
      )}
    </>
  )
}
