# Base de datos

Firestore, proyecto `multiaire-fee43`. **Es una sola base para develop, producción y el bot.**

## Reglas

- Colección nueva: regla en `firestore.rules`, respaldo y restauración en `configuracion.html`, y una fila en este documento.
- Las imágenes van en una colección aparte con el mismo id que su registro, para no descargarlas al listar.
- Un documento no puede pasar de 1 MB.
- `set(..., {merge:true})` combina los mapas anidados y no borra claves; para reemplazar un mapa se usa `update()`.
- Las fechas de calendario se guardan como `YYYY-MM-DD` en hora de Lima.
- Sin respaldo: las colecciones transitorias del bot (`wa_*`, `asistencia_retos`, `recordatorio_envios`) y el archivo `insumos_*_legacy`.

## Colecciones

| Colección | Descripción |
|---|---|
| `maestros_personal` | Colaboradores (id, nombre, cargo, telefono, activo, foto) — `foto` = imagen base64 (dataURL JPEG ~320×320) guardada en el propio documento. **No usa Firebase Storage** (el plan Spark ya no lo incluye; Storage exigiría Blaze). Campo opcional **`recibeAvisos`** (bool): el bot de WhatsApp avisa a estos colaboradores (con teléfono) cuando se registra una observación (Fase 5). Editable con el botón **📣/🔕** por fila en el editor de personal de `configuracion.html` (`toggleAviso`); en el backup como columna `RECIBE_AVISOS` (SI/NO) |
| `asistencia_registros` | Registros de asistencia diaria (1 doc por `colabId`+`fecha`). **Bot de asistencia** añade: `origen:'WHATSAPP'` y **`marcajeEntrada`/`marcajeSalida`** = evidencia del marcaje `{sedeId, sede, cliente, lat, lng, distancia, radio, dentroRadio, geovalidada, fueraDePlan, hora, ts}`. El upsert del bot es idéntico al de la app |
| `asistencia_registros_fotos` | **Selfies del bot de asistencia** (base64 dataURL, colección aparte, doc id = id del registro). Campos: `fotoEntrada`, `fotoSalida`, `registroId`. En el backup de `configuracion.html` |
| `maestros_tiendas` | Sedes/tiendas. Campos: `id` (TIE…), `cliente`, `tienda`, `sede`, `activo`, `obs`, y **para el bot de asistencia geolocalizada** `latitud`/`longitud`/`radio` (m, default 250). Editor de Tiendas en `configuracion.html` (pegar "lat, long" de Google Maps + radio + link 🗺️) |
| `wa_asistencia_sesiones` | **Estado de conversación del marcaje** (doc id = wa_id, TTL 20 min). Campos: `tipo` (ENTRADA/SALIDA), `fase` (RECOLECTA/ELIGE_SEDE), `planSedes`, `sede`, `punto`, `ubicacion`, `fueraDePlan`, `tieneSelfie`, `expiraEn`. Transitoria (no se respalda) |
| `wa_asistencia_fotos` | **Selfie pendiente** del marcaje (doc id = wa_id, TTL 20 min, base64) hasta que se escribe el registro. Transitoria (no se respalda) |
| `maestros_feriados` | Feriados (campo `fecha`: YYYY-MM-DD) |
| `usuarios` | Usuarios del sistema con roles |
| `insumos_catalogo` | Tipos de ítem/herramienta (nombre, categoria, marca, codigo único, unidad, stockMin, tipoCantidad) |
| `insumos_instancias` | Unidades físicas individuales (itemId→catalogo, sede, estado, paqueteId, responsable, notas) |
| `insumos_movimientos` | Entradas/salidas/transferencias/actualizaciones de instancias |
| `insumos_paquetes` | Contenedores (MOCHILA/CAJA/CAJON/ANAQUEL/MALETÍN) que agrupan instancias vía array `instancias[]` |
| `insumos_instancias_fotos` | Foto (identificación) de cada instancia. Doc id = id de instancia. Campo `foto` = base64 (dataURL JPEG 320×320). **Colección aparte** (no dentro del doc de instancia) para no inflar las lecturas/exportaciones de `insumos_instancias`; se carga junto al resto en `loadAll` |
| `insumos_movimientos_fotos` | Adjuntos opcionales de un movimiento (hoy: salida/baja en lote). Doc id = id del movimiento. Campos: `guiaNumero`, `guiaFoto` (base64), `entregaFoto` (base64), `movimientoId`, `createdAt/By`. **Colección aparte** (igual criterio que las fotos de instancia); se carga en `loadAll` al global `movFotos` (`{guia,entrega}` por movId). Las fotos usan `compressFit` (mantiene proporción, no recorte cuadrado: son documentos/escenas). Se borran al revertir el movimiento o por cascada |
| `insumos_verificaciones` | Historial de verificaciones de material por persona (`insumos.html` › Por Persona › ✅ Verificar material; lógica en `insumos_verificacion.js`). Doc id auto. Campos: `persona`, `fechaIso`, `verificador`, `items[{instId,nombre,paqueteId,estado('OK'\|'FALTA'\|'DANADO'\|'SIN'),motivo('DEVUELTO_OFICINA'\|'CONSUMIDO'\|'OTRA_SEDE'\|'NO_SABE'),sedeDestino,nota,tieneFoto,resolucion{tipo,accion,fechaIso,usuario}}]`, `extras[{nombre,nota}]`, `resumen`. Un ítem FALTA/DANADO **sin `resolucion`** = pendiente "Por validar" (no toca el inventario hasta confirmarse) |
| `insumos_verificaciones_fotos` | Foto de un ítem dañado en una verificación. Doc id = `{verifId}__{instId}`. Campo `foto` (dataURL, `compressFit`). Colección aparte (límite 1 MB/doc) |
| `proveedores` | Directorio de proveedores (`proveedores.html`). Campos: `ruc`, `razonSocial` (MAYÚSCULAS), `nombreComercial`, `rubro`, `telefono`, `email`, `contacto`, `direccion`, `condicionesPago`, `banco`, `cuenta`, `notas` (texto libre multilínea), `activo` (`SI`/`NO`), + `createdAt/By`, `updatedAt/By`. Doc id = auto-generado (no el RUC, para permitir corregir el RUC sin orfandato; se evita RUC duplicado al crear). ADMIN/SUPER_ADMIN editan; SUPERVISOR solo lectura |
| `compras` | Historial de compras a proveedores (`proveedores.html` → panel Detalles; capa de datos en `compras.js`/`window.COMPRAS`, **top-level, no anidada en `proveedores`**). Campos: `proveedorId`, `proveedorRazonSocial` (denormalizado), `fecha` (`YYYY-MM-DD`), `numeroComprobante` (opcional), `items[]` — cada uno `{tipo:'ARTICULO'\|'SERVICIO', catalogoId (solo ARTICULO, referencia a `insumos_catalogo`, preparación para Inventario — no activa), nombre, cantidad, precioUnitario, subtotal}` —, `total`, `origen:'PROVEEDORES'`, `createdAt/By`. Doc id = auto-generado. Sin edición/eliminación todavía (solo alta + consulta). ADMIN/SUPER_ADMIN y SUPERVISOR con acceso registran; el resto solo consulta |
| `comprobantes` | Comprobantes escaneados en Rendición de Caja (`comprobantes.html`). Campos: `fecha` (DD/MM/YYYY, editable), `fechaISO` (YYYY-MM-DD, derivada, usada para el filtro por rango de Historial), `tipo` (FT/BO/TK/NC/OT), `numero`, `ruc`, `proveedor`, `descripcion` (manual), `monto`, `createdAt/By`, `updatedAt/By`. Doc id = auto-generado; se guarda apenas Gemini responde, se actualiza al editar, se borra con el ✕ de la fila |
| `comprobantes_fotos` | Foto de cada comprobante (base64, `compressFit`). Doc id = id del comprobante dueño (**colección aparte**, mismo criterio que `insumos_catalogo_fotos`) |
| `mtto_actividades_periodo` | **Ajuste de las actividades de un TIPO en una sede, solo para un período** (doc id `SEDE\|PERIODO\|AÑO\|TIPO`). Ej: "este bimestre, a las cortinas de Atocongo hay que hacerles además X". Campos: `sede`, `periodo`, `anio`, `tipo`, `agregadas[{nombre,minutos}]`, `quitadas[nombre]`, `updatedAt/By`. **Vence con el período** (el siguiente vuelve a la plantilla del cliente) — esa es la diferencia con `mtto_actividades_equipo`, que es permanente. Se aplica sobre la plantilla del cliente y ANTES del ajuste por equipo. Editable desde Mantenimiento (⚙️ Ajustar actividades → alcance "este período"). En el backup |
| `mtto_parametros` | **Toma de parámetros** de equipos (4 formatos de las hojas de TOTTUS: Split · Fan coil y UMA · Ventilación mecánica · Cortinas de aire), 1 doc por registro. La escribe SOLO el backend (`api/parametros.js`, Admin SDK, tras validar la firma de Telegram); las reglas no permiten escribir desde el navegador. **Una sola toma por equipo y período** (2026-11-04): doc id determinístico `EQ_ID|PERIODO|AÑO` (versión 3) y se escribe con `set` → volver a enviar el mismo equipo en el mismo período lo ACTUALIZA (`ediciones`, `editadoEn/Por`, `creadoEn/Por`); el período lo decide el servidor con `periodoEfectivo(sede, cliente)` (el del botón «Usar este período para registros de Telegram»), campos `periodo`+`anio`. Las tomas anteriores (id `PAR-…`, sin `periodo`) se reconocen por la fecha del bimestre y se absorben al volver a tomar ese equipo. `equipoInventario{marca,modelo,serie}` + `cambiosEquipo{campo:{antes,despues}}` marcan lo que el técnico corrigió/completó respecto al inventario (no se toca el inventario). Campos (versión 2): `formato` (`SPLIT`\|`FANCOIL_UMA`\|`VENTILACION`\|`CORTINA`, según el `tipo` del equipo), `eqId`, `cliente`/`sede`/`area`/`tipo`/`nombreEq` (del inventario), `equipo{marca,modelo,serie}` (precargados del inventario; lo que confirma el técnico), `electrico{fases('1PH'\|'3PH'), v1,v2,v3, a1,a2,a3 (número \| 'NA'; L2/L3 = null en monofásico)}`, `datos{…}` (los campos propios del formato, ver `FORMATOS` en `api/_lib/parametros.js`: `presionBaja/presionAlta/tempSalidaAire` · `potenciaMotor/modeloSerieMotor/modeloCantFaja/tempEntradaAgua/tempSalidaAgua` · `…/tipoExtractor` · `medidaCortina/potenciaMotor/modeloSerieMotor`), `estado` (`OP`\|`OO`\|`FS`), `os`, `observaciones`, `tecnicoId`/`tecnicoNombre` (de la sesión de Telegram), `fecha`/`hora` (Lima), `capturadoEn` (hora del teléfono), `recibidoEn` (servidor), `diferido` (se envió >2 min después), `origen:'MINIAPP'`. Las columnas coinciden con las del Excel `Formatos de parametros TOTTUS.xlsx`. Las mediciones NO se juzgan (sin rangos). Los registros de la versión 1 (solo extractores/inyectores, con `voltajeNominal`/`sistema{…}`) siguen siendo legibles. En el backup |
| `mantenimiento_fotos` | **Datos** de cada foto de evidencia (1 doc por foto): `clave` (`SEDE\|PERIODO\|AÑO`), `eq_id`, `tarea` (nombre de la actividad), `createdAt/By`, `grupo` (álbum de Telegram). Las fotos anteriores a la separación traen además `foto` (la imagen dentro del registro): **el código lee las dos formas y escribe solo la nueva**. En el backup |
| `mantenimiento_fotos_img` | **Imagen** de cada foto de mantenimiento. Doc id = el de su registro en `mantenimiento_fotos`; campo `foto` (dataURL). Se escriben y se borran juntos en un solo batch. Va aparte para que contar fotos no descargue imágenes. En el backup va en varios archivos (`mantenimiento_fotos_img_001.csv`, …) |
| `manta_equipos` | Maestro de equipos de la manta Ripley (`observaciones.html`). Doc id `MEQ-<slug tienda>__<slug equipo>`. Campos: `tienda` (ej. "RIPLEY SANTA ANITA"), `equipo` (ej. "AA Roof Top 03"), `orden`, `activo`, `origen`. Sembrado del Excel (56 equipos en 8 tiendas) con `migrar_db/seed_manta_equipos.js`. Alimenta los desplegables dependientes tienda→equipo y el export con relleno "Sin observaciones." |
| `manta_observaciones` | Observaciones de mantenimiento (`observaciones.html`). **Log**: 1 doc = 1 observación (un equipo tiene varias). Campos: `tienda`, `equipo`, `observacion`, `estado` (`PENDIENTE`/`EN_PROCESO`/`OK`), `fecha` (YYYY-MM-DD), `tieneFoto`, `tecnicoId` (opcional → `maestros_personal`), `origen` (`APP`/`WHATSAPP`), `registradoPor`, `createdAt/By`, `updatedAt/By`. **Obs v2 (bot):** además `sede` (ATOCONGO…), `eqId` (referencia a `inventario`, ej. MA-ATO-CAI-001), `tipo` (CORTINA DE AIRE…); `tienda`=`cliente + sede` (ej. "RIPLEY ATOCONGO") y `equipo`=nombre del equipo. ADMIN/SUPER_ADMIN editan; SUPERVISOR solo lectura |
| `manta_observaciones_fotos` | Foto opcional de una observación. Doc id = id de la observación. Campo `foto` = base64 (dataURL JPEG, `obsCompress` mantiene proporción, máx 1100px). **Colección aparte** (igual criterio que las fotos de instancia); se carga en `loadAll` al global `obsFotos` |
| `manta_guia` | Guía editable del bot de WhatsApp (Fase 4). Checklist por tipo de hallazgo: qué debe cubrir una buena observación. El bot la inyecta en el prompt de Gemini para decidir si repreguntar UN dato. Campos: `tipo`, `titulo`, `palabrasClave[]`, `checklist[]`, `orden`, `activo`, `origen`. Doc id `MGUIA-<tipo>`. Sembrada con `migrar_db/seed_manta_guia.js` (7 temas: filtros, refrigerante, eléctrico, compresor, drenaje, ventilación, general). **Editable por admin** desde `observaciones.html` (menú usuario → 🤖 Guía del bot, ADMIN/SUPER_ADMIN). En backup de `configuracion.html` (`manta_guia.csv`, arrays unidos por `\|`) |
| `wa_mensajes` | **Idempotencia** del bot (Fase 2): 1 doc por `messageId` de WhatsApp (Meta reenvía). `doc.create()` atómico → cada mensaje se procesa una sola vez. Transitoria/operativa (no se respalda) |
| `recordatorio_envios` | **Turno diario** del cron de recordatorios de asistencia (`api/cron_recordatorios.js`). Doc id `YYYY-MM-DD_entrada` / `YYYY-MM-DD_salida`, creado con **`create()` ANTES de enviar** → dos ejecuciones solapadas (schedule + `workflow_dispatch`, un reintento, una función cortada tras enviar) no pueden duplicar el WhatsApp. Campos: `fecha`, `tipo`, `estado`, `intentos`, `inicioTs`, `enviados`, `finTs`, `error`. Estados: `en_curso` · `enviado` · `reintentable` (falló y consta que nadie recibió) · `incierto` (algún envío ambiguo: pudo haber llegado, NO se reintenta) · **`vencido`** (el disparador llegó más tarde que la tolerancia — ver `evaluarAtraso`/`marcarVencido`; el día se salta a propósito, con `atrasoMin`/`graciaMin` para el reporte). Mismo criterio que `wa_mensajes`: transitoria/operativa, **no se respalda**; `firestore.rules` `read: authorized / write: false` (solo Admin SDK) |
| `wa_sesiones` | **Estado de conversación** del bot (Fase 4): 1 doc por número (doc id = wa_id). Campos: `from`, `tecnicoId`, `fase` (RECOLECTANDO/CONFIRMANDO), `borrador{tienda,equipo,observacion,estado}`, `faltante`, `intentos`, `preguntoDetalle`, `historial[]`, `updatedAt`, `expiraEn` (TTL 30 min, chequeo en lectura). Transitoria/operativa (no se respalda) |
| `wa_sesiones_fotos` | **Foto pendiente** de una conversación del bot (Fase 5): 1 doc por número (doc id = wa_id). Campos: `base64`, `mime`, `updatedAt`. La foto llega en un mensaje y se confirma la obs en otro → se guarda aparte (no en `wa_sesiones`) hasta el "SÍ", y se borra al guardar/cancelar. Tope ~900KB. Transitoria/operativa (no se respalda) |
| `wa_ultima_obs` | **Última observación guardada** por número (doc id = wa_id), para "agregar foto a la última" que el técnico olvidó. Campos: `obsId`, `etiqueta` (nombre del equipo), `expiraEn` (TTL 30 min). Se escribe al guardar una obs y se borra al adjuntar la foto/cancelar. Transitoria/operativa (no se respalda) |

