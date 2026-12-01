import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {SUPABASE_URL,SUPABASE_ANON_KEY} from './config.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS=['#4778F5','#e5484d','#30a46c','#f5a623','#8e4ec6','#0ea5b7','#e0529c','#7a8a2b'];
const colorOf=id=>COLORS[[...String(id)].reduce((a,c)=>a+c.charCodeAt(0),0)%COLORS.length];
const THEMES=[
 {n:'Classic',bg:'#ffffff',grid:'dots',gc:'#cfd5e0',palette:['#1d2330','#4778F5','#e5484d','#30a46c','#f5a623','#8e4ec6','#ffffff']},
 {n:'Paper',bg:'#faf6ee',grid:'lines',gc:'#e8dfcc',palette:['#3b2f22','#b4532a','#2f6f5e','#2d4a8a','#c79a2b','#8a3b5a','#ffffff']},
 {n:'Mint',bg:'#eefaf3',grid:'dots',gc:'#b9dfc8',palette:['#10372a','#1f9d6b','#e5484d','#4778F5','#f5a623','#8e4ec6','#ffffff']},
 {n:'Sunset',bg:'#fff3ea',grid:'dots',gc:'#f0cdb4',palette:['#3a2118','#e5604d','#f5a623','#8e4ec6','#4778F5','#30a46c','#ffffff']},
 {n:'Midnight',bg:'#14171f',grid:'dots',gc:'#363c4b',palette:['#f2f4f8','#7aa2ff','#ff7b84','#5fd39a','#ffc65a','#c39bff','#14171f']},
 {n:'Blueprint',bg:'#17386b',grid:'lines',gc:'#2b5190',palette:['#ffffff','#9fd0ff','#ffd66b','#8ff0c1','#ff9db0','#d3b8ff','#17386b']}];
const EMOJI=['🎨','💡','🚀','📚','🧠','🗺️','🎵','🌱','🏠','⭐','🎮','🧩'];
const SETUP=SUPABASE_URL.startsWith('YOUR_');
if(SETUP){$('setup').hidden=false}else boot();

