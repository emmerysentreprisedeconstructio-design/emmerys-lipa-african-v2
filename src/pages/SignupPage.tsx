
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
  const birth = new Date(`${dateStr}T00:00:00`);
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

function validate(form: FormState): Errors {
  const errors: Errors = {};

  if (form.fullName.trim().split(/\s+/).filter(Boolean).length < 2) {
    errors.fullName = 'Écris ton nom et tes prénoms.';
  }

  if (form.username.trim().length < 3) {
    errors.username = 'Le nom d’utilisateur doit avoir au moins 3 caractères.';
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

  if (!form.gender) {
    errors.gender = 'Choisis ton genre.';
  }

  if (!form.countryCode) {
    errors.countryCode = 'Choisis ton pays.';
  }

  const phoneDigits = form.phone.replace(/\D/g, '');

  if (phoneDigits.length < 6 || phoneDigits.length > 14) {
    errors.phone = 'Entre un numéro valide de 6 à 14 chiffres.';
  }

  if (
    form.password.length < 8 ||
    !/[A-Za-z]/.test(form.password) ||
    !/\d/.test(form.password)
  ) {
    errors.password =
      'Le mot de passe doit contenir au moins 8 caractères, des lettres et des chiffres.';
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

  const describedBy = (
    id: string,
    hasError: boolean,
    hasHint = false
  ) => {
    if (hasError) return `${id}-error`;
    if (hasHint) return `${id}-hint`;
    return undefined;
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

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
            email: 'Cet e-mail possède déjà un compte. Connecte-toi.',
          });
        } else if (error.status === 429) {
          setErrors({
            form: 'Trop de tentatives. Attends une minute puis réessaie.',
          });
        } else {
          setErrors({
            form: 'Ton compte n’a pas pu être créé. Vérifie ta connexion et réessaie.',
          });
        }

        return;
      }

      if (!data.session) {
        setErrors({
          form: 'Compte créé. Une confirmation par e-mail est nécessaire avant de continuer. Vérifie ta boîte de réception.',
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

  const fieldClass = (hasError: boolean) =>
    `${inputClass(hasError)} !min-h-[48px] !rounded-xl !border-[#DCE5DE] !bg-[#FAFCFA] !px-4 !text-[15px] focus:!border-[#176B48] focus:!ring-2 focus:!ring-[#176B48]/10`;

  return (
    <main className="min-h-screen bg-[#F3F7F4] px-4 py-7 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-2xl">

        <header className="mb-7 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B3D2E] text-xl font-black text-[#F4B942] shadow-sm">
              L
            </div>

            <div>
              <p className="text-xl font-black tracking-[0.12em] text-[#0B3D2E]">
                LIPA AFRICAN
              </p>
              <p className="text-xs font-medium text-[#718078]">
                La plateforme de paiement des créateurs
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToLogin}
            className="rounded-xl border border-[#D7E2DA] bg-white px-4 py-2.5 text-sm font-bold text-[#0B3D2E] transition hover:border-[#0B3D2E] hover:bg-[#F7FAF7]"
          >
            Connexion
          </button>
        </header>

        <section className="overflow-hidden rounded-3xl border border-[#E3EBE5] bg-white shadow-[0_18px_55px_rgba(20,55,35,0.08)]">

          <div className="border-b border-[#E9EFEA] px-6 py-7 sm:px-10 sm:py-9">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#EAF4ED] px-3 py-1.5 text-xs font-bold text-[#176B48]">
              <span className="h-2 w-2 rounded-full bg-[#24945D]" />
              INSCRIPTION PROFESSIONNELLE
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#153B2B] sm:text-4xl">
              Créez votre compte
            </h1>

            <p className="mt-3 max-w-lg text-sm leading-6 text-[#718078] sm:text-base">
              Rejoignez LIPA AFRICAN et préparez votre espace professionnel
              pour présenter votre activité et recevoir vos paiements.
            </p>
          </div>

          <div className="px-6 py-7 sm:px-10 sm:py-9">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">

              <div>
                <h2 className="text-base font-bold text-[#153B2B]">
                  Informations personnelles
                </h2>
                <p className="mt-1 text-sm text-[#829087]">
                  Renseignez vos informations exactes.
                </p>
              </div>

              <Field
                label="Nom et prénoms"
                htmlFor="fullName"
                error={errors.fullName}
              >
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Ex : Jean Muyumba"
                  value={form.fullName}
                  onChange={(e) => update('fullName')(e.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={describedBy(
                    'fullName',
                    Boolean(errors.fullName)
                  )}
                  className={fieldClass(Boolean(errors.fullName))}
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
                  placeholder="Ex : Jean Business"
                  value={form.username}
                  onChange={(e) => update('username')(e.target.value)}
                  aria-invalid={Boolean(errors.username)}
                  aria-describedby={describedBy(
                    'username',
                    Boolean(errors.username),
                    true
                  )}
                  className={fieldClass(Boolean(errors.username))}
                />
              </Field>

              <Field label="Adresse e-mail" htmlFor="email" error={errors.email}>
                <input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="exemple@gmail.com"
                  value={form.email}
                  onChange={(e) => update('email')(e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={describedBy(
                    'email',
                    Boolean(errors.email)
                  )}
                  className={fieldClass(Boolean(errors.email))}
                />
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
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
                    aria-describedby={describedBy(
                      'birthDate',
                      Boolean(errors.birthDate)
                    )}
                    className={fieldClass(Boolean(errors.birthDate))}
                  />
                </Field>

                <Field label="Genre" htmlFor="gender" error={errors.gender}>
                  <select
                    id="gender"
                    value={form.gender}
                    onChange={(e) =>
                      update('gender')(e.target.value as Gender)
                    }
                    aria-invalid={Boolean(errors.gender)}
                    aria-describedby={describedBy(
                      'gender',
                      Boolean(errors.gender)
                    )}
                    className={fieldClass(Boolean(errors.gender))}
                  >
                    <option value="">Sélectionner</option>
                    <option value="homme">Homme</option>
                    <option value="femme">Femme</option>
                    <option value="autre">Autre</option>
                  </select>
                </Field>
              </div>

              <div className="my-2 border-t border-[#E9EFEA]" />

              <div>
                <h2 className="text-base font-bold text-[#153B2B]">
                  Coordonnées
                </h2>
                <p className="mt-1 text-sm text-[#829087]">
                  Indiquez votre pays et votre numéro de téléphone.
                </p>
              </div>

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
                  aria-describedby={describedBy(
                    'countryCode',
                    Boolean(errors.countryCode)
                  )}
                  className={fieldClass(Boolean(errors.countryCode))}
                >
                  {COUNTRIES.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.flag} {item.name} ({item.dial})
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="Numéro de téléphone"
                htmlFor="phone"
                error={errors.phone}
              >
                <div className="flex gap-2">
                  <span className="flex min-w-[105px] items-center justify-center rounded-xl border border-[#DCE5DE] bg-[#F3F7F4] px-3 text-sm font-bold text-[#153B2B]">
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
                    aria-describedby={describedBy(
                      'phone',
                      Boolean(errors.phone)
                    )}
                    className={fieldClass(Boolean(errors.phone))}
                  />
                </div>
              </Field>

              <div className="my-2 border-t border-[#E9EFEA]" />

              <div>
                <h2 className="text-base font-bold text-[#153B2B]">
                  Sécurité du compte
                </h2>
                <p className="mt-1 text-sm text-[#829087]">
                  Choisissez un mot de passe personnel et sécurisé.
                </p>
              </div>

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
                    aria-describedby={describedBy(
                      'password',
                      Boolean(errors.password)
                    )}
                    className={`${fieldClass(Boolean(errors.password))} !pr-24`}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute inset-y-0 right-3 my-auto h-9 rounded-lg px-3 text-xs font-bold text-[#176B48] hover:bg-[#EAF4ED]"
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
                  onChange={(e) =>
                    update('confirmPassword')(e.target.value)
                  }
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={describedBy(
                    'confirmPassword',
                    Boolean(errors.confirmPassword)
                  )}
                  className={fieldClass(Boolean(errors.confirmPassword))}
                />
              </Field>

              {errors.form && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium leading-6 text-red-700"
                >
                  {errors.form}
                </p>
              )}

              <div className="rounded-xl bg-[#F3F7F4] p-4 text-xs leading-6 text-[#66756B]">
                En créant votre compte, vous acceptez nos{' '}
                <a
                  href="/conditions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#176B48] underline"
                >
                  Conditions d’utilisation
                </a>{' '}
                et notre{' '}
                <a
                  href="/confidentialite"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#176B48] underline"
                >
                  Politique de confidentialité
                </a>.
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#ECAF35] px-6 py-4 text-base font-extrabold text-[#173B2B] shadow-[0_5px_14px_rgba(236,175,53,0.20)] transition hover:bg-[#DFA027] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#ECAF35]/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Création de votre compte…' : 'Créer mon compte'}
              </button>

              <p className="text-center text-sm text-[#718078]">
                Vous avez déjà un compte ?{' '}
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="font-bold text-[#176B48] underline underline-offset-4"
                >
                  Se connecter
                </button>
              </p>
            </form>
          </div>
        </section>

        <footer className="py-6 text-center text-xs text-[#829087]">
          © {new Date().getFullYear()} LIPA AFRICAN. Tous droits réservés.
        </footer>
      </div>
    </main>
  );
}
