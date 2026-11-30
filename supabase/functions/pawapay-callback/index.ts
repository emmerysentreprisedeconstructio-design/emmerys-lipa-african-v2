// Reçoit le callback Pawapay quand un fan a payé, vérifie le paiement auprès de
// Pawapay, puis crédite le solde virtuel de l'artiste (table wallet).
//
// Secrets à définir : PAWAPAY_API_TOKEN, PAWAPAY_BASE_URL
//   test : https://api.sandbox.pawapay.io     réel : https://api.pawapay.io
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement.
//
// Déploie SANS vérification JWT (Pawapay n'envoie pas de token Supabase) :
//   supabase functions deploy pawapay-callback --no-verify-jwt
//
// À VÉRIFIER dans la doc Pawapay de ta version d'API : le format de la réponse
// "GET /deposits/{depositId}" (statut COMPLETED / FAILED...).

import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const PAWAPAY_BASE_URL = (Deno.env.get('PAWAPAY_BASE_URL') || 'https://api.sandbox.pawapay.io').replace(/\/$/, '');

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  try {
    const body = await req.json();
    const depositId: string | undefined = body?.depositId;
    if (!depositId) return new Response('depositId manquant', { status: 400 });

    // On ne fait jamais confiance au callback seul : on redemande le statut à Pawapay.
    const token = Deno.env.get('PAWAPAY_API_TOKEN');
    if (!token) return new Response('Configuration Pawapay manquante', { status: 500 });
    const check = await fetch(`${PAWAPAY_BASE_URL}/v2/deposits/${depositId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!check.ok) return new Response('Vérification Pawapay impossible', { status: 502 });

    const result = await check.json();
    const deposit = Array.isArray(result) ? result[0] : result;
    const status: string | undefined = deposit?.status;

    if (status === 'COMPLETED') {
      // La transaction "pending" (provider_reference = depositId) passe "paid"
      // et le wallet est crédité, une seule fois même si Pawapay rappelle.
      const { error } = await supabase.rpc('crediter_depot', { p_reference: depositId });
      if (error) return new Response(error.message, { status: 500 });
    } else if (status === 'FAILED' || status === 'REJECTED') {
      await supabase
        .from('transactions')
        .update({ status: 'failed' })
        .eq('provider_reference', depositId)
        .eq('status', 'pending');
    }

    return new Response('OK', { status: 200 });
  } catch (error) {
    return new Response(String(error), { status: 500 });
  }
});
