// Si falla el guardado de la criticidad, los pesos en memoria no cambian. Ejecuta la función real de operatividad.html.
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../operatividad.html', import.meta.url), 'utf8');
const fn = html.match(/async function saveCriticidad\(\)\{[\s\S]*?\n\}/)[0];
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log(`✗ ${n}`); } };
async function guardar(falla) {
  const criticidad = { UMA: 3 }, escrito = [], avisos = [];
  const document = { getElementById: () => ({}), querySelectorAll: () => [{ value: '5', dataset: { tipo: 'UMA' } }, { value: '9', dataset: { tipo: 'SPLIT' } }] };
  const db = { batch: () => ({ set: (r, d) => escrito.push(d), commit: async () => { if (falla) throw new Error('sin red'); } }), collection: () => ({ doc: (id) => id }) };
  await new Function('criticidad', 'document', 'db', 'canEditCriticidad', 'toast', 'closeModal', 'renderAll', `${fn}; return saveCriticidad();`)(
    criticidad, document, db, () => true, (m, tipo) => avisos.push(tipo), () => {}, () => {});
  return { criticidad, escrito, avisos };
}
const mala = await guardar(true), buena = await guardar(false);
t('si falla, los pesos no cambian', JSON.stringify(mala.criticidad) === '{"UMA":3}' && mala.avisos[0] === 'err');
t('si guarda, los pesos se actualizan', JSON.stringify(buena.criticidad) === '{"UMA":5,"SPLIT":3}' && buena.avisos[0] === 'ok');
t('escribe lo mismo que muestra', JSON.stringify(buena.escrito) === '[{"tipo":"UMA","peso":5},{"tipo":"SPLIT","peso":3}]');
console.log(`${ok} ok · ${mal} mal`);
if (mal) process.exit(1);
