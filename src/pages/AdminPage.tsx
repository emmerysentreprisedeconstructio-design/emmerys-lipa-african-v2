import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDate, formatMoney } from '../lib/format';
import { supabase, type Withdrawal, type WithdrawalStatus } from '../lib/supabase';

type Filter = WithdrawalStatus | 'tous';
type Access = 'checking' | 'granted' | 'denied';

const SERVER_ERRORS: Record<string, string> = {
  forbidden: 'Accès refusé.',
  request_not_found: 'Cette demande a déjà été traitée.',
};

const STATUS_BADGE: Record<WithdrawalStatus, { label: string; className: string }> = {
  en_attente: { label: 'En attente', className: 'bg-[#F59E0B] text-[#0B0B0B]' },
  paye: { label: 'PAYÉ', className: 'bg-[#16A34A] text-white' },
  refuse: { label: 'Refusé', className: 'bg-[#B3261E] text-white' },
};

export default function AdminPage() {
  const [access, setAccess] = useState<Access>('checking');
  const [requests, setRequests] = useState<Withdrawal[]>([]);
  const [filter, setFilter] = useState<Filter>('en_attente');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [verifications,setVerifications]=useState<any[]>([]);
  const [section,setSection]=useState<'retraits'|'identite'>('retraits');

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('demandes_de_retraits')
      .select('id, artiste_id, nom, numero_retrait, montant, devise, statut, date')
      .order('date', { ascending: false })
      .limit(1000);
    if (loadError) setError('Impossible de charger les demandes.');
    else setRequests((data ?? []) as Withdrawal[]);
    const identity=await supabase.from('verifications_identite').select('id,artiste_id,cni_recto_url,cni_verso_url,selfie_url,nouveau_numero,statut,date').order('date',{ascending:false}).limit(500);
    if(!identity.error){
      const rows = await Promise.all((identity.data??[]).map(async (v:any)=>{
        const urls = await Promise.all([v.cni_recto_url,v.cni_verso_url,v.selfie_url].map(async (path:string)=>{
          if(/^https?:\/\//.test(path)) return path;
          const {data}=await supabase.storage.from('identity-documents').createSignedUrl(path, 15*60);
          return data?.signedUrl || '';
        }));
        return {...v,cni_recto_url:urls[0],cni_verso_url:urls[1],selfie_url:urls[2]};
      }));
      setVerifications(rows);
    }
  }, []);

  // Seul ton compte (table admins) passe. La vraie protection est la base de données (RLS) :
  // ce contrôle ne fait que cacher l'écran aux autres.
  useEffect(() => {
    let cancelled = false;

    async function check() {
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) {
        if (!cancelled) setAccess('denied');
        return;
      }
      const { data } = await supabase
        .from('admins')
        .select('user_id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (cancelled) return;
      if (!data) {
        setAccess('denied');
        return;
      }
      setAccess('granted');
      void load();
    }

    void check();
    return () => {
      cancelled = true;
    };
  }, [load]);

  // Une nouvelle demande apparaît toute seule.
  useEffect(() => {
    if (access !== 'granted') return;
    const channel = supabase
      .channel('admin-retraits')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'demandes_de_retraits' },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [access, load]);

  const pendingTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const item of requests) {
      if (item.statut === 'en_attente') {
        totals.set(item.devise, (totals.get(item.devise) ?? 0) + Number(item.montant));
      }
    }
    return [...totals.entries()].map(([currency, sum]) => formatMoney(sum, currency)).join(' + ');
  }, [requests]);

  const pendingCount = requests.filter((item) => item.statut === 'en_attente').length;
  const visible = filter === 'tous' ? requests : requests.filter((item) => item.statut === filter);

  async function act(item: Withdrawal, kind: 'pay' | 'refuse') {
    const amount = formatMoney(Number(item.montant), item.devise);
    const question =
      kind === 'pay'
        ? `As-tu bien envoyé ${amount} à ${item.nom} (${item.numero_retrait}) ?`
        : `Refuser cette demande ? ${amount} sera remis dans le solde de ${item.nom}.`;
    if (!window.confirm(question)) return;

    setBusyId(item.id);
    setError('');
    const { error: rpcError } = await supabase.rpc(
      kind === 'pay' ? 'admin_marquer_paye' : 'admin_refuser',
      { p_id: item.id },
    );
    setBusyId(null);

    if (rpcError) {
      const known = Object.keys(SERVER_ERRORS).find((key) => rpcError.message.includes(key));
      setError(known ? SERVER_ERRORS[known] : 'L’action a échoué. Réessaie.');
    }
    await load();
  }

  if (access === 'checking') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F5F0] text-[#0B0B0B]/70">
        Chargement…
      </main>
    );
  }

  // Pour tout le monde sauf toi : une page banale, sans aucun indice.
  if (access === 'denied') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F5F5F0] text-[#0B0B0B]/60">
        <p>Page introuvable.</p>
      </main>
    );
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'en_attente', label: `En attente (${pendingCount})` },
    { id: 'paye', label: 'Payés' },
    { id: 'refuse', label: 'Refusés' },
    { id: 'tous', label: 'Tous' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#0B0B0B]">
      <header className="border-b-4 border-[#FFC800] bg-[#0B0B0B]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <p className="text-2xl font-black tracking-wide text-[#FFC800]">LIPA · Admin</p>
          <a href="/" className="rounded-lg px-3 py-2 text-sm font-bold text-white hover:bg-white/10">
            Mon tableau de bord
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
        <div className="mb-6 flex flex-wrap gap-2"><button onClick={()=>setSection('retraits')} className={`rounded-full border-2 border-black px-4 py-2 font-bold ${section==='retraits'?'bg-black text-[#FFC800]':'bg-white'}`}>Demandes de retrait</button><button onClick={()=>setSection('identite')} className={`rounded-full border-2 border-black px-4 py-2 font-bold ${section==='identite'?'bg-black text-[#FFC800]':'bg-white'}`}>Vérifications d’identité ({verifications.filter(v=>v.statut==='en_attente').length})</button></div>
        {section==='retraits' ? <><h1 className="text-3xl font-black tracking-tight sm:text-4xl">DEMANDES DE RETRAIT</h1>

        <p className="mt-3 rounded-xl border-2 border-[#0B0B0B] bg-[#FFC800] px-4 py-3 text-base font-extrabold">
          {pendingCount === 0 ? 'Rien à payer pour le moment.' : `À payer : ${pendingTotals} (${pendingCount} demande${pendingCount > 1 ? 's' : ''})`}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
              className={`rounded-full border-2 border-[#0B0B0B] px-4 py-2 text-sm font-bold ${
                filter === item.id ? 'bg-[#0B0B0B] text-[#FFC800]' : 'bg-white hover:bg-[#0B0B0B]/5'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="mt-4 font-semibold text-[#B3261E]">
            {error}
          </p>
        )}

        <div className="mt-5 overflow-hidden rounded-xl border-2 border-[#0B0B0B] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-sm sm:text-base">
              <thead className="bg-[#0B0B0B] text-[#FFC800]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-bold">Nom</th>
                  <th scope="col" className="px-4 py-3 font-bold">Numéro</th>
                  <th scope="col" className="px-4 py-3 text-right font-bold">Montant</th>
                  <th scope="col" className="px-4 py-3 font-bold">Date</th>
                  <th scope="col" className="px-4 py-3 font-bold">Statut</th>
                  <th scope="col" className="px-4 py-3 font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B0B0B]/10">
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#0B0B0B]/70">
                      Aucune demande ici.
                    </td>
                  </tr>
                )}

                {visible.map((item) => {
                  const badge = STATUS_BADGE[item.statut];
                  return (
                    <tr key={item.id}>
                      <td className="px-4 py-3.5 font-semibold">{item.nom}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono">{item.numero_retrait}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-extrabold">
                        {formatMoney(Number(item.montant), item.devise)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">{formatDate(item.date)}</td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {item.statut === 'en_attente' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void act(item, 'pay')}
                              className="whitespace-nowrap rounded-lg bg-[#16A34A] px-3 py-2 text-sm font-extrabold text-white hover:bg-[#15803D] disabled:opacity-60"
                            >
                              Marqué comme payé
                            </button>
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void act(item, 'refuse')}
                              className="rounded-lg border-2 border-[#B3261E] px-3 py-2 text-sm font-bold text-[#B3261E] hover:bg-[#B3261E]/10 disabled:opacity-60"
                            >
                              Refuser
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div></> : <><h1 className="text-3xl font-black tracking-tight sm:text-4xl">VÉRIFICATIONS D’IDENTITÉ</h1><div className="mt-5 space-y-4">{verifications.length===0&&<p>Aucune demande.</p>}{verifications.map(v=><article key={v.id} className="rounded-xl border-2 border-black bg-white p-4"><p className="font-bold">Artiste : {v.artiste_id}</p><p className="text-sm">Numéro demandé : {v.nouveau_numero||'Non précisé'} · {formatDate(v.date)} · {v.statut}</p><div className="mt-3 flex flex-wrap gap-3">{[['CNI Recto',v.cni_recto_url],['CNI Verso',v.cni_verso_url],['Selfie avec CNI',v.selfie_url]].map(([label,url]:any)=><a key={label} href={url} target="_blank" rel="noreferrer" className="rounded-lg bg-gray-100 px-3 py-2 text-sm font-bold underline">{label}</a>)}</div><div className="mt-3 flex gap-2"><button onClick={async()=>{await supabase.rpc('admin_traiter_verification',{p_id:v.id,p_statut:'approuve'});await load();}} className="rounded-lg bg-green-600 px-3 py-2 font-bold text-white">Approuver</button><button onClick={async()=>{await supabase.rpc('admin_traiter_verification',{p_id:v.id,p_statut:'refuse'});await load();}} className="rounded-lg bg-red-700 px-3 py-2 font-bold text-white">Refuser</button></div></article>)}</div></>}</main>
    </div>
  );
}
