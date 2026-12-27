
import { useState } from 'react';

type HomePageProps = {
  onCreateAccount: () => void;
  onLogin: () => void;
};

export default function HomePage({
  onCreateAccount,
  onLogin,
}: HomePageProps) {
  const [language, setLanguage] = useState<'fr' | 'en'>('fr');

  const content = {
    fr: {
      home: 'Accueil',
      solutions: 'Nos solutions',
      about: 'À propos',
      support: 'Support',
      title: 'Le paiement africain entre dans une nouvelle dimension.',
      description:
        'Recevez, envoyez et gérez vos paiements en toute simplicité.',
      create: 'Créer un compte',
      already: 'Tu as déjà un compte ?',
      login: 'Se connecter',
      artists: 'Pour les artistes',
      entrepreneurs: 'Pour les entrepreneurs',
      merchants: 'Pour les commerçants',
      everyone: 'Pour tous les utilisateurs',
      artistText: 'Recevez les paiements de vos fans.',
      entrepreneurText: 'Développez votre activité avec LIPA AFRICAN.',
      merchantText: 'Facilitez les paiements de vos clients.',
      everyoneText: 'Une expérience simple et accessible.',
      learn: 'En savoir plus',
      scan: 'Scannez pour découvrir LIPA AFRICAN',
      slogan: 'Ensemble, faisons grandir l’Afrique !',
      security: 'Sécurité',
      speed: 'Rapidité',
      trust: 'Confiance',
      mobile: 'Paiement mobile',
      demo: 'Visuels de démonstration : les écrans présentés sont illustratifs.',
    },
    en: {
      home: 'Home',
      solutions: 'Our solutions',
      about: 'About us',
      support: 'Support',
      title: 'African payments enter a new dimension.',
      description:
        'Receive, send and manage your payments with ease.',
      create: 'Create an account',
      already: 'Already have an account?',
      login: 'Log in',
      artists: 'For artists',
      entrepreneurs: 'For entrepreneurs',
      merchants: 'For merchants',
      everyone: 'For everyone',
      artistText: 'Receive payments from your fans.',
      entrepreneurText: 'Grow your business with LIPA AFRICAN.',
      merchantText: 'Make it easier for your customers to pay.',
      everyoneText: 'A simple and accessible experience.',
      learn: 'Learn more',
      scan: 'Scan to discover LIPA AFRICAN',
      slogan: 'Together, let’s grow Africa!',
      security: 'Security',
      speed: 'Speed',
      trust: 'Trust',
      mobile: 'Mobile payments',
      demo: 'Demonstration visuals: the screens shown are illustrative.',
    },
  };

  const t = content[language];

  const qrUrl =
    'https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=' +
    encodeURIComponent(window.location.origin);

  return (
    <main className="min-h-screen overflow-hidden bg-[#F7F5EF] text-[#103D2B]">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-[#E7E2D5] bg-white/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <a href="/" className="flex items-center gap-2">
            <span className="text-3xl">🌍</span>
            <span className="leading-tight">
              <strong className="block text-xl font-black tracking-tight text-[#07512F]">
                LIPA AFRICAN
              </strong>
              <span className="text-xs font-bold tracking-widest text-[#B58A24]">
                ALL FOR APP
              </span>
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-bold md:flex">
            <a href="#accueil" className="hover:text-[#B58A24]">
              {t.home}
            </a>
            <a href="#solutions" className="hover:text-[#B58A24]">
              {t.solutions}
            </a>
            <a href="#apropos" className="hover:text-[#B58A24]">
              {t.about}
            </a>
            <a href="/support" className="hover:text-[#B58A24]">
              {t.support}
            </a>
          </nav>

          <select
            aria-label="Choisir la langue de la page d'accueil"
            value={language}
            onChange={(event) =>
              setLanguage(event.target.value as 'fr' | 'en')
            }
            className="rounded-xl border border-[#D8D4C8] bg-white px-3 py-2 text-sm font-bold outline-none focus:border-[#0A7041]"
          >
            <option value="fr">🇫🇷 Français</option>
            <option value="en">🇬🇧 English</option>
          </select>
        </div>
      </header>

      {/* Grande publicité du Boss LIPA */}
      <section id="accueil" className="bg-[#063D27]">
        <div className="mx-auto max-w-7xl px-3 py-4 md:px-6">
          <div className="overflow-hidden rounded-2xl bg-white shadow-2xl">
            <img
              src="/lipa-boss-publicite.png"
              alt="Publicité du fondateur présentant LIPA AFRICAN"
              className="h-auto w-full object-contain"
            />
          </div>
          <p className="mt-2 text-center text-xs text-white/75">
            {t.demo}
          </p>
        </div>
      </section>

      {/* Présentation des solutions */}
      <section id="solutions" className="mx-auto max-w-7xl px-4 py-14">
        <div className="mx-auto mb-9 max-w-3xl text-center">
          <p className="mb-2 text-sm font-black uppercase tracking-[0.2em] text-[#B58A24]">
            LIPA AFRICAN — ALL FOR APP
          </p>
          <h1 className="text-3xl font-black leading-tight text-[#06452C] md:text-5xl">
            {t.title}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-gray-600 md:text-lg">
            {t.description}
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: '🎵',
              title: t.artists,
              description: t.artistText,
            },
            {
              icon: '💼',
              title: t.entrepreneurs,
              description: t.entrepreneurText,
            },
            {
              icon: '🏪',
              title: t.merchants,
              description: t.merchantText,
            },
            {
              icon: '📱',
              title: t.everyone,
              description: t.everyoneText,
            },
          ].map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-[#E7E0CE] bg-white p-6 text-center shadow-md transition hover:-translate-y-1 hover:shadow-xl"
            >
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-[#EAF4EC] text-3xl">
                {item.icon}
              </div>
              <h2 className="text-lg font-black text-[#07512F]">
                {item.title}
              </h2>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-gray-600">
                {item.description}
              </p>
              <button
                type="button"
                onClick={onCreateAccount}
                className="mt-4 rounded-full bg-[#07512F] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#0A7041]"
              >
                {t.learn} →
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Publicité avec personnages fictifs */}
      <section className="bg-white py-8">
        <div className="mx-auto max-w-7xl px-3 md:px-6">
          <div className="overflow-hidden rounded-2xl shadow-xl">
            <img
              src="/lipa-publicites-equipe.png"
              alt="Publicité LIPA AFRICAN avec des personnages fictifs"
              className="h-auto w-full object-contain"
            />
          </div>
          <p className="mt-2 text-center text-xs text-gray-500">
            {t.demo}
          </p>
        </div>
      </section>

      {/* Inscription et QR code */}
      <section id="apropos" className="bg-[#06452C] px-4 py-14 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.2em] text-[#F5C342]">
              ALL FOR APP
            </p>
            <h2 className="mt-3 text-3xl font-black leading-tight md:text-4xl">
              {t.slogan}
            </h2>
            <p className="mt-4 max-w-lg leading-relaxed text-white/80">
              LIPA AFRICAN vous propose un espace pour découvrir nos
              solutions de paiement et créer votre compte.
            </p>

            <button
              type="button"
              onClick={onCreateAccount}
              className="mt-7 rounded-full bg-[#F5B91B] px-8 py-4 text-base font-black text-[#173B20] shadow-lg transition hover:bg-[#FFD45B]"
            >
              {t.create} →
            </button>

            <p className="mt-5 text-sm">
              {t.already}{' '}
              <button
                type="button"
                onClick={onLogin}
                className="font-black text-[#F5C342] underline underline-offset-4"
              >
                {t.login}
              </button>
            </p>
          </div>

          <div className="rounded-3xl bg-white p-6 text-center text-[#103D2B] shadow-2xl">
            <h3 className="text-xl font-black">{t.scan}</h3>
            <img
              src={qrUrl}
              alt="QR code pour ouvrir le site LIPA AFRICAN"
              className="mx-auto my-5 h-52 w-52 rounded-lg"
            />
            <p className="text-2xl font-black tracking-widest text-[#B58A24]">
              ALL FOR APP
            </p>
            <button
              type="button"
              onClick={onCreateAccount}
              className="mt-5 w-full rounded-full bg-[#07512F] px-5 py-3 font-black text-white transition hover:bg-[#0A7041]"
            >
              {t.create} →
            </button>
          </div>
        </div>
      </section>

      {/* Pied de page */}
      <footer className="bg-[#032D1D] px-4 py-8 text-center text-white">
        <p className="text-xl font-black tracking-wide">
          LIPA AFRICAN
        </p>
        <p className="mt-1 text-sm font-bold text-[#F5C342]">
          ALL FOR APP
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-6 text-sm font-semibold text-white/80">
          <span>✓ {t.security}</span>
          <span>✓ {t.speed}</span>
          <span>✓ {t.trust}</span>
          <span>✓ {t.mobile}</span>
        </div>

        <p className="mt-7 text-xs text-white/50">
          © {new Date().getFullYear()} LIPA AFRICAN. Tous droits réservés.
        </p>
      </footer>
    </main>
  );
}
