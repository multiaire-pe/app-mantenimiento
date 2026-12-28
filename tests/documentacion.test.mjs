// La documentación sigue al código: colecciones, módulos y funciones están descritos, y no se publica en la web.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
let ok = 0, mal = 0;
const t = (nombre, bien) => { if (bien) ok++; else { mal++; console.log(`✗ ${nombre}`); } };
const lee = (f) => readFileSync(f, 'utf8');

const datos = lee('docs/DATABASE.md');
for (const [, c] of lee('firestore.rules').matchAll(/match \/([a-z_]+)\/\{doc\}/g))
  t(`docs/DATABASE.md no describe la colección ${c}`, datos.includes(`\`${c}\``));

const producto = lee('docs/PRD.md');
for (const f of readdirSync('.').filter((n) => n.endsWith('.html') && n !== 'import_whatsapp.html'))
  t(`docs/PRD.md no nombra ${f}`, producto.includes(`\`${f}\``));

const arquitectura = lee('docs/ARCHITECTURE.md');
for (const f of readdirSync('api').filter((n) => n.endsWith('.js')))
  t(`docs/ARCHITECTURE.md no nombra api/${f}`, arquitectura.includes(`\`api/${f}\``));

const pruebas = lee('docs/TESTING.md');
for (const f of readdirSync('tests').filter((n) => n.endsWith('.test.mjs')))
  t(`docs/TESTING.md no nombra ${f}`, pruebas.includes(`\`${f.replace('.test.mjs', '')}\``));

const agentes = lee('AGENTS.md');
for (const [, f] of agentes.matchAll(/`(docs\/[A-Z_]+\.md)`/g)) t(`AGENTS.md apunta a ${f}, que no existe`, existsSync(f));
t('CLAUDE.md carga AGENTS.md', lee('CLAUDE.md').includes('@AGENTS.md'));
t('AGENTS.md es corto (menos de 8 KB)', Buffer.byteLength(agentes) < 8192);

const fuera = lee('.vercelignore').split(/\r?\n/);
for (const f of ['docs/', 'AGENTS.md', 'CLAUDE.md', 'tests/', 'firestore.rules']) t(`.vercelignore excluye ${f}`, fuera.includes(f));

console.log(`${ok} ok · ${mal} mal`);
if (mal) process.exit(1);
