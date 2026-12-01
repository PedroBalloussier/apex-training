-- Apex — etapa 10: base social (@usuário, amigos e notificações). Pode ser executado de novo sem erro.
-- Privacidade: amigos veem só nome, @usuário e academia. Treinos, cargas e medidas continuam só do dono.

-- Perfil: @usuário, código do link de amizade, academia e visibilidade do Gym Buddy
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists friend_code text not null
  default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
alter table public.profiles add column if not exists gym text;
alter table public.profiles add column if not exists buddy_share boolean not null default false;

alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username is null or username ~ '^[a-z0-9_.]{3,20}$');
alter table public.profiles drop constraint if exists profiles_gym_len;
alter table public.profiles add constraint profiles_gym_len
  check (gym is null or char_length(gym) between 2 and 60);

create unique index if not exists profiles_username_key on public.profiles (username);
create unique index if not exists profiles_friend_code_key on public.profiles (friend_code);

-- Amizades: um registro por par (pendente ou aceito)
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references auth.users (id) on delete cascade,
  addressee uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester <> addressee)
);
create unique index if not exists friendships_pair_key
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);

-- Bloqueios (quem bloqueou, quem foi bloqueado)
create table if not exists public.user_blocks (
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id)
);

-- Notificações (criadas só pelo servidor)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  actor_id uuid references auth.users (id) on delete cascade,
  ref uuid,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.friendships enable row level security;
alter table public.user_blocks enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "friendships_party_read" on public.friendships;
create policy "friendships_party_read" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));

drop policy if exists "blocks_own_read" on public.user_blocks;
create policy "blocks_own_read" on public.user_blocks for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "notifications_own_read" on public.notifications;
create policy "notifications_own_read" on public.notifications for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "notifications_own_delete" on public.notifications;
create policy "notifications_own_delete" on public.notifications for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select on public.friendships, public.user_blocks to authenticated;
grant select, delete on public.notifications to authenticated;

/* ---------- Funções auxiliares ---------- */
create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships
    where status = 'accepted' and least(requester, addressee) = least(a, b) and greatest(requester, addressee) = greatest(a, b));
$$;

create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_blocks where (user_id = a and blocked_id = b) or (user_id = b and blocked_id = a));
$$;

