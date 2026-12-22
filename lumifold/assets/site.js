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
// 動作研究：以關節角度與肢段長度組合四秒鐘的舞步。
let playing=false,rigFrame=0;
const pi=Math.PI;
function drawRig(){
  const box=canvasSize($('#rig'));if(!box)return;
  const {ctx:c,w,h}=box;
  const f=Number($('#motion').value), t=f/96*pi*2;
  $('#time').textContent=(f/24).toFixed(2)+' s / 4.00 s';
  const scale=Math.min(w*.275,h*.325);
  c.save();c.translate(w*.643,h*.52);c.scale(scale,scale);
  const curve=(t,delay)=>Math.sin(t-delay),swing=curve(t,0);
  const line=(a,b,width,color)=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=width;c.strokeStyle=color;c.stroke()};
  const dot=(p,r,col)=>{c.beginPath();c.arc(...p,r,0,2*pi);c.fillStyle=col;c.fill()};
  const joint=(p,a,len)=>[p[0]+Math.sin(a)*len,p[1]+Math.cos(a)*len];
  c.lineCap='round';c.lineJoin='round';
  for(let i=-4;i<=4;i++)line([i*.25,-1.14],[i*.25,1.1],.003,'#ffffff36');
  line([-1,.97],[1,.97],.006,'#ededed');
  const hips=[.14*swing,.17+.12*Math.cos(t)],neck=joint(hips,pi-.32*swing,.69),head=joint(neck,pi-.15*swing,.23);
  const white='#fff',yellow='#edff26',red='#ff5225';
  line(hips,neck,.043,white);line(neck,head,.03,white);dot(head,.135,white);
  for(const sign of [-1,1]){
    const shoulder=[neck[0]+.19*sign,neck[1]+.052*swing*sign];
    const elbow=joint(shoulder,sign*(1.17+.84*curve(t,sign*.38)),.37);
    const hand=joint(elbow,sign*(2.05+1.16*curve(t,sign*.38+.64)),.34);
    const hip=[hips[0]+.096*sign,hips[1]],foot=[sign*.43,.97];
    // 兩段反向運動學，讓腳底固定在地面。
    const dx=foot[0]-hip[0],dy=foot[1]-hip[1],dist=Math.hypot(dx,dy);
    const bend=Math.sqrt(Math.max(0,.525**2-(dist/2)**2));
    const knee=[hip[0]+dx/2+sign*dy/dist*bend,hip[1]+dy/2-sign*dx/dist*bend];
    for(const chain of [[neck,shoulder,elbow,hand],[hips,hip,knee,foot]]){
      for(let n=1;n<4;n++)line(chain[n-1],chain[n],.033,white);
      for(const p of chain){dot(p,.052,'#181818');dot(p,.032,sign===1?yellow:red)}
    }
  }c.restore();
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
  motion.oninput=()=>{stopRig();drawRig()};
  $('#play').onclick=()=>{
    if(playing){stopRig();return}
    playing=true;$('#play').textContent=local('暫停動作','Pause','一時停止');
    let base=performance.now()-Number(motion.value)/24*1000;
    const tick=now=>{if(!playing)return;motion.value=Math.floor((now-base)*.024)%97;drawRig();rigFrame=requestAnimationFrame(tick)};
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
