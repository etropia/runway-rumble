import * as T from 'three';
import {ITEMS,COLORS,SKINS,LIPS,EYES,PATTERNS,WALKS,defaultOutfit} from './config.js';
import {buildAvatar,animate,mat,bake,compact,flatten,dispose,jump} from './avatar.js';
const $=s=>document.querySelector(s),store=localStorage;
const Q=new URLSearchParams(location.search).get('quality'),MOBILE=matchMedia('(pointer:coarse)').matches||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent),LOW=Q?Q==='low':MOBILE;
document.body.classList.toggle('touch',MOBILE);
const token=sessionStorage.token||=Math.random().toString(36).slice(2)+Date.now().toString(36);

// ---------- scene ----------
const renderer=new T.WebGLRenderer({antialias:!LOW,powerPreference:'high-performance'});
let ratio=Math.min(devicePixelRatio,LOW?1.25:2);
document.body.prepend(renderer.domElement);
const scene=new T.Scene();scene.background=new T.Color('#f9dbe8');scene.fog=new T.Fog('#f9dbe8',14,30);
const camera=new T.PerspectiveCamera(38,1,.1,60);
const hemi=new T.HemisphereLight('#fff6ef','#c58aa6',1.9);scene.add(hemi);
const backLight=new T.DirectionalLight('#ff9fd0',.7);backLight.position.set(-4,3,-6);scene.add(backLight);
const sun=new T.DirectionalLight('#ffe9c9',1.6);sun.position.set(5,14,7);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=LOW?T.PCFShadowMap:T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false; // static shadows, drawn once
sun.castShadow=true;sun.shadow.mapSize.set(LOW?1024:2048,LOW?1024:2048);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;Object.assign(sun.shadow.camera,{left:-17,right:17,top:14,bottom:-14,far:45});scene.add(sun);
const mesh=(g,c,x,y,z)=>{const m=new T.Mesh(g,mat(c));m.position.set(x,y,z);scene.add(m);return m;};
mesh(new T.BoxGeometry(30,.1,30),'#f4e9f0',0,-.09,0);
mesh(new T.BoxGeometry(2.4,.06,14),'#e2557f',0,-.04,-4);
mesh(new T.BoxGeometry(12,6,.2),'#ffc4dc',0,3,-11.4);
mesh(new T.TorusGeometry(1.5,.2,6,16,Math.PI),'#ffffff',0,2.6,-11);
function many(g,c,n,place){
  const m=new T.InstancedMesh(g,mat(c),n),d=new T.Object3D();
  for(let i=0;i<n;i++){d.position.set(...place(i));d.updateMatrix();m.setMatrixAt(i,d.matrix);}
  scene.add(m);return m;
}
const colAt=y=>i=>[i%2?3.4:-3.4,y,1-(i>>1)*2.4];
many(new T.CylinderGeometry(.2,.24,3.6,10),'#ffffff',12,colAt(1.8));
many(new T.BoxGeometry(.65,.2,.65),'#ffd98a',12,colAt(3.65));
many(new T.IcosahedronGeometry(.55,0),'#57b98a',12,i=>[i%2?4.3:-4.3,1.1,-.2-(i>>1)*2.4]);
const seat=i=>[(i%2?1:-1)*(1.9+(i%4>1?.6:0)),0,-.5-(i>>2)*.9];
const lift=y=>i=>{const p=seat(i);p[1]=y+(i%3)*.05;return p;};
many(new T.ConeGeometry(.28,.8,6),'#8a5a9e',44,lift(.4));
many(new T.IcosahedronGeometry(.17,0),'#6c3f7d',44,lift(.95));
const confetti=['#ffd23f','#e8356d','#2ec4d6'].map(c=>many(new T.PlaneGeometry(.07,.11),c,50,()=>[0,-5,0]));
const bits=Array.from({length:150},()=>[Math.random()*4-2,Math.random()*4,Math.random()*2-1]),dummy=new T.Object3D();

// ---------- dressing studio ----------
const stage=new T.Group();for(const o of scene.children.filter(o=>o.isMesh))stage.add(o);
const studio=new T.Group();scene.add(stage,studio);
const G={box:new T.BoxGeometry(1,1,1),cyl:new T.CylinderGeometry(.5,.5,1,12),cone:new T.ConeGeometry(.5,1,10),ball:new T.IcosahedronGeometry(.5,1),ring:new T.TorusGeometry(.5,.05,6,24)};
function part(p,g,c,x,y,z,sx,sy=sx,sz=sx){const o=new T.Mesh(G[g],mat(c));o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);return o;}
// One baked mesh per item: used for the 3D displays and for the menu pictures.
const hidden=[mat(SKINS[1]),mat('#141217')];
function itemMesh(k,i){
  const o={...defaultOutfit(),skin:1,col:{hair:11,top:3,bottom:10,dress:2,shoes:8,hat:6,acc:2,gloves:10,socks:3,hand:6}};
  if(k==='acc')o.acc=[i];else o[k]=i;
  const g=buildAvatar(o),drop=[];
  if(k!=='face')g.traverse(x=>{if(hidden.includes(x.material))drop.push(x);});
  drop.forEach(x=>x.removeFromParent());
  const out=new T.Group(),root=flatten(k==='face'?g.userData.head:g);out.add(root);
  const box=new T.Box3().setFromObject(out),mid=box.getCenter(new T.Vector3()),sz=box.getSize(new T.Vector3());
  root.position.sub(mid);
  out.userData.size=Math.max(sz.x,sz.y);return out;
}
const meshes={},PICS={},shelf=[],queue=[];
// far-away displays are flat picture cards from one shared sheet, drawn in a single batch
const ATL=24,TILE=64,atlasCv=document.createElement('canvas');atlasCv.width=atlasCv.height=ATL*TILE;
const atlasCtx=atlasCv.getContext('2d'),atlasTex=new T.CanvasTexture(atlasCv);atlasTex.colorSpace=T.SRGBColorSpace;atlasTex.generateMipmaps=false;atlasTex.minFilter=T.LinearFilter;
const farUV=new T.InstancedBufferAttribute(new Float32Array(1152),2),farGeo=new T.PlaneGeometry(1,1);farGeo.setAttribute('uvOff',farUV);
const farMat=new T.MeshBasicMaterial({map:atlasTex,transparent:true,alphaTest:.15,side:T.DoubleSide});
farMat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 uvOff;').replace('#include <uv_vertex>','#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv=uv/24.0+uvOff;\n#endif');};
const far=new T.InstancedMesh(farGeo,farMat,576);far.frustumCulled=false;far.count=0;studio.add(far);
let slotN=0,atlasDirty=false;
const BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const thumbRT=new T.WebGLRenderTarget(128,128,{samples:LOW?0:4}),thumbScene=new T.Scene(),thumbBuf=new Uint8Array(128*128*4),thumbCv=document.createElement('canvas'),thumbCol=new T.Color();
thumbRT.texture.colorSpace=T.SRGBColorSpace;thumbCv.width=thumbCv.height=128;thumbScene.add(new T.HemisphereLight('#ffffff','#d79ab8',2.6));
// menu picture of one item, drawn off-screen with the main renderer
function thumb(x,slot){
  const h=x.userData.size*.56,cam=new T.OrthographicCamera(-h,h,h,-h,.1,10),rt0=renderer.getRenderTarget(),a0=renderer.getClearAlpha();renderer.getClearColor(thumbCol);cam.position.z=4;
  thumbScene.add(x);renderer.setRenderTarget(thumbRT);renderer.setClearColor(0xffffff,0);renderer.clear();renderer.render(thumbScene,cam);
  renderer.readRenderTargetPixels(thumbRT,0,0,128,128,thumbBuf);thumbScene.remove(x);renderer.setRenderTarget(rt0);renderer.setClearColor(thumbCol,a0);
  const c=thumbCv.getContext('2d'),img=c.createImageData(128,128);for(let y=0;y<128;y++)img.data.set(thumbBuf.subarray((127-y)*512,(128-y)*512),y*512);c.putImageData(img,0,0);atlasCtx.clearRect((slot%ATL)*TILE,(slot/ATL|0)*TILE,TILE,TILE);atlasCtx.drawImage(thumbCv,0,0,128,128,(slot%ATL)*TILE,(slot/ATL|0)*TILE,TILE,TILE);atlasDirty=true;return thumbCv.toDataURL();
}
function enqueue(s,front){
  if(s.queued)return;s.queued=true;const n=s.k==='skin'||s.k==='pose'?0:ITEMS[s.k].length,jobs=[...Array(n).keys()].map(i=>[s,i]);
  if(front)queue.unshift(...jobs);else queue.push(...jobs);
}
let queueDirty=false;
function pump(){ // a few items per frame, so the game stays smooth while the catalogue fills in
  const t0=performance.now();
  while(queue.length&&performance.now()-t0<(LOW?4:7)){
    const [s,i]=queue.shift(),k=s.k;
    if(!meshes[k+i]){const x=meshes[k+i]=itemMesh(k,i);x.userData.slot=slotN++;PICS[k+i]=thumb(x,x.userData.slot);}
    if(atlasDirty&&!queue.length){atlasTex.needsUpdate=true;atlasDirty=false;}
    placeItem(s,i);queueDirty=true;
  }
  if(queueDirty&&!queue.length){queueDirty=false;render();}
}
const lodC=[];let lodD=new Float32Array(576);
function lodShelf(t){
  const nearR=LOW?4.5:9,farR=LOW?9.5:0,cap=LOW?6:999;lodC.length=0;
  for(let j=0;j<shelf.length;j++){const o=shelf[j];lodD[j]=Math.hypot(o.position.x-pos.x,o.position.z-pos.z);if(lodD[j]<nearR)lodC.push(j);}
  let lim=nearR;if(lodC.length>cap){lodC.sort((a,b)=>lodD[a]-lodD[b]);lim=lodD[lodC[cap-1]]+.001;}
  for(let j=0;j<shelf.length;j++){
    const o=shelf[j],u=o.userData,d=lodD[j];
    o.visible=d<nearR&&d<=lim;u.y??=o.position.y;
    if(o.visible){o.rotation.y=u.yaw+Math.sin(t*.8+u.i)*.45;o.position.y=u.y+Math.sin(t*2+u.i*.7)*.018;}
    const card=u.slot!==undefined&&!o.visible&&d<farR;
    fd.position.set(o.position.x,u.y,o.position.z);fd.rotation.set(0,u.yaw,0);fd.scale.setScalar(card?u.target*1.12:.0001);fd.updateMatrix();far.setMatrixAt(j,fd.matrix);
  }
  fd.scale.setScalar(1);far.instanceMatrix.needsUpdate=true;
}
function placeItem(s,i,v){
  const sl=s.slots[i];let o;if(!sl)return;
  if(s.k==='skin'){o=new T.Mesh(G.ball,mat(v));o.scale.setScalar(.45);}
  else{const src=meshes[s.k+i];o=src.clone();o.scale.setScalar(Math.min(.6,sl.gap*.9)/src.userData.size);o.userData.target=Math.min(.6,sl.gap*.9);o.userData.slot=src.userData.slot;}
  o.position.set(sl.x,sl.y,sl.z);const keep={target:o.userData.target,slot:o.userData.slot};o.userData={s,i,yaw:Math.atan2(s.nx,s.nz),...keep};studio.add(o);shelf.push(o);o.traverse(q=>{q.userData=o.userData;});
  const j=shelf.length-1;if(keep.slot!==undefined)farUV.setXY(j,(keep.slot%ATL)/ATL,1-((keep.slot/ATL|0)+1)/ATL);farUV.needsUpdate=true;far.count=shelf.length;
}
function label(text,w){
  const cv=document.createElement('canvas');cv.width=256;cv.height=64;
  const x=cv.getContext('2d');x.fillStyle='#7a2a58';x.roundRect(0,0,256,64,30);x.fill();x.fillStyle='#ffe7a8';x.font='600 32px Fredoka,sans-serif';x.textAlign='center';x.fillText(text,128,43);
  const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(cv)}));s.scale.set(w,w/4,1);return s;
}
// ---------- the hotel (baked into a single mesh) ----------
const hotel=new T.Group(),GOLD='#d9a441',solids=[[0,-2,1.7],[-6,2,1.3],[6,2,1.3],[0,5.5,1.5]];
const P=(g,c,x,y,z,sx,sy,sz)=>part(hotel,g,c,x,y,z,sx,sy,sz);
{ // glossy marble floor, painted once
  const cv=document.createElement('canvas');cv.width=cv.height=512;const x=cv.getContext('2d');
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    x.fillStyle=(i+j)%2?'#f8f0ea':'#e3c9d6';x.fillRect(i*128,j*128,128,128);
    x.strokeStyle='#b8909f55';
    for(let v=0;v<3;v++){x.lineWidth=2-v*.6;x.beginPath();let a=i*128+Math.random()*128,b=j*128;x.moveTo(a,b);for(let n=0;n<5;n++){a=Math.min(i*128+128,Math.max(i*128,a+Math.random()*50-25));b+=25.6;x.lineTo(a,b);}x.stroke();}
    x.strokeStyle='#d9a44199';x.lineWidth=2;x.strokeRect(i*128,j*128,128,128);
  }
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(26.4/5.2,18.6/5.2);map.anisotropy=LOW?2:8;
  const f=new T.Mesh(new T.PlaneGeometry(26.4,18.6),new T.MeshPhongMaterial({map,shininess:90,specular:'#776666'}));
  f.rotation.x=-Math.PI/2;f.position.set(0,-.02,-1);f.receiveShadow=true;studio.add(f);
}
P('box','#9d1f4a',0,-.015,-1,2.6,.02,17);
for(const [x,w] of [[-13.2,.3],[13.2,.3]])P('box','#f6d5e3',x,2.2,-1,w,4.4,18.4);
P('box','#f6d5e3',0,2.2,-10.2,26.6,4.4,.3);
for(const y of [.12,3.5,4.35]){P('box',GOLD,0,y,-10,26.2,.1,.1);for(const x of [-13,13])P('box',GOLD,x,y,-1,.1,.1,18);}
for(const x of [-7.8,-2.6,2.6,7.8]){P('cyl','#ffffff',x,2.2,-9.8,.5,4.4,.5);P('box',GOLD,x,4.2,-9.8,.8,.25,.8);P('box',GOLD,x,.15,-9.8,.8,.3,.8);}
for(let x=-10.4;x<=10.4;x+=5.2){P('box','#bfe3ff',x,3.95,-10,2.4,.55,.05);P('box','#c73c6c',x-1.5,3.9,-9.95,.4,.8,.15);P('box','#c73c6c',x+1.5,3.9,-9.95,.4,.8,.15);}
for(const [x,z] of [[0,-2],[-7,-5],[7,-5],[-7,4],[7,4]]){P('cyl',GOLD,x,4.6,z,.05,1,.05);for(const [r,y] of [[1.3,4],[.8,4.3]]){part(hotel,'ring',GOLD,x,y,z,r).rotation.x=1.57;for(let i=0;i<10;i++){const a=i*.628;P('ball','#fff6c9',x+Math.cos(a)*r/2,y+.14,z+Math.sin(a)*r/2,.13);P('cone','#e8f7ff',x+Math.cos(a)*r/2,y-.16,z+Math.sin(a)*r/2,.08,.22,.08);}}}
// fountain
P('cyl',GOLD,0,.22,-2,3,.45,3);P('cyl','#8fd8ee',0,.46,-2,2.7,.06,2.7);P('cyl','#ffffff',0,.9,-2,.35,.9,.35);P('cyl',GOLD,0,1.35,-2,1.2,.12,1.2);P('ball','#8fd8ee',0,1.65,-2,.45);
// lounges
for(const x of [-6,6]){P('cyl','#7a2a58',x,.012,2,4,.02,4);P('box','#c73c6c',x,.35,2.5,2.2,.4,.8);P('box','#c73c6c',x,.8,2.85,2.2,.7,.22);for(const s of [-1,1])P('box','#a82c58',x+s*1.15,.6,2.5,.22,.6,.85);for(const s of [-.6,.6])P('ball','#ffd3e8',x+s,.72,2.6,.45,.4,.2);P('cyl',GOLD,x,.4,1.2,.9,.07,.9);P('cyl',GOLD,x,.2,1.2,.1,.4,.1);P('ball','#ff9ec4',x,.6,1.2,.28);}
// reception desk
P('box','#7a2a58',0,.55,5.5,3,1.1,.8);P('box',GOLD,0,1.14,5.5,3.2,.1,1);P('ball',GOLD,.8,1.32,5.5,.3);
// palms
for(const [x,z] of [[-11.8,-8.8],[11.8,-8.8],[-11.8,7],[11.8,7],[-2.2,-8.6],[2.2,-8.6]]){P('cyl',GOLD,x,.3,z,.7,.6,.7);P('cyl','#8a6242',x,1.2,z,.14,1.4,.14);for(let i=0;i<7;i++){const a=i*.9;part(hotel,'ball','#3f9d6c',x+Math.cos(a)*.45,1.95,z+Math.sin(a)*.45,1,.12,.28).rotation.set(0,-a,-.35);}}
// vanity mirrors behind the makeup station
for(let i=-1;i<=1;i++){const x=-5.2+i*1.5;P('box',GOLD,x,3,-10,1.2,.95,.08);P('box','#cfefff',x,3,-9.94,1.05,.8,.04);for(let b=0;b<6;b++)P('ball','#fff6c9',x-.6+b*.24,3.52,-9.9,.1);}
// k, title, wall position, direction out of the wall
const STATIONS=[['hair','Hair salon',-9,-10,0,1],['face','Makeup suite',-3,-10,0,1],['top','Tops',3,-10,0,1],['bottom','Bottoms',9,-10,0,1],
  ['socks','Socks',-13,-6,1,0],['gloves','Gloves',-13,0,1,0],['skin','Spa: skin tone',-13,5.5,1,0],['dress','Gown gallery',13,-1.5,-1,0],
  ['shoes','Shoe pavilion',-18,17,1,0],['hat','Hat garden',18,17,-1,0],['acc','Jewel pavilion',-13,32,0,-1],['pose','Photo stage',0,33,0,-1],['hand','Toy corner',13,32,0,-1]].map(([k,name,x,z,nx,nz])=>({k,name,x,z,nx,nz}));
