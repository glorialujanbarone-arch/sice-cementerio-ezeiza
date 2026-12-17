// Documentos nuevos (🆕 en docs/anexo-documentos.md): el sistema los usa
// recién cuando Glo aprueba el PDF de ejemplo. Al aprobar uno, se pasa a true.
export const APROBADOS = {
  formulario_renovacion: false,
  informe_anulados: false,
  acta_cierre_lote: false
}

// Para generar los PDF de ejemplo con datos ficticios (solo en pruebas).
export const aprobado = (doc) => APROBADOS[doc] || (typeof window !== 'undefined' && window.__siceMuestras === true)

export const CEMENTERIO = {
  direccion: 'Gálvez N° 387 – B° El Paso – La Unión – Partido de Ezeiza',
  email: 'cementeriomunicipal@ezeiza.gob.ar'
}
