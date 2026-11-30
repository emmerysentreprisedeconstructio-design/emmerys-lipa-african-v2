/*
  Partie 1 : profils clients LIPA

  - Table profiles (1 ligne par compte)
  - slug unique = fin du lien de paiement (ex : emmerys-business)
  - Trigger : crée le profil automatiquement à l'inscription
  - RLS : chaque utilisateur ne voit que son propre profil
*/

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  username text not null,
  email text not null,
  birth_date date,
  gender text check (gender in ('homme', 'femme', 'autre')),
  country_code text,
  phone text,
  slug text not null unique,
  welcome_email_sent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

-- Transforme "Emmerys Business" en "emmerys-business" (accents retirés).
create or replace function public.make_slug(base text)
returns text
language sql
immutable
as $$
  select trim(both '-' from regexp_replace(
    translate(
      lower(coalesce(base, '')),
      'àáâãäåçèéêëìíîïñòóôõöùúûüýÿ',
      'aaaaaaceeeeiiiinooooouuuuyy'
    ),
    '[^a-z0-9]+', '-', 'g'
  ));
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_slug text;
  candidate text;
  counter int := 0;
begin
  base_slug := public.make_slug(
    coalesce(
      new.raw_user_meta_data ->> 'username',
      new.raw_user_meta_data ->> 'full_name',
      split_part(new.email, '@', 1)
    )
  );
  if base_slug is null or base_slug = '' then
    base_slug := 'client';
  end if;

  candidate := base_slug;
  while exists (select 1 from public.profiles where slug = candidate) loop
    counter := counter + 1;
    candidate := base_slug || '-' || counter;
  end loop;

  insert into public.profiles (
    id, full_name, username, email, birth_date, gender, country_code, phone, slug
  )
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1)),
    new.email,
    nullif(new.raw_user_meta_data ->> 'birth_date', '')::date,
    nullif(new.raw_user_meta_data ->> 'gender', ''),
    nullif(new.raw_user_meta_data ->> 'country_code', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    candidate
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
