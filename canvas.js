(function(){
const $=id=>document.getElementById(id),cv=$('cv'),g=cv.getContext('2d'),ed=$('ed');
const API=window.Canvas={readOnly:false,cursors:{},live:{},theme:{bg:'#ffffff',grid:'dots',gc:'#cfd5e0'},palette:['#1d2330','#4778F5','#e5484d','#30a46c','#f5a623','#8e4ec6','#ffffff'],onChange:null,onCursor:null,onLive:null};
window.toast=m=>{const t=$('toast');t.textContent=m;t.style.opacity=1;clearTimeout(window.toast.h);window.toast.h=setTimeout(()=>t.style.opacity=0,2400)};
const TOOLS=[['select','⬚','Select / move (V)'],['hand','✋','Pan (H)'],['pen','🖊','Pen (P)'],['pencil','✏️','Pencil (N)'],['hl','🖍','Highlighter (M)'],['eraser','🧽','Eraser (E)'],['text','T','Text (T)'],['note','🗒','Sticky note (S)'],['rect','▭','Rectangle (R)'],['ellipse','◯','Ellipse (O)'],['line','╱','Line (L)'],['arrow','➚','Arrow (A)'],'|',['undo','↶','Undo (Ctrl+Z)'],['redo','↷','Redo (Ctrl+Shift+Z)']];
const NOTES=['#FFE98A','#BFE3FF','#C8F2D0','#FFC9D6','#E3D3FF'];
let objs=[],cam={x:0,y:0,z:1},tool='pen',sel=null,undo=[],redo=[],dirty=true,showGrid=true,fingerDraw=true;
let st={c:'#1d2330',w:4,o:1,fs:24,b:false,i:false};
const ptrs=new Map();let cur=null,pinch=null,drag=null,editing=null,spaceDown=false,sv;
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const ro=()=>API.readOnly;
const changed=()=>{clearTimeout(sv);sv=setTimeout(()=>API.onChange&&API.onChange(),350)};
const tb=$('tools');TOOLS.forEach(t=>{if(t==='|'){const s=document.createElement('div');s.className='sep';tb.append(s);return}
 const b=document.createElement('button');b.className='t';b.textContent=t[1];b.title=t[2];b.setAttribute('aria-label',t[2]);b.dataset.t=t[0];b.setAttribute('aria-pressed','false');
 b.onclick=()=>{if(t[0]==='undo')return doUndo();if(t[0]==='redo')return doRedo();setTool(t[0])};tb.append(b)});
function setTool(t){commitEdit();tool=t;if(t!=='select')sel=null;document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.t===t)));dirty=true;cv.style.cursor=t==='hand'?'grab':t==='select'?'default':t==='text'?'text':'crosshair'}
function buildPalette(){const sw=$('sw');sw.innerHTML='';API.palette.forEach(c=>{const b=document.createElement('button');b.style.background=c;b.setAttribute('aria-label','Color '+c);b.onclick=()=>setProp('c',c);sw.append(b)})}
function setProp(k,v){st[k]=v;if(k==='c')$('col').value=v;if(sel&&!ro()){snap();if(sel.t==='note'&&k==='c'){}else sel[k]=v;if(sel.t==='note'&&k==='c')sel.c=v;bb(sel);changed()}$('bold').setAttribute('aria-pressed',st.b);$('ital').setAttribute('aria-pressed',st.i);dirty=true}
$('col').oninput=e=>setProp('c',e.target.value);$('wid').oninput=e=>setProp('w',+e.target.value);$('opa').oninput=e=>setProp('o',e.target.value/100);$('fs').oninput=e=>setProp('fs',+e.target.value);
$('bold').onclick=()=>setProp('b',!st.b);$('ital').onclick=()=>setProp('i',!st.i);$('del').onclick=delSel;
$('grid').onclick=e=>{showGrid=!showGrid;e.currentTarget.setAttribute('aria-pressed',showGrid);dirty=true};
$('fing').onclick=e=>{fingerDraw=!fingerDraw;e.currentTarget.setAttribute('aria-pressed',fingerDraw)};
$('clr').onclick=()=>{if(ro())return;if(objs.length&&confirm('Clear the whole canvas for everyone?')){snap();objs=[];sel=null;dirty=true;changed()}};
$('ptb').onclick=()=>$('props').classList.toggle('hide');
$('exp').onclick=()=>{if(!objs.length)return toast('Nothing to export');const c=renderTo(null,40);const l=document.createElement('a');l.download='tandem.png';l.href=c.toDataURL();l.click()};
$('zi').onclick=()=>zoomAt(innerWidth/2,innerHeight/2,1.25);$('zo').onclick=()=>zoomAt(innerWidth/2,innerHeight/2,.8);$('zr').onclick=()=>{cam={x:0,y:0,z:1};dirty=true};
function renderTo(maxW,p){let [a,b,c,d]=[1e9,1e9,-1e9,-1e9];objs.forEach(o=>{if(!o.bb)bb(o);a=Math.min(a,o.bb[0]);b=Math.min(b,o.bb[1]);c=Math.max(c,o.bb[2]);d=Math.max(d,o.bb[3])});
 const s=document.createElement('canvas'),w=c-a+2*p,h=d-b+2*p,k=maxW?Math.min(1,maxW/w):1;s.width=Math.max(1,w*k);s.height=Math.max(1,h*k);const x=s.getContext('2d');x.fillStyle=API.theme.bg;x.fillRect(0,0,s.width,s.height);x.scale(k,k);x.translate(p-a,p-b);objs.forEach(o=>drawObj(x,o));return s}
