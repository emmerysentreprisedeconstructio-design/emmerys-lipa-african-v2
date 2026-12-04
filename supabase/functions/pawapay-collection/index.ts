import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const BASE = (Deno.env.get('PAWAPAY_BASE_URL') || 'https://api.sandbox.pawapay.io').replace(/\/$/, '');

const ISO2_TO_ISO3: Record<string, string> = {
  BI: 'BDI',
  RW: 'RWA',
  CD: 'COD',
  TZ: 'TZA',
  UG: 'UGA',
  CM: 'CMR',
  CI: 'CIV',
  KE: 'KEN',
  SN: 'SEN',
  ZM: 'ZMB',
  MW: 'MWI',
  GH: 'GHA',
  BJ: 'BEN',
  BF: 'BFA',
  ML: 'MLI',
  NE: 'NER',
  TG: 'TGO',
  GA: 'GAB',
  CG: 'COG',
  SL: 'SLE',
  MZ: 'MOZ',
  NG: 'NGA',
  ET: 'ETH',
};

const LEGACY: Record<string, Record<string, string>> = {
  RW: { MTN_MOMO: 'MTN_MOMO_RWA', AIRTEL_MONEY: 'AIRTEL_RWA' },
  CD: { MPESA: 'VODACOM_MPESA_COD', AIRTEL_MONEY: 'AIRTEL_COD', ORANGE_MONEY: 'ORANGE_COD' },
  TZ: { MPESA: 'VODACOM_TZA', TIGO_PESA: 'TIGO_TZA', AIRTEL_MONEY: 'AIRTEL_TZA' },
  UG: { MTN_MOMO: 'MTN_MOMO_UGA', AIRTEL_MONEY: 'AIRTEL_OAPI_UGA' },
  CM: { MTN_MOMO: 'MTN_MOMO_CMR', ORANGE_MONEY: 'ORANGE_CMR' },
  CI: { MTN_MOMO: 'MTN_MOMO_CIV', ORANGE_MONEY: 'ORANGE_CIV' },
  KE: { MPESA: 'MPESA_KEN', AIRTEL_MONEY: 'AIRTEL_KEN' },
  SN: { ORANGE_MONEY: 'ORANGE_SEN', FREE_MONEY: 'FREE_SEN' },
};

const FAILS: Record<string, string> = {
  INVALID_PHONE_NUMBER: 'Numéro de téléphone invalide.',
  PROVIDER_TEMPORARILY_UNAVAILABLE: 'Opérateur momentanément indisponible. Réessayez plus tard.',
  AMOUNT_OUT_OF_BOUNDS: 'Montant hors limites pour cet opérateur.',
  INVALID_AMOUNT: 'Montant invalide pour cet opérateur.',
  INVALID_CURRENCY: 'Devise non acceptée par cet opérateur.',
};

class UserError extends Error {}

const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });

  try {
    const token = Deno.env.get('PAWAPAY_API_TOKEN');
    if (!token) throw new Error('PAWAPAY_API_TOKEN manquant');

    const headers = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    const { artistId, clientName, country, phone, amount, currency, correspondent, provider: providerIn } = await req.json();
    const numeric = Number(amount);
    if (!artistId || !clientName || !country || !phone || !currency || !Number.isFinite(numeric) || numeric <= 0) {
      throw new UserError('Champs invalides.');
    }

    const rawCountry = String(country).trim().toUpperCase();
    const iso3 = rawCountry.length === 3 ? rawCountry : ISO2_TO_ISO3[rawCountry];
    if (!iso3 || !/^[A-Z]{3}$/.test(iso3)) {
      throw new UserError("Ce pays n'est pas encore disponible pour les paiements.");
    }

    const provider = String(providerIn || LEGACY[rawCountry]?.[correspondent] || '').trim().toUpperCase();
    if (!/^[A-Z0-9_]+$/.test(provider)) {
      throw new UserError('Opérateur non disponible pour ce pays.');
    }

    const confRes = await fetch(`${BASE}/v2/active-conf?country=${iso3}&operationType=DEPOSIT`, { headers });
    if (!confRes.ok) throw new Error('active-conf indisponible');
    const conf = await confRes.json();

    const prov = conf?.countries
      ?.find((c: any) => c.country === iso3)
      ?.providers?.find((p: any) => p.provider === provider);
    if (!prov) throw new UserError("Cet opérateur n'est pas disponible pour ce pays.");

    const dep = prov.currencies?.find((c: any) => c.currency === currency)?.operationTypes?.DEPOSIT;
    if (!dep) throw new UserError(`La devise ${currency} n'est pas acceptée avec cet opérateur.`);
    if (dep.status && dep.status !== 'OPERATIONAL') {
      throw new UserError('Opérateur momentanément indisponible. Réessayez plus tard.');
    }

    const finalAmount = dep.decimalsInAmount === 'NONE' ? String(Math.round(numeric)) : numeric.toFixed(2);
    const value = Number(finalAmount);
    if (dep.minAmount && value < Number(dep.minAmount)) {
      throw new UserError(`Montant minimum : ${dep.minAmount} ${currency}.`);
    }
    if (dep.maxAmount && value > Number(dep.maxAmount)) {
      throw new UserError(`Montant maximum : ${dep.maxAmount} ${currency}.`);
    }

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('id')
      .eq('id', artistId)
      .maybeSingle();
    if (profileError || !profile) throw new UserError('Artiste introuvable.');

    const depositId = crypto.randomUUID();
    const { error: insertError } = await admin.from('transactions').insert({
      artist_id: artistId,
      client_name: clientName,
      client_phone: phone,
      client_country: country,
      amount: value,
      currency,
      status: 'pending',
      provider_reference: depositId,
    });
    if (insertError) throw insertError;

    let response: Response;
    try {
      response = await fetch(`${BASE}/v2/deposits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          depositId,
          amount: finalAmount,
          currency,
          payer: {
            type: 'MMO',
            accountDetails: { phoneNumber: String(phone).replace(/\D/g, ''), provider },
          },
        }),
      });
    } catch (_) {
      return json({ depositId, status: 'UNKNOWN' });
    }

    const result = await response.json().catch(() => ({}));
    if (response.status >= 500) return json({ depositId, status: 'UNKNOWN' });

    if (!response.ok || !['ACCEPTED', 'DUPLICATE_IGNORED'].includes(result?.status)) {
      console.error('Pawapay refus', JSON.stringify(result));
      await admin
        .from('transactions')
        .update({ status: 'failed' })
        .eq('provider_reference', depositId)
        .eq('status', 'pending');
      throw new UserError(FAILS[result?.failureReason?.failureCode] || 'Pawapay a refusé la demande.');
    }

    return json({ depositId, status: result.status });
  } catch (error) {
    if (error instanceof UserError) return json({ error: error.message }, 400);
    console.error(error);
    return json({ error: 'Erreur serveur, réessayez.' }, 500);
  }
});
