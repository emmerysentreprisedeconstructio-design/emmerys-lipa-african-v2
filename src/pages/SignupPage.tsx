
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

function validate(form: FormState): Errors {
  const errors: Errors = {};

  if (form.fullName.trim().split(/\s+/).filter(Boolean).length < 2) {
    errors.fullName = 'Écris ton nom et tes prénoms (ex : Emmerys Jean).';
  }

  if (form.username.trim().length < 3) {
    errors.username = 'Le username doit avoir au moins 3 caractères.';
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
      'Au moins 8 caractères, avec des lettres et des chiffres.';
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
  ) =>
    hasError
      ? `${id}-error`
      : hasHint
        ? `${id}-hint`
        : undefined;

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
            email:
              'Cet e-mail a déjà un compte. Clique sur « Mon compte » pour te connecter.',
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
            'Compte créé, mais une confirmation par e-mail est encore nécessaire. Vérifie les paramètres de confirmation e-mail dans Supabase.',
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
    <main className="min-h-screen bg-[#F3F6F3] px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[28px] bg-white shadow-[0_20px_70px_rgba(0,40,20,0.12)] lg:min-h-[850px] lg:grid-cols-[0.85fr_1.15fr]">

        {/* PANNEAU DE PRÉSENTATION */}
        <section className="relative flex flex-col justify-between overflow-hidden bg-[#073B29] p-7 text-white sm:p-10 lg:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border-[35px] border-[#F5B21B]/10" />
          <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full border-[45px] border-white/5" />

          <div className="relative z-10">
            <div className="mb-12 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5B21B] text-2xl font-black text-[#073B29]">
                L
              </div>
              <div>
                <p className="text-2xl font-black tracking-[3px]">
                  LIPA
                </p>
                <p className="text-[10px] font-bold tracking-[4px] text-[#F5B21B]">
                  AFRICAN
                </p>
              </div>
            </div>

            <p className="mb-4 inline-flex rounded-full border border-[#F5B21B]/40 bg-[#F5B21B]/10 px-4 py-2 text-xs font-bold uppercase tracking-[2px] text-[#F5B21B]">
              Bienvenue dans LIPA
            </p>

            <h1 className="max-w-md text-4xl font-black leading-tight sm:text-5xl">
              Ton activité mérite une plateforme à sa hauteur.
            </h1>

            <p className="mt-6 max-w-md text-base leading-7 text-white/75">
              Crée ton compte LIPA AFRICAN et prépare ton espace pour
              présenter ton activité et recevoir les paiements de tes clients.
            </p>

            <div className="mt-10 space-y-5">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl text-[#F5B21B]">
                  ✓
                </div>
                <div>
                  <p className="font-bold">Un espace personnel</p>
                  <p className="text-sm text-white/60">
                    Retrouve les informations de ton compte.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl text-[#F5B21B]">
                  ↗
                </div>
                <div>
                  <p className="font-bold">Ton identité professionnelle</p>
                  <p className="text-sm text-white/60">
                    Choisis le nom affiché sur ton lien de paiement.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl text-[#F5B21B]">
                  ◈
                </div>
                <div>
                  <p className="font-bold">Une inscription simple</p>
                  <p className="text-sm text-white/60">
                    Renseigne tes informations en quelques étapes.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-12 border-t border-white/15 pt-6">
            <p className="text-sm font-bold tracking-wide text-[#F5B21B]">
              ALL FOR ONE APP
            </p>
            <p className="mt-2 text-xs text-white/50">
              LIPA AFRICAN — Votre espace, votre activité.
            </p>
          </div>
        </section>

        {/* FORMULAIRE */}
        <section className="px-5 py-8 sm:px-9 sm:py-10 lg:px-12 lg:py-12">
          <div className="mx-auto max-w-xl">

            <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[2px] text-[#A17A19]">
                  Rejoindre LIPA
                </p>
                <h2 className="mt-2 text-3xl font-black text-[#073B29] sm:text-4xl">
                  Créer ton compte
                </h2>
                <p className="mt-2 text-sm text-gray-500">
                  Remplis les informations ci-dessous.
                </p>
              </div>

              <button
                type="button"
                onClick={onGoToLogin}
                className="rounded-xl border border-[#073B29]/20 px-4 py-2.5 text-sm font-bold text-[#073B29] transition hover:bg-[#073B29] hover:text-white"
              >
                Mon compte
              </button>
            </div>

            <div className="mb-7 rounded-xl border border-[#E6C66B]/40 bg-[#FFF9E9] px-4 py-3">
              <p className="text-sm text-[#69521B]">
                Tu as déjà un compte ?
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="ml-1 font-extrabold text-[#073B29] underline underline-offset-2"
                >
                  Connecte-toi ici.
                </button>
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-5">

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Nom et prénoms"
                  htmlFor="fullName"
                  error={errors.fullName}
                >
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    placeholder="Ex : Emmerys Jean"
                    value={form.fullName}
                    onChange={(e) => update('fullName')(e.target.value)}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={describedBy('fullName', Boolean(errors.fullName))}
                    className={inputClass(Boolean(errors.fullName))}
                  />
                </Field>

                <Field
                  label="Username complet"
                  htmlFor="username"
                  error={errors.username}
                  hint="Nom affiché sur ton lien de paiement."
                >
                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Ex : Emmerys Business"
                    value={form.username}
                    onChange={(e) => update('username')(e.target.value)}
                    aria-invalid={Boolean(errors.username)}
                    aria-describedby={describedBy('username', Boolean(errors.username), true)}
                    className={inputClass(Boolean(errors.username))}
                  />
                </Field>
              </div>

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
                  aria-describedby={describedBy('email', Boolean(errors.email))}
                  className={inputClass(Boolean(errors.email))}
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
                    aria-describedby={describedBy('birthDate', Boolean(errors.birthDate))}
                    className={inputClass(Boolean(errors.birthDate))}
                  />
                </Field>

                <Field label="Genre" htmlFor="gender" error={errors.gender}>
                  <select
                    id="gender"
                    value={form.gender}
                    onChange={(e) => update('gender')(e.target.value as Gender)}
                    aria-invalid={Boolean(errors.gender)}
                    aria-describedby={describedBy('gender', Boolean(errors.gender))}
                    className={inputClass(Boolean(errors.gender))}
                  >
                    <option value="">Choisir…</option>
                    <option value="homme">Homme</option>
                    <option value="femme">Femme</option>
                    <option value="autre">Autre</option>
                  </select>
                </Field>
              </div>

              <Field
                label="Pays"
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
                      {item.flag} {item.name} ({item.dial})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Numéro de téléphone" htmlFor="phone" error={errors.phone}>
                <div className="flex gap-2">
                  <span
                    aria-hidden="true"
                    className="flex min-w-[105px] items-center justify-center rounded-lg border border-[#10261E]/20 bg-[#F2F6F2] px-3 text-sm font-extrabold text-[#073B29]"
                  >
                    {country?.flag} {country?.dial}
                  </span>

                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    placeholder="66 77 31 74"
                    value={form.phone}
                    onChange={(e) => update('phone')(e.target.value)}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={describedBy('phone', Boolean(errors.phone))}
                    className={inputClass(Boolean(errors.phone))}
                  />
                </div>
              </Field>

              <div className="grid gap-5 sm:grid-cols-2">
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
                      className={`${inputClass(Boolean(errors.password))} pr-20`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute inset-y-0 right-2 my-auto h-9 rounded-lg px-2 text-xs font-bold text-[#073B29] hover:bg-[#073B29]/10"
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
                    placeholder="Répète ton mot de passe"
                    value={form.confirmPassword}
                    onChange={(e) => update('confirmPassword')(e.target.value)}
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={describedBy('confirmPassword', Boolean(errors.confirmPassword))}
                    className={inputClass(Boolean(errors.confirmPassword))}
                  />
                </Field>
              </div>

              {errors.form && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
                >
                  {errors.form}
                </p>
              )}

              <div className="rounded-xl bg-[#F5F7F4] p-4">
                <p className="text-center text-xs leading-6 text-gray-600">
                  En continuant, tu acceptes nos{' '}
                  <a
                    href="/conditions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#073B29] underline"
                  >
                    Conditions d’utilisation
                  </a>{' '}
                  et notre{' '}
                  <a
                    href="/confidentialite"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#073B29] underline"
                  >
                    Politique de confidentialité
                  </a>.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#F5B21B] px-6 py-4 text-base font-black text-[#073B29] shadow-[0_8px_20px_rgba(245,178,27,0.22)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#E7A50D] hover:shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#073B29]/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Création de ton compte…' : 'Créer mon compte LIPA →'}
              </button>

              <p className="text-center text-xs text-gray-400">
                LIPA AFRICAN · ALL FOR ONE APP
              </p>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
