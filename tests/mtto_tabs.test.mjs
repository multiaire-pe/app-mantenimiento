// Mantenimiento: los tabs Global/Historial/Programación no dependen de la sede del panel izquierdo
// y Parámetros es solo por sede + período. Uso: node tests/mtto_tabs.test.mjs
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../mantenimiento_multiaire.html', import.meta.url), 'utf8');

let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log('✗', n); } };

const nav = html.slice(html.indexOf('<div class="tab-nav" id="tabNav"'), html.indexOf('<div class="tab-view" id="tab-checklist">'));
t('la barra de tabs existe y NO arranca oculta', !!nav && !/id="tabNav"[^>]*display:none/.test(nav));
const orden = [...nav.matchAll(/switchTab\('(\w+)'\)/g)].map((m) => m[1]);
t('siete tabs: cuatro por sede y tres de todas las sedes (Desempeño se va a un módulo propio)', orden.join() === 'checklist,pendientes,dashboard,parametros,global,historial,programacion', orden.join());
const panel = html.slice(html.indexOf('<div class="sidebar" id="sidebar">'), html.indexOf('<div class="main">'));
t('el interruptor "Por sede | Global" vive en el panel izquierdo, no en la barra de tabs', /setModo\('sede'\)/.test(panel) && /setModo\('global'\)/.test(panel) && !/setModo/.test(nav));
t('el interruptor dice "Global" (no "Todas las sedes")', /id="modoGlobal"[^>]*>Global<\/button>/.test(panel));
const ids = ['>Filtros<', 'modoSede', 'selSede', 'selPeriodo', 'selTipoChk', 'statusBar', '>Ajustes<', 'wspPeriodoGroup', 'btnSelEq', 'openActsEditor'].map((k) => panel.indexOf(k));
t('orden del panel: «Filtros» (interruptor, sede, período, tipo, progreso), luego «Ajustes» (Telegram) y abajo seleccionar equipos y ajustar actividades', ids.every((n) => n > 0) && ids.every((n, i) => !i || n > ids[i - 1]), ids.join());
t('en "Todas las sedes" se OCULTA lo de la sede (queda interruptor + período)', /\.sb-vista-global \.sb-solo-sede\{display:none!important\}/.test(html) && !/id="selPeriodo"[^>]*sb-solo-sede/.test(panel) && /<div class="sb-label">Período<\/div>\s*<div class="periodo-grid">/.test(panel));
t('arranca en el modo de todas las sedes (aún no hay sede)', /id="grpSede" style="display:none"/.test(nav) && /id="modoGlobal" onclick|class="modo-btn active" id="modoGlobal"/.test(panel));
t('el tab Global se llama Resumen (no repite el nombre del grupo)', />Resumen<\/button>/.test(nav) && !/>Global</.test(nav));
t('solo se ve el grupo de tabs del modo activo', /getElementById\('grpSede'\)\.style\.display = global \? 'none' : 'flex'/.test(html) && /getElementById\('grpGlobal'\)\.style\.display = global \? 'flex' : 'none'/.test(html));
t('al volver a "Por sede" se retoma el último tab usado', /switchTab\(_ultimoTabSede\)/.test(html) && /_ultimoTabSede = tab;/.test(html));
t('la vista inicial es Global (aún no hay sede)', /<div class="tab-view active" id="tab-global">/.test(html) && /<div class="tab-view" id="tab-checklist">/.test(html));

