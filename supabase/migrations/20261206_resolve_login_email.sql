-- Resolve Create-account username (profiles.display_name) to auth email for password sign-in.
-- Also accepts an email and returns the stored email when present.

create or replace function public.resolve_login_email(p_identifier text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := btrim(coalesce(p_identifier, ''));
  v_username text;
  v_email text;
begin
  if v_id = '' then
    return null;
  end if;

  if position('@' in v_id) > 0 then
    select u.email
      into v_email
    from auth.users u
    where lower(u.email) = lower(v_id)
    limit 1;
    return coalesce(v_email, lower(v_id));
  end if;

  v_username := lower(regexp_replace(v_id, '[[:space:]]+', '', 'g'));

  select u.email
    into v_email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.display_name is not null
    and lower(p.display_name) = v_username
  limit 1;

  return v_email;
end;
$$;

revoke all on function public.resolve_login_email(text) from public;
grant execute on function public.resolve_login_email(text) to anon, authenticated;
