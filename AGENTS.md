# Instrucciones para agentes — app-mantenimiento (MultiAire Perú)

Plataforma interna de MultiAire Perú: mantenimiento, itinerario, asistencia, insumos y administración, más el bot de Telegram de los técnicos. HTML/JS sin framework ni compilación, Firestore y funciones serverless en Vercel.

## Qué documento leer

Lee solo el que necesites para la tarea:

| Si vas a… | Lee |
|---|---|
| Entender qué hace cada módulo y para quién | `docs/PRD.md` |
| Tocar un módulo concreto | la sección de ese módulo en `docs/MODULES.md` |
| Saber cómo se conectan las piezas, desplegar o tocar dominios | `docs/ARCHITECTURE.md` |
| Leer o escribir datos, crear una colección, migrar | `docs/DATABASE.md` |
| Tocar roles, permisos, reglas o secretos | `docs/SECURITY.md` |
| Cambiar pantallas | `docs/DESIGN_SYSTEM.md` |
| Escribir código | `docs/CODE_STYLE.md` |
| Probar o entregar | `docs/TESTING.md` |
| Saber por qué algo es como es | busca en `docs/CHANGELOG.md` con `grep`; no lo leas entero |

## Reglas que no se rompen

1. **Hay un solo Firestore y es el de producción.** Lo comparten develop, producción y el bot, que escribe en vivo. Ninguna prueba escribe ahí.
2. **Nunca se mergea a `main` sin la orden explícita de José.** Toda tarea sale de `develop` en una rama propia y vuelve por PR a `develop`.
3. **Colección nueva = regla en `firestore.rules` + respaldo en `configuracion.html`.** Las reglas se publican aparte y con permiso de José.
4. **Migración de datos:** simulacro, respaldo y recién después escritura por lotes.
5. **Los secretos van solo en variables de entorno.** Nunca en el repo ni en el sitio.
6. **Cada cambio suma una fila en `docs/CHANGELOG.md`**, al final de la tabla. Si cambia una regla o una estructura, se corrige también su documento.

## Trabajo colaborativo (José + Adrián)

Equipo de dos: **José** (Mac, admin del repo/org) y **Adrián** (GitHub `Adro3004`, laptop Windows, colaborador con push). Ambos trabajan con Claude Code.

- **Ramas:** `main` = producción VIVA (bots de WhatsApp + Firestore real) — **solo José mergea a main**, siempre tras Council (`/auditar`). `develop` = integración. Toda tarea = rama `feature/<tarea>` desde `develop` → PR a `develop`.
- **Territorio por módulos:** nunca dos personas editando el mismo `.html` a la vez (archivos monolíticos → merges dolorosos). El reparto vigente vive en el Tablero de equipo.
- **Tablero de equipo:** nota `Tablero de equipo.md` en el vault compartido **"Cerebro MultiAire"** (Google Drive, accesible vía MCP `obsidian-cerebro`). Al empezar una tarea → registrar fila en *En curso* (quién/módulo/rama); al abrir PR → moverla a *Listo para revisar*; decisiones nuevas → anotarlas en *Acordado*.
- **Datos (crítico):** hay UN solo Firestore y es el de producción. Backup desde `configuracion.html` antes de migraciones/cargas masivas; toda colección nueva se agrega al backup (regla vigente); avisar en el tablero antes de tocar maestros (personal, tiendas, insumos).
- **PRs chicos y frecuentes:** una tarea = un PR. Autorevisión con `/code-review` antes de abrirlo; José pasa el Council antes de mergear a develop.
- **Validación:** probar en la URL de develop (deploy automático al pushear; ver sección Deploy), no asumir que local basta.
