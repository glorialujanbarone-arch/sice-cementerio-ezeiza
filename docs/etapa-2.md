# SICE — Etapa 2: el Libro dentro del sistema (versión 0.3.1)

Aprobada por Glo el 17/12/2026. Diseño: secciones 3, 4, 21 y 22.

## Qué incluye

- **Importar Libro** (solo la Asesoría, desde *Inicio*): se elige el Excel en la computadora y el navegador lo lee **ahí mismo**. El archivo no pasa por GitHub ni por el chat. Se lee solo la **Hoja1**; la Hoja2 y la Hoja3 no se envían.
  - Antes de guardar se muestra una vista previa: cifras comparadas con las esperadas (13.031 expedientes, 2.112 rojas, 211 rojas sin fecha, 1.028 celestes, 766 parcelas dobles), N° repetidos y faltantes, colores encontrados (Glo confirma cuál es rojo y cuál celeste), títulos de columnas y los primeros expedientes.
  - Queda en la auditoría el nombre del archivo y su huella SHA-256.
  - Se puede **descartar** y volver a importar mientras no se haya hecho ninguna corrección.
- **Buscador** (todos los roles, menú *Expedientes*): apellido o nombre sin tildes ni mayúsculas, parcela (exacta o que empiece con), N° de orden y DNI con o sin puntos. Busca mientras se escribe.
- **Ficha del expediente**: datos, ubicación, línea de tiempo (inhumación → renovaciones → exhumación) y semáforo (verde al día, amarillo a 60 días, rojo vencido; gris si no hay vencimiento registrado).
  - Datos del deudo (teléfono y vínculo del Libro): solo con el permiso *ver datos de deudos* (el Personal de Campo no los ve).
  - Abrir una ficha queda registrado (registro silencioso de consultas, sección 4).
- **Para revisar** (solo la Asesoría): lo dudoso del Libro agrupado por tipo. Cada caso se resuelve desde la ficha escribiendo qué se verificó.
- **Corregir datos** (solo la Asesoría): desde la ficha, con motivo obligatorio. La auditoría guarda el dato anterior, el nuevo y el motivo. La **fila original del Libro** se conserva siempre y se puede ver en la ficha.

## Reglas de la importación (sección 21)

- Se importa todo; **nada se corrige solo**. Lo dudoso entra marcado: fechas imposibles o ilegibles, fallecimiento posterior a la inhumación, N° de orden repetido o faltante, DNI repetido, sector o destino no reconocido, rojas sin fecha de exhumación (entran como *posible exhumado*), fecha de exhumación en fila no roja, celestes de la gestión anterior, doble ocupación en tierra.
- Rojo = exhumado. Celeste = no se cambia el estado; se marca para verificar.
- Destino: se normaliza a TIERRA / NICHO ATAÚD / NICHO URNA / OSARIO; el texto original se guarda.
- Cochería: solo se pasa a mayúsculas sin tildes. **No se unifican nombres parecidos** (GABARELLA / GABARRELLA…) sin el OK de Glo.

## Base de datos

- `supabase/migrations/0004_libro_buscador.sql`, aplicada el 17/12/2026 (tablas vacías hasta que Glo importe).
- Tablas: `expedientes`, `renovaciones`, `expedientes_deudo`, `expedientes_original`, `revisiones`, `importaciones`, `consultas`. Desde la app no se puede escribir directo: todo pasa por funciones que verifican el permiso y dejan rastro.
- Verificado con 25 pruebas en una transacción deshecha (importación por lotes, no finaliza si faltan filas, buscador con y sin tildes, DNI con y sin puntos, orden y parcela; correcciones con motivo y auditoría; no se puede descartar con correcciones; administrativo y pozero no corrigen; el pozero no ve datos del deudo; el anónimo no ve nada).
- Rendimiento medido con 13.031 expedientes: lote de 250 filas en 43 ms; cada búsqueda unos 160 ms.

## Primera importación (17/12/2026) y ajuste de colores

- Se importaron 13.031 expedientes; coincidieron total, repetidos (3012, 5223), faltante (7208) y la fila "*-".
- Los colores **no** coincidieron (2.490 rojas en vez de 2.112; 1.456 celestes en vez de 1.028): la regla "2 celdas pintadas" cuenta celdas sueltas.
- Versión 0.3.1: la vista previa compara varias reglas (cantidad de celdas pintadas, fila entera, celdas con datos, celda de la fecha/orden/nombre) y marca la que coincide. Hay que descartar la importación y volver a importar con la regla correcta.

## Importación definitiva (17/12/2026, 06:39)

- Ninguna regla de color dio las cifras del primer recuento (2.112 / 1.028): las filas están pintadas casi siempre enteras, con cualquier regla dan ~2.490 rojas y 1.456 celestes. Se concluyó que el primer recuento no leyó todos los tonos. Glo importó con la regla "al menos 2 celdas pintadas" y pasó el tono #FF0066 (1 fila) a rojo.
- Resultado: 13.031 expedientes (10.540 activos, 2.239 exhumados, 252 posibles exhumados), 1.456 celestes, 3.544 renovaciones, 4.071 casos para revisar (628 parcelas con doble ocupación).

## Plazo inicial (confirmado por Glo el 17/12/2026) — versión 0.3.2

- Tierra y nicho: **5 años desde la inhumación**. Si hay renovaciones, el semáforo usa el último vencimiento renovado.
- `supabase/migrations/0005_vencimiento_inicial.sql` (aplicada): el buscador calcula el vencimiento así.
- Con este criterio, de los 10.540 expedientes activos: 7.141 vencidos, 117 vencen en los próximos 60 días, 3.264 al día y 18 sin fecha de inhumación.

## Pendiente de confirmar con Glo

- Unificación de nombres de cocherías.
