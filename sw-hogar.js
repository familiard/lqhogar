/* V20: never serve outdated HTML/JS/CSS from a Service Worker cache. */
const VERSION='lq-hogar-v21-network';
self.addEventListener('install',e=>{self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
 const names=await caches.keys();await Promise.all(names.filter(n=>n.startsWith('lq-hogar-')).map(n=>caches.delete(n)));
 await self.clients.claim();
})())});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);
 if(url.origin!==self.location.origin)return;
 // Network-only for application shell; never silently show an old shell offline.
 if(e.request.mode==='navigate'||url.pathname==='/'||url.pathname.endsWith('.html')||url.pathname.endsWith('.css')||url.pathname.endsWith('.js')||url.pathname.endsWith('.webmanifest')){
   e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>new Response('<!doctype html><html lang="es"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title><body style="font-family:system-ui;padding:28px"><h1>No hay conexión</h1><p>Conectate a internet para ver los productos actualizados.</p><button onclick="location.reload()">Reintentar</button></body></html>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})));
 }
});
