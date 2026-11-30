-- Partie 4 : profil public, paramètres artiste et vérification d'identité.
alter table public.profiles add column if not exists bio text;
grant update (full_name, bio, avatar_url) on public.profiles to authenticated;

create table if not exists public.artist_settings (
  artiste_id uuid primary key references public.profiles(id) on delete cascade,
  withdrawal_method text not null default 'Mobile Money' check (withdrawal_method in ('Mobile Money','Banque')),
  payout_number text,
  bank_name text,
  bank_account text,
  primary_currency text not null default 'BIF',
  minimum_withdrawal numeric(14,2) not null default 0 check(minimum_withdrawal>=0),
  notify_sms boolean not null default true,
  notify_email boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.artist_settings enable row level security;
drop policy if exists artist_settings_select_own on public.artist_settings;
create policy artist_settings_select_own on public.artist_settings for select to authenticated using(artiste_id=auth.uid());
drop policy if exists artist_settings_insert_own on public.artist_settings;
create policy artist_settings_insert_own on public.artist_settings for insert to authenticated with check(artiste_id=auth.uid());
drop policy if exists artist_settings_update_own on public.artist_settings;
create policy artist_settings_update_own on public.artist_settings for update to authenticated using(artiste_id=auth.uid()) with check(artiste_id=auth.uid());

grant select,insert,update on public.artist_settings to authenticated;

create table if not exists public.verifications_identite (
  id uuid primary key default gen_random_uuid(),
  artiste_id uuid not null references public.profiles(id) on delete cascade,
  cni_recto_url text not null,
  cni_verso_url text not null,
  selfie_url text not null,
  nouveau_numero text,
  statut text not null default 'en_attente' check(statut in ('en_attente','approuve','refuse')),
  date timestamptz not null default now(),
  traite_par uuid references auth.users(id),
  traite_le timestamptz,
  commentaire_admin text
);
create index if not exists verifications_identite_date_idx on public.verifications_identite(date desc);
alter table public.verifications_identite enable row level security;
drop policy if exists verifications_select_own_or_admin on public.verifications_identite;
create policy verifications_select_own_or_admin on public.verifications_identite for select to authenticated using(artiste_id=auth.uid() or public.is_admin());
drop policy if exists verifications_insert_own on public.verifications_identite;
create policy verifications_insert_own on public.verifications_identite for insert to authenticated with check(artiste_id=auth.uid() and statut='en_attente');
grant select,insert on public.verifications_identite to authenticated;

insert into storage.buckets(id,name,public) values('identity-documents','identity-documents',false) on conflict(id) do nothing;
drop policy if exists identity_docs_insert_own on storage.objects;
create policy identity_docs_insert_own on storage.objects for insert to authenticated with check(bucket_id='identity-documents' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists identity_docs_select_own_or_admin on storage.objects;
create policy identity_docs_select_own_or_admin on storage.objects for select to authenticated using(bucket_id='identity-documents' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));

create or replace function public.admin_traiter_verification(p_id uuid,p_statut text)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not public.is_admin() then raise exception 'forbidden'; end if;
 if p_statut not in ('approuve','refuse') then raise exception 'invalid_status'; end if;
 update public.verifications_identite set statut=p_statut,traite_par=auth.uid(),traite_le=now() where id=p_id and statut='en_attente';
 if not found then raise exception 'request_not_found'; end if;
end; $$;
revoke all on function public.admin_traiter_verification(uuid,text) from public,anon;
grant execute on function public.admin_traiter_verification(uuid,text) to authenticated;
do $$ begin alter publication supabase_realtime add table public.verifications_identite; exception when duplicate_object then null; when undefined_object then null; end $$;
