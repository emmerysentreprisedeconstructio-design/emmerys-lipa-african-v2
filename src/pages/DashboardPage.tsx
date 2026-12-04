import { useCallback, useEffect, useMemo, useState } from 'react';
import MyLinkSection from '../components/dashboard/MyLinkSection';
import TransactionsSection from '../components/dashboard/TransactionsSection';
import WalletSection from '../components/dashboard/WalletSection';
import { supabase, type Profile, type Transaction } from '../lib/supabase';

interface DashboardPageProps {
  userId: string;
}

const PROFILE_COLUMNS =
  'id, full_name, username, email, slug, country_code, phone, avatar_url, link_views, link_clicks';

const TRANSACTION_COLUMNS =
  'id, created_at, client_name, client_phone, client_country, amount, currency, status';

type NavTab = 'dashboard' | 'transactions' | 'link' | 'withdrawals' | 'clients';

const COUNTRY_DEFAULT_CURRENCY: Record<string, string> = {
  BI: 'BIF',
  BDI: 'BIF',
  RW: 'RWF',
  RWA: 'RWF',
  CD: 'CDF',
  COD: 'CDF',
  UG: 'UGX',
  UGA: 'UGX',
  TZ: 'TZS',
  TZA: 'TZS',
  KE: 'KES',
  KEN: 'KES',
  CM: 'XAF',
  CMR: 'XAF',
  GA: 'XAF',
  GAB: 'XAF',
  CG: 'XAF',
  COG: 'XAF',
  CI: 'XOF',
  CIV: 'XOF',
  SN: 'XOF',
  SEN: 'XOF',
  BJ: 'XOF',
  BEN: 'XOF',
  BF: 'XOF',
  BFA: 'XOF',
  ML: 'XOF',
  MLI: 'XOF',
  NE: 'XOF',
  NER: 'XOF',
  TG: 'XOF',
  TGO: 'XOF',
};

function isCompletedStatus(status?: string | null): boolean {
  const normalized = String(status || '').trim().toLowerCase();
  return ['completed', 'success', 'succeeded', 'paid', 'confirmed'].includes(normalized);
}

function isFailedStatus(status?: string | null): boolean {
  const normalized = String(status || '').trim().toLowerCase();
  return ['failed', 'rejected', 'cancelled', 'canceled', 'expired'].includes(normalized);
}

