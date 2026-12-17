import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ROLES } from '../lib/roles.js'
import { useAviso } from '../lib/aviso.jsx'

// Contraseña temporal fácil de dictar: sin letras ni números que se confundan
// (sin l, 1, o, 0, i). Ejemplo: kpw7-m3ta-hx9e
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789'
function claveTemporal() {
  const n = new Uint32Array(12)
  crypto.getRandomValues(n)
  const c = Array.from(n, (x) => LETRAS[x % LETRAS.length]).join('')
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`
}

// Muestra la contraseña temporal UNA sola vez. No se guarda en ningún lado.
function ClaveUnaVez({ datos, alCerrar }) {
  const [copiado, setCopiado] = useState(false)
  async function copiar() {
    try { await navigator.clipboard.writeText(datos.clave); setCopiado(true) } catch { /* sin portapapeles */ }
  }
  return (
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-labelledby="titulo-clave">
      <div className="modal tarjeta">
        <h2 id="titulo-clave">{datos.titulo}</h2>
        <p>Entréguele estos datos a <b>{datos.nombre}</b> en persona:</p>
        <dl className="datos-acceso">
          <dt>Usuario</dt><dd className="clave-temporal">{datos.usuario}</dd>
          <dt>Contraseña temporal</dt><dd className="clave-temporal">{datos.clave}</dd>
        </dl>
        <p className="destacado">Anótela ahora: esta contraseña no se vuelve a mostrar.
          Al entrar por primera vez, el sistema le pedirá que elija una propia.</p>
        <div className="acciones">
          <button className="boton-secundario" onClick={copiar}>{copiado ? 'Copiada' : 'Copiar contraseña'}</button>
          <button className="boton-primario" onClick={alCerrar}>Ya la anoté</button>
        </div>
      </div>
    </div>
  )
}

function NuevoUsuario({ alCrear, alCancelar, aviso }) {
  const [usuario, setUsuario] = useState('')
  const [nombre, setNombre] = useState('')
  const [rol, setRol] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function crear(e) {
    e.preventDefault()
    const u = usuario.trim().toLowerCase()
    if (!/^[a-z][a-z0-9._-]{2,29}$/.test(u)) {
      return aviso('El usuario debe tener entre 3 y 30 caracteres: letras sin tildes, números, punto o guion, y empezar con una letra.', 'error')
    }
    if (!nombre.trim()) return aviso('Complete el nombre y apellido.', 'error')
    if (!rol) return aviso('Seleccione un rol.', 'error')
    const clave = claveTemporal()
    setEnviando(true)
    const { error } = await supabase.rpc('admin_crear_usuario',
      { p_usuario: u, p_nombre: nombre.trim(), p_rol: rol, p_clave_temporal: clave })
    setEnviando(false)
    if (error) return aviso(error.message, 'error')
    alCrear({ titulo: 'Usuario creado', nombre: nombre.trim(), usuario: u, clave })
  }

  return (
    <form className="tarjeta usuario nuevo" onSubmit={crear}>
      <h2>Nuevo usuario</h2>
      <p className="nota">Sugerencia de usuario: inicial del nombre y apellido, en minúsculas y sin tildes
        (Juan Pérez → <i>jperez</i>). Si ya existe, agregue un número (<i>jperez2</i>).</p>
      <div className="campos">
        <label>Usuario
          <input value={usuario} onChange={(e) => setUsuario(e.target.value.toLowerCase().replace(/\s/g, ''))}
            autoCapitalize="none" autoComplete="off" spellCheck="false" maxLength={30} required />
        </label>
        <label>Nombre y apellido
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </label>
        <label>Rol
          <select value={rol} onChange={(e) => setRol(e.target.value)} required>
            <option value="">— Seleccione —</option>
            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <div className="acciones">
        <button className="boton-primario" type="submit" disabled={enviando}>
          {enviando ? 'Creando…' : 'Crear usuario'}
        </button>
        <button className="boton-secundario" type="button" onClick={alCancelar}>Cancelar</button>
      </div>
    </form>
  )
}

export default function Usuarios({ perfil }) {
  const [lista, setLista] = useState(null)
  const [permisos, setPermisos] = useState([])
  const [porRol, setPorRol] = useState([])
  const [individuales, setIndividuales] = useState([])
  const [abierto, setAbierto] = useState(null)
  const [creando, setCreando] = useState(false)
  const [claveMostrada, setClaveMostrada] = useState(null)
  const aviso = useAviso()

  const cargar = useCallback(async () => {
    const [p, c, r, i] = await Promise.all([
      supabase.from('perfiles').select('*').order('activo').order('nombre_completo'),
      supabase.from('permisos').select('*').order('codigo'),
      supabase.from('permisos_rol').select('*'),
      supabase.from('permisos_individuales').select('*')
    ])
    setLista(p.data || [])
    setPermisos(c.data || [])
    setPorRol(r.data || [])
    setIndividuales(i.data || [])
  }, [])

  useEffect(() => { cargar() }, [cargar])

  if (!lista) return <section className="tarjeta"><p>Cargando usuarios…</p></section>
  const pendientes = lista.filter((u) => !u.activo || !u.rol).length

  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Usuarios</h1>
        <p>Alta, habilitación, rol y permisos individuales del personal.</p>
        {pendientes > 0 && <p className="destacado">{pendientes} usuario(s) pendiente(s) de habilitación.</p>}
        {!creando && (
          <div className="acciones">
            <button className="boton-primario" onClick={() => setCreando(true)}>Nuevo usuario</button>
          </div>
        )}
        <details className="ayuda">
          <summary>¿Cómo funciona el alta y la recuperación de acceso?</summary>
          <ol>
            <li><b>Alta:</b> toque <i>Nuevo usuario</i>, escriba usuario, nombre y rol. El sistema crea la cuenta ya habilitada y muestra una contraseña temporal <b>una sola vez</b>.</li>
            <li>Entréguele usuario y contraseña en persona. Al entrar, el sistema le pide elegir una contraseña propia.</li>
            <li><b>Si alguien olvida su contraseña:</b> abra su ficha y toque <i>Restablecer contraseña</i>. Se genera una temporal nueva y se cierran sus sesiones abiertas.</li>
            <li>Para dar de baja a alguien, destilde <i>Habilitado</i> y guarde. Todo queda en el registro de auditoría.</li>
          </ol>
        </details>
      </section>

      {creando && <NuevoUsuario aviso={aviso} alCancelar={() => setCreando(false)}
        alCrear={async (datos) => { setCreando(false); setClaveMostrada(datos); await cargar() }} />}
      {claveMostrada && <ClaveUnaVez datos={claveMostrada} alCerrar={() => setClaveMostrada(null)} />}

      {lista.map((u) => (
        <FichaUsuario key={u.id} u={u} esYo={u.id === perfil.id} abierto={abierto === u.id}
          alAbrir={() => setAbierto(abierto === u.id ? null : u.id)}
          permisos={permisos} porRol={porRol}
          individuales={individuales.filter((x) => x.usuario_id === u.id)}
          alGuardar={async (msg) => { await cargar(); aviso(msg) }} aviso={aviso}
          alRestablecer={setClaveMostrada} />
      ))}
    </>
  )
}

function FichaUsuario({ u, esYo, abierto, alAbrir, permisos, porRol, individuales, alGuardar, aviso, alRestablecer }) {
  const [nombre, setNombre] = useState(u.nombre_completo)
  const [rol, setRol] = useState(u.rol || '')
  const [activo, setActivo] = useState(u.activo)
  const [guardando, setGuardando] = useState(false)
  const cambio = nombre !== u.nombre_completo || rol !== (u.rol || '') || activo !== u.activo

  async function guardar() {
    if (activo && !rol) return aviso('Para habilitar a un usuario debe asignarle un rol.', 'error')
    if (activo && !nombre.trim()) return aviso('Complete el nombre y apellido.', 'error')
    setGuardando(true)
    const { error } = await supabase.rpc('admin_actualizar_usuario',
      { p_id: u.id, p_nombre: nombre, p_rol: rol || null, p_activo: activo })
    setGuardando(false)
    if (error) return aviso(error.message, 'error')
    alGuardar('Cambios guardados')
  }

  async function restablecer() {
    const quien = u.nombre_completo || u.usuario || u.email
    if (!window.confirm(`¿Restablecer la contraseña de ${quien}?\n\nSe generará una contraseña temporal nueva y se cerrarán sus sesiones abiertas.`)) return
    const clave = claveTemporal()
    const { error } = await supabase.rpc('admin_restablecer_clave', { p_id: u.id, p_clave_temporal: clave })
    if (error) return aviso(error.message, 'error')
    alRestablecer({ titulo: 'Contraseña restablecida', nombre: quien, usuario: u.usuario || u.email, clave })
    alGuardar('Contraseña restablecida')
  }

  async function cambiarPermiso(codigo, valor) {
    const { error } = await supabase.rpc('admin_permiso_individual',
      { p_id: u.id, p_permiso: codigo, p_concedido: valor === '' ? null : valor === 'si' })
    if (error) return aviso(error.message, 'error')
    alGuardar('Permiso actualizado')
  }

  const delRol = new Set(porRol.filter((p) => p.rol === u.rol).map((p) => p.permiso))

  return (
    <section className={`tarjeta usuario ${!u.activo ? 'pendiente' : ''}`}>
      <div className="usuario-cabecera">
        <div>
          <h2>{u.nombre_completo || 'Sin nombre'} {esYo && <span className="etiqueta-inline">Usted</span>}</h2>
          <p className="nota">{u.usuario ? `Usuario: ${u.usuario}` : u.email}</p>
        </div>
        <span className={`estado-usuario ${u.activo ? 'ok' : 'aviso'}`}>
          {u.activo ? 'Habilitado' : 'Pendiente / deshabilitado'}
        </span>
      </div>

      <div className="campos">
        <label>Nombre y apellido
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label>Rol
          <select value={rol} onChange={(e) => setRol(e.target.value)} disabled={esYo}>
            <option value="">— Sin asignar —</option>
            {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="casilla">
          <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} disabled={esYo} />
          Habilitado
        </label>
      </div>
      <div className="acciones">
        <button className="boton-primario" disabled={!cambio || guardando} onClick={guardar}>
          {guardando ? 'Guardando…' : 'Guardar cambios'}
        </button>
        {!esYo && u.rol && (
          <button className="boton-secundario" onClick={alAbrir}>
            {abierto ? 'Ocultar permisos' : 'Permisos individuales'}
          </button>
        )}
        {!esYo && <button className="boton-secundario" onClick={restablecer}>Restablecer contraseña</button>}
      </div>

      {abierto && (
        <table className="tabla-permisos">
          <thead><tr><th>Permiso</th><th>Según el rol</th><th>Para esta persona</th></tr></thead>
          <tbody>
            {permisos.map((p) => {
              const ind = individuales.find((x) => x.permiso === p.codigo)
              const valor = ind ? (ind.concedido ? 'si' : 'no') : ''
              return (
                <tr key={p.codigo} className={ind ? 'modificado' : ''}>
                  <td>{p.descripcion}</td>
                  <td>{delRol.has(p.codigo) ? 'Sí' : 'No'}</td>
                  <td>
                    <select value={valor} onChange={(e) => cambiarPermiso(p.codigo, e.target.value)}>
                      <option value="">Según el rol</option>
                      <option value="si">Agregar</option>
                      <option value="no">Quitar</option>
                    </select>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
