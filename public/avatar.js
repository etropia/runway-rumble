// Jointed doll with cached parts, smooth animation and a mesh baker.
import * as T from 'three';
import {ITEMS,COLORS,SKINS,LIPS,EYES} from './config.js';
const G=new Map(),M=new Map();
const geo=(k,f)=>G.get(k)||G.set(k,f()).get(k);
export const mat=c=>M.get(c)||M.set(c,new T.MeshPhongMaterial({color:c,side:T.DoubleSide,shininess:35,specular:SKINS.includes(c)?'#1a1210':'#3a3036',emissive:SKINS.includes(c)?new T.Color(c).multiplyScalar(.14):0x000000})).get(c);
// fabrics: painted once, then tinted with the garment colour
const FABRICS=[[/sweater|hoodie|poncho|turtle/i,'knit'],[/denim|cargo|trouser|palazzo|capri|flare|bike|shorts/i,'denim'],[/blazer|jacket|varsity|pencil|goth|victorian|star/i,'tweed'],[/lace|bride|frill|fairy|tutu|ruffle|cake|bell|peplum|rosette|pixie/i,'lace'],[/gown|ball|prom|princess|evening|gala|carpet|mermaid|midnight|starlet|snow|slip|cocktail|corset|cami|idol|galaxy|toga|wrap|flamenco|tulip/i,'satin'],[/picnic|sundress|tunic|polka|tea|sailor|skater|lolita/i,'gingham']];
const fabricOf=n=>FABRICS.find(f=>f[0].test(n))?.[1]||'jersey',TEX={},FM=new Map();
function texture(type){
  if(TEX[type])return TEX[type];
  const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,128,128);
  if(type==='satin'){const g=x.createLinearGradient(0,0,128,128);[0,.2,.38,.55,.75,1].forEach((s,i)=>g.addColorStop(s,['#fff','#cbbfc6','#fff','#d9cdd3','#fff','#f0e6ea'][i]));x.fillStyle=g;x.fillRect(0,0,128,128);}
  if(type==='knit'){x.strokeStyle='#7a6a7a66';x.lineWidth=2.5;for(let y=0;y<128;y+=10)for(let i=0;i<128;i+=8){x.beginPath();x.moveTo(i,y);x.lineTo(i+4,y+7);x.lineTo(i+8,y);x.stroke();}}
  if(type==='denim'){x.fillStyle='#e8e8f2';x.fillRect(0,0,128,128);x.strokeStyle='#00000020';x.lineWidth=1;for(let i=-128;i<256;i+=3){x.beginPath();x.moveTo(i,0);x.lineTo(i+128,128);x.stroke();}for(let i=0;i<500;i++){x.fillStyle=i%2?'#ffffff88':'#00000018';x.fillRect(Math.random()*128,Math.random()*128,2,2);}}
  if(type==='gingham'){x.fillStyle='#00000024';for(let i=0;i<128;i+=32){x.fillRect(i,0,16,128);x.fillRect(0,i,128,16);}}
  if(type==='lace'){x.fillStyle='#ffffffff';x.strokeStyle='#00000044';x.lineWidth=2;for(let j=0;j<4;j++)for(let i=0;i<4;i++){const cx=i*32+(j%2)*16+8,cy=j*32+16;x.beginPath();x.arc(cx,cy,7,0,6.28);x.stroke();for(let p=0;p<6;p++){x.beginPath();x.arc(cx+Math.cos(p)*11,cy+Math.sin(p)*11,3,0,6.28);x.stroke();}}}
  if(type==='tweed'){for(let i=0;i<1400;i++){x.fillStyle=i%3?'#00000022':'#ffffffaa';x.fillRect(Math.random()*128,Math.random()*128,2,2);}}
  if(type==='felt'){for(let i=0;i<2200;i++){x.fillStyle=i%2?'#00000016':'#ffffffaa';x.fillRect(Math.random()*128,Math.random()*128,1.5,1.5);}}
  if(type==='straw'){x.strokeStyle='#00000030';x.lineWidth=2;for(let y=0;y<128;y+=8){for(let i=0;i<128;i+=16){const o=(y/8%2)*8;x.strokeRect(i+o,y,16,8);}}}
  if(type==='leather'){x.fillStyle='#e6e0e0';x.fillRect(0,0,128,128);for(let i=0;i<260;i++){x.fillStyle=i%2?'#00000022':'#ffffff99';x.beginPath();x.arc(Math.random()*128,Math.random()*128,2.2,0,6.28);x.fill();}}
  if(type==='jersey'){x.fillStyle='#00000012';for(let y=0;y<128;y+=4)x.fillRect(0,y,128,1);}
  const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(type==='lace'?5:7,type==='gingham'?2:3);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return TEX[type]=t;
}
function fabMat(c,type){const k=c+type;return FM.get(k)||FM.set(k,new T.MeshPhongMaterial({color:c,map:texture(type),side:T.DoubleSide,shininess:type==='satin'?70:type==='denim'?8:20,specular:type==='satin'?'#9a9096':'#2a2228'})).get(k);}
const SM=new Map();
function shiny(c,shin=100,spec='#ffffff'){const k=c+shin+spec;return SM.get(k)||SM.set(k,Object.assign(new T.MeshPhongMaterial({color:c,shininess:shin,specular:spec,side:T.DoubleSide}),{userData:{keep:true}})).get(k);}
function wingMat(c){const k='w'+c;return SM.get(k)||SM.set(k,Object.assign(new T.MeshPhongMaterial({color:c,transparent:true,opacity:.7,shininess:90,specular:'#ffffff',side:T.DoubleSide,depthWrite:false}),{userData:{keep:true}})).get(k);}
const GOLDM=shiny('#d9a441',140,'#fff2c0'),PEARL=shiny('#fff8f0',170,'#ffffff'),LENS=shiny('#171520',160,'#ffffff');
const ACC_KIND={0:'jewel',1:'jewel',2:'jewel',3:'jewel',4:'wing',5:'satin',6:'leather',8:'knit',11:'jewel',12:'leather',14:'jewel',16:'jewel',17:'jewel',20:'jewel',21:'wing',22:'jewel',24:'jewel',25:'jewel',26:'jewel',27:'leather',28:'felt',29:'satin',30:'wing'};
const PROP_KIND={0:'felt',2:'jewel',6:'jewel',8:'jewel',13:'felt',14:'jewel',15:'jewel'};
const kindMat=(k,c)=>k==='jewel'?shiny(c,130):k==='wing'?wingMat(c):k==='leather'?shiny(c,70,'#cccccc'):fabMat(c,k);
const hatMat=(c,n)=>/crown|tiara|halo/i.test(n)?shiny(c,130):fabMat(c,/top|bow|clip|headband/i.test(n)?'satin':/beanie/i.test(n)?'knit':/sun|straw/i.test(n)?'straw':/cowboy/i.test(n)?'leather':/bucket/i.test(n)?'denim':/sailor/i.test(n)?'jersey':'felt');
const baked=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:28,specular:'#2a2228'});
const baseAdd=(...r)=>add(...r);
function add(p,g,c,x=0,y=0,z=0){const m=new T.Mesh(g,typeof c==='string'?(c===GOLD?GOLDM:mat(c)):c);m.position.set(x,y,z);p.add(m);return m;}
function grp(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
const cyl=(a,b,h,s=12,open=false)=>geo(`c${a},${b},${h},${s},${open}`,()=>new T.CylinderGeometry(a,b,h,s,1,open));
const ball=(r,d=2)=>geo(`b${r},${d}`,()=>new T.IcosahedronGeometry(r,d));
const box=(x,y,z)=>geo(`x${x},${y},${z}`,()=>new T.BoxGeometry(x,y,z));
const ring=(r,t)=>geo(`r${r},${t}`,()=>new T.TorusGeometry(r,t,6,16));
const lathe=(p,s=20)=>geo('l'+p+s,()=>new T.LatheGeometry(p.map(v=>new T.Vector2(...v)),s));
// merge a whole group into one vertex-coloured mesh (one draw call)
export function bake(g,mt){
  g.updateMatrixWorld(true);const pos=[],col=[],nor=[];
  g.traverse(o=>{
    if(!o.isMesh)return;
    const q=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld),p=q.attributes.position.array,n=q.attributes.normal.array,c=o.material.color;
    for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);col.push(c.r,c.g,c.b);nor.push(n[i],n[i+1],n[i+2]);}
    q.dispose();
  });
  const b=new T.BufferGeometry();
  b.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(mt?.map){const uv=[];g.traverse(o=>{if(o.isMesh){const q=o.geometry.index?o.geometry.toNonIndexed():o.geometry;uv.push(...q.attributes.uv.array);}});b.setAttribute('uv',new T.Float32BufferAttribute(uv,2));}
  if(!mt)b.setAttribute('color',new T.Float32BufferAttribute(col,3));
  b.setAttribute('normal',new T.Float32BufferAttribute(nor,3));return new T.Mesh(b,mt||baked);
}
// a tapered lock of hair along a curve
const lock=(pts,r)=>geo('lock'+pts+r,()=>{
  const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),g=new T.TubeGeometry(curve,24,r,10),P=g.attributes.position,v=new T.Vector3();
  for(let i=0;i<=24;i++){const u=i/24,o=curve.getPointAt(u),k=(1-u*.82)*(1+Math.sin(u*19)*.07);for(let j=0;j<=10;j++){const n=i*11+j;v.fromBufferAttribute(P,n).sub(o).multiplyScalar(k).add(o);P.setXYZ(n,v.x,v.y,v.z);}}
  g.computeVertexNormals();return g;});
const folds=(pts,len,amp)=>geo('fold'+pts+amp,()=>{
  const g=new T.LatheGeometry(pts.map(v=>new T.Vector2(...v)),72),P=g.attributes.position;
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),k=1+Math.sin(Math.atan2(x,z)*12)*amp*Math.min(1,Math.max(0,(1.1-y)/len));P.setX(i,x*k);P.setZ(i,z*k);}
  g.computeVertexNormals();return g;});
