
import React from 'react';

interface HomePageProps {
  onCreateAccount: () => void;
  onLogin: () => void;
}

export default function HomePage({
  onCreateAccount,
  onLogin,
}: HomePageProps) {
  return (
    <main className="lipa-home">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .lipa-home {
          min-height: 100vh;
          background: #f7faf7;
          color: #063d20;
          font-family: Arial, Helvetica, sans-serif;
        }

        .lipa-header {
          min-height: 76px;
          padding: 14px 5%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          flex-wrap: wrap;
          background: white;
          border-bottom: 1px solid #e4eee6;
        }

        .lipa-brand {
          font-size: 25px;
          font-weight: 900;
          color: #075b2b;
          letter-spacing: -1px;
        }

        .lipa-brand small {
          display: block;
          color: #d9a900;
          font-size: 12px;
          letter-spacing: 3px;
          text-align: center;
        }

        .lipa-nav {
          display: flex;
          align-items: center;
          gap: 25px;
          flex-wrap: wrap;
          font-size: 14px;
          font-weight: 700;
        }

        .lipa-nav span {
          color: #164b2b;
        }

        .lipa-nav button,
        .lipa-primary,
        .lipa-secondary {
          border: 0;
          cursor: pointer;
          font-weight: 800;
          border-radius: 30px;
          padding: 14px 23px;
          font-size: 15px;
        }

        .lipa-nav button,
        .lipa-primary {
          background: #087332;
          color: white;
        }

        .lipa-primary:hover,
        .lipa-nav button:hover {
          background: #064d23;
        }

        .lipa-hero {
          width: 100%;
          background: white;
        }

        .lipa-hero img {
          display: block;
          width: 100%;
          height: auto;
          object-fit: contain;
        }

        .lipa-actions {
          padding: 35px 18px 45px;
          text-align: center;
          background: white;
        }

        .lipa-actions h1 {
          font-size: clamp(25px, 4vw, 38px);
          margin: 0 0 12px;
          color: #07552a;
        }

        .lipa-actions p {
          color: #52675a;
          font-size: 16px;
          margin: 0 0 25px;
        }

        .lipa-buttons {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 14px;
          flex-wrap: wrap;
        }

        .lipa-primary {
          background: #f3c400;
          color: #102d18;
          padding: 17px 30px;
          font-size: 16px;
        }

        .lipa-primary:hover {
          background: #dfb300;
        }

        .lipa-secondary {
          background: white;
          color: #087332;
          border: 2px solid #087332;
          padding: 15px 27px;
        }

        .lipa-footer {
          background: #03451f;
          color: white;
          text-align: center;
          padding: 25px 15px;
          font-size: 14px;
        }

        .lipa-footer strong {
          color: #f5cb16;
        }

        @media (max-width: 650px) {
          .lipa-header {
            justify-content: center;
            text-align: center;
          }

          .lipa-nav {
            justify-content: center;
            gap: 13px;
          }

          .lipa-nav span {
            font-size: 12px;
          }

          .lipa-nav button {
            padding: 11px 16px;
          }

          .lipa-actions {
            padding: 28px 15px 35px;
          }

          .lipa-buttons {
            flex-direction: column;
          }

          .lipa-buttons button {
            width: 100%;
            max-width: 330px;
          }
        }
      `}</style>

      <header className="lipa-header">
        <div className="lipa-brand">
          LIPA AFRICAN
          <small>ALL FOR APP</small>
        </div>

        <nav className="lipa-nav">
          <span>Accueil</span>
          <span>Nos solutions</span>
          <span>À propos</span>
          <span>Support</span>
          <button onClick={onCreateAccount}>
            Créer un compte
          </button>
        </nav>
      </header>

      <section className="lipa-hero">
        <img
          src="/lipa-quatre-personnages.png"
          alt="Publicité LIPA AFRICAN avec quatre versions du même personnage"
        />
      </section>

      <section className="lipa-actions">
        <h1>Bienvenue chez LIPA AFRICAN</h1>
        <p>
          Votre argent. Votre activité. Votre avenir.
          <br />
          Découvrez notre plateforme et créez votre compte.
        </p>

        <div className="lipa-buttons">
          <button
            className="lipa-primary"
            onClick={onCreateAccount}
          >
            Créer un compte →
          </button>

          <button
            className="lipa-secondary"
            onClick={onLogin}
          >
            Tu as déjà un compte ? Se connecter
          </button>
        </div>
      </section>

      <footer className="lipa-footer">
        <strong>LIPA AFRICAN — ALL FOR APP</strong>
        <br />
        Ensemble, faisons grandir l'Afrique !
        <br />
        © 2026 LIPA AFRICAN. Tous droits réservés.
      </footer>
    </main>
  );
}
