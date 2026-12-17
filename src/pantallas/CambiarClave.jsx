import { useState } from 'react'
import { supabase } from '../lib/supabase.js'

export default function CambiarClave({ alTerminar, obligatorio }) {
  const [clave, setClave] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function guardar(e) {
    e.preventDefault()
    setError('')
    if (clave.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (clave !== repetir) return setError('Las dos contraseñas no coinciden.')
    setEnviando(true)
    const { error: err } = await supabase.auth.updateUser({ password: clave })
    if (err) {
      setEnviando(false)
      return setError(err.message.includes('different')
        ? 'La contraseña nueva debe ser distinta de la anterior.'
        : 'No se pudo cambiar la contraseña. Intente nuevamente.')
    }
    await supabase.rpc('marcar_clave_cambiada')
    setEnviando(false)
    alTerminar()
  }

  return (
    <section className="tarjeta bienvenida ingreso">
      <h1>Cambio de contraseña</h1>
      {obligatorio && (
        <p>Por seguridad, antes de continuar debe reemplazar la contraseña inicial por una propia.
          Nadie más la va a conocer.</p>
      )}
      <form onSubmit={guardar} className="formulario">
        <label>
          Contraseña nueva
          <input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="new-password" required />
        </label>
        <label>
          Repetir contraseña nueva
          <input type="password" value={repetir} onChange={(e) => setRepetir(e.target.value)} autoComplete="new-password" required />
        </label>
        <p className="nota">Mínimo 8 caracteres.</p>
        {error && <p className="error-form" role="alert">{error}</p>}
        <button className="boton-primario" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
      </form>
    </section>
  )
}
