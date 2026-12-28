# Pruebas

```bash
ls tests/*.mjs | xargs -P 4 -I{} sh -c 'node {} >/dev/null 2>&1 || echo "falla {}"'
```

Sin salida, todo pasa. Para ver el detalle de una: `node tests/<nombre>.test.mjs`. Se corren desde la raíz del repo, sin instalar un framework.

## Cómo están hechas

Las pruebas extraen el código **real** de los `.html` y de `api/`, y lo ejecutan con datos inventados y un Firestore falso. Nunca tocan la base ni la red. Si se renombra una función, su prueba falla: hay que actualizarla, no borrarla.

## Antes de dar algo por terminado

- La suite completa pasa.
- Un cambio de comportamiento trae su prueba.
- Una pantalla se revisa en computadora y en celular (390 px), y con cada rol afectado.
- Un rediseño se compara antes y después: mismas escrituras.
- Tras mergear se comprueba que la URL ya sirve la versión nueva. El despliegue tarda cerca de minuto y medio.

**No se prueba «Reemplazar todo» del respaldo en develop:** borra los datos de producción.

## Qué cubre cada prueba

| Prueba | Cubre |
|---|---|
| `asistencia_app` | Marcaje desde la Mini App: gestos al azar, reto firmado de un solo uso, foto y ubicación válidas |
| `asistencia_concurrente` | El marcaje del bot no pisa una edición web hecha a la vez, ni al revés |
| `asistencia_editor` | El editor de asistencia trabaja sobre el registro vigente, no sobre la lista cargada al abrir la página |
| `asistencia_grupos` | Lista de colaboradores en tres grupos, y sin faltas para quien no marca asistencia |
| `documentacion` | La documentación sigue al código: colecciones, módulos y funciones están descritos, y no se publica en la web |
| `equipos_orden` | La lista de equipos que ve el técnico sale en orden NATURAL por nombre, no en el orden de los códigos del inventario |
| `fecha_lima` | La fecha de operatividad, de una observación y el día con que abre Itinerario son los de Lima, también después de las 7 p. m. |
| `criticidad_guardado` | Si falla el guardado de la criticidad, los pesos en memoria no cambian |
| `respaldo_seguro` | Un respaldo con datos ilegibles no borra ni pisa nada; borrar un comprobante avisa si falla |
| `informes_inoperativo` | Regla de "inoperativo" del informe: extrae la función REAL de informes.html y la prueba |
| `informes_seleccion` | Informes: solo los equipos SELECCIONADOS en Mantenimiento entran al documento; los demás se ven en rojo en pantalla con el motivo |
| `insumos_sedes` | Insumos: una sede compartida por varios clientes (Miraflores, Jockey Plaza) se distingue por cliente |
| `insumos_transf_sede` | Insumos · Transferencia masiva de sede: ejecuta el código REAL (saveTransfSede + helpers) con un Firestore falso |
| `inventario_cliente` | Inventario: el cliente de un equipo NO cambia al editarlo, y en una sede compartida entre clientes (Miraflores, Jockey Plaza) el cliente de un equipo nuevo se elige de forma explícita |
| `itinerario_amanecida` | Itinerario: turnos de AMANECIDA (hora fin menor que la de inicio = termina al día siguiente) |
| `itinerario_asignar` | Itinerario etapa 2: conteo por visita, aviso de tipo de trabajo y asignación en una sola ventana |
| `itinerario_version` | Itinerario: editar un BORRADOR (versión sin confirmar) se guarda en esa misma versión; solo una versión CONFIRMADA genera versión nueva al editar |
| `kpis` | KPIs de técnicos: reglas de kpis.js, y que las horas extra salgan IGUAL que en Asistencia |
| `modal_arrastre` | Una ventana (modal) NO debe cerrarse si el usuario selecciona texto adentro y suelta el mouse afuera: el navegador dispara el `click` sobre el fondo y los `onclick="if(event.target===this)cerrar()"` de todas las páginas la cerraban |
| `mtto_album` | Varias fotos seguidas = UN solo mensaje de confirmación que se corrige con el total |
| `mtto_cliente_sede` | Mantenimiento «Por sede»: el selector Cliente acota la lista de sedes |
| `mtto_fotos` | Fotos de Mantenimiento: datos en `mantenimiento_fotos` e imagen aparte en `mantenimiento_fotos_img` (mismo id) |
| `mtto_quien` | Mantenimiento · quién hizo cada actividad (fase 1): el texto de atribución bajo cada actividad hecha |
| `mtto_tabs` | Mantenimiento: los tabs Global/Historial no dependen de la sede del panel izquierdo y Parámetros es solo por sede + período |
| `panel_accesos` | Gestión de accesos: el panel está copiado en cada módulo; este test evita que una copia se quede atrás |
| `parametros` | Toma de parámetros (Mini App de Telegram): firma de initData, formatos (Split · Fan coil y UMA · Ventilación mecánica · Cortinas), validación del registro y el endpoint con dependencias falsas |
| `parametros_handler` | El endpoint REAL de la Mini App (api/parametros.js) tiene cableadas todas las dependencias que usa la lógica (api/_lib/parametros.js) |
| `parametros_visor` | Visor de parámetros en Mantenimiento: extrae el código REAL de mantenimiento_multiaire.html (formatos y parBloques) y comprueba que los registros salen en las columnas de las hojas de TOTTUS |
| `periodo_atrasado` | Puntero `mtto_periodo_activo`: vale adelantado o atrasado UN bimestre; si no, queda obsoleto |
| `personal_periodos` | Períodos de trabajo: quien se va y vuelve conserva el período anterior y no acumula faltas en medio |
| `respaldo_sin_fecha` | Respaldo: todo archivo que se exporta se lista en pantalla y se vuelve a importar |
| `telegram` | Pruebas del adaptador de Telegram |
| `titulo_pestana` | La pestaña del navegador siempre dice solo «MultiAire», sin nombrar el módulo (pedido de José, 2026-12-21) |
| `whatsapp_desactivado` | El canal de WhatsApp debe estar APAGADO salvo WHATSAPP_BOT_ACTIVO === 'true' |
