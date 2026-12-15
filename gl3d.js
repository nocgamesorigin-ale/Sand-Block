// Bộ vẽ WebGL cho mesh 3D gốc của 消沙达人 (xuất từ bundle GAME bằng _tools/exportmesh.js).
// Mesh đã xoay sẵn -90° quanh X như prefab gốc: mặt phẳng XY, Z hướng về camera.
'use strict';
const GL3D=(()=>{
  let gl,cv,prog,oprog,meshes={},tex={},W=1,H=1;
  const VS=`attribute vec3 aPos;attribute vec3 aNor;attribute vec2 aUv;
uniform mat4 uM;uniform mat4 uVP;uniform float uFloorB;
varying vec3 vW;varying vec3 vN;varying vec2 vUv;varying float vFloor;
void main(){vec4 w=uM*vec4(aPos,1.0);vW=w.xyz;vN=normalize(mat3(uM)*aNor);vUv=aUv;
 float m=(abs(aPos.z-0.1843)<0.003&&aNor.z>0.98)?1.0:0.0; vFloor=mix(1.0,uFloorB,m);
 gl_Position=uVP*w;}`;
  const FS=`precision mediump float;
varying vec3 vW;varying vec3 vN;varying vec2 vUv;varying float vFloor;
uniform vec3 uColor;uniform sampler2D uTex;uniform sampler2D uNrm;uniform float uUseTex;uniform float uUseNrm;
uniform float uUnlit;uniform float uAlpha;uniform float uRough;uniform vec3 uEye;uniform float uCut;uniform float uNrmK;
uniform vec3 uAmb;uniform float uDiff;uniform float uSpec;
vec3 s2l(vec3 c){return pow(c,vec3(2.2));}vec3 l2s(vec3 c){return pow(c,vec3(1.0/2.2));}
void main(){vec4 t=uUseTex>0.5?texture2D(uTex,vUv):vec4(1.0);
 if(uCut>0.0&&t.a<uCut)discard;
 vec3 base=s2l(uColor)*s2l(t.rgb)*vFloor;
 if(uUnlit>0.5){gl_FragColor=vec4(l2s(base),t.a*uAlpha);return;}
 vec3 N=normalize(vN);
 if(uUseNrm>0.5){vec3 n=texture2D(uNrm,vUv).xyz*2.0-1.0;N=normalize(N+vec3(n.x,-n.y,0.0)*uNrmK);}
 vec3 L=normalize(vec3(0.0,0.985,0.174));vec3 V=normalize(uEye-vW);vec3 Hh=normalize(L+V);
 float d=max(dot(N,L),0.0);
 vec3 sky=vec3(0.45,0.60,0.75),gnd=vec3(0.616,0.576,0.541);
 vec3 amb=uAmb*mix(gnd,sky,N.y*0.5+0.5)*1.25;
 float sp=pow(max(dot(N,Hh),0.0),mix(6.0,90.0,1.0-uRough))*(1.0-uRough)*uSpec;
 float fr=pow(1.0-max(dot(N,V),0.0),3.0)*0.25;
 vec3 c=base*(amb+uDiff*d*vec3(1.0,0.98,0.94))+vec3(sp+fr*(1.0-uRough));
 gl_FragColor=vec4(l2s(c),t.a*uAlpha);}`;
  // viền trắng (mtl_方块_描边: outlineWidth 4, theo chiều cao thiết kế 1624)
  const OVS=`attribute vec3 aPos;attribute vec3 aNor;uniform mat4 uM;uniform mat4 uVP;uniform vec2 uPx;
void main(){vec4 p=uVP*uM*vec4(aPos,1.0);vec4 n=uVP*uM*vec4(aPos+aNor*0.01,1.0);
 vec2 dir=n.xy/n.w-p.xy/p.w;float l=length(dir);dir=l>1e-6?dir/l:vec2(0.0);
 p.xy+=dir*uPx*p.w;gl_Position=p;}`;
  const OFS=`precision mediump float;uniform vec3 uColor;void main(){gl_FragColor=vec4(uColor,1.0);}`;
  function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
  function link(vs,fs){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const u={},a={};const nu=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<nu;i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}
    const na=gl.getProgramParameter(p,gl.ACTIVE_ATTRIBUTES);for(let i=0;i<na;i++){const n=gl.getActiveAttrib(p,i).name;a[n]=gl.getAttribLocation(p,n)}return{p,u,a}}
  async function init(canvas){
    cv=canvas;gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
    if(!gl)throw Error('WebGL không khả dụng');
    gl.getExtension('OES_element_index_uint');
    prog=link(VS,FS);oprog=link(OVS,OFS);
    const [idx,bin]=await Promise.all([fetch('data/meshes.json').then(r=>r.json()),fetch('data/meshes.bin').then(r=>r.arrayBuffer())]);
    for(const [k,e] of Object.entries(idx)){
      const n=e.n;const f=new Float32Array(bin,e.off,n*8);const ix=new Uint16Array(bin,e.ioff,e.ni);
      const inter=new Float32Array(n*8);for(let i=0;i<n;i++){inter.set(f.subarray(i*3,i*3+3),i*8);inter.set(f.subarray(n*3+i*3,n*3+i*3+3),i*8+3);inter.set(f.subarray(n*6+i*2,n*6+i*2+2),i*8+6)}
      const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,inter,gl.STATIC_DRAW);
      const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
      meshes[k]={vb,ib,ni:e.ni,min:e.min,max:e.max}}
  }
  function loadTex(name,url,repeat){return new Promise(res=>{const im=new Image();im.onload=()=>{tex[name]=texFrom(im,repeat);res()};im.onerror=()=>res();im.src=url})}
  function texFrom(src,repeat,t){t=t||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
    const pot=(src.width&(src.width-1))===0&&(src.height&(src.height-1))===0;
    if(pot){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const wr=pot&&repeat?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wr);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wr);return t}
  function dynTex(name,canvas){tex[name]=texFrom(canvas,false,tex[name]);gl.bindTexture(gl.TEXTURE_2D,tex[name]);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)}
  // ---- ma trận ----
  const M={
    id:()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),
    mul(a,b){const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o},
    t(x,y,z){const m=M.id();m[12]=x;m[13]=y;m[14]=z;return m},
    s(x,y,z){const m=M.id();m[0]=x;m[5]=y==null?x:y;m[10]=z==null?x:z;return m},
    rz(a){const c=Math.cos(a),s=Math.sin(a),m=M.id();m[0]=c;m[1]=s;m[4]=-s;m[5]=c;return m},
    rx(a){const c=Math.cos(a),s=Math.sin(a),m=M.id();m[5]=c;m[6]=s;m[9]=-s;m[10]=c;return m},
    chain(...ms){return ms.reduce((a,b)=>M.mul(a,b))},
    persp(fovy,asp,n,f){const t=1/Math.tan(fovy/2),m=new Float32Array(16);m[0]=t/asp;m[5]=t;m[10]=(f+n)/(n-f);m[11]=-1;m[14]=2*f*n/(n-f);return m},
  };
  // camera gốc: phối cảnh, fov 48°, đặt ở z=19
  const CAM_Y=0.506,CAM_Z=19,FOV=48*Math.PI/180;let VP=null,K=1,VWl=750,VHl=1400,dpr=1;
  function begin(vw,vh,scale,DPR){
    VWl=vw;VHl=vh;dpr=DPR;
    const w=Math.round(vw*scale*DPR),h=Math.round(vh*scale*DPR);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    W=w;H=h;gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    K=vh/(2*CAM_Z*Math.tan(FOV/2));
    VP=M.mul(M.persp(FOV,vw/vh,1,60),M.t(0,-CAM_Y,-CAM_Z));
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  }
  function project(x,y,z){const p=[x,y,z,1];const o=[0,0,0,0];for(let j=0;j<4;j++)o[j]=VP[j]*p[0]+VP[4+j]*p[1]+VP[8+j]*p[2]+VP[12+j];return{x:(o[0]/o[3]*.5+.5)*VWl,y:(.5-o[1]/o[3]*.5)*VHl}}
  function bind(p,m){gl.useProgram(p.p);gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);
    gl.enableVertexAttribArray(p.a.aPos);gl.vertexAttribPointer(p.a.aPos,3,gl.FLOAT,false,32,0);
    if(p.a.aNor>=0){gl.enableVertexAttribArray(p.a.aNor);gl.vertexAttribPointer(p.a.aNor,3,gl.FLOAT,false,32,12)}
    if(p.a.aUv!=null&&p.a.aUv>=0){gl.enableVertexAttribArray(p.a.aUv);gl.vertexAttribPointer(p.a.aUv,2,gl.FLOAT,false,32,24)}}
  const LIGHT={amb:[1,1,1],diff:0.55,spec:0.6};
  function draw(key,model,o={}){
    const m=meshes[key];if(!m)return;bind(prog,m);const u=prog.u;
    gl.uniformMatrix4fv(u.uM,false,model);gl.uniformMatrix4fv(u.uVP,false,VP);
    const c=o.color||[1,1,1];gl.uniform3f(u.uColor,c[0],c[1],c[2]);
    gl.uniform1f(u.uFloorB,o.floor!=null?o.floor:1);
    gl.uniform1f(u.uUnlit,o.unlit?1:0);gl.uniform1f(u.uAlpha,o.alpha!=null?o.alpha:1);gl.uniform1f(u.uRough,o.rough!=null?o.rough:.5);
    gl.uniform1f(u.uCut,o.cut||0);gl.uniform3f(u.uEye,0,CAM_Y,CAM_Z);
    const a=o.amb!=null?o.amb:1;gl.uniform3f(u.uAmb,a,a,a);gl.uniform1f(u.uDiff,o.diff!=null?o.diff:LIGHT.diff);gl.uniform1f(u.uSpec,o.spec!=null?o.spec:LIGHT.spec);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,o.tex&&tex[o.tex]||null);gl.uniform1i(u.uTex,0);gl.uniform1f(u.uUseTex,o.tex&&tex[o.tex]?1:0);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,o.nrm&&tex[o.nrm]||null);gl.uniform1i(u.uNrm,1);gl.uniform1f(u.uUseNrm,o.nrm&&tex[o.nrm]?1:0);gl.uniform1f(u.uNrmK,o.nrmK||.6);
    if(o.blend){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}
    gl.drawElements(gl.TRIANGLES,m.ni,gl.UNSIGNED_SHORT,0);
    if(o.blend){gl.disable(gl.BLEND);gl.depthMask(true)}
  }
  function outline(key,model,px,color){const m=meshes[key];if(!m)return;bind(oprog,m);const u=oprog.u;
    gl.uniformMatrix4fv(u.uM,false,model);gl.uniformMatrix4fv(u.uVP,false,VP);
    gl.uniform2f(u.uPx,px*2/VWl,px*2/VHl);const c=color||[1,1,1];gl.uniform3f(u.uColor,c[0],c[1],c[2]);
    gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);gl.drawElements(gl.TRIANGLES,m.ni,gl.UNSIGNED_SHORT,0);gl.disable(gl.CULL_FACE)}
  // tia từ camera qua điểm màn hình (px logic)
  function ray(sx,sy){const t=Math.tan(FOV/2);const x=(sx/VWl*2-1)*t*VWl/VHl,y=(1-sy/VHl*2)*t;return{o:[0,CAM_Y,CAM_Z],d:[x,y,-1]}}
  function addQuad(name,hw,hh){const v=new Float32Array([-hw,hh,0,0,0,1,0,0, hw,hh,0,0,0,1,1,0, hw,-hh,0,0,0,1,1,1, -hw,-hh,0,0,0,1,0,1]);
    const ix=new Uint16Array([0,2,1,0,3,2]);let m=meshes[name];if(!m){m=meshes[name]={vb:gl.createBuffer(),ib:gl.createBuffer(),ni:6}}
    gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW)}
  function clearDepth(){gl.clear(gl.DEPTH_BUFFER_BIT)}
  function canvasTex(name,canvas){tex[name]=texFrom(canvas,false)}
  return{init,loadTex,dynTex,canvasTex,begin,draw,outline,clearDepth,M,project,ray,addQuad,get K(){return K},meshes,LIGHT};
})();
