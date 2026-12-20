'use strict';
// ============================================================================================
// Màn Home + chuyển cảnh Play (Sand Fit V3).
// Home chỉ sở hữu canvas phủ #homeCv. Không đọc/ghi state gameplay ngoài:
//   • đọc LEVELDATA / MAXLV (dữ liệu màn thật) và settings.sfx;
//   • gọi đúng một lần route start có sẵn: loadLevel(n);
//   • dùng lại phần vẽ của hiệu ứng cát hút vào khối: atomSprite() + mặt nạ ATOM._m (prefab liusha_lizi,
//     texture img/sand_atom.png) — chỉ đọc, tô bản sao riêng cho màu theme, không đụng G.particles/G.emitters.
// Toạ độ thiết kế 720×1568 (gốc trên trái) như SandFitV3/motion.js; nhịp theo timeline.json.
// ============================================================================================
(function(){
const DIR='home/';
const C01=x=>x<0?0:x>1?1:x, SS=x=>{x=C01(x);return x*x*(3-2*x)}, I=(a,b,t)=>SS((t-a)/(b-a));
const NODE=[359,841];
const TL={labelToSand:[8,138],labelFlow:[95,412],frameToGate:[65,295],ribbonToSand:[15,157],sortFlow:[188,1070],focus:[0,1070],iris:[1250,1364],fade:[1257,1380],end:1400,hold:1240};
const SFX_AT=[['ui_play_click',0,.31],['sand_crumble',55,.31],['sand_suction',175,.31],['portal_whoosh',960,.47],['gameplay_reveal',1320,.31]];
// độ khó lấy từ trường `hard` của levelData (0 thường, 1 khó, ≥2 siêu khó). Không suy từ số màn.
const THEME={
  normal:   {label:'Màn',     game:1,dark:'#0d2f6e',sh:['#ffdda1',null,'#1068be','#9befff']},
  hard:     {label:'Khó',     game:6,dark:'#5b0a06',sh:['#ffdda1',null,'#ac1005','#ff7650']},
  superhard:{label:'Siêu Khó',game:5,dark:'#33085e',sh:['#ffdda1',null,'#670ec2','#dd97ff']},
};
const diffOf=cfg=>{const h=cfg?cfg.hard|0:0;return h>=2?'superhard':h===1?'hard':'normal'};
const levelCfg=n=>(typeof LEVELDATA!=='undefined'&&LEVELDATA[20000+n])||null;
const levelExists=n=>n>=1&&n<=MAXLV&&!!levelCfg(n);
const FONT='"jcyt","SF Pro Rounded","Arial Rounded MT Bold","Nunito",system-ui,-apple-system,sans-serif';

// ---------------- tài nguyên ----------------
const IM={};
const NAMES=['sky','rail','avatar','no_ads','wallet','gold_coin','wallet_plus','nav_back','nav_selected','nav_home_label','house','shop','settings','play_under','locked','fx_shadow','fx_star','hard_skull','superhard_skull',
  ...['normal','hard','superhard'].flatMap(p=>[p+'_front',p+'_gate',p+'_ribbon',p+'_play_face','fx_'+p+'_fx_glow'])];
// HomeKit (giao diện Home xanh): sprite rời ở home/kit/, toạ độ artboard 666×1390 gốc trái trên
const KIT=['background/blue','fx/sand_top','fx/sand_bottom','fx/sparkle','hud/add','hud/avatar_cat','hud/coin','hud/coin_bar','hud/no_ads',
  'levels/connector','levels/normal','levels/hard','levels/super_hard','levels/upcoming','nav/active_tab','nav/bar','nav/house','nav/settings','nav/shop','nav/slot',
  ...['normal','hard','super_hard'].flatMap(t=>['play/'+t,'play/'+t+'_down','text/play_vi_'+t]),'text/home','text/level_vi',...[0,1,2,3,4,5,6,7,8,9].map(d=>'text/digit_'+d)].map(k=>'kit/'+k);
NAMES.push(...KIT);
const loadIm=n=>new Promise(r=>{const im=new Image();im.onload=()=>{IM[n]=im;r()};im.onerror=()=>r();im.src=DIR+n+'.png'});
const KK=720/666,KT={normal:'normal',hard:'hard',superhard:'super_hard'};        // kit → thiết kế 720×1568
const KY={top:y=>y*KK,mid:y=>NODE[1]+(y-770)*KK,bot:y=>1568-(1390-y)*KK};
// rect kit [x,y,w,h] (cạnh ngoài) → tâm + cỡ theo vùng neo (HUD: top, ô màn/nút Chơi: mid, nav: bot)
const FXC={normal:{glow:'#7dff4f',sand:null},hard:{glow:'#ff2a1e',sand:'#ff3a26'},superhard:{glow:'#c06bff',sand:'#9b3dff',mode:'color'}};
const tintCache={};
function tinted(n,col,mode){const key=n+col+mode;if(tintCache[key])return tintCache[key];const im=IM[n];if(!im)return null;
  const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);
  x.globalCompositeOperation=mode;x.fillStyle=col;x.fillRect(0,0,c.width,c.height);
  x.globalCompositeOperation='destination-in';x.drawImage(im,0,0);return tintCache[key]=c}
const sandIm=k=>{const c=FXC[theme].sand;return c?tinted('kit/fx/'+k,c,FXC[theme].mode||'multiply'):'kit/fx/'+k};
const KR=(r,x,y,w,h)=>[360+(x+w/2-333)*KK,KY[r](y+h/2),w*KK,h*KK];
function alphaOf(src,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(src,0,0,w,h);return x.getImageData(0,0,w,h).data}
// danh sách điểm ảnh đặc (alpha>=100) — cache khi bind, không đọc GPU lúc bấm
function solidList(raw,w,h){const o=[];for(let i=0,p=3;i<w*h;i++,p+=4)if(raw[p]>=100)o.push(i);return Int32Array.from(o)}

// ---------------- HomeSandFlowAdapter: phần vẽ của hiệu ứng cát hút vào khối ----------------
// Gameplay vẽ hạt bằng drawParticles(): ctx.drawImage(atomSprite(color), x-s/2, y-s/2, s, s).
// Adapter giữ đúng sprite/vật liệu đó (atomSprite cho màu có trong bảng COLORS của game; màu theme khác thì
// tô lại trên chính mặt nạ ATOM._m với cùng highlight), còn nguồn/đích/quỹ đạo là của Home (motion.js).
const HomeSandFlowAdapter={
  cache:new Map(),
  sprite(hex,gameIdx){
    const key=gameIdx?'g'+gameIdx:hex;let s=this.cache.get(key);if(s)return s;
    if(gameIdx&&typeof atomSprite==='function'){s=atomSprite(gameIdx)} // sprite thật của game (memo sẵn có)
    else{
      if(typeof atomSprite==='function'&&typeof ATOM!=='undefined'&&!ATOM._m)atomSprite(9);       // dựng mặt nạ gốc nếu chưa có
      const m=typeof ATOM!=='undefined'&&ATOM._m;s=document.createElement('canvas');s.width=s.height=32;const x=s.getContext('2d');
      if(m){x.drawImage(m,0,0);x.globalCompositeOperation='source-in';x.fillStyle=hex;x.fillRect(0,0,32,32);
        x.globalCompositeOperation='source-atop';const hg=x.createRadialGradient(12,11,1,16,16,14);hg.addColorStop(0,'rgba(255,255,255,.45)');hg.addColorStop(.5,'rgba(255,255,255,0)');x.fillStyle=hg;x.fillRect(0,0,32,32)}
      else{x.fillStyle=hex;x.beginPath();x.arc(16,16,14,0,7);x.fill()}}
    // bản thu nhỏ sẵn 12px (mip) của đúng sprite đó: hạt Home nhỏ 2–8px, lấy mẫu nguồn nhỏ rẻ hơn nhiều
    const m=document.createElement('canvas');m.width=m.height=12;const mx=m.getContext('2d');mx.imageSmoothingQuality='high';mx.drawImage(s,0,0,12,12);
    this.cache.set(key,m);return m},
  // sprite atom có viền mềm: kích thước hiển thị ≈ 1.9× cạnh hạt vuông của bản mô phỏng
  draw(ctx,spr,x,y,size,a){if(a<=.004||size<.3)return;ctx.globalAlpha=a>1?1:a;const s=size*1.9;ctx.drawImage(spr,x-s/2,y-s/2,s,s)},
  dispose(){this.cache.clear()}
};

// ---------------- trạng thái ----------------
let gAtShow=null,cv=null,ctx=null,raf=0,state='off',held=null,clicks={},V={},T=0,lastNow=0,startCap=null,ready=false,failErr=null,sfxCue=0,sfxPlaying=[],idleNow=0,disposed=false;
let level=1,theme='normal',nodes=[],textPts=[],sandPts=[],plate=null,cuts=[],skulls=[];
let FREEZE=null;const STAT={n:0,sum:0,max:0}; // kiểm tra: dừng ở mốc t (HOME._debug.freeze)
const SLOW=/homeslow/.test(location.hash)?(+(location.hash.match(/homeslow=([\d.]+)/)||[])[1]||.25):1; // chỉ để quay chậm khi kiểm tra (#homeslow)
const REDUCED=matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------- bố cục (neo header/nav theo safe area, co đều phần giữa) ----------------
function layoutHome(){
  const vw=innerWidth,vh=innerHeight,cs=getComputedStyle(document.documentElement);
  const sat=parseFloat(cs.getPropertyValue('--sat'))||0,sab=parseFloat(cs.getPropertyValue('--sab'))||0;
  const dpr=Math.min(2,devicePixelRatio||1),k=Math.min(vw/720,(vh-sat-sab)/(1568-60));
  V={vw,vh,dpr,k,ox:vw/2,
    top:Math.max(0,sat-48*k),                        // header: thanh trạng thái thiết kế ~48px
    bot:vh-1568*k-Math.min(sab,22),                  // nav: dính đáy, nhấc nhẹ khỏi thanh home
    mid:(sat+vh-sab)/2-760*k};                       // phần giữa (y 180..1240) căn giữa vùng an toàn
  if(cv){cv.width=Math.round(vw*dpr);cv.height=Math.round(vh*dpr);cv.style.width=vw+'px';cv.style.height=vh+'px'}
}
const RY=r=>r==='top'?V.top:r==='bot'?V.bot:V.mid;
// camera(t) từ motion.js: phóng đều quanh tâm hố, tăng tốc tới khi mask che
function camera(t){if(REDUCED)return 1;let z=1+.025*I(50,720,t)+.22*I(480,1150,t);const d=Math.max(0,t-815)/485;return z+4.5*Math.pow(d,4.25)}
let CAM={z:1,cx:0,cy:0,ny:0};
function setCam(t){const z=camera(Math.min(1385,t)),cyD=NODE[1]-57*I(TL.focus[0],TL.focus[1],t);CAM={z,cx:V.ox,ny:V.mid+NODE[1]*V.k,cy:V.mid+cyD*V.k}}
function scr(r,x,y){const sx=V.ox+(x-360)*V.k,sy=RY(r)+y*V.k;return[CAM.cx+(sx-CAM.cx)*CAM.z,CAM.cy+(sy-CAM.ny)*CAM.z]}
function blit(r,n,x,y,w,h,a=1){const im=IM[n]||n;if(a<=0||!im||!im.width)return;const [X,Y]=scr(r,x,y),s=V.k*CAM.z;ctx.globalAlpha=a>1?1:a;ctx.drawImage(im,X-w*s/2,Y-h*s/2,w*s,h*s)}
function group(name,r,x,y,f){const q=bounce(name);f((n,u,v,w,h,a)=>blit(r,n,x+(u-x)*q,y+(v-y)*q,w*q,h*q,a))}
function shadow(F,x,y,w,h,a=1){F('fx_shadow',x,y+h*.067,w*1.36,h*1.36,a)}

// ---------------- 11 nút: nhún độc lập (xuống .92/60ms, nhả 1.035→1 trong 180ms) ----------------
const HIT={avatar:['top',80,145,134,138],ads:['top',79,312,120,155],wallet:['top',550,116,188,78],plus:['top',668,113,56,62],
  shop:['bot',117,1421,142,160],home:['bot',359,1430,270,245],settings:['bot',601,1423,145,152],
  node:['mid',359,841,280,280],next:['mid',359,493,230,230],future:['mid',359,207,190,186],play:['mid',358,1148,405,168]};
function bounce(n){const c=clicks[n];if(!c)return 1;const now=performance.now();
  if(c.down){return n==='play'?1:1-.07*SS(Math.min(1,(now-c.t)/60))}   // nút khác thu còn 93%; Chơi đổi sprite _down
  const d=now-c.t;if(d>=180){delete clicks[n];return 1}
  const s0=c.s0;return d<90?s0+(1.035-s0)*SS(d/90):1.035-.035*SS((d-90)/90)}
function hitAt(e){if(state!=='idle')return null;const px=e.clientX,py=e.clientY;
  for(const [n,[r,x,y,w,h]] of Object.entries(HIT)){
    if((n==='next'&&!nodes[1])||(n==='future'&&!nodes[2]))continue;
    const u=360+(px-V.ox)/V.k,v=(py-RY(r))/V.k;if(Math.abs(u-x)<w/2&&Math.abs(v-y)<h/2)return n}return null}
function press(n){clicks[n]={down:true,t:performance.now()}}
function release(n){const c=clicks[n];if(!c)return;const s0=bounce(n);clicks[n]={down:false,t:performance.now(),s0}}

// ---------------- chữ độ khó + số màn: vẽ động bằng font game, cache silhouette ----------------
// plate: canvas 2× bao vùng chữ của ô màn (gốc = tâm ô). Dùng chung cho ô chính và hai ô kế tiếp.
const PW=300,PH=240,PS=2;
function makePlate(label,num,th,big){
  const c=document.createElement('canvas');c.width=PW*PS;c.height=PH*PS;const x=c.getContext('2d');x.scale(PS,PS);x.translate(PW/2,PH/2);
  const k=KK,lab=IM['kit/text/level_vi'];if(lab)x.drawImage(lab,-52*k,-91*k,104*k,50*k);
  const ds=String(num),unit=k*Math.min(71,176/ds.length),dw=unit*1.04,dh=dw*172/128;
  for(let j=0;j<ds.length;j++){const im=IM['kit/text/digit_'+ds[j]];if(im)x.drawImage(im,(j-ds.length/2)*unit-(dw-unit)/2,5*k-dh/2,dw,dh)}
  return c}
// các khung noise-cut: hạt rời đi tới đâu, chữ khuyết tới đó (tính sẵn lúc bind)
function makeCuts(src){const w=src.width,h=src.height,raw=alphaOf(src,w,h),K=6,out=[];
  const nz=new Float32Array(w*h);for(let i=0;i<w*h;i++){const bx=(i%w)>>2,by=((i/w)|0)>>2;let s=Math.imul(bx*73856093^by*19349663,2654435761);s^=s>>>15;nz[i]=((s>>>0)%1000)/1000}
  for(let j=1;j<=K;j++){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),id=x.createImageData(w,h),p=j/(K+1);
    for(let i=0,q=0;i<w*h;i++,q+=4){if(raw[q+3]&&nz[i]>=p){id.data[q]=raw[q];id.data[q+1]=raw[q+1];id.data[q+2]=raw[q+2];id.data[q+3]=raw[q+3]}}
    x.putImageData(id,0,0);out.push(c)}
  return out}

