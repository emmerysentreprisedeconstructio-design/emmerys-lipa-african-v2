```tsx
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
    <main className="min-h-screen bg-[#F3F6F3] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto w-full max-w-3xl">
        <section className="overflow-hidden rounded-3xl border border-[#E5EBE5] bg-white shadow-[0_20px_70px_rgba(0,40,20,0.10)]">

          <div className="border-b border-[#E9EEE9] px-6 py-8 text-center sm:px-12">
            <p className="text-xs font-extrabold uppercase tracking-[3px] text-[#A17A19]">
              LIPA AFRICAN
            </p>

            <h1 className="mt-3 text-3xl font-black text-[#073B29] sm:text-4xl">
              Créer ton compte
            </h1>

            <p className="mt-3 text-sm leading-6 text-gray-500">
              Renseigne tes informations pour ouvrir ton espace personnel LIPA AFRICAN.
            </p>

            <button
              type="button"
              onClick={onGoToLogin}
              className="mt-5 rounded-xl border border-[#073B29]/20 px-5 py-2.5 text-sm font-bold text-[#073B29] transition hover:bg-[#073B29] hover:text-white"
            >
              J’ai déjà un compte — Me connecter
            </button>
          </div>

          <div className="px-6 py-8 sm:px-12 sm:py-10">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">

              <div className="space-y-5">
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
                    id="gender
