# Módulos

Notas de detalle por módulo. Varias conservan la fecha en que se escribieron: si algo no coincide con el código, manda el código y se corrige aquí. Lo que no tiene sección está en `CHANGELOG.md` (búscalo por el nombre del archivo).

Otros documentos: `telegram-bot.md`, `parametros-miniapp.md`, `clientes-spec.md`, `operatividad-spec.md` y `../api/README.md`.

## Rendición de Caja (`comprobantes.html`)

> Antes llamada "ComprobaScan" — renombrada 2026-05-27
> **2026-07-08: pasó a tener persistencia real** (antes era captura sin guardado) — ver bloque de persistencia más abajo.
- **IA**: Google Gemini REST API directo desde el browser
- **Auth API**: header `x-goog-api-key: <key>` (NO query param `?key=`)
- **Endpoint**: `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`
- **Modelo default**: `gemini-2.5-flash-lite` (1000 RPD free) | Alternativa: `gemini-2.5-flash` (250 RPD free, más capaz)
- **Modelos retirados**: `gemini-2.0-flash` (deprecated, shutdown jun-2026), `gemini-1.5-flash-latest`, `gemini-1.5-pro-latest` (discontinuados)
- **Selector de modelo**: pills custom (NO `<select>` — el CSS global `appearance:none` lo rompe)
- **File input**: `<label for="file-input">` (NO `.click()` JS — Brave lo bloquea)
- **Imágenes**: comprimidas a máx 1600px JPEG 0.85 antes de enviar
- **API key**: en `localStorage` clave `cs_gemini_key` — persiste entre sesiones; botón 🗑 Borrar en key-status
- **Modelo guardado**: en `localStorage` clave `cs_gemini_model` — validar contra lista VALID_IDS al cargar
- **Columnas Excel**: FECHA, N°BOLETA / FACTURA, NUMERO, RUC, PROVEEDOR, DESCRIPCION (manual, obligatoria), VALOR
- **Tipos de comprobante**: `FT`=Factura, `BO`=Boleta, `TK`=Ticket, `NC`=Nota de Crédito, `OT`=Otro
- **Gemini output**: `responseMimeType:'application/json'` + `responseSchema` con enum de tipos — fuerza JSON válido siempre
- **Prompt**: describe cada campo con ejemplos reales (NO template JSON con valores placeholder)
- **Panel Gestión de accesos**: disponible para ADMIN/SUPER_ADMIN — idéntico al de otras apps
- **Footer**: body `display:flex flex-direction:column` + wrapper `flex:1` siempre visible — footer nunca salta al header durante carga
- **← Inicio**: usa clase `.back-link` (pill semi-transparente) igual que mantenimiento/asistencia
- **Persistencia (2026-07-08)**: cada fila se guarda en Firestore **apenas Gemini responde** (colección `comprobantes`; la foto va aparte en `comprobantes_fotos`, doc id = id del comprobante — mismo patrón que `insumos_catalogo_fotos`); editar un campo en la tabla actualiza el doc al salir del campo (`onblur`, no por tecla); el ✕ de una fila borra el doc + su foto de Firestore (corregir un escaneo mal leído es operación normal, no admin — `firestore.rules`: `canWrite('comprobantes')`, no solo super). `fechaISO` (derivada de la `fecha` DD/MM/YYYY) es la que se usa para filtrar por rango, porque un string DD/MM/YYYY no ordena igual que la fecha real.
- **Dos tabs**: 🧾 **Escanear** (el flujo de siempre: subir/analizar/tabla de la sesión, con "＋ Agregar fila" y "🧹 Limpiar tabla" — este último solo limpia la vista, NO borra Firestore) y 🕘 **Historial** (rango de fechas Desde/Hasta sobre `fechaISO`, default 1º del mes actual→hoy; checkboxes + "seleccionar todo"; ahí viven los exports).
- **Columna Imagen** en ambas tablas: miniatura + lightbox (mismo patrón que `openInstFotoLightbox` de `insumos.html`).
- **Exports (solo en Historial)**: Excel-texto, Excel+fotos (Excel + un PDF aparte solo de fotos, 1 por página), PDF-texto (tabla dibujada en canvas→jsPDF, mismo patrón que el reporte de material de `insumos.html`) y PDF+fotos (mismo PDF de la tabla + páginas de fotos al final). Sin selección marcada, exporta todo el rango visible. Requirió agregar `jspdf.umd.min.js` (antes solo tenía `pdf.js` para *leer* PDFs, no para generarlos).
- **Estado en develop**: activa | **Estado en producción**: activa

## Proveedores (`proveedores.html`)

