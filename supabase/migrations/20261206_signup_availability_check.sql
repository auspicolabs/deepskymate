-- Pre-signup uniqueness checks for email (auth.users) and username (profiles.display_name).
-- Callable by anon so Create account can fail with field-specific errors before signUp.

create unique index if not exists profiles_display_name_lower_uidx
  on public.profiles (lower(display_name))
  where display_name is not null and btrim(display_name) <> '';

create or replace function public.check_signup_availability(p_email text, p_username text)
returns table (email_taken boolean, username_taken boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_username text := lower(regexp_replace(btrim(coalesce(p_username, '')), '\s+', '', 'g'));
begin
  return query
  select
    (
      v_email <> ''
      and exists (
        select 1
        from auth.users u
        where lower(u.email) = v_email
      )
    ) as email_taken,
    (
      v_username <> ''
      and exists (
        select 1
        from public.profiles p
        where p.display_name is not null
          and lower(p.display_name) = v_username
      )
    ) as username_taken;
end;
$$;

revoke all on function public.check_signup_availability(text, text) from public;
grant execute on function public.check_signup_availability(text, text) to anon, authenticated;
