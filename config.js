/* Catálogos y configuración. */
'use strict';
const LOGO = 'assets/logo.png';

/* ================================================================
   >>> INSERTA AQUÍ LAS RUTAS DE TUS 5 AVATARES <<<
   1. Copia tus imágenes a la carpeta  assets/
   2. Escribe la ruta en "src", por ejemplo:  src: 'assets/avatar1.png'
   Si "src" está vacío se muestra el avatar provisional (emoji).
   ================================================================ */
const AVATARES = [
  { id: 'a1', nombre: 'Robot',      src: '', emoji: '🤖' }, // ← ruta avatar 1
  { id: 'a2', nombre: 'Gato',       src: '', emoji: '🐱' }, // ← ruta avatar 2
  { id: 'a3', nombre: 'Zorro',      src: '', emoji: '🦊' }, // ← ruta avatar 3
  { id: 'a4', nombre: 'Búho',       src: '', emoji: '🦉' }, // ← ruta avatar 4
  { id: 'a5', nombre: 'Astronauta', src: '', emoji: '🚀' }, // ← ruta avatar 5
];

/* Semáforo del mapa (Módulo 1) */
const ESTADOS = {
  disponible:  { texto: 'Disponible',          color: 'verde' },
  uso:         { texto: 'En uso',              color: 'azul' },
  observacion: { texto: 'Con observación',     color: 'amarillo' },
  fuera:       { texto: 'Fuera de servicio',   color: 'rojo' },
};
/* Botones tipo semáforo: reporte (alumno/admin) y revisión (técnico) */
const REPORTE = [
  { id: 'ok',    color: 'verde',    titulo: 'Buen estado',   detalle: 'Funcionamiento estable y buen rendimiento' },
  { id: 'obs',   color: 'amarillo', titulo: 'En reparación', detalle: 'Falla menor o en reparación' },
  { id: 'fuera', color: 'rojo',     titulo: 'Mal estado',    detalle: 'El equipo no responde o le faltan piezas' },
];
const REVISION = [
  { id: 'ok',    color: 'verde',    titulo: 'Reparado',      ticket: 'Resuelto' },
  { id: 'obs',   color: 'amarillo', titulo: 'En reparación', ticket: 'En revisión' },
  { id: 'fuera', color: 'rojo',     titulo: 'Pendiente',     ticket: 'Abierto' },
];
const TIPOS_FALLA = ['Falla de hardware', 'Sin conexión a red', 'Software faltante', 'Periférico dañado'];
const PRIORIDADES = ['Baja', 'Media', 'Alta'];
const ESTATUS_TICKET = ['Abierto', 'En revisión', 'Resuelto'];
const GRUPOS = ['2AMP', '2BMP', '4AMP', '4BMP', '6AMP', '6BMP'];
const LABORATORIOS = [1, 2];
const SOFTWARE = ['Windows 11', 'Ubuntu', 'VS Code', 'Python', 'Java JDK', 'NetBeans', 'XAMPP', 'MySQL', 'Docker'];
const ROLES = { alumno: 'Alumno', admin: 'Administrador', tecnico: 'Técnico' };
