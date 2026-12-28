# Seguridad

## Quién puede hacer qué

| Rol | Puede |
|---|---|
| `SUPER_ADMIN` | Todo, incluido borrar, respaldar, importar, configurar y gestionar usuarios |
| `ADMIN` | Ver todo y crear, editar, aprobar y exportar lo operativo |
| `SUPERVISOR` | Lo operativo, solo en las apps de su lista `apps[]` |
| `TECNICO` | Ver las pantallas de sus apps, sin editar |

Los roles viven en la colección `usuarios`. Hay super administradores fijados en el código, en `auth-guard.js` y en `firestore.rules`: si cambia uno, cambian los dos. Siempre debe quedar al menos uno.

## Dónde se aplica

- **`firestore.rules` es la seguridad real.** Una colección sin regla queda cerrada.
- **`apps[]` limita las pantallas y la escritura, no la lectura.** Casi todas las colecciones las puede leer cualquier usuario autorizado (`authorized()`), aunque no tenga esa app. Un dato que no deban ver todos va en una colección con lectura restringida.
- **`auth-guard.js` es solo interfaz:** oculta y deshabilita. Un permiso nuevo se cambia en los dos lugares.
- **`api/` ignora las reglas** porque usa el Admin SDK. Cada función valida a quien llama: secreto del webhook, firma de Telegram, sesión del usuario o secreto del cron.

Las reglas no se publican con el despliegue: `firebase deploy --only firestore:rules`, con permiso de José, y comprobando que lo publicado es igual a `develop`.

## Excepciones que conviene conocer

- Borrar es de SUPER_ADMIN, salvo donde forma parte de la operación: registros de asistencia (ADMIN), fotos, actividades y plan de mantenimiento, unidades de insumos y comprobantes.
- `personal_confidencial`, `personal_eventos` y `personal_documentos` solo los leen ADMIN y SUPER_ADMIN.
- Un itinerario confirmado no vuelve a borrador, y sus bloques solo los borra SUPER_ADMIN.
- `mtto_parametros` se escribe solo desde `api/`.

## Secretos

Van en variables de entorno de Vercel. No se escriben en el repo, en un PR ni en un chat. `firebase-config.js` es público por diseño.

Variables que usa el código: `ALLOW_RECORDATORIOS_RESET`, `ASISTENCIA_APP_URL`, `CRON_SECRET`, `FIREBASE_SERVICE_ACCOUNT`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `PARAMETROS_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `VERCEL_ENV`, `WHATSAPP_APP_SECRET`, `WHATSAPP_BOT_ACTIVO`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_AVISO`, `WHATSAPP_TEMPLATE_IDIOMA`, `WHATSAPP_TEMPLATE_ITINERARIO`, `WHATSAPP_TOKEN`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_WABA_ID`.

## Qué no se publica

El sitio sirve cualquier archivo que no esté en `.vercelignore`. La documentación, las pruebas y las reglas están excluidas; un archivo interno nuevo en la raíz hay que agregarlo.

## Al escribir código

- Todo texto que venga de datos se escapa con `esc()` antes de ir a `innerHTML`.
- La máscara de la barra de direcciones es cosmética, no protege nada.
