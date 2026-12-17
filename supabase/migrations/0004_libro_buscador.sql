-- =====================================================================
-- SICE — Etapa 2: el Libro dentro del sistema.
-- Expedientes importados del Libro Cementerio (Hoja1), buscador,
-- lista "Para revisar" y correcciones con registro en la auditoría.
-- Diseño: secciones 3, 4, 21 y 22.
-- =====================================================================

-- Texto para buscar: minúsculas, sin tildes, espacios simples.
create function public.normalizar(t text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select btrim(regexp_replace(lower(translate(coalesce(t, ''),
    'ÁÀÄÂÉÈËÊÍÌÏÎÓÒÖÔÚÙÜÛÑáàäâéèëêíìïîóòöôúùüûñ',
    'AAAAEEEEIIIIOOOOUUUUNaaaaeeeeiiiioooouuuun')), '\s+', ' ', 'g'))
$$;

-- Usuario habilitado y con rol (cualquier rol).
create function public.usuario_activo() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles p
                  where p.id = auth.uid() and p.activo and p.rol is not null)
$$;

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------
create table public.importaciones (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  usuario_id uuid references public.perfiles(id),
  archivo text not null,
  sha256 text not null,
  filas integer not null,
  resumen jsonb not null default '{}',
  estado text not null default 'en_curso' check (estado in ('en_curso', 'completa', 'descartada'))
);

create table public.expedientes (
  id bigint generated always as identity primary key,
  nro_orden integer,
  nro_orden_original text,
  fecha_inhumacion date,
  fecha_inhumacion_original text,
  fallecido text not null default '',
  busqueda text generated always as (public.normalizar(fallecido)) stored,
  dni text,
  dni_numero text,
  edad text,
  fecha_fallecimiento date,
  fecha_fallecimiento_original text,
  parcela text,
  fila text,
  sector text,
  nivel text,
  tipo_ubicacion text check (tipo_ubicacion in ('tierra', 'nicho')),
  destino text check (destino in ('TIERRA', 'NICHO ATAÚD', 'NICHO URNA', 'OSARIO')),
  destino_original text,
  nicho_ataud text,
  nicho_urna text,
  fecha_exhumacion date,
  fecha_exhumacion_original text,
  exh_traslado_interno text,
  exh_osario text,
  exh_crematorio text,
  exh_cocheria text,
  exh_traslado text,
  cocheria text,
  cocheria_original text,
  forma_pago text,
  forma_pago_original text,
  estado text not null default 'activo' check (estado in ('activo', 'exhumado', 'posible_exhumado')),
  color_libro text check (color_libro in ('rojo', 'celeste')),
  origen text not null default 'libro',
  fila_excel integer,
  importacion_id bigint references public.importaciones(id) on delete cascade,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index expedientes_nro_orden on public.expedientes (nro_orden);
create index expedientes_dni on public.expedientes (dni_numero);

create table public.renovaciones (
  id bigint generated always as identity primary key,
  expediente_id bigint not null references public.expedientes(id) on delete cascade,
  numero integer not null,
  fecha date,
  fecha_original text,
  vencimiento date,
  vencimiento_original text,
  recibo text,
  origen text not null default 'libro',
  creado_en timestamptz not null default now()
);
create index renovaciones_expediente on public.renovaciones (expediente_id);

-- Datos del deudo: separados, solo con el permiso ver_datos_deudos.
create table public.expedientes_deudo (
  expediente_id bigint primary key references public.expedientes(id) on delete cascade,
  telefono text,
  vinculo text
);

-- Fila original del Libro, tal cual (solo la Asesoría).
create table public.expedientes_original (
  expediente_id bigint primary key references public.expedientes(id) on delete cascade,
  fila_excel integer,
  valores jsonb not null,
  color text
);

create table public.revisiones (
  id bigint generated always as identity primary key,
  expediente_id bigint not null references public.expedientes(id) on delete cascade,
  tipo text not null,
  detalle text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'resuelta')),
  creado_en timestamptz not null default now(),
  resuelto_por uuid references public.perfiles(id),
  resuelto_en timestamptz,
  resolucion text
);
create index revisiones_expediente on public.revisiones (expediente_id);
create index revisiones_pendientes on public.revisiones (tipo) where estado = 'pendiente';

