-- LabControl: tablas, reglas y permisos. Ejecutar UNA vez en Supabase > SQL Editor.
begin;

-- 1. TABLAS
create table public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  rol text not null default 'alumno' check (rol in ('alumno','admin','tecnico')),
  nombre text not null, apellidos text not null default '',
  matricula text unique, lista int check (lista between 1 and 99),
  avatar text not null default 'a1' check (avatar in ('a1','a2','a3','a4','a5'))
);
create table public.equipos (
  id text primary key,
  lab int not null check (lab in (1,2)),
  numero int not null check (numero between 1 and 99),
  serie text not null unique,
  procesador text not null, ram text not null, almacenamiento text not null, perifericos text not null,
  software text[] not null,
  condicion text not null default 'ok' check (condicion in ('ok','obs','fuera')),
  unique (lab, numero)
);
create table public.sesiones (
  id bigint generated always as identity primary key,
  equipo text not null references public.equipos on delete cascade,
  alumno_id uuid references public.perfiles on delete set null,
  matricula text not null, alumno text not null, grupo text not null,
  docente text not null check (btrim(docente) <> ''),
  asignatura text not null check (btrim(asignatura) <> ''),
  entrada timestamptz not null default now(), salida timestamptz
);
create unique index una_sesion_por_equipo on public.sesiones (equipo) where salida is null;
create unique index una_sesion_por_matricula on public.sesiones (matricula) where salida is null;

create table public.tickets (
  id bigint generated always as identity primary key,
  equipo text not null references public.equipos on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfiles,
  tipo text not null check (tipo in ('Falla de hardware','Sin conexión a red','Software faltante','Periférico dañado')),
  prioridad text not null check (prioridad in ('Baja','Media','Alta')),
  descripcion text not null check (length(btrim(descripcion)) between 5 and 300),
  estatus text not null default 'Abierto' check (estatus in ('Abierto','En revisión','Resuelto')),
  fecha timestamptz not null default now()
);
create unique index sin_ticket_duplicado on public.tickets (equipo, tipo) where estatus <> 'Resuelto';

create table public.historial (
  id bigint generated always as identity primary key,
  ticket bigint not null references public.tickets on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfiles,
  estatus text not null, nota text not null check (btrim(nota) <> ''),
  fecha timestamptz not null default now()
);
create table public.registros (
  id bigint generated always as identity primary key,
  equipo text not null references public.equipos on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfiles,
  condicion text not null check (condicion in ('ok','obs','fuera')),
  comentario text not null check (length(btrim(comentario)) between 1 and 300),
  fecha timestamptz not null default now()
);

-- 2. FUNCIONES
create function public.mi_rol() returns text language sql stable security definer set search_path = ''
as $$ select rol from public.perfiles where id = auth.uid() $$;

-- Crea el perfil al registrarse. El rol SIEMPRE empieza como alumno.
create function public.crear_perfil() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  insert into public.perfiles (id, nombre, apellidos, matricula, lista, avatar) values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data->>'nombre'),''), 'Sin nombre'),
    coalesce(new.raw_user_meta_data->>'apellidos', ''),
    nullif(upper(btrim(new.raw_user_meta_data->>'matricula')),''),
    nullif(new.raw_user_meta_data->>'lista','')::int,
    coalesce(new.raw_user_meta_data->>'avatar', 'a1'));
  return new;
end $$;
create trigger al_registrarse after insert on auth.users for each row execute function public.crear_perfil();

-- Semáforo del mapa (no revela datos de otros alumnos)
create function public.estado_equipos() returns table (equipo text, estado text)
language sql stable security definer set search_path = ''
as $$
  select e.id, case
    when e.condicion = 'fuera' or exists (select 1 from public.tickets t where t.equipo = e.id and t.estatus <> 'Resuelto' and t.prioridad = 'Alta') then 'fuera'
    when exists (select 1 from public.sesiones s where s.equipo = e.id and s.salida is null) then 'uso'
    when e.condicion = 'obs' or exists (select 1 from public.tickets t where t.equipo = e.id and t.estatus <> 'Resuelto') then 'observacion'
    else 'disponible' end
  from public.equipos e where auth.uid() is not null
$$;

create function public.validar_sesion() returns trigger language plpgsql security definer set search_path = ''
as $$ declare p public.perfiles; begin
  if tg_op = 'UPDATE' then
    if old.salida is not null then raise exception 'La sesión ya estaba cerrada'; end if;
    new.salida := now(); return new;
  end if;
  if public.mi_rol() = 'alumno' then
    select * into p from public.perfiles where id = auth.uid();
    new.alumno_id := p.id; new.matricula := p.matricula; new.alumno := p.nombre || ' ' || p.apellidos;
  end if;
  new.entrada := now(); new.salida := null;
  if (select x.estado from public.estado_equipos() x where x.equipo = new.equipo) is distinct from 'disponible' then
    raise exception 'El equipo no está disponible';
  end if;
  return new;
end $$;
create trigger validar_sesion before insert or update on public.sesiones for each row execute function public.validar_sesion();

