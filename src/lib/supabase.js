import { createClient } from '@supabase/supabase-js'

// Las claves se leen de variables de entorno: nunca se escriben en el código.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseConfigurado = Boolean(url && anonKey)

export const supabase = supabaseConfigurado ? createClient(url, anonKey) : null

// Prueba liviana de conexión: consulta el servicio de autenticación de Supabase.
// No lee ni escribe datos del cementerio.
export async function probarConexion() {
  if (!supabaseConfigurado) return 'sin-configurar'
  try {
    const { error } = await supabase.auth.getSession()
    if (error) return 'error'
    const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anonKey } })
    return res.ok ? 'conectado' : 'error'
  } catch {
    return 'error'
  }
}
