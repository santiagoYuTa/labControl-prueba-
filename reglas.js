/* Lógica de negocio (sin DOM). Cada función lanza Error con un mensaje para el usuario. */
'use strict';
const Reglas = (() => {
  const db = () => Store.db;
  const api = (ruta, metodo, cuerpo) => Store.pedir('/rest/v1/' + ruta, { metodo, cuerpo });
  const limpio = v => String(v ?? '').trim();
  const exigir = (cond, msg) => { if (!cond) throw new Error(msg); };
  const requeridos = obj => Object.entries(obj).forEach(([k, v]) => exigir(limpio(v), `Completa el campo: ${k}.`));

  const equipo = id => db().equipos.find(e => e.id === id);
  const buscar = (lab, num) => {
    const e = db().equipos.find(x => x.lab === Number(lab) && x.numero === Number(num));
    exigir(e, `No existe la computadora ${num || '(vacía)'} en el laboratorio ${lab}.`);
    return e;
  };
  const sesionActiva = id => db().sesiones.find(s => s.equipo === id && !s.salida);
  const abiertos = id => db().tickets.filter(t => t.equipo === id && t.estatus !== 'Resuelto');

  /* El estado del mapa lo calcula la base de datos (función estado_equipos). */
  const estado = e => db().estados[e.id] || 'disponible';

  async function registrarCuenta(f) {
    requeridos({ correo: f.correo, contraseña: f.clave, nombre: f.nombre, apellidos: f.apellidos, 'número de lista': f.lista, matrícula: f.matricula });
    const correo = limpio(f.correo).toLowerCase();
    exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo), 'Escribe un correo válido.');
    exigir(f.clave.length >= 8, 'La contraseña debe tener al menos 8 caracteres.');
    exigir(/^\d{1,2}$/.test(limpio(f.lista)) && +f.lista > 0, 'El número de lista debe ser de 1 a 99.');
    exigir(AVATARES.some(a => a.id === f.avatar), 'Elige un avatar.');
    await Store.crearCuenta(correo, f.clave, { nombre: limpio(f.nombre), apellidos: limpio(f.apellidos),
      matricula: limpio(f.matricula).toUpperCase(), lista: limpio(f.lista), avatar: f.avatar });
  }
  const ingresar = (correo, clave) => Store.entrar(limpio(correo).toLowerCase(), clave);

  async function checkIn(f) {
    requeridos({ matrícula: f.matricula, nombre: f.alumno, grupo: f.grupo, docente: f.docente, asignatura: f.asignatura });
    const e = buscar(f.lab, f.numero), u = Store.sesionActual();
    exigir(estado(e) === 'disponible', `${e.id} no está disponible (${ESTADOS[estado(e)].texto}).`);
    await api('sesiones', 'POST', { equipo: e.id, alumno_id: u.rol === 'alumno' ? u.id : null, matricula: limpio(f.matricula).toUpperCase(),
      alumno: limpio(f.alumno), grupo: f.grupo, docente: limpio(f.docente), asignatura: limpio(f.asignatura) });
    return e;
  }
  const checkOut = id => api(`sesiones?id=eq.${id}`, 'PATCH', { salida: new Date().toISOString() });
  const anotar = (e, condicion, comentario) => api('registros', 'POST', { equipo: e.id, condicion, comentario });
  const condicionar = (e, condicion) => api(`equipos?id=eq.${e.id}`, 'PATCH', { condicion });

  async function reportar(f) {
    exigir(REPORTE.some(r => r.id === f.condicion), 'Selecciona un estado del semáforo.');
    const e = buscar(f.lab, f.numero), comentario = limpio(f.comentario);
    requeridos({ comentario });
    if (f.condicion !== 'ok') {
      exigir(comentario.length >= 5, 'Describe la falla (mínimo 5 caracteres).');
      await api('tickets', 'POST', { equipo: e.id, tipo: f.tipo, prioridad: f.prioridad, descripcion: comentario });
    }
    await anotar(e, f.condicion, comentario); return e;
  }
  async function fijarCondicion(f) {
    exigir(REPORTE.some(r => r.id === f.condicion), 'Selecciona un estado del semáforo.');
    const e = buscar(f.lab, f.numero);
    requeridos({ comentario: f.comentario });
    if (f.condicion === 'ok') exigir(!abiertos(e.id).length, `${e.id} tiene tickets abiertos; resuélvelos primero.`);
    await condicionar(e, f.condicion); await anotar(e, f.condicion, limpio(f.comentario)); return e;
  }
  async function actualizarTicket(id, estatus, nota) {
    exigir(limpio(nota), 'Agrega una observación para el historial.');
    await api('rpc/actualizar_ticket', 'POST', { p_ticket: id, p_estatus: estatus, p_nota: limpio(nota) });
  }
  async function revisar(f) {
    const r = REVISION.find(x => x.id === f.condicion);
    exigir(r, 'Selecciona un estado del semáforo.');
    const e = buscar(f.lab, f.numero), nota = limpio(f.comentario);
    requeridos({ observación: nota });
    for (const t of abiertos(e.id)) await actualizarTicket(t.id, r.ticket, nota);
    await condicionar(e, r.id); await anotar(e, r.id, nota); return e;
  }
  async function guardarEquipo(f, idOriginal) {
    requeridos({ 'número de serie': f.serie, procesador: f.procesador, RAM: f.ram, almacenamiento: f.almacenamiento, periféricos: f.perifericos });
    const lab = Number(f.lab), numero = Number(f.numero);
    exigir(LABORATORIOS.includes(lab), 'Laboratorio no válido.');
    exigir(Number.isInteger(numero) && numero >= 1 && numero <= 99, 'El número de equipo debe ser de 1 a 99.');
    exigir(f.software.length, 'Selecciona al menos un software instalado.');
    const id = idOriginal || `LAB${lab}-PC${String(numero).padStart(2, '0')}`;
    exigir(idOriginal || !equipo(id), `Ya existe el equipo ${id}.`);
    const datos = { serie: limpio(f.serie).toUpperCase(), procesador: limpio(f.procesador), ram: limpio(f.ram),
      almacenamiento: limpio(f.almacenamiento), perifericos: limpio(f.perifericos), software: f.software };
    if (idOriginal) await api(`equipos?id=eq.${id}`, 'PATCH', datos);
    else await api('equipos', 'POST', { id, lab, numero, condicion: 'ok', ...datos });
    return id;
  }
  async function borrarEquipo(id) {
    exigir(!sesionActiva(id), 'No se puede dar de baja un equipo en uso.');
    exigir(!abiertos(id).length, 'No se puede dar de baja un equipo con tickets abiertos.');
    await api(`equipos?id=eq.${id}`, 'DELETE');
  }
  /* Restaura el inventario desde un respaldo JSON. */
  async function importar(json) {
    let d; try { d = JSON.parse(json); } catch { throw new Error('El archivo no es JSON válido.'); }
    exigir(d?.version === 1 && Array.isArray(d.equipos) && d.equipos.every(e => e && /^LAB[12]-PC\d{2}$/.test(e.id) && Array.isArray(e.software)), 'No es un respaldo de LabControl.');
    for (const e of d.equipos) await guardarEquipo(e, equipo(e.id) ? e.id : undefined);
  }
  return { equipo, buscar, estado, sesionActiva, abiertos, registrarCuenta, ingresar, checkIn, checkOut,
    importar, reportar, fijarCondicion, actualizarTicket, revisar, guardarEquipo, borrarEquipo };
})();
