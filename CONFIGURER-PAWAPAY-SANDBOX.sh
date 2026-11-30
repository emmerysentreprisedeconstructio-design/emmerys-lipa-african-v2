#!/usr/bin/env bash
set -Eeuo pipefail

# Configure PawaPay Sandbox as Supabase Edge Function secrets, then deploy.
# The API token is read silently and is never written to a file or ZIP.

command -v supabase >/dev/null 2>&1 || {
  echo "Erreur : installe d'abord Supabase CLI (https://supabase.com/docs/guides/cli)." >&2
  exit 1
}

read -r -p "Project ref Supabase : " SUPABASE_PROJECT_REF
if [[ -z "${SUPABASE_PROJECT_REF}" ]]; then
  echo "Project ref obligatoire." >&2
  exit 1
fi

read -r -s -p "Nouveau jeton API PawaPay Sandbox (saisie masquée) : " PAWAPAY_API_TOKEN
echo
if [[ -z "${PAWAPAY_API_TOKEN}" ]]; then
  echo "Jeton obligatoire." >&2
  exit 1
fi

cleanup() {
  unset PAWAPAY_API_TOKEN SUPABASE_PROJECT_REF
}
trap cleanup EXIT

supabase link --project-ref "$SUPABASE_PROJECT_REF"
supabase secrets set \
  PAWAPAY_API_TOKEN="$PAWAPAY_API_TOKEN" \
  PAWAPAY_BASE_URL="https://api.sandbox.pawapay.io"
supabase functions deploy pawapay-collection
supabase functions deploy pawapay-callback --no-verify-jwt

echo
echo "Configuration Sandbox envoyée à Supabase et fonctions déployées."
echo "Vérifie ensuite les corridors opérateur/devise dans ton compte PawaPay et réalise des tests Sandbox."
