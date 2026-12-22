// Mantenimiento · quién hizo cada actividad (fase 1): el texto de atribución bajo cada actividad hecha.
// Extrae el código REAL de mantenimiento_multiaire.html. Uso: node tests/mtto_quien.test.mjs
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../mantenimiento_multiaire.html', import.meta.url), 'utf8');

let ok = 0, mal = 0;
const t = (n, c, e = '') => { if (c) ok++; else { mal++; console.log('✗', n, e); } };

const bloque = (re) => html.match(re)?.[0];
const meses = bloque(/const _MESES_CORTOS=\[[^\]]+\];|const _MESES_CORTOS = \[[^\]]+\];/);
const fecha = bloque(/function _fechaCorta\(f\)\{[\s\S]*?\n\}/);
const nombre = bloque(/function _nombrePropio\(n\)\{[^\n]+\}/);
const quien = bloque(/function quienTexto\(r\)\{[\s\S]*?\n\}/);
t('existen las funciones de atribución', !!(meses && fecha && nombre && quien));

const mod = new Function(`let ejecEstado='ok';\n${meses}\n${fecha}\n${nombre}\n${quien}\nreturn { quienTexto, _fechaCorta, _nombrePropio, set:(e)=>{ ejecEstado=e; } };`)();

t('fecha corta', mod._fechaCorta('2026-09-12') === '12 sep', mod._fechaCorta('2026-09-12'));
t('fecha vacía o inválida', mod._fechaCorta('') === '' && mod._fechaCorta(null) === '');
t('nombre propio con tildes y ñ', mod._nombrePropio('JOSÉ ÑAÑEZ') === 'José Ñañez', mod._nombrePropio('JOSÉ ÑAÑEZ'));

let q = mod.quienTexto({ tecnicos: [{ nombre: 'RAFAEL SANTOS' }], fechaEjec: '2026-09-12', origen: 'BOT', registradoPor: 'Rafael' });
t('bot con técnico', q.txt === 'Rafael Santos · 12 sep · Bot' && q.cls === '', JSON.stringify(q));
q = mod.quienTexto({ tecnicos: [{ nombre: 'PETER PIZARRO' }, { nombre: 'LUIS CHAVEZ' }], fechaEjec: '2026-09-15', origen: 'APP', registradoPor: 'jose@x.com' });
t('web con cuadrilla + quién registró en el tooltip', q.txt === 'Peter Pizarro, Luis Chavez · 15 sep · Web' && q.tip === 'Registró: jose@x.com', JSON.stringify(q));
q = mod.quienTexto({ tecnicos: [], fechaEjec: '2026-09-15', origen: 'APP' });
t('web sin técnico se marca como tal', q.txt === 'Sin técnico · 15 sep · Web' && q.cls === 'sin', JSON.stringify(q));
q = mod.quienTexto(undefined);
t('marca antigua sin ejecución', q.txt === 'Sin registro de quién la hizo' && q.cls === 'sin', JSON.stringify(q));
mod.set('error');
q = mod.quienTexto({ tecnicos: [{ nombre: 'X' }] });
t('consulta fallida NO se confunde con «sin registro»', q.txt === 'No se pudo cargar quién la hizo' && q.cls === 'err', JSON.stringify(q));
mod.set('cargando');
t('mientras carga no se muestra nada', mod.quienTexto(undefined).txt === '');

// La consulta mira las dos formas de la sede (efectiva y tal cual) y filtra por los equipos de la sede abierta
t('consulta la sede efectiva y la sede tal cual', /sede\.replace\(\/\\s\*\\\(\[\^\)\]\*\\\)\\s\*\$\/, ''\)/.test(html));
t('filtra por los equipos de la sede abierta', /mios\.has\(r\.eq_id\)/.test(html));
t('descarta respuestas de otra sede/período', /req !== _ejecReq \|\| clave !== _mttoKey\(\)/.test(html));

