import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

interface HomePageProps {
  onCreateAccount: () => void;
  onLogin: () => void;
}

const SITE_URL = 'https://emmerys-lipa-african-v2.vercel.app';

const languages = [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
  { code: 'rn', name: 'Ikirundi' },
  { code: 'sw', name: 'Kiswahili' },
  { code: 'rw', name: 'Kinyarwanda' },
  { code: 'ln', name: 'Lingala' },
  { code: 'ar', name: 'العربية' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'ru', name: 'Русский' },
  { code: 'zh-CN', name: '中文' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'ur', name: 'اردو' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'pl', name: 'Polski' },
  { code: 'sv', name: 'Svenska' },
  { code: 'no', name: 'Norsk' },
  { code: 'da', name: 'Dansk' },
  { code: 'fi', name: 'Suomi' },
  { code: 'el', name: 'Ελληνικά' },
  { code: 'he', name: 'עברית' },
  { code: 'th', name: 'ไทย' },
  { code: 'vi', name: 'Tiếng Việt' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'ms', name: 'Bahasa Melayu' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'fa', name: 'فارسی' },
  { code: 'uk', name: 'Українська' },
  { code: 'ro', name: 'Română' },
  { code: 'hu', name: 'Magyar' },
  { code: 'cs', name: 'Čeština' },
  { code: 'sr', name: 'Српски' },
  { code: 'ha', name: 'Hausa' },
  { code: 'yo', name: 'Yorùbá' },
];

