// Fotos de Mantenimiento: datos en `mantenimiento_fotos` e imagen aparte en `mantenimiento_fotos_img` (mismo id).
// Ejecuta el código REAL de la app, los informes, el respaldo y el bot contra un Firestore en memoria.
// Uso: node tests/mtto_fotos.test.mjs
import fs from 'node:fs';
const leer = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const app = leer('mantenimiento_multiaire.html'), inf = leer('informes.html'), conf = leer('configuracion.html'), bot = leer('api/_lib/mtto.js'), reglas = leer('firestore.rules');

let ok = 0, mal = 0;
const t = (n, c, e = '') => { if (c) ok++; else { mal++; console.log('✗', n, e); } };
for (const [n, h] of [['app', app], ['informes', inf], ['configuracion', conf]])
  [...h.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].forEach((m) => { try { new Function(m[1]); ok++; } catch (e) { mal++; console.log('✗ script', n, e.message); } });
const tramo = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('no encontré: ' + a + ' … ' + b); return s.slice(i, j); };

const F = 'mantenimiento_fotos', I = 'mantenimiento_fotos_img', IMG = 'data:image/jpeg;base64,/9j/AAAA', IMG2 = 'data:image/png;base64,iVBORw0KGgoB';

// ── Firestore en memoria ──
function mundo(datos = {}) {
  const cols = {}; const de = (c) => (cols[c] = cols[c] || new Map());
  Object.entries(datos).forEach(([c, o]) => Object.entries(o).forEach(([id, d]) => de(c).set(id, d)));
  const w = { cols, lecturas: [], commits: [], falla: null, espera: null, seq: 0 };
  const snapDe = (c, id) => { const d = de(c).get(id); return { id, ref: ref(c, id), exists: !!d, data: () => d }; };   // inmutable, como el real
  const ref = (c, id) => ({ c, id, get: async () => { w.lecturas.push(c + '/' + id); if (w.falla) throw new Error(w.falla); return snapDe(c, id); } });
  const consulta = (c, fil = [], lim = Infinity, desde = null) => ({
    where: (f, _o, v) => consulta(c, [...fil, [f, v]], lim, desde), orderBy: () => consulta(c, fil, lim, desde),
    limit: (n) => consulta(c, fil, n, desde), startAfter: (d) => consulta(c, fil, lim, d.id), select: () => consulta(c, fil, lim, desde),
    doc: (id) => ref(c, id || 'N' + (++w.seq)),
    get: async () => {
      w.lecturas.push(c); if (w.espera) await w.espera; if (w.falla) throw new Error(w.falla);
      const docs = [...de(c).keys()].sort().filter((id) => (desde == null || id > desde) && fil.every(([f, v]) => de(c).get(id)[f] === v)).slice(0, lim).map((id) => snapDe(c, id));
      return { docs, size: docs.length };
    },
  });
  w.db = { collection: (c) => consulta(c), batch: () => {
    const ops = [];
    return { set: (r, d) => ops.push(['set', r, d]), delete: (r) => ops.push(['del', r]), commit: async () => {
      if (w.falla) throw new Error(w.falla);
      w.commits.push({ n: ops.length, peso: ops.reduce((s, o) => s + (o[2] ? JSON.stringify(o[2]).length : 0), 0) });
      ops.forEach(([k, r, d]) => (k === 'set' ? de(r.c).set(r.id, d) : de(r.c).delete(r.id)));
    } };
  } };
  return w;
}

