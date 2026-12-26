-- Apex — etapa 17: KPIs do personal. Pode ser executado de novo sem erro.
-- Só entra o que o aluno compartilha; das mensagens saem apenas os horários, nunca o texto.

-- Dados do aluno: cada treino passa a trazer a lista de exercícios previstos naquele dia ("ex"), para saber o que foi pulado
create or replace function public.coach_student_data(p_student uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v coach_links;
begin
  v := coach_guard(p_student);
  return jsonb_build_object(
    'link', to_jsonb(v),
    'profile', (select jsonb_build_object('name', name, 'public_id', public_id, 'sex', sex, 'birth_date', birth_date,
                  'height_cm', case when v.share_body then height_cm end, 'weight_kg', case when v.share_body then weight_kg end)
                from profiles where id = p_student),
    'plan', (select to_jsonb(pl) from plans pl where pl.user_id = p_student and pl.status = 'active'),
    'triage', (select answers from triages where user_id = p_student order by created_at desc limit 1),
    'workouts', case when v.share_workouts then coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'day_key', w.day_key, 'day_type', w.day_type, 'started_at', w.started_at,
             'duration_sec', w.duration_sec, 'plan_id', w.plan_id, 'ex', jsonb_path_query_array(w.exercises, '$[*].id')) order by w.started_at desc)
      from workouts w where w.user_id = p_student and w.status = 'done' and w.started_at > now() - interval '120 days'), '[]'::jsonb) end,
    'sets', case when v.share_workouts then coalesce((
      select jsonb_agg(jsonb_build_object('w', s.workout_id, 'e', s.exercise_id, 'n', s.set_number, 'r', s.reps, 'kg', s.weight_kg,
             'k', s.technique, 'at', s.created_at))
      from workout_sets s join workouts w on w.id = s.workout_id
      where s.user_id = p_student and s.done and w.status = 'done' and w.started_at > now() - interval '120 days'), '[]'::jsonb) end,
    'body', case when v.share_body then coalesce((
      select jsonb_agg(to_jsonb(b) - 'user_id' order by b.measured_on desc)
      from body_measurements b where b.user_id = p_student), '[]'::jsonb) end
  );
end $$;

-- Painel da turma: só alunos de quem chama
create or replace function public.personal_dashboard()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_personal() then raise exception 'not_personal'; end if;
  return jsonb_build_object(
    'students', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', l.student_id,
        'started_at', pl.started_at,
        'schedule', pl.data -> 'schedule',
        'at', (select coalesce(jsonb_agg(w.started_at), '[]') from workouts w
               where w.user_id = l.student_id and w.status = 'done' and w.started_at > now() - interval '57 days'),
        'ex_base', x.base, 'ex_up', x.up)), '[]')
      from coach_links l
      left join plans pl on pl.user_id = l.student_id and pl.status = 'active'
      cross join lateral (
        -- exercícios feitos nas últimas 4 semanas e nas 4 anteriores; "up" = 1RM estimado pelo menos 2,5% maior
        select count(*)::int as base, (count(*) filter (where e.now_best >= e.old_best * 1.025))::int as up
        from (select s.exercise_id,
                max(s.weight_kg * (1 + least(s.reps, 12) / 30.0)) filter (where w.started_at > now() - interval '28 days') as now_best,
                max(s.weight_kg * (1 + least(s.reps, 12) / 30.0)) filter (where w.started_at <= now() - interval '28 days') as old_best
              from workout_sets s join workouts w on w.id = s.workout_id
              where s.user_id = l.student_id and s.done and s.technique <> 'warmup' and s.weight_kg > 0 and s.reps > 0
                and w.status = 'done' and w.started_at > now() - interval '56 days'
              group by s.exercise_id) e
        where e.now_best is not null and e.old_best is not null) x
      where l.personal_id = auth.uid() and l.share_workouts),
    -- Resposta: da primeira mensagem sem resposta do aluno até a próxima do personal (90 dias)
    'reply', (select jsonb_build_object('n', count(r.answered), 'median_min', round((percentile_cont(0.5) within group (order by r.mins))::numeric),
                'waiting', count(*) filter (where r.answered is null))
      from (select a.at as answered, extract(epoch from a.at - m.created_at) / 60 as mins
            from (select cm.*, lag(cm.sender_id) over (partition by cm.student_id order by cm.created_at, cm.id) as prev
                  from coach_messages cm join coach_links l on l.student_id = cm.student_id and l.personal_id = cm.personal_id
                  where cm.personal_id = auth.uid()) m
            left join lateral (select min(c2.created_at) as at from coach_messages c2
                  where c2.student_id = m.student_id and c2.personal_id = m.personal_id and c2.sender_id = m.personal_id and c2.created_at > m.created_at) a on true
            where m.sender_id = m.student_id and m.prev is distinct from m.sender_id and m.created_at > now() - interval '90 days') r)
  );
end $$;
revoke all on function public.personal_dashboard() from public, anon;
grant execute on function public.personal_dashboard() to authenticated;
revoke all on function public.coach_student_data(uuid) from public, anon;
grant execute on function public.coach_student_data(uuid) to authenticated;