for(const s of STATIONS){
  const list=s.k==='skin'?SKINS:s.k==='pose'?[]:ITEMS[s.k].slice(0,32),rows=list.length>18?4:3,cols=Math.ceil(list.length/rows),gap=Math.min(.68,4.1/Math.max(1,cols-1)),tx=s.nz,tz=-s.nx;
  list.forEach((v,i)=>{
    const col=i%cols,row=i/cols|0,d=(col-(cols-1)/2)*gap,out=.95-row*.2,y=.72+row*(rows>3?.62:.82),x=s.x+tx*d+s.nx*out,z=s.z+tz*d+s.nz*out;
    part(hotel,'cyl','#ffffff',x,y-.36,z,.5,.05,.5);part(hotel,'cyl',GOLD,x,y-.4,z,.54,.03,.54);
    (s.slots||(s.slots=[]))[i]={x,y,z,gap};
    if(s.k==='skin')placeItem(s,i,v);
  });
  P('cyl',GOLD,s.x+s.nx*2,.005,s.z+s.nz*2,1.5,.02,1.5);P('cyl','#ffc4dc',s.x+s.nx*2,.012,s.z+s.nz*2,1.3,.02,1.3);
  const tag=label(s.name,1.9);tag.position.set(s.x+s.nx*.6,3.15,s.z+s.nz*.6);studio.add(tag);
}
[...STATIONS].sort((a,b)=>Math.hypot(a.x,a.z-2)-Math.hypot(b.x,b.z-2)).forEach(s=>enqueue(s));
// roof, front wall and side-wall height
P('box','#fff3ea',0,5.15,-1,26.6,.2,18.8);
for(const s of [-1,1])P('box','#f6d5e3',s*7.9,2.55,8.25,10.8,5.1,.3);P('box','#f6d5e3',0,4.35,8.25,5,1.5,.3);P('box','#f6d5e3',0,4.75,-10.2,26.6,.7,.3);
for(const x of [-13.2,13.2])P('box','#f6d5e3',x,4.75,-1,.3,.7,18.4);
for(let x=-13;x<=13;x+=5.2)P('box',GOLD,x,5,-1,.15,.1,18.4);
for(let z=-10;z<=8;z+=4.5)P('box',GOLD,0,5,z,26.4,.1,.15);
for(let x=-10.4;x<=10.4;x+=5.2)for(let z=-7.7;z<=6;z+=4.5)P('cyl','#fffbe0',x,5.02,z,.55,.05,.55);
// front entrance, windows and paintings

