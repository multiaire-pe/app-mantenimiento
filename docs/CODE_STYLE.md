# Estilo de código

- Cada módulo es un `.html` con su CSS y su JS. No hay compilación ni dependencias en el navegador.
- La lógica que se pueda separar de la pantalla va a un `.js` aparte, como `kpis.js`, para probarla sola.
- Nombres y comentarios en español. El comentario explica el porqué, no lo que ya dice el código.
- Dos personas no editan el mismo `.html` a la vez.
- Antes de escribir sobre un documento que otro pudo cambiar, se relee en una transacción.
- Fecha y hora de negocio siempre en `America/Lima`; las funciones corren en UTC.

## Código repetido a propósito

Si cambia en un lugar, cambia en todos:

- `actKey`: `mantenimiento_multiaire.html`, `itinerario.html`, `api/_lib/mtto.js` y el script de migración.
- El cálculo de horas extra: `asistencia_multiaire.html` y `kpis.js`; `tests/kpis.test.mjs` comprueba que den lo mismo.
- El panel de accesos de los módulos.

## Entregar un cambio

1. Rama desde `develop`: `feature/…`, `fix/…` o `docs/…`.
2. Pruebas en verde (`TESTING.md`).
3. Fila en `CHANGELOG.md`.
4. PR a `develop`, revisión y prueba en la URL de develop.
5. A `main` solo con la orden de José.

## Notas técnicas

- Firebase SDK compat (no modular) — `firebase.initializeApp()`
- Brave browser bloquea Firebase longpolling → ERR_BLOCKED_BY_CLIENT en consola, inofensivo
- CSS Grid con `min-width:0` para que las celdas no desborden
- Comentarios en filas: `word-break:break-word` en vez de truncar
- Selector de colaborador: `<select>` dropdown (antes era search+grid)
- `celdasColab()` — verifica registro Firestore ANTES de checar si es día no laboral