Directorio CRUD de proveedores. Construida sobre el scaffold de `comprobantes.html` (header/auth Google contra `usuarios`, panel "Gestión de accesos", footer, toast) — **sin** nada de Gemini/scanner/pdf.js.
- **Colección**: `proveedores` (ver tabla de colecciones). Doc id auto-generado.
- **Roles**: ADMIN/SUPER_ADMIN editan (botón "＋ Nuevo proveedor", lápiz ✎, eliminar); SUPERVISOR solo lectura (sin botón nuevo; el ojo 👁 abre el modal en modo readonly — inputs `disabled`, sin botón Guardar/Eliminar). Gate central: `isProvAdmin()`.
- **UI**: toolbar (búsqueda en vivo + Exportar Excel + Nuevo proveedor) + tabla (estado·RUC·razón social·nombre comercial·rubro·teléfono·contacto·cond. pago·**notas**·acción). Doble clic en fila abre el detalle. Modal de alta/edición con todos los campos (`PROV_FIELDS`); `notas` es un `<textarea>` y en la tabla se muestra truncado con `title` completo.
- **Notas**: texto libre para observaciones internas (horarios de atención, vendedor asignado, descuentos acordados, plazos de entrega, incidencias, web/catálogo, etc.).
- **Búsqueda** (`provFilter`): filtra por ruc, razón social, nombre comercial, rubro, contacto, teléfono, email, notas.
- **Validación**: RUC obligatorio y `^\d{8,11}$` (no valida dígito verificador todavía); razón social obligatoria (se guarda en MAYÚSCULAS); RUC duplicado bloqueado al crear.
- **Excel** (`exportProveedores`, SheetJS): RUC, RAZÓN SOCIAL, NOMBRE COMERCIAL, RUBRO, TELÉFONO, EMAIL, CONTACTO, DIRECCIÓN, CONDICIONES DE PAGO, BANCO, CUENTA/CCI, ACTIVO.
- **Backup**: incluida en export/import de `configuracion.html` (`proveedores.csv`).
- **Estado en develop**: activa | **Estado en producción**: activa (merge a main 2026-06-10).

### Historial de compras (2026-07-03, provisional)

La tabla principal reemplazó la columna **Notas** por **Acciones** (2 botones por fila: 👁 Vista rápida, 📋 Detalles — el 🗑 Eliminar se sacó de la fila; sigue disponible en el modal de edición y en el panel Detalles, ambos gateados a `MA.can('borrar')`). Doble clic en una fila también abre **Detalles**.
- **Desacoplado a propósito**: toda la lógica de compras vive en `compras.js` (`window.COMPRAS`), un módulo sin UI que recibe `db` como parámetro (no lee globals de `proveedores.html`), igual que `auth-guard.js`. La idea es poder reutilizarlo tal cual si en el futuro existe un módulo Compras independiente — **por evaluar, no decidido**. `proveedores.html` es hoy la única UI que lo consume.
- **Colección `compras`** (top-level, NO anidada en `proveedores`: el historial no es un campo del proveedor). Ver esquema en la tabla de colecciones.
- **👁 Vista rápida**: popover flotante (`#qv-pop`, `openQuickView`) con 4 indicadores: productos diferentes, compras realizadas, última compra, monto total comprado.
- **📋 Detalles** (`modal-prov-detalle`, `openProvDetalle`): información general de solo lectura (reemplaza la vista de "ver" que antes vivía en el modal de edición — `openEditProv` ahora solo se abre para quien puede editar, vía el botón **✎ Editar** de este panel), los mismos 4 indicadores como stat tiles, tabla de **productos más comprados** (top 5 por frecuencia, `COMPRAS.topProductos`; columnas producto/servicio, último precio, **precio mínimo** y última compra), botón **🕘 Ver historial completo** y botón **➕ Registrar compra** (estos dos últimos y ✎ Editar solo si `isProvAdmin()`).
- **🕘 Historial completo** (`modal-compras-historial`, `openHistorial`): lista todas las compras del proveedor, cada una expandible (acordeón) mostrando sus ítems.
- **➕ Registrar compra** (`modal-registrar-compra`): proveedor precargado; ítems dinámicos (＋/🗑 por fila) con **Tipo** (Artículo del catálogo — buscador contra `insumos_catalogo` vía `COMPRAS.catalogo()`, obliga a seleccionar una coincidencia real — o Servicio — descripción libre), cantidad, precio unitario y subtotal calculado; fecha y N° de comprobante (opcional). Al guardar llama `COMPRAS.crear()`.
- **Relación con Inventario (preparación, no activa)**: los ítems tipo ARTICULO guardan `catalogoId` (referencia a `insumos_catalogo`); los SERVICIO siempre lo llevan `null`. No se modifica `insumos.html` ni se crean instancias/movimientos desde una compra — queda solo la referencia para una futura integración.
- **Eliminar un proveedor borra en cascada sus compras** (`COMPRAS.eliminarPorProveedor`, troceado en bloques de 450) — evita historial huérfano en Firestore; el confirm avisa cuántas compras se van a borrar junto con el proveedor.
- **Fuera de alcance de esta primera versión**: no hay edición/eliminación de compras individuales ya registradas (solo alta + consulta, y el borrado en cascada al eliminar el proveedor); no hay validación de dígito verificador de RUC; un proveedor sigue teniendo un solo campo `contacto` libre (no lista de contactos). **Conocido (no arreglado):** restaurar un backup anterior a esta función en modo "Reemplazar todo" no limpia `compras` si el ZIP no trae `compras.csv` — comportamiento preexistente del sistema de backup para cualquier colección nueva, no exclusivo de `compras`.
- **Backup**: colección `compras` incluida en export/import de `configuracion.html` (`compras.csv`, doc completo en JSON por fila — mismo criterio que `insumos_movimientos`, por el array `items[]` de esquema variable).
- **Estado en develop**: activa (código + `firestore.rules` desplegado) | **Estado en producción**: no (pendiente de PR + merge a main).