P('box',GOLD,0,3.1,8.05,3.2,.2,.15);
for(const x of [-9.5,-4.5,4.5,9.5]){P('box',GOLD,x,2.7,8.08,2.2,2,.08);P('box','#bfe3ff',x,2.7,8.02,2,1.8,.05);P('box','#ffffff',x,2.7,7.98,.08,1.8,.03);for(const s of [-1,1])P('box','#c73c6c',x+s*1.3,2.6,7.95,.4,2.4,.15);}
for(const x of [-7,-2.4,2.4,7]){P('box',GOLD,x,2.2,8.06,1,1.3,.08);P('box','#8ec6b0',x,2.2,8,.85,1.15,.04);P('ball','#ff9ec4',x,2.25,7.97,.45,.55,.05);}
// furniture
function piece(x,z,turn,r){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=turn;hotel.add(g);if(r)solids.push([x,z,r]);return (...a)=>part(g,...a);}
function chair(x,z,turn,c){const p=piece(x,z,turn,.35);p('box',c,0,.46,0,.5,.12,.5);p('box',c,0,.85,-.22,.5,.7,.09);p('box','#fff3ea',0,.54,.02,.42,.07,.4);for(const a of [-.24,.24]){p('cyl',GOLD,a,.87,-.22,.05,.76,.05);p('ball',GOLD,a,1.27,-.22,.1);}p('ball',GOLD,0,.95,-.16,.08);for(const a of [-.2,.2])for(const b of [-.2,.2])p('cyl',GOLD,a,.2,b,.06,.42,.06);}
function sofa(x,z,turn,c){const p=piece(x,z,turn,1.1);p('box',c,0,.35,0,2,.4,.8);p('box',c,0,.8,-.34,2,.7,.2);for(let i=-3;i<=3;i++)for(const y of [.78,.98])p('ball',GOLD,i*.26+(y>.9?.13:0),y,-.23,.05);p('box',GOLD,0,.17,.4,2.1,.05,.05);for(const s of [-1,1]){p('box',c,s*1.05,.55,0,.2,.6,.85);p('ball','#fff3ea',s*.6,.72,-.12,.45,.4,.2);p('cyl',GOLD,s*.9,.08,.25,.1,.18,.1);}}
function table(x,z){const p=piece(x,z,0,.55);p('cyl','#ffffff',0,.75,0,1,.07,1);p('cyl',GOLD,0,.72,0,1.06,.03,1.06);for(const s of [-1,1]){p('cyl','#ffd3e8',s*.3,.8,-.1,.24,.02,.24);p('cyl','#ffffff',s*.3,.85,-.1,.09,.09,.09);}p('cyl',GOLD,0,.38,0,.1,.72,.1);p('cyl',GOLD,0,.03,0,.6,.06,.6);p('cyl','#8ec6b0',0,.93,0,.18,.3,.18);for(let i=0;i<5;i++)p('ball',i%2?'#e8356d':'#ffd23f',Math.cos(i*1.26)*.11,1.14+(i%2)*.06,Math.sin(i*1.26)*.11,.14);p('cyl','#ff9ec4',.28,.84,.15,.12,.14,.12);}
function plant(x,z,k){const p=piece(x,z,k,.4);p('cyl',k%2?GOLD:'#ffffff',0,.28,0,.55,.56,.55);if(k%3){for(let i=0;i<9;i++)p('ball',i%2?'#3f9d6c':'#57b98a',Math.cos(i*2.4)*.22,.7+i*.08,Math.sin(i*2.4)*.22,.4,.3,.4);}else{p('cyl','#8a6242',0,1,0,.12,1,.12);for(let i=0;i<14;i++)p('ball',i%4?'#3f9d6c':'#ff9ec4',Math.cos(i*2.4)*.35,1.55+(i%5)*.12,Math.sin(i*2.4)*.35,.42);}}
for(const [x,z,c] of [[-5,-4.6,'#c73c6c'],[5,-4.6,'#7a2a58'],[-8.6,0,'#8ec6b0'],[8.6,0,'#c73c6c'],[-7.6,5.2,'#7a2a58'],[7.6,5.2,'#8ec6b0']]){table(x,z);chair(x-1,z,Math.PI/2,c);chair(x+1,z,-Math.PI/2,c);}
for(const [x,c] of [[-10,'#8ec6b0'],[-4.4,'#c73c6c'],[4.4,'#c73c6c'],[10,'#8ec6b0']])sofa(x,7.2,Math.PI,c);
[[-12.3,-8.9],[12.3,-8.9],[-12.3,7.3],[12.3,7.3],[-7.8,-7.6],[7.8,-7.6],[-2.6,-6.2],[2.6,-6.2],[-12.3,.1],[12.3,.1],[-12.3,-4.4],[12.3,4.1],[-2.2,7.4],[2.2,7.4],[-3.4,2.8],[3.4,2.8]].forEach(([x,z],i)=>plant(x,z,i));
for(const s of STATIONS){
  const n=s.k==='skin'?SKINS.length:s.k==='pose'?8:ITEMS[s.k].length,w=T.MathUtils.clamp(Math.ceil(n/(n>18?4:3))*.68+.5,2.8,s.nz?4.5:4);
  const g=new T.Group();g.position.set(s.x,0,s.z);g.rotation.y=Math.atan2(s.nx,s.nz);hotel.add(g);
  const off=s.nz?.18:.03;
  part(g,'box','#8b3a68',0,1.5,off,w,2.7,.04);
  for(const a of [-1,1])part(g,'box',GOLD,a*w/2,1.45,off+.05,.1,2.9,.1);
  part(g,'box',GOLD,0,2.88,off+.05,w+.1,.1,.1);part(g,'box','#fff3ea',0,.1,off+.06,w,.2,.12);
  const arch=new T.Mesh(new T.TorusGeometry(w/2,.06,6,24,Math.PI),mat(GOLD));arch.position.set(0,2.9,off+.05);arch.scale.y=1.4/w;g.add(arch);
}
for(const [x,z] of [[-5,-4.6],[5,-4.6],[-8.6,0],[8.6,0],[-7.6,5.2],[7.6,5.2]]){P('cyl',GOLD,x,-.012,z,3,.012,2.4);P('cyl','#d77aa6',x,-.006,z,2.8,.012,2.2);}
for(const x of [-10,-6,-4.4,4.4,6,10]){const z=Math.abs(x)===6?2.5:7.2,c=Math.abs(x)===10?'#a9dcc6':'#dc5585';
  for(const [dx,y,dz,len,r] of [[0,.62,0,1.4,.17],[0,1.13,Math.abs(x)===6?.35:.34,1.7,.14]]){const o=new T.Mesh(new T.CapsuleGeometry(r,len,4,10),mat(c));o.rotation.z=Math.PI/2;o.position.set(x+dx,y,z+dz);hotel.add(o);}}
function radial(stops){const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);stops.forEach((c,i)=>g.addColorStop(i,c));x.fillStyle=g;x.fillRect(0,0,64,64);return new T.CanvasTexture(cv);}
const shadowMat=new T.MeshBasicMaterial({map:radial(['#3a0d2a88','#3a0d2a00']),transparent:true,depthWrite:false}),flat=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const blobs=new T.InstancedMesh(flat,shadowMat,solids.length),d=new T.Object3D();
solids.forEach(([x,z,r],i)=>{d.position.set(x,.004,z);d.scale.setScalar(r*3);d.updateMatrix();blobs.setMatrixAt(i,d.matrix);});studio.add(blobs);
const myShadow=new T.Mesh(flat,shadowMat);myShadow.position.y=.008;studio.add(myShadow);
const halo=new T.SpriteMaterial({map:radial(['#ffe9a82a','#ffe9a800']),blending:T.AdditiveBlending,depthWrite:false});
for(const [x,z] of [[0,-2],[-7,-5],[7,-5],[-7,4],[7,4]]){const o=new T.Sprite(halo);o.position.set(x,4.15,z);o.scale.set(2.8,1.8,1);studio.add(o);}
const drops=new T.InstancedMesh(new T.IcosahedronGeometry(.035,0),new T.MeshBasicMaterial({color:'#e4fbff'}),60);drops.frustumCulled=false;studio.add(drops);
function ambience(t){
  for(let i=0;i<60;i++){const k=(t*.8+i*.137)%1,a=(i%12)*.524,r=.15+k*1.05;d.position.set(Math.cos(a)*r,1.85+k-2.3*k*k,-2+Math.sin(a)*r);d.scale.setScalar(1);d.updateMatrix();drops.setMatrixAt(i,d.matrix);}
  drops.instanceMatrix.needsUpdate=true;myShadow.position.x=pos.x;myShadow.position.z=pos.z;
}
{ // grand piano
  const g=new T.Group();g.position.set(3.4,0,4.9);g.rotation.y=-.5;hotel.add(g);solids.push([3.4,4.9,1]);
  const q=(k,c,...v)=>part(g,k,c,...v);
  q('cyl','#2a1424',0,.92,-.25,1.3,.3,1.3);q('box','#2a1424',0,.92,.25,1.3,.3,.7);q('box','#2a1424',0,.84,.7,1.3,.08,.3);
  q('box','#fff8f0',0,.9,.72,1.18,.04,.2);for(let i=0;i<14;i++)if(i%7!==2&&i%7!==6)q('box','#1a0b12',-.52+i*.08,.93,.67,.04,.04,.11);
  for(const [x,z] of [[-.55,.5],[.55,.5],[0,-.7]])q('cyl',GOLD,x,.4,z,.1,.8,.1);
  q('box','#2a1424',-.25,1.4,-.3,1.1,.04,1).rotation.z=.6;q('box','#c73c6c',0,.45,1.2,.8,.14,.35);for(const x of [-.3,.3])q('cyl',GOLD,x,.2,1.2,.07,.4,.07);
}
for(let i=0;i<=26;i++){const t=i/26*Math.PI,cols=['#ff5fac','#fff3ea','#c9b6ff','#ffd257'];
  for(let j=0;j<2;j++)P('ball',cols[(i+j)%4],Math.cos(t)*(2.1+j*.14),Math.sin(t)*3.3+j*.12,6.4+(j-.5)*.28,.42,.46,.42);}