### Resto de colecciones

| Colección | Descripción |
|---|---|
| `asistencia_retos` | Gestos pedidos por la Mini App de asistencia, de un solo uso |
| `bd_bloques` | Bloques (visitas) de cada versión de un itinerario |
| `bd_itinerarios` | Itinerarios por versión; una versión confirmada no vuelve a borrador |
| `config_recordatorios` | Hora de los recordatorios de asistencia (documento único `default`) |
| `insumos_catalogo_fotos` | Foto de cada ítem del catálogo de insumos |
| `inventario` | Equipos por cliente y sede, con su estado operativo |
| `inventario_fotos` | Fotos de placa por equipo |
| `itinerario_envios` | Registro de los envíos del itinerario a cada técnico |
| `maestros_clientes` | Cliente: identidad y contrato. El id es el nombre, que lo une con sedes y equipos |
| `maestros_criticidad` | Peso de 1 a 5 por tipo de equipo para la operatividad |
| `maestros_grupos` | Maestro de grupos |
| `mantenimiento` | Estado de las actividades por `SEDE\|PERIODO\|AÑO` |
| `mtto_actividades_equipo` | Actividades propias de un equipo, que reemplazan la plantilla |
| `mtto_ejecuciones` | Lo ejecutado, con quién lo hizo; base de los KPIs |
| `mtto_log` | Bitácora de registros de mantenimiento |
| `mtto_periodo_activo` | Período que usa el bot en una sede, si se adelantó o atrasó |
| `mtto_plan` | Actividades asignadas en el itinerario |
| `operatividad_eventos` | Historial de reportes de operatividad |
| `personal_confidencial` | Sueldo y datos bancarios; solo ADMIN y SUPER_ADMIN |
| `personal_documentos` | Legajo del colaborador; solo ADMIN y SUPER_ADMIN |
| `personal_eventos` | Historial del colaborador; solo ADMIN y SUPER_ADMIN |
| `tareas_config` | Actividades por cliente y tipo de equipo (`CLIENTE\|TIPO`) |
| `insumos_catalogo_fotos_legacy`, `insumos_catalogo_legacy`, `insumos_instancias_fotos_legacy`, `insumos_instancias_legacy`, `insumos_movimientos_fotos_legacy`, `insumos_movimientos_legacy`, `insumos_paquetes_legacy` | Base anterior de insumos, congelada; solo la lee SUPER_ADMIN |