function boot(){
const sb=createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
let user=null,profile=null,ctx=null,lastUid=null;const clientId=Math.random().toString(36).slice(2);
const fail=(e,m)=>{console.error(e);toast(m||e?.message||'Something went wrong')};
const ago=d=>{const s=(Date.now()-new Date(d))/1000;if(s<60)return'just now';const u=[[60,'minute'],[3600,'hour'],[86400,'day'],[2592000,'month']];let r=Math.round(s/60),n='minute';if(s>=86400*30){r=Math.round(s/2592000);n='month'}else if(s>=86400){r=Math.round(s/86400);n='day'}else if(s>=3600){r=Math.round(s/3600);n='hour'}return r+' '+n+(r>1?'s':'')+' ago'};
const av=(p,sz=28,id)=>{p=p||{};const c=colorOf(id||p.username);const st=`width:${sz}px;height:${sz}px;font-size:${sz*.42}px;background-color:${c};${p.avatar?`background-image:url(${p.avatar})`:''}`;return `<span class="av" style="${st}" title="${esc(p.username)}">${p.avatar?'':esc((p.username||'?')[0].toUpperCase())}</span>`};
function modal(html,onclose){const m=$('modal');m.innerHTML=`<div class="mbox" role="dialog" aria-modal="true">${html}</div>`;m.hidden=false;const close=()=>{m.hidden=true;m.innerHTML='';document.removeEventListener('keydown',esck);onclose&&onclose()};const esck=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',esck);m.onclick=e=>{if(e.target===m)close()};const f=m.querySelector('input,button');f&&f.focus();return {el:m.firstElementChild,close}}
const show=v=>{['setup','auth','dash','editor'].forEach(x=>$(x).hidden=x!==v)};

// ---------- auth
let mode='login';
const setMode=m=>{mode=m;$('tlogin').setAttribute('aria-selected',m==='login');$('tsign').setAttribute('aria-selected',m==='sign');$('unl').hidden=m==='login';$('authgo').textContent=m==='login'?'Log in':'Create account';$('pw').autocomplete=m==='login'?'current-password':'new-password'};
$('tlogin').onclick=()=>setMode('login');$('tsign').onclick=()=>setMode('sign');
$('authform').onsubmit=async e=>{e.preventDefault();const err=$('autherr');err.textContent='';$('authgo').disabled=true;
 try{const email=$('em').value.trim(),password=$('pw').value;
  if(mode==='login'){const {error}=await sb.auth.signInWithPassword({email,password});if(error)throw error}
  else{const username=$('un').value.trim();if(username.length<2)throw new Error('Choose a username (2+ characters).');
   const {data,error}=await sb.auth.signUp({email,password,options:{data:{username}}});if(error)throw error;if(!data.session)err.textContent='Account created. Check your email to confirm, then log in.'}}
 catch(x){err.textContent=x.message}finally{$('authgo').disabled=false}};
sb.auth.onAuthStateChange((ev,s)=>{const u=s?.user||null;const id=u?.id||null;if(id===lastUid)return;lastUid=id;user=u;setTimeout(async()=>{if(user)await loadProfile();route()},0)});
async function loadProfile(){const {data,error}=await sb.from('profiles').select('*').eq('id',user.id).single();if(error)return fail(error,'Could not load profile');profile=data}

// ---------- routing
addEventListener('hashchange',route);
async function route(){await closeEditor();const h=location.hash||'#/';
 if(!user){show('auth');return}
 if(h.startsWith('#/join/')){const {data,error}=await sb.rpc('redeem_invite',{t:h.slice(7)});if(error||!data){toast('Invite link is invalid or expired');location.hash='#/';return}location.hash='#/p/'+data;return}
 if(h.startsWith('#/p/'))return openProject(h.slice(4));
 return dashboard()}

// ---------- dashboard
let projects=[];
async function dashboard(){show('dash');$('hello').textContent=`Welcome back, ${profile?.username||''} 👋`;$('me').innerHTML=av(profile,36,user.id);
 const {data,error}=await sb.from('projects').select('id,name,icon,thumb,updated_at,owner,members(user_id,role,profiles(username,avatar))').order('updated_at',{ascending:false});
 if(error)return fail(error,'Could not load projects');projects=data;drawGrid()}
function card(p){const mem=(p.members||[]).slice(0,4).map(m=>av(m.profiles,24,m.user_id)).join('');const mine=p.owner===user.id;
 return `<article class="pc" data-id="${p.id}" tabindex="0" aria-label="Open ${esc(p.name)}"><div class="pth" style="${p.thumb?`background-image:url(${p.thumb})`:''}">${p.thumb?'':esc(p.icon||'🎨')}</div>
 <button class="kb" data-menu="${p.id}" aria-label="Project actions" aria-haspopup="menu">⋯</button>
 <div class="pb"><div class="pn">${esc(p.icon||'')} ${esc(p.name)}</div><div class="pf"><span class="muted">Edited ${ago(p.updated_at)}</span><span class="avs">${mem}</span></div></div></article>`}
function drawGrid(){const q=$('q').value.toLowerCase();const f=projects.filter(p=>p.name.toLowerCase().includes(q));
 const mine=f.filter(p=>p.owner===user.id),sh=f.filter(p=>p.owner!==user.id);
 $('mine').innerHTML=mine.map(card).join('')||`<div class="empty">${q?'No matching projects.':'No projects yet. Create your first one!'}</div>`;
 $('shared').innerHTML=sh.map(card).join('')||`<div class="empty">${q?'No matching shared projects.':'Projects friends invite you to will appear here.'}</div>`}
$('q').oninput=drawGrid;
$('newp').onclick=async()=>{const {data,error}=await sb.from('projects').insert({name:'Untitled project',settings:{theme:0}}).select().single();if(error)return fail(error,'Could not create project');location.hash='#/p/'+data.id};
document.addEventListener('click',async e=>{const m=document.querySelector('.menu');if(m&&!e.target.closest('.menu')){m.remove()}
 const kb=e.target.closest('[data-menu]');if(kb){e.stopPropagation();const id=kb.dataset.menu,p=projects.find(x=>x.id===id),own=p.owner===user.id;document.querySelector('.menu')?.remove();
  const d=document.createElement('div');d.className='menu';d.setAttribute('role','menu');d.innerHTML=(own?'<button data-a="rename">Rename</button>':'')+'<button data-a="dup">Duplicate</button>'+(own?'<button data-a="del" class="danger">Delete</button>':'');kb.parentElement.append(d);
  d.onclick=async ev=>{ev.stopPropagation();const a=ev.target.dataset.a;d.remove();if(a==='rename')renameP(p);if(a==='dup'){const {error}=await sb.rpc('duplicate_project',{pid:id});if(error)return fail(error);toast('Project duplicated');dashboard()}
   if(a==='del'&&confirm(`Delete "${p.name}" for everyone? This cannot be undone.`)){const {error}=await sb.from('projects').delete().eq('id',id);if(error)return fail(error);dashboard()}};return}
 const c=e.target.closest('.pc');if(c&&!e.target.closest('.menu'))location.hash='#/p/'+c.dataset.id});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList.contains('pc'))location.hash='#/p/'+e.target.dataset.id});
