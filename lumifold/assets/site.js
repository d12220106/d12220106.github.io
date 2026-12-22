'use strict';
// 原生 JavaScript，六頁共用。所有資源皆使用相對路徑。
const $ = (s, root=document) => root.querySelector(s);
const all = (s, root=document) => [...root.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const local=(zh,en,ja)=>document.documentElement.lang==='ja'?ja:document.documentElement.lang==='en'?en:zh;
const menu=$('.menu');
function toggleMenu(open){
  menu.setAttribute('aria-expanded',String(open));
  menu.setAttribute('aria-label',open?local('關閉選單','Close menu','メニューを閉じる'):local('展開選單','Open menu','メニューを開く'));
}
menu.onclick=()=>toggleMenu(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',ev=>{if(!menu.contains(ev.target))toggleMenu(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){toggleMenu(false);menu.focus()}
});
window.addEventListener('pageshow',()=>toggleMenu(false));
const intro=$('.intro');
if(intro && !reduced && !location.hash){
  let show=true;
  try{show=!sessionStorage.getItem('lumifold-intro');sessionStorage.setItem('lumifold-intro','1')}catch{}
  if(show){
    intro.hidden=false;
    const dismiss=()=>{intro.hidden=true};
    $('button',intro).onclick=dismiss;
    setTimeout(dismiss,1750);
    document.addEventListener('keydown',dismiss,{once:true});
  }
}
if(!reduced && 'IntersectionObserver' in window){
  const watch=new IntersectionObserver(entries=>entries.forEach(item=>{
    if(item.isIntersecting){item.target.classList.remove('waiting');watch.unobserve(item.target)}
  }),{rootMargin:'50px'});
  all('.reveal').forEach(node=>{node.classList.add('waiting');watch.observe(node)});
}
// 首頁與作品頁使用相同的角色索引，作品連結可直接定位。
const ids=['shion','ren','mio'];
let current=0,cleanup;
const home=$('.home'), gallery=$('.gallery');
function selectCase(index,updateURL=true){
  const prev=current;
  current=(index+ids.length)%ids.length;
  all('[data-id]').forEach((node,i)=>node.setAttribute('aria-pressed',String(i===current)));
  if(home && prev!==current){
    const frames=all('.portrait');
    clearTimeout(cleanup);
    frames.forEach((f,i)=>{
      f.classList.remove('enter','previous');
      f.classList.toggle('active',i===current);
      f.setAttribute('aria-hidden',String(i!==current));
    });
    if(!reduced){
      frames[prev].classList.add('previous');
      void frames[current].offsetWidth;
      frames[current].classList.add('enter');
      cleanup=setTimeout(()=>frames.forEach(f=>f.classList.remove('enter','previous')),810);
    }
    $('.serial').textContent='LF / 0'+(current+1);
    $('.count').textContent='INDEX　 0'+(current+1)+' / 03';
  }
  if(gallery){
    all('.case').forEach((item,i)=>item.hidden=i!==current);
    if(updateURL){
      try{history.replaceState(null,'','#'+ids[current])}catch{}
    }
    if(current!==1) stopRig(); else drawRig();
  }
}
if(home||gallery){
  all('[data-id]').forEach((b,i)=>b.onclick=()=>selectCase(i));
  all('[data-dir]').forEach(b=>b.onclick=()=>selectCase(current+Number(b.dataset.dir)));
  document.addEventListener('keydown',e=>{
    if(/INPUT|TEXTAREA|SELECT|VIDEO/.test(e.target.tagName)||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();selectCase(current+(e.key==='ArrowLeft'?-1:1));
      if(e.target.dataset.id)all('[data-id]')[current].focus({preventScroll:true});
    }
  });
}
if(home){
  const area=$('.planes');let x=0,y=0;
  area.addEventListener('touchstart',ev=>{x=ev.touches[0].clientX;y=ev.touches[0].clientY},{passive:true});
  area.addEventListener('touchend',ev=>{
    const dx=ev.changedTouches[0].clientX-x,dy=ev.changedTouches[0].clientY-y;
    if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.4)selectCase(current+(dx<0?1:-1));
  },{passive:true});
  if(!reduced && matchMedia('(pointer:fine)').matches){
    home.onpointermove=ev=>{
      const r=home.getBoundingClientRect();
      area.style.setProperty('--x',((ev.clientX/r.width-.5)*1.9)+'%');
      area.style.setProperty('--z',(((ev.clientY-r.top)/r.height-.5)*1.8)+'%');
    };
    home.onpointerleave=()=>{area.style.setProperty('--x','0%');area.style.setProperty('--z','0%')};
  }
}
// 讓滑鼠與觸控都可以在圖面上直接拖曳。
function dragControl(id,name){
  const input=$(id),panel=input.closest('article'),stage=$('.stage',panel);
  const paint=()=>stage.style.setProperty(name,input.value+'%');
  const at=ev=>{const box=stage.getBoundingClientRect();input.value=Math.round(100*clamp((ev.clientX-box.left)/box.width));paint()};
  stage.onpointerdown=ev=>{stage.setPointerCapture(ev.pointerId);at(ev)};
  stage.onpointermove=ev=>{if(stage.hasPointerCapture(ev.pointerId))at(ev)};
  input.oninput=paint;paint();
}
function canvasSize(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return null;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  return {ctx,w,h};
}
// REN · 24 fps. Coordinates are metres, Y up, Z towards the viewer.
let playing=false,rigFrame=0,rate=1,view=-.32,trail=true;
const pi=Math.PI;
function dance(frame){
 const {sin,cos,sqrt,hypot}=Math,add=(p,q,s=1)=>p.map((x,i)=>x+s*q[i]),unit=p=>p.map(x=>x/(hypot(...p)||1)),dot=(p,q)=>p.reduce((a,x,i)=>a+x*q[i],0);
 // Pelvis, lean, twist, foot lift, upper arm elevation & elbow fold.
 const keys=[
 [0,.83,-.12,.16,-.32,0,0, .64,1.5, .35,1.85],
 [-.13,.73,.18,.32,.25,0,0, .25,2.23,.79,1.3],
 [-.22,.89,.21,.08,.54,0,.18,1.58,.35,.2,2.45],
 [-.14,.83,.14,.14,.28,0,.06,2.36,.26,.56,1.7],
 [.07,.75,-.22,.25,-.5,0,0,1.14,.94,1.62,.15],
 [.19,.87,-.19,.09,-.64,.07,0,.24,2.3,2.12,.25],
 [.22,.93,-.1,-.06,-.28,.36,0,.81,1.87,2.67,.21],
 [.18,.87,.07,.2,.27,.19,0,1.1,.95,1.36,1.19],
 [.04,.76,.21,.27,.48,0,0,1.69,.15,.54,2.17],
 [-.12,.85,.12,.07,.25,0,.08,2.08,.41,.81,1.71],
 [-.23,.93,.09,-.08,.06,0,.32,2.61,.23,1.35,.49],
 [-.21,.88,.16,.14,-.43,0,.19,1.3,1.21,1.83,.22],
 [-.06,.71,.26,.32,-.56,0,0,.45,1.94,.67,1.46],
 [.12,.8,-.19,.14,-.25,0,0,1.04,1.15,1.47,.45],
 [.18,.87,-.26,.04,.34,.12,0,1.8,.21,2.19,.25],
 [.08,.84,-.18,.12,.12,.06,0,1.16,.68,1.1,.95]];
 function sample(t){
  t=(t+192)%96/6;let i=Math.floor(t),u=t-i;
  return keys[i].map((b,k)=>{let a=keys[(i+15)%16][k],c=keys[(i+1)%16][k],d=keys[(i+2)%16][k];
   return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))})
 }
 const [x,y,l,b,r]=sample(frame),root=[x,y,0],up=unit([l,1,b]),side=unit([cos(r),-l*cos(r)+b*sin(r),-sin(r)]),chest=add(root,up,.47);
 const neck=add(chest,up,.085),head=add(neck,unit([l*.45,1,b*.5]),.12);
 const limbs=[-1,1].map((s,j)=>{
  let data=sample(frame),lift=Math.max(0,data[5+j]),ankle=[s*(.285-lift*.55),.085+lift,lift*.95],hip=add(root,[s*.099,0,s*.025*sin(r)]);
  let D=add(ankle,hip,-1),dir=unit(D),pole=[s*.54,0,1],bend=unit(add(pole,dir,-dot(pole,dir)));
  let knee=add(add(hip,D,.5),bend,sqrt(Math.max(0,.456**2-dot(D,D)/4)));
  let shoulder=add(chest,side,s*.194),a=sample(frame-1)[7+j*2],fold=sample(frame-3)[8+j*2];
  const reach=ang=>unit([s*sin(ang)*cos(r)+.26*sin(r),-cos(ang),.35-s*sin(ang)*sin(r)]);
  let elbow=add(shoulder,reach(a),.305);
  let lower=unit(add(reach(a+fold),[-s*.95,.18,.56],Math.min(1,fold/1.8)));
  let wrist=add(elbow,lower,.267),hand=add(wrist,lower,.116);
  return {hip,knee,ankle,toe:add(ankle,[s*.091,-.039,.185]),shoulder,elbow,wrist,hand}
 });
 return {root,chest,neck,head,limbs,r}
}
function drawRig(){
 const box=canvasSize($('#rig'));if(!box)return;
 const {ctx:c,w,h}=box,f=+$('#motion').value,{cos,sin,hypot}=Math;
 $('#time').textContent=(f/24).toFixed(2)+' / 4.00 s';
 let {root,chest,neck,head,limbs,r}=dance(f),A=cos(view),B=sin(view),lime='#edff26',ink='#191b20';
 const S=Math.min(w*.435,h*.354),cx=w*.5,cy=h*.51+S*1.07;
 const proj=([x,y,z])=>{let d=z*A-x*B;return [cx+(x*A+z*B)*S,cy-S*(y-.145*d),d+.145*y]};
 const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
 function line(a,b,color,width=1){c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 function dot(p,r,col,ry=r){c.fillStyle=col;c.beginPath();c.ellipse(p[0],p[1],r,ry,0,0,2*pi);c.fill()}
 c.save();
 for(let i=-10;i<=10;i++){
  let q=i*.25;
  line(proj([q,0,-3]),proj([q,0,3]),'#ffffff19');
  line(proj([-3,0,q]),proj([3,0,q]),'#ffffff19');
 }
 for(let radius of [.53,.71]){
  c.beginPath();c.ellipse(cx,cy,S*radius,S*radius*.145,0,0,pi*2);c.strokeStyle='#eaff2566';c.stroke();
 }
 dot([cx,cy],S*.48,'#0006',S*.048);
 for(let leg of limbs)dot(proj([leg.ankle[0],0,leg.ankle[2]]),S*.13,'#0009',S*.022);
 if(trail){
  let last=limbs;
  for(let i=1;i<=11;i++){
   let past=dance(f-i).limbs;
   past.forEach((p,j)=>{c.globalAlpha=(12-i)/14;line(proj(last[j].wrist),proj(p.wrist),j?lime:'#ff7748',S*.019*(12-i)/11);});
   last=past;
  }c.globalAlpha=1;
 }
 const paint=[];
 const shell=['#5e6974','#d3dbe2','#fff','#b4bfc9','#718093'],dark=['#111418','#48505b','#59636f','#2e343d','#0e1114'],acid=['#879320','#edff26','#ffffae','#e5f822','#adb92e'];
 function piece(a,b,profile,palette=shell,depth=0){
  let P=proj(a),Q=proj(b),dx=Q[0]-P[0],dy=Q[1]-P[1],L=hypot(dx,dy);
  paint.push([(P[2]+Q[2])*.5+depth,()=>{
   c.save();c.translate(P[0],P[1]);c.rotate(Math.atan2(dy,dx));let R=S*Math.max(...profile.map(p=>p[1]));
   let g=c.createLinearGradient(0,-R,0,R);
   palette.forEach((col,i)=>g.addColorStop(i/4,col));c.fillStyle=g;
   c.beginPath();for(let s of [-1,1])for(let [u,v] of s<0?profile:profile.slice().reverse())c.lineTo(u*L,s*v*S);
   c.closePath();c.strokeStyle='#10141b';c.lineWidth=1.4;c.stroke();c.fill();c.restore()
  }])
 }
 function marker(p,size,col){
  let P=proj(p);paint.push([P[2]+size*.55,()=>{dot(P,size*S,ink);dot(P,size*S*.78,'#58616a');dot(P,size*S*.64,'#17191e');dot(P,S*size*.36,col)}])
 }
 function bone(a,b,R,T,palette=shell){
  piece(a,b,[[0,R*.4],[.12,R*.84],[.32,R],[.79,T],[.95,T*.86],[1,T*.4]],palette)
 }
 bone(root,chest,.084,.097,dark);bone(chest,head,.058,.044,dark);
 piece(root,chest,[[-.15,.095],[.03,.145],[.18,.122],[.25,.091]],shell,.024);
 piece(root,chest,[[.28,.082],[.45,.096],[.49,.093]],dark,.03);
 piece(root,chest,[[.48,.089],[.65,.142],[.91,.174],[1.03,.128],[1.06,.063]],shell,.035);
 piece(root,chest,[[.76,.028],[.98,.026]],dark,.17);
 piece(root,chest,[[.79,.011],[.93,.011]],acid,.18);
 let H=proj(head);
 paint.push([H[2]+.05,()=>{
   c.save();c.translate(H[0],H[1]);c.scale(S,S);c.rotate(-.13*sin(r));
   let g=c.createLinearGradient(-.09,0,.09,.03);shell.forEach((v,i)=>g.addColorStop(i/4,v));
   dot([0,0],.091,g,.119);dot([.026*sin(view+r),.001],.076,ink,.052);
   line([.026*sin(view+r)-.055,-.006],[.026*sin(view+r)+.055,-.006],lime,.011);c.restore()
 }]);
 limbs.forEach(({hip,knee,ankle,toe,shoulder,elbow,wrist,hand},i)=>{
  let color=i?lime:'#ff7846';
  bone(chest,shoulder,.075,.065,dark);bone(hip,knee,.088,.059);bone(knee,ankle,.069,.037);
  bone(ankle,toe,.062,.05,dark);bone(shoulder,elbow,.061,.041);bone(elbow,wrist,.053,.032);
  bone(wrist,hand,.041,.031,dark);
  for(const [a,b,R] of [[shoulder,elbow,.061],[knee,ankle,.066],[elbow,wrist,.05]])
   piece(a,b,[[.26,R],[.36,R]],i?acid:dark,.065);
  for(let [p,R] of [[shoulder,.059],[elbow,.042],[knee,.053],[ankle,.037],[wrist,.033]])marker(p,R,color)
 });
 paint.sort((a,b)=>a[0]-b[0]).forEach(row=>row[1]());
 const pad=Math.max(12,w*.046);
 c.font='bold '+Math.max(10,Math.min(14,w*.037))+'px monospace';c.fillStyle=lime;
 c.fillText('REN   /   02',pad,pad+8);c.fillStyle='#fff';c.textAlign='right';c.fillText('F '+String(f).padStart(3,'0'),w-pad,pad+8);
 for(let i=0;i<=48;i++){let x=pad+(w-pad*2)*i/48;line([x,h-pad*.7],[x,h-pad*.7-(i%6?4:10)],2*i<=f?lime:'#ffffff50')}
 c.restore()
}
function stopRig(){
  playing=false;cancelAnimationFrame(rigFrame);$('#play').textContent=local('播放動作','Play motion','再生');
}
if(gallery){
  dragControl('#compare','--split');dragControl('#light','--light');
  all('[data-color]').forEach(b=>{
    b.style.setProperty('--tint',b.dataset.color);
    b.onclick=()=>{all('[data-color]').forEach(item=>item.setAttribute('aria-pressed',String(item===b)));$('#mio .stage').style.setProperty('--color',b.dataset.color)};
  });
  const motion=$('#motion');
  const tools=document.createElement('div');
  tools.className='rigControls';
  const control=(label,action)=>{
    const btn=document.createElement('button');btn.type='button';btn.textContent=label;
    btn.onclick=()=>{stopRig();action(btn);drawRig()};
    tools.append(btn);return btn
  };
  motion.value=36;
  control('−1',()=>motion.value=Math.max(0,+motion.value-1)).title=local('上一格','Previous frame','前のコマ');
  control('+1',()=>motion.value=Math.min(96,+motion.value+1)).title=local('下一格','Next frame','次のコマ');
  const speed=control('1×',btn=>{rate=rate===1?.5:rate===.5?.25:1;btn.textContent=rate+'×'});
  speed.title=local('播放速度','Playback speed','再生速度');
  control(local('側視','Side','側面'),btn=>{view=view<0?1.3:-.32;btn.textContent=view<0?local('側視','Side','側面'):local('正視','Front','正面')});
  control(local('軌跡','Trail','軌跡'),btn=>{trail=!trail;btn.setAttribute('aria-pressed',String(trail))}).setAttribute('aria-pressed','true');
  $('#ren .ends').after(tools);
  $('#ren .ends').innerHTML='<span>00</span><span>24</span><span>48</span><span>72</span><span>96</span>';
  $('#ren .tool small').textContent=local('程式模擬舞步，24 格／秒。切換視角或速度會暫停，方便比對姿勢。','Simulated motion at 24 fps. Changing the view or speed pauses playback for comparison.','24fps の動作シミュレーション。視点や速度を変えると一時停止します。');
  motion.oninput=()=>{stopRig();drawRig()};
  $('#play').onclick=()=>{
    if(playing){stopRig();return}
    playing=true;$('#play').textContent=local('暫停動作','Pause','一時停止');
    let base=performance.now()-Number(motion.value)/(24*rate)*1000;
    const tick=now=>{if(!playing)return;const next=Math.floor((now-base)*.024*rate)%96;if(+motion.value!==next){motion.value=next;drawRig()}rigFrame=requestAnimationFrame(tick)};
    rigFrame=requestAnimationFrame(tick);
  };
  const sync=()=>{const pos=ids.indexOf(location.hash.slice(1));if(pos>=0)selectCase(pos,false)};
  sync();window.addEventListener('hashchange',sync);
  window.addEventListener('resize',()=>{if(current===1)drawRig()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRig()});
  // 從其他頁開啟特定角色時，仍保留上方切換列。
  if(ids.includes(location.hash.slice(1)))window.addEventListener('load',()=>requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'instant'})));
}
// 服務頁：產生摺紙環的三維座標，旋轉後以遠近順序繪製每一面。
const mesh=$('#mesh');
if(mesh){
  let rx=.56,ry=.38,run=!reduced,grab=null,frame=0,last=0;
  function draw(){
    const view=canvasSize(mesh);if(!view)return;
    const {ctx:c,w,h}=view;const scale=Math.min(w,h)*.25;
    const project=([x,y,z])=>{
      const a=x*Math.cos(ry)-z*Math.sin(ry),b=x*Math.sin(ry)+z*Math.cos(ry);
      const d=y*Math.sin(rx)+b*Math.cos(rx),k=scale*4.8/(4.8-d);
      return [w/2+a*k,h/2+(y*Math.cos(rx)-b*Math.sin(rx))*k,d];
    };
    const point=(u,v)=>{
      const a=u*pi/20,t=v*pi/3+a*1.5;
      const r=1+(.38+(u%2)*.13)*Math.cos(t);
      return project([r*Math.cos(a),r*Math.sin(a),.46*Math.sin(t)+.23*Math.sin(a*3)]);
    };
    const faces=[];
    for(let i=0;i<40;i++)for(let j=0;j<6;j++){
      const poly=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)];
      for(const f of [[poly[0],poly[1],poly[2]],[poly[2],poly[3],poly[0]]]){
        const z=(f[0][2]+f[1][2]+f[2][2])/3;
        faces.push({f,z,i,j});
      }
    }
    for(const {f,z,i,j} of faces.sort((a,b)=>a.z-b.z)){
      const k=Math.max(15,Math.min(92,41+z*22+(i%2)*16+j*2));
      c.beginPath();for(const p of f)c.lineTo(p[0],p[1]);c.closePath();
      c.fillStyle=j===2?'hsl(65 100% '+(k*.7+10)+'%)':'hsl(228 7% '+k+'%)';
      c.fill();c.strokeStyle='#121212';c.lineWidth=.65;c.stroke();
    }
  }
  function loop(t){
    if(!run)return;
    if(!grab&&t-last>=25){ry+=Math.min(60,t-last)*.00038;last=t;draw()}
    frame=requestAnimationFrame(loop);
  }
  function refresh(){
    cancelAnimationFrame(frame);draw();$('#spin').textContent=run?local('暫停旋轉','Pause rotation','回転を止める'):local('開始旋轉','Rotate','回転を開始');
    if(run)frame=requestAnimationFrame(loop);
  }
  mesh.onpointerdown=e=>{mesh.setPointerCapture(e.pointerId);grab=[e.clientX,e.clientY,rx,ry]};
  mesh.onpointermove=e=>{if(grab){rx=grab[2]+(e.clientY-grab[1])*.012;ry=grab[3]+(e.clientX-grab[0])*.012;draw()}};
  mesh.onlostpointercapture=()=>{grab=null};
  $('#spin').onclick=()=>{run=!run;refresh()};window.addEventListener('resize',draw);refresh();
  all('.rows details').forEach(item=>item.addEventListener('toggle',()=>{
    if(item.open)all('.rows details').forEach(other=>{if(other!==item)other.open=false});
  }));
}
// 聯絡頁只在本機生成摘要，沒有表單傳送或資料庫。
const brief=$('#brief');
if(brief){
  const summary=$('#summary'),notice=$('#notice');
  function update(){
    const selected=all('input:checked',brief).map(el=>el.value);
    summary.textContent=local('使用情境｜','Intended use: ','使用目的｜')+$('#use').value+local('\n製作需求｜','\nServices: ','\n制作内容｜')+(selected.join(local('、',', ','、'))||local('待討論','To be discussed','相談予定'))+local('\n角色概念與已有素材\n','\nConcept and existing assets\n','\n設定とお手元の資料\n')+($('#idea').value.trim()||local('待補充','Not provided','未記入'));
    notice.textContent='';
  }
  brief.oninput=update;brief.onchange=update;brief.onreset=()=>requestAnimationFrame(update);
  brief.onsubmit=e=>e.preventDefault();update();
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(summary.textContent);notice.textContent=local('摘要已複製。','Brief copied.','コピーしました。')}
    catch{
      const selection=getSelection();const r=document.createRange();r.selectNodeContents(summary);selection.removeAllRanges();selection.addRange(r);
      let ok=false;try{ok=document.execCommand('copy')}catch{}
      notice.textContent=ok?local('摘要已複製。','Brief copied.','コピーしました。'):local('已選取摘要，請使用裝置的複製功能。','Text selected. Use your device’s copy command.','選択した内容を端末のコピー機能でコピーしてください。');
    }
  };
  $('#download').onclick=()=>{
    const url=URL.createObjectURL(new Blob([local('\uFEFFLUMIFOLD 光摺｜委託摘要\n\n','\uFEFFLUMIFOLD | Project brief\n\n','\uFEFFLUMIFOLD 光摺｜ご依頼内容\n\n'),summary.textContent],{type:'text/plain;charset=UTF-8'}));
    const a=document.createElement('a');a.href=url;a.download='LUMIFOLD-Brief.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
    notice.textContent=local('已產生文字檔。','Text file created.','テキストファイルを作成しました。');
  };
}

