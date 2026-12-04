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
    function refreshQuien(){}
    const docs = [{ data:()=>({eq_id:'E1',tarea:'A',origen:'BOT'}) }, { data:()=>({eq_id:'E2',tarea:'B',origen:'BOT'}) }];
    const window = { __db: { collection: () => ({ where(){ return this; }, get: () => espera.then(() => ({ docs })) }) } };
    ${mut}
    ${ld}
    return { loadEjecuciones, _ejecMutar, ver: () => ejecPorAct };`)(espera);
  const p = sim.loadEjecuciones();
  sim._ejecMutar('E1|A', { eq_id:'E1', tarea:'A', origen:'APP' });   // marcada en pantalla mientras viajaba
  sim._ejecMutar('E2|B', null);                                       // desmarcada en pantalla mientras viajaba
  soltar(); await p;
  const v = sim.ver();
  t('simulación: lo marcado en pantalla gana a la consulta vieja', v['E1|A'] && v['E1|A'].origen === 'APP', JSON.stringify(v));
  t('simulación: lo desmarcado en pantalla no resucita', !v['E2|B'], JSON.stringify(v));
}

console.log(`\n${ok} OK · ${mal} fallos`);
if (mal) process.exit(1);
