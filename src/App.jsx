import { useCallback, useEffect, useState } from 'react'
import { supabase, supabaseConfigurado } from './lib/supabase.js'
import { ROLES } from './lib/roles.js'
import { useInactividad, sesionVencida, MINUTOS_INACTIVIDAD } from './lib/inactividad.js'
import { ProveedorAvisos } from './lib/aviso.jsx'
import Ingreso from './pantallas/Ingreso.jsx'
import CambiarClave from './pantallas/CambiarClave.jsx'
import Inicio from './pantallas/Inicio.jsx'
import Usuarios from './pantallas/Usuarios.jsx'
import Auditoria from './pantallas/Auditoria.jsx'
import EstadoSistema from './pantallas/EstadoSistema.jsx'
import Expedientes from './pantallas/Expedientes.jsx'
import Ficha from './pantallas/Ficha.jsx'
import Revisar from './pantallas/Revisar.jsx'
import ImportarLibro from './pantallas/ImportarLibro.jsx'
import Caja from './pantallas/Caja.jsx'
import Configuracion from './pantallas/Configuracion.jsx'
import Alertas from './pantallas/Alertas.jsx'
import { ImprimirActaCierre, ImprimirAnulados, ImprimirPlanilla, ImprimirRecibo, ImprimirTesoreria } from './pantallas/Imprimir.jsx'
import { useAviso } from './lib/aviso.jsx'

export default function App() {
  return <ProveedorAvisos><Aplicacion /></ProveedorAvisos>
}

