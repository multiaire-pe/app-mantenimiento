// El marcaje del bot no pisa una edición web hecha a la vez. Usa el código real del bot contra un Firestore en memoria
// que, como el verdadero, repite la transacción si el documento cambió entre la lectura y la escritura.
import { registrarMarcaje, corregirSedeMarcaje } from '../api/_lib/asistencia_registros.js';
let ok = 0, mal = 0;
const t = (n, c, e = '') => { if (c) ok++; else { mal++; console.log('✗', n, e); } };
const FECHA = '2026-12-28', ID = `AST-P1-${FECHA}`, REG = 'asistencia_registros';
const copia = (x) => JSON.parse(JSON.stringify(x));

function mundo(regs = {}) {
  const docs = new Map(Object.entries(regs).map(([id, d]) => [`${REG}/${id}`, { v: 1, d }]));
  const w = { docs, intentos: 0, enMedio: null, reg: (id = ID) => docs.get(`${REG}/${id}`)?.d };
  const pon = (k, d, o) => { const a = docs.get(k); docs.set(k, { v: (a?.v || 0) + 1, d: o?.merge ? { ...a?.d, ...copia(d) } : copia(d) }); };
  w.edita = (d, id = ID) => pon(`${REG}/${id}`, d, { merge: true });
  w.borra = (id = ID) => docs.delete(`${REG}/${id}`);
  const ref = (c, id) => ({ k: `${c}/${id}`, set: async (d, o) => pon(`${c}/${id}`, d, o) });
  w.db = {
    collection: (c) => ({ doc: (id) => ref(c, id), where: (campo, _op, val) => ({ get: async () => ({ docs: [...docs].filter(([k, x]) => k.startsWith(c + '/') && x.d[campo] === val).map(([k, x]) => ({ id: k.slice(c.length + 1), data: () => copia(x.d) })) }) }) }),
    runTransaction: async (fn) => {
      for (;;) {
        w.intentos++;
        const leidos = [], ops = [];
        const res = await fn({ get: async (r) => { const x = docs.get(r.k); leidos.push([r.k, x?.v]); return { exists: !!x, data: () => x && copia(x.d) }; }, set: (r, d, o) => ops.push([r.k, d, o]) });
        const f = w.enMedio; w.enMedio = null; if (f) f();
        if (leidos.some(([k, v]) => docs.get(k)?.v !== v)) continue;
        ops.forEach((o) => pon(...o));
        return res;
      }
    },
  };
  return w;
}
const tecnico = { id: 'P1', nombre: 'TÉCNICO', cargo: 'TECNICO' }, sede = { idTienda: 'S1', sede: 'ATE', cliente: 'RIPLEY' };
const ubic = { lat: 1, lng: 2, distancia: 10, radio: 500, dentro: true, valida: true };
const marca = (tipo, hora, x = {}) => ({ tipo, tecnico, fecha: FECHA, horaDecimal: hora, horaExacta: '', ts: 'T', sede, ubic, fueraDePlan: false, ...x });
const entrada = { id: ID, colabId: 'P1', fecha: FECHA, horaEntrada: 8, horaSalida: null, estado: 'A', observacion: '', marcajeEntrada: { sede: 'ATE', canal: 'TELEGRAM', hora: '08:00', ts: 'T' } };

{ const w = mundo({ [ID]: entrada });
  w.enMedio = () => w.edita({ horaEntrada: 8.5, observacion: 'Corregido por la oficina' });
  const r = await registrarMarcaje(marca('SALIDA', 18), { db: w.db });
  t('la salida conserva la corrección hecha a la vez', r.ok && w.reg().horaEntrada === 8.5 && w.reg().horaSalida === 18 && w.reg().observacion === 'Corregido por la oficina', JSON.stringify(w.reg()));
  t('la transacción se repitió una vez', w.intentos === 2); }
{ const w = mundo({ [ID]: entrada });
  w.enMedio = () => w.edita({ horaSalida: 17 });
  const r = await registrarMarcaje(marca('SALIDA', 18), { db: w.db });
  t('si la oficina ya puso la salida, el bot no la cambia', !r.ok && r.error === 'ya_salida' && w.reg().horaSalida === 17); }
{ const w = mundo({ [ID]: entrada });
  w.enMedio = () => w.borra();
  const r = await registrarMarcaje(marca('SALIDA', 18), { db: w.db });
  t('si el registro se borró, la salida no lo revive', !r.ok && r.error === 'sin_entrada' && !w.reg()); }
{ const w = mundo();
  w.enMedio = () => w.edita({ ...entrada, horaEntrada: 7.5 });
  const r = await registrarMarcaje(marca('ENTRADA', 8), { db: w.db });
  t('dos entradas a la vez: queda la primera', !r.ok && r.error === 'ya_entrada' && r.existing.horaEntrada === 7.5 && w.reg().horaEntrada === 7.5); }
{ const w = mundo();
  const r = await registrarMarcaje(marca('ENTRADA', 8, { selfie: { base64: 'AA' } }), { db: w.db });
  t('entrada nueva con id fijo y su foto', r.ok && r.id === ID && w.reg().id === ID && w.docs.get(`asistencia_registros_fotos/${ID}`).d.fotoEntrada.startsWith('data:image/jpeg')); }
{ const w = mundo({ viejo: { ...entrada, id: 'viejo' } });
  const r = await registrarMarcaje(marca('SALIDA', 18), { db: w.db });
  t('un registro con otro id se actualiza, no se duplica', r.id === 'viejo' && w.reg('viejo').horaSalida === 18 && !w.reg()); }
{ const w = mundo({ [ID]: { ...entrada, observacion: 'Telegram · ⚠️ fuera de plan' } });
  w.enMedio = () => w.edita({ horaSalida: 18 });
  const r = await corregirSedeMarcaje({ colabId: 'P1', fecha: FECHA, tipo: 'ENTRADA', sede: { ...sede, sede: 'LURIN' }, ubic, fueraDePlan: false }, { db: w.db });
  t('corregir la sede conserva lo demás y rehace la nota', r.ok && w.reg().horaSalida === 18 && w.reg().marcajeEntrada.sede === 'LURIN' && w.reg().marcajeEntrada.hora === '08:00' && w.reg().observacion === ''); }
{ const w = mundo({ [ID]: entrada });
  w.enMedio = () => w.edita({ observacion: 'Vino en taxi' });
  await corregirSedeMarcaje({ colabId: 'P1', fecha: FECHA, tipo: 'ENTRADA', sede, ubic, fueraDePlan: true }, { db: w.db });
  t('corregir la sede no pisa un comentario', w.reg().observacion === 'Vino en taxi' && w.reg().marcajeEntrada.fueraDePlan === true); }
console.log(`${ok} ok · ${mal} mal`);
process.exit(mal ? 1 : 0);