-- Cria uma notificação com o nome de quem agiu (uso interno)
create or replace function public.notify_user(p_user uuid, p_kind text, p_ref uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_name text; v_user text;
begin
  select name, username into v_name, v_user from profiles where id = auth.uid();
  insert into notifications (user_id, kind, actor_id, ref, data)
  values (p_user, p_kind, auth.uid(), p_ref,
          coalesce(p_data, '{}'::jsonb) || jsonb_build_object('actor_name', coalesce(v_name, ''), 'actor_username', coalesce(v_user, '')));
end $$;

/* ---------- Amigos ---------- */
-- Prévia de quem é dono de um código de link
create or replace function public.friend_lookup(p_target text)
returns table (user_id uuid, name text, username text)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.username from profiles p
  where (p.username = lower(ltrim(trim(p_target), '@')) or p.friend_code = upper(trim(p_target)))
    and p.id <> auth.uid()
    and not is_blocked_between(p.id, auth.uid())
  limit 1;
$$;

-- Pedido por @usuário ou código do link. Retorna: sent | accepted | already | pending
create or replace function public.friend_request(p_target text)
returns text language plpgsql security definer set search_path = public as $$
declare v_me uuid := auth.uid(); v_to uuid; v_row friendships;
begin
  if v_me is null then raise exception 'not_authenticated'; end if;
  select user_id into v_to from friend_lookup(p_target);
  if v_to is null then raise exception 'user_not_found'; end if;
  select * into v_row from friendships
    where least(requester, addressee) = least(v_me, v_to) and greatest(requester, addressee) = greatest(v_me, v_to);
  if found then
    if v_row.status = 'accepted' then return 'already'; end if;
    if v_row.addressee = v_me then
      update friendships set status = 'accepted', responded_at = now() where id = v_row.id;
      perform notify_user(v_to, 'friend_accepted', v_row.id, '{}');
      return 'accepted';
    end if;
    return 'pending';
  end if;
  insert into friendships (requester, addressee) values (v_me, v_to) returning * into v_row;
  perform notify_user(v_to, 'friend_request', v_row.id, '{}');
  return 'sent';
end $$;

create or replace function public.friend_respond(p_id uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_row friendships;
begin
  select * into v_row from friendships where id = p_id and addressee = auth.uid() and status = 'pending';
  if not found then raise exception 'not_found'; end if;
  if p_accept then
    update friendships set status = 'accepted', responded_at = now() where id = p_id;
    perform notify_user(v_row.requester, 'friend_accepted', p_id, '{}');
  else
    delete from friendships where id = p_id;
  end if;
  delete from notifications where user_id = auth.uid() and kind = 'friend_request' and ref = p_id;
end $$;

-- Desfaz amizade ou cancela pedido (qualquer um dos dois lados)
create or replace function public.friend_remove(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from friendships
    where least(requester, addressee) = least(auth.uid(), p_user) and greatest(requester, addressee) = greatest(auth.uid(), p_user);
end $$;

create or replace function public.friend_block(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user = auth.uid() then return; end if;
  perform friend_remove(p_user);
  insert into user_blocks (user_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
  delete from notifications where user_id = auth.uid() and actor_id = p_user;
end $$;

create or replace function public.friend_unblock(p_user uuid)
returns void language sql security definer set search_path = public as $$
  delete from user_blocks where user_id = auth.uid() and blocked_id = p_user;
$$;

-- Lista: amigos, pedidos recebidos, enviados e bloqueados
create or replace function public.friends_list()
returns table (friendship_id uuid, user_id uuid, name text, username text, gym text, status text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select f.id, p.id, p.name, p.username, p.gym,
         case when f.status = 'accepted' then 'friend' when f.addressee = auth.uid() then 'incoming' else 'outgoing' end,
         coalesce(f.responded_at, f.created_at)
  from friendships f
  join profiles p on p.id = case when f.requester = auth.uid() then f.addressee else f.requester end
  where auth.uid() in (f.requester, f.addressee)
  union all
  select null, p.id, p.name, p.username, null, 'blocked', b.created_at
  from user_blocks b join profiles p on p.id = b.blocked_id
  where b.user_id = auth.uid();
$$;

-- Marcar notificações como lidas (todas quando p_ids é nulo)
create or replace function public.notif_read(p_ids uuid[])
returns void language sql security definer set search_path = public as $$
  update notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
$$;

revoke all on function public.are_friends(uuid, uuid) from public, anon;
revoke all on function public.is_blocked_between(uuid, uuid) from public, anon;
revoke all on function public.notify_user(uuid, text, uuid, jsonb) from public, anon, authenticated;
revoke all on function public.friend_lookup(text) from public, anon;
revoke all on function public.friend_request(text) from public, anon;
revoke all on function public.friend_respond(uuid, boolean) from public, anon;
revoke all on function public.friend_remove(uuid) from public, anon;
revoke all on function public.friend_block(uuid) from public, anon;
revoke all on function public.friend_unblock(uuid) from public, anon;
revoke all on function public.friends_list() from public, anon;
revoke all on function public.notif_read(uuid[]) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function public.friend_lookup(text) to authenticated;
grant execute on function public.friend_request(text) to authenticated;
grant execute on function public.friend_respond(uuid, boolean) to authenticated;
grant execute on function public.friend_remove(uuid) to authenticated;
grant execute on function public.friend_block(uuid) to authenticated;
grant execute on function public.friend_unblock(uuid) to authenticated;
grant execute on function public.friends_list() to authenticated;
grant execute on function public.notif_read(uuid[]) to authenticated;
