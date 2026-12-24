import test from 'node:test';import assert from 'node:assert';
import {Room,cleanChat,cleanName,cleanOutfit} from './game.js';
function setup(){
  const r=new Room('TEST');
  const [a,b,c]=['Ann','Ann','Cy'].map((n,i)=>r.join(n,'token-00'+i));
  for(const p of [a,b,c])r.handle(p.id,{t:'ready'},0);
  r.handle(a.id,{t:'start'},0);r.tick(3000);r.tick(1e6);
  return {r,a,b,c};
}
test('names and outfits are validated',()=>{
  assert.equal(cleanName('<b>'),'b');assert.equal(cleanOutfit({top:999}).top,-1);
  assert.equal(setup().b.name,'Ann 2');
});
test('scoring ignores self votes and repeat votes overwrite',()=>{
  const {r,a,b,c}=setup();
  r.handle(a.id,{t:'vote',walker:a.id,stars:5},0);
  r.handle(b.id,{t:'vote',walker:a.id,stars:1},0);
  r.handle(b.id,{t:'vote',walker:a.id,stars:4},0);
  r.handle(c.id,{t:'vote',walker:a.id,stars:2},0);
  r.tick(2e6);r.tick(3e6);r.tick(4e6);
  assert.equal(r.phase,'results');assert.equal(a.score,3);
});
test('host migrates and a lone player ends the game',()=>{
  const {r,a,b,c}=setup();
  r.leave(a.id,0);assert.equal(r.host,b.id);
  r.leave(c.id,0);assert.equal(r.phase,'final');
});
test('chat is filtered and trimmed',()=>{
  assert.equal(cleanChat(' <hi> shit '),'hi ####');assert.equal(cleanChat('a'.repeat(300)).length,120);
});

// ---- edge cases ----
const mk=(n=3)=>{const r=new Room('QA');return {r,ps:[...Array(n)].map((_,i)=>r.join('P'+i,'token-'+i+'-xxxxxxxx'))};};
const begin=(r,ps)=>{ps.forEach(p=>r.handle(p.id,{t:'ready'},0));r.handle(ps[0].id,{t:'start'},0);r.tick(3000);};
test('only the host can start or change options, and 2+ players are needed',()=>{
  const {r,ps}=mk(2);ps.forEach(p=>r.handle(p.id,{t:'ready'},0));
  r.handle(ps[1].id,{t:'start'},0);assert.equal(r.phase,'lobby');
  r.handle(ps[1].id,{t:'opts',rounds:5},0);assert.equal(r.opts.rounds,3);
  r.handle(ps[0].id,{t:'opts',rounds:99,dress:1,max:1},0);assert.deepEqual(r.opts,{rounds:3,dress:300,max:8});
  const solo=mk(1);solo.r.handle(solo.ps[0].id,{t:'start'},0);assert.equal(solo.r.phase,'lobby');
});
test('late joiners are refused but a returning player keeps their score',()=>{
  const {r,ps}=mk(3);begin(r,ps);ps[1].score=4.5;
  assert.throws(()=>r.join('New','token-new-xxxxxxxx'));
  r.leave(ps[1].id,0);const back=r.join('P1','token-1-xxxxxxxx');assert.equal(back.score,4.5);assert.ok(back.on);
});
test('votes: no self votes, bad stars or wrong walker; last vote wins',()=>{
  const {r,ps}=mk(3);begin(r,ps);r.tick(1e9);const w=r.order[r.idx],[a,b]=ps.filter(p=>p.id!==w);
  for(const bad of [0,6,'5',1.5,null,NaN])r.handle(a.id,{t:'vote',walker:w,stars:bad},0);
  r.handle(a.id,{t:'vote',walker:b.id,stars:5},0);r.handle(w,{t:'vote',walker:w,stars:5},0);
  assert.equal(r.votes.get(w).size,0);
  r.handle(a.id,{t:'vote',walker:w,stars:2},0);r.handle(a.id,{t:'vote',walker:w,stars:4},0);assert.equal(r.votes.get(w).get(a.id),4);
});
test('a walker who leaves is skipped and the show carries on',()=>{
  const {r,ps}=mk(3);begin(r,ps);r.tick(1e9);const first=r.order[r.idx];r.leave(first,5);
  assert.equal(r.phase,'runway');assert.notEqual(r.order[r.idx],first);
});
test('everyone leaving mid-round ends it cleanly',()=>{
  const {r,ps}=mk(3);begin(r,ps);ps.forEach(p=>r.leave(p.id,1));r.tick(1e9);
  assert.ok(['final','lobby'].includes(r.phase));assert.equal(r.host,null);
});
test('a full game reaches the final screen, then play again resets',()=>{
  const {r,ps}=mk(2);r.handle(ps[0].id,{t:'opts',rounds:2},0);begin(r,ps);let t=1e6;
  for(let i=0;i<40&&r.phase!=='final';i++){t+=1e6;r.tick(t);if(r.phase==='runway')for(const p of ps)if(p.id!==r.order[r.idx])r.handle(p.id,{t:'vote',walker:r.order[r.idx],stars:3},0);}
  assert.equal(r.phase,'final');assert.equal(r.round,2);
  r.handle(ps[0].id,{t:'again'},0);assert.equal(r.phase,'lobby');assert.ok(r.players.size>=1);
});
test('names are unique even when long',()=>{
  const r=new Room('N');const a=r.join('x'.repeat(40),'tok-a-xxxxxxxx'),b=r.join('x'.repeat(40),'tok-b-xxxxxxxx'),c=r.join('<b>x</b>','tok-c-xxxxxxxx');
  assert.equal(a.name.length,16);assert.notEqual(a.name,b.name);assert.ok(b.name.length<=16);assert.ok(!/[<>]/.test(c.name));
});
test('outfit changes after locking in are ignored and junk is sanitised',()=>{
  const {r,ps}=mk(2);begin(r,ps);r.handle(ps[0].id,{t:'outfit',o:{top:99999,hair:'x',acc:[1,1,2,-5,'a',3,4,5,6,7,8],col:{top:99,hair:-3},walk:50,pat:-1,lip:1e9}},0);
  const o=ps[0].outfit;assert.equal(o.top,-1);assert.equal(o.hair,-1);assert.ok(o.acc.length<=6&&new Set(o.acc).size===o.acc.length);assert.equal(o.walk,0);assert.equal(o.pat,0);assert.equal(o.lip,-1);
});
test('the host can pick a 10 minute dressing time',()=>{
  const {r,ps}=mk(2);r.handle(ps[0].id,{t:'opts',dress:600},0);begin(r,ps);assert.equal(r.ends,3000+600000);
});