const BODY=[[.16,.95],[.178,1.02],[.108,1.2],[.13,1.28],[.158,1.35],[.15,1.41],[.14,1.46],[.06,1.54]];
const radius=y=>{for(let i=1;i<BODY.length;i++){const [a,p]=BODY[i-1],[b,q]=BODY[i];if(y<=q)return a+(b-a)*Math.max(0,(y-p)/(q-p));}return .055;};
function shell(g,c,y0,y1,pad){add(g,lathe([y0,...BODY.map(p=>p[1]).filter(y=>y>y0&&y<y1),y1].map(y=>[radius(y)+pad,y])),c).scale.z=.72;}
function skirt(g,c,len,flare,ruffle){
  const y=1.1-len;
  if(flare>.3)add(g,folds([[flare*.96,y-.05],[(flare+.2)/2,y+len*.5],[.19,1],[radius(1.12)+.015,1.12]],len,.075),light(c.color?c.color.getStyle():c)).scale.z=.85;
  add(g,folds([[flare,y],[(flare+.2)/2,y+len*.55],[.19,1],[radius(1.12)+.02,1.12]],len,flare>.24?.055:.02),c).scale.z=.85;
  if(ruffle)for(let t=0;t<ruffle;t++){const k=t/3,r=flare-(flare-.19)*k;for(let i=0;i<16;i++){const a=i*.393;add(g,ball(.04,1),c,Math.cos(a)*r,y+len*k*.8,Math.sin(a)*r*.85).scale.y=.6;}}
}
const GOLD='#d9a441',PAT=['','d','h','f','r','j','u','t','b'];
const accent=c=>['#ffffff','#ffd23f','#ff9ec4','#2ec4d6'].includes(c)?'#c91f66':'#fff3ea';
const light=c=>'#'+new T.Color(c).lerp(new T.Color('#ffffff'),.28).getHexString();
// details per item: t trim, s straps, c collar, u buttons, b bow, l belt, r stripes, d dots, f flowers, h hearts, k pockets, p pleats, z zip, g gems
const DECO={
  top:'th tb tr sb tu tr tbh tzb cuk lf bg zk bd cuk tf lbg tur tg sbh tfr tcbr tcg th cuj cbu th tb tur sbg uk jg tf zk sgb cut lb tj sfo tr zgl'.split(' '),
  bottom:'lpt tlb lf lbg tlk tl lur lut lb tlk tlk bh lt tlr tb tluk tl tlj th lb uplk tl tf tk tlk lk jt tlb tgo rl'.split(' '),
  dress:'stfb tgbp tlg sgz tgbh tlcu tgf trl bdt tgbf tlz sfg cugp sth tbq sgv sbog clfu cbqo sgd tdbl tfo gvqf culz lg tbqh sgvb tpl tlbf tqd sgjb tfq sjv tdbc tjgv tlbo sgov tqf sthb tgf sgl sbh qtf cul tcb tfb jt gjo qbd str sjg lb cuf stb qgl thb sz qob cul srf cqbh vgl tbd sgv sukl qthb jo sfo'.split(' '),
  shoes:'b s lw u l b ws s lw ws g f b u g f ls lw sb sg'.split(' ')
};
const NC=[...COLORS,...LIPS];
function tip(f,n,y){const l=n.len,a=add(f,n.flat?box(.012,.014,.006):ball(.0068,1),n.c,0,y-.005*l,.006);a.scale.set(1,n.flat?l:1.35*l,n.flat?1:.6);if(n.art)add(f,ball(.0038,0),n.c2,0,y-.011*l,.01);}
function hand(elb,skin,nail,s){
  const h=grp(elb,0,-.37,0);add(h,ball(.03),skin).scale.set(1,1.15,.55);
  for(let i=0;i<4;i++){const f=grp(h,(i-1.5)*.0125,-.022,0),n=i%3?.05:.044;f.rotation.x=.28+i%2*.07;add(f,cyl(.0085,.007,n,6),skin,0,-n/2,0);if(nail)tip(f,nail,-n);}
  const t=grp(h,-s*.026,-.008,.004);t.rotation.set(.2,0,s*.75);add(t,cyl(.01,.008,.036,6),skin,0,-.018,0);if(nail)tip(t,nail,-.036);
}
function stick(g,c,a,b,r){const p=new T.Vector3(...a),d=new T.Vector3(...b).sub(p),len=d.length(),m=add(g,cyl(r,r,1,6),c);m.position.copy(p).addScaledVector(d,.5);m.scale.y=len;m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());}
function bow(g,c,x,y,z,s=1){
  for(const k of [-1,1]){const w=add(g,cyl(0,.036,.07,8),c,x+k*.036*s,y,z);w.rotation.z=k*1.57;w.scale.set(s,s,s*.45);const t=add(g,box(.018,.075,.008),c,x+k*.022*s,y-.045*s,z);t.rotation.z=k*.35;t.scale.setScalar(s);}
  add(g,ball(.016*s,1),c,x,y,z+.008);
}
function flower(g,c,x,y,z){for(let i=0;i<5;i++)add(g,ball(.013,1),c,x+Math.cos(i*1.257)*.018,y+Math.sin(i*1.257)*.018,z);add(g,ball(.01,1),GOLD,x,y,z+.008);}
function heart(g,c,x,y,z){for(const k of [-1,1])add(g,ball(.012,1),c,x+k*.009,y+.006,z);add(g,cyl(.02,0,.024,4),c,x,y-.011,z).scale.z=.5;}
function deco(g,f,c,{y0,y1,pad,len=0,flare=0,sl=0,low=false,sg}){
  const S=sg||g;let tg=g;
  const A=accent(c),has=k=>f.includes(k),hem=1.1-len;
  const torso=(y,t,e=0)=>{const r=radius(y)+pad+e;return [Math.sin(t)*r,y,Math.cos(t)*r*.72];};
  const P=[[hem,flare],[1.1-len*.45,(flare+.2)/2],[1,.19],[1.12,radius(1.12)+.02]];
  const sr=y=>{for(let i=1;i<4;i++){const [p,q]=[P[i-1],P[i]];if(y<=q[0])return p[1]+(q[1]-p[1])*Math.max(0,(y-p[0])/(q[0]-p[0]||1));}return P[3][1];};
  const sk=(y,t,e=0)=>{const r=sr(y)+e+flare*.035;return [Math.sin(t)*r,y,Math.cos(t)*r*.85];};
  const band=(y,col)=>shell(g,col,y-.009,y+.009,pad+.007);
  if(has('o')){const m=1.1-len*.45;add(S,folds([[sr(m)+.05,m],[radius(1.12)+.035,1.12]],len*.45,.09),c).scale.z=.86;add(S,lathe([[sr(m)+.052,m],[sr(m+.03)+.05,m+.03]],40),accent(c)).scale.z=.86;}
  if(has('v')){const t=add(S,folds([[flare*.8+.1,hem-.03],[flare*.5,hem+len*.5],[.14,1.05]],len,.1),c,0,0,-flare*.42-.05);t.rotation.x=.2;t.scale.set(1,1,.42);}
  if(has('q'))for(const k of [-1,1])add(g,ball(.072,1),light(c),k*.175,1.445,0).scale.set(1,.85,.9);
  if(has('t')){if(!low){band(y1-.012,A);band(y0+.012,A);}if(flare)add(S,lathe([[sr(hem)+.008,hem],[sr(hem+.028)+.008,hem+.028]],28),A).scale.z=.85;}
  if(has('r')&&!low)for(let y=y0+.07;y<y1-.04;y+=.065)band(y,A);
  if(has('s')&&!sl)for(const k of [-1,1])for(const z of [1,-1])stick(g,c,[k*.075,1.42,z*.115],[k*.1,1.53,z*.02],.008);
  if(has('c'))for(const k of [-1,1])add(g,box(.085,.035,.012),A,k*.042,1.485,.098).rotation.z=k*.55;
  if(has('u'))for(let y=y0+.045;y<y1-.03;y+=.07)add(g,ball(.012,1),GOLD,...torso(y,0,.008));
  if(has('z'))stick(g,GOLD,torso(y0+.02,0,.006),torso(1.2,0,.006),.005),stick(g,GOLD,torso(1.2,0,.006),torso(y1-.03,0,.006),.005);
  if(has('g'))for(let i=-4;i<=4;i++)add(g,ball(.01,0),GOLD,...torso(y1-.035-(4-Math.abs(i))*.008,i*.2,.01));
  if(has('l')){shell(g,A,1.095,1.135,Math.max(pad,.022)+.008);add(g,box(.045,.038,.016),GOLD,0,1.115,(radius(1.115)+Math.max(pad,.022)+.01)*.73);}
  if(has('b'))bow(g,A,0,low||flare?1.11:Math.min(1.38,y1-.05),flare?.16:torso(1.38,0,.02)[2],1.1);
  if(has('k'))for(const k of [-1,1])add(g,box(.06,.055,.012),light(c),...torso(low?1.04:y0+.09,k*.6,.006)).rotation.y=k*.6;
  if(has('p')&&flare)for(let i=0;i<18;i++){const t=i*.349;stick(S,light(c),sk(1.08,t,.004),sk(1.1-len*.45,t,.006),.004);stick(S,light(c),sk(1.1-len*.45,t,.006),sk(hem+.02,t,.008),.005);}
  tg=flare?S:g;
  for(const [key,make] of [['j',(x,y,z)=>{stick(tg,'#fff8d0',[x-.014,y,z],[x+.014,y,z],.0035);stick(tg,'#fff8d0',[x,y-.018,z],[x,y+.018,z],.0035);}],['d',(x,y,z)=>add(tg,ball(.014,0),A,x,y,z)],['f',(x,y,z)=>flower(tg,A,x,y,z)],['h',(x,y,z)=>heart(tg,A,x,y,z)]]){
    if(!has(key))continue;
    for(let i=0;i<22;i++){const t=i*2.4,k=(i%6)/6;if(flare)make(...sk(hem+.05+k*(1.02-hem),t,.012));else if(!low)make(...torso(y0+.04+k*(y1-y0-.1),t,.012));}
  }
}
function shoeDeco(g,f,c){
  const A=accent(c),has=k=>f.includes(k);
  if(has('w')){add(g,box(.107,.028,.205),'#fff3ea',0,-.595,.048);add(g,ball(.052,1),'#fff3ea',0,-.595,.132).scale.set(1,.3,.65);}
  if(has('s'))for(const y of [-.53,-.49])add(g,ring(.04,.006),A,0,y).rotation.x=1.57;
  if(has('l'))for(let i=0;i<4;i++)for(const k of [-1,1])stick(g,A,[-.028*k,-.55+i*.033,.052+(i?0:.045)],[.028*k,-.52+i*.033,.052+(i?0:.02)],.004);
  if(has('u')){add(g,ring(.052,.008),A,0,-.45).rotation.x=1.57;add(g,box(.028,.028,.012),GOLD,0,-.45,.056);}
  if(has('b'))bow(g,A,0,-.535,.15,.7);
  if(has('g'))add(g,ball(.022,0),GOLD,0,-.55,.165);
  if(has('f'))for(let i=0;i<10;i++)add(g,ball(.028,1),'#fff3ea',Math.cos(i*.628)*.06,-.16,Math.sin(i*.628)*.06);
}
function extras(h,o,c,q){
  const k=o.hair,v=o.hat,A=accent(q),two=f=>{f(-1);f(1);};
  if(v===12){add(h,cyl(.34,.34,.025,24),q,0,.18).scale.z=.85;add(h,cyl(.11,.15,.17),q,0,.27);add(h,cyl(.153,.155,.035,20,true),A,0,.21);}
  if(v===13){add(h,cyl(.17,.15,.09),'#fff8f0',0,.23);add(h,cyl(.175,.175,.02),q,0,.19);bow(h,q,0,.2,.18,.8);}
  if(v===14){add(h,cyl(.14,.17,.09),q,0,.21);add(h,box(.42,.02,.42),q,0,.27).rotation.y=.4;stick(h,GOLD,[0,.29,0],[.2,.2,.12],.006);add(h,ball(.024),GOLD,.2,.19,.12);}
  if(v===15){add(h,cyl(.15,.19,.15),q,0,.21);add(h,cyl(.19,.29,.07,24,true),light(q),0,.13);}
  if(v===16)two(s=>bow(h,q,s*.16,.17,.08,1.7));
  if(v===17){add(h,ring(.19,.022),q,0,.09,.01).rotation.x=1.15;flower(h,A,.13,.17,.11);}
  if(k>=0){
    const L=light(c);
    two(s=>{if(k!==9)add(h,lock([[s*.17,.1,.09],[s*.205,-.03,.09],[s*.18,-.13,.1],[s*.195,-.23,.08]],.032),c);
      stick(h,L,[s*.03,.212,.075],[s*.13,.165,.13],.007);stick(h,L,[s*.13,.165,.13],[s*.19,.08,.1],.006);
      if([3,5,8,11].includes(k))bow(h,'#e8356d',s*(k===5?.23:k===8?.21:.15),k===5||k===8?.09:.13,k===8?.08:.07,.9);});
    if(k===2||k===10)bow(h,'#e8356d',0,.17,-.27,1.3);
  }
  if(v===0){for(let i=0;i<5;i++){const t=i*1.256;add(h,ball(.018,0),i%2?'#2ec4d6':'#e8356d',Math.sin(t)*.118,.24,Math.cos(t)*.118);add(h,ball(.012,0),'#fff3ea',Math.sin(t)*.115,.36,Math.cos(t)*.115);}}
  if(v===1){add(h,cyl(.135,.133,.05,20,true),A,0,.245);flower(h,A,.09,.25,.11);}
  if(v===2)add(h,ring(.19,.028),light(q),0,.11,-.02).rotation.x=1.45;
  if(v===3){add(h,cyl(.14,.162,.045,20,true),A,0,.215);add(h,box(.05,.045,.012),GOLD,0,.215,.155);}
  if(v===4){add(h,cyl(.16,.183,.04,20,true),A,0,.2);bow(h,A,.1,.2,.15,1.4);}
  if(v===5)add(h,cyl(.008,.012,.05,6),q,.05,.29);
  if(v===7)for(let i=0;i<6;i++)add(h,ball(.016,0),'#fff3ea',Math.cos(i*1.05)*.14,.38,Math.sin(i*1.05)*.14);
  if(v===8||v===9)two(s=>add(h,v===8?cyl(0,.045,.08,4):ball(.04,1),'#ff9ec4',s*(v===8?.117:.09),v===8?.23:.36,v===8?.04:.026).scale.set(v===8?1:.6,v===8?1:2.7,.4));
  if(v===10){add(h,ball(.022,0),'#e8356d',0,.255,.115);stick(h,GOLD,[-.13,.19,.1],[.13,.19,.1],.008);}
}
// merge the details on each joint so a dressed doll stays cheap to draw
export function compact(root){
  const groups=[],skins=SKINS.map(mat);root.traverse(o=>{if(o.isGroup)groups.push(o);});
  for(const g of groups){
    const buckets=new Map();
    for(const o of g.children){if(!o.isMesh||o.material.map)continue;const k=o.material.userData.keep||skins.includes(o.material)?o.material:null;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(o);}
    for(const [k,list] of buckets){if(list.length<2&&!k)continue;const t=new T.Group();t.add(...list);const x=bake(t,k);x.userData.own=true;g.add(x);}
  }
  return root;
}
export function flatten(root){
  root.updateMatrixWorld(true);const skins=SKINS.map(mat),buckets=new Map();
  root.traverse(o=>{if(!o.isMesh)return;const k=o.material.map||o.material.userData.keep||skins.includes(o.material)?o.material:null;if(!buckets.has(k))buckets.set(k,new T.Group());buckets.get(k).add(new T.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld),o.material));});
  const out=new T.Group();for(const [k,tmp] of buckets){const x=bake(tmp,k);x.userData.own=true;out.add(x);}return out;
}
export const dispose=g=>g.traverse(o=>{if(o.userData.own)o.geometry.dispose();});
export function buildAvatar(o){
  const g=new T.Group(),body=grp(g),up=grp(body,0,1.13),u=grp(up,0,-.95),skin=SKINS[o.skin],col=k=>COLORS[o.col[k]];
  const dress=ITEMS.dress[o.dress],top=ITEMS.top[o.top],bot=ITEMS.bottom[o.bottom],sh=ITEMS.shoes[o.shoes],sock=ITEMS.socks[o.socks],glove=ITEMS.gloves[o.gloves],sl=(dress||top)?.sl||0;
  const legs=[],arms=[],swing=grp(u,0,1.1),sw=grp(swing,0,-1.1);
  const GLV_=null;
  const fab=(k,it)=>it&&fabMat(col(k),fabricOf(it.n)),dressM=fab('dress',dress),topM=fab('top',top),botM=fab('bottom',bot);
  // a tube that runs down a two-part limb, split at the joint
  const sleeve=(a,b,joint,len,r,r2,c)=>{const n=Math.min(len,joint);if(n<=0)return;add(a,cyl(r,r2,n,10,true),c,0,-n/2);if(len>joint)add(b,cyl(r2,r2*.75,len-joint,10,true),c,0,-(len-joint)/2);};
  for(const s of [-1,1]){
    const hip=grp(body,s*.085,1.17),knee=grp(hip,0,-.56);legs.push({hip,knee});
    add(hip,lathe([[.04,-.56],[.052,-.34],[.08,-.1],[.075,.03]]),skin);
    add(knee,lathe([[.03,-.56],[.037,-.46],[.046,-.32],[.056,-.2],[.047,-.08],[.04,0]]),skin);add(knee,ball(.04),skin);
    if(sock){const n=sock.len;add(knee,cyl(n>.5?.047:.058,.033,Math.min(n,.54),10,true),fabMat(col('socks'),'knit'),0,-.56+Math.min(n,.54)/2);if(n>.54)add(hip,cyl(.07,.047,n-.54,10,true),fabMat(col('socks'),'knit'),0,-.56+(n-.54)/2);}
    if(sh){
      const c=col('shoes'),S=shiny(c,85,'#ffffff');
      add(knee,box(.095,.065,.19),S,0,-.57,.045);add(knee,ball(.048),S,0,-.575,.13).scale.set(1,.65,1);
      if(sh.h>.08)add(knee,cyl(.045+sh.h*.035,.047,sh.h),S,0,-.57+sh.h/2);
      if(sh.heel){if(sh.heel<=.04||/platform|wedge/i.test(sh.n))add(knee,box(.105,sh.heel,.21),S,0,-.6-sh.heel/2,.045);else add(knee,box(.035,sh.heel,.045),S,0,-.6-sh.heel/2,-.035);}
      shoeDeco(knee,DECO.shoes[o.shoes],c);
    }else add(knee,box(.075,.045,.17),skin,0,-.575,.04);
    if(bot&&!dress&&!bot.flare)sleeve(hip,knee,.56,bot.len*1.15,.092+bot.wide,.06+bot.wide,botM);
    if(bot&&!dress&&!bot.flare){const f=DECO.bottom[o.bottom],c=col('bottom'),d=Math.min(1.1,bot.len*1.15),low=d>.56;
      if(f.includes('t'))add(low?knee:hip,ring(low?(.06+bot.wide)*.76:.062+bot.wide,.009),light(c),0,low?.56-d:-d).rotation.x=1.57;
      if(f.includes('k')&&bot.wide+bot.len>.5)add(hip,box(.025,.11,.09),light(c),s*(.085+bot.wide),-.34);
      if(f.includes('r'))stick(hip,accent(c),[s*(.094+bot.wide),0,0],[s*(.07+bot.wide),-Math.min(d,.56),0],.008);}
    if(sock){const y=-.56+Math.min(sock.len,.54);if(sock.len<=.54)for(const k of [0,.035])add(knee,ring(.05-(.54-sock.len)*.02,.007),accent(col('socks')),0,y-k).rotation.x=1.57;else add(hip,ring(.07,.011),accent(col('socks')),0,-.56+sock.len-.54).rotation.x=1.57;}
    const sho=grp(u,s*.175,1.45),elb=grp(sho,0,-.32);arms.push({sho,elb,s});
    add(sho,cyl(.04,.028,.32),skin,0,-.16);add(sho,ball(.043),skin);
    add(elb,cyl(.028,.02,.32),skin,0,-.16);add(elb,ball(.029),skin);hand(elb,skin,!glove&&o.nail>=0?{c:NC[o.nail],c2:NC[o.nail2]||'#fff8f0',art:o.art,len:[1,1,1.6,2.4,1.9,.7][o.shape],flat:o.shape===1||o.shape===4}:null,s);
    if(sl)sleeve(sho,elb,.32,sl,.058,.044,dress?dressM:topM);
    if(sl>.3)add(elb,ring(.038,.01),light(col(dress?'dress':'top')),0,.32-sl).rotation.x=1.57;
    if(glove){add(elb,ring(.038,.007),accent(col('gloves')),0,-.32+glove.len).rotation.x=1.57;add(elb,cyl(.036,.027,glove.len),fabMat(col('gloves'),'satin'),0,-.32+glove.len/2);add(elb,ball(.034),fabMat(col('gloves'),'satin'),0,-.36).scale.set(.85,1.8,.6);}
  }
  shell(u,skin,.95,1.54,0);shell(u,'#141217',.95,1.1,.006);shell(u,'#141217',1.3,1.42,.006);
  add(u,cyl(.04,.048,.12),skin,0,1.57);
  if(dress){shell(u,dressM,1.08,1.44,.02);skirt(sw,dressM,dress.len*1.2,dress.flare,dress.r);}
  else{
    if(top){shell(u,topM,Math.max(top.b,.98),top.sl?1.52:1.44,top.pad);if(top.b<.98||top.r)skirt(sw,topM,1.1-Math.min(top.b,1.02),.25,top.r);}
    if(bot){if(bot.flare)skirt(sw,botM,bot.len*1.2,bot.flare,bot.r);else shell(u,botM,.95,1.12,.018);}
  }
  if(dress)deco(u,(DECO.dress[o.dress]||ITEMS.dress[o.dress]?.d||'')+PAT[o.pat],col('dress'),{y0:1.08,y1:1.44,pad:.02,len:dress.len*1.2,flare:dress.flare,sl,sg:sw});
  else{
    if(top)deco(u,DECO.top[o.top]+PAT[o.pat],col('top'),{y0:Math.max(top.b,.98),y1:top.sl?1.5:1.44,pad:top.pad,sl:top.sl,sg:sw});
    if(bot)deco(u,DECO.bottom[o.bottom]+PAT[o.pat],col('bottom'),{y0:.97,y1:1.1,pad:.02,len:bot.flare?bot.len*1.2:0,flare:bot.flare,low:true,sg:sw});
  }
  const head=grp(u,0,1.77);head.scale.setScalar(.88);const eyes=makeHead(head,o,skin,col);
  const dangles=[];
  for(const i of o.acc){if(i===6){const hold=grp(arms[0].elb,0,-.38);dangles.push(hold);accessory(grp(hold,-.3,-1.19,0),i,col('acc'),legs,arms);}else accessory(u,i,col('acc'),legs,arms);}
  if(o.hand>=0){const hold=grp(arms[1].elb,0,-.39,.01);dangles.push(hold);prop(hold,o.hand,col('hand'));}
  body.position.y=sh?sh.heel:0;
  if(!sh||sh.h<=.25)for(const l of legs){const f=grp(l.knee,0,-.54);for(const q of [...l.knee.children])if(q.isMesh&&q.position.y<-.44){q.position.y+=.54;f.add(q);}l.foot=f;}
  g.userData={dangles,holds:o.hand>=0,face:head.userData.face,walk:o.walk,swing,hang:head.userData.hang,body,up,head,eyes,legs,arms,pose:o.pose,base:body.position.y,long:(dress?.len||bot?.len||0)>.6,w:0,ph:0};
  return g;
}
const FACES=new Map();
function faceMat(f,ownLip,closed){
  const key=[f.n,f.eye,f.lip,ownLip,closed].join();if(FACES.has(key))return FACES.get(key);
  const cv=document.createElement('canvas');cv.width=512;cv.height=420;const c=cv.getContext('2d'),fx=f.fx,ink='#2a141c';
  c.lineCap=c.lineJoin='round';
  const path=(d,fill,stroke,w)=>{const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p);}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p);}};
  const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,7);c.fill();};
  const blush=(x,y,r,a)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,95,130,'+a+')');g.addColorStop(1,'rgba(255,95,130,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);};
  for(const s of [-1,1]){
    c.save();c.translate(256+s*84,203);c.scale(s*1.16,1.16); // drawn once, mirrored
    if(f.shade){c.globalAlpha=.55;c.filter='blur(5px)';path('M-44 -6 C-30 -48 30 -52 56 -30 C40 -34 0 -38 -44 -6Z',f.shade);c.filter='none';c.globalAlpha=1;}
    path('M-38 -52 Q4 -74 46 -58',null,'#4a2a22',8);
    if(closed){path('M-38 2 Q0 26 40 -4',null,ink,9);path('M34 2 L52 6',null,ink,6);}
    else{
      const eye='M-38 4 C-28 -30 20 -38 42 -10 C32 26 -18 36 -38 4Z';
      path(eye,'#ffffff');c.save();c.clip(new Path2D(eye));
      const g=c.createLinearGradient(0,-28,0,28);g.addColorStop(0,ink);g.addColorStop(.55,f.eye);g.addColorStop(1,'#ffffff');
      c.fillStyle=g;c.beginPath();c.ellipse(2,-1,22,28,0,0,7);c.fill();c.strokeStyle=ink;c.lineWidth=3;c.stroke();dot(2,-2,10,ink);c.restore();
      dot(-6*s,-14,8,'#ffffff');dot(10*s,12,4,'#ffffff');
      path('M-40 4 C-28 -32 20 -40 44 -12',null,ink,10);path('M40 -15 Q52 -20 57 -30 M32 -24 Q40 -33 42 -41',null,ink,5);
      path('M-20 26 Q4 34 28 19',null,'rgba(42,20,28,.45)',3);
    }
    if(fx.includes('w'))path('M36 -14 Q56 -18 70 -34 Q60 -10 40 -4Z',ink);
    c.restore();
    blush(256+s*118,272,fx.includes('o')?52:38,fx.includes('o')?.6:.38);
    if(fx.includes('g'))for(let i=0;i<6;i++)dot(256+s*(62+i*14),252+(i%2)*9,3.5,i%2?'#fff':'#ffd257');
    if(fx.includes('f'))for(let i=0;i<9;i++)dot(256+s*(48+(i%5)*15),250+(i%3)*9,2.6,'rgba(140,75,45,.7)');
    if(fx.includes('r'))for(let i=0;i<4;i++)dot(256+s*(134+i*5),206+i*17,5,'#bff4ff');
    if(fx.includes('b'))for(const y of [0,18]){c.fillStyle=y?'#d6409f':'#2ec4d6';c.beginPath();c.ellipse(256+s*132,252+y,y?11:15,y?8:11,s*-.5,0,7);c.fill();}
  }
  // small nose shadow and soft, glossy lips
  path('M248 256 Q256 262 264 256',null,'rgba(120,50,50,.35)',4);
  const lips='M222 312 C236 298 248 300 256 307 C264 300 276 298 290 312 C276 336 236 336 222 312Z';
  path(lips,f.lip,fx.includes('d')&&!ownLip?'#3a1020':'rgba(90,20,40,.35)',fx.includes('d')?5:2.5);
  path('M224 312 Q256 320 288 312',null,'rgba(70,10,30,.55)',3);path('M240 325 Q250 329 262 327',null,'rgba(255,255,255,.7)',5);
  const star=(x,y,col)=>path(`M${x} ${y-16} L${x+4} ${y-4} L${x+16} ${y} L${x+4} ${y+4} L${x} ${y+16} L${x-4} ${y+4} L${x-16} ${y} L${x-4} ${y-4}Z`,col);
  if(fx.includes('h'))path('M374 282 C350 266 356 246 368 250 C372 251 374 256 374 258 C374 256 376 251 380 250 C392 246 398 266 374 282Z','#e8356d');
  if(fx.includes('s'))star(372,266,'#ffd257');
  if(fx.includes('t'))path('M330 244 Q342 262 330 266 Q318 262 330 244Z','#8fd8ff');
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mt=new T.MeshPhongMaterial({map,transparent:true,depthWrite:false,shininess:25,specular:'#181010',emissive:'#ffffff',emissiveMap:map,emissiveIntensity:.14});
  FACES.set(key,mt);return mt;
}
function makeHead(h,o,skin,col){
  add(h,ball(.2,3),skin).scale.set(.95,1.05,.95);
  const base=ITEMS.face[o.face],f=base&&{...base,lip:o.lip>=0?LIPS[o.lip]:base.lip,eye:o.eye>=0?EYES[o.eye]:base.eye},eyes=grp(h),hang=grp(h,0,.08,-.04),hin=grp(hang,0,-.08,.04);h.userData.hang=hang;
  if(f){ // the face is painted, then wrapped onto the front of the head
    const open=faceMat(f,o.lip>=0,false),shut=faceMat(f,o.lip>=0,true);
    const m=new T.Mesh(geo('facepatch',()=>new T.SphereGeometry(.2015,32,24,Math.PI/2-1.1,2.2,.7,1.8)),open);m.scale.set(.95,1.05,.95);m.renderOrder=1;h.add(m);h.userData.face={m,open,shut};
    add(h,ball(.012),skin,0,-.04,.188).scale.set(1,.8,.8);
  }else if(o.hair<0&&o.hat<0)for(const s of [-1,1])add(h,cyl(0,.08,.18),skin,s*.11,.2,0).rotation.z=-s*.35;
  const k=o.hair,cs=col('hair'),c=shiny(cs,60,'#ffffff99');
  const chain=(x,y,z,n,r,dx,wave)=>{if(k!==8&&k!==11){const pts=[0,1,2,3,4].map(i=>{const u=i/4*(n-1);return [x+dx*u+Math.sin(u*1.7)*wave,y-u*r*.95,z+Math.cos(u*1.7)*wave*.6];});add(hin,lock(pts,r*1.05),c);add(hin,ball(r*.95),c,...pts[0]);return;}for(let i=0;i<n;i++)add(hin,ball(r*(1-i*.06)),c,x+dx*i+Math.sin(i*1.7)*wave,y-i*r*.95,z);};
  if(k>=0){
    add(h,geo('cap',()=>new T.SphereGeometry(.22,18,10,0,Math.PI*2,0,Math.PI*.52)),c,0,.015,-.01).rotation.x=-.45;
    if(k!==9)for(const s of [-1,1])add(h,lock([[s*-.01,.205,.085],[s*.07,.175,.16],[s*.145,.12,.155],[s*.2,.02,.095]],.042),c);
    if(k===0)add(h,geo('bob',()=>new T.LatheGeometry([[.23,-.17],[.26,-.06],[.21,.09]].map(v=>new T.Vector2(...v)),20,1,Math.PI*2-2)),c,0,0,-.03);
    if(k===1||k===10)add(hin,lathe([[.2,-.5],[.24,-.25],[.19,.05]],14),c,0,0,-.1).scale.z=.55;
    if(k===2){add(h,ball(.08),c,0,.14,-.2);chain(0,.08,-.27,7,.085,0,.03);}
    if(k===6)for(let i=-2;i<=2;i++)chain(i*.09,0,-.14-(2-Math.abs(i))*.03,6,.085,i*.01,.035);
    if(k===7){add(h,ball(.12),c,0,.26,-.04);add(h,ring(.08,.025),c,0,.19,-.04).rotation.x=1.57;}
    if(k===10){add(h,ball(.09),c,0,.23,-.07);}
    for(const s of [-1,1]){
      if(k===3||k===11)add(h,ball(.095),c,s*.15,.19,-.02);
      if(k===5)chain(s*.24,.08,-.05,7,.1,s*.012,.04);
      if(k===8||k===11)chain(s*.21,-.02,0,8,.055,s*.008,.012);
    }
    if(k===12)for(let i=-3;i<=3;i++)chain(i*.075,.02,-.12-(3-Math.abs(i))*.025,7,.075,i*.008,.055);
    if(k===13){add(h,ball(.09),c,.18,.12,-.06);chain(.24,.08,-.02,8,.105,.008,.03);}
    if(k===14){add(h,ball(.085),c,0,.22,-.1);chain(0,.24,-.2,9,.11,0,.02);}
    if(k===15){add(hin,lathe([[.19,-.55],[.25,-.25],[.19,.05]],20),c,0,0,-.1).scale.z=.55;for(let i=-3;i<=3;i++)add(h,ball(.055),c,i*.045,.13-Math.abs(i)*.008,.155).scale.set(.75,1.15,.5);}
    if(k===16)for(let i=-2;i<=2;i++)chain(i*.1,.04,-.13,11,.082,i*.01,.045);
    if(k===17)for(const s of [-1,1]){add(h,ball(.1),c,s*.15,.19,-.02);chain(s*.23,.14,-.06,8,.06,s*.014,.025);}
    if(k>=18){ // [locks, length, thickness, wave, buns, fringe]
      const [cnt,len,r,wv,bun,fr]=[[5,4,.1,0,0,0],[4,9,.085,.05,0,0],[7,4,.075,.05,0,1],[2,7,.1,.02,0,1],[0,0,0,0,2,0],[5,13,.095,.01,0,0],[6,5,.07,.035,0,1],[6,7,.06,.075,0,0],[0,0,0,0,1,1],[11,2,.13,.02,0,0],[5,8,.1,0,0,1],[1,12,.12,.06,0,0]][k-18];
      for(let i=0;i<cnt;i++){const u=cnt>1?i/(cnt-1)*2-1:0;chain(u*(k===21?.23:.19),.06-Math.abs(u)*.03,-.13+Math.abs(u)*.05,len,r,u*.008,wv);}
      for(let i=0;i<bun;i++)add(h,ball(bun>1?.13:.11),c,bun>1?(i?.16:-.16):0,bun>1?.19:.26,-.04);
      if(fr)for(let i=-3;i<=3;i++)add(h,ball(.05),c,i*.043,.135-Math.abs(i)*.01,.158).scale.set(.75,1.1,.5);
    }
    if(k===4)for(let i=0;i<9;i++){const a=i/8*Math.PI;add(h,ball(.11),c,Math.cos(a)*.2,Math.sin(a)*.18+.03,-.09);}
  }
  const v=o.hat,qs=col('hat'),q=hatMat(qs,ITEMS.hat[o.hat]?.n||''),two=f=>{f(-1);f(1);};
  if(v===0){add(h,cyl(.12,.11,.08,16,true),q,0,.24);for(let i=0;i<5;i++){const a=i*1.256;add(h,cyl(0,.03,.08,6),q,Math.sin(a)*.115,.31,Math.cos(a)*.115);}}
  if(v===1){add(h,cyl(.21,.21,.02),q,0,.21);add(h,cyl(.13,.12,.24),q,0,.33);}
  if(v===2){add(h,ball(.21),q,0,.11,-.02).scale.y=.75;add(h,ball(.06),q,0,.29);}
  if(v===3){add(h,cyl(.34,.34,.02),q,0,.18);add(h,cyl(0,.17,.4),q,0,.38);}
  if(v===4){add(h,cyl(.4,.42,.025,20),q,0,.17);add(h,cyl(.14,.18,.13),q,0,.23);}
  if(v===5)add(h,ball(.19),q,.05,.19,0).scale.set(1.2,.4,1.1);
  if(v===6){two(s=>add(h,cyl(.075,0,.14,6),q,s*.08,.23,.05).rotation.z=s*Math.PI/2);add(h,ball(.035),q,0,.23,.05);}
  if(v===7)add(h,ring(.14,.018),q,0,.37).rotation.x=1.4;
  if(v===8)two(s=>add(h,cyl(0,.085,.14,4),q,s*.12,.24,0).rotation.z=-s*.4);
  if(v===9)two(s=>add(h,ball(.07),q,s*.09,.36,0).scale.set(.75,2.4,.4));
  if(v===10)for(let i=-3;i<=3;i++)add(h,cyl(0,.022,.11-Math.abs(i)*.018,6),q,i*.04,.24-i*i*.006,.1);
  if(v===11){for(let i=0;i<5;i++){const a=i*1.256;add(h,ball(.045),q,.16+Math.cos(a)*.05,.13+Math.sin(a)*.05,.11);}add(h,ball(.03),'#ffd23f',.16,.13,.14);}
  for(const s of [-1,1]){add(h,ball(.035,1),skin,s*.19,-.02,0).scale.set(.5,1,.8);}
  extras(h,o,cs,qs);
  if(v===18){add(h,cyl(.14,.14,.12),'#fff8f0',0,.22);for(let i=0;i<5;i++)add(h,ball(.095),'#fff8f0',Math.cos(i*1.26)*.09,.32,Math.sin(i*1.26)*.09);}
  if(v===19){add(h,cyl(.3,.3,.03,3),q,0,.2);add(h,cyl(.12,.17,.13),q,0,.27);add(h,ball(.03),'#fff8f0',0,.27,.165);}
  if(v===20)for(const s of [-1,1]){stick(h,'#8a6242',[s*.09,.17,0],[s*.2,.42,0],.018);stick(h,'#8a6242',[s*.14,.28,0],[s*.28,.33,0],.012);stick(h,'#8a6242',[s*.17,.35,0],[s*.12,.45,0],.01);}
  if(v===21){add(h,ball(.205),q,0,.1,-.01).scale.y=.6;stick(h,'#ffd257',[0,.2,0],[0,.31,0],.008);for(const s of [-1,1])add(h,box(.14,.008,.04),'#e8356d',s*.075,.31,0);}
  if(v===22){add(h,ball(.29),q,0,.17,-.02).scale.set(1.15,.55,1.15);for(let i=0;i<7;i++)add(h,ball(.035),'#fff8f0',Math.cos(i)*.2,.29,Math.sin(i)*.2);}
  if(v===23)for(let i=0;i<5;i++){const t=i*1.257;add(h,cyl(0,.028,.07,4),'#ffd257',.16+Math.sin(t)*.045,.15+Math.cos(t)*.045,.12).rotation.z=-t;}
  return eyes;
}
function accessory(g,i,c,legs,arms){
  const kind=ACC_KIND[i],M=kind?kindMat(kind,c):c,add=(p,g2,col,...r)=>baseAdd(p,g2,col===c?M:col==='#171520'?LENS:col==='#fff8f0'?PEARL:col,...r);
  const two=f=>{f(-1);f(1);};
  if(i===16)for(let k=0;k<22;k++){const t=k*.2856;add(g,ball(.014,1),'#fff8f0',Math.sin(t)*.082,1.52-Math.max(0,Math.cos(t))*.06,Math.cos(t)*.085);}
  if(i===17)two(s=>add(g,ring(.038,.006),c,s*.19,1.665,.035).rotation.y=1.2);
  if(i===18)two(s=>flower(g,c,s*.195,1.69,.05));
  if(i===19)for(let k=0;k<12;k++){const t=k*.524;flower(g,k%2?c:'#ff9ec4',Math.sin(t)*.19,1.9,Math.cos(t)*.19);add(g,ball(.03,0),'#3f9d6c',Math.sin(t+.26)*.19,1.89,Math.cos(t+.26)*.19);}
  if(i===20){add(g,geo('band',()=>new T.TorusGeometry(.215,.018,6,20,Math.PI)),c,0,1.77,0);two(s=>add(g,cyl(.07,.07,.055),c,s*.215,1.76,0).rotation.z=1.57);}
  if(i===21)two(s=>[[.34,1.62,.17,.3],[.3,1.24,.12,-.5]].forEach(([x,y,r,z])=>{const w=add(g,ball(r,2),light(c),s*x,y,-.2);w.scale.set(1.5,.8,.08);w.rotation.z=s*z*1.6;for(let k=0;k<3;k++)add(g,ball(.015,0),'#fff3ea',s*(x+k*.05-.05),y+(k-1)*.03,-.18);}));
  if(i===22)two(s=>add(g,cyl(0,.04,.14,8),c,s*.1,1.97,.04).rotation.z=-s*.4);
  if(i===23){for(let k=0;k<3;k++)flower(arms[0].elb,c,-.015+k*.015,-.27-k*.02,.035);}
  if(i===24)for(const a of arms)for(const y of [-.16,-.19])add(a.sho,ring(.04,.007),c,0,y).rotation.x=1.57;
  if(i===25)for(const l of legs)add(l.knee,ring(.038,.007),c,0,-.49).rotation.x=1.57;
  if(i===26)for(let k=0;k<30;k++){const t=k*.2094;add(g,ball(.016,1),k%3?'#fff8f0':c,Math.sin(t)*.19,1.075-Math.max(0,Math.cos(t))*.035,Math.cos(t)*.14);}
  if(i===27){stick(g,c,[-.14,1.49,.08],[.2,1.04,.13],.009);stick(g,c,[-.14,1.49,-.08],[.2,1.04,-.11],.009);add(g,box(.14,.12,.07),c,.25,.99,.04);add(g,ball(.015,0),GOLD,.25,1.0,.082);}
  if(i===28){for(let k=0;k<18;k++){const t=k*.349;add(g,ball(.055,1),k%2?c:light(c),Math.sin(t)*.19,1.47,Math.cos(t)*.13);}for(let k=1;k<8;k++)add(g,ball(.052,1),k%2?c:light(c),.17,1.47-k*.075,.11);}
  if(i===29){stick(g,c,[-.13,1.47,.1],[.14,1.09,.15],.022);flower(g,'#ffd23f',.13,1.1,.175);}
  if(i===30){const v=add(g,cyl(.14,.34,.8,20,true),light(c),0,1.58,-.19);v.scale.z=.3;v.rotation.x=.16;for(let k=-3;k<=3;k++)flower(g,'#fff3ea',k*.05,1.96-k*k*.006,.02);}
  if(i===31)two(s=>{for(const k of [-1,1])add(g,ball(.028),c,s*.064+k*.018,1.785,.19).scale.z=.3;add(g,cyl(.04,0,.05,4),c,s*.064,1.752,.19).scale.z=.3;});
  if(i===32){add(g,ball(.1),'#fff8f0',0,1.0,-.17);for(let k=0;k<8;k++)add(g,ball(.035),'#fff8f0',Math.cos(k*.8)*.08,1.0+Math.sin(k*.8)*.08,-.19);}
  if(i===33)bow(g,c,0,1.53,.085,1.3);
  if(i===34)two(s=>bow(g,c,s*.17,1.47,.07,1.1));
  if(i===35){stick(g,'#fff8f0',[.27,.98,.02],[.5,2.15,-.05],.004);add(g,ball(.17),c,.5,2.32,-.05).scale.y=1.2;}
  if(i===0){add(g,ring(.075,.01),c,0,1.5,.04).rotation.x=1.9;heart(g,'#e8356d',0,1.42,.118);}
  if(i===6){add(g,ball(.014,0),GOLD,.3,1.06,.045);bow(g,accent(c),.3,1.0,.048,.7);}
  if(i===5)two(s=>add(g,ball(.028,1),GOLD,s*.11,1.47,.09));
  if(i===1||i===2)two(s=>{add(g,ring(.043,.007),c,s*.064,1.775,.18);if(i===2)add(g,cyl(.042,.042,.008),'#171520',s*.064,1.775,.18).rotation.x=1.57;});
  if(i===3)two(s=>add(g,ball(.028,0),c,s*.185,1.69,.03));
  if(i===4)two(s=>{for(let k=0;k<3;k++){const w=add(g,ball(.2-k*.04),c,s*(.28+k*.05),1.55-k*.19,-.17);w.scale.set(1.3,.55,.12);w.rotation.z=s*(.6-k*.5);}});
  if(i===5)add(g,cyl(.17,.42,1.1,16,true),c,0,.92,-.13).scale.z=.35;
  if(i===6){add(g,box(.17,.13,.08),c,.3,1.02,0);add(g,ring(.085,.009),c,.28,1.13,0);}
  if(i===7)add(g,ring(.17,.022),c,0,1.09,0).rotation.x=1.57;
  if(i===8){add(g,ring(.08,.035),c,0,1.53,0).rotation.x=1.57;add(g,box(.07,.32,.035),c,.06,1.36,.13);}
  if(i===9)for(let k=0;k<8;k++)add(g,ball(.06-k*.004),c,0,.98-k*.07+k*k*.008,-.16-k*.07);
  if(i===10)for(const l of legs)for(let k=0;k<4;k++)add(l.knee,ring(.06,.028),c,0,-.24-k*.085).rotation.x=1.57;
  if(i===11)add(g,ring(.047,.012),c,0,1.57,0).rotation.x=1.57;
  if(i===12){add(g,box(.24,.3,.13),c,0,1.32,-.165);two(s=>add(g,box(.025,.26,.02),c,s*.08,1.38,.12));}
  if(i===13)two(s=>{add(g,cyl(.1,0,.2,4),c,s*.11,1.14,-.19).rotation.z=s*1.57;add(g,box(.05,.34,.02),c,s*.06,.95,-.2).rotation.z=s*.25;});
  if(i===14)for(const a of arms)add(a.elb,ring(.028,.009),c,0,-.28).rotation.x=1.57;
  if(i===15)two(s=>add(g,cyl(.07,0,.13,4),c,s*.07,1.49,.13).rotation.z=s*1.57);
}
function prop(g,i,c){
  const kind=PROP_KIND[i],M=kind?kindMat(kind,c):c,add=(p,g2,col,...r)=>baseAdd(p,g2,col===c?M:col,...r);
  if(i===8){stick(g,'#ffffff',[0,-.05,.04],[0,.2,.04],.007);add(g,cyl(.08,.08,.025),c,0,.27,.04).rotation.x=1.57;add(g,ring(.045,.009),'#fff3ea',0,.27,.056);}
  if(i===9){stick(g,'#2f7a4b',[0,-.08,.04],[0,.2,.04],.007);for(let k=0;k<7;k++)add(g,ball(.028,1),c,Math.cos(k)*.025,.22+k*.004,.04+Math.sin(k)*.025);add(g,ball(.025,0),'#3f9d6c',.03,.08,.04).scale.y=.4;}
  if(i===10){add(g,box(.14,.18,.04),c,0,.02,.06);add(g,box(.12,.165,.045),'#fff8f0',.014,.02,.06);heart(g,GOLD,0,.02,.09);}
  if(i===11){add(g,box(.15,.1,.06),c,0,.02,.06);add(g,cyl(.033,.033,.04),'#23202b',0,.02,.1).rotation.x=1.57;add(g,ball(.012,0),GOLD,.05,.08,.07);}
  if(i===12){stick(g,'#ffffff',[0,-.05,0],[0,.85,0],.008);add(g,cyl(0,.42,.18,10),c,0,.9,0);for(let k=0;k<10;k++)add(g,ball(.018,0),GOLD,Math.cos(k*.628)*.42,.81,Math.sin(k*.628)*.42);}
  if(i===13){add(g,ball(.085),c,0,-.05,.06);add(g,ball(.065),c,0,.06,.06);for(const s of [-1,1]){add(g,cyl(0,.028,.05,4),c,s*.042,.125,.06);add(g,ball(.01,0),'#23202b',s*.022,.07,.122);}bow(g,'#ff9ec4',0,.005,.13,.7);}
  if(i===14){add(g,cyl(.05,.005,.14),'#d2a679',0,.02,.05);add(g,ball(.055),c,0,.11,.05);add(g,ball(.042),'#fff3ea',0,.175,.05);add(g,ball(.016,0),'#d62839',0,.22,.05);}
  if(i===15){stick(g,GOLD,[0,0,.04],[0,-.1,.04],.006);for(let k=0;k<5;k++){const t=k*1.257;add(g,cyl(0,.045,.11,4),c,Math.sin(t)*.07,-.19+Math.cos(t)*.07,.04).rotation.z=-t;}add(g,ball(.06),c,0,-.19,.04).scale.z=.5;}
  if(i===0){bow(g,'#e8356d',0,0,.14,1);for(const s of [-1,1])add(g,ball(.012,0),'#23202b',s*.024,.075,.11);add(g,ball(.022,1),'#fff3ea',0,.045,.11);}
  if(i===1)bow(g,'#e8356d',0,.03,.11,1);
  if(i===2){add(g,cyl(.06,.06,.018),'#fff3ea',0,.09,.05);for(let k=0;k<6;k++)add(g,ball(.012,0),'#23202b',Math.cos(k)*.035,-.055+(k%2)*.02,.05+.042);}
  if(i===4)add(g,ring(.022,.006),GOLD,0,.085,.04).rotation.x=1.57;
  if(i===7)add(g,box(.074,.13,.004),'#bfe3ff',0,.045,.07);
  if(i===0){add(g,ball(.09),c,0,-.06,.05);add(g,ball(.065),c,0,.06,.05);for(const s of [-1,1])add(g,ball(.026),c,s*.05,.12,.05);}
  if(i===1){add(g,cyl(.07,.015,.2),'#f4e2c4',0,.04,.04);for(let k=0;k<7;k++)add(g,ball(.04,1),k%2?c:'#ff9ec4',Math.cos(k)*.06,.15+(k%3)*.02,.04+Math.sin(k)*.06);}
  if(i===2){add(g,cyl(.055,.04,.16),c,0,0,.05);add(g,cyl(.008,.008,.14),'#ffffff',.01,.13,.05);}
  if(i===3){add(g,cyl(.01,.01,.36),'#ffffff',0,.1,.04);add(g,ball(.065,0),c,0,.31,.04);}
  if(i===4){add(g,cyl(.018,.022,.16),'#23202b',0,.02,.04);add(g,ball(.045),c,0,.12,.04);}
  if(i===5)for(let k=-3;k<=3;k++){const b=add(g,box(.045,.24,.006),c,Math.sin(k*.3)*.12,Math.cos(k*.3)*.12,.05);b.rotation.z=-k*.3;}
  if(i===6){add(g,cyl(.003,.003,.7),'#ffffff',0,.32,0);add(g,ball(.16),c,0,.82,0).scale.y=1.2;}
  if(i===7){add(g,box(.09,.16,.015),c,0,.04,.06);add(g,ball(.015),'#23202b',.02,.09,.07);}
}
// Spring-driven animation: every joint chases a target, so moves overshoot and settle naturally.
// speed: world units per second. pose: false, true (the outfit's pose), a pose number, 'win' or 'clap'.
const ease=k=>k*k*(3-2*k),yawQ=new T.Quaternion(),partQ=new T.Quaternion(),swingQ=new T.Quaternion(),swingE=new T.Euler();
// a: stride, k: knee lift, r: arm swing, b: bounce, s: hip sway, tw: waist twist, c: leg crossover, f: tempo, t: tiptoe, l: lean
const WALK=[
  {a:.46,k:1.15,r:.42,b:.045,s:.035,tw:.22,c:.055,f:1,t:0,l:.035},
  {a:.4,k:1,r:.2,b:.02,s:.075,tw:.3,c:.14,f:.88,t:0,l:.02},
  {a:.5,k:1.45,r:.6,b:.12,s:.03,tw:.15,c:.03,f:1.15,t:0,l:.08},
  {a:.42,k:1.05,r:.3,b:.03,s:.1,tw:.34,c:.11,f:.95,t:0,l:.03,hip:1},
  {a:.3,k:.6,r:.25,b:.03,s:.04,tw:.14,c:.06,f:1.15,t:.8,l:-.03},
  {a:.5,k:1.6,r:.55,b:.15,s:.02,tw:.1,c:.02,f:.82,t:0,l:.05,skip:1},
  {a:.58,k:1.3,r:.6,b:.06,s:.05,tw:.26,c:.07,f:1,t:0,l:-.06}];
