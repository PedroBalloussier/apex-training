-- Apex — etapa 16: eventos de uso, cadastro de academias, resumo diário e métricas do admin.
-- Pode ser executado de novo sem erro.
-- Privacidade: eventos só de quem aceitou (profiles.usage_data = true); nunca guardam texto, medidas ou limitações.
-- Presença = treino concluído, no máximo 1 por pessoa por dia.

/* ---------- Academias ---------- */
create table if not exists public.gyms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  name_key text not null unique,
  merged_into uuid references public.gyms (id),
  created_at timestamptz not null default now()
);
alter table public.gyms enable row level security;
revoke all on public.gyms from anon, authenticated;

alter table public.profiles add column if not exists gym_id uuid references public.gyms (id);
alter table public.profiles add column if not exists usage_data boolean; -- null = ainda não respondeu ao aviso
create index if not exists profiles_gym_idx on public.profiles (gym_id);

-- O perfil continua com o nome em texto; o vínculo com o cadastro é feito aqui.
create or replace function public.profiles_gym_link()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_key text; g record;
begin
  v_name := nullif(regexp_replace(trim(coalesce(new.gym, '')), '\s+', ' ', 'g'), '');
  if v_name is null then new.gym := null; new.gym_id := null; return new; end if;
  if char_length(v_name) not between 2 and 60 then return new; end if; -- a regra da coluna gym recusa
  v_key := lower(v_name);
  insert into gyms (name, name_key) values (v_name, v_key) on conflict (name_key) do nothing;
  select d.id, d.name into g from gyms s join gyms d on d.id = coalesce(s.merged_into, s.id) where s.name_key = v_key;
  new.gym_id := g.id; new.gym := g.name;
  return new;
end $$;
revoke all on function public.profiles_gym_link() from public, anon, authenticated;
drop trigger if exists profiles_gym_link on public.profiles;
create trigger profiles_gym_link before insert or update of gym, gym_id on public.profiles
  for each row execute function public.profiles_gym_link();
update public.profiles set gym = gym where gym is not null and gym_id is null;

/* ---------- Eventos ---------- */
create table if not exists public.app_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null,
  day date not null,
  kind text not null,
  name text
);
create index if not exists app_events_day_idx on public.app_events (day, kind);
create index if not exists app_events_user_idx on public.app_events (user_id, day);
alter table public.app_events enable row level security;
revoke all on public.app_events from anon, authenticated;

-- Dia de referência único. São Paulo: a noite no Brasil e o dia em Portugal caem na data certa.
create or replace function public.app_day(p_at timestamptz)
returns date language sql stable set search_path = '' as $$ select (p_at at time zone 'America/Sao_Paulo')::date $$;

