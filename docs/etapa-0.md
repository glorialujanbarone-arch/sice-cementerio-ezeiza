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

## 3. Pasos pendientes (requieren su OK y los hace Glo)

### Paso A — Crear la cuenta de Supabase (gratis)
1. Entrar a supabase.com → *Start your project* → registrarse (sugerido: con la cuenta del cementerio).
2. *New project*: nombre `sice`, región **South America (São Paulo)**, plan **Free**.
3. Inventar una contraseña de la base y **guardarla usted** (no me la pase).
4. Cuando termine, ir a *Project Settings → API* y copiar:
   - **Project URL** → va en `VITE_SUPABASE_URL`
   - **anon / publishable key** → va en `VITE_SUPABASE_ANON_KEY`

> Nota del plan gratis: si el proyecto pasa 7 días sin uso, Supabase lo pausa. Se reactiva con un clic.

### Paso B — Crear la cuenta de Cloudflare y publicar (gratis)
1. Entrar a dash.cloudflare.com → registrarse.
2. *Workers & Pages → Create → Pages → Connect to Git* → autorizar GitHub y elegir `sice-cementerio-ezeiza`.
3. Configuración de compilación:
   - Framework preset: **Vite** (o "None")
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Rama de producción: `main` (cuando se apruebe esta etapa)
4. En *Environment variables* agregar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` con los valores del Paso A.
5. *Save and Deploy*. Queda una dirección del tipo `https://sice-xxxx.pages.dev`.
6. Cada vez que se guarden cambios en GitHub, Cloudflare publica solo.

### Paso C — Instalar la app
- **PC (Chrome o Edge):** abrir la dirección y tocar el botón **"Instalar aplicación"** (o el ícono de instalar en la barra de direcciones).
- **Android (Chrome):** botón "Instalar aplicación" o menú ⋮ → *Instalar app*.
- **iPhone (Safari):** botón Compartir → *Agregar a inicio*.

## 4. Para programar en una PC (opcional)
```
npm install
npm run dev
```
