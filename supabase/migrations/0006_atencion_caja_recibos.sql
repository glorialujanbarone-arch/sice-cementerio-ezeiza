-- =====================================================================
-- SICE — Etapa 3: atención, titular, renovación, caja y recibos.
-- Diseño: secciones 4, 7 y 10. Aprobada por Glo el 17/12/2026.
-- Todo se escribe por funciones que verifican el permiso y dejan rastro.
-- =====================================================================

-- Fecha de hoy en Argentina (la base trabaja en UTC).
create function public.hoy() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date
$$;

create function public.tiene_rol(p_roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles p
                  where p.id = auth.uid() and p.activo and p.rol::text = any (p_roles))
$$;

-- Ve la caja: quien cobra, la auditoría y la conducción (solo lectura).
create function public.puede_ver_caja() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.tiene_permiso('caja') or public.tiene_permiso('ver_auditoria')
      or public.tiene_rol(array['director', 'jefe_gabinete'])
$$;

-- ---------------------------------------------------------------------
-- Configuración: tarifas, parámetros y numeración de recibos
-- ---------------------------------------------------------------------
create table public.tarifas (
  id bigint generated always as identity primary key,
  concepto text not null check (concepto in ('renovacion_tierra', 'renovacion_nicho_ataud', 'renovacion_nicho_urna')),
  importe numeric(12, 2) not null check (importe >= 0),
  vigente_desde date not null,
  ordenanza text,
  creado_por uuid references public.perfiles(id),
  creado_en timestamptz not null default now()
);

create table public.parametros (
  clave text primary key,
  valor jsonb not null,
  actualizado_por uuid references public.perfiles(id),
  actualizado_en timestamptz not null default now()
);
insert into public.parametros (clave, valor) values
  ('anulacion_solo_mismo_dia', 'true'),
  ('periodo_tierra_anios', '2'),
  ('periodo_nicho_anios', '5'),
  ('plazo_inicial_anios', '5'),
  ('maximo_tierra_anios', '7');

-- Numeración sin saltos (una secuencia deja huecos si algo falla).
create table public.numeracion (
  clave text primary key,
  ultimo bigint,
  fijado_por uuid references public.perfiles(id),
  fijado_en timestamptz,
  nota text
);
insert into public.numeracion (clave, ultimo) values ('recibo', null);