-- O app envia lotes: [{ "k": tipo, "n": nome, "t": milissegundos }]
create or replace function public.log_events(p_events jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare v_n int; v_today int;
begin
  if auth.uid() is null or jsonb_typeof(p_events) is distinct from 'array' then return 0; end if;
  if not coalesce((select usage_data from profiles where id = auth.uid()), false) then return 0; end if;
  if exists (select 1 from user_flags where user_id = auth.uid() and blocked) then return 0; end if;
  select count(*) into v_today from app_events where user_id = auth.uid() and day >= app_day(now()) - 2;
  if v_today >= 1500 then return 0; end if;
  insert into app_events (user_id, at, day, kind, name)
  select auth.uid(), x.at, app_day(x.at), x.k, x.n
  from (
    select e ->> 'k' as k, e ->> 'n' as n,
      case when e ->> 't' ~ '^\d{13}$'
        then least(now(), greatest(now() - interval '2 days', to_timestamp((e ->> 't')::bigint / 1000.0))) else now() end as at
    from (select e from jsonb_array_elements(p_events) with ordinality as a (e, i) where i <= 50) q
  ) x
  where x.k in ('open', 'screen', 'video', 'swap', 'workout_start', 'workout_discard')
    and (x.n is null or x.n ~ '^[a-z0-9_:.-]{1,60}$');
  get diagnostics v_n = row_count;
  return v_n;
end $$;

/* ---------- Resumo diário (sem ID de pessoa) ---------- */
create table if not exists public.metrics_daily (
  day date not null,
  gym_id uuid references public.gyms (id), -- vazio = "Outros"
  metric text not null,
  value int not null,
  unique nulls not distinct (day, gym_id, metric)
);
alter table public.metrics_daily enable row level security;
revoke all on public.metrics_daily from anon, authenticated;

create or replace function public.metrics_refresh(p_from date, p_to date)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(716016);
  delete from metrics_daily where day between p_from and p_to and metric <> 'accounts';
  insert into metrics_daily (day, gym_id, metric, value)
  select d, gym_id, metric, n from (
    select app_day(w.started_at) as d, p.gym_id, 'presence' as metric, count(distinct w.user_id)::int as n
      from workouts w join profiles p on p.id = w.user_id
      where w.status = 'done' and app_day(w.started_at) between p_from and p_to group by 1, 2
    union all
    select app_day(u.created_at), p.gym_id, 'signup', count(*)::int
      from auth.users u join profiles p on p.id = u.id where app_day(u.created_at) between p_from and p_to group by 1, 2
    union all
    select e.day, p.gym_id, e.kind, (case when e.kind = 'open' then count(distinct e.user_id) else count(*) end)::int
      from app_events e join profiles p on p.id = e.user_id
      where e.day between p_from and p_to and e.kind <> 'screen' group by 1, 2, e.kind
    union all
    select e.day, p.gym_id, 'screen:' || e.name, count(distinct e.user_id)::int
      from app_events e join profiles p on p.id = e.user_id
      where e.day between p_from and p_to and e.kind = 'screen' and e.name is not null group by 1, 2, e.name
  ) x;
  if app_day(now()) between p_from and p_to then
    delete from metrics_daily where day = app_day(now()) and metric = 'accounts';
    insert into metrics_daily (day, gym_id, metric, value)
    select app_day(now()), gym_id, 'accounts', count(*)::int from profiles group by gym_id;
  end if;
end $$;

-- Rotina da noite: fecha os últimos 3 dias e apaga eventos com mais de 90 dias
create or replace function public.metrics_nightly()
returns void language plpgsql security definer set search_path = public as $$
begin
  perform metrics_refresh(app_day(now()) - 2, app_day(now()));
  delete from app_events where day < app_day(now()) - 90;
end $$;

/* ---------- Métricas do admin ----------
   p_scope: 'all' (todas), 'gym' (uma academia, p_gym) ou 'none' (sem academia = "Outros"). Só números, sem nomes. */
create or replace function public.admin_metrics(p_days int, p_scope text, p_gym uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_days int := least(greatest(coalesce(p_days, 84), 7), 364); v_today date := app_day(now()); v_from date; r jsonb;
begin
  perform admin_guard();
  if p_scope not in ('all', 'gym', 'none') then raise exception 'bad_scope'; end if;
  v_from := v_today - v_days + 1;
  perform metrics_refresh(v_today - 2, v_today);

  with everyone as (
    select p.id, p.gym_id, p.usage_data, u.created_at from profiles p join auth.users u on u.id = p.id
    where not exists (select 1 from user_flags f where f.user_id = p.id and f.blocked)
  ), s as (
    select * from everyone where p_scope = 'all' or (p_scope = 'gym' and gym_id = p_gym) or (p_scope = 'none' and gym_id is null)
  ), pres as ( -- 1 presença por pessoa por dia
    select distinct w.user_id, app_day(w.started_at) as day from workouts w join everyone e on e.id = w.user_id where w.status = 'done'
  ), first_pres as (
    select user_id, min(day) as day, max(day) as last_day from pres group by user_id
  ), real_plans as (
    select pl.user_id, pl.goal, pl.status, app_day(pl.started_at) as d0, app_day(pl.ended_at) as d1, pl.started_at,
      case when pl.data ->> 'daysPerWeek' ~ '^[1-7]$' then (pl.data ->> 'daysPerWeek')::int end as dpw
    from plans pl where coalesce(pl.data ->> 'savedOnly', 'false') <> 'true'
  ), weeks as ( -- só semanas completas (segunda a domingo)
    select g::date as w from generate_series(date_trunc('week', v_from + 6), v_today - 7, interval '7 days') g
  ), pw as ( -- pessoa x semana, com o plano que valia na segunda-feira
    select e.id, e.gym_id, k.w, pl.dpw, (select count(*)::int from pres where pres.user_id = e.id and pres.day between k.w and k.w + 6) as done
    from everyone e cross join weeks k
    join lateral (select dpw from real_plans q where q.user_id = e.id and q.d0 <= k.w and (q.d1 is null or q.d1 > k.w)
                  order by q.started_at desc limit 1) pl on pl.dpw is not null
  ), spw as (select pw.* from pw join s on s.id = pw.id),
  md as (
    select * from metrics_daily m where m.day between v_from and v_today
      and (p_scope = 'all' or (p_scope = 'gym' and m.gym_id = p_gym) or (p_scope = 'none' and m.gym_id is null))
  ), ev as (select e.* from app_events e join s on s.id = e.user_id where e.day between v_from and v_today),
  newbies as (select * from s where app_day(created_at) >= v_from),
  ex as (
    select ws.exercise_id as id, count(distinct ws.user_id)::int as n from workout_sets ws join s on s.id = ws.user_id
    where ws.done and app_day(ws.created_at) >= v_from group by 1 order by 2 desc, 1 limit 8
  )
  select jsonb_build_object(
    'days', v_days, 'from', v_from, 'to', v_today,
    'events_since', (select min(day) from app_events),
    'kpi', jsonb_build_object(
      'accounts', (select count(*) from s),
      'trained', (select count(distinct pres.user_id) from pres join s on s.id = pres.user_id where pres.day >= v_from),
      'presences', (select coalesce(sum(value), 0) from md where metric = 'presence'),
      'goal_met', (select count(*) from spw where done >= dpw), 'goal_base', (select count(*) from spw),
      'adh_done', (select coalesce(sum(least(done, dpw)), 0) from spw), 'adh_base', (select coalesce(sum(dpw), 0) from spw),
      'signups', (select count(*) from newbies),
      'idle', (select count(*) from s join first_pres f on f.user_id = s.id where f.last_day < v_today - 10
                 and exists (select 1 from real_plans q where q.user_id = s.id and q.status = 'active')),
      'idle_base', (select count(*) from s join first_pres f on f.user_id = s.id
                 where exists (select 1 from real_plans q where q.user_id = s.id and q.status = 'active')),
      'discards', (select count(*) from ev where kind = 'workout_discard'),
      'starts', (select count(*) from ev where kind = 'workout_start'),
      'opened', (select count(distinct user_id) from ev where kind = 'open'),
      'consent_yes', (select count(*) from s where usage_data), 'consent_no', (select count(*) from s where not usage_data)
    ),
    'funnel', jsonb_build_array(
      (select count(*) from newbies),
      (select count(*) from newbies n where exists (select 1 from triages t where t.user_id = n.id) or exists (select 1 from real_plans q where q.user_id = n.id)),
      (select count(*) from newbies n where exists (select 1 from real_plans q where q.user_id = n.id)),
      (select count(*) from newbies n join first_pres f on f.user_id = n.id
         where f.day <= app_day(n.created_at) + 7 and exists (select 1 from real_plans q where q.user_id = n.id))
    ),
    'retention', (select jsonb_agg(jsonb_build_object('w', k.n,
        'base', (select count(*) from s join first_pres f on f.user_id = s.id where f.day + k.n * 7 + 6 < v_today),
        'n', (select count(*) from s join first_pres f on f.user_id = s.id where f.day + k.n * 7 + 6 < v_today
               and exists (select 1 from pres where pres.user_id = s.id and pres.day between f.day + k.n * 7 and f.day + k.n * 7 + 6))
      ) order by k.n) from (values (1), (4), (8), (12)) k (n)),
    'weekly', (select coalesce(jsonb_agg(jsonb_build_object('w', k.w,
        'presences', (select coalesce(sum(value), 0) from md where metric = 'presence' and day between k.w and k.w + 6),
        'met', (select count(*) from spw where spw.w = k.w and done >= dpw), 'base', (select count(*) from spw where spw.w = k.w)
      ) order by k.w), '[]') from weeks k),
    'weekdays', (select jsonb_agg((select coalesce(sum(value), 0) from md where metric = 'presence' and extract(isodow from day) = i) order by i) from generate_series(1, 7) i),
    'hours', (select jsonb_agg((select count(*) from ev where kind = 'workout_start' and name = i::text) order by i) from generate_series(0, 23) i),
    'features', (select jsonb_agg(jsonb_build_object('k', f.k, 'n', (select count(distinct user_id) from ev where kind = 'screen' and name = f.k)) order by f.i)
      from unnest(array['plan', 'calendar', 'dashboard', 'body', 'hall', 'party', 'buddy', 'coach', 'friends', 'exercise']) with ordinality f (k, i)),
    'goals', (select coalesce(jsonb_agg(jsonb_build_object('k', goal, 'n', n) order by n desc, goal), '[]') from
      (select q.goal, count(distinct q.user_id)::int as n from real_plans q join s on s.id = q.user_id where q.status = 'active' group by 1) g),
    'exercises', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'n', n) order by n desc, id), '[]') from ex),
    'swaps', (select coalesce(jsonb_agg(jsonb_build_object('id', name, 'n', n) order by n desc, name), '[]') from
      (select name, count(*)::int as n from ev where kind = 'swap' and name is not null group by 1 order by 2 desc, 1 limit 8) x),
    'videos', (select coalesce(jsonb_agg(jsonb_build_object('id', name, 'n', n) order by n desc, name), '[]') from
      (select name, count(*)::int as n from ev where kind = 'video' and name is not null group by 1 order by 2 desc, 1 limit 8) x),
    'gyms', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name,
        'accounts', (select count(*) from everyone e where e.gym_id is not distinct from g.id),
        'trained', (select count(distinct pres.user_id) from pres join everyone e on e.id = pres.user_id where e.gym_id is not distinct from g.id and pres.day >= v_from),
        'presences', (select coalesce(sum(value), 0) from metrics_daily m where m.metric = 'presence' and m.day between v_from and v_today and m.gym_id is not distinct from g.id),
        'met', (select count(*) from pw where pw.gym_id is not distinct from g.id and done >= dpw),
        'base', (select count(*) from pw where pw.gym_id is not distinct from g.id)
      ) order by (g.id is null), g.name), '[]')
      from (select id, name from gyms where merged_into is null union all select null, null) g)
  ) into r;
  return r;
