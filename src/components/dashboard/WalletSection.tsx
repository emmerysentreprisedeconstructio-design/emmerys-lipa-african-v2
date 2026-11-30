import { useCallback, useEffect, useState } from 'react';
import { formatDate, formatMoney, formatNumber } from '../../lib/format';
import {
  CURRENCIES,
  supabase,
  type Currency,
  type Profile,
  type Withdrawal,
  type WithdrawalStatus,
} from '../../lib/supabase';
import WithdrawModal from './WithdrawModal';

interface WalletSectionProps {
  profile: Profile;
}

type Balances = Record<Currency, number>;

const EMPTY_BALANCES: Balances = { USD: 0, CDF: 0, BIF: 0 };

const STATUS_BADGE: Record<WithdrawalStatus, { label: string; className: string }> = {
  en_attente: { label: 'En attente', className: 'bg-[#F59E0B] text-[#0B0B0B]' },
  paye: { label: 'PAYÉ', className: 'bg-[#16A34A] text-white' },
  refuse: { label: 'Refusé · remboursé', className: 'bg-[#B3261E] text-white' },
};

const balanceText = (balances: Balances): string =>
  `${formatNumber(balances.USD)} $ / ${formatNumber(balances.CDF)} CDF / ${formatNumber(balances.BIF)} BIF`;

export default function WalletSection({ profile }: WalletSectionProps) {
  const [balances, setBalances] = useState<Balances>(EMPTY_BALANCES);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const [walletResult, withdrawalsResult] = await Promise.all([
      supabase.from('wallet').select('devise, solde').eq('artiste_id', profile.id),
      supabase
        .from('demandes_de_retraits')
        .select('id, artiste_id, nom, numero_retrait, montant, devise, statut, date')
        .eq('artiste_id', profile.id)
        .order('date', { ascending: false })
        .limit(100),
    ]);

    if (walletResult.error) console.error('Solde :', walletResult.error);
    if (withdrawalsResult.error) console.error('Retraits :', withdrawalsResult.error);

    const next: Balances = { ...EMPTY_BALANCES };
    for (const row of walletResult.data ?? []) {
      if (CURRENCIES.includes(row.devise as Currency)) {
        next[row.devise as Currency] = Number(row.solde);
      }
    }
    setBalances(next);
    setWithdrawals((withdrawalsResult.data ?? []) as Withdrawal[]);
    setLoading(false);
  }, [profile.id]);

  // Le solde et les statuts (PAYÉ…) se mettent à jour en direct.
  useEffect(() => {
    void load();

    const channel = supabase
      .channel(`wallet-${profile.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wallet', filter: `artiste_id=eq.${profile.id}` },
        () => void load(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'demandes_de_retraits',
          filter: `artiste_id=eq.${profile.id}`,
        },
        () => void load(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile.id, load]);

  return (
    <section id="solde" aria-labelledby="solde-title" className="scroll-mt-20">
      <h2 id="solde-title" className="text-3xl font-black tracking-tight sm:text-4xl">
        MON SOLDE
      </h2>

      <div className="mt-4 rounded-xl border-2 border-[#0B0B0B] bg-[#FFC800] p-5 sm:p-6">
        <p className="text-sm font-bold text-[#0B0B0B]/80">Votre solde Emmerys Lipa</p>
        <p className="mt-1 break-words text-2xl font-black leading-snug sm:text-3xl">
          {loading ? '…' : balanceText(balances)}
        </p>
        <button
          type="button"
          onClick={() => {
            setNotice('');
            setModalOpen(true);
          }}
          className="mt-5 rounded-xl bg-[#0B0B0B] px-6 py-3 text-base font-extrabold text-[#FFC800] hover:bg-black focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0B0B0B]/40"
        >
          Retirer
        </button>
      </div>

      {notice && (
        <p role="status" className="mt-3 rounded-lg bg-[#16A34A]/15 px-4 py-3 font-semibold text-[#14532D]">
          {notice}
        </p>
      )}

      <h3 className="mt-8 text-xl font-black">Mes retraits</h3>
      <div className="mt-3 overflow-hidden rounded-xl border-2 border-[#0B0B0B] bg-white">
        {loading && <p className="px-4 py-8 text-center text-[#0B0B0B]/60">Chargement…</p>}

        {!loading && withdrawals.length === 0 && (
          <p className="px-4 py-8 text-center text-[#0B0B0B]/70">
            Aucun retrait pour le moment. Ta demande apparaîtra ici avec son statut.
          </p>
        )}

        {withdrawals.length > 0 && (
          <ul className="divide-y divide-[#0B0B0B]/10">
            {withdrawals.map((item) => {
              const badge = STATUS_BADGE[item.statut];
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="font-extrabold">{formatMoney(Number(item.montant), item.devise)}</p>
                    <p className="truncate text-sm text-[#0B0B0B]/70">
                      vers {item.numero_retrait} · {formatDate(item.date)}
                    </p>
                  </div>
                  <span
                    className={`inline-block shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {modalOpen && (
        <WithdrawModal
          profile={profile}
          balances={balances}
          onClose={() => setModalOpen(false)}
          onRequested={() => {
            setModalOpen(false);
            setNotice('Demande envoyée. Tu seras payé dès qu’elle sera validée.');
            void load();
          }}
        />
      )}
    </section>
  );
}
