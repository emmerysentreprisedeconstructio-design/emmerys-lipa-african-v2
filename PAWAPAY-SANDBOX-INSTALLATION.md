# PawaPay Sandbox — installation sécurisée

Le projet contient déjà le flux serveur d'encaissement PawaPay :

- `supabase/functions/pawapay-collection` crée une transaction en attente et appelle l'API PawaPay Sandbox ;
- `supabase/functions/pawapay-callback` reçoit le callback, vérifie le statut auprès de PawaPay puis demande le crédit idempotent du portefeuille ;
- la page publique appelle la fonction Edge `pawapay-collection`.

## Important : aucun secret dans le ZIP

Le jeton transmis dans une conversation ne doit pas être réutilisé : il est considéré comme exposé. Révoque-le dans ton espace PawaPay et crée un nouveau jeton Sandbox. Le nouveau jeton est à enregistrer uniquement dans les secrets de ton projet Supabase. Il ne doit jamais être mis dans React, `.env`, Git ou une archive ZIP.

## Prérequis

1. Créer un projet Supabase et récupérer son `Project ref`.
2. Installer Supabase CLI et se connecter avec `supabase login`.
3. Créer/régénérer un jeton PawaPay Sandbox dans le tableau de bord PawaPay.
4. Depuis le dossier `lipa-part3`, lancer :

```bash
./CONFIGURER-PAWAPAY-SANDBOX.sh
```

Le script demande le `Project ref` et le jeton (saisie masquée), lie le projet, enregistre les secrets `PAWAPAY_API_TOKEN` et `PAWAPAY_BASE_URL`, puis déploie les deux Edge Functions. Le jeton n'est pas écrit dans un fichier.

## Après le déploiement

- Exécuter toutes les migrations SQL du `README-PARTIE-4.md` dans l'ordre.
- Configurer `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` dans l'environnement du frontend.
- Vérifier dans le compte PawaPay que les pays, opérateurs/correspondents et devises utilisés par le formulaire sont activés pour le Sandbox.
- Tester chaque combinaison pays/opérateur/devise avec un numéro de test PawaPay.
- Vérifier que l'URL callback est bien celle du projet :
  `https://<PROJECT_REF>.supabase.co/functions/v1/pawapay-callback`

## Limite de validation

Cette archive fournit le code d'intégration et le script de déploiement. Elle ne peut pas créer ni connecter ton projet Supabase à ta place et aucun paiement réel ou Sandbox n'a été exécuté depuis cet environnement. Avant une mise en service, compare les champs du payload et les endpoints `/v2/deposits` avec la version d'API activée sur ton compte PawaPay et fais valider les corridors par PawaPay. Ne passe pas en production avant ces tests.
