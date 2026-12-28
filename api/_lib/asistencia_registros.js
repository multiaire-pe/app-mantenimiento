// Escritura de marcajes en asistencia_registros (origen WHATSAPP por compatibilidad; el canal real va en marcajeEntrada/Salida.canal).
// Replica EXACTAMENTE el upsert de asistencia_multiaire.html:
//   - 1 doc por (colabId, fecha); se localiza por query where fecha==fecha → find(colabId).
//   - ENTRADA crea el doc (o completa uno existente sin entrada); SALIDA hace set({...existing,horaSalida}).
//   - el doc guarda su propio `id`; heManual:false + horasExtra:null → la app calcula la HE.
// Extiende el doc con EVIDENCIA del bot (marcajeEntrada/marcajeSalida) y guarda la selfie en
// asistencia_registros_fotos (dataURL, colección aparte, igual criterio que las demás fotos).
import { getDb } from './firestore.js';
import { fmtDistancia } from './geo.js';

// Nombre del canal para los textos que ve el administrador. El bot es de Telegram (WhatsApp está apagado);
// `MINIAPP` es el marcaje con cámara en vivo desde la Mini App de Telegram.
const NOMBRE_CANAL = { MINIAPP: 'Mini App', TELEGRAM: 'Telegram' };

// Nota humana (columna Comentario de la app) SOLO cuando hay algo que revisar; si el marcaje
// es limpio (en el radio y en el plan), queda vacía como un registro normal.
function notaMarca(ubic, fueraDePlan, canal) {
  const partes = [];
  if (fueraDePlan) partes.push('fuera de plan');
  if (ubic && ubic.valida === false) partes.push('sede sin coordenadas');
  else if (ubic && ubic.dentro === false && ubic.distancia != null) partes.push(`fuera de radio (${fmtDistancia(ubic.distancia)})`);
  return partes.length ? `${NOMBRE_CANAL[canal] || NOMBRE_CANAL.TELEGRAM} · ⚠️ ${partes.join(' · ')}` : '';
}

// Reconoce una nota escrita por notaMarca().
const RE_NOTA_BOT = /^(Mini App|Telegram|WhatsApp) · ⚠️ /;

// Objeto de evidencia de un marcaje (entrada o salida).
function evidencia({ sede, ubic, fueraDePlan, horaExacta, ts, canal, gesto, codigo, retoSeg, precision }) {
  const extra = canal === 'MINIAPP'
    ? { canal: 'MINIAPP', gesto: gesto || '', codigo: codigo || '', retoSeg: retoSeg ?? null, precision: precision ?? null }
    : { canal: 'TELEGRAM' };
  return {
    ...extra,
    sedeId: sede?.idTienda || sede?.id || '',
    sede: sede?.sede || sede?.tienda || '',
    cliente: sede?.cliente || '',
    lat: ubic?.lat ?? null,
    lng: ubic?.lng ?? null,
    distancia: ubic?.distancia ?? null,
    radio: ubic?.radio ?? null,
    dentroRadio: ubic?.dentro ?? null,
    geovalidada: ubic?.valida !== false,   // false si la sede no tenía coords
    fueraDePlan: !!fueraDePlan,
    hora: horaExacta || '',
    ts: ts || '',
  };
}

// LÓGICA PURA (testeable): a partir del registro existente (o null) construye el doc a escribir.
// Devuelve { data } o { error } con error ∈ ya_entrada | sin_entrada | ya_salida | salida_antes.
export function construirRegistro(existing, m) {
  const { tipo, tecnico, fecha, horaDecimal, horaExacta, ts, sede, ubic, fueraDePlan, turnoNocturno, canal, gesto, codigo, retoSeg, precision } = m;
  const ev = evidencia({ sede, ubic, fueraDePlan, horaExacta, ts, canal, gesto, codigo, retoSeg, precision });
  const nota = notaMarca(ubic, fueraDePlan, canal);
  const autor = `wa:${tecnico?.id || 'desconocido'}`;

  if (tipo === 'ENTRADA') {
    if (existing && existing.horaEntrada != null) return { error: 'ya_entrada', existing };
    // Igual que la app (registrar ENTRADA): parte del existente pero FUERZA estado A + HE auto + obs
    // limpia. Así, si el día tenía un DM/Permiso/Falta, no arrastra su observación ni una HE manual.
    const data = {
      ...(existing || {}),
      colabId: tecnico.id,
      nombre: tecnico.nombre || existing?.nombre || '',
      cargo: tecnico.cargo || existing?.cargo || '',
      fecha,
      horaEntrada: horaDecimal,
      horaSalida: null,
      estado: 'A',
      observacion: nota || '',
      heManual: false,
      horasExtra: null,
      registradoPor: autor,
      timestamp: ts,
      origen: 'WHATSAPP',
      marcajeEntrada: ev,
    };
    delete data.marcajeSalida; // por si el existente traía una salida de otro contexto
    return { data };
  }

  // SALIDA
  if (!existing || existing.horaEntrada == null) return { error: 'sin_entrada' };
  if (existing.horaSalida != null) return { error: 'ya_salida' };
  // Turno nocturno (m.turnoNocturno === true, decisión explícita del CALLER — ver asistencia.js):
  // la salida llegó ya cruzada la medianoche y se está cerrando el registro de AYER, así que su hora
  // real (ej. 04:00 → 4.0) es NUMÉRICAMENTE menor que la de la entrada (ej. 22:00 → 22.0) sin que eso
  // sea un error — es al revés, es la señal esperada. Fuera de ese caso, salida <= entrada del MISMO
  // día sí es un error real (dato mal tipeado o mensaje repetido).
  if (!turnoNocturno && horaDecimal <= existing.horaEntrada) return { error: 'salida_antes' };
  const data = {
    ...existing,
    horaSalida: horaDecimal,
    observacion: nota || existing.observacion || '',
    timestamp: ts,
    // `origen` a nivel de registro solo es WHATSAPP si la ENTRADA también fue del bot (hay marcajeEntrada).
    // Si la entrada fue por app y la salida por el bot, se respeta el origen de la entrada; la salida-por-bot
    // queda evidenciada por marcajeSalida (la vista usa la presencia del marcaje, no este campo grueso).
    origen: existing.marcajeEntrada ? 'WHATSAPP' : (existing.origen || 'APP'),
    marcajeSalida: ev,
  };
  return { data };
}

