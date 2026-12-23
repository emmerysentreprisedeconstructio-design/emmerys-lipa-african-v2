import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDate, formatMoney } from '../lib/format';
import { supabase } from '../lib/supabase';

type Section =
  | 'dashboard'
  | 'artistes'
  | 'transactions'
  | 'retraits'
  | 'securite'
  | 'identite';

type WithdrawalStatus = 'en_attente' | 'paye' | 'refuse';
type Filter = WithdrawalStatus | 'tous';
type Access = 'checking' | 'granted' | 'denied' | 'error';

type Withdrawal = {
  id: string;
  artiste_id: string;
  nom: string;
  numero_retrait: string;
  montant: number;
  devise: string;
  statut: WithdrawalStatus;
  date: string;
};

type Artist = {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  phone: string | null;
  slug: string | null;
  role: string | null;
  created_at: string;
};

type Wallet = {
  artiste_id: string;
  devise: string;
  solde: number;
};

type Transaction = {
  id: string;
  artist_id: string;
  sender_name: string | null;
  amount: number | null;
  currency: string | null;
  amount_local: number | null;
  local_currency: string | null;
  status: string;
  payout_method: string | null;
  provider_reference: string | null;
  created_at: string;
};

type SecurityControl = {
  artist_id: string;
  is_blocked: boolean;
  block_reason: string | null;
  blocked_at: string | null;
};

type SecurityLog = {
  id: string;
  artist_id: string;
  action: string;
  reason: string | null;
  performed_by: string | null;
  created_at: string;
};

const STATUS: Record<WithdrawalStatus, { label: string; color: string }> = {
  en_attente: {
    label: 'En attente',
    color: 'bg-amber-100 text-amber-800',
  },
  paye: {
    label: 'Payé',
    color: 'bg-green-100 text-green-800',
  },
  refuse: {
    label: 'Refusé',
    color: 'bg-red-100 text-red-800',
  },
};

const NAVIGATION: { id: Section; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Vue générale', icon: '▦' },
  { id: 'artistes', label: 'Artistes', icon: '♙' },
  { id: 'transactions', label: 'Transactions', icon: '⇄' },
  { id: 'retraits', label: 'Retraits', icon: '↗' },
  { id: 'securite', label: 'Sécurité', icon: '◆' },
  { id: 'identite', label: 'Vérifications', icon: '▤' },
];

function money(value: number, currency: string) {
  return formatMoney(Number(value || 0), currency || 'USD');
}

/* CORRECTION DE L'ERREUR DE LA LIGNE 105 */
function shortId(value: string | null | undefined) {
  if (typeof value !== 'string' || value.length === 0) {
    return '—';
  }

  return value.substring(0, 8) + '…';
}

