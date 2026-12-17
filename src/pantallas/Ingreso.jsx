import { useState } from 'react'
import { supabase, supabaseConfigurado } from '../lib/supabase.js'
import { aEmail } from '../lib/roles.js'
import { marcarActividad } from '../lib/inactividad.js'
import { useInstalacion } from '../lib/instalacion.js'

export default function Ingreso() {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const { puedeInstalar, instalada, instalar } = useInstalacion()

  async function ingresar(e) {
    e.preventDefault()
    setError('')
    if (!supabaseConfigurado) return setError('El sistema todavía no está configurado.')
    setEnviando(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email: aEmail(usuario), password: clave })
    setEnviando(false)
    if (err) {
      setError(navigator.onLine
        ? 'Usuario o contraseña incorrectos.'
        : 'No hay conexión a internet. Verifique la conexión e intente nuevamente.')
      return
    }
    marcarActividad()
    await supabase.rpc('registrar_evento', { p_accion: 'ingreso', p_detalle: { dispositivo: navigator.userAgent.slice(0, 200) } })
  }

  return (
    <section className="tarjeta bienvenida ingreso">
      <h1>Ingreso al sistema</h1>
      <p>Cementerio Municipal de Ezeiza</p>
      <form onSubmit={ingresar} className="formulario">
        <label>
          Usuario o email
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username"
            autoCapitalize="none" spellCheck="false" required />
        </label>
        <label>
          Contraseña
          <input type="password" value={clave} onChange={(e) => setClave(e.target.value)}
            autoComplete="current-password" required />
        </label>
        {error && <p className="error-form" role="alert">{error}</p>}
        <button className="boton-primario" disabled={enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
      </form>
      <p className="nota">Si olvidó su contraseña, solicite una nueva a la Asesoría Legal y Técnica.</p>
      {puedeInstalar && !instalada && (
        <button className="boton-secundario" onClick={instalar}>Instalar aplicación</button>
      )}
    </section>
  )
}