function Aplicacion() {
  const aviso = useAviso()
  const [sesion, setSesion] = useState(undefined) // undefined = cargando
  const [perfil, setPerfil] = useState(null)
  const [vista, setVista] = useState('inicio')
  const [mensaje, setMensaje] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [tipoRevision, setTipoRevision] = useState(null)
  const [ficha, setFicha] = useState(null) // { id, volverA }
  const [caja, setCaja] = useState(null)
  const [atencion, setAtencion] = useState(null)
  const [impresion, setImpresion] = useState(null) // { tipo, id, volverA }

  const ir = useCallback((v) => { setVista(v); window.scrollTo(0, 0) }, [])
  const abrirFicha = useCallback((id) => {
    setFicha((f) => ({ id, volverA: vista === 'ficha' ? f?.volverA : vista }))
    ir('ficha')
  }, [vista, ir])

  const salir = useCallback(async (accion = 'salida') => {
    await supabase.rpc('registrar_evento', { p_accion: accion })
    await supabase.auth.signOut()
    setPerfil(null)
    setVista('inicio')
    setBusqueda('')
    setFicha(null)
    setCaja(null)
    setAtencion(null)
    if (accion === 'cierre_por_inactividad') {
      setMensaje(`La sesión se cerró por ${MINUTOS_INACTIVIDAD} minutos sin uso. Ingrese nuevamente.`)
    }
  }, [])

  useEffect(() => {
    if (!supabaseConfigurado) { setSesion(null); return }
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session && sesionVencida()) {
        await salir('cierre_por_inactividad')
        setSesion(null)
      } else {
        setSesion(data.session)
      }
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s))
    return () => sub.subscription.unsubscribe()
  }, [salir])

  const cargarPerfil = useCallback(async () => {
    const { data } = await supabase.rpc('mi_perfil')
    setPerfil(data)
  }, [])

  useEffect(() => {
    if (sesion) { setMensaje(''); cargarPerfil() } else setPerfil(null)
  }, [sesion?.user?.id, cargarPerfil]) // eslint-disable-line react-hooks/exhaustive-deps

  const cajero = perfil?.permisos?.includes('caja') && perfil?.activo
  const recargarCaja = useCallback(async () => {
    if (!cajero) return
    const { data } = await supabase.from('cajas').select('*').eq('usuario_id', perfil.id).is('cerrada_en', null).maybeSingle()
    setCaja(data)
  }, [cajero, perfil?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const recargarAtencion = useCallback(async () => {
    if (!cajero) return
    const { data } = await supabase.from('atenciones').select('*, expedientes(nro_orden, fallecido)')
      .eq('usuario_id', perfil.id).is('fin', null).maybeSingle()
    setAtencion(data ? { ...data, nro_orden: data.expedientes?.nro_orden, fallecido: data.expedientes?.fallecido } : null)
  }, [cajero, perfil?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { recargarCaja(); recargarAtencion() }, [recargarCaja, recargarAtencion])

  const imprimir = useCallback((tipo, id) => { setImpresion({ tipo, id, volverA: vista }); ir('imprimir') }, [vista, ir])

  const alVencer = useCallback(() => salir('cierre_por_inactividad'), [salir])
  useInactividad(Boolean(sesion), alVencer)

  const puede = (p) => perfil?.permisos?.includes(p)
  const habilitado = perfil?.activo && perfil?.rol
  const esAsesora = perfil?.rol === 'asesora'

  let contenido
  if (sesion === undefined || (sesion && !perfil)) {
    contenido = <section className="tarjeta"><p>Cargando…</p></section>
  } else if (!sesion) {
    contenido = (
      <>
        {mensaje && <p className="mensaje-aviso" role="status">{mensaje}</p>}
        <Ingreso />
        <EstadoSistema />
      </>
    )
  } else if (!habilitado) {
    contenido = <Pendiente salir={salir} />
  } else if (perfil.debe_cambiar_clave || vista === 'clave') {
    contenido = <CambiarClave obligatorio={perfil.debe_cambiar_clave}
      alTerminar={async () => { await cargarPerfil(); setVista('inicio') }} />
  } else if (vista === 'expedientes') {
    contenido = <Expedientes busqueda={busqueda} setBusqueda={setBusqueda} abrir={abrirFicha} />
  } else if (vista === 'ficha' && ficha) {
    contenido = <Ficha key={ficha.id} id={ficha.id} perfil={perfil} volver={() => ir(ficha.volverA || 'expedientes')}
      atencion={atencion} caja={caja} recargarAtencion={recargarAtencion} irACaja={() => ir('caja')}
      imprimir={(rid) => imprimir('recibo', rid)} />
  } else if (vista === 'caja' && cajero) {
    contenido = <Caja caja={caja} recargarCaja={recargarCaja} aviso={aviso}
      imprimir={(rid) => imprimir('recibo', rid)} imprimirPlanilla={(cid) => imprimir('planilla', cid)}
      imprimirTesoreria={() => imprimir('tesoreria')} />
  } else if (vista === 'imprimir' && impresion) {
    const volver = () => ir(impresion.volverA === 'imprimir' ? 'inicio' : impresion.volverA)
    contenido = {
      recibo: () => <ImprimirRecibo key={impresion.id} id={impresion.id} volver={volver} aviso={aviso} />,
      planilla: () => <ImprimirPlanilla key={impresion.id} cajaId={impresion.id} volver={volver} />,
      tesoreria: () => <ImprimirTesoreria volver={volver} />,
      anulados: () => <ImprimirAnulados volver={volver} />,
      acta_cierre: () => <ImprimirActaCierre volver={volver} />
    }[impresion.tipo]()
  } else if (vista === 'configuracion' && esAsesora) {
    contenido = <Configuracion aviso={aviso} imprimirActa={() => imprimir('acta_cierre')} />
  } else if (vista === 'alertas' && esAsesora) {
    contenido = <Alertas abrir={abrirFicha} aviso={aviso} imprimirInforme={() => imprimir('anulados')} />
  } else if (vista === 'revisar' && esAsesora) {
    contenido = <Revisar tipo={tipoRevision} setTipo={setTipoRevision} abrir={abrirFicha} />
  } else if (vista === 'importar' && esAsesora) {
    contenido = <ImportarLibro irARevisar={() => ir('revisar')} />
  } else if (vista === 'usuarios' && puede('administrar_usuarios')) {
    contenido = <Usuarios perfil={perfil} />
  } else if (vista === 'auditoria' && puede('ver_auditoria')) {
    contenido = <Auditoria />
  } else {
    contenido = <Inicio perfil={perfil} ir={ir} caja={caja} />
  }

  const menu = habilitado && !perfil.debe_cambiar_clave

  return (
    <>
      <div className="pagina">
        <header className="encabezado">
          <div className="encabezado-interno">
            <img src="/favicon.svg" alt="" className="logo" width="44" height="44" />
            <div className="encabezado-titulo">
              <p className="sigla">SICE</p>
              <p className="subtitulo">Sistema Integral Cementerio Ezeiza</p>
            </div>
            {perfil && (
              <div className="encabezado-usuario">
                <span className="usuario-nombre">{perfil.nombre_completo || perfil.usuario}</span>
                {perfil.rol && <span className="usuario-rol">{ROLES[perfil.rol]}</span>}
              </div>
            )}
          </div>
          {menu && (
            <nav className="menu" aria-label="Menú principal">
              <button className={vista === 'inicio' ? 'activo' : ''} onClick={() => ir('inicio')}>Inicio</button>
              <button className={vista === 'expedientes' || vista === 'ficha' ? 'activo' : ''} onClick={() => ir('expedientes')}>Expedientes</button>
              {cajero && (
                <button className={vista === 'caja' ? 'activo' : ''} onClick={() => ir('caja')}>Caja{caja ? '' : ' (cerrada)'}</button>
              )}
              {esAsesora && (
                <button className={vista === 'alertas' ? 'activo' : ''} onClick={() => ir('alertas')}>Alertas</button>
              )}
              {esAsesora && (
                <button className={vista === 'revisar' ? 'activo' : ''} onClick={() => ir('revisar')}>Para revisar</button>
              )}
              {puede('administrar_usuarios') && (
                <button className={vista === 'usuarios' ? 'activo' : ''} onClick={() => ir('usuarios')}>Usuarios</button>
              )}
              {puede('ver_auditoria') && (
                <button className={vista === 'auditoria' ? 'activo' : ''} onClick={() => ir('auditoria')}>Auditoría</button>
              )}
              <button className={vista === 'clave' ? 'activo' : ''} onClick={() => ir('clave')}>Cambiar contraseña</button>
              <button className="salir" onClick={() => salir()}>Salir</button>
            </nav>
          )}
        </header>

        {menu && atencion && !(vista === 'ficha' && ficha?.id === atencion.expediente_id) && (
          <div className="banda-atencion no-imprimir" role="status">
            Atención en curso: <b>{atencion.visitante_nombre}</b> — expediente N° {atencion.nro_orden ?? 's/n'}
            <button className="boton-secundario" onClick={() => abrirFicha(atencion.expediente_id)}>Ir a la ficha</button>
          </div>
        )}
        <main className="contenido">{contenido}</main>

        <footer className="pie">Municipalidad de Ezeiza — Cementerio Municipal</footer>
      </div>
    </>
  )
}

function Pendiente({ salir }) {
  useEffect(() => { supabase.rpc('registrar_evento', { p_accion: 'ingreso_rechazado_inactivo' }).then(() => {}) }, [])
  return (
    <section className="tarjeta bienvenida">
      <h1>Usuario pendiente de habilitación</h1>
      <p>Su cuenta todavía no fue habilitada o fue dada de baja.</p>
      <p className="nota">Comuníquese con la Asesoría Legal y Técnica para que le asignen un rol.</p>
      <button className="boton-secundario" onClick={() => salir()}>Salir</button>
    </section>
  )
}
