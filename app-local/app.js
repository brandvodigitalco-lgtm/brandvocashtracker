const CATS=['Client Retainer','Project Fee','Ad Spend Reimbursement','Other Income','Salaries','Freelancer/Contractor','Software & Tools','Ad Spend (Client)','Office Rent','Utilities','Marketing & Promotion','Travel','Bank/Card Fees','Taxes','Miscellaneous'];
const KEY='brandvo-cash-v1',$=s=>document.querySelector(s),form=$('#form');
let db={opening:0,items:[]},editing=null;
try{const s=JSON.parse(localStorage.getItem(KEY));if(s)db=clean(s)}catch(e){}
function clean(d){if(!d||!Array.isArray(d.items))throw Error('bad file');return{opening:Number(d.opening)||0,items:d.items.map(i=>{const amount=Number(i.amount);if(!/^\d{4}-\d{2}-\d{2}$/.test(i.date)||!(amount>0)||!['Income','Expense'].includes(i.type))throw Error('bad entry');return{id:String(i.id||uid()),date:i.date,type:i.type,amount,category:String(i.category||'Miscellaneous'),desc:String(i.desc||''),notes:String(i.notes||'')}})}}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){alert('Could not save in this browser. Export a backup now.')}render()}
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
  const a=cell(tr,'');for(const[n,f]of[['Edit',()=>edit(x)],['Delete',()=>{if(confirm('Delete "'+x.desc+'"?')){db.items=db.items.filter(y=>y!==x);if(editing===x)reset();save()}}]]){const btn=document.createElement('button');btn.className='icon';btn.textContent=n;btn.onclick=f;a.append(btn)}}
 if(!body.rows.length){const c=cell(body.insertRow(),db.items.length?'No entries match these filters.':'No entries yet. Add one above, or import a backup from the Data tab.');c.colSpan=7}
 table($('#cats'),group(x=>x.category,CATS),k=>k);
 table($('#months'),new Map([...group(x=>x.date.slice(0,7),[])]),k=>new Date(k+'-01T00:00:00').toLocaleDateString('en-IN',{month:'short',year:'numeric'}));
}
function today(){const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
function reset(){editing=null;form.reset();form.date.value=today();$('#formTitle').textContent='Add entry';$('#save').textContent='Add entry ↗';$('#cancel').hidden=true}
function edit(x){editing=x;for(const k of['date','amount','category','desc','notes']){if(k==='category'&&![...form.category.options].some(o=>o.value===x[k]))form.category.add(new Option(x[k]));form[k].value=x[k]}form.type.value=x.type;$('#formTitle').textContent='Edit entry';$('#save').textContent='Save changes ↗';$('#cancel').hidden=false;form.scrollIntoView({behavior:'smooth'})}
for(const c of CATS)form.category.add(new Option(c));
form.onsubmit=e=>{e.preventDefault();const f=Object.fromEntries(new FormData(form));f.amount=Math.round(f.amount*100)/100;f.desc=f.desc.trim();if(!f.desc||!(f.amount>0))return;if(editing)Object.assign(editing,f);else db.items.push({id:uid(),...f});reset();save()};
$('#cancel').onclick=reset;
for(const s of['#q','#month','#ftype'])$(s).oninput=render;
for(const b of document.querySelectorAll('.tab'))b.onclick=()=>{document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t===b));document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.v)};
$('#opening').onchange=e=>{db.opening=Number(e.target.value)||0;save()};
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$('#json').onclick=()=>download('brandvo-cash-backup-'+today()+'.json',JSON.stringify(db,null,2),'application/json');
$('#csv').onclick=()=>{const q=v=>{v=String(v);if(/^[=+\-@]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};let bal=db.opening;const rows=sorted().map(x=>{const i=x.type==='Income';bal+=i?x.amount:-x.amount;return[q(x.date),q(x.desc),q(x.category),q(x.type),i?x.amount:'',i?'':x.amount,bal.toFixed(2),q(x.notes)].join(',')});download('brandvo-cash-'+today()+'.csv','﻿Date,Description,Category,Type,Income,Expense,Cash In Hand,Notes\n'+rows.join('\n'),'text/csv')};
$('#file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=clean(JSON.parse(await f.text()));if(!db.items.length||confirm('Replace the '+db.items.length+' entries here with '+d.items.length+' from this file?')){db=d;reset();save()}}catch(err){alert('That file is not a valid backup.')}e.target.value=''};
reset();render();
