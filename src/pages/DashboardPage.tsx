import { useCallback, useEffect, useState } from 'react';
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

export default function DashboardPage({ userId }: DashboardPageProps) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);

  const loadTransactions = useCallback(async () => {
    const { data, error } = await supabase
      .from('transactions')
      .select(TRANSACTION_COLUMNS)
      .eq('artist_id', userId)
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) console.error('Transactions :', error);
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

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#0B0B0B]">
      <header className="sticky top-0 z-40 border-b-4 border-[#FFC800] bg-[#0B0B0B]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <p className="text-2xl font-black tracking-wide text-[#FFC800]">LIPA</p>
          <nav aria-label="Sections" className="flex items-center gap-1 sm:gap-3">
            <a href="/parametres" className="rounded-lg px-2.5 py-2 text-sm font-bold text-white hover:bg-white/10">Paramètres</a>
            <a href="/support" className="rounded-lg px-2.5 py-2 text-sm font-bold text-white hover:bg-white/10">Support</a>
            <a
              href="#transactions"
              className="rounded-lg px-2.5 py-2 text-sm font-bold text-white hover:bg-white/10 sm:px-3"
            >
              Transactions
            </a>
            <a
              href="#solde"
              className="rounded-lg px-2.5 py-2 text-sm font-bold text-white hover:bg-white/10 sm:px-3"
            >
              Solde
            </a>
            <a
              href="#mon-link"
              className="rounded-lg bg-[#FFC800] px-2.5 py-2 text-sm font-extrabold text-[#0B0B0B] hover:bg-[#E6B400] sm:px-3"
            >
              Mon link
            </a>
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
              className="rounded-lg px-2.5 py-2 text-sm font-bold text-white/80 hover:bg-white/10 sm:px-3"
            >
              Quitter
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:py-12">
        {loadingProfile && <p className="text-[#0B0B0B]/70">Chargement de ton compte…</p>}

        {!loadingProfile && !profile && (
          <p role="alert" className="font-semibold text-[#B3261E]">
            Ton profil est introuvable. Vérifie que les deux migrations Supabase ont bien été appliquées.
          </p>
        )}

        {profile && (
          <>
            <TransactionsSection
              profile={profile}
              transactions={transactions}
              loading={loadingTransactions}
              onAvatarUploaded={(url) =>
                setProfile((previous) => (previous ? { ...previous, avatar_url: url } : previous))
              }
            />
            <WalletSection profile={profile} />
            <MyLinkSection
              profile={profile}
              onSlugChanged={(newSlug) =>
                setProfile((previous) => (previous ? { ...previous, slug: newSlug } : previous))
              }
            />
          </>
        )}
      </main>
    </div>
  );
}