export default function HomePage({
  onCreateAccount,
  onLogin,
}: HomePageProps) {
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedLanguage, setSelectedLanguage] = useState('fr');

  useEffect(() => {
    const canvas = qrCanvasRef.current;

    if (canvas) {
      QRCode.toCanvas(
        canvas,
        SITE_URL,
        {
          width: 260,
          margin: 3,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#03451f',
            light: '#ffffff',
          },
        },
        (error) => {
          if (error) {
            console.error('Erreur de génération du QR code :', error);
          }
        }
      );
    }
  }, []);

  useEffect(() => {
    const scriptId = 'google-translate-script';

    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src =
        'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      document.body.appendChild(script);
    }

    (window as any).googleTranslateElementInit = () => {
      const google = (window as any).google;

      if (google?.translate?.TranslateElement) {
        new google.translate.TranslateElement(
          {
            pageLanguage: 'fr',
            autoDisplay: false,
          },
          'lipa-translate-widget'
        );
      }
    };

    return () => {
      delete (window as any).googleTranslateElementInit;
    };
  }, []);

  const changeLanguage = (languageCode: string) => {
    setSelectedLanguage(languageCode);

    const translateSelect = document.querySelector(
      '.goog-te-combo'
    ) as HTMLSelectElement | null;

    if (translateSelect) {
      translateSelect.value = languageCode;
      translateSelect.dispatchEvent(new Event('change'));
    }
  };

  return (
    <>
      <style>{`
        * {
          box-sizing: border-box;
        }

        html {
          scroll-behavior: smooth;
        }

        body {
          margin: 0;
          font-family: Arial, Helvetica, sans-serif;
          background: #ffffff;
          color: #17251c;
        }

        .lipa-home {
          width: 100%;
          min-height: 100vh;
          overflow: hidden;
          background: #ffffff;
        }

        .lipa-header {
          width: 100%;
          min-height: 82px;
          padding: 14px 6%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          background: #ffffff;
          border-bottom: 1px solid #e9eee9;
        }

        .lipa-brand {
          display: flex;
          flex-direction: column;
          text-decoration: none;
          color: #064b28;
          line-height: 1.1;
          flex-shrink: 0;
        }

        .lipa-brand strong {
          font-size: 25px;
          font-weight: 900;
          letter-spacing: 1px;
        }

        .lipa-brand small {
          margin-top: 5px;
          color: #c99b35;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .lipa-nav {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 28px;
        }

        .lipa-nav a {
          color: #26392d;
          text-decoration: none;
          font-size: 14px;
          font-weight: 700;
          transition: color 0.2s ease;
        }

        .lipa-nav a:hover {
          color: #c3942c;
        }

        .lipa-language {
          min-width: 135px;
          padding: 10px 12px;
          border: 1px solid #dce5dd;
          border-radius: 9px;
          background: #ffffff;
          color: #17482b;
          font-size: 13px;
          font-weight: 700;
          outline: none;
          cursor: pointer;
        }

        #lipa-translate-widget {
          display: none;
        }

        .goog-te-banner-frame,
        .goog-te-gadget,
        .goog-te-balloon-frame {
          display: none !important;
        }

        body {
          top: 0 !important;
        }

        .lipa-hero {
          width: 100%;
          padding: 65px 7%;
          display: grid;
          grid-template-columns: 1fr 1fr;
          align-items: center;
          gap: 55px;
          background:
            radial-gradient(circle at 85% 15%, rgba(216, 183, 104, 0.14), transparent 30%),
            linear-gradient(135deg, #f7faf6 0%, #ffffff 60%, #f4f8f2 100%);
        }

        .lipa-hero-content {
          max-width: 600px;
        }

        .lipa-label {
          display: inline-block;
          padding: 9px 16px;
          border-radius: 30px;
          background: #e8f2e9;
          color: #07512b;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 1.2px;
          text-transform: uppercase;
        }

        .lipa-hero h1 {
          margin: 23px 0 18px;
          color: #073e23;
          font-size: clamp(36px, 5vw, 59px);
          line-height: 1.12;
          font-weight: 900;
          letter-spacing: -1.5px;
        }

        .lipa-hero h1 span {
          color: #c4942d;
        }

        .lipa-hero-description {
          max-width: 530px;
          margin: 0;
          color: #536258;
          font-size: 17px;
          line-height: 1.8;
        }

        .lipa-hero-buttons {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          margin-top: 32px;
        }

        .lipa-button-primary,
        .lipa-button-secondary {
          min-height: 52px;
          padding: 0 25px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 10px;
          font-size: 15px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .lipa-button-primary {
          border: 2px solid #07512b;
          background: #07512b;
          color: #ffffff;
          box-shadow: 0 8px 20px rgba(7, 81, 43, 0.16);
        }

        .lipa-button-primary:hover {
          background: #04391e;
          border-color: #04391e;
          transform: translateY(-2px);
        }

        .lipa-button-secondary {
          border: 2px solid #07512b;
          background: #ffffff;
          color: #07512b;
        }

        .lipa-button-secondary:hover {
          background: #edf5ee;
          transform: translateY(-2px);
        }

        .lipa-hero-image-wrap {
          width: 100%;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .lipa-hero-image {
          display: block;
          width: 100%;
          max-width: 570px;
          height: auto;
          object-fit: contain;
          border-radius: 22px;
          box-shadow: 0 22px 55px rgba(18, 53, 31, 0.16);
        }

        .lipa-benefits {
          padding: 75px 7%;
          background: #ffffff;
        }

        .lipa-section-heading {
          max-width: 720px;
          margin: 0 auto 42px;
          text-align: center;
        }

        .lipa-section-heading span {
          color: #bd902d;
          font-size: 12px;
          font-weight: 900;
          letter-spacing: 2px;
          text-transform: uppercase;
        }

        .lipa-section-heading h2 {
          margin: 12px 0;
          color: #073e23;
          font-size: clamp(28px, 4vw, 40px);
          font-weight: 900;
        }

        .lipa-section-heading p {
          margin: 0;
          color: #68756c;
          font-size: 15px;
          line-height: 1.7;
        }

        .lipa-benefit-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 20px;
          max-width: 1250px;
          margin: 0 auto;
        }

        .lipa-benefit-card {
          min-height: 210px;
          padding: 27px 22px;
          border: 1px solid #e6ede6;
          border-radius: 16px;
          background: #ffffff;
          box-shadow: 0 8px 25px rgba(15, 57, 30, 0.045);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        .lipa-benefit-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 15px 35px rgba(15, 57, 30, 0.09);
        }

        .lipa-benefit-icon {
          width: 48px;
          height: 48px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 13px;
          background: #eaf3eb;
          color: #07512b;
          font-size: 24px;
        }

        .lipa-benefit-card h3 {
          margin: 19px 0 9px;
          color: #10452a;
          font-size: 17px;
          font-weight: 900;
        }

        .lipa-benefit-card p {
          margin: 0;
          color: #68756c;
          font-size: 14px;
          line-height: 1.7;
        }

        .lipa-about {
          padding: 75px 7%;
          background: #f4f8f3;
        }

        .lipa-about-inner {
          max-width: 950px;
          margin: 0 auto;
          text-align: center;
        }

        .lipa-about h2 {
          margin: 0 0 20px;
          color: #074326;
          font-size: clamp(27px, 4vw, 39px);
          font-weight: 900;
        }

        .lipa-about h2 span {
          color: #c3942c;
        }

        .lipa-about p {
          margin: 0 auto;
          max-width: 850px;
          color: #56645a;
          font-size: 16px;
          line-height: 1.9;
        }

        .lipa-qr-section {
          width: 100%;
          padding: 65px 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #ffffff;
        }

        .lipa-qr-card {
          width: 100%;
          max-width: 350px;
          padding: 28px 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          border: 1px solid #e4ebe4;
          border-radius: 20px;
          background: #ffffff;
          box-shadow: 0 12px 35px rgba(7, 63, 34, 0.09);
        }

        .lipa-qr-card canvas {
          display: block;
          width: 260px;
          max-width: 100%;
          height: auto;
          image-rendering: pixelated;
        }

        .lipa-qr-text {
          margin: 16px 0 0;
          color: #03451f;
          font-size: 20px;
          font-weight: 900;
          letter-spacing: 2px;
          text-align: center;
        }

        .lipa-footer {
          padding: 42px 7% 25px;
          background: #063c22;
          color: #ffffff;
        }

        .lipa-footer-inner {
          max-width: 1250px;
          margin: 0 auto;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 35px;
          flex-wrap: wrap;
        }

        .lipa-footer-brand strong {
          display: block;
          font-size: 23px;
          font-weight: 900;
          letter-spacing: 1px;
        }

        .lipa-footer-brand span {
          display: block;
          margin-top: 7px;
          color: #e2bd63;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 2px;
        }

        .lipa-footer p {
          max-width: 350px;
          color: #d5e2d8;
          font-size: 14px;
          line-height: 1.7;
        }

        .lipa-footer a {
          color: #ffffff;
          text-decoration: none;
        }

        .lipa-footer a:hover {
          color: #e2bd63;
        }

        .lipa-footer-bottom {
          max-width: 1250px;
          margin: 30px auto 0;
          padding-top: 20px;
          border-top: 1px solid rgba(255, 255, 255, 0.17);
          color: #c8d7cc;
          font-size: 12px;
          text-align: center;
        }

        @media (max-width: 950px) {
          .lipa-header {
            padding: 15px 4%;
          }

          .lipa-nav {
            gap: 15px;
          }

          .lipa-hero {
            padding: 55px 5%;
            gap: 30px;
          }

          .lipa-benefit-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 700px) {
          .lipa-header {
            flex-wrap: wrap;
            justify-content: space-between;
            padding: 15px 5%;
          }

          .lipa-brand strong {
            font-size: 21px;
          }

          .lipa-nav {
            width: 100%;
            order: 3;
            justify-content: space-between;
            gap: 10px;
            padding-top: 12px;
            border-top: 1px solid #edf0ed;
          }

          .lipa-nav a {
            font-size: 12px;
          }

          .lipa-language {
            min-width: 115px;
            max-width: 145px;
            font-size: 12px;
          }

          .lipa-hero {
            grid-template-columns: 1fr;
            padding: 42px 6%;
            gap: 35px;
          }

          .lipa-hero-content {
            text-align: center;
            margin: 0 auto;
          }

          .lipa-hero-description {
            margin: 0 auto;
            font-size: 15px;
          }

          .lipa-hero-buttons {
            justify-content: center;
          }

          .lipa-hero-image {
            max-width: 520px;
          }

          .lipa-benefits,
          .lipa-about {
            padding: 55px 6%;
          }

          .lipa-benefit-grid {
            grid-template-columns: 1fr;
            gap: 15px;
          }

          .lipa-benefit-card {
            min-height: auto;
          }

          .lipa-footer-inner {
            flex-direction: column;
            gap: 20px;
          }
        }

        @media (max-width: 380px) {
          .lipa-nav {
            gap: 7px;
          }

          .lipa-nav a {
            font-size: 11px;
          }

          .lipa-hero h1 {
            font-size: 34px;
          }

          .lipa-button-primary,
          .lipa-button-secondary {
            width: 100%;
          }
        }
      `}</style>

      <main className="lipa-home">
        <header className="lipa-header">
          <a href="#accueil" className="lipa-brand">
            <strong>LIPA AFRICAN</strong>
            <small>ALL FOR ONE APP</small>
          </a>

          <nav className="lipa-nav">
            <a href="#accueil">Accueil</a>
            <a href="#solutions">Nos solutions</a>
            <a href="#apropos">À propos</a>
            <a href="/support">Support</a>
          </nav>

          <select
            className="lipa-language"
            value={selectedLanguage}
            onChange={(event) => changeLanguage(event.target.value)}
            aria-label="Choisir la langue"
          >
            {languages.map((language) => (
              <option key={language.code} value={language.code}>
                {language.name}
              </option>
            ))}
          </select>

          <div id="lipa-translate-widget" />
        </header>

        <section className="lipa-hero" id="accueil">
          <div className="lipa-hero-content">
            <span className="lipa-label">
              La plateforme digitale africaine
            </span>

            <h1>
              Bienvenue sur <span>LIPA AFRICAN</span>
            </h1>

            <p className="lipa-hero-description">
              Une plateforme conçue pour simplifier les paiements et
              accompagner les artistes, entrepreneurs et commerçants
              africains dans leurs activités.
            </p>

            <div className="lipa-hero-buttons">
              <button
                type="button"
                className="lipa-button-primary"
                onClick={onCreateAccount}
              >
                Créer un compte
              </button>

              <button
                type="button"
                className="lipa-button-secondary"
                onClick={onLogin}
              >
                Se connecter
              </button>
            </div>
          </div>

          <div className="lipa-hero-image-wrap">
            <img
              src="/images/lipa-photo-principale.webp"
              alt="Présentation de LIPA AFRICAN"
              className="lipa-hero-image"
            />
          </div>
        </section>

        <section className="lipa-benefits" id="solutions">
          <div className="lipa-section-heading">
            <span>Nos solutions</span>
            <h2>Une seule plateforme, plusieurs possibilités</h2>
            <p>
              LIPA AFRICAN accompagne les professionnels et les créateurs
              dans la gestion de leurs activités et de leurs paiements.
            </p>
          </div>

          <div className="lipa-benefit-grid">
            <article className="lipa-benefit-card">
              <div className="lipa-benefit-icon">🎤</div>
              <h3>Pour les artistes</h3>
              <p>
                Recevez le soutien de vos fans et partagez vos liens de
                paiement simplement.
              </p>
            </article>

            <article className="lipa-benefit-card">
              <div className="lipa-benefit-icon">🏪</div>
              <h3>Pour les commerçants</h3>
              <p>
                Facilitez les paiements de vos clients et développez
                votre activité.
              </p>
            </article>

            <article className="lipa-benefit-card">
              <div className="lipa-benefit-icon">💼</div>
              <h3>Pour les entrepreneurs</h3>
              <p>
                Disposez d'un espace pour accompagner et organiser
                vos activités professionnelles.
              </p>
            </article>

            <article className="lipa-benefit-card">
              <div className="lipa-benefit-icon">🌍</div>
              <h3>Pour tous</h3>
              <p>
                Une expérience pensée pour connecter les utilisateurs
                et faciliter les échanges en Afrique.
              </p>
            </article>
          </div>
        </section>

        <section className="lipa-about" id="apropos">
          <div className="lipa-about-inner">
            <h2>
              LIPA AFRICAN — <span>ALL FOR ONE APP</span>
            </h2>

            <p>
              LIPA AFRICAN est une plateforme digitale qui ambitionne de
              faciliter les paiements et de rapprocher les artistes,
              commerçants, entrepreneurs et leurs clients. Notre objectif
              est de proposer une expérience simple, accessible et adaptée
              aux besoins du marché africain.
            </p>
          </div>
        </section>

        <section className="lipa-qr-section">
          <div className="lipa-qr-card">
            <canvas
              ref={qrCanvasRef}
              aria-label="QR code pour accéder au site LIPA AFRICAN"
            />
            <p className="lipa-qr-text">ALL FOR ONE APP</p>
          </div>
        </section>

        <footer className="lipa-footer">
          <div className="lipa-footer-inner">
            <div className="lipa-footer-brand">
              <strong>LIPA AFRICAN</strong>
              <span>ALL FOR ONE APP</span>
              <p>
                Une plateforme digitale pour simplifier les paiements
                et accompagner les activités en Afrique.
              </p>
            </div>

            <div>
              <strong>Contact et assistance</strong>
              <p>
                Email :{' '}
                <a href="mailto:support.lipaafrican@gmail.com">
                  support.lipaafrican@gmail.com
                </a>
              </p>
              <p>
                <a href="/support">Contacter le support</a>
              </p>
            </div>
          </div>

          <div className="lipa-footer-bottom">
            © {new Date().getFullYear()} LIPA AFRICAN.
            Tous droits réservés.
          </div>
        </footer>
      </main>
    </>
  );
}
