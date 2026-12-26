-- Apex — etapa 20: mapas de calor do admin (treinos e aparelhos por dia e hora) e fuso de cada academia.
-- Só números agregados, sem pessoas. Pode ser executado de novo sem erro.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'gyms' and column_name = 'tz') then
    alter table public.gyms add column tz text not null default 'America/Sao_Paulo';
    update public.gyms set tz = 'Europe/Lisbon' where name_key = 'coolgym ericeira';
  end if;
end $$;

-- d = dia da semana (0 = segunda), h = hora na academia, n = treinos iniciados ou séries feitas.
create or replace function public.admin_heat(p_days int, p_scope text, p_gym uuid)
returns jsonb language plpgsql security definer set search_path = public set jit = off as $$
declare v_days int := least(greatest(coalesce(p_days, 84), 7), 364); v_today date := app_day(now()); v_from date; r jsonb;
begin
  perform admin_guard();
  if p_scope not in ('all', 'gym', 'none') then raise exception 'bad_scope'; end if;
  v_from := v_today - v_days + 1;

  with s as (
    select p.id, coalesce(g.tz, 'America/Sao_Paulo') as tz
    from profiles p left join gyms g on g.id = p.gym_id
    where not exists (select 1 from user_flags f where f.user_id = p.id and f.blocked)
      and ((p_scope = 'all' and not coalesce(g.is_test, false)) or (p_scope = 'gym' and p.gym_id = p_gym) or (p_scope = 'none' and p.gym_id is null))
  ), w as (
    select w.id, w.started_at, s.tz from workouts w join s on s.id = w.user_id
    where w.status = 'done' and w.started_at >= (v_from::timestamp at time zone 'America/Sao_Paulo')
      and w.created_at <= w.started_at + interval '15 minutes'
  ), st as materialized (
    select w.id, w.tz, ws.exercise_id, ws.created_at as at from workout_sets ws join w on w.id = ws.workout_id where ws.done
  ), late as ( -- lançado de uma vez depois do treino: a hora das séries não vale
    select id from st group by id having count(*) >= 6 and max(at) - min(at) < interval '5 minutes'
  ), live as (select * from w where id not in (select id from late)),
  wc as (
    select extract(isodow from started_at at time zone tz)::int - 1 as d, extract(hour from started_at at time zone tz)::int as h, count(*)::int as n from live group by 1, 2
  ), sc as (
    select exercise_id as e, extract(isodow from at at time zone tz)::int - 1 as d, extract(hour from at at time zone tz)::int as h, count(*)::int as n
    from st where id not in (select id from late) group by 1, 2, 3
  )
  select jsonb_build_object(
    'n', (select count(*) from live), 'late', (select count(*) from late),
    'from', greatest(v_from, coalesce((select min(app_day(started_at)) from live), v_from)), 'to', v_today,
    'work', (select coalesce(jsonb_agg(jsonb_build_array(d, h, n) order by d, h), '[]') from wc),
    'sets', (select coalesce(jsonb_agg(jsonb_build_array(e, d, h, n) order by e, d, h), '[]') from sc),
    'zones', (select coalesce(jsonb_object_agg(id, tz), '{}') from gyms where merged_into is null)
  ) into r;
  return r;
end $$;

-- Fuso da academia: lista fechada, só o admin muda.
create or replace function public.admin_gym_tz(p_gym uuid, p_tz text)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  perform admin_guard();
  if p_tz is null or p_tz not in ('America/Sao_Paulo', 'America/Noronha', 'America/Manaus', 'America/Rio_Branco', 'Europe/Lisbon', 'Atlantic/Azores') then raise exception 'bad_tz'; end if;
  update gyms set tz = p_tz where id = p_gym and merged_into is null returning name into v_name;
  if v_name is null then raise exception 'bad_gym'; end if;
  perform admin_write_log('gym_tz', null, jsonb_build_object('reason', v_name || ' → ' || p_tz));
end $$;

revoke all on function public.admin_heat(int, text, uuid) from public, anon;
revoke all on function public.admin_gym_tz(uuid, text) from public, anon;
grant execute on function public.admin_heat(int, text, uuid) to authenticated;
grant execute on function public.admin_gym_tz(uuid, text) to authenticated;
