# Diseño

El estilo común está en `ma-ui.css`. Se carga antes del `<style>` del módulo.

## Principios

- Sobrio, pero no plano: tarjetas con color, jerarquía clara y todo el ancho de la pantalla.
- Sin textos explicativos de relleno, contadores decorativos ni emojis. Los íconos son SVG con la clase `ma-icon`.
- El color comunica estado: rojo para lo que falta o es peligroso, verde para lo correcto.
- Texto en español peruano neutro.
- El título de la pestaña del navegador es siempre «MultiAire».
- Un rediseño no cambia lo que se guarda, los permisos ni las exportaciones, y José ve capturas antes de mergear.

## Colores y tipografía

| Token | Valor |
|---|---|
| `--ma-bg` | `#f4f7fb` |
| `--ma-surface` | `#fff` |
| `--ma-border` | `#e0e7f1` |
| `--ma-text` | `#16203a` |
| `--ma-text2` | `#55627e` |
| `--ma-blue` | `#1b3f8b` |
| `--ma-blue-pale` | `#eaf0fb` |
| `--ma-orange` | `#f47920` |
| `--ma-orange-dark` | `#ad510e` |
| `--ma-red` | `#b3261e` |
| `--ma-green` | `#197a4a` |
| `--ma-font` | `'IBM Plex Sans',system-ui,sans-serif` |
| `--ma-radius` | `8px` |

`--ma-orange` no se usa para texto; para eso está `--ma-orange-dark`.

## Piezas

- **Cabecera:** `ma-bar` con `ma-back` (volver al inicio), `ma-title` y `ma-user` (menú de usuario).
- **Lista con filas clicables:** el nombre es el botón y la fila solo acompaña; no se anidan botones.
- **Ventanas:** título y cierre arriba, acciones abajo a la derecha, y la acción peligrosa separada a la izquierda.
- **Gestión de accesos:** es una copia en cada módulo; `tests/panel_accesos.test.mjs` comprueba que sean iguales.

## Módulos con el estilo anterior

`informes.html`, `operatividad.html`, `parametros.html` y `asistencia_app.html`.

## Responsive — regla general

**Todas las apps deben ser responsivas y funcionar en teléfono.** Breakpoint principal: `@media(max-width:768px)`.
Patrones obligatorios:
- Header: ocultar textos secundarios, reducir padding, avatar circular sin nombre
- Cards/secciones: reducir padding (`14px` en móvil)
- Botones de acción: `width:100%` y `justify-content:center` en móvil
- Tablas: siempre dentro de `<div class="table-scroll">` con `overflow-x:auto`
- Formularios con `flex-row`: `flex-direction:column` en móvil
- Upload zone: soportar cámara con `<input capture="environment">` + botón "📷 Tomar foto"
