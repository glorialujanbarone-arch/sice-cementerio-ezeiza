# Etapa 0 — Base del proyecto

Qué quedó hecho y qué falta hacer (con cuentas que crea Glo).

## 1. Qué hay en el repositorio

| Archivo / carpeta | Para qué sirve |
|---|---|
| `package.json` | Lista de piezas que usa la app (React, Vite, Supabase). |
| `vite.config.js` | Configuración. Acá se define que la app sea **instalable** (nombre, colores, íconos) y funcione sin internet. |
| `index.html` | La página base que abre el navegador. |
| `src/App.jsx` | La **pantalla de inicio**. |
| `src/estilos.css` | El estilo institucional (fondo claro, azul municipal, tarjetas). |
| `src/lib/supabase.js` | La conexión con la base de datos. Lee las claves de variables de entorno. |
| `public/` | Logo e íconos para instalar en celular y PC. |
| `.env.example` | **Modelo** de las claves, sin claves reales. |
| `docs/capturas/` | Fotos de cómo se ve la pantalla de inicio. |

## 2. Las claves (variables de entorno)

- La app necesita dos datos de Supabase: la **dirección del proyecto** y la **clave pública**.
- **Nunca** se escriben en el código. Van:
  - en Cloudflare Pages, en la sección *Variables de entorno* (para la app publicada), y
  - en un archivo `.env.local` en la PC de quien programe (git lo ignora; no se sube).
- La clave **"service_role" / "secret" de Supabase NUNCA va en la app** ni en ningún lado del repositorio.
- Mientras no estén cargadas, la pantalla muestra "Base de datos: **Pendiente de configuración**".

## 3. Configuración realizada (17/12/2026)

Se usaron las cuentas existentes de la app anterior; no se creó ninguna cuenta nueva.

**Supabase** (organización "Cementerio Ezeiza", plan gratis):
- Proyecto nuevo **`sice`**, separado del proyecto de la app anterior.
- Región: **South America (São Paulo)**, se elige con el enlace "Need a specific region?". La opción general "Americas" lo ubica en EE. UU.
- Opciones: Data API **activada**; "Grant API access to new tables automatically" **desactivada**; "Enable RLS on new tables automatically" **activada**.
  - Consecuencia técnica: cada tabla nueva nace cerrada. En la Etapa 1 hay que dar los permisos (GRANT) y las reglas RLS de forma explícita.
- La contraseña de la base la guarda Glo. No está en el sistema ni en el repositorio.
- Límite del plan gratis: 2 proyectos activos (hoy ocupados: app anterior y `sice`).

**Cloudflare Pages** (cuenta de las apps anteriores):
- Proyecto **`sice-ezeiza`** → **https://sice-ezeiza.pages.dev**
- Conectado al repositorio `sice-cementerio-ezeiza`, rama de producción `main`.
- Build command: `npm run build` · Output: `dist` · Framework preset: None.
- Variables de entorno cargadas en Cloudflare: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (clave pública `sb_publishable_…`).
- El menú nuevo de Cloudflare ("Create application") lleva a *Workers*. A *Pages* se entra desde
  `dash.cloudflare.com/<cuenta>/workers-and-pages/create/pages`.
- Cada cambio que se guarda en `main` se publica solo.

**Verificación:** la app publicada muestra "Base de datos: Conectado" y ofrece "Instalar aplicación".

### Paso C — Instalar la app
- **PC (Chrome o Edge):** abrir la dirección y tocar el botón **"Instalar aplicación"** (o el ícono de instalar en la barra de direcciones).
- **Android (Chrome):** botón "Instalar aplicación" o menú ⋮ → *Instalar app*.
- **iPhone (Safari):** botón Compartir → *Agregar a inicio*.

## 4. Para programar en una PC (opcional)
```
npm install
npm run dev
```
