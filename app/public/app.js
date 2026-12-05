const $=s=>document.querySelector(s),form=$('#form');
let db={opening:0,items:[]},editing=null,me=null,cats=[],users=[],setup=false;
function clean(d){if(!d||!Array.isArray(d.items))throw Error('bad file');return{opening:Number(d.opening)||0,items:d.items.map(i=>{const amount=Number(i.amount);if(!/^\d{4}-\d{2}-\d{2}$/.test(i.date)||!(amount>0)||!['Income','Expense'].includes(i.type))throw Error('bad entry');return{ref:String(i.ref||i.id||crypto.randomUUID()),date:i.date,type:i.type,amount,category:String(i.category||'Miscellaneous'),description:String(i.desc??i.description??''),notes:String(i.notes||'')}})}}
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
  const a=cell(tr,'');if(me.role==='admin'||x.owner===me.id)for(const[n,f]of[['Edit',()=>edit(x)],['Delete',async()=>{if(confirm('Delete "'+x.desc+'"?')){if(await api('DELETE','transactions',{id:x.id})){if(editing&&editing.id===x.id)reset();await load()}}}]]){const btn=document.createElement('button');btn.className='icon';btn.textContent=n;btn.onclick=f;a.append(btn)}}
 if(!body.rows.length){const c=cell(body.insertRow(),db.items.length?'No entries match these filters.':'No entries yet.');c.colSpan=7}
 table($('#cats'),group(x=>x.category,cats.map(c=>c.name)),k=>k);
 table($('#months'),new Map([...group(x=>x.date.slice(0,7),[])]),k=>new Date(k+'-01T00:00:00').toLocaleDateString('en-IN',{month:'short',year:'numeric'}));
}
function today(){const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
function reset(){editing=null;form.reset();form.date.value=today();$('#formTitle').textContent='Add entry';$('#save').textContent='Add entry ↗';$('#cancel').hidden=true}
function edit(x){editing=x;for(const k of['date','amount','category','desc','notes']){if(k==='category'&&![...form.category.options].some(o=>o.value===x[k]))form.category.add(new Option(x[k]));form[k].value=x[k]}form.type.value=x.type;$('#formTitle').textContent='Edit entry';$('#save').textContent='Save changes ↗';$('#cancel').hidden=false;form.scrollIntoView({behavior:'smooth'})}
form.onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(form));const row={date:f.date,type:f.type,amount:Math.round(f.amount*100)/100,category:f.category,description:f.desc.trim(),notes:f.notes.trim()};if(!row.description||!(row.amount>0))return;
 $('#save').disabled=true;const ok=editing?await api('PUT','transactions',{id:editing.id,...row}):await api('POST','transactions',row);$('#save').disabled=false;if(ok){reset();await load()}};
$('#cancel').onclick=reset;
for(const s of['#q','#month','#ftype'])$(s).oninput=render;
for(const b of document.querySelectorAll('.tab[data-v]'))b.onclick=()=>{document.querySelectorAll('.tab[data-v]').forEach(t=>t.classList.toggle('on',t===b));document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.v)};
$('#opening').onchange=async e=>{await api('POST','admin',{action:'opening',opening:Number(e.target.value)||0});await load()};
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$('#json').onclick=()=>download('brandvo-cash-backup-'+today()+'.json',JSON.stringify(db,null,2),'application/json');
$('#csv').onclick=()=>{const q=v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};let bal=db.opening;const rows=sorted().map(x=>{const i=x.type==='Income';bal+=i?x.amount:-x.amount;return[q(x.date),q(x.desc),q(x.category),q(x.type),i?x.amount:'',i?'':x.amount,bal.toFixed(2),q(x.notes)].join(',')});download('brandvo-cash-'+today()+'.csv','﻿Date,Description,Category,Type,Income,Expense,Cash In Hand,Notes\n'+rows.join('\n'),'text/csv')};
$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d;try{d=clean(JSON.parse(await f.text()))}catch(err){return alert('That file is not a valid backup.')}
 if(!confirm('Add the '+d.items.length+' entries in this file? Entries already imported are skipped. The opening balance becomes '+money(d.opening)+'.'))return;
 const r=await api('POST','admin',{action:'import',...d});if(r){alert(r.added+' new entries added.');await load()}};
