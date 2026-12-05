const $=s=>document.querySelector(s),form=$('#form');
let db={opening:0,items:[]},editing=null,me=null,cats=[],users=[],sb=null;
function clean(d){if(!d||!Array.isArray(d.items))throw Error('bad file');return{opening:Number(d.opening)||0,items:d.items.map(i=>{const amount=Number(i.amount);if(!/^\d{4}-\d{2}-\d{2}$/.test(i.date)||!(amount>0)||!['Income','Expense'].includes(i.type))throw Error('bad entry');return{ref:String(i.ref||i.id||crypto.randomUUID()),date:i.date,type:i.type,amount,category:String(i.category||'Miscellaneous'),description:String(i.desc||''),notes:String(i.notes||'')}})}}
const money=v=>{v=Math.round(v*100)/100;const s='₹'+Math.abs(v).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});return v<0?'('+s+')':s};
const cell=(tr,text,cls)=>{const td=tr.insertCell();td.textContent=text;if(cls)td.className=cls;return td};
const sorted=()=>db.items.map((x,i)=>[x,i]).sort((a,b)=>a[0].date.localeCompare(b[0].date)||a[1]-b[1]).map(a=>a[0]);
function group(keyFn,keys){const m=new Map(keys.map(k=>[k,[0,0]]));for(const x of sorted()){const k=keyFn(x);if(!m.has(k))m.set(k,[0,0]);m.get(k)[x.type==='Income'?0:1]+=x.amount}return m}
function table(el,m,label){el.textContent='';let I=0,E=0;const row=(n,i,e,c)=>{const tr=el.insertRow();tr.className=c||'';cell(tr,n);cell(tr,i?money(i):'-','n');cell(tr,e?money(e):'-','n');cell(tr,money(i-e),'n')};for(const[k,[i,e]]of m){I+=i;E+=e;row(label(k),i,e)}row('TOTAL',I,E,'total')}
function render(){
 let bal=db.opening,I=0,E=0;const list=sorted().map(x=>{const inc=x.type==='Income';inc?I+=x.amount:E+=x.amount;bal+=inc?x.amount:-x.amount;return[x,bal]});
 $('#cash').textContent=money(bal);$('#inc').textContent=money(I);$('#exp').textContent=money(E);$('#open').textContent=money(db.opening);$('#opening').value=db.opening;
 const q=$('#q').value.toLowerCase(),mo=$('#month').value,t=$('#ftype').value,body=$('#rows');body.textContent='';
 for(const[x,b]of list.reverse()){if(mo&&!x.date.startsWith(mo)||t&&x.type!==t||q&&!(x.desc+' '+x.category+' '+x.notes).toLowerCase().includes(q))continue;
  const tr=body.insertRow();cell(tr,x.date);const d=cell(tr,x.desc);if(x.notes){const s=document.createElement('small');s.textContent=x.notes;d.append(s)}cell(tr,x.category);cell(tr,x.type==='Income'?money(x.amount):'','n g');cell(tr,x.type==='Expense'?money(x.amount):'','n r');cell(tr,money(b),'n');
  const a=cell(tr,'');if(me.role==='admin'||x.owner===me.id)for(const[n,f]of[['Edit',()=>edit(x)],['Delete',async()=>{if(confirm('Delete "'+x.desc+'"?')){if(await run(sb.from('transactions').delete().eq('id',x.id).select(),true)){if(editing&&editing.id===x.id)reset();await load()}}}]]){const btn=document.createElement('button');btn.className='icon';btn.textContent=n;btn.onclick=f;a.append(btn)}}
 if(!body.rows.length){const c=cell(body.insertRow(),db.items.length?'No entries match these filters.':'No entries yet.');c.colSpan=7}
 table($('#cats'),group(x=>x.category,cats.map(c=>c.name)),k=>k);
 table($('#months'),new Map([...group(x=>x.date.slice(0,7),[])]),k=>new Date(k+'-01T00:00:00').toLocaleDateString('en-IN',{month:'short',year:'numeric'}));
}
function today(){const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
function reset(){editing=null;form.reset();form.date.value=today();$('#formTitle').textContent='Add entry';$('#save').textContent='Add entry ↗';$('#cancel').hidden=true}
function edit(x){editing=x;for(const k of['date','amount','category','desc','notes']){if(k==='category'&&![...form.category.options].some(o=>o.value===x[k]))form.category.add(new Option(x[k]));form[k].value=x[k]}form.type.value=x.type;$('#formTitle').textContent='Edit entry';$('#save').textContent='Save changes ↗';$('#cancel').hidden=false;form.scrollIntoView({behavior:'smooth'})}
form.onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(form));const row={date:f.date,type:f.type,amount:Math.round(f.amount*100)/100,category:f.category,description:f.desc.trim(),notes:f.notes.trim()};if(!row.description||!(row.amount>0))return;
 $('#save').disabled=true;const ok=await run(editing?sb.from('transactions').update(row).eq('id',editing.id).select():sb.from('transactions').insert(row).select(),true);$('#save').disabled=false;if(ok){reset();await load()}};