create function public.parametro(p_clave text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select valor from public.parametros where clave = p_clave
$$;

create function public.tarifa_vigente(p_concepto text) returns numeric
language sql stable security definer set search_path = '' as $$
  select importe from public.tarifas
   where concepto = p_concepto and vigente_desde <= public.hoy()
   order by vigente_desde desc, id desc limit 1
$$;

-- ---------------------------------------------------------------------
-- Personas y titulares
-- ---------------------------------------------------------------------
create table public.personas (
  id bigint generated always as identity primary key,
  nombre text not null,
  dni text,
  cuil text,
  domicilio text,
  localidad text,
  telefono text,
  email text,
  creado_por uuid references public.perfiles(id),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index personas_dni on public.personas (dni);

-- Historial de domicilios y teléfonos (sección 5: "teléfono actual con historial").
create table public.personas_historial (
  id bigint generated always as identity primary key,
  persona_id bigint not null references public.personas(id) on delete cascade,
  fecha timestamptz not null default now(),
  usuario_id uuid references public.perfiles(id),
  antes jsonb not null,
  despues jsonb not null
);

create table public.titularidades (
  id bigint generated always as identity primary key,
  expediente_id bigint not null references public.expedientes(id) on delete cascade,
  persona_id bigint not null references public.personas(id),
  vinculo text,
  desde date not null default public.hoy(),
  hasta date,
  creado_por uuid references public.perfiles(id),
  creado_en timestamptz not null default now()
);
create unique index titularidades_actual on public.titularidades (expediente_id) where hasta is null;

-- ---------------------------------------------------------------------
-- Caja, atenciones, recibos
-- ---------------------------------------------------------------------
create table public.cajas (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles(id),
  fecha date not null default public.hoy(),
  abierta_en timestamptz not null default now(),
  cerrada_en timestamptz,
  observaciones text
);
create unique index cajas_abierta on public.cajas (usuario_id) where cerrada_en is null;

create table public.atenciones (
  id bigint generated always as identity primary key,
  inicio timestamptz not null default now(),
  fin timestamptz,
  usuario_id uuid not null references public.perfiles(id),
  expediente_id bigint not null references public.expedientes(id),
  visitante_nombre text not null,
  visitante_dni text,
  es_titular boolean not null default false,
  vencido_al_inicio boolean not null default false,
  resultado text check (resultado in ('renovo', 'pago', 'solo_consulto', 'turno', 'actualizo_datos', 'otro', 'sin_cerrar')),
  notas text
);
create unique index atenciones_abierta on public.atenciones (usuario_id) where fin is null;

create table public.recibos (
  id bigint generated always as identity primary key,
  numero bigint not null unique,
  emitido_en timestamptz not null default now(),
  fecha date not null default public.hoy(),
  caja_id bigint not null references public.cajas(id),
  usuario_id uuid not null references public.perfiles(id),
  atencion_id bigint references public.atenciones(id),
  expediente_id bigint not null references public.expedientes(id),
  nro_orden integer,
  fallecido text,
  ubicacion text,
  titular_persona_id bigint references public.personas(id),
  titular_nombre text not null,
  titular_dni text,
  concepto text not null,
  detalle jsonb not null default '{}',
  importe numeric(12, 2) not null,
  medio text not null check (medio in ('efectivo', 'transferencia', 'tarjeta')),
  referencia_pago text,
  codigo_verificacion text not null unique,
  impresiones integer not null default 0,
  estado text not null default 'emitido' check (estado in ('emitido', 'anulado')),
  anulado_en timestamptz,
  anulado_por uuid references public.perfiles(id),
  motivo_anulacion text,
  anulacion_aprobada_por uuid references public.perfiles(id),
  anulacion_aprobada_en timestamptz
);
create index recibos_expediente on public.recibos (expediente_id);
create index recibos_caja on public.recibos (caja_id);

alter table public.renovaciones
  add column tipo text check (tipo in ('tierra', 'nicho_ataud', 'nicho_urna')),
  add column periodo_anios integer,
  add column recibo_id bigint references public.recibos(id),
  add column excepcion boolean not null default false,
  add column anulada boolean not null default false,
  add column creado_por uuid references public.perfiles(id);

alter table public.expedientes
  add column bloqueo_judicial boolean not null default false,
  add column bloqueo_motivo text;

-- Autorización de renovación de excepción (1 o 2 años), dada por Glo.
create table public.autorizaciones (
  id bigint generated always as identity primary key,
  expediente_id bigint not null references public.expedientes(id),
  tipo text not null check (tipo = 'renovacion_excepcion'),
  anios integer not null check (anios in (1, 2)),
  motivo text not null,
  autorizado_por uuid not null references public.perfiles(id),
  autorizado_en timestamptz not null default now(),
  usada_en_recibo bigint references public.recibos(id)
);

create table public.alertas (
  id bigint generated always as identity primary key,
  creada_en timestamptz not null default now(),
  tipo text not null,
  prioridad text not null default 'normal' check (prioridad in ('normal', 'alta')),
  expediente_id bigint references public.expedientes(id),
  usuario_id uuid references public.perfiles(id),
  origen text unique,
  detalle text,
  estado text not null default 'nueva' check (estado in ('nueva', 'cerrada')),
  cerrada_por uuid references public.perfiles(id),
  cerrada_en timestamptz,
  nota text
);

-- ---------------------------------------------------------------------
-- Seguridad (solo lectura desde la app)
-- ---------------------------------------------------------------------
alter table public.tarifas enable row level security;
alter table public.parametros enable row level security;
alter table public.numeracion enable row level security;
alter table public.personas enable row level security;
alter table public.personas_historial enable row level security;
alter table public.titularidades enable row level security;
alter table public.cajas enable row level security;
alter table public.atenciones enable row level security;
alter table public.recibos enable row level security;
alter table public.autorizaciones enable row level security;
alter table public.alertas enable row level security;

revoke all on public.tarifas, public.parametros, public.numeracion, public.personas, public.personas_historial,
  public.titularidades, public.cajas, public.atenciones, public.recibos, public.autorizaciones, public.alertas
  from anon, authenticated;
grant select on public.tarifas, public.parametros, public.numeracion, public.personas, public.personas_historial,
  public.titularidades, public.cajas, public.atenciones, public.recibos, public.autorizaciones, public.alertas
  to authenticated;

create policy leer on public.tarifas for select to authenticated using (public.usuario_activo());
create policy leer on public.parametros for select to authenticated using (public.usuario_activo());
create policy leer on public.numeracion for select to authenticated using (public.puede_ver_caja());
create policy leer on public.personas for select to authenticated using (public.tiene_permiso('ver_datos_deudos'));
create policy leer on public.personas_historial for select to authenticated using (public.tiene_permiso('ver_datos_deudos'));
create policy leer on public.titularidades for select to authenticated using (public.tiene_permiso('ver_datos_deudos'));
create policy leer on public.cajas for select to authenticated using (public.puede_ver_caja());
create policy leer on public.atenciones for select to authenticated using (
  usuario_id = auth.uid() or public.tiene_permiso('ver_auditoria'));
create policy leer on public.recibos for select to authenticated using (public.puede_ver_caja());
create policy leer on public.autorizaciones for select to authenticated using (public.usuario_activo());
create policy leer on public.alertas for select to authenticated using (public.es_asesora());

-- ---------------------------------------------------------------------
-- Vencimiento: último renovado (no anulado) o inhumación + plazo inicial.
-- ---------------------------------------------------------------------
create function public.vencimiento_actual(p_expediente bigint) returns date
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select max(r.vencimiento) from public.renovaciones r where r.expediente_id = p_expediente and not r.anulada),
    (select (e.fecha_inhumacion + make_interval(years => (public.parametro('plazo_inicial_anios'))::int))::date
       from public.expedientes e where e.id = p_expediente))