// ---------------- hạt (port points() của motion.js, seed ổn định mỗi lượt) ----------------
function bind(n){
  level=n;const cfg=levelCfg(n);theme=diffOf(cfg);const TH=THEME[theme];
  fetch('levels/'+(20000+n)+'.json').catch(()=>{}); // tải trước file màn vào cache HTTP (chỉ đọc) để lúc bấm Play mở nhanh
  nodes=[{n,th:theme}];for(let i=1;i<=2;i++){const m=n+i;nodes[i]=levelExists(m)?{n:m,th:diffOf(levelCfg(m))}:null}
  for(const nd of nodes)if(nd){nd.plate=makePlate(THEME[nd.th].label,nd.n,nd.th,nd.th==='superhard')}
  plate=nodes[0].plate;cuts=makeCuts(plate);
  let seed=1234+n;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  const tint=TH.game;
  const SANDPAL={normal:['#f6e3b4','#e8cd92','#fff3d6','#d4b06f'],hard:['#ff7650','#d8241a','#ac1005','#ff9a7a'],superhard:['#dd97ff','#9a3ee8','#670ec2','#e9b8ff']}[theme];
  const sandColor=v=>v<.3?SANDPAL[0]:v<.62?SANDPAL[1]:v<.86?SANDPAL[2]:SANDPAL[3];
  const textColor=v=>v<.5?'#ffedcb':v<.85?'#fff9ee':'#dca778';
  const S=HomeSandFlowAdapter;
  function points(arr,src,X,Y,W,H,count,white){
    const {raw,w,h,list}=src;if(!list.length)return;
    for(let i=0;i<count;i++){const p=list[(rnd()*list.length)|0],px=(p%w+rnd())/w,py=(((p/w)|0)+rnd())/h;
      const a=X+(px-.5)*W,b=Y+(py-.5)*H,l=b<0?-1:1,u=rnd(),v=rnd();
      let spr;if(white){const c=textColor(v);spr=c==='#ffedcb'?S.sprite('#f0e6cd',9):S.sprite(c)}else{const c=sandColor(v);spr=c?S.sprite(c):S.sprite(null,tint)}
      arr.push({x:a,y:b,dx:(rnd()-.5)*31,dy:(rnd()-.5)*33,l,u,v,size:1+rnd()*1.9,spr,jitter:rnd()-.5})}}
  textPts=[];sandPts=[];
  // nguồn 1: silhouette chữ + số (plate), nguồn 2: sọ góc (màn khó), nguồn 3: dải viền theme
  const pr=alphaOf(plate,PW,PH),pl=solidList(pr,PW,PH);points(textPts,{raw:pr,w:PW,h:PH,list:pl},0,0,PW,PH,Math.min(2000,pl.length*.3),true);
  skulls=theme==='normal'?[]:[[-67,83,34,35],[92,-20,31,33]];
  for(const [x,y,w,h] of skulls){const im=IM[theme+'_skull'];if(!im)continue;const r=alphaOf(im,w,h);points(textPts,{raw:r,w,h,list:solidList(r,w,h)},x,y,w,h,Math.floor(w*h*.114),true)}
  {const rw=218,rh=202,c=document.createElement('canvas');c.width=rw;c.height=rh;const x=c.getContext('2d');
    for(const k of ['kit/fx/sand_top','kit/fx/sand_bottom'])if(IM[k])x.drawImage(IM[k],0,0,rw,rh);
    const r=alphaOf(c,rw,rh),[,cy,W,H]=KR('mid',115,568,436,403);points(sandPts,{raw:r,w:rw,h:rh,list:solidList(r,rw,rh)},0,cy-NODE[1],W,H,4200,false)}
}

