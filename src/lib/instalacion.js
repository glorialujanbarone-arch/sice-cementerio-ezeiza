import { useEffect, useState } from 'react'

// Maneja el botón "Instalar aplicación" (Chrome, Edge y Android).
// En iPhone se instala desde Safari: Compartir > "Agregar a inicio".
export function useInstalacion() {
  const [evento, setEvento] = useState(null)
  const [instalada, setInstalada] = useState(
    window.matchMedia('(display-mode: standalone)').matches
  )

  useEffect(() => {
    const antes = (e) => {
      e.preventDefault()
      setEvento(e)
    }
    const despues = () => {
      setInstalada(true)
      setEvento(null)
    }
    window.addEventListener('beforeinstallprompt', antes)
    window.addEventListener('appinstalled', despues)
    return () => {
      window.removeEventListener('beforeinstallprompt', antes)
      window.removeEventListener('appinstalled', despues)
    }
  }, [])

  async function instalar() {
    if (!evento) return
    evento.prompt()
    await evento.userChoice
    setEvento(null)
  }

  return { puedeInstalar: Boolean(evento), instalada, instalar }
}