end $$;

-- Resumo diário para exportar
create or replace function public.admin_metrics_daily(p_days int)
returns table (day date, gym_id uuid, gym text, metric text, value int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return query select m.day, m.gym_id, g.name, m.metric, m.value from metrics_daily m left join gyms g on g.id = m.gym_id
    where m.day > app_day(now()) - least(greatest(coalesce(p_days, 84), 7), 364) order by m.day, g.name nulls last, m.metric;
end $$;

-- Junta duas academias (nomes duplicados). Perfis, resumo e nomes futuros passam para a de destino.
create or replace function public.admin_gym_merge(p_from uuid, p_into uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a record; b record;
begin
  perform admin_guard();
  select * into a from gyms where id = p_from and merged_into is null;
  select * into b from gyms where id = p_into and merged_into is null;
  if a.id is null or b.id is null or a.id = b.id then raise exception 'bad_gym'; end if;
  perform pg_advisory_xact_lock(716016);
  update gyms set merged_into = b.id where id = a.id or merged_into = a.id;
  update profiles set gym = b.name where gym_id = a.id;
  insert into metrics_daily (day, gym_id, metric, value)
    select m.day, b.id, m.metric, m.value from metrics_daily m where m.gym_id = a.id
    on conflict (day, gym_id, metric) do update set value = metrics_daily.value + excluded.value;
  delete from metrics_daily where metrics_daily.gym_id = a.id;
  perform admin_write_log('gym_merge', null, jsonb_build_object('reason', a.name || ' → ' || b.name));
end $$;

/* ---------- Permissões ---------- */
do $$
declare f text;
begin
  foreach f in array array['log_events(jsonb)', 'admin_metrics(int, text, uuid)', 'admin_metrics_daily(int)', 'admin_gym_merge(uuid, uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['metrics_refresh(date, date)', 'metrics_nightly()', 'app_day(timestamptz)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
end $$;

-- Histórico: monta o resumo dos dias anteriores uma única vez
do $$
begin
  if not exists (select 1 from public.metrics_daily where day < public.app_day(now()) - 3 and metric = 'presence') then
    perform public.metrics_refresh('2026-11-01', public.app_day(now()));
  end if;
end $$;