const snap=()=>{undo.push(JSON.stringify(objs));if(undo.length>100)undo.shift();redo=[]};
function doUndo(){if(ro())return;commitEdit();if(!undo.length)return;redo.push(JSON.stringify(objs));objs=JSON.parse(undo.pop());sel=null;dirty=true;changed()}
function doRedo(){if(ro())return;commitEdit();if(!redo.length)return;undo.push(JSON.stringify(objs));objs=JSON.parse(redo.pop());sel=null;dirty=true;changed()}
const W2S=(x,y)=>[(x-cam.x)*cam.z,(y-cam.y)*cam.z],S2W=(x,y)=>[x/cam.z+cam.x,y/cam.z+cam.y];
function zoomAt(sx,sy,f){const [wx,wy]=S2W(sx,sy);cam.z=Math.min(20,Math.max(.03,cam.z*f));cam.x=wx-sx/cam.z;cam.y=wy-sy/cam.z;dirty=true}
const fontOf=o=>`${o.i?'italic ':''}${o.b?'bold ':''}${o.fs}px Inter,system-ui,sans-serif`;
function lineArr(x,o){x.font=fontOf(o);const out=[],pad=o.t==='note'?24:0;(o.s||'').split('\n').forEach(p=>{let l='';p.split(' ').forEach(w=>{const t=l?l+' '+w:w;if(x.measureText(t).width>o.w-pad&&l){out.push(l);l=w}else l=t});out.push(l)});return out}
function bb(o){if(o.t==='stroke'){let a=1e9,b=1e9,c=-1e9,d=-1e9;o.p.forEach(q=>{a=Math.min(a,q[0]);b=Math.min(b,q[1]);c=Math.max(c,q[0]);d=Math.max(d,q[1])});const m=o.w*(o.k==='hl'?3:1.5);o.bb=[a-m,b-m,c+m,d+m]}
 else if(o.t==='text'||o.t==='note'){o.bb=[o.x,o.y,o.x+o.w,o.y+o.h]}else{const m=o.w+12;o.bb=[Math.min(o.x,o.x2)-m,Math.min(o.y,o.y2)-m,Math.max(o.x,o.x2)+m,Math.max(o.y,o.y2)+m]}}