t('los tabs globales están declarados', /const TABS_GLOBALES = \['global','historial','programacion'\];/.test(html));
t('renderMain y showEmpty ya no esconden/muestran la barra de tabs', !/getElementById\('tabNav'\)\.style/.test(html));
t('la barra de sede solo se ve con sede y fuera de un tab global', /tb\.style\.display = \(currentSede && !global\) \? 'flex' : 'none'/.test(html));
t('el panel cambia de modo según el tab activo', /sb\.classList\.toggle\('sb-vista-global', global\)/.test(html));
t('el período NO se atenúa (Global lo usa)', !/id="selPeriodo"[^>]*sb-solo-sede/.test(html) && /<div class="sb-label">Período<\/div>/.test(html));
t('elegir una sede desde un tab global lleva al checklist', /if\(TABS_GLOBALES\.includes\(tabActivo\(\)\)\) switchTab\('checklist'\);/.test(html));
t('Global usa el período del panel aunque no haya sede', /const perG = document\.getElementById\('selPeriodo'\)\.value, anioG = document\.getElementById\('selAnio'\)\.value;/.test(html));
t('las tarjetas de Global abren esa sede (pasando su cliente)', /onclick="irASede\(this\.dataset\.sede,this\.dataset\.cli\)"/.test(html) && /function irASede\(sede, cliente\)/.test(html));
t('irASede cambia primero al cliente de la tarjeta', /selCli\.value = cliente; onClienteChange\(\);/.test(html));
t('Global: doble filtro Cliente → Sede', /id="glbCliente"/.test(html) && /id="glbSede"/.test(html) && /function glbFiltrar\(cambioCliente\)/.test(html));
t('Global: la tarjeta muestra el cliente aparte, no la clave «SEDE (CLIENTE)»', /const pc = _parseClaveSede\(sede\);/.test(html) && /<div class="glb-cli">/.test(html) && /<span class="glb-sede">'\+_actEsc\(t\.sede\)/.test(html));

t('Parámetros: sin selectores propios de sede/período/año', !/id="par-sede"|id="par-periodo"|id="par-anio"|id="par-tipo"/.test(html));
t('Parámetros: filtra por la sede efectiva del panel', /sedeEfectiva\(r\.sede, r\.cliente\) === currentSede/.test(html));
t('Parámetros: sin sede pide elegirla', /Selecciona una sede y un período en el panel izquierdo para ver sus parámetros/.test(html));
t('Parámetros se repinta al cambiar de sede/período', /tab-parametros'\)\.classList\.contains\('active'\)\) renderParametros\(\)/.test(html) && /function refrescarTabSede\(\)/.test(html));
t('Historial conserva sus filtros propios', /id="hl-sede"/.test(html));

t('cambiar el período repinta Resumen', /\/\/ Resumen usa el período del panel[^\n]*\n\s*if\(tabActivo\(\)==='global'\) renderGlobal\(\);/.test(html));
t('el orden de los tabs globales es Resumen, Historial, Programación', orden.slice(4).join() === 'global,historial,programacion');

// ── Fase 3: barra de la sede ──
const tb = html.slice(html.indexOf('<div class="toolbar" id="toolbar"'), html.indexOf('<div class="tab-nav" id="tabNav"'));
t('f3: la barra de la sede ya no tiene «Editar equipos» (duplicaba Seleccionar equipos)', !/Editar equipos/.test(tb) && !/openSelEquipos/.test(tb) && /id="btnSelEq"/.test(panel));
t('f3: Pendientes ya no es un botón suelto de la barra: es pestaña por sede', !/btnPendQuick/.test(html) && /<div class="tab-grupo" id="grpSede"[\s\S]*?switchTab\('pendientes'\)[\s\S]*?<\/div>/.test(nav));
t('f3: al volver a «Por sede» también se retoma Pendientes', /\['checklist','pendientes','dashboard','parametros'\]\.includes\(tab\)\) _ultimoTabSede = tab;/.test(html));
t('A1: la barra ya no repite el avance % (vive en el Dashboard)', !/toolbarAvance|tb-avance|pintarAvance|' % de avance'/.test(html));
t('f3: el avance de la barra es el MISMO cálculo que el Dashboard', /const globalPct = avancePeriodo\(sel\);/.test(html));
{
  const f = html.match(/function avancePeriodo\(sel\) \{[\s\S]*?\n\}/)?.[0];
  const av = new Function(`const PESO_TIPO = { CHILLER: 5, SPLIT: 1 }; const getPct = (e) => e.pct; ${f}; return avancePeriodo;`)();
  t('f3: avance ponderado por tipo (chiller 100 % pesa más que split 0 %)', av([{ tipo:'CHILLER', pct:100 }, { tipo:'SPLIT', pct:0 }]) === 83, av([{ tipo:'CHILLER', pct:100 }, { tipo:'SPLIT', pct:0 }]));
  t('f3: sin equipos → 0 %, tipo desconocido pesa 2', av([]) === 0 && av([{ tipo:'X', pct:50 }]) === 50);
}

// ── Fase 4: panel lateral ──
t('f4: el panel se rotula «Filtros» (antes «Configuración») y lo que no filtra va bajo «Ajustes»', /<div class="sb-section">Filtros<\/div>/.test(panel) && !/>Configuración</.test(panel) && /sb-section[^"]*">Ajustes</.test(panel));
t('f4: filtro por tipo de equipo', /id="selTipoChk" onchange="onTipoChkChange\(this\.value\)"/.test(panel) && /if\(chkTipo && eq\.tipo !== chkTipo\) return;/.test(html));
t('f4: el progreso filtra por estado (botones, con estado presionado)', ['green','yellow','red'].every((e) => new RegExp(`data-est="${e}" onclick="onEstadoChk\\('${e}'\\)"`).test(panel)) && /if\(chkEstado && sem !== chkEstado\) return;/.test(html) && /aria-pressed/.test(html));
t('f4: los filtros solo ocultan: los contadores cuentan TODO (se suman antes de filtrar)', (() => { const r = html.match(/function renderMain\(\) \{[\s\S]*?\n\}/)?.[0] || ''; return r.indexOf("else tipoRed++;") > 0 && r.indexOf("else tipoRed++;") < r.indexOf('if(chkTipo && eq.tipo !== chkTipo) return;'); })());
t('f4: tocar otra vez el mismo estado quita el filtro', /chkEstado = chkEstado === e \? '' : e;/.test(html));
t('f4: otra sede = filtros nuevos', /chkTipo = ''; chkEstado = '';   \/\/ y filtros nuevos/.test(html));
t('f4: Telegram es un menú (no una casilla de un toque) y pide confirmación', !/id="chkWspPeriodo"/.test(html) && /<details class="ma-menu sb-tg-menu" id="wspPeriodoMenu">/.test(panel) && /if\(!confirm\(msg\)\) return;\s*onToggleWspPeriodo\(a\.checked\);/.test(html));
t('f4: la acción de Telegram se descarta si cambió la sede/período', /if\(a\.clave !== _mttoKey\(\)\)\{ renderWspToggle\(\); return; \}/.test(html) && /_mttoKey\(\) !== claveVista\) return;/.test(html));
t('f4 (Codex): Telegram solo pinta la última lectura y escribir invalida las que están en vuelo', /const req = \+\+_wspReq;/.test(html) && /if\(req !== _wspReq \|\| _mttoKey\(\) !== claveVista\) return;/.test(html) && /_wspReq\+\+; _wspAccion = null;/.test(html));
t('f4: el estado lleva al Checklist; el tipo no saca de Pendientes ni Parámetros', /function onEstadoChk\(e\)\{[^}]*_alChecklist\(\);/.test(html) && /if\(t !== 'pendientes' && t !== 'parametros'\) _alChecklist\(\);/.test(html));
t('f3 (Codex): Pendientes no conserva equipos de otro período/sede', /refreshPendIfActive\(\);   \/\/ la pestaña Pendientes no puede quedarse/.test(html) && /const todos = \(currentSede && currentPeriodo && !_pendCargando\(\) && !_periodoError\) \? sedeEquipos\.filter/.test(html));
t('f4 (Codex): el filtro de tipo tiene label asociado', /<label class="sb-label" for="selTipoChk"/.test(panel));
// Desempeño (KPIs de técnicos) sale de Mantenimiento: será un módulo independiente (pedido de José, 2026-12-21).
// Los datos (mtto_ejecuciones) se quedan: los sigue escribiendo el checklist y el bot.
t('sin pestaña ni código de Desempeño', !/desempeno|Desempeño|renderDesempeno|dsp-|_dsp/.test(html));
t('mtto_ejecuciones se sigue escribiendo (base del módulo nuevo)', /collection\('mtto_ejecuciones'\)\.doc\(docTarea\(/.test(html));
// Sobriedad, ronda 2 (aprobada por José, 2026-12-21)
t('B1: pestañas y modo sin emoji', !/switchTab\('[a-z]+'\)">[^A-Za-zÁ-Úá-ú<]/.test(html) && />Por sede<\/button>/.test(html) && />Ajustar actividades por equipo<\/button>/.test(html));
t('C1: Pendientes y Parámetros usan el filtro de tipo del panel (sin filtros de tipo propios)', !/togglePendTipo|_pendFiltros\.tipos|id="par-tipo"/.test(html) && /const delTipo = todos\.filter\(e => !chkTipo \|\| e\.tipo === chkTipo\);/.test(html) && /\(!chkTipo \|\| r\.tipo === chkTipo\)/.test(html));
t('C3 + D3: exportar Pendientes y Parámetros desde el menú Exportar, no desde la pestaña', !/id="pend-acciones"/.test(html) && /data-tab="pendientes"[^>]*exportPendWhatsApp\(\)/.test(html) && /data-tab="pendientes"[^>]*exportPendPDF\(\)/.test(html) && /data-tab="parametros"[^>]*parVistaFormato\(\)/.test(html) && /data-tab="parametros"[^>]*parExportarExcel\(\)/.test(html) && !/👁 Ver formato|⬇ Excel/.test(html));
t('D1 + D2: Parámetros sin encabezado propio ni ↻, vacío sobrio', !/id="par-ctx"|Los técnicos los toman desde el bot/.test(html) && /Sin tomas de parámetros en este período\./.test(html));
t('D3: casilla general y Eliminar solo con selección', /id="par-all"/.test(html) && /MA\.isAdmin\(\) && nSel \?/.test(html) && !/☑ Todos|☐ Ninguno/.test(html));

t('Codex: al cambiar de sede/período no se exportan tomas anteriores', /_parRecs = \[\]; _parSel = new Set\(\); _menuExportarCtx\(\);   \/\/ nada de la sede\/período anterior/.test(html));
t('Codex: el menú se ve si tiene alguna opción; «Ver formato» no exige exportar', /const hay = !!currentSede && items\.some\(visible\)/.test(html) && /\(!b\.classList\.contains\('mx-exp'\) \|\| canExp\)/.test(html) && /class="mx-ctx" data-tab="parametros"[^>]*parVistaFormato/.test(html) && /class="mx-ctx mx-exp" data-tab="parametros"[^>]*parExportarExcel/.test(html));

t('Codex r2: cambiar de sede/período invalida las tomas antes de leer Firestore', /async function _loadPeriodoCore\(req\) \{\n  _parInvalidar\(\);/.test(html) && /function _parInvalidar\(\)\{\n  _parRecs = \[\]; _parSel = new Set\(\); _parReq\+\+;/.test(html));
t('Codex r2: las opciones generales del menú se calculan junto con las de la pestaña', /\['btnExport','btnPNG','btnChecklist'\]\.forEach\(id => \{ const b = document\.getElementById\(id\); if\(b\) b\.style\.display = \(canExp && haySel\)/.test(html));

t('E1–E5: tarjetas de Global sobrias (cliente solo sin grupos, barra, % neutro, texto sin emoji, plural)', /\(varios \? '' : '<div class="glb-cli">'/.test(html) && /class="glb-bar" role="progressbar"/.test(html) && /class="glb-pct"/.test(html) && !/🟢 '\+t\.g/.test(html) && /\[t\.tot\+' equipo'\+\(t\.tot===1\?'':'s'\), t\.g \?/.test(html));

// Pendientes v2 (P1–P7, aprobado por José 2026-12-21)
const pend = html.slice(html.indexOf('function renderPendientes(){'), html.indexOf('// Catálogo de abreviaturas'));
t('P1: filtro por técnico (plan para lo pendiente, ejecución para lo hecho) + «Sin asignar»', /id="pendTec"/.test(html) && /\(hecha \? ejecPorAct : planDocs\)\[eqId \+ '\|' \+ actKey\(t\)\]/.test(html) && /value="SIN"/.test(html));
t('P2: actividades en un menú desplegable con casillas (sin muro de botones)', /id="pendActsMenu"/.test(html) && /onchange="togglePendTarea\(/.test(html) && !/class="pend-chip/.test(html) && !/\.pend-chip\{/.test(html));
t('P3: buscador fijo (no se repinta al escribir) con espera', /<input type="search" class="ma-input" id="pendBuscar"/.test(html) && /_pendBusT = setTimeout\(renderPendientes, 150\)/.test(html) && !/pendBuscar/.test(pend.replace(/getElementById\('pendBuscar'\)/g,'')));
t('P4: el progreso del panel filtra Pendientes sin saltar al Checklist', /if\(t !== 'pendientes'\) _alChecklist\(\);/.test(html) && /!chkEstado \|\| getSemaforo\(eq, actividadesDe\(eq\)\.tareas\) === chkEstado/.test(html));
t('P5: vista por actividad, recordada', /id="pendVistaActividad"/.test(html) && /if\(_pendVista === 'actividad'\)/.test(pend) && /localStorage\.setItem\('ma_pend_vista'/.test(html));
t('P6: una línea por equipo', /class="pend-row"/.test(pend) && /\.pend-row\{display:grid/.test(html) && !/Falta: \$\{/.test(pend));
t('P7: marcar desde Pendientes usa el modal «¿Quién lo hizo?» y la lista se actualiza', /function pendMarcar\(eqId, tarea\)\{[\s\S]{0,300}?toggleTarea\(eqId, tarea, true, null\);/.test(html) && (html.match(/refreshPendIfActive\(\);   \/\/ lo marcado/g) || []).length === 2 && /const puede = MA\.can\('editar','mantenimiento'\)/.test(pend));
t('Codex r1: período cargando → Pendientes vacío, sin marcar ni exportar', /const todos = \(currentSede && currentPeriodo && !_pendCargando\(\) && !_periodoError\)/.test(html) && /if\(_pendCargando\(\) \|\| _periodoError \|\| !currentSede \|\| !currentPeriodo\) return;/.test(html) && (html.match(/if\(_pendCargando\(\) \|\| _periodoError\)\{ toast\(/g)||[]).length === 2);
t('Codex r1: plan, ejecuciones y fotos descartan respuestas viejas y refrescan Pendientes', /if\(req !== _planReq \|\| clave !== _mttoKey\(\)\) return;/.test(html) && /if\(req !== _fotosReq \|\| clave !== _mttoKey\(\)\) return;/.test(html) && (html.match(/refreshPendIfActive\(\);   \/\/ (el filtro de técnico|«Sin foto»)/g)||[]).length === 3);
t('Codex r2: loadPeriodo con anti-carrera, finally y espera de auxiliares', /try\{ refreshPendIfActive\(\); await _loadPeriodoCore\(req\); \}/.test(html) && !/await loadPeriodo\(\); renderMain\(\);/.test(html) && /finally\{\s*if\(req === _periodoReq\)\{ _periodoCargando = false;/.test(html) && (html.match(/if\(req !== _periodoReq\) return;/g)||[]).length >= 3 && /Promise\.allSettled\(\[[\s\S]{0,200}loadEjecuciones\(\)[\s\S]{0,40}\]\)\.then\(\(\) => \{ if\(req === _periodoReq\)\{ _auxCargando = false;/.test(html));
t('Codex r1: el técnico elegido no se reinicia solo', !/_pendTec = ''; return renderPendientes\(\)/.test(html) && /opts\.push\(\[_pendTec, _pendTecNombre/.test(html));
t('Pendientes: leyenda de colores solo si hay actividades sin foto', /const leyenda = items\.some\(it => it\.sinFoto\.length\)/.test(pend) && /Hecha, sin foto/.test(pend) && /avisoFotos \+ leyenda \+ Object\.entries\(byTipo\)/.test(pend));
t('Exports de Pendientes dicen con qué filtros salieron', /_pendFiltrosTxt\(\)\.forEach\(f => \{ msg \+=/.test(html) && /_pendFiltrosTxt\(\)\.map\(f => _actEsc\(f\)/.test(html));

// Sobriedad (pedido de José, 2026-12-21): sin textos de relleno ni contadores de estado en la interfaz
t('sobrio: sin la pista «toca para filtrar»', !/toca para filtrar/.test(html) && !/sb-hint/.test(html));
t('sobrio: la píldora de conexión no anuncia «Conectado · N equipos»; solo aparece si hay un problema', !/Conectado ·/.test(html) && /<span class="hpill" id="connPill" role="status"><\/span>/.test(html) && /\.hpill:empty\{display:none\}/.test(html) && /setPill\('err', '✗ Sin conexión'\)/.test(html));
t('sobrio: Global sin el contador «N sedes»', !/glbCnt|glb-cnt/.test(html) && !/' sedes'/.test(html));
t('sobrio: el menú de Telegram y los chips de filtro sin emoji ni contador', !/📌 (Guardan|Telegram|Los registros)/.test(html) && !/· \$\{totalVisibles\} equipo/.test(html));
t('f4: el período del calendario no se apaga a mano (sin acción)', /if\(esActual\)\{\s*txt\.textContent = 'Este es el período del calendario';/.test(html));
t('"Usar este período..." dice Telegram y el aviso es solo tooltip', /Usar este período para registros de Telegram/.test(panel) && !/wspPeriodoHint/.test(html) && /lbl\.title = /.test(html) && !/registros de WhatsApp de '/.test(html));
t('los dos botones quedan abajo (sb-actions con margin-top:auto) tras el progreso', /\.sb-actions\{[^}]*margin-top:auto/.test(html));

// ── Simulación de irASede (Council): abrir una sede desde una tarjeta de Global ──
{
  const fn = (re) => html.match(re)?.[0];
  const src = [/const SEDES_COMPARTIDAS_PENDIENTES = new Set\([^\n]+/, /function sedeEfectiva\(sede, cliente\)\{[\s\S]*?\n\}/,
    /function _parseClaveSede\(clave\)\{[\s\S]*?\n\}/, /function irASede\(sede, cliente\)\{[\s\S]*?\n\}/].map(fn);
  const sim = new Function(`
    const SEDES = { RIPLEY:['ATOCONGO','MIRAFLORES'], TOTTUS:['ANGAMOS OP','MIRAFLORES'] };
    let currentCliente = 'RIPLEY', abierta = '', tab = '';
    const opts = (vals) => vals.map(v => ({ value:v }));
    const selCliente = { value:'RIPLEY', options: opts(['RIPLEY','TOTTUS']) };
    const selSede = { value:'', options: [] };
    ${src[0]}
    ${src[1]}
    ${src[2]}
    function poblar(){ selSede.options = opts(SEDES[currentCliente].map(s => sedeEfectiva(s, currentCliente))); }
    function onClienteChange(){ currentCliente = selCliente.value; poblar(); selSede.value = ''; }
    function onSedeChange(){ abierta = currentCliente + '/' + selSede.value; }
    function switchTab(t){ tab = t; }
    const document = { getElementById: (id) => id === 'selSede' ? selSede : id === 'selCliente' ? selCliente : null };
    poblar();
    ${src[3]}
    return { irASede, ver: () => ({ abierta, tab, currentCliente }) };`)();
  sim.irASede('ATOCONGO', 'RIPLEY');
  t('simulación: Ripley abre su sede', sim.ver().abierta === 'RIPLEY/ATOCONGO' && sim.ver().tab === 'checklist', JSON.stringify(sim.ver()));
  sim.irASede('ANGAMOS OP', 'TOTTUS');
  t('simulación: con Ripley elegido, una tarjeta de Tottus cambia de cliente y abre', sim.ver().abierta === 'TOTTUS/ANGAMOS OP', JSON.stringify(sim.ver()));
  sim.irASede('MIRAFLORES (TOTTUS)', 'TOTTUS');
  t('simulación: sede compartida de Tottus (clave compuesta)', sim.ver().abierta === 'TOTTUS/MIRAFLORES (TOTTUS)', JSON.stringify(sim.ver()));
  sim.irASede('MIRAFLORES', 'RIPLEY');
  t('simulación: sede compartida de Ripley (clave plana)', sim.ver().abierta === 'RIPLEY/MIRAFLORES', JSON.stringify(sim.ver()));
  sim.irASede('MIRAFLORES', 'TOTTUS');
  t('simulación: clave plana de Tottus en sede compartida también abre', sim.ver().abierta === 'TOTTUS/MIRAFLORES (TOTTUS)', JSON.stringify(sim.ver()));
}
console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
