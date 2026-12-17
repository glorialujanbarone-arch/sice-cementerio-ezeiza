-- =====================================================================
-- SICE — Etapa 1 (mejora): alta de usuarios y restablecimiento de
-- contraseña desde el panel "Usuarios", sin entrar a Supabase.
-- La contraseña temporal la genera la app, se muestra una sola vez a la
-- Asesoría y la persona debe cambiarla en su primer ingreso.
-- La cuenta se crea con la misma estructura que usa el panel de Supabase.
-- =====================================================================

create function public.admin_crear_usuario(
  p_usuario text, p_nombre text, p_rol public.rol_sice, p_clave_temporal text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  nuevo uuid := gen_random_uuid();
  u text := lower(trim(p_usuario));
  correo text;
begin
  if not public.tiene_permiso('administrar_usuarios') then
    raise exception 'No tiene permiso para administrar usuarios.';
  end if;
  if u !~ '^[a-z][a-z0-9._-]{2,29}$' then
    raise exception 'El nombre de usuario debe tener entre 3 y 30 caracteres: letras sin tildes, números, punto o guion, y empezar con una letra.';
  end if;
  if coalesce(trim(p_nombre), '') = '' then raise exception 'Complete el nombre y apellido.'; end if;
  if p_rol is null then raise exception 'Seleccione un rol.'; end if;
  if length(coalesce(p_clave_temporal, '')) < 10 then raise exception 'Contraseña temporal inválida.'; end if;
  correo := u || '@sice.invalid';
  if exists (select 1 from auth.users where lower(email) = correo) then
    raise exception 'Ya existe un usuario "%".', u;
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values (
    '00000000-0000-0000-0000-000000000000', nuevo, 'authenticated', 'authenticated', correo,
    extensions.crypt(p_clave_temporal, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{"email_verified":true}'::jsonb, now(), now(),
    '', '', '', '');

  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (nuevo::text, nuevo,
    jsonb_build_object('sub', nuevo::text, 'email', correo, 'email_verified', true, 'phone_verified', false),
    'email', null, now(), now());

  -- el perfil lo crea el disparador "al_crear_cuenta"; acá se completa
  update public.perfiles
     set nombre_completo = trim(p_nombre), rol = p_rol, activo = true,
         debe_cambiar_clave = true, actualizado_en = now()
   where id = nuevo;

  perform public.registrar(auth.uid(), 'alta_usuario', 'perfiles', nuevo::text,
    jsonb_build_object('usuario', u, 'nombre', trim(p_nombre), 'rol', p_rol));
  return nuevo;
end $$;

create function public.admin_restablecer_clave(p_id uuid, p_clave_temporal text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.tiene_permiso('administrar_usuarios') then
    raise exception 'No tiene permiso para administrar usuarios.';
  end if;
  if p_id = auth.uid() then
    raise exception 'Para su propia cuenta use "Cambiar contraseña".';
  end if;
  if length(coalesce(p_clave_temporal, '')) < 10 then raise exception 'Contraseña temporal inválida.'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_clave_temporal, extensions.gen_salt('bf')),
         updated_at = now()
   where id = p_id;
  if not found then raise exception 'Usuario inexistente.'; end if;
  -- cierra las sesiones abiertas de esa persona en todos sus dispositivos
  delete from auth.sessions where user_id = p_id;
  update public.perfiles set debe_cambiar_clave = true, actualizado_en = now() where id = p_id;
  perform public.registrar(auth.uid(), 'restablecimiento_de_clave', 'perfiles', p_id::text,
    jsonb_build_object('sesiones_cerradas', true));
end $$;

revoke all on function public.admin_crear_usuario(text, text, public.rol_sice, text) from public, anon, authenticated;
revoke all on function public.admin_restablecer_clave(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_crear_usuario(text, text, public.rol_sice, text) to authenticated;
grant execute on function public.admin_restablecer_clave(uuid, text) to authenticated;
