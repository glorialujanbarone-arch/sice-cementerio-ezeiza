import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { ACCIONES, ROLES, fechaHora } from '../lib/roles.js'

export default function Auditoria() {
  const [eventos, setEventos] = useState(null)
  const [nombres, setNombres] = useState({})

  useEffect(() => {
    Promise.all([
      supabase.from('log_auditoria').select('*').order('fecha', { ascending: false }).limit(300),
      supabase.from('perfiles').select('id, nombre_completo, usuario, email')
    ]).then(([e, p]) => {
      setEventos(e.data || [])
      setNombres(Object.fromEntries((p.data || []).map((x) =>
        [x.id, x.nombre_completo || x.usuario || x.email || 'Sin nombre'])))
    })
  }, [])

  function detalle(ev) {
    const d = ev.detalle || {}
    const quien = ev.registro_id && nombres[ev.registro_id]
    if (ev.accion === 'modificacion_usuario') {
      const a = d.antes || {}, b = d.despues || {}
      const partes = []
      if (a.rol !== b.rol) partes.push(`rol: ${ROLES[a.rol] || 'sin asignar'} → ${ROLES[b.rol] || 'sin asignar'}`)
      if (a.activo !== b.activo) partes.push(b.activo ? 'habilitado' : 'deshabilitado')
      if (a.nombre !== b.nombre) partes.push(`nombre: ${b.nombre}`)
      return `${quien || ''}: ${partes.join(', ') || 'sin cambios'}`
    }
    if (ev.accion === 'permiso_individual') return `${quien || ''}: ${d.permiso} (${d.valor})`
    if (ev.accion === 'alta_cuenta' || ev.accion === 'restablecimiento_de_clave') return quien || ''
    const cambios = (a, b) => Object.keys(b || {}).map((k) => `${k}: ${a?.[k] ?? '—'} → ${b[k] ?? '—'}`).join(', ')
    if (ev.accion === 'correccion_expediente') return `N° ${d.nro_orden ?? 's/n'}: ${cambios(d.antes, d.despues)}. Motivo: ${d.motivo}`
    if (ev.accion === 'correccion_renovacion') return `${d.numero}.ª renovación: ${cambios(d.antes, d.despues)}. Motivo: ${d.motivo}`
    if (ev.accion === 'revision_resuelta') return `${d.detalle || d.tipo}. Resolución: ${d.resolucion}`
    if (ev.accion === 'importacion_libro_inicio') return `${d.archivo} (${d.filas} filas)`
    if (ev.accion === 'importacion_libro') return `${d.expedientes} expedientes, ${d.revisiones} casos para revisar`
    if (ev.accion === 'importacion_libro_descartada') return `${d.expedientes_borrados} expedientes borrados`
    if (ev.accion === 'alta_usuario') return `${d.nombre || quien || ''} (usuario ${d.usuario}), ${ROLES[d.rol] || d.rol}`
    return ''
  }

  if (!eventos) return <section className="tarjeta"><p>Cargando registro…</p></section>
  return (
    <section className="tarjeta">
      <h1 className="titulo-seccion">Registro de auditoría</h1>
      <p className="nota">Últimos {eventos.length} eventos. Este registro no se puede modificar ni borrar.</p>
      <div className="tabla-contenedor">
        <table className="tabla">
          <thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead>
          <tbody>
            {eventos.map((ev) => (
              <tr key={ev.id}>
                <td className="sin-corte">{fechaHora(ev.fecha)}</td>
                <td>{ev.usuario_id ? nombres[ev.usuario_id] || '—' : 'Sistema'}</td>
                <td>{ACCIONES[ev.accion] || ev.accion}</td>
                <td>{detalle(ev)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
