import { createContext, useCallback, useContext, useState } from 'react'

// Avisos emergentes suaves ("Cambios guardados", etc.).
const Ctx = createContext(() => {})
export const useAviso = () => useContext(Ctx)

export function ProveedorAvisos({ children }) {
  const [aviso, setAviso] = useState(null)
  const mostrar = useCallback((texto, tipo = 'ok') => {
    setAviso({ texto, tipo, id: Date.now() })
    setTimeout(() => setAviso(null), 3500)
  }, [])
  return (
    <Ctx.Provider value={mostrar}>
      {children}
      {aviso && <div key={aviso.id} className={`notificacion notificacion-${aviso.tipo}`} role="status">{aviso.texto}</div>}
    </Ctx.Provider>
  )
}
