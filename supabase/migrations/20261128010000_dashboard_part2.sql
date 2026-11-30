/*
  Partie 2 : tableau de bord artiste

  - profiles : avatar_url, link_views, link_clicks
  - transactions : paiements reçus par l'artiste (alimentée par la Partie 3 / Pawapay)
  - change_slug() : renommer son lien en toute sécurité (unicité + mots réservés)
  - track_link_view() / track_link_click() : compteurs, appelés par la page publique du lien
  - Storage : bucket public "avatars" (chaque artiste écrit dans son propre dossier)
  - Droits : l'artiste ne peut modifier directement que avatar_url
*/

-- 1. Profil -----------------------------------------------------------------

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists link_views integer not null default 0,
  add column if not exists link_clicks integer not null default 0;

-- L'artiste ne modifie directement que sa photo. Le reste passe par des fonctions.
revoke update on public.profiles from authenticated;
grant update (avatar_url) on public.profiles to authenticated;

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. Transactions -----------------------------------------------------------

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.profiles (id) on delete cascade,
  client_name text not null,
  client_phone text,
  client_country text, -- code ISO, ex : BI
  amount numeric(14, 2) not null check (amount >= 0),
  currency text not null default 'USD',
  status text not null default 'pending' check (status in ('paid', 'pending')),
  provider_reference text, -- référence du fournisseur de paiement (Partie 3)
  created_at timestamptz not null default now()
);

create index if not exists transactions_artist_created_idx
  on public.transactions (artist_id, created_at desc);

alter table public.transactions enable row level security;

drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own"
  on public.transactions for select
  to authenticated
  using (auth.uid() = artist_id);

-- Les lignes sont créées par le serveur (clé service_role) : aucun droit d'écriture côté app.

do $$
begin
  alter publication supabase_realtime add table public.transactions;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- 3. Renommer son lien ------------------------------------------------------

create or replace function public.change_slug(new_slug text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  cleaned text := lower(trim(coalesce(new_slug, '')));
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  if char_length(cleaned) < 3
     or char_length(cleaned) > 30
     or cleaned !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'invalid_slug';
  end if;

  if cleaned = any (array[
    'admin', 'api', 'app', 'auth', 'dashboard', 'login', 'logout', 'signup',
    'register', 'lipa', 'support', 'help', 'aide', 'boutique', 'pay',
    'payment', 'paiement', 'settings', 'compte', 'account', 'www', 'mail'
  ]) then
    raise exception 'reserved_slug';
  end if;

  if exists (select 1 from public.profiles where slug = cleaned and id <> uid) then
    raise exception 'slug_taken';
  end if;

  update public.profiles set slug = cleaned where id = uid;
  return cleaned;
exception
  when unique_violation then
    raise exception 'slug_taken';
end;
$$;

revoke all on function public.change_slug(text) from public, anon;
grant execute on function public.change_slug(text) to authenticated;

-- 4. Compteurs du lien (appelés par la page publique, Partie 3) -------------

create or replace function public.track_link_view(p_slug text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles set link_views = link_views + 1 where slug = p_slug;
$$;

create or replace function public.track_link_click(p_slug text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles set link_clicks = link_clicks + 1 where slug = p_slug;
$$;

grant execute on function public.track_link_view(text) to anon, authenticated;
grant execute on function public.track_link_click(text) to anon, authenticated;

-- 5. Photos de profil -------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