function textH(o){if(o.t==='text')o.h=Math.max(o.fs*1.3,lineArr(g,o).length*o.fs*1.3)}
function drawObj(x,o){x.save();x.globalAlpha=o.o??1;x.lineCap=x.lineJoin='round';x.strokeStyle=x.fillStyle=o.c;
 if(o.t==='stroke'){const p=o.p;if(!p.length){x.restore();return}if(o.k==='hl'){x.globalAlpha=.35*(o.o??1);x.lineWidth=o.w*3;x.lineCap='butt';x.beginPath();x.moveTo(p[0][0],p[0][1]);p.forEach(q=>x.lineTo(q[0],q[1]));x.stroke()}
  else if(p.length===1){x.beginPath();x.arc(p[0][0],p[0][1],o.w/2,0,7);x.fill()}
  else{for(let i=1;i<p.length;i++){x.lineWidth=o.k==='pencil'?o.w*.6:o.w*(.25+p[i][2]*1.5);if(o.k==='pencil')x.globalAlpha=(o.o??1)*.75;x.beginPath();x.moveTo(p[i-1][0],p[i-1][1]);x.lineTo(p[i][0],p[i][1]);x.stroke()}}}
 else if(o.t==='rect'){x.lineWidth=o.w;x.strokeRect(o.x,o.y,o.x2-o.x,o.y2-o.y)}
 else if(o.t==='ellipse'){x.lineWidth=o.w;x.beginPath();x.ellipse((o.x+o.x2)/2,(o.y+o.y2)/2,Math.abs(o.x2-o.x)/2,Math.abs(o.y2-o.y)/2,0,0,7);x.stroke()}
 else if(o.t==='line'||o.t==='arrow'){x.lineWidth=o.w;x.beginPath();x.moveTo(o.x,o.y);x.lineTo(o.x2,o.y2);x.stroke();if(o.t==='arrow'){const a=Math.atan2(o.y2-o.y,o.x2-o.x),h=10+o.w*2;x.beginPath();x.moveTo(o.x2,o.y2);x.lineTo(o.x2-h*Math.cos(a-.45),o.y2-h*Math.sin(a-.45));x.moveTo(o.x2,o.y2);x.lineTo(o.x2-h*Math.cos(a+.45),o.y2-h*Math.sin(a+.45));x.stroke()}}
 else if(o.t==='text'||o.t==='note'){if(o.t==='note'){x.shadowColor='rgba(0,0,0,.2)';x.shadowBlur=10;x.shadowOffsetY=3;x.fillStyle=o.c;x.beginPath();x.roundRect(o.x,o.y,o.w,o.h,6);x.fill();x.shadowColor='transparent';x.fillStyle='#1d2330'}
  if(editing!==o){x.textBaseline='top';const pad=o.t==='note'?12:0;lineArr(x,o).forEach((l,i)=>x.fillText(l,o.x+pad,o.y+pad+i*o.fs*1.3))}}
 x.restore()}
function render(){requestAnimationFrame(render);if(!dirty&&!Object.keys(API.cursors).length&&!Object.keys(API.live).length)return;dirty=false;const dpr=devicePixelRatio||1;if(cv.width!==Math.round(innerWidth*dpr)||cv.height!==Math.round(innerHeight*dpr)){cv.width=Math.round(innerWidth*dpr);cv.height=Math.round(innerHeight*dpr)}
 const T=API.theme;g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=T.bg;g.fillRect(0,0,innerWidth,innerHeight);
 if(showGrid&&T.grid!=='none'){let s=32;while(s*cam.z<14)s*=2;g.fillStyle=g.strokeStyle=T.gc;g.lineWidth=1;const x0=Math.floor(cam.x/s)*s,y0=Math.floor(cam.y/s)*s;
  if(T.grid==='lines'){g.beginPath();for(let x=x0;(x-cam.x)*cam.z<innerWidth;x+=s){const a=Math.round((x-cam.x)*cam.z)+.5;g.moveTo(a,0);g.lineTo(a,innerHeight)}for(let y=y0;(y-cam.y)*cam.z<innerHeight;y+=s){const b=Math.round((y-cam.y)*cam.z)+.5;g.moveTo(0,b);g.lineTo(innerWidth,b)}g.stroke()}
  else for(let x=x0;(x-cam.x)*cam.z<innerWidth;x+=s)for(let y=y0;(y-cam.y)*cam.z<innerHeight;y+=s){const [a,b]=W2S(x,y);g.fillRect(a-1,b-1,2,2)}}
 g.save();g.scale(cam.z,cam.z);g.translate(-cam.x,-cam.y);const v=[cam.x,cam.y,cam.x+innerWidth/cam.z,cam.y+innerHeight/cam.z];
 for(const o of objs){if(!o.bb)bb(o);if(o.bb[2]<v[0]||o.bb[0]>v[2]||o.bb[3]<v[1]||o.bb[1]>v[3])continue;drawObj(g,o)}
 for(const k in API.live)drawObj(g,API.live[k]);
 if(cur)drawObj(g,cur);
 if(sel&&sel.bb){g.strokeStyle='#4778F5';g.lineWidth=1.5/cam.z;g.setLineDash([5/cam.z,4/cam.z]);g.strokeRect(sel.bb[0],sel.bb[1],sel.bb[2]-sel.bb[0],sel.bb[3]-sel.bb[1]);g.setLineDash([]);if(sel.t!=='stroke'&&!ro()){g.fillStyle='#4778F5';const h=hpos(sel);g.beginPath();g.arc(h[0],h[1],7/cam.z,0,7);g.fill()}}
 g.restore();
 const now=Date.now();for(const id in API.cursors){const c=API.cursors[id];if(now-c.t>20000)continue;const [x,y]=W2S(c.x,c.y);g.fillStyle=c.color;g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y+16);g.lineTo(x+8,y+11);g.lineTo(x+15,y+11);g.closePath();g.fill();g.font='600 11px system-ui,sans-serif';const w=g.measureText(c.name).width+12;g.beginPath();g.roundRect(x+12,y+16,w,18,6);g.fill();g.fillStyle='#fff';g.textBaseline='middle';g.fillText(c.name,x+18,y+25.5)}
 $('zl').textContent=Math.round(cam.z*100)+'%'}
