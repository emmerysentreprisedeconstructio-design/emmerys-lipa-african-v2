import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatMoney } from '../../lib/format';
import { CURRENCIES, supabase, type Currency, type Profile } from '../../lib/supabase';

interface WithdrawModalProps {
  profile: Profile;
  balances: Record<Currency, number>;
  onClose: () => void;
  onRequested: () => void;
}

const SERVER_ERRORS: Record<string, string> = {
  insufficient_balance: 'Solde insuffisant pour ce montant.',
  invalid_amount: 'Entre un montant supérieur à 0.',
  missing_fields: 'Ton nom et ton numéro Mobile Money sont obligatoires.',
  invalid_currency: 'Cette devise n’est pas disponible.',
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
  const [number, setNumber] = useState(profile.phone ?? '');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    amountRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const available = balances[currency];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const value = Number(amount.replace(',', '.'));
    if (!name.trim()) return setError(SERVER_ERRORS.missing_fields);
    if (!number.trim()) return setError(SERVER_ERRORS.missing_fields);
    if (!Number.isFinite(value) || value <= 0) return setError(SERVER_ERRORS.invalid_amount);
    if (value > available) {
      return setError(`Solde insuffisant : tu as ${formatMoney(available, currency)}.`);
    }

    setSaving(true);
    setError('');
    const { error: rpcError } = await supabase.rpc('demander_retrait', {
      p_nom: name,
      p_numero: number,
      p_montant: value,
      p_devise: currency,
    });
    setSaving(false);

    if (rpcError) {
      const known = Object.keys(SERVER_ERRORS).find((key) => rpcError.message.includes(key));
      setError(known ? SERVER_ERRORS[known] : 'La demande n’a pas pu être envoyée. Réessaie.');
      return;
    }

    onRequested();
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
          L’argent n’est pas envoyé tout de suite : ta demande est vérifiée puis payée sur ton numéro
          Mobile Money.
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
            <label htmlFor="withdraw-number" className="mb-1.5 block text-sm font-bold">
              Numéro Mobile Money où tu veux recevoir l’argent
            </label>
            <input
              id="withdraw-number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+257…"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="withdraw-amount" className="mb-1.5 block text-sm font-bold">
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
                aria-describedby={error ? 'withdraw-error' : 'withdraw-available'}
                className={inputClass}
              />
            </div>
            <div className="w-28 shrink-0">
              <label htmlFor="withdraw-currency" className="mb-1.5 block text-sm font-bold">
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
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code === 'USD' ? '$ (USD)' : code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p id="withdraw-available" className="text-sm font-semibold text-[#0B0B0B]/70">
            Disponible : {formatMoney(available, currency)}
          </p>

          {error && (
            <p id="withdraw-error" role="alert" className="text-sm font-semibold text-[#B3261E]">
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
              disabled={saving}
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