function renameP(p){const m=modal(`<h3>Rename project</h3><input id="rn" value="${esc(p.name)}" maxlength="80" aria-label="Project name"><div class="mrow"><span class="grow"></span><button class="ghost" id="c">Cancel</button><button class="primary" id="ok">Save</button></div>`);
 m.el.querySelector('#c').onclick=m.close;m.el.querySelector('#ok').onclick=async()=>{const name=m.el.querySelector('#rn').value.trim();if(!name)return;const {error}=await sb.from('projects').update({name}).eq('id',p.id);if(error)return fail(error);m.close();dashboard()}}
$('me').onclick=()=>{let newAv=profile.avatar;const m=modal(`<h3>Account settings</h3><div class="mrow"><span id="pav">${av({...profile,avatar:newAv},56,user.id)}</span><label class="grow">Profile picture<input type="file" id="file" accept="image/*"></label></div>
 <label>Username<input id="un2" value="${esc(profile.username)}" maxlength="24"></label><div class="muted">${esc(user.email)}</div>
 <div class="mrow"><button class="ghost danger" id="lo">Log out</button><span class="grow"></span><button class="ghost" id="c">Cancel</button><button class="primary" id="ok">Save</button></div>`);
 m.el.querySelector('#file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{newAv=await resizeImg(f,160);m.el.querySelector('#pav').innerHTML=av({...profile,avatar:newAv},56,user.id)}catch(x){fail(x,'Could not read image')}};
 m.el.querySelector('#c').onclick=m.close;m.el.querySelector('#lo').onclick=async()=>{m.close();await sb.auth.signOut();location.hash='#/'};
 m.el.querySelector('#ok').onclick=async()=>{const username=m.el.querySelector('#un2').value.trim();if(username.length<2)return toast('Username too short');const {error}=await sb.from('profiles').update({username,avatar:newAv}).eq('id',user.id);if(error)return fail(error);profile={...profile,username,avatar:newAv};m.close();dashboard()}};
function resizeImg(file,sz){return new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=c.height=sz;const x=c.getContext('2d'),s=Math.min(img.width,img.height);x.drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,sz,sz);res(c.toDataURL('image/jpeg',.85))};img.onerror=rej;img.src=URL.createObjectURL(file)})}