const hpos=o=>o.t==='text'||o.t==='note'?[o.x+o.w,o.y+o.h]:[o.x2,o.y2];
requestAnimationFrame(render);
function dseg(x,y,o){const dx=o.x2-o.x,dy=o.y2-o.y,l=dx*dx+dy*dy||1;let t=Math.max(0,Math.min(1,((x-o.x)*dx+(y-o.y)*dy)/l));return Math.hypot(x-o.x-t*dx,y-o.y-t*dy)}
function hit(x,y,pad=6/cam.z){for(let i=objs.length-1;i>=0;i--){const o=objs[i];if(!o.bb)bb(o);if(x<o.bb[0]-pad||x>o.bb[2]+pad||y<o.bb[1]-pad||y>o.bb[3]+pad)continue;
 if(o.t==='stroke'){if(o.p.some(q=>Math.hypot(q[0]-x,q[1]-y)<o.w*1.5+pad))return o}
 else if(o.t==='line'||o.t==='arrow'){if(dseg(x,y,o)<o.w+pad)return o}
 else if(o.t==='rect'){const e=Math.min(Math.abs(x-o.x),Math.abs(x-o.x2),Math.abs(y-o.y),Math.abs(y-o.y2));if(e<o.w+pad)return o}
 else if(o.t==='ellipse'){const cx=(o.x+o.x2)/2,cy=(o.y+o.y2)/2,a=Math.abs(o.x2-o.x)/2||1,b=Math.abs(o.y2-o.y)/2||1,d=Math.hypot((x-cx)/a,(y-cy)/b);if(Math.abs(d-1)*Math.min(a,b)<o.w+pad)return o}
 else return o}return null}