export function jump(g){const st=g.userData.st;if(st&&st.jt>.3){st.jt=0;return true;}return false;}
export function animate(g,t,speed,pose,dt=.016){
  const d=g.userData,st=d.st||={ph:0,w:0,run:0,j:{},pop:9,spin:false,yaw:g.rotation.y,seed:Math.random()*7,jt:9},W=WALK[d.walk||0];
  dt=Math.min(dt,.033);speed=speed===true?2:+speed||0;
  const damp=(a,b,r)=>a+(b-a)*(1-Math.exp(-r*dt));
  if(st.pid!==pose){st.pid=pose;st.et=0;}st.et+=dt;
  st.w=damp(st.w,speed>.2?1:0,8);st.run=damp(st.run,T.MathUtils.clamp((speed-3.6)/1.6,0,1),6);st.ph+=dt*(speed>.2?2.2+speed*1.9:0)*W.f;
  const w=st.w,run=st.run,ph=st.ph,s=Math.sin(ph),idle=1-w,br=Math.sin(t*2+st.seed);
  const spr=(key,to,k=170,c=19)=>{const q=st.j[key]||=[to,0];for(let i=0;i<4;i++){q[1]+=((to-q[0])*k-q[1]*c*1.18)*dt/4;q[0]+=q[1]*dt/4;}return q[0];};
  const L=[0,1].map(i=>{const p=ph+i*Math.PI,side=i?1:-1,c=Math.cos(p);
    const hip=-Math.sin(p)*(W.a+.28*run)*(d.long?.65:1)*w,knee=(Math.pow(Math.max(0,c),1.4)*(d.long?.6:W.k+.5*run)+Math.max(0,Math.sin(p))*.1)*w+.02;
    return {hx:hip,hz:-side*W.c*w*(1-run),k:knee,f:(-(hip+knee)*.65+Math.max(0,-Math.sin(p))*.25)*w+W.t*w};});
  const A=d.arms.map((a,i)=>{const q=Math.sin(ph+i*Math.PI);return {x:q*(W.r+.5*run)*w+br*.015,z:a.s*(.13+br*.018+.04*w),ex:-.14-(.22+Math.max(0,-q)*.4+run)*w,ez:0};});
  if(W.hip&&w>.4)Object.assign(A[1],{x:0,z:.8,ex:0,ez:-1.7});
  let by=Math.abs(Math.cos(ph))*(W.b+.04*run)*w-.022*w+W.t*.07*w+br*.004,bx=s*W.s*w+Math.sin(t*.8+st.seed)*.022*idle,
    brx=W.l*w+.17*run,bry=s*.1*w,brz=s*.055*w+Math.sin(t*.8+st.seed)*.018*idle,
    ux=0,uy=-s*W.tw*w,uz=-s*.05*w,hx=-.02*w,hy=s*.1*w+Math.sin(t*.45+st.seed)*.16*idle,hz=br*.025*idle;
  const id=pose===true?Math.max(0,d.pose):pose;
  if(pose!==false&&id!==undefined&&w<.35){
    brz+=.055;hz-=.13;uz-=.05;bx+=.03;L[0].k+=.28;L[0].hx-=.14;L[0].f-=.12;L[0].hz-=.09;
    const set=(i,x,z,ex,ez)=>Object.assign(A[i],{x,z,ex,ez});
    if(id===0)set(1,0,.75,0,-1.7);
    if(id===1)set(1,-.1,2.5,0,.35+Math.sin(t*9)*.45);
    if(id===2){set(0,0,-.75,0,1.7);set(1,0,.75,0,-1.7);}
    if(id===3){set(1,-.55-Math.max(0,Math.sin(t*2.5))*.4,-.1,-2.2+Math.max(0,Math.sin(t*2.5))*1.1,0);hy-=.15;}
    if(id===4){set(1,-.9,.55,-2.2,-.2);hz+=.25;}
    if(id===5)for(const i of [0,1])set(i,0,d.arms[i].s*(2.7+Math.sin(t*3)*.12),0,d.arms[i].s*.25);
    if(id===6){for(const i of [0,1])set(i,-.45,-d.arms[i].s*.12,-1.5,0);hx+=.2;uy+=Math.sin(t*1.6)*.25;}
    if(id===7){for(const i of [0,1])set(i,0,d.arms[i].s*1.45,0,0);uz+=Math.sin(t*2)*.12;}
    if(id===8){set(1,0,1.45,0,2.2);hz=0;}
    if(id===9||id==='win'){const f=t*6.5;for(const i of [0,1])set(i,0,d.arms[i].s*(1.6+Math.sin(f+i*3.14)*1),-.3,d.arms[i].s*.5);bx+=Math.sin(f)*.07;brz+=Math.sin(f)*.1;bry+=Math.sin(f*.5)*.35;hz+=Math.sin(f)*.14;by+=Math.abs(Math.sin(f))*(id==='win'?.16:.05);L[1].k+=Math.max(0,Math.sin(f))*.4;}
    const both=(x,z,ex,ez=0)=>{for(const i of [0,1])set(i,x,d.arms[i].s*z,ex,d.arms[i].s*ez);};
    const T1=st.et,P2=per=>T1%per/per,E=(a,b,v)=>ease(Math.min(1,Math.max(0,(v-a)/(b-a)))),lift=(i,k)=>{L[i].k+=k;L[i].hx-=k*.55;},S1=Math.sin;
    if(id==='love'){const p=P2(1.9),kiss=E(0,.3,p)*(1-E(.42,.6,p)),fling=E(.42,.6,p)*(1-E(.82,1,p));set(1,-.9*kiss-1.5*fling,.15*kiss+.55*fling,-2.35*kiss-.25*fling,0);set(0,.1,-.5,-1.3,.9);hz+=.22*kiss;hx+=.1*kiss-.12*fling;brx+=.14*fling;by+=.05*fling;lift(0,.9*fling);}
    if(id==='wave'){const q=S1(T1*8);set(1,-.15,2.55+q*.12,-.15,.25+q*.55);set(0,0,-.3-q*.08,-.5,0);brz+=q*.035;hz+=.14+q*.04;bx+=q*.02;by+=Math.abs(S1(T1*4))*.05;lift(1,Math.max(0,S1(T1*4))*.5);}
    if(id==='dance'){const beat=T1*Math.PI*2,sw=S1(beat),half=S1(beat/2),part=(T1/2|0)%4;bx+=sw*.09;brz+=sw*.1;by+=Math.abs(S1(beat*2))*.06;lift(sw>0?1:0,Math.abs(sw)*.6);hz-=sw*.12;hy+=half*.2;
      if(part===0){set(0,-.5+sw*.5,-.5,-1.6,0);set(1,-.5-sw*.5,.5,-1.6,0);}else if(part===1){set(0,0,-2.3-sw*.45,-.3,-.3);set(1,0,2.3-sw*.45,-.3,.3);}else if(part===2){set(1,-.3,2.7,-.2,sw*.4);set(0,.1,-.7,-.8,1.2);bry+=half*.4;}else{set(0,0,-1.4,-.4,sw*.6);set(1,0,1.4,-.4,sw*.6);bry+=ease(P2(2))*Math.PI*2;}}
    if(id==='peace'){const p=E(0,.35,T1),hop=S1(Math.min(1,T1/.4)*Math.PI);set(1,-.75*p,.7*p,-2.25*p,-.25*p);set(0,.1,-.75*p,-.3,1.6*p);hz+=.3*p;brz-=.08*p;by+=hop*.16;L[1].k+=1.7*p;L[1].f+=.4*p;hy+=S1(T1*3)*.08;}
    if(id==='clap'){const q=Math.abs(S1(T1*11));both(-1.15,-.06+q*.3,-1.2,-.1);by+=Math.abs(S1(T1*5.5))*.09;lift(0,Math.max(0,S1(T1*5.5))*.5);lift(1,Math.max(0,-S1(T1*5.5))*.5);hz+=S1(T1*5.5)*.12;}
    if(id==='bow'){const p=P2(3),down=E(.14,.42,p)*(1-E(.72,.96,p)),prep=E(0,.14,p)*(1-E(.14,.3,p));set(1,-.55*down,.2+prep*1.6-.2*down,-1.9*down,-.7*down);set(0,.6*down,-.25-prep*1.4-.9*down,-.15,0);brx+=.75*down-.1*prep;hx+=.2*down;L[1].hx+=.45*down;L[1].f-=.2*down;L[0].k+=.45*down;}
    if(id==='laugh'){const over=S1(T1*1.6)*.5+.5;set(0,-.45,.15,-1.7,.7);set(1,-.8-over*.3,-.1,-2.1,.25);brx+=-.14+over*.42;hx+=-.28+over*.3;by+=Math.abs(S1(T1*15))*.022;brz+=S1(T1*7)*.04;lift(0,over*.45);}
    if(id==='hug'){const open=1-E(.45,.95,T1),sq=E(.45,.95,T1);both(-.5*open-1.4*sq,1.5*open-.05*sq,-.2*open-.7*sq,-.85*sq);brx+=.14*sq-.08*open;hz+=.24*sq;brz+=S1(T1*3)*.07*sq;bx+=S1(T1*3)*.03*sq;lift(1,.9*sq*E(.9,1.3,T1));}
    if(id==='five'){const p=P2(1.8),back=E(0,.35,p)*(1-E(.35,.48,p)),hit=E(.35,.48,p)*(1-E(.7,.95,p));set(1,.7*back-1.85*hit,.45*back+.2,-1.5*back-.1*hit,0);set(0,-.3*hit,-.5,-.9,0);bry+=-.35*back+.15*hit;brx+=.16*hit;by+=S1(E(.42,.75,p)*Math.PI)*.14;lift(0,hit*.8);}
    if(id==='sway'){const q=S1(T1*2.2);set(0,-1.25,.1,-.55,-.5);set(1,-.95,.75,-.9,.2);bx+=q*.13;brz+=q*.09;bry+=S1(T1*1.1)*.45;hz-=q*.14;hx+=.06;lift(q>0?0:1,Math.abs(S1(T1*4.4))*.4);by+=Math.abs(S1(T1*4.4))*.02;}
    if(id==='kiss'){const p=E(0,.6,T1),peck=Math.max(0,S1(T1*3.2));both(.55*p,-.04,-.25,-.5*p);brx+=(.2+peck*.07)*p;hz+=.3*p;hx-=.1*p;L[1].k+=1.6*p*E(.5,1,T1);by+=.03*p;}
    if(id==='piano'){for(const i of [0,1])set(i,-.7+S1(t*14+i*3)*.16,d.arms[i].s*.14,-.95+S1(t*19+i*2)*.22,0);hx+=.1;hz+=S1(t*3)*.12;brz+=S1(t*3)*.05;}
    if(id==='sit'){for(const i of [0,1])set(i,-.45,d.arms[i].s*.1,-.95,0);}
    if(id==='bonk'){const q=Math.pow(Math.max(0,Math.sin(t*7)),.5);set(1,-2.9+q*2,.12,-.35,0);set(0,.2,d.arms[0].s*.7,-1.4,0);brx+=q*.22-.06;}
    if(id==='dizzy'){both(.1,.75+Math.sin(t*9)*.2,-.3);hx+=Math.sin(t*8)*.28;hz+=Math.cos(t*8)*.28;brz+=Math.sin(t*4)*.13;brx+=Math.cos(t*4)*.08;L[0].k+=.3;L[1].k+=.3;by-=.07;}
  }else if(idle>.9&&pose===false){
    // little fidgets every few seconds: look around, fix hair, admire the outfit
    const c=(t+st.seed)%6.5,n=((t+st.seed)/6.5|0)%3;
    if(c<2.2){const e=ease(Math.sin(c/2.2*Math.PI));
      if(n===0){hy+=Math.sin(c*3)*.6*e;uy+=Math.sin(c*3)*.18*e;}
      if(n===1){A[1].z+=2.1*e;A[1].ex-=(2+Math.sin(c*9)*.25)*e;hz+=.22*e;}
      if(n===2){hx+=.34*e;ux+=.1*e;for(const i of [0,1])A[i].z+=d.arms[i].s*.55*e;uy+=Math.sin(c*2.8)*.3*e;}
    }
  }
  if(d.holds&&pose===false){A[1].x*=.35;A[1].ex=-1.1;}
  if(pose==='sit'||pose==='piano'){for(const l of L){l.hx=-1.5;l.k=1.5;l.hz=0;l.f=0;}by-=.52;bx=0;}
  st.pop+=dt;let turn=0,sy=1,flare=0;
  // jump: crouch, launch, tuck in the air, squash on landing
  st.jt+=dt;
  if(st.jt<.85){
    const T0=st.jt,u=(T0-.12)/.5,air=T0>=.12&&T0<.62,sq=T0<.12?T0/.12*.1:air?-.02:Math.max(0,1-(T0-.62)/.23)*.1;
    if(air)by+=4*u*(1-u)*.5;by-=sq*2;
    L.forEach(l=>{l.k+=sq*7+(air?.5*Math.sin(u*Math.PI):0);l.hx-=sq*4.5+(air?.3*Math.sin(u*Math.PI):0);});
    for(const i of [0,1]){const s2=d.arms[i].s;Object.assign(A[i],air?{x:-.2,z:s2*2.4,ex:0,ez:s2*.2}:{x:.7*sq*8,z:s2*.25,ex:-.5,ez:0});}
    if(air)flare+=.16;
  }
  if(st.pop<.9){
    const k=st.pop/.9,e=Math.sin(k*Math.PI);
    by+=Math.sin(Math.min(1,k*1.5)*Math.PI)*(st.spin?.13:.05);sy=1+Math.sin(k*19)*.055*(1-k);
    if(st.spin){turn=ease(k)*Math.PI*2;flare=e*.28;for(const i of [0,1])A[i].z+=d.arms[i].s*1.15*e;}
  }
  d.legs.forEach((l,i)=>{const q=L[i];l.hip.rotation.x=spr('hx'+i,q.hx,260,27);l.hip.rotation.z=spr('hz'+i,q.hz);l.knee.rotation.x=spr('k'+i,q.k,260,27);if(l.foot)l.foot.rotation.x=spr('f'+i,q.f,220,24);});
  d.arms.forEach((a,i)=>{const q=A[i];a.sho.rotation.x=spr('ax'+i,q.x,130,15);a.sho.rotation.z=spr('az'+i,q.z,130,15);a.elb.rotation.x=spr('ex'+i,q.ex,100,12);a.elb.rotation.z=spr('ez'+i,q.ez,110,13);});
  d.body.position.set(spr('bx',bx),d.base+by,0);d.body.rotation.set(spr('brx',brx),spr('bry',bry)+turn,spr('brz',brz));d.body.scale.set(2-sy,sy,2-sy);
  d.up.position.y=1.13+br*.004;d.up.rotation.set(spr('ux',ux),spr('uy',uy),spr('uz',uz));
  d.head.rotation.set(spr('nx',hx,90,12),spr('ny',hy,70,11),spr('nz',hz,90,11));
  // skirt and hair lag behind the body and flare out when spinning
  const rate=T.MathUtils.clamp(Math.atan2(Math.sin(g.rotation.y-st.yaw),Math.cos(g.rotation.y-st.yaw))/dt,-9,9);st.yaw=g.rotation.y;
  flare+=Math.min(.22,Math.abs(rate)*.035);
  d.swing.rotation.z=spr('sz',s*.085*w,70,6);d.swing.rotation.x=spr('sx',Math.cos(ph*2)*.035*w+.05*run,80,7);
  const f=spr('fl',1+flare+Math.abs(s)*.025*w,60,7);d.swing.scale.set(f,1,f);
  d.hang.rotation.z=spr('gz',s*.14*w-rate*.04+Math.sin(t*1.3)*.015,55,4.5);d.hang.rotation.x=spr('gx',.16*w+.35*run+flare*1.4,55,5);
  if(pose==='bonk'&&!d.hammer){const h=grp(d.arms[1].elb,0,-.37,.02);h.rotation.x=1.45;add(h,cyl(.022,.022,.5),'#ffd23f',0,.24,0);add(h,cyl(.12,.12,.3),'#e8356d',0,.52,0).rotation.x=Math.PI/2;for(const s of [-1,1])add(h,cyl(.135,.135,.05),'#ffd23f',0,.52,s*.15).rotation.x=Math.PI/2;d.hammer=h;}
  if(d.hammer)d.hammer.visible=pose==='bonk';
  if(pose==='dizzy'&&!d.stars){d.stars=grp(d.head,0,.3,0);for(let i=0;i<5;i++)add(d.stars,geo('star',()=>new T.OctahedronGeometry(.05)),'#ffd23f',Math.cos(i*1.257)*.3,0,Math.sin(i*1.257)*.3);d.bump=add(d.head,ball(.08),'#ff7f9d',.05,.23,.03);}
  if(d.stars){d.stars.visible=d.bump.visible=pose==='dizzy';d.stars.rotation.y=t*7;}
  // held things hang from the hand and swing like real objects
  if(d.dangles.length){
    const sx=spr('px',Math.sin(ph*2)*.16*w-.12*run,45,3.2),sz=spr('pz',Math.sin(ph)*.22*w-rate*.05,40,2.8);
    g.getWorldQuaternion(yawQ);swingQ.setFromEuler(swingE.set(sx,0,sz));
    for(const h of d.dangles){h.parent.getWorldQuaternion(partQ);h.quaternion.copy(partQ.invert()).multiply(yawQ).multiply(swingQ);}
  }
  const blink=(t+st.seed)%3.4;if(d.face)d.face.m.material=blink<.11||pose==='laugh'?d.face.shut:d.face.open;
}