## Insumos (`insumos.html`)

Gestión de inventario de herramientas/insumos. **Estado**: activa en develop y producción (activada 2026-06-06).
Modelo de 3 niveles:
- **Catálogo** (`insumos_catalogo`) — el *tipo* de ítem. Código único obligatorio. id = código.
- **Instancia** (`insumos_instancias`) — cada *unidad física* del tipo, con su propio id/código, sede, estado y opcional `paqueteId`. Estados: `DISPONIBLE`, `EN_USO`, `MANTENIMIENTO`, `DETERIORADO`, `BAJA`.
- **Foto de referencia del catálogo + herencia (2026-07-04)**: cada ítem de catálogo admite una foto de referencia opcional (`insumos_catalogo_fotos`, doc id = id del catálogo). Una instancia sin foto propia **hereda en pantalla** la del catálogo (fallback dinámico, sin copiar nada al crearse) vía `fotoDeInstancia(inst)` = `instFotos[inst.id] || catFotos[inst.itemId]`; si corriges la foto de referencia después, todas las instancias sin foto propia la reflejan al instante. Subir una foto a una instancia puntual la independiza (queda en `insumos_instancias_fotos` como siempre); quitarle su foto propia la devuelve a heredar la del catálogo, sin botón aparte. `instThumb`, el modal de instancia (`refreshInstFotoPreview`, con etiqueta "📎 Del catálogo" cuando es heredada), el lightbox y los exports de material (CSV "FOTO SÍ/NO" y el reporte PDF/PNG) pasan por ese mismo helper. La foto de referencia solo es editable con el ítem ya guardado (modal "Nuevo ítem" la oculta); se borra en cascada al eliminar el ítem de catálogo.
- **Paquete** (`insumos_paquetes`) — contenedor que agrupa instancias. Relación **bidireccional**: `paquete.instancias[]` ↔ `instancia.paqueteId`. Tipos: MOCHILA, CAJA, CAJON, **ANAQUEL**, MALETÍN, OTRO.
- Pestañas: Catálogo · Instancias · Movimientos · Por Sede · Paquetes · Por Persona (antes "Por Técnico"; ids internos `tecnicos`/`tab-tecnicos` sin cambiar).
- **Exportar material**: por persona en el tab *Por Persona* (botón "⬇ Exportar material" al seleccionar una persona → sus instancias sueltas + todas las de sus paquetes) y por paquete en el tab *Paquetes* y en las tarjetas de paquete del detalle de persona (botón "⬇ Material"/"⬇" → instancias de ese paquete). El botón abre un **selector de formato** (modal `modal-export-mat`): **PDF** (principal, recomendado), **PNG** (segunda), **Excel/CSV** (última opción), + checkbox **"Incluir foto de cada instancia"** (solo PDF/PNG). `exportMaterialPersona`/`exportMaterialPaquete` arman el contexto `_exportMat` y abren el selector; `doExportMat(fmt)` lee el checkbox (`_exportMat.conFotos`) y despacha. PDF/PNG comparten un reporte dibujado en canvas (**`_matReportCanvas` es async** — precarga las fotos base64 con `_loadImg` antes de dibujar; columnas CÓDIGO/ÍTEM/CATEGORÍA/SEDE/ESTADO[/PAQUETE], y una columna **FOTO** con miniatura recortada cuadrada cuando `conFotos`, placeholder "s/f" sin foto); el PDF usa **jsPDF** (UMD CDN, `window.jspdf.jsPDF`, addImage paginado A4); el CSV (UTF-8 BOM, columnas completas + RESPONSABLE + **FOTO SÍ/NO**) reutiliza `_descargarMaterial`. Las fotos salen de `instFotos` (colección `insumos_instancias_fotos`).
- **Etiquetas**: cada ítem/instancia genera etiqueta descargable (PNG individual o ZIP). Formato seleccionable **QR** (qrcodejs) o **código de barras Code128** (JsBarcode) vía selector `setLabelFmt()`/`labelFmt`; ambos codifican el `id`. Generadores: `generateQRCanvas`/`generateInstQRCanvas`/`generateBarcodeCanvas`, despachados por `genLabelCanvas()`.
- **Etiqueta de barras = media hoja**: `generateBarcodeCanvas` produce una etiqueta de proporción **400×150 mm** (8:3, mitad de un papel 400×300). El código de barras va **alargado** y llena la etiqueta (estirado a ~94% del ancho × ~66% del alto, márgenes mínimos; `imageSmoothingEnabled=false` para bordes nítidos) y el código en texto chiquito debajo, **sin nombre**. Se descarga individual o en ZIP; el usuario acomoda 2 por hoja al imprimir.
- **Ubicación física en almacén** = paquete tipo ANAQUEL (no hay campos `anaquel`/`sitio` en instancia; se modela como contenedor).
- **Salida / Baja en lote** (tab *Instancias*): la barra de selección múltiple (`selectedInstQRIds`) suma botones "⬆ Salida en lote" / "⚠️ Baja en lote" (gating `can('salida')===1`, se muestran/ocultan en `updateInstQRSelectionBar`). `openModalSalidaLote(tipo)` abre `modal-salida-lote` con la lista de instancias seleccionadas + responsable + motivo (obligatorio si BAJA) + **N° de guía de remisión** y **foto de guía** + **foto de entrega**, todo opcional. `saveSalidaLote()` crea **UN** movimiento `SALIDA`/`BAJA` con `instancias[]` (igual que la salida individual, que sigue existiendo) + `instanciasSnapshot[]` (copia de cada instancia borrada para poder revertir fielmente lotes mixtos en ítem/sede) + `guiaNumero`/`tieneFotos`; borra las instancias por batch (troceado a 450) y guarda las fotos en `insumos_movimientos_fotos` (doc id = id del movimiento). `renderMovimientos` muestra "📎 Guía Nº" + miniaturas clicables (lightbox vía `openMovFoto`). La reversión (`revertirMovimiento`) y la cascada (`eliminarMovsCascada`) manejan `instancias[]` + snapshot y borran la foto del movimiento. **N° de guía + foto de guía + foto de entrega (2026-07-04) también disponibles en Entrada, Salida y Transferencia individuales** (`modal-entrada`/`modal-salida`/`modal-transf`), reutilizando la misma `insumos_movimientos_fotos` y las mismas `loteFotos`/`compressFit` (prefijos `fent`/`fsal`/`ft`).
- **Transferencia en lote** (tab *Instancias*): botón "🔄 Transferir en lote" en la misma barra (gating propio `can('transferencia')===1`). `openModalTransfLote()` abre `modal-transf-lote` (checkboxes Sede/Responsable como en la individual, destino, "realizado por", observación + guía/fotos opcionales). `saveTransfLote()` crea UN movimiento `TRANSFERENCIA` con `instancias[]` + `instanciasSnapshot[]` (valores **previos** de los campos transferidos, no objeto completo) + `camposTransferidos` (`['sede','responsable']`); aplica el destino a cada instancia y la saca de su paquete si pertenece a uno. La reversión restaura sede/responsable previos por instancia (igual que la individual, **no** re-inserta en el paquete previo) y borra la foto. La infraestructura de fotos del lote es compartida (`loteFotos`, `setLoteFoto`, `refreshLoteFotoPreview` con `loteFotoPrefix` = `flote`/`ftl` según el modal activo; `compressFit`).
- **Carga masiva (Excel/`.xlsx`, SheetJS)**: botón "📊 Carga masiva" en el sidebar (gate `can('crearItem')`, ADMIN/SUPER_ADMIN). Modal `modal-carga-masiva` con 3 acciones: **descargar plantilla** (`descargarPlantillaInsumos`), **exportar base actual** (`exportarBaseInsumos`) e **importar** (`onCargaMasivaFile` → preview → `confirmarImportInsumos`). El archivo tiene 3 hojas: **Catalogo** (`CM_CAT_COLS`, **sin columna ID** — la llave es `CODIGO`), **Instancias** (`CM_INST_COLS`; la 1ª columna `ID` es interna del sistema y va **oculta** en el Excel) y **Valores validos** (categorías/unidades/tipos/estados/sedes + lista de ítems con CODIGO/NOMBRE como referencia para `ITEM_ID`). **Upsert**: catálogo por `CODIGO` (los nuevos autogeneran su docId, el usuario nunca toca el ID); instancias por su `ID` oculto (las nuevas lo dejan vacío → se autogenera con prefijo del código + correlativo, como `saveEntrada`; gracias al ID oculto, re-importar un export NO duplica). `ITEM_ID` = el CODIGO del ítem. `_cmValidar` valida fila a fila y devuelve `{nuevos, upd, err}` por colección; `_cmRenderPreview` muestra "＋nuevos · ↻actualizar · ⚠error" antes de escribir. Escritura por batch (450), `origen:'IMPORT_XLSX'`. **Plantilla guiada**: el `.xlsx` incluye una primera hoja **"Instrucciones"** (`_cmInstruccionesSheet`, generada desde `CM_GUIA_CAT`/`CM_GUIA_INST`/`CM_REGLAS`) que explica cada columna (obligatoria/opcional + valores) con ejemplos; las hojas de datos van **vacías** (solo encabezados + desplegables). Botón **"📖 Manual (PDF)"** (`descargarManualCargaMasiva`, jsPDF) genera una guía paso a paso descargable reutilizando las mismas constantes de guía. **Menús desplegables en el Excel**: el `.xlsx` trae *data validation* (dropdowns) en CATEGORIA/UNIDAD/TIPO_CANTIDAD/ESTADO (listas inline) y SEDE/ITEM_ID/RESPONSABLE (referencian una hoja oculta `_listas`). Como SheetJS Community **no escribe** validación de datos, se inyecta el XML `<dataValidations>` post-proceso: `_cmXlsxBlob` escribe el wb con `XLSX.write({type:'array'})`, lo abre con **JSZip**, ubica el worksheet de cada hoja vía `_cmSheetFile` (parsea `workbook.xml`+rels, robusto al orden) e inserta el bloque tras `</sheetData>` (queda antes de `ignoredErrors`/`pageMargins` → orden OOXML válido). Las listas cerradas bloquean valores inválidos; ITEM_ID/RESPONSABLE solo sugieren. `descargarPlantillaInsumos`/`exportarBaseInsumos` son **async** y descargan el Blob resultante. **Decisiones**: carga **silenciosa** (NO genera movimientos en el historial, igual que la carga inicial); el **nombre de instancia siempre se deriva del catálogo** (mantiene la denormalización + propaga a hijas como la Etapa 1); la importación **NO toca `paqueteId`** (merge preserva la pertenencia; los paquetes se gestionan en su pestaña). SheetJS vía CDN (`xlsx.full.min.js 0.18.5`). No requiere cambios de backup (usa colecciones ya respaldadas; `ORIGEN` ya es columna del CSV).

