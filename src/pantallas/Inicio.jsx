import { ROLES, INICIO_POR_ROL } from '../lib/roles.js'
import EstadoSistema from './EstadoSistema.jsx'

export default function Inicio({ perfil }) {
  const proximos = INICIO_POR_ROL[perfil.rol] || []
  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Bienvenido/a, {perfil.nombre_completo || perfil.usuario || 'usuario'}</h1>
        <p>{ROLES[perfil.rol]}</p>
        <p className="nota">Sistema en construcción. Los módulos se habilitarán por etapas.</p>
      </section>
      <section className="grilla">
        {proximos.map((t) => (
          <article key={t} className="tarjeta modulo" aria-disabled="true">
            <h2>{t}</h2>
            <span className="etiqueta">Próximamente</span>
          </article>
        ))}
      </section>
      <EstadoSistema />
    </>
  )
}