// ── App ──
function montarApp(w, host = 'app.multiaire.com.pe') {
  const el = {}; const nodo = (id) => (el[id] = el[id] || { id, style: {}, innerHTML: '', textContent: '' });
  const cod = app.match(/const _fotoSrc = [^\n]+/)[0] + '\n'
    + tramo(app, 'let fotosCount = {};', 'let planBadges') + tramo(app, 'let _fotosReq = 0;', 'function _ftComprimir')
    + tramo(app, 'const FOTOS_IMG =', '// Descarga todas las fotos') + tramo(app, 'async function ftAgregar', 'function ftLightbox')
    + tramo(app, 'const _sinFoto =', '\n');
  const entorno = { location: { hostname: host }, window: { __db: w.db }, document: { getElementById: nodo, querySelectorAll: () => [] }, MA: { can: () => true },
    firebase: { auth: () => ({ currentUser: { email: 'x@y' } }) }, toast: (m, k) => avisos.push([m, k]), actKey: (x) => x, _actEsc: (x) => x, _jsq: (x) => `'${x}'`,
    _ftComprimir: async (f) => f, refreshPendIfActive: () => { S.refrescos++; }, console: { warn() {} } };
  const avisos = [], S = { refrescos: 0 };
  const api = new Function(...Object.keys(entorno), `let currentSede='S', currentPeriodo='P', currentAnio='2026', sedeEquipos=[{eq_id:'E1',nombre:'Eq'}];\n${cod}
    return { loadFotosCounts, openFotosTarea, renderFotosTarea, closeFotosTarea, ftAgregar, ftBorrar, _sinFoto, sede:(s)=>{currentSede=s}, get count(){return fotosCount}, get estado(){return fotosEstado}, get fotos(){return _ftFotos} };`)(...Object.values(entorno));
  return { api, el: nodo, avisos, S };
}
const reg = (x = {}) => ({ clave: 'S|P|2026', eq_id: 'E1', tarea: 'A', ...x });
const tic = () => new Promise((r) => setTimeout(r, 5));
{
  // Descarga: abrir otra actividad mientras carga JSZip no mezcla sus fotos
  const zips = []; let cargar; const enlace = () => ({ click() {}, remove() {} }), win = {};
  class JSZip { constructor() { this.f = []; } file(n, d) { this.f.push([n, d]); } async generateAsync() { zips.push(this.f); return {}; } }
  const doc = { getElementById: () => ({}), body: { appendChild() {} }, head: { appendChild: (x) => { cargar = () => { win.JSZip = JSZip; x.onload(); }; } }, createElement: enlace };
  const d = new Function('window', 'document', 'JSZip', 'URL', 'setTimeout', `let _ftFotos=['${IMG}'], _ftCtx={eqId:'E1',tarea:'A'};\n${tramo(app, 'async function ftDescargarTodas', 'async function ftAgregar')}
    return { bajar: ftDescargarTodas, cambiar: () => { _ftFotos=['${IMG2}','${IMG2}']; _ftCtx={eqId:'E2',tarea:'B'}; } };`)(win, doc, JSZip, { createObjectURL: () => '', revokeObjectURL() {} }, () => {});
  const p = d.bajar(); d.cambiar(); cargar(); await p;
  t('la descarga lleva solo las fotos de la actividad en que se pidió', zips.length === 1 && zips[0].length === 1 && zips[0][0][0].startsWith('E1_A') && zips[0][0][1] === IMG.split(',')[1]);
}
{
  // Visor: cada foto aparece al llegar; una lenta o caída no frena a las demás
  const w = mundo({ [F]: { a: reg(), b: reg(), c: reg() }, [I]: { a: { foto: IMG }, b: { foto: IMG2 }, c: { foto: IMG } } });
  const col = w.db.collection; let soltar; const lenta = new Promise((r) => { soltar = r; });
  w.db.collection = (n) => { const q = col(n); return n !== I ? q : { ...q, doc: (id) => ({ ...q.doc(id), get: async () => { if (id === 'b') await lenta; if (id === 'c') throw new Error('red'); return q.doc(id).get(); } }) }; };
  const { api, el } = montarApp(w);
  api.openFotosTarea('E1', 'A'); await tic();
  t('la foto que llegó se ve aunque otra siga en camino', el('ft-img-0').innerHTML.includes(IMG) && !el('ft-img-1').innerHTML.includes('<img'));
  t('la que falla lo dice en su sitio', /No se pudo cargar/.test(el('ft-img-2').innerHTML));
  t('mientras faltan fotos no se ofrece descargar', el('ft-dl').style.display === 'none');
  soltar(); await tic();
  t('la lenta aparece al llegar', el('ft-img-1').innerHTML.includes(IMG2));
  t('con una caída no se ofrece un .zip incompleto', el('ft-dl').style.display === 'none');
  api.closeFotosTarea();
}
{
  const w = mundo({ [F]: { v: reg({ foto: IMG }), n: reg(), rota: reg() }, [I]: { n: { foto: IMG2 } } });
  const { api, el } = montarApp(w);
  t('antes del conteo no se afirma «Sin foto»', !api._sinFoto('E1', 'B'));
  await api.loadFotosCounts();
  t('cuenta las dos formas', api.count['E1|A'] === 3 && api.estado === 'listo');
  t('contar NO lee la colección de imágenes', !w.lecturas.some((l) => l.startsWith(I)));
  t('con el conteo: «Sin foto» solo donde no hay', api._sinFoto('E1', 'B') && !api._sinFoto('E1', 'A'));
  api.openFotosTarea('E1', 'A'); await tic();
  const h = el('ft-grid').innerHTML + [0, 1, 2].map((i) => el('ft-img-' + i).innerHTML).join('');
  t('muestra la imagen vieja y la nueva', h.includes(IMG) && h.includes(IMG2) && api.fotos.length === 2);
  t('la que trae imagen dentro no se busca aparte', !w.lecturas.includes(I + '/v'));
  t('sin imagen: se avisa y se puede borrar', /Imagen no disponible/.test(h) && h.includes("ftBorrar('rota')"));
  await api.ftBorrar('n'); await api.ftBorrar('v');
  t('borrar quita el registro y su imagen', !w.cols[F].has('n') && !w.cols[I].has('n') && !w.cols[F].has('v') && api.count['E1|A'] === 1);
  await api.ftAgregar({ files: [IMG, IMG2], value: 'x' });
  const nuevos = [...w.cols[F].keys()].filter((k) => k !== 'rota');
  t('subir: datos livianos + imagen con el mismo id', nuevos.length === 2 && nuevos.every((k) => !('foto' in w.cols[F].get(k)) && w.cols[I].get(k).foto));
  t('subir: registro e imagen en UN commit', w.commits.at(-1).n === 2 && api.count['E1|A'] === 3);
  w.falla = 'sin red'; const antes = w.cols[F].size;
  await api.ftAgregar({ files: [IMG], value: 'x' });
  t('si falla la subida no queda un registro suelto', w.cols[F].size === antes && api.count['E1|A'] === 3);
}
{
  const w = mundo(); const { api, S } = montarApp(w); w.falla = 'x';
  await api.loadFotosCounts();
  t('conteo fallido: estado error y nada «Sin foto»', api.estado === 'error' && !api._sinFoto('E1', 'A') && S.refrescos === 1);
}
{
  const w = mundo({ [F]: { n: reg() }, [I]: { n: { foto: IMG } } }); const { api, el } = montarApp(w);
  let soltar; w.espera = new Promise((r) => { soltar = r; });
  api.openFotosTarea('E1', 'A'); api.openFotosTarea('E1', 'B'); soltar(); await tic();
  t('la respuesta de la actividad anterior no pisa la abierta', !el('ft-grid').innerHTML.includes(IMG) && /Sin fotos de esta actividad/.test(el('ft-grid').innerHTML));
  api.openFotosTarea('E1', 'A'); api.sede('OTRA');
  await api.ftAgregar({ files: [IMG], value: '' });
  t('la foto queda en la sede donde se abrió, aunque cambien de sede', [...w.cols[F].values()].every((r) => r.clave === 'S|P|2026') && !api.count['E1|A']);
}
{
  const w = mundo(); const { api } = montarApp(w, 'multiaire-peru-app-develop.vercel.app');
  api.openFotosTarea('E1', 'A'); await api.ftAgregar({ files: [IMG], value: '' });
  const [id, d] = [...w.cols[F]][0];
  t('desde develop se guarda en las DOS formas (producción aún puede leer solo la vieja)', d.foto === IMG && w.cols[I].get(id).foto === IMG);
}
t('Pendientes no espera a las fotos', /Promise\.allSettled\(\[\s*loadPlanBadges\(\),[^\n]*\n\s*loadEjecuciones\(\),[^\n]*\n\s*\]\)/.test(app) && /\n  loadFotosCounts\(\);/.test(app));
const pend = tramo(app, 'function renderPendientes(){', 'const TAREA_ABREV');
t('sin el conteo no se dice «Sin pendientes»', pend.indexOf("!items.length && fotosEstado !== 'listo'") > 0 && pend.indexOf("!items.length && fotosEstado !== 'listo'") < pend.indexOf('<h3>Sin pendientes</h3>'));
t('el PDF de pendientes exige el conteo; WhatsApp no', /fotosEstado !== 'listo'/.test(tramo(app, 'function exportPendPDF(){', 'const now = new Date')) && !/fotosEstado/.test(tramo(app, 'function exportPendWhatsApp(){', 'function exportPendPDF')));

