import { useEffect, useState } from 'react'
import { probarConexion } from './lib/supabase.js'
import { useInstalacion } from './lib/instalacion.js'
import { Icono } from './Iconos.jsx'

const ESTADOS = {
  verificando: { texto: 'Verificando conexión…', clase: 'neutro' },
  conectado: { texto: 'Conectado', clase: 'ok' },
  'sin-configurar': { texto: 'Pendiente de configuración', clase: 'aviso' },
  error: { texto: 'Sin conexión', clase: 'error' }
}

const MODULOS = [
  { icono: 'buscar', titulo: 'Atención y consulta', detalle: 'Buscador de expedientes' },
  { icono: 'documento', titulo: 'Nuevo ingreso', detalle: 'Orden de inhumación' },
  { icono: 'calendario', titulo: 'Turnos', detalle: 'Cocherías y exhumaciones' },
  { icono: 'recibo', titulo: 'Caja y recibos', detalle: 'Cobros y planillas' }
]

export default function App() {
  const [estadoBase, setEstadoBase] = useState('verificando')
  const [enLinea, setEnLinea] = useState(navigator.onLine)
  const { puedeInstalar, instalada, instalar } = useInstalacion()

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
    <div className="pagina">
      <header className="encabezado">
        <div className="encabezado-interno">
          <img src="/favicon.svg" alt="" className="logo" width="44" height="44" />
          <div>
            <p className="sigla">SICE</p>
            <p className="subtitulo">Sistema Integral Cementerio Ezeiza</p>
          </div>
        </div>
      </header>

      <main className="contenido">
        <section className="tarjeta bienvenida">
          <h1>SICE — Sistema Integral Cementerio Ezeiza</h1>
          <p>Cementerio Municipal de Ezeiza</p>
          <p className="nota">
            Sistema en construcción. Los módulos se habilitarán por etapas.
          </p>
          {puedeInstalar && !instalada && (
            <button className="boton-primario" onClick={instalar}>
              Instalar aplicación
            </button>
          )}
          {instalada && <p className="instalada">Aplicación instalada en este dispositivo.</p>}
        </section>

        <section className="grilla">
          {MODULOS.map((m) => (
            <article key={m.titulo} className="tarjeta modulo" aria-disabled="true">
              <span className="icono"><Icono nombre={m.icono} /></span>
              <h2>{m.titulo}</h2>
              <p>{m.detalle}</p>
              <span className="etiqueta">Próximamente</span>
            </article>
          ))}
        </section>

        <section className="tarjeta estado">
          <h2>Estado del sistema</h2>
          <dl>
            <div>
              <dt>Base de datos</dt>
              <dd><span className={`punto ${estado.clase}`} />{estado.texto}</dd>
            </div>
            <div>
              <dt>Internet</dt>
              <dd>
                <span className={`punto ${enLinea ? 'ok' : 'error'}`} />
                {enLinea ? 'En línea' : 'Sin conexión'}
              </dd>
            </div>
            <div>
              <dt>Versión</dt>
              <dd>0.1.0 — Etapa 0</dd>
            </div>
          </dl>
        </section>
      </main>

      <footer className="pie">Municipalidad de Ezeiza — Cementerio Municipal</footer>
    </div>
  )
}
