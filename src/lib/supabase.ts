import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as
  | string
  | undefined;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variables manquantes : VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY (voir .env.example)',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Adresse publique des liens de paiement : BASE_URL/p/nom-du-client
// Si VITE_PUBLIC_BASE_URL n'est pas défini (ou vide), on utilise l'adresse réelle du site.
// Le jour où tu achètes ton domaine, le lien change tout seul.
export const PUBLIC_BASE_URL = (
  (import.meta.env.VITE_PUBLIC_BASE_URL as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '')
).replace(/\/$/, '');

// Même adresse sans http:// pour l'affichage (ex : emmerys-lipa-african-v2.vercel.app)
export const PUBLIC_HOST = PUBLIC_BASE_URL.replace(/^https?:\/\//, '');

export const linkFor = (slug: string): string => `${PUBLIC_BASE_URL}/p/${slug}`;
export const displayLinkFor = (slug: string): string => `${PUBLIC_HOST}/p/${slug}`;

export interface Profile {
  id: string;
  full_name: string;
  username: string;
  email: string;
  slug: string;
  country_code: string | null;
  phone: string | null;
  avatar_url: string | null;
  link_views: number;
  link_clicks: number;
}

export type TransactionStatus = 'paid' | 'pending' | 'failed';

export interface Transaction {
  id: string;
  created_at: string;
  client_name: string;
  client_phone: string | null;
  client_country: string | null;
  amount: number;
  currency: string;
  status: TransactionStatus;
}

// ---- Partie 3 : portefeuille et retraits ----

export type Currency = 'BIF' | 'CDF' | 'RWF' | 'USD' | 'XAF' | 'KES' | 'UGX' | 'TZS';
export const CURRENCIES: Currency[] = ['BIF', 'CDF', 'RWF', 'USD', 'XAF', 'KES', 'UGX', 'TZS'];

export type WithdrawalStatus = 'en_attente' | 'paye' | 'refuse';

export interface Withdrawal {
  id: string;
  artiste_id: string;
  nom: string;
  numero_retrait: string;
  montant: number;
  devise: Currency;
  statut: WithdrawalStatus;
  date: string;
}