-- Registro silencioso de consultas (diseño, sección 4).
create table public.consultas (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(),
  usuario_id uuid not null references public.perfiles(id),
  expediente_id bigint not null references public.expedientes(id) on delete cascade
);
create index consultas_expediente on public.consultas (expediente_id);

-- ---------------------------------------------------------------------
-- Seguridad: solo lectura desde la app, y según permiso.
-- ---------------------------------------------------------------------
alter table public.importaciones enable row level security;
alter table public.expedientes enable row level security;
alter table public.renovaciones enable row level security;
alter table public.expedientes_deudo enable row level security;
alter table public.expedientes_original enable row level security;
alter table public.revisiones enable row level security;
alter table public.consultas enable row level security;

revoke all on public.importaciones, public.expedientes, public.renovaciones, public.expedientes_deudo,
  public.expedientes_original, public.revisiones, public.consultas from anon, authenticated;
grant select on public.importaciones, public.expedientes, public.renovaciones, public.expedientes_deudo,
  public.expedientes_original, public.revisiones, public.consultas to authenticated;

create policy leer on public.expedientes for select to authenticated using (public.usuario_activo());
create policy leer on public.renovaciones for select to authenticated using (public.usuario_activo());
create policy leer on public.expedientes_deudo for select to authenticated using (public.tiene_permiso('ver_datos_deudos'));
create policy leer on public.expedientes_original for select to authenticated using (public.es_asesora());
create policy leer on public.importaciones for select to authenticated using (public.es_asesora());
create policy leer on public.revisiones for select to authenticated using (public.es_asesora());
create policy leer on public.consultas for select to authenticated using (public.tiene_permiso('ver_auditoria'));

-- ---------------------------------------------------------------------
-- Buscador: apellido o nombre (sin tildes ni mayúsculas), parcela
-- (exacta o que empiece con), N° de orden y DNI (con o sin puntos).
-- Corre con los permisos de quien busca (security invoker).
-- ---------------------------------------------------------------------
create function public.buscar_expedientes(p_q text, p_limite integer default 50)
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
         (select max(r.vencimiento) from public.renovaciones r where r.expediente_id = e.id),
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

