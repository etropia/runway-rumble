import http from 'node:http';import fs from 'node:fs';import os from 'node:os';
import {WebSocketServer} from 'ws';import {Room,cleanChat} from './game.js';
const files={'/':'public/index.html','/display.woff2':'public/display.woff2','/body.woff2':'public/body.woff2','/logo.svg':'public/logo.svg','/icon.svg':'public/icon.svg','/manifest.webmanifest':'public/manifest.webmanifest','/sw.js':'public/sw.js','/icon-192.png':'public/icon-192.png','/icon-512.png':'public/icon-512.png','/icon-maskable-512.png':'public/icon-maskable-512.png','/apple-touch-icon.png':'public/apple-touch-icon.png','/main.js':'public/main.js','/avatar.js':'public/avatar.js','/config.js':'public/config.js','/three.module.js':'node_modules/three/build/three.module.js'};
const server=http.createServer((q,r)=>{
  const f=files[q.url.split('?')[0]];if(!f){r.writeHead(404);return r.end();}
  const type={html:'text/html; charset=utf-8',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'}[f.split('.').pop()]||'text/javascript';
  r.writeHead(200,{'content-type':type,...(f.endsWith('sw.js')?{'cache-control':'no-cache'}:{})});
  fs.createReadStream(new URL(f,import.meta.url)).pipe(r);
});
const rooms=new Map(),wss=new WebSocketServer({server,maxPayload:2048});
const send=(ws,m)=>ws.readyState===1&&ws.send(JSON.stringify(m));
function broadcast(room){
  const s=room.view();room.dirty=false;
  for(const ws of wss.clients) if(ws.room===room) send(ws,{t:'state',s,you:ws.pid,now:Date.now()});
}
wss.on('connection',ws=>{
  let count=0,since=0;
  ws.on('error',()=>{});
  ws.on('message',raw=>{
    const now=Date.now();
    if(now-since>1000){since=now;count=0;}
    if(++count>45)return;
    let m;try{m=JSON.parse(raw);}catch{return;}
    if(!m||typeof m!=='object')return;
    if(m.t==='ping') return send(ws,{t:'pong',c:m.c,now});
    if(m.t==='join'&&!ws.room){
      if(typeof m.token!=='string'||m.token.length<8)return;
      let code=String(m.code||'').toUpperCase().slice(0,4),room=rooms.get(code);
      if(!code){
        do{code=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');}while(rooms.has(code));
        rooms.set(code,room=new Room(code));
      }
      if(!room)return send(ws,{t:'error',msg:'No room with that code.'});
      try{
        const p=room.join(m.name,m.token);
        for(const o of wss.clients) if(o!==ws&&o.room===room&&o.pid===p.id){o.room=null;o.close(4000);}
        ws.room=room;ws.pid=p.id;broadcast(room);
        if(room.phase==='dress')for(const q of room.players.values())if(q!==p)send(ws,{t:'look',id:q.id,o:q.outfit});
      }catch(e){send(ws,{t:'error',msg:e.message});}
    }else if(ws.room){
      const room=ws.room,others=msg=>{for(const o of wss.clients)if(o!==ws&&o.room===room)send(o,msg);};
      if(m.t==='pos'){ // live movement in the hotel: relayed, never stored
        const n=(v,a)=>Math.max(-a,Math.min(a,+v||0));
        if(room.phase==='dress')others({t:'pos',id:ws.pid,x:n(m.x,13),z:n(m.z,10),f:n(m.f,1e4),v:n(m.v,8),e:n(m.e,15)|0,j:n(m.j,1e6)|0});
        return;
      }
      if(m.t==='note'){if(room.phase==='dress'&&Number.isInteger(m.n)&&m.n>=0&&m.n<13)others({t:'note',id:ws.pid,n:m.n});return;}
      if(m.t==='chat'){
        const text=cleanChat(m.text),who=room.players.get(ws.pid);
        if(!text||!who||now-(ws.said||0)<600)return;
        ws.said=now;const msg={t:'chat',id:who.id,name:who.name,text};
        send(ws,msg);others(msg);return;
      }
      room.handle(ws.pid,m,now);
      if(m.t==='outfit'&&room.phase==='dress')others({t:'look',id:ws.pid,o:room.players.get(ws.pid).outfit});
      if(room.dirty)broadcast(room);
    }
  });
  ws.on('close',()=>{const r=ws.room;if(r){r.leave(ws.pid,Date.now());broadcast(r);}});
});
setInterval(()=>{
  const now=Date.now();
  for(const [code,r] of rooms){
    r.tick(now);if(r.dirty)broadcast(r);
    if(r.online().length)r.idle=0;else if(!r.idle)r.idle=now;else if(now-r.idle>300000)rooms.delete(code);
  }
},200);
const port=process.env.PORT||3000;
server.listen(port,'0.0.0.0',()=>{
  console.log(`Play at http://localhost:${port}`);
  for(const a of Object.values(os.networkInterfaces()).flat()) if(a.family==='IPv4'&&!a.internal) console.log(`Same Wi-Fi: http://${a.address}:${port}`);
});
