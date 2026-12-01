-- Apex — etapa 12: papéis, admin, configurações do app e cadastro de personal. Pode ser executado de novo sem erro.
-- Segurança: papéis, bloqueios e status de personal ficam em tabelas que o usuário só lê.
-- Toda mudança passa por funções no servidor que conferem se quem chama é admin (ou master).

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'master')),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_flags (
  user_id uuid primary key references auth.users (id) on delete cascade,
  blocked boolean not null default false,
  reason text,
  updated_at timestamptz not null default now()
);

create table if not exists public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
insert into public.app_config (key, value) values
  ('features', '{"party": true, "hall": true, "buddy": true, "personal": true, "personal_signup": true, "demo": true}')
on conflict (key) do nothing;

create table if not exists public.admin_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  admin_email text,
  action text not null,
  target_id uuid,
  target_label text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_log_created_idx on public.admin_log (created_at desc);

create table if not exists public.personal_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  full_name text not null check (char_length(full_name) between 2 and 80),
  registry text check (registry is null or char_length(registry) <= 40),
  country text check (country is null or country in ('BR', 'PT', 'OTHER')),
  specialties text check (specialties is null or char_length(specialties) <= 200),
  bio text check (bio is null or char_length(bio) <= 400),
  proof_url text check (proof_url is null or char_length(proof_url) <= 300),
  invite_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  reason text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null
);

alter table public.user_roles enable row level security;
alter table public.user_flags enable row level security;
alter table public.app_config enable row level security;
alter table public.admin_log enable row level security;
alter table public.personal_profiles enable row level security;

drop policy if exists "roles_own_read" on public.user_roles;
create policy "roles_own_read" on public.user_roles for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "flags_own_read" on public.user_flags;
create policy "flags_own_read" on public.user_flags for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "config_read" on public.app_config;
create policy "config_read" on public.app_config for select to authenticated using (true);
drop policy if exists "personal_own_read" on public.personal_profiles;
create policy "personal_own_read" on public.personal_profiles for select to authenticated using ((select auth.uid()) = user_id);

grant select on public.user_roles, public.user_flags, public.app_config, public.personal_profiles to authenticated;
revoke all on public.admin_log from anon, authenticated;

/* ---------- Auxiliares ---------- */
create or replace function public.is_admin(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = p_user)
     and not exists (select 1 from user_flags where user_id = p_user and blocked);
$$;

create or replace function public.is_master(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = p_user and role = 'master');
$$;

create or replace function public.is_personal(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from personal_profiles where user_id = p_user and status = 'approved')
     and not exists (select 1 from user_flags where user_id = p_user and blocked);
$$;

create or replace function public.feature_on(p_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> p_key)::boolean from app_config where key = 'features'), true);
$$;

create or replace function public.admin_guard(p_master boolean default false)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'not_admin'; end if;
  if p_master and not is_master() then raise exception 'not_master'; end if;
end $$;

create or replace function public.admin_write_log(p_action text, p_target uuid, p_details jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_label text; v_email text;
begin
  select email into v_email from auth.users where id = auth.uid();
  select coalesce(p.name, u.email) into v_label from auth.users u left join profiles p on p.id = u.id where u.id = p_target;
  insert into admin_log (admin_id, admin_email, action, target_id, target_label, details)
  values (auth.uid(), v_email, p_action, p_target, v_label, coalesce(p_details, '{}'::jsonb));
end $$;

/* ---------- Para qualquer usuário: meu acesso ---------- */
create or replace function public.my_access()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'role', (select role from user_roles where user_id = auth.uid()),
    'blocked', coalesce((select blocked from user_flags where user_id = auth.uid()), false),
    'personal', (select jsonb_build_object('status', status, 'reason', reason, 'invite_code', invite_code, 'full_name', full_name)
                 from personal_profiles where user_id = auth.uid()),
    'features', coalesce((select value from app_config where key = 'features'), '{}'::jsonb)
  );
$$;

-- Pedido para ser personal (ou atualização enquanto pendente/recusado)
create or replace function public.personal_apply(p_full_name text, p_registry text, p_country text,
  p_specialties text, p_bio text, p_proof text)
returns text language plpgsql security definer set search_path = public as $$
declare v_status text; r record;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not feature_on('personal') or not feature_on('personal_signup') then raise exception 'signup_closed'; end if;
  select status into v_status from personal_profiles where user_id = auth.uid();
  if v_status = 'approved' then return 'approved'; end if;
  if v_status = 'revoked' then raise exception 'revoked'; end if;
  insert into personal_profiles (user_id, status, full_name, registry, country, specialties, bio, proof_url)
  values (auth.uid(), 'pending', trim(p_full_name), nullif(trim(p_registry), ''), nullif(p_country, ''),
          nullif(trim(p_specialties), ''), nullif(trim(p_bio), ''), nullif(trim(p_proof), ''))
  on conflict (user_id) do update set status = 'pending', full_name = excluded.full_name, registry = excluded.registry,
    country = excluded.country, specialties = excluded.specialties, bio = excluded.bio, proof_url = excluded.proof_url,
    reason = null, created_at = now(), reviewed_at = null, reviewed_by = null;
  for r in select user_id from user_roles loop
    perform notify_user(r.user_id, 'personal_pending', auth.uid(), jsonb_build_object('href', '#adminApexBalloussier'));
  end loop;
  return 'pending';
end $$;

/* ---------- Admin ---------- */
create or replace function public.admin_me()
returns text language sql stable security definer set search_path = public as $$
  select case when is_admin() then (select role from user_roles where user_id = auth.uid()) else null end;