// ---------------- vẽ (port draw() của motion.js) ----------------
function draw(t){
  setCam(t);const z=CAM.z,pr=theme+'_',idle=idleNow;
  ctx.setTransform(V.dpr,0,0,V.dpr,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,V.vw,V.vh);
  if(t<TL.fade[1]){
    // nền trời: phủ kín màn, phóng cùng camera
    {const im=IM['kit/background/blue'],s=Math.max(V.vw/im.width,V.vh/im.height)*z,X=V.ox,Y=CAM.cy+(V.vh/2-CAM.ny)*z;ctx.globalAlpha=1;   // cover căn giữa
      if(im)ctx.drawImage(im,X-im.width*s/2,Y-im.height*s/2,im.width*s,im.height*s);
      else{ctx.fillStyle='#bfe0ff';ctx.fillRect(0,0,V.vw,V.vh)}}
    {const ra=1-I(210,670,t)*.4;for(const [i,y,e] of [[2,240,360],[1,523,674],[0,858,1000]])if(i===0||nodes[i]){const [x,cy,w,h]=KR('mid',320,y,26,e-y);blit('mid','kit/levels/connector',x,cy,w,h,ra)}}
    for(let i=1;i<=2;i++){const nd=nodes[i];if(!nd)continue;const y=i==1?493.5:207,w=i==1?229:190;
      const [,ky,kw]=i==1?KR('mid',228.5,346,209,209):KR('mid',246.5,101,173,173);
      group(i==1?'next':'future','mid',359,ky,F=>{shadow(F,359,ky,kw,kw);
        F('kit/levels/upcoming',359,ky,kw,kw);const s=kw/272;F(nd.plate,359,ky,PW*s,PH*s)})}
    if(t<1200){
      const K=(F,r,n,x,y,w,h,sh)=>{const [a,b,c,d]=KR(r,x,y,w,h);if(sh)shadow(F,a,b,c*.88,d*.88);F('kit/'+n,a,b,c,d)};
      group('avatar','top',80,145,F=>K(F,'top','hud/avatar_cat',14,72,122,127,1));
      group('ads','top',79,312,F=>K(F,'top','hud/no_ads',20,218,109,140,1));
      group('wallet','top',550,116,F=>{K(F,'top','hud/coin_bar',451,83,183,44);K(F,'top','hud/coin',421,75,64,61,1);coinDigits(F)});
      group('plus','top',668,113,F=>K(F,'top','hud/add',594,82,48,46,1));
      {const [a,b,c,d]=KR('bot',0,1246,666,144);blit('bot','kit/nav/bar',a,b,c,d)}
      if(V.bot+1568*V.k<V.vh){ctx.globalAlpha=1;ctx.fillStyle='#5940dc';ctx.fillRect(0,V.bot+1567*V.k,V.vw,V.vh)}   // màu đáy thanh nav kit
      group('home','bot',359,1430,F=>{K(F,'bot','nav/active_tab',208,1260,250,130);K(F,'bot','nav/slot',260,1276,146,30);K(F,'bot','text/home',268,1322,130,54);K(F,'bot','nav/house',275,1156,119,124,1)});
      group('shop','bot',117,1422,F=>K(F,'bot','nav/shop',65,1215,87,82,1));
      group('settings','bot',601,1423,F=>K(F,'bot','nav/settings',514,1214,81,82,1))}
    if(t<290){
      const a=1-I(65,290,t),q=1-.039*I(0,72,t)+.039*I(72,132,t);
      const kt=KT[theme],down=(clicks.play&&clicks.play.down)||(t>0&&t<112),[px,py,pw,ph]=KR('mid',146,977,372,154);
      const [cx,cy,cw,ch]=down?KR('mid',238,1007,190,85):KR('mid',231,1000,204,91);
      group('play','mid',358,1148,F=>{shadow(F,px,py+4,pw*.9,ph*.9,a);
        F('kit/play/'+kt+(down?'_down':''),px,py,pw*q,ph,a);F('kit/text/play_vi_'+kt,cx,cy,cw*q,ch,a)})}
    const holdPulse=state==='hold'?.06*Math.sin(idle*.012):0;
    group('node','mid',NODE[0],NODE[1],F=>{
      const pulse=Math.sin(idle*.004)*.035*(1-I(0,100,t)),opening=I(TL.frameToGate[0],TL.frameToGate[1],t);
      {const gl=tinted('fx_normal_fx_glow',FXC[theme].glow,'source-in'),gs=(540+60*opening)*(1+pulse*.6);   // hào quang quanh ô theo độ khó, thở nhẹ
        const ga=Math.min(1,.8+pulse*3+holdPulse+.3*opening);if(gl){F(gl,359,841,gs,gs,ga);if(theme!=='normal')F(gl,359,841,gs*.9,gs*.9,ga*.8)}}
      if(opening>0)F(pr+'gate',359,841,279,276,opening);
      const ra=1-I(TL.ribbonToSand[0],TL.ribbonToSand[1],t),ph=Math.sin(idle*.0023),[sx,sy,sw,sh]=KR('mid',115,568,436,403);
      {const [,,fw]=KR('mid',207,644,252,252);if(opening<1){shadow(F,359,841,fw,fw,1-opening);F('kit/levels/'+KT[theme],359,841,fw,fw,1-opening)}}
      F(sandIm('sand_top'),sx+3*ph*KK,sy-2*ph*KK,sw,sh,ra);                                      // cả hai dải cát đè lên khung ô (chữ/số vẽ sau, vẫn nằm trên)
      F(sandIm('sand_bottom'),sx-2*ph*KK,sy+2*ph*KK,sw,sh,ra);                                   // dải cát dưới: đè lên khung
      if(t<200)for(const [i,[x,y]] of [[181,656],[249,615],[344,635],[478,864],[419,901],[192,891]].entries()){
        const kk=.5+.5*Math.sin(idle*.0046+i*2.3),sz=(4+9*kk)*KK,[ax,ay]=KR('mid',x,y,0,0);F('kit/fx/sparkle',ax,ay,sz,sz,(.21+.79*kk)*(1-I(0,200,t)))}
      const la=1-I(TL.labelToSand[0],TL.labelToSand[1],t);
      if(la>0){const p=.6*I(TL.labelToSand[0],TL.labelToSand[1],t),j=Math.min(cuts.length,Math.floor(p*(cuts.length+1)));
        F(j?cuts[j-1]:plate,359,841,PW,PH,la);
        for(const [x,y,w,h] of skulls)F(pr+'skull',359+x,841+y,w,h,la)}
      if(theme!=='normal')F('fx_star',505,701,22+90*pulse,22+90*pulse,.88*(1-I(0,200,t)));
      });
    if(t<200){const a=1-I(0,200,t);
      for(const [i,x,y,w] of [[0,NODE[0]+132,NODE[1]-122,160],[1,359+108,493.5-98,136],[2,359+92,207-14,96]]){const nd=nodes[i];if(!nd||!MECH_AT[nd.n])continue;
        const b=mechBadge(MECH_AT[nd.n][0]);if(b)blit('mid',b,x,y+Math.sin(idle*.005+i)*4,w,w,a*(i==2?.87:1))}
      const lp=leftPlate(level);if(lp)blit('mid',lp.c,359,1024,700,60,a)}
    // hạt: dùng renderer của hiệu ứng cát hút vào khối
    const S=HomeSandFlowAdapter,k=V.k*z,gx=x=>CAM.cx+(V.ox+(NODE[0]+x-360)*V.k-CAM.cx)*z,gy=y=>CAM.cy+y*k;
    if(t<TL.sortFlow[1]){
      for(const g of sandPts){
        if(t<5&&g.v>.037)continue;
        const a=I(0,105,t),kk=I(188+g.u*310,725+g.u*340,t);
        const dx=g.dx+11*Math.sin(g.v*32+idle*.003),dy=g.dy+7*Math.cos(g.v*19+idle*.001);
        if(t<80&&g.v<.037)S.draw(ctx,g.spr,gx(g.x+dx),gy(g.y+dy),1.5*k,.65);
        if(a<.01||kk>=1)continue;
        const q=1-kk,w=4*q*kk;
        const x=Math.pow(q,1.27)*(g.x+dx*a)+w*(-g.l*9+g.dx*2.08);
        const y=q*q*(g.y+dy*a)+w*(g.l*50+g.dy*1.32);
        S.draw(ctx,g.spr,gx(x),gy(y),g.size*(1-.44*kk)*k,a*(.96-.36*kk)*(1-I(.83,1,kk)))}
      if(t<465)for(const g of textPts){
        const a=I(0,95,t),kk=I(95+68*g.u,337+75*g.u,t),q=1-kk;
        if(a>.01&&kk<1)S.draw(ctx,g.spr,gx((g.x+g.dx*.25*a)*q),gy((g.y+g.dy*.24*a)*q),g.size*k,a*(1-kk*.65))}}
  }
  // mở gameplay bằng mask tròn từ tâm hố (feather 3px), lớp tối mờ dần; không frame trắng/đen
  if(t>TL.iris[0]){
    const cx=CAM.cx,cy=V.mid+784*V.k,far=1.03*Math.max(Math.hypot(cx,cy),Math.hypot(V.vw-cx,cy),Math.hypot(cx,V.vh-cy),Math.hypot(V.vw-cx,V.vh-cy));
    const r=far*I(TL.iris[0],TL.iris[1],t),fe=3,dark=1-I(TL.fade[0],TL.fade[1],t);
    if(t>=TL.fade[1]){ctx.clearRect(0,0,V.vw,V.vh)}
    else if(r>.5){
      ctx.globalAlpha=1;ctx.globalCompositeOperation='destination-out';
      const g=ctx.createRadialGradient(cx,cy,Math.max(0,r-fe),cx,cy,r);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();
      ctx.globalCompositeOperation='source-over';
      if(dark>0){const d=ctx.createRadialGradient(cx,cy,Math.max(0,r-fe),cx,cy,r);d.addColorStop(0,`rgba(9,4,20,${dark})`);d.addColorStop(1,'rgba(9,4,20,0)');ctx.fillStyle=d;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill()}}
  }
  ctx.globalAlpha=1;
}
// chữ nút Play: vẽ động (chữ Việt của game), viền theo màu mặt nút
const PLAY_TXT='Chơi',PLAY_EDGE={normal:'#1d6b12',hard:'#7a0d08',superhard:'#3d0f73'};let playCache=null;
function playPlate(){if(playCache&&playCache.th===theme)return playCache.c;const c=document.createElement('canvas');c.width=480;c.height=200;const x=c.getContext('2d');x.scale(2,2);
  x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';let size=70;x.font=`900 ${size}px ${FONT}`;const w=x.measureText(PLAY_TXT).width;if(w>220){size*=220/w;x.font=`900 ${size}px ${FONT}`}
  x.fillStyle='rgba(0,0,0,.28)';x.fillText(PLAY_TXT,120,50+size*.08);x.strokeStyle=PLAY_EDGE[theme];x.lineWidth=size*.16;x.strokeText(PLAY_TXT,120,50);x.fillStyle='#fff';x.fillText(PLAY_TXT,120,50);
  playCache={th:theme,c};return c}
