// Un respaldo con datos ilegibles no borra ni pisa nada, y borrar un comprobante no aparenta éxito si falla.
// Ejecuta el código real de configuracion.html y comprobantes.html contra un Firestore en memoria.
import { readFileSync } from 'node:fs';
const leer = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const conf = leer('configuracion.html'), comp = leer('comprobantes.html'), prov = leer('proveedores.html');
let ok = 0, mal = 0;
const t = (n, c, e = '') => { if (c) ok++; else { mal++; console.log('✗', n, e); } };
const tramo = (h, a, b) => h.slice(h.indexOf(a), h.indexOf(b, h.indexOf(a)));
const celda = v => '"' + (typeof v === 'string' ? v : JSON.stringify(v)).replace(/"/g, '""') + '"';

const codigo = tramo(conf, 'const COLS_JSON', 'async function confirmImport()') + conf.match(/async function confirmImport\(\) \{[\s\S]*?\n\}\n/)[0];
async function importar(modo, files, bd) {
  const log = [];
  const nodo = () => ({ style: {}, appendChild: p => log.push(p.textContent), scrollTop: 0, scrollHeight: 0 });
  const document = { querySelector: () => ({ value: modo }), getElementById: nodo, createElement: () => ({}) };
  const col = c => (bd[c] = bd[c] || {});
  const batch = () => { const ops = []; return {
    delete: r => ops.push(() => delete col(r.c)[r.id]),
    set: (r, d, o) => { if (!r.id) throw new Error('sin id'); ops.push(() => { col(r.c)[r.id] = o && o.merge ? { ...col(r.c)[r.id], ...d } : d; }); },
    commit: async () => ops.forEach(f => f()) }; };
  const lee = async c => { const docs = Object.entries(col(c)).map(([id, d]) => ({ id, ref: { c, id }, data: () => d })); return { docs, size: docs.length, forEach: f => docs.forEach(f) }; };
  const db = { batch, collection: c => ({ get: () => lee(c), doc: id => ({ c, id }) }) };
  const fb = { writeBatch: batch, doc: (_, c, id) => ({ c, id }), collection: (_, c) => c, getDocs: lee };
  await new Function('pendingImport', 'MA', 'toast', 'document', 'confirm', 'revisarFotosZip', 'window', 'FOTOS_IMG_COL', 'setTimeout', 'borrarSobrantes', `${codigo}; return confirmImport();`)(
    { files, fotosImg: [] }, { can: () => true }, () => {}, document, () => true, async () => new Set(), { __db: db, __fb: fb }, 'mantenimiento_fotos_img', () => {}, async () => {});
  return log;
}
const base = () => ({ config_recordatorios: { default: { entrada: '08:00' } }, mtto_periodo_activo: { ATE: { periodo: 'NOV-DIC' } }, mantenimiento: { 'ATE|NOV-DIC|2026': { clave: 'ATE|NOV-DIC|2026', seleccionados: { E1: true }, tareaStatus: { E1: { Limpieza: true } } } }, compras: { c1: { total: 5 } } });
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

for (const modo of ['replace', 'merge']) {
  for (const [n, files] of [
    ['ajustes', { 'config_recordatorios.csv': 'ID,DATA\ndefault,"{mal"' }],
    ['avance de mantenimiento', { 'mantenimiento.csv': 'CLAVE,SELECCIONADOS,TAREA_STATUS\nATE|NOV-DIC|2026,{},"{""E1"":"' }],
    ['personal de un bloque', { 'bd_bloques.csv': 'DOC_ID,PERSONAL,PERSONAL1\nB1,"[{""id""",{}' }],
    ['una lista donde va un objeto', { 'mtto_periodo_activo.csv': 'ID,DATA\nATE,[]' }],
  ]) {
    const bd = base(), log = await importar(modo, files, bd);
    t(`${modo}: ${n} ilegible no toca nada`, igual(bd, base()), JSON.stringify(bd));
    t(`${modo}: ${n} ilegible se avisa`, log.some(l => /No se importó nada/.test(l)), log.join(' / '));
  }
}
{
  const bd = base(), log = await importar('replace', { 'config_recordatorios.csv': `ID,DATA\ndefault,${celda({ entrada: '09:00' })}`,
    'mantenimiento.csv': `CLAVE,SELECCIONADOS,TAREA_STATUS\nATE|NOV-DIC|2026,${celda(JSON.stringify(JSON.stringify({ E2: true })))},${celda({ E2: { Limpieza: true } })}` }, bd);
  t('un respaldo sano se restaura', bd.config_recordatorios.default.entrada === '09:00' && bd.mantenimiento['ATE|NOV-DIC|2026'].tareaStatus.E2.Limpieza === true, log.join(' / '));
  t('una selección guardada como texto no se vacía', igual(bd.mantenimiento['ATE|NOV-DIC|2026'].seleccionados, { E2: true }));
  t('lo que no trae conserva los ajustes', bd.mtto_periodo_activo.ATE.periodo === 'NOV-DIC');
}
{
  const bd = base(); await importar('replace', { 'config_recordatorios.csv': `ID,DATA\n,${celda({ entrada: '09:00' })}` }, bd);
  t('una fila sin ID no deja la colección vacía', bd.config_recordatorios.default?.entrada === '08:00');
}

{
  const bd = base(), log = await importar('replace', { 'bd_bloques.csv': 'DOC_ID,PERSONAL,PERSONAL1\nB1,[],null' }, bd);
  t('un bloque antiguo con personal1 nulo se acepta', !!bd.bd_bloques.B1, log.join(' / '));
  t('«Reemplazar todo» sigue vaciando lo que el respaldo no trae', igual(bd.compras, {}));
}
{
  const bd = base(); await importar('replace', { 'bd_bloques.csv': 'DOC_ID,PERSONAL\nB1,[]\n,[]' }, bd);
  t('si la importación falla a mitad, lo que el respaldo no trae no se vacía', !!bd.compras.c1);
}
{
  const leidas = new Set([...conf.matchAll(/(?:JSON\.parse|_j5)\(r\.([A-Z_0-9]+)/g)].map(m => m[1])), cols = conf.match(/const COLS_JSON = \[(.*?)\]/)[1];
  t('toda columna que se lee como JSON se revisa antes', leidas.size >= 9 && [...leidas].every(c => cols.includes(`'${c}'`)), [...leidas].join());
}

// Borrar mientras el guardado inicial sigue en curso: no puede quedar la foto suelta.
{
  const bd = {}; let soltar; const espera = new Promise(r => soltar = r);
  const ref = (c, id) => ({ c, id, set: async d => { if (c === 'comprobantes') await espera; bd[c + '/' + id] = d; } });
  const db = { collection: c => ({ doc: (id = 'n1') => ref(c, id) }), batch: () => { const l = []; return { delete: r => l.push(r), commit: async () => l.forEach(r => delete bd[r.c + '/' + r.id]) }; } };
  await new Function('db', 'renderTable', 'document', 'toast', 'maUser', 'soltar', `${tramo(comp, 'let rows = [];', 'function setField(')}
    const alta = appendRow({}, 'x.jpg', 'data:foto'), baja = deleteRow('n1'); setTimeout(soltar, 5); return Promise.all([alta, baja]);`)(
    db, () => {}, { getElementById: () => ({ style: {} }) }, () => {}, null, soltar);
  t('borrar durante el guardado no deja la foto suelta', igual(bd, {}), JSON.stringify(bd));
}

async function borrar(falla) {
  const borrados = [], avisos = [];
  const db = { collection: c => ({ doc: id => c + '/' + id }), batch: () => { const l = []; return { delete: r => l.push(r), commit: async () => { if (falla) throw new Error('sin permiso'); borrados.push(...l); } }; } };
  const filas = await new Function('db', 'renderTable', 'document', 'toast', `const altas={};let rows=[{_id:'a'},{_id:'b'},{_id:'c'}];${tramo(comp, 'async function deleteRow(id){', 'function setField(')}; return deleteRow('b').then(()=>rows.map(r=>r._id).join(''));`)(
    db, () => {}, { getElementById: () => ({ style: {} }) }, (m, tipo) => avisos.push(tipo));
  return { filas, borrados, avisos };
}
const bien = await borrar(false), falla = await borrar(true);
t('borrar quita la fila, el registro y su foto', bien.filas === 'ac' && igual(bien.borrados, ['comprobantes/b', 'comprobantes_fotos/b']));
t('si el borrado falla, la fila vuelve a su lugar y se avisa', falla.filas === 'abc' && falla.avisos[0] === 'err');
t('la fecha de Escanear permite escribir la barra', /campo\(r, 'fecha', 'Fecha', 'DD\/MM\/AAAA'\)/.test(comp));
t('la fecha de una compra va escapada', !/<td>\$\{fmtFecha\(/.test(prov));
console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
