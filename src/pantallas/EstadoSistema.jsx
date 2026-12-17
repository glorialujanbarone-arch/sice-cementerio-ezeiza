import { useEffect, useState } from 'react'
import { probarConexion } from '../lib/supabase.js'

const ESTADOS = {
  verificando: { texto: 'Verificando conexión…', clase: 'neutro' },
  conectado: { texto: 'Conectado', clase: 'ok' },
  'sin-configurar': { texto: 'Pendiente de configuración', clase: 'aviso' },
  error: { texto: 'Sin conexión', clase: 'error' }
}

export default function EstadoSistema() {
  const [estadoBase, setEstadoBase] = useState('verificando')
  const [enLinea, setEnLinea] = useState(navigator.onLine)

  useEffect(() => {
    probarConexion().then(setEstadoBase)
    const on = () => setEnLinea(true)
    const off = () => setEnLinea(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  const estado = ESTADOS[estadoBase]
  return (
    <section className="tarjeta estado">
      <h2>Estado del sistema</h2>
      <dl>
        <div><dt>Base de datos</dt><dd><span className={`punto ${estado.clase}`} />{estado.texto}</dd></div>
        <div><dt>Internet</dt><dd><span className={`punto ${enLinea ? 'ok' : 'error'}`} />{enLinea ? 'En línea' : 'Sin conexión'}</dd></div>
        <div><dt>Versión</dt><dd>0.2.0 — Etapa 1</dd></div>
      </dl>
    </section>
  )
}
