import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ROLES } from '../lib/roles.js'
import { fecha } from '../lib/expedientes.js'
import { DIAS, MEDIO_CORTO, hora, iniciales, importeEnLetras, numeroRecibo, pesos } from '../lib/caja.js'
import { CEMENTERIO, aprobado } from '../lib/documentos.js'
import logo from '../assets/logo-ezeiza.png'
import escudo from '../assets/escudo.png'

// Documentos impresos. Los que tienen modelo (docs/modelos/caja) se copian
// tal cual; los nuevos llevan el formato institucional de los títulos y se
// usan recién cuando Glo los aprueba (lib/documentos.js).
// Nunca figura el nombre de la Supervisión de Administración: solo el rol.

const hoyIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
const fechaLarga = (iso) => {
  const d = new Date(iso)
  return { dia: d.getDate(), mes: d.toLocaleDateString('es-AR', { month: 'long' }), anio: d.getFullYear() }
}
const suma = (l) => l.reduce((a, r) => a + Number(r.importe), 0)
const sinSigno = (n) => pesos(n).replace('$', '').trim()
const quienAnulo = (p) => (!p ? '—' : p.rol === 'supervisora_admin' ? ROLES.supervisora_admin : p.nombre_completo)

function Casilla({ x }) { return <span className="cuadro">{x ? 'X' : ''}</span> }
function Linea({ children, ancho }) { return <span className="linea" style={ancho ? { minWidth: ancho } : null}>{children}</span> }
function Marca({ texto }) {
  if (!texto) return null
  return <div className="marca-agua">{texto.split('\n').map((t) => <span key={t}>{t}</span>)}</div>
}

// Encabezado de los modelos de caja (texto, sin escudo).
function MembreteCaja({ titulo }) {
  return (
    <header className="membrete-caja">
      <p><b>MUNICIPALIDAD DE EZEIZA</b></p>
      <p><b>DIRECCIÓN DE CEMENTERIO MUNICIPAL</b></p>
      <p className="chico"><i>{CEMENTERIO.direccion}</i></p>
      <p className="chico"><i>{CEMENTERIO.email}</i></p>
      <div className="banda">{titulo}</div>
    </header>
  )
}

// Encabezado institucional (como los Títulos de Arrendamiento).
function MembreteInstitucional({ titulo }) {
  return (
    <header className="membrete-inst">
      <div className="membrete-logos"><img src={logo} alt="" /><img src={escudo} alt="" /><span /></div>
      <p><b>DIRECCIÓN DE CEMENTERIO</b></p>
      <p><b>MUNICIPALIDAD DE EZEIZA</b></p>
      <p className="chico">Domicilio: {CEMENTERIO.direccion}</p>
      <p className="chico">Email: {CEMENTERIO.email}</p>
      <h1>{titulo}</h1>
    </header>
  )
}

function Volver({ volver, titulo, children }) {
  return (
    <section className="tarjeta no-imprimir">
      <button className="boton-volver" onClick={volver}>← Volver</button>
      <h1 className="titulo-seccion">{titulo}</h1>
      {children}
    </section>
  )
}

// ---------------------------------------------------------------------
// Recibo provisorio (modelo: docs/modelos/caja/Recibo_Provisorio_muestra_5000-5001.pdf)
const CUERPOS = [
  ['DUPLICADO – QUEDA EN EL LOTE DE CAJA (NO DESPRENDER)', 'Este cuerpo permanece abrochado al lote. Se controla contra la planilla diaria de caja.'],
  ['ORIGINAL – PARA EL CONTRIBUYENTE', 'Comprobante provisorio de pago. No reemplaza al recibo oficial municipal (ticket de caja). Pasadas 48 horas hábiles, retírelo en el Cementerio presentando este recibo.'],
  ['TRIPLICADO – SE ADJUNTA AL DINERO / COMPROBANTE PARA TESORERÍA', 'Se adjunta a la recaudación que se entrega a Tesorería. A su regreso se abrocha al recibo oficial y al expediente.']
]