// ---------- editor
async function openProject(pid){
 show('editor');$('ename').textContent='Loading…';$('estat').textContent='';
 const [pr,mr,or]=await Promise.all([sb.from('projects').select('*').eq('id',pid).maybeSingle(),sb.from('members').select('role,user_id,profiles(username,avatar)').eq('project_id',pid),sb.from('objects').select('id,data').eq('project_id',pid).eq('deleted',false)]);
 if(pr.error||!pr.data||or.error){toast('Project not found or no access');location.hash='#/';return}
 const proj=pr.data,me=(mr.data||[]).find(m=>m.user_id===user.id);
 ctx={pid,proj,role:me?.role||'viewer',members:mr.data||[],synced:new Map(),chan:null,pres:{},queue:Promise.resolve(),thumbT:null,retry:null,lastCur:0,lastLive:0,pending:false};
 const list=(or.data||[]).map(r=>({...r.data,id:r.id}));list.forEach(o=>ctx.synced.set(o.id,JSON.stringify(o)));
 const saved=JSON.parse(localStorage.getItem('tandem-cam-'+pid)||'null');
 Canvas.setReadOnly(ctx.role==='viewer');applyProj();Canvas.load(list,saved);
 Canvas.onChange=()=>push();
 Canvas.onCursor=(x,y)=>{const n=Date.now();if(n-ctx.lastCur<50||!ctx.chan)return;ctx.lastCur=n;ctx.chan.send({type:'broadcast',event:'cur',payload:{id:user.id,x,y}})};
 Canvas.onLive=o=>{if(!ctx.chan||ctx.role==='viewer')return;ctx.chan.send({type:'broadcast',event:'live',payload:{id:user.id,o:o?{...o,bb:undefined}:null}})};
 subscribe();setStat('Saved');
 $('props').classList.toggle('hide',innerWidth<=900);
}
function applyProj(){const p=ctx.proj,s=p.settings||{},t=THEMES[s.theme??0]||THEMES[0];$('ename').textContent=p.name;$('eicon').textContent=p.icon||'🎨';
 Canvas.setTheme({bg:s.bg||t.bg,grid:s.grid||t.grid,gc:t.gc,palette:t.palette},true);document.title=p.name+' · Tandem'}
const setStat=(t,bad)=>{$('estat').textContent=t;$('estat').style.color=bad?'#d12c3a':''};
const strip=o=>JSON.stringify(o,(k,v)=>k==='bb'?undefined:v);
function push(){if(!ctx||ctx.role==='viewer')return;const c=ctx;c.queue=c.queue.then(async()=>{if(ctx!==c)return;
 const now=new Map(),up=[];for(const o of Canvas.get()){const j=strip(o);now.set(o.id,j);if(c.synced.get(o.id)!==j)up.push({project_id:c.pid,id:o.id,data:JSON.parse(j),deleted:false,client:clientId})}
 for(const id of c.synced.keys())if(!now.has(id))up.push({project_id:c.pid,id,data:{},deleted:true,client:clientId});
 if(!up.length)return;setStat('Saving…');
 for(let i=0;i<up.length;i+=200){const {error}=await sb.from('objects').upsert(up.slice(i,i+200),{onConflict:'project_id,id'});if(error){console.error(error);setStat('Save failed – retrying',true);clearTimeout(c.retry);c.retry=setTimeout(push,4000);return}}
 up.forEach(u=>u.deleted?c.synced.delete(u.id):c.synced.set(u.id,JSON.stringify(u.data)));setStat('Saved');
 clearTimeout(c.thumbT);c.thumbT=setTimeout(()=>{sb.rpc('touch_project',{pid:c.pid,t:Canvas.thumb()}).then(r=>r.error&&console.error(r.error))},2500)})}