function startEdit(o){if(ro())return;commitEdit();editing=o;sel=o;const [sx,sy]=W2S(o.x,o.y),pad=o.t==='note'?12*cam.z:0;Object.assign(ed.style,{display:'block',left:sx+'px',top:sy+'px',width:o.w*cam.z+'px',height:Math.max(o.h*cam.z,o.fs*1.5*cam.z)+'px',font:fontOf({...o,fs:o.fs*cam.z}),color:o.t==='note'?'#1d2330':o.c,background:o.t==='note'?o.c:'rgba(255,255,255,.9)',padding:pad+'px',lineHeight:'1.3',boxSizing:'border-box'});ed.value=o.s;setTimeout(()=>ed.focus(),0);dirty=true}
function commitEdit(){if(!editing)return;const o=editing;editing=null;ed.style.display='none';if(o.s!==ed.value){snap();o.s=ed.value}if(!o.s.trim()){objs=objs.filter(x=>x!==o);sel=null}else{textH(o);if(o.t==='note')o.h=Math.max(o.h,lineArr(g,o).length*o.fs*1.3+24);bb(o)}dirty=true;changed()}
ed.addEventListener('input',()=>{if(editing&&editing.t==='text')ed.style.height=Math.max(editing.fs*1.5,ed.scrollHeight/cam.z)*cam.z+'px'});
ed.addEventListener('blur',commitEdit);ed.addEventListener('keydown',e=>{if(e.key==='Escape')ed.blur();e.stopPropagation()});
function delSel(){if(!sel||ro())return;snap();objs=objs.filter(o=>o!==sel);sel=null;dirty=true;changed()}
let lastLive=0;const liveOut=()=>{const n=Date.now();if(n-lastLive>90){lastLive=n;API.onLive&&API.onLive(cur)}};
cv.addEventListener('pointermove',e=>{if(API.onCursor){const [x,y]=S2W(e.clientX,e.clientY);API.onCursor(x,y)}});
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(e.pointerType==='pen'&&fingerDraw){fingerDraw=false;$('fing').setAttribute('aria-pressed',false)}
 ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});commitEdit();
 if(ptrs.size===2){cur=null;drag=null;const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};dirty=true;return}
 const touchPan=e.pointerType==='touch'&&!fingerDraw;
 if(tool==='hand'||touchPan||e.button===1||e.button===2||spaceDown||(ro()&&tool!=='select')){drag={k:'pan',x:e.clientX,y:e.clientY};return}
 const [x,y]=S2W(e.clientX,e.clientY),p=e.pressure>0&&e.pointerType!=='mouse'?e.pressure:.5;
 if(ro()){const o=hit(x,y);sel=o;if(!o)drag={k:'pan',x:e.clientX,y:e.clientY};dirty=true;return}
 if(['pen','pencil','hl'].includes(tool)){cur={t:'stroke',id:uid(),k:tool,c:st.c,w:st.w,o:st.o,p:[[x,y,p]]}}
 else if(['rect','ellipse','line','arrow'].includes(tool)){cur={t:tool,id:uid(),x,y,x2:x,y2:y,c:st.c,w:st.w,o:st.o};bb(cur)}
 else if(tool==='eraser'){drag={k:'erase',snapped:false};eraseAt(x,y)}
 else if(tool==='text'||tool==='note'){snap();const o=tool==='text'?{t:'text',id:uid(),x,y,w:260,h:st.fs*1.3,s:'',c:st.c,fs:st.fs,b:st.b,i:st.i,o:st.o}:{t:'note',id:uid(),x:x-90,y:y-90,w:180,h:180,s:'',c:NOTES[objs.filter(o=>o.t==='note').length%NOTES.length],fs:Math.min(st.fs,28),b:st.b,i:st.i};bb(o);objs.push(o);startEdit(o);setTool('select');sel=o}
 else if(tool==='select'){if(sel&&sel.t!=='stroke'){const h=hpos(sel);if(Math.hypot(h[0]-x,h[1]-y)<14/cam.z){snap();drag={k:'resize'};return}}
  const o=hit(x,y);sel=o;if(o){if(e.detail>1&&(o.t==='text'||o.t==='note'))return startEdit(o);snap();drag={k:'move',x,y,moved:false}}else drag={k:'pan',x:e.clientX,y:e.clientY}}
 dirty=true});
function eraseAt(x,y){const o=hit(x,y,8/cam.z);if(o){if(!drag.snapped){undo.push(JSON.stringify(objs));redo=[];drag.snapped=true}objs=objs.filter(q=>q!==o);dirty=true}}
cv.addEventListener('pointermove',e=>{const p=ptrs.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;
 if(pinch&&ptrs.size>=2){const [a,b]=[...ptrs.values()],d=Math.hypot(a.x-b.x,a.y-b.y),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;cam.x-=(cx-pinch.cx)/cam.z;cam.y-=(cy-pinch.cy)/cam.z;zoomAt(cx,cy,d/pinch.d);pinch={d,cx,cy};return}
 if(drag&&drag.k==='pan'){cam.x-=(e.clientX-drag.x)/cam.z;cam.y-=(e.clientY-drag.y)/cam.z;drag.x=e.clientX;drag.y=e.clientY;dirty=true;return}
 const [x,y]=S2W(e.clientX,e.clientY);
 if(cur){if(cur.t==='stroke'){const evs=e.getCoalescedEvents?e.getCoalescedEvents():[e];(evs.length?evs:[e]).forEach(ev=>{const [qx,qy]=S2W(ev.clientX,ev.clientY);const pr=ev.pressure>0&&e.pointerType!=='mouse'?ev.pressure:.5;const l=cur.p[cur.p.length-1];if(Math.hypot(l[0]-qx,l[1]-qy)*cam.z>1.2)cur.p.push([qx,qy,l[2]*.5+pr*.5])})}else{cur.x2=x;cur.y2=y;if(e.shiftKey&&cur.t!=='ellipse'){const dx=x-cur.x,dy=y-cur.y;if(Math.abs(dx)>Math.abs(dy)*2)cur.y2=cur.y;else if(Math.abs(dy)>Math.abs(dx)*2)cur.x2=cur.x}}bb(cur);liveOut();dirty=true}
 else if(drag){if(drag.k==='erase')eraseAt(x,y);
  else if(drag.k==='move'&&sel){const dx=x-drag.x,dy=y-drag.y;drag.x=x;drag.y=y;drag.moved=true;if(sel.t==='stroke')sel.p.forEach(q=>{q[0]+=dx;q[1]+=dy});else{sel.x+=dx;sel.y+=dy;if(sel.x2!==undefined){sel.x2+=dx;sel.y2+=dy}}bb(sel);dirty=true}
  else if(drag.k==='resize'&&sel){if(sel.t==='text'||sel.t==='note'){sel.w=Math.max(60,x-sel.x);sel.h=Math.max(sel.t==='note'?60:sel.fs*1.3,y-sel.y);if(sel.t==='text')textH(sel)}else{sel.x2=x;sel.y2=y}bb(sel);dirty=true}}});
