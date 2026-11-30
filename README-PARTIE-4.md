# EMMERYS LIPA AFRICAN — Partie 4 (page client + paramètres)

Cette archive contient les sources React/Vite, les fonctions Supabase et les migrations SQL des parties 1 à 4 fournies dans le projet source.

## 1. Installation de l'application

Prérequis : Node.js 20+ et un projet Supabase.

```bash
npm install
cp .env.example .env
# Renseigner les variables Supabase dans .env
npm run dev
```

Pour vérifier/générer la version de production :

```bash
npm run build
```

Configurer l'hébergement pour rediriger les routes inconnues vers `index.html` (SPA), afin que `/p/nom-artiste`, `/parametres`, `/support` et `/admin` fonctionnent après actualisation.

## 2. Migrations Supabase — ordre obligatoire

Dans Supabase > SQL Editor, exécuter une seule fois et dans cet ordre :

1. `supabase/migrations/20261128000000_create_profiles.sql`
2. `supabase/migrations/20261128010000_dashboard_part2.sql`
3. `supabase/migrations/20261129000000_wallet_retraits_part3.sql`
4. `supabase/migrations/20261130000000_client_settings_identity.sql`
5. `supabase/migrations/20261130010000_part4_public_payment_and_currencies.sql`

La table `verifications_identite` est créée par la migration 4. Les documents d'identité sont stockés dans le bucket privé `identity-documents`. L'administrateur reçoit des URL signées temporaires pour les consulter.

## 3. PawaPay — intégration Sandbox incluse

Le projet inclut les fonctions serveur `pawapay-collection` et `pawapay-callback`, ainsi que l'appel depuis la page publique. L'URL par défaut est `https://api.sandbox.pawapay.io`. Le jeton est lu exclusivement depuis le secret serveur `PAWAPAY_API_TOKEN` ; il ne doit jamais être placé dans le frontend ou dans un fichier `.env`.

**Le code est intégré, mais la connexion n'est pas encore active** tant qu'un projet Supabase n'est pas créé, que les migrations ne sont pas exécutées, que les secrets ne sont pas enregistrés et que les fonctions ne sont pas déployées. Tout jeton partagé dans une conversation doit être considéré comme exposé : révoque-le et génère-en un nouveau.

Pour automatiser la configuration, depuis ce dossier :

```bash
# Après avoir installé Supabase CLI et exécuté : supabase login
./CONFIGURER-PAWAPAY-SANDBOX.sh
```

Le script demande le Project ref Supabase et le nouveau jeton PawaPay avec saisie masquée, enregistre `PAWAPAY_API_TOKEN` et `PAWAPAY_BASE_URL` comme secrets Supabase, puis déploie les deux Edge Functions. Le jeton n'est pas sauvegardé dans le projet. Voir `PAWAPAY-SANDBOX-INSTALLATION.md` pour les étapes détaillées et les tests obligatoires.

**Avant toute mise en service :** vérifier les codes `correspondent`, pays, devises et formats MSISDN selon les corridors activés sur le compte PawaPay. Tester chaque combinaison en Sandbox. Confirmer également dans la documentation correspondant à ton compte que les endpoints `/v2/deposits` et `/v2/deposits/{depositId}` et le payload employés par les fonctions correspondent bien à la version d'API activée. Aucun paiement n'a été exécuté depuis la préparation de cette archive.

## 4. Compte administrateur

Après avoir créé votre compte utilisateur, exécuter dans SQL Editor en remplaçant l'adresse :

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'VOTRE_EMAIL';
```

Seuls les comptes présents dans `public.admins` peuvent consulter `/admin` et traiter les vérifications. L'approbation d'une demande de changement de numéro met à jour le numéro Mobile Money enregistré ; un refus laisse le numéro existant inchangé.

## 5. Configuration publique

Dans `.env`, renseigner :

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_PUBLIC_BASE_URL` : URL HTTPS publique de votre site (sans slash final)

Le domaine `emmerys.lipa.african` doit être acheté/configuré chez votre fournisseur DNS/hébergement. L'application ne peut pas réserver le domaine à votre place.

## 6. Fonctionnalités incluses en Partie 4

- `/p/:slug` : profil public de l'artiste, formulaire fan, pays/indicatifs, opérateurs, devise, demande Pawapay et suivi du statut.
- `/parametres` : profil public, lien, paramètres de retrait, devise, notifications et sécurité.
- Changement de numéro bloqué derrière une vérification CNI recto/verso + selfie avec CNI.
- `/support` : contact WhatsApp +257 66 77 35 74.
- `/admin` : section de revue des demandes de vérification d'identité en plus des retraits.

Les SMS et emails de notification sont des préférences enregistrées dans `artist_settings`. L'envoi effectif de SMS/emails nécessite de connecter un fournisseur et de déployer un workflow de notification ; il n'est pas activé par ces cases seules.
