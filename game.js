// Pure, server-authoritative state machine. Time is passed in, so it is testable.
import {ITEMS,COLORS,LIPS,EYES,PATTERNS,WALKS,NAIL_SHAPES,NAIL_ART,SKINS,THEMES,defaultOutfit} from './public/config.js';
const BAD=/fuck|shit|bitch|cunt|nigg|fag|slut|whore|dick|rape/i;
const int=(v,min,max,d)=>Number.isInteger(v)&&v>=min&&v<=max?v:d;
export function cleanName(s){
  const n=String(s??'').replace(/[<>&"'\u0000-\u001f]/g,'').trim().slice(0,16);
  return !n||BAD.test(n)?'Player':n;
}
export function cleanChat(s){
  return String(s??'').replace(/[<>\u0000-\u001f]/g,'').trim().slice(0,120).replace(new RegExp(BAD.source,'gi'),w=>'#'.repeat(w.length));
}
export function cleanOutfit(o){
  const r=defaultOutfit();
  r.skin=int(o?.skin,0,SKINS.length-1,r.skin);
  for(const k of ['hair','face','top','bottom','dress','shoes','hat','gloves','socks','hand','pose'])
    r[k]=int(o?.[k],-1,ITEMS[k].length-1,r[k]);
  r.acc=Array.isArray(o?.acc)?[...new Set(o.acc.filter(i=>int(i,0,ITEMS.acc.length-1,-1)>=0))].slice(0,6):[];
  r.walk=int(o?.walk,0,WALKS.length-1,0);r.lip=int(o?.lip,-1,LIPS.length-1,-1);r.eye=int(o?.eye,-1,EYES.length-1,-1);r.nail=int(o?.nail,-1,COLORS.length+LIPS.length-1,-1);r.nail2=int(o?.nail2,-1,COLORS.length+LIPS.length-1,-1);r.art=int(o?.art,0,NAIL_ART.length-1,0);r.shape=int(o?.shape,0,NAIL_SHAPES.length-1,0);r.pat=int(o?.pat,0,PATTERNS.length-1,0);
  for(const k in r.col) r.col[k]=int(o?.col?.[k],0,COLORS.length-1,r.col[k]);
  return r;
}
export class Room{
  constructor(code){Object.assign(this,{code,players:new Map(),host:null,phase:'lobby',opts:{rounds:3,dress:300,max:8},round:0,theme:'',ends:0,order:[],idx:0,votes:new Map(),results:[],dirty:true,nextId:1});}
  online(){return [...this.players.values()].filter(p=>p.on);}
  join(name,token){
    let p=[...this.players.values()].find(x=>x.token===token);
    if(!p){
      if(this.phase!=='lobby') throw Error('That game has already started.');
      if(this.players.size>=this.opts.max) throw Error('That room is full.');
      const base=cleanName(name);let n=base,i=2;
      while([...this.players.values()].some(x=>x.name.toLowerCase()===n.toLowerCase())) n=base.slice(0,13)+' '+i++;
      p={id:this.nextId++,name:n,token,ready:false,done:false,score:0,outfit:defaultOutfit()};
      this.players.set(p.id,p);
    }
    p.on=true;this.fixHost();this.dirty=true;return p;
  }
  fixHost(){if(!this.players.get(this.host)?.on) this.host=this.online()[0]?.id??null;}
  leave(id,now){
    const p=this.players.get(id);if(!p)return;
    p.on=false;
    if(this.phase==='lobby') this.players.delete(id);
    this.fixHost();this.dirty=true;
    if(['theme','dress','runway'].includes(this.phase)){
      if(this.online().length<2) this.set('final',0);
      else if(this.phase==='runway'&&this.order[this.idx]===id) this.nextWalker(now);
    }
  }
  set(phase,ends){this.phase=phase;this.ends=ends;this.dirty=true;}
  handle(id,m,now){
    const p=this.players.get(id);if(!p)return;
    const host=id===this.host;
    if(m.t==='ready'&&this.phase==='lobby') p.ready=!p.ready;
    else if(m.t==='opts'&&host&&this.phase==='lobby')
      this.opts={rounds:int(m.rounds,1,5,this.opts.rounds),dress:int(m.dress,60,600,this.opts.dress),max:int(m.max,Math.max(2,this.players.size),12,this.opts.max)};
    else if(m.t==='start'&&host&&this.phase==='lobby'&&this.online().length>=2&&this.online().every(x=>x.ready||x.id===id)){
      this.round=0;for(const x of this.players.values())x.score=0;this.newRound(now);
    }
    else if(m.t==='outfit'&&this.phase==='dress'&&!p.done){p.outfit=cleanOutfit(m.o);if(m.done===true)p.done=true;else return;}
    else if(m.t==='vote'&&this.phase==='runway'&&m.walker===this.order[this.idx]&&m.walker!==id&&int(m.stars,1,5,0)){this.votes.get(m.walker).set(id,m.stars);return;}
    else if(m.t==='again'&&host&&this.phase==='final'){
      for(const x of [...this.players.values()]){if(!x.on)this.players.delete(x.id);else x.ready=false;}
      this.set('lobby',0);
    }
    else return;
    this.dirty=true;
  }
  newRound(now){
    this.round++;
    let t;do{t=THEMES[Math.random()*THEMES.length|0];}while(t===this.theme);
    this.theme=t;this.results=[];this.votes=new Map();
    for(const p of this.players.values()){p.done=false;p.outfit=defaultOutfit();}
    this.set('theme',now+3000);
  }
  walk(now){this.votes.set(this.order[this.idx],new Map());this.set('runway',now+10000);}
  nextWalker(now){
    do{this.idx++;}while(this.idx<this.order.length&&!this.players.get(this.order[this.idx])?.on);
    if(this.idx<this.order.length) return this.walk(now);
    this.results=[...this.votes].map(([id,v])=>{
      const avg=v.size?[...v.values()].reduce((a,b)=>a+b,0)/v.size:0;
      const p=this.players.get(id);p.score+=avg;return {id,avg};
    }).sort((a,b)=>b.avg-a.avg);
    this.set('results',now+9000);
  }
  tick(now){
    const allDone=this.phase==='dress'&&this.online().every(p=>p.done);
    if(!this.ends||(now<this.ends&&!allDone)) return;
    if(this.phase==='theme') this.set('dress',now+this.opts.dress*1000);
    else if(this.phase==='dress'){this.order=this.online().map(p=>p.id);this.idx=0;this.walk(now);}
    else if(this.phase==='runway') this.nextWalker(now);
    else if(this.phase==='results') this.round<this.opts.rounds&&this.online().length>1?this.newRound(now):this.set('final',0);
  }
  view(){
    const show=this.phase==='runway'||this.phase==='results';
    const {code,phase,host,opts,round,theme,ends,results}=this;
    return {code,phase,host,opts,round,theme,ends,results,walker:phase==='runway'?this.order[this.idx]:null,
      players:[...this.players.values()].map(({id,name,ready,done,score,on,outfit})=>({id,name,ready,done,score,on,outfit:show?outfit:undefined}))};
  }
}
