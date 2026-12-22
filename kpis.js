// Lógica pura de los KPIs de técnicos (kpis.html). Sin DOM ni Firestore: recibe datos y devuelve datos,
// así se prueba aparte (tests/kpis.test.mjs).
//
// Reglas (José, 2026-12-22):
//  • Se mide desde DESDE_MIN: antes, la web no guardaba quién hizo cada actividad.
//  • Una actividad cuenta para quienes la tenían ASIGNADA en el itinerario (`tecnicos` de la ejecución); si no estaba
//    asignada, solo para quien la registró. Ir a la misma sede NO la vuelve actividad de cuadrilla.
//  • En la web valen los técnicos que eligió el administrador.
//  • Planificación por técnico = actividades que tenía asignadas: hechas frente a las que siguen en mtto_plan con fecha vencida
//    (al ejecutarse, la app y el bot las sacan de mtto_plan y las guardan con planificada:true).
//  • Planificación por sede = bloques de MANTTO PREVENTIVO con al menos una actividad registrada ese día en esa sede.
(function (root) {
  const DESDE_MIN = '2026-12-21';
  const OPERATIVOS = ['TECNICO', 'AYUDANTE', 'PDR'];
  const SABADO_NUEVO_DESDE = '2026-09-19', AMANECIDA_DESDE = '2026-10-19';
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  const masDias = (f, n) => { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  // Fecha y hora de Lima (UTC-5, sin horario de verano) de un ISO
  const lima = (ts) => { const t = Date.parse(ts || ''); if (!Number.isFinite(t)) return null; const s = new Date(t - 5 * 3600e3).toISOString(); return { fecha: s.slice(0, 10), hora: Number(s.slice(11, 13)) + Number(s.slice(14, 16)) / 60 }; };

  // «MIRAFLORES (TOTTUS)» → sede y cliente; el cliente del inventario manda sobre el del texto
  function lugarDe(e, clientePorEquipo) {
    const m = /^(.*) \(([^)]+)\)$/.exec(String(e.sede || ''));
    return { sede: norm(m ? m[1] : e.sede), cliente: norm(clientePorEquipo[e.eq_id] || (m ? m[2] : '')) };
  }

  // Bloques vigentes: última versión del itinerario de cada fecha, sin los cancelados
  function bloquesVigentes(itinerarios, bloques, tiendas) {
    const ult = {};
    itinerarios.forEach((i) => { const a = ult[i.fecha]; if (!a || Number(i.version) > Number(a.version)) ult[i.fecha] = i; });
    const tda = {}; tiendas.forEach((t) => { tda[t.id] = t; });
    return bloques.filter((b) => { const i = ult[b.fecha]; return i && b.idIti === i.id && Number(b.version) === Number(i.version) && b.estado !== 'CANCELADO'; })
      .map((b) => {
        const t = tda[b.idTienda] || {}, g = norm(b.grupo), sin = b.sinHoraInicio || b.sinHoraFin;
        return {
          fecha: b.fecha, tienda: b.tienda || t.tienda || '', sede: norm(t.sede || b.tienda), cliente: norm(t.cliente || b.cliente), detalle: b.detalle || '',
          clase: /PREVENTIVO/.test(g) ? 'preventivo' : (!g || /^SELECCIONAR/.test(g)) ? 'sin tipo' : 'otro', grupo: b.grupo || '',
          nocturno: !sin && Number(b.horaFin) < Number(b.horaInicio), fin: Number(b.horaFin) * 24,
          personal: (b.personal || []).filter((p) => p && p.id).map((p) => ({ id: p.id, nombre: p.nombre || '' })), actividades: 0,
        };
      });
  }

  // Bloques a los que corresponde una actividad: los de quienes la hicieron; si ninguno estaba programado ahí, los de la sede.
  // La madrugada de un turno que empezó anoche cuenta para anoche (hasta 2 h después de su hora de salida).
  function bloquesDe(e, lugar, bloques, ids) {
    const aqui = (b) => b.sede === lugar.sede && (!lugar.cliente || !b.cliente || b.cliente === lugar.cliente);
    const suyo = (b) => b.personal.some((p) => ids.includes(p.id));
    const t = lima(e.ts);
    if (t && t.fecha === e.fechaEjec) {
      const mia = bloques.filter((b) => b.nocturno && b.fecha === masDias(e.fechaEjec, -1) && t.hora < b.fin + 2 && aqui(b) && suyo(b));
      if (mia.length) return mia;
    }
    const hoy = bloques.filter((b) => b.fecha === e.fechaEjec && aqui(b)), mios = hoy.filter(suyo);
    return mios.length ? mios : hoy;
  }

  // ── Horas extra: MISMAS reglas que asistencia_multiaire.html (lo cubre un test que compara las dos) ──
  function calcHorasExtra(entrada, salida, f, feriados) {
    if (entrada == null || salida == null) return null;
    let total = salida - entrada; if (total < 0) total += 24; if (total <= 0) return null;
    if (f >= AMANECIDA_DESDE && (entrada >= 20 || salida < entrada)) return Math.round((total - 8.5) * 100) / 100;
    const dow = new Date(f + 'T12:00:00Z').getUTCDay(), fer = feriados.includes(f);
    if (dow === 6 && !fer && f >= SABADO_NUEVO_DESDE && entrada >= 8.5 && entrada < 9 && salida > entrada) total = Math.max(0, salida - 9);
    const base = dow === 0 || fer ? 0 : dow === 6 ? (f >= SABADO_NUEVO_DESDE ? 4 : 4.5) : 9.5;
    return Math.round((total - base) * 100) / 100;
  }
  // Solo días trabajados: faltas, descansos y permisos no entran (no son horas extra).
  function heDeRegistro(r, feriados) {
    if (r.estado && r.estado !== 'A') return null;
    if (r.heManual === true && r.horasExtra != null) return Number(r.horasExtra);
    return calcHorasExtra(r.horaEntrada, r.horaSalida, r.fecha, feriados);
  }

  // d = { ejecuciones, itinerarios, bloques, asistencia, personal, tiendas, inventario, feriados, planes }; rango [desde, hasta]; hoy = AAAA-MM-DD
  function calcular(d, desde, hasta, hoy) {
    const enRango = (f) => f >= desde && f <= hasta;
    const cli = {}; d.inventario.forEach((q) => { cli[q.eq_id] = q.cliente; });
    const bloques = bloquesVigentes(d.itinerarios, d.bloques, d.tiendas);
    const per = {}; d.personal.forEach((p) => { per[p.id] = p; });
    const idPorNombre = {}; d.personal.forEach((p) => { const n = norm(p.nombre); idPorNombre[n] = n in idPorNombre ? '' : p.id; });   // homónimos: no se adivina
    const T = {};
    const tec = (id, nombre) => (T[id] = T[id] || { id, nombre: (per[id] && per[id].nombre) || nombre || id, telegram: !!(per[id] && Number(per[id].telegramChatId)),
      actividades: 0, minutos: 0, bot: 0, web: 0, he: 0, diasHE: 0, sinSalida: 0, programados: 0, cumplidos: 0 });
    d.personal.forEach((p) => { if (String(p.activo).toUpperCase() !== 'NO' && p.activo !== false && OPERATIVOS.includes(norm(p.cargo))) tec(p.id); });

    const tot = { actividades: 0, bot: 0, web: 0, sinTecnico: 0, recuperadas: 0 }, porWeb = {};
    d.ejecuciones.forEach((e) => {
      // SYNC = ejecución reconstruida desde el itinerario: su fecha es la planificada y no se sabe quién la registró.
      if (e.origen === 'SYNC') { if (enRango(e.fechaEjec)) tot.recuperadas++; return; }
      const bot = e.origen === 'BOT', base = (e.tecnicos || []).filter((t) => t && t.id);
      // El bot guarda el NOMBRE de quien registra; `tecnicos` trae a los del plan cuando la actividad estaba planificada.
      const reg = !bot ? '' : idPorNombre[norm(e.registradoPor)] || (!e.planificada && base[0] ? base[0].id : '');
      const quienes = {}; base.forEach((t) => { quienes[t.id] = t.nombre; });
      const ids = Object.keys(quienes);
      // El bloque solo dice en qué visita se hizo; no reparte la actividad entre los que fueron.
      bloquesDe(e, lugarDe(e, cli), bloques, reg ? [...ids, reg] : ids).forEach((b) => { b.actividades++; });   // también las de la madrugada siguiente al rango
      if (!enRango(e.fechaEjec)) return;
      tot.actividades++; if (bot) tot.bot++; else { tot.web++; const k = e.registradoPor || 'Sin autor'; porWeb[k] = (porWeb[k] || 0) + 1; }
      if (!ids.length) tot.sinTecnico++;
      if (reg) tec(reg, e.registradoPor).bot++;
      ids.forEach((id) => {
        const t = tec(id, quienes[id]); t.actividades++; t.minutos += Number(e.minutos) || 0;
        if (!bot) t.web++;
        if (e.planificada && e.fechaEjec < hoy) { t.programados++; t.cumplidos++; }
      });
    });

    const plan = bloques.filter((b) => enRango(b.fecha) && b.fecha <= hoy && b.clase !== 'otro').map((b) => ({ ...b,
      estado: b.clase === 'sin tipo' ? 'sin tipo' : b.actividades ? 'cumplido' : b.fecha === hoy ? 'en curso' : 'sin registro' }))
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.tienda.localeCompare(b.tienda));
    // El día de hoy no entra al porcentaje: contar solo las sedes que ya registraron lo inflaría.
    const exigibles = plan.filter((b) => b.fecha < hoy && b.clase === 'preventivo');
    // Asignadas que siguen sin hacerse. Solo las de la versión vigente del itinerario de ese día.
    const vig = {}; d.itinerarios.forEach((i) => { vig[i.id] = Math.max(vig[i.id] || 0, Number(i.version)); });
    d.planes.filter((p) => enRango(p.fecha) && p.fecha < hoy && (p.itiVersion == null || !vig[p.itiId] || Number(p.itiVersion) === vig[p.itiId])).forEach((p) => {
      const q = (p.tecnicos || []).filter((t) => t && t.id);
      (q.length ? q : p.tecnicoId ? [{ id: p.tecnicoId, nombre: p.tecnicoNombre }] : []).forEach((t) => { tec(t.id, t.nombre).programados++; });
    });

    d.asistencia.filter((r) => enRango(r.fecha) && T[r.colabId]).forEach((r) => {
      const t = T[r.colabId], he = heDeRegistro(r, d.feriados);
      if (he != null) { t.he += he; t.diasHE++; }
      else if ((!r.estado || r.estado === 'A') && r.horaEntrada != null && r.horaSalida == null && r.fecha < hoy) t.sinSalida++;
    });
    const tecnicos = Object.values(T).map((t) => ({ ...t, he: Math.round(t.he * 100) / 100 }))
      .sort((a, b) => b.actividades - a.actividades || a.nombre.localeCompare(b.nombre, 'es'));
    return { tecnicos, plan, totales: { ...tot, programados: exigibles.length, cumplidos: exigibles.filter((b) => b.estado === 'cumplido').length },
      porWeb: Object.entries(porWeb).map(([quien, n]) => ({ quien, n })).sort((a, b) => b.n - a.n) };
  }
  root.KPI = { DESDE_MIN, calcular, calcHorasExtra, heDeRegistro, bloquesVigentes, masDias, lima };
})(typeof window !== 'undefined' ? window : globalThis);
