/* Pantallas principales de cada rol (según los bocetos). */
'use strict';
const labNum = () => [
  selector('Número de laboratorio', 'lab', LABORATORIOS, 1),
  campo('Número de computadora', 'numero', { type: 'number', min: 1, max: 99, inputmode: 'numeric' })];

function listaEquipos() {
  return el('aside', { class: 'panel lateral' }, el('h2', {}, 'Equipos'),
    el('ul', {}, Store.db.equipos.map(e => el('li', {},
      el('button', { type: 'button', onclick: () => fichaEquipo(e) }, el('strong', {}, e.id), insignia(Reglas.estado(e)))))));
}
function inicioAlumno(u) {
  const activa = Store.db.sesiones.find(s => s.matricula === u.matricula && !s.salida);
  const mios = Store.db.registros.filter(r => r.autor === `${u.nombre} ${u.apellidos}`).reverse();
  const prestamo = activa
    ? panel('Tu estación actual', el('p', {}, `${activa.equipo} · ${activa.asignatura} · entrada ${fecha(activa.entrada)}`),
        boton('Check-out (liberar estación)', { class: 'btn azul', onclick: () => accion(() => Reglas.checkOut(activa.id), 'Estación liberada.') }))
    : panel('Check-in de práctica',
        formulario(d => accion(() => Reglas.checkIn({ ...d, matricula: u.matricula, alumno: `${u.nombre} ${u.apellidos}` }), e => `Check-in en ${e.id}`),
          el('p', {}, `${u.nombre} ${u.apellidos} · Matrícula ${u.matricula}`),
          el('div', { class: 'rejilla' }, selector('Grado y grupo', 'grupo', GRUPOS), campo('Docente', 'docente'), campo('Asignatura', 'asignatura'), labNum()),
          el('button', { class: 'btn azul' }, 'Registrar entrada')));
  const reporte = panel('Estado de tu computadora',
    formulario(d => accion(() => Reglas.reportar(d, u), e => `Registro guardado para ${e.id}`),
      semaforo(REPORTE),
      el('div', { class: 'rejilla' }, labNum(),
        selector('Tipo de falla (amarillo o rojo)', 'tipo', TIPOS_FALLA),
        selector('Prioridad (Alta = fuera de servicio)', 'prioridad', PRIORIDADES, 'Media')),
      area('Comentario sobre tu computadora', 'comentario'),
      el('button', { class: 'btn' }, 'Guardar registro')));
  return el('div', { class: 'columnas' },
    el('aside', { class: 'panel lateral' }, el('h2', {}, 'Tus registros'),
      mios.length ? el('ul', {}, mios.map(r => el('li', {}, el('strong', {}, r.equipo), ` ${fecha(r.fecha)} · ${r.comentario}`))) : vacio('Aún no tienes registros.'),
      boton('↻ Actualizar', { class: 'btn linea', onclick: () => accion(() => {}, 'Registros actualizados.') })),
    el('div', {}, el('div', { class: 'bienvenida' }, avatar(u.avatar), el('h1', {}, `Bienvenido, ${u.nombre}`)), prestamo, reporte));
}
function inicioAdmin(u) {
  return el('div', { class: 'columnas' }, listaEquipos(),
    panel('Modo administrador',
      formulario(d => accion(() => Reglas.fijarCondicion(d, u), e => `${e.id} actualizado`),
        semaforo(REPORTE, true), el('div', { class: 'rejilla' }, labNum()),
        area('Ingresar un comentario', 'comentario'),
        el('button', { class: 'btn' }, 'Guardar registro'))));
}
function inicioTecnico(u) {
  return el('div', { class: 'columnas' }, listaEquipos(),
    panel('Modo técnico',
      el('p', {}, 'Reasigna un estado después de tu supervisión.'),
      formulario(d => accion(() => Reglas.revisar(d, u), e => `${e.id} reasignado`),
        semaforo(REVISION, true), el('div', { class: 'rejilla' }, labNum()),
        area('Observación', 'comentario'),
        el('button', { class: 'btn' }, 'Guardar registro')),
      boton('Comentarios', { class: 'btn linea', onclick: () => App.ir('comentarios') })));
}
function vistaComentarios() {
  const dueno = el('output', {}, 'Nombre del alumno');
  const registros = Store.db.registros.slice().reverse();
  const lista = el('div');
  const mostrar = id => {
    const r = registros.filter(x => !id || x.equipo === id);
    lista.replaceChildren(tabla(['Equipo', 'Autor', 'Fecha', 'Comentario'],
      r.map(x => [x.equipo, x.autor, fecha(x.fecha), x.comentario]), 'Sin comentarios.'));
  };
  mostrar('');
  return panel('Comentarios',
    selector('Equipos', 'equipo', [['', 'Todos'], ...Store.db.equipos.map(e => e.id)], '', { onchange: ev => mostrar(ev.target.value) }),
    lista,
    el('h3', {}, 'Buscar alumno por computadora'),
    formulario(d => accion2(() => {
      const e = Reglas.buscar(d.lab, d.numero);
      const s = Store.db.sesiones.filter(x => x.equipo === e.id).pop();
      dueno.textContent = s ? `${s.alumno} · ${s.matricula} · ${s.grupo} (${s.salida ? 'último uso' : 'en uso ahora'})` : `${e.id} no tiene préstamos registrados.`;
      mostrar(e.id);
    }), el('div', { class: 'rejilla' }, labNum()), el('button', { class: 'btn' }, '🔍 Buscar')),
    dueno,
    boton('← Regresar', { class: 'btn linea', onclick: () => App.ir('inicio') }));
}
/* Como accion(), pero sin redibujar (conserva el resultado en pantalla). */
function accion2(fn) { try { fn(); } catch (e) { aviso(e.message, 'error'); } }