## Schema `asistencia_registros`

```js
{
  id, colabId, nombre, cargo, fecha,   // fecha: "YYYY-MM-DD"
  horaEntrada, horaSalida,             // decimal: 8.5 = 08:30
  estado,                              // "A" | "DM" | "F" | "P"
  observacion, heManual, horasExtra,
  registradoPor, timestamp
}
```

## Estados de asistencia

- `A` — Asistencia
- `DM` — Descanso médico
- `F` — Falta
- `P` — Permiso

## Migración índice→nombre (cutover)

Las actividades de mantenimiento se identifican por **NOMBRE**, no por su posición en la lista. Antes se
guardaban por índice, y quitar una actividad corría los índices de todas las siguientes: la marca que
decía "hice la #2" pasaba a apuntar a otra actividad.

**Dónde vive la identidad de una actividad hoy:**
- `mantenimiento/{SEDE|PERIODO|AÑO}.tareaStatus[eq_id]` → `{ 'Mantenimiento integral': true }`
  (`true` a secas sigue siendo "solo marcar": el equipo entero, cuando no tiene actividades)
- `mtto_plan` y `mtto_ejecuciones` → doc-id `EQ|PERIODO|AÑO|<actKey(nombre)>`
- `mantenimiento_fotos` → campo `tarea` (el `tareaIdx` ya no se usa)

