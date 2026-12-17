import { Fragment, useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { fecha } from '../lib/expedientes.js'
import { aprobado } from '../lib/documentos.js'
import { CONCEPTOS, numeroRecibo, pesos } from '../lib/caja.js'

const hoyISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Configuración (solo la Asesoría): tarifas, numeración de recibos y anulaciones.
export default function Configuracion({ aviso, imprimirActa }) {
  const [tarifas, setTarifas] = useState([])
  const [num, setNum] = useState(null)
  const [params, setParams] = useState({})
  const [nueva, setNueva] = useState({ concepto: 'renovacion_tierra', importe: '', desde: hoyISO(), ordenanza: '' })
  const [primero, setPrimero] = useState('')
  const [acta, setActa] = useState('')

  const cargar = useCallback(async () => {
    const [t, n, p] = await Promise.all([
      supabase.from('tarifas').select('*').order('vigente_desde', { ascending: false }).order('id', { ascending: false }),
      supabase.from('numeracion').select('*').eq('clave', 'recibo').maybeSingle(),
      supabase.from('parametros').select('*')
    ])
    setTarifas(t.data || []); setNum(n.data)
    setParams(Object.fromEntries((p.data || []).map((x) => [x.clave, x.valor])))
  }, [])
  useEffect(() => { cargar() }, [cargar])

  async function guardarTarifa() {
    const importe = Number(String(nueva.importe).replace(/\./g, '').replace(',', '.'))
    if (!importe && importe !== 0) return aviso('Escriba el importe.', 'error')
    if (!window.confirm(`¿Cargar ${CONCEPTOS[nueva.concepto]}: ${pesos(importe)} desde el ${fecha(nueva.desde)}?`)) return
    const { error } = await supabase.rpc('guardar_tarifa', { p_concepto: nueva.concepto, p_importe: importe,
      p_vigente_desde: nueva.desde, p_ordenanza: nueva.ordenanza })
    if (error) return aviso(error.message, 'error')
    aviso('Tarifa cargada'); setNueva({ ...nueva, importe: '', ordenanza: '' }); cargar()
  }
  async function fijar() {
    const n = Number(primero)
    if (!n) return aviso('Escriba el número del primer recibo del sistema.', 'error')
    if (!window.confirm(`¿El primer recibo del sistema será el N° ${numeroRecibo(n)}? No se puede cambiar después del primer recibo.`)) return
    const { error } = await supabase.rpc('fijar_numeracion_recibos', { p_primer_numero: n, p_nota: acta })
    if (error) return aviso(error.message, 'error')
    aviso('Numeración fijada'); cargar()
  }
  async function cambiarAnulacion(v) {
    const { error } = await supabase.rpc('guardar_parametro', { p_clave: 'anulacion_solo_mismo_dia', p_valor: v })
    if (error) return aviso(error.message, 'error')
    aviso('Configuración guardada'); cargar()
  }

  const hoy = hoyISO()
  const vigente = (c) => tarifas.find((t) => t.concepto === c && t.vigente_desde <= hoy)

  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Configuración</h1>
        <p>Tarifas, numeración de recibos y anulaciones. Cada cambio queda en la auditoría.</p>
      </section>

      <section className="tarjeta">
        <h2>Tarifas vigentes</h2>
        <dl className="datos">
          {Object.entries(CONCEPTOS).map(([c, t]) => {
            const v = vigente(c)
            return <Fragment key={c}><dt>{t}</dt><dd>{v ? `${pesos(v.importe)} (desde ${fecha(v.vigente_desde)}${v.ordenanza ? `, ${v.ordenanza}` : ''})` : <span className="dudoso">Sin cargar</span>}</dd></Fragment>
          })}
        </dl>
        <h3>Cargar una tarifa nueva</h3>
        <p className="nota">Las tarifas no se borran: una nueva reemplaza a la anterior desde la fecha indicada.</p>
        <div className="campos">
          <label>Concepto
            <select value={nueva.concepto} onChange={(e) => setNueva({ ...nueva, concepto: e.target.value })}>
              {Object.entries(CONCEPTOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Importe ($)
            <input value={nueva.importe} onChange={(e) => setNueva({ ...nueva, importe: e.target.value })} inputMode="decimal" placeholder="Ej.: 45000" />
          </label>
          <label>Vigente desde
            <input type="date" value={nueva.desde} onChange={(e) => setNueva({ ...nueva, desde: e.target.value })} />
          </label>
          <label>Ordenanza (opcional)
            <input value={nueva.ordenanza} onChange={(e) => setNueva({ ...nueva, ordenanza: e.target.value })} />
          </label>
        </div>
        <div className="acciones"><button className="boton-primario" onClick={guardarTarifa}>Cargar tarifa</button></div>
        {tarifas.length > 0 && (
          <details className="ayuda">
            <summary>Historial de tarifas ({tarifas.length})</summary>
            <ul>{tarifas.map((t) => <li key={t.id}>{CONCEPTOS[t.concepto]}: {pesos(t.importe)} desde {fecha(t.vigente_desde)}{t.ordenanza && ` — ${t.ordenanza}`}</li>)}</ul>
          </details>
        )}
      </section>

      <section className="tarjeta">
        <h2>Numeración de recibos</h2>
        {num?.ultimo != null ? (
          <p>Fijada el {fecha(num.fijado_en)}. Último número usado: <b>{numeroRecibo(num.ultimo)}</b>; el próximo recibo será el <b>{numeroRecibo(Number(num.ultimo) + 1)}</b>.
            {num.nota && <><br /><span className="nota">Acta: {num.nota}</span></>}
            {aprobado('acta_cierre_lote') && <><br /><button className="enlace" onClick={imprimirActa}>Imprimir el acta de cierre del lote de papel</button></>}</p>
        ) : (
          <>
            <p>La numeración continúa la del último recibo de papel. Se fija <b>una sola vez</b>, antes del primer recibo.</p>
            <div className="campos">
              <label>N° del primer recibo del sistema
                <input value={primero} onChange={(e) => setPrimero(e.target.value.replace(/\D/g, ''))} inputMode="numeric" />
              </label>
              <label>Acta de cierre del lote de papel
                <input value={acta} onChange={(e) => setActa(e.target.value)} placeholder="Ej.: Acta N° …, lote hasta el recibo N° …" />
              </label>
            </div>
            <div className="acciones"><button className="boton-primario" onClick={fijar}>Fijar numeración</button></div>
          </>
        )}
      </section>

      <section className="tarjeta">
        <h2>Anulación de recibos</h2>
        <label className="casilla">
          <input type="checkbox" checked={params.anulacion_solo_mismo_dia === true}
            onChange={(e) => cambiarAnulacion(e.target.checked)} />
          Los cajeros solo pueden anular en el mismo día y antes de cerrar la caja (después, solo la Asesoría)
        </label>
      </section>
    </>
  )
}
