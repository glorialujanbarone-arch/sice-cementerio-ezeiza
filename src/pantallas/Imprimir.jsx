import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ROLES } from '../lib/roles.js'
import { fecha } from '../lib/expedientes.js'
import { MEDIOS, hora, importeEnLetras, numeroRecibo, pesos } from '../lib/caja.js'

// Documentos impresos. Formato institucional; en los impresos figura el
// rol, nunca el nombre de la persona (diseño, sección 2).
const EJEMPLARES = ['Ejemplar 1 — Contribuyente', 'Ejemplar 2 — Tesorería', 'Ejemplar 3 — Archivo']

function Membrete({ titulo, derecha }) {
  return (
    <header className="membrete">
      <div>
        <p className="membrete-muni">MUNICIPALIDAD DE EZEIZA</p>
        <p className="membrete-sub">Cementerio Municipal</p>
      </div>
      <div className="membrete-titulo">{titulo}</div>
      <div className="membrete-derecha">{derecha}</div>
    </header>
  )
}

export function ImprimirRecibo({ id, volver, aviso }) {
  const [r, setR] = useState(null)
  const [rolCajero, setRolCajero] = useState('')
  const [renov, setRenov] = useState(null)
  const [duplicado, setDuplicado] = useState(false)

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('recibos').select('*').eq('id', id).maybeSingle()
      setR(data)
      if (data) {
        setDuplicado(data.impresiones >= 1)
        const rn = await supabase.from('renovaciones').select('*').eq('recibo_id', id).maybeSingle()
        setRolCajero(ROLES[data.rol_emisor] || 'Administración y Caja')
        setRenov(rn.data)
      }
    })()
  }, [id])

  async function imprimir() {
    const { data, error } = await supabase.rpc('registrar_impresion', { p_recibo: id })
    if (error) return aviso(error.message, 'error')
    setDuplicado(data > 1)
    setTimeout(() => window.print(), 100)
  }

  if (!r) return <section className="tarjeta"><p>Cargando recibo…</p></section>
  const d = r.detalle || {}
  const anulado = r.estado === 'anulado'

  return (
    <>
      <section className="tarjeta no-imprimir">
        <button className="boton-volver" onClick={volver}>← Volver</button>
        <h1 className="titulo-seccion">Recibo {numeroRecibo(r.numero)}</h1>
        <p>{anulado ? 'Este recibo está ANULADO.' : duplicado
          ? 'Este recibo ya se imprimió: la nueva impresión saldrá marcada "DUPLICADO" y queda registrada.'
          : 'Revise los datos y toque Imprimir. Se imprimen el recibo por triplicado y el formulario de renovación con el talón.'}</p>
        <div className="acciones"><button className="boton-primario" onClick={imprimir}>Imprimir</button></div>
      </section>

      <div className="hoja">
        {EJEMPLARES.map((ej) => (
          <article key={ej} className="recibo">
            {(duplicado || anulado) && <div className="marca-agua">{anulado ? 'ANULADO' : 'DUPLICADO'}</div>}
            <Membrete titulo="RECIBO" derecha={<><b>N° {numeroRecibo(r.numero)}</b><br />{fecha(r.fecha)} {hora(r.emitido_en)}</>} />
            <div className="recibo-cuerpo">
              <p><span>Recibí de:</span> <b>{r.titular_nombre}</b>{r.titular_dni && ` — DNI ${r.titular_dni}`} (titular)</p>
              <p><span>La suma de:</span> <b>{importeEnLetras(r.importe)}</b></p>
              <p><span>Concepto:</span> {r.concepto}{d.nuevo_vencimiento && ` — vence el ${fecha(d.nuevo_vencimiento)}`}</p>
              <p><span>Expediente:</span> N° {r.nro_orden ?? 's/n'} — {r.fallecido} — {r.ubicacion}</p>
              <p><span>Medio de pago:</span> {MEDIOS[r.medio]}{r.referencia_pago && ` (N° ${r.referencia_pago})`}</p>
            </div>
            <div className="recibo-pie">
              <div className="recibo-importe">{pesos(r.importe)}</div>
              <div className="firma">Firma y sello<br /><small>{rolCajero}</small></div>
            </div>
            <p className="recibo-ejemplar">{ej} · Código de verificación: <b>{r.codigo_verificacion}</b></p>
          </article>
        ))}
      </div>

      {renov && (
        <div className="hoja">
          <article className="formulario-impreso">
            {(duplicado || anulado) && <div className="marca-agua">{anulado ? 'ANULADO' : 'DUPLICADO'}</div>}
            <Membrete titulo="RENOVACIÓN" derecha={<>Recibo N° {numeroRecibo(r.numero)}<br />{fecha(r.fecha)}</>} />
            <table className="tabla-impresa">
              <tbody>
                <tr><th>Expediente N°</th><td>{r.nro_orden ?? 's/n'}</td><th>Fallecido</th><td>{r.fallecido}</td></tr>
                <tr><th>Ubicación</th><td colSpan="3">{r.ubicacion}</td></tr>
                <tr><th>Tipo</th><td>{{ tierra: 'Tierra', nicho_ataud: 'Nicho ataúd', nicho_urna: 'Nicho urna' }[renov.tipo]}</td>
                  <th>Renovación N°</th><td>{renov.numero}.ª{renov.excepcion && ' (excepción autorizada)'}</td></tr>
                <tr><th>Vencimiento anterior</th><td>{fecha(d.vencimiento_anterior)}</td><th>Período</th><td>{renov.periodo_anios} año(s)</td></tr>
                <tr><th>Nuevo vencimiento</th><td><b>{fecha(renov.vencimiento)}</b></td><th>Importe</th><td>{pesos(r.importe)} ({MEDIOS[r.medio]})</td></tr>
                <tr><th>Titular</th><td colSpan="3">{r.titular_nombre}{r.titular_dni && ` — DNI ${r.titular_dni}`}</td></tr>
              </tbody>
            </table>
            <div className="firmas">
              <div className="firma">Firma del deudo / titular<br /><small>Aclaración y DNI</small></div>
              <div className="firma">Cajero/a<br /><small>{rolCajero}</small></div>
              <div className="firma">Control<br /><small>Supervisión de Administración</small></div>
            </div>
            <div className="talon">
              <p className="corte">✂ - - - - - - - - - - - - - - - Talón para el deudo - - - - - - - - - - - - - - -</p>
              <p><b>Cementerio Municipal de Ezeiza</b> — Renovación {renov.numero}.ª del expediente N° {r.nro_orden ?? 's/n'} ({r.fallecido}).</p>
              <p>Pagado: {pesos(r.importe)} — Recibo N° {numeroRecibo(r.numero)} del {fecha(r.fecha)}.</p>
              <p><b>Próximo vencimiento: {fecha(renov.vencimiento)}</b>. Código de verificación: {r.codigo_verificacion}</p>
            </div>
          </article>
        </div>
      )}
    </>
  )
}

