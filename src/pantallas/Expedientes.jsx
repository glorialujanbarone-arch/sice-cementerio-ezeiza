import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { COINCIDE, ESTADOS, fecha, semaforo, ubicacion } from '../lib/expedientes.js'

// Buscador único e instantáneo (diseño, sección 4).
export default function Expedientes({ busqueda, setBusqueda, abrir }) {
  const [resultados, setResultados] = useState(null)
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')
  const ultima = useRef(0)
  const entrada = useRef(null)

  useEffect(() => { entrada.current?.focus() }, [])

  useEffect(() => {
    const q = busqueda.trim()
    if (q.length < 1 || (q.length < 2 && !/^\d/.test(q))) { setResultados(null); return }
    const numero = ++ultima.current
    setBuscando(true)
    const t = setTimeout(async () => {
      const { data, error } = await supabase.rpc('buscar_expedientes', { p_q: q, p_limite: 50 })
      if (numero !== ultima.current) return
      setBuscando(false)
      setError(error ? 'No se pudo buscar. Revise la conexión.' : '')
      setResultados(data || [])
    }, 250)
    return () => clearTimeout(t)
  }, [busqueda])

  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Expedientes</h1>
        <label className="buscador">
          <span>Buscar por apellido o nombre, parcela, N° de orden o DNI</span>
          <input ref={entrada} type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Ej.: perez jose · 1520 · 20.111.222" autoComplete="off" spellCheck="false"
            enterKeyHint="search" />
        </label>
        <p className="nota">No hace falta escribir tildes ni mayúsculas. El DNI se puede escribir con o sin puntos.</p>
      </section>

      {error && <p className="mensaje-aviso" role="alert">{error}</p>}
      {buscando && !resultados && <section className="tarjeta"><p>Buscando…</p></section>}

      {resultados && (
        <section className="tarjeta">
          <p className="nota" aria-live="polite">
            {resultados.length === 0 ? 'No se encontraron expedientes.' :
              resultados.length === 50 ? 'Se muestran los primeros 50 resultados. Escriba más para afinar la búsqueda.' :
                `${resultados.length} resultado(s).`}
          </p>
          <ul className="resultados">
            {resultados.map((r) => {
              const s = semaforo(r.estado, r.ultimo_vencimiento)
              return (
                <li key={r.id}>
                  <button className="resultado" onClick={() => abrir(r.id)}>
                    <span className={`semaforo ${s.color}`} title={s.texto} aria-hidden="true" />
                    <span className="resultado-cuerpo">
                      <span className="resultado-titulo">
                        <b>N° {r.nro_orden ?? 's/n'}</b> — {r.fallecido || 'Sin nombre'}
                      </span>
                      <span className="resultado-detalle">
                        {ubicacion(r)}{r.destino ? ` · ${r.destino}` : ''}
                        {r.fecha_inhumacion ? ` · Inhumación ${fecha(r.fecha_inhumacion)}` : ''}
                      </span>
                      <span className="resultado-detalle">
                        {s.texto}{r.estado !== 'activo' && s.texto !== ESTADOS[r.estado] ? ` · ${ESTADOS[r.estado]}` : ''}
                        {' · '}Coincide por {COINCIDE[r.coincide]}
                        {r.pendientes > 0 && <span className="etiqueta-inline aviso">{r.pendientes} para revisar</span>}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
