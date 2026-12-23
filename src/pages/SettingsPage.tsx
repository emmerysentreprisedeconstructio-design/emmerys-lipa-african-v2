
import { useEffect, useState } from 'react';
import { supabase, type Profile } from '../lib/supabase';

const currencies = ['BIF', 'CDF', 'RWF', 'USD', 'XAF', 'KES', 'UGX', 'TZS'];

const allCurrencies = (() => {
  try {
    return (Intl as any).supportedValuesOf('currency') as string[];
  } catch {
    return currencies;
  }
})();

type Tab = 'Profil' | 'Paiement' | 'Notifications' | 'Sécurité';

export default function SettingsPage({ profile }: { profile: Profile }) {
  const [tab, setTab] = useState<Tab>('Profil');

  const [fullName, setFullName] = useState(profile.full_name || '');
  const [slug, setSlug] = useState(profile.slug || '');
  const [bio, setBio] = useState((profile as any).bio || '');
  const [avatar, setAvatar] = useState(profile.avatar_url || '');

  const [method, setMethod] = useState('Mobile Money');
  const [payout, setPayout] = useState('');
  const [bank, setBank] = useState('');
  const [account, setAccount] = useState('');
  const [currency, setCurrency] = useState('BIF');
  const [minimum, setMinimum] = useState('');

  const [sms, setSms] = useState(true);
  const [email, setEmail] = useState(true);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [recto, setRecto] = useState<File | null>(null);
  const [verso, setVerso] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [newNumber, setNewNumber] = useState('');

  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('artist_settings')
        .select('*')
        .eq('artiste_id', profile.id)
        .maybeSingle();

      if (error) {
        console.error('Erreur chargement paramètres :', error.message);
        return;
      }

      if (data) {
        setMethod(data.withdrawal_method || 'Mobile Money');
        setPayout(data.payout_number || '');
        setBank(data.bank_name || '');
        setAccount(data.bank_account || '');
        setCurrency(data.primary_currency || 'BIF');
        setMinimum(String(data.minimum_withdrawal || ''));
        setSms(data.notify_sms ?? true);
        setEmail(data.notify_email ?? true);
      }
    })();
  }, [profile.id]);

  async function save() {
    setBusy(true);
    setNotice('');

    try {
      if (tab === 'Profil') {
        // Enregistrer d'abord le profil et la photo.
        const { error: profileError } = await supabase
          .from('profiles')
          .update({
            full_name: fullName,
            bio: bio,
            avatar_url: avatar || null
          })
          .eq('id', profile.id);

        if (profileError) {
          throw new Error(
            'Erreur lors de l’enregistrement du profil : ' +
            profileError.message
          );
        }

        // Modifier le lien séparément si nécessaire.
        if (slug !== profile.slug) {
          const { error: slugError } = await supabase.rpc(
            'change_slug',
            { new_slug: slug }
          );

          if (slugError) {
            setNotice(
              'Profil et photo enregistrés, mais le changement du lien a échoué : ' +
              slugError.message
            );
            return;
          }
        }

        setNotice('Profil et photo enregistrés avec succès.');
      }

      if (tab === 'Paiement' || tab === 'Notifications') {
        const { error } = await supabase
          .from('artist_settings')
          .upsert({
            artiste_id: profile.id,
            withdrawal_method: method,
            payout_number: payout || null,
            bank_name: bank || null,
            bank_account: account || null,
            primary_currency: currency,
            minimum_withdrawal: Number(minimum) || 0,
            notify_sms: sms,
            notify_email: email
          }, {
            onConflict: 'artiste_id'
          });

        if (error) {
          throw error;
        }

        setNotice('Modifications enregistrées avec succès.');
      }
    } catch (error) {
      console.error('Erreur enregistrement :', error);

      setNotice(
        error instanceof Error
          ? error.message
          : 'Une erreur inconnue est survenue.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function upload(
    file: File,
    kind: string,
    bucket = 'avatars'
  ) {
    if (file.size > 8 * 1024 * 1024) {
      throw new Error('Fichier trop volumineux (maximum 8 Mo).');
    }

    if (!file.type.startsWith('image/')) {
      throw new Error('Choisissez un fichier image.');
    }

    const path =
      `${profile.id}/${Date.now()}-${kind}-` +
      file.name.replace(/[^a-zA-Z0-9._-]/g, '_');

    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, file, { upsert: true });

    if (error) {
      throw error;
    }

    if (bucket === 'identity-documents') {
      return path;
    }

    return supabase.storage
      .from(bucket)
      .getPublicUrl(path).data.publicUrl;
  }

  async function changePassword() {
    setBusy(true);
    setNotice('');

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        throw error;
      }

      setNotice('Mot de passe modifié avec succès.');
      setOldPassword('');
      setNewPassword('');
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : 'Impossible de modifier le mot de passe.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestNumberChange() {
    if (!recto || !verso || !selfie || !newNumber.trim()) {
      setNotice(
        'Ajoutez les deux faces de la CNI, le selfie et le nouveau numéro.'
      );
      return;
    }

    setBusy(true);
    setNotice('');

    try {
      const urls = await Promise.all([
        upload(recto, 'cni-recto', 'identity-documents'),
        upload(verso, 'cni-verso', 'identity-documents'),
        upload(selfie, 'selfie-cni', 'identity-documents')
      ]);

      const { error } = await supabase
        .from('verifications_identite')
        .insert({
          artiste_id: profile.id,
          cni_recto_url: urls[0],
          cni_verso_url: urls[1],
          selfie_url: urls[2],
          nouveau_numero: newNumber.trim()
        });

      if (error) {
        throw error;
      }

      setNotice(
        'Demande envoyée. Pour votre sécurité, le changement de numéro nécessite une vérification.'
      );

      setRecto(null);
      setVerso(null);
      setSelfie(null);
      setNewNumber('');
    } catch (error) {
      console.error('Erreur vérification identité :', error);

      setNotice(
        error instanceof Error
          ? error.message
          : 'Envoi impossible.'
      );
    } finally {
      setBusy(false);
    }
  }

  const tabs: Tab[] = [
    'Profil',
    'Paiement',
    'Notifications',
    'Sécurité'
  ];

  return (
    <main className="min-h-screen bg-[#F5F5F0] px-4 py-8">
      <div className="mx-auto max-w-3xl">

        <header className="flex items-center justify-between">
          <h1 className="text-3xl font-black">Paramètres</h1>
          <a href="/" className="font-bold underline">
            Retour
          </a>
        </header>

        <nav className="mt-6 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full border-2 border-black px-4 py-2 font-bold ${
                tab === t
                  ? 'bg-black text-[#FFC800]'
                  : 'bg-white'
              }`}
            >
              {t}
            </button>
          ))}
        </nav>

        <section className="mt-5 space-y-4 rounded-2xl bg-white p-5 shadow">

          {tab === 'Profil' && (
            <>
              <h2 className="text-xl font-black">
                Profil artiste
              </h2>

              <label className="block font-bold">
                Photo de profil

                <input
                  type="file"
                  accept="image/*"
                  className="mt-2 block w-full"
                  disabled={busy}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];

                    if (!file) return;

                    setBusy(true);
                    setNotice('');

                    try {
                      const url = await upload(file, 'avatar');
                      setAvatar(url);
                      setNotice(
                        'Photo chargée. Cliquez sur Enregistrer pour appliquer.'
                      );
                    } catch (error) {
                      setNotice(
                        error instanceof Error
                          ? error.message
                          : 'Impossible de charger la photo.'
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </label>

              {avatar && (
                <img
                  src={avatar}
                  alt="Photo de profil"
                  className="h-20 w-20 rounded-full object-cover"
                />
              )}

              <label className="block font-bold">
                Nom d’affichage

                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-3"
                />
              </label>

              <label className="block font-bold">
                Nom du lien

                <div className="mt-1 flex items-center rounded-lg border p-3">
                  <span className="text-gray-500">
                    emmerys.lipa.african/
                  </span>

                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="min-w-0 flex-1 outline-none"
                  />
                </div>
              </label>

              <label className="block font-bold">
                Bio

                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-3"
                  rows={3}
                />
              </label>
            </>
          )}

          {tab === 'Paiement' && (
            <>
              <h2 className="text-xl font-black">
                Réception des paiements
              </h2>

              <label className="block font-bold">
                Comment recevoir

                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-3"
                >
                  <option>Mobile Money</option>
                  <option>Banque</option>
                </select>
              </label>

              {method === 'Mobile Money' ? (
                <div className="space-y-2">
                  <label className="block font-bold">
                    Numéro de retrait actuel

                    <input
                      value={payout}
                      readOnly
                      placeholder="+257…"
                      className="mt-1 w-full rounded-lg border bg-gray-100 p-3"
                    />
                  </label>

                  <p className="rounded-lg bg-yellow-50 p-3 text-sm">
                    Pour modifier ce numéro, passez par l’onglet
                    Sécurité et envoyez votre CNI recto/verso ainsi
                    qu’un selfie avec la CNI.
                  </p>
                </div>
              ) : (
                <>
                  <label className="block font-bold">
                    Nom de la banque

                    <input
                      value={bank}
                      onChange={(e) => setBank(e.target.value)}
                      className="mt-1 w-full rounded-lg border p-3"
                    />
                  </label>

                  <label className="block font-bold">
                    Numéro de compte

                    <input
                      value={account}
                      onChange={(e) => setAccount(e.target.value)}
                      className="mt-1 w-full rounded-lg border p-3"
                    />
                  </label>
                </>
              )}

              <label className="block font-bold">
                Devise principale

                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-3"
                >
                  {[...new Set([...currencies, ...allCurrencies])]
                    .sort()
                    .map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                </select>
              </label>

              <label className="block font-bold">
                Montant minimum de retrait

                <input
                  type="number"
                  min="0"
                  value={minimum}
                  onChange={(e) => setMinimum(e.target.value)}
                  className="mt-1 w-full rounded-lg border p-3"
                />
              </label>
            </>
          )}

          {tab === 'Notifications' && (
            <>
              <h2 className="text-xl font-black">
                Notifications
              </h2>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={sms}
                  onChange={(e) => setSms(e.target.checked)}
                />
                Recevoir SMS quand je reçois de l’argent
                (nom + montant)
              </label>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={email}
                  onChange={(e) => setEmail(e.target.checked)}
                />
                Recevoir email résumé transaction
              </label>
            </>
          )}

          {tab === 'Sécurité' && (
            <>
              <h2 className="text-xl font-black">
                Sécurité
              </h2>

              <h3 className="font-bold">
                Changer le mot de passe
              </h3>

              <input
                type="password"
                placeholder="Nouveau mot de passe (8 caractères minimum)"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border p-3"
              />

              <button
                disabled={busy || newPassword.length < 8}
                onClick={() => void changePassword()}
                className="rounded-lg bg-black px-4 py-3 font-bold text-white disabled:opacity-50"
              >
                Changer le mot de passe
              </button>

              <hr />

              <h3 className="font-bold">
                Changer le numéro de retrait
              </h3>

              <p className="rounded-lg bg-yellow-50 p-3 text-sm">
                Pour votre sécurité, le changement de numéro
                nécessite une vérification d’identité.
              </p>

              <input
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
                placeholder="Nouveau numéro +257…"
                className="w-full rounded-lg border p-3"
              />

              {[
                ['CNI Recto', recto, setRecto],
                ['CNI Verso', verso, setVerso],
                ['Selfie avec CNI', selfie, setSelfie]
              ].map(([label, file, setter]: any) => (
                <label key={label} className="block font-bold">
                  {label}

                  <input
                    type="file"
                    accept="image/*"
                    disabled={busy}
                    onChange={(e) =>
                      setter(e.target.files?.[0] || null)
                    }
                    className="mt-1 block w-full"
                  />
                </label>
              ))}

              <button
                disabled={busy}
                onClick={() => void requestNumberChange()}
                className="rounded-lg bg-[#FFC800] px-4 py-3 font-black disabled:opacity-50"
              >
                {busy ? 'Envoi en cours…' : 'Envoyer la vérification'}
              </button>
            </>
          )}

          {tab !== 'Sécurité' && (
            <button
              disabled={busy}
              onClick={() => void save()}
              className="rounded-lg bg-[#FFC800] px-6 py-3 font-black disabled:opacity-50"
            >
              {busy ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          )}

          {notice && (
            <p
              role="status"
              className="break-words rounded-lg bg-gray-100 p-3 text-sm"
            >
              {notice}
            </p>
          )}

        </section>
      </div>
    </main>
  );
}