// ── Informes ──
{
  const w = mundo({ [I]: { n: { foto: IMG }, mala: { foto: 'http://x' } } });
  const cargar = new Function('db', `${inf.match(/const RE_FOTO = [^\n]+/)[0]}\n${inf.match(/const fotoValida = [^\n]+/)[0]}\n${tramo(inf, 'async function cargarImagenes', '\nlet inventario')}; return cargarImagenes;`)(w.db);
  const l = [{ id: 'v', foto: IMG2 }, { id: 'n' }, { id: 'mala' }, { id: 'nohay' }];
  await cargar(l); await cargar(l);
  t('informes: lee las dos formas y marca las que no tienen imagen', l[0].foto === IMG2 && l[1].foto === IMG && l[2].rota && !l[2].foto && l[3].rota);
  t('informes: cada imagen se pide una sola vez', w.lecturas.length === 3, w.lecturas.join());
  w.falla = 'sin red'; const f = { id: 'n' }; let lanzo = false;
  try { await cargar([f]); } catch (e) { lanzo = true; }
  t('informes: un fallo de lectura no se toma por «foto inexistente»', lanzo && !f.rota);
  t('informes: el documento espera las imágenes elegidas', /await cargarImagenes\(elegidas\)/.test(inf) && /const fs = elegidasDe\[/.test(inf));
}

// ── Bot ──
{
  const w = mundo();
  const guardar = new Function('getDb', 'periodoDeSesion', 'sedeEfectiva', `${tramo(bot, 'async function guardarFoto', '\n// ── Álbum')}; return guardarFoto;`)(() => w.db, () => ({ periodo: 'P', anio: 2026 }), (s) => s);
  const env = process.env.VERCEL_ENV; process.env.VERCEL_ENV = 'production';
  await guardar({ sede: 'S', eqId: 'E1', hechas: ['A'], fotoPos: 0 }, { nombre: 'ANA' }, '/9j/AAAA', 'image/jpeg', 'G1');
  process.env.VERCEL_ENV = 'preview';
  await guardar({ sede: 'S', eqId: 'E1', hechas: ['A'], fotoPos: 0 }, null, '/9j/AAAA', 'image/jpeg');
  if (env === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = env;
  const [[id, d], [id2, d2]] = [...w.cols[F]];
  t('bot fuera de producción: las dos formas', d2.foto === IMG && w.cols[I].get(id2).foto === IMG);
  t('bot: datos sin imagen + imagen aparte, en un commit', !('foto' in d) && d.tarea === 'A' && d.grupo === 'G1' && w.cols[I].get(id).foto === IMG && w.commits[0].n === 2);
}

// ── Respaldo: exportar → importar ──
{
  const datos = {}; for (let i = 0; i < 650; i++) datos['f' + String(i).padStart(4, '0')] = { foto: IMG + i };
  const w = mundo({ [I]: datos, [F]: { f0000: reg(), vieja: reg({ foto: IMG2 }), borrada: reg(), tardia: reg(), sin: reg() } }); const zip = {};
  // capturado antes de leer las imágenes: después borran «borrada» y llega la imagen de «tardia»
  const mttoFotoSnap = await w.db.collection(F).get(); w.cols[F].delete('borrada');
  const getImg = w.db.collection; w.db.collection = (c) => { const q = getImg(c); if (c !== I) return q; return { ...q, doc: (id) => (id === 'tardia' ? { get: async () => ({ exists: true, data: () => ({ foto: IMG }) }) } : q.doc(id)) }; };
  const util = tramo(conf, 'const FOTOS_IMG_COL', '// ── IMPORT BACKUP');
  const Asinc = Object.getPrototypeOf(async () => {}).constructor;
  const sinImg = await new Asinc('window', 'zip', 'firebase', 'mttoFotoSnap', util + tramo(conf, 'const mttoFotoHeaders', '// 14d2.') + 'return fotosSinImagen;')({ __db: w.db }, { file: (n, b) => { zip[n] = b; } }, { firestore: { FieldPath: { documentId: () => '__name__' } } }, mttoFotoSnap);
  w.db.collection = getImg;
  const csvDatos = zip[F + '.csv']; delete zip[F + '.csv'];
  const partes = Object.keys(zip);
  t('respaldo: imágenes en varios archivos', partes.join() === [1, 2, 3, 4].map((n) => `${I}_00${n}.csv`).join(), partes.join());
  const lineas = (await Promise.all(partes.map((p) => zip[p].text()))).flatMap((x) => x.split('\n').slice(1));
  t('respaldo: están todas, sin repetir', lineas.length === 651 && new Set(lineas).size === 651);
  t('respaldo: la foto borrada durante la captura no va; la que no tiene imagen se avisa', !csvDatos.includes('borrada') && /\ntardia,/.test(csvDatos) && csvDatos.includes(IMG2) && sinImg === 1, sinImg);

  const w2 = mundo({ [I]: { vieja: { foto: IMG }, ...datos } });
  const { borrarSobrantes, RE } = new Function('window', 'firebase', util + '; return { borrarSobrantes, RE: RE_FOTOS_IMG };')({ __db: w2.db }, { firestore: { FieldPath: { documentId: () => '__name__' } } });
  t('reemplazar: al final borra solo lo que sobra', await borrarSobrantes(I, new Set(Object.keys(datos))) === 1 && w2.cols[I].size === 650 && !w2.cols[I].has('vieja'));
  w2.cols[I].set('delbot', { foto: IMG }); w2.cols[F] = new Map([['delbot', reg()]]); w2.cols[I].set('suelta', { foto: IMG });
  t('reemplazar: la foto que el bot guardó durante la restauración conserva su imagen', await borrarSobrantes(I, new Set(Object.keys(datos)), F) === 1 && w2.cols[I].has('delbot') && !w2.cols[I].has('suelta'));
  t('la restauración limpia las imágenes mirando su registro', /borrarSobrantes\(FOTOS_IMG_COL, [^\n]*, 'mantenimiento_fotos'\)/.test(conf));
  w2.cols[I].delete('delbot'); w2.cols[F].clear();
  t('y sin nada que conservar, todo', await borrarSobrantes(I, new Set()) === 650 && w2.cols[I].size === 0);
  t('la importación reconoce esos archivos y no el de datos', partes.every((p) => RE.test(p)) && !RE.test(F + '.csv'));
  const parseCSV = new Function(tramo(conf, 'function parseCSV', '// Ejecuta una lista de operaciones') + '; return parseCSV;')();
  const revisar = new Function(util + '; return revisarFotosZip;')();
  const parte = (n, txt) => ({ name: `${I}_00${n}.csv`, async: async () => txt });
  const buenas = await Promise.all(partes.map(async (p) => ({ name: p, async: async () => zip[p].text() })));
  const lanza = async (imp) => { try { await revisar(imp, parseCSV); return false; } catch (e) { return true; } };
  t('importar: ZIP completo → solo queda fuera la que no tenía imagen', [...await revisar({ files: { [F + '.csv']: csvDatos }, fotosImg: buenas }, parseCSV)].join() === 'sin');
  t('importar: falta una parte o está dañada → se detiene antes de tocar datos', await lanza({ files: {}, fotosImg: [buenas[0], buenas[2]] }) && await lanza({ files: {}, fotosImg: [parte(1, 'basura')] }) && await lanza({ files: {}, fotosImg: [{ name: `${I}_001.csv`, async: async () => { throw new Error('crc'); } }] }));
  t('importar: imagen inutilizable o id inválido → ese registro no entra', [...await revisar({ files: { [F + '.csv']: `ID,FOTO\na,\nb/c,"${IMG}"\nd,data:image/\ne,"${IMG}"` }, fotosImg: [parte(1, 'ID,FOTO\na,data:image/')] }, parseCSV)].join() === 'a,b/c,d');
  t('importar: texto disfrazado de imagen → no entra', [...await revisar({ files: { [F + '.csv']: 'ID,FOTO\na,"data:image/png;base64,aG9sYQ=="' }, fotosImg: [] }, parseCSV)].join() === 'a');
  t('importar: un registro excluido tampoco pisa su imagen actual', /fotoUsable\(r\.FOTO\) && !fotosSinImg\.has\(r\.ID\)/.test(conf));
  const bloque = tramo(conf, '// Primero las imágenes y después', "if (pendingImport.files['inventario_fotos.csv'])");
  t('reemplazar: ningún borrado antes de escribir imágenes y registros', bloque.indexOf('borrarSobrantes(') > bloque.lastIndexOf('batchWrite(') && (bloque.match(/sinVaciar:true/g) || []).length === 2 && !/'mantenimiento_fotos'/.test(conf.match(/const NUEVAS = [^\n]+/)[0]));
  t('importar: ZIP viejo (imagen en el registro) → entra entero', (await revisar({ files: { [F + '.csv']: `ID,FOTO\na,"${IMG}"` }, fotosImg: [] }, parseCSV)).size === 0);
  const ci = tramo(conf, 'async function confirmImport', '\n// ── MAESTROS');
  t('importar: la revisión va antes del primer borrado', ci.indexOf('revisarFotosZip(') > 0 && ci.includes('.delete(') && ci.includes('batchWrite(') && ci.indexOf('revisarFotosZip(') < Math.min(ci.indexOf('.delete('), ci.indexOf('batchWrite(')));
  const batchWrite = new Function('mode', 'MA', 'window', '_commitOps', tramo(conf, 'async function batchWrite', '\n  try {') + '; return batchWrite;')('replace', { can: () => true },
    { __db: w2.db, __fb: { writeBatch: () => w2.db.batch(), doc: (_d, c, id) => w2.db.collection(c).doc(id), collection: (_d, c) => c, getDocs: (c) => w2.db.collection(c).get() } }, async () => { throw new Error('no debía vaciar'); });
  w2.commits.length = 0;
  for (const p of partes) await batchWrite(I, parseCSV(await zip[p].text()), (r) => ({ _docId: r.ID, foto: r.FOTO }), { sinVaciar: true });
  t('ida y vuelta: las mismas imágenes', w2.cols[I].size === 651 && Object.entries(datos).every(([k, v]) => w2.cols[I].get(k).foto === v.foto));
  w2.commits.length = 0;
  const grande = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(800000);
  await batchWrite(I, Array.from({ length: 30 }, (_, i) => ({ ID: 'g' + i })), (r) => ({ _docId: r.ID, foto: grande }), { sinVaciar: true });
  t('los lotes respetan el máximo de ~10 MB por commit', w2.commits.every((c) => c.peso < 9e6) && w2.commits.reduce((s, c) => s + c.n, 0) === 30, JSON.stringify(w2.commits));
  w2.commits.length = 0;
  await batchWrite('otra', Array.from({ length: 801 }, (_, i) => ({ ID: 'o' + i })), (r) => ({ _docId: r.ID, a: 1 }), { sinVaciar: true });
  t('y el máximo de 400 por cantidad, sin perder el resto', w2.commits.map((c) => c.n).join() === '400,400,1');
  t('todo CSV que se exporta y se sabe importar, se lee del ZIP', [...new Set([...conf.matchAll(/pendingImport\.files\['([^']+)'\]/g)].map((m) => m[1]))].every((f) => conf.match(/const expected = [^\n]+/)[0].includes(`'${f}'`)));
  t('ningún archivo del ZIP recibe un nombre como contenido', !/zip\.file\('[^']+',\s*'/.test(conf));
}

// ── Reglas ──
const regla = (c) => reglas.match(new RegExp(`match /${c}/\\{doc\\}\\s*\\{([^}]*)\\}`))?.[1].trim();
t('reglas: la imagen tiene el mismo permiso que su registro', regla(I) && regla(I) === regla(F));

console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