function CuerpoRecibo({ r, copia, leyenda, marca }) {
  const renovacion = r.concepto?.startsWith('Renovación')
  return (
    <article className="recibo">
      <Marca texto={marca} />
      <div className="recibo-cabecera">
        <div>
          <p><b>MUNICIPALIDAD DE EZEIZA – DIRECCIÓN DE CEMENTERIO MUNICIPAL</b></p>
          <p className="chico"><i>{CEMENTERIO.direccion}</i></p>
          <p className="chico"><i>{CEMENTERIO.email}</i></p>
        </div>
        <div className="recibo-numero">
          <p><b>RECIBO PROVISORIO</b></p>
          <div className="caja-numero">N° {numeroRecibo(r.numero)}</div>
        </div>
      </div>
      <div className="banda">{copia}</div>
      <p className="fila-campos"><span>Fecha:</span> <Linea ancho="40mm">{fecha(r.fecha)}</Linea> <span>Hora:</span> <Linea ancho="22mm">{hora(r.emitido_en)}</Linea>
        <span className="vacio" /> <span className="chico">Código de verificación: <b>{r.codigo_verificacion}</b></span></p>
      <p className="fila-campos"><span>Recibí de:</span> <Linea>{r.titular_nombre}</Linea> <span>DNI:</span> <Linea ancho="45mm">{r.titular_dni}</Linea></p>
      <p className="fila-campos"><span>La suma de pesos:</span> <Linea>{importeEnLetras(r.importe)}</Linea></p>
      <p className="fila-campos"><span>$</span> <Linea ancho="35mm"><b>{sinSigno(r.importe)}</b></Linea>
        <span>Medio: <Casilla x={r.medio === 'efectivo'} /> Efectivo <Casilla x={r.medio === 'transferencia'} /> Transferencia – N° operación:</span>
        <Linea>{r.medio === 'transferencia' ? r.referencia_pago : ''}</Linea></p>
      <p className="concepto">Concepto: <Casilla /> Arrendamiento tierra <Casilla /> Nicho <Casilla x={renovacion} /> Renovación <Casilla /> Exhumación{' '}
        <Casilla /> Cuota plan de pago N° ____ <Casilla x={!renovacion} /> Otro: <Linea ancho="12mm">{renovacion ? '' : r.concepto}</Linea></p>
      <p className="fila-campos"><span>Expediente / Orden N°:</span> <Linea ancho="32mm">{r.nro_orden ?? 's/n'}</Linea>
        <span>Fallecido/a:</span> <Linea>{r.fallecido}</Linea></p>
      {renovacion && <p className="chico">Detalle: {r.concepto}{r.detalle?.nuevo_vencimiento && ` – nuevo vencimiento ${fecha(r.detalle.nuevo_vencimiento)}`}</p>}
      <div className="recibo-firmas">
        <div>Cajero/a (aclaración y firma):</div>
        <div>Habilitación – sello y media firma de la Dirección:</div>
      </div>
      <p className="leyenda">{leyenda}</p>
    </article>
  )
}