const gp=(p,x,y,z)=>{const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;};
function makeCat(c,c2,socks,eye){
  const root=new T.Group(),body=gp(root,0,.3,0),q=(p,k,col,x,y,z,sx,sy,sz)=>part(p,k,col,x,y,z,sx,sy,sz),u={j:{},ph:0,pp:Math.random()*6,state:'walk',until:0,yaw:0,eyes:[],ears:[],tail:[],legs:[]};
  q(body,'ball',c,0,0,-.02,.27,.25,.5);q(body,'ball',c,0,.01,.2,.28,.27,.28);q(body,'ball','#fff3ea',0,-.07,.08,.18,.1,.36);
  for(let i=0;i<3;i++)q(body,'ball',c2,0,.115,-.12+i*.14,.1,.03,.07);
  const neck=gp(body,0,.1,.32),head=gp(neck,0,.05,.04);u.neck=neck;u.head=head;u.body=body;
  q(head,'ball',c,0,0,0,.3,.26,.27);q(head,'ball','#fff3ea',0,-.055,.1,.15,.1,.1);q(head,'ball','#ff8fb0',0,-.025,.155,.042,.03,.03);
  for(const s of [-1,1]){
    const ear=gp(head,s*.09,.115,0);q(ear,'cone',c,0,.05,0,.1,.13,.07);q(ear,'cone','#ff9fb8',0,.045,.02,.055,.08,.04);u.ears.push(ear);
    const e=gp(head,s*.07,.03,.12);q(e,'ball','#fff8f0',0,0,0,.062,.064,.03);q(e,'ball',eye,0,0,.008,.05,.056,.03);q(e,'ball','#1a0b12',0,0,.016,.022,.05,.02);q(e,'ball','#fff',s*.008,.012,.024,.012,.012,.01);u.eyes.push(e);
    q(head,'ball',c,s*.12,-.04,.06,.1,.08,.1);
    for(let w=0;w<3;w++)q(head,'box','#ffffff',s*.15,-.05+w*.018,.12,.16,.004,.004).rotation.z=s*(.14-w*.14);
  }
  const leg=(x,z,big)=>{const hip=gp(body,x,-.07,z),low=gp(hip,0,-.13,0);q(hip,'cyl',c,0,-.065,0,big?.09:.065,.15,big?.09:.065);q(low,'cyl',c,0,-.06,0,.05,.13,.05);q(low,'ball',socks,0,-.13,.022,.075,.05,.1);return {hip,low};};
  u.legs=[leg(-.09,.2,0),leg(.09,.2,0),leg(-.09,-.2,1),leg(.09,-.2,1)];
  let p=gp(body,0,.05,-.3);p.rotation.x=-1.25;u.tailBase=p;
  for(let i=0;i<8;i++){const s=gp(p,0,i?.07:0,0);q(s,'cyl',i>5?c2:c,0,.035,0,.062-i*.004,.075,.062-i*.004);u.tail.push(s);p=s;}
  q(p,'ball',c2,0,.075,0,.045);
  compact(root);root.scale.setScalar(1.15);root.userData=u;studio.add(root);return root;
}
const cats=[makeCat('#f2a65a','#c9792f','#fff3ea','#7fd14a'),makeCat('#4a3b47','#2f2430','#fff3ea','#e8c840')];
const turnA=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
function pets(t,dt){
  cats.forEach((cat,i)=>{
    const d=cat.userData,J=d.j,k=1-Math.exp(-7*dt),tune=(n,v,r=7)=>(J[n]=(J[n]||0)+(v-(J[n]||0))*(1-Math.exp(-r*dt))),cx=(i?6:-6)+Math.cos(d.pp)*3,cz=-2.4+Math.sin(d.pp)*1.9;
    const close=Math.hypot(pos.x-cx,pos.z-cz)<1.15&&S?.phase==='dress';
    if(close&&d.state!=='pet'){d.state='pet';beep(900,.05);}
    else if(!close&&d.state==='pet'){d.state='walk';d.until=t+5+Math.random()*4;}
    else if(t>d.until&&d.state!=='pet'){
      if(d.state==='walk'){d.state=['sit','groom','sleep','stretch','sit'][Math.random()*5|0];d.until=t+(d.state==='sleep'?9:d.state==='stretch'?2.6:4+Math.random()*3);}
      else{d.state='walk';d.until=t+7+Math.random()*6;}
    }
    const st=d.state,walk=st==='walk';
    if(walk){d.pp+=dt*.23;d.ph+=dt*7.5;}
    const nx=(i?6:-6)+Math.cos(d.pp)*3,nz=-2.4+Math.sin(d.pp)*1.9;
    cat.position.set(nx,0,nz);
    d.yaw=turnA(d.yaw,st==='pet'?Math.atan2(pos.x-nx,pos.z-nz):Math.atan2(-Math.sin(d.pp)*3,Math.cos(d.pp)*1.9),walk||st==='pet'?k:0);cat.rotation.y=d.yaw;
    const sit=st==='sit'||st==='groom'||st==='pet',sleep=st==='sleep',stretch=st==='stretch';
    const lick=st==='groom'?Math.sin(t*9)*.07:0;
    d.body.position.y=.3+tune('by',sleep?-.14:sit?-.05:stretch?-.02:Math.abs(Math.sin(d.ph))*.025);
    d.body.rotation.x=tune('bx',sit?-.62:stretch?.45:walk?Math.sin(d.ph*2)*.03:0);
    d.body.scale.y=1+(sleep?Math.sin(t*2.2)*.03:Math.sin(t*1.6)*.008);
    d.body.position.x=st==='pet'?Math.sin(t*55)*.002:0;
    d.neck.rotation.x=tune('nx',sleep?.7:st==='groom'?.8+lick:st==='pet'?-.55:stretch?-.5:walk?-.05:-.1);
    d.neck.rotation.y=tune('ny',sleep?1.1:st==='groom'?.5:walk?Math.sin(t*.9)*.15:Math.sin(t*.5+i)*.25);
    d.neck.rotation.z=tune('nz',st==='pet'?.25:0);
    d.legs.forEach((l,n)=>{
      const front=n<2,ph=d.ph+[0,Math.PI,Math.PI,0][n],raise=st==='groom'&&n===1;
      const hip=walk?Math.sin(ph)*.55:sleep?(front?-.9:1.25):sit?(front?.6:-.95):stretch?(front?-1.2:.1):0,
        low=walk?Math.max(0,Math.cos(ph))*1.0:sleep?2.3:sit?(front?0:1.95):0;
      l.hip.rotation.x=tune('h'+n,raise?-1.7:hip,10);l.low.rotation.x=tune('l'+n,raise?-1.6+lick*3:low,10);
    });
    d.tail.forEach((s,n)=>{
      const wave=st==='pet'?.5:walk?.2:sit?.12:.05,curl=sleep?.28:sit?.04:.06;
      s.rotation.x=tune('tx'+n,curl);s.rotation.y=tune('ty'+n,sleep?.4:Math.sin(t*(st==='pet'?7:2.2)-n*.7)*wave,6);
    });
    d.tailBase.rotation.x=tune('tb',sleep?-1.6:sit?-1.9:-1.4);
    const blink=(t+i*1.7)%4<.13,happy=st==='pet'||sleep;
    d.eyes.forEach(e=>e.scale.y=tune('ey',happy||blink?.12:1,25)||1);
    d.ears.forEach((e,n)=>e.rotation.z=(n?-1:1)*(Math.sin(t*1.3+i*3)>.97?.5:.05)+(st==='pet'?(n?1:-1)*.25:0));
    if(st==='pet'&&(d.love=(d.love||0)-dt)<0){d.love=.8;love(nx,nz);}
  });
}
{ // the garden
  const g=new T.Group();studio.add(g);const Q=(k,c,...v)=>part(g,k,c,...v);
  Q('box','#8fce8a',0,-.09,22,46,.1,27);Q('box','#efe0d2',0,-.035,21,4,.02,25);Q('box','#efe0d2',0,-.036,17,36,.02,3);Q('box','#efe0d2',0,-.037,29,30,.02,3);
  for(let x=-22;x<=22;x+=2){Q('ball','#3f9d6c',x,.6,35.2,2.3,1.6,1.4);}
  for(const s of [-1,1])for(let z=9;z<=34;z+=2)Q('ball','#3f9d6c',s*22.6,.6,z,1.4,1.6,2.3);
  const solid=(x,z,r)=>solids.push([x,z,r]);
  for(const [x,z] of [[-9,12],[9,12],[-20,11],[20,11],[-19,25],[19,25],[-7,30],[7,30],[-20,33],[20,33]]){Q('cyl','#8a6242',x,.9,z,.35,1.8,.35);Q('ball','#57b98a',x,2.4,z,2.2,1.8,2.2);Q('ball','#ff9ec4',x+.5,2.9,z+.3,1,.9,1);solid(x,z,.5);}
  for(const s of [-1,1]){ // swimming pool and flower beds
    Q('box','#ffffff',s*9,.12,22.5,7,.3,6);Q('box','#59c7e6',s*9,.28,22.5,6.2,.02,5.2);solid(s*9,22.5,3.4);
    for(let i=0;i<14;i++)Q('ball',['#e8356d','#ffd257','#c9b6ff'][i%3],s*(3+i*.45),.18,13.5+(i%2)*.3,.35);
  }
  for(let i=0;i<8;i++){const t=i*.785;Q('cyl','#ffffff',Math.cos(t)*2.6,1.5,23+Math.sin(t)*2.6,.18,3,.18);}
  Q('cone','#ff8fc0',0,3.8,23,6.6,1.7,6.6);Q('ball','#ffd257',0,4.75,23,.5);Q('cyl','#efe0d2',0,.01,23,5.6,.08,5.6);
  for(const [x,z] of [[-5,19],[5,19],[-5,27],[5,27]]){Q('box','#c98f5a',x,.45,z,1.8,.12,.55);Q('box','#c98f5a',x,.85,z+.25,1.8,.5,.1);for(const s of [-.75,.75])Q('box','#6b4a32',x+s,.22,z,.12,.45,.5);solid(x,z,.9);}
  for(const z of [11,19,27])for(const x of [-2.6,2.6]){Q('cyl','#4a3b47',x,1.2,z,.1,2.4,.1);Q('ball','#fff0c4',x,2.55,z,.38);}
  for(const s of STATIONS.filter(s=>s.z>8)){const w=Q('box','#ffc4dc',s.x-s.nx*.25,1.7,s.z-s.nz*.25,s.nz?5.2:.3,3.5,s.nz?.3:5.2);Q('box','#ff5fac',w.position.x,3.55,w.position.z,s.nz?5.6:.9,.25,s.nz?.9:5.6);solid(s.x-s.nx*.2,s.z-s.nz*.2,1.2);}
  studio.add(bake(g));studio.remove(g);
}
// lamps, windows and ceiling glow (unlit); everything else gets soft shading towards the floor
const glow=new T.Group(),bright=['#fff6c9','#fffbe0','#fff3ea','#bfe3ff'].map(c=>mat(c));
for(const o of [...hotel.children])if(bright.includes(o.material))glow.add(o);
const lamps=bake(glow);lamps.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});studio.add(lamps);
const solid=bake(hotel),P3=solid.geometry.attributes.position,C3=solid.geometry.attributes.color;
for(let i=0;i<P3.count;i++){const f=.72+.28*Math.sqrt(T.MathUtils.clamp(P3.getY(i)/2.4,0,1));C3.setXYZ(i,C3.getX(i)*f,C3.getY(i)*f,C3.getZ(i)*f);}
studio.add(solid);solid.castShadow=solid.receiveShadow=true;for(const o of shelf)o.castShadow=true;
const lamps3=[],pool=new T.MeshBasicMaterial({map:radial(['#ffc47a55','#ffc47a00']),transparent:true,blending:T.AdditiveBlending,depthWrite:false});
for(const [x,z] of [[0,-2],[-7,-5],[7,-5],[-7,4],[7,4]]){const l=new T.PointLight('#ffc184',7.5,11,1.5);l.position.set(x,3.7,z);lamps3.push(l);studio.add(l);const o=new T.Mesh(flat,pool);o.position.set(x,.012,z);o.scale.setScalar(6);studio.add(o);}
if(LOW)lamps3.forEach(l=>l.visible=false);
for(const x of [-7.8,-2.6,2.6,7.8]){P2(x,-9.5);}
function P2(x,z){const o=new T.Sprite(halo);o.position.set(x,2.7,z);o.scale.set(1.3,1.6,1);studio.add(o);const b=new T.Mesh(G.ball,new T.MeshBasicMaterial({color:'#fff0c4'}));b.position.set(x,2.7,z-.02);b.scale.setScalar(.16);studio.add(b);}
// ---------- other players in the hotel ----------
let jumps=0,demo=0,emotesOpen=false;
function doJump(){if(S?.phase==='dress'&&avatar&&jump(avatar)){jumps++;beep(520,.1);setTimeout(()=>beep(330,.06),480);}}
const peers=new Map(),EMOTE=[false,3,1,9,4,false,'clap','bow','laugh','hug','five','sway','piano','kiss','bonk','dizzy'];let emote=0,emoteEnd=0,sent=0;
function peer(id){let q=peers.get(id);if(!q){q={root:new T.Group(),x:0,z:2,f:0,tx:0,tz:2,tf:0,v:0,e:0,dirty:true,o:null};const n=S?.players.find(p=>p.id===id)?.name||'Friend',tag=label(n,1.1);tag.position.y=2.5;q.root.add(tag);studio.add(q.root);peers.set(id,q);}return q;}
function peerMsg(m){const q=peer(m.id);if(m.t==='look'){q.o=m.o;q.dirty=true;}else {Object.assign(q,{tx:m.x,tz:m.z,tf:m.f,v:m.v,e:m.e});if(q.j!==undefined&&m.j!==q.j&&q.g)jump(q.g);q.j=m.j;}}
function dropPeer(id){const q=peers.get(id);if(q){q.root.traverse(o=>{if(o.isSprite)o.material.map?.dispose();});dispose(q.root);studio.remove(q.root);peers.delete(id);}}
function clearPeers(){for(const id of [...peers.keys()])dropPeer(id);}
function startEmote(n){if(S?.phase==='dress'){emote=n;emoteEnd=performance.now()+(n===14?2200:n>=9?6000:3500);beep(660+n*80);}}
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const n={1:1,2:2,3:3,4:4,6:6,7:7,8:8,9:9,0:10,'-':11,q:13,e:14}[e.key];if(n)startEmote(n);if(e.code==='Space'){e.preventDefault();document.activeElement?.blur();if(!e.repeat)doJump();}});
$('#emotes').onclick=e=>{const n=+e.target.dataset.e;if(n===5)doJump();else if(n){startEmote(n);emotesOpen=false;}};
const glyph=(ch)=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.font='48px serif';x.textAlign='center';x.fillText(ch,32,50);return new T.SpriteMaterial({map:new T.CanvasTexture(c),depthWrite:false});};
const loveMat=glyph('💖'),loves=Array.from({length:24},()=>{const o=new T.Sprite(loveMat);o.scale.setScalar(.28);o.visible=false;o.life=0;scene.add(o);return o;});
let nextLove=0;
function love(x,z){const o=loves.find(o=>!o.visible);if(o){o.visible=true;o.life=0;o.position.set(x+Math.random()*.5-.25,1.9,z+.2);}}
// ---------- the fashion show ----------
stage.children.filter(o=>!confetti.includes(o)).forEach(o=>stage.remove(o));
const set=new T.Group(),basic=c=>new T.MeshBasicMaterial({color:c}),box3=(c,x,y,z,w,h,d,p=set)=>part(p,'box',c,x,y,z,w,h,d);
box3('#1a0f26',0,-.65,-2,24,.1,22);
const gloss=new T.MeshPhongMaterial({color:'#3a1b4d',shininess:120,specular:'#ff9ed2'});
for(const [g,x,z] of [[new T.BoxGeometry(2.6,.55,11),0,-4.5],[new T.CylinderGeometry(2.3,2.3,.55,40),0,.6]]){const o=new T.Mesh(g,gloss);o.position.set(x,-.295,z);stage.add(o);}
const led=basic('#ff4fa8');for(const x of [-1.31,1.31]){const o=new T.Mesh(G.box,led);o.position.set(x,-.02,-5.8);o.scale.set(.06,.06,8.4);stage.add(o);}
const rim=new T.Mesh(new T.TorusGeometry(2.3,.04,6,48),led);rim.rotation.x=Math.PI/2;rim.position.set(0,-.02,.6);stage.add(rim);
for(let i=0;i<34;i++){const x=-8.2+i*.5;part(set,'cyl',i%2?'#8b1e4f':'#a8285f',x,2.2,-10.8-(i%2)*.12,.56,5.8,.3);}
for(const x of [-7.5,7.5])for(let i=0;i<24;i++)part(set,'cyl',i%2?'#5c1740':'#75204f',x,2.2,-10.5+i*.65,.3,5.8,.72);
for(const z of [-8,-4,0]){box3('#c9c4d8',0,4.9,z,15,.08,.08);for(const x of [-3.5,0,3.5])part(set,'cyl','#22202c',x,4.7,z,.35,.35,.35);}
box3('#d9a441',0,2.45,-10.45,6.4,3.4,.1);
const sc=document.createElement('canvas');sc.width=1024;sc.height=512;const screenTex=new T.CanvasTexture(sc);screenTex.colorSpace=T.SRGBColorSpace;
const screen=new T.Mesh(new T.PlaneGeometry(6.1,3.1),new T.MeshBasicMaterial({map:screenTex}));screen.position.set(0,2.45,-10.36);stage.add(screen);
let screenKey='';
function paint(a,b){
  if(a+b===screenKey)return;screenKey=a+b;const x=sc.getContext('2d'),g=x.createLinearGradient(0,0,1024,512);g.addColorStop(0,'#5b1a7a');g.addColorStop(1,'#e8398a');
  x.fillStyle=g;x.fillRect(0,0,1024,512);x.fillStyle='#ffffff33';for(let i=0;i<120;i++)x.fillRect((i*173)%1024,(i*97)%512,5,5);
  x.textAlign='center';x.fillStyle='#ffe7a8';x.font='600 54px Fredoka,sans-serif';x.fillText(a,512,150,940);x.fillStyle='#fff';x.font='600 130px Fredoka,sans-serif';x.fillText(b,512,330,940);screenTex.needsUpdate=true;
}
stage.add(bake(set));
const beamMat=new T.MeshBasicMaterial({color:'#ffd6f2',transparent:true,opacity:.07,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}),cone=new T.ConeGeometry(1,5,20,1,true).translate(0,-2.5,0);
const beams=[-1,1].flatMap(s=>[-8,-4,0].map(z=>{const o=new T.Mesh(cone,beamMat);o.position.set(s*3.5,4.7,z);stage.add(o);return o;}));
const spot=new T.SpotLight('#fff2dd',60,16,.42,.6,1.3);stage.add(spot,spot.target);
// audience: four instanced meshes for the whole crowd
const fans=Array.from({length:80},(_,i)=>{const s=i%2?1:-1,row=(i>>1)%4;return {x:s*(2.55+row*.7+Math.random()*.15),z:-9+Math.floor(i/8)*1.05+Math.random()*.3,y:-.6+row*.16,p:Math.random()*6};});
const crowd=[[new T.CapsuleGeometry(.19,.32,3,8),['#c73c6c','#3a6ff7','#8e5be8','#2ec4d6','#ffd23f','#3bb273']],[new T.IcosahedronGeometry(.16,2),SKINS.slice(1)],[new T.SphereGeometry(.18,10,6,0,Math.PI*2,0,Math.PI*.55),['#23202b','#7b4b32','#ffd23f','#e8356d']],[new T.CapsuleGeometry(.045,.34,2,6),SKINS.slice(1)]].map(([g,cols],j)=>{
  const im=new T.InstancedMesh(g,new T.MeshLambertMaterial(),j===3?160:80),c=new T.Color();im.frustumCulled=false;
  for(let i=0;i<im.count;i++)im.setColorAt(i,c.set(cols[(j===3?i>>1:i)%cols.length]));stage.add(im);return im;});
