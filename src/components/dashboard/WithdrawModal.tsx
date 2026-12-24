
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatMoney } from '../../lib/format';
import {
  CURRENCIES,
  supabase,
  type Currency,
  type Profile,
} from '../../lib/supabase';

interface WithdrawModalProps {
  profile: Profile;
  balances: Record<Currency, number>;
  onClose: () => void;
  onRequested: () => void;
}

// Devises internationales : codes ISO 4217.
// Les devises non encore prises en charge restent visibles mais désactivées.
const ALL_CURRENCY_CODES = [
  'AED', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN',
  'BAM', 'BBD', 'BDT', 'BGN', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BRL',
  'BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHF', 'CLP', 'CNY',
  'COP', 'CRC', 'CUP', 'CVE', 'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP',
  'ERN', 'ETB', 'EUR', 'FJD', 'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD',
  'GNF', 'GTQ', 'GYD', 'HKD', 'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR',
  'IQD', 'IRR', 'ISK', 'JMD', 'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF',
  'KPW', 'KRW', 'KWD', 'KYD', 'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL',
  'LYD', 'MAD', 'MDL', 'MGA', 'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR',
  'MVR', 'MWK', 'MXN', 'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR',
  'NZD', 'OMR', 'PAB', 'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG', 'QAR',
  'RON', 'RSD', 'RUB', 'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD',
  'SHP', 'SLE', 'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL', 'THB',
  'TJS', 'TMT', 'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX',
  'USD', 'UYU', 'UZS', 'VES', 'VND', 'VUV', 'WST', 'XAF', 'XCD', 'XOF',
  'XPF', 'YER', 'ZAR', 'ZMW', 'ZWG',
] as const;

const supportedCurrencies = new Set<string>(CURRENCIES);

const currencyNames = new Intl.DisplayNames(['fr'], {
  type: 'currency',
});

const SERVER_ERRORS: Record<string, string> = {
  insufficient_balance: 'Solde insuffisant pour ce montant.',
  invalid_amount: 'Entre un montant supérieur à 0.',
  missing_fields: 'Ton nom est obligatoire.',
  missing_verified_payout_number:
    'Aucun numéro Mobile Money validé. Contacte l’administration.',
  invalid_currency: 'Cette devise n’est pas disponible.',
  below_minimum_withdrawal: 'Le montant est inférieur au minimum de retrait.',
  artist_blocked: 'Ton compte est bloqué. Contacte l’administration.',
};

const inputClass =
  'w-full rounded-lg border-2 border-[#0B0B0B] bg-white px-3.5 py-3 text-lg font-semibold outline-none focus:ring-4 focus:ring-[#FFC800]/70';

