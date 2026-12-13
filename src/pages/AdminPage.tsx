import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDate, formatMoney } from '../lib/format';
import { supabase, type Withdrawal, type WithdrawalStatus } from '../lib/supabase';

type Filter = WithdrawalStatus | 'tous';
type Access = 'checking' | 'granted' | 'denied' | 'error';

const SERVER_ERRORS: Record<string, string> = {
  forbidden: 'Accès refusé.',
  request_not_found: 'Cette demande a déjà été traitée.',
};

const STATUS_BADGE: Record<
  WithdrawalStatus,
  { label: string; className: string }
> = {
  en_attente: {
    label: 'En attente',
    className: 'bg-[#F59E0B] text-[#0B0B0B]',
  },
  paye: {
    label: 'PAYÉ',
    className: 'bg-[#16A34A] text-white',
  },
  refuse: {
    label: 'Refusé',
    className: 'bg-[#B3261E] text-white',
  },
};

export default function AdminPage() {
  const [access, setAccess] = useState<Access>('checking');
  const [requests, setRequests] = useState<Withdrawal[]>([]);
  const [filter, setFilter] = useState<Filter>('en_attente');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [verifications, setVerifications] = useState<any[]>([]);
  const [section, setSection] = useState<'retraits' | 'identite'>('retraits');

  const load = useCallback(async () => {
    setError('');

    const { data, error: loadError } = await supabase
      .from('demandes_de_retraits')
      .select('id, artiste_id, nom, numero_retrait, montant, devise, statut, date')
      .order('date', { ascending: false })
      .limit(1000);

    if (loadError) {
      setError(
        'Erreur chargement retraits : ' + loadError.message
      );
    } else {
      setRequests((data ?? []) as Withdrawal[]);
    }

    const identity = await supabase
      .from('verifications_identite')
      .select(
        'id,artiste_id,cni_recto_url,cni_verso_url,selfie_url,nouveau_numero,statut,date'
      )
      .order('date', { ascending: false })
      .limit(500);

    if (identity.error) {
      setError(
        'Erreur chargement identités : ' + identity.error.message
      );
      return;
    }

    const rows = await Promise.all(
      (identity.data ?? []).map(async (v: any) => {
        const urls = await Promise.all(
          [v.cni_recto_url, v.cni_verso_url, v.selfie_url].map(
            async (path: string | null) => {
              if (!path) return '';

              if (/^https?:\/\//.test(path)) {
                return path;
              }

              const { data, error: storageError } = await supabase.storage
                .from('identity-documents')
                .createSignedUrl(path, 15 * 60);

              if (storageError) {
                console.error('Erreur document identité:', storageError);
              }

              return data?.signedUrl || '';
            }
          )
        );

        return {
          ...v,
          cni_recto_url: urls[0],
          cni_verso_url: urls[1],
          selfie_url: urls[2],
        };
      })
    );

    setVerifications(rows);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      setAccess('checking');
      setError('');

      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (cancelled) return;

      if (authError) {
        setAccess('error');
        setError('Erreur de connexion Supabase : ' + authError.message);
        return;
      }

      const user = auth.user;

      if (!user) {
        setAccess('denied');
        return;
      }

      const { data, error: adminError } = await supabase
        .from('admins')
        .select('user_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (cancelled) return;

      if (adminError) {
        setAccess('error');
        setError(
          'Impossible de vérifier les droits administrateur : ' +
            adminError.message
        );
        return;
      }

      if (!data) {
        setAccess('denied');
        return;
      }

      setAccess('granted');
      await load();
    }

    void check();

    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    if (access !== 'granted') return;

    const channel = supabase
      .channel('admin-retraits')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'demandes_de_retraits',
        },
        () => void load()
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [access, load]);

  const pendingTotals = useMemo(() => {
    const totals = new Map<string, number>();

    for (const item of requests) {
      if (item.statut === 'en_attente') {
        totals.set(
          item.devise,
          (totals.get(item.devise) ?? 0) + Number(item.montant)
        );
      }
    }

    return [...totals.entries()]
      .map(([currency, sum]) => formatMoney(sum, currency))
      .join(' + ');
  }, [requests]);

  const pendingCount = requests.filter(
    (item) => item.statut === 'en_attente'
  ).length;

  const visible =
    filter === 'tous'
      ? requests
      : requests.filter((item) => item.statut === filter);

  async function act(item: Withdrawal, kind: 'pay' | 'refuse') {
    const amount = formatMoney(Number(item.montant), item.devise);

    const question =
      kind === 'pay'
        ? `As-tu bien envoyé ${amount} à ${item.nom} (${item.numero_retrait}) ?`
        : `Refuser cette demande ? ${amount} sera remis dans le solde de ${item.nom}.`;

    if (!window.confirm(question)) return;

    setBusyId(item.id);
    setError('');

    const { error: rpcError } = await supabase.rpc(
      kind === 'pay' ? 'admin_marquer_paye' : 'admin_refuser',
      { p_id: item.id }
    );

    setBusyId(null);

    if (rpcError) {
      const known = Object.keys(SERVER_ERRORS).find((key) =>
        rpcError.message.includes(key)
      );

      setError(
        known
          ? SERVER_ERRORS[known]
          : 'Erreur Supabase : ' + rpcError.message
      );
      return;
    }

    await load();
  }

  async function traiterIdentite(id: string, statut: string) {
    const confirmation = window.confirm(
      statut === 'approuve'
        ? 'Approuver cette vérification d’identité ?'
        : 'Refuser cette vérification d’identité ?'
    );

    if (!confirmation) return;

    setBusyId(id);
    setError('');

    const { error: rpcError } = await supabase.rpc(
      'admin_traiter_verification',
      {
        p_id: id,
        p_statut: statut,
      }
    );

    setBusyId(null);

    if (rpcError) {
      setError('Erreur Supabase : ' + rpcError.message);
      return;
    }

    await load();
  }

  if (access === 'checking') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F5F0] text-[#0B0B0B]/70">
        Vérification des droits administrateur...
      </main>
    );
  }

  if (access === 'error') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F5F0] p-5">
        <div className="w-full max-w-lg rounded-2xl border-2 border-red-600 bg-white p-6">
          <h1 className="text-2xl font-black text-red-700">
            Erreur ADMIN
          </h1>

          <p className="mt-4 break-words text-sm">
            {error}
          </p>

          <p className="mt-4 text-sm text-gray-600">
            Vérifie les autorisations Supabase et réessaie.
          </p>

          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-black px-5 py-3 font-bold text-white"
          >
            Réessayer
          </button>

          <a
            href="/"
            className="ml-3 font-bold underline"
          >
            Retour
          </a>
        </div>
      </main>
    );
  }

  if (access === 'denied') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F5F0] text-[#0B0B0B]/60">
        <p>Page introuvable.</p>
      </main>
    );
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'en_attente', label: `En attente (${pendingCount})` },
    { id: 'paye', label: 'Payés' },
    { id: 'refuse', label: 'Refusés' },
    { id: 'tous', label: 'Tous' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#0B0B0B]">
      <header className="border-b-4 border-[#FFC800] bg-[#0B0B0B]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <p className="text-2xl font-black tracking-wide text-[#FFC800]">
            LIPA · Admin
          </p>

          <a
            href="/"
            className="rounded-lg px-3 py-2 text-sm font-bold text-white hover:bg-white/10"
          >
            Mon tableau de bord
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        {error && (
          <div
            role="alert"
            className="mb-5 break-words rounded-xl border-2 border-red-600 bg-white p-4 font-semibold text-red-700"
          >
            {error}
          </div>
        )}

        <div className="mb-6 flex flex-wrap gap-2">
          <button
            onClick={() => setSection('retraits')}
            className={`rounded-full border-2 border-black px-4 py-2 font-bold ${
              section === 'retraits'
                ? 'bg-black text-[#FFC800]'
                : 'bg-white'
            }`}
          >
            Demandes de retrait
          </button>

          <button
            onClick={() => setSection('identite')}
            className={`rounded-full border-2 border-black px-4 py-2 font-bold ${
              section === 'identite'
                ? 'bg-black text-[#FFC800]'
                : 'bg-white'
            }`}
          >
            Vérifications d’identité (
            {verifications.filter((v) => v.statut === 'en_attente').length}
            )
          </button>
        </div>

        {section === 'retraits' ? (
          <>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              DEMANDES DE RETRAIT
            </h1>

            <p className="mt-3 rounded-xl border-2 border-[#0B0B0B] bg-[#FFC800] px-4 py-3 text-base font-extrabold">
              {pendingCount === 0
                ? 'Rien à payer pour le moment.'
                : `À payer : ${pendingTotals} (${pendingCount} demande${pendingCount > 1 ? 's' : ''})`}
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {filters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={filter === item.id}
                  className={`rounded-full border-2 border-[#0B0B0B] px-4 py-2 text-sm font-bold ${
                    filter === item.id
                      ? 'bg-[#0B0B0B] text-[#FFC800]'
                      : 'bg-white hover:bg-[#0B0B0B]/5'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="mt-5 overflow-hidden rounded-xl border-2 border-[#0B0B0B] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[46rem] text-left text-sm sm:text-base">
                  <thead className="bg-[#0B0B0B] text-[#FFC800]">
                    <tr>
                      <th className="px-4 py-3">Nom</th>
                      <th className="px-4 py-3">Numéro</th>
                      <th className="px-4 py-3 text-right">Montant</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Statut</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-black/10">
                    {visible.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-gray-600"
                        >
                          Aucune demande ici.
                        </td>
                      </tr>
                    )}

                    {visible.map((item) => {
                      const badge = STATUS_BADGE[item.statut];

                      return (
                        <tr key={item.id}>
                          <td className="px-4 py-3.5 font-semibold">
                            {item.nom}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 font-mono">
                            {item.numero_retrait}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-extrabold">
                            {formatMoney(Number(item.montant), item.devise)}
                          </td>

                          <td className="whitespace-nowrap px-4 py-3.5">
                            {formatDate(item.date)}
                          </td>

                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>

                          <td className="px-4 py-3.5">
                            {item.statut === 'en_attente' && (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void act(item, 'pay')}
                                  className="whitespace-nowrap rounded-lg bg-[#16A34A] px-3 py-2 text-sm font-extrabold text-white disabled:opacity-60"
                                >
                                  Marquer comme payé
                                </button>

                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void act(item, 'refuse')}
                                  className="rounded-lg border-2 border-[#B3261E] px-3 py-2 text-sm font-bold text-[#B3261E] disabled:opacity-60"
                                >
                                  Refuser
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              VÉRIFICATIONS D’IDENTITÉ
            </h1>

            <div className="mt-5 space-y-4">
              {verifications.length === 0 && (
                <p>Aucune demande.</p>
              )}

              {verifications.map((v) => (
                <article
                  key={v.id}
                  className="rounded-xl border-2 border-black bg-white p-4"
                >
                  <p className="font-bold">
                    Artiste : {v.artiste_id}
                  </p>

                  <p className="mt-2 text-sm">
                    Numéro demandé : {v.nouveau_numero || 'Non précisé'} ·{' '}
                    {formatDate(v.date)} · {v.statut}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-3">
                    {[
                      ['CNI Recto', v.cni_recto_url],
                      ['CNI Verso', v.cni_verso_url],
                      ['Selfie avec CNI', v.selfie_url],
                    ].map(([label, url]) => (
                      <a
                        key={label}
                        href={url || '#'}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          if (!url) {
                            e.preventDefault();
                            setError('Document indisponible ou accès refusé.');
                          }
                        }}
                        className="rounded-lg bg-gray-100 px-3 py-2 text-sm font-bold underline"
                      >
                        {label}
                      </a>
                    ))}
                  </div>

                  {v.statut === 'en_attente' && (
                    <div className="mt-3 flex gap-2">
                      <button
                        disabled={busyId === v.id}
                        onClick={() =>
                          void traiterIdentite(v.id, 'approuve')
                        }
                        className="rounded-lg bg-green-600 px-3 py-2 font-bold text-white disabled:opacity-60"
                      >
                        Approuver
                      </button>

                      <button
                        disabled={busyId === v.id}
                        onClick={() =>
                          void traiterIdentite(v.id, 'refuse')
                        }
                        className="rounded-lg bg-red-700 px-3 py-2 font-bold text-white disabled:opacity-60"
                      >
                        Refuser
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

