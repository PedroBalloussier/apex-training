-- Apex — etapa 18: academias de teste ficam fora dos totais (continuam no filtro e na lista). Pode ser executado de novo sem erro.
alter table public.gyms add column if not exists is_test boolean not null default false;
update public.gyms set is_test = true where name_key = 'academia teste';

create or replace function public.admin_metrics(p_days int, p_scope text, p_gym uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_days int := least(greatest(coalesce(p_days, 84), 7), 364); v_today date := app_day(now()); v_from date; r jsonb;
begin
  perform admin_guard();
  if p_scope not in ('all', 'gym', 'none') then raise exception 'bad_scope'; end if;
  v_from := v_today - v_days + 1;
  perform metrics_refresh(v_today - 2, v_today);

  with everyone as (
    select p.id, p.gym_id, p.usage_data, u.created_at, coalesce(tg.is_test, false) as test
    from profiles p join auth.users u on u.id = p.id left join gyms tg on tg.id = p.gym_id
    where not exists (select 1 from user_flags f where f.user_id = p.id and f.blocked)
  ), s as (
    select * from everyone where (p_scope = 'all' and not test) or (p_scope = 'gym' and gym_id = p_gym) or (p_scope = 'none' and gym_id is null)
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
      and ((p_scope = 'all' and not exists (select 1 from gyms tg where tg.id = m.gym_id and tg.is_test)) or (p_scope = 'gym' and m.gym_id = p_gym) or (p_scope = 'none' and m.gym_id is null))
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
    'gyms', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'test', g.is_test,
        'accounts', (select count(*) from everyone e where e.gym_id is not distinct from g.id),
        'trained', (select count(distinct pres.user_id) from pres join everyone e on e.id = pres.user_id where e.gym_id is not distinct from g.id and pres.day >= v_from),
        'presences', (select coalesce(sum(value), 0) from metrics_daily m where m.metric = 'presence' and m.day between v_from and v_today and m.gym_id is not distinct from g.id),
        'met', (select count(*) from pw where pw.gym_id is not distinct from g.id and done >= dpw),
        'base', (select count(*) from pw where pw.gym_id is not distinct from g.id)
      ) order by (g.id is null), g.name), '[]')
      from (select id, name, is_test from gyms where merged_into is null union all select null, null, false) g)
  ) into r;
  return r;
end $$;

revoke all on function public.admin_metrics(int, text, uuid) from public, anon;
grant execute on function public.admin_metrics(int, text, uuid) to authenticated;