`actKey` escapa `%`, `|` y `/` de forma **inyectiva** (el `%` primero): `Lavado a/c` → `Lavado a%2Fc`.
Dos actividades distintas nunca caen en el mismo doc-id. La función está duplicada en
`mantenimiento_multiaire.html`, `itinerario.html`, `api/_lib/mtto.js` y en el script de migración —
**si cambia en uno, cambia en los cuatro**.

**El código lee los dos formatos** (`tareaHecha` acepta la marca por nombre y la vieja por índice), así
que funciona con datos sin migrar. Pero **escribe solo por nombre**.

### El cutover

Firestore es **uno solo**, compartido por develop y producción. Producción (`main`) todavía lee por
índice, así que **migrar los datos antes del merge dejaría el checklist en blanco para los técnicos**.
El orden es:

1. Merge de la rama a `main` (producción pasa a leer por nombre — con fallback a índice, así que nada
   se rompe aunque el paso 2 tarde).
2. `cd ~/Documents/migrar_db && node migrar_indices_a_nombres.js` → **simulacro**, no escribe. Revisar
   el reporte: índices corridos, marcas sin evidencia, fotos desfasadas, destinos que ya existen.
3. `node migrar_indices_a_nombres.js --confirmar` → escribe. Deja respaldo JSON en
   `migrar_db/_backup_indices_<fecha>.json`.

