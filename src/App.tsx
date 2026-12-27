import { Component, useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import SignupPage from './pages/SignupPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AdminPage from './pages/AdminPage';
import PublicPaymentPage from './pages/PublicPaymentPage';
import SettingsPage from './pages/SettingsPage';
import SupportPage from './pages/SupportPage';
import LegalPage from './pages/LegalPage';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ padding: 24, fontFamily: 'sans-serif' }}>
          <h1>Erreur d&apos;affichage</h1>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{String(this.state.error.message)}</pre>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
            {String(this.state.error.stack || '').slice(0, 800)}
          </pre>
        </main>
      );
    }
    return this.props.children;
  }
}

function AppRoutes() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const currentPath = pathname.replace(/\/+$/, '') || '/';
  // Page secrète du patron : /admin (le contrôle d'accès réel est dans Supabase).
  const isAdminRoute = currentPath === '/admin';
  const publicMatch = currentPath.match(/^\/p\/([^/]+)$/);
  const isSettingsRoute = currentPath === '/parametres';
  const isSupportRoute = currentPath === '/support';
  const legalKind =
    currentPath === '/conditions'
      ? 'conditions'
      : currentPath === '/confidentialite'
        ? 'confidentialite'
        : currentPath === '/mentions-legales'
          ? 'mentions'
          : null;

  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<'signup' | 'login'>(
    isAdminRoute || publicMatch || isSupportRoute || isSettingsRoute ? 'login' : 'signup',
  );

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Pages légales : accessibles à tout le monde, sans connexion.
  if (legalKind) {
    return (
      <ErrorBoundary>
        <LegalPage kind={legalKind} />
      </ErrorBoundary>
    );
  }

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0A3B2C] text-xl font-black tracking-wide text-[#F5B21B]">
        LIPA
      </main>
    );
  }

  if (publicMatch) {
    return (
      <ErrorBoundary>
        <PublicPaymentPage slug={decodeURIComponent(publicMatch[1])} />
      </ErrorBoundary>
    );
  }
  if (isSupportRoute) {
    return (
      <ErrorBoundary>
        <div className="mx-auto max-w-3xl px-4 pt-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-xs font-bold text-violet-900 transition hover:bg-violet-50"
          >
            ← Retour
          </button>
        </div>
        <SupportPage />
      </ErrorBoundary>
    );
  }
  if (session && isAdminRoute) {
    return (
      <ErrorBoundary>
        <AdminPage />
      </ErrorBoundary>
    );
  }
  if (session && isSettingsRoute) {
    return (
      <ErrorBoundary>
        <SettingsRoute userId={session.user.id} />
      </ErrorBoundary>
    );
  }
  if (session) {
    return (
      <ErrorBoundary>
        <DashboardPage userId={session.user.id} />
      </ErrorBoundary>
    );
  }

  return view === 'signup' ? (
    <SignupPage onGoToLogin={() => setView('login')} />
  ) : (
    <LoginPage onGoToSignup={() => setView('signup')} />
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

function SettingsRoute({ userId }: { userId: string }) {
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    void supabase
      .from('profiles')
      .select('id,full_name,username,email,slug,country_code,phone,avatar_url,link_views,link_clicks,bio')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => setProfile(data));
  }, [userId]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.assign('/');
  };

  if (!profile) {
    return <main className="grid min-h-screen place-items-center">Chargement des paramètres…</main>;
  }

  return (
    <>
      <SettingsPage profile={profile} />
      <div className="mx-auto max-w-xl px-4 pb-10">
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700"
        >
          Se déconnecter
        </button>
      </div>
    </>
  );
}