-- El técnico solo puede cambiar la condición del equipo
create function public.limitar_tecnico() returns trigger language plpgsql set search_path = ''
as $$ begin
  if public.mi_rol() = 'tecnico' and (to_jsonb(new) - 'condicion') <> (to_jsonb(old) - 'condicion') then
    raise exception 'El técnico solo puede cambiar la condición';
  end if;
  return new;
end $$;
create trigger limitar_tecnico before update on public.equipos for each row execute function public.limitar_tecnico();

-- Cambiar estatus de un ticket + historial + mapa, todo junto
create function public.actualizar_ticket(p_ticket bigint, p_estatus text, p_nota text) returns void
language plpgsql set search_path = ''
as $$ declare v_equipo text; begin
  update public.tickets set estatus = p_estatus where id = p_ticket returning equipo into v_equipo;
  if v_equipo is null then raise exception 'Sin permiso o el ticket no existe'; end if;
  insert into public.historial (ticket, estatus, nota) values (p_ticket, p_estatus, p_nota);
  if p_estatus = 'Resuelto' and not exists (select 1 from public.tickets where equipo = v_equipo and estatus <> 'Resuelto') then
    update public.equipos set condicion = 'ok' where id = v_equipo;
  end if;
end $$;

-- 3. PERMISOS (qué operaciones se permiten)
revoke all on public.perfiles, public.equipos, public.sesiones, public.tickets, public.historial, public.registros from anon, authenticated;
grant select on public.perfiles, public.equipos, public.sesiones, public.tickets, public.historial, public.registros to authenticated;
grant insert, delete on public.equipos to authenticated;
grant update (serie, procesador, ram, almacenamiento, perifericos, software, condicion) on public.equipos to authenticated;
grant insert (equipo, alumno_id, matricula, alumno, grupo, docente, asignatura) on public.sesiones to authenticated;
grant update (salida) on public.sesiones to authenticated;
grant insert (equipo, tipo, prioridad, descripcion) on public.tickets to authenticated;
grant update (estatus) on public.tickets to authenticated;
grant insert (ticket, estatus, nota) on public.historial to authenticated;
grant insert (equipo, condicion, comentario) on public.registros to authenticated;
revoke execute on function public.mi_rol(), public.estado_equipos(), public.actualizar_ticket(bigint,text,text),
  public.crear_perfil(), public.validar_sesion(), public.limitar_tecnico() from public, anon;
grant execute on function public.mi_rol(), public.estado_equipos(), public.actualizar_ticket(bigint,text,text) to authenticated;

-- 4. RLS (sobre qué filas)
alter table public.perfiles  enable row level security;
alter table public.equipos   enable row level security;
alter table public.sesiones  enable row level security;
alter table public.tickets   enable row level security;
alter table public.historial enable row level security;
alter table public.registros enable row level security;

create policy ver on public.perfiles for select to authenticated using (id = auth.uid() or public.mi_rol() in ('admin','tecnico'));
create policy ver on public.equipos for select to authenticated using (true);
create policy alta on public.equipos for insert to authenticated with check (public.mi_rol() = 'admin');
create policy baja on public.equipos for delete to authenticated using (public.mi_rol() = 'admin');
create policy cambio on public.equipos for update to authenticated using (public.mi_rol() in ('admin','tecnico'));
create policy ver on public.sesiones for select to authenticated using (alumno_id = auth.uid() or public.mi_rol() in ('admin','tecnico'));
create policy entrada on public.sesiones for insert to authenticated with check (alumno_id = auth.uid() or public.mi_rol() = 'admin');
create policy salida on public.sesiones for update to authenticated using (alumno_id = auth.uid() or public.mi_rol() = 'admin');
create policy ver on public.tickets for select to authenticated using (autor_id = auth.uid() or public.mi_rol() in ('admin','tecnico'));
create policy reportar on public.tickets for insert to authenticated with check (autor_id = auth.uid());
create policy seguimiento on public.tickets for update to authenticated using (public.mi_rol() in ('admin','tecnico'));
create policy ver on public.historial for select to authenticated using (public.mi_rol() in ('admin','tecnico')
  or exists (select 1 from public.tickets t where t.id = ticket and t.autor_id = auth.uid()));
create policy anotar on public.historial for insert to authenticated with check (autor_id = auth.uid() and public.mi_rol() in ('admin','tecnico'));
create policy ver on public.registros for select to authenticated using (autor_id = auth.uid() or public.mi_rol() in ('admin','tecnico'));
create policy crear on public.registros for insert to authenticated with check (autor_id = auth.uid());

-- 5. DATOS INICIALES: 12 equipos por laboratorio
insert into public.equipos (id, lab, numero, serie, procesador, ram, almacenamiento, perifericos, software)
select format('LAB%s-PC%s', l, lpad(n::text, 2, '0')), l, n, format('SN-%s%s', l, lpad(n::text, 4, '0')),
  case l when 1 then 'Intel Core i5-12400' else 'AMD Ryzen 5 5600G' end,
  case l when 1 then '16 GB' else '8 GB' end, '512 GB SSD', 'Completos',
  case l when 1 then array['Windows 11','VS Code','Python','XAMPP','MySQL']
         else array['Ubuntu','VS Code','Java JDK','NetBeans','Docker'] end
from generate_series(1,2) l, generate_series(1,12) n;

commit;