const fd=new T.Object3D(),flashMat=new T.SpriteMaterial({map:radial(['#ffffffff','#ffffff00']),blending:T.AdditiveBlending,depthWrite:false});
const flashes=Array.from({length:10},()=>{const o=new T.Sprite(flashMat);o.visible=false;stage.add(o);return o;});
let hype=0,prevElapsed=0,prevPhase='';
function live(t,dt,dressing,p,z,elapsed){
  $('#emotes').style.display=dressing&&(!MOBILE||emotesOpen)?'flex':'none';const tch=MOBILE&&dressing;$('#joy').hidden=!tch;$('#jumpbtn').hidden=!tch;$('#emotebtn').hidden=!tch;
  if(performance.now()>emoteEnd||held.has('w')||held.has('a')||held.has('s')||held.has('d')||joy.on)emote=0;
  if(dressing&&performance.now()-sent>60){sent=performance.now();send({t:'pos',x:+pos.x.toFixed(2),z:+pos.z.toFixed(2),f:+face.toFixed(2),v:+vel.length().toFixed(1),e:emote,j:jumps});}
  if(dressing){
    for(const [id,q] of peers){
      if(!S.players.find(x=>x.id===id)?.on){dropPeer(id);continue;}
      if(q.dirty){q.dirty=false;const old=q.g;if(old){dispose(old);q.root.remove(old);}q.g=compact(buildAvatar(q.o||defaultOutfit()));if(old){q.g.userData.st=old.userData.st;q.g.rotation.y=old.rotation.y;if(q.g.userData.st)q.g.userData.st.pop=0;}q.root.add(q.g);}
      const k=1-Math.exp(-10*dt);q.x+=(q.tx-q.x)*k;q.z+=(q.tz-q.z)*k;q.root.position.set(q.x,0,q.z);q.g.rotation.y=turnTo(q.g.rotation.y,q.tf,k);
      animate(q.g,t,q.v>.3?q.v:0,EMOTE[q.e],dt);if(q.e===1&&Math.random()<dt*6)love(q.x,q.z);
    }
    // couple emotes: when a friend nearby does the same one, turn to each other
    if(emote!==14&&[...peers.values()].some(q=>q.e===14&&Math.hypot(q.x-pos.x,q.z-pos.z)<2.2)){if(emote!==15)beep(180,.25);emote=15;emoteEnd=performance.now()+2500;}
    if(emote>=9&&emote<15){const q=[...peers.values()].find(q=>q.e===emote&&Math.hypot(q.x-pos.x,q.z-pos.z)<2);if(q){face=Math.atan2(q.x-pos.x,q.z-pos.z);const gap=Math.hypot(q.x-pos.x,q.z-pos.z)||1,step=T.MathUtils.clamp(gap-(emote===13?.66:1),-dt,dt)*.7;pos.x+=(q.x-pos.x)/gap*step;pos.z+=(q.z-pos.z)/gap*step;if((nextLove-=dt)<0){nextLove=.35;love((q.x+pos.x)/2,(q.z+pos.z)/2);}}}
    if(emote===1&&(nextLove-=dt)<0){nextLove=.16;love(pos.x,pos.z);}
  }
  for(const o of loves)if(o.visible){o.life+=dt;o.position.y+=dt*.7;o.position.x+=Math.sin(o.life*6+o.id)*dt*.25;if(o.life>1.4)o.visible=false;}
  if(p!==prevPhase){prevPhase=p;if(p==='results'){hype=4;cheer(2.5);}}
  if(p==='runway'&&prevElapsed<4.6&&elapsed>=4.6){hype=4;cheer(1.6);}
  prevElapsed=elapsed;hype=Math.max(0,hype-dt);
  if(dressing)return;
  const who=S?.players.find(x=>x.id===S.walker)?.name;
  if(p==='runway')paint(S.theme,who||'');else if(p==='results')paint('And the winner is',S.players.find(x=>x.id===S.results[0]?.id)?.name||'');else paint('Welcome to','Runway Rumble');
  led.color.setHSL((.9+Math.sin(t*.8)*.08)%1,1,.62);
  beams.forEach((b,i)=>{b.rotation.z=(b.position.x<0?.45:-.45)+Math.sin(t*1.3+i)*.28;b.rotation.x=Math.sin(t*.9+i*2)*.25;});
  spot.position.set(0,4.8,z+2.2);spot.target.position.set(0,.9,z);
  if(!LOW||frames&1)fans.forEach((f,i)=>{
    const up=hype>0,y=f.y+Math.abs(Math.sin(t*(up?7:2)+f.p))*(up?.12:.02),turn=f.x>0?-1.2:1.2;
    const put=(mesh,n,dx,dy,rz=0)=>{fd.position.set(f.x+dx,y+dy,f.z);fd.rotation.set(0,turn,rz);fd.updateMatrix();mesh.setMatrixAt(n,fd.matrix);};
    put(crowd[0],i,0,.55);put(crowd[1],i,0,1.02);put(crowd[2],i,0,1.06);
    for(const s of [0,1]){const a=s?1:-1,w=up?Math.sin(t*10+f.p+s)*.25:0;fd.position.set(f.x,y+(up?1.02:.55),f.z+a*(up?.22:.24));fd.rotation.set(up?a*(.35+w):a*.15,0,0);fd.updateMatrix();crowd[3].setMatrixAt(i*2+s,fd.matrix);}
  });
  for(const c of crowd)c.instanceMatrix.needsUpdate=true;
  for(const o of flashes){
    if(o.visible){o.scale.multiplyScalar(Math.exp(-14*dt));if(o.scale.x<.08)o.visible=false;}
    else if(p!=='lobby'&&Math.random()<dt*(hype>0?2:.35)){const f=fans[Math.random()*80|0];o.position.set(f.x*.93,f.y+1.05,f.z);o.scale.setScalar(1.1);o.visible=true;}
  }
}
// ---------- music and cheering (made in code) ----------
let beat=0,nextNote=0,noise;
function hiss(at,len,vol,freq,q=1){
  noise||=(()=>{const b=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return b;})();
  const s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();s.buffer=noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;
  g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(vol,at+Math.min(.2,len/4));g.gain.exponentialRampToValueAtTime(.001,at+len);s.connect(f).connect(g).connect(audio.destination);s.start(at);s.stop(at+len);
}
function cheer(len){if(audio&&!muted){const t=audio.currentTime;hiss(t,len,.14,1100,.6);for(let i=0;i<30;i++)hiss(t+Math.random()*len*.8,.05,.12,2500,2);}}
function note(f,at,len,vol,type='sine',to){const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(f,at);if(to)o.frequency.exponentialRampToValueAtTime(to,at+len);g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.001,at+len);o.connect(g).connect(audio.destination);o.start(at);o.stop(at+len);}
setInterval(()=>{
  if(!audio||muted||!S||document.hidden)return;
  const run=S.phase==='runway',step=run?.127:.3,semi=n=>261.63*2**(n/12);
  if(nextNote<audio.currentTime)nextNote=audio.currentTime+.05;
  for(;nextNote<audio.currentTime+.25;nextNote+=step,beat++){
    const chord=[[0,4,7,11],[-3,0,4,7],[-7,-3,0,4],[-5,-1,2,5]][(beat>>4)%4],i=beat%16;
    if(run){if(i%4===0)note(130,nextNote,.16,.22,'sine',45);if(i%4===2)hiss(nextNote,.05,.06,8000);if(i%8===4)hiss(nextNote,.12,.1,1800);if(i%2===0)note(semi(chord[0]-24),nextNote,.11,.07,'sawtooth');if(i%8===3||i%8===6)chord.forEach(n=>note(semi(n),nextNote,.14,.022,'square'));}
    else{note(semi(chord[i%4]+(i>7?12:0)),nextNote,.7,.025,'triangle');if(i===0)note(semi(chord[0]-12),nextNote,2.2,.04);}
  }
},60);
const podium=new T.Group();scene.add(podium);let podiumKey='';
function setPodium(key){
  if(key===podiumKey)return;podiumKey=key;dispose(podium);podium.clear();
  S.results.slice(0,3).forEach((r,i)=>{
    const x=[0,-1.5,1.5][i],h=[.8,.5,.35][i],o=S.players.find(p=>p.id===r.id)?.outfit;
    part(podium,'box',['#ffd23f','#e3d5f0','#f0b48a'][i],x,h/2,0,1.2,h,.9);
    const n=label(String(i+1),.8);n.position.set(x,h/2,.5);podium.add(n);
    if(o){const g=compact(buildAvatar(o));g.position.set(x,h,0);podium.add(g);}
  });
}
// ---------- third-person controls ----------
const pos=new T.Vector3(0,0,2),look=new T.Vector3(),eye=new T.Vector3(),want=new T.Vector3(),vel=new T.Vector2(),ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0),ptr=new T.Vector2(),hit=new T.Vector3(),held=new Set();
let goal=null,face=Math.PI,last=0,yaw=0,pitch=.22,dist=3.8,drag=null,prev=null;
const turnTo=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
const cv=renderer.domElement;
addEventListener('contextmenu',e=>{if(e.target.tagName!=='INPUT')e.preventDefault();});
const pts=new Map();let pinchD=0,pinchBase=0;
cv.addEventListener('pointerdown',e=>{pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pts.size===2){const [a,b]=[...pts.values()];pinchD=Math.hypot(a.x-b.x,a.y-b.y)||1;pinchBase=dist;drag=null;return;}drag={btn:e.button,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,moved:false};cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{
  if(pts.has(e.pointerId))pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pts.size===2){const [a,b]=[...pts.values()],d=Math.hypot(a.x-b.x,a.y-b.y);dist=T.MathUtils.clamp(pinchBase*pinchD/Math.max(d,1),2.4,7);return;}
  if(!drag)return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8)drag.moved=true;
  if(drag.moved){yaw-=(e.clientX-drag.lx)*.007;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.ly)*.004,-.3,.8);}
  drag.lx=e.clientX;drag.ly=e.clientY;
});
cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);drag=null;});
cv.addEventListener('pointerup',e=>{
  const wasPinch=pts.size===2;pts.delete(e.pointerId);if(wasPinch){drag=null;return;}
  const tap=drag&&!drag.moved&&drag.btn===0;drag=null;
  if(!tap||S?.phase!=='dress'||done)return;
  ptr.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(ptr,camera);
  const item=ray.intersectObjects(shelf)[0]?.object.userData;
  if(item){if(item.s===prev){near=item.s;act('item:'+item.i);}}
  else if(e.pointerType==='touch'&&ray.ray.intersectPlane(floor,hit))goal=hit.clone();
});
cv.addEventListener('wheel',e=>{dist=T.MathUtils.clamp(dist+e.deltaY*.005,2.4,7);},{passive:true});
addEventListener('keydown',e=>{if(e.target.tagName!=='INPUT')held.add(e.key.toLowerCase());});
addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
addEventListener('blur',()=>held.clear());
function roam(dt){
  const down=(...k)=>k.some(x=>held.has(x))?1:0;
  let ix=down('d','arrowright')-down('a','arrowleft'),iz=down('s','arrowdown')-down('w','arrowup');
  if(joy.on){ix=joy.x;iz=joy.y;}
  let dx=ix*Math.cos(yaw)+iz*Math.sin(yaw),dz=iz*Math.cos(yaw)-ix*Math.sin(yaw);
  if(ix||iz)goal=null;else if(goal){dx=goal.x-pos.x;dz=goal.z-pos.z;if(Math.hypot(dx,dz)<.15){goal=null;dx=dz=0;}}
  const len=Math.hypot(dx,dz),speed=len>.01?(held.has('shift')?5.5:3.2)*(joy.on?Math.min(1,Math.hypot(ix,iz)):1)/len:0,k=1-Math.exp(-10*dt);
  vel.x+=(dx*speed-vel.x)*k;vel.y+=(dz*speed-vel.y)*k;
  const z0=pos.z,wide=z0>8.6?21:11.6;pos.x=T.MathUtils.clamp(pos.x+vel.x*dt,-wide,wide);pos.z=T.MathUtils.clamp(pos.z+vel.y*dt,-8.6,34);
  // the only way through the front wall is the doorway
  if(Math.abs(pos.x)>2.1&&pos.z>7.5&&pos.z<9){if(z0<=7.5)pos.z=7.5;else if(z0>=9)pos.z=9;else pos.x=T.MathUtils.clamp(pos.x,-2.1,2.1);}
  for(const [x,z,r] of solids){const a=pos.x-x,b=pos.z-z,d=Math.hypot(a,b);if(d<r&&d){pos.x=x+a/d*r;pos.z=z+b/d*r;}}
  if(len>.01){face=turnTo(face,Math.atan2(dx,dz),k);if(goal&&!drag)yaw=turnTo(yaw,face+Math.PI,1-Math.exp(-1.6*dt));}
  const n=STATIONS.find(s=>Math.hypot(pos.x-s.x-s.nx*2,pos.z-s.z-s.nz*2)<1.3)||null;
  if(n!==prev){prev=near=n;if(n){enqueue(n,true);goal=null;yaw=Math.atan2(n.nx,n.nz);face=yaw;}beep(n?740:400);render();}
  return vel.length()>.3?vel.length():0;
}

