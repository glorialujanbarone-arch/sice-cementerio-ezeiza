-- =====================================================================
-- SICE — Etapa 1: usuarios, roles, permisos y registro de auditoría
-- Reglas del diseño: todo deja rastro (registro inalterable), permisos
-- por rol + permisos individuales, nada visible sin habilitación.
-- =====================================================================

-- ---------- Roles ----------
create type public.rol_sice as enum (
  'asesora',              -- Asesora legal y técnica con auditoría (Glo)
  'director',
  'jefe_gabinete',
  'supervisora_admin',    -- Supervisión de Administración
  'supervisor_campo',
  'administrativo',       -- Administrativo / cajero
  'pozero'
);

-- ---------- Perfiles (uno por cada cuenta de acceso) ----------
create table public.perfiles (
  id                 uuid primary key references auth.users (id) on delete restrict,
  nombre_completo    text not null default '',
  usuario            text unique,             -- nombre de usuario (personal sin email)
  rol                public.rol_sice,         -- null = pendiente de habilitación
  activo             boolean not null default false,
  debe_cambiar_clave boolean not null default true,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now()
);
comment on table public.perfiles is 'Personal con acceso al SICE. Se crea solo al dar de alta una cuenta; Glo asigna rol y habilita.';

-- ---------- Catálogo de permisos ----------
create table public.permisos (
  codigo      text primary key,
  descripcion text not null
);

insert into public.permisos (codigo, descripcion) values
  ('ver_datos_deudos',           'Ver datos personales de deudos y titulares'),
  ('ver_fotos_expedientes',      'Ver fotos de expedientes'),
  ('cargar_fotos',               'Cargar fotos de expedientes'),
  ('caja',                       'Operar la caja y emitir recibos'),
  ('exportar_listados_diarios',  'Exportar listados del trabajo diario (turnos, caja del día, La Palabra, Jefatura)'),
  ('exportar_libro_completo',    'Exportar el Libro completo'),
  ('exportar_todo',              'Exportar cualquier módulo, listado o informe'),
  ('aprobar_listados_semanales', 'Aprobar listados de La Palabra y Jefatura de Gabinete'),
  ('aprobar_salidas',            'Aprobar todo lo que sale del sistema (notificaciones, oficios, pases, pedidos)'),
  ('anular',                     'Anular expedientes, fotos y órdenes'),
  ('validar_dia',                'Validar el día y configurar la guardia'),
  ('aprobar_planes_pago',        'Aprobar planes de pago'),
  ('revisar_marcas_campo',       'Revisar las marcas de los pozeros antes de administración'),
  ('marcar_tareas_campo',        'Marcar tareas de campo, rastrillaje y constatación ocular'),
  ('ver_tablero',                'Ver el tablero con gráficos'),
  ('ver_auditoria',              'Ver el área de auditoría y alertas'),
  ('administrar_usuarios',       'Dar de alta y de baja usuarios, asignar roles y permisos');

-- ---------- Permisos por rol (valores por defecto) ----------
create table public.permisos_rol (
  rol     public.rol_sice not null,
  permiso text not null references public.permisos (codigo),
  primary key (rol, permiso)
);

insert into public.permisos_rol (rol, permiso)
select 'asesora', codigo from public.permisos;

insert into public.permisos_rol (rol, permiso) values
  ('director', 'ver_datos_deudos'), ('director', 'ver_fotos_expedientes'), ('director', 'ver_tablero'),
  ('jefe_gabinete', 'ver_datos_deudos'), ('jefe_gabinete', 'ver_fotos_expedientes'), ('jefe_gabinete', 'ver_tablero'),
  ('supervisora_admin', 'ver_datos_deudos'), ('supervisora_admin', 'ver_fotos_expedientes'),
  ('supervisora_admin', 'cargar_fotos'), ('supervisora_admin', 'caja'),
  ('supervisora_admin', 'exportar_listados_diarios'), ('supervisora_admin', 'exportar_libro_completo'),
  ('supervisora_admin', 'aprobar_listados_semanales'), ('supervisora_admin', 'validar_dia'),
  ('supervisora_admin', 'aprobar_planes_pago'),
  ('supervisor_campo', 'ver_datos_deudos'), ('supervisor_campo', 'ver_fotos_expedientes'),
  ('supervisor_campo', 'revisar_marcas_campo'), ('supervisor_campo', 'marcar_tareas_campo'),
  ('administrativo', 'ver_datos_deudos'), ('administrativo', 'ver_fotos_expedientes'),
  ('administrativo', 'cargar_fotos'), ('administrativo', 'caja'),
  ('administrativo', 'exportar_listados_diarios'), ('administrativo', 'aprobar_listados_semanales'),
  ('pozero', 'marcar_tareas_campo');

