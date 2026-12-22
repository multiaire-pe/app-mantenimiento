// Mantenimiento «Por sede»: el selector Cliente acota la lista de sedes. Ejecuta el código REAL.
// Uso: node tests/mtto_cliente_sede.test.mjs
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../mantenimiento_multiaire.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let ok = 0, mal = 0; const t = (n, c, e = '') => { if (c) ok++; else { mal++; console.log('✗', n, e); } };
const i = html.indexOf('let currentCliente ='), j = html.indexOf('async function loadInventario', i), cod = html.slice(i, j);
function montar(equipos, tab = 'checklist') {
  const el = {}; const nodo = (id) => (el[id] = el[id] || { style: {}, options: [], value: '', _h: '',
    set innerHTML(v) { this._h = v; this.options = [...v.matchAll(/<option value="([^"]*)"/g)].map((m) => ({ value: m[1] })); }, get innerHTML() { return this._h; }, appendChild(o) { this.options.push(o); } });
  const cambios = [];
  const api = new Function('document', 'allEquipos', '_actEsc', 'sedeEfectiva', 'TABS_GLOBALES', 'tabActivo', 'onSedeChange',
    `let currentSede='X', sedeEquipos=[1];\n${cod}\nreturn { poblarClientes, poblarSedes, onClienteChange, aplicarVistaCliente, get sede(){return currentSede}, get n(){return sedeEquipos.length} };`)(
    { getElementById: nodo, createElement: () => ({}) }, equipos, (x) => x, (s, c) => (c !== 'RIPLEY' && s === 'MIRAFLORES' ? `${s} (${c})` : s), ['global', 'historial'], () => tab, () => cambios.push(nodo('selSede').value));
  return { api, el: nodo, cambios };
}
const eq = [{ cliente: 'RIPLEY', sede: 'PRIMAVERA' }, { cliente: 'RIPLEY', sede: 'MIRAFLORES' }, { cliente: 'TOTTUS', sede: 'MIRAFLORES' }, { cliente: 'TOTTUS', sede: 'ANGAMOS OP' }, { sede: 'ATOCONGO' }];
const sedes = (m) => m.el('selSede').options.map((o) => o.value).filter(Boolean).join();
{
  const m = montar(eq); m.api.poblarClientes(); m.api.poblarSedes();
  t('arranca en RIPLEY y lista solo sus sedes', m.el('selCliente').value === 'RIPLEY' && sedes(m) === 'ATOCONGO,MIRAFLORES,PRIMAVERA', sedes(m));
  t('con dos clientes se muestra', m.el('grpCliente').style.display === '');
  m.el('selCliente').value = 'TOTTUS'; m.api.onClienteChange();
  t('TOTTUS: sus sedes, con clave propia en la compartida', sedes(m) === 'ANGAMOS OP,MIRAFLORES (TOTTUS)', sedes(m));
  t('cambiar de cliente deja sin sede elegida', m.api.sede === '' && m.api.n === 0 && m.cambios.join() === '');
  t('y avisa el cambio de sede una vez', m.cambios.length === 1);
}
{ const m = montar(eq, 'global'); m.api.poblarClientes(); t('en Global no aparece', m.el('grpCliente').style.display === 'none'); }
{ const m = montar(eq.slice(0, 2)); m.api.poblarClientes(); t('con un solo cliente no aparece', m.el('grpCliente').style.display === 'none'); }
{
  // Quedarse sin sede mientras una carga viaja: esa carga queda descartada y nada sigue en «Cargando…»
  const f = html.slice(html.indexOf('function onSedeChange() {'), html.indexOf('function onPeriodoChange() {'));
  const r = new Function('document', 'showEmpty', 'refrescarTabSede', `let currentSede='A', chkBusqueda, chkTipo, chkEstado, _periodoReq=7, _periodoCargando=true, _auxCargando=true, _periodoError=true;\n${f}\nonSedeChange(); return { _periodoReq, libre: !_periodoCargando && !_auxCargando && !_periodoError };`)(
    { getElementById: () => ({ value: '', style: {} }) }, () => {}, () => {});
  t('sin sede: la carga anterior se descarta y no bloquea', r._periodoReq === 8 && r.libre);
}
t('el panel abre ya en Global, sin mostrar antes los controles de sede', /class="sidebar sb-vista-global" id="sidebar"/.test(html) && /class="tab-view active" id="tab-global"/.test(html));
t('orden del panel: Por sede/Global, Cliente, Sede, Período', ['id="modoSede"', 'id="grpCliente"', 'id="selSede"', 'id="selPeriodo"'].map((x) => html.indexOf(x)).every((p, i, a) => p > 0 && (!i || p > a[i - 1])));
t('el cambio de vista actualiza el selector', /sb-vista-global', global\);\s*aplicarVistaCliente\(global\);/.test(html));
t('sin rastro de Programación ni de períodos T1, T2…', !/programacion|PROG\.|CLIENTES_TRIMESTRALES|mtto_periodos|btnNuevoPeriodo/i.test(html));
console.log(`${ok} ok · ${mal} mal`); process.exit(mal ? 1 : 0);
