// Joyce IA : serveur sans dépendance (Node 20.12+)
const http=require('http'),fs=require('fs'),crypto=require('crypto'),path=require('path');
try{process.loadEnvFile()}catch{}
const {PORT=3000,GEMINI_API_KEY,GEMINI_MODEL='',ADMIN_SECRET,GOOGLE_CLIENT_ID=''}=process.env;
if(!ADMIN_SECRET||ADMIN_SECRET.length<6){console.error('ADMIN_SECRET requis (6 caractères minimum)');process.exit(1)}
const DB=path.join(__dirname,'data.json');
const DEF={colors:{bg:'#fbf6f1',surface:'#ffffff',text:'#35241e',muted:'#7d685f',primary:'#6b4235',accent:'#c4553f',plus:'#111111',userBubble:'#f4ddd4',aiBubble:'#ffffff',border:'#eadbd2'},
name:'Joyce IA',subtitle:'L’intelligence partenaire',welcome:'Bonjour, je suis Joyce.',help:'Écrivez ou parlez, nous avançons ensemble.',
suggestions:['Aide-moi à organiser ma journée','Explique-moi un sujet simplement','Rédige un message'],showSuggestions:true,suggestionsFirst:true,radius:18,
voice:{name:'',rate:1,pitch:1,volume:1,autoRead:false},model:GEMINI_MODEL,imageModel:process.env.GEMINI_IMAGE_MODEL||'',temperature:0.7,system:'Tu es Joyce, une partenaire chaleureuse et claire. Réponds en français.',maintenance:false,icon:'orb',iconImage:'',search:true,freeLimit:20,price:'',payInfo:'',greeting:'Bonjour, je suis Joyce IA, une intelligence artificielle développée par Joyce.'};
let db={config:DEF,history:[],audit:[]};
try{db=JSON.parse(fs.readFileSync(DB))}catch(e){if(e.code!=='ENOENT')throw e}
db.config={...DEF,...db.config};db.users||={};
const save=()=>{fs.writeFileSync(DB+'.tmp',JSON.stringify(db));fs.renameSync(DB+'.tmp',DB)};
const clients=new Set(),sessions=new Map(),hits=new Map();
const pub=()=>{const {system,model,imageModel,temperature,...c}=db.config;return {...c,clientId:GOOGLE_CLIENT_ID}};
const apiKey=()=>db.apiKey||GEMINI_API_KEY;
const view=()=>({...db,apiKey:undefined,hasKey:!!apiKey()});
const users=new Map();
const push=()=>clients.forEach(r=>r.write(`data: ${JSON.stringify(pub())}\n\n`));
setInterval(()=>clients.forEach(r=>r.write(':\n\n')),25000);
const limit=(k,max,ms)=>{const t=Date.now(),a=(hits.get(k)||[]).filter(x=>t-x<ms);a.push(t);hits.set(k,a);return a.length>max};
const send=(r,code,o)=>{r.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});r.end(JSON.stringify(o))};
const body=(q,max)=>new Promise((ok,ko)=>{let n=0,a=[];q.on('data',d=>{n+=d.length;if(n>max){ko(Error('Envoi trop volumineux'));q.destroy()}else a.push(d)});q.on('end',()=>{try{ok(JSON.parse(Buffer.concat(a)||'{}'))}catch(e){ko(e)}})});
const hash=s=>crypto.createHash('sha256').update(String(s)).digest();
function clean(c){const o={};for(const k in DEF){const d=DEF[k],v=c?.[k];
 if(k==='colors'){o[k]={};for(const x in d)o[k][x]=/^#[0-9a-f]{6}$/i.test(v?.[x])?v[x]:d[x]}
 else if(k==='voice')o[k]={name:String(v?.name||'').slice(0,100),rate:num(v?.rate,.5,2,1),pitch:num(v?.pitch,0,2,1),volume:num(v?.volume,0,1,1),autoRead:!!v?.autoRead};
 else if(k==='suggestions')o[k]=Array.isArray(v)?v.filter(Boolean).slice(0,6).map(s=>String(s).slice(0,120)):d;
 else if(k==='iconImage')o[k]=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]{1,270000}$/.test(v)?v:'';
 else if(k==='freeLimit')o[k]=num(v,0,10000,20);
 else if(k==='radius')o[k]=num(v,0,28,18);else if(k==='temperature')o[k]=num(v,0,2,.7);
 else if(typeof d==='boolean')o[k]=!!v;else o[k]=String(v??d).slice(0,4000)}
 return o}
