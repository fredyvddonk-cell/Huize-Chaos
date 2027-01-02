const CACHE='huize-chaos-v1-4-202-147-7';
const ASSETS=["./onderhoud/","./onderhoud/index.html","./hc-backup-core.js?v=1.4.202.147.7","./hc-backup-history.js?v=1.4.202.147.7","./hc-recovery-core.js?v=1.4.202.147.7","./hc-waste.js?v=1.4.202.147.7","./recepten/recipes-data.js?v=1.4.202.147.7","./hc-food101.js?v=1.4.202.147.7","./backup/", "./backup/index.html", "./backup/app.js?v=1.4.202.147.7", "./", "./index.html", "./style.css?v=1.4.202.147.7", "./hc-theme.css?v=1.4.202.147.7", "./hc-module-nav.js?v=1.4.202.147.7", "./hc-sync-indicator.js?v=1.4.202.147.7", "./home-firebase.js?v=1.4.202.147.7", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./assets/huize-chaos-wordmark-v1111.png", "./boodschappen/", "./boodschappen/index.html", "./boodschappen/style.css?v=1.4.202.147.7", "./boodschappen/js/app.js?v=1.4.202.147.7", "./boodschappen/js/shopping.js?v=1.4.202.147.7", "./boodschappen/js/stock.js?v=1.4.202.147.7", "./boodschappen/js/hutsel.js?v=1.4.202.147.7", "./boodschappen/js/insight.js?v=1.4.202.147.7", "./boodschappen/js/picnic-paste.js?v=1.4.202.147.7", "./boodschappen/js/firebase.js?v=1.4.202.147.7", "./boodschappen/assets/shopping-icon.png", "./boodschappen/assets/huize-chaos-wordmark-v1111.png", "./gezinsplanner/", "./gezinsplanner/index.html", "./gezinsplanner/style.css?v=1.4.202.147.7", "./gezinsplanner/planner-v131.css?v=1.4.202.147.7", "./gezinsplanner/app.js?v=1.4.202.147.7", "./gezinsplanner/firebase.js?v=1.4.202.147.7", "./recepten/", "./recepten/index.html", "./recepten/style.css?v=1.4.202.147.7", "./recepten/app.js?v=1.4.202.147.7", "./recepten/recipes-data.js", "./gelegenheden/", "./gelegenheden/index.html", "./gelegenheden/style.css?v=1.4.202.147.7", "./gelegenheden/app.js?v=1.4.202.147.7", "./notities/", "./notities/index.html", "./notities/style.css?v=1.4.117", "./notities/app.js?v=1.4.202.147.7", "./auto/", "./auto/index.html", "./auto/style.css?v=1.4.117", "./auto/app.js?v=1.4.202.147.7", "./auto/firebase.js?v=1.4.47", "./aankopen/", "./aankopen/index.html", "./aankopen/style.css?v=1.4.202.147.7", "./aankopen/app.js?v=1.4.202.147.7"];
const SHARED_RECEIPT_CACHE='huize-chaos-shared-receipts-v1';
const SHARED_CONTENT_CACHE='huize-chaos-shared-content-v1';
async function handleSharedContent(request){
  const requestUrl=new URL(request.url);
  const landingUrl=new URL('./boodschappen/?share-target=1',requestUrl);
  try{
    const formData=await request.formData();
    const files=[...formData.values()].filter(x=>x&&typeof x.arrayBuffer==='function'&&x.size>0);
    const file=files.find(x=>x.type==='application/pdf'||/\.pdf$/i.test(x.name||''))
      ||files.find(x=>x.type.startsWith('image/')||/\.(png|jpe?g|webp)$/i.test(x.name||''));
    if(file){
      // A unique token prevents two shares overwriting each other before the app opens.
      const token=crypto.randomUUID();
      const keyUrl=new URL('__shared-receipt__/'+token,landingUrl);
      const name=file.name|| (file.type==='application/pdf'?'gedeelde-bon.pdf':'gedeelde-bon.jpg');
      const headers=new Headers({'Content-Type':file.type||'application/octet-stream','X-HC-File-Name':encodeURIComponent(name)});
      const cache=await caches.open(SHARED_RECEIPT_CACHE);
      await cache.put(keyUrl.href,new Response(file,{headers}));
      landingUrl.searchParams.set('share-id',token);
      return Response.redirect(landingUrl.href,303);
    }
    // Some supermarket apps share a URL instead of the PDF itself. Do not
    // pretend this is a receipt: explain what was received to the user.
    const sharedText=[formData.get('title'),formData.get('text'),formData.get('url')]
      .filter(x=>typeof x==='string'&&x.trim()).join(' ').trim();
    landingUrl.searchParams.set('share-error',sharedText
      ?'Er is alleen een link of tekst gedeeld, geen PDF of afbeelding. Open de bon in Jumbo of AH en deel het bestand, of sla de bon op als PDF en kies deze in HC.'
      :'Geen PDF of afbeelding ontvangen. Deel de digitale bon als bestand vanuit Jumbo of AH.');
    if(sharedText){landingUrl.searchParams.set('share-text',sharedText.slice(0,1500));}
    return Response.redirect(landingUrl.href,303);
  }catch(err){
    console.error('Ontvangen gedeelde bon mislukt',err);
    landingUrl.searchParams.set('share-error','Ontvangen van het gedeelde bestand is mislukt. Kies de bon eventueel handmatig.');
    return Response.redirect(landingUrl.href,303);
  }
}
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&k!==SHARED_RECEIPT_CACHE&&k!==SHARED_CONTENT_CACHE).map(k=>caches.delete(k)))));self.clients.claim();});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method==='POST'&&u.searchParams.has('share-target')){e.respondWith(handleSharedContent(e.request));return;}if(e.request.method!=='GET')return;if(u.origin!==self.location.origin)return;if(u.searchParams.get('v')==='1.4.202.147.7'&&/\.(js|css)$/.test(u.pathname)){e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(e.request);if(hit)return hit;const r=await fetch(e.request);if(r.ok)await c.put(e.request,r.clone());return r;}));return;}e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));}return r;}).catch(()=>(async()=>{const cache=await caches.open(CACHE);const hit=await cache.match(e.request);if(hit)return hit;if(e.request.mode==='navigate'){const root=new URL('./',self.registration.scope);const relative=u.pathname.slice(root.pathname.length).replace(/index\.html$/,'').replace(/\/$/,'');const allowed=['','boodschappen','gezinsplanner','recepten','auto','aankopen','notities','gelegenheden','backup','onderhoud'];if(allowed.includes(relative)){const path=relative?'./'+relative+'/index.html':'./index.html';const cached=await cache.match(path);if(cached)return cached;}return new Response('Pagina offline niet beschikbaar',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});}return Response.error();})()));});
