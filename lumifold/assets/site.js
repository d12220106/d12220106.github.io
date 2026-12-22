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
    if(current!==1) stopRig(); else {drawRig();if(!openedRen&&!reduced)startRig();openedRen=true}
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
// REN / WAVEFILE, hino, sm13147122, study adapted for this noncommercial course project.
let playing=false,rigFrame=0,rate=1,view=0,trail=false,openedRen=false;
const pi=Math.PI;
const atlases=[[],[]],poses=[[[0,0,276,433,165,51,[187.6,79.3],[413.8,180.1],[190.1,460.9],[310.1,462.0]],[280,0,279,443,160,41,[171.3,74.1],[411.6,163.7],[177.7,460.9],[310.1,462.0]],[563,0,290,446,145,38,[156.6,74.1],[408.5,150.2],[177.7,460.9],[310.1,462.0]],[857,0,302,444,127,40,[143.1,77.0],[403.6,137.3],[177.7,460.9],[310.1,462.0]],[1163,0,311,432,113,52,[130.2,89.0],[398.7,127.1],[177.7,460.9],[310.1,462.0]],[1478,0,318,419,98,65,[118.3,101.6],[391.4,117.2],[177.7,460.9],[310.1,462.0]],[1800,0,319,404,84,79,[107.6,114.7],[381.9,107.9],[177.7,460.9],[298.7,459.5]],[2123,0,316,416,71,67,[98.2,128.3],[370.7,99.7],[177.7,460.9],[287.3,457.0]],[2443,0,309,424,61,59,[90.4,142.3],[358.1,93.1],[177.7,460.9],[275.9,454.6]],[0,450,303,431,52,52,[84.1,156.5],[344.3,88.3],[177.7,460.9],[264.5,452.1]],[307,450,297,433,46,50,[79.4,170.5],[329.2,84.9],[177.7,460.9],[253.1,449.6]],[608,450,296,429,42,54,[76.5,184.6],[314.2,84.5],[177.7,460.9],[241.7,447.1]],[908,450,296,418,40,65,[76.1,200.3],[301.6,90.1],[177.7,460.9],[231.0,450.6]],[1208,450,293,402,41,81,[77.6,215.7],[290.4,99.0],[177.7,460.9],[220.4,454.1]],[1505,450,287,384,45,99,[81.0,230.7],[281.3,110.2],[177.7,460.9],[209.7,457.6]],[1796,450,279,374,51,109,[86.3,245.0],[274.4,123.0],[177.7,460.9],[199.0,461.1]],[2079,450,267,371,58,112,[89.1,261.8],[262.9,140.6],[177.7,460.9],[207.1,458.7]],[2350,450,252,368,68,115,[94.9,277.4],[254.7,157.7],[177.7,460.9],[215.2,456.4]],[2606,450,230,365,83,118,[103.3,291.4],[250.3,173.3],[177.7,460.9],[223.2,454.0]],[0,887,231,365,85,118,[105.4,291.0],[251.0,165.5],[177.7,460.9],[231.7,454.6]],[235,887,232,366,87,117,[107.5,290.5],[253.2,158.2],[177.7,460.9],[240.2,455.2]],[471,887,232,367,89,116,[109.6,290.1],[256.6,150.8],[177.7,460.9],[248.7,455.8]],[707,887,252,371,72,112,[97.0,271.1],[261.3,139.4],[177.7,460.9],[257.2,456.4]],[963,887,269,376,58,107,[86.9,249.6],[267.4,127.3],[177.7,460.9],[265.7,457.0]],[1236,887,282,379,48,104,[79.7,227.7],[275.0,116.3],[177.7,460.9],[274.2,457.6]],[1522,887,290,388,42,95,[75.6,205.5],[284.6,106.1],[177.7,460.9],[282.7,458.2]],[1816,887,295,403,40,80,[74.8,183.2],[296.5,96.7],[177.7,460.9],[291.2,458.8]],[2115,887,295,418,43,65,[77.5,161.3],[311.6,88.2],[177.7,460.9],[299.7,459.4]],[2414,887,294,432,49,51,[83.5,140.2],[331.5,81.7],[177.7,460.9],[308.2,460.0]],[0,1323,314,438,60,45,[92.9,120.2],[363.1,82.9],[177.7,460.9],[316.7,460.6]],[318,1323,307,430,79,53,[107.2,104.8],[372.5,90.3],[178.4,460.9],[316.7,460.6]],[629,1323,297,425,104,58,[124.9,92.6],[381.6,99.0],[179.1,460.9],[316.7,460.6]],[930,1323,284,436,132,47,[145.1,84.3],[390.2,108.6],[179.9,460.9],[316.7,460.6]],[1218,1323,276,440,154,43,[166.5,80.6],[397.8,119.0],[180.6,460.9],[316.7,460.6]],[1498,1323,279,436,159,47,[183.9,83.5],[404.3,129.4],[181.3,460.9],[316.7,460.6]],[1781,1323,283,427,163,56,[200.5,89.9],[409.8,140.0],[182.1,460.9],[316.7,460.6]],[2068,1323,293,406,161,76,[204.9,106.4],[417.2,158.1],[197.8,460.7],[316.7,460.6]],[2365,1323,293,383,166,99,[217.7,123.7],[421.7,176.2],[213.6,460.6],[316.7,460.6]],[2662,1323,295,380,167,102,[225.8,140.3],[423.4,193.8],[229.4,460.4],[316.7,460.6]],[0,1767,293,382,168,100,[231.4,159.5],[422.4,210.4],[245.1,460.3],[316.7,460.6]],[0,0,295,385,162,97,[217.7,181.6],[419.2,225.3],[260.9,460.1],[316.7,460.6]],[299,0,284,387,166,95,[217.1,203.7],[413.8,238.3],[276.7,460.0],[316.7,460.6]],[587,0,266,381,173,101,[210.2,222.6],[403.3,255.5],[286.6,460.0],[323.3,460.6]],[857,0,242,376,185,106,[213.9,258.0],[392.0,268.5],[296.5,460.0],[329.9,460.6]],[1103,0,227,370,190,112,[203.2,275.7],[381.1,277.4],[296.5,460.0],[336.5,460.6]],[1334,0,230,364,178,118,[197.2,293.3],[371.8,282.4],[296.5,460.0],[343.1,460.6]],[1568,0,227,357,171,125,[199.1,308.0],[366.9,281.1],[294.8,455.7],[343.1,460.6]],[1799,0,197,351,183,131,[210.2,316.7],[358.9,279.1],[293.2,451.5],[343.1,460.6]],[2000,0,178,357,181,125,[206.9,305.8],[340.8,269.7],[280.4,449.3],[343.1,460.6]],[2182,0,175,363,184,119,[208.0,294.1],[319.5,260.1],[267.7,447.1],[343.1,460.6]],[2361,0,167,369,192,113,[213.0,282.8],[296.4,251.0],[255.0,444.9],[343.1,460.6]],[2532,0,160,374,199,108,[221.1,272.2],[273.0,242.9],[242.2,442.7],[343.1,460.6]],[2696,0,170,377,189,105,[221.8,265.2],[250.7,236.0],[229.5,440.5],[343.1,460.6]],[0,391,180,380,179,102,[224.2,259.1],[230.9,230.7],[216.7,438.3],[343.1,460.6]],[184,391,193,370,166,112,[225.9,262.4],[221.1,243.6],[197.6,440.0],[343.1,460.6]],[381,391,204,361,155,121,[228.9,265.2],[210.5,256.1],[178.5,441.6],[343.1,460.6]],[589,391,216,355,143,127,[233.4,265.3],[199.2,265.7],[159.4,451.0],[343.1,460.6]],[809,391,234,350,125,132,[239.1,263.5],[187.2,272.8],[140.3,460.3],[343.1,460.6]],[1047,391,234,348,125,134,[206.7,264.5],[184.7,277.2],[140.3,460.3],[343.1,460.6]],[1285,391,234,347,125,135,[173.9,266.6],[182.1,276.4],[140.3,460.3],[343.1,460.6]],[1523,391,234,359,125,123,[156.4,252.9],[198.1,256.4],[140.3,460.3],[343.1,460.6]],[1761,391,245,372,114,110,[140.0,237.4],[217.5,236.0],[140.3,460.3],[343.1,460.6]],[2010,391,239,382,96,100,[124.8,224.0],[239.1,219.2],[140.3,460.3],[318.6,460.5]],[2253,391,230,390,80,92,[111.1,212.7],[261.4,206.7],[140.3,460.3],[294.0,460.4]],[2487,391,248,396,65,86,[99.0,199.3],[280.7,203.0],[140.3,460.3],[269.4,460.3]],[0,791,275,400,55,82,[89.7,187.0],[300.5,199.7],[140.3,460.3],[244.9,460.2]],[279,791,298,402,49,80,[83.6,176.0],[318.1,196.2],[140.3,460.3],[220.3,460.1]],[581,791,315,403,48,79,[81.2,166.3],[330.9,192.3],[140.3,460.3],[195.7,460.0]],[900,791,315,395,54,87,[84.1,169.6],[333.8,216.8],[139.3,460.3],[181.7,459.7]],[1219,791,303,387,67,95,[91.7,175.4],[332.8,240.9],[138.4,460.3],[167.7,459.4]],[1526,791,290,379,76,103,[98.7,190.2],[327.4,261.8],[137.4,460.3],[153.6,459.1]],[1820,791,267,373,88,109,[108.8,203.9],[317.4,278.6],[136.4,460.3],[139.6,458.8]],[2091,791,237,368,102,114,[121.6,216.2],[303.0,290.9],[135.5,460.3],[139.6,458.8]],[2332,791,200,364,118,118,[136.6,227.0],[285.0,298.8],[134.5,460.3],[139.6,458.8]],[2536,791,173,361,118,121,[151.4,255.2],[264.1,302.4],[133.5,460.3],[139.6,458.8]],[2713,791,149,359,117,123,[169.4,280.8],[241.7,302.3],[132.6,460.3],[139.6,458.8]],[0,1198,150,362,117,120,[189.4,278.9],[235.8,294.0],[132.6,460.3],[150.3,446.8]],[154,1198,150,365,117,117,[208.7,276.1],[227.4,285.9],[132.6,460.3],[160.9,434.7]],[308,1198,151,369,117,113,[226.8,272.3],[217.0,278.0],[132.6,460.3],[184.7,429.3]],[463,1198,163,373,117,109,[243.5,267.8],[205.3,270.6],[132.6,460.3],[208.6,423.9]],[0,0,177,377,117,105,[258.5,262.5],[193.0,263.9],[132.6,460.3],[224.9,429.8]],[181,0,192,380,117,102,[271.6,256.5],[180.7,258.0],[132.6,460.3],[241.3,435.8]],[377,0,208,377,117,105,[287.3,256.7],[183.3,266.5],[132.6,460.3],[257.7,441.8]],[589,0,223,374,117,108,[302.1,256.4],[186.7,274.6],[132.6,460.3],[274.1,447.7]],[816,0,223,370,117,112,[303.4,257.5],[202.6,282.2],[132.6,460.3],[290.4,453.7]],[1043,0,221,366,117,116,[302.8,258.7],[218.9,289.5],[132.6,460.3],[306.8,459.7]],[1268,0,216,362,117,120,[300.7,260.1],[235.4,296.6],[132.6,460.3],[306.8,459.7]],[1488,0,220,357,117,125,[296.9,261.9],[251.9,303.3],[132.6,460.3],[306.8,459.7]],[1712,0,219,368,117,114,[285.3,247.3],[276.1,286.2],[132.6,460.3],[310.0,459.7]],[1935,0,215,381,117,101,[272.1,230.9],[304.2,266.0],[132.6,460.3],[313.1,459.7]],[2154,0,217,391,142,91,[257.7,216.4],[334.1,246.5],[157.3,460.3],[316.3,459.7]],[2375,0,228,398,166,84,[242.6,204.2],[363.3,228.1],[182.1,460.3],[319.5,459.7]],[2607,0,232,403,191,79,[227.6,194.2],[389.3,210.5],[206.8,460.3],[322.6,459.7]],[0,407,252,407,192,75,[213.3,186.1],[409.7,193.9],[231.6,460.3],[325.8,459.7]],[256,407,277,411,178,71,[200.4,179.6],[423.0,178.0],[256.3,460.3],[329.0,459.7]],[537,407,291,413,165,69,[189.8,174.7],[428.5,163.3],[281.1,460.3],[332.1,459.7]],[832,407,298,396,155,85,[186.8,210.7],[426.4,183.5],[302.7,459.8],[342.4,459.7]],[1134,407,288,381,153,100,[188.9,244.0],[417.7,202.9],[324.3,459.3],[352.7,459.7]],[1426,407,263,371,159,110,[196.4,269.7],[403.3,217.6],[346.0,458.7],[362.9,459.7]],[1693,407,224,364,173,117,[209.4,287.6],[384.5,227.8],[346.0,458.7],[362.9,459.7]],[1921,407,192,361,195,120,[227.2,297.8],[362.8,233.8],[346.0,458.7],[362.9,459.7]],[2117,407,177,365,202,116,[231.5,287.0],[332.0,231.6],[337.3,450.1],[362.9,459.7]],[2298,407,161,370,218,111,[243.6,273.5],[303.8,230.3],[328.6,441.4],[362.9,459.7]],[2463,407,157,374,222,107,[246.1,268.0],[289.7,228.1],[304.5,433.0],[362.9,459.7]],[2624,407,155,378,224,103,[249.1,262.8],[275.5,226.3],[280.4,424.6],[362.9,459.7]],[2783,407,161,381,218,100,[252.9,257.9],[261.3,224.9],[266.2,429.5],[362.9,459.7]],[0,824,167,383,212,98,[257.4,253.4],[247.3,223.8],[252.0,434.3],[362.9,459.7]],[171,824,173,385,206,96,[262.8,249.1],[233.5,223.1],[237.8,439.2],[362.9,459.7]],[348,824,187,386,192,95,[269.0,245.2],[219.9,222.5],[223.7,444.1],[362.9,459.7]],[539,824,192,377,187,104,[247.4,255.1],[225.4,232.6],[202.9,451.4],[362.9,459.7]],[735,824,213,370,166,111,[227.2,264.9],[231.9,241.8],[182.1,458.7],[362.9,459.7]],[952,824,209,364,169,117,[210.4,268.8],[243.9,248.5],[185.1,458.8],[361.4,459.7]],[1165,824,203,362,171,120,[199.9,265.2],[262.8,254.4],[192.6,458.9],[357.4,459.9]],[1372,824,201,361,167,121,[195.9,257.2],[283.9,261.5],[202.5,459.1],[351.5,460.2]],[1577,824,186,362,174,120,[199.1,238.7],[309.9,262.0],[211.0,459.4],[344.3,460.5]],[1767,824,194,371,188,111,[203.5,202.4],[345.7,248.9],[217.0,459.7],[336.5,460.8]],[1965,824,226,378,181,105,[210.8,167.4],[374.7,237.2],[219.3,460.0],[328.7,461.2]],[2195,824,248,380,177,103,[215.3,136.2],[395.0,225.6],[217.4,460.3],[321.5,461.0]],[2447,824,262,390,173,93,[213.1,109.9],[407.2,212.2],[211.4,460.5],[315.6,461.2]],[2713,824,271,416,169,68,[203.0,90.4],[412.9,196.7],[201.9,460.7],[311.6,461.7]]],[[0,0,128,434,223,50,[309.8,79.8],[287.9,173.9],[244.2,463.4],[305.0,458.6]],[132,0,130,443,221,42,[299.0,75.4],[288.6,157.5],[241.5,464.0],[305.0,458.6]],[266,0,130,445,221,40,[286.4,76.4],[289.5,144.1],[241.5,464.0],[305.0,458.6]],[400,0,131,442,220,43,[272.3,80.2],[290.4,131.3],[241.5,464.0],[305.0,458.6]],[535,0,131,429,220,56,[266.8,92.8],[297.4,121.1],[241.5,464.0],[305.0,458.6]],[670,0,132,415,219,70,[261.0,105.9],[302.6,111.3],[241.5,464.0],[305.0,458.6]],[806,0,127,412,218,73,[254.9,119.6],[306.6,102.1],[241.5,464.0],[299.5,456.7]],[937,0,123,424,217,61,[248.5,133.7],[310.4,94.2],[241.5,464.0],[294.1,454.8]],[1064,0,124,432,217,53,[242.0,148.2],[313.8,87.9],[241.5,464.0],[288.6,452.8]],[1192,0,128,437,212,48,[235.5,162.9],[316.5,83.4],[241.5,464.0],[283.1,450.9]],[1324,0,137,439,202,46,[229.0,177.2],[318.2,80.5],[241.5,464.0],[277.6,449.0]],[1465,0,144,435,193,50,[222.8,191.6],[321.2,80.4],[241.5,464.0],[272.2,447.1]],[1613,0,136,423,196,62,[227.7,207.1],[321.4,86.5],[241.5,464.0],[266.9,451.1]],[1753,0,132,407,200,78,[232.9,222.3],[320.8,95.7],[241.5,464.0],[261.6,455.1]],[1889,0,125,388,205,97,[238.1,237.0],[319.0,107.3],[241.5,464.0],[256.4,459.1]],[2018,0,118,378,209,107,[243.0,251.0],[315.8,120.5],[241.5,464.0],[251.1,463.1]],[2140,0,130,372,195,113,[230.0,268.1],[314.7,138.4],[241.5,464.0],[250.5,460.5]],[2274,0,141,369,183,116,[218.2,283.9],[311.1,155.9],[241.5,464.0],[249.8,457.9]],[2419,0,156,365,173,120,[208.2,298.0],[306.4,171.9],[241.5,464.0],[249.1,455.3]],[2579,0,153,366,175,119,[209.5,297.5],[311.1,163.8],[241.5,464.0],[251.7,455.5]],[2736,0,152,367,176,118,[210.7,296.9],[315.2,156.3],[241.5,464.0],[254.3,455.8]],[0,449,153,367,177,118,[211.9,296.3],[319.3,148.7],[241.5,464.0],[256.9,456.0]],[157,449,160,372,174,113,[209.7,277.9],[323.3,137.1],[241.5,464.0],[259.5,456.3]],[321,449,165,377,173,108,[208.8,256.7],[327.2,124.6],[241.5,464.0],[262.1,456.5]],[490,449,168,382,174,103,[209.4,235.0],[331.0,113.2],[241.5,464.0],[264.7,456.7]],[662,449,171,393,176,92,[211.2,212.9],[334.4,102.6],[241.5,464.0],[267.3,457.0]],[837,449,172,409,180,76,[214.3,190.5],[337.0,92.7],[241.5,464.0],[269.9,457.2]],[1013,449,170,424,185,61,[218.6,168.4],[338.4,83.6],[241.5,464.0],[272.5,457.4]],[1187,449,164,439,191,46,[223.9,146.9],[337.3,76.5],[241.5,464.0],[275.1,457.7]],[1355,449,142,445,199,40,[230.1,126.4],[327.0,77.1],[241.5,464.0],[277.7,457.9]],[1501,449,133,438,207,47,[234.5,110.4],[329.7,84.1],[241.7,463.9],[277.7,457.9]],[1638,449,132,427,212,58,[241.0,97.4],[333.3,92.3],[241.9,463.9],[277.7,457.9]],[1774,449,135,434,213,51,[249.0,88.2],[337.9,101.5],[242.1,463.9],[277.7,457.9]],[1913,449,140,440,214,45,[258.2,83.4],[343.4,111.5],[242.4,463.8],[277.7,457.9]],[2057,449,144,437,216,48,[262.5,85.6],[349.2,121.4],[242.6,463.8],[277.7,457.9]],[2205,449,151,427,217,57,[266.8,91.3],[355.0,131.7],[242.8,463.8],[277.7,457.9]],[2360,449,157,408,217,76,[288.3,107.1],[357.1,149.5],[244.3,463.0],[277.7,457.9]],[2521,449,159,386,218,97,[304.0,123.4],[356.5,167.5],[245.8,462.3],[277.7,457.9]],[2684,449,157,381,219,101,[313.6,139.4],[353.3,185.2],[247.3,461.6],[277.7,457.9]],[0,898,152,383,219,99,[315.3,158.4],[347.9,201.9],[248.8,460.9],[277.7,457.9]],[0,0,142,385,220,96,[303.8,181.3],[340.4,217.2],[250.3,460.1],[277.7,457.9]],[146,0,131,387,220,93,[288.3,204.0],[331.3,230.6],[251.9,459.4],[277.7,457.9]],[281,0,135,381,223,99,[309.0,222.3],[334.4,248.1],[254.9,459.0],[279.7,457.6]],[420,0,137,374,226,105,[317.4,257.3],[337.2,261.4],[257.9,458.6],[281.7,457.3]],[561,0,138,368,229,111,[305.2,275.8],[339.9,270.5],[257.9,458.6],[283.8,457.1]],[703,0,139,362,232,117,[286.4,294.3],[342.4,275.8],[257.9,458.6],[285.8,456.8]],[846,0,151,355,233,123,[263.8,309.6],[349.3,274.4],[261.1,454.3],[285.8,456.8]],[1001,0,173,348,218,130,[241.4,318.7],[353.5,272.5],[264.2,450.0],[285.8,456.8]],[1178,0,203,354,196,124,[222.6,308.5],[360.7,263.5],[260.3,448.4],[285.8,456.8]],[1385,0,222,360,178,118,[206.5,297.3],[363.4,254.5],[256.4,446.7],[285.8,456.8]],[1611,0,230,365,163,113,[193.8,286.2],[361.1,246.3],[252.5,445.1],[285.8,456.8]],[1845,0,226,370,153,108,[185.1,275.7],[354.1,239.1],[248.6,443.4],[285.8,456.8]],[2075,0,214,373,145,105,[177.9,268.9],[343.1,233.3],[244.7,441.8],[285.8,456.8]],[2293,0,214,376,138,102,[171.7,262.9],[329.3,229.1],[240.8,440.1],[285.8,456.8]],[2511,0,220,366,132,112,[166.8,266.3],[330.4,242.3],[235.0,442.6],[285.8,456.8]],[2735,0,224,357,128,121,[163.2,269.1],[331.1,255.2],[229.2,445.0],[285.8,456.8]],[0,391,225,351,126,127,[161.2,269.1],[331.1,265.1],[223.3,455.2],[285.8,456.8]],[229,391,225,354,126,132,[161.0,267.1],[330.5,272.6],[217.5,465.4],[285.8,456.8]],[458,391,238,352,113,134,[150.1,269.6],[335.0,276.9],[217.5,465.4],[285.8,456.8]],[700,391,249,350,109,136,[146.4,272.9],[339.8,276.0],[217.5,465.4],[285.8,456.8]],[953,391,274,362,108,124,[146.0,259.8],[355.4,255.0],[217.5,465.4],[285.8,456.8]],[1231,391,289,375,110,111,[147.7,244.8],[367.8,233.6],[217.5,465.4],[285.8,456.8]],[1524,391,294,385,115,101,[151.3,231.8],[376.0,215.9],[217.5,465.4],[276.0,457.8]],[1822,391,291,393,120,93,[156.6,220.8],[379.2,202.5],[217.5,465.4],[266.2,458.8]],[2117,391,278,398,131,88,[164.4,207.4],[379.0,198.1],[217.5,465.4],[256.4,459.8]],[2399,391,257,402,146,84,[174.9,195.1],[372.9,194.4],[217.5,465.4],[246.7,460.9]],[2660,391,224,404,165,82,[187.8,183.9],[359.7,190.7],[217.5,465.4],[236.9,461.9]],[0,799,180,405,186,81,[202.4,173.8],[339.4,187.1],[217.5,465.4],[227.1,462.9]],[184,799,158,397,197,89,[225.5,176.3],[328.7,211.8],[217.2,465.4],[216.5,463.4]],[346,799,152,389,186,97,[248.5,181.1],[313.9,236.5],[216.9,465.5],[206.0,463.9]],[502,799,141,381,175,105,[267.7,195.0],[295.7,258.2],[216.6,465.5],[195.4,464.4]],[647,799,147,375,165,111,[286.1,207.7],[275.5,275.9],[216.3,465.5],[184.8,464.9]],[798,799,168,371,165,115,[302.9,219.1],[254.7,289.4],[216.0,465.6],[184.8,464.9]],[970,799,187,367,165,119,[317.6,228.9],[235.1,298.5],[215.7,465.6],[184.8,464.9]],[1161,799,203,364,165,122,[331.3,256.2],[218.0,303.4],[215.4,465.7],[184.8,464.9]],[1368,799,206,362,165,124,[335.1,281.1],[204.9,304.5],[215.1,465.7],[184.8,464.9]],[1578,799,210,366,167,120,[340.4,278.3],[191.1,296.8],[215.1,465.7],[189.6,452.4]],[1792,799,229,370,151,116,[343.2,274.7],[179.0,289.3],[215.1,465.7],[194.4,439.9]],[2025,799,242,374,138,112,[343.9,270.4],[169.2,282.1],[215.1,465.7],[203.3,433.4]],[2271,799,248,377,129,109,[342.4,265.4],[162.2,275.4],[215.1,465.7],[212.2,426.9]],[0,0,249,381,124,105,[339.2,259.7],[158.3,269.2],[215.1,465.7],[219.3,432.1]],[253,0,242,384,123,102,[334.4,253.4],[157.8,263.7],[215.1,465.7],[226.4,437.3]],[499,0,241,381,127,105,[337.6,253.0],[161.3,272.0],[215.1,465.7],[233.5,442.5]],[744,0,239,378,131,108,[339.4,252.2],[164.6,279.9],[215.1,465.7],[240.6,447.6]],[987,0,249,374,132,112,[348.1,252.9],[165.8,286.9],[215.1,465.7],[247.7,452.8]],[1240,0,255,370,135,116,[356.0,253.9],[168.4,293.6],[215.1,465.7],[254.8,458.0]],[1499,0,259,366,140,120,[362.8,255.1],[172.6,300.0],[215.1,465.7],[254.8,458.0]],[1762,0,258,362,147,124,[368.3,256.8],[178.2,306.0],[215.1,465.7],[254.8,458.0]],[2024,0,264,374,145,112,[372.2,242.5],[176.5,288.2],[215.1,465.7],[255.8,457.9]],[2292,0,258,386,152,100,[372.8,226.5],[181.2,266.9],[215.1,465.7],[256.7,457.8]],[2554,0,239,395,168,90,[370.1,212.6],[192.9,246.0],[222.7,464.6],[257.7,457.6]],[0,399,206,402,193,82,[363.9,201.1],[211.2,226.0],[230.3,463.6],[258.7,457.5]],[210,399,174,406,212,77,[354.0,192.0],[235.0,206.9],[237.8,462.5],[259.6,457.4]],[388,399,159,408,210,74,[340.8,184.7],[262.3,188.6],[245.4,461.5],[260.6,457.2]],[551,399,138,410,209,71,[324.3,179.2],[290.6,171.4],[253.0,460.4],[261.6,457.1]],[693,399,127,412,207,68,[305.2,175.2],[317.4,155.6],[260.5,459.3],[262.5,457.0]],[824,399,156,395,212,84,[292.6,211.8],[345.8,175.0],[256.0,458.3],[265.7,456.5]],[984,399,180,380,217,98,[277.2,245.5],[369.9,193.9],[251.4,457.2],[268.8,456.1]],[1168,399,198,368,221,109,[260.8,271.5],[388.3,208.4],[246.9,456.1],[271.9,455.6]],[1370,399,209,362,223,115,[245.1,289.5],[400.2,218.8],[246.9,456.1],[271.9,455.6]],[1583,399,231,359,206,118,[231.8,299.6],[405.4,225.4],[246.9,456.1],[271.9,455.6]],[1818,399,247,362,174,114,[204.0,289.5],[394.3,224.6],[241.6,447.9],[271.9,455.6]],[2069,399,245,367,150,109,[182.3,276.3],[376.8,224.8],[236.3,439.7],[271.9,455.6]],[2318,399,247,371,143,105,[176.5,270.9],[373.2,223.1],[231.6,432.2],[271.9,455.6]],[2569,399,247,374,137,102,[171.3,265.8],[368.7,221.9],[226.8,424.8],[271.9,455.6]],[0,815,246,377,132,99,[166.8,260.9],[363.3,221.2],[222.5,430.3],[271.9,455.6]],[250,815,244,379,128,97,[163.0,256.4],[357.1,220.8],[218.1,435.7],[271.9,455.6]],[498,815,241,381,124,95,[160.2,252.0],[350.1,220.7],[213.8,441.2],[271.9,455.6]],[743,815,234,382,123,94,[158.4,248.0],[342.3,220.8],[209.5,446.6],[271.9,455.6]],[981,815,249,374,121,102,[157.3,258.6],[351.5,230.4],[203.1,454.9],[271.9,455.6]],[1234,815,257,373,124,111,[159.4,269.0],[359.9,239.2],[196.7,463.1],[271.9,455.6]],[1495,815,254,368,135,116,[169.0,273.1],[365.2,245.3],[198.7,463.0],[272.9,455.7]],[1753,815,238,364,154,119,[187.7,269.3],[365.0,250.6],[203.9,462.7],[275.4,455.9]],[1995,815,210,363,178,120,[210.7,260.7],[359.2,257.2],[211.1,462.3],[279.1,456.3]],[2209,815,183,364,199,119,[238.3,241.2],[348.9,257.1],[219.2,462.1],[283.6,456.7]],[2396,815,158,373,207,110,[269.5,203.7],[336.8,243.3],[227.3,461.9],[288.5,457.1]],[2558,815,124,378,215,105,[295.7,167.6],[320.8,231.1],[234.6,461.9],[293.4,457.6]],[2686,815,125,381,220,102,[313.1,135.7],[305.2,219.4],[240.4,462.1],[299.4,457.4]],[2815,815,128,393,223,90,[320.1,109.2],[293.8,206.0],[244.2,462.4],[303.0,457.8]],[0,1212,127,418,223,66,[317.9,90.1],[288.5,190.5],[245.5,462.9],[304.7,458.3]]]];
function sheetFor(v,i){
 if(!atlases[v][i]){
  const im=new Image();atlases[v][i]=im;
  im.onload=()=>{if(current===1 && view===v)drawRig()};
  im.onerror=()=>{if(view===v){stopRig();drawRig()}};
  im.src='assets/dance/ren-'+v+'-'+i+'.webp';
 }
 return atlases[v][i];
}
function readyPose(f){
 const im=sheetFor(view,Math.floor((f%120)/40));return im.complete&&im.naturalWidth>0
}
function drawRig(){
 const box=canvasSize($('#rig'));if(!box)return;
 const {ctx:c,w,h}=box,f=+$('#motion').value,idx=f%120;
 const pose=poses[view][idx],im=sheetFor(view,Math.floor(idx/40));
 for(let i=0;i<3;i++)sheetFor(view,i);
 $('#time').textContent=(f/30).toFixed(2)+' / 4.00 s';
 const ink='#171819',fire='#ed4423',pad=Math.min(w,h)*.05,sz=Math.min(w*1.03,h*.89),scale=sz/512,x=(w-sz)/2,y=(h-sz)/2,base=y+478*scale;
 function line(a,b,color,width=1){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 function txt(t,X,Y,align,color=ink){c.fillStyle=color;c.textAlign=align;c.fillText(t,X,Y)}
 c.save();
 for(let k=-8;k<=8;k++){
  let a=w/2+k*sz/7;line([a,0],[a,h],'#1621220c');
  line([0,h/2+k*sz/7],[w,h/2+k*sz/7],'#1621220c');
 }
 line([0,base],[w,base],'#1c1e2024');
 c.beginPath();c.ellipse(w/2,base,sz*.43,sz*.044,0,0,pi*2);c.strokeStyle='#1b202144';c.stroke();
 for(let s of [1,-1]){
   const a=w/2+s*sz*.43;line([a,base-4],[a,base+4],ink);
 }
 c.font='bold '+Math.max(11,Math.min(15,w*.032))+'px monospace';
 txt('02  /  WAVEFILE',pad,pad+3,'left');txt('F '+String(f).padStart(3,'0'),w-pad,pad+3,'right');
 if(readyPose(f)){
  c.save();c.translate(x,y);c.scale(scale,scale);
  for(let j=8;j<10;j++){
   const [a,b]=pose[j];c.beginPath();c.ellipse(a,478,34,5,0,0,pi*2);c.fillStyle='rgba(11,14,19,'+clamp((b-416)/126,.07,.36)+')';c.fill()
  }
  if(trail)for(let j=6;j<=7;j++)for(let i=1;i<=12;i++){
   const p=poses[view][(idx-i+121)%120][j],q=poses[view][(idx-i+120)%120][j];
   c.globalAlpha=1-i/14;line(p,q,j===6?fire:'#324fc2',4-i*.25);
  }
  c.globalAlpha=1;
  const [sx,sy,sw,sh,dx,dy]=pose;
  c.drawImage(im,sx,sy,sw,sh,dx,dy,sw,sh);
  if(trail)for(let j=6;j<=7;j++){c.beginPath();c.arc(...pose[j],5,0,pi*2);c.fillStyle=j===6?fire:'#324fc2';c.fill();c.strokeStyle='#fff';c.lineWidth=1.5;c.stroke()}
  c.restore();
 }else txt(im.complete?local('載入失敗，請重新整理','Please refresh','再読み込みしてください'):'LOADING …',w/2,h*.5,'center');
 for(let i=0;i<=60;i++){const X=pad+(w-2*pad)*i/60;line([X,h-pad*.55],[X,h-pad*.55-(i%5?4:10)],i<=f/2?ink:'#1b202155',1.3)}
 const cursor=pad+(w-2*pad)*f/120;
 c.fillStyle=fire;c.fillRect(cursor-2,h-pad*.55-15,4,16);
 c.restore();
}
function startRig(){
 if(playing||current!==1)return;
 playing=true;$('#play').textContent=local('暫停動作','Pause','一時停止');
 const motion=$('#motion');
 let last=performance.now(),clock=+motion.value%120;
 function tick(now){
  if(!playing)return;
  let next=(clock+clamp(now-last,0,100)*.03*rate)%120;last=now;
  if(readyPose(Math.floor(next))){clock=next;if(+motion.value!==Math.floor(next)){motion.value=Math.floor(next);drawRig()}}
  rigFrame=requestAnimationFrame(tick)
 }
 rigFrame=requestAnimationFrame(tick)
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
    btn.onclick=()=>{const resume=playing&&btn.dataset.live;stopRig();action(btn);drawRig();if(resume)startRig()};
    tools.append(btn);return btn
  };
  motion.max=120;motion.value=0;
  control('−1',()=>motion.value=Math.max(0,+motion.value-1)).title=local('上一格','Previous frame','前のコマ');
  control('+1',()=>motion.value=Math.min(120,+motion.value+1)).title=local('下一格','Next frame','次のコマ');
  const speed=control('1×',btn=>{rate=rate===1?.5:rate===.5?.25:1;btn.textContent=rate+'×'});
  speed.dataset.live='yes';speed.title=local('播放速度','Playback speed','再生速度');
  control(local('側視','Side','側面'),btn=>{view=1-view;btn.textContent=!view?local('側視','Side','側面'):local('正視','Front','正面')});
  control(local('軌跡','Trail','軌跡'),btn=>{trail=!trail;btn.setAttribute('aria-pressed',String(trail))}).setAttribute('aria-pressed','false');
  tools.lastChild.dataset.live='yes';
  $('#ren .ends').after(tools);
  $('#ren .ends').innerHTML='<span>00</span><span>30</span><span>60</span><span>90</span><span>120</span>';
  motion.oninput=()=>{stopRig();drawRig()};
  $('#play').onclick=()=>playing?stopRig():startRig();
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

if(gallery){
 const art=$('.renArt'),zoom=$('.renZoom');
 if(art&&zoom){
  let resume=false;
  art.onclick=()=>{resume=playing;stopRig();zoom.showModal()};
  zoom.onclick=ev=>{if(ev.target===zoom||ev.target.closest('button'))zoom.close()};
  zoom.onclose=()=>{if(resume&&current===1&&!document.hidden)startRig()};
  zoom.onkeydown=ev=>ev.stopPropagation();
 }
}