// 切換靜態語系網址，保留角色、消息或影片定位。委託草稿僅在目前分頁暫存。
const langSelect=$('#lang');
langSelect.onchange=()=>{
  const next=langSelect.value;
  let hash=location.hash;
  if(gallery)hash='#'+ids[current];
  if(home && scrollY<innerHeight*.55)hash='#hero-'+ids[current];
  if(brief){
    try{sessionStorage.setItem('lf-form',JSON.stringify([$('#use').selectedIndex,all('input',brief).map(c=>c.checked),$('#idea').value]))}catch{}
  }
  location.href=next+hash;
};
window.addEventListener('pageshow',()=>{langSelect.selectedIndex=all('option',langSelect).findIndex(el=>el.defaultSelected)});
if(brief){
  try{
    const data=JSON.parse(sessionStorage.getItem('lf-form'));
    if(data){
      sessionStorage.removeItem('lf-form');
      $('#use').selectedIndex=data[0];all('input',brief).forEach((el,i)=>el.checked=data[1][i]);
      $('#idea').value=data[2];brief.dispatchEvent(new Event('input'));
    }
  }catch{}
}
if(home){
  const role=ids.indexOf(location.hash.slice(6));
  if(location.hash.startsWith('#hero-')&&role>=0)selectCase(role);
  const tape=$('.ticker'),pause=$('#pause');
  function pauseTicker(flag){
    tape.classList.toggle('still',flag);
    if(!flag) tape.querySelector('.belt').scrollLeft=0;
    pause.textContent=flag?'▶':'Ⅱ';
    pause.setAttribute('aria-label',flag?pause.dataset.go:pause.dataset.stop);
    pause.title=pause.getAttribute('aria-label');
  }
  pauseTicker(reduced);
  pause.onclick=()=>pauseTicker(!tape.classList.contains('still'));
  const film=$('video'),button=$('.playFilm');
  button.hidden=false;
  async function play(){
    button.hidden=true;
    try{await film.play()}catch{film.controls=true;button.hidden=false}
  }
  $('.watch').addEventListener('click',()=>{play()});
  button.onclick=play;
  film.onplay=()=>button.hidden=true;
  film.onended=()=>button.hidden=false;
  film.onerror=()=>{button.hidden=true;film.controls=true};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)film.pause()});
}
if($('.feed')){
  const entries=all('.story');
  const setHash=hash=>{try{history.replaceState(null,'',location.pathname.split('/').pop()+hash)}catch{}};
  function filter(id){
    all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===id)));
    entries.forEach(el=>{el.hidden=id!=='0'&&el.dataset.cat!==id;if(el.hidden)el.open=false});
  }
  all('[data-filter]').forEach(b=>b.onclick=()=>{filter(b.dataset.filter);setHash('#cat-'+b.dataset.filter)});
  entries.forEach(el=>el.addEventListener('toggle',()=>{
    if(el.open){
      entries.forEach(other=>{if(other!==el)other.open=false});
      setHash('#'+el.id);
      requestAnimationFrame(()=>{if(el.getBoundingClientRect().top<$('header').offsetHeight)el.scrollIntoView({block:'start'})});
    }else if(location.hash==='#'+el.id)setHash('');
  }));
  const readHash=()=>{
    if(/^#cat-[0-3]$/.test(location.hash))filter(location.hash.slice(-1));
    const el=entries.find(entry=>'#'+entry.id===location.hash);
    if(el){filter('0');el.open=true;requestAnimationFrame(()=>el.scrollIntoView({block:'start',behavior:'instant'}))}
  };
  readHash();window.addEventListener('hashchange',readHash);
}