$$;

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
    'active7', (select count(distinct user_id) from workouts where started_at > now() - interval '7 days')
  );
end $$;

create or replace function public.admin_personals(p_status text)
returns table (user_id uuid, email text, name text, full_name text, registry text, country text, specialties text,
               bio text, proof_url text, status text, reason text, created_at timestamptz, reviewed_at timestamptz, students int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return query
  select pp.user_id, u.email::text, p.name, pp.full_name, pp.registry, pp.country, pp.specialties, pp.bio, pp.proof_url,
         pp.status, pp.reason, pp.created_at, pp.reviewed_at,
         0
  from personal_profiles pp join auth.users u on u.id = pp.user_id left join profiles p on p.id = pp.user_id
  where p_status is null or pp.status = p_status
  order by pp.created_at desc;
end $$;

create or replace function public.admin_personal_review(p_user uuid, p_action text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_new text;
begin
  perform admin_guard();
  v_new := case p_action when 'approve' then 'approved' when 'reject' then 'rejected' when 'revoke' then 'revoked' else null end;
  if v_new is null then raise exception 'bad_action'; end if;
  update personal_profiles set status = v_new, reason = nullif(trim(p_reason), ''), reviewed_at = now(), reviewed_by = auth.uid()
  where user_id = p_user;
  if not found then raise exception 'not_found'; end if;
  perform notify_user(p_user, 'personal_' || v_new, null, jsonb_build_object('reason', coalesce(p_reason, ''), 'href', '#personal'));
  perform admin_write_log('personal_' || p_action, p_user, jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.admin_users(p_q text, p_limit int)
returns table (user_id uuid, email text, name text, username text, created_at timestamptz, last_sign_in_at timestamptz,
               role text, blocked boolean, personal_status text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return query
  select u.id, u.email::text, p.name, p.username, u.created_at, u.last_sign_in_at,
         r.role, coalesce(f.blocked, false), pp.status
  from auth.users u
  left join profiles p on p.id = u.id
  left join user_roles r on r.user_id = u.id
  left join user_flags f on f.user_id = u.id
  left join personal_profiles pp on pp.user_id = u.id
  where coalesce(p_q, '') = '' or u.email ilike '%' || p_q || '%' or p.name ilike '%' || p_q || '%' or p.username ilike '%' || p_q || '%'
  order by u.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
end $$;

create or replace function public.admin_block(p_user uuid, p_block boolean, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform admin_guard();
  if p_user = auth.uid() then raise exception 'self'; end if;
  if is_master(p_user) then raise exception 'protected'; end if;
  if exists (select 1 from user_roles where user_id = p_user) and not is_master() then raise exception 'protected'; end if;
  insert into user_flags (user_id, blocked, reason, updated_at) values (p_user, p_block, nullif(trim(p_reason), ''), now())
  on conflict (user_id) do update set blocked = excluded.blocked, reason = excluded.reason, updated_at = now();
  perform admin_write_log(case when p_block then 'user_block' else 'user_unblock' end, p_user, jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.admin_delete_user(p_user uuid)
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  perform admin_guard();
  if p_user = auth.uid() then raise exception 'self'; end if;
  if exists (select 1 from user_roles where user_id = p_user) then raise exception 'protected'; end if;
  perform admin_write_log('user_delete', p_user, '{}');
  delete from auth.users where id = p_user;
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform admin_guard(true);
  if p_user = auth.uid() then raise exception 'self'; end if;
  if is_master(p_user) then raise exception 'protected'; end if;
  if p_role is null then
    delete from user_roles where user_id = p_user;
  elsif p_role = 'admin' then
    insert into user_roles (user_id, role, granted_by) values (p_user, 'admin', auth.uid())
    on conflict (user_id) do update set role = 'admin', granted_by = auth.uid();
    perform notify_user(p_user, 'admin_granted', null, jsonb_build_object('href', '#adminApexBalloussier'));
  else
    raise exception 'bad_role';
  end if;
  perform admin_write_log(case when p_role is null then 'admin_remove' else 'admin_grant' end, p_user, '{}');
end $$;

create or replace function public.admin_config_set(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform admin_guard();
  if p_key not in ('features') then raise exception 'bad_key'; end if;
  insert into app_config (key, value, updated_at, updated_by) values (p_key, p_value, now(), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  perform admin_write_log('config_' || p_key, null, p_value);
end $$;

create or replace function public.admin_logs(p_limit int)
returns setof public.admin_log language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return query select * from admin_log order by created_at desc limit greatest(1, least(coalesce(p_limit, 100), 500));
end $$;

/* ---------- Permissões ---------- */
do $$
declare f text;
begin
  foreach f in array array[
    'is_admin(uuid)', 'is_master(uuid)', 'is_personal(uuid)', 'feature_on(text)', 'my_access()',
    'personal_apply(text, text, text, text, text, text)', 'admin_me()', 'admin_overview()', 'admin_personals(text)',
    'admin_personal_review(uuid, text, text)', 'admin_users(text, int)', 'admin_block(uuid, boolean, text)',
    'admin_delete_user(uuid)', 'admin_set_role(uuid, text)', 'admin_config_set(text, jsonb)', 'admin_logs(int)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'revoke all on function public.admin_guard(boolean) from public, anon, authenticated';
  execute 'revoke all on function public.admin_write_log(text, uuid, jsonb) from public, anon, authenticated';
end $$;

-- Conta master (Pedro). Executar uma vez; o e-mail precisa já ter conta no app.
insert into public.user_roles (user_id, role)
select id, 'master' from auth.users where lower(email) = 'pedroaugustoballoussierleal@gmail.com'
on conflict (user_id) do update set role = 'master';
