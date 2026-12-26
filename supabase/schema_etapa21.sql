-- Apex — etapa 21: último acesso de verdade no admin (sinal da sessão, não só o login) e ativos por acesso.
-- Só leitura: não cria tabela nem registra nada novo. A sessão se renova cerca de uma vez por hora de uso.
-- Quem saiu da conta não tem sessão: vale a data do último login. Pode ser executado de novo sem erro.
create or replace function public.account_last_seen()
returns table (user_id uuid, seen timestamptz) language sql stable security definer set search_path = '' as $$
  select u.id, greatest(u.last_sign_in_at, max(greatest(s.updated_at, s.refreshed_at at time zone 'UTC')))
  from auth.users u left join auth.sessions s on s.user_id = u.id group by u.id, u.last_sign_in_at
$$;
revoke all on function public.account_last_seen() from public, anon, authenticated;

drop function if exists public.admin_users(text, int);
create or replace function public.admin_users(p_q text, p_limit int, p_sort text default 'new')
returns table (user_id uuid, email text, name text, public_id int, created_at timestamptz, last_sign_in_at timestamptz,
  role text, blocked boolean, personal_status text, last_seen timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare v_q text := regexp_replace(trim(coalesce(p_q, '')), '^#', '');
begin
  perform admin_guard();
  return query
  select u.id, u.email::text, p.name, p.public_id, u.created_at, u.last_sign_in_at,
         r.role, coalesce(f.blocked, false), pp.status, ls.seen
  from auth.users u
  join account_last_seen() ls on ls.user_id = u.id
  left join profiles p on p.id = u.id
  left join user_roles r on r.user_id = u.id
  left join user_flags f on f.user_id = u.id
  left join personal_profiles pp on pp.user_id = u.id
  where v_q = '' or u.email ilike '%' || v_q || '%' or p.name ilike '%' || v_q || '%' or p.public_id::text like v_q || '%'
  order by case when p_sort = 'seen' then ls.seen end desc nulls last, u.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
end $$;
revoke all on function public.admin_users(text, int, text) from public, anon;
grant execute on function public.admin_users(text, int, text) to authenticated;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'pending', (select count(*) from personal_profiles where status = 'pending'),
    'personals', (select count(*) from personal_profiles where status = 'approved'),
    'admins', (select count(*) from user_roles),
    'blocked', (select count(*) from user_flags where blocked),
    'active7', (select count(*) from account_last_seen() where seen > now() - interval '7 days'),
    'trained7', (select count(distinct user_id) from workouts where started_at > now() - interval '7 days')
  );
end $$;