// Carreras (Council): un reintento abortado no deja datos; una consulta en vuelo no pisa cambios locales; errores de otra sede no se publican
t('cada intento de la transacción reinicia lo escrito', /runTransaction\(async \(tx\) => \{\s*_escrita = null;/.test(html));
t('la consulta respeta lo marcado/desmarcado mientras viajaba', /const tocadas = \(k\) => \(_ejecMutadoEn\[k\] \|\| 0\) > desde;/.test(html) && /if\(!tocadas\(k\)\) nuevo\[k\] = r;/.test(html));
t('un error de otra sede/período no se publica', /catch\(e\)\{\s*if\(req !== _ejecReq \|\| clave !== _mttoKey\(\)\) return;/.test(html));

// Simulación: la consulta sale, el usuario marca una actividad y desmarca otra, y LUEGO llega la respuesta
{
  const ld = bloque(/async function loadEjecuciones\(\)\{[\s\S]*?\n\}/);
  const mut = bloque(/function _ejecMutar\(k, doc\)\{[^\n]+\}/);
  let soltar; const espera = new Promise(r => soltar = r);
  const sim = new Function('espera', `
    let ejecPorAct = {}, ejecEstado = 'vacio', _ejecReq = 0, _ejecMutSeq = 0; const _ejecMutadoEn = {};
    const sedeEquipos = [{eq_id:'E1'},{eq_id:'E2'}]; const actKey = (t) => t; const _mttoKey = () => 'S|P|2026';
    function refreshQuien(){} let _pendRefrescos = 0; function refreshPendIfActive(){ _pendRefrescos++; }
    const docs = [{ data:()=>({eq_id:'E1',tarea:'A',origen:'BOT'}) }, { data:()=>({eq_id:'E2',tarea:'B',origen:'BOT'}) }];
    const window = { __db: { collection: () => ({ where(){ return this; }, get: () => espera.then(() => ({ docs })) }) } };
    ${mut}
    ${ld}
    return { loadEjecuciones, _ejecMutar, ver: () => ejecPorAct, refrescos: () => _pendRefrescos };`)(espera);
  const p = sim.loadEjecuciones();
  sim._ejecMutar('E1|A', { eq_id:'E1', tarea:'A', origen:'APP' });   // marcada en pantalla mientras viajaba
  sim._ejecMutar('E2|B', null);                                       // desmarcada en pantalla mientras viajaba
  soltar(); await p;
  const v = sim.ver();
  t('simulación: lo marcado en pantalla gana a la consulta vieja', v['E1|A'] && v['E1|A'].origen === 'APP', JSON.stringify(v));
  t('simulación: lo desmarcado en pantalla no resucita', !v['E2|B'], JSON.stringify(v));
  t('simulación: al llegar la respuesta se refresca Pendientes', sim.refrescos() === 1, String(sim.refrescos()));
}

// ── Fase 2: modal «¿Quién lo hizo?» ─────────────────────────────────────────
t('f2: la casilla pasa su elemento (para restaurarla al cancelar)', /toggleTarea\(\$\{_jsq\(eq\.eq_id\)\},\$\{_jsq\(t\)\},this\.checked,this\)/.test(html));
{
  const tg = bloque(/function toggleTarea\(eqId, tarea, checked, cb\) \{[\s\S]*?\n\}/);
  t('f2: tildar abre el modal y NO toca estado antes', !!tg && /if\(checked\)\{ abrirQuien\(\{ modo:'marcar', eqId, tarea, cb \}\); return; \}/.test(tg) && !/tareaStatus|logRegistro|registrarEjecucion/.test(tg));
  t('f2: destildar pide confirmación y la restaura si se arrepiente', !!tg && /if\(!confirm\(msg\)\)\{ if\(cb\) cb\.checked = true; return; \}/.test(tg));
  const cq = bloque(/async function cerrarQuien\(ok\)\{[\s\S]*?\n\}/);
  t('f2: Cancelar desmarca la casilla', !!cq && /if\(!ok\)\{ cerrar\(\); if\(q\.modo === 'marcar' && q\.cb\) q\.cb\.checked = false; return; \}/.test(cq));
  t('f2: sin personas elegidas no guarda', !!cq && /if\(!tecs\.length\)\{/.test(cq));
  t('f2: si cambió la sede/período no aplica', !!cq && /_mttoKey\(\) !== q\.clave/.test(cq));
  t('f2: la línea editable no destilda el <label>', /ev\.preventDefault\(\); ev\.stopPropagation\(\);/.test(html));
}
// Simulación de registrarEjecucion con el código REAL y un Firestore falso
{
  const ejT = bloque(/function _ejecTecnicos\(p\)\{[\s\S]*?\n\}/);
  const reg = bloque(/async function registrarEjecucion\(eqId, tareasMarcadas, done, tecsWeb\)\{[\s\S]*?\n\}\n/);
  const ubi = bloque(/async function _ubicarPlan\(plan\)\{[\s\S]*?\n\}\n/);
  t('f2: registrarEjecucion acepta tecsWeb', !!(ejT && reg && ubi));
  const mk = (planFalla, plan, ejecExiste, borrarFalla) => new Function('planFalla', 'plan', 'ejecExiste', 'borrarFalla', `
    const escritos = [], borrados = [];
    const _mttoKey = () => 'ANGAMOS|NOV-DIC|2026';
    const sedeEquipos = [{ eq_id:'E1', nombre:'Split 1', tipo:'SPLIT', area:'Caja' }];
    const actividadesDe = () => ({ tareas:['Lavado'], minutos:[20] });
    const firebase = { auth: () => ({ currentUser: { email:'adrian@x' } }) };
    const tareaStatus = { E1: { Lavado: true } };
    const tareaHecha = (m, t) => !!(m && m[t]);
    const actKey = (t) => t; const docTarea = (e,p,a,t) => e+'|'+p+'|'+a+'|'+t;
    const planDocs = {}; function _ejecMutar(){}
    const MA = { can: (a, app) => app !== 'itinerario' || !window.sinPermiso };
    const _idDoc = (k) => k, _safeObj = (v) => ({ ...(v || {}) });
    const avisos = [], planBadges = {}; const toast = (m) => avisos.push(m); function refreshPlanBadges(){} function refreshPendIfActive(){}
    const sedeEfectiva = (s, c) => ['MIRAFLORES'].includes(s) && c !== 'RIPLEY' ? s + ' (' + c + ')' : s;
    const ref = (col, id) => ({ col, id, get: async () => ({ exists: !!ejecExiste, data: () => ejecExiste === true ? { previo:true } : ejecExiste }), delete: async () => { if(borrarFalla) throw new Error('sin red'); borrados.push(col+'/'+id); } });
    const window = { colecciones: {}, __db: {
      collection: (col) => ({ doc: (id) => ref(col, id), where(){ return this; },
        get: async () => { if(window.colecciones[col]) return { docs: window.colecciones[col].map(x => ({ id: x.id, data: () => x })) }; if(planFalla) throw new Error('red'); return { docs: plan ? [{ id:'E1|NOV-DIC|2026|Lavado', data: () => plan }] : [] }; } }),
      runTransaction: async (fn) => fn({
        update: (r, d) => { window.chk = d.tareaStatus; },
        get: async (r) => r.col === 'mantenimiento' ? { exists: true, data: () => ({ tareaStatus: window.servidor || {} }) } : r.col === 'mtto_plan' ? { exists: !!plan, data: () => plan } : { exists: !!ejecExiste, data: () => window.otra || (ejecExiste === true ? { previo:true } : ejecExiste) },
        set: (r, d) => escritos.push(d), delete: (r) => borrados.push(r.col+'/'+r.id),
      }),
    } };
    ${ejT}
    ${ubi}
    ${reg}
    return { registrarEjecucion, escritos, borrados, avisos, window, planBadges, tareaStatus };`)(planFalla, plan, ejecExiste, borrarFalla);
  const PLAN = { tarea:'Lavado', tecnicos:[{ id:'PER002', nombre:'ORLANDO MERA' }], minutos: 30 };
  const WEB = [{ id:'PER001', nombre:'RAFAEL SANTOS' }, { id:'PER008', nombre:'PETER PIZARRO' }];

  let m = mk(false, PLAN, false);
  let r = await m.registrarEjecucion('E1', ['Lavado'], true, WEB);
  let d = m.escritos[0] || {};
  t('sim f2: lo elegido en la web gana al plan', d.tecnicos?.map(x=>x.id).join() === 'PER001,PER008' && d.modo === 'grupo' && d.tecnicosFuente === 'WEB', JSON.stringify(d));
  t('sim f2: sigue consumiendo el plan y marcándolo planificado', d.planificada === true && d.minutos === 30 && m.borrados.includes('mtto_plan/E1|NOV-DIC|2026|Lavado'), JSON.stringify(m.borrados));
  t('sim f2: devuelve un resultado por actividad', Array.isArray(r) && r.length === 1 && r[0] === true, JSON.stringify(r));

  m = mk(true, null, false);
  r = await m.registrarEjecucion('E1', ['Lavado'], true, WEB);
  t('sim f2: si la consulta del plan falla, con técnicos web IGUAL se registra', m.escritos.length === 1 && m.escritos[0].tecnicosFuente === 'WEB', JSON.stringify(m.escritos));

  m = mk(true, null, false);
  r = await m.registrarEjecucion('E1', ['Lavado'], true);
  t('sim: sin técnicos web y plan inconsultable no escribe (atribución del plan a salvo)', m.escritos.length === 0 && r[0] === false, JSON.stringify(r));

  m = mk(false, PLAN, false);
  await m.registrarEjecucion('E1', ['Lavado'], true);
  t('sim: sin modal (bot/legado) la atribución sigue saliendo del plan', m.escritos[0]?.tecnicos?.[0]?.id === 'PER002' && m.escritos[0].tecnicosFuente === 'PLAN');

  m = mk(false, null, true);
  await m.registrarEjecucion('E1', ['Lavado'], true, WEB);
  t('sim: una ejecución ya registrada no se pisa', m.escritos.length === 0);

  m = mk(false, null, true, true);
  r = await m.registrarEjecucion('E1', ['Lavado'], false);
  t('sim (Codex): un borrado fallido al destildar se reporta como fallo', r[0] === false, JSON.stringify(r));
  m = mk(false, null, true, false);
  r = await m.registrarEjecucion('E1', ['Lavado'], false);
  {
    const ORIG = { tarea:'Lavado', sede:'ANGAMOS', fecha:'2026-12-23', itiId:'I1', itiVersion:1, nBloque:2, tecnicos:[{ id:'PER002', nombre:'ORLANDO MERA' }] };
    let x = mk(false, ORIG, false); await x.registrarEjecucion('E1', ['Lavado'], true, WEB);
    t('desmarcar: al marcar se guarda copia de la asignación', JSON.stringify(x.escritos[0].planOriginal) === JSON.stringify(ORIG));
    x = mk(false, null, false); await x.registrarEjecucion('E1', ['Lavado'], true, WEB);
    t('desmarcar: sin asignación no se guarda copia', !('planOriginal' in x.escritos[0]));
    const deshacer = async (plan, prep) => { const y = mk(false, plan, { planOriginal: ORIG }); y.tareaStatus.E1 = {}; prep && prep(y.window); y.r = await y.registrarEjecucion('E1', ['Lavado'], false); return y; };
    const EJ = 'mtto_ejecuciones/E1|NOV-DIC|2026|Lavado';
    x = await deshacer(null);
    t('desmarcar: la asignación vuelve igual y la ejecución se borra', x.r[0] === true && JSON.stringify(x.escritos) === JSON.stringify([ORIG]) && x.borrados.includes(EJ) && x.planBadges['E1|Lavado'] === '2026-12-23', JSON.stringify(x.escritos));
    x = await deshacer(null, (w) => { w.colecciones = { bd_itinerarios:[{ id:'I1', version:1 }, { id:'I1', version:2 }], maestros_tiendas:[{ id:'T1', sede:'ANGAMOS', cliente:'RIPLEY' }, { id:'T2', sede:'COMAS', cliente:'RIPLEY' }], bd_bloques:[{ version:1, nBloque:2, idTienda:'T1' }, { version:2, nBloque:1, idTienda:'T1' }, { version:2, nBloque:2, idTienda:'T2' }] }; });
    t('desmarcar: vuelve al bloque de su sede en la versión vigente', x.escritos[0]?.itiVersion === 2 && x.escritos[0].nBloque === 1 && x.escritos[0].fecha === '2026-12-23', JSON.stringify(x.escritos));
    x = await deshacer(null, (w) => { w.servidor = { E1: { Lavado: true }, E9: { Otra: true } }; });
    t('desmarcar (Codex): la casilla se destilda en la misma transacción, sin tocar otros equipos', x.window.chk && !x.window.chk.E1?.Lavado && x.window.chk.E9?.Otra === true && x.escritos.length === 1, JSON.stringify(x.window.chk));
    x = await deshacer(null, (w) => { w.otra = { ts: 'nuevo', planOriginal: { tarea:'Lavado' } }; });
    t('desmarcar (Codex): no borra lo que otra persona volvió a registrar', x.r[0] === false && x.escritos.length === 0 && x.borrados.length === 0, JSON.stringify(x.borrados));
    x = await deshacer({ tarea:'Lavado', nuevo:true });
    t('desmarcar: no pisa una asignación que ya existe', x.escritos.length === 0 && x.borrados.includes(EJ));
    x = await deshacer(null, (w) => { w.sinPermiso = true; });
    t('desmarcar: sin permiso de Itinerario se borra y se avisa', x.r[0] === true && x.escritos.length === 0 && x.borrados.includes(EJ) && x.avisos.length === 1);
    t('caché de actividades dañada: no corta la carga', /try \{ d = JSON\.parse\(cached\); \} catch/.test(html));
  }
  t('sim: destildar con éxito borra la ejecución', r[0] === true && m.borrados.includes('mtto_ejecuciones/E1|NOV-DIC|2026|Lavado'), JSON.stringify(m.borrados));
}
{
  const cor = bloque(/async function _qhCorregir\(q, tecs\)\{[\s\S]*?\n\}/);
  t('f2 (Codex): la corrección relee y escribe ejecución + bitácora en UNA transacción', !!cor && /runTransaction/.test(cor) && /tx\.update\(x\.ref, upd\)/.test(cor) && /tx\.set\(logRef,/.test(cor));
  t('f2 (Codex): el «antes» sale de lo persistido y se detecta el conflicto', !!cor && /antes: _ejecTecnicos\(actual\)/.test(cor) && /_qhFirma\(x\.data\(\)\) !== vistos\[i\]\.firma/.test(cor));
  const ab = bloque(/async function abrirQuien\(o\)\{[\s\S]*?\n\}/);
  t('f2 (Codex): la preselección lee el plan fresco con el contexto capturado', !!ab && /collection\('mtto_plan'\)\.where\('eq_id','==',o\.eqId\)\.where\('periodo','==',periodoQ\)/.test(ab) && !/planDocs\[/.test(ab));
  t('f2 (Codex): al marcar no se acredita a inactivos; si falla el maestro no se guarda', !!ab && /if\(o\.modo === 'marcar'\) return;/.test(ab) && /q\.cargaFallo = true/.test(ab));
}

// Simulación EJECUTABLE de la corrección (_qhCorregir real + transacción falsa con reintentos)
{
  const ejT = bloque(/function _ejecTecnicos\(p\)\{[\s\S]*?\n\}/);
  const norm = bloque(/const _qhNorm = [^\n]+/);
  const np = bloque(/function _nombrePropio\(n\)\{[^\n]+\}/);
  const cor = bloque(/async function _qhCorregir\(q, tecs\)\{[\s\S]*?\n\}/);
  const fir = bloque(/const _qhFirma = [^\n]+/);
  // docs: { id: data }. cambiarEnIntento: callback que muta la "base" antes de un intento (simula otro editor).
  const sim = (docs, { cambiarEnIntento, commitFalla } = {}) => new Function('docs', 'cambiarEnIntento', 'commitFalla', `
    const base = JSON.parse(JSON.stringify(docs)); const logs = []; const toasts = []; let mutado = null;
    const _mttoKey = () => 'ANGAMOS|NOV-DIC|2026'; const sedeEquipos = [{ eq_id:'E1', nombre:'Split 1' }];
    const firebase = { auth: () => ({ currentUser: { email:'jose@x' } }) };
    const toast = (m, ty) => toasts.push(ty + ':' + m); function _ejecMutar(k, d){ mutado = d; }
    const window = { __db: {
      collection: (col) => ({
        where(){ return this; },
        get: async () => ({ empty: !Object.keys(base).length, docs: Object.keys(base).map(id => ({ id, ref: { id } })) }),
        doc: () => ({ id: 'LOG1' }),
      }),
      runTransaction: async (fn) => {
        for(let intento = 0; intento < 3; intento++){
          if(cambiarEnIntento) cambiarEnIntento(base, intento);
          const writes = [];
          const tx = { get: async (r) => ({ exists: !!base[r.id], data: () => JSON.parse(JSON.stringify(base[r.id])), ref: r }),
                       update: (r, u) => writes.push(['u', r.id, u]), set: (r, d) => writes.push(['s', r.id, d]) };
          await fn(tx);
          if(commitFalla) throw new Error('commit rechazado');
          // contención: si otro editor cambió la base durante este intento, Firestore reintenta
          if(cambiarEnIntento && cambiarEnIntento.reintentar && cambiarEnIntento.reintentar(intento)) continue;
          writes.forEach(([k, id, d]) => { if(k === 'u') Object.assign(base[id], d); else logs.push(d); });
          return;
        }
        throw new Error('demasiados reintentos');
      },
    } };
    ${ejT}
    ${norm}
    ${fir}
    ${np}
    ${cor}
    // lo que abrirQuien captura al abrir: la versión de cada doc
    const abrir = (q) => ({ ...q, vistos: Object.keys(base).map(id => ({ ref:{ id }, firma: _qhFirma(base[id]), data: JSON.parse(JSON.stringify(base[id])) })) });
    return { _qhCorregir, abrir, base, logs, toasts, ver: () => mutado };`)(docs, cambiarEnIntento, commitFalla);
  const ANA = [{ id:'A', nombre:'ANA' }], BEA = [{ id:'B', nombre:'BEA' }], CARO = [{ id:'C', nombre:'CARO' }];
  const doc = (t) => ({ eq_id:'E1', tarea:'Lavado', periodo:'NOV-DIC', anio:2026, sede:'ANGAMOS', tecnicos:t });
  const Q = () => ({ eqId:'E1', tarea:'Lavado', k:'E1|Lavado', clave:'ANGAMOS|NOV-DIC|2026', r: doc(ANA) });

  let m = sim({ X1: doc(ANA) });
  await m._qhCorregir(m.abrir(Q()), CARO);
  t('sim corr: corrige y registra antes → después en la bitácora', m.base.X1.tecnicos[0].id === 'C' && m.base.X1.tecnicosFuente === 'WEB'
    && m.logs.length === 1 && m.logs[0].antes.join() === 'ANA' && m.logs[0].despues.join() === 'CARO', JSON.stringify([m.base, m.logs]));

  // Codex r2: duplicados (id viejo + nuevo) y otro editor cambia UNO de ellos (Ana→Bea) entre intentos
  const cambio = (base, intento) => { if(intento === 1) base.X2.tecnicos = BEA; };
  cambio.reintentar = (intento) => intento === 0;
  m = sim({ X1: doc(ANA), X2: doc(ANA) }, { cambiarEnIntento: cambio });
  await m._qhCorregir(m.abrir(Q()), CARO);
  t('sim corr (Codex r2): un duplicado cambiado por otro editor aborta todo', m.base.X1.tecnicos[0].id === 'A' && m.base.X2.tecnicos[0].id === 'B' && m.logs.length === 0, JSON.stringify(m.base));
  t('sim corr: avisa el conflicto y muestra lo vigente', m.toasts.some(x => x.startsWith('err:') && /otra persona/.test(x)) && m.ver()?.tecnicos?.[0]?.id === 'B', JSON.stringify([m.toasts, m.ver()]));

  m = sim({ X1: doc(ANA) }, { commitFalla: true });
  await m._qhCorregir(m.abrir(Q()), CARO);
  t('sim corr: si el commit falla no hay éxito falso ni bitácora', m.toasts.every(x => x.startsWith('err:')) && m.logs.length === 0 && m.base.X1.tecnicos[0].id === 'A', JSON.stringify(m.toasts));

  // Codex r3: duplicados que YA divergen (Ana / Bea) no bloquean: se ven al abrir y se unifican
  m = sim({ X1: doc(ANA), X2: doc(BEA) });
  await m._qhCorregir(m.abrir(Q()), CARO);
  t('sim corr (Codex r3): duplicados divergentes se unifican sin bloquearse', m.base.X1.tecnicos[0].id === 'C' && m.base.X2.tecnicos[0].id === 'C' && m.logs.length === 1, JSON.stringify([m.base, m.toasts]));
  // conflicto → reabrir → corregir con éxito
  { const c2 = (base, intento) => { if(intento === 1) base.X1.tecnicos = BEA; }; c2.reintentar = (i) => i === 0;
    m = sim({ X1: doc(ANA) }, { cambiarEnIntento: c2 });
    const q1 = m.abrir(Q()); await m._qhCorregir(q1, CARO);
    const bloqueo = m.logs.length === 0 && m.base.X1.tecnicos[0].id === 'B';
    await m._qhCorregir(m.abrir(Q()), CARO);
    t('sim corr (Codex r3): tras un conflicto, reabrir permite corregir', bloqueo && m.base.X1.tecnicos[0].id === 'C' && m.logs.length === 1 && m.logs[0].antes.join() === 'BEA', JSON.stringify([m.base, m.logs])); }

  m = sim({});
  await m._qhCorregir(Q(), CARO);
  t('sim corr: registro borrado mientras tanto → error claro', m.toasts.some(x => /ya no existe/.test(x)));
}
// Personal: se lee en cada apertura (una baja con la página abierta no queda elegible)
{
  const cp = bloque(/async function _qhCargarPersonal\(\)\{[\s\S]*?\n\}/);
  const norm = bloque(/const _qhNorm = [^\n]+/);
  const OP = bloque(/const _QH_OPERATIVO = [^\n]+/);
  let activo = 'SI';
  const f = new Function('getActivo', `${norm}\n${OP}\nconst window = { __db: { collection: () => ({ get: async () => ({ docs: [{ data: () => ({ id:'A', nombre:'ANA', cargo:'TECNICO', activo: getActivo() }) }] }) }) } };\n${cp}\nreturn _qhCargarPersonal;`)(() => activo);
  const r1 = await f(); activo = 'NO'; const r2 = await f();
  t('sim personal (Codex r2): una baja entre aperturas desaparece de la lista', r1.length === 1 && r2.length === 0, JSON.stringify([r1, r2]));
}

t('f2 (Codex): el error del modal tiene estilo propio y visible (no hereda .prg-err, oculto en develop)', /<div class="qh-err" id="qh-err" role="alert"><\/div>/.test(html) && /\.qh-err\{[^}]*color/.test(html) && /\.qh-err:empty\{display:none\}/.test(html) && !/\.qh-err\{[^}]*display:none/.test(html));

console.log(`\n${ok} OK · ${mal} fallos`);
if (mal) process.exit(1);
