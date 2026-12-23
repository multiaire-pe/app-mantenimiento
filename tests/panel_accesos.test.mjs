// Gestión de accesos: el panel está copiado en cada módulo; este test evita que una copia se quede atrás.
import fs from 'node:fs';
let ok = 0, mal = 0;
const t = (n, c) => { if (c) ok++; else { mal++; console.log('✗', n); } };
const raiz = new URL('../', import.meta.url);
const mods = fs.readdirSync(raiz).filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(new URL(f, raiz), 'utf8')]).filter(([, h]) => h.includes('function openAccessPanel('));
t('están los 11 módulos', mods.length === 11);
for (const [f, h] of mods) {
  const abrir = h.slice(h.lastIndexOf('function openAccessPanel(')).split(/\r?\n\}/)[0];   // la última definición es la que rige
  t(f + ': solo super admin', /if ?\(!MA\.isSuperAdmin\(\)\)/.test(abrir));
  t(f + ': avisa si no cargan los usuarios', /catch ?\((function\()?e\)[\s\S]*(toast|alert)\('/.test(abrir));
  const i = h.search(/id="(ma-new-email|new-user-email)" placeholder="nuevo@/);
  t(f + ': la fila de alta baja de línea en el celular', i > 0 && /flex-wrap:wrap/.test(h.slice(h.lastIndexOf('<div style="display:flex', i), i)));
}
console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