$$;

create or replace function public.buscar_expedientes(p_q text, p_limite integer default 50)
returns table (
  id bigint, nro_orden integer, fallecido text, dni text, parcela text, fila text, sector text,
  nivel text, tipo_ubicacion text, destino text, estado text, fecha_inhumacion date,
  ultimo_vencimiento date, coincide text, pendientes integer)
language plpgsql stable security invoker set search_path = '' as $$
declare
  q text := public.normalizar(p_q);
  digitos text := regexp_replace(coalesce(p_q, ''), '\D', '', 'g');
  es_numero boolean := coalesce(p_q, '') ~ '^\s*[0-9][0-9.\s]*$';
  palabras text[];
begin
  if q = '' or (length(q) < 2 and not es_numero) then return; end if;
  palabras := regexp_split_to_array(q, ' ');
  return query
  select e.id, e.nro_orden, e.fallecido, e.dni, e.parcela, e.fila, e.sector, e.nivel,
         e.tipo_ubicacion, e.destino, e.estado, e.fecha_inhumacion,
         public.vencimiento_actual(e.id),
         m.coincide,
         (select count(*)::integer from public.revisiones v where v.expediente_id = e.id and v.estado = 'pendiente')
    from public.expedientes e
    cross join lateral (select case
      when es_numero and e.nro_orden::text = ltrim(digitos, '0') then 'orden'
      when es_numero and length(digitos) >= 6 and e.dni_numero = digitos then 'dni'
      when public.normalizar(e.parcela) = q then 'parcela'
      when public.normalizar(e.parcela) like q || '%' then 'parcela_inicio'
      when not exists (select 1 from unnest(palabras) w where position(w in e.busqueda) = 0) then 'nombre'
    end as coincide) m
   where m.coincide is not null
   order by array_position(array['orden', 'dni', 'parcela', 'parcela_inicio', 'nombre'], m.coincide),
            e.nro_orden nulls last
   limit least(coalesce(p_limite, 50), 200);
end $$;