**Cómo resuelve el nombre de cada índice** (esto es lo importante): NO por la posición en la lista de
hoy — eso sería creer que la lista nunca cambió, y si una actividad se quitó después de marcarse, le
pondría a la marca el nombre de OTRA actividad. Usa **evidencia**: `mtto_ejecuciones` y
`mantenimiento_fotos` guardan `tareaIdx` **y** `tarea`, o sea qué nombre tenía esa posición **en el
momento** del registro. Solo cae a la posición actual cuando no hay evidencia, y lo reporta.

**Corre contra el Firestore vivo, con el bot escribiendo.** Por eso `mantenimiento` se migra **doc por
doc en transacción**: relee el documento fresco, convierte sobre ESE dato (una marca que el técnico
acabe de reportar por WhatsApp ya está ahí, y se copia tal cual) y escribe con **`update()`**.
Tiene que ser `update()` y no `set(merge:true)`: **Firestore hace merge PROFUNDO de los mapas
anidados**, así que un `set` con merge dejaría las claves numéricas viejas conviviendo con las nuevas
— la migración no limpiaría nada. `update()` reemplaza el mapa y no toca `seleccionados`/`clave`.

Es **idempotente** (correrlo dos veces no rompe nada) y no borra ninguna marca que no pueda resolver.
