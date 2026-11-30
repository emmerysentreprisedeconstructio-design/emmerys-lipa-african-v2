# Partie 3 - Système d'argent : installation

Ce dossier contient les Parties 1 + 2 + 3 déjà intégrées.

1. Copie le contenu dans ton projet (remplace les fichiers existants).
2. Supabase > SQL Editor : exécute la migration
   supabase/migrations/20261129000000_wallet_retraits_part3.sql
   (après celles de la Partie 1 et de la Partie 2).
3. Donne-toi le rôle admin (UNE fois, avec ton email de connexion) :

   insert into public.admins (user_id)
   select id from auth.users where email = 'TON_EMAIL@exemple.com';

4. Va sur ton-site/admin : connecte-toi avec ton compte, tu vois les demandes.
   Les autres utilisateurs voient "Page introuvable".
5. Fonction Pawapay (crédite le solde quand un fan paie) :
   supabase secrets set PAWAPAY_API_TOKEN=... PAWAPAY_BASE_URL=https://api.sandbox.pawapay.io
   supabase functions deploy pawapay-callback --no-verify-jwt
   puis donne l'adresse de cette fonction à Pawapay comme URL de callback des dépôts.

## Tester sans Pawapay (donne-toi un solde de test)

Dans le SQL Editor (remplace ID_ARTISTE par ton id dans la table profiles) :

   insert into public.wallet (artiste_id, devise, solde) values
     ('ID_ARTISTE', 'USD', 50), ('ID_ARTISTE', 'CDF', 100000)
   on conflict (artiste_id, devise) do update set solde = excluded.solde;

Puis dans le tableau de bord : "Mon solde" > Retirer. La demande apparaît dans /admin ;
clique "Marqué comme payé" et le statut passe à PAYÉ (vert) chez l'artiste.

## Ce qui reste pour recevoir de l'argent réel (Partie 4 : Page Client)

La page publique du lien doit, quand un fan paie : 1) créer une ligne dans `transactions`
(status 'pending', provider_reference = le depositId envoyé à Pawapay), 2) lancer le dépôt
Pawapay. Ensuite pawapay-callback fait le reste.
