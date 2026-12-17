-- =====================================================================
-- SICE — El rol de quien emite queda guardado en el recibo y en la caja
-- (en los impresos figura el rol, nunca el nombre). Así cualquier cajero
-- puede reimprimir el recibo de otro con el rol correcto.
-- =====================================================================
alter table public.recibos add column rol_emisor text;
alter table public.cajas add column rol_cajero text;

create function public.guardar_rol_emisor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'recibos' then
    select p.rol::text into new.rol_emisor from public.perfiles p where p.id = new.usuario_id;
  else
    select p.rol::text into new.rol_cajero from public.perfiles p where p.id = new.usuario_id;
  end if;
  return new;
end $$;
revoke execute on function public.guardar_rol_emisor() from public, anon, authenticated;

create trigger rol_emisor before insert on public.recibos
  for each row execute function public.guardar_rol_emisor();
create trigger rol_cajero before insert on public.cajas
  for each row execute function public.guardar_rol_emisor();
