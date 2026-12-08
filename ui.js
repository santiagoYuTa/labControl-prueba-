/* Utilidades de interfaz. Todo texto se inserta como nodo, nunca como HTML. */
'use strict';
function el(tag, attrs = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...hijos.flat().filter(h => h != null && h !== false));
  return n;
}
const fecha = iso => iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—';
function aviso(mensaje, tipo = 'ok') {
  const n = el('p', { class: `aviso ${tipo}`, role: tipo === 'error' ? 'alert' : 'status' }, mensaje);
  const zona = document.getElementById('avisos');
  while (zona.children.length > 1) zona.firstChild.remove();
  zona.append(n);
  setTimeout(() => n.remove(), 4500);
}
/* Ejecuta una acción, muestra el resultado y vuelve a dibujar. */
let ocupado = false;
async function accion(fn, exito) {
  if (ocupado) return false;
  ocupado = true;
  try {
    const r = await fn();
    await Store.recargar();
    if (exito) aviso(typeof exito === 'function' ? exito(r) : exito);
    App.render(); return true;
  } catch (e) {
    aviso(e.message, 'error');
    await Store.recargar().catch(() => {});
    if (!Store.sesionActual()) App.render();
    return false;
  } finally { ocupado = false; }
}
const campo = (etiqueta, nombre, attrs = {}) =>
  el('label', { class: 'campo' }, el('span', {}, etiqueta), el('input', { name: nombre, required: true, ...attrs }));
const selector = (etiqueta, nombre, opciones, actual, attrs = {}) =>
  el('label', { class: 'campo' }, el('span', {}, etiqueta),
    el('select', { name: nombre, ...attrs }, opciones.map(o => {
      const [v, t] = Array.isArray(o) ? o : [o, o];
      return el('option', { value: v, selected: String(v) === String(actual) }, String(t));
    })));
const area = (etiqueta, nombre) =>
  el('label', { class: 'campo' }, el('span', {}, etiqueta), el('textarea', { name: nombre, rows: 3, maxlength: 300 }));
const boton = (texto, attrs = {}) => el('button', { type: 'button', class: 'btn', ...attrs }, texto);
function formulario(alEnviar, ...hijos) {
  return el('form', { novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target), datos = Object.fromEntries(fd);
    datos.software = fd.getAll('software');
    alEnviar(datos);
  } }, ...hijos);
}
const semaforo = (opciones, vertical) =>
  el('fieldset', { class: `semaforo ${vertical ? 'vertical' : ''}` }, el('legend', {}, 'Estado del equipo'),
    opciones.map(o => el('label', { class: `luz ${o.color}` },
      el('input', { type: 'radio', name: 'condicion', value: o.id }),
      el('strong', {}, o.titulo), o.detalle && !vertical ? el('small', {}, o.detalle) : null)));
const insignia = estado => el('span', { class: `insignia ${ESTADOS[estado].color}` }, ESTADOS[estado].texto);
function avatar(id) {
  const a = AVATARES.find(x => x.id === id) || AVATARES[0];
  return a.src ? el('img', { class: 'avatar', src: a.src, alt: a.nombre })
               : el('span', { class: 'avatar', role: 'img', 'aria-label': a.nombre }, a.emoji);
}
const panel = (titulo, ...hijos) => el('section', { class: 'panel' }, el('h2', {}, titulo), ...hijos);
const vacio = texto => el('p', { class: 'vacio' }, texto);
function tabla(columnas, filas, sinDatos) {
  if (!filas.length) return vacio(sinDatos);
  return el('div', { class: 'tabla' }, el('table', {},
    el('thead', {}, el('tr', {}, columnas.map(c => el('th', {}, c)))),
    el('tbody', {}, filas.map(f => el('tr', {}, f.map((v, i) => el('td', { 'data-col': columnas[i] }, v)))))));
}
function modal(titulo, ...hijos) {
  const m = document.getElementById('modal');
  m.replaceChildren(el('h2', {}, titulo), ...hijos, boton('Cerrar', { class: 'btn linea', onclick: () => m.close() }));
  m.showModal();
}
const cerrarModal = () => document.getElementById('modal').close();
