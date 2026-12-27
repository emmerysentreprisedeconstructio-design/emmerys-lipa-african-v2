
import { useState, type FormEvent } from 'react';
import { Field, inputClass } from '../components/Field';
import { COUNTRIES, findCountry } from '../data/countries';
import { supabase } from '../lib/supabase';

type Gender = '' | 'homme' | 'femme' | 'autre';

interface FormState {
  fullName: string;
  username: string;
  email: string;
  birthDate: string;
  gender: Gender;
  countryCode: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

type Errors = Partial<Record<keyof FormState | 'form', string>>;

const DEFAULT_COUNTRY = 'BI';
const MIN_AGE = 18;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INITIAL: FormState = {
  fullName: '',
  username: '',
  email: '',
  birthDate: '',
  gender: '',
  countryCode: DEFAULT_COUNTRY,
  phone: '',
  password: '',
  confirmPassword: '',
};

function ageFrom(dateStr: string): number {
  const birth = new Date(dateStr);
  const now = new Date();

  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && now.getDate() < birth.getDate())
  ) {
    age -= 1;
  }

  return age;
}

function getCountryDisplayName(name: string, code: string): string {
  const escapedCode = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return name
    .replace(new RegExp(`\\s*\\(?${escapedCode}\\)?\\s*`, 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function validate(form: FormState): Errors {
  const errors: Errors = {};

  if (form.fullName.trim().split(/\s+/).filter(Boolean).length < 2) {
    errors.fullName = 'Écris ton nom et tes prénoms.';
  }

  if (form.username.trim().length < 3) {
    errors.username =
      'Le nom professionnel doit contenir au moins 3 caractères.';
  }

  if (!EMAIL_RE.test(form.email.trim())) {
    errors.email = 'Entre une adresse e-mail valide.';
  }

  if (!form.birthDate) {
    errors.birthDate = 'Choisis ta date de naissance.';
  } else {
    const age = ageFrom(form.birthDate);

    if (Number.isNaN(age) || age < 0 || age > 120) {
      errors.birthDate = 'Cette date de naissance n’est pas valide.';
    } else if (age < MIN_AGE) {
      errors.birthDate = `Tu dois avoir au moins ${MIN_AGE} ans pour créer un compte.`;
    }
  }

  if (!form.gender) errors.gender = 'Choisis ton genre.';
  if (!form.countryCode) errors.countryCode = 'Choisis ton pays.';

  const phoneDigits = form.phone.replace(/\D/g, '');

  if (phoneDigits.length < 6 || phoneDigits.length > 14) {
    errors.phone = 'Entre un numéro de téléphone valide.';
  }

  if (
    form.password.length < 8 ||
    !/[A-Za-z]/.test(form.password) ||
    !/\d/.test(form.password)
  ) {
    errors.password =
      'Le mot de passe doit avoir au moins 8 caractères, avec des lettres et des chiffres.';
  }

  if (form.confirmPassword !== form.password) {
    errors.confirmPassword = 'Les deux mots de passe ne sont pas identiques.';
  }

  return errors;
}

interface SignupPageProps {
  onGoToLogin: () => void;
}

export default function SignupPage({ onGoToLogin }: SignupPageProps) {
  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const country = findCountry(form.countryCode);
  const today = new Date().toISOString().split('T')[0];

  const update =
    <K extends keyof FormState>(key: K) =>
    (value: FormState[K]) => {
      setForm((previous) => ({ ...previous, [key]: value }));
      setErrors((previous) => ({
        ...previous,
        [key]: undefined,
        form: undefined,
      }));
    };

  const describedBy = (id: string, hasError: boolean) =>
    hasError ? `${id}-error` : undefined;

  async function handleGoogleSignup() {
    if (loading || googleLoading) return;

    setGoogleLoading(true);
    setErrors({});

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (error) {
        console.error('Erreur de connexion Google :', error);
        setErrors({
          form:
            'La connexion avec Google a échoué. Vérifie ta connexion et réessaie.',
        });
        setGoogleLoading(false);
      }
    } catch (unexpected) {
      console.error(unexpected);
      setErrors({
        form: 'Impossible de contacter Google. Réessaie dans un instant.',
      });
      setGoogleLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading || googleLoading) return;

    const found = validate(form);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      const firstKey = Object.keys(found)[0];
      document.getElementById(firstKey)?.focus();
      return;
    }

    setLoading(true);

    try {
      const dial = country?.dial ?? '';
      const phone = `${dial}${form.phone
        .replace(/\D/g, '')
        .replace(/^0+/, '')}`;

      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: {
          data: {
            full_name: form.fullName.trim(),
            username: form.username.trim(),
            birth_date: form.birthDate,
            gender: form.gender,
            country_code: form.countryCode,
            phone,
          },
        },
      });

      if (error) {
        const message = error.message.toLowerCase();

        if (
          message.includes('already') ||
          message.includes('registered')
        ) {
          setErrors({
            email:
              'Cet e-mail a déjà un compte. Clique sur Connexion pour te connecter.',
          });
        } else if (error.status === 429) {
          setErrors({
            form: 'Trop de tentatives. Attends une minute puis réessaie.',
          });
        } else {
          setErrors({
            form:
              'Ton compte n’a pas pu être créé. Vérifie ta connexion et réessaie.',
          });
        }

        return;
      }

      if (!data.session) {
        setErrors({
          form:
            'Compte créé, mais une confirmation de ton adresse e-mail est encore nécessaire.',
        });
        return;
      }

      const { error: mailError } = await supabase.functions.invoke(
        'send-welcome-email'
      );

      if (mailError) {
        console.error('E-mail de bienvenue non envoyé :', mailError);
      }
    } catch (unexpected) {
      console.error(unexpected);
      setErrors({
        form: 'Une erreur est survenue. Réessaie dans un instant.',
      });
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

          <div className="flex items-center gap-2 text-sm sm:gap-4">
            <span className="hidden text-gray-600 sm:inline">
              Vous avez déjà un compte ?
            </span>

            <button
              type="button"
              onClick={onGoToLogin}
              className="rounded-md border border-[#0A3B2C] px-4 py-2 font-bold text-[#0A3B2C] transition hover:bg-[#0A3B2C] hover:text-white"
            >
              Connexion
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-7 text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[2px] text-[#0A7650]">
            INSCRIPTION PROFESSIONNELLE
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
            Créez votre compte
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-gray-600 sm:text-base">
            Rejoignez LIPA AFRICAN et préparez votre espace professionnel
            pour présenter votre activité et recevoir vos paiements.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="h-1.5 bg-[#0A3B2C]" />

          <div className="p-5 pb-0 sm:px-9 sm:pt-9">
            <button
              type="button"
              onClick={handleGoogleSignup}
              disabled={loading || googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-md border border-gray-300 bg-white px-6 py-4 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-4 focus:ring-gray-200 disabled:cursor-not-allowed disabled:opacity-60"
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

            {/* Nouveau bouton ajouté sous Google */}
            <button
              type="button"
              onClick={() => {
                document.querySelector('form')?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
              }}
              className="mt-3 flex w-full items-center justify-center rounded-md border border-[#0A3B2C] bg-white px-6 py-4 text-sm font-semibold text-[#0A3B2C] shadow-sm transition hover:bg-[#F0F7F3] focus:outline-none focus:ring-4 focus:ring-[#0A3B2C]/20"
            >
              Continuer avec e-mail
            </button>

            <h2 className="mt-7 border-b border-gray-200 pb-3 text-base font-bold text-gray-900">
              E-mail
            </h2>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="p-5 sm:p-9"
          >
            <section className="mb-9">
              <div className="mb-5 border-b border-gray-200 pb-3">
                <h2 className="text-base font-bold text-gray-900">
                  Informations personnelles
                </h2>
              </div>

              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Field
                  label="Nom et prénoms"
                  htmlFor="fullName"
                  error={errors.fullName}
                >
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="Emmerys muyumba"
                    value={form.fullName}
                    onChange={(e) => update('fullName')(e.target.value)}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={describedBy('fullName', Boolean(errors.fullName))}
                    className={inputClass(Boolean(errors.fullName))}
                  />
                </Field>

                <Field
                  label="Nom d’utilisateur professionnel"
                  htmlFor="username"
                  error={errors.username}
                  hint="Ce nom sera affiché sur votre lien de paiement."
                >
                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Emmerys business"
                    value={form.username}
                    onChange={(e) => update('username')(e.target.value)}
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={describedBy('username', Boolean(errors.username))}
                    className={inputClass(Boolean(errors.username))}
                  />
                </Field>

                <div className="sm:col-span-2">
                  <Field
                    label="Adresse e-mail"
                    htmlFor="email"
                    error={errors.email}
                  >
                    <input
                      id="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="exemple@gmail.com"
                      value={form.email}
                      onChange={(e) => update('email')(e.target.value)}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={describedBy('email', Boolean(errors.email))}
                      className={inputClass(Boolean(errors.email))}
                    />
                  </Field>
                </div>

                <Field
                  label="Date de naissance"
                  htmlFor="birthDate"
                  error={errors.birthDate}
                >
                  <input
                    id="birthDate"
                    type="date"
                    autoComplete="bday"
                    max={today}
                    value={form.birthDate}
                    onChange={(e) => update('birthDate')(e.target.value)}
                    aria-invalid={Boolean(errors.birthDate)}
                    aria-describedby={describedBy('birthDate', Boolean(errors.birthDate))}
                    className={inputClass(Boolean(errors.birthDate))}
                  />
                </Field>

                <Field
                  label="Genre"
                  htmlFor="gender"
                  error={errors.gender}
                >
                  <select
                    id="gender"
                    value={form.gender}
                    onChange={(e) => update('gender')(e.target.value as Gender)}
                    aria-invalid={Boolean(errors.gender)}
                    aria-describedby={describedBy('gender', Boolean(errors.gender))}
                    className={inputClass(Boolean(errors.gender))}
                  >
                    <option value="">Sélectionner</option>
                    <option value="homme">Homme</option>
                    <option value="femme">Femme</option>
                    <option value="autre">Autre</option>
                  </select>
                </Field>
              </div>
            </section>

            <section className="mb-9">
              <div className="mb-5 border-b border-gray-200 pb-3">
                <h2 className="text-base font-bold text-gray-900">
                  Coordonnées
                </h2>
              </div>

              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field
                    label="Pays de résidence"
                    htmlFor="countryCode"
                    error={errors.countryCode}
                  >
                    <select
                      id="countryCode"
                      autoComplete="country"
                      value={form.countryCode}
                      onChange={(e) => update('countryCode')(e.target.value)}
                      aria-invalid={Boolean(errors.countryCode)}
                      aria-describedby={describedBy('countryCode', Boolean(errors.countryCode))}
                      className={inputClass(Boolean(errors.countryCode))}
                    >
                      {COUNTRIES.map((item) => (
                        <option key={item.code} value={item.code}>
                          {item.flag} {getCountryDisplayName(item.name, item.code)} ({item.dial})
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="sm:col-span-2">
                  <Field
                    label="Numéro de téléphone"
                    htmlFor="phone"
                    error={errors.phone}
                  >
                    <div className="flex gap-2">
                      <span className="flex min-w-[110px] items-center justify-center rounded-md border border-gray-300 bg-gray-50 px-3 text-sm font-semibold text-gray-700">
                        {country?.flag} {country?.dial}
                      </span>

                      <input
                        id="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        placeholder="Votre numéro"
                        value={form.phone}
                        onChange={(e) => update('phone')(e.target.value)}
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={describedBy('phone', Boolean(errors.phone))}
                        className={inputClass(Boolean(errors.phone))}
                      />
                    </div>
                  </Field>
                </div>
              </div>
            </section>

            <section className="mb-8">
              <div className="mb-5 border-b border-gray-200 pb-3">
                <h2 className="text-base font-bold text-gray-900">
                  Sécurité du compte
                </h2>
              </div>

              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
                <Field
                  label="Mot de passe"
                  htmlFor="password"
                  error={errors.password}
                >
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="8 caractères minimum"
                      value={form.password}
                      onChange={(e) => update('password')(e.target.value)}
                      aria-invalid={Boolean(errors.password)}
                      aria-describedby={describedBy('password', Boolean(errors.password))}
                      className={`${inputClass(Boolean(errors.password))} pr-24`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute inset-y-0 right-2 my-auto h-9 rounded px-3 text-xs font-semibold text-[#0A3B2C] hover:bg-gray-100"
                    >
                      {showPassword ? 'Masquer' : 'Afficher'}
                    </button>
                  </div>
                </Field>

                <Field
                  label="Confirmer le mot de passe"
                  htmlFor="confirmPassword"
                  error={errors.confirmPassword}
                >
                  <input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Confirmez votre mot de passe"
                    value={form.confirmPassword}
                    onChange={(e) => update('confirmPassword')(e.target.value)}
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={describedBy('confirmPassword', Boolean(errors.confirmPassword))}
                    className={inputClass(Boolean(errors.confirmPassword))}
                  />
                </Field>
              </div>
            </section>

            {errors.form && (
              <p
                role="alert"
                className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errors.form}
              </p>
            )}

            <div className="mb-6 border-t border-gray-200 pt-5">
              <p className="text-center text-xs leading-6 text-gray-500">
                En créant votre compte, vous acceptez nos{' '}
                <a
                  href="/conditions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#0A7650] underline"
                >
                  Conditions d’utilisation
                </a>{' '}
                et notre{' '}
                <a
                  href="/confidentialite"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#0A7650] underline"
                >
                  Politique de confidentialité
                </a>.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full rounded-md bg-[#F5B21B] px-6 py-4 text-base font-bold text-[#202020] shadow-sm transition hover:bg-[#E5A20D] focus:outline-none focus:ring-4 focus:ring-[#F5B21B]/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Création de votre compte…' : 'Créer mon compte'}
            </button>

            <p className="mt-5 text-center text-sm text-gray-600">
              Vous avez déjà un compte ?{' '}
              <button
                type="button"
                onClick={onGoToLogin}
                className="font-bold text-[#0A7650] hover:underline"
              >
                Connectez-vous
              </button>
            </p>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} LIPA AFRICAN. Tous droits réservés.
        </p>
      </div>
    </main>
  );
}
