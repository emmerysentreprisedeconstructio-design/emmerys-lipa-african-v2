/*
  Partie 3 : système d'argent (portefeuille virtuel + demandes de retrait)

  Principe : l'argent des fans arrive dans ton Pawapay "LIPA Collections".
  Ici on gère seulement :
  - wallet : le solde virtuel de chaque artiste (une ligne par devise)
  - demandes_de_retraits : les demandes que tu paies à la main
  - admins : toi seul (accès au panel /admin)

  Sécurité : l'artiste ne peut JAMAIS modifier un solde directement.
  Tout passe par des fonctions SQL contrôlées.

  Exécute cette migration APRÈS celles de la Partie 1 et de la Partie 2.
*/

-- 1. Admin (toi seul) -------------------------------------------------------

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.admins enable row level security;

drop policy if exists "admins_select_own" on public.admins;
create policy "admins_select_own"
  on public.admins for select
  to authenticated
  using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

grant execute on function public.is_admin() to authenticated;

-- 2. Wallet : un solde par artiste ET par devise -----------------------------

create table if not exists public.wallet (
  artiste_id uuid not null references public.profiles (id) on delete cascade,
  devise text not null check (devise in ('USD', 'CDF', 'BIF')),
  solde numeric(14, 2) not null default 0 check (solde >= 0),
  updated_at timestamptz not null default now(),
  primary key (artiste_id, devise)
);

alter table public.wallet enable row level security;

drop policy if exists "wallet_select_own_or_admin" on public.wallet;
create policy "wallet_select_own_or_admin"
  on public.wallet for select
  to authenticated
  using (artiste_id = auth.uid() or public.is_admin());

-- Aucune policy insert/update/delete : seul le serveur peut modifier un solde.

-- 3. Demandes de retrait -----------------------------------------------------

create table if not exists public.demandes_de_retraits (
  id uuid primary key default gen_random_uuid(),
  artiste_id uuid not null references public.profiles (id) on delete cascade,
  nom text not null,
  numero_retrait text not null, -- numéro Mobile Money de réception
  montant numeric(14, 2) not null check (montant > 0),
  devise text not null check (devise in ('USD', 'CDF', 'BIF')),
  statut text not null default 'en_attente'
    check (statut in ('en_attente', 'paye', 'refuse')),
  date timestamptz not null default now(),
  date_traitement timestamptz
);

create index if not exists demandes_artiste_date_idx
  on public.demandes_de_retraits (artiste_id, date desc);
create index if not exists demandes_statut_date_idx
  on public.demandes_de_retraits (statut, date desc);

alter table public.demandes_de_retraits enable row level security;

drop policy if exists "demandes_select_own_or_admin" on public.demandes_de_retraits;
create policy "demandes_select_own_or_admin"
  on public.demandes_de_retraits for select
  to authenticated
  using (artiste_id = auth.uid() or public.is_admin());

-- Pas d'insert/update direct : voir demander_retrait / admin_marquer_paye / admin_refuser.

-- 4. Branchement sur la table transactions (Partie 2) ------------------------

-- Nouveau statut "failed" (paiement de fan échoué).
alter table public.transactions drop constraint if exists transactions_status_check;
alter table public.transactions
  add constraint transactions_status_check
  check (status in ('paid', 'pending', 'failed'));

-- Une référence Pawapay (depositId) ne peut exister qu'une seule fois.
create unique index if not exists transactions_provider_reference_uidx
  on public.transactions (provider_reference)
  where provider_reference is not null;

-- 5. Artiste : créer une demande de retrait ----------------------------------
-- Le montant est déduit tout de suite (réservé) : impossible de demander
-- deux fois le même argent. Si tu refuses, il est remis dans le solde.

create or replace function public.demander_retrait(
  p_nom text,
  p_numero text,
  p_montant numeric,
  p_devise text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_solde numeric;
  v_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_montant is null or p_montant <= 0 then
    raise exception 'invalid_amount';
  end if;
  if coalesce(trim(p_nom), '') = '' or coalesce(trim(p_numero), '') = '' then
    raise exception 'missing_fields';
  end if;
  if p_devise not in ('USD', 'CDF', 'BIF') then
    raise exception 'invalid_currency';
  end if;

  select solde into v_solde
  from public.wallet
  where artiste_id = uid and devise = p_devise
  for update;

  if v_solde is null or v_solde < p_montant then
    raise exception 'insufficient_balance';
  end if;

  update public.wallet
  set solde = solde - p_montant, updated_at = now()
  where artiste_id = uid and devise = p_devise;

  insert into public.demandes_de_retraits (artiste_id, nom, numero_retrait, montant, devise)
  values (uid, trim(p_nom), trim(p_numero), p_montant, p_devise)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.demander_retrait(text, text, numeric, text) from public, anon;
grant execute on function public.demander_retrait(text, text, numeric, text) to authenticated;

-- 6. Admin : marquer comme payé ---------------------------------------------

create or replace function public.admin_marquer_paye(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  update public.demandes_de_retraits
  set statut = 'paye', date_traitement = now()
  where id = p_id and statut = 'en_attente';

  if not found then
    raise exception 'request_not_found';
  end if;
end;
$$;

revoke all on function public.admin_marquer_paye(uuid) from public, anon;
grant execute on function public.admin_marquer_paye(uuid) to authenticated;

-- 7. Admin : refuser (rembourse le solde virtuel) ---------------------------

create or replace function public.admin_refuser(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.demandes_de_retraits%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;

  select * into r
  from public.demandes_de_retraits
  where id = p_id and statut = 'en_attente'
  for update;

  if not found then
    raise exception 'request_not_found';
  end if;

  update public.demandes_de_retraits
  set statut = 'refuse', date_traitement = now()
  where id = p_id;

  insert into public.wallet (artiste_id, devise, solde)
  values (r.artiste_id, r.devise, r.montant)
  on conflict (artiste_id, devise)
  do update set solde = public.wallet.solde + excluded.solde, updated_at = now();
end;
$$;

revoke all on function public.admin_refuser(uuid) from public, anon;
grant execute on function public.admin_refuser(uuid) to authenticated;

-- 8. Serveur seulement : créditer le wallet après un paiement Pawapay -------
-- Appelée par l'Edge Function (clé service_role), jamais par l'application.
-- Sûre contre les doublons : une transaction déjà "paid" n'est jamais recréditée.

create or replace function public.crediter_depot(p_reference text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.transactions%rowtype;
begin
  select * into t
  from public.transactions
  where provider_reference = p_reference and status = 'pending'
  for update;

  if not found then
    return; -- inconnue ou déjà traitée
  end if;

  if t.currency not in ('USD', 'CDF', 'BIF') then
    raise exception 'invalid_currency';
  end if;

  update public.transactions set status = 'paid' where id = t.id;

  insert into public.wallet (artiste_id, devise, solde)
  values (t.artist_id, t.currency, t.amount)
  on conflict (artiste_id, devise)
  do update set solde = public.wallet.solde + excluded.solde, updated_at = now();
end;
$$;

revoke all on function public.crediter_depot(text) from public, anon, authenticated;
grant execute on function public.crediter_depot(text) to service_role;

-- 9. Temps réel : le solde et les statuts se mettent à jour sans recharger ---

do $$
begin
  alter publication supabase_realtime add table public.wallet;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.demandes_de_retraits;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- 10. TE DONNER LE RÔLE ADMIN -----------------------------------------------
-- À lancer UNE seule fois dans le SQL Editor, avec TON email de connexion :
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'TON_EMAIL@exemple.com';