### Carga inicial de inventario (2026-06-06)

- Origen: Excel "CONTROL DE INVENTARIO DE HERRAMIENTAS POR TECNICO" → Hoja2 (CONTROL INVENTARIO).
- "ALMACÉN CENTRAL" del Excel = sede **OFICINA** (Chinchón Oficina, `TIE013`).
- Importadas 46 tipos de catálogo + 52 instancias + 1 paquete-anaquel (`ANAQUEL 02`). El plano físico (PLANO 0X) NO es contenedor; quedó reflejado en `notas`. **El campo `plano` fue eliminado de Firestore y de la app el 2026-06-18** (no se mostraba en ninguna pantalla; ver changelog).
- Mapeo estado: BUENO→DISPONIBLE, MALO/INCOMPLETO→DETERIORADO, vacío→DISPONIBLE. Docs marcados con `origen:'IMPORT_HOJA2'`.
- Script de importación: `~/Documents/migrar_db/import_hoja2.js` (firebase-admin + serviceAccount).
- Las otras hojas del Excel (HERR. ROT., CONTROL EQUIPOS, HERR FIJAS por técnico) **NO se importan** — fuera de alcance. La carga del Excel queda completa con el almacén central (Hoja2).
- **Backup**: las 4 colecciones `insumos_*` se exportan/importan en `configuracion.html` (catálogo/instancias en columnas; paquetes con `instancias[]` unidas por `|`; movimientos como doc JSON por su esquema variable). El `parseCSV` se reescribió como parser correcto (maneja `""` y saltos de línea citados) para soportar las celdas JSON.
- **CSV Phomemo**: `exportInstCSVPhomemo()` exporta un CSV (`CODIGO,NOMBRE`, con BOM UTF-8) de las instancias seleccionadas (o todas) para impresión por lotes en impresoras térmicas Phomemo (etiquetas 40×30 mm) vía Print Master/Labelife, donde el barcode lo genera la app desde la columna `CODIGO`. Botón "📄 CSV (Phomemo)" en la barra de selección de Instancias.
- ~~Opcional pendiente: recategorizar los 4 ítems sin categoría (manómetros) que el Excel dejó en blanco.~~ Hecho 2026-06-08: `GEN-01` "MANOMETRO" (4 instancias) → categoría **MEDICION**. Script `~/Documents/migrar_db/recat_manometros.js`.