// số xu (ví thật xoacat_coin) ghép digit PNG như HomeKit
function coinDigits(F){let v=0;try{v=JSON.parse(localStorage.getItem('xoacat_coin')||'0')|0}catch(e){};const s=String(Math.max(0,v)),st=Math.min(24,100/s.length);
  for(let j=0;j<s.length;j++){const [a,b,c,d]=KR('top',540+(j-s.length/2)*st,105-st*.69,st,st*1.36);F('kit/text/digit_'+s[j],a,b,c,d)}}
// (cũ) số xu vẽ chữ
let coinCache=null;
function coinsPlate(){let v=0;try{v=JSON.parse(localStorage.getItem('xoacat_coin')||'0')|0}catch(e){};const s=String(v);if(coinCache&&coinCache.v===v)return coinCache.c;const c=document.createElement('canvas');c.width=240;c.height=80;const x=c.getContext('2d');
  x.font=`900 50px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.strokeStyle='#5a2c08';x.lineWidth=8;x.strokeText(s,120,42);x.fillStyle='#fff';x.fillText(s,120,42);
  coinCache={v,c};return c}

// ---------------- giới thiệu lối chơi mới trên tiến trình màn (MechanicGuidSystem: màn mở khoá dấu hỏi/hai lớp/thùng/băng) ----------------
// ô màn đúng mốc mở khoá có bong bóng icon lối chơi + nhãn "MỚI"; dưới ô màn hiện tại có dòng đếm ngược tới lối chơi kế tiếp.
const MECH_AT={3:['wenhao','Dấu hỏi'],7:['shuangceng','Hai lớp'],16:['xiangzi','Thùng gỗ'],11:['bingdong','Đóng băng']};
const MIM={};for(const [k] of Object.values(MECH_AT)){const im=new Image();im.src='img/ui/jz_'+k+'.png';MIM[k]=im}
const badgeCache={};
function mechBadge(k){if(badgeCache[k])return badgeCache[k];const im=MIM[k];if(!im||!im.complete||!im.naturalWidth)return null;
  const c=document.createElement('canvas');c.width=c.height=240;const x=c.getContext('2d');x.scale(2,2);
  x.fillStyle='rgba(0,0,0,.25)';x.beginPath();x.arc(60,58,46,0,7);x.fill();
  x.beginPath();x.moveTo(26,80);x.lineTo(12,106);x.lineTo(46,92);x.closePath();x.fillStyle='#22408f';x.fill();               // đuôi bong bóng chỉ vào ô màn
  x.beginPath();x.arc(60,54,46,0,7);x.fillStyle='#22408f';x.fill();x.beginPath();x.arc(60,54,40,0,7);x.fillStyle='#fff';x.fill();
  const s=Math.min(58/im.naturalWidth,58/im.naturalHeight);x.drawImage(im,60-im.naturalWidth*s/2,50-im.naturalHeight*s/2,im.naturalWidth*s,im.naturalHeight*s);
  x.fillStyle='#e8352b';x.strokeStyle='#7a0d08';x.lineWidth=3;x.beginPath();x.roundRect(28,80,64,28,14);x.fill();x.stroke();
  x.font=`900 20px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';x.fillText('MỚI',60,95);
  return badgeCache[k]=c}
