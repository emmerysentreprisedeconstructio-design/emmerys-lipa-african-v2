
import { useState, type FormEvent } from 'react';
import { Field, inputClass } from '../components/Field';
import { supabase } from '../lib/supabase';

interface SignupPageProps {
  onGoToLogin: () => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignupPage({ onGoToLogin }: SignupPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleGoogleSignup() {
    if (loading || googleLoading) return;

    setGoogleLoading(true);
    setError('');

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (error) {
        setError('La connexion avec Google a échoué. Réessaie.');
        setGoogleLoading(false);
      }
    } catch {
      setError('Impossible de contacter Google. Réessaie.');
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading || googleLoading) return;

    setError('');
    setSuccess('');

    if (!EMAIL_RE.test(email.trim())) {
      setError('Entre une adresse e-mail valide.');
      return;
    }

    if (
      password.length < 8 ||
      !/[A-Za-z]/.test(password) ||
      !/\d/.test(password)
    ) {
      setError('Le mot de passe doit contenir au moins 8 caractères, avec des lettres et des chiffres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Les deux mots de passe ne sont pas identiques.');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        const message = error.message.toLowerCase();

        if (
          message.includes('already') ||
          message.includes('registered')
        ) {
          setError('Cette adresse e-mail possède déjà un compte. Connecte-toi.');
        } else if (error.status === 429) {
          setError('Trop de tentatives. Attends quelques minutes puis réessaie.');
        } else {
          setError('Impossible de créer ton compte. Vérifie ta connexion et réessaie.');
        }
        return;
      }

      if (!data.session) {
        setSuccess(
          'Ton inscription est presque terminée ! Consulte ta boîte e-mail et clique sur le lien de confirmation pour activer ton compte.'
        );
        setPassword('');
        setConfirmPassword('');
        return;
      }

      setSuccess('Ton compte LIPA AFRICAN a été créé avec succès !');

      const { error: mailError } = await supabase.functions.invoke(
        'send-welcome-email'
      );

      if (mailError) {
        console.error('E-mail de bienvenue non envoyé :', mailError);
      }
    } catch (unexpected) {
      console.error(unexpected);
      setError('Une erreur est survenue. Réessaie dans un instant.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F5F6F7] text-[#222222]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0A3B2C] text-lg font-black text-[#F5B21B]">
              L
            </div>
            <div>
              <p className="text-xl font-black tracking-tight text-[#0A3B2C]">
                LIPA AFRICAN
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[2px] text-gray-500">
                Paiements africains
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToLogin}
            className="rounded-md border border-[#0A3B2C] px-4 py-2 text-sm font-bold text-[#0A3B2C] hover:bg-[#0A3B2C] hover:text-white"
          >
            Connexion
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <div className="mb-7 text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[2px] text-[#0A7650]">
            INSCRIPTION
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Créez votre compte
          </h1>
          <p className="mt-3 text-sm leading-6 text-gray-600">
            Rejoignez LIPA AFRICAN en quelques secondes avec votre adresse e-mail.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="h-1.5 bg-[#0A3B2C]" />

          <div className="p-5 sm:p-8">
            <button
              type="button"
              onClick={handleGoogleSignup}
              disabled={loading || googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-md border border-gray-300 bg-white px-5 py-4 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-60"
            >
              {googleLoading ? (
                'Connexion à Google…'
              ) : (
                <>
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 48 48"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      transform="translate(0 4)"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.77 7.18l7.73 6C44.4 37.8 46.98 31.7 46.98 24.55z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19z"
                      transform="translate(0 4)"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.17 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      transform="translate(0 -4)"
                    />
                  </svg>
                  Continuer avec Google
                </>
              )}
            </button>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-gray-200" />
              <span className="text-xs font-medium uppercase text-gray-400">
                Ou avec votre e-mail
              </span>
              <div className="h-px flex-1 bg-gray-200" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <Field label="Adresse e-mail" htmlFor="signup-email">
                <input
                  id="signup-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  required
                  placeholder="exemple@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass(false)}
                />
              </Field>

              <Field
                label="Mot de passe"
                htmlFor="signup-password"
                hint="8 caractères minimum, avec des lettres et des chiffres."
              >
                <input
                  id="signup-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Choisissez un mot de passe"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass(false)}
                />
              </Field>

              <Field
                label="Confirmer le mot de passe"
                htmlFor="signup-confirm-password"
              >
                <input
                  id="signup-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  placeholder="Saisissez à nouveau le mot de passe"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputClass(false)}
                />
              </Field>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  className="h-4 w-4 accent-[#0A3B2C]"
                />
                Afficher les mots de passe
              </label>

              {error && (
                <p
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}

              {success && (
                <div
                  role="status"
                  className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm leading-6 text-green-800"
                >
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full rounded-md bg-[#F5B21B] px-6 py-4 text-base font-bold text-[#202020] shadow-sm transition hover:bg-[#E5A20D] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Création du compte…' : 'Créer mon compte'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-gray-600">
              Vous avez déjà un compte ?{' '}
              <button
                type="button"
                onClick={onGoToLogin}
                className="font-bold text-[#0A7650] hover:underline"
              >
                Connectez-vous
              </button>
            </p>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} LIPA AFRICAN. Tous droits réservés.
        </p>
      </div>
    </main>
  );
}
