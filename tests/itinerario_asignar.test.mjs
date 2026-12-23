// Itinerario etapa 2: conteo por visita, aviso de tipo de trabajo y asignación en una sola ventana.
import fs from 'node:fs';
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log('✗', n); } };
const h = fs.readFileSync(new URL('../itinerario.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const fn = (n) => { const i = h.indexOf('function ' + n + '('); return i < 0 ? '' : h.slice(i, h.indexOf('\n}', i)); };
// lógica real de las visitas sin tipo
const src = h.match(/const bloquesSinTipo = .*;/)[0];
const sinTipo = new Function('nomPropio', fn('grupoVista') + '\n}\n' + src + '\nreturn bloquesSinTipo;')((x) => x);
t('detecta vacío y «Seleccionar…», no las canceladas', sinTipo([{ grupo: '' }, { grupo: 'Seleccionar…' }, { grupo: 'MANTTO PREVENTIVO' }, { grupo: '', estado: 'CANCELADO' }]).length === 2);
t('confirmar avisa qué visitas no tienen tipo', /bloquesSinTipo\(window\._bloquesDia\)/.test(fn('confirmarVersion')));
t('pendientesDeSede no toca globales (la usan las tarjetas y el panel a la vez)', fn('pendientesDeSede').length > 500 && !/window\._pa/.test(fn('pendientesDeSede')));
t('la versión se fija antes de cualquier await', fn('pendientesDeSede').indexOf('_vAct = Number') < fn('pendientesDeSede').indexOf('await'));
t('el conteo descarta respuestas viejas', /req !== _contReq \|\| fecha !== _planFecha/.test(fn('contarPorAsignar')));
t('solo cuenta preventivas, de hoy en adelante', /fecha < hoy/.test(fn('contarPorAsignar')) && /grupo-preventivo/.test(fn('contarPorAsignar')));
t('con varios técnicos no se presume cuadrilla', /_paPersonal\.length === 1 \? \[0\] : \[\]/.test(h));
t('con personal en el bloque no se asigna sin elegir a alguien', /_paPersonal\.length && !_paTecs\.size\)\) return;/.test(fn('asignarSeleccionadas')));
t('guardar usa el destino fijado al pulsar, no los globales', ['_finalizarMulti', '_finalizarAsignacion'].every((n) => { const f = fn(n), i = f.indexOf('await _sigueEditable()'); return f.includes('_destinoPlan()') && f.indexOf('dst.vigente()') > i && !/currentIti|_paSede/.test(f); }));
t('al asignar o quitar se vuelve a contar', ['quitarPlan', '_finalizarMulti', '_finalizarAsignacion'].every((n) => fn(n).includes('contarPorAsignar();')));
console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