let leftCache=null;
function leftPlate(n){const ks=Object.keys(MECH_AT).map(Number).filter(l=>l>n).sort((a,b)=>a-b);if(!ks.length)return null;const lv=ks[0],[k,name]=MECH_AT[lv],im=MIM[k];
  const key=n+k;if(leftCache&&leftCache.key===key)return leftCache;if(!im||!im.complete||!im.naturalWidth)return null;
  const c=document.createElement('canvas');c.width=1400;c.height=120;const x=c.getContext('2d');x.scale(2,2);x.font=`900 30px ${FONT}`;x.textBaseline='middle';x.lineJoin='round';
  const t1='Còn ',t2=String(lv-n),t3=' màn mở lối chơi '+name;const w1=x.measureText(t1).width,w2=x.measureText(t2).width,w3=x.measureText(t3).width,iw=52,tot=w1+w2+w3+iw+8;
  let X=350-tot/2;const seg=(t,col)=>{x.strokeStyle='#123a86';x.lineWidth=7;x.strokeText(t,X,32);x.fillStyle=col;x.fillText(t,X,32);X+=x.measureText(t).width};
  x.fillStyle='rgba(17,45,120,.55)';x.beginPath();x.roundRect(350-tot/2-22,6,tot+44,52,26);x.fill();
  seg(t1,'#fff');seg(t2,'#ffe14a');seg(t3,'#fff');const s=Math.min(iw/im.naturalWidth,48/im.naturalHeight);x.drawImage(im,X+8,32-im.naturalHeight*s/2,im.naturalWidth*s,im.naturalHeight*s);
  return leftCache={key,c}}

