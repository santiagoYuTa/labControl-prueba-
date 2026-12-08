/* Navegación y control de roles. */
'use strict';
const App = (() => {
  const mapa = ['mapa', 'Mapa', vistaMapa];
  const MENUS = {
    alumno:  [['inicio', 'Inicio', inicioAlumno], mapa],
    admin:   [['inicio', 'Registro', inicioAdmin], mapa, ['inventario', 'Inventario', vistaInventario],
              ['bitacora', 'Bitácora', vistaBitacora], ['tickets', 'Tickets', vistaTickets], ['respaldo', 'Respaldo', vistaRespaldo]],
    tecnico: [['inicio', 'Panel', inicioTecnico], mapa, ['tickets', 'Tickets', vistaTickets], ['comentarios', 'Comentarios', vistaComentarios]],
  };
  let ruta = 'inicio';
  function render() {
    const u = Store.sesionActual(), cab = document.getElementById('cabecera'), app = document.getElementById('app');
    document.body.classList.toggle('publico', !u);
    if (!u) {
      cab.replaceChildren();
      app.replaceChildren(ruta === 'registro' ? vistaRegistro() : vistaLogin());
      return;
    }
    const menu = MENUS[u.rol];
    const actual = menu.find(m => m[0] === ruta) || menu[0]; // una ruta ajena al rol vuelve al inicio
    ruta = actual[0];
    cab.replaceChildren(
      el('div', { class: 'logo' }, el('img', { src: LOGO, alt: 'Logo CBTIS 83' }), el('strong', {}, 'LabControl')),
      el('nav', {}, menu.map(([id, texto]) => boton(texto, { class: 'pestana', 'aria-current': id === ruta ? 'page' : false, onclick: () => ir(id) })),
        boton('Manual', { class: 'pestana', onclick: verManual })),
      el('details', { class: 'perfil' }, el('summary', { 'aria-label': 'Tu perfil' }, avatar(u.avatar)),
        el('div', {}, el('p', {}, `${u.nombre} · ${ROLES[u.rol]}`),
          boton('Cerrar sesión', { onclick: () => { Store.salir(); ir('login'); } }))));
    app.replaceChildren(actual[2](u));
  }
  function ir(nueva) { editando = false; ruta = nueva; render(); window.scrollTo(0, 0); }
  return { render: () => { const antes = Store.sesionActual(); if (!antes && ruta !== 'registro') ruta = 'login'; if (ruta === 'login' && antes) ruta = 'inicio'; render(); }, ir };
})();
/* Iluminación del semáforo al tocar (pantallas táctiles). */
document.addEventListener('pointerdown', ev => ev.target.closest('.luz')?.classList.add('tocada'));
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () =>
  setTimeout(() => document.querySelectorAll('.tocada').forEach(n => n.classList.remove('tocada')), 350)));
/* Actualiza cada 15 s sin borrar lo que se está escribiendo. */
let editando = false;
document.addEventListener('input', ev => { if (ev.target.closest('form')) editando = true; });
document.addEventListener('submit', () => { editando = false; });
setInterval(async () => {
  if (ocupado || editando || !Store.sesionActual() || document.hidden || document.getElementById('modal').open
      || document.activeElement?.matches('input, textarea, select')) return;
  const antes = JSON.stringify(Store.db);
  try { await Store.recargar(); } catch { return; }
  if (JSON.stringify(Store.db) !== antes && !editando) App.render();
}, 15000);
Store.recargar().catch(e => aviso(e.message, 'error')).finally(() => App.render());
