// Períodos de trabajo: quien se va y vuelve conserva el período anterior y no acumula faltas en medio.
import fs from 'node:fs';
import vm from 'node:vm';
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log('✗', n); } };
const leer = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const de = (src, n) => { const i = src.indexOf('function ' + n + '('); if (i < 0) throw new Error('falta ' + n); const f = src.slice(i), l = f.split('\n')[0]; return l.endsWith('}') ? l : f.slice(0, f.indexOf('\n}\n') + 2); };

// ── Asistencia ──
const A = leer('asistencia_multiaire.html');
const a = vm.createContext({});
vm.runInContext(['periodosDe', 'fueraDeVigencia', 'motivoFuera'].map((n) => de(A, n)).join('\n'), a);
const antes = (c, f) => !!((c.fechaIngreso && f < c.fechaIngreso) || (c.fechaCese && f > c.fechaCese));
const fechas = ['2026-03-22', '2026-03-23', '2026-07-15', '2026-07-16', '2027-01-04'];
let igual = true;
for (const fechaIngreso of ['', '2026-03-23']) for (const fechaCese of ['', '2026-07-15']) for (const f of fechas) igual &&= !!a.fueraDeVigencia({ fechaIngreso, fechaCese }, f) === antes({ fechaIngreso, fechaCese }, f);
t('un solo período: igual que antes', igual);
const jose = { fechaIngreso: '2027-01-04', fechaCese: '', periodosPrevios: [{ ingreso: '2026-03-23', cese: '2026-07-15' }] };
const fuera = (f) => a.fueraDeVigencia(jose, f);
t('dentro del primer período', !fuera('2026-03-23') && !fuera('2026-07-15'));
t('entre períodos, fuera', fuera('2026-07-16') && fuera('2027-01-03'));
t('desde el reingreso, dentro', !fuera('2027-01-04') && !fuera('2027-06-01'));
t('antes del primer ingreso, fuera', fuera('2026-03-22'));
t('textos', a.motivoFuera(jose, '2026-10-01') === 'Fuera de la empresa' && a.motivoFuera(jose, '2026-01-01') === 'Sin ingresar aún' && a.motivoFuera({ ...jose, fechaCese: '2027-05-01' }, '2027-05-02') === 'Cesado');
t('textos con un solo período', a.motivoFuera({ fechaCese: '2026-07-15' }, '2026-08-01') === 'Cesado' && a.motivoFuera({ fechaIngreso: '2026-03-23' }, '2026-01-01') === 'Sin ingresar aún');

