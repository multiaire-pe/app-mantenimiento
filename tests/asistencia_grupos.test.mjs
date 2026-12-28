// Lista de colaboradores en tres grupos, y sin faltas para quien no marca asistencia.
import fs from 'node:fs';
import vm from 'node:vm';
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log('✗', n); } };
const src = fs.readFileSync(new URL('../asistencia_multiaire.html', import.meta.url), 'utf8');
const fn = (firma) => { const i = src.indexOf(firma); if (i < 0) throw new Error('falta ' + firma); const f = src.slice(i); return f.slice(0, f.search(/\r?\n}\r?\n/) + 3); };
const linea = (ini) => src.split(/\r?\n/).find((l) => l.startsWith(ini));

const personal = [
  { id: 'A', nombre: 'ANA', activo: 'SI' }, { id: 'B', nombre: 'BETO', activo: 'NO' },
  { id: 'C', nombre: 'CARLA', activo: 'SI', regimenAsistencia: 'NO_MARCA' }, { id: 'D', nombre: 'DINO' },
];
const registros = [{ colabId: 'C', fecha: '2026-12-02', estado: 'A', horaEntrada: 8, horaSalida: 17 }];
const el = {};
const get = (id) => (el[id] ??= { value: '', innerHTML: '' });
const docs = (l) => ({ docs: l.map((x, i) => ({ id: 'r' + i, data: () => x })) });
const reg = { where: () => reg, get: async () => docs(registros) };
const ctx = vm.createContext({
  document: { getElementById: get }, toast: () => {}, console,
  window: { __db: { collection: (n) => (n === 'maestros_personal' ? { get: async () => docs(personal) } : reg) } },
  isFeriado: () => false, todayKey: () => '2026-12-10', decimalToHora: String,
  calcHorasExtra: () => 0, DIAS_CORTO: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
});
vm.runInContext(['let allColabs=[],colabsNoMarca=[];', linea('function escHtml'), linea('function escJs'),
  "const ico=()=>'';", linea('function fotoSrc'), fn('function avatarHtml('), linea('function personaHtml'), linea('const ESTADOS_REG'), linea('function badgeEstado'), linea('function horaHtml'), linea('function heHtml'), linea('const TECLA'), fn('function getHeValue('), linea('function heAusencia'), linea('function periodosDe'), linea('function fueraDeVigencia'), fn('function motivoFuera('), linea('function buscarColab'), linea('function cuentaFalta'),
  fn('async function loadColabs('), fn('function populateColabSelects('), fn('async function loadVistaES(')].join('\n'), ctx);

await vm.runInContext('loadColabs()', ctx);
const grupos = Object.fromEntries([...get('es-colab').innerHTML.matchAll(/<optgroup label="([^"]+)">(.*?)<\/optgroup>/g)].map((m) => [m[1], [...m[2].matchAll(/value="(\w+)"/g)].map((x) => x[1]).join()]));
t('activos (sin campo «activo» cuenta como activo)', grupos['Activos'] === 'A,D');
t('inactivos', grupos['Inactivos'] === 'B');
t('no marcan', grupos['No marcan asistencia'] === 'C');
t('misma lista en Historial', get('hist-colab').innerHTML === get('es-colab').innerHTML);
t('«Todos» sigue primero', get('es-colab').innerHTML.startsWith('<option value="">Todos</option>'));
t('quien no marca queda fuera de los conteos', vm.runInContext('allColabs.map(c=>c.id).join()', ctx) === 'A,B,D');

const ver = async (id) => { get('es-desde').value = '2026-12-01'; get('es-hasta').value = '2026-12-04'; get('es-colab').value = id; await vm.runInContext('loadVistaES()', ctx); return get('es-content').innerHTML; };
const faltas = (h) => (h.match(/badge-ausente/g) || []).length;
const c = await ver('C');
t('no marca: se ve su registro', c.includes('CARLA') && c.includes('badge-fuera'));
t('no marca: sin faltas', faltas(c) === 0);
t('activo sin registros: 4 faltas', faltas(await ver('A')) === 4);
t('inactivo se puede consultar', (await ver('B')).includes('BETO'));
const todos = await ver('');
t('«Todos» = solo activos que marcan', todos.includes('ANA') && todos.includes('DINO') && !todos.includes('BETO') && !todos.includes('CARLA'));
registros.push({ colabId: 'C', fecha: '2026-12-03', estado: 'F' });
t('una F puesta a mano sí se ve', faltas(await ver('C')) === 1);
personal[2].nombre = "O'NEILL \\ X"; await vm.runInContext('loadColabs()', ctx);
const on = (await ver('C')).match(/onclick="(openEditReg\([^"]*\))"/)[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&');
let nombre; vm.runInNewContext(on, { openEditReg: (_r, _c, n) => { nombre = n; } });
t('un nombre con apóstrofo abre la edición', nombre === "O'NEILL \\ X");
t('ningún onclick usa escHtml en el nombre', !/openEditReg\([^"]*escHtml/.test(src));
t('PDF y Excel aplican la misma regla', (src.match(/if\(f<=hoy&&cuentaFalta\(c\)\)return\{ausente:true/g) || []).length === 2);

console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
