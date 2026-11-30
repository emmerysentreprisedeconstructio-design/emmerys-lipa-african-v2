import { useMemo, useState } from 'react';
import { findCountry } from '../../data/countries';
import { formatAmount, formatDate, formatMoney, normalizeText } from '../../lib/format';
import type { Profile, Transaction } from '../../lib/supabase';
import AvatarUploader from './AvatarUploader';

interface TransactionsSectionProps {
  profile: Profile;
  transactions: Transaction[];
  loading: boolean;
  onAvatarUploaded: (url: string) => void;
}

function matchesQuery(transaction: Transaction, query: string): boolean {
  const country = transaction.client_country ? findCountry(transaction.client_country) : undefined;
  const haystack = normalizeText(
    [
      transaction.client_name,
      transaction.client_phone ?? '',
      country?.name ?? '',
      String(transaction.amount),
      formatAmount(transaction.amount),
      transaction.status === 'paid' ? 'paye' : transaction.status === 'failed' ? 'echoue' : 'en attente',
    ].join(' '),
  );
  const phoneDigits = (transaction.client_phone ?? '').replace(/\D/g, '');

  return normalizeText(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => {
      if (haystack.includes(token)) return true;
      const digits = token.replace(/\D/g, '');
      return digits.length > 0 && phoneDigits.includes(digits);
    });
}

export default function TransactionsSection({
  profile,
  transactions,
  loading,
  onAvatarUploaded,
}: TransactionsSectionProps) {
  const [query, setQuery] = useState('');

  const visible = useMemo(
    () => (query.trim() ? transactions.filter((item) => matchesQuery(item, query)) : transactions),
    [transactions, query],
  );

  const paid = visible.filter((item) => item.status === 'paid');
  // Un total par devise : on ne mélange jamais des $ et des CDF.
  const totals = new Map<string, number>();
  for (const item of paid) {
    totals.set(item.currency, (totals.get(item.currency) ?? 0) + Number(item.amount));
  }
  const totalText =
    totals.size === 0
      ? formatAmount(0)
      : [...totals.entries()].map(([currency, sum]) => formatMoney(sum, currency)).join(' + ');

  return (
    <section id="transactions" aria-labelledby="transactions-title" className="scroll-mt-20">
      <div className="flex items-center gap-5">
        <AvatarUploader
          userId={profile.id}
          fullName={profile.full_name}
          avatarUrl={profile.avatar_url}
          onUploaded={onAvatarUploaded}
        />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-[#0B0B0B]/70">{profile.username}</p>
          <h1
            id="transactions-title"
            className="text-4xl font-black tracking-tight text-[#0B0B0B] sm:text-5xl"
          >
            TRANSACTIONS
          </h1>
        </div>
      </div>

      <div className="mt-6">
        <label htmlFor="search" className="sr-only">
          Rechercher une transaction
        </label>
        <input
          id="search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un client, montant..."
          className="w-full rounded-xl border-2 border-[#0B0B0B] bg-white px-4 py-3.5 text-base text-[#0B0B0B] outline-none placeholder:text-[#0B0B0B]/50 focus:ring-4 focus:ring-[#FFC800]/70"
        />
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border-2 border-[#0B0B0B] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm sm:text-base">
            <thead className="bg-[#0B0B0B] text-[#FFC800]">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold">Date</th>
                <th scope="col" className="px-4 py-3 font-bold">Nom Client</th>
                <th scope="col" className="px-4 py-3 font-bold">Téléphone</th>
                <th scope="col" className="px-4 py-3 font-bold">Pays</th>
                <th scope="col" className="px-4 py-3 text-right font-bold">Montant</th>
                <th scope="col" className="px-4 py-3 font-bold">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0B0B0B]/10">
              {loading && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#0B0B0B]/60">
                    Chargement de tes transactions…
                  </td>
                </tr>
              )}

              {!loading && transactions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center">
                    <p className="font-bold text-[#0B0B0B]">Aucune transaction pour le moment.</p>
                    <p className="mt-1 text-[#0B0B0B]/70">
                      Partage ton lien pour recevoir ton premier paiement.
                    </p>
                    <a
                      href="#mon-link"
                      className="mt-4 inline-block rounded-lg bg-[#FFC800] px-5 py-2.5 font-extrabold text-[#0B0B0B] hover:bg-[#E6B400]"
                    >
                      Aller à mon link
                    </a>
                  </td>
                </tr>
              )}

              {!loading && transactions.length > 0 && visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#0B0B0B]/70">
                    Aucun résultat pour « {query.trim()} ».
                  </td>
                </tr>
              )}

              {visible.map((item) => {
                const country = item.client_country ? findCountry(item.client_country) : undefined;
                return (
                  <tr key={item.id} className="hover:bg-[#FFC800]/10">
                    <td className="whitespace-nowrap px-4 py-3.5">{formatDate(item.created_at)}</td>
                    <td className="px-4 py-3.5 font-semibold">{item.client_name}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">{item.client_phone ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {country ? `${country.flag} ${country.name}` : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right font-extrabold">
                      {formatMoney(Number(item.amount), item.currency)}
                    </td>
                    <td className="px-4 py-3.5">
                      {item.status === 'paid' ? (
                        <span className="inline-block rounded-full bg-[#16A34A] px-3 py-1 text-xs font-extrabold text-white">
                          PAYÉ
                        </span>
                      ) : item.status === 'failed' ? (
                        <span className="inline-block whitespace-nowrap rounded-full bg-[#B3261E] px-3 py-1 text-xs font-extrabold text-white">
                          Échoué
                        </span>
                      ) : (
                        <span className="inline-block whitespace-nowrap rounded-full bg-[#F59E0B] px-3 py-1 text-xs font-extrabold text-[#0B0B0B]">
                          En attente
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="border-t-2 border-[#0B0B0B] bg-[#FFC800] px-4 py-3.5 text-base font-extrabold text-[#0B0B0B] sm:text-lg">
          Tu as reçu {paid.length} annonce{paid.length > 1 ? 's' : ''}, Total {totalText}
        </p>
      </div>
    </section>
  );
}
