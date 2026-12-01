-- Apex — etapa 13: personal e alunos (vínculo, plano prescrito, comentários, mensagens, modelos).
-- Pode ser executado de novo sem erro. O personal nunca lê as tabelas do aluno diretamente:
-- tudo passa por funções que conferem o vínculo e o que o aluno liberou.

create table if not exists public.coach_links (
  student_id uuid primary key references auth.users (id) on delete cascade,
  personal_id uuid not null references auth.users (id) on delete cascade,
  share_workouts boolean not null default true,
  share_body boolean not null default false,
  allow_progression boolean not null default true,
  allow_swaps boolean not null default true,
  created_at timestamptz not null default now(),
  check (student_id <> personal_id)
);
create index if not exists coach_links_personal_idx on public.coach_links (personal_id);

create table if not exists public.coach_comments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  target text not null check (char_length(target) between 1 and 160),
  body text not null check (char_length(body) between 1 and 1000),
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists coach_comments_student_idx on public.coach_comments (student_id, target, created_at);

create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users (id) on delete cascade,
  personal_id uuid not null references auth.users (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists coach_messages_pair_idx on public.coach_messages (student_id, personal_id, created_at);

create table if not exists public.coach_templates (
  id uuid primary key default gen_random_uuid(),
  personal_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  data jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.coach_links enable row level security;
alter table public.coach_comments enable row level security;
alter table public.coach_messages enable row level security;
alter table public.coach_templates enable row level security;

drop policy if exists "links_party_read" on public.coach_links;
create policy "links_party_read" on public.coach_links for select to authenticated
  using ((select auth.uid()) in (student_id, personal_id));
drop policy if exists "comments_party_read" on public.coach_comments;
create policy "comments_party_read" on public.coach_comments for select to authenticated
  using ((select auth.uid()) = student_id
         or exists (select 1 from public.coach_links l where l.student_id = coach_comments.student_id and l.personal_id = (select auth.uid())));
drop policy if exists "messages_party_read" on public.coach_messages;
create policy "messages_party_read" on public.coach_messages for select to authenticated
  using ((select auth.uid()) in (student_id, personal_id));
drop policy if exists "templates_own" on public.coach_templates;
create policy "templates_own" on public.coach_templates for all to authenticated
  using ((select auth.uid()) = personal_id) with check ((select auth.uid()) = personal_id and public.is_personal());

grant select on public.coach_links, public.coach_comments, public.coach_messages to authenticated;
grant select, insert, update, delete on public.coach_templates to authenticated;

/* ---------- Auxiliares ---------- */
create or replace function public.coach_of(p_student uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select personal_id from coach_links where student_id = p_student;
$$;

create or replace function public.coach_guard(p_student uuid)
returns coach_links language plpgsql stable security definer set search_path = public as $$
declare v coach_links;
begin
  if not is_personal() then raise exception 'not_personal'; end if;
  select * into v from coach_links where student_id = p_student and personal_id = auth.uid();
  if not found then raise exception 'not_your_student'; end if;
  return v;
end $$;

/* ---------- Aluno ---------- */
create or replace function public.coach_preview(p_code text)
returns table (personal_id uuid, full_name text, specialties text, bio text)
language sql stable security definer set search_path = public as $$
  select pp.user_id, pp.full_name, pp.specialties, pp.bio from personal_profiles pp
  where pp.invite_code = upper(trim(p_code)) and pp.status = 'approved' and is_personal(pp.user_id) and feature_on('personal');
$$;

create or replace function public.coach_join(p_code text, p_share_workouts boolean, p_share_body boolean)
returns text language plpgsql security definer set search_path = public as $$
declare v_personal uuid; v_current uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select personal_id into v_personal from coach_preview(p_code);
  if v_personal is null then raise exception 'code_not_found'; end if;
  if v_personal = auth.uid() then raise exception 'self'; end if;
  select personal_id into v_current from coach_links where student_id = auth.uid();
  if v_current is not null and v_current <> v_personal then raise exception 'has_coach'; end if;
  insert into coach_links (student_id, personal_id, share_workouts, share_body)
  values (auth.uid(), v_personal, coalesce(p_share_workouts, true), coalesce(p_share_body, false))
  on conflict (student_id) do update set share_workouts = excluded.share_workouts, share_body = excluded.share_body;
  if v_current is null then
    perform notify_user(v_personal, 'student_joined', auth.uid(), jsonb_build_object('href', '#personal-aluno-' || auth.uid()));
  end if;
  return 'linked';
end $$;

create or replace function public.my_coach()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'personal_id', l.personal_id, 'full_name', pp.full_name, 'name', p.name, 'username', p.username,
    'specialties', pp.specialties, 'share_workouts', l.share_workouts, 'share_body', l.share_body,
    'allow_progression', l.allow_progression, 'allow_swaps', l.allow_swaps, 'since', l.created_at,
    'active', is_personal(l.personal_id),
    'unread', (select count(*) from coach_messages m where m.student_id = l.student_id and m.sender_id <> auth.uid() and m.read_at is null))
  from coach_links l
  join personal_profiles pp on pp.user_id = l.personal_id
  left join profiles p on p.id = l.personal_id
  where l.student_id = auth.uid();
$$;

create or replace function public.coach_link_update(p_share_workouts boolean, p_share_body boolean)
returns void language sql security definer set search_path = public as $$
  update coach_links set share_workouts = coalesce(p_share_workouts, share_workouts), share_body = coalesce(p_share_body, share_body)
  where student_id = auth.uid();
$$;

create or replace function public.coach_unlink()
returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  delete from coach_links where student_id = auth.uid() returning personal_id into v;
  if v is not null then perform notify_user(v, 'student_left', auth.uid(), jsonb_build_object('href', '#personal')); end if;
end $$;

/* ---------- Personal ---------- */
create or replace function public.coach_remove_student(p_student uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform coach_guard(p_student);
  delete from coach_links where student_id = p_student;
  perform notify_user(p_student, 'coach_removed', null, '{}');
end $$;

create or replace function public.coach_student_settings(p_student uuid, p_progression boolean, p_swaps boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform coach_guard(p_student);
  update coach_links set allow_progression = coalesce(p_progression, allow_progression), allow_swaps = coalesce(p_swaps, allow_swaps)
  where student_id = p_student;
end $$;

drop function if exists public.personal_students();
create function public.personal_students()
returns table (student_id uuid, name text, username text, since timestamptz, share_workouts boolean, share_body boolean,
               allow_progression boolean, allow_swaps boolean, plan_name text, plan_meta jsonb, plan_started timestamptz, cycle_weeks int,
               days_per_week int, last_workout timestamptz, workouts_7d int, workouts_28d int, unread int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_personal() then raise exception 'not_personal'; end if;
  return query
  select l.student_id, p.name, p.username, l.created_at, l.share_workouts, l.share_body, l.allow_progression, l.allow_swaps,
         pl.name, case when pl.id is not null then jsonb_build_object('customName', pl.data ->> 'customName', 'split', pl.data ->> 'split') end,
         pl.started_at, pl.cycle_weeks, nullif(pl.data ->> 'daysPerWeek', '')::int,
         case when l.share_workouts then (select max(w.started_at) from workouts w where w.user_id = l.student_id and w.status = 'done') end,
         case when l.share_workouts then (select count(*)::int from workouts w where w.user_id = l.student_id and w.status = 'done' and w.started_at > now() - interval '7 days') end,
         case when l.share_workouts then (select count(*)::int from workouts w where w.user_id = l.student_id and w.status = 'done' and w.started_at > now() - interval '28 days') end,
         (select count(*)::int from coach_messages m where m.student_id = l.student_id and m.personal_id = auth.uid() and m.sender_id <> auth.uid() and m.read_at is null)
  from coach_links l
  left join profiles p on p.id = l.student_id
  left join plans pl on pl.user_id = l.student_id and pl.status = 'active'
  where l.personal_id = auth.uid()
  order by p.name;
end $$;

-- Dados de um aluno, só o que ele liberou
create or replace function public.coach_student_data(p_student uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v coach_links;
begin
  v := coach_guard(p_student);
  return jsonb_build_object(
    'link', to_jsonb(v),
    'profile', (select jsonb_build_object('name', name, 'username', username, 'sex', sex, 'birth_date', birth_date,
                  'height_cm', case when v.share_body then height_cm end, 'weight_kg', case when v.share_body then weight_kg end)
                from profiles where id = p_student),
    'plan', (select to_jsonb(pl) from plans pl where pl.user_id = p_student and pl.status = 'active'),
    'triage', (select answers from triages where user_id = p_student order by created_at desc limit 1),
    'workouts', case when v.share_workouts then coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'day_key', w.day_key, 'day_type', w.day_type, 'started_at', w.started_at,
             'duration_sec', w.duration_sec, 'plan_id', w.plan_id) order by w.started_at desc)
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

-- Plano novo para o aluno (novo ciclo)
create or replace function public.coach_set_plan(p_student uuid, p_plan jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid; v_plan jsonb;
begin
  perform coach_guard(p_student);
  v_plan := p_plan || jsonb_build_object('coachId', auth.uid());
  update plans set status = 'archived', ended_at = now() where user_id = p_student and status = 'active';
  insert into plans (user_id, name, split, goal, cycle_weeks, data)
  values (p_student, coalesce(v_plan ->> 'name', 'Plano'), coalesce(v_plan ->> 'split', 'custom'), coalesce(v_plan ->> 'goal', 'hypertrophy'),
          case when (v_plan ->> 'cycleWeeks') in ('8', '12') then (v_plan ->> 'cycleWeeks')::int else 12 end, v_plan)
  returning id into new_id;
  delete from notifications where user_id = p_student and actor_id = auth.uid() and kind in ('plan_new', 'plan_updated') and read_at is null;
  perform notify_user(p_student, 'plan_new', new_id, jsonb_build_object('href', '#plano'));
  return new_id;
end $$;

-- Edição do plano ativo do aluno (vale na hora; o ciclo continua)
create or replace function public.coach_update_plan(p_student uuid, p_plan jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform coach_guard(p_student);
  update plans set data = p_plan || jsonb_build_object('coachId', auth.uid()),
    name = coalesce(p_plan ->> 'name', name)
  where user_id = p_student and status = 'active'
  returning id into v_id;
  if v_id is null then raise exception 'no_active_plan'; end if;
  delete from notifications where user_id = p_student and actor_id = auth.uid() and kind = 'plan_updated' and read_at is null;
  perform notify_user(p_student, 'plan_updated', v_id, jsonb_build_object('href', '#plano'));
end $$;

/* ---------- Comentários (aluno e personal) ---------- */
create or replace function public.comment_add(p_student uuid, p_target text, p_body text, p_pinned boolean)
returns public.coach_comments language plpgsql security definer set search_path = public as $$
declare v_row coach_comments; v_coach uuid; v_other uuid;
begin
  v_coach := coach_of(p_student);
  if v_coach is null then raise exception 'no_link'; end if;
  if auth.uid() = p_student then v_other := v_coach;
  elsif auth.uid() = v_coach and is_personal() then v_other := p_student;
  else raise exception 'not_allowed'; end if;
  insert into coach_comments (student_id, author_id, target, body, pinned)
  values (p_student, auth.uid(), p_target, trim(p_body), coalesce(p_pinned, false) and auth.uid() = v_coach)
  returning * into v_row;
  perform notify_user(v_other, 'comment', v_row.id, jsonb_build_object('text', left(trim(p_body), 80),
    'href', case when auth.uid() = p_student then '#personal-aluno-' || p_student else '#plano' end));
  return v_row;
end $$;

create or replace function public.comment_delete(p_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from coach_comments where id = p_id and author_id = auth.uid();
$$;

/* ---------- Mensagens ---------- */
create or replace function public.msg_send(p_student uuid, p_body text)
returns public.coach_messages language plpgsql security definer set search_path = public as $$
declare v_row coach_messages; v_student uuid; v_coach uuid; v_other uuid;
begin
  if p_student is null or p_student = auth.uid() then
    v_student := auth.uid(); v_coach := coach_of(v_student); v_other := v_coach;
    if v_coach is null then raise exception 'no_link'; end if;
  else
    perform coach_guard(p_student);
    v_student := p_student; v_coach := auth.uid(); v_other := p_student;
  end if;
  insert into coach_messages (student_id, personal_id, sender_id, body)
  values (v_student, v_coach, auth.uid(), trim(p_body)) returning * into v_row;
  delete from notifications where user_id = v_other and actor_id = auth.uid() and kind = 'message' and read_at is null;
  perform notify_user(v_other, 'message', v_row.id, jsonb_build_object('text', left(trim(p_body), 80),
    'href', case when v_other = v_student then '#mensagens' else '#personal-aluno-' || v_student end));
  return v_row;
end $$;

create or replace function public.msg_read(p_student uuid)
returns void language sql security definer set search_path = public as $$
  update coach_messages set read_at = now()
  where read_at is null and sender_id <> auth.uid()
    and student_id = coalesce(p_student, auth.uid())
    and auth.uid() in (student_id, personal_id);
$$;

-- Contagem de alunos no painel de admin
create or replace function public.admin_personals(p_status text)
returns table (user_id uuid, email text, name text, full_name text, registry text, country text, specialties text,
               bio text, proof_url text, status text, reason text, created_at timestamptz, reviewed_at timestamptz, students int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return query
  select pp.user_id, u.email::text, p.name, pp.full_name, pp.registry, pp.country, pp.specialties, pp.bio, pp.proof_url,
         pp.status, pp.reason, pp.created_at, pp.reviewed_at,
         (select count(*)::int from coach_links l where l.personal_id = pp.user_id)
  from personal_profiles pp join auth.users u on u.id = pp.user_id left join profiles p on p.id = pp.user_id
  where p_status is null or pp.status = p_status
  order by pp.created_at desc;
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'coach_of(uuid)', 'coach_preview(text)', 'coach_join(text, boolean, boolean)', 'my_coach()',
    'coach_link_update(boolean, boolean)', 'coach_unlink()', 'coach_remove_student(uuid)',
    'coach_student_settings(uuid, boolean, boolean)', 'personal_students()', 'coach_student_data(uuid)',
    'coach_set_plan(uuid, jsonb)', 'coach_update_plan(uuid, jsonb)', 'comment_add(uuid, text, text, boolean)',
    'comment_delete(uuid)', 'msg_send(uuid, text)', 'msg_read(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'revoke all on function public.coach_guard(uuid) from public, anon, authenticated';
end $$;

-- Funções auxiliares usadas só dentro de outras funções: não ficam expostas na API
revoke execute on function public.are_friends(uuid, uuid) from authenticated, public, anon;
revoke execute on function public.is_blocked_between(uuid, uuid) from authenticated, public, anon;
revoke execute on function public.coach_of(uuid) from authenticated, public, anon;
revoke execute on function public.is_admin(uuid) from authenticated, public, anon;
revoke execute on function public.is_master(uuid) from authenticated, public, anon;
revoke execute on function public.feature_on(text) from authenticated, public, anon;
