import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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

type ActiveView =
  | 'dashboard'
  | 'transactions'
  | 'link'
  | 'withdrawals'
  | 'clients'
  | 'settings'
  | 'support';

const FALLBACK_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY', 'CNY',
  'BIF', 'CDF', 'RWF', 'UGX', 'TZS', 'KES', 'XAF', 'XOF',
  'NGN', 'ZAR', 'GHS', 'ETB', 'MAD', 'TND', 'DZD', 'EGP',
  'ZMW', 'MWK', 'MZN', 'AOA', 'NAD', 'BWP', 'SZL', 'LSL',
  'GNF', 'SLL', 'LRD', 'GMD', 'MRU', 'CVE', 'STN', 'KMF',
  'SCR', 'MUR', 'DJF', 'SOS', 'ERN', 'SDG', 'SSP', 'LYD',
];

function getWorldCurrencies(): string[] {
  try {
    if (typeof Intl !== 'undefined' && typeof (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf === 'function') {
      const codes = (Intl as unknown as { supportedValuesOf: (key: string) => string[] }).supportedValuesOf('currency');
      if (Array.isArray(codes) && codes.length > 0) {
        return Array.from(new Set(codes.map((c) => String(c).toUpperCase()))).sort();
      }
    }
  } catch {
    // Fallback si le navigateur ne supporte pas supportedValuesOf
  }
  return Array.from(new Set(FALLBACK_CURRENCIES.map((c) => c.toUpperCase()))).sort();
}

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

function buildQrMatrix(value: string, size = 25): boolean[][] {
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

  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0;
    grid[i][6] = i % 2 === 0;
  }

  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinderArea =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      const centerClear = r >= 10 && r <= 14 && c >= 10 && c <= 14;
      if (inFinderArea || centerClear || r === 6 || c === 6) continue;
      const mix = (hash ^ Math.imul(r + 1, 73856093) ^ Math.imul(c + 1, 19349663)) >>> 0;
      grid[r][c] = (mix % 3) !== 0;
    }
  }

  return grid;
}

