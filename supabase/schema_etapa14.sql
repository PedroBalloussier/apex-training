-- Apex — etapa 14: ID público (#123456) para cada conta. Pode ser executado de novo sem erro.
-- Cada conta recebe um número aleatório de 6 dígitos ao ser criada. O número fica guardado em
-- public_ids e nunca é reaproveitado: quando a conta é excluída, o registro fica com user_id nulo
-- e a data da exclusão. Ninguém troca o próprio ID.

create table if not exists public.public_ids (
  public_id int primary key check (public_id between 100000 and 999999),
  user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.public_ids enable row level security;
revoke all on public.public_ids from anon, authenticated;

-- Conta excluída: marca a data (a exclusão faz user_id virar nulo)
create or replace function public.public_ids_mark_deleted()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.user_id is not null and new.user_id is null then new.deleted_at := now(); end if;
  if new.public_id <> old.public_id then raise exception 'public_id_immutable'; end if;
  return new;
end $$;
drop trigger if exists public_ids_deleted on public.public_ids;
create trigger public_ids_deleted before update on public.public_ids
  for each row execute function public.public_ids_mark_deleted();

-- Reserva um número livre (ou devolve o que a conta já tem)
create or replace function public.assign_public_id(p_user uuid)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  select public_id into v from public_ids where user_id = p_user;
  if v is not null then return v; end if;
  loop
    v := 100000 + floor(random() * 900000)::int;
    insert into public_ids (public_id, user_id) values (v, p_user) on conflict do nothing;
    exit when found;
  end loop;
  return v;
end $$;
revoke all on function public.assign_public_id(uuid) from public, anon, authenticated;

alter table public.profiles add column if not exists public_id int unique references public.public_ids (public_id);

-- O ID é definido pelo servidor e não muda (mesmo que o app tente enviar outro valor)
create or replace function public.profiles_public_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.public_id is not null then
    new.public_id := old.public_id;
  else
    new.public_id := assign_public_id(new.id);
  end if;
  return new;
end $$;
drop trigger if exists profiles_public_id on public.profiles;
create trigger profiles_public_id before insert or update on public.profiles
  for each row execute function public.profiles_public_id();

-- Contas que já existem recebem o número pela ordem de cadastro
update public.profiles p set name = p.name
from auth.users u where u.id = p.id and p.public_id is null;

/* ---------- Funções que agora devolvem o #ID ---------- */
create or replace function public.notify_user(p_user uuid, p_kind text, p_ref uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text; v_pid int;
begin
  select name, public_id into v_name, v_pid from profiles where id = auth.uid();
  insert into notifications (user_id, kind, actor_id, ref, data)
  values (p_user, p_kind, auth.uid(), p_ref,
          coalesce(p_data, '{}'::jsonb) || jsonb_build_object('actor_name', coalesce(v_name, ''), 'actor_pid', v_pid));
end $$;

-- Busca por #ID (com ou sem #) ou pelo código do link
drop function if exists public.friend_lookup(text);
create function public.friend_lookup(p_target text)
returns table (user_id uuid, name text, public_id int)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.public_id from profiles p
  where (
      (regexp_replace(trim(p_target), '^[#@]', '') ~ '^[0-9]{6}$' and p.public_id = regexp_replace(trim(p_target), '^[#@]', '')::int)
      or p.friend_code = upper(trim(p_target))
    )
    and p.id <> auth.uid()
    and not is_blocked_between(p.id, auth.uid())
  limit 1;
$$;

drop function if exists public.friends_list();
create function public.friends_list()
returns table (friendship_id uuid, user_id uuid, name text, public_id int, gym text, status text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select f.id, p.id, p.name, p.public_id, p.gym,
         case when f.status = 'accepted' then 'friend' when f.addressee = auth.uid() then 'incoming' else 'outgoing' end,
         coalesce(f.responded_at, f.created_at)
  from friendships f
  join profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee)
  union all
  select null, p.id, p.name, p.public_id, null, 'blocked', b.created_at
  from user_blocks b join profiles p on p.id = b.blocked_id
  where b.user_id = auth.uid();
$$;

drop function if exists public.buddy_feed(date, date);
create function public.buddy_feed(p_from date, p_to date)
returns table (user_id uuid, name text, public_id int, gym text, day date, groups text[],
               invite_id uuid, invite_status text, invite_mine boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.public_id, p.gym, d.day, d.groups, i.id, i.status, i.from_user = auth.uid()
  from buddy_days d
  join profiles p on p.id = d.user_id and p.buddy_share
  left join lateral (
    select * from buddy_invites bi
    where bi.day = d.day and ((bi.from_user = auth.uid() and bi.to_user = d.user_id) or (bi.to_user = auth.uid() and bi.from_user = d.user_id))
    order by (bi.status = 'accepted') desc, bi.created_at desc limit 1
  ) i on true
  where d.day between p_from and p_to
    and d.user_id <> auth.uid()
    and are_friends(d.user_id, auth.uid())
  order by d.day, p.name;
$$;

drop function if exists public.admin_users(text, int);
create function public.admin_users(p_q text, p_limit int)
returns table (user_id uuid, email text, name text, public_id int, created_at timestamptz, last_sign_in_at timestamptz,
               role text, blocked boolean, personal_status text)
language plpgsql stable security definer set search_path = public as $$
declare v_q text := regexp_replace(trim(coalesce(p_q, '')), '^#', '');
begin
  perform admin_guard();
  return query
  select u.id, u.email::text, p.name, p.public_id, u.created_at, u.last_sign_in_at,
         r.role, coalesce(f.blocked, false), pp.status
  from auth.users u
  left join profiles p on p.id = u.id
  left join user_roles r on r.user_id = u.id
  left join user_flags f on f.user_id = u.id
  left join personal_profiles pp on pp.user_id = u.id
  where v_q = '' or u.email ilike '%' || v_q || '%' or p.name ilike '%' || v_q || '%' or p.public_id::text like v_q || '%'
  order by u.created_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
end $$;

-- IDs de contas excluídas (continuam reservados)
create or replace function public.admin_deleted_ids()
returns table (public_id int, created_at timestamptz, deleted_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform admin_guard();
  return query select x.public_id, x.created_at, x.deleted_at from public_ids x where x.user_id is null order by x.deleted_at desc nulls last;
end $$;

drop function if exists public.personal_students();
create function public.personal_students()
returns table (student_id uuid, name text, public_id int, since timestamptz, share_workouts boolean, share_body boolean,
               allow_progression boolean, allow_swaps boolean, plan_name text, plan_meta jsonb, plan_started timestamptz, cycle_weeks int,
               days_per_week int, last_workout timestamptz, workouts_7d int, workouts_28d int, unread int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_personal() then raise exception 'not_personal'; end if;
  return query
  select l.student_id, p.name, p.public_id, l.created_at, l.share_workouts, l.share_body, l.allow_progression, l.allow_swaps,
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

create or replace function public.my_coach()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'personal_id', l.personal_id, 'full_name', pp.full_name, 'name', p.name, 'public_id', p.public_id,
    'specialties', pp.specialties, 'share_workouts', l.share_workouts, 'share_body', l.share_body,
    'allow_progression', l.allow_progression, 'allow_swaps', l.allow_swaps, 'since', l.created_at,
    'active', is_personal(l.personal_id),
    'unread', (select count(*) from coach_messages m where m.student_id = l.student_id and m.sender_id <> auth.uid() and m.read_at is null))
  from coach_links l
  join personal_profiles pp on pp.user_id = l.personal_id
  left join profiles p on p.id = l.personal_id
  where l.student_id = auth.uid();
$$;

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

do $$
declare f text;
begin
  foreach f in array array['friend_lookup(text)', 'friends_list()', 'buddy_feed(date, date)', 'admin_users(text, int)',
                           'admin_deleted_ids()', 'personal_students()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

/* ---------- Personal e aluno se encontram pelo #ID ---------- */
-- Aluno: aceita o código de convite ou o #ID de um personal aprovado
drop function if exists public.coach_preview(text);
create function public.coach_preview(p_code text)
returns table (personal_id uuid, full_name text, specialties text, bio text, public_id int, invite_code text)
language sql stable security definer set search_path = public as $$
  select pp.user_id, pp.full_name, pp.specialties, pp.bio, p.public_id, pp.invite_code
  from personal_profiles pp join profiles p on p.id = pp.user_id
  where (pp.invite_code = upper(trim(p_code))
         or (regexp_replace(trim(p_code), '^#', '') ~ '^[0-9]{6}$' and p.public_id = regexp_replace(trim(p_code), '^#', '')::int))
    and pp.status = 'approved' and is_personal(pp.user_id) and feature_on('personal')
    and not is_blocked_between(pp.user_id, auth.uid());
$$;

-- Personal: convida um aluno pelo #ID. O aluno aceita na tela de conexão.
create or replace function public.coach_invite_student(p_target text)
returns text language plpgsql security definer set search_path = public as $$
declare v_student uuid; v_code text; v_current uuid;
begin
  if not is_personal() then raise exception 'not_personal'; end if;
  select user_id into v_student from friend_lookup(p_target);
  if v_student is null then raise exception 'user_not_found'; end if;
  select personal_id into v_current from coach_links where student_id = v_student;
  if v_current = auth.uid() then return 'already'; end if;
  if v_current is not null then raise exception 'has_coach'; end if;
  if exists (select 1 from notifications where user_id = v_student and actor_id = auth.uid() and kind = 'coach_invite' and read_at is null) then
    return 'pending';
  end if;
  select invite_code into v_code from personal_profiles where user_id = auth.uid();
  delete from notifications where user_id = v_student and actor_id = auth.uid() and kind = 'coach_invite';
  perform notify_user(v_student, 'coach_invite', null, jsonb_build_object('href', '#personal-convite-' || v_code));
  return 'sent';
end $$;

revoke all on function public.coach_preview(text) from public, anon;
grant execute on function public.coach_preview(text) to authenticated;
revoke all on function public.coach_invite_student(text) from public, anon;
grant execute on function public.coach_invite_student(text) to authenticated;