// ── Personal ──
const P = leer('personal.html');
const v = {}, avisos = [], caja = { style: {}, innerHTML: '' };
const p = vm.createContext({ val: (id) => v[id] || '', setVal: (id, x) => { v[id] = x || ''; }, esc: String, toast: (m) => avisos.push(m), document: { getElementById: () => caja } });
vm.runInContext('let _periodos=[],_persRO=false;\n' + ['fechaCorta', 'renderPeriodos', 'quitarPeriodo', 'errorPeriodos', 'registrarReingreso'].map((n) => de(P, n)).join('\n'), p);
const per = () => JSON.stringify(vm.runInContext('_periodos', p));
const ficha = (x) => { Object.keys(v).forEach((k) => delete v[k]); Object.assign(v, x); vm.runInContext('_periodos=[];_persRO=false;renderPeriodos()', p); };
const base = { 'pers-id': 'P1', 'pers-fechaIngreso': '2026-03-23', 'pers-fechaCese': '2026-07-15', 'pers-activo': 'NO', 'pers-estadoLaboral': 'CESADO' };
ficha({ ...base, 'pers-fechaCese': '' }); t('sin cese no se ofrece reingreso', caja.style.display === 'none');
ficha(base); t('con cese sí', caja.innerHTML.includes('Registrar reingreso'));
p.registrarReingreso(); t('sin fecha no hace nada', per() === '[]');
v['pers-reingreso'] = '2026-07-15'; p.registrarReingreso(); t('reingreso el mismo día del cese se rechaza', per() === '[]');
v['pers-reingreso'] = '2027-01-04'; p.registrarReingreso();
t('conserva el período anterior', per() === '[{"ingreso":"2026-03-23","cese":"2026-07-15"}]');
t('el actual arranca en el reingreso', v['pers-fechaIngreso'] === '2027-01-04' && v['pers-fechaCese'] === '' && v['pers-activo'] === 'SI' && v['pers-estadoLaboral'] === 'ACTIVO');
v['pers-fechaCese'] = '2027-03-01'; v['pers-reingreso'] = '2027-06-01'; p.registrarReingreso(); t('admite un segundo reingreso', JSON.parse(per()).length === 2);
t('al guardar valida el orden', p.errorPeriodos([{ cese: '2026-07-15' }], '2026-07-01', '') !== '' && p.errorPeriodos([{ cese: '2026-07-15' }], '', '') !== '' && p.errorPeriodos([], '', '') === '');
vm.runInContext('_persRO=true;renderPeriodos()', p); t('en solo lectura se ven sin botones', caja.innerHTML.includes('23/03/2026 → 15/07/2026') && !caja.innerHTML.includes('<button'));
t('se guarda en la ficha', /periodosPrevios: _periodos\.map/.test(P) && /errorPeriodos\(_periodos, val\('pers-fechaIngreso'\)/.test(P));


// ── Guardado: no pisar lo que otra persona guardó con la ficha abierta ──
const guardar = async (enBase, base) => {
  let escrito = null; const msj = [];
  const ref = {};
  const c = vm.createContext({
    val: (id) => ({ 'pers-id': 'P1', 'pers-nombre': 'ANA', 'pers-cargo': 'TECNICO', 'pers-activo': 'NO', 'pers-fechaIngreso': '2027-01-04' }[id] || ''), esc: String,
    toast: (m) => msj.push(m), confirm: () => true, isPersAdmin: () => true, MA: { isAdmin: () => false }, maUser: null, collectTels: () => [], collectCorreos: () => [], hhmmToDec: () => 0,
    document: { getElementById: () => ({ focus() {}, checked: false }) }, fillDatalists() {}, closeModal() { msj.push('cerrado'); }, renderPersTable() {},
    db: { collection: () => ({ doc: () => ref }), runTransaction: (f) => f({ get: async () => ({ exists: !!enBase, data: () => enBase }), set: (_r, d) => { escrito = d; } }) },
  });
  vm.runInContext(`let personal=[{id:'P1',nombre:'ANA'}],_comp=[],_persFoto='',_persBase='${base}',_periodos=[{ingreso:'2026-03-23',cese:'2026-07-15'}];\n` + ['fechaCorta', 'errorPeriodos'].map((n) => de(P, n)).join('\n') + '\nasync ' + de(P, 'savePers'), c);
  await vm.runInContext('savePers()', c);
  return { escrito, msj, local: vm.runInContext('personal[0]', c) };
};
let g = await guardar({ updatedAt: 'T1' }, 'T1');
t('ficha sin cambios ajenos: guarda los períodos', JSON.stringify(g.escrito?.periodosPrevios) === '[{"ingreso":"2026-03-23","cese":"2026-07-15"}]' && g.msj.includes('cerrado'));
g = await guardar({ updatedAt: 'T2', periodosPrevios: [{ cese: 'X' }] }, 'T1');
t('ficha cambiada por otra persona: no se pisa y avisa', g.escrito === null && /otra persona/.test(g.msj[0]) && !g.msj.includes('cerrado') && g.local.periodosPrevios[0].cese === 'X');
g = await guardar({}, ''); t('ficha antigua sin updatedAt: guarda', !!g.escrito);
g = await guardar(null, 'T1'); t('ficha eliminada: no la recrea', g.escrito === null);

// ── Itinerario ↔ Asistencia ──
const cruce = (fecha, c, regs, bloques = []) => {
  const el = {};
  const x = vm.createContext({ document: { getElementById: (i) => (el[i] ??= {}) }, escHtml: String, ico: () => '', DIAS_CORTO: ['D', 'L', 'M', 'X', 'J', 'V', 'S'], cruceIncluye: () => true, cruceHoras: () => null, cruceHHMM: String, getHeValue: (r) => ({ val: r.estado === 'F' ? -8 : 1 }) });
  vm.runInContext(`let allColabs=[],_cruceRows=[],_cruceDia,_cruceVer='';const cruceAplicar=()=>{};\n` + ['periodosDe', 'fueraDeVigencia', 'motivoFuera', 'renderCruce'].map((n) => de(A, n)).join('\n'), x);
  x.D = { fecha, iti: null, bloques, regs }; x.C = c; vm.runInContext('_cruceDia=D;allColabs=[C];renderCruce()', x);
  return el['cruce-asis'].innerHTML + el['cruce-resumen'].innerHTML;
};
const J = { ...jose, id: 'P1', nombre: 'JOSE', cargo: '', activo: true };
let h = cruce('2026-10-01', J, [{ id: 'r', colabId: 'P1', estado: 'F' }]);
t('cruce: entre períodos no hay falta ni −8', h.includes('Fuera de la empresa') && !h.includes('Falta') && !h.includes('-8'));
h = cruce('2026-10-01', J, [], [{}]); t('cruce: entre períodos no reclama marcaje', !h.includes('sin marcaje') && /data-g="sinmarca"[^>]* disabled/.test(h) && h.includes('<tr class="warn" data-g="">'));
h = cruce('2027-01-05', J, [], [{}]); t('cruce: dentro del período sí cuenta sin marcaje', /<button[^>]*data-g="sinmarca"(?![^>]* disabled)/.test(h) && h.includes('<tr class="warn" data-g="sinmarca">'));
h = cruce('2027-01-05', J, [{ id: 'r', colabId: 'P1', estado: 'F' }]); t('cruce: dentro del período sigue igual', h.includes('Falta') && h.includes('-8'));

console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
