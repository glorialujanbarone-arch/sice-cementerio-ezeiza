import { useEffect } from 'react'

// Cierre automático de sesión tras 30 minutos sin uso (PC compartidas).
export const MINUTOS_INACTIVIDAD = 30
const CLAVE = 'sice-ultima-actividad'
const LIMITE = MINUTOS_INACTIVIDAD * 60 * 1000

export function marcarActividad() {
  localStorage.setItem(CLAVE, String(Date.now()))
}

export function sesionVencida() {
  const ultima = Number(localStorage.getItem(CLAVE) || 0)
  return ultima > 0 && Date.now() - ultima > LIMITE
}

export function useInactividad(activo, alVencer) {
  useEffect(() => {
    if (!activo) return
    let ultimaEscritura = 0
    const registrar = () => {
      const ahora = Date.now()
      if (ahora - ultimaEscritura > 15000) {
        ultimaEscritura = ahora
        marcarActividad()
      }
    }
    const eventos = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove']
    eventos.forEach((e) => window.addEventListener(e, registrar, { passive: true }))
    const revisar = setInterval(() => { if (sesionVencida()) alVencer() }, 30000)
    const alVolver = () => { if (document.visibilityState === 'visible' && sesionVencida()) alVencer() }
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      eventos.forEach((e) => window.removeEventListener(e, registrar))
      clearInterval(revisar)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [activo, alVencer])
}