-- ---------- Permisos individuales (agregan o quitan sobre el rol) ----------
create table public.permisos_individuales (
  usuario_id   uuid not null references public.perfiles (id) on delete restrict,
  permiso      text not null references public.permisos (codigo),
  concedido    boolean not null,           -- true = se agrega; false = se quita
  otorgado_por uuid references public.perfiles (id),
  otorgado_en  timestamptz not null default now(),
  primary key (usuario_id, permiso)
);

-- ---------- Registro de auditoría (inalterable) ----------
create table public.log_auditoria (
  id          bigint generated always as identity primary key,
  fecha       timestamptz not null default now(),
  usuario_id  uuid,
  accion      text not null,
  tabla       text,
  registro_id text,
  detalle     jsonb not null default '{}'::jsonb
);
create index log_auditoria_fecha_idx on public.log_auditoria (fecha desc);
create index log_auditoria_usuario_idx on public.log_auditoria (usuario_id, fecha desc);
comment on table public.log_auditoria is 'Registro inalterable: no admite modificaciones ni borrados.';

create function public.log_auditoria_inalterable() returns trigger
language plpgsql as $$
begin
  raise exception 'El registro de auditoría no se puede modificar ni borrar.';
end $$;

create trigger log_auditoria_sin_cambios
  before update or delete on public.log_auditoria
  for each row execute function public.log_auditoria_inalterable();
create trigger log_auditoria_sin_truncate
  before truncate on public.log_auditoria
  for each statement execute function public.log_auditoria_inalterable();

-- =====================================================================
-- Funciones de ayuda (usadas por las reglas de seguridad)
-- =====================================================================
create function public.mi_rol() returns public.rol_sice
language sql stable security definer set search_path = '' as $$
  select p.rol from public.perfiles p where p.id = auth.uid() and p.activo
$$;

create function public.tiene_permiso(p_permiso text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select pi.concedido from public.permisos_individuales pi
      where pi.usuario_id = auth.uid() and pi.permiso = p_permiso),
    exists (select 1 from public.perfiles p
              join public.permisos_rol pr on pr.rol = p.rol
             where p.id = auth.uid() and p.activo and pr.permiso = p_permiso)
  ) and exists (select 1 from public.perfiles p where p.id = auth.uid() and p.activo)
$$;

create function public.es_asesora() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles p
                  where p.id = auth.uid() and p.activo and p.rol = 'asesora')
$$;

create function public.registrar(p_usuario uuid, p_accion text, p_tabla text,
                                 p_registro text, p_detalle jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.log_auditoria (usuario_id, accion, tabla, registro_id, detalle)
  values (p_usuario, p_accion, p_tabla, p_registro, coalesce(p_detalle, '{}'::jsonb))
$$;

-- =====================================================================
-- Alta automática del perfil al crear una cuenta
-- =====================================================================
create function public.crear_perfil_nuevo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, usuario)
  values (new.id,
          case when new.email like '%@sice.invalid'
               then split_part(new.email, '@', 1) end);
  perform public.registrar(null, 'alta_cuenta', 'perfiles', new.id::text,
                           jsonb_build_object('estado', 'pendiente de habilitación'));
  return new;
end $$;

create trigger al_crear_cuenta
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo();

-- =====================================================================
-- Operaciones permitidas (todas dejan rastro)
-- =====================================================================

-- Perfil propio + permisos efectivos
create function public.mi_perfil() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'nombre_completo', p.nombre_completo, 'usuario', p.usuario,
    'rol', p.rol, 'activo', p.activo, 'debe_cambiar_clave', p.debe_cambiar_clave,
    'permisos', coalesce((
      select jsonb_agg(x.codigo order by x.codigo) from public.permisos x
       where public.tiene_permiso(x.codigo)), '[]'::jsonb))
  from public.perfiles p where p.id = auth.uid()
$$;

