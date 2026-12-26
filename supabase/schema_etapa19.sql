-- Apex — etapa 19: métricas completas para o PDF e os insights: sinais de abandono, objetivos de novos e antigos,
-- resultados por personal e listas inteiras de exercícios. Só muda a função. Pode ser executado de novo sem erro.
create or replace function public.admin_metrics(p_days int, p_scope text, p_gym uuid)
returns jsonb language plpgsql security definer set search_path = public set jit = off as $$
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
  ), pweek as (
    select user_id, date_trunc('week', day)::date as w, count(*)::int as n from pres group by 1, 2
  ), weeks as ( -- só semanas completas (segunda a domingo)
    select g::date as w from generate_series(date_trunc('week', v_from + 6), v_today - 7, interval '7 days') g
  ), pw as ( -- pessoa x semana, com o plano que valia na segunda-feira
    select x.id, x.gym_id, x.w, x.dpw, coalesce(pk.n, 0) as done
    from (select distinct on (e.id, k.w) e.id, e.gym_id, k.w, q.dpw from everyone e join real_plans q on q.user_id = e.id
          join weeks k on q.d0 <= k.w and (q.d1 is null or q.d1 > k.w) order by e.id, k.w, q.started_at desc) x
    left join pweek pk on pk.user_id = x.id and pk.w = x.w where x.dpw is not null
  ), spw as (select pw.* from pw join s on s.id = pw.id),
  md as (
    select * from metrics_daily m where m.day between v_from and v_today
      and ((p_scope = 'all' and not exists (select 1 from gyms tg where tg.id = m.gym_id and tg.is_test)) or (p_scope = 'gym' and m.gym_id = p_gym) or (p_scope = 'none' and m.gym_id is null))
  ), ev as (select e.* from app_events e join s on s.id = e.user_id where e.day between v_from and v_today),
  newbies as (select * from s where app_day(created_at) >= v_from),
  ex as (
    select ws.exercise_id as id, count(distinct ws.user_id)::int as n from workout_sets ws join s on s.id = ws.user_id
    where ws.done and app_day(ws.created_at) >= v_from group by 1 order by 2 desc, 1 limit 200
  ), act as ( -- frequência recente de cada pessoa, para os sinais de abandono
    select s.id, v_today - app_day(s.created_at) as age, v_today - coalesce(max(pres.day), app_day(s.created_at)) as last,
      count(pres.day) filter (where pres.day > v_today - 14) / 2.0 as now2,
      count(pres.day) filter (where pres.day > v_today - 30) as n30,
      count(pres.day) filter (where pres.day between v_today - 69 and v_today - 14) as n56
    from s left join pres on pres.user_id = s.id group by s.id, s.created_at
  ), risk as ( -- mesma regra da demonstração; parado há mais de 45 dias já não é risco, é reconquista
    select id, case when age < 14 or last > 45 then null when age <= 60 and n30 < 4 then 'newbie' when last >= 14 then 'absent'
      when n56 / least(8, greatest(1, (age - 13) / 7.0)) >= 1.5 and now2 <= n56 / least(8, greatest(1, (age - 13) / 7.0)) * 0.4 then 'drop' end as why
    from act
  ), co as (
    select l.student_id, l.personal_id, pp.full_name from coach_links l join s on s.id = l.student_id
    join personal_profiles pp on pp.user_id = l.personal_id and pp.status = 'approved'
  )
  select jsonb_build_object(
    'risk', (select jsonb_build_object('absent', count(*) filter (where why = 'absent'), 'newbie', count(*) filter (where why = 'newbie'), 'drop', count(*) filter (where why = 'drop')) from risk),
    'goals_new', (select coalesce(jsonb_agg(jsonb_build_object('k', goal, 'n', n) order by n desc, goal), '[]') from
      (select q.goal, count(distinct q.user_id)::int as n from real_plans q join s on s.id = q.user_id where q.status = 'active' and app_day(s.created_at) > v_today - 90 group by 1) g),
    'goals_old', (select coalesce(jsonb_agg(jsonb_build_object('k', goal, 'n', n) order by n desc, goal), '[]') from
      (select q.goal, count(distinct q.user_id)::int as n from real_plans q join s on s.id = q.user_id where q.status = 'active' and app_day(s.created_at) <= v_today - 90 group by 1) g),
    'coaches', (select coalesce(jsonb_agg(jsonb_build_object('id', c.personal_id, 'name', c.full_name, 'students', c.n, 'trained', c.trained, 'done', c.done, 'planned', c.planned, 'risk', c.risk) order by c.full_name), '[]') from
      (select co.personal_id, co.full_name, count(*)::int as n, (count(*) filter (where f.last_day >= v_from))::int as trained,
         coalesce(sum(a.done), 0)::int as done, coalesce(sum(a.planned), 0)::int as planned, (count(*) filter (where risk.why is not null))::int as risk
       from co left join first_pres f on f.user_id = co.student_id left join risk on risk.id = co.student_id
       left join (select id, sum(least(spw.done, dpw)) as done, sum(dpw) as planned from spw group by id) a on a.id = co.student_id
       group by 1, 2) c),
    'coached', (select jsonb_build_object('n', (select count(*) from co),
        'done', coalesce(sum(least(done, dpw)) filter (where co.student_id is not null), 0), 'planned', coalesce(sum(dpw) filter (where co.student_id is not null), 0),
        'odone', coalesce(sum(least(done, dpw)) filter (where co.student_id is null), 0), 'oplanned', coalesce(sum(dpw) filter (where co.student_id is null), 0))
      from spw left join co on co.student_id = spw.id),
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
                 and s.id in (select q.user_id from real_plans q where q.status = 'active')),
      'idle_base', (select count(*) from s join first_pres f on f.user_id = s.id
                 where s.id in (select q.user_id from real_plans q where q.status = 'active')),
      'discards', (select count(*) from ev where kind = 'workout_discard'),
      'starts', (select count(*) from ev where kind = 'workout_start'),
      'opened', (select count(distinct user_id) from ev where kind = 'open'),
      'consent_yes', (select count(*) from s where usage_data), 'consent_no', (select count(*) from s where not usage_data)
    ),
    'funnel', jsonb_build_array(
      (select count(*) from newbies),
      (select count(*) from newbies n where exists (select 1 from triages t where t.user_id = n.id) or n.id in (select q.user_id from real_plans q)),
      (select count(*) from newbies n where n.id in (select q.user_id from real_plans q)),
      (select count(*) from newbies n join first_pres f on f.user_id = n.id
         where f.day <= app_day(n.created_at) + 7 and n.id in (select q.user_id from real_plans q))
    ),
    'retention', (select jsonb_agg(jsonb_build_object('w', k.n,
        'base', (select count(*) from s join first_pres f on f.user_id = s.id where f.day + k.n * 7 + 6 < v_today),
        'n', (select count(*) from s join first_pres f on f.user_id = s.id where f.day + k.n * 7 + 6 < v_today
               and (s.id, k.n) in (select p2.user_id, (p2.day - f2.day) / 7 from pres p2 join first_pres f2 on f2.user_id = p2.user_id))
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
      (select name, count(*)::int as n from ev where kind = 'swap' and name is not null group by 1 order by 2 desc, 1 limit 200) x),
    'videos', (select coalesce(jsonb_agg(jsonb_build_object('id', name, 'n', n) order by n desc, name), '[]') from
      (select name, count(*)::int as n from ev where kind = 'video' and name is not null group by 1 order by 2 desc, 1 limit 200) x),
    'gyms', (select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'test', g.is_test,
        'accounts', coalesce(ga.n, 0), 'trained', coalesce(ga.trained, 0), 'presences', coalesce(gp.n, 0), 'met', coalesce(gw.met, 0), 'base', coalesce(gw.base, 0)
      ) order by (g.id is null), g.name), '[]')
      from (select id, name, is_test from gyms where merged_into is null union all select null, null, false) g
      left join (select e.gym_id, count(*) as n, count(*) filter (where f.last_day >= v_from) as trained from everyone e left join first_pres f on f.user_id = e.id group by 1) ga on ga.gym_id is not distinct from g.id
      left join (select m.gym_id, sum(m.value) as n from metrics_daily m where m.metric = 'presence' and m.day between v_from and v_today group by 1) gp on gp.gym_id is not distinct from g.id
      left join (select pw.gym_id, count(*) filter (where done >= dpw) as met, count(*) as base from pw group by 1) gw on gw.gym_id is not distinct from g.id)
  ) into r;
  return r;
end $$;

revoke all on function public.admin_metrics(int, text, uuid) from public, anon;
grant execute on function public.admin_metrics(int, text, uuid) to authenticated;
