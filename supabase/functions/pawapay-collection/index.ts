import { createClient } from 'npm:@supabase/supabase-js@2';
const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS' };
const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const PAWAPAY_BASE_URL=(Deno.env.get('PAWAPAY_BASE_URL')||'https://api.sandbox.pawapay.io').replace(/\/$/,'');
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return new Response('Method not allowed',{status:405,headers:cors});
 try{
  const token=Deno.env.get('PAWAPAY_API_TOKEN');
  if(!token)throw new Error('Configuration serveur manquante : PAWAPAY_API_TOKEN');
  const body=await req.json();const {artistId,clientName,country,phone,amount,currency,correspondent}=body;
  if(!artistId||!clientName||!country||!phone||!Number.isFinite(Number(amount))||Number(amount)<=0||!currency||!correspondent)throw new Error('Champs invalides');
  const {data:profile,error:profileError}=await admin.from('profiles').select('id,slug').eq('id',artistId).maybeSingle();
  if(profileError||!profile)throw new Error('Artiste introuvable');
  const depositId=crypto.randomUUID();
  const {error:insertError}=await admin.from('transactions').insert({artist_id:artistId,client_name:clientName,client_phone:phone,client_country:country,amount:Number(amount),currency,status:'pending',provider_reference:depositId});
  if(insertError)throw insertError;
  const callbackUrl=`${Deno.env.get('SUPABASE_URL')}/functions/v1/pawapay-callback`;
  const payload={depositId,amount:String(amount),currency,correspondent,payer:{type:'MSISDN',address:{value:String(phone).replace(/\D/g,'')}},customerTimestamp:new Date().toISOString(),statementDescription:'LIPA PAYMENT',country,callbackUrl};
  const response=await fetch(`${PAWAPAY_BASE_URL}/v2/deposits`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const provider=await response.json().catch(()=>({}));
  if(!response.ok){await admin.from('transactions').update({status:'failed'}).eq('provider_reference',depositId).eq('status','pending');throw new Error(provider?.message||provider?.error||'Pawapay a refusé la demande');}
  return new Response(JSON.stringify({depositId,status:provider.status||'ACCEPTED'}),{headers:{...cors,'Content-Type':'application/json'}});
 }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:'Erreur serveur'}),{status:400,headers:{...cors,'Content-Type':'application/json'}})}
});
