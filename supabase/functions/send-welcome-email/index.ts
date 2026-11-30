// Envoie l'e-mail de bienvenue LIPA (une seule fois par compte) via Resend.
// Secrets à définir : RESEND_API_KEY, MAIL_FROM, PUBLIC_BASE_URL (optionnel)

import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const SUPPORT_DISPLAY = '+257 66 77 31 74';
const SUPPORT_LINK = 'https://wa.me/25766773174';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const mailFrom = Deno.env.get('MAIL_FROM') ?? 'LIPA <onboarding@resend.dev>';
    const baseUrl = (Deno.env.get('PUBLIC_BASE_URL') ?? 'http://emmerys-lipa.com').replace(/\/$/, '');

    if (!resendKey) return json({ error: 'RESEND_API_KEY manquant' }, 500);

    // 1. Identifier l'utilisateur à partir de son jeton.
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Non autorisé' }, 401);

    // 2. Lire son profil.
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await admin
      .from('profiles')
      .select('full_name, email, slug, welcome_email_sent_at')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (!profile) return json({ error: 'Profil introuvable' }, 404);
    if (profile.welcome_email_sent_at) return json({ ok: true, alreadySent: true });

    // 3. Construire l'e-mail.
    const link = `${baseUrl}/${profile.slug}`;
    const name = escapeHtml(profile.full_name);

    const text = [
      'Bonjour,',
      '',
      'Ton compte Emmerys Lipa African est maintenant actif.',
      'Ton lien de paiement africain est prêt !',
      '',
      `Lipa - ${profile.full_name} - Client`,
      `Lien pour recevoir l'argent : ${link}`,
      '',
      'Partage ton lien dans le monde.',
      '',
      `Besoin d'aide ? Contact Support WhatsApp ${SUPPORT_DISPLAY}`,
      '',
      'LIPA',
    ].join('\n');

    const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#10261E">
  <p style="font-size:16px">Bonjour,</p>
  <p style="font-size:16px">Ton compte <strong>Emmerys Lipa African</strong> est maintenant actif.<br>
  <strong>Ton lien de paiement africain est prêt !</strong></p>
  <div style="background:#F4F8F5;border-left:6px solid #F5B21B;padding:16px;margin:20px 0;border-radius:8px">
    <p style="margin:0 0 8px;font-size:16px"><strong>Lipa - ${name} - Client</strong></p>
    <p style="margin:0;font-size:16px">Lien pour recevoir l'argent :<br>
      <a href="${escapeHtml(link)}" style="color:#0A3B2C;font-weight:bold">${escapeHtml(link)}</a></p>
  </div>
  <p style="font-size:16px">Partage ton lien dans le monde.</p>
  <p style="font-size:16px">Besoin d'aide ? Contact Support WhatsApp
    <a href="${SUPPORT_LINK}" style="color:#0A3B2C;font-weight:bold">${SUPPORT_DISPLAY}</a></p>
  <p style="font-size:18px;font-weight:bold;color:#0A3B2C;margin-top:28px">LIPA</p>
</div>`;

    // 4. Envoyer via Resend.
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: mailFrom,
        to: [profile.email],
        subject: 'Ton compte Emmerys Lipa African est actif',
        html,
        text,
      }),
    });

    if (!response.ok) {
      console.error('Resend error', response.status, await response.text());
      return json({ error: 'Envoi impossible' }, 502);
    }

    await admin
      .from('profiles')
      .update({ welcome_email_sent_at: new Date().toISOString() })
      .eq('id', userData.user.id);

    return json({ ok: true });
  } catch (error) {
    console.error(error);
    return json({ error: 'Erreur interne' }, 500);
  }
});