function HojaRecibo({ r, marca }) {
  return (
    <div className="hoja hoja-recibo">
      {CUERPOS.map(([copia, leyenda], i) => (
        <div key={copia}>
          {i > 0 && <p className="cortar"><span>cortar aquí</span></p>}
          <CuerpoRecibo r={r} copia={copia} leyenda={leyenda} marca={marca} />
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------
// Formulario de Renovación con talón (🆕, diseño §7)
function FormularioRenovacion({ r, renov, e, t, tarifa, marca }) {
  const d = r.detalle || {}
  const tipo = renov.tipo
  const fila = (a, b, c, dd) => <tr><th>{a}</th><td>{b}</td><th>{c}</th><td>{dd}</td></tr>
  return (
    <div className="hoja hoja-inst">
      <article className="formulario-impreso">
        <Marca texto={marca} />
        <MembreteInstitucional titulo="FORMULARIO DE RENOVACIÓN DE ARRENDAMIENTO" />
        <table className="tabla-impresa">
          <tbody>
            <tr><th>EXPEDIENTE / ORDEN N°</th><td><b>{r.nro_orden ?? 's/n'}</b></td><th>RENOVACIÓN N°</th>
              <td><b>{renov.numero}.ª</b>{renov.excepcion && ' (excepción autorizada)'}</td><th>FECHA</th><td>{fecha(r.fecha)}</td></tr>
          </tbody>
        </table>
        <table className="tabla-impresa">
          <colgroup><col style={{ width: '22%' }} /><col style={{ width: '28%' }} /><col style={{ width: '22%' }} /><col style={{ width: '28%' }} /></colgroup>
          <tbody>
            <tr className="seccion"><td colSpan="4">I. FALLECIDO/A Y UBICACIÓN</td></tr>
            <tr><th>Apellido y nombres</th><td colSpan="3">{e?.fallecido || r.fallecido}</td></tr>
            {fila('Fecha de inhumación', fecha(e?.fecha_inhumacion) || '—', 'D.N.I. N°', e?.dni || '—')}
            <tr><th>Tipo</th><td colSpan="3"><Casilla x={tipo === 'tierra'} /> Sepultura en tierra &nbsp; <Casilla x={tipo === 'nicho_ataud'} /> Nicho para ataúd &nbsp; <Casilla x={tipo === 'nicho_urna'} /> Nicho para urna</td></tr>
            <tr><th>Ubicación</th><td colSpan="3"><div className="ubicacion-celdas">
              <span>SECTOR: <b>{e?.sector || ''}</b></span><span>FILA: <b>{e?.fila || ''}</b></span>
              <span>{tipo === 'tierra' ? 'PARCELA' : 'NICHO'}: <b>{e?.parcela || ''}</b></span><span>NIVEL: <b>{e?.nivel || ''}</b></span><span>PASILLO: ______</span>
            </div></td></tr>
            <tr className="seccion"><td colSpan="4">II. TITULAR DEL ARRENDAMIENTO (DEUDO RESPONSABLE)</td></tr>
            <tr><th>Apellido y nombres</th><td colSpan="3">{r.titular_nombre}</td></tr>
            {fila('D.N.I. N°', r.titular_dni || '—', 'C.U.I.L. N°', t?.cuil || '')}
            {fila('Domicilio real', [t?.domicilio, t?.localidad].filter(Boolean).join(', '), 'Vínculo', t?.vinculo || '')}
            {fila('Teléfono', t?.telefono || '', 'Correo electrónico', t?.email || '')}
            <tr className="seccion"><td colSpan="4">III. RENOVACIÓN Y PAGO (Ordenanza Fiscal e Impositiva vigente)</td></tr>
            {fila('Vencimiento anterior', fecha(d.vencimiento_anterior), 'Período renovado', `${renov.periodo_anios} año(s)`)}
            {fila('NUEVO VENCIMIENTO', <b>{fecha(renov.vencimiento)}</b>, 'Importe', <b>{pesos(r.importe)}</b>)}
            <tr><th>Son pesos</th><td colSpan="3">{importeEnLetras(r.importe)}</td></tr>
            <tr><th>Forma de pago</th><td colSpan="3"><Casilla x={r.medio === 'efectivo'} /> Contado – EFECTIVO &nbsp; <Casilla x={r.medio === 'transferencia'} /> Contado – TRANSFERENCIA{r.medio === 'transferencia' && ` – N° oper. ${r.referencia_pago || '______'}`}</td></tr>
            {fila('Recibo provisorio N°', <b>{numeroRecibo(r.numero)}</b>, 'Código de verificación', r.codigo_verificacion)}
            {tarifa?.ordenanza && <tr><th>Tarifa aplicada</th><td colSpan="3">{tarifa.ordenanza}</td></tr>}
          </tbody>
        </table>
        <p className="clausula">El/la titular declara bajo juramento que los datos consignados son verdaderos y toma conocimiento de que el
          arrendamiento renovado vence de pleno derecho el día <b>{fecha(renov.vencimiento)}</b>, sin intimación previa. La próxima renovación
          deberá gestionarse dentro de los TREINTA (30) días corridos anteriores a esa fecha (art. 373, Ordenanza Fiscal), y rigen las
          cláusulas del Título de Arrendamiento. Se firma un (1) ejemplar para el expediente; el talón queda en poder del/de la titular.</p>
        <div className="firmas firmas-3">
          <div className="firma">TITULAR<br /><small>Firma, aclaración y D.N.I.</small></div>
          <div className="firma">CAJERO/A INTERVINIENTE<br /><small>Firma y aclaración</small></div>
          <div className="firma">ADMINISTRATIVO/A<br /><small>Firma y aclaración</small></div>
        </div>
        <p className="cortar"><span>cortar aquí – talón para el/la titular</span></p>
        <div className="talon-inst">
          <div className="talon-cabecera"><img src={logo} alt="" /><div><b>DIRECCIÓN DE CEMENTERIO – MUNICIPALIDAD DE EZEIZA</b><br />
            <span className="chico">{CEMENTERIO.direccion} · {CEMENTERIO.email}</span></div></div>
          <p className="talon-titulo">CONSTANCIA DE RENOVACIÓN – TALÓN PARA EL/LA TITULAR</p>
          <table className="tabla-impresa">
            <colgroup><col style={{ width: '22%' }} /><col style={{ width: '28%' }} /><col style={{ width: '22%' }} /><col style={{ width: '28%' }} /></colgroup>
            <tbody>
              {fila('Expediente / Orden N°', r.nro_orden ?? 's/n', 'Renovación N°', `${renov.numero}.ª`)}
              <tr><th>Fallecido/a</th><td colSpan="3">{r.fallecido} — {r.ubicacion}</td></tr>
              <tr><th>Titular</th><td colSpan="3">{r.titular_nombre}{r.titular_dni && ` — D.N.I. ${r.titular_dni}`}</td></tr>
              {fila('Pagado', `${pesos(r.importe)} (${r.medio === 'efectivo' ? 'efectivo' : 'transferencia'})`, 'Recibo provisorio N°', `${numeroRecibo(r.numero)} del ${fecha(r.fecha)}`)}
              {fila('VENCE EL', <b className="grande">{fecha(renov.vencimiento)}</b>, 'Código de verificación', r.codigo_verificacion)}
            </tbody>
          </table>
          <p className="chico">El plazo vence de pleno derecho, sin aviso previo. Para renovar, preséntese dentro de los 30 días anteriores al
            vencimiento con este talón. Pasadas 48 horas hábiles desde el pago, retire el recibo oficial municipal presentando el recibo provisorio.</p>
        </div>
      </article>
    </div>
  )
}

export function ImprimirRecibo({ id, volver, aviso }) {
  const [datos, setDatos] = useState(null)
  const [reimpresion, setReimpresion] = useState(false)

  useEffect(() => {
    (async () => {
      const { data: r } = await supabase.from('recibos').select('*').eq('id', id).maybeSingle()
      if (!r) return setDatos({ r: null })
      const [rn, ex, pe, ti, ta] = await Promise.all([
        supabase.from('renovaciones').select('*').eq('recibo_id', id).maybeSingle(),
        supabase.from('expedientes').select('*').eq('id', r.expediente_id).maybeSingle(),
        r.titular_persona_id ? supabase.from('personas').select('*').eq('id', r.titular_persona_id).maybeSingle() : Promise.resolve({ data: null }),
        r.titular_persona_id ? supabase.from('titularidades').select('vinculo').eq('expediente_id', r.expediente_id)
          .eq('persona_id', r.titular_persona_id).order('desde', { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
        supabase.from('tarifas').select('*').lte('vigente_desde', r.fecha).order('vigente_desde', { ascending: false })
      ])
      const renov = rn.data
      const tarifa = renov ? (ta.data || []).find((t) => t.concepto === `renovacion_${renov.tipo}`) : null
      setReimpresion(r.impresiones >= 1)
      setDatos({ r, renov, e: ex.data, t: pe.data ? { ...pe.data, vinculo: ti.data?.[0]?.vinculo } : null, tarifa })
    })()
  }, [id])

  async function imprimir() {
    const { data, error } = await supabase.rpc('registrar_impresion', { p_recibo: id })
    if (error) return aviso(error.message, 'error')
    setReimpresion(data > 1)
    setTimeout(() => window.print(), 100)
  }

  if (!datos) return <section className="tarjeta"><p>Cargando recibo…</p></section>
  const { r, renov } = datos
  if (!r) return <section className="tarjeta"><p>El recibo no existe.</p></section>
  const anulado = r.estado === 'anulado'
  const marca = anulado ? 'ANULADO' : reimpresion ? 'DUPLICADO\n(REIMPRESIÓN)' : null
  const conFormulario = renov && aprobado('formulario_renovacion')

  return (
    <>
      <Volver volver={volver} titulo={`Recibo provisorio N° ${numeroRecibo(r.numero)}`}>
        <p>{anulado ? 'Este recibo está ANULADO.' : reimpresion
          ? 'Este recibo ya se imprimió: la nueva impresión sale marcada "DUPLICADO (REIMPRESIÓN)" y queda registrada.'
          : `Revise los datos y toque Imprimir. Sale el recibo por triplicado en una hoja A4${conFormulario ? ', y el formulario de renovación con el talón' : ''}.`}</p>
        <div className="acciones"><button className="boton-primario" onClick={imprimir}>Imprimir</button></div>
      </Volver>
      <HojaRecibo r={r} marca={marca} />
      {conFormulario && <FormularioRenovacion {...datos} marca={marca} />}
    </>
  )
}

// ---------------------------------------------------------------------
// Planilla diaria de caja (modelo: Control_de_Caja_Cementerio, hoja 1)
const DENOMINACIONES = ['$ 20.000', '$ 10.000', '$ 2.000', '$ 1.000', '$ 500', '$ 200', '$ 100', 'Billetes menores y monedas']

export function ImprimirPlanilla({ cajaId, volver }) {
  const [datos, setDatos] = useState(null)
  useEffect(() => {
    (async () => {
      const [a, b] = await Promise.all([
        supabase.from('cajas').select('*').eq('id', cajaId).maybeSingle(),
        supabase.from('recibos').select('*').eq('caja_id', cajaId).order('numero')
      ])
      const p = a.data ? await supabase.from('perfiles').select('nombre_completo, rol').eq('id', a.data.usuario_id).maybeSingle() : { data: null }
      // La Supervisión de Administración figura por su rol, nunca por su nombre.
      const nombre = p.data && p.data.rol !== 'supervisora_admin' ? p.data.nombre_completo : ''
      setDatos({ c: a.data, recibos: b.data || [], nombre })
    })()
  }, [cajaId])
  if (!datos) return <section className="tarjeta"><p>Cargando planilla…</p></section>
  const { c, recibos, nombre } = datos
  if (!c) return <section className="tarjeta"><p>La caja no existe.</p></section>
  const emitidos = recibos.filter((r) => r.estado === 'emitido')
  const anulados = recibos.filter((r) => r.estado === 'anulado')
  const ef = emitidos.filter((r) => r.medio === 'efectivo'), tr = emitidos.filter((r) => r.medio === 'transferencia')
  const otros = emitidos.filter((r) => !['efectivo', 'transferencia'].includes(r.medio))
  const vacias = Math.max(0, 15 - recibos.length)
  const ini = nombre ? iniciales(nombre) : ''
  const dia = new Date(`${c.fecha}T12:00:00`)
  const resumen = [
    ['Cantidad de recibos emitidos', emitidos.length],
    ['Cantidad de recibos anulados', anulados.length],
    ['(A) Efectivo según recibos', pesos(suma(ef))],
    ['(B) Efectivo contado', '$'],
    ['DIFERENCIA (B − A)', '$', true],
    ['(T) Transferencias según recibos', pesos(suma(tr))],
    ['Cantidad de comprobantes de transferencia', tr.length],
    ['Saldo anterior pendiente de entrega', '$']
  ]

  return (
    <>
      <Volver volver={volver} titulo={`Planilla diaria de caja — ${fecha(c.fecha)}`}>
        <p className="nota">El arqueo por billete, las firmas y el visado de la Dirección se completan a mano, como en la planilla de papel.</p>
        <div className="acciones"><button className="boton-primario" onClick={() => window.print()}>Imprimir</button></div>
      </Volver>
      <div className="hoja hoja-caja">
        <MembreteCaja titulo="PLANILLA DIARIA DE CAJA – APERTURA, COBROS Y CIERRE" />
        <p className="centro">Fecha: <Linea ancho="28mm">{fecha(c.fecha)}</Linea> &nbsp; Día: <Linea ancho="35mm">{DIAS[dia.getDay()]}</Linea> &nbsp; Hoja N° <Linea ancho="12mm" /> &nbsp; <span className="chico">(Caja del sistema N° {c.id})</span></p>
        <table className="tabla-impresa">
          <colgroup><col style={{ width: '46%' }} /><col style={{ width: '20%' }} /><col style={{ width: '34%' }} /></colgroup>
          <tbody>
            <tr className="seccion"><td colSpan="3">A. APERTURA (8:00 hs)</td></tr>
            <tr><td>Hora de apertura: <b>{hora(c.abierta_en)}</b> hs</td><td colSpan="2">Primer N° de recibo provisorio disponible: <b>{recibos[0] ? numeroRecibo(recibos[0].numero) : '________'}</b></td></tr>
            <tr className="encabezado-tabla"><th>CAJEROS INTERVINIENTES (aclaración)</th><th>FIRMA APERTURA</th><th>FIRMA CIERRE</th></tr>
            {[1, 2, 3].map((n) => <tr key={n} className="alta"><td>{n}.{n === 1 && nombre ? ` ${nombre}` : ''}</td><td /><td /></tr>)}
            <tr><td colSpan="3">Estado del cajón al abrir: <Casilla /> Vacío &nbsp; <Casilla /> Sobre cerrado y firmado, intacto &nbsp; <Casilla /> Anomalía (detallar en Observaciones, informar a la Dirección y labrar acta)</td></tr>
            <tr><td colSpan="3">Saldo pendiente de entrega de días anteriores (según cierre del ____/____): $ ____________ &nbsp; Recontado: <Casilla /> Coincide <Casilla /> No coincide</td></tr>
            <tr><td colSpan="3">Si la jornada anterior fue de CAJERO ÚNICO (fin de semana/feriado): sobre abierto y recontado en presencia de los cajeros entrantes. Cajero/a saliente: ____________________ Resultado: <Casilla /> Coincide <Casilla /> Diferencia $ ________</td></tr>
          </tbody>
        </table>
        <table className="tabla-impresa tabla-cobros">
          <thead>
            <tr className="seccion"><td colSpan="8">B. DETALLE DE COBROS DEL DÍA (se completa en el momento de cada cobro)</td></tr>
            <tr className="encabezado-tabla"><th>N° RECIBO PROVISORIO</th><th>EXPEDIENTE / ORDEN N°</th><th>CONTRIBUYENTE (apellido y nombre)</th><th>CONCEPTO</th>
              <th>MEDIO (EF/TR)</th><th>N° OPERACIÓN (si es TR)</th><th>IMPORTE $</th><th>INICIALES CAJERO</th></tr>
          </thead>
          <tbody>
            {recibos.map((r) => (
              <tr key={r.id} className={r.estado === 'anulado' ? 'anulado' : ''}>
                <td>{numeroRecibo(r.numero)}</td><td>{r.nro_orden ?? 's/n'}</td><td>{r.titular_nombre}</td>
                <td>{r.concepto.replace(/ — /g, ' ')}</td><td className="centro">{MEDIO_CORTO[r.medio]}</td><td>{r.medio === 'transferencia' ? r.referencia_pago : ''}</td>
                <td className="derecha">{r.estado === 'anulado' ? 'ANULADO' : sinSigno(r.importe)}</td><td className="centro">{ini}</td>
              </tr>
            ))}
            {Array.from({ length: vacias }, (_, i) => <tr key={`v${i}`} className="vacia"><td /><td /><td /><td /><td /><td /><td /><td /></tr>)}
            <tr className="total"><td colSpan="6" className="derecha">TOTAL EFECTIVO SEGÚN RECIBOS (suma de importes EF) → (A)</td><td colSpan="2">{pesos(suma(ef))}</td></tr>
            <tr className="total"><td colSpan="6" className="derecha">TOTAL TRANSFERENCIAS SEGÚN RECIBOS (suma de importes TR) → (T)</td><td colSpan="2">{pesos(suma(tr))}</td></tr>
            {otros.length > 0 && <tr className="total"><td colSpan="6" className="derecha">OTROS MEDIOS (cobros anteriores al modelo vigente)</td><td colSpan="2">{pesos(suma(otros))}</td></tr>}
            <tr><td colSpan="8">Recibos ANULADOS N°: <b>{anulados.map((r) => numeroRecibo(r.numero)).join(', ') || 'ninguno'}</b> (se conservan los tres cuerpos)
              {anulados.length > 0 && <span className="chico"> — Motivos: {anulados.map((r) => `${numeroRecibo(r.numero)}: ${r.motivo_anulacion}`).join('; ')}</span>}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="hoja hoja-caja">
        <table className="tabla-impresa">
          <colgroup><col style={{ width: '18%' }} /><col style={{ width: '15%' }} /><col style={{ width: '15%' }} /><col style={{ width: '36%' }} /><col style={{ width: '16%' }} /></colgroup>
          <tbody>
            <tr className="seccion"><td colSpan="5">C. CIERRE Y ARQUEO (con el último cobro del día – conteo conjunto)</td></tr>
            <tr><td colSpan="3">Hora de cierre: <b>{c.cerrada_en ? hora(c.cerrada_en) : '________'}</b> hs</td>
              <td colSpan="2">Último N° de recibo emitido: <b>{recibos.length ? numeroRecibo(recibos[recibos.length - 1].numero) : '________'}</b></td></tr>
            <tr className="encabezado-tabla"><th>DENOMINACIÓN</th><th>CANTIDAD</th><th>SUBTOTAL $</th><th colSpan="2">RESUMEN DEL ARQUEO</th></tr>
            {resumen.map(([t, v, resaltado], i) => (
              <tr key={t} className="alta"><td className="centro">{DENOMINACIONES[i]}</td><td /><td />
                <td className={resaltado ? 'resaltado' : ''}>{resaltado ? <b>{t}</b> : t}</td><td className={resaltado ? 'resaltado' : ''}>{v}</td></tr>
            ))}
            <tr className="alta"><td className="centro resaltado"><b>TOTAL EFECTIVO CONTADO (B)</b></td><td className="centro resaltado">—</td><td className="resaltado">$</td>
              <td className="resaltado"><b>EFECTIVO TOTAL EN SOBRE (saldo anterior + B)</b></td><td className="resaltado">$</td></tr>
          </tbody>
        </table>
        <table className="tabla-impresa">
          <tbody>
            <tr><td className="chico"><i>Los cajeros intervinientes declaran que el arqueo se realizó en forma conjunta y que su resultado es el consignado. El efectivo, los triplicados y los comprobantes de transferencia se guardan en sobre cerrado, con la firma de los cajeros intervinientes en el sobre y en esta planilla (firmas en sección A). Toda diferencia se detalla abajo, se informa a la Dirección y se labra acta en el día; la diferencia no justificada es responsabilidad de los firmantes del cierre.</i></td></tr>
            <tr><th>OBSERVACIONES / DIFERENCIAS / ARQUEO DE DIRECCIÓN:</th></tr>
            <tr className="alta"><td>{c.observaciones || ''}</td></tr>
            <tr className="alta"><td /></tr><tr className="alta"><td /></tr><tr className="alta"><td /></tr>
          </tbody>
        </table>
        <table className="tabla-impresa">
          <tbody>
            <tr className="seccion"><td colSpan="2">D. VISADO DE CONTROL – DIRECCIÓN</td></tr>
            <tr><td colSpan="2"><Casilla /> Visado en el día &nbsp; <Casilla /> Visado posterior (ausencia de la Dirección) &nbsp; <Casilla /> Arqueo de Dirección realizado</td></tr>
            <tr className="muy-alta"><td className="abajo">V.O. Fecha: ____/____/________</td><td className="abajo">Firma y aclaración: ________________________________</td></tr>
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------
// Planilla de entrega de recaudación a Tesorería (modelo: hoja 2)
export function ImprimirTesoreria({ volver }) {
  const [desde, setDesde] = useState(hoyIso())
  const [hasta, setHasta] = useState(hoyIso())
  const [recibos, setRecibos] = useState(null)
  useEffect(() => {
    supabase.from('recibos').select('*, expedientes(fecha_inhumacion, sector, parcela)')
      .gte('fecha', desde).lte('fecha', hasta).eq('estado', 'emitido').order('numero')
      .then(({ data }) => setRecibos(data || []))
  }, [desde, hasta])
  const lista = recibos || []
  const ef = lista.filter((r) => r.medio === 'efectivo'), tr = lista.filter((r) => r.medio === 'transferencia')
  const dias = desde === hasta ? fecha(desde) : `${fecha(desde)} al ${fecha(hasta)}`
  return (
    <>
      <Volver volver={volver} titulo="Planilla de entrega de recaudación a Tesorería">
        <div className="campos">
          <label>Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
          <label>Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        </div>
        <p className="nota">{recibos === null ? 'Cargando…' : `${lista.length} recibo(s) emitido(s) en esos días (los anulados no se entregan).`} Las firmas, los datos del personal policial y la columna VOLVIÓ se completan a mano.</p>
        <div className="acciones"><button className="boton-primario" onClick={() => window.print()}>Imprimir</button></div>
      </Volver>
      <div className="hoja hoja-caja apaisada">
        <MembreteCaja titulo="PLANILLA DE ENTREGA DE RECAUDACIÓN A TESORERÍA" />
        <p className="centro">Fecha de entrega: ____/____/________ &nbsp; Hora: ________ hs &nbsp; Comprende las planillas diarias de los días: <Linea ancho="45mm">{dias}</Linea> &nbsp; Hoja N° ______</p>
        <table className="tabla-impresa tabla-cobros">
          <thead>
            <tr className="encabezado-tabla"><th>N° RECIBO PROVISORIO</th><th>FECHA ENTREGA</th><th>N° ORDEN</th><th>FALLECIDO</th><th>FECHA INHUMACIÓN</th>
              <th>DEUDO</th><th>DNI DEUDO</th><th>SECTOR / PARCELA</th><th>SERVICIO</th><th>MONTO $</th><th>MEDIO: EF / TR (N° operación)</th><th>VOLVIÓ RECIBO SÍ / NO – FIRMA DIRECCIÓN</th></tr>
          </thead>
          <tbody>
            {lista.map((r) => (
              <tr key={r.id}>
                <td>{numeroRecibo(r.numero)}</td><td>{fecha(r.fecha)}</td><td>{r.nro_orden ?? 's/n'}</td><td>{r.fallecido}</td>
                <td>{fecha(r.expedientes?.fecha_inhumacion)}</td><td>{r.titular_nombre}</td><td>{r.titular_dni}</td>
                <td>{[r.expedientes?.sector, r.expedientes?.parcela].filter(Boolean).join(' / ')}</td><td>{r.concepto.replace(/ — /g, ' ')}</td>
                <td className="derecha">{sinSigno(r.importe)}</td>
                <td>{MEDIO_CORTO[r.medio]}{r.medio === 'transferencia' && r.referencia_pago ? ` ${r.referencia_pago}` : ''}</td><td />
              </tr>
            ))}
            {Array.from({ length: Math.max(0, 9 - lista.length) }, (_, i) => <tr key={`v${i}`} className="vacia">{Array.from({ length: 12 }, (_, j) => <td key={j} />)}</tr>)}
            <tr className="total"><td colSpan="9" className="derecha">TOTAL EFECTIVO</td><td colSpan="2">{pesos(suma(ef))}</td><td className="sin-borde" /></tr>
            <tr className="total"><td colSpan="9" className="derecha">TOTAL TRANSFERENCIAS</td><td colSpan="2">{pesos(suma(tr))}</td><td className="sin-borde" /></tr>
            <tr className="total"><td colSpan="9" className="derecha resaltado">TOTAL GENERAL</td><td colSpan="2" className="resaltado">{pesos(suma(lista))}</td><td className="sin-borde" /></tr>
          </tbody>
        </table>
        <p>Son pesos (total general, en letras): <Linea>{importeEnLetras(suma(lista))}</Linea></p>
        <table className="tabla-impresa">
          <tbody>
            <tr className="encabezado-tabla"><th>ENTREGA CEMENTERIO – cajeros intervinientes</th><th>RETIRA PERSONAL POLICIAL en representación de Tesorería</th></tr>
            <tr className="alta"><td>1. Firma y aclaración:</td><td>Apellido y nombre:</td></tr>
            <tr className="alta"><td>2. Firma y aclaración:</td><td>Legajo N°: &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; DNI N°:</td></tr>
            <tr className="alta"><td>3. Firma y aclaración:</td><td>Firma:</td></tr>
          </tbody>
        </table>
        <p className="leyenda">Con la firma del personal policial que retira en representación de Tesorería finaliza la responsabilidad del Cementerio sobre la recaudación detallada. Columna VOLVIÓ: Control verifica la devolución de cada recibo oficial contra su triplicado y la Dirección firma la confirmación.</p>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------
// Informe de recibos anulados (🆕, diseño §10) — lo aprueba la Asesoría
export function ImprimirAnulados({ volver }) {
  const [datos, setDatos] = useState(null)
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('recibos').select('*').eq('estado', 'anulado').is('anulacion_aprobada_en', null).order('numero')
      const ids = [...new Set((data || []).map((r) => r.anulado_por).filter(Boolean))]
      const p = ids.length ? await supabase.from('perfiles').select('id, nombre_completo, rol').in('id', ids) : { data: [] }
      setDatos({ recibos: data || [], perfiles: Object.fromEntries((p.data || []).map((x) => [x.id, x])) })
    })()
  }, [])
  if (!aprobado('informe_anulados')) {
    return <Volver volver={volver} titulo="Informe de recibos anulados"><p>Este documento es nuevo: se habilita cuando la Asesoría apruebe el modelo.</p></Volver>
  }
  if (!datos) return <section className="tarjeta"><p>Cargando informe…</p></section>
  const { recibos, perfiles } = datos
  const fechas = recibos.map((r) => r.fecha).sort()
  const periodo = !fechas.length ? '—' : fechas[0] === fechas[fechas.length - 1] ? fecha(fechas[0]) : `${fecha(fechas[0])} al ${fecha(fechas[fechas.length - 1])}`
  const hoy = fechaLarga(new Date().toISOString())
  return (
    <>
      <Volver volver={volver} titulo="Informe de recibos anulados">
        <p className="nota">Incluye los recibos anulados pendientes de aprobación. Imprímalo antes de aprobarlos en Alertas.</p>
        <div className="acciones"><button className="boton-primario" onClick={() => window.print()}>Imprimir</button></div>
      </Volver>
      <div className="hoja hoja-inst">
        <article className="formulario-impreso">
          <MembreteInstitucional titulo="INFORME DE RECIBOS PROVISORIOS ANULADOS" />
          <table className="tabla-impresa">
            <tbody><tr><th>PERÍODO</th><td>{periodo}</td><th>CANTIDAD</th><td>{recibos.length}</td><th>IMPORTE TOTAL ANULADO</th><td>{pesos(suma(recibos))}</td></tr></tbody>
          </table>
          <table className="tabla-impresa tabla-cobros">
            <thead>
              <tr className="encabezado-tabla"><th>N° RECIBO</th><th>EMITIDO</th><th>EXP. / ORDEN N°</th><th>CONTRIBUYENTE</th><th>IMPORTE $</th><th>MEDIO</th>
                <th>ANULADO EL</th><th>ANULÓ</th><th>MOTIVO</th></tr>
            </thead>
            <tbody>
              {recibos.map((r) => (
                <tr key={r.id}>
                  <td>{numeroRecibo(r.numero)}</td><td>{fecha(r.fecha)} {hora(r.emitido_en)}</td><td>{r.nro_orden ?? 's/n'}</td><td>{r.titular_nombre}</td>
                  <td className="derecha">{sinSigno(r.importe)}</td><td className="centro">{MEDIO_CORTO[r.medio]}</td>
                  <td>{fecha(r.anulado_en)} {hora(r.anulado_en)}</td>
                  <td>{quienAnulo(perfiles[r.anulado_por])}</td><td>{r.motivo_anulacion}</td>
                </tr>
              ))}
              {recibos.length === 0 && <tr><td colSpan="9">No hay recibos anulados pendientes de aprobación.</td></tr>}
            </tbody>
          </table>
          <p className="clausula">Se deja constancia de que los recibos detallados fueron anulados en el sistema con indicación del motivo, que
            la anulación dejó sin efecto la operación asociada y que sus tres cuerpos deben conservarse juntos en el lote de caja.
            Verificado el detalle contra las planillas diarias de caja, la Asesoría Legal y Técnica con funciones de Auditoría:</p>
          <p><Casilla /> APRUEBA el presente informe sin observaciones.</p>
          <p><Casilla /> APRUEBA CON OBSERVACIONES: ____________________________________________________________</p>
          <p>La Unión, Partido de Ezeiza, a los {hoy.dia} días del mes de {hoy.mes} de {hoy.anio}.</p>
          <div className="firmas firmas-2">
            <div className="firma">ASESORÍA LEGAL Y TÉCNICA<br /><small>con funciones de Auditoría – firma y sello</small></div>
            <div className="firma">DIRECCIÓN DE CEMENTERIO<br /><small>Toma conocimiento – firma y sello</small></div>
          </div>
        </article>
      </div>
    </>
  )
}

// ---------------------------------------------------------------------
// Acta de cierre del lote de recibos de papel (🆕, diseño §10)
export function ImprimirActaCierre({ volver }) {
  const [datos, setDatos] = useState(null)
  useEffect(() => {
    (async () => {
      const [n, r] = await Promise.all([
        supabase.from('numeracion').select('*').eq('clave', 'recibo').maybeSingle(),
        supabase.from('recibos').select('numero').order('numero').limit(1)
      ])
      setDatos({ num: n.data, primero: r.data?.[0]?.numero ?? (n.data?.ultimo != null ? Number(n.data.ultimo) + 1 : null) })
    })()
  }, [])
  const titulo = 'Acta de cierre del lote de recibos de papel'
  if (!aprobado('acta_cierre_lote')) return <Volver volver={volver} titulo={titulo}><p>Este documento es nuevo: se habilita cuando la Asesoría apruebe el modelo.</p></Volver>
  if (!datos) return <section className="tarjeta"><p>Cargando acta…</p></section>
  const { num, primero } = datos
  if (!num?.fijado_en) return <Volver volver={volver} titulo={titulo}><p>Primero fije la numeración en Configuración.</p></Volver>
  const f = fechaLarga(num.fijado_en)
  return (
    <>
      <Volver volver={volver} titulo={titulo}>
        <div className="acciones"><button className="boton-primario" onClick={() => window.print()}>Imprimir</button></div>
      </Volver>
      <div className="hoja hoja-inst">
        <article className="formulario-impreso">
          <MembreteInstitucional titulo="ACTA DE CIERRE DEL LOTE DE RECIBOS PROVISORIOS DE PAPEL" />
          <p className="clausula">En la localidad de La Unión, Partido de Ezeiza, a los <b>{f.dia}</b> días del mes de <b>{f.mes}</b> de <b>{f.anio}</b>,
            siendo las <b>{hora(num.fijado_en)}</b> horas, en la sede de la Dirección de Cementerio Municipal, se procede a CERRAR el uso del lote de
            RECIBOS PROVISORIOS POR TRIPLICADO de papel habilitado por acta del ____/____/________, numerado desde el N° ________ hasta el
            N° ________, con motivo de la emisión de los recibos provisorios a través del Sistema Integral Cementerio Ezeiza (SICE).</p>
          <table className="tabla-impresa">
            <colgroup><col style={{ width: '42%' }} /><col style={{ width: '58%' }} /></colgroup>
            <tbody>
              <tr className="seccion"><td colSpan="2">I. ESTADO DEL LOTE DE PAPEL AL CIERRE</td></tr>
              <tr><th>Último recibo de papel utilizado</th><td>N° <b>{numeroRecibo(primero - 1)}</b></td></tr>
              <tr><th>Recibos de papel anulados (N°, con sus tres cuerpos)</th><td>________________________________________</td></tr>
              <tr><th>Recibos de papel sobrantes</th><td>desde el N° <b>{numeroRecibo(primero)}</b> hasta el N° ________ (cantidad: ______)</td></tr>
              <tr><th>Recibos faltantes o extraviados (N°)</th><td>________________ (si hay faltantes se labra acta)</td></tr>
              <tr><th>Duplicados controlados contra las planillas diarias de caja</th><td><Casilla /> Sin observaciones &nbsp; <Casilla /> Con observaciones</td></tr>
              <tr className="seccion"><td colSpan="2">II. CONTINUIDAD DE LA NUMERACIÓN EN EL SISTEMA</td></tr>
              <tr><th>Primer recibo emitido por el SICE</th><td>N° <b>{numeroRecibo(primero)}</b>, correlativo al último recibo de papel utilizado</td></tr>
              <tr><th>Registro en el sistema</th><td>Numeración fijada el {fecha(num.fijado_en)} a las {hora(num.fijado_en)}{num.nota ? ` — ${num.nota}` : ''}</td></tr>
            </tbody>
          </table>
          <p className="clausula">Los recibos de papel sobrantes se inutilizan en este acto cruzando sus tres cuerpos con la leyenda
            "ANULADO – CIERRE DE LOTE", y se archivan junto con la presente, a fin de que no coexistan dos recibos con el mismo número.
            Desde la fecha, todo cobro se documenta exclusivamente con el recibo provisorio emitido por el sistema, por triplicado, con
            numeración correlativa y código de verificación. Los recibos provisorios de contingencia se rigen por su propia serie.
            Leída que fue, se firman DOS (2) ejemplares de un mismo tenor.</p>
          <div className="firmas firmas-3">
            <div className="firma">CAJEROS/AS<br /><small>Firma y aclaración</small></div>
            <div className="firma">ASESORÍA LEGAL Y TÉCNICA<br /><small>con funciones de Auditoría</small></div>
            <div className="firma">DIRECCIÓN DE CEMENTERIO<br /><small>Firma y sello</small></div>
          </div>
        </article>
      </div>
    </>
  )
}
