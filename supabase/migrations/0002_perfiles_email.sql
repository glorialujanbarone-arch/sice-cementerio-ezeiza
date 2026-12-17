-- SICE — Etapa 1: el panel de usuarios muestra el email de cada cuenta
-- (para que Glo reconozca las cuentas nuevas pendientes de habilitación).
alter table public.perfiles add column email text;

create or replace function public.crear_perfil_nuevo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, usuario, email)
  values (new.id,
          case when new.email like '%@sice.invalid' then split_part(new.email, '@', 1) end,
          case when new.email like '%@sice.invalid' then null else new.email end);
  perform public.registrar(null, 'alta_cuenta', 'perfiles', new.id::text,
                           jsonb_build_object('estado', 'pendiente de habilitación'));
  return new;
end $$;
revoke all on function public.crear_perfil_nuevo() from public, anon, authenticated;
