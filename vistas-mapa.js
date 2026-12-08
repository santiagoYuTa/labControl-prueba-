/* Módulo 1: mapa interactivo con filtros. */
'use strict';
const filtros = { lab: '', estado: '', software: '', texto: '' };

function fichaEquipo(e) {
  const s = Reglas.sesionActiva(e.id), u = Store.sesionActual();
  const datos = [['Serie', e.serie], ['Procesador', e.procesador], ['RAM', e.ram], ['Almacenamiento', e.almacenamiento],
    ['Periféricos', e.perifericos], ['Software', e.software.join(', ')]];
  if (s && (u.rol !== 'alumno' || s.matricula === u.matricula)) datos.push(['En uso por', `${s.alumno} (${s.grupo})`]);
  modal(e.id, insignia(Reglas.estado(e)),
    el('dl', {}, datos.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    el('ul', {}, Reglas.abiertos(e.id).map(t => el('li', {}, `${t.tipo} · ${t.prioridad} · ${t.estatus}`))));
}
function vistaMapa() {
  const salas = el('div');
  const pintar = () => {
    const q = filtros.texto.toLowerCase();
    const lista = Store.db.equipos.filter(e =>
      (!filtros.lab || e.lab === +filtros.lab) && (!filtros.estado || Reglas.estado(e) === filtros.estado) &&
      (!filtros.software || e.software.includes(filtros.software)) &&
      (!q || `${e.id} ${e.software.join(' ')}`.toLowerCase().includes(q)));
    const labs = [...new Set(lista.map(e => e.lab))].sort();
    salas.replaceChildren(...(labs.length ? labs.map(l => el('section', { class: 'sala' }, el('h3', {}, `Laboratorio ${l}`),
      el('div', { class: 'mesas' }, lista.filter(e => e.lab === l).sort((a, b) => a.numero - b.numero).map(e => {
        const est = Reglas.estado(e);
        return el('button', { type: 'button', class: `estacion luz ${ESTADOS[est].color}`, onclick: () => fichaEquipo(e) },
          el('span', { 'aria-hidden': 'true' }, '🖥️'), el('strong', {}, e.id), el('small', {}, ESTADOS[est].texto));
      })))) : [vacio('Ningún equipo coincide con los filtros.')]));
  };
  const filtro = k => ev => { filtros[k] = ev.target.value; pintar(); };
  pintar();
  return panel('Mapa del laboratorio',
    el('div', { class: 'filtros' },
      selector('Laboratorio', 'f-lab', [['', 'Todos'], ...LABORATORIOS.map(l => [l, `Laboratorio ${l}`])], filtros.lab, { onchange: filtro('lab') }),
      selector('Estado', 'f-estado', [['', 'Todos'], ...Object.entries(ESTADOS).map(([k, v]) => [k, v.texto])], filtros.estado, { onchange: filtro('estado') }),
      selector('Software', 'f-soft', [['', 'Todos'], ...SOFTWARE], filtros.software, { onchange: filtro('software') }),
      campo('Buscar', 'f-texto', { type: 'search', value: filtros.texto, required: false, oninput: filtro('texto') })),
    el('ul', { class: 'leyenda' }, Object.keys(ESTADOS).map(k => el('li', {}, insignia(k)))),
    salas);
}
