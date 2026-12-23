// KPIs de técnicos: reglas de kpis.js, y que las horas extra salgan IGUAL que en Asistencia.
// Uso: node tests/kpis.test.mjs
import fs from 'node:fs';
await import('../kpis.js');
const K = globalThis.KPI, leer = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const html = leer('kpis.html'), asis = leer('asistencia_multiaire.html'), idx = leer('index.html');
let ok = 0, mal = 0; const t = (n, c, e = '') => { if (c) ok++; else { mal++; console.log('✗', n, e); } };
[...html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].forEach((m) => { try { new Function(m[1]); ok++; } catch (e) { mal++; console.log('✗ script', e.message); } });

const P = (id, nombre, x = {}) => ({ id, nombre, cargo: 'AYUDANTE', activo: 'SI', ...x });
const base = () => ({
  personal: [P('A', 'ANA', { telegramChatId: 5 }), P('B', 'BETO'), P('C', 'CARO'), P('D', 'DORA'), P('Z', 'JEFE', { cargo: 'GERENTE GENERAL' }), P('X', 'CESADO', { activo: 'NO' })],
  tiendas: [{ id: 'T1', cliente: 'RIPLEY', sede: 'PLAZA NORTE', tienda: 'RIPLEY PLAZA NORTE' }, { id: 'T2', cliente: 'RIPLEY', sede: 'JOCKEY PLAZA' }, { id: 'T3', cliente: 'TOTTUS', sede: 'JOCKEY PLAZA' }],
  inventario: [{ eq_id: 'E1', cliente: 'RIPLEY' }, { eq_id: 'E2', cliente: 'RIPLEY' }, { eq_id: 'E3', cliente: 'TOTTUS' }], feriados: ['2026-12-25'],
  itinerarios: [{ id: 'I21', fecha: '2026-12-21', version: 1 }, { id: 'I21', fecha: '2026-12-21', version: 2 }, { id: 'I22', fecha: '2026-12-22', version: 1 }],
  bloques: [], ejecuciones: [], asistencia: [], planes: [] });
const blo = (ti, ids, x = {}) => ({ idIti: 'I21', version: 2, fecha: '2026-12-21', idTienda: ti, tienda: ti, grupo: 'MANTTO PREVENTIVO', horaInicio: 0.35, horaFin: 0.7, estado: 'PROGRAMADO', personal: [...ids.map((id) => ({ id, nombre: id })), { id: '', nombre: '' }], ...x });
const eje = (eq, sede, quien, x = {}) => ({ eq_id: eq, sede, minutos: 30, fechaEjec: '2026-12-21', ts: '2026-12-21T21:00:00Z', origen: 'BOT', registradoPor: { A: 'ANA', B: 'BETO', C: 'CARO', D: 'DORA' }[quien[0]] || '', tecnicos: quien.map((id) => ({ id, nombre: id })), ...x });
const cal = (d, a = '2026-12-21', b = '2026-12-21', hoy = '2026-12-23') => { const r = K.calcular(d, a, b, hoy); r.de = (id) => r.tecnicos.find((x) => x.id === id); return r; };