## Observaciones (`observaciones.html`)

"Manta de Observaciones" — sábana de observaciones de mantenimiento sobre el inventario real (`inventario`, 557 equipos · 12 sedes · 14 tipos). **MULTI-CLIENTE** (proyectado a crecimiento: hoy RIPLEY, el próximo año TOTTUS, etc.): selector Cliente → Sede → Tipo → Equipo (con un solo cliente, el campo Cliente se autoselecciona/oculta). Reemplaza el Excel manual `MANTA GENERAL`. Construida sobre el scaffold de `proveedores.html` (auth Google/`usuarios`, panel de accesos, footer/toast, responsive). **Estado**: activa en develop y **producción** (merge a main 2026-06-20). **Bot WhatsApp (Fases 1-5)**: EN VIVO en el número real (+51 972 416 669), Gemini paid tier (`gemini-2.5-flash`). Backend en **Vercel Functions**, no Firebase, para no requerir Blaze.
- **Modelo = log**: cada observación es un documento de `manta_observaciones` (un equipo puede tener varias). El default "Sin observaciones." es relleno de exportación para equipos sin hallazgos (NO se guarda como dato).
- **Maestro de equipos = `inventario`** (557 equipos · 12 sedes · 14 tipos — la app inventario_multiaire.html), NO `manta_equipos` (deprecado, era solo 56 Roof Tops Ripley). Alimenta los **desplegables dependientes sede→tipo→equipo** (`fillSedeSelect`/`fillTipoSelect`/`fillEquipoSelect`/`onObsSedeChange`/`onObsTipoChange`; el `<option>` de equipo lleva el `eqId` como value) y el export. Al guardar, la observación referencia el `eqId` + denormaliza `sede`/`equipo`(nombre)/`tipo` + `tienda`=`cliente+sede`.
- **Roles**: `isObsAdmin()` (ADMIN/SUPER_ADMIN editan; SUPERVISOR solo lectura, modal readonly).
- **Toolbar**: búsqueda viva (`obsFilter`) + filtros tienda/estado/fecha (`obs-f-*`) + Exportar **Excel** (`exportObsExcel`, sábana completa con relleno) + **PDF** (`exportObsPDF`, jsPDF agrupado por tienda/equipo) + "Nueva observación". Tabla: estado(dot) · tienda · equipo · observación · estado(badge) · fecha · foto(thumb→lightbox) · origen · acción. Doble clic = detalle.
- **Fotos**: `manta_observaciones_fotos` (base64 aparte). Subida con `setObsFoto`/`obsCompress` (proporción, 1100px/0.7), preview + lightbox; estado del modal en `_obsFotoVal`/`_obsFotoDirty`.
- **Card** en `index.html` (entre Proveedores y Configuración). `observaciones` añadida a `ALL_APPS` de `proveedores.html` y `comprobantes.html` (los `ALL_APPS` del resto de apps están desactualizados, estado preexistente). Backup en `configuracion.html` (las 4 colecciones `manta_*`, incluida `manta_guia`).
- **Editor de la guía del bot** (`manta_guia`): menú de usuario → **🤖 Guía del bot** (solo ADMIN/SUPER_ADMIN). Modal lista de temas + modal alta/edición (título, palabras clave, checklist una línea por punto, orden, activo). Escribe en `manta_guia` (doc id `MGUIA-<slug título>` para nuevos; conserva id/`tipo` al editar). `guiaList`, `openGuiaPanel`/`renderGuiaList`/`openGuiaEdit`/`saveGuia`/`deleteGuia`.
- **Nota de esquema**: se usa `equipo` (etiqueta del maestro) en vez de `equipoId`/`equipoCodigo` del plan original, porque los equipos son etiquetas dentro de una tienda. Nombre de tienda = "RIPLEY <SEDE>".