export default function AdminPage() {
  const [access, setAccess] = useState<Access>('checking');
  const [section, setSection] = useState<Section>('dashboard');

  const [requests, setRequests] = useState<Withdrawal[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [controls, setControls] = useState<SecurityControl[]>([]);
  const [securityLogs, setSecurityLogs] = useState<SecurityLog[]>([]);
  const [verifications, setVerifications] = useState<any[]>([]);

  const [filter, setFilter] = useState<Filter>('en_attente');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lastUpdate, setLastUpdate] = useState('');

  const load = useCallback(async () => {
    setError('');

    const [
      withdrawalResult,
      artistResult,
      walletResult,
      transactionResult,
      controlResult,
      logResult,
      identityResult,
    ] = await Promise.all([
      supabase
        .from('demandes_de_retraits')
        .select('id,artiste_id,nom,numero_retrait,montant,devise,statut,date')
        .order('date', { ascending: false })
        .limit(1000),

      supabase
        .from('profiles')
        .select('id,full_name,username,email,phone,slug,role,created_at')
        .order('created_at', { ascending: false })
        .limit(1000),

      supabase
        .from('wallet')
        .select('artiste_id,devise,solde')
        .limit(2000),

      supabase
        .from('transactions')
        .select(
          'id,artist_id,sender_name,amount,currency,amount_local,local_currency,status,payout_method,provider_reference,created_at'
        )
        .order('created_at', { ascending: false })
        .limit(1000),

      supabase
        .from('artist_account_controls')
        .select('artist_id,is_blocked,block_reason,blocked_at')
        .limit(1000),

      supabase
        .from('artist_security_logs')
        .select('id,artist_id,action,reason,performed_by,created_at')
        .order('created_at', { ascending: false })
        .limit(500),

      supabase
        .from('verifications_identite')
        .select(
          'id,artiste_id,cni_recto_url,cni_verso_url,selfie_url,nouveau_numero,statut,date'
        )
        .order('date', { ascending: false })
        .limit(500),
    ]);

    if (withdrawalResult.error) {
      setError(
        'Chargement des retraits : ' + withdrawalResult.error.message
      );
    } else {
      setRequests((withdrawalResult.data ?? []) as Withdrawal[]);
    }

    if (artistResult.error) {
      setError((old) =>
        old
          ? old + ' | Artistes : ' + artistResult.error.message
          : 'Chargement des artistes : ' + artistResult.error.message
      );
    } else {
      setArtists((artistResult.data ?? []) as Artist[]);
    }

    if (walletResult.error) {
      setError((old) =>
        old
          ? old + ' | Portefeuilles : ' + walletResult.error.message
          : 'Chargement des portefeuilles : ' + walletResult.error.message
      );
    } else {
      setWallets((walletResult.data ?? []) as Wallet[]);
    }

    if (transactionResult.error) {
      setError((old) =>
        old
          ? old + ' | Transactions : ' + transactionResult.error.message
          : 'Chargement des transactions : ' +
            transactionResult.error.message
      );
    } else {
      setTransactions((transactionResult.data ?? []) as Transaction[]);
    }

    if (controlResult.error) {
      setError((old) =>
        old
          ? old + ' | Sécurité : ' + controlResult.error.message
          : 'Chargement sécurité : ' + controlResult.error.message
      );
    } else {
      setControls((controlResult.data ?? []) as SecurityControl[]);
    }

    if (logResult.error) {
      setError((old) =>
        old
          ? old + ' | Historique sécurité : ' + logResult.error.message
          : 'Chargement historique sécurité : ' + logResult.error.message
      );
    } else {
      setSecurityLogs((logResult.data ?? []) as SecurityLog[]);
    }

    if (identityResult.error) {
      setError((old) =>
        old
          ? old + ' | Identités : ' + identityResult.error.message
          : 'Chargement identités : ' + identityResult.error.message
      );
    } else {
      const rows = await Promise.all(
        (identityResult.data ?? []).map(async (item: any) => {
          const urls = await Promise.all(
            [
              item.cni_recto_url,
              item.cni_verso_url,
              item.selfie_url,
            ].map(async (path: string | null) => {
              if (!path) return '';

              if (/^https?:\/\//.test(path)) return path;

              const { data } = await supabase.storage
                .from('identity-documents')
                .createSignedUrl(path, 15 * 60);

              return data?.signedUrl || '';
            })
          );

          return {
            ...item,
            cni_recto_url: urls[0],
            cni_verso_url: urls[1],
            selfie_url: urls[2],
          };
        })
      );

      setVerifications(rows);
    }

    setLastUpdate(new Date().toLocaleTimeString('fr-FR'));
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function checkAdmin() {
      setAccess('checking');

      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (cancelled) return;

      if (authError) {
        setAccess('error');
        setError('Connexion Supabase : ' + authError.message);
        return;
      }

      if (!auth.user) {
        setAccess('denied');
        return;
      }

      const { data, error: adminError } = await supabase
        .from('admins')
        .select('user_id')
        .eq('user_id', auth.user.id)
        .maybeSingle();

      if (cancelled) return;

      if (adminError) {
        setAccess('error');
        setError('Vérification administrateur : ' + adminError.message);
        return;
      }

      if (!data) {
        setAccess('denied');
        return;
      }

      setAccess('granted');
      await load();
    }

    void checkAdmin();

    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    if (access !== 'granted') return;

    const channel = supabase
      .channel('lipa-admin-updates')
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

  const pending = requests.filter(
    (item) => item.statut === 'en_attente'
  );

  const paid = requests.filter((item) => item.statut === 'paye');
  const refused = requests.filter((item) => item.statut === 'refuse');

  const pendingTotals = useMemo(() => {
    const totals = new Map<string, number>();

    pending.forEach((item) => {
      totals.set(
        item.devise,
        (totals.get(item.devise) ?? 0) + Number(item.montant)
      );
    });

    return [...totals.entries()];
  }, [requests]);

  const totalByCurrency = useMemo(() => {
    const totals = new Map<string, number>();

    wallets.forEach((item) => {
      totals.set(
        item.devise,
        (totals.get(item.devise) ?? 0) + Number(item.solde)
      );
    });

    return [...totals.entries()];
  }, [wallets]);

  const blockedArtists = controls.filter((item) => item.is_blocked);

  const filteredWithdrawals = requests.filter((item) => {
    const matchesStatus =
      filter === 'tous' || item.statut === filter;

    const query = search.toLowerCase();
    const matchesSearch =
      !query ||
      item.nom.toLowerCase().includes(query) ||
      item.numero_retrait.toLowerCase().includes(query) ||
      item.devise.toLowerCase().includes(query);

    return matchesStatus && matchesSearch;
  });

  const filteredArtists = artists.filter((artist) => {
    const query = search.toLowerCase();

    return (
      !query ||
      (artist.full_name || '').toLowerCase().includes(query) ||
      (artist.username || '').toLowerCase().includes(query) ||
      (artist.email || '').toLowerCase().includes(query) ||
      (artist.slug || '').toLowerCase().includes(query)
    );
  });

  const filteredTransactions = transactions.filter((item) => {
    const query = search.toLowerCase();

    return (
      !query ||
      (item.sender_name || '').toLowerCase().includes(query) ||
      (item.provider_reference || '').toLowerCase().includes(query) ||
      item.status.toLowerCase().includes(query) ||
      item.artist_id.toLowerCase().includes(query)
    );
  });

  async function act(item: Withdrawal, kind: 'pay' | 'refuse') {
    const amount = money(Number(item.montant), item.devise);

    const question =
      kind === 'pay'
        ? `Confirmer que tu as réellement envoyé ${amount} à ${item.nom} (${item.numero_retrait}) ?`
        : `Refuser cette demande ? ${amount} sera rendu au portefeuille de l'artiste.`;

    if (!window.confirm(question)) return;

    setBusyId(item.id);
    setError('');
    setNotice('');

    const { error: rpcError } = await supabase.rpc(
      kind === 'pay' ? 'admin_marquer_paye' : 'admin_refuser',
      { p_id: item.id }
    );

    setBusyId(null);

    if (rpcError) {
      setError('Opération impossible : ' + rpcError.message);
      return;
    }

    setNotice(
      kind === 'pay'
        ? 'Retrait marqué comme payé.'
        : 'Retrait refusé. Le montant a été remis dans le portefeuille.'
    );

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
    setNotice('');

    const { error: rpcError } = await supabase.rpc(
      'admin_traiter_verification',
      { p_id: id, p_statut: statut }
    );

    setBusyId(null);

    if (rpcError) {
      setError('Erreur Supabase : ' + rpcError.message);
      return;
    }

    setNotice('Vérification traitée avec succès.');
    await load();
  }

  async function changerBlocage(
    artistId: string,
    blocked: boolean
  ) {
    const reason = window.prompt(
      blocked
        ? 'Pourquoi veux-tu bloquer ce compte ?'
        : 'Pourquoi veux-tu débloquer ce compte ?'
    );

    if (reason === null) return;

    if (!reason.trim()) {
      setError('Une raison est obligatoire.');
      return;
    }

    const confirmation = window.confirm(
      blocked
        ? 'Confirmer le blocage de cet artiste ?'
        : 'Confirmer le déblocage de cet artiste ?'
    );

    if (!confirmation) return;

    setBusyId(artistId);
    setError('');
    setNotice('');

    const { error: rpcError } = await supabase.rpc(
      blocked ? 'admin_bloquer_artiste' : 'admin_debloquer_artiste',
      {
        p_artist_id: artistId,
        p_reason: reason.trim(),
      }
    );

    setBusyId(null);

    if (rpcError) {
      setError('Erreur de sécurité : ' + rpcError.message);
      return;
    }

    setNotice(
      blocked
        ? 'Compte artiste bloqué.'
        : 'Compte artiste débloqué.'
    );

    await load();
  }

  function walletFor(artistId: string) {
    return wallets.filter((item) => item.artiste_id === artistId);
  }

  function isBlocked(artistId: string) {
    return controls.some(
      (item) => item.artist_id === artistId && item.is_blocked
    );
  }

  if (access === 'checking') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080D18] text-white">
        Vérification des droits administrateur…
      </main>
    );
  }

  if (access === 'denied') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080D18] p-6 text-white">
        <div className="rounded-2xl border border-white/10 bg-[#111B2D] p-8 text-center">
          <p className="text-2xl font-black text-[#FFC800]">
            LIPA AFRICAN
          </p>
          <p className="mt-4">Accès administrateur refusé.</p>
          <a href="/" className="mt-5 inline-block underline">
            Retour à l’accueil
          </a>
        </div>
      </main>
    );
  }

  if (access === 'error') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080D18] p-5">
        <div className="w-full max-w-lg rounded-2xl border border-red-500 bg-white p-6">
          <h1 className="text-2xl font-black text-red-700">
            Erreur ADMIN
          </h1>
          <p className="mt-4 break-words text-sm">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-lg bg-black px-5 py-3 font-bold text-white"
          >
            Réessayer
          </button>
        </div>
      </main>
    );
  }

  const pageTitle: Record<Section, string> = {
    dashboard: 'Vue générale',
    artistes: 'Gestion des artistes',
    transactions: 'Journal des transactions',
    retraits: 'Journal des retraits',
    securite: 'Sécurité et anti-fraude',
    identite: 'Vérifications d’identité',
  };

  return (
    <div className="min-h-screen bg-[#F3F5F9] text-[#172033] lg:flex">
      <aside className="w-full shrink-0 bg-[#081426] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col">
        <div className="border-b border-white/10 px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFC800] text-xl font-black text-black">
              L
            </div>
            <div>
              <p className="text-xl font-black tracking-wide">
                LIPA <span className="text-[#FFC800]">AFRICAN</span>
              </p>
              <p className="text-xs text-slate-400">
                Administration sécurisée
              </p>
            </div>
          </div>
        </div>

        <nav className="flex gap-2 overflow-x-auto p-3 lg:block lg:flex-1 lg:space-y-1 lg:overflow-y-auto">
          <p className="hidden px-3 pb-2 pt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 lg:block">
            Menu principal
          </p>

          {NAVIGATION.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setSearch('');
              }}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition lg:w-full ${
                section === item.id
                  ? 'bg-[#FFC800] text-[#101827] shadow-lg'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="w-5 text-center text-lg">
                {item.icon}
              </span>
              {item.label}
              {item.id === 'retraits' && pending.length > 0 && (
                <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">
                  {pending.length}
                </span>
              )}
              {item.id === 'securite' && blockedArtists.length > 0 && (
                <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">
                  {blockedArtists.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="hidden border-t border-white/10 p-5 lg:block">
          <p className="text-xs text-slate-400">LIPA AFRICAN</p>
          <p className="mt-1 text-xs text-slate-500">
            Espace réservé à l’administration
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1 lg:ml-64">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-4 backdrop-blur sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              LIPA AFRICAN / ADMIN
            </p>
            <h1 className="text-lg font-black sm:text-xl">
              {pageTitle[section]}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold">Administrateur</p>
              <p className="text-xs text-slate-400">
                {lastUpdate ? `Actualisé à ${lastUpdate}` : 'Espace sécurisé'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void load()}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold hover:bg-slate-50"
            >
              ↻ <span className="hidden sm:inline">Actualiser</span>
            </button>

            <a
              href="/"
              className="rounded-xl bg-[#081426] px-3 py-2 text-sm font-bold text-white hover:bg-[#152944]"
            >
              Quitter
            </a>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] space-y-6 p-4 sm:p-7">
          {error && (
            <div
              role="alert"
              className="break-words rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800"
            >
              {error}
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-semibold text-green-800">
              {notice}
            </div>
          )}

          {section === 'dashboard' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black sm:text-3xl">
                    Bonjour, Administrateur
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Voici la situation actuelle de votre plateforme.
                  </p>
                </div>
                <span className="rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-500 shadow-sm">
                  Tableau de bord LIPA
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title="Artistes enregistrés"
                  value={String(artists.length)}
                  detail="Comptes présents"
                  icon="♙"
                  color="blue"
                />
                <StatCard
                  title="Transactions"
                  value={String(transactions.length)}
                  detail="Opérations enregistrées"
                  icon="⇄"
                  color="purple"
                />
                <StatCard
                  title="Retraits en attente"
                  value={String(pending.length)}
                  detail="Demandes à traiter"
                  icon="◷"
                  color="orange"
                />
                <StatCard
                  title="Comptes bloqués"
                  value={String(blockedArtists.length)}
                  detail="Contrôle de sécurité"
                  icon="◆"
                  color="red"
                />
              </div>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black">
                      Soldes des portefeuilles
                    </h3>
                    <p className="text-sm text-slate-500">
                      Montants regroupés par devise, sans conversion artificielle.
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">
                    {wallets.length} portefeuille(s)
                  </span>
                </div>

                {totalByCurrency.length === 0 ? (
                  <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                    Aucun solde enregistré pour le moment. Les portefeuilles
                    apparaîtront ici lorsque les artistes commenceront à recevoir
                    des paiements.
                  </p>
                ) : (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {totalByCurrency.map(([currency, total]) => (
                      <div
                        key={currency}
                        className="rounded-xl bg-[#F4F6FA] p-4"
                      >
                        <p className="text-xs font-bold uppercase text-slate-500">
                          {currency}
                        </p>
                        <p className="mt-2 text-xl font-black">
                          {money(total, currency)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="grid gap-5 xl:grid-cols-2">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black">Retraits à traiter</h3>
                    <button
                      onClick={() => setSection('retraits')}
                      className="text-sm font-bold text-blue-700"
                    >
                      Voir tout →
                    </button>
                  </div>

                  {pending.length === 0 ? (
                    <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                      Aucune demande de retrait en attente.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {pending.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"
                        >
                          <div>
                            <p className="font-bold">{item.nom}</p>
                            <p className="text-xs text-slate-500">
                              {item.numero_retrait}
                            </p>
                          </div>
                          <p className="font-black">
                            {money(item.montant, item.devise)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="font-black">Activité récente</h3>
                    <button
                      onClick={() => setSection('transactions')}
                      className="text-sm font-bold text-blue-700"
                    >
                      Transactions →
                    </button>
                  </div>

                  {transactions.length === 0 ? (
                    <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                      Aucune transaction enregistrée pour le moment.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {transactions.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"
                        >
                          <div>
                            <p className="font-bold">
                              {item.sender_name || 'Client'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatDate(item.created_at)}
                            </p>
                          </div>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold">
                            {item.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="font-black">État des retraits</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <MiniCount label="En attente" count={pending.length} color="amber" />
                  <MiniCount label="Payés" count={paid.length} color="green" />
                  <MiniCount label="Refusés" count={refused.length} color="red" />
                </div>
              </section>
            </>
          )}

          {section === 'artistes' && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                <div>
                  <h2 className="text-xl font-black">Tous les artistes</h2>
                  <p className="text-sm text-slate-500">
                    Comptes, portefeuilles et état de sécurité.
                  </p>
                </div>
                <SearchBox value={search} onChange={setSearch} />
              </div>

              {artists.length === 0 ? (
                <EmptyState text="Aucun artiste affiché. Si Supabase signale une permission refusée, il faudra ajouter un accès administrateur sécurisé pour cette liste." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead className="bg-[#081426] text-white">
                      <tr>
                        <th className="px-5 py-4">Artiste</th>
                        <th className="px-5 py-4">Contact</th>
                        <th className="px-5 py-4">Inscription</th>
                        <th className="px-5 py-4">Portefeuille</th>
                        <th className="px-5 py-4">Compte</th>
                        <th className="px-5 py-4">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredArtists.map((artist) => {
                        const blocked = isBlocked(artist.id);
                        const balances = walletFor(artist.id);

                        return (
                          <tr key={artist.id} className="hover:bg-slate-50">
                            <td className="px-5 py-4">
                              <p className="font-bold">
                                {artist.full_name || artist.username || 'Artiste'}
                              </p>
                              <p className="text-xs text-slate-400">
                                @{artist.slug || artist.username || shortId(artist.id)}
                              </p>
                            </td>
                            <td className="px-5 py-4">
                              <p>{artist.email || '—'}</p>
                              <p className="text-xs text-slate-400">
                                {artist.phone || '—'}
                              </p>
                            </td>
                            <td className="px-5 py-4">
                              {formatDate(artist.created_at)}
                            </td>
                            <td className="px-5 py-4">
                              {balances.length === 0 ? (
                                <span className="text-slate-400">Aucun solde</span>
                              ) : (
                                balances.map((wallet) => (
                                  <p key={wallet.devise} className="font-bold">
                                    {money(wallet.solde, wallet.devise)}
                                  </p>
                                ))
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                  blocked
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-green-100 text-green-700'
                                }`}
                              >
                                {blocked ? 'Bloqué' : 'Actif'}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <button
                                disabled={busyId === artist.id}
                                onClick={() =>
                                  void changerBlocage(artist.id, !blocked)
                                }
                                className={`rounded-lg px-3 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                                  blocked ? 'bg-green-700' : 'bg-red-700'
                                }`}
                              >
                                {busyId === artist.id
                                  ? 'Patiente…'
                                  : blocked
                                    ? 'Débloquer'
                                    : 'Bloquer'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {section === 'transactions' && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                <div>
                  <h2 className="text-xl font-black">Journal des transactions</h2>
                  <p className="text-sm text-slate-500">
                    Historique des opérations enregistrées.
                  </p>
                </div>
                <SearchBox value={search} onChange={setSearch} />
              </div>

              {transactions.length === 0 ? (
                <EmptyState text="Aucune transaction enregistrée pour le moment." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[950px] text-left text-sm">
                    <thead className="bg-[#081426] text-white">
                      <tr>
                        <th className="px-4 py-4">Référence</th>
                        <th className="px-4 py-4">Client</th>
                        <th className="px-4 py-4">Artiste ID</th>
                        <th className="px-4 py-4">Montant</th>
                        <th className="px-4 py-4">Méthode</th>
                        <th className="px-4 py-4">Date</th>
                        <th className="px-4 py-4">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTransactions.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-4 py-4 font-mono text-xs">
                            {item.provider_reference || shortId(item.id)}
                          </td>
                          <td className="px-4 py-4 font-semibold">
                            {item.sender_name || 'Client'}
                          </td>
                          <td className="px-4 py-4 font-mono text-xs">
                            {shortId(item.artist_id)}
                          </td>
                          <td className="px-4 py-4 font-bold">
                            {item.amount != null
                              ? money(item.amount, item.currency || 'USD')
                              : item.amount_local != null
                                ? money(item.amount_local, item.local_currency || '—')
                                : '—'}
                          </td>
                          <td className="px-4 py-4">
                            {item.payout_method || '—'}
                          </td>
                          <td className="px-4 py-4 whitespace-nowrap">
                            {formatDate(item.created_at)}
                          </td>
                          <td className="px-4 py-4">
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {section === 'retraits' && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black">Journal des retraits</h2>
                    <p className="text-sm text-slate-500">
                      Suivi des demandes et traitement des paiements.
                    </p>
                  </div>
                  <SearchBox value={search} onChange={setSearch} />
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <MiniCount label="En attente" count={pending.length} color="amber" />
                  <MiniCount label="Payés" count={paid.length} color="green" />
                  <MiniCount label="Refusés" count={refused.length} color="red" />
                </div>

                {pendingTotals.length > 0 && (
                  <div className="mt-4 rounded-xl bg-amber-50 p-4">
                    <p className="text-xs font-bold uppercase text-amber-800">
                      Montants en attente par devise
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {pendingTotals.map(([currency, total]) => (
                        <span key={currency} className="font-black text-amber-950">
                          {money(total, currency)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  {(
                    [
                      ['en_attente', `En attente (${pending.length})`],
                      ['paye', `Payés (${paid.length})`],
                      ['refuse', `Refusés (${refused.length})`],
                      ['tous', `Tous (${requests.length})`],
                    ] as [Filter, string][]
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setFilter(id)}
                      className={`rounded-full border px-4 py-2 text-sm font-bold ${
                        filter === id
                          ? 'border-[#081426] bg-[#081426] text-[#FFC800]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredWithdrawals.length === 0 ? (
                <EmptyState text="Aucune demande dans cette catégorie." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-[#081426] text-white">
                      <tr>
                        <th className="px-5 py-4">Artiste</th>
                        <th className="px-5 py-4">Numéro de retrait</th>
                        <th className="px-5 py-4 text-right">Montant</th>
                        <th className="px-5 py-4">Date</th>
                        <th className="px-5 py-4">Statut</th>
                        <th className="px-5 py-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredWithdrawals.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-5 py-4">
                            <p className="font-bold">{item.nom}</p>
                            <p className="text-xs text-slate-400">
                              {shortId(item.artiste_id)}
                            </p>
                          </td>
                          <td className="px-5 py-4 font-mono">
                            {item.numero_retrait}
                          </td>
                          <td className="px-5 py-4 text-right font-black">
                            {money(item.montant, item.devise)}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            {formatDate(item.date)}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS[item.statut]?.color || 'bg-slate-100 text-slate-700'}`}
                            >
                              {STATUS[item.statut]?.label || item.statut}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            {item.statut === 'en_attente' ? (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void act(item, 'pay')}
                                  className="rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                                >
                                  Payer
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void act(item, 'refuse')}
                                  className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50"
                                >
                                  Refuser
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Traité
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {section === 'securite' && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard
                  title="Comptes bloqués"
                  value={String(blockedArtists.length)}
                  detail="Artistes actuellement bloqués"
                  icon="◆"
                  color="red"
                />
                <StatCard
                  title="Interventions enregistrées"
                  value={String(securityLogs.length)}
                  detail="Historique de sécurité"
                  icon="▤"
                  color="blue"
                />
              </div>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-5">
                  <h2 className="text-xl font-black">Comptes bloqués</h2>
                  <p className="text-sm text-slate-500">
                    Un blocage ne supprime ni le compte ni son historique financier.
                  </p>
                </div>

                {blockedArtists.length === 0 ? (
                  <EmptyState text="Aucun compte bloqué actuellement." />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {blockedArtists.map((item) => {
                      const artist = artists.find(
                        (person) => person.id === item.artist_id
                      );

                      return (
                        <div
                          key={item.artist_id}
                          className="flex flex-wrap items-center justify-between gap-4 p-5"
                        >
                          <div>
                            <p className="font-bold">
                              {artist?.full_name ||
                                artist?.username ||
                                shortId(item.artist_id)}
                            </p>
                            <p className="mt-1 text-sm text-red-700">
                              Motif : {item.block_reason || 'Non précisé'}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {item.blocked_at
                                ? formatDate(item.blocked_at)
                                : ''}
                            </p>
                          </div>
                          <button
                            disabled={busyId === item.artist_id}
                            onClick={() =>
                              void changerBlocage(item.artist_id, false)
                            }
                            className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                          >
                            Débloquer
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-5">
                  <h2 className="text-xl font-black">
                    Historique des interventions
                  </h2>
                  <p className="text-sm text-slate-500">
                    Traçabilité des blocages et déblocages.
                  </p>
                </div>

                {securityLogs.length === 0 ? (
                  <EmptyState text="Aucune intervention enregistrée." />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-sm">
                      <thead className="bg-[#081426] text-white">
                        <tr>
                          <th className="px-5 py-4">Action</th>
                          <th className="px-5 py-4">Artiste ID</th>
                          <th className="px-5 py-4">Motif</th>
                          <th className="px-5 py-4">Administrateur ID</th>
                          <th className="px-5 py-4">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {securityLogs.map((log) => (
                          <tr key={log.id}>
                            <td className="px-5 py-4 font-bold">
                              {log.action === 'blocked' ? (
                                <span className="text-red-700">Blocage</span>
                              ) : (
                                <span className="text-green-700">Déblocage</span>
                              )}
                            </td>
                            <td className="px-5 py-4 font-mono text-xs">
                              {shortId(log.artist_id)}
                            </td>
                            <td className="px-5 py-4">
                              {log.reason || '—'}
                            </td>
                            <td className="px-5 py-4 font-mono text-xs">
                              {log.performed_by
                                ? shortId(log.performed_by)
                                : '—'}
                            </td>
                            <td className="px-5 py-4 whitespace-nowrap">
                              {formatDate(log.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {section === 'identite' && (
            <section className="space-y-4">
              <div>
                <h2 className="text-xl font-black">
                  Vérifications d’identité
                </h2>
                <p className="text-sm text-slate-500">
                  Contrôle des documents envoyés par les artistes.
                </p>
              </div>

              {verifications.length === 0 && (
                <EmptyState text="Aucune demande de vérification." />
              )}

              {verifications.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold">
                        Artiste : {shortId(item.artiste_id)}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Numéro demandé : {item.nouveau_numero || 'Non précisé'}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {formatDate(item.date)}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold">
                      {item.statut}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-3">
                    {[
                      ['CNI Recto', item.cni_recto_url],
                      ['CNI Verso', item.cni_verso_url],
                      ['Selfie avec CNI', item.selfie_url],
                    ].map(([label, url]: any) => (
                      <a
                        key={label}
                        href={url || '#'}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(event) => {
                          if (!url) {
                            event.preventDefault();
                            setError('Document indisponible ou accès refusé.');
                          }
                        }}
                        className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700 underline"
                      >
                        {label}
                      </a>
                    ))}
                  </div>

                  {item.statut === 'en_attente' && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        disabled={busyId === item.id}
                        onClick={() =>
                          void traiterIdentite(item.id, 'approuve')
                        }
                        className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                      >
                        Approuver
                      </button>
                      <button
                        disabled={busyId === item.id}
                        onClick={() =>
                          void traiterIdentite(item.id, 'refuse')
                        }
                        className="rounded-lg bg-red-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                      >
                        Refuser
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  detail,
  icon,
  color,
}: {
  title: string;
  value: string;
  detail: string;
  icon: string;
  color: 'blue' | 'purple' | 'orange' | 'red';
}) {
  const styles = {
    blue: 'bg-blue-50 text-blue-700',
    purple: 'bg-purple-50 text-purple-700',
    orange: 'bg-orange-50 text-orange-700',
    red: 'bg-red-50 text-red-700',
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-500">{title}</p>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${styles[color]}`}>
          {icon}
        </span>
      </div>
      <p className="mt-4 text-3xl font-black">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>
    </div>
  );
}

function MiniCount({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: 'amber' | 'green' | 'red';
}) {
  const styles = {
    amber: 'bg-amber-50 text-amber-800',
    green: 'bg-green-50 text-green-800',
    red: 'bg-red-50 text-red-800',
  };

  return (
    <div className={`rounded-xl p-4 ${styles[color]}`}>
      <p className="text-xs font-bold uppercase">{label}</p>
      <p className="mt-2 text-2xl font-black">{count}</p>
    </div>
  );
}

function SearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder="Rechercher…"
      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-blue-500 sm:w-64"
    />
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="p-10 text-center text-sm text-slate-500">
      {text}
    </div>
  );
}