{ // atribución: asignada en el itinerario, o quien registró
  const d = base(); d.bloques = [blo('T1', ['A', 'B', 'C']), blo('T1', ['D'], { version: 1 })]; d.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A'])];
  let r = cal(d);
  t('ir a la misma sede no reparte la actividad', r.de('A').actividades === 1 && r.de('A').bot === 1 && r.de('B').actividades === 0 && r.de('C').actividades === 0);
  t('la visita queda con registro', r.totales.cumplidos === 1 && r.plan.length === 1);
  t('sin actividades asignadas no hay porcentaje para nadie', r.tecnicos.every((x) => x.programados === 0));
  t('sale todo el personal operativo activo, y nadie más', r.tecnicos.map((x) => x.id).sort().join('') === 'ABCD');
  t('marca quién no tiene Telegram', r.de('A').telegram && !r.de('B').telegram);
  d.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A', 'B', 'C'], { planificada: true })]; r = cal(d);
  t('asignada a los tres: cuenta para los tres y el total es uno', ['A', 'B', 'C'].every((i) => r.de(i).actividades === 1 && r.de(i).minutos === 30 && r.de(i).cumplidos === 1) && r.totales.actividades === 1);
  const pl = (ids, x = {}) => ({ fecha: '2026-12-21', itiId: 'I21', itiVersion: 2, tecnicos: ids.map((id) => ({ id, nombre: id })), ...x });
  d.planes = [pl(['B']), pl(['C'], { itiVersion: 1 }), pl([], { tecnicoId: 'D', tecnicoNombre: 'DORA' })]; r = cal(d);
  t('asignada y sin hacer baja el porcentaje; una versión vieja no', r.de('B').programados === 2 && r.de('B').cumplidos === 1 && r.de('C').programados === 1 && r.de('D').programados === 1 && r.de('D').cumplidos === 0);
  r = cal(d, '2026-12-21', '2026-12-21', '2026-12-21');
  t('hoy no entra al porcentaje, ni hechas ni pendientes', r.tecnicos.every((x) => x.programados === 0));
}
{ // sede compartida
  const d = base(); d.bloques = [blo('T2', ['A', 'B']), blo('T3', ['C', 'D'])]; d.ejecuciones = [eje('E3', 'JOCKEY PLAZA', ['C'])]; const r = cal(d);
  t('sede compartida: no se mezclan RIPLEY y TOTTUS', r.plan.find((b) => b.cliente === 'TOTTUS').estado === 'cumplido' && r.totales.cumplidos === 1 && r.totales.programados === 2);
  d.ejecuciones = [eje('E3', 'JOCKEY PLAZA (TOTTUS)', ['C'], { origen: 'APP' })]; const w = cal(d);
  t('clave «SEDE (CLIENTE)» de la web', w.plan.find((b) => b.cliente === 'TOTTUS').estado === 'cumplido');
}
{ // web
  const d = base(); d.bloques = [blo('T1', ['A', 'B', 'C'])]; d.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A'], { origen: 'APP', registradoPor: 'adm@x' }), eje('E2', 'PLAZA NORTE', [], { origen: 'APP', registradoPor: 'adm@x' })]; const r = cal(d);
  t('web: valen los técnicos que eligió el administrador', r.de('A').web === 1 && r.de('B').actividades === 0);
  t('web: quién la cargó', r.porWeb[0].quien === 'adm@x' && r.porWeb[0].n === 2 && r.totales.sinTecnico === 1);
}
{ // turno de noche
  const d = base(); d.bloques = [blo('T1', ['A', 'B'], { horaInicio: 0.9, horaFin: 0.25 })]; d.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A'], { fechaEjec: '2026-12-22', ts: '2026-12-22T08:00:00Z' })];
  const r = cal(d, '2026-12-21', '2026-12-22');
  t('la madrugada cuenta para el turno que empezó anoche', r.plan[0].estado === 'cumplido');
  t('y también si el rango termina esa noche', cal(d).plan[0].estado === 'cumplido' && cal(d).totales.actividades === 0);
}
{ // planificación
  const d = base(); d.bloques = [blo('T1', ['A']), blo('T2', ['B'], { grupo: 'EMERGENCIA' }), blo('T3', ['C'], { grupo: 'Seleccionar...' }), blo('T2', ['D'], { estado: 'CANCELADO' })]; const r = cal(d);
  t('solo el preventivo es exigible', r.totales.programados === 1);
  t('sin tipo de trabajo: se muestra para corregirlo', r.plan.map((b) => b.estado).sort().join() === 'sin registro,sin tipo');
  t('el día de hoy sin registros está en curso, no incumplido', cal(d, '2026-12-21', '2026-12-21', '2026-12-21').totales.programados === 0);
}
{ // hallazgos de Codex
  const d = base(); d.bloques = [blo('T1', ['B', 'C'])]; d.ejecuciones = [eje('E1', 'PLAZA NORTE', ['B'], { registradoPor: 'ANA', planificada: true })]; const r = cal(d);
  t('planificada: registra quien reportó, no el primero del plan', r.de('A').bot === 1 && r.de('A').actividades === 0 && r.de('B').bot === 0 && r.de('B').actividades === 1 && r.de('C').actividades === 0);
  d.ejecuciones = [eje('E1', 'PLAZA NORTE', ['B'], { origen: 'SYNC' })]; const s = cal(d);
  t('SYNC no cuenta como web ni como cumplida', s.totales.recuperadas === 1 && s.totales.web === 0 && s.totales.cumplidos === 0 && s.de('B').actividades === 0);
  const n = base(); n.bloques = [blo('T1', ['A', 'B'], { horaInicio: 0.9, horaFin: 0.25 })];
  n.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A'], { fechaEjec: '2026-12-22', ts: '2026-12-22T16:00:00Z' })];
  t('a las 11:00 ya no es el turno que terminó a las 06:00', cal(n, '2026-12-21', '2026-12-22').plan[0].actividades === 0);
  const m = base(); m.bloques = [blo('T1', ['A', 'B'], { horaInicio: 0.9, horaFin: 6.5 / 24 })];
  const alas = (ts) => { m.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A'], { fechaEjec: '2026-12-22', ts })]; return cal(m, '2026-12-21', '2026-12-22').plan[0].actividades; };
  t('margen de 2 h con minutos: 08:15 sí, 08:45 no', alas('2026-12-22T13:15:00Z') === 1 && alas('2026-12-22T13:45:00Z') === 0);
  n.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A'], { origen: 'APP', fechaEjec: '2026-12-22', ts: '2026-12-22T08:00:00Z' })];
  t('la madrugada cargada por la web también cuenta para anoche', cal(n, '2026-12-21', '2026-12-22').plan[0].estado === 'cumplido');
}
{ // hoy, con una sede ya registrada
  const d = base(); d.bloques = [blo('T1', ['A']), blo('T2', ['B'])]; d.ejecuciones = [eje('E1', 'PLAZA NORTE', ['A'])]; const r = cal(d, '2026-12-21', '2026-12-21', '2026-12-21');
  t('hoy no infla el porcentaje aunque una sede ya registró', r.totales.programados === 0 && r.plan.some((b) => b.estado === 'cumplido'));
}
{ // horas extra: idénticas a Asistencia
  const i = asis.indexOf('function calcHorasExtra('), fin = asis.indexOf('\n}', i) + 2, fer = ['2026-12-25'];
  const orig = new Function('feriados', asis.slice(i, fin) + '\nfunction isFeriado(f){return feriados.includes(f);}\n' + asis.match(/const SABADO_NUEVO_DESDE=[^\n]+/)[0] + '\n' + asis.match(/const AMANECIDA_DESDE=[^\n]+/)[0] + '\n' + asis.match(/function baseSabado[^\n]+/)[0] + '\nreturn calcHorasExtra;')(fer);
  let n = 0, dif = '';
  for (const f of ['2026-12-21', '2026-12-25', '2026-12-26', '2026-12-27', '2026-09-12', '2026-10-01']) for (let a = 0; a < 24; a += .5) for (let b = 0; b < 24; b += .5) { n++; const x = orig(a, b, f), y = K.calcHorasExtra(a, b, f, fer); if (x !== y) dif = dif || `${f} ${a}-${b}: ${x} vs ${y}`; }
  t(`horas extra iguales a Asistencia (${n} casos)`, !dif, dif);
  const d = base(); d.asistencia = [{ colabId: 'A', fecha: '2026-12-21', estado: 'A', horaEntrada: 8.5, horaSalida: 20 }, { colabId: 'B', fecha: '2026-12-21', estado: 'F' }, { colabId: 'C', fecha: '2026-12-21', estado: 'A', horaEntrada: 8, horaSalida: null }, { colabId: 'D', fecha: '2026-12-21', estado: 'A', heManual: true, horasExtra: 3, horaEntrada: 8, horaSalida: 18 }];
  t('una falta con ajuste manual tampoco resta', K.heDeRegistro({ estado: 'F', heManual: true, horasExtra: -8, fecha: '2026-12-21' }, []) === null);
  const r = cal(d); t('suma, falta, sin salida y manual', r.de('A').he === 2 && r.de('B').diasHE === 0 && r.de('C').sinSalida === 1 && r.de('D').he === 3);
}
t('nada anterior al 21/12', K.DESDE_MIN === '2026-12-21' && /\.min = KPI\.DESDE_MIN/.test(html));
t('un técnico no entra', /MA\.rol\(\) === 'SUPERVISOR' && MA\.canEnter\('mantenimiento'\)/.test(html) && /kpis:\s+function/.test(idx));
t('Gestión de accesos solo para super admin', /MA\.isSuperAdmin\(\) \? '<button type="button" onclick="openAccessPanel/.test(html) && /function openAccessPanel\(\) \{\s*if \(!MA\.isSuperAdmin\(\)\) return;/.test(html));
t('el módulo solo lee', !/\.(set|add|update|delete)\(/.test(html.split('<!-- GESTIÓN DE ACCESOS')[0].replace(/sessionStorage[^;]+;/g, '')));
console.log(`${ok} ok · ${mal} mal`); process.exit(mal ? 1 : 0);