// Registro de asistencia del colaborador para una fecha (o null). Para autodetectar entrada/salida.
export async function registroDelDia(colabId, fecha, deps = {}) {
  const db = deps.db || getDb();
  const snap = await db.collection('asistencia_registros').where('fecha', '==', fecha).get();
  const regs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return regs.find((r) => r.colabId === colabId) || null;
}

// Escribe el marcaje en Firestore (upsert por colabId+fecha). `deps` inyectable para tests.
export async function registrarMarcaje(m, deps = {}) {
  const db = deps.db || getDb();
  const fecha = m.fecha;
  const snap = await db.collection('asistencia_registros').where('fecha', '==', fecha).get();
  const previo = snap.docs.find((d) => d.data().colabId === m.tecnico.id);

  // Doc del día: el que ya exista (sea cual sea su id) o, si es nuevo, un id DETERMINÍSTICO por colab+fecha,
  // el mismo que usa asistencia_multiaire.html al crear: app y bot nunca duplican el registro.
  const regId = previo?.id || `AST-${m.tecnico.id}-${fecha}`;
  const ref = db.collection('asistencia_registros').doc(regId);
  // En transacción: si alguien lo edita en la web entre la lectura y la escritura, se vuelve a leer y se decide
  // con el dato nuevo. Solo se lee ESTE doc: así dos técnicos que marcan a la vez no se esperan.
  const { data, error, existing } = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const actual = s.exists ? { ...s.data(), id: regId } : null;
    const res = construirRegistro(actual, m);
    if (!res.error) tx.set(ref, { ...res.data, id: regId });
    return { ...res, existing: actual };
  });
  if (error) return { ok: false, error, existing };

  // Selfie (evidencia) en colección aparte, doc id = id del registro.
  if (m.selfie && m.selfie.base64) {
    const dataUrl = `data:${m.selfie.mime || 'image/jpeg'};base64,${m.selfie.base64}`;
    const campo = m.tipo === 'ENTRADA' ? 'fotoEntrada' : 'fotoSalida';
    await db.collection('asistencia_registros_fotos').doc(regId).set(
      { [campo]: dataUrl, registroId: regId, updatedAt: m.ts },
      { merge: true }
    );
  }

  return { ok: true, id: regId, registro: { ...data, id: regId } };
}

// Reescribe SOLO la sede (y lo que depende de ella: distancia, radio, dentro/fuera, fuera de plan) de un
// marcaje ya escrito — botón "Estoy en <otro cliente>". Conserva hora, ts, coordenadas y selfie.
export async function corregirSedeMarcaje({ colabId, fecha, tipo, sede, ubic, fueraDePlan }, deps = {}) {
  const db = deps.db || getDb();
  const snap = await db.collection('asistencia_registros').where('fecha', '==', fecha).get();
  const doc = snap.docs.find((d) => d.data().colabId === colabId);
  if (!doc) return { ok: false, error: 'sin_registro' };
  const campo = tipo === 'SALIDA' ? 'marcajeSalida' : 'marcajeEntrada';
  const ref = db.collection('asistencia_registros').doc(doc.id);
  const error = await db.runTransaction(async (tx) => {
    const reg = (await tx.get(ref)).data();
    const actual = reg?.[campo];
    if (!actual) return 'sin_marcaje';
    // Conserva el canal y la evidencia del reto (gesto, código, precisión): solo cambia la sede.
    const ev = evidencia({ sede, ubic, fueraDePlan, horaExacta: actual.hora, ts: actual.ts,
      canal: actual.canal, gesto: actual.gesto, codigo: actual.codigo, retoSeg: actual.retoSeg, precision: actual.precision });
    const cambio = { [campo]: ev };
    // La nota automática se rehace; un comentario escrito por una persona no se pisa.
    if (!reg.observacion || RE_NOTA_BOT.test(reg.observacion)) cambio.observacion = notaMarca(ubic, fueraDePlan, actual.canal);
    tx.set(ref, cambio, { merge: true });
    return null;
  });
  if (error) return { ok: false, error };
  return { ok: true, id: doc.id };
}
