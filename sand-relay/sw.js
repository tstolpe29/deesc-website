// Retired theme: keep installed shortcuts working online and offline.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('sand-relay-')).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url),scope=new URL('./',self.location.href).pathname;
  if(request.method!=='GET'||request.mode!=='navigate'||url.origin!==self.location.origin||!url.pathname.startsWith(scope))return;
  const page=url.pathname.slice(scope.length);
  const target=page==='privacy.html'?'/pickmin/privacy.html':page==='support.html'?'/pickmin/support.html':'/pickmin/';
  event.respondWith(Response.redirect(new URL(target+url.search,self.location.origin).href,302));
});
