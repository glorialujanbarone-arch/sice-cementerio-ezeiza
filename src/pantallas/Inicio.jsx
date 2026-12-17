import { ROLES, INICIO_POR_ROL } from '../lib/roles.js'
import EstadoSistema from './EstadoSistema.jsx'

export default function Inicio({ perfil, ir }) {
  const proximos = INICIO_POR_ROL[perfil.rol] || []
  const asesora = perfil.rol === 'asesora'
  return (
    <>
      <section className="tarjeta bienvenida">
        <h1>Bienvenido/a, {perfil.nombre_completo || perfil.usuario || 'usuario'}</h1>
        <p>{ROLES[perfil.rol]}</p>
        <p className="nota">Sistema en construcción. Los módulos se habilitan por etapas.</p>
      </section>
      <section className="grilla">
        <button className="tarjeta modulo modulo-activo" onClick={() => ir('expedientes')}>
          <h2>Buscar expediente</h2>
          <p>Por apellido o nombre, parcela, N° de orden o DNI.</p>
        </button>
        {asesora && (
          <>
            <button className="tarjeta modulo modulo-activo" onClick={() => ir('revisar')}>
              <h2>Para revisar</h2>
              <p>Datos dudosos del Libro, para verificar caso por caso.</p>
            </button>
            <button className="tarjeta modulo modulo-activo" onClick={() => ir('importar')}>
              <h2>Importar Libro</h2>
              <p>Cargar la Hoja1 del Libro Cementerio en el SICE.</p>
            </button>
          </>
        )}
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
