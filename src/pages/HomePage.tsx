
import React, { useState } from 'react';

interface HomePageProps {
  onCreateAccount: () => void;
  onLogin: () => void;
}

const languages = [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
  { code: 'rn', name: 'Ikirundi' },
  { code: 'sw', name: 'Kiswahili' },
  { code: 'rw', name: 'Ikinyarwanda' },
  { code: 'ln', name: 'Lingála' },
  { code: 'ar', name: 'العربية' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'zh-CN', name: '中文' },
  { code: 'ja', name: '日本語' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'ru', name: 'Русский' },
  { code: 'ko', name: '한국어' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'pl', name: 'Polski' },
  { code: 'sv', name: 'Svenska' },
  { code: 'el', name: 'Ελληνικά' },
  { code: 'he', name: 'עברית' },
  { code: 'th', name: 'ไทย' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'uk', name: 'Українська' },
  { code: 'fa', name: 'فارسی' },
  { code: 'am', name: 'አማርኛ' },
  { code: 'ha', name: 'Hausa' },
  { code: 'yo', name: 'Yorùbá' },
  { code: 'zu', name: 'isiZulu' },
  { code: 'af', name: 'Afrikaans' },
  { code: 'so', name: 'Soomaali' },
  { code: 'mg', name: 'Malagasy' },
  { code: 'sn', name: 'ChiShona' },
  { code: 'ny', name: 'Chichewa' },
  { code: 'km', name: 'ខ្មែរ' },
  { code: 'ne', name: 'नेपाली' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'ur', name: 'اردو' }
];

