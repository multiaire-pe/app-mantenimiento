// Respaldo: todo archivo que se exporta se lista en pantalla y se vuelve a importar. Comprobantes: fechas que no existen.
import fs from 'node:fs';
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log('✗', n); } };
const leer = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const conf = leer('configuracion.html'), comp = leer('comprobantes.html');

const ajustes = ['config_recordatorios', 'mtto_periodo_activo'];
const exporta = [...[...conf.matchAll(/zip\.file\('([\w.]+\.csv)'/g)].map(m => m[1]), ...ajustes.map(a => a + '.csv')];
const espera = conf.match(/const expected = \[(.*?)\];/s)[1], lista = conf.slice(conf.indexOf('class="archivos"'), conf.indexOf('</ul>'));
for (const f of exporta) { t(f + ' se importa', espera.includes("'" + f + "'")); t(f + ' está en la lista', lista.includes('<li>' + f + '</li>')); }
for (const a of ajustes) t(a + ' se lee al exportar', conf.includes(`collection('${a}').get()`));
const nuevas = conf.match(/const NUEVAS = \[(.*?)\];/s)[1];
t('un ZIP anterior no vacía los ajustes', ajustes.every(a => !nuevas.includes(a)));

const iso = new Function(comp.slice(comp.indexOf('function parseFechaToISO('), comp.indexOf('async function appendRow(')) + 'return parseFechaToISO')();
for (const [de, a] of [['22/12/2026', '2026-12-22'], ['1/2/2026', '2026-02-01'], ['29/02/2028', '2028-02-29'], ['31/02/2026', ''], ['15/13/2026', ''], ['00/01/2026', ''], ['22/12/26', ''], ['', ''], [null, '']]) t(`fecha ${de}`, iso(de) === a);
t('el Historial busca los que no tienen fecha', /where\('fechaISO', '==', ''\)/.test(comp));
console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