$('#cancel').onclick=reset;
for(const s of['#q','#month','#ftype'])$(s).oninput=render;
for(const b of document.querySelectorAll('.tab[data-v]'))b.onclick=()=>{document.querySelectorAll('.tab[data-v]').forEach(t=>t.classList.toggle('on',t===b));document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.v)};
$('#opening').onchange=async e=>{await run(sb.from('settings').update({opening:Number(e.target.value)||0}).eq('id',1).select(),true);await load()};
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$('#json').onclick=()=>download('brandvo-cash-backup-'+today()+'.json',JSON.stringify(db,null,2),'application/json');
$('#csv').onclick=()=>{const q=v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};let bal=db.opening;const rows=sorted().map(x=>{const i=x.type==='Income';bal+=i?x.amount:-x.amount;return[q(x.date),q(x.desc),q(x.category),q(x.type),i?x.amount:'',i?'':x.amount,bal.toFixed(2),q(x.notes)].join(',')});download('brandvo-cash-'+today()+'.csv','﻿Date,Description,Category,Type,Income,Expense,Cash In Hand,Notes\n'+rows.join('\n'),'text/csv')};
$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d;try{d=clean(JSON.parse(await f.text()))}catch(err){return alert('That file is not a valid backup.')}
 if(!confirm('Add the '+d.items.length+' entries in this file? Entries already imported are skipped. The opening balance becomes '+money(d.opening)+'.'))return;
 if(await run(sb.from('transactions').upsert(d.items,{onConflict:'ref',ignoreDuplicates:true}))&&await run(sb.from('settings').update({opening:d.opening}).eq('id',1).select(),true))await load()};
function say(t){$('#msg').textContent=t;$('#msg').hidden=!t}
// strict: the request must change at least one row (row-level security returns no error when it blocks a change)
async function run(q,strict){const{data,error}=await q;if(error||strict&&!data.length){alert(error?error.message:'Nothing changed. You may not have permission.');return false}return true}
async function all(make){const out=[];for(let i=0;;i+=1000){const{data,error}=await make().range(i,i+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}}
async function load(){
 try{
  const{data:{session}}=await sb.auth.getSession();
  if(!session){me=null;db={opening:0,items:[]};$('#rows').textContent='';$('#users').textContent='';show('auth');return}
  const p=await sb.from('profiles').select('*').eq('id',session.user.id).single();if(p.error)throw p.error;me=p.data;
  if(me.role==='pending'){show('pending');say('Your account is waiting for an admin to approve it. Refresh this page after approval.');return}
  const[rows,c,s]=await Promise.all([all(()=>sb.from('transactions').select('*').order('date').order('created_at').order('id')),all(()=>sb.from('categories').select('*').order('position').order('name')),sb.from('settings').select('*').eq('id',1).single()]);
  if(s.error)throw s.error;cats=c;db={opening:Number(s.data.opening),items:rows.map(r=>({id:r.id,ref:r.ref,owner:r.created_by,date:r.date,type:r.type,amount:Number(r.amount),category:r.category,desc:r.description,notes:r.notes}))};
  const admin=me.role==='admin';users=admin?await all(()=>sb.from('profiles').select('*').order('email')):[];
  const keep=form.category.value;form.category.textContent='';for(const x of cats)form.category.add(new Option(x.name));if(cats.some(x=>x.name===keep))form.category.value=keep;
  show('app');$('#adminTab').hidden=!admin;if(!admin&&!$('#admin').hidden)$('.tab[data-v=dash]').click();render();renderAdmin();
 }catch(err){say('Could not load data: '+err.message)}
}
function show(w){say('');$('#auth').hidden=w!=='auth';$('#app').hidden=w!=='app';$('.hero').hidden=w!=='app';$('#nav').hidden=w==='auth';document.querySelectorAll('.tab[data-v]').forEach(t=>t.style.display=w==='app'?'':'none')}
function renderAdmin(){
 const u=$('#users');u.textContent='';for(const p of users){const tr=u.insertRow();cell(tr,p.email+(p.id===me.id?' (you)':''));const s=document.createElement('select');s.setAttribute('aria-label','Role for '+p.email);for(const r of['pending','staff','admin'])s.add(new Option(r));s.value=p.role;s.onchange=async()=>{if(confirm('Make '+p.email+' '+s.value+'?'))await run(sb.from('profiles').update({role:s.value}).eq('id',p.id).select(),true);await load()};cell(tr,'').append(s)}
 const l=$('#catList');l.textContent='';for(const c of cats){const b=document.createElement('button');b.className='btn ghost';b.textContent=c.name+' ✕';b.setAttribute('aria-label','Remove '+c.name);b.onclick=async()=>{if(confirm('Remove category "'+c.name+'"? Existing entries keep it.')){await run(sb.from('categories').delete().eq('name',c.name).select(),true);await load()}};l.append(b)}
}
$('#catForm').onsubmit=async e=>{e.preventDefault();const f=e.target,name=f.elements[0].value.trim();if(name&&await run(sb.from('categories').insert({name}).select(),true)){f.reset();await load()}};
$('#login').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));say('Please wait…');const up=e.submitter&&e.submitter.value==='up';
 const{data,error}=up?await sb.auth.signUp({...f,options:{emailRedirectTo:location.origin}}):await sb.auth.signInWithPassword(f);
 if(error)return say(error.message);e.target.reset();if(up&&!data.session)return say('Check your email to confirm the account, then sign in.');await load()};
$('#logout').onclick=async()=>{await sb.auth.signOut();reset();$('.tab[data-v=dash]').click();await load()};
reset();
if(!window.supabase||!/^https:/.test(CONFIG.url)||CONFIG.key.startsWith('PASTE')){$('.hero').hidden=true;say('Setup needed: add your Supabase URL and anon key to config.js, then deploy again.')}
else{sb=window.supabase.createClient(CONFIG.url,CONFIG.key);$('.hero').hidden=true;load()}