### Bot de WhatsApp (Parte B) — backend serverless en `api/`

Alimenta `manta_observaciones` desde WhatsApp. **No** es Firebase Functions: son **Vercel Functions** en el mismo repo (`api/whatsapp.js` + módulos en `api/_lib/`, ESM, `package.json` con `type:module`). El prefijo `_lib` evita que Vercel los trate como endpoints. Secretos solo en env vars de Vercel (ver `api/README.md`), NUNCA en el front.
- **Fase 1** — webhook GET (verificación Meta) + POST (firma `X-Hub-Signature-256`, body crudo, `timingSafeEqual`).
- **Fase 2** — identidad por `maestros_personal.telefono` (últimos 9 dígitos) + idempotencia (`wa_mensajes`).
- **Fase 3** — `gemini.js` estructura el mensaje en `{tienda,equipo,observacion,estado}` (`gemini-2.5-flash` + `responseSchema`); `manta.js` empareja tienda/equipo contra `manta_equipos`.
- **Fase 4** — **motor conversacional** (`conversacion.js`): máquina de estados sobre `wa_sesiones` (RECOLECTANDO→CONFIRMANDO, TTL 30 min). Repregunta lo mínimo (tienda/equipo no resueltos, o **un** detalle sugerido por la guía `manta_guia` vía `guia.js`); siempre permite "guardar así"; **confirma antes de escribir** y el técnico fija/corrige el estado; al confirmar, `escritura.js` crea la observación en `manta_observaciones` (origen WHATSAPP). `analizar`/`guardar` se inyectan en `manejarMensaje` → testeable sin Meta ni Gemini. Probado contra Firestore real (`migrar_db/test_fase4.mjs`).
- **Fase 5** — **foto desde WhatsApp** (`media.js` descarga vía Graph API; `fotos.js` guarda la foto pendiente en `wa_sesiones_fotos` hasta el "SÍ"; al confirmar, `escritura.js` la escribe en `manta_observaciones_fotos` como dataURL + `tieneFoto:true`, igual que la app) + **aviso a supervisores** (`avisos.js`: destinatarios = `maestros_personal` con `recibeAvisos` + teléfono; `enviarPlantilla` para plantilla "utility" de Meta vía `WHATSAPP_TEMPLATE_AVISO`, o texto libre si no hay plantilla; no avisa a quien reportó; el aviso no rompe el flujo si falla). `guardar` del handler = escribir + notificar. Probado contra Firestore real (`migrar_db/test_fase5.mjs`, 17/17). **Falta para producción:** deploy con env vars + setup Meta (número + plantilla aprobada) + prueba end-to-end.

## Personal (`personal.html`)

