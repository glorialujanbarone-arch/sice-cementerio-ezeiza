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

export default function App() {
  const [sesion, setSesion] = useState(undefined) // undefined = cargando
  const [perfil, setPerfil] = useState(null)
  const [vista, setVista] = useState('inicio')
  const [mensaje, setMensaje] = useState('')

  const salir = useCallback(async (accion = 'salida') => {
    await supabase.rpc('registrar_evento', { p_accion: accion })
    await supabase.auth.signOut()
    setPerfil(null)
    setVista('inicio')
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

  const alVencer = useCallback(() => salir('cierre_por_inactividad'), [salir])
  useInactividad(Boolean(sesion), alVencer)

  const puede = (p) => perfil?.permisos?.includes(p)
  const habilitado = perfil?.activo && perfil?.rol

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
  } else if (vista === 'usuarios' && puede('administrar_usuarios')) {
    contenido = <Usuarios perfil={perfil} />
  } else if (vista === 'auditoria' && puede('ver_auditoria')) {
    contenido = <Auditoria />
  } else {
    contenido = <Inicio perfil={perfil} />
  }

  const menu = habilitado && !perfil.debe_cambiar_clave

  return (
    <ProveedorAvisos>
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
              <button className={vista === 'inicio' ? 'activo' : ''} onClick={() => setVista('inicio')}>Inicio</button>
              {puede('administrar_usuarios') && (
                <button className={vista === 'usuarios' ? 'activo' : ''} onClick={() => setVista('usuarios')}>Usuarios</button>
              )}
              {puede('ver_auditoria') && (
                <button className={vista === 'auditoria' ? 'activo' : ''} onClick={() => setVista('auditoria')}>Auditoría</button>
              )}
              <button className={vista === 'clave' ? 'activo' : ''} onClick={() => setVista('clave')}>Cambiar contraseña</button>
              <button className="salir" onClick={() => salir()}>Salir</button>
            </nav>
          )}
        </header>

        <main className="contenido">{contenido}</main>

        <footer className="pie">Municipalidad de Ezeiza — Cementerio Municipal</footer>
      </div>
    </ProveedorAvisos>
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