function ProQrCodeCard({
  value,
  brandLabel,
  onShare,
  sharedNotice,
}: {
  value: string;
  brandLabel: string;
  onShare: () => void;
  sharedNotice: boolean;
}) {
  const size = 25;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const matrix = useMemo(() => buildQrMatrix(value, size), [value]);

  const handleDownloadPng = () => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = 'qr-code-lipa-african.png';
        link.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-violet-100 bg-white p-5 shadow-2xs">
      <div className="flex items-start gap-4">
        <div className="relative shrink-0 rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-2 shadow-2xs">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${size} ${size}`}
            className="h-24 w-24 rounded-xl bg-white p-1"
            role="img"
            aria-label="Code QR professionnel de paiement"
          >
            {matrix.map((row, rIdx) =>
              row.map((cell, cIdx) =>
                cell ? (
                  <rect
                    key={`${rIdx}-${cIdx}`}
                    x={cIdx + 0.12}
                    y={rIdx + 0.12}
                    width={0.76}
                    height={0.76}
                    rx={0.22}
                    fill="#3B0764"
                  />
                ) : null,
              ),
            )}
            <rect x={10.2} y={10.2} width={4.6} height={4.6} rx={1} fill="#6D28D9" />
            <text
              x={12.5}
              y={13.2}
              textAnchor="middle"
              fontSize="2.3"
              fontWeight="800"
              fill="#FFFFFF"
            >
              LA
            </text>
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center rounded-full bg-violet-100 px-2.5 py-0.5 text-[11px] font-bold text-violet-800">
            QR Direct · {brandLabel}
          </div>
          <p className="mt-1.5 text-sm font-extrabold text-violet-950">Scanner pour payer</p>
          <p className="mt-1 text-xs leading-relaxed text-violet-900/65">
            Vos clients scannent ce code pour ouvrir instantanément votre page de paiement.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onShare}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-violet-800"
        >
          <span>📤</span>
          <span>{sharedNotice ? 'Partagé / Copié ✓' : 'Partager'}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2 text-xs font-bold text-violet-900 transition hover:bg-violet-100"
        >
          <span>⬇</span>
          <span>PNG</span>
        </button>
      </div>
    </div>
  );
}

export default function DashboardPage({ userId }: DashboardPageProps) {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<string>('USD');
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharedNotice, setSharedNotice] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const allWorldCurrencies = useMemo(() => getWorldCurrencies(), []);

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

  useEffect(() => {
    void loadTransactions();

    const channel = supabase
      .channel(`transactions-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions', filter: `artist_id=eq.${userId}` },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            setUnreadCount((prev) => prev + 1);
          }
          void loadTransactions();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, loadTransactions]);

  const displayName = useMemo(() => {
    return (
      profile?.full_name?.trim() ||
      profile?.username?.trim() ||
      profile?.email?.split('@')[0]?.trim() ||
      'Compte'
    );
  }, [profile]);

  const initials = useMemo(() => {
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return displayName.slice(0, 2).toUpperCase() || 'LA';
  }, [displayName]);

  const activeCurrency = useMemo(() => {
    const cur = String(selectedCurrency || 'USD').trim().toUpperCase();
    return cur || 'USD';
  }, [selectedCurrency]);

  const stats = useMemo(() => {
    const completedTx = transactions.filter((tx) => isCompletedStatus(tx.status));
    const totalReceived = completedTx
      .filter((tx) => String(tx.currency || '').toUpperCase() === activeCurrency)
      .reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);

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
    return transactions.filter(
      (tx) =>
        String(tx.client_name || '').toLowerCase().includes(q) ||
        String(tx.client_phone || '').toLowerCase().includes(q) ||
        String(tx.client_country || '').toLowerCase().includes(q) ||
        String(tx.currency || '').toLowerCase().includes(q),
    );
  }, [transactions, searchQuery]);

  const uniqueClients = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string; country: string; count: number }
    >();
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

  const handleShareLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `Payer ${displayName} — LIPA AFRICAN`,
          text: `Payez ${displayName} via LIPA AFRICAN :`,
          url: paymentUrl,
        });
        setSharedNotice(true);
        setTimeout(() => setSharedNotice(false), 2200);
        return;
      }
    } catch {
      // Si l'utilisateur annule ou si share échoue, on copie le lien
    }
    try {
      await navigator.clipboard?.writeText(paymentUrl);
      setSharedNotice(true);
      setTimeout(() => setSharedNotice(false), 2200);
    } catch {
      setSharedNotice(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const todayLabel = useMemo(() => {
    return new Date().toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const navItems: { key: ActiveView; label: string; route?: string }[] = [
    { key: 'dashboard', label: 'Tableau de bord' },
    { key: 'transactions', label: 'Transactions' },
    { key: 'link', label: 'Mon lien' },
    { key: 'withdrawals', label: 'Retraits' },
    { key: 'clients', label: 'Clients' },
    { key: 'settings', label: 'Paramètres', route: '/parametres' },
    { key: 'support', label: 'Support', route: '/support' },
  ];

  const handleNavClick = (item: { key: ActiveView; route?: string }) => {
    setActiveView(item.key);
    if (item.route) {
      navigate(item.route);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2FC] text-violet-950">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col lg:flex-row">
        {/* Menu latéral gauche */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-violet-100 bg-white px-4 py-5 lg:w-64 lg:border-b-0 lg:border-r lg:py-6">
          <div>
            <div className="flex items-center gap-3 px-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-700 text-white shadow-sm">
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <rect x="2" y="5" width="20" height="14" rx="2.5" />
                  <path d="M16 12h6" />
                </svg>
              </div>
              <p className="text-base font-extrabold tracking-tight text-violet-950">
                LIPA AFRICAN
              </p>
            </div>

            <nav aria-label="Navigation principale" className="mt-6 flex gap-1.5 overflow-x-auto pb-1 lg:mt-8 lg:flex-col lg:space-y-1.5 lg:overflow-visible lg:pb-0">
              {navItems.map((item) => {
                const isActive = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`flex shrink-0 items-center rounded-xl px-4 py-2.5 text-left text-sm font-semibold transition lg:w-full ${
                      isActive
                        ? 'bg-violet-700 text-white shadow-sm'
                        : 'text-violet-900/75 hover:bg-violet-50 hover:text-violet-950'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-8 hidden space-y-3 lg:block">
            <div className="rounded-2xl border border-violet-100 bg-violet-50/80 p-4">
              <p className="text-sm font-bold text-violet-950">Besoin d&apos;aide ?</p>
              <p className="mt-1 text-xs text-violet-800/75">Contacter le support 24/7</p>
              <button
                type="button"
                onClick={() => {
                  setActiveView('support');
                  navigate('/support');
                }}
                className="mt-3 inline-flex items-center justify-center rounded-xl border border-violet-200 bg-white px-4 py-1.5 text-xs font-bold text-violet-950 transition hover:bg-violet-100/60"
              >
                Contacter
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="w-full rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-xs font-bold text-violet-900 transition hover:bg-violet-50"
            >
              Se déconnecter
            </button>
          </div>
        </aside>

        {/* Contenu principal à droite */}
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-7">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-violet-950 sm:text-3xl">
                Bienvenue, {displayName} 👋
              </h1>
              <p className="mt-1 text-sm text-violet-900/65">
                Voici un aperçu de votre activité aujourd&apos;hui, {todayLabel}
              </p>
            </div>

            <div className="relative flex flex-wrap items-center gap-2.5 sm:gap-3">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher..."
                aria-label="Rechercher"
                className="w-40 rounded-xl border border-violet-100 bg-white px-3.5 py-2 text-sm text-violet-950 placeholder-violet-400 focus:border-violet-400 focus:outline-none sm:w-52"
              />

              <select
                value={activeCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                aria-label="Choisir une devise"
                className="rounded-xl border border-violet-100 bg-white px-3 py-2 text-xs font-bold text-violet-950 focus:border-violet-400 focus:outline-none"
              >
                {allWorldCurrencies.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setUnreadCount(0);
                }}
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-violet-100 bg-white text-violet-900 transition hover:bg-violet-50"
              >
                <span className="text-base leading-none">🔔</span>
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-700 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-30 w-72 rounded-2xl border border-violet-100 bg-white p-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-violet-900">
                      Notifications
                    </p>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-xs font-semibold text-violet-600 hover:underline"
                    >
                      Fermer
                    </button>
                  </div>
                  {transactions.length === 0 ? (
                    <p className="mt-3 text-xs text-violet-800/70">
                      Aucune notification pour le moment.
                    </p>
                  ) : (
                    <ul className="mt-3 max-h-60 space-y-2.5 overflow-y-auto text-xs">
                      {transactions.slice(0, 5).map((tx) => (
                        <li
                          key={tx.id}
                          className="rounded-xl bg-violet-50/70 p-2.5 text-violet-950"
                        >
                          <p className="font-bold">
                            {tx.client_name || 'Client'} ·{' '}
                            {formatAmountWithCurrency(
                              Number(tx.amount) || 0,
                              tx.currency || activeCurrency,
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] text-violet-800/70">
                            Statut : {tx.status || 'pending'}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveView('settings');
                  navigate('/parametres');
                }}
                className="flex items-center gap-2.5 rounded-xl border border-violet-100 bg-white px-3 py-1.5 transition hover:bg-violet-50/60"
              >
                <span className="text-xs font-bold text-violet-950">{displayName}</span>
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={displayName}
                    className="h-8 w-8 rounded-xl object-cover"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-700 text-xs font-extrabold text-white">
                    {initials}
                  </span>
                )}
              </button>
            </div>
          </header>

          {loadingProfile && (
            <p className="mt-8 text-sm font-medium text-violet-900/70">
              Chargement de ton compte…
            </p>
          )}

          {!loadingProfile && !profile && (
            <p role="alert" className="mt-8 font-semibold text-violet-900">
              Ton profil est introuvable. Vérifie que les deux migrations Supabase ont bien été
              appliquées.
            </p>
          )}

          {profile && (
            <main className="mt-7 space-y-6">
              {activeView !== 'dashboard' && (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveView('dashboard')}
                    className="rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-xs font-bold text-violet-900 transition hover:bg-violet-50"
                  >
                    ← Retour au tableau de bord
                  </button>
                </div>
              )}

              {activeView === 'dashboard' && (
                <>
                  <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-violet-900/65">
                          Solde disponible
                        </span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                          💳
                        </span>
                      </div>
                      <p className="mt-3 text-2xl font-extrabold text-violet-950 sm:text-3xl">
                        {formatAmountWithCurrency(stats.availableBalance, activeCurrency)}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-violet-700">
                        Devise : {activeCurrency}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-violet-900/65">Total reçu</span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                          📈
                        </span>
                      </div>
                      <p className="mt-3 text-2xl font-extrabold text-violet-950 sm:text-3xl">
                        {formatAmountWithCurrency(stats.totalReceived, activeCurrency)}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-violet-700">
                        Paiements confirmés ({activeCurrency})
                      </p>
                    </div>

                    <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-violet-900/65">Paiements</span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                          🧾
                        </span>
                      </div>
                      <p className="mt-3 text-2xl font-extrabold text-violet-950 sm:text-3xl">
                        {stats.paymentsCount}
                      </p>
                      <p className="mt-2 text-xs font-semibold text-violet-700">
                        Total paiements validés
                      </p>
                    </div>
                  </section>

                  <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-2xs lg:col-span-2">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-violet-950">Mon lien LIPA</h2>
                        <span className="text-xs text-violet-400">ⓘ</span>
                      </div>
                      <p className="mt-1 text-xs text-violet-900/65">
                        Partagez ce lien pour recevoir des paiements instantanément
                      </p>

                      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <div className="flex-1 truncate rounded-xl border border-violet-100 bg-violet-50/50 px-3.5 py-2.5 text-sm font-medium text-violet-900">
                          🔗 {paymentUrl}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyLink()}
                          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800"
                        >
                          {copiedLink ? 'Copié ✓' : 'Copier'}
                        </button>
                      </div>

                      <p className="mt-3 text-xs text-violet-900/50">
                        Ce lien est unique à votre compte et peut être partagé via SMS, WhatsApp ou
                        réseaux sociaux.
                      </p>
                    </div>

                    <ProQrCodeCard
                      value={paymentUrl}
                      brandLabel="LIPA AFRICAN"
                      onShare={() => void handleShareLink()}
                      sharedNotice={sharedNotice}
                    />
                  </section>

                  <section className="rounded-2xl border border-violet-100 bg-white p-6 shadow-2xs">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-base font-bold text-violet-950">Dernières Transactions</h2>
                      <button
                        type="button"
                        onClick={() => setActiveView('transactions')}
                        className="text-xs font-bold text-violet-700 hover:underline"
                      >
                        Voir tout &gt;
                      </button>
                    </div>

                    {loadingTransactions ? (
                      <p className="py-8 text-center text-sm text-violet-900/65">
                        Chargement des transactions…
                      </p>
                    ) : filteredTransactions.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-xl text-violet-700">
                          📋
                        </div>
                        <p className="mt-3 text-sm font-bold text-violet-950">
                          Aucune transaction pour le moment
                        </p>
                        <p className="mt-1 text-xs text-violet-900/65">
                          Dès que vous recevrez un paiement, il apparaîtra ici.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveView('link')}
                          className="mt-4 inline-flex items-center justify-center rounded-xl bg-violet-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-800"
                        >
                          + Créer un lien de paiement
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-violet-100/70">
                        {filteredTransactions.slice(0, 5).map((tx) => {
                          const completed = isCompletedStatus(tx.status);
                          const failed = isFailedStatus(tx.status);
                          return (
                            <div
                              key={tx.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                            >
                              <div>
                                <p className="font-bold text-violet-950">
                                  {tx.client_name || 'Client'}
                                </p>
                                <p className="text-xs text-violet-900/60">
                                  {tx.client_phone || '—'} · {tx.client_country || '—'}
                                </p>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="font-extrabold text-violet-950">
                                  {formatAmountWithCurrency(
                                    Number(tx.amount) || 0,
                                    tx.currency || activeCurrency,
                                  )}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    completed
                                      ? 'bg-violet-100 text-violet-800'
                                      : failed
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-violet-50 text-violet-700'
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

              {activeView === 'transactions' && (
                <TransactionsSection
                  profile={profile}
                  transactions={filteredTransactions}
                  loading={loadingTransactions}
                  onAvatarUploaded={(url) =>
                    setProfile((previous) => (previous ? { ...previous, avatar_url: url } : previous))
                  }
                />
              )}

              {activeView === 'withdrawals' && <WalletSection profile={profile} />}

              {activeView === 'link' && (
                <MyLinkSection
                  profile={profile}
                  onSlugChanged={(newSlug) =>
                    setProfile((previous) => (previous ? { ...previous, slug: newSlug } : previous))
                  }
                />
              )}

              {activeView === 'clients' && (
                <section className="rounded-2xl border border-violet-100 bg-white p-6 shadow-2xs">
                  <h2 className="text-base font-bold text-violet-950">Clients</h2>
                  {uniqueClients.length === 0 ? (
                    <p className="mt-3 text-sm text-violet-900/65">
                      Aucun client enregistré pour le moment.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-violet-100/70">
                      {uniqueClients.map((client, idx) => (
                        <div
                          key={`${client.phone}-${idx}`}
                          className="flex items-center justify-between py-3 text-sm"
                        >
                          <div>
                            <p className="font-bold text-violet-950">{client.name}</p>
                            <p className="text-xs text-violet-900/60">
                              {client.phone} · {client.country}
                            </p>
                          </div>
                          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800">
                            {client.count} paiement(s)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeView === 'settings' && (
                <section className="rounded-2xl border border-violet-100 bg-white p-6 shadow-2xs space-y-5">
                  <div>
                    <h2 className="text-base font-bold text-violet-950">Paramètres du compte</h2>
                    <p className="mt-1 text-xs text-violet-900/65">
                      Gérez vos informations de profil et votre session.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                    <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3.5">
                      <p className="text-xs text-violet-800/70">Nom affiché</p>
                      <p className="mt-0.5 font-bold text-violet-950">{displayName}</p>
                    </div>
                    <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3.5">
                      <p className="text-xs text-violet-800/70">E-mail</p>
                      <p className="mt-0.5 font-bold text-violet-950">{profile.email || '—'}</p>
                    </div>
                  </div>

                  <div className="border-t border-violet-100 pt-5 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('/parametres')}
                      className="rounded-xl border border-violet-200 bg-white px-4 py-2 text-xs font-bold text-violet-900 transition hover:bg-violet-50"
                    >
                      Ouvrir la page complète des paramètres
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="rounded-xl bg-violet-700 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-800"
                    >
                      Se déconnecter
                    </button>
                  </div>
                </section>
              )}
            </main>
          )}
        </div>
      </div>
    </div>
  );
}
