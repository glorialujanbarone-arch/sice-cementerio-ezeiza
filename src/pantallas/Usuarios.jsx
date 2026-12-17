import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ROLES } from '../lib/roles.js'
import { useAviso } from '../lib/aviso.jsx'

export default function Usuarios({ perfil }) {
  const [lista, setLista] = useState(null)
  const [permisos, setPermisos] = useState([])
  const [porRol, setPorRol] = useState([])
  const [individuales, setIndividuales] = useState([])
  const [abierto, setAbierto] = useState(null)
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
        <details className="ayuda">
          <summary>¿Cómo dar de alta a una persona nueva?</summary>
          <ol>
            <li>En Supabase, proyecto <b>sice</b>: <i>Authentication → Users → Add user → Create new user</i>.</li>
            <li>Con email: escriba su email. Sin email: escriba <b>nombredeusuario@sice.invalid</b> (por ejemplo <i>jperez@sice.invalid</i>); esa persona entra escribiendo solo <i>jperez</i>.</li>
            <li>Escriba una contraseña inicial y tilde <i>Auto Confirm User</i>. Entréguele la contraseña inicial: el sistema le pedirá cambiarla en el primer ingreso.</li>
            <li>Vuelva a esta pantalla: la persona aparece como pendiente. Complete nombre y rol, y marque <i>Habilitado</i>.</li>
          </ol>
        </details>
      </section>

      {lista.map((u) => (
        <FichaUsuario key={u.id} u={u} esYo={u.id === perfil.id} abierto={abierto === u.id}
          alAbrir={() => setAbierto(abierto === u.id ? null : u.id)}
          permisos={permisos} porRol={porRol}
          individuales={individuales.filter((x) => x.usuario_id === u.id)}
          alGuardar={async (msg) => { await cargar(); aviso(msg) }} aviso={aviso} />
      ))}
    </>
  )
}

function FichaUsuario({ u, esYo, abierto, alAbrir, permisos, porRol, individuales, alGuardar, aviso }) {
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
