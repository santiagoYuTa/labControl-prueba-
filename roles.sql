-- Cambia los correos por los que creaste en Authentication > Users, y ejecuta.
update public.perfiles set rol = 'admin', nombre = 'Encargado'
 where id = (select id from auth.users where email = 'CORREO_DEL_ADMIN');
update public.perfiles set rol = 'tecnico', nombre = 'Técnico'
 where id = (select id from auth.users where email = 'CORREO_DEL_TECNICO');
-- Comprobación
select u.email, p.rol from public.perfiles p join auth.users u on u.id = p.id;