function up(e){ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;
 if(cur){const ok=cur.t==='stroke'||Math.hypot(cur.x2-cur.x,cur.y2-cur.y)*cam.z>4;if(ok){snap();bb(cur);objs.push(cur)}cur=null;API.onLive&&API.onLive(null);changed()}
 if(drag){if(['move','resize','erase'].includes(drag.k))changed();drag=null}dirty=true}
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('dblclick',e=>{const [x,y]=S2W(e.clientX,e.clientY),o=hit(x,y);if(o&&(o.t==='text'||o.t==='note'))startEdit(o)});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey||e.metaKey)zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*.01));else if(e.deltaMode===0&&Math.abs(e.deltaY)<50||e.shiftKey){cam.x+=e.deltaX/cam.z;cam.y+=e.deltaY/cam.z;dirty=true}else zoomAt(e.clientX,e.clientY,Math.exp(-e.deltaY*.0015))},{passive:false});
addEventListener('keyup',e=>{if(e.code==='Space')spaceDown=false});
addEventListener('keydown',e=>{if($('editor').hidden||editing||document.activeElement.matches('input,textarea,select')||!$('modal').hidden)return;const k=e.key.toLowerCase(),m=e.ctrlKey||e.metaKey;
 if(e.code==='Space'){spaceDown=true;e.preventDefault();return}
 if(m&&k==='z'){e.preventDefault();e.shiftKey?doRedo():doUndo();return}if(m&&k==='y'){doRedo();return}
 if(k==='delete'||k==='backspace'){delSel();return}if(m)return;
 const map={v:'select',h:'hand',p:'pen',n:'pencil',m:'hl',e:'eraser',t:'text',s:'note',r:'rect',o:'ellipse',l:'line',a:'arrow'};if(map[k]&&(!ro()||['select','hand'].includes(map[k])))setTool(map[k])});
addEventListener('resize',()=>{dirty=true});
// ---- public API
API.load=(list,camera)=>{objs=list||[];objs.forEach(bb);cam=camera||{x:0,y:0,z:1};undo=[];redo=[];sel=null;cur=null;editing=null;ed.style.display='none';API.cursors={};API.live={};dirty=true;setTool(ro()?'hand':'pen')};
API.get=()=>objs;API.getCam=()=>cam;API.redraw=()=>{dirty=true};
API.setTheme=(t,reset)=>{API.theme={bg:t.bg,grid:t.grid,gc:t.gc};if(t.palette){API.palette=t.palette;buildPalette();if(reset){st.c=t.palette[0];$('col').value=st.c}}dirty=true};
API.applyRemote=rows=>{for(const r of rows){const i=objs.findIndex(o=>o.id===r.id);if(editing&&editing.id===r.id)continue;
 if(r.deleted){if(i>=0){if(sel===objs[i])sel=null;objs.splice(i,1)}}else{const o=r.data;o.id=r.id;bb(o);if(i>=0){if(sel===objs[i])sel=o;objs[i]=o}else objs.push(o)}}dirty=true};
API.thumb=()=>objs.length?renderTo(360,30).toDataURL('image/jpeg',.6):null;
API.setReadOnly=v=>{API.readOnly=v;$('editor').classList.toggle('ro',v);document.querySelectorAll('[data-t=undo],[data-t=redo]').forEach(b=>b.disabled=v)};
buildPalette();setTool('pen');
})();