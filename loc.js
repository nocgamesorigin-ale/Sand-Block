// Việt hoá các ảnh gốc có chữ Trung: xoá vùng chữ (lấp bằng màu nền lấy từ viền vùng) rồi vẽ chữ Việt lên.
// Ảnh gốc giữ nguyên trong img/, bản Việt hoá được tạo lúc tải game (canvas -> dataURL).
const LOC=(()=>{
  const FONT='"SF Pro Rounded",ui-rounded,"Arial Rounded MT Bold","Nunito",system-ui,-apple-system,"Segoe UI",Arial,sans-serif';
  const GREEN={fill:'#ffffff',stroke:'#2e7d12',shadow:'#1f5c0a'};
  // box: vùng chữ cần xoá [x0,y0,x1,y1]; mode: 'h' lấp theo hàng (nút phẳng), 'd' khuếch tán (băng rôn cong)
  const SPEC={
    OTHERS_chenggong:{box:[166,20,506,114],mode:'d',text:'HOÀN THÀNH',size:62,cy:70,fill:'#fff',stroke:'#a3211c',shadow:'#6e120e'},
    OTHERS_shibai:{box:[166,20,506,114],mode:'d',text:'THẤT BẠI',size:62,cy:70,fill:'#fff',stroke:'#34506f',shadow:'#1f3349'},
    OTHERS_button_xiayiguan:{box:[46,28,294,104],mode:'h',text:'Màn tiếp',size:54,cy:68,...GREEN},
    GAME_button_jixuyouxi:{box:[46,28,294,104],mode:'h',text:'Chơi tiếp',size:54,cy:68,...GREEN},
    GAME_button_chongxinkaishi:{box:[46,28,294,104],mode:'h',text:'Chơi lại',size:54,cy:68,...GREEN},
    GAME_button_chongwan:{box:[60,30,320,116],mode:'h',text:'Chơi lại',size:58,cy:76,...GREEN},
    GAME_dikuang_2:{box:[22,204,200,250],mode:'h',text:'Bé Khối',size:34,cy:229,fill:'#fff',stroke:null},
    OTHERS_shuangceng:{box:[28,73,101,102],mode:'tag',text:'2 lớp',size:21,cy:88,fill:'#3a2a20',stroke:null},
  };
  // chữ khen combo (thay atlas fx_font): chữ + dải màu + quầng sáng
  const FX={
    font_1:{text:'Tốt!',c:['#f2ffb0','#7be03a','#2f9a12'],glow:'#8cff4a',size:60},
    font_2:{text:'Rất tốt!',c:['#e4fbff','#5cc8ff','#2a6cf0'],glow:'#4ad8ff',size:60},
    font_3:{text:'Tuyệt vời!',c:['#ffe6f6','#ff7fd0','#e0259a'],glow:'#ff5ad0',size:62},
    font_4:{text:'Xuất sắc!',c:['#f6e6ff','#c58bff','#7b3df0'],glow:'#b46bff',size:62},
    font_5:{text:'Không thể tin nổi!',c:['#fff6a0','#ffb43c','#f0601a'],glow:'#ffa040',size:60},
  };
  const urls={},fx={};
  function fill(ctx,W,H,b,mode){
    const [x0,y0,x1,y1]=b,w=x1-x0,h=y1-y0,id=ctx.getImageData(0,0,W,H),d=id.data;
    const px=(x,y)=>(y*W+x)*4;
    // khởi tạo: nội suy ngang giữa cột x0-1 và x1 (cùng hàng)
    for(let y=y0;y<y1;y++){const a=px(x0-1,y),c=px(x1,y);
      for(let x=x0;x<x1;x++){const t=(x-x0+1)/(w+1),p=px(x,y);for(let k=0;k<4;k++)d[p+k]=d[a+k]*(1-t)+d[c+k]*t}}
    if(mode==='d'){ // băng rôn cong: nội suy Coons từ cả 4 cạnh rồi làm mượt vài lượt
      const T=(x,k)=>d[px(x,y0-1)+k],B=(x,k)=>d[px(x,y1)+k],Lf=(y,k)=>d[px(x0-1,y)+k],R=(y,k)=>d[px(x1,y)+k];
      const f=new Float32Array(w*h*4);
      for(let y=0;y<h;y++){const v=(y+1)/(h+1);for(let x=0;x<w;x++){const u=(x+1)/(w+1);for(let k=0;k<4;k++){
        const c=(1-v)*T(x0+x,k)+v*B(x0+x,k)+(1-u)*Lf(y0+y,k)+u*R(y0+y,k)
          -((1-u)*(1-v)*d[px(x0-1,y0-1)+k]+u*(1-v)*d[px(x1,y0-1)+k]+(1-u)*v*d[px(x0-1,y1)+k]+u*v*d[px(x1,y1)+k]);
        f[(y*w+x)*4+k]=c}}}
      for(let it=0;it<40;it++)for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;
        for(let k=0;k<4;k++)f[i+k]=(f[i-4+k]+f[i+4+k]+f[i-w*4+k]+f[i+w*4+k])*.25}
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<4;k++)d[px(x0+x,y0+y)+k]=f[(y*w+x)*4+k];
    }
    ctx.putImageData(id,0,0);
  }
  function fitFont(ctx,s,maxW){let z=s.size;ctx.font=`900 ${z}px ${FONT}`;
    while(ctx.measureText(s.text).width>maxW&&z>10){z-=2;ctx.font=`900 ${z}px ${FONT}`}return z}
  function drawText(ctx,s,cx){
    const maxW=(s.box[2]-s.box[0])*0.98,z=fitFont(ctx,s,maxW);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    if(s.shadow){ctx.lineWidth=z*0.24;ctx.strokeStyle=s.shadow;ctx.strokeText(s.text,cx,s.cy+z*0.07)}
    if(s.stroke){ctx.lineWidth=z*0.22;ctx.strokeStyle=s.stroke;ctx.strokeText(s.text,cx,s.cy)}
    ctx.fillStyle=s.fill;ctx.fillText(s.text,cx,s.cy);
  }
  function make(im,s){
    const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
    if(s.mode==='tag'){const [x0,y0,x1,y1]=s.box;ctx.clearRect(x0,y0,x1-x0,y1-y0); // nhãn chữ tràn ra ngoài bong bóng: thay bằng thẻ nhãn
      ctx.beginPath();ctx.roundRect(x0+1.5,y0+1.5,x1-x0-3,y1-y0-3,9);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#3a2a20';ctx.stroke()}
    else fill(ctx,c.width,c.height,s.box,s.mode);drawText(ctx,s,(s.box[0]+s.box[2])/2);return c;
  }
  function makeFx(s){
    const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font=`900 ${s.size}px ${FONT}`;
    const tw=Math.ceil(ctx.measureText(s.text).width),pad=24;c.width=tw+pad*2;c.height=s.size*1.5+pad;
    const x=c.width/2,y=c.height/2;ctx.font=`900 ${s.size}px ${FONT}`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.shadowColor=s.glow;ctx.shadowBlur=16;ctx.lineWidth=s.size*0.2;ctx.strokeStyle='#ffffff';ctx.strokeText(s.text,x,y);ctx.shadowBlur=0;
    const g=ctx.createLinearGradient(0,y-s.size/2,0,y+s.size/2);g.addColorStop(0,s.c[0]);g.addColorStop(.5,s.c[1]);g.addColorStop(1,s.c[2]);
    ctx.fillStyle=g;ctx.fillText(s.text,x,y);return c;
  }
  const load=src=>new Promise(r=>{const im=new Image();im.onload=()=>r(im);im.onerror=()=>r(null);im.src=src});
  async function apply(IMG){
    for(const [k,s] of Object.entries(FX))fx[k]=makeFx(s);
    await Promise.all(Object.entries(SPEC).map(async([k,s])=>{
      const im=(IMG&&IMG[k])||await load('img/'+k+'.png');if(!im)return;
      try{const c=make(im,s);urls[k]=c.toDataURL('image/png');if(IMG&&IMG[k])IMG[k]=c}catch(e){console.warn('loc',k,e)}
    }));
    document.querySelectorAll('img[src^="img/"]').forEach(el=>{const k=el.getAttribute('src').slice(4).replace(/\.png$/,'');if(urls[k])el.src=urls[k]});
  }
  return{apply,url:k=>urls[k]||('img/'+k+'.png'),fx};
})();
