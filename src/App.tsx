import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import SignupPage from './pages/SignupPage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AdminPage from './pages/AdminPage';
import PublicPaymentPage from './pages/PublicPaymentPage';
import SettingsPage from './pages/SettingsPage';
import SupportPage from './pages/SupportPage';

// Page secrète du patron : /admin (le contrôle d'accès réel est dans Supabase).
const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
const isAdminRoute = currentPath === '/admin';
const publicMatch = currentPath.match(/^\/p\/([^/]+)$/);
const isSettingsRoute = currentPath === '/parametres';
const isSupportRoute = currentPath === '/support';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<'signup' | 'login'>(isAdminRoute || publicMatch || isSupportRoute || isSettingsRoute ? 'login' : 'signup');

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

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0A3B2C] text-xl font-black tracking-wide text-[#F5B21B]">
        LIPA
      </main>
    );
  }

  if (publicMatch) return <PublicPaymentPage slug={decodeURIComponent(publicMatch[1])} />;
  if (isSupportRoute) return <SupportPage />;
  if (session && isAdminRoute) return <AdminPage />;
  if (session && isSettingsRoute) return <SettingsRoute userId={session.user.id} />;
  if (session) return <DashboardPage userId={session.user.id} />;

  return view === 'signup' ? (
    <SignupPage onGoToLogin={() => setView('login')} />
  ) : (
    <LoginPage onGoToSignup={() => setView('signup')} />
  );
}

function SettingsRoute({userId}:{userId:string}) {
 const [profile,setProfile]=useState<any>(null);
 useEffect(()=>{void supabase.from('profiles').select('id,full_name,username,email,slug,country_code,phone,avatar_url,link_views,link_clicks,bio').eq('id',userId).maybeSingle().then(({data})=>setProfile(data));},[userId]);
 return profile ? <SettingsPage profile={profile}/> : <main className="grid min-h-screen place-items-center">Chargement des paramètres…</main>;
}
