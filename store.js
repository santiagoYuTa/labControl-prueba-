/* Datos en Supabase (API REST y Auth) + respaldo JSON. */
'use strict';
const Store = (() => {
  const SESION = 'labcontrol.token';
  const vacia = () => ({ version: 1, usuarios: [], equipos: [], sesiones: [], tickets: [], registros: [], estados: {} });
  let db = vacia(), usuario = null, token = null;
  try { token = JSON.parse(localStorage.getItem(SESION)); } catch { /* sin sesión guardada */ }
  const recordar = t => {
    token = t;
    try { t ? localStorage.setItem(SESION, JSON.stringify(t)) : localStorage.removeItem(SESION); } catch { /* modo privado */ }
  };
  function traducir(m) {
    const casos = [[/invalid login/i, 'Correo o contraseña incorrectos.'], [/already registered/i, 'Ese correo ya está registrado.'],
      [/database error saving/i, 'No se pudo crear la cuenta: revisa que la matrícula no esté repetida.'],
      [/una_sesion_por_matricula/, 'Esa matrícula ya tiene una estación asignada.'], [/sin_ticket_duplicado/, 'Ya hay un ticket abierto de ese tipo en el equipo.'],
      [/equipos_serie/, 'Ese número de serie ya está registrado.'], [/equipos_(pkey|lab)/, 'Ese equipo ya existe.'],
      [/not confirmed/i, 'Confirma tu correo antes de ingresar.'], [/permission denied|row-level/i, 'Tu rol no tiene permiso para esta acción.'],
      [/api key/i, 'La llave de Supabase no es válida. Revisa js/supabase-config.js.']];
    return casos.find(([r]) => r.test(m))?.[1] || m;
  }
  async function pedir(ruta, { metodo = 'GET', cuerpo, auth = true } = {}) {
    if (!SUPABASE_KEY.startsWith('sb_publishable_') && !SUPABASE_KEY.startsWith('eyJ'))
      throw new Error('Falta pegar la publishable key en js/supabase-config.js.');
    if (auth && token && Date.now() > token.vence) await renovar();
    const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
    if (auth && token) headers.Authorization = `Bearer ${token.acceso}`;
    let r;
    try { r = await fetch(SUPABASE_URL + ruta, { method: metodo, headers, body: cuerpo && JSON.stringify(cuerpo) }); }
    catch { throw new Error('No hay conexión con la base de datos.'); }
    const t = await r.text(), d = t ? JSON.parse(t) : null;
    if (!r.ok) throw new Error(traducir(d?.message || d?.msg || d?.error_description || `Error ${r.status}`));
    return d;
  }
  const guardarToken = d => recordar({ acceso: d.access_token, refresco: d.refresh_token, vence: Date.now() + (d.expires_in - 60) * 1000, id: d.user.id, correo: d.user.email });
  async function renovar() {
    try { guardarToken(await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', auth: false, cuerpo: { refresh_token: token.refresco } })); }
    catch (e) { if (!/conexión/.test(e.message)) { recordar(null); usuario = null; } throw e; }
  }
  const leer = (tabla, orden = 'id') => pedir(`/rest/v1/${tabla}?select=*&order=${orden}`);
  async function recargar() {
    if (!token) { db = vacia(); usuario = null; return; }
    const [perfiles, equipos, sesiones, tickets, historial, registros, estados] = await Promise.all([
      leer('perfiles'), leer('equipos'), leer('sesiones'), leer('tickets'), leer('historial'), leer('registros'),
      pedir('/rest/v1/rpc/estado_equipos', { metodo: 'POST', cuerpo: {} })]);
    const yo = perfiles.find(p => p.id === token.id);
    if (!yo) throw new Error('Tu cuenta no tiene perfil. Créala después de ejecutar el SQL.');
    usuario = { ...yo, correo: token.correo };
    const nombre = id => { const p = perfiles.find(x => x.id === id); return p ? `${p.nombre} ${p.apellidos}`.trim() : 'Usuario'; };
    db = { version: 1, usuarios: perfiles, equipos, sesiones,
      tickets: tickets.map(t => ({ ...t, autor: nombre(t.autor_id),
        historial: historial.filter(h => h.ticket === t.id).map(h => ({ ...h, autor: nombre(h.autor_id) })) })),
      registros: registros.map(r => ({ ...r, autor: nombre(r.autor_id) })),
      estados: Object.fromEntries(estados.map(x => [x.equipo, x.estado])) };
  }
  return {
    get db() { return db; },
    pedir, recargar,
    sesionActual: () => usuario,
    async entrar(correo, clave) {
      guardarToken(await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', auth: false, cuerpo: { email: correo, password: clave } }));
      await recargar(); return usuario;
    },
    async crearCuenta(correo, clave, datos) {
      const d = await pedir('/auth/v1/signup', { metodo: 'POST', auth: false, cuerpo: { email: correo, password: clave, data: datos } });
      if (!d.access_token) throw new Error('Cuenta creada. Confirma tu correo y después inicia sesión.');
      guardarToken(d); await recargar();
    },
    salir() { recordar(null); usuario = null; db = vacia(); },
    exportar() { const { estados, ...datos } = db; return JSON.stringify(datos, null, 2); },
  };
})();