export function ImprimirPlanilla({ cajaId, volver }) {
  const [c, setC] = useState(null)
  const [recibos, setRecibos] = useState([])
  const [rol, setRol] = useState('')
  useEffect(() => {
    (async () => {
      const [a, b] = await Promise.all([
        supabase.from('cajas').select('*').eq('id', cajaId).maybeSingle(),
        supabase.from('recibos').select('*').eq('caja_id', cajaId).order('numero')
      ])
      setC(a.data); setRecibos(b.data || [])
      setRol(ROLES[a.data?.rol_cajero] || '')
    })()
  }, [cajaId])
  if (!c) return <section className="tarjeta"><p>Cargando planilla…</p></section>
  const emitidos = recibos.filter((r) => r.estado === 'emitido')
  const anulados = recibos.filter((r) => r.estado === 'anulado')
  const suma = (l) => l.reduce((a, r) => a + Number(r.importe), 0)
  return (
    <>
      <section className="tarjeta no-imprimir">
        <button className="boton-volver" onClick={volver}>← Volver</button>
        <h1 className="titulo-seccion">Planilla de caja diaria — {fecha(c.fecha)}</h1>
        <div className="acciones"><button className="boton-primario" onClick={() => window.print()}>Imprimir</button></div>
      </section>
      <div className="hoja">
        <article className="formulario-impreso">
          <Membrete titulo="PLANILLA DE CAJA DIARIA" derecha={<>{fecha(c.fecha)}<br />Caja N° {c.id}</>} />
          <p>Cajero/a: {rol} · Apertura {hora(c.abierta_en)} · Cierre {c.cerrada_en ? hora(c.cerrada_en) : '(abierta)'}</p>
          <table className="tabla-impresa">
            <thead><tr><th>Recibo N°</th><th>Hora</th><th>Expediente</th><th>Titular</th><th>Concepto</th><th>Medio</th><th>Importe</th></tr></thead>
            <tbody>
              {recibos.map((r) => (
                <tr key={r.id} className={r.estado === 'anulado' ? 'anulado' : ''}>
                  <td>{numeroRecibo(r.numero)}</td><td>{hora(r.emitido_en)}</td><td>{r.nro_orden ?? 's/n'}</td><td>{r.titular_nombre}</td>
                  <td>{r.concepto}</td><td>{MEDIOS[r.medio]}</td><td>{r.estado === 'anulado' ? `ANULADO (${pesos(r.importe)})` : pesos(r.importe)}</td>
                </tr>
              ))}
              {recibos.length === 0 && <tr><td colSpan="7">Sin recibos.</td></tr>}
            </tbody>
          </table>
          <table className="tabla-impresa totales">
            <tbody>
              {Object.entries(MEDIOS).map(([m, t]) => <tr key={m}><th>{t}</th><td>{pesos(suma(emitidos.filter((r) => r.medio === m)))}</td></tr>)}
              <tr><th>TOTAL ({emitidos.length} recibos)</th><td><b>{pesos(suma(emitidos))}</b></td></tr>
              <tr><th>Anulados</th><td>{anulados.length} ({pesos(suma(anulados))})</td></tr>
            </tbody>
          </table>
          {anulados.length > 0 && (
            <p>Motivos de anulación: {anulados.map((r) => `N° ${numeroRecibo(r.numero)}: ${r.motivo_anulacion}`).join(' · ')}</p>
          )}
          {c.observaciones && <p>Observaciones: {c.observaciones}</p>}
          <div className="firmas">
            <div className="firma">Cajero/a<br /><small>{rol}</small></div>
            <div className="firma">Control<br /><small>Supervisión de Administración</small></div>
            <div className="firma">Recibido por Tesorería</div>
          </div>
        </article>
      </div>
    </>
  )
}