// ---------------- âm thanh mẫu của Home (theo settings.sfx; không trùng tiếng cát gameplay) ----------------
const SFXA={};
function sfx(name,vol){if(typeof settings!=='undefined'&&!settings.sfx)return;const a=SFXA[name];if(!a)return;const c=a.cloneNode();c.volume=vol;c.play().catch(()=>{});sfxPlaying.push(c)}

// ---------------- vòng lặp ----------------
function tick(now){
  raf=0;if(disposed)return;
  const dt=Math.min(50,Math.max(0,now-lastNow));lastNow=now;idleNow=now;   // clock chung, không theo timeScale gameplay
  if(state==='idle'&&typeof G!=='undefined'&&G&&G!==gAtShow){dispose();return} // màn được mở theo đường khác (vd. công cụ tạo màn)
  if(state==='play'||state==='hold'){
    if(failErr){abort();}
    else{
      let nt=FREEZE!=null?FREEZE:T+dt*SLOW;
      if(!ready&&nt>=TL.hold){nt=Math.max(T,Math.min(nt,TL.hold));state='hold'}else state='play';
      T=nt;
      while(sfxCue<SFX_AT.length&&T>=SFX_AT[sfxCue][1]){sfx(SFX_AT[sfxCue][0],SFX_AT[sfxCue][2]);sfxCue++}
      if(T>=TL.end&&ready){draw(T);dispose();return}}
  }
  const d0=performance.now();draw(state==='idle'?0:T);const dd=performance.now()-d0;STAT.n++;STAT.sum+=dd;if(dd>STAT.max)STAT.max=dd;
  raf=requestAnimationFrame(tick);
}
function startPlay(){
  if(state!=='idle')return;state='play';T=0;sfxCue=0;ready=false;failErr=null;held=null;
  const cfg=levelCfg(level);
  startCap={levelKey:20000+level,displayNumber:cfg?cfg.ID:level,difficulty:theme};
  // đúng một lần, qua route start có sẵn; gameplay dựng xong dưới overlay rồi mới mở mask
  Promise.resolve().then(()=>loadLevel(startCap.displayNumber)).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    .then(()=>{ready=true},e=>{failErr=e||new Error('start failed')});
}
function abort(){ // lỗi tải: huỷ chuyển cảnh, trả Home về trạng thái chờ, để lỗi đi theo luồng sẵn có (console)
  console.error('[home] không mở được màn',failErr);failErr=null;state='idle';T=0;sfxPlaying.forEach(a=>a.pause());sfxPlaying=[];clicks={}}
