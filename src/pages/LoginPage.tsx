import { useState, type FormEvent } from 'react';
import { Field, inputClass } from '../components/Field';
import { supabase } from '../lib/supabase';

interface LoginPageProps {
  onGoToSignup: () => void;
}

export default function LoginPage({ onGoToSignup }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (signInError) {
      setError('E-mail ou mot de passe incorrect.');
    }
    setLoading(false);
    // En cas de succès, App.tsx affiche le tableau de bord.
  }

  return (
    <main
      className="flex min-h-screen items-center bg-[#0A3B2C] px-4 py-8"
      style={{
        backgroundImage:
          'repeating-linear-gradient(135deg, rgba(245,178,27,0.07) 0 14px, transparent 14px 28px)',
      }}
    >
      <div className="mx-auto w-full max-w-md">
        <p className="mb-5 text-center text-3xl font-black tracking-wide text-[#F5B21B]">
          LIPA
        </p>
        <div className="rounded-2xl bg-[#F4F8F5] px-6 py-8 shadow-2xl sm:px-9">
          <h1 className="text-3xl font-extrabold text-[#0A3B2C]">Mon compte</h1>
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <Field label="E-mail" htmlFor="login-email">
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                placeholder="exemple@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass(false)}
              />
            </Field>
            <Field label="Mot de passe" htmlFor="login-password">
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass(false)}
              />
            </Field>

            {error && (
              <p role="alert" className="text-sm font-medium text-[#B3261E]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#F5B21B] px-6 py-3.5 text-lg font-extrabold text-[#10261E] hover:bg-[#E5A20D] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#0A3B2C]/40 disabled:opacity-60"
            >
              {loading ? 'Connexion…' : 'Me connecter'}
            </button>
          </form>

          <button
            type="button"
            onClick={onGoToSignup}
            className="mt-5 text-sm font-semibold text-[#0A3B2C] underline underline-offset-4"
          >
            Pas encore de compte ? Créer ton compte LIPA
          </button>
        </div>
      </div>
    </main>
  );
}