// ---------- state ----------
let ws,S=null,me=0,offset=0,ping=0,err='',near=null,avatar=null,shown='',phaseKey='',voted=0,done=false,joined=false;
let outfit=defaultOutfit(),muted=store.muted==='1',audio;
const now=()=>Date.now()+offset;
const mine=()=>S?.players.find(p=>p.id===me);
const send=m=>ws?.readyState===1&&ws.send(JSON.stringify(m));
function beep(f=600,d=.08){
  if(muted)return;
  audio||=new AudioContext();
  const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;
  o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(g).connect(audio.destination);o.start();o.stop(t+d);
}
function connect(){
  ws=new WebSocket(location.origin.replace(/^http/,'ws'));
  ws.onopen=()=>{if(joined&&S)join(S.code);};
  ws.onclose=()=>{err='Connection lost. Reconnecting…';render();setTimeout(connect,1500);};
  ws.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.t==='pong'){ping=Date.now()-m.c;offset=m.now+ping/2-Date.now();}
    if(m.t==='pos'||m.t==='look')peerMsg(m);
    if(m.t==='chat')chatMsg(m);
    if(m.t==='note'){ring(m.n,.6);const q=peers.get(m.id);if(q)love(q.x,q.z);}
    if(m.t==='error'){err=m.msg;joined=false;S=null;showChat();render();}
    if(m.t==='state'){
      if(!S)offset=m.now-Date.now();
      chatPresence(m.s,m.you);S=m.s;me=m.you;err='';store.code=S.code;
      const key=S.phase+S.round+S.walker;
      if(key!==phaseKey){
        phaseKey=key;voted=0;beep(S.phase==='results'?880:520,.25);
        if(S.phase==='theme'){clearPeers();emote=0;outfit=defaultOutfit();done=false;near=prev=null;yaw=0;face=Math.PI;vel.set(0,0);pos.set(0,0,2);goal=null;}
      }
      done=!!mine()?.done;render();
    }
  };
}
function join(code){joined=true;send({t:'join',code,name:store.name,token});}
let lastItems='',walkZ=0;
const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.04),new T.MeshBasicMaterial({color:'#ffd95a'}),36),sd=new T.Object3D();sparks.frustumCulled=false;scene.add(sparks);
function sparkle(){
  const st=avatar?.userData.st,k=st?st.pop/.9:1;sparks.visible=k<1;if(k>=1)return;
  for(let i=0;i<36;i++){const a=i*2.4+k*3,r=.25+k*(.45+(i%3)*.12);sd.position.set(avatar.position.x+Math.cos(a)*r,.3+(i%9)*.22+k*.35,avatar.position.z+Math.sin(a)*r);sd.scale.setScalar(Math.sin(k*Math.PI)*(1+(i%2)));sd.rotation.set(k*6,a,0);sd.updateMatrix();sparks.setMatrixAt(i,sd.matrix);}
  sparks.instanceMatrix.needsUpdate=true;
}
function show(o){
  const k=o?JSON.stringify(o):'';
  if(k===shown)return;
  const old=avatar;shown=k;if(avatar){scene.remove(avatar);dispose(avatar);}
  avatar=o?compact(buildAvatar(o)):null;
  if(avatar&&old?.userData.st){
    const st=avatar.userData.st=old.userData.st,key=JSON.stringify([o.hair,o.top,o.bottom,o.dress,o.shoes,o.socks,o.gloves,o.hat,o.acc,o.hand]);
    if(S?.phase==='dress'){st.pop=0;st.spin=key!==lastItems&&near?.k!=='face'&&near?.k!=='pose';}
    lastItems=key;
  }if(avatar)scene.add(avatar);
}