**Expediente del Colaborador 360°** — módulo dedicado (scaffold de `proveedores.html`) que reemplaza al editor de personal plano de `configuracion.html`. Escribe sobre la **misma colección `maestros_personal`** (no crea colección nueva en Fase 1). **Estado**: activa en develop, **pendiente de merge a main**. Diseño completo y decisiones en memoria del proyecto (`project_expediente_personal`).
- **Modelo (Fase 1)**: el doc de `maestros_personal` se amplía con — Identidad (`nombre` MAYÚSCULAS [canónico, lo usan asistencia/itinerario/insumos/bot], `tipoDoc`, `numDoc`, `fechaNacimiento`, `genero`, `nacionalidad`, `estadoCivil`, `foto` base64 320×320), Contacto (**`telefonos[]`** `{pais,prefijo,numero,e164,tipo,principal}` multi-país con catálogo `PAISES` —Perú +51 default, Chile +56—; **`correos[]`** `{tipo,email,principal}`; `direccion`; `contactoEmergencia`), Laboral (`cargo`, `area`, `estadoLaboral`, `fechaIngreso/Cese`, `tipoContrato`, `sedeBase`, **`jefeId`** jerarquía, `recibeAvisos`), Operativo (`rolOperativo`, **`competencias[]`**, `licenciaConducir{tiene,categoria,vence}`, `vehiculo`), `notas`, auditoría.
- **Retrocompatibilidad CRÍTICA con el bot**: al guardar se mantiene el campo legacy **`telefono`** = el `e164` del teléfono marcado `whatsapp`/principal → `api/_lib/identidad.js` (que identifica por "últimos 9 dígitos") sigue funcionando sin cambios. Migración de lectura: si el doc no tiene `telefonos[]`, se deriva del `telefono` plano viejo (PE/whatsapp/principal).
- **Escritura `{merge:true}`**: no pisa campos de otras vistas/fases. ✅ **Reconciliado con `configuracion.html`**: `saveMaestros` ya **no** hace delete-all+recrear (borra solo los colaboradores eliminados de la lista y hace `set {merge:true}` → preserva el expediente al guardar desde ahí); y el backup de `maestros_personal` gana una columna **`JSON`** con el documento completo (export **e** import) → restauración fiel de todos los campos del expediente. Las columnas legibles (ID/NOMBRE/CARGO/TELEFONO/ACTIVO/FOTO/RECIBE_AVISOS) se conservan; los backups viejos sin `JSON` importan los 8 campos como antes.
- **Roles**: `isPersAdmin()` = `MA.can('editar','personal')` (ADMIN/SUPER editan; SUPERVISOR con `personal` en `apps[]`; TECNICO solo lectura, modal readonly). Borrar = solo SUPER_ADMIN. `personal` agregado a `ALL_APPS` de los 8 paneles de accesos. Sueldo/datos económicos NO incluidos en Fase 1 (irán en `personal_confidencial`, solo ADMIN — Fase 2).
- **UI**: toolbar (búsqueda viva + Exportar Excel + Nuevo) + tabla (estado·avatar·nombre·documento·cargo·área·WhatsApp·correo) + modal-expediente con fieldsets Identidad/Contacto/Laboral/Operativo, repeaters de teléfonos/correos, chips de competencias, foto. Card 👥 en `index.html` antes de Configuración.
- **Pendiente (fases siguientes del diseño)**: F2 `personal_confidencial` + `firestore.rules`; F3 timeline `personal_eventos`; F4 legajo `personal_documentos` (Drive vía rclone) + `personal_certificaciones` + alertas de vencimiento; F5 catálogos `cat_*` editables + `identidad.js` a E.164 + enganche con el bot de asistencia geolocalizada (`project_asistencia_bot`).

## index.html — lógica por entorno

- **Login obligatorio (2026-07-02)**: el panel de apps exige login ANTES de mostrar las tarjetas — mismo scaffold de auth que los módulos (overlay + `signInWithPopup` + verificación contra `usuarios` + `MA.setUser`). Como la sesión de Firebase persiste en el dominio, un solo login sirve para el índice y todos los módulos. El header gana user-pill (avatar + menú con rol y Cerrar sesión).
- **Tarjetas por rol**: cada card lleva `data-app`; `applyCardAccess()` oculta las que el usuario no puede abrir (`MA.canEnter(app)`; Configuración solo `SUPER_ADMIN`, igual que su gate interno). El `card-meta` muestra el slug limpio (`inventario`), ya no el nombre de archivo `.html`.
- **Máscara de URL (auth-guard.js, decisión de UX 2026-07-02)**: en todas las páginas la barra de direcciones muestra siempre solo el dominio (`history.replaceState` a `/`). Cosmético, NO seguridad. Consecuencias asumidas: F5, Adelante, duplicar pestaña y restaurar sesión dentro de un módulo vuelven al índice; los deep-links SÍ abren (la máscara reescribe después de cargar), solo no se pueden copiar de la barra. Solo aplica cuando la app se sirve en la raíz del dominio (en subrutas tipo GitHub Pages `/repo/` se desactiva sola — `replaceState('/')` rompería los href relativos). No aplica en localhost.
- **Producción**: todas las cards activas (Insumos activado 2026-06-06; el bloque `if(!isDev)` itera un array vacío).
- **Develop / Localhost**: todas las cards activas
- **Branding (2026-07-03, iterado con el usuario)**: header solo con el título **"Panel de Gestión" centrado** (negrita, blanco, 19px; `.logo` absoluto al 50%); el **logo oficial** (`logo-multiaire.png`, mismo de la web pública) va **arriba del panel de apps** (`.brand`, 72px desktop / 56px móvil, donde estaba el hero) y encabezando la tarjeta de login. Se **eliminaron** el hero de bienvenida y la tarjeta "Información del sistema" (incluido el **link al repo de GitHub** — no exponerlo a los usuarios). En móvil se oculta el badge "Sistema activo" para que no choque con el título centrado.
- Versión y entorno se muestran dinámicamente según hostname, **en el footer** (`#footer-ver`):
  - Producción → `v3.3.0`
  - Develop → `v3.3.0-dev · Develop`
  - Localhost → `v3.3.0-dev · Local`

