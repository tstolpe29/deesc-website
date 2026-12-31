'use strict';
const version='deesc-local-chat-model-groups-1';
const assets=['./','./chat.css?v=model-groups1','./chat.js?v=model-groups1','./manifest.webmanifest',
  './icon-192.png','./icon-512.png','../flight/archivo.woff2','../flight/plex-mono.woff2'];
const urls=new Set(assets.map(item=>new URL(item,self.location).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(version);
  await cache.addAll([...urls].map(url=>new Request(url,{cache:'reload',credentials:'omit'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(name=>name.startsWith('deesc-local-chat-')&&name!==version).map(name=>caches.delete(name)));
  await self.clients.claim();
})()));
// Only public static files are cacheable. Never intercept chats or tunnel requests.
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!urls.has(request.url))return;
  event.respondWith((async()=>{
    try{
      const result=await fetch(request,{cache:'no-cache'});
      if(result.ok)return result;
    }catch{}
    return (await caches.match(request,{cacheName:version}))||Response.error();
  })());
});