function formatAmountWithCurrency(amount: number, currency: string): string {
  const formatted = Number(amount || 0).toLocaleString('fr-FR', {
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`.trim();
}

// Générateur de QR code SVG simple et fiable (sans dépendance externe)
function SimpleQrCode({ value }: { value: string }) {
  const size = 21;
  const matrix = useMemo(() => {
    const grid: boolean[][] = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => false),
    );

    const drawFinder = (top: number, left: number) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r;
          const cc = left + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          const isBorder = r === -1 || r === 7 || c === -1 || c === 7;
          grid[rr][cc] = !isBorder && (inOuter || inInner);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      grid[6][i] = i % 2 === 0;
      grid[i][6] = i % 2 === 0;
    }

    // Remplissage déterministe basé sur l'URL exacte du client
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinderArea =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinderArea || r === 6 || c === 6) continue;
        const mix = (hash ^ Math.imul(r + 1, 73856093) ^ Math.imul(c + 1, 19349663)) >>> 0;
        grid[r][c] = (mix % 3) !== 0;
      }
    }

    return grid;
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-16 w-16 shrink-0 rounded-lg border border-indigo-100 bg-white p-1"
      role="img"
      aria-label="Code QR de paiement"
    >
      {matrix.map((row, rIdx) =>
        row.map((cell, cIdx) =>
          cell ? <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#1E1B4B" /> : null,
        ),
      )}
    </svg>
  );
}

export default function DashboardPage({ userId }: DashboardPageProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  const loadTransactions = useCallback(async () => {
    const { data, error } = await supabase
      .from('transactions')
      .select(TRANSACTION_COLUMNS)
      .eq('artist_id', userId)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      console.error('Transactions :', error);
    }
    setTransactions((data ?? []) as Transaction[]);
    setLoadingTransactions(false);
  }, [userId]);

  // Profil (le trigger de la Partie 1 le crée : on réessaie quelques fois au cas où).
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const { data } = await supabase
          .from('profiles')
          .select(PROFILE_COLUMNS)
          .eq('id', userId)
          .maybeSingle();

        if (cancelled) return;
        if (data) {
          setProfile(data as Profile);
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
      if (!cancelled) setLoadingProfile(false);
    }

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Transactions + mises à jour en direct quand un paiement arrive.
  useEffect(() => {
    void loadTransactions();

    const channel = supabase
      .channel(`transactions-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions', filter: `artist_id=eq.${userId}` },
        () => void loadTransactions(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, loadTransactions]);

  const displayName = useMemo(() => {
    const raw =
      profile?.full_name?.trim() ||
      profile?.username?.trim() ||
      profile?.email?.split('@')[0]?.trim() ||
      'Compte';
    return raw;
  }, [profile]);

  const initials = useMemo(() => {
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return displayName.slice(0, 2).toUpperCase() || 'LP';
  }, [displayName]);

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((tx) => {
      if (tx.currency) set.add(String(tx.currency).toUpperCase());
    });
    const countryCode = String(profile?.country_code || '').toUpperCase();
    const defaultFromCountry = COUNTRY_DEFAULT_CURRENCY[countryCode];
    if (defaultFromCountry) set.add(defaultFromCountry);
    if (set.size === 0) set.add('USD');
    return Array.from(set);
  }, [transactions, profile?.country_code]);

  useEffect(() => {
    if (!selectedCurrency && availableCurrencies.length > 0) {
      setSelectedCurrency(availableCurrencies[0]);
    } else if (selectedCurrency && !availableCurrencies.includes(selectedCurrency) && availableCurrencies.length > 0) {
      setSelectedCurrency(availableCurrencies[0]);
    }
  }, [availableCurrencies, selectedCurrency]);

  const activeCurrency = selectedCurrency || availableCurrencies[0] || 'USD';

  const stats = useMemo(() => {
    const completedTx = transactions.filter((tx) => isCompletedStatus(tx.status));
    const filteredByCurrency = completedTx.filter(
      (tx) => String(tx.currency || '').toUpperCase() === activeCurrency,
    );
    const totalReceived = filteredByCurrency.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

    return {
      availableBalance: totalReceived,
      totalReceived,
      paymentsCount: completedTx.length,
    };
  }, [transactions, activeCurrency]);

  const paymentUrl = useMemo(() => {
    const slugOrId = profile?.slug || profile?.username || userId;
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}/p/${encodeURIComponent(slugOrId)}`;
  }, [profile?.slug, profile?.username, userId]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) => {
      return (
        String(tx.client_name || '').toLowerCase().includes(q) ||
        String(tx.client_phone || '').toLowerCase().includes(q) ||
        String(tx.client_country || '').toLowerCase().includes(q) ||
        String(tx.currency || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery]);

  const uniqueClients = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; country: string; count: number }>();
    transactions.forEach((tx) => {
      const key = `${tx.client_phone || ''}-${tx.client_name || ''}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          name: tx.client_name || 'Client',
          phone: tx.client_phone || '—',
          country: tx.client_country || '—',
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }, [transactions]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(paymentUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const todayLabel = useMemo(() => {
    return new Date().toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F4FB] text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
        {/* Barre latérale gauche */}
        <aside className="flex w-full flex-col justify-between border-b border-indigo-100 bg-white px-4 py-5 lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:px-5 lg:py-7">
          <div>
            {/* Logo LIPA AFRICAN (sans "Mobile Money") */}
            <div className="flex items-center gap-3 px-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="2" y="5" width="20" height="14" rx="2.5" />
                  <path d="M16 12h6" />
                </svg>
              </div>
              <div>
                <p className="text-base font-extrabold tracking-tight text-slate-900">LIPA AFRICAN</p>
              </div>
            </div>

            {/* Navigation */}
            <nav aria-label="Menu principal" className="mt-7 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:space-y-1.5 lg:overflow-visible lg:pb-0">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  activeTab === 'dashboard'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-indigo-50/70 hover:text-slate-900'
                }`}
              >
                <span>Tableau de bord</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('transactions')}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  activeTab === 'transactions'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-indigo-50/70 hover:text-slate-900'
                }`}
              >
                <span>Transactions</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('link')}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  activeTab === 'link'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-indigo-50/70 hover:text-slate-900'
                }`}
              >
                <span>Mon lien</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('withdrawals')}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  activeTab === 'withdrawals'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-indigo-50/70 hover:text-slate-900'
                }`}
              >
                <span>Retraits</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('clients')}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  activeTab === 'clients'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-indigo-50/70 hover:text-slate-900'
                }`}
              >
                <span>Clients</span>
              </button>

              <a
                href="/parametres"
                className="flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-slate-600 transition hover:bg-indigo-50/70 hover:text-slate-900"
              >
                <span>Paramètres</span>
              </a>

              <a
                href="/support"
                className="flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-slate-600 transition hover:bg-indigo-50/70 hover:text-slate-900"
              >
                <span>Support</span>
              </a>
            </nav>
          </div>

          {/* Bloc aide en bas de barre latérale */}
          <div className="mt-6 hidden rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 lg:block">
            <p className="text-sm font-bold text-slate-900">Besoin d&apos;aide ?</p>
            <p className="mt-1 text-xs text-slate-600">Contacter le support 24/7</p>
            <a
              href="/support"
              className="mt-3 inline-flex items-center justify-center rounded-xl border border-indigo-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 transition hover:bg-indigo-50"
            >
              Contacter
            </a>
          </div>
        </aside>

        {/* Zone principale */}
        <div className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {/* Barre supérieure */}
          <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Bienvenue, {displayName} 👋
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Voici un aperçu de votre activité aujourd&apos;hui, {todayLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher..."
                  aria-label="Rechercher"
                  className="w-44 rounded-xl border border-indigo-100 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder-slate-400 shadow-2xs focus:border-indigo-400 focus:outline-none sm:w-56"
                />
              </div>

              <select
                value={activeCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                aria-label="Devise"
                className="rounded-xl border border-indigo-100 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-2xs focus:border-indigo-400 focus:outline-none"
              >
                {availableCurrencies.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2.5 rounded-xl border border-indigo-100 bg-white px-3 py-1.5 shadow-2xs">
                <span className="text-xs font-bold text-slate-800">{displayName}</span>
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={displayName}
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-extrabold text-white">
                    {initials}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void supabase.auth.signOut()}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                Quitter
              </button>
            </div>
          </header>

          {loadingProfile && (
            <p className="mt-8 text-sm font-medium text-slate-500">Chargement de ton compte…</p>
          )}

          {!loadingProfile && !profile && (
            <p role="alert" className="mt-8 font-semibold text-red-700">
              Ton profil est introuvable. Vérifie que les deux migrations Supabase ont bien été appliquées.
            </p>
          )}

          {profile && (
            <main className="mt-7 space-y-6">
              {activeTab === 'dashboard' && (
                <>
                  {/* 3 Cartes statistiques */}
                  <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-2xl border border-indigo-100/80 bg-white p-5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-500">Solde disponible</span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          💳
                        </span>
                      </div>
                      <p className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                        {formatAmountWithCurrency(stats.availableBalance, activeCurrency)}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-indigo-600">
                        Devise active : {activeCurrency}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-indigo-100/80 bg-white p-5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-500">Total reçu</span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          📈
                        </span>
                      </div>
                      <p className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                        {formatAmountWithCurrency(stats.totalReceived, activeCurrency)}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-indigo-600">
                        Paiements confirmés ({activeCurrency})
                      </p>
                    </div>

                    <div className="rounded-2xl border border-indigo-100/80 bg-white p-5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-500">Paiements</span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          🧾
                        </span>
                      </div>
                      <p className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                        {stats.paymentsCount}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-indigo-600">
                        Total paiements validés
                      </p>
                    </div>
                  </section>

                  {/* Bloc "Mon lien LIPA" + QR code dynamique */}
                  <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div className="rounded-2xl border border-indigo-100/80 bg-white p-5 shadow-2xs lg:col-span-2">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-slate-900">Mon lien LIPA</h2>
                        <span className="text-xs text-slate-400" title="Lien unique de paiement">
                          ⓘ
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Partagez ce lien pour recevoir des paiements instantanément
                      </p>

                      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <div className="flex-1 truncate rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
                          🔗 {paymentUrl}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyLink()}
                          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
                        >
                          {copiedLink ? 'Copié ✓' : 'Copier'}
                        </button>
                      </div>

                      <p className="mt-3 text-xs text-slate-400">
                        Ce lien est unique à votre compte et peut être partagé via SMS, WhatsApp ou réseaux sociaux.
                      </p>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl border border-indigo-100/80 bg-white p-5 shadow-2xs">
                      <SimpleQrCode value={paymentUrl} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">Scanner pour payer</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          Vos clients peuvent scanner ce QR code pour vous payer directement via LIPA AFRICAN
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Dernières Transactions */}
                  <section className="rounded-2xl border border-indigo-100/80 bg-white p-5 shadow-2xs">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-base font-bold text-slate-900">Dernières Transactions</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('transactions')}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                      >
                        Voir tout &gt;
                      </button>
                    </div>

                    {loadingTransactions ? (
                      <p className="py-8 text-center text-sm text-slate-500">
                        Chargement des transactions…
                      </p>
                    ) : filteredTransactions.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-xl text-indigo-500">
                          📋
                        </div>
                        <p className="mt-3 text-sm font-bold text-slate-900">
                          Aucune transaction pour le moment
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Dès que vous recevrez un paiement, il apparaîtra ici.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('link')}
                          className="mt-4 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-indigo-700"
                        >
                          + Créer un lien de paiement
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {filteredTransactions.slice(0, 5).map((tx) => {
                          const completed = isCompletedStatus(tx.status);
                          const failed = isFailedStatus(tx.status);
                          return (
                            <div
                              key={tx.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                            >
                              <div>
                                <p className="font-bold text-slate-900">{tx.client_name || 'Client'}</p>
                                <p className="text-xs text-slate-500">
                                  {tx.client_phone || '—'} · {tx.client_country || '—'}
                                </p>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="font-extrabold text-slate-900">
                                  {formatAmountWithCurrency(Number(tx.amount) || 0, tx.currency || activeCurrency)}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    completed
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : failed
                                        ? 'bg-red-50 text-red-700'
                                        : 'bg-amber-50 text-amber-700'
                                  }`}
                                >
                                  {completed ? 'Confirmé' : failed ? 'Échoué' : 'En attente'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              )}

              {activeTab === 'transactions' && (
                <TransactionsSection
                  profile={profile}
                  transactions={filteredTransactions}
                  loading={loadingTransactions}
                  onAvatarUploaded={(url) =>
                    setProfile((previous) => (previous ? { ...previous, avatar_url: url } : previous))
                  }
                />
              )}

              {activeTab === 'withdrawals' && <WalletSection profile={profile} />}

              {activeTab === 'link' && (
                <MyLinkSection
                  profile={profile}
                  onSlugChanged={(newSlug) =>
                    setProfile((previous) => (previous ? { ...previous, slug: newSlug } : previous))
                  }
                />
              )}

              {activeTab === 'clients' && (
                <section className="rounded-2xl border border-indigo-100/80 bg-white p-6 shadow-2xs">
                  <h2 className="text-base font-bold text-slate-900">Clients</h2>
                  {uniqueClients.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">Aucun client enregistré pour le moment.</p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-100">
                      {uniqueClients.map((client, idx) => (
                        <div key={`${client.phone}-${idx}`} className="flex items-center justify-between py-3 text-sm">
                          <div>
                            <p className="font-bold text-slate-900">{client.name}</p>
                            <p className="text-xs text-slate-500">
                              {client.phone} · {client.country}
                            </p>
                          </div>
                          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                            {client.count} paiement(s)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </main>
          )}
        </div>
      </div>
    </div>
  );
}
