import { useEffect, useRef, useState, type FormEvent } from 'react';
import { slugify } from '../../lib/format';
import { displayLinkFor, supabase } from '../../lib/supabase';

interface RenameLinkModalProps {
  currentSlug: string;
  onClose: () => void;
  onRenamed: (newSlug: string) => void;
}

const SERVER_ERRORS: Record<string, string> = {
  invalid_slug: 'Le nom doit avoir de 3 à 30 caractères : lettres, chiffres et tirets.',
  reserved_slug: 'Ce nom est réservé. Choisis-en un autre.',
  slug_taken: 'Ce nom est déjà pris. Essaie une autre version.',
};

export default function RenameLinkModal({
  currentSlug,
  onClose,
  onRenamed,
}: RenameLinkModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(currentSlug);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const cleaned = value.replace(/-+$/, '');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (cleaned === currentSlug) {
      onClose();
      return;
    }
    if (cleaned.length < 3) {
      setError('Le nom doit avoir au moins 3 caractères.');
      return;
    }

    setSaving(true);
    setError('');
    const { data, error: rpcError } = await supabase.rpc('change_slug', { new_slug: cleaned });
    setSaving(false);

    if (rpcError) {
      const known = Object.keys(SERVER_ERRORS).find((key) => rpcError.message.includes(key));
      setError(known ? SERVER_ERRORS[known] : 'Le nom n’a pas pu être changé. Réessaie.');
      return;
    }

    onRenamed(typeof data === 'string' ? data : cleaned);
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
        aria-labelledby="rename-title"
        className="w-full max-w-lg rounded-2xl border-4 border-[#FFC800] bg-white p-6 text-[#0B0B0B] shadow-2xl sm:p-8"
      >
        <h2 id="rename-title" className="text-2xl font-black">
          Changez le nom du lien
        </h2>
        <p className="mt-1 text-sm text-[#0B0B0B]/70">
          Ton ancien lien ne fonctionnera plus après le changement.
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <label htmlFor="new-slug" className="mb-1.5 block text-sm font-bold">
            Nouveau nom
          </label>
          <input
            id="new-slug"
            ref={inputRef}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={value}
            onChange={(event) => {
              setValue(slugify(event.target.value));
              setError('');
            }}
            placeholder="mon-nom"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'new-slug-error' : 'new-slug-preview'}
            className="w-full rounded-lg border-2 border-[#0B0B0B] px-3.5 py-3 text-lg font-semibold outline-none focus:ring-4 focus:ring-[#FFC800]/70"
          />

          <p id="new-slug-preview" className="mt-2 break-all rounded-lg bg-[#0B0B0B] px-3 py-2.5 text-base font-bold text-[#FFC800]">
            {displayLinkFor(cleaned || 'mon-nom')}
          </p>

          {error && (
            <p id="new-slug-error" role="alert" className="mt-2 text-sm font-semibold text-[#B3261E]">
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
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
              {saving ? 'Enregistrement…' : 'Enregistrer ce nom'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
