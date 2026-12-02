-- Apex — etapa 15: nome e sobrenome, foto de perfil e avatar. Pode ser executado de novo sem erro.

alter table public.profiles add column if not exists first_name text;
alter table public.profiles add column if not exists last_name text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists avatar_seed smallint;

alter table public.profiles drop constraint if exists profiles_first_name_len;
alter table public.profiles add constraint profiles_first_name_len check (first_name is null or char_length(first_name) between 1 and 40);
alter table public.profiles drop constraint if exists profiles_last_name_len;
alter table public.profiles add constraint profiles_last_name_len check (last_name is null or char_length(last_name) between 1 and 60);
alter table public.profiles drop constraint if exists profiles_avatar_seed_range;
alter table public.profiles add constraint profiles_avatar_seed_range check (avatar_seed is null or avatar_seed between 0 and 5);
-- A foto só pode vir da pasta da própria pessoa no armazenamento do Apex
alter table public.profiles drop constraint if exists profiles_avatar_url_own;
alter table public.profiles add constraint profiles_avatar_url_own check (
  avatar_url is null or avatar_url like 'https://kzaewandnavneczgqvvy.supabase.co/storage/v1/object/public/avatars/' || id::text || '/%');

-- name continua existindo (usado em todo o app) e passa a ser "Nome Sobrenome"
create or replace function public.profiles_sync_name()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.first_name := nullif(trim(new.first_name), '');
  new.last_name := nullif(trim(new.last_name), '');
  if new.first_name is null and new.name is not null then
    new.first_name := nullif(split_part(trim(new.name), ' ', 1), '');
    new.last_name := nullif(trim(substr(trim(new.name), char_length(split_part(trim(new.name), ' ', 1)) + 1)), '');
  end if;
  if new.first_name is not null then
    new.name := trim(new.first_name || ' ' || coalesce(new.last_name, ''));
  end if;
  return new;
end $$;
drop trigger if exists profiles_sync_name on public.profiles;
create trigger profiles_sync_name before insert or update on public.profiles
  for each row execute function public.profiles_sync_name();

-- Contas atuais: separa o nome que já existe
update public.profiles set first_name = null where first_name is null and name is not null;

-- Cadastro novo: guarda nome e sobrenome enviados pelo app
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, first_name, last_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'name', ''),
          nullif(new.raw_user_meta_data ->> 'first_name', ''), nullif(new.raw_user_meta_data ->> 'last_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Fotos: pasta pública "avatars"; cada pessoa só mexe na própria pasta (avatars/<id>/...)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 524288, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 524288, allowed_mime_types = array['image/jpeg', 'image/webp', 'image/png'];

drop policy if exists "avatars_own_insert" on storage.objects;
create policy "avatars_own_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_own_update" on storage.objects;
create policy "avatars_own_update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_own_delete" on storage.objects;
create policy "avatars_own_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "avatars_own_read" on storage.objects;
create policy "avatars_own_read" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Avatar de várias pessoas de uma vez (só foto, gênero e avatar escolhido; nada de dados pessoais)
create or replace function public.people_cards(p_ids uuid[])
returns table (id uuid, avatar_url text, sex text, avatar_seed smallint)
language sql stable security definer set search_path = public as $$
  select p.id, p.avatar_url, p.sex, p.avatar_seed from profiles p
  where p.id = any (p_ids[1:200]) and not is_blocked_between(p.id, auth.uid());
$$;
revoke all on function public.people_cards(uuid[]) from public, anon;
grant execute on function public.people_cards(uuid[]) to authenticated;

-- Aviso para quem está sem sobrenome (uma vez; some quando a pessoa completa o perfil)
insert into public.notifications (user_id, kind, data)
select p.id, 'profile_incomplete', jsonb_build_object('href', '#perfil', 'missing', 'last_name')
from public.profiles p
where p.last_name is null
  and not exists (select 1 from public.notifications n where n.user_id = p.id and n.kind = 'profile_incomplete' and n.read_at is null);

create or replace function public.profiles_clear_incomplete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.first_name is not null and new.last_name is not null then
    delete from notifications where user_id = new.id and kind = 'profile_incomplete';
  end if;
  return new;
end $$;
revoke all on function public.profiles_clear_incomplete() from public, anon, authenticated;
drop trigger if exists profiles_clear_incomplete on public.profiles;
create trigger profiles_clear_incomplete after update of first_name, last_name on public.profiles
  for each row execute function public.profiles_clear_incomplete();