function say(t){$('#msg').textContent=t;$('#msg').hidden=!t}
// Calls /api/<path>. Returns the JSON reply, or false after showing the error (quiet: return {error,status} instead of alerting).
async function api(method,path,body,quiet){
 let r,data={};
 try{r=await fetch('/api/'+path,{method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});data=await r.json().catch(()=>({}))}
 catch(err){data={error:'Could not reach the server. Check your connection.'}}
 if(r&&r.ok)return data;
 const out={error:data.error||'Request failed ('+(r?r.status:'network')+').',status:r?r.status:0};
 if(quiet)return out;
 if(out.status===401){await load();return false}
 alert(out.error);return false}
async function load(){
 const d=await api('GET','data',null,true);
 if(d.error){
  me=null;db={opening:0,items:[]};$('#rows').textContent='';$('#users').textContent='';
  if(d.status===401){const a=await api('GET','auth',null,true);if(a.error){show('none');return say('The app cannot reach its database: '+a.error+' Check DATABASE_URL in Vercel and redeploy.')}setup=!!a.setup;$('#authTitle').textContent=setup?'Create the admin account':'Sign in to Cash Manager';$('#authBtn').textContent=setup?'Create admin account ↗':'Sign in ↗';$('#setupNote').hidden=!setup;$('#login [name=password]').autocomplete=setup?'new-password':'current-password';return show('auth')}
  if(d.status===403){show('pending');return say('Your account has no access right now. Ask an admin to give you the staff role.')}
  return say('Could not load data: '+d.error)}
 me=d.me;cats=d.categories;users=d.users||[];
 db={opening:Number(d.opening),items:d.transactions.map(r=>({id:r.id,ref:r.ref,owner:r.created_by,date:r.date,type:r.type,amount:Number(r.amount),category:r.category,desc:r.description,notes:r.notes}))};
 const admin=me.role==='admin';
 const keep=form.category.value;form.category.textContent='';for(const x of cats)form.category.add(new Option(x.name));if(cats.some(x=>x.name===keep))form.category.value=keep;
 show('app');$('#adminTab').hidden=!admin;if(!admin&&!$('#admin').hidden)$('.tab[data-v=dash]').click();render();renderAdmin();
}
function show(w){say('');$('#auth').hidden=w!=='auth';$('#app').hidden=w!=='app';$('.hero').hidden=w!=='app';$('#nav').hidden=w==='auth';document.querySelectorAll('.tab[data-v]').forEach(t=>t.style.display=w==='app'?'':'none')}
function renderAdmin(){
 const u=$('#users');u.textContent='';for(const p of users){const tr=u.insertRow();cell(tr,p.email+(p.id===me.id?' (you)':''));const s=document.createElement('select');s.setAttribute('aria-label','Role for '+p.email);for(const r of['pending','staff','admin'])s.add(new Option(r));s.value=p.role;s.onchange=async()=>{if(confirm('Make '+p.email+' '+s.value+'?'))await api('POST','admin',{action:'role',id:p.id,role:s.value});await load()};cell(tr,'').append(s);
  const a=cell(tr,'');if(p.id!==me.id){for(const[n,f]of[['Reset password',async()=>{const pw=prompt('New password for '+p.email+' (8+ characters):');if(pw&&await api('POST','admin',{action:'resetPassword',id:p.id,password:pw}))alert('Password changed. Tell '+p.email+' the new password.')}],['Remove',async()=>{if(confirm('Remove '+p.email+'? They can no longer sign in. Their entries stay.')&&await api('POST','admin',{action:'removeUser',id:p.id}))await load()}]]){const btn=document.createElement('button');btn.className='icon';btn.textContent=n;btn.onclick=f;a.append(btn)}}}
 const l=$('#catList');l.textContent='';for(const c of cats){const b=document.createElement('button');b.className='btn ghost';b.textContent=c.name+' ✕';b.setAttribute('aria-label','Remove '+c.name);b.onclick=async()=>{if(confirm('Remove category "'+c.name+'"? Existing entries keep it.')){await api('POST','admin',{action:'removeCategory',name:c.name});await load()}};l.append(b)}
}
$('#catForm').onsubmit=async e=>{e.preventDefault();const f=e.target,name=f.elements[0].value.trim();if(name&&await api('POST','admin',{action:'addCategory',name})){f.reset();await load()}};
$('#userForm').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));if(await api('POST','admin',{action:'addUser',...f})){e.target.reset();await load()}};
$('#login').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.target));say('Please wait…');
 const r=await api('POST','auth',{action:setup?'setup':'login',email:f.email,password:f.password},true);
 if(r.error)return say(r.error);e.target.reset();await load()};
$('#logout').onclick=async()=>{await api('POST','auth',{action:'logout'},true);reset();$('.tab[data-v=dash]').click();await load()};
reset();$('.hero').hidden=true;load();