-- Eventos de la sesión que registra la app (ingreso, salida, cierre por inactividad)
create function public.registrar_evento(p_accion text, p_detalle jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sesión no iniciada.'; end if;
  if p_accion not in ('ingreso', 'salida', 'cierre_por_inactividad', 'ingreso_rechazado_inactivo') then
    raise exception 'Evento no permitido: %', p_accion;
  end if;
  perform public.registrar(auth.uid(), p_accion, null, null, p_detalle);
end $$;

-- Después de cambiar la contraseña inicial
create function public.marcar_clave_cambiada() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.perfiles set debe_cambiar_clave = false, actualizado_en = now()
   where id = auth.uid();
  perform public.registrar(auth.uid(), 'cambio_de_clave', 'perfiles', auth.uid()::text, '{}'::jsonb);
end $$;

-- Glo: modificar datos, rol y habilitación de un usuario
create function public.admin_actualizar_usuario(
  p_id uuid, p_nombre text, p_rol public.rol_sice, p_activo boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare antes public.perfiles;
begin
  if not public.tiene_permiso('administrar_usuarios') then
    raise exception 'No tiene permiso para administrar usuarios.';
  end if;
  if p_id = auth.uid() and (p_activo is false or p_rol is distinct from 'asesora') then
    raise exception 'No puede quitarse a sí misma el rol ni la habilitación.';
  end if;
  select * into antes from public.perfiles where id = p_id for update;
  if not found then raise exception 'Usuario inexistente.'; end if;
  update public.perfiles
     set nombre_completo = coalesce(nullif(trim(p_nombre), ''), nombre_completo),
         rol = p_rol, activo = p_activo, actualizado_en = now()
   where id = p_id;
  perform public.registrar(auth.uid(), 'modificacion_usuario', 'perfiles', p_id::text,
    jsonb_build_object(
      'antes',   jsonb_build_object('nombre', antes.nombre_completo, 'rol', antes.rol, 'activo', antes.activo),
      'despues', jsonb_build_object('nombre', coalesce(nullif(trim(p_nombre), ''), antes.nombre_completo),
                                    'rol', p_rol, 'activo', p_activo)));
end $$;

-- Glo: agregar o quitar un permiso individual (p_concedido null = volver al del rol)
create function public.admin_permiso_individual(p_id uuid, p_permiso text, p_concedido boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.tiene_permiso('administrar_usuarios') then
    raise exception 'No tiene permiso para administrar usuarios.';
  end if;
  if p_id = auth.uid() then
    raise exception 'No puede modificar sus propios permisos.';
  end if;
  if p_concedido is null then
    delete from public.permisos_individuales where usuario_id = p_id and permiso = p_permiso;
  else
    insert into public.permisos_individuales (usuario_id, permiso, concedido, otorgado_por)
    values (p_id, p_permiso, p_concedido, auth.uid())
    on conflict (usuario_id, permiso)
    do update set concedido = excluded.concedido, otorgado_por = excluded.otorgado_por, otorgado_en = now();
  end if;
  perform public.registrar(auth.uid(), 'permiso_individual', 'permisos_individuales', p_id::text,
    jsonb_build_object('permiso', p_permiso,
      'valor', case when p_concedido is null then 'según rol'
                    when p_concedido then 'agregado' else 'quitado' end));
end $$;

-- =====================================================================
-- Seguridad por filas (RLS) y permisos de acceso
-- =====================================================================
alter table public.perfiles              enable row level security;
alter table public.permisos              enable row level security;
alter table public.permisos_rol          enable row level security;
alter table public.permisos_individuales enable row level security;
alter table public.log_auditoria         enable row level security;

create policy perfiles_ver on public.perfiles for select to authenticated
  using (id = auth.uid() or public.tiene_permiso('administrar_usuarios'));
create policy permisos_ver on public.permisos for select to authenticated using (true);
create policy permisos_rol_ver on public.permisos_rol for select to authenticated using (true);
create policy permisos_individuales_ver on public.permisos_individuales for select to authenticated
  using (usuario_id = auth.uid() or public.tiene_permiso('administrar_usuarios'));
create policy auditoria_ver on public.log_auditoria for select to authenticated
  using (public.tiene_permiso('ver_auditoria'));
-- Sin políticas de alta/modificación/borrado: todo cambio pasa por las funciones de arriba.

revoke all on public.perfiles, public.permisos, public.permisos_rol,
              public.permisos_individuales, public.log_auditoria from anon, authenticated;
grant select on public.perfiles, public.permisos, public.permisos_rol,
                public.permisos_individuales, public.log_auditoria to authenticated;

revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.mi_perfil(), public.registrar_evento(text, jsonb), public.marcar_clave_cambiada(),
  public.admin_actualizar_usuario(uuid, text, public.rol_sice, boolean),
  public.admin_permiso_individual(uuid, text, boolean),
  public.tiene_permiso(text), public.es_asesora(), public.mi_rol()
to authenticated;
