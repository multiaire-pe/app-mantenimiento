# Arquitectura

## La foto

```
Navegador (módulos .html) ── Firebase Auth + Firestore SDK ──► Firestore
        │                                                         ▲
        └── /api/* (acciones que las reglas no permiten           │
            desde el navegador, y lectura con Gemini) ────────────┤ Admin SDK
                                                                  │
Telegram (bot y Mini Apps) ──► /api/* en Vercel ──────────────────┘
                                   └──► Gemini
```

La web lee y escribe Firestore directamente; quien decide qué puede hacer son las reglas (`SECURITY.md`). Las funciones de `api/` usan el Admin SDK, que **ignora las reglas**: cada una valida por su cuenta quién llama.

## Tecnología

| Parte | Elección |
|---|---|
| Frontend | HTML, CSS y JavaScript sin framework ni compilación |
| Base de datos | Firestore, proyecto `multiaire-fee43`, SDK compat 9.23.0 |
| Login | Firebase Auth con Google |
| Backend | Funciones de Vercel en Node (`api/`) |
| IA | Gemini |
| Hosting | Vercel, desplegado por GitHub Actions |

Las fotos se guardan en base64 dentro de Firestore: el plan de Firebase no incluye Storage.

## Carpetas

```
*.html                    un módulo por archivo, con su CSS y su JS
auth-guard.js             roles en la interfaz (MA.can, MA.canEnter)
firebase-config.js        configuración pública de Firebase
ma-ui.css                 estilo común
kpis.js                   reglas de los KPIs, sin pantalla ni base de datos
compras.js                datos del historial de compras
insumos_verificacion.js   verificación de material por persona
api/                      funciones serverless
api/_lib/                 lógica del bot y de las funciones
tests/                    pruebas
firestore.rules           permisos de la base
wsp_import/               importador antiguo de asistencia desde WhatsApp
docs/                     documentación (no se publica en la web)
```

## Funciones

| Función | Qué hace |
|---|---|
| `api/telegram.js` | Recibe los mensajes del bot de Telegram |
| `api/whatsapp.js` | Canal anterior; apagado salvo `WHATSAPP_BOT_ACTIVO=true` |
| `api/asistencia_app.js` | Mini App «Marcar asistencia» |
| `api/parametros.js` | Mini App «Toma de parámetros» |
| `api/parametros_borrar.js` | Borra tomas de parámetros desde la web |
| `api/enviar_itinerario.js` | Envía a cada técnico su itinerario |
| `api/cron_recordatorios.js` | Recordatorios de asistencia |
| `api/comprobante.js` | Lee un comprobante con Gemini |
| `api/admin_plantillas.js` | Plantillas de avisos en Meta |

## Así viaja una actividad con foto

1. El técnico manda la foto al bot de Telegram.
2. `api/telegram.js` valida el secreto, evita duplicados e identifica al técnico.
3. `api/_lib/mtto.js` reconoce sede, equipo, actividad y período.
4. Se guardan los datos en `mantenimiento_fotos` y la imagen en `mantenimiento_fotos_img`, con el mismo id.
5. Se marca la actividad en `mantenimiento` y se registra en `mtto_ejecuciones`; lo hecho sale de `mtto_plan`.
6. La web lo muestra al abrir la sede.

## Si algo se cae

- **Dominio `app.multiaire.com.pe`:** la misma app está en `multiaire-peru-app.vercel.app`.
- **Recordatorios:** el workflow de GitHub Actions es solo el respaldo del disparador principal; por sí solo llega tarde.
- **Datos:** el respaldo se descarga desde Configuración. «Reemplazar todo» borra lo actual, también desde develop.

## Deploy — Vercel

| Entorno | URL fija |
|---|---|
| Producción | https://multiaire-peru-app.vercel.app |
| Develop | https://multiaire-peru-app-develop.vercel.app |

- Cada `git push origin develop` → deploy automático en develop (GitHub Action)
- Cada `git push origin main` (merge manual) → deploy automático en producción (GitHub Action)
- `vercel --prod` solo si se necesita deploy manual urgente
- SSO protection deshabilitada — URLs públicas sin login de Vercel
- `.vercelignore` excluye `wsp_import/`, `_chat.txt`, `CLAUDE.md`, `*.py`, `*.json` (excepto `firebase-config.js`)

## Firebase — Dominios autorizados

Dominios activos en Firebase Auth:
- `localhost`, `127.0.0.1` — desarrollo local
- `multiaire-fee43.firebaseapp.com`, `multiaire-fee43.web.app` — Firebase defaults
- `marchenaangulojoseluis-dev.github.io` — GitHub Pages (empresa aún en uso)
- `multiaire-peru-app.vercel.app` — producción Vercel
- `multiaire-peru-app-develop.vercel.app` — develop Vercel
- `app.multiaire.com.pe` — **dominio corporativo de producción** (conectado 2026-06-19; CNAME→cname.vercel-dns.com en ChileCL)

Todos los dominios de Cloudflare tunnel fueron eliminados.

> **Dominio corporativo `app.multiaire.com.pe`**: el subdominio se sirve por **CNAME** (no se delegan los nameservers del dominio a Vercel — el correo corporativo vive en cPanel de ChileCL). Apunta al proyecto Vercel `app-mantenimiento` (producción/main = la misma deployment que `multiaire-peru-app.vercel.app`). SSL emitido por Vercel.