export default function HomePage({
  onCreateAccount,
  onLogin,
}: HomePageProps) {
  const [selectedLanguage, setSelectedLanguage] = useState('fr');

  const changeLanguage = (language: string) => {
    setSelectedLanguage(language);

    if (language === 'fr') {
      window.location.reload();
      return;
    }

    const googleTranslate = document.querySelector(
      '.goog-te-combo'
    ) as HTMLSelectElement | null;

    if (googleTranslate) {
      googleTranslate.value = language;
      googleTranslate.dispatchEvent(new Event('change'));
    } else {
      alert(
        "La traduction automatique n'est pas disponible dans ce navigateur. Utilisez la fonction Traduire de votre navigateur."
      );
    }
  };

  React.useEffect(() => {
    if (document.getElementById('lipa-google-translate')) return;

    const script = document.createElement('script');
    script.id = 'lipa-google-translate';
    script.src =
      'https://translate.google.com/translate_a/element.js?cb=lipaGoogleTranslateInit';
    script.async = true;
    document.body.appendChild(script);

    (window as any).lipaGoogleTranslateInit = () => {
      if ((window as any).google?.translate?.TranslateElement) {
        new (window as any).google.translate.TranslateElement(
          {
            pageLanguage: 'fr',
            autoDisplay: false,
          },
          'lipa-translate-widget'
        );
      }
    };

    return () => {
      delete (window as any).lipaGoogleTranslateInit;
    };
  }, []);

  return (
    <main className="min-h-screen bg-white text-green-950">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .lipa-header {
          min-height: 82px;
          padding: 14px 5%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          flex-wrap: wrap;
          background: #fff;
          border-bottom: 1px solid #e5eee7;
        }

        .lipa-logo {
          color: #075b2b;
          font-size: 27px;
          font-weight: 900;
          line-height: 1;
        }

        .lipa-logo small {
          display: block;
          color: #d5a900;
          font-size: 12px;
          letter-spacing: 4px;
          margin-top: 7px;
        }

        .lipa-menu {
          display: flex;
          align-items: center;
          gap: 25px;
          flex-wrap: wrap;
        }

        .lipa-menu a {
          color: #075b2b;
          text-decoration: none;
          font-size: 16px;
          font-weight: 900;
          padding: 10px 4px;
          display: inline-block;
        }

        .lipa-menu a:hover {
          color: #d5a900;
        }

        .lipa-language {
          border: 2px solid #087332;
          border-radius: 25px;
          padding: 11px 14px;
          color: #075b2b;
          background: white;
          font-weight: 800;
          cursor: pointer;
          max-width: 190px;
        }

        .lipa-button {
          border: 0;
          border-radius: 30px;
          padding: 15px 25px;
          font-size: 15px;
          font-weight: 800;
          cursor: pointer;
          transition: .2s;
        }

        .lipa-green {
          background: #087332;
          color: white;
        }

        .lipa-green:hover {
          background: #03491e;
        }

        .lipa-yellow {
          background: #f4c900;
          color: #143a20;
        }

        .lipa-yellow:hover {
          background: #dfb400;
        }

        .lipa-main-image {
          width: 100%;
          background: #03451f;
        }

        .lipa-main-image img {
          display: block;
          width: 100%;
          height: auto;
          object-fit: contain;
        }

        .lipa-welcome {
          padding: 55px 20px;
          text-align: center;
          background: #fff;
        }

        .lipa-welcome h1 {
          color: #075b2b;
          font-size: clamp(27px, 4vw, 42px);
          font-weight: 900;
          margin: 0 0 15px;
        }

        .lipa-welcome p {
          color: #52675a;
          font-size: 17px;
          line-height: 1.7;
          margin: 0 auto 28px;
          max-width: 650px;
        }

        .lipa-actions {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 15px;
          flex-wrap: wrap;
        }

        .lipa-benefits {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 18px;
          padding: 35px 5%;
          background: #f3f8f3;
        }

        .lipa-benefit {
          background: white;
          padding: 25px 18px;
          border: 1px solid #e0eadf;
          border-radius: 16px;
          text-align: center;
        }

        .lipa-benefit h2 {
          color: #087332;
          font-size: 18px;
          margin: 0 0 10px;
        }

        .lipa-benefit p {
          color: #53645a;
          font-size: 14px;
          line-height: 1.6;
          margin: 0;
        }

        .lipa-footer {
          background: #03451f;
          color: white;
          text-align: center;
          padding: 35px 15px;
          line-height: 1.9;
        }

        .lipa-footer strong {
          color: #f4c900;
          font-size: 17px;
        }

        .lipa-phone {
          display: inline-block;
          color: #f4c900;
          font-size: 18px;
          font-weight: 900;
          text-decoration: none;
          margin: 5px 0;
          overflow-wrap: anywhere;
        }

        .lipa-phone:hover {
          text-decoration: underline;
        }

        #lipa-translate-widget {
          display: none;
        }

        @media (max-width: 750px) {
          .lipa-header {
            justify-content: center;
            text-align: center;
          }

          .lipa-menu {
            justify-content: center;
            gap: 15px;
          }

          .lipa-menu a {
            font-size: 14px;
            font-weight: 900;
          }

          .lipa-benefits {
            grid-template-columns: repeat(2, 1fr);
            padding: 25px 15px;
            gap: 12px;
          }
        }

        @media (max-width: 450px) {
          .lipa-benefits {
            grid-template-columns: 1fr;
          }

          .lipa-logo {
            font-size: 23px;
          }

          .lipa-actions {
            flex-direction: column;
          }

          .lipa-actions button {
            width: 100%;
            max-width: 330px;
          }

          .lipa-menu {
            gap: 10px;
          }

          .lipa-menu a {
            font-size: 13px;
            padding: 7px 3px;
          }
        }
      `}</style>

      <div id="lipa-translate-widget" />

      <header className="lipa-header">
        <div className="lipa-logo">
          LIPA AFRICAN
          <small>ALL FOR APP</small>
        </div>

        <nav className="lipa-menu">
          <a href="#accueil">Accueil</a>
          <a href="#solutions">Nos solutions</a>
          <a href="#apropos">À propos</a>
          <a href="#support">Support</a>
        </nav>

        <select
          className="lipa-language"
          value={selectedLanguage}
          onChange={(event) => changeLanguage(event.target.value)}
          aria-label="Choisir la langue"
        >
          {languages.map((language) => (
            <option key={language.code} value={language.code}>
              🌍 {language.name}
            </option>
          ))}
        </select>
      </header>

      <section id="accueil" className="lipa-main-image">
        <img
          src="/images/lipa-photo-principale.webp"
          alt="Présentation de LIPA AFRICAN par son fondateur"
        />
      </section>

      <section className="lipa-welcome">
        <h1>Bienvenue sur LIPA AFRICAN</h1>

        <p>
          Votre argent. Votre activité. Votre avenir.
          Découvrez une nouvelle expérience de paiement
          pensée pour l'Afrique.
        </p>

        <div className="lipa-actions">
          <button
            className="lipa-button lipa-yellow"
            onClick={onCreateAccount}
          >
            Créer un compte
          </button>

          <button
            className="lipa-button lipa-green"
            onClick={onLogin}
          >
            Tu as déjà un compte ? Se connecter
          </button>
        </div>
      </section>

      <section id="solutions" className="lipa-benefits">
        <article className="lipa-benefit">
          <h2>Pour les artistes</h2>
          <p>
            Recevez les paiements de vos fans grâce
            à votre lien de paiement.
          </p>
        </article>

        <article className="lipa-benefit">
          <h2>Pour les entrepreneurs</h2>
          <p>
            Développez votre activité et facilitez
            les paiements de vos clients.
          </p>
        </article>

        <article className="lipa-benefit">
          <h2>Pour les commerçants</h2>
          <p>
            Présentez vos solutions de paiement
            simplement à vos clients.
          </p>
        </article>

        <article className="lipa-benefit">
          <h2>Pour tous les utilisateurs</h2>
          <p>
            Découvrez une expérience simple
            et accessible.
          </p>
        </article>
      </section>

      <section id="apropos" className="lipa-welcome">
        <h1>LIPA AFRICAN ALL FOR APP</h1>

        <p>
          Une plateforme conçue pour accompagner
          les artistes, les entrepreneurs et les
          commerçants africains.
        </p>
      </section>

      <footer id="support" className="lipa-footer">
        <strong>LIPA AFRICAN ALL FOR APP</strong>
        <br />

        Support et assistance
        <br />

        Adresse e-mail :
        <br />

        <a
          className="lipa-phone"
          href="mailto:support.lipaafrican@gmail.com"
        >
          support.lipaafrican@gmail.com
        </a>

        <br />

        Ensemble, faisons grandir l'Afrique !
        <br />

        © 2026 LIPA AFRICAN. Tous droits réservés.
      </footer>
    </main>
  );
}
