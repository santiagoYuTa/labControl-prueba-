/* Inicio de sesión, registro y manual. */
'use strict';
const MANUAL = [
  ['Alumno', ['Crea tu cuenta y elige un avatar.', 'En "Inicio" haz check-in en un equipo disponible (verde).', 'Reporta el estado con el semáforo; amarillo o rojo crean un ticket.', 'Al terminar la clase pulsa "Check-out".']],
  ['Administrador', ['Cambia la condición de un equipo en "Registro".', 'Da de alta, edita o elimina equipos en "Inventario".', 'Revisa préstamos en "Bitácora" y descarga respaldos en "Respaldo".']],
  ['Técnico', ['Reasigna el estado de un equipo después de revisarlo.', 'Actualiza cada ticket con una observación en "Tickets".', 'Consulta comentarios y busca al alumno por computadora.']],
];
const verManual = () => modal('Manual de usuario', ...MANUAL.map(([rol, pasos]) =>
  el('section', {}, el('h3', {}, rol), el('ol', {}, pasos.map(p => el('li', {}, p))))));

const marca = () => el('div', { class: 'marca' }, el('img', { src: LOGO, alt: 'Logo CBTIS 83' }), el('p', {}, 'Bitácora de laboratorio'));
const acceso = (...hijos) => el('div', { class: 'acceso' }, marca(), el('section', { class: 'tarjeta' }, ...hijos));

function vistaLogin() {
  return acceso(
    el('h1', {}, 'Ingresa a tu cuenta institucional'),
    el('p', {}, 'Ingresa mediante tu correo institucional'),
    formulario(d => accion(() => Reglas.ingresar(d.correo, d.clave), u => `Bienvenido, ${u.nombre}`),
      campo('Ingresa tu email', 'correo', { type: 'email', autocomplete: 'username' }),
      campo('Ingresa tu contraseña', 'clave', { type: 'password', autocomplete: 'current-password' }),
      el('button', { class: 'btn' }, 'Ingresar')),
    el('p', {}, '¿Aún no tienes una cuenta?'),
    boton('Crear cuenta', { class: 'btn linea', onclick: () => App.ir('registro') }),
    boton('Manual de usuario', { class: 'btn texto', onclick: verManual }));
}
function vistaRegistro() {
  return acceso(
    el('h1', {}, 'Registrarse'), el('p', {}, 'Regístrate con un correo existente'),
    formulario(d => accion(() => Reglas.registrarCuenta(d), 'Cuenta creada. ¡Bienvenido!'),
      campo('Correo', 'correo', { type: 'email' }),
      campo('Contraseña (mínimo 8 caracteres)', 'clave', { type: 'password', autocomplete: 'new-password' }),
      campo('Nombre', 'nombre'), campo('Apellidos', 'apellidos'),
      campo('Matrícula', 'matricula'),
      campo('Número de lista', 'lista', { inputmode: 'numeric' }),
      el('fieldset', { class: 'avatares' }, el('legend', {}, 'Elige tu avatar'),
        AVATARES.map((a, i) => el('label', { title: a.nombre },
          el('input', { type: 'radio', name: 'avatar', value: a.id, checked: i === 0 }), avatar(a.id)))),
      el('button', { class: 'btn' }, 'Registrarse')),
    boton('Ya tengo cuenta', { class: 'btn texto', onclick: () => App.ir('login') }));
}
