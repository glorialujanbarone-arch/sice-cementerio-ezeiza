-- =====================================================================
-- SICE — Plazo inicial de una inhumación (confirmado por Glo el 17/12/2026):
-- tierra 5 años y nicho 5 años desde la fecha de inhumación. Si hay
-- renovaciones, manda el último vencimiento renovado.
-- =====================================================================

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
         coalesce((select max(r.vencimiento) from public.renovaciones r where r.expediente_id = e.id),
                  (e.fecha_inhumacion + interval '5 years')::date),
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

