-- Partie 4 - accès public minimal, suivi des paiements et devises prises en charge.
-- Ne rend PAS la table profiles publiquement lisible : les visiteurs passent par une RPC limitée.

create or replace function public.public_artist_by_slug(p_slug text)
returns table(id uuid, full_name text, username text, slug text, avatar_url text, bio text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.full_name, p.username, p.slug, p.avatar_url, p.bio
  from public.profiles p
  where p.slug = p_slug
  limit 1;
$$;
revoke all on function public.public_artist_by_slug(text) from public;
grant execute on function public.public_artist_by_slug(text) to anon, authenticated;

-- Retourne uniquement l'état d'une transaction connue, sans exposer les données du fan.
create or replace function public.public_payment_status(p_reference text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select t.status from public.transactions t
  where t.provider_reference = p_reference
  limit 1;
$$;
revoke all on function public.public_payment_status(text) from public;
grant execute on function public.public_payment_status(text) to anon, authenticated;

-- Toutes les devises proposées dans le formulaire client sont aussi gérées dans le wallet.
alter table public.wallet drop constraint if exists wallet_devise_check;
alter table public.wallet add constraint wallet_devise_check
  check (devise in ('BIF','CDF','RWF','USD','XAF','KES','UGX','TZS'));
alter table public.demandes_de_retraits drop constraint if exists demandes_de_retraits_devise_check;
alter table public.demandes_de_retraits add constraint demandes_de_retraits_devise_check
  check (devise in ('BIF','CDF','RWF','USD','XAF','KES','UGX','TZS'));

create or replace function public.demander_retrait(
  p_nom text, p_numero text, p_montant numeric, p_devise text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_solde numeric;
  v_minimum numeric := 0;
  v_id uuid;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_montant is null or p_montant <= 0 then raise exception 'invalid_amount'; end if;
  if coalesce(trim(p_nom), '') = '' or coalesce(trim(p_numero), '') = '' then raise exception 'missing_fields'; end if;
  if p_devise not in ('BIF','CDF','RWF','USD','XAF','KES','UGX','TZS') then raise exception 'invalid_currency'; end if;
  select coalesce(s.minimum_withdrawal,0) into v_minimum from public.artist_settings s where s.artiste_id=uid;
  if p_montant < coalesce(v_minimum,0) then raise exception 'below_minimum_withdrawal'; end if;
  select solde into v_solde from public.wallet where artiste_id=uid and devise=p_devise for update;
  if v_solde is null or v_solde < p_montant then raise exception 'insufficient_balance'; end if;
  update public.wallet set solde=solde-p_montant,updated_at=now() where artiste_id=uid and devise=p_devise;
  insert into public.demandes_de_retraits(artiste_id,nom,numero_retrait,montant,devise)
  values(uid,trim(p_nom),trim(p_numero),p_montant,p_devise) returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.demander_retrait(text,text,numeric,text) from public, anon;
grant execute on function public.demander_retrait(text,text,numeric,text) to authenticated;

-- Le callback peut arriver très vite : la ligne pending doit exister AVANT l'appel Pawapay.
-- Le crédit de wallet reste réalisé uniquement par crediter_depot après vérification du callback.

-- À l'approbation d'une vérification, le numéro de retrait est mis à jour
-- dans les paramètres de l'artiste. Un refus ne modifie jamais le numéro actuel.
create or replace function public.admin_traiter_verification(p_id uuid,p_statut text)
returns void language plpgsql security definer set search_path=public as $$
declare v_artiste uuid; v_numero text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_statut not in ('approuve','refuse') then raise exception 'invalid_status'; end if;
  select artiste_id,nouveau_numero into v_artiste,v_numero
    from public.verifications_identite where id=p_id and statut='en_attente' for update;
  if not found then raise exception 'request_not_found'; end if;
  update public.verifications_identite
    set statut=p_statut,traite_par=auth.uid(),traite_le=now()
    where id=p_id and statut='en_attente';
  if p_statut='approuve' and nullif(trim(v_numero),'') is not null then
    insert into public.artist_settings(artiste_id,payout_number,withdrawal_method)
      values(v_artiste,trim(v_numero),'Mobile Money')
      on conflict(artiste_id) do update set payout_number=excluded.payout_number,
        withdrawal_method='Mobile Money',updated_at=now();
  end if;
end; $$;
revoke all on function public.admin_traiter_verification(uuid,text) from public,anon;
grant execute on function public.admin_traiter_verification(uuid,text) to authenticated;