## Asistencia (`asistencia_multiaire.html`)

### Pestañas

1. **Hoy** — registro del día, entrada/salida por colaborador
2. **Historial** — registros por rango de fechas
3. **Vista E/S** — pivot por colaborador mostrando entrada/salida
4. **Resumen HE** — horas extra por período
5. **Feriados** — gestión de feriados
6. **Ausencias** — reporte de días sin registro, agrupado por colaborador o fecha

### Horas extra — lógica

```js
function calcHorasExtra(entrada, salida, fecha) {
  const total = salida - entrada;
  const dow = new Date(fecha + 'T12:00:00').getDay();
  const base = dow === 0 || isFeriado(fecha) ? 0 : dow === 6 ? baseSabado(fecha) : 9.5;
  return Math.round((total - base) * 100) / 100;
}
// Domingo/feriado: base=0 (todo cuenta como HE)
// Sábado: base=4 desde 2026-09-19 (09:00–13:00; ingreso 08:30–09:00 no suma H.E., antes de 08:30 cuenta desde la hora real); antes base=4.5
// Lunes-Viernes: base=9.5
```

### Horarios decimales

- `8.5` = 08:30, `18.0` = 18:00, `19.5` = 19:30
- Redondeo a media hora: `round(h * 2) / 2`

### Exportaciones

- **Excel** — pivot table con inline CSS (HTML→XLS via Blob), naranja en domingos/feriados
- **PDF** — mismo formato que Excel, ancho dinámico `Math.max(297, ncols*12+24)mm`
- Ambos exportan: Nombre, Cargo, y por cada día: E/S/HE

### Import WhatsApp (wsp_import/)

Script Python `importar_asistencia.py`:
- Lee `_chat.txt` del ZIP exportado desde celular (formato: `[D/MM/YY, HH:MM:SS] sender: <adjunto: NNNNN-PHOTO-YYYY-MM-DD-HH-MM-SS.jpg>`)
- Extrae timestamp del nombre del archivo (más confiable que el mensaje)
- entrada = min foto antes de 12:00, salida = max foto desde 12:00, redondeado a ½h
- Regex con `\d{1,2}` para día (el formato usa 1 dígito para días 1-9)
- Requiere `serviceAccount.json` (busca en wsp_import/, ~/Documents/migrar_db/, ~/Downloads/)
- Mapeo sender → colabId hardcodeado en `SENDER_ID_MAP`
- Horarios fijos para Leslie, Andres, Jose Marchena (no usan WhatsApp para marcar)

### Importación realizada (2026-05-16)

- Período: 2026-03-25 → 2026-05-14
- 192 registros importados desde WhatsApp (25 abr en adelante)
- Jefferson: estado DM todos los días laborales (descanso médico)
- Andres/Leslie: horario fijo 08:30–18:00
- Jose Marchena: horario fijo 11:00–18:30, heManual=true, horasExtra=0

### Ids de colaboradores (mayo de 2026)

| ID | Nombre | Cargo |
|---|---|---|
| PER001 | RAFAEL SANTOS | TECNICO |
| PER002 | ORLANDO MERA | TECNICO |
| PER003 | ENRIQUE YARANGA | TECNICO |
| PER004 | LUIS AMPUERO | AYUDANTE |
| PER005 | MATTIW CABRERA | AYUDANTE |
| PER006 | SEGUNDO INUMA | AYUDANTE |
| PER007 | LUIS CHAVEZ | AYUDANTE |
| PER008 | PETER PIZARRO | AYUDANTE |
| PER009 | HERNAN ZAVALETA | PDR |
| PER010 | JESUS MARTINEZ | PDR |
| PER011 | JOSE VIVAR | PDR |
| PER017563 | JEFFERSON | AYUDANTE |
| PER781233 | JOSE MARCHENA | ASISTENTE |
| PER885474 | ANDRES SAN MARTIN | ADMINISTRADOR |
| PER921832 | LESLIE ZAPATA | ASISTENTE ADMINISTRATIVO |

La lista vigente está en Personal (`maestros_personal`).