addEventListener('pagehide',()=>{if(ctx)localStorage.setItem('tandem-cam-'+ctx.pid,JSON.stringify(Canvas.getCam()))});
function subscribe(){const c=ctx,pid=c.pid;const ch=sb.channel('project:'+pid,{config:{presence:{key:user.id},broadcast:{self:false}}});c.chan=ch;
 ch.on('postgres_changes',{event:'*',schema:'public',table:'objects',filter:`project_id=eq.${pid}`},p=>{const r=p.new;if(!r||!r.id||r.client===clientId)return;
   Canvas.applyRemote([{id:r.id,data:r.data,deleted:r.deleted}]);if(r.deleted)c.synced.delete(r.id);else c.synced.set(r.id,JSON.stringify(r.data));
   const lv=r.author&&Canvas.live;if(lv&&r.author)delete Canvas.live[r.author]})
  .on('postgres_changes',{event:'UPDATE',schema:'public',table:'projects',filter:`id=eq.${pid}`},p=>{c.proj={...c.proj,...p.new};applyProj()})
  .on('postgres_changes',{event:'*',schema:'public',table:'members',filter:`project_id=eq.${pid}`},async()=>{const {data}=await sb.from('members').select('role,user_id,profiles(username,avatar)').eq('project_id',pid);if(!ctx||ctx!==c)return;if(!data||!data.find(m=>m.user_id===user.id)){toast('You were removed from this project');location.hash='#/';return}c.members=data;const r=data.find(m=>m.user_id===user.id).role;if(r!==c.role){c.role=r;Canvas.setReadOnly(r==='viewer');toast('Your role is now '+r)}})
  .on('broadcast',{event:'cur'},({payload})=>{const pp=c.pres[payload.id];if(!pp)return;Canvas.cursors[payload.id]={x:payload.x,y:payload.y,name:pp.name,color:pp.color,t:Date.now()}})
  .on('broadcast',{event:'live'},({payload})=>{if(payload.o)Canvas.live[payload.id]=payload.o;else delete Canvas.live[payload.id];Canvas.redraw()})
  .on('presence',{event:'sync'},()=>{const s=ch.presenceState();c.pres={};for(const k in s)c.pres[k]=s[k][0];for(const k in Canvas.cursors)if(!c.pres[k])delete Canvas.cursors[k];renderPres()})
  .subscribe(async status=>{if(status==='SUBSCRIBED')await ch.track({name:profile.username,avatar:profile.avatar,color:colorOf(user.id)});if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')setStat('Live sync offline',true)})}
function renderPres(){$('pres').innerHTML=Object.entries(ctx.pres).map(([id,p])=>av({username:p.name,avatar:p.avatar},28,id)).join('');$('pres').title=Object.keys(ctx.pres).length+' online'}
async function closeEditor(){if(!ctx)return;const c=ctx;localStorage.setItem('tandem-cam-'+c.pid,JSON.stringify(Canvas.getCam()));await c.queue;if(c.role!=='viewer')await push(),await ctx?.queue;clearTimeout(c.retry);Canvas.onChange=Canvas.onCursor=Canvas.onLive=null;if(c.chan)sb.removeChannel(c.chan);ctx=null;$('modal').hidden=true;document.title='Tandem'}
$('back').onclick=()=>{location.hash='#/'};

// ---------- share / members
$('share').onclick=async()=>{const c=ctx,own=c.role==='owner';
 const draw=async()=>{const {data:inv}=own?await sb.from('invites').select('*').eq('project_id',c.pid):{data:[]};const base=location.origin+location.pathname;
  const rows=c.members.map(m=>`<div class="mrow">${av(m.profiles,28,m.user_id)}<span class="grow">${esc(m.profiles?.username)}${m.user_id===user.id?' (you)':''}</span>${own&&m.role!=='owner'?`<select data-u="${m.user_id}" aria-label="Role for ${esc(m.profiles?.username)}"><option ${m.role==='editor'?'selected':''}>editor</option><option ${m.role==='viewer'?'selected':''}>viewer</option></select><button class="ghost danger" data-rm="${m.user_id}" aria-label="Remove member">✕</button>`:`<span class="muted">${m.role}</span>`}</div>`).join('');
  const invs=(inv||[]).map(i=>`<div class="mrow"><input readonly value="${base}#/join/${i.token}" aria-label="Invite link"><span class="muted">${i.role}</span><button class="ghost" data-cp="${i.token}">Copy</button><button class="ghost danger" data-rv="${i.token}" aria-label="Revoke">✕</button></div>`).join('');
  m.el.innerHTML=`<h3>Share “${esc(c.proj.name)}”</h3><div>${rows}</div>${own?`<h3 style="font-size:14px">Invite links</h3>${invs||'<div class="muted">No active links.</div>'}<div class="mrow"><select id="irole"><option>editor</option><option>viewer</option></select><button class="primary grow" id="mk">Create invite link</button></div>`:'<div class="muted">Only the owner can invite or change roles.</div>'}<div class="mrow"><span class="grow"></span>${!own?'<button class="ghost danger" id="leave">Leave project</button>':''}<button class="ghost" id="x">Close</button></div>`;
  m.el.querySelector('#x').onclick=m.close;
  m.el.querySelectorAll('[data-u]').forEach(s=>s.onchange=async()=>{const {error}=await sb.from('members').update({role:s.value}).eq('project_id',c.pid).eq('user_id',s.dataset.u);if(error)return fail(error);c.members.find(x=>x.user_id===s.dataset.u).role=s.value;toast('Role updated')});
  m.el.querySelectorAll('[data-rm]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove this member?'))return;const {error}=await sb.from('members').delete().eq('project_id',c.pid).eq('user_id',b.dataset.rm);if(error)return fail(error);c.members=c.members.filter(x=>x.user_id!==b.dataset.rm);draw()});
  m.el.querySelectorAll('[data-cp]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(`${base}#/join/${b.dataset.cp}`);toast('Link copied')}catch{b.parentElement.querySelector('input').select();toast('Press Ctrl+C to copy')}});
  m.el.querySelectorAll('[data-rv]').forEach(b=>b.onclick=async()=>{const {error}=await sb.from('invites').delete().eq('token',b.dataset.rv);if(error)return fail(error);draw()});
  const mk=m.el.querySelector('#mk');if(mk)mk.onclick=async()=>{const token=crypto.randomUUID().replace(/-/g,'');const {error}=await sb.from('invites').insert({token,project_id:c.pid,role:m.el.querySelector('#irole').value});if(error)return fail(error);draw()};
  const lv=m.el.querySelector('#leave');if(lv)lv.onclick=async()=>{const {error}=await sb.from('members').delete().eq('project_id',c.pid).eq('user_id',user.id);if(error)return fail(error);m.close();location.hash='#/'}};
 const m=modal('');await draw()};

// ---------- project settings (owner)
$('psettings').onclick=()=>{const c=ctx;if(c.role!=='owner')return toast('Only the owner can change project settings');
 const s={...(c.proj.settings||{})};let icon=c.proj.icon||'🎨',theme=s.theme??0,grid=s.grid||'';
 const m=modal(`<h3>Project settings</h3><label>Name<input id="pn" maxlength="80" value="${esc(c.proj.name)}"></label>
 <div><div class="muted">Icon</div><div class="emo">${EMOJI.map(e=>`<button data-e="${e}" aria-pressed="${e===icon}">${e}</button>`).join('')}</div></div>
 <div><div class="muted">Theme (background, grid and default colors)</div><div class="themes">${THEMES.map((t,i)=>`<button class="th" data-t="${i}" aria-pressed="${i===theme}" style="background-color:${t.bg};color:${t.palette[0]}">${t.n}</button>`).join('')}</div></div>
 <label>Canvas grid<select id="gr"><option value="">Theme default</option><option value="dots">Dots</option><option value="lines">Lines</option><option value="none">None</option></select></label>
 <div class="mrow"><button class="ghost danger" id="dp">Delete project</button><span class="grow"></span><button class="ghost" id="c">Cancel</button><button class="primary" id="ok">Save</button></div>`);
 m.el.querySelector('#gr').value=grid;
 m.el.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{icon=b.dataset.e;m.el.querySelectorAll('[data-e]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 m.el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{theme=+b.dataset.t;m.el.querySelectorAll('[data-t]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 m.el.querySelector('#c').onclick=m.close;
 m.el.querySelector('#dp').onclick=async()=>{if(!confirm('Delete this project for everyone?'))return;const {error}=await sb.from('projects').delete().eq('id',c.pid);if(error)return fail(error);m.close();location.hash='#/'};
 m.el.querySelector('#ok').onclick=async()=>{const name=m.el.querySelector('#pn').value.trim()||'Untitled project',g=m.el.querySelector('#gr').value;const settings={...s,theme};if(g)settings.grid=g;else delete settings.grid;
  const {data,error}=await sb.from('projects').update({name,icon,settings}).eq('id',c.pid).select().single();if(error)return fail(error);c.proj=data;applyProj();m.close()}};
}
