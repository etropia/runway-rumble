// Offline shell: the game files are saved on the device so the app opens fast.
// Playing still needs the internet, because the show runs on the server.
const V='rr-v8',SHELL=['/','/main.js','/avatar.js','/config.js','/three.module.js','/display.woff2','/body.woff2','/logo.svg','/icon.svg','/manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const keep=(r,x)=>{if(x.ok){const c=x.clone();caches.open(V).then(ca=>ca.put(r,c));}return x;};
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;
  const heavy=/three\.module\.js|\.woff2|\.png|\.svg$/.test(u.pathname);
  e.respondWith(heavy?caches.match(r).then(h=>h||fetch(r).then(x=>keep(r,x))):fetch(r).then(x=>keep(r,x)).catch(()=>caches.match(r).then(h=>h||caches.match('/'))));
});
