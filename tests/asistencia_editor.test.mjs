// El editor de asistencia trabaja sobre el registro vigente, no sobre la lista cargada al abrir la página.
import fs from 'node:fs';
import vm from 'node:vm';
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log('✗', n); } };
const A = fs.readFileSync(new URL('../asistencia_multiaire.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const de = (n) => { const i = A.search(new RegExp('^(async )?function ' + n + '\\(', 'm')); if (i < 0) throw new Error('falta ' + n); const f = A.slice(i), l = f.split('\n')[0]; return l.endsWith('}') ? l : f.slice(0, f.indexOf('\n}\n') + 2); };
const HOY = '2026-12-24';
const nuevo = (regs, { falla = false, viejos = [] } = {}) => {
  const el = {}, msj = [], esc = [], espera = [], red = { caida: false };
  const c = vm.createContext({
    document: { getElementById: (i) => (el[i] ??= { value: '', classList: { add() {}, remove() {} } }) }, toast: (m) => msj.push(m), MA: { can: () => true }, maUser: null,
    todayKey: () => HOY, decimalToHora: String, horaToDecimal: Number, calcHorasExtra: () => 0, renderEvidencia() {}, refreshCurrentTab() {}, buscarColab: (id) => ({ id, nombre: 'ANA' }),
    window: { __db: { collection: () => ({ where: () => ({ get: (o) => new Promise((r, x) => espera.push(() => (falla && o?.source === 'server' ? x(new Error('red')) : r({ docs: (falla ? viejos : regs).map((d) => ({ id: d.id, data: () => d })) })))) }), doc: (id) => ({ id }) }),
      runTransaction: async (f) => { if (red.caida) throw new Error('red'); return f({
        get: async (ref) => { const d = regs.find((x) => x.id === ref.id); return { exists: !!d, data: () => { const { id, ...resto } = d; return resto; } }; },
        set: (ref, d, o) => { esc.push({ id: ref.id, d, merge: !!o?.merge }); },
      }); } } },
  });
  vm.runInContext('let editRegData=null,todayRegs=[];\n' + ['huellaReg', 'loadRegsByFecha', 'openEditReg', 'fillEditModal', 'closeEditReg', 'saveEditReg'].map(de).join('\n'), c);
  const listo = async () => { espera.splice(0).forEach((f) => f()); await new Promise((r) => setTimeout(r, 5)); };
  return { c, el, msj, esc, listo, red };
};
const R = { id: 'AST-P1-' + HOY, colabId: 'P1', fecha: HOY, estado: 'A', horaEntrada: 8.5, horaSalida: 17, observacion: '' };

let p = nuevo([R]);
p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.c.saveEditReg();
t('no guarda antes de cargar', p.esc.length === 0 && /Espera/.test(p.msj[0]));
await p.listo(); t('carga el marcaje que llegó después de abrir la página', p.el['edit-reg-entrada'].value === '8.5');
p.el['edit-reg-obs'].value = 'nota'; await p.c.saveEditReg();
t('una observación conserva las horas', p.esc.length === 1 && p.esc[0].merge && p.esc[0].d.horaEntrada === 8.5 && p.esc[0].d.horaSalida === 17 && p.esc[0].d.observacion === 'nota');

p = nuevo([R]); p.c.openEditReg(null, 'P1', 'ANA', '', HOY); await p.listo(); await p.c.saveEditReg();
t('«Registrar» sobre quien ya marcó edita su registro', p.esc[0].id === R.id && p.esc[0].merge && p.esc[0].d.horaEntrada === 8.5);
p = nuevo([]); p.c.openEditReg(null, 'P2', 'BETO', '', HOY); await p.listo(); p.el['edit-reg-entrada'].value = '9'; await p.c.saveEditReg();
t('registro nuevo', p.esc[0].id === 'AST-P2-' + HOY && p.esc[0].d.horaEntrada === 9);
p = nuevo([]); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.listo(); await p.c.saveEditReg();
t('registro eliminado: no se recrea', p.esc.length === 0 && /ya no existe/.test(p.msj[0]));
p = nuevo([R], { falla: true, viejos: [{ ...R, horaSalida: null }] }); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.listo(); await p.c.saveEditReg();
t('sin conexión: no usa la copia antigua, avisa y no guarda', p.esc.length === 0 && /conexión/.test(p.msj[0]));
const R2 = { ...R, id: 'AST-P2-' + HOY, colabId: 'P2', horaEntrada: 10 };
p = nuevo([R, R2]); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); p.c.openEditReg(R2.id, 'P2', 'BETO', '', HOY); await p.listo();
t('abrir otro mientras carga: queda el último', p.el['edit-reg-entrada'].value === '10' && p.el['edit-reg-id'].value === R2.id);

// ── Marcajes que llegan con la ventana abierta ──
let regs = [{ ...R, horaSalida: null }]; p = nuevo(regs); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.listo();
p.el['edit-reg-obs'].value = 'nota'; regs[0] = { ...regs[0], horaSalida: 17, marcajeSalida: { hora: '17:02' } }; await p.c.saveEditReg();
t('salida marcada mientras se edita: no se pisa', p.esc.length === 0 && /cambió mientras/.test(p.msj[0]));
t('muestra la salida nueva y conserva lo escrito', p.el['edit-reg-salida'].value === '17' && p.el['edit-reg-obs'].value === 'nota');
await p.c.saveEditReg(); t('al guardar otra vez quedan las dos cosas', p.esc.length === 1 && p.esc[0].d.horaSalida === 17 && p.esc[0].d.observacion === 'nota');
regs = []; p = nuevo(regs); p.c.openEditReg(null, 'P1', 'ANA', '', HOY); await p.listo(); p.el['edit-reg-estado'].value = 'F';
regs.push(R); await p.c.saveEditReg(); t('marcó mientras se le ponía falta: no se pisa', p.esc.length === 0 && p.el['edit-reg-entrada'].value === '8.5' && p.el['edit-reg-id'].value === R.id);
regs = [R]; p = nuevo(regs); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.listo(); regs.pop(); await p.c.saveEditReg();
t('eliminado mientras se edita: no se recrea', p.esc.length === 0 && /ya no existe/.test(p.msj[0]));
regs = [{ ...R, marcajeEntrada: { hora: '08:31', sede: 'X' } }]; p = nuevo(regs); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.listo();
regs[0] = Object.fromEntries(Object.entries(regs[0]).reverse()); p.el['edit-reg-estado'].value = 'DM'; await p.c.saveEditReg();
t('mismo contenido en otro orden: guarda, y un descanso reemplaza el registro', p.esc.length === 1 && !p.esc[0].merge);

p = nuevo([R]); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.listo(); await Promise.all([p.c.saveEditReg(), p.c.saveEditReg()]);
t('doble guardado: una sola escritura y un solo aviso', p.esc.length === 1 && p.msj.length === 1 && /guardado/.test(p.msj[0]));
p = nuevo([R]); p.c.openEditReg(R.id, 'P1', 'ANA', '', HOY); await p.listo(); p.red.caida = true; await p.c.saveEditReg(); p.red.caida = false; await p.c.saveEditReg();
t('tras un error se puede volver a guardar', /Error/.test(p.msj[0]) && p.esc.length === 1);

console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