// ---------- UI ----------
const btn=(a,label,cls='',style='')=>`<button data-a="${a}" class="${cls}" style="${style}" aria-pressed="${cls.includes('on')}">${label}</button>`;
const names={hair:'Hair',face:'Face',top:'Tops',bottom:'Bottoms',dress:'Dresses',shoes:'Shoes',hat:'Hats',acc:'Extras',skin:'Skin'};
const select=(k,label,list)=>`<label>${label} <select data-o="${k}" ${S.host===me?'':'disabled'}>${list.map(v=>`<option value="${v}" ${S.opts[k]===v?'selected':''}>${k==='dress'?v/60+' min':v}</option>`).join('')}</select></label>`;
const pic=(k,i)=>`<img src="${PICS[k+i]||BLANK}" alt="${ITEMS[k][i].n}" width="58" height="58">`;
function wardrobe(){
  const on=['hair','top','bottom','dress','shoes','socks','gloves','hat','hand'].filter(k=>outfit[k]>=0).map(k=>btn('off:'+k,pic(k,outfit[k])+'✕','card')).concat(outfit.acc.map(i=>btn('off:acc:'+i,pic('acc',i)+'✕','card'))).join('');
  const worn=on?`<div class="worn">${on}</div>`:'';
  if(!near)return worn;
  const k=near.k;
  const items=k==='skin'?SKINS.map((c,i)=>btn('item:'+i,'♥','heart'+(outfit.skin===i?' on':''),'color:'+c)).join('')
    :ITEMS[k].map((x,i)=>btn('item:'+i,(k==='pose'?'':pic(k,i))+'<small>'+x.n+'</small>','card'+((k==='acc'?outfit.acc.includes(i):outfit[k]===i)?' on':''))).join('');
  const colors=k in outfit.col?'<h3>Colour</h3>'+COLORS.map((c,i)=>btn('col:'+i,'♥','heart'+(outfit.col[k]===i?' on':''),'color:'+c)).join(''):'';
  const sw=(field,list)=>list.map((c,i)=>btn(`set:${field}:${i}`,'♥','heart'+(outfit[field]===i?' on':''),'color:'+c)).join('');
  const more=k==='pose'?`<h3>Walk style</h3>${WALKS.map((n,i)=>btn('set:walk:'+i,n,outfit.walk===i?'on':'')).join('')}`:k==='face'?`<h3>Lipstick</h3>${sw('lip',LIPS)}<h3>Eye colour</h3>${sw('eye',EYES)}<h3>Nail polish</h3>${sw('nail',COLORS)}<h3>Looks</h3>`
    :['top','bottom','dress'].includes(k)?`<h3>Pattern</h3>${PATTERNS.map((n,i)=>btn('set:pat:'+i,n,outfit.pat===i?'on':'')).join('')}`:'';
  return worn+`<div class="side"><header><h2>${near.name}</h2>${btn('leave','×')}</header>${k==='face'?more+colors+`<div class="grid">${items}</div>`:`<div class="${k==='skin'?'':'grid'}">${items}</div>`+more+colors}</div>`;
}
function render(){
  const ui=$('#ui'),focus=document.activeElement?.dataset?.a,scroll=$('.side')?.scrollTop;
  let h='';
  const e=err?`<p role="alert">${err}</p>`:'';
  if(!S) h=`<div class="center"><img class="mark" src="/logo.svg" alt="Runway Rumble: a dress-up show for friends"><input id="name" maxlength="16" placeholder="Your name" value="${(store.name||'').replace(/[<>"&]/g,'')}"><br>${btn('create','Create room','go')}<p class="sub">or join your friend</p><input id="code" maxlength="4" placeholder="CODE" size="6" value="${store.code||''}">${btn('join','Join')}${e}</div>`;
  else{
    const title=`<div class="top"><small>Round ${S.round} of ${S.opts.rounds}</small><h2>Theme: ${S.theme}<b id="time"></b></h2>${e}</div>`;
    const who=id=>S.players.find(p=>p.id===id)?.name||'Player';
    const row=(icon,name,note,win)=>`<div class="row${win?' win':''}"><i>${icon}</i><span>${name}</span><em>${note}</em></div>`;
    if(S.phase==='lobby') h=`<div class="center"><div class="sub">Room code</div><div class="tiles">${[...S.code].map(c=>`<b>${c}</b>`).join('')}</div>
      ${S.players.map(p=>row(p.name[0]?.toUpperCase()||'?',p.name+(p.id===S.host?' (host)':''),p.ready?'ready!':'not ready yet')).join('')}
      <p>${select('rounds','Rounds',[1,2,3,4,5])}${select('dress','Dress time',[60,120,180,300,420,600])}${select('max','Players',[2,4,6,8,10,12])}</p>
      ${btn('ready','Ready',mine()?.ready?'on':'')}${S.host===me?btn('start','Start show','go'):''}<p class="sub">2+ players, all ready</p>${e}</div>`;
    if(S.phase==='theme') h=`<div class="center reveal"><div class="sub">Tonight's theme is</div><h1>${S.theme}</h1><div class="sub">Get ready to dress up</div></div>`;
    if(S.phase==='dress') h=title+wardrobe();
    if(S.phase==='runway') h=title+`<div class="say">Next up: ${who(S.walker)}</div><div class="bottom"><h2>${who(S.walker)}</h2>${S.walker===me?'Strike a pose! You are being rated.':'<div class="stars">'+[1,2,3,4,5].map(n=>btn('vote:'+n,'★',n<=voted?'on':'')).join('')+'</div>'}</div>`;
    if(S.phase==='results') h=title+`<div class="say">Voting complete!</div><div class="bottom" style="min-width:min(340px,92vw)">${S.results.map((r,i)=>row(i+1,who(r.id),r.avg.toFixed(1)+' ★',!i)).join('')}</div>`;
    if(S.phase==='final') h=`<div class="center reveal"><div class="sub">That's a wrap</div><h1>Final scores</h1>${[...S.players].sort((a,b)=>b.score-a.score).map((p,i)=>row(i+1,p.name,p.score.toFixed(1)+' ★',!i)).join('')}${S.host===me?btn('again','Play again','go'):'<p>Waiting for the host.</p>'}</div>`;
  }
  // keep typed text on the join screen
  if(!S&&$('#name')){const n=$('#name').value,c=$('#code').value;ui.innerHTML=h;$('#name').value=n;$('#code').value=c;}else ui.innerHTML=h;
  if(focus)ui.querySelector(`[data-a="${focus}"]`)?.focus({preventScroll:true});
  if($('.side'))$('.side').scrollTop=scroll||0;
}
const pick=n=>Math.random()*n|0;
function act(a){
  const [k,v]=a.split(':'),n=+v;beep();
  if(k==='create'||k==='join'){
    store.name=$('#name').value;const code=$('#code').value.toUpperCase();
    if(k==='join'&&code.length!==4){err='Enter the 4-letter room code.';return render();}
    return join(k==='join'?code:'');
  }
  if(k==='ready'||k==='start'||k==='again')return send({t:k});
  if(k==='vote'){if(S.walker!==me){voted=n;send({t:'vote',stars:n,walker:S.walker});render();}return;}
  if(k==='leave'){near=null;return render();}
  if(S?.phase!=='dress'||done)return;
  if(k==='off'){if(v==='acc')outfit.acc=outfit.acc.filter(i=>i!==+a.split(':')[2]);else outfit[v]=-1;}
  if(k==='set'){const i=+a.split(':')[2];outfit[v]=v!=='pat'&&v!=='walk'&&outfit[v]===i?-1:i;if(v==='walk')demo=performance.now()+3500;if((v==='lip'||v==='eye')&&outfit.face<0)outfit.face=0;}
  const tab=near?.k;
  if((k==='col'||k==='item')&&!tab)return;
  if(k==='col')outfit.col[tab]=n;
  if(k==='item'){
    if(tab==='acc')outfit.acc=outfit.acc.includes(n)?outfit.acc.filter(i=>i!==n):[...outfit.acc,n].slice(-6);
    else if(tab==='skin'||tab==='pose')outfit[tab]=n;
    else{
      outfit[tab]=outfit[tab]===n?-1:n;
      if(tab==='dress')outfit.top=outfit.bottom=-1;
      if(tab==='top'||tab==='bottom')outfit.dress=-1;
    }
  }
  send({t:'outfit',o:outfit,done});render();
}
$('#ui').onclick=e=>{const b=e.target.closest('[data-a]');if(b)act(b.dataset.a);};
$('#ui').onchange=e=>{const k=e.target.dataset.o;if(k)send({t:'opts',[k]:+e.target.value});};
const mute=()=>{muted=!muted;store.muted=muted?'1':'';$('#mute').classList.toggle('off',muted);};
$('#mute').onclick=mute;$('#mute').classList.toggle('off',muted);
addEventListener('keydown',e=>{
  if(e.key==='F3'){e.preventDefault();const s=$('#hud').style;s.display=s.display==='block'?'none':'block';}
  if(e.target.tagName==='INPUT')return;
  if(e.key==='m')mute();
  if(S?.phase==='runway'&&'12345'.includes(e.key))act('vote:'+e.key);
});

