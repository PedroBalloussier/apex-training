-- Apex — etapa 11: Gym Buddy. Pode ser executado de novo sem erro.
-- O app publica um resumo dos próximos dias (dia e grupos musculares) só quando o toggle está ligado.
-- Amigos leem esse resumo e a academia; nunca o plano, horário, exercícios ou cargas.

create table if not exists public.buddy_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  groups text[] not null default '{}',
  primary key (user_id, day)
);

create table if not exists public.buddy_invites (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users (id) on delete cascade,
  to_user uuid not null references auth.users (id) on delete cascade,
  day date not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (from_user, to_user, day),
  check (from_user <> to_user)
);
create index if not exists buddy_invites_to_idx on public.buddy_invites (to_user, day);

alter table public.buddy_days enable row level security;
alter table public.buddy_invites enable row level security;

drop policy if exists "buddy_days_own_read" on public.buddy_days;
create policy "buddy_days_own_read" on public.buddy_days for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "buddy_invites_party_read" on public.buddy_invites;
create policy "buddy_invites_party_read" on public.buddy_invites for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

grant select on public.buddy_days, public.buddy_invites to authenticated;

-- Publica os dias a partir de p_from. Com o toggle desligado, apaga tudo.
-- p_rows: [{"day":"2026-12-02","groups":["chest","triceps"]}, ...]
create or replace function public.buddy_sync(p_from date, p_rows jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_share boolean;
begin
  if auth.uid() is null then return; end if;
  select buddy_share into v_share from profiles where id = auth.uid();
  if not coalesce(v_share, false) then
    delete from buddy_days where user_id = auth.uid();
    return;
  end if;
  delete from buddy_days where user_id = auth.uid() and (day >= p_from or day < p_from - 7);
  insert into buddy_days (user_id, day, groups)
  select auth.uid(), (r ->> 'day')::date,
         coalesce(array(select jsonb_array_elements_text(r -> 'groups')), '{}')
  from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r
  where (r ->> 'day')::date between p_from and p_from + 20
  on conflict (user_id, day) do update set groups = excluded.groups;
end $$;

-- Amigos com treino no período (só quem deixou visível) e o estado do "Bora junto"
create or replace function public.buddy_feed(p_from date, p_to date)
returns table (user_id uuid, name text, username text, gym text, day date, groups text[],
               invite_id uuid, invite_status text, invite_mine boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.username, p.gym, d.day, d.groups, i.id, i.status, i.from_user = auth.uid()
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

-- Convite "Bora junto". Se o amigo já me convidou para o mesmo dia, aceita.
create or replace function public.buddy_invite(p_to uuid, p_day date)
returns text language plpgsql security definer set search_path = public as $$
declare v_row buddy_invites;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if not are_friends(auth.uid(), p_to) then raise exception 'not_friends'; end if;
  select * into v_row from buddy_invites where from_user = p_to and to_user = auth.uid() and day = p_day;
  if found and v_row.status <> 'declined' then
    if v_row.status = 'pending' then
      update buddy_invites set status = 'accepted' where id = v_row.id;
      perform notify_user(p_to, 'buddy_accepted', v_row.id, jsonb_build_object('day', p_day));
      delete from notifications where user_id = auth.uid() and kind = 'buddy_invite' and ref = v_row.id;
    end if;
    return 'accepted';
  end if;
  insert into buddy_invites (from_user, to_user, day) values (auth.uid(), p_to, p_day)
  on conflict (from_user, to_user, day) do update set status = 'pending', created_at = now()
  returning * into v_row;
  delete from notifications where user_id = p_to and kind = 'buddy_invite' and ref = v_row.id;
  perform notify_user(p_to, 'buddy_invite', v_row.id, jsonb_build_object('day', p_day));
  return 'sent';
end $$;

create or replace function public.buddy_respond(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_row buddy_invites;
begin
  select * into v_row from buddy_invites where id = p_id and to_user = auth.uid();
  if not found then raise exception 'not_found'; end if;
  update buddy_invites set status = case when p_accept then 'accepted' else 'declined' end where id = p_id;
  if p_accept then perform notify_user(v_row.from_user, 'buddy_accepted', p_id, jsonb_build_object('day', v_row.day)); end if;
  delete from notifications where user_id = auth.uid() and kind = 'buddy_invite' and ref = p_id;
end $$;

-- Sugestões de academia (nomes já usados por outras pessoas)
create or replace function public.gym_suggestions(p_q text)
returns table (gym text, people int)
language sql stable security definer set search_path = public as $$
  select gym, count(*)::int from profiles
  where gym is not null and (coalesce(p_q, '') = '' or gym ilike '%' || p_q || '%')
  group by gym order by count(*) desc, gym limit 12;
$$;

revoke all on function public.buddy_sync(date, jsonb) from public, anon;
revoke all on function public.buddy_feed(date, date) from public, anon;
revoke all on function public.buddy_invite(uuid, date) from public, anon;
revoke all on function public.buddy_respond(uuid, boolean) from public, anon;
revoke all on function public.gym_suggestions(text) from public, anon;
grant execute on function public.buddy_sync(date, jsonb) to authenticated;
grant execute on function public.buddy_feed(date, date) to authenticated;
grant execute on function public.buddy_invite(uuid, date) to authenticated;
grant execute on function public.buddy_respond(uuid, boolean) to authenticated;
grant execute on function public.gym_suggestions(text) to authenticated;
