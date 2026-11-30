import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { COUNTRIES, findCountry } from '../data/countries';

const CURRENCIES = ['BIF','CDF','RWF','USD','XAF','KES','UGX','TZS'];
const METHODS: Record<string,string[]> = {
  BI:['MTN_MOMO','AIRTEL_MONEY'], CD:['MPESA','AIRTEL_MONEY','ORANGE_MONEY'], RW:['MTN_MOMO','AIRTEL_MONEY'],
  TZ:['MPESA','TIGO_PESA','AIRTEL_MONEY'], KE:['MPESA','AIRTEL_MONEY'], UG:['MTN_MOMO','AIRTEL_MONEY'],
  CM:['MTN_MOMO','ORANGE_MONEY'], CI:['ORANGE_MONEY','MTN_MOMO'], SN:['ORANGE_MONEY','FREE_MONEY'],
};
const labels: Record<string,string> = { MTN_MOMO:'MTN MoMo', AIRTEL_MONEY:'Airtel Money', ORANGE_MONEY:'Orange Money', MPESA:'M-Pesa', TIGO_PESA:'Tigo Pesa', FREE_MONEY:'Free Money' };

export default function PublicPaymentPage({ slug }: { slug: string }) {
  const [artist,setArtist] = useState<any>(null);
  const [loading,setLoading] = useState(true);
  const [name,setName] = useState(''); const [country,setCountry] = useState('BI'); const [phone,setPhone] = useState('');
  const [amount,setAmount] = useState(''); const [currency,setCurrency] = useState('BIF'); const [method,setMethod] = useState('');
  const [state,setState] = useState<'idle'|'sending'|'pending'|'success'|'failed'>('idle');
  const [message,setMessage] = useState('');
  const dial = findCountry(country)?.dial ?? '+257';
  const operators = METHODS[country] ?? ['MTN_MOMO','AIRTEL_MONEY'];
  useEffect(() => { let active=true; (async()=>{
    const {data}=await supabase.rpc('public_artist_by_slug',{p_slug:slug}).maybeSingle();
    if(active){setArtist(data);setLoading(false);if(data)void supabase.rpc('track_link_view',{p_slug:slug});}
  })(); return ()=>{active=false}; },[slug]);
  useEffect(()=>{ if(!operators.includes(method))setMethod(operators[0]); },[country]);
  const amountLabel = useMemo(()=>`${amount} ${currency}`,[amount,currency]);
  async function submit(e:React.FormEvent){ e.preventDefault(); if(!artist)return;
    const numeric=Number(amount); if(!name.trim()||!phone.trim()||!Number.isFinite(numeric)||numeric<=0){setMessage('Vérifiez les informations saisies.');return;}
    setState('sending');setMessage('');
    try {
      const {data,error}=await supabase.functions.invoke('pawapay-collection',{body:{artistId:artist.id,clientName:name.trim(),country,phone:(phone.trim().startsWith('+')?phone.replace(/\D/g,''):`${dial.replace(/\D/g,'')}${phone.replace(/\D/g,'')}`),amount:numeric.toFixed(2),currency,correspondent:method}});
      if(error||!data?.depositId)throw new Error(data?.error||error?.message||'Paiement indisponible');
      setState('pending');setMessage('Validez sur votre téléphone…');
      // La confirmation réelle est reçue par webhook; on interroge uniquement la transaction créée.
      for(let i=0;i<24;i++){ await new Promise(r=>setTimeout(r,5000)); const {data:tx}=await supabase.rpc('public_payment_status',{p_reference:data.depositId});
        if(tx==='paid'){setState('success');setMessage(`Merci ! Votre transaction de ${amountLabel} a été effectuée avec succès.`);return;}
        if(tx==='failed'){setState('failed');setMessage('Échec, réessayez.');return;}
      }
      setState('pending');setMessage('Demande envoyée. La confirmation peut prendre quelques instants.');
    } catch(err){setState('failed');setMessage(err instanceof Error?err.message:'Échec, réessayez.');}
  }
  if(loading)return <main className="min-h-screen grid place-items-center">Chargement…</main>;
  if(!artist)return <main className="min-h-screen grid place-items-center p-6">Artiste introuvable.</main>;
  return <main className="min-h-screen bg-[#F5F5F0] px-4 py-8 text-[#0B0B0B]"><section className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-xl sm:p-8">
    <div className="text-center">{artist.avatar_url?<img src={artist.avatar_url} className="mx-auto h-24 w-24 rounded-full object-cover"/>:<div className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-[#0B3B2D] text-3xl font-black text-[#FFC800]">{artist.full_name?.[0]||'A'}</div>}
      <h1 className="mt-4 text-2xl font-black">Paiement pour {artist.username||artist.full_name}</h1>{artist.bio&&<p className="mt-2 text-sm text-gray-600">{artist.bio}</p>}</div>
    <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-bold">Nom complet<input required value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder="Votre nom"/></label>
      <label className="block text-sm font-bold">Pays<select value={country} onChange={e=>setCountry(e.target.value)} className="mt-1 w-full rounded-xl border p-3">{COUNTRIES.map(c=><option key={c.code} value={c.code}>{c.flag} {c.name} ({c.dial})</option>)}</select></label>
      <label className="block text-sm font-bold">Numéro de paiement<input required type="tel" value={phone} onChange={e=>setPhone(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder={`${dial} 00 00 00 00`}/></label>
      <label className="block text-sm font-bold">Opérateur<select value={method} onChange={e=>setMethod(e.target.value)} className="mt-1 w-full rounded-xl border p-3">{operators.map(o=><option key={o} value={o}>{labels[o]||o}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-bold">Montant<input required min="1" step="any" type="number" value={amount} onChange={e=>setAmount(e.target.value)} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder="10000"/></label><label className="block text-sm font-bold">Devise<select value={currency} onChange={e=>setCurrency(e.target.value)} className="mt-1 w-full rounded-xl border p-3">{CURRENCIES.map(c=><option key={c}>{c}</option>)}</select></label></div>
      <button disabled={['sending','pending','success'].includes(state)} className="w-full rounded-xl bg-[#FFC800] p-4 font-black hover:bg-[#E6B400] disabled:opacity-60">{state==='sending'?'Envoi…':state==='pending'?'Validez sur votre téléphone…':'Envoyer'}</button>
    </form>
    {message&&<p role="status" className={`mt-4 rounded-xl p-3 text-center text-sm font-semibold ${state==='failed'?'bg-red-50 text-red-700':state==='success'?'bg-green-50 text-green-700':'bg-yellow-50'}`}>{message}</p>}
    <p className="mt-6 text-center text-xs text-gray-400">Paiement sécurisé · LIPA</p>
  </section></main>;
}