function num(v,a,b,d){v=Number(v);return Number.isFinite(v)?Math.min(b,Math.max(a,v)):d}
function commit(cfg,ip,what){db.history=[{at:new Date().toISOString(),config:db.config},...db.history].slice(0,10);db.config=clean(cfg);db.audit=[{at:new Date().toISOString(),ip,what},...db.audit].slice(0,200);save();push()}

http.createServer(async(q,r)=>{const u=q.url.split('?')[0],ip=q.socket.remoteAddress;
try{
 if(u==='/'){r.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'DENY'});return fs.createReadStream(path.join(__dirname,'public/index.html')).pipe(r)}
 if(u==='/api/config')return send(r,200,pub());
 if(u==='/api/events'){r.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});clients.add(r);r.write(`data: ${JSON.stringify(pub())}\n\n`);return q.on('close',()=>clients.delete(r))}
 if(u==='/api/auth'&&q.method==='POST'){
  if(limit('a'+ip,20,6e5))return send(r,429,{error:'Trop de tentatives.'});
  const {credential}=await body(q,1e4);const g=await fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(credential));const p=g.ok?await g.json():{};
  if(!GOOGLE_CLIENT_ID||p.aud!==GOOGLE_CLIENT_ID||p.email_verified!=='true')return send(r,401,{error:'Connexion Google refusée.'});
  const x=db.users[p.email]||={email:p.email,name:p.name,log:[]};if(x.blocked)return send(r,403,{error:'Compte bloqué.'});save();
  const t=crypto.randomBytes(32).toString('hex');users.set(t,p.email);return send(r,200,{token:t,email:p.email})}
 if(u==='/api/chat'&&q.method==='POST'){
  if(db.config.maintenance)return send(r,503,{error:'Joyce est en maintenance.'});
  if(limit('c'+ip,20,60000))return send(r,429,{error:'Trop de messages, patientez une minute.'});
  let me;if(GOOGLE_CLIENT_ID){me=db.users[users.get(q.headers.authorization)];if(!me)return send(r,401,{error:'Connectez-vous avec Google.'});if(me.blocked)return send(r,403,{error:'Compte bloqué.'})}
  if(!apiKey()||!db.config.model)return send(r,500,{error:'IA non configurée (clé ou modèle manquant).'});
  const {messages=[],image}=await body(q,8e6);
  const note=(role,text)=>{if(me){me.log=[...me.log,{at:Date.now(),role,text:String(text).slice(0,4000)}].slice(-200);save()}};
  if(me&&!(me.premiumUntil>Date.now())){const day=new Date().toDateString();if(me.day!==day){me.day=day;me.count=0}
   if(me.count>=db.config.freeLimit)return send(r,402,{error:`Limite gratuite atteinte. Premium : ${db.config.price}. ${db.config.payInfo}`});me.count++}
  note('user',messages.at(-1)?.text||'');
  const last=messages.at(-1);if(!image&&!last?.files?.length&&/^\s*(bonjour|bonsoir|salut|hello|coucou)(\s+joyce(\s+ia)?)?[\s!.,]*$/i.test(last?.text||'')){note('ai',db.config.greeting);r.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});return r.end(db.config.greeting)}
  if(image){if(!db.config.imageModel)return send(r,500,{error:'Modèle d’image non configuré.'});
   const g=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(db.config.imageModel)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey()},body:JSON.stringify({contents:[{role:'user',parts:[{text:String(messages.at(-1)?.text||'')}]}],generationConfig:{responseModalities:['TEXT','IMAGE']}})});
   const p=g.ok&&(await g.json()).candidates?.[0]?.content?.parts?.find(x=>x.inlineData);
   if(!p)return send(r,502,{error:'Aucune image générée.'});
   r.writeHead(200,{'Content-Type':'text/plain'});return r.end(`data:${p.inlineData.mimeType};base64,${p.inlineData.data}`)}
  const contents=messages.slice(-20).map(m=>({role:m.role==='ai'?'model':'user',parts:[{text:String(m.text||' ')},...(m.files||[]).map(f=>({inlineData:{mimeType:f.type,data:f.data}}))]}));
  const ac=new AbortController();r.on('close',()=>ac.abort());
  const g=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(db.config.model)}:streamGenerateContent?alt=sse`,{method:'POST',signal:ac.signal,headers:{'Content-Type':'application/json','x-goog-api-key':apiKey()},body:JSON.stringify({...(db.config.search&&{tools:[{google_search:{}}]}),contents,systemInstruction:{parts:[{text:db.config.system}]},generationConfig:{temperature:db.config.temperature}})});
  if(!g.ok){console.error(g.status,await g.text());return send(r,502,{error:'Le service IA a refusé la demande.'})}
  r.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','X-Accel-Buffering':'no'});let buf='',full='';const dec=new TextDecoder();
  for await(const chunk of g.body){buf+=dec.decode(chunk,{stream:true});const lines=buf.split('\n');buf=lines.pop();
   for(const l of lines)if(l.startsWith('data:'))for(const p of JSON.parse(l.slice(5)).candidates?.[0]?.content?.parts||[])if(p.text&&!p.thought){full+=p.text;r.write(p.text)}}
  note('ai',full);
  return r.end()}
 if(u==='/api/admin/login'&&q.method==='POST'){
  if(limit('l'+ip,5,9e5)||limit('lall',30,9e5))return send(r,429,{error:'Trop de tentatives. Réessayez dans 15 minutes.'});
  const {code}=await body(q,2000);
  if(!crypto.timingSafeEqual(hash(code),hash(ADMIN_SECRET))){db.audit.unshift({at:new Date().toISOString(),ip,what:'échec de connexion'});db.audit.length=Math.min(db.audit.length,200);save();return send(r,401,{error:'Code incorrect.'})}
  const t=crypto.randomBytes(32).toString('hex');sessions.set(t,Date.now()+18e5);return send(r,200,{token:t})}
 if(u.startsWith('/api/admin/')){
  if(!(sessions.get(q.headers.authorization)>Date.now()))return send(r,401,{error:'Session expirée.'});
  if(q.method==='GET')return send(r,200,view());
  const b=await body(q,4e5);
  if(u.endsWith('/save'))commit(b.config,ip,'modification');
  else if(u.endsWith('/rollback')&&db.history[b.index])commit(db.history[b.index].config,ip,'restauration');
  else if(u.endsWith('/key')){db.apiKey=String(b.key||'').trim().slice(0,200);db.audit.unshift({at:new Date().toISOString(),ip,what:'clé API modifiée'});save()}
  else if(u.endsWith('/user')&&Object.hasOwn(db.users,b.email)){const x=db.users[b.email];
   if(b.action==='delete')delete db.users[b.email];else if(b.action==='block')x.blocked=!x.blocked;else if(b.action==='verify')x.verified=!x.verified;else if(b.action==='premium')x.premiumUntil=x.premiumUntil>Date.now()?0:Date.now()+2592e6;
   db.audit.unshift({at:new Date().toISOString(),ip,what:b.action+' '+b.email});save()}
  else return send(r,400,{error:'Demande invalide.'});
  return send(r,200,view())}
 send(r,404,{error:'Introuvable'})
}catch(e){console.error(e.message);r.headersSent?r.destroy():send(r,400,{error:'Demande impossible.'})}
}).listen(PORT,()=>console.log('Joyce IA : http://localhost:'+PORT));