-- Registro silencioso: quién abrió qué ficha.
create function public.registrar_consulta(p_expediente bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.usuario_activo() then raise exception 'Usuario no habilitado.'; end if;
  insert into public.consultas (usuario_id, expediente_id) values (auth.uid(), p_expediente);
end $$;

-- ---------------------------------------------------------------------
-- Importación del Libro (solo la Asesoría). Se hace una sola vez:
-- iniciar → lotes → finalizar. Mientras no se haya corregido nada,
-- se puede descartar y volver a importar.
-- ---------------------------------------------------------------------
create function public.importar_libro_iniciar(p_archivo text, p_sha256 text, p_filas integer, p_resumen jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare nueva bigint;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede importar el Libro.'; end if;
  if exists (select 1 from public.importaciones where estado in ('en_curso', 'completa')) then
    raise exception 'El Libro ya fue importado (o hay una importación sin terminar). Descártela antes de importar de nuevo.';
  end if;
  insert into public.importaciones (usuario_id, archivo, sha256, filas, resumen)
  values (auth.uid(), p_archivo, p_sha256, p_filas, coalesce(p_resumen, '{}'))
  returning id into nueva;
  perform public.registrar(auth.uid(), 'importacion_libro_inicio', 'importaciones', nueva::text,
    jsonb_build_object('archivo', p_archivo, 'sha256', p_sha256, 'filas', p_filas));
  return nueva;
end $$;

create function public.importar_libro_lote(p_importacion bigint, p_filas jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare f jsonb; x jsonb; nuevo bigint; n integer := 0;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede importar el Libro.'; end if;
  if not exists (select 1 from public.importaciones where id = p_importacion and estado = 'en_curso') then
    raise exception 'La importación no está en curso.';
  end if;
  for f in select * from jsonb_array_elements(p_filas) loop
    x := f->'exp';
    insert into public.expedientes (
      nro_orden, nro_orden_original, fecha_inhumacion, fecha_inhumacion_original, fallecido, dni, dni_numero,
      edad, fecha_fallecimiento, fecha_fallecimiento_original, parcela, fila, sector, nivel, tipo_ubicacion,
      destino, destino_original, nicho_ataud, nicho_urna, fecha_exhumacion, fecha_exhumacion_original,
      exh_traslado_interno, exh_osario, exh_crematorio, exh_cocheria, exh_traslado, cocheria, cocheria_original,
      forma_pago, forma_pago_original, estado, color_libro, fila_excel, importacion_id)
    values (
      (x->>'nro_orden')::integer, x->>'nro_orden_original', (x->>'fecha_inhumacion')::date, x->>'fecha_inhumacion_original',
      coalesce(x->>'fallecido', ''), x->>'dni', x->>'dni_numero', x->>'edad', (x->>'fecha_fallecimiento')::date,
      x->>'fecha_fallecimiento_original', x->>'parcela', x->>'fila', x->>'sector', x->>'nivel', x->>'tipo_ubicacion',
      x->>'destino', x->>'destino_original', x->>'nicho_ataud', x->>'nicho_urna', (x->>'fecha_exhumacion')::date,
      x->>'fecha_exhumacion_original', x->>'exh_traslado_interno', x->>'exh_osario', x->>'exh_crematorio',
      x->>'exh_cocheria', x->>'exh_traslado', x->>'cocheria', x->>'cocheria_original', x->>'forma_pago',
      x->>'forma_pago_original', coalesce(x->>'estado', 'activo'), x->>'color_libro', (f->>'fila_excel')::integer,
      p_importacion)
    returning id into nuevo;

    insert into public.expedientes_deudo (expediente_id, telefono, vinculo)
    values (nuevo, f->'deudo'->>'telefono', f->'deudo'->>'vinculo');

    insert into public.expedientes_original (expediente_id, fila_excel, valores, color)
    values (nuevo, (f->>'fila_excel')::integer, coalesce(f->'original'->'valores', '[]'), f->'original'->>'color');

    insert into public.renovaciones (expediente_id, numero, fecha, fecha_original, vencimiento, vencimiento_original, recibo)
    select nuevo, (r->>'numero')::integer, (r->>'fecha')::date, r->>'fecha_original',
           (r->>'vencimiento')::date, r->>'vencimiento_original', r->>'recibo'
      from jsonb_array_elements(coalesce(f->'renovaciones', '[]')) r;

    insert into public.revisiones (expediente_id, tipo, detalle)
    select nuevo, r->>'tipo', r->>'detalle'
      from jsonb_array_elements(coalesce(f->'revisiones', '[]')) r;
    n := n + 1;
  end loop;
  return n;
end $$;

create function public.importar_libro_finalizar(p_importacion bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare esperadas integer; cargadas integer;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede importar el Libro.'; end if;
  select filas into esperadas from public.importaciones where id = p_importacion and estado = 'en_curso';
  if esperadas is null then raise exception 'La importación no está en curso.'; end if;
  select count(*) into cargadas from public.expedientes where importacion_id = p_importacion;
  if cargadas <> esperadas then
    raise exception 'Se cargaron % expedientes de %. La importación quedó incompleta: descártela y vuelva a importar.', cargadas, esperadas;
  end if;
  update public.importaciones set estado = 'completa' where id = p_importacion;
  perform public.registrar(auth.uid(), 'importacion_libro', 'importaciones', p_importacion::text,
    jsonb_build_object('expedientes', cargadas,
      'revisiones', (select count(*) from public.revisiones v join public.expedientes e on e.id = v.expediente_id
                      where e.importacion_id = p_importacion)));
end $$;

create function public.importar_libro_descartar(p_importacion bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare cantidad integer;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede descartar la importación.'; end if;
  if not exists (select 1 from public.importaciones where id = p_importacion and estado in ('en_curso', 'completa')) then
    raise exception 'No hay una importación para descartar.';
  end if;
  if exists (select 1 from public.log_auditoria
              where accion in ('correccion_expediente', 'correccion_renovacion', 'revision_resuelta')
                and id > (select max(l.id) from public.log_auditoria l
                           where l.accion = 'importacion_libro_inicio' and l.registro_id = p_importacion::text)) then
    raise exception 'Ya hay correcciones hechas sobre esta importación: no se puede descartar.';
  end if;
  select count(*) into cantidad from public.expedientes where importacion_id = p_importacion;
  delete from public.expedientes where importacion_id = p_importacion;
  update public.importaciones set estado = 'descartada' where id = p_importacion;
  perform public.registrar(auth.uid(), 'importacion_libro_descartada', 'importaciones', p_importacion::text,
    jsonb_build_object('expedientes_borrados', cantidad));
end $$;

-- ---------------------------------------------------------------------
-- Correcciones (solo la Asesoría), siempre con motivo y con el antes y
-- el después en la auditoría.
-- ---------------------------------------------------------------------
create function public.corregir_expediente(p_id bigint, p_cambios jsonb, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  permitidos text[] := array['nro_orden', 'fecha_inhumacion', 'fallecido', 'dni', 'edad', 'fecha_fallecimiento',
    'parcela', 'fila', 'sector', 'nivel', 'tipo_ubicacion', 'destino', 'fecha_exhumacion', 'cocheria',
    'forma_pago', 'estado'];
  viejo public.expedientes;
  nuevo public.expedientes;
  clave text;
  antes jsonb := '{}';
  despues jsonb := '{}';
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede corregir expedientes.'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Indique el motivo de la corrección.'; end if;
  for clave in select jsonb_object_keys(p_cambios) loop
    if not clave = any (permitidos) then raise exception 'El dato "%" no se puede corregir.', clave; end if;
  end loop;
  select * into viejo from public.expedientes where id = p_id for update;
  if viejo.id is null then raise exception 'Expediente inexistente.'; end if;
  nuevo := jsonb_populate_record(viejo, p_cambios);
  if coalesce(btrim(nuevo.fallecido), '') = '' and coalesce(btrim(viejo.fallecido), '') <> '' then
    raise exception 'El nombre del fallecido no puede quedar vacío.';
  end if;
  for clave in select jsonb_object_keys(p_cambios) loop
    if (to_jsonb(viejo)->clave) is distinct from (to_jsonb(nuevo)->clave) then
      antes := antes || jsonb_build_object(clave, to_jsonb(viejo)->clave);
      despues := despues || jsonb_build_object(clave, to_jsonb(nuevo)->clave);
    end if;
  end loop;
  if despues = '{}' then raise exception 'No hay cambios para guardar.'; end if;
  update public.expedientes set
    nro_orden = nuevo.nro_orden, fecha_inhumacion = nuevo.fecha_inhumacion, fallecido = nuevo.fallecido,
    dni = nuevo.dni,
    dni_numero = case when regexp_replace(coalesce(nuevo.dni, ''), '[\s.]', '', 'g') ~ '^\d{6,9}$'
                      then regexp_replace(nuevo.dni, '[\s.]', '', 'g') end,
    edad = nuevo.edad, fecha_fallecimiento = nuevo.fecha_fallecimiento, parcela = nuevo.parcela,
    fila = nuevo.fila, sector = nuevo.sector, nivel = nuevo.nivel, tipo_ubicacion = nuevo.tipo_ubicacion,
    destino = nuevo.destino, fecha_exhumacion = nuevo.fecha_exhumacion, cocheria = nuevo.cocheria,
    forma_pago = nuevo.forma_pago, estado = nuevo.estado, actualizado_en = now()
  where id = p_id;
  perform public.registrar(auth.uid(), 'correccion_expediente', 'expedientes', p_id::text,
    jsonb_build_object('nro_orden', viejo.nro_orden, 'antes', antes, 'despues', despues, 'motivo', btrim(p_motivo)));
end $$;

create function public.corregir_renovacion(p_id bigint, p_cambios jsonb, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viejo public.renovaciones;
  nuevo public.renovaciones;
  clave text;
  antes jsonb := '{}';
  despues jsonb := '{}';
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede corregir renovaciones.'; end if;
  if coalesce(btrim(p_motivo), '') = '' then raise exception 'Indique el motivo de la corrección.'; end if;
  for clave in select jsonb_object_keys(p_cambios) loop
    if not clave = any (array['fecha', 'vencimiento', 'recibo']) then
      raise exception 'El dato "%" no se puede corregir.', clave;
    end if;
  end loop;
  select * into viejo from public.renovaciones where id = p_id for update;
  if viejo.id is null then raise exception 'Renovación inexistente.'; end if;
  nuevo := jsonb_populate_record(viejo, p_cambios);
  for clave in select jsonb_object_keys(p_cambios) loop
    if (to_jsonb(viejo)->clave) is distinct from (to_jsonb(nuevo)->clave) then
      antes := antes || jsonb_build_object(clave, to_jsonb(viejo)->clave);
      despues := despues || jsonb_build_object(clave, to_jsonb(nuevo)->clave);
    end if;
  end loop;
  if despues = '{}' then raise exception 'No hay cambios para guardar.'; end if;
  update public.renovaciones set fecha = nuevo.fecha, vencimiento = nuevo.vencimiento, recibo = nuevo.recibo
   where id = p_id;
  perform public.registrar(auth.uid(), 'correccion_renovacion', 'renovaciones', p_id::text,
    jsonb_build_object('expediente_id', viejo.expediente_id, 'numero', viejo.numero,
      'antes', antes, 'despues', despues, 'motivo', btrim(p_motivo)));
end $$;

create function public.resolver_revision(p_id bigint, p_resolucion text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.revisiones;
begin
  if not public.es_asesora() then raise exception 'Solo la Asesoría puede resolver revisiones.'; end if;
  if coalesce(btrim(p_resolucion), '') = '' then raise exception 'Escriba qué se resolvió.'; end if;
  select * into r from public.revisiones where id = p_id for update;
  if r.id is null then raise exception 'Revisión inexistente.'; end if;
  if r.estado = 'resuelta' then raise exception 'Esta revisión ya estaba resuelta.'; end if;
  update public.revisiones set estado = 'resuelta', resuelto_por = auth.uid(), resuelto_en = now(),
         resolucion = btrim(p_resolucion)
   where id = p_id;
  perform public.registrar(auth.uid(), 'revision_resuelta', 'revisiones', p_id::text,
    jsonb_build_object('expediente_id', r.expediente_id, 'tipo', r.tipo, 'detalle', r.detalle,
      'resolucion', btrim(p_resolucion)));
end $$;

-- Cantidad de pendientes por tipo (para la lista "Para revisar").
create function public.resumen_revisiones()
returns table (tipo text, pendientes bigint, resueltas bigint)
language sql stable security invoker set search_path = '' as $$
  select tipo, count(*) filter (where estado = 'pendiente'), count(*) filter (where estado = 'resuelta')
    from public.revisiones group by tipo order by 2 desc
$$;

-- ---------------------------------------------------------------------
-- Permisos de ejecución
-- ---------------------------------------------------------------------
revoke execute on function public.usuario_activo(), public.buscar_expedientes(text, integer),
  public.registrar_consulta(bigint), public.importar_libro_iniciar(text, text, integer, jsonb),
  public.importar_libro_lote(bigint, jsonb), public.importar_libro_finalizar(bigint),
  public.importar_libro_descartar(bigint), public.corregir_expediente(bigint, jsonb, text),
  public.corregir_renovacion(bigint, jsonb, text), public.resolver_revision(bigint, text),
  public.resumen_revisiones() from public, anon;
grant execute on function public.usuario_activo(), public.buscar_expedientes(text, integer),
  public.registrar_consulta(bigint), public.importar_libro_iniciar(text, text, integer, jsonb),
  public.importar_libro_lote(bigint, jsonb), public.importar_libro_finalizar(bigint),
  public.importar_libro_descartar(bigint), public.corregir_expediente(bigint, jsonb, text),
  public.corregir_renovacion(bigint, jsonb, text), public.resolver_revision(bigint, text),
  public.resumen_revisiones() to authenticated;
grant execute on function public.normalizar(text) to authenticated;