// ---------- loop ----------
function resize(){renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
addEventListener('resize',resize);resize();
let shadowed=false,frames=0,mark=performance.now(),slow=0;
renderer.setAnimationLoop(ms=>{
  if(document.hidden)return;
  const t=ms/1000,w=innerWidth,h=innerHeight,p=S?.phase;
  let walking=false,z=0;
  if(p==='dress')show(outfit);
  else if(p==='runway')show(S.players.find(x=>x.id===S.walker)?.outfit);
  else if(p==='results')show(null&&S.players.find(x=>x.id===S.results[0]?.id)?.outfit);
  else show(defaultOutfit());
  const elapsed=p==='runway'?Math.max(0,10-(S.ends-now())/1000):0;
  let act2=false;
  if(p==='runway'){
    const k=Math.min(1,elapsed/4.6);z=-8+8*(k<.8?k*1.111:1-(1-k)*(1-k)*2.778);walking=k<.93?2:0;
    const own=S.players.find(x=>x.id===S.walker)?.outfit?.pose||0;
    act2=walking?false:elapsed<6?own:elapsed<7.3?7:elapsed<8.7?(own+4)%10:3;
  }
  const dt=Math.min(.05,t-last);last=t;
  const dressing=p==='dress',portrait=h>w;
  studio.visible=dressing;podium.visible=p==='results';if(p==='results'){setPodium(phaseKey);podium.children.forEach(g=>g.userData.legs&&animate(g,t,0,g===podium.children.find(c=>c.userData.legs)?'win':'clap',dt));}stage.visible=!dressing;
  hemi.intensity=dressing?(LOW?1.5:1.25):1.1;sun.intensity=dressing?1.6:1.1;
  scene.background.set(dressing?'#f9dbe8':'#180b28');scene.fog.color.copy(scene.background);scene.fog.far=dressing?48:30;
  if(p!=='runway'&&p!=='results')pump();
  if(dressing){if(!shadowed){shadowed=true;renderer.shadowMap.needsUpdate=true;}walking=roam(dt);ambience(t);if(!LOW||frames&1)pets(t,dt*(LOW?2:1));}
  if(avatar){
    avatar.visible=p!=='results';
    avatar.position.x=dressing?pos.x:0;avatar.position.z=dressing?pos.z:z;
    avatar.rotation.y=dressing?face:p==='results'?t:p==='runway'&&elapsed>6&&elapsed<7.3?(u=>u*u*(3-2*u))((elapsed-6)/1.3)*Math.PI*2:p==='runway'&&!walking?Math.sin((elapsed-4.6)*1.5)*.45:0;
    const demoing=dressing&&performance.now()<demo;
    animate(avatar,t,demoing?2.2:walking,p==='runway'?act2:demoing?false:dressing&&(emote?EMOTE[emote]:near?.k==='pose'),dt);
    myShadow.scale.setScalar(1.3/(1+Math.max(0,avatar.userData.body.position.y-avatar.userData.base)*2.2));
    sparkle();
    if(dressing)lodShelf(t);
    far.visible=dressing;
  }
  if(dressing){
    const zoom=near?.k==='face',d=(zoom?1.6:dist)*(portrait?1.3:1),c=Math.cos(pitch)*d;
    const out=pos.z>8.4,wx=out?22:12.7;want.set(T.MathUtils.clamp(pos.x+Math.sin(yaw)*c,-wx,wx),T.MathUtils.clamp(1.5+Math.sin(pitch)*d,.4,out?9:4.7),T.MathUtils.clamp(pos.z+Math.cos(yaw)*c,out?8.6:-9.7,out?35:7.9));
    eye.set(pos.x,zoom?1.85:1.4+Math.max(0,-pitch)*5,pos.z);
    if(near&&!done)camera.setViewOffset(w,h,portrait?0:176,portrait?h*.22:0,w,h);else camera.clearViewOffset();
  }else{
    camera.clearViewOffset();
    if(p==='results'){want.set(0,2.3,portrait?10:6.8);eye.set(0,.95,0);}
    else if(p==='runway'){
      const far=portrait?1.35:1,shot=(x,y,dz,ey)=>{want.set(x*far,y,z+dz*far);eye.set(0,ey,z);};
      if(elapsed<1.8)shot(1.3,.4,2.7,.8);
      else if(elapsed<4.6)shot(Math.sin(elapsed)*.6,1.6,4.6,1.15);
      else if(elapsed<6){const o=(elapsed-5.3)*.9;shot(Math.sin(o)*3.6,1.5,Math.cos(o)*3.6,1.15);}
      else if(elapsed<7.3)shot(0,2.3,5.2,1);
      else if(elapsed<8.7)shot(-.7,1.95,2,1.75);
      else shot(0,1.4,4.2,1.15);
    }else{want.set(0,1.8,portrait?6.4:5);eye.set(0,1.2,0);}
  }
  if(p==='runway'){camera.position.z+=z-walkZ;look.z+=z-walkZ;}walkZ=z;
  live(t,dt,dressing,p,z,elapsed);
  const ease=1-Math.exp(-6*dt);
  camera.position.lerp(want,ease);look.lerp(eye,ease);camera.lookAt(look);
  const party=p==='results'||p==='final'||p==='runway'&&elapsed>8.6;
  confetti.forEach((m,j)=>{
    m.visible=party;if(!party)return;
    for(let i=0;i<50;i++){
      const b=bits[j*50+i];
      dummy.position.set(b[0],4-(b[1]+t*.8)%4,b[2]);dummy.rotation.set(t*3+i,t*2,i);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
    }
    m.instanceMatrix.needsUpdate=true;
  });
  chatBubbles(dressing,p);
  renderer.render(scene,camera);
  frames++;
  if(ms-mark>=1000){
    const fps=frames*1000/(ms-mark);frames=0;
    // drop resolution after 2 slow seconds (a long gap means the tab was hidden)
    slow=fps<(LOW?38:45)&&ms-mark<2000?slow+1:0;mark=ms;
    if(slow>=2&&ratio>(LOW?.5:.6)){ratio=Math.max(LOW?.5:.6,ratio-.25);if(ratio<1)lamps3.forEach(l=>l.visible=false);slow=0;resize();}
    $('#hud').textContent=`${fps|0} fps · ${ping} ms · ${renderer.info.render.calls} draws`;
  }
});
setInterval(()=>{const el=$('#time');if(el&&S.ends)el.textContent=new Date(Math.max(0,Math.ceil((S.ends-now())/1000))*1000).toISOString().slice(14,19);},250);
setInterval(()=>send({t:'ping',c:Date.now()}),3000);
render();connect();

// ---------- chat ----------
const NAME_COLORS=['#d62839','#1f5fd0','#1f7a4b','#7a2fb0','#c25a00','#c91f66','#0f7c8a','#8a5a20'];
let chatOpen=innerWidth>=700&&!MOBILE;
const bubbles=new Map(),bubblePoint=new T.Vector3();
function showChat(){
  $('#chat').hidden=!S||!chatOpen;$('#chatbtn').style.display=S?'block':'none';
  document.body.classList.toggle('chatting',!!S&&chatOpen);
  showInstall();
}
function line(text,name,id){
  const d=document.createElement('div'),log=$('#log');
  if(name){const b=document.createElement('b');b.textContent=name+':';b.style.color=NAME_COLORS[id%NAME_COLORS.length];d.append(b);}else d.className='sys';
  d.append(text);log.append(d);while(log.children.length>60)log.firstChild.remove();log.scrollTop=log.scrollHeight;
}
function chatPresence(next,you){
  const before=S?new Set(S.players.filter(p=>p.on).map(p=>p.id)):null;
  if(!before)line('Say hi! Press / to chat.');
  else for(const p of next.players)if(p.id!==you&&p.on!==before.has(p.id))line(p.name+(p.on?' joined.':' left.'));
  if(before)for(const id of before)if(!next.players.some(p=>p.id===id))line((S.players.find(p=>p.id===id)?.name||'A player')+' left.');
  queueMicrotask(showChat);
}
function chatMsg(m){
  line(m.text,m.name,m.id);
  if(!chatOpen)$('#chatbtn').classList.add('new');
  bubbles.get(m.id)?.el.remove();
  const el=document.createElement('div');el.className='bubble';el.textContent=m.text;$('#bubbles').append(el);
  bubbles.set(m.id,{el,until:performance.now()+5000+m.text.length*40});beep(980,.06);
}
function chatBubbles(dressing,phase){
  for(const [id,b] of bubbles){
    if(performance.now()>b.until){b.el.remove();bubbles.delete(id);continue;}
    const at=dressing?(id===me?pos:peers.get(id)?.root.position):phase==='runway'&&id===S.walker?avatar?.position:null;
    if(at)bubblePoint.set(at.x,2.75,at.z).project(camera);
    b.el.hidden=!at||bubblePoint.z>1;
    if(!b.el.hidden)b.el.style.transform=`translate(-50%,-100%) translate(${(bubblePoint.x+1)/2*innerWidth}px,${Math.max(130,(1-bubblePoint.y)/2*innerHeight)}px)`;
  }
}
$('#chatbtn').onclick=()=>{chatOpen=!chatOpen;$('#chatbtn').classList.remove('new');showChat();};
$('#say').addEventListener('focus',()=>held.clear());
$('#say').addEventListener('keydown',e=>{
  if(e.key==='Enter'){const text=e.target.value.trim();if(text)send({t:'chat',text});e.target.value='';e.target.blur();}
  if(e.key==='Escape')e.target.blur();
});
addEventListener('keydown',e=>{
  if(e.target.tagName!=='INPUT'&&S&&(e.key==='/'||e.key==='Enter'&&e.target.tagName!=='BUTTON')){e.preventDefault();chatOpen=true;showChat();$('#say').focus();}
});

// ---------- install as an app ----------
let installEvt=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const onIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function showInstall(){$('#installbtn').hidden=standalone()||!(installEvt||onIOS)||(S&&S.phase!=='lobby');if($('#installbtn').hidden)$('#iostip').hidden=true;}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;showInstall();});
addEventListener('appinstalled',()=>{installEvt=null;showInstall();});
$('#installbtn').onclick=async()=>{if(installEvt){installEvt.prompt();await installEvt.userChoice;installEvt=null;showInstall();}else $('#iostip').hidden=!$('#iostip').hidden;};
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
showInstall();

// ---------- phone controls ----------
const joy={on:false,x:0,y:0};
{
  const base=$('#joy'),knob=$('#knob');let id=null;
  const move=e=>{const r=base.getBoundingClientRect(),R=r.width/2-8,dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),m=Math.hypot(dx,dy),k=m>R?R/m:1,a=Math.min(1,m/R),on=m>R*.14;knob.style.transform=`translate(${dx*k}px,${dy*k}px)`;joy.on=on;joy.x=on?dx/m*a:0;joy.y=on?dy/m*a:0;};
  base.addEventListener('pointerdown',e=>{id=e.pointerId;base.setPointerCapture(id);move(e);e.preventDefault();});
  base.addEventListener('pointermove',e=>{if(e.pointerId===id)move(e);});
  const end=e=>{if(e.pointerId!==id)return;id=null;joy.on=false;joy.x=joy.y=0;knob.style.transform='';};
  base.addEventListener('pointerup',end);base.addEventListener('pointercancel',end);
}
$('#jumpbtn').addEventListener('pointerdown',e=>{e.preventDefault();doJump();});
$('#emotebtn').addEventListener('click',()=>{emotesOpen=!emotesOpen;});
addEventListener('pointerdown',()=>{navigator.wakeLock?.request('screen').catch(()=>{});},{once:true});
visualViewport?.addEventListener('resize',()=>scrollTo(0,0));
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();setTimeout(()=>{if(renderer.getContext().isContextLost())location.reload();},3000);});

// ---------- the piano ----------
const PIANO={x:3.4,z:4.9},KEYS=['f','t','g','y','h','j','i','k','o','l','p',';',"'"];
function ring(n,level=1){ // one piano note: a soft triangle with a bright overtone
  if(muted)return;audio||=new AudioContext();
  const f=261.63*2**(n/12),at=audio.currentTime;note(f,at,1.4,.16*level,'triangle');note(f*2,at,.6,.04*level);
}
function playKey(n){
  if(S?.phase!=='dress'||$('#piano').hidden)return;
  ring(n);send({t:'note',n});emote=12;emoteEnd=performance.now()+1200;face=Math.atan2(PIANO.x-pos.x,PIANO.z-pos.z);love(pos.x,pos.z);
  const b=$('#piano').children[n];b.classList.add('down');setTimeout(()=>b.classList.remove('down'),140);
}
$('#piano').innerHTML=KEYS.map((k,n)=>`<button class="${[1,3,6,8,10].includes(n)?'black':'white'}" data-n="${n}" aria-label="Piano key ${k}">${k.toUpperCase()}</button>`).join('');
$('#piano').addEventListener('pointerdown',e=>{const n=e.target.dataset.n;if(n!==undefined){e.preventDefault();playKey(+n);}});
addEventListener('keydown',e=>{const n=KEYS.indexOf(e.key.toLowerCase());if(n>=0&&!e.repeat&&e.target.tagName!=='INPUT')playKey(n);});
setInterval(()=>{const on=S?.phase==='dress'&&Math.hypot(pos.x-PIANO.x,pos.z-PIANO.z)<2;$('#piano').hidden=!on;document.body.classList.toggle('piano',on);},200);