-- ---------------------------------------------------------------------
-- Configuración (solo la Asesoría)
-- ---------------------------------------------------------------------
create function public.guardar_tarifa(p_concepto text, p_importe numeric, p_vigente_desde date, p_ordenanza text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede cargar tarifas.'; end if;
  if p_importe is null or p_importe < 0 then raise exception 'Importe inválido.'; end if;
  if p_vigente_desde is null then raise exception 'Indique desde cuándo rige.'; end if;
  insert into public.tarifas (concepto, importe, vigente_desde, ordenanza, creado_por)
  values (p_concepto, p_importe, p_vigente_desde, nullif(btrim(p_ordenanza), ''), auth.uid());
  perform public.registrar(auth.uid(), 'tarifa_cargada', 'tarifas', p_concepto,
    jsonb_build_object('concepto', p_concepto, 'importe', p_importe, 'vigente_desde', p_vigente_desde, 'ordenanza', p_ordenanza));
end $$;

create function public.guardar_parametro(p_clave text, p_valor jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare antes jsonb;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede cambiar la configuración.'; end if;
  if p_clave <> 'anulacion_solo_mismo_dia' then raise exception 'Ese parámetro no se puede cambiar desde aquí.'; end if;
  if jsonb_typeof(p_valor) <> 'boolean' then raise exception 'Valor inválido.'; end if;
  select valor into antes from public.parametros where clave = p_clave;
  update public.parametros set valor = p_valor, actualizado_por = auth.uid(), actualizado_en = now() where clave = p_clave;
  perform public.registrar(auth.uid(), 'parametro_cambiado', 'parametros', p_clave,
    jsonb_build_object('antes', antes, 'despues', p_valor));
end $$;

-- Se fija una sola vez, antes del primer recibo: continúa el último de papel.
create function public.fijar_numeracion_recibos(p_primer_numero bigint, p_nota text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede fijar la numeración.'; end if;
  if exists (select 1 from public.recibos) then raise exception 'Ya hay recibos emitidos: la numeración no se puede cambiar.'; end if;
  if p_primer_numero is null or p_primer_numero < 1 then raise exception 'Número inválido.'; end if;
  if coalesce(btrim(p_nota), '') = '' then raise exception 'Indique el lote de papel que se cierra (acta de cierre).'; end if;
  update public.numeracion set ultimo = p_primer_numero - 1, fijado_por = auth.uid(), fijado_en = now(), nota = btrim(p_nota)
   where clave = 'recibo';
  perform public.registrar(auth.uid(), 'numeracion_recibos', 'numeracion', 'recibo',
    jsonb_build_object('primer_numero', p_primer_numero, 'nota', btrim(p_nota)));
end $$;

create function public.bloquear_expediente(p_id bigint, p_bloqueado boolean, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede cambiar un bloqueo judicial.'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Indique el motivo.'; end if;
  update public.expedientes set bloqueo_judicial = p_bloqueado, bloqueo_motivo = btrim(p_motivo), actualizado_en = now()
   where id = p_id;
  perform public.registrar(auth.uid(), case when p_bloqueado then 'bloqueo_judicial' else 'desbloqueo_judicial' end,
    'expedientes', p_id::text, jsonb_build_object('motivo', btrim(p_motivo)));
end $$;

create function public.autorizar_excepcion(p_expediente bigint, p_anios integer, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría autoriza renovaciones de excepción.'; end if;
  if p_anios not in (1, 2) then raise exception 'La excepción es de 1 o 2 años.'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Indique el motivo.'; end if;
  if exists (select 1 from public.autorizaciones where expediente_id = p_expediente and usada_en_recibo is null) then
    raise exception 'Ya hay una autorización sin usar para este expediente.';
  end if;
  insert into public.autorizaciones (expediente_id, tipo, anios, motivo, autorizado_por)
  values (p_expediente, 'renovacion_excepcion', p_anios, btrim(p_motivo), auth.uid());
  perform public.registrar(auth.uid(), 'excepcion_autorizada', 'expedientes', p_expediente::text,
    jsonb_build_object('anios', p_anios, 'motivo', btrim(p_motivo)));
end $$;

-- ---------------------------------------------------------------------
-- Caja
-- ---------------------------------------------------------------------
create function public.abrir_caja() returns bigint
language plpgsql security definer set search_path = '' as $$
declare nueva bigint;
begin
  if not public.tiene_permiso('caja') then raise exception 'No tiene permiso de caja.'; end if;
  if exists (select 1 from public.cajas where usuario_id = auth.uid() and cerrada_en is null) then
    raise exception 'Ya tiene una caja abierta.';
  end if;
  insert into public.cajas (usuario_id) values (auth.uid()) returning id into nueva;
  perform public.registrar(auth.uid(), 'caja_abierta', 'cajas', nueva::text, '{}');
  return nueva;
end $$;

-- Alerta por consultas de expedientes vencidos sin recibo (sección 4).
-- Revisa las consultas del cajero en un día; prioridad alta fin de semana.
create function public.generar_alertas_consultas(p_usuario uuid, p_dia date)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.alertas (tipo, prioridad, expediente_id, usuario_id, origen, detalle)
  select 'consulta_vencido_sin_recibo',
         case when extract(isodow from p_dia) in (6, 7) then 'alta' else 'normal' end,
         c.expediente_id, c.usuario_id, 'consulta:' || c.usuario_id || ':' || c.expediente_id || ':' || p_dia,
         'Consultó el N° ' || coalesce(e.nro_orden::text, 's/n') || ' (vencido el ' ||
           to_char(public.vencimiento_actual(e.id), 'DD/MM/YYYY') || ') y ese día no se emitió recibo.'
    from (select distinct usuario_id, expediente_id from public.consultas
           where usuario_id = p_usuario
             and (fecha at time zone 'America/Argentina/Buenos_Aires')::date = p_dia) c
    join public.expedientes e on e.id = c.expediente_id
    join public.perfiles p on p.id = c.usuario_id and p.rol in ('administrativo', 'supervisora_admin')
   where e.estado = 'activo'
     and public.vencimiento_actual(e.id) < p_dia
     and not exists (select 1 from public.recibos r
                      where r.expediente_id = e.id and r.fecha = p_dia and r.estado = 'emitido')
     -- si hubo atención registrada, la alerta la genera el cierre de la atención
     and not exists (select 1 from public.atenciones at
                      where at.usuario_id = c.usuario_id and at.expediente_id = c.expediente_id
                        and (at.inicio at time zone 'America/Argentina/Buenos_Aires')::date = p_dia)
  on conflict (origen) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Para la Asesoría: revisa todos los días anteriores que falten.
create function public.actualizar_alertas() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; total integer := 0;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría.'; end if;
  for r in select distinct usuario_id, (fecha at time zone 'America/Argentina/Buenos_Aires')::date dia
             from public.consultas
            where (fecha at time zone 'America/Argentina/Buenos_Aires')::date < public.hoy() loop
    total := total + public.generar_alertas_consultas(r.usuario_id, r.dia);
  end loop;
  return total;
end $$;

create function public.cerrar_caja(p_observaciones text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.cajas; abiertas integer; totales jsonb;
begin
  select * into c from public.cajas where usuario_id = auth.uid() and cerrada_en is null for update;
  if c.id is null then raise exception 'No tiene una caja abierta.'; end if;
  -- atenciones que quedaron abiertas
  update public.atenciones set fin = now(), resultado = 'sin_cerrar'
   where usuario_id = auth.uid() and fin is null;
  get diagnostics abiertas = row_count;
  if abiertas > 0 then
    insert into public.alertas (tipo, usuario_id, origen, detalle)
    values ('atencion_sin_cerrar', auth.uid(), 'caja_atenciones:' || c.id, abiertas || ' atención(es) sin cerrar al cerrar la caja.');
  end if;
  update public.cajas set cerrada_en = now(), observaciones = nullif(btrim(p_observaciones), '') where id = c.id;
  perform public.generar_alertas_consultas(auth.uid(), c.fecha);
  select jsonb_build_object(
    'recibos', count(*) filter (where estado = 'emitido'),
    'anulados', count(*) filter (where estado = 'anulado'),
    'total', coalesce(sum(importe) filter (where estado = 'emitido'), 0))
    into totales from public.recibos where caja_id = c.id;
  perform public.registrar(auth.uid(), 'caja_cerrada', 'cajas', c.id::text, totales);
  return totales;
end $$;

-- ---------------------------------------------------------------------
-- Atención (sección 4)
-- ---------------------------------------------------------------------
create function public.iniciar_atencion(p_expediente bigint, p_nombre text, p_dni text, p_es_titular boolean)
returns bigint language plpgsql security definer set search_path = '' as $$
declare nueva bigint;
begin
  if not public.tiene_permiso('caja') then raise exception 'No tiene permiso para registrar atenciones.'; end if;
  if coalesce(btrim(p_nombre), '') = '' then raise exception 'Escriba el nombre de quien viene.'; end if;
  if exists (select 1 from public.atenciones where usuario_id = auth.uid() and fin is null) then
    raise exception 'Tiene otra atención abierta. Ciérrela antes de empezar una nueva.';
  end if;
  if not exists (select 1 from public.expedientes where id = p_expediente) then raise exception 'Expediente inexistente.'; end if;
  insert into public.atenciones (usuario_id, expediente_id, visitante_nombre, visitante_dni, es_titular, vencido_al_inicio)
  values (auth.uid(), p_expediente, btrim(p_nombre), nullif(regexp_replace(coalesce(p_dni, ''), '[^0-9]', '', 'g'), ''),
          coalesce(p_es_titular, false),
          coalesce(public.vencimiento_actual(p_expediente) < public.hoy(), false))
  returning id into nueva;
  return nueva;
end $$;

create function public.cerrar_atencion(p_id bigint, p_resultado text, p_notas text)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.atenciones; hubo_recibo boolean;
begin
  select * into a from public.atenciones where id = p_id and usuario_id = auth.uid() and fin is null for update;
  if a.id is null then raise exception 'No hay una atención abierta con ese número.'; end if;
  if p_resultado not in ('renovo', 'pago', 'solo_consulto', 'turno', 'actualizo_datos', 'otro') then
    raise exception 'Elija el resultado de la atención.';
  end if;
  hubo_recibo := exists (select 1 from public.recibos where atencion_id = a.id and estado = 'emitido');
  if p_resultado in ('renovo', 'pago') and not hubo_recibo then
    raise exception 'No se emitió ningún recibo en esta atención: elija otro resultado.';
  end if;
  update public.atenciones set fin = now(), resultado = p_resultado, notas = nullif(btrim(p_notas), '') where id = a.id;
  if a.vencido_al_inicio and not hubo_recibo then
    insert into public.alertas (tipo, prioridad, expediente_id, usuario_id, origen, detalle)
    select 'atencion_vencido_sin_recibo',
           case when extract(isodow from public.hoy()) in (6, 7) then 'alta' else 'normal' end,
           a.expediente_id, a.usuario_id, 'atencion:' || a.id,
           'Atención por el N° ' || coalesce(e.nro_orden::text, 's/n') || ' (vencido) cerrada como "' || p_resultado ||
           '" sin recibo. Visitante: ' || a.visitante_nombre || coalesce(' (DNI ' || a.visitante_dni || ')', '') || '.'
      from public.expedientes e where e.id = a.expediente_id;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Titular (primera carga) y actualización de datos de contacto (DDJJ)
-- ---------------------------------------------------------------------
create function public.guardar_titular(p_expediente bigint, p_datos jsonb, p_vinculo text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare t public.titularidades; p public.personas; nueva bigint; antes jsonb; despues jsonb;
begin
  if not public.tiene_permiso('caja') then raise exception 'No tiene permiso para cargar titulares.'; end if;
  select * into t from public.titularidades where expediente_id = p_expediente and hasta is null;
  if t.id is null then
    if coalesce(btrim(p_datos->>'nombre'), '') = '' then raise exception 'Escriba el nombre del titular.'; end if;
    if coalesce(regexp_replace(p_datos->>'dni', '[^0-9]', '', 'g'), '') !~ '^\d{6,9}$' then
      raise exception 'Escriba el DNI del titular (solo números).';
    end if;
    insert into public.personas (nombre, dni, cuil, domicilio, localidad, telefono, email, creado_por)
    values (btrim(p_datos->>'nombre'), regexp_replace(p_datos->>'dni', '[^0-9]', '', 'g'),
            nullif(regexp_replace(coalesce(p_datos->>'cuil', ''), '[^0-9]', '', 'g'), ''),
            nullif(btrim(p_datos->>'domicilio'), ''), nullif(btrim(p_datos->>'localidad'), ''),
            nullif(btrim(p_datos->>'telefono'), ''), nullif(btrim(p_datos->>'email'), ''), auth.uid())
    returning id into nueva;
    insert into public.titularidades (expediente_id, persona_id, vinculo, creado_por)
    values (p_expediente, nueva, nullif(btrim(p_vinculo), ''), auth.uid());
    perform public.registrar(auth.uid(), 'titular_cargado', 'expedientes', p_expediente::text,
      jsonb_build_object('persona_id', nueva, 'nombre', btrim(p_datos->>'nombre')));
    return nueva;
  end if;
  -- Ya tiene titular: solo se actualizan datos de contacto (el cambio de
  -- titular es otro trámite, sección 8).
  select * into p from public.personas where id = t.persona_id for update;
  antes := jsonb_build_object('domicilio', p.domicilio, 'localidad', p.localidad, 'telefono', p.telefono,
                              'email', p.email, 'cuil', p.cuil);
  update public.personas set
    domicilio = coalesce(nullif(btrim(p_datos->>'domicilio'), ''), domicilio),
    localidad = coalesce(nullif(btrim(p_datos->>'localidad'), ''), localidad),
    telefono = coalesce(nullif(btrim(p_datos->>'telefono'), ''), telefono),
    email = coalesce(nullif(btrim(p_datos->>'email'), ''), email),
    cuil = coalesce(cuil, nullif(regexp_replace(coalesce(p_datos->>'cuil', ''), '[^0-9]', '', 'g'), '')),
    actualizado_en = now()
   where id = p.id
  returning jsonb_build_object('domicilio', domicilio, 'localidad', localidad, 'telefono', telefono,
                               'email', email, 'cuil', cuil) into despues;
  if despues is distinct from antes then
    insert into public.personas_historial (persona_id, usuario_id, antes, despues) values (p.id, auth.uid(), antes, despues);
    perform public.registrar(auth.uid(), 'titular_actualizado', 'personas', p.id::text,
      jsonb_build_object('expediente_id', p_expediente, 'antes', antes, 'despues', despues));
  end if;
  return p.id;
end $$;

-- ---------------------------------------------------------------------
-- Renovación (sección 7): datos calculados para mostrar y para cobrar.
-- ---------------------------------------------------------------------
create function public.datos_renovacion(p_expediente bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  e public.expedientes;
  tipo text; concepto text; periodo integer; numero integer; previas integer;
  venc_ant date; nuevo date; importe numeric; maximo date; aut public.autorizaciones;
  bloqueos text[] := '{}'; avisos text[] := '{}';
begin
  if not public.usuario_activo() then raise exception 'Usuario no habilitado.'; end if;
  select * into e from public.expedientes where id = p_expediente;
  if e.id is null then raise exception 'Expediente inexistente.'; end if;
  tipo := case e.destino when 'TIERRA' then 'tierra' when 'NICHO ATAÚD' then 'nicho_ataud' when 'NICHO URNA' then 'nicho_urna' end;
  if tipo is null and e.tipo_ubicacion = 'tierra' then tipo := 'tierra'; end if;
  if e.estado <> 'activo' then bloqueos := bloqueos || ('El expediente figura como ' || replace(e.estado, '_', ' ') || '.'); end if;
  if e.bloqueo_judicial then bloqueos := bloqueos || ('Bloqueo judicial: ' || coalesce(e.bloqueo_motivo, '')); end if;
  if tipo is null then bloqueos := bloqueos || 'No se sabe si es tierra o nicho: la Asesoría debe corregir el destino.'::text; end if;
  if e.fecha_inhumacion is null then bloqueos := bloqueos || 'Falta la fecha de inhumación: la Asesoría debe corregirla.'::text; end if;
  if exists (select 1 from public.revisiones v where v.expediente_id = e.id and v.estado = 'pendiente'
              and v.tipo in ('roja_sin_fecha', 'orden_repetido', 'fecha_imposible')) then
    avisos := avisos || 'El expediente tiene datos pendientes de revisión por la Asesoría.'::text;
  end if;

  select count(*) into previas from public.renovaciones where expediente_id = e.id and not anulada;
  numero := previas + 1;
  venc_ant := public.vencimiento_actual(e.id);
  select * into aut from public.autorizaciones where expediente_id = e.id and usada_en_recibo is null
   order by id desc limit 1;

  if tipo = 'tierra' then
    periodo := (public.parametro('periodo_tierra_anios'))::int;
    maximo := (e.fecha_inhumacion + make_interval(years => (public.parametro('maximo_tierra_anios'))::int))::date;
    if previas >= 1 or (venc_ant is not null and venc_ant >= maximo) then
      if aut.id is not null then
        periodo := aut.anios;
        avisos := avisos || ('Renovación de excepción por ' || aut.anios || ' año(s), autorizada por la Asesoría.');
      else
        bloqueos := bloqueos || 'Tierra: llegó al máximo de 7 años (renovación única). Solo la Asesoría puede autorizar una excepción.'::text;
      end if;
    end if;
    concepto := 'renovacion_tierra';
  elsif tipo in ('nicho_ataud', 'nicho_urna') then
    periodo := (public.parametro('periodo_nicho_anios'))::int;
    concepto := 'renovacion_' || tipo;
  end if;

  if periodo is not null and venc_ant is not null then
    nuevo := (venc_ant + make_interval(years => periodo))::date;
    if nuevo < public.hoy() then
      avisos := avisos || ('Con esta renovación sigue vencido (nuevo vencimiento ' || to_char(nuevo, 'DD/MM/YYYY') ||
                           '). Corresponde otra renovación.');
    end if;
  end if;
  if concepto is not null then
    importe := public.tarifa_vigente(concepto);
    if importe is null then bloqueos := bloqueos || 'No hay tarifa cargada: la Asesoría debe cargarla en Configuración.'::text; end if;
  end if;
  if (select ultimo from public.numeracion where clave = 'recibo') is null then
    bloqueos := bloqueos || 'Falta fijar el número del primer recibo: la Asesoría debe hacerlo en Configuración.'::text;
  end if;
  if not exists (select 1 from public.titularidades where expediente_id = e.id and hasta is null) then
    bloqueos := bloqueos || 'Falta cargar el titular: el recibo sale a su nombre.'::text;
  end if;

  return jsonb_build_object('tipo', tipo, 'concepto', concepto, 'numero', numero, 'periodo', periodo,
    'vencimiento_anterior', venc_ant, 'nuevo_vencimiento', nuevo, 'importe', importe,
    'excepcion', coalesce(aut.id is not null and tipo = 'tierra' and (previas >= 1 or venc_ant >= maximo), false),
    'autorizacion_id', aut.id, 'bloqueos', to_jsonb(bloqueos), 'avisos', to_jsonb(avisos));
end $$;

create function public.renovar_y_cobrar(p_atencion bigint, p_medio text, p_referencia text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  a public.atenciones; c public.cajas; e public.expedientes; d jsonb; per public.personas;
  num bigint; rec bigint; codigo text; tipo_txt text;
begin
  if not public.tiene_permiso('caja') then raise exception 'No tiene permiso de caja.'; end if;
  select * into c from public.cajas where usuario_id = auth.uid() and cerrada_en is null;
  if c.id is null then raise exception 'Abra la caja antes de cobrar.'; end if;
  if c.fecha <> public.hoy() then raise exception 'La caja abierta es de otro día: ciérrela y abra una nueva.'; end if;
  select * into a from public.atenciones where id = p_atencion and usuario_id = auth.uid() and fin is null;
  if a.id is null then raise exception 'Inicie la atención antes de cobrar.'; end if;
  if p_medio not in ('efectivo', 'transferencia', 'tarjeta') then raise exception 'Elija el medio de pago.'; end if;
  if p_medio = 'transferencia' and coalesce(btrim(p_referencia), '') = '' then
    raise exception 'Escriba el número de la transferencia.';
  end if;

  select * into e from public.expedientes where id = a.expediente_id for update;
  d := public.datos_renovacion(e.id);
  if jsonb_array_length(d->'bloqueos') > 0 then raise exception '%', d->'bloqueos'->>0; end if;

  select pe.* into per from public.titularidades t join public.personas pe on pe.id = t.persona_id
   where t.expediente_id = e.id and t.hasta is null;

  update public.numeracion set ultimo = ultimo + 1 where clave = 'recibo' returning ultimo into num;
  loop
    codigo := upper(substr(encode(extensions.gen_random_bytes(8), 'hex'), 1, 10));
    exit when not exists (select 1 from public.recibos where codigo_verificacion = codigo);
  end loop;
  tipo_txt := case d->>'tipo' when 'tierra' then 'Tierra' when 'nicho_ataud' then 'Nicho ataúd' else 'Nicho urna' end;

  insert into public.recibos (numero, caja_id, usuario_id, atencion_id, expediente_id, nro_orden, fallecido, ubicacion,
    titular_persona_id, titular_nombre, titular_dni, concepto, detalle, importe, medio, referencia_pago, codigo_verificacion)
  values (num, c.id, auth.uid(), a.id, e.id, e.nro_orden, e.fallecido,
    concat_ws(' · ', 'Sector ' || e.sector, 'Fila ' || e.fila, 'Parcela ' || e.parcela, 'Nivel ' || e.nivel),
    per.id, per.nombre, per.dni,
    'Renovación ' || (d->>'numero') || '.ª — ' || tipo_txt || ' — ' || (d->>'periodo') || ' año(s)' ||
      case when (d->>'excepcion')::boolean then ' (excepción autorizada)' else '' end,
    d, (d->>'importe')::numeric, p_medio, nullif(btrim(p_referencia), ''), codigo)
  returning id into rec;

  insert into public.renovaciones (expediente_id, numero, fecha, vencimiento, recibo, origen, tipo, periodo_anios,
    recibo_id, excepcion, creado_por)
  values (e.id, (d->>'numero')::int, public.hoy(), (d->>'nuevo_vencimiento')::date, num::text, 'sistema', d->>'tipo',
    (d->>'periodo')::int, rec, (d->>'excepcion')::boolean, auth.uid());

  if (d->>'excepcion')::boolean then
    update public.autorizaciones set usada_en_recibo = rec where id = (d->>'autorizacion_id')::bigint;
  end if;

  perform public.registrar(auth.uid(), 'recibo_emitido', 'recibos', rec::text,
    jsonb_build_object('numero', num, 'nro_orden', e.nro_orden, 'importe', d->>'importe', 'medio', p_medio,
                       'concepto', 'renovacion', 'nuevo_vencimiento', d->>'nuevo_vencimiento'));
  return rec;
end $$;

-- Cada impresión queda contada; desde la segunda sale "DUPLICADO".
create function public.registrar_impresion(p_recibo bigint) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer; r public.recibos;
begin
  if not public.tiene_permiso('caja') then raise exception 'No tiene permiso de caja.'; end if;
  update public.recibos set impresiones = impresiones + 1 where id = p_recibo returning * into r;
  if r.id is null then raise exception 'Recibo inexistente.'; end if;
  n := r.impresiones;
  if n > 1 then
    perform public.registrar(auth.uid(), 'recibo_reimpreso', 'recibos', p_recibo::text,
      jsonb_build_object('numero', r.numero, 'impresion', n));
  end if;
  return n;
end $$;

create function public.anular_recibo(p_recibo bigint, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.recibos; c public.cajas;
begin
  if not public.tiene_permiso('caja') then raise exception 'No tiene permiso de caja.'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Indique el motivo de la anulación.'; end if;
  select * into r from public.recibos where id = p_recibo for update;
  if r.id is null then raise exception 'Recibo inexistente.'; end if;
  if r.estado = 'anulado' then raise exception 'El recibo ya estaba anulado.'; end if;
  select * into c from public.cajas where id = r.caja_id;
  if (public.parametro('anulacion_solo_mismo_dia'))::boolean and not public.es_asesora()
     and (r.fecha <> public.hoy() or c.cerrada_en is not null) then
    raise exception 'Solo se puede anular en el mismo día y antes de cerrar la caja. Después, solo la Asesoría.';
  end if;
  update public.recibos set estado = 'anulado', anulado_en = now(), anulado_por = auth.uid(),
         motivo_anulacion = btrim(p_motivo) where id = r.id;
  update public.renovaciones set anulada = true where recibo_id = r.id;
  update public.autorizaciones set usada_en_recibo = null where usada_en_recibo = r.id;
  perform public.registrar(auth.uid(), 'recibo_anulado', 'recibos', r.id::text,
    jsonb_build_object('numero', r.numero, 'importe', r.importe, 'motivo', btrim(p_motivo)));
end $$;

create function public.aprobar_anulacion(p_recibo bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.recibos;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría aprueba las anulaciones.'; end if;
  select * into r from public.recibos where id = p_recibo and estado = 'anulado' for update;
  if r.id is null then raise exception 'No es un recibo anulado.'; end if;
  if r.anulacion_aprobada_en is not null then raise exception 'Ya estaba aprobada.'; end if;
  update public.recibos set anulacion_aprobada_por = auth.uid(), anulacion_aprobada_en = now() where id = r.id;
  perform public.registrar(auth.uid(), 'anulacion_aprobada', 'recibos', r.id::text, jsonb_build_object('numero', r.numero));
end $$;

create function public.cerrar_alerta(p_id bigint, p_nota text) returns void
language plpgsql security definer set search_path = '' as $$
declare al public.alertas;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría.'; end if;
  if coalesce(btrim(p_nota), '') = '' then raise exception 'Escriba qué se verificó.'; end if;
  update public.alertas set estado = 'cerrada', cerrada_por = auth.uid(), cerrada_en = now(), nota = btrim(p_nota)
   where id = p_id and estado = 'nueva' returning * into al;
  if al.id is null then raise exception 'La alerta no existe o ya estaba cerrada.'; end if;
  perform public.registrar(auth.uid(), 'alerta_cerrada', 'alertas', p_id::text,
    jsonb_build_object('tipo', al.tipo, 'detalle', al.detalle, 'nota', btrim(p_nota)));
end $$;

-- ---------------------------------------------------------------------
-- Permisos de ejecución
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.tiene_rol(text[])', 'public.puede_ver_caja()', 'public.parametro(text)', 'public.tarifa_vigente(text)',
    'public.vencimiento_actual(bigint)', 'public.guardar_tarifa(text, numeric, date, text)',
    'public.guardar_parametro(text, jsonb)', 'public.fijar_numeracion_recibos(bigint, text)',
    'public.bloquear_expediente(bigint, boolean, text)', 'public.autorizar_excepcion(bigint, integer, text)',
    'public.abrir_caja()', 'public.actualizar_alertas()', 'public.cerrar_caja(text)',
    'public.iniciar_atencion(bigint, text, text, boolean)', 'public.cerrar_atencion(bigint, text, text)',
    'public.guardar_titular(bigint, jsonb, text)', 'public.datos_renovacion(bigint)',
    'public.renovar_y_cobrar(bigint, text, text)', 'public.registrar_impresion(bigint)',
    'public.anular_recibo(bigint, text)', 'public.aprobar_anulacion(bigint)', 'public.cerrar_alerta(bigint, text)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  -- interna: solo la usan otras funciones
  revoke execute on function public.generar_alertas_consultas(uuid, date) from public, anon, authenticated;
end $$;
grant execute on function public.hoy() to authenticated;