export default function WithdrawModal({
  profile,
  balances,
  onClose,
  onRequested,
}: WithdrawModalProps) {
  const amountRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(profile.full_name);
  const [verifiedNumber, setVerifiedNumber] = useState('');
  const [loadingNumber, setLoadingNumber] = useState(true);
  const [numberLoadError, setNumberLoadError] = useState('');

  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Charger exclusivement le numéro validé par l'administration.
  useEffect(() => {
    let cancelled = false;

    async function loadVerifiedNumber() {
      setLoadingNumber(true);
      setNumberLoadError('');
      setVerifiedNumber('');

      const { data, error: queryError } = await supabase
        .from('artist_settings')
        .select('payout_number')
        .eq('artiste_id', profile.id)
        .maybeSingle();

      if (cancelled) return;

      if (queryError) {
        setNumberLoadError(
          'Impossible de charger ton numéro validé. Réessaie plus tard.',
        );
      } else if (!data?.payout_number?.trim()) {
        setNumberLoadError(
          'Aucun numéro Mobile Money validé. Contacte l’administration pour faire vérifier ton numéro.',
        );
      } else {
        setVerifiedNumber(data.payout_number.trim());
      }

      setLoadingNumber(false);
    }

    loadVerifiedNumber();

    return () => {
      cancelled = true;
    };
  }, [profile.id]);

  useEffect(() => {
    amountRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const available = balances[currency] ?? 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    if (!name.trim()) {
      setError(SERVER_ERRORS.missing_fields);
      return;
    }

    if (!verifiedNumber) {
      setError(
        'Aucun numéro Mobile Money validé. Contacte l’administration.',
      );
      return;
    }

    const value = Number(amount.replace(',', '.'));

    if (!Number.isFinite(value) || value <= 0) {
      setError(SERVER_ERRORS.invalid_amount);
      return;
    }

    if (value > available) {
      setError(
        `Solde insuffisant : tu as ${formatMoney(available, currency)}.`,
      );
      return;
    }

    setSaving(true);
    setError('');

    try {
      const { error: rpcError } = await supabase.rpc('demander_retrait', {
        p_nom: name.trim(),
        p_numero: verifiedNumber,
        p_montant: value,
        p_devise: currency,
      });

      if (rpcError) {
        const known = Object.keys(SERVER_ERRORS).find((key) =>
          rpcError.message.includes(key),
        );

        setError(
          known
            ? SERVER_ERRORS[known]
            : 'La demande n’a pas pu être envoyée. Réessaie.',
        );
        return;
      }

      onRequested();
    } catch {
      setError('Une erreur est survenue. Réessaie.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="withdraw-title"
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border-4 border-[#FFC800] bg-white p-6 text-[#0B0B0B] shadow-2xl sm:p-8"
      >
        <h2 id="withdraw-title" className="text-2xl font-black">
          Demander un retrait
        </h2>

        <p className="mt-1 text-sm text-[#0B0B0B]/70">
          L’argent n’est pas envoyé tout de suite : ta demande est vérifiée
          puis payée sur ton numéro Mobile Money validé.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="withdraw-name" className="mb-1.5 block text-sm font-bold">
              Ton nom
            </label>

            <input
              id="withdraw-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="withdraw-number"
              className="mb-1.5 block text-sm font-bold"
            >
              Numéro Mobile Money validé par l’administration
            </label>

            <input
              id="withdraw-number"
              type="tel"
              value={
                loadingNumber
                  ? 'Chargement du numéro...'
                  : verifiedNumber
              }
              readOnly
              disabled
              className={`${inputClass} bg-gray-100`}
            />

            {numberLoadError && (
              <p role="alert" className="mt-2 text-sm font-semibold text-[#B3261E]">
                {numberLoadError}
              </p>
            )}

            {!loadingNumber && verifiedNumber && (
              <p className="mt-1 text-xs text-green-700">
                Ce numéro a été validé. Il ne peut pas être modifié ici.
              </p>
            )}
          </div>

          <div className="flex gap-3">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="withdraw-amount"
                className="mb-1.5 block text-sm font-bold"
              >
                Montant
              </label>

              <input
                id="withdraw-amount"
                ref={amountRef}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setError('');
                }}
                aria-describedby={
                  error ? 'withdraw-error' : 'withdraw-available'
                }
                className={inputClass}
              />
            </div>

            <div className="w-32 shrink-0">
              <label
                htmlFor="withdraw-currency"
                className="mb-1.5 block text-sm font-bold"
              >
                Devise
              </label>

              <select
                id="withdraw-currency"
                value={currency}
                onChange={(event) => {
                  setCurrency(event.target.value as Currency);
                  setError('');
                }}
                className={inputClass}
              >
                {ALL_CURRENCY_CODES.map((code) => {
                  const supported = supportedCurrencies.has(code);

                  let label = code;

                  try {
                    label = currencyNames.of(code) || code;
                  } catch {
                    label = code;
                  }

                  return (
                    <option
                      key={code}
                      value={code}
                      disabled={!supported}
                    >
                      {label} ({code}){supported ? '' : ' - Indisponible'}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <p id="withdraw-available" className="text-sm font-semibold text-[#0B0B0B]/70">
            Disponible : {formatMoney(available, currency)}
          </p>

          <p className="text-xs text-[#0B0B0B]/60">
            Les devises grisées ne sont pas encore prises en charge pour les
            retraits.
          </p>

          {error && (
            <p
              id="withdraw-error"
              role="alert"
              className="text-sm font-semibold text-[#B3261E]"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border-2 border-[#0B0B0B] px-5 py-3 font-bold hover:bg-[#0B0B0B]/5"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={saving || loadingNumber || !verifiedNumber}
              className="rounded-xl bg-[#FFC800] px-5 py-3 font-extrabold hover:bg-[#E6B400] disabled:opacity-60"
            >
              {saving ? 'Envoi…' : 'Envoyer la demande'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
