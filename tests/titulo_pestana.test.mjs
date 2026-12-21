// La pestaña del navegador siempre dice solo «MultiAire», sin nombrar el módulo (pedido de José, 2026-12-21).
// Las ventanas de impresión/PDF que se generan con su propio <title> no cuentan: ese título nombra el archivo.
import { readFileSync, readdirSync } from 'node:fs';
let ok = 0, mal = 0;
for (const f of readdirSync('.').filter((n) => n.endsWith('.html'))) {
  const cabeza = readFileSync(f, 'utf8').split('\n').slice(0, 15).join('\n');
  const m = cabeza.match(/<title>([^<]*)<\/title>/);
  if (!m) continue;
  if (m[1] === 'MultiAire') { ok++; } else { mal++; console.log(`✗ ${f}: «${m[1]}»`); }
}
console.log(`${ok} ok · ${mal} mal`);
if (mal) process.exit(1);
