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

const DEFAULT_COUNTRY = 'BI'; // Burundi. Change ici si besoin.
const MIN_AGE = 18; // Âge minimum pour ouvrir un compte.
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
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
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
    errors.email = 'Entre une adresse e-mail valide (ex : exemple@gmail.com).';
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
    errors.phone = 'Entre un numéro de téléphone valide (6 à 14 chiffres).';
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
  const [showPassword, setShowPassword] = useState(false);

  const country = findCountry(form.countryCode);
  const today = new Date().toISOString().split('T')[0];

  const update =
    <K extends keyof FormState>(key: K) =>
    (value: FormState[K]) => {
      setForm((previous) => ({ ...previous, [key]: value }));
      setErrors((previous) => ({ ...previous, [key]: undefined, form: undefined }));
    };

  const describedBy = (id: string, hasError: boolean, hasHint = false) =>
    hasError ? `${id}-error` : hasHint ? `${id}-hint` : undefined;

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
      const phone = `${dial}${form.phone.replace(/\D/g, '').replace(/^0+/, '')}`;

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
        if (message.includes('already') || message.includes('registered')) {
          setErrors({ email: 'Cet e-mail a déjà un compte. Clique sur « Mon compte » pour te connecter.' });
        } else if (error.status === 429) {
          setErrors({ form: 'Trop de tentatives. Attends une minute puis réessaie.' });
        } else {
          setErrors({ form: 'Ton compte n’a pas pu être créé. Vérifie ta connexion et réessaie.' });
        }
        return;
      }

      if (!data.session) {
        // La confirmation d'e-mail est encore activée dans Supabase.
        setErrors({
          form: 'Compte créé, mais Supabase demande encore de confirmer l’e-mail. Désactive « Confirm email » dans Authentication > Providers > Email.',
        });
        return;
      }

      // E-mail de bienvenue : n'empêche jamais l'accès au tableau de bord.
      const { error: mailError } = await supabase.functions.invoke('send-welcome-email');
      if (mailError) console.error('E-mail de bienvenue non envoyé :', mailError);

      // App.tsx détecte la session et affiche le tableau de bord.
    } catch (unexpected) {
      console.error(unexpected);
      setErrors({ form: 'Une erreur est survenue. Réessaie dans un instant.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      className="min-h-screen bg-[#0A3B2C] px-4 py-8 sm:py-12"
      style={{
        backgroundImage:
          'repeating-linear-gradient(135deg, rgba(245,178,27,0.07) 0 14px, transparent 14px 28px)',
      }}
    >
      <div className="mx-auto w-full max-w-xl">
        <p className="mb-5 text-center text-3xl font-black tracking-wide text-[#F5B21B]">
          LIPA
        </p>

        <div className="overflow-hidden rounded-2xl bg-[#F4F8F5] shadow-2xl">
          <div className="h-2 bg-[repeating-linear-gradient(90deg,#F5B21B_0_24px,#0A3B2C_24px_48px,#C0392B_48px_72px,#0A3B2C_72px_96px)]" />

          <div className="px-5 pb-8 pt-7 sm:px-9">
            <h1 className="text-3xl font-extrabold leading-tight text-[#0A3B2C] sm:text-4xl">
              Bienvenue sur mon compte
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <p className="text-base text-[#10261E]/80">
                Tu as déjà un compte ? C’est ici
              </p>
              <button
                type="button"
                onClick={onGoToLogin}
                className="rounded-lg border-2 border-[#0A3B2C] px-4 py-1.5 text-sm font-bold text-[#0A3B2C] transition-colors hover:bg-[#0A3B2C] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5B21B]"
              >
                Mon compte
              </button>
            </div>

            <h2 className="mt-8 rounded-xl bg-[#0A3B2C] px-5 py-4 text-center text-2xl font-extrabold text-[#F5B21B] sm:text-3xl">
              Créer ton compte LIPA
            </h2>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
              <Field label="Nom et prénoms" htmlFor="fullName" error={errors.fullName}>
                <input
                  id="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Ex : Emmerys Jean"
                  value={form.fullName}
                  onChange={(e) => update('fullName')(e.target.value)}
                  aria-invalid={Boolean(errors.fullName)}