function dispose(){
  if(disposed)return;disposed=true;state='off';if(raf)cancelAnimationFrame(raf);raf=0;
  removeEventListener('resize',layoutHome);
  if(cv){cv.remove();cv=null;ctx=null}
  HomeSandFlowAdapter.dispose();textPts=sandPts=[];nodes=[];cuts=[];plate=null;
  window.__homeResult=startCap;
}

// ---------------- API cho entry ----------------
window.HOME={
  // Home chỉ hiện khi vào app bình thường: không có deeplink ?level=, không chạy trong iframe (công cụ tạo màn), không #nohome
  wanted(q){return !q.has('level')&&window.top===window&&!location.hash.includes('nohome')&&!window.__customLevel&&!window.__headless},
  async show(n,fade){
    if(cv)return;
    if(!NAMES.every(k=>IM[k]))await Promise.all([...NAMES.map(loadIm),...SFX_AT.map(([s])=>new Promise(r=>{const a=new Audio(DIR+'sfx/'+s+'.wav');a.preload='auto';SFXA[s]=a;r()}))]);
    n=Math.max(1,Math.min(MAXLV,n|0));
    cv=document.createElement('canvas');cv.id='homeCv';
    cv.style.cssText='position:fixed;left:0;top:0;z-index:50;touch-action:none;display:block;transition:opacity .25s';
    if(fade){cv.style.opacity='0';requestAnimationFrame(()=>requestAnimationFrame(()=>{if(cv)cv.style.opacity='1'}))}
    document.body.appendChild(cv);ctx=cv.getContext('2d');layoutHome();addEventListener('resize',layoutHome);
    gAtShow=typeof G!=='undefined'?G:null;clicks={};held=null;startCap=null;
    bind(n);state='idle';disposed=false;lastNow=performance.now();
    cv.addEventListener('pointerdown',e=>{if(typeof unlockAudio==='function')unlockAudio();const n=hitAt(e);if(!n)return;held={n,id:e.pointerId};try{cv.setPointerCapture(e.pointerId)}catch(_){}press(n)});
    cv.addEventListener('pointerup',e=>{const h=held;held=null;if(!h)return;const inside=hitAt(e)===h.n;
      if(h.n==='play'&&inside){delete clicks.play;startPlay();return}
      release(h.n);if(inside&&typeof play==='function')play('button')});           // nút phụ: chỉ nhún (game chưa có chức năng tương ứng)
    const cancel=()=>{if(held){release(held.n);held=null}};
    cv.addEventListener('pointercancel',cancel);cv.addEventListener('lostpointercapture',()=>{if(held)cancel()});
    raf=requestAnimationFrame(tick);
  },
  // về Home từ gameplay (nút trong Cài đặt, hoặc sau khi thắng): dừng màn đang chơi rồi hiện Home ở màn n
  async back(n){
    if(cv)return;
    if(typeof setSandLoop==='function')setSandLoop(false);
    if(typeof hideMasks==='function')hideMasks();
    if(typeof hideToast==='function')hideToast();
    G=null;                                       // vòng lặp gameplay ngừng mô phỏng/vẽ; bấm Chơi sẽ dựng màn mới qua loadLevel
    await this.show(n,true)},
  get state(){return state},get T(){return T},get capture(){return startCap},
  _debug:{draw:t=>{draw(t)},freeze:t=>{FREEZE=t},rebind:n=>bind(n),hit:(x,y)=>hitAt({clientX:x,clientY:y}),stat:()=>({...STAT,avg:STAT.sum/STAT.n}),resetStat:()=>{STAT.n=STAT.sum=STAT.max=0},get nodes(){return nodes},get counts(){return{text:textPts.length,sand:sandPts.length}}}
};
})();
