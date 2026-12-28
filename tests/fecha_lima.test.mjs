// La fecha de operatividad, de una observación y el día con que abre Itinerario son los de Lima, también después de las 7 p. m.
import { readFileSync } from 'node:fs';
import { hoyLima } from '../api/_lib/fecha.js';
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log(`✗ ${n}`); } };
const lee = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const web = lee('operatividad.html'), iti = lee('itinerario.html');
const enLaWeb = (html, iso) => {
  const codigo = html.match(/function hoyLima\(\)\{[^\n]*?\n/)[0];
  const Falso = class extends Date { static now() { return Date.parse(iso); } };
  return new Function('Date', `${codigo}; return hoyLima();`)(Falso);
};
const casos = [
  ['2026-12-28T23:59:00Z', '2026-12-28'], // 6:59 p. m. en Lima
  ['2026-12-29T00:30:00Z', '2026-12-28'], // 7:30 p. m.
  ['2026-12-29T04:59:00Z', '2026-12-28'], // 11:59 p. m.
  ['2026-12-29T05:00:00Z', '2026-12-29'], // medianoche
  ['2027-01-01T02:00:00Z', '2026-12-31'], // cambio de año
];
for (const [ahora, dia] of casos) {
  t(`operatividad ${ahora}`, enLaWeb(web, ahora) === dia);
  t(`itinerario ${ahora}`, enLaWeb(iti, ahora) === dia);
  t(`bot ${ahora}`, hoyLima(Date.parse(ahora)) === dia);
}
t('la web guarda hoyLima()', /async function saveOperatividadManual\(\)\{[\s\S]*?fecha=hoyLima\(\)/.test(web));
t('Itinerario abre en hoyLima()', iti.includes('const today = hoyLima();'));
t('Itinerario no toma el día en UTC', !/new Date\(\)\.toISOString\(\)\.slice\(0, ?10\)/.test(iti));
for (const f of ['api/_lib/operatividad.js', 'api/_lib/escritura.js']) {
  t(`${f} guarda hoyLima()`, lee(f).includes('const fecha = hoyLima();'));
  await import(`../${f}`).then(() => ok++, (e) => { mal++; console.log(`✗ ${f} no carga: ${e.message}`); });
}
console.log(`${ok} ok · ${mal} mal`);
if (mal) process.exit(1);
