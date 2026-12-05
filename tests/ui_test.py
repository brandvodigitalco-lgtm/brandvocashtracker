from playwright.sync_api import sync_playwright
import json,pathlib
r=pathlib.Path(__file__).resolve().parent.parent
import os,tempfile
os.chdir(tempfile.mkdtemp())
items=json.load(open(r/'private/brandvo-sheet-data.json'))['items']
rows=[dict(id=i['id'],ref=i['id'],created_by=None,date=i['date'],type=i['type'],amount=i['amount'],category=i['category'],description=i['desc'],notes='') for i in items]
fake='''window.supabase={createClient(){const D={transactions:%s,categories:[{name:'Travel'},{name:'Project Fee'}],settings:[{id:1,opening:0}],profiles:[{id:'a',email:'admin@x',role:ROLE},{id:'b',email:'staff@x',role:'staff'}]};let s=null;
const q=t=>{let rows=D[t],one=false,f=[];const o={select(){return o},order(){return o},range(){return o},eq(k,v){f.push([k,v]);return o},single(){one=true;return o},insert(r){D[t].push({id:'n'+D[t].length,created_by:'a',...r});rows=[r];return o},update(){return o},delete(){return o},upsert(){return o},then(res){let x=rows.filter(y=>f.every(([k,v])=>y[k]===v));res({data:one?x[0]:x,error:null})}};return o};
return{from:q,auth:{getSession:async()=>({data:{session:s}}),signInWithPassword:async()=>{s={user:{id:'a'}};return{data:{session:s}}},signOut:async()=>{s=null}}}}}'''%json.dumps(rows)
with sync_playwright() as p:
    b=p.chromium.launch()
    for role in ['admin','staff','pending']:
        pg=b.new_page(viewport={'width':1100,'height':900});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept())
        pg.route('**/*supabase-js*',lambda rt,q,role=role:rt.fulfill(body=fake.replace('ROLE',"'%s'"%role),content_type='application/javascript'))
        pg.route('**/config.js',lambda rt,q:rt.fulfill(body="const CONFIG={url:'https://x.supabase.co',key:'k'}",content_type='application/javascript'))
        pg.route('https://t.test/**',lambda rt,q:rt.fallback() if 'config.js' in q.url else rt.fulfill(path=str(r/'app'/(q.url.split('/')[-1] or 'index.html'))))
        pg.route('https://t.test/config.js',lambda rt,q:rt.fulfill(body="const CONFIG={url:'https://x.supabase.co',key:'k'}",content_type='application/javascript'))
        pg.goto('https://t.test/index.html');pg.wait_for_timeout(500)
        if role=='admin': pg.screenshot(path='login.png')
        pg.fill('#login [name=email]','a@x.com');pg.fill('#login [name=password]','password1');pg.click('#login .primary');pg.wait_for_timeout(500)
        print(role,'app',pg.is_visible('#app'),'adminTab',pg.is_visible('#adminTab'),pg.inner_text('#msg') if pg.is_visible('#msg') else pg.inner_text('#cash'))
        if role!='pending':
            pg.fill('[name=amount]','40');pg.fill('#form [name=desc]','t');pg.click('#save');pg.wait_for_timeout(300);print(' after add',pg.inner_text('#cash'),'edit buttons',pg.locator('#rows button:text("Edit")').count())
        if role=='admin':
            pg.click('#adminTab');pg.screenshot(path='admin.png',full_page=True);pg.click('#logout');pg.wait_for_timeout(300);print(' logged out',pg.is_visible('#auth'),pg.is_visible('#app'))
        print(' errors',errs);pg.close()
    pg=b.new_page();pg.goto((r/'app/index.html').as_uri());pg.wait_for_timeout(1500);print(pg.inner_text('#msg'));b.close()
