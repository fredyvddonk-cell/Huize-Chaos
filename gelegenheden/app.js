import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js';
import { getFirestore, doc, getDoc, onSnapshot, serverTimestamp, setDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js';
const firebaseConfig={apiKey:'AIzaSyCk8GcRdAtmlGwfVu21YN_571A8KSQ-TFI',authDomain:'huize-chaos.firebaseapp.com',projectId:'huize-chaos',storageBucket:'huize-chaos.firebasestorage.app',messagingSenderId:'742691644230',appId:'1:742691644230:web:1488577640944cc3d6bb47'};
const firebaseApp=initializeApp(firebaseConfig);const auth=getAuth(firebaseApp),db=getFirestore(firebaseApp);const occasionRef=doc(db,'households','huize-chaos','insight','occasions');
const plannerItemRef=id=>doc(db,'households','huize-chaos','plannerItems',`occasion-${String(id).replace(/[^a-zA-Z0-9_-]/g,'_')}`);
let occasionUser=null,cloudReady=false,applyingCloud=false,syncTimer=0,stopCloud=null;
const occasionSyncStatus=document.querySelector('#occasionSyncStatus');
function setOccasionSyncStatus(t){if(occasionSyncStatus){occasionSyncStatus.textContent=t;occasionSyncStatus.hidden=/^(Gesynchroniseerd|Laden…)$/.test(t)}}

const KEY='huize-chaos-occasions-v1';
const WISH_KEY='huize-chaos-wishlists-v1';
let activeEventId='';
let editingCentralWishId='';
let mainScreen=localStorage.getItem('hc-occasions-screen')==='wishlists'?'wishlists':'events';
let occasionHistoryReady=false,occasionDirectEvent=false;
let events=JSON.parse(localStorage.getItem(KEY)||'[]');
let wishlists=JSON.parse(localStorage.getItem(WISH_KEY)||'[]');
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(Number(n)||0);
const nlDate=s=>{if(!s)return 'Geen datum';const d=new Date(`${s}T12:00:00`);return Number.isNaN(d.getTime())?s:new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short',year:'numeric'}).format(d)};
function parseQtyNumber(value){
  let s=String(value??'').trim().replace(',','.');if(!s)return null;
  const unicode={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
  if(unicode[s]!=null)return unicode[s];
  const mixed=s.match(/^(\d+)\s+(\d+)\/(\d+)$/);if(mixed)return Number(mixed[1])+Number(mixed[2])/Number(mixed[3]);
  const frac=s.match(/^(\d+)\/(\d+)$/);if(frac)return Number(frac[1])/Number(frac[2]);
  const n=Number(s);return Number.isFinite(n)?n:null;
}
function formatScaledNumber(n,unit='',ingredient=''){
  if(!Number.isFinite(n))return '';const u=String(unit||'').toLowerCase(),food=String(ingredient||'').toLowerCase();
  let v=n;if(['el','tl'].includes(u))v=Math.round(v*16)/16;
  else if(['g','gr','gram','ml'].includes(u))v=Math.round(v);
  else if(/^(stuks?|stuk|blik(?:je)?|zak(?:je)?|teen|tenen)$/.test(u))v=Math.round(v);
  else if(!u&&/(limoen|citroen)/.test(food))v=Math.round(v*2)/2;
  else v=Math.round(v*100)/100;
  const whole=Math.floor(v),f=Math.round((v-whole)*16)/16;
  const fm={0.25:'¼',0.5:'½',0.75:'¾'};
  if(fm[f]&&Math.abs(v-(whole+f))<1e-8)return whole?`${whole} ${fm[f]}`:fm[f];
  return String(Number(v.toFixed(4))).replace('.',',');
}
function scaledQty(qty,factor,unit,ingredient){const n=parseQtyNumber(qty);return n==null?String(qty||''):formatScaledNumber(n*factor,unit,ingredient)}
function normalizeEvent(e){e.items=e.items||[];e.needs=e.needs||[];e.prep=e.prep||[];e.wishlist=e.wishlist||[];e.menu=(e.menu||[]).map(m=>{
  const base=String(m.recipeBaseServings||m.recipeServings||'');
  const selected=String(m.servings||m.recipeServings||'');
  return {...m,recipeBaseServings:base,servings:selected,ingredients:(m.ingredients||[]).map(i=>({...i,baseQty:i.baseQty??i.qty??'',enabled:i.enabled!==false}))};
});e.shopping=e.shopping||[];if(typeof e.shoppingCreated!=='boolean')e.shoppingCreated=e.shopping.length>0;e.evaluation=e.evaluation||'';return e}
events=events.map(normalizeEvent);
function currentUserName(){return String(occasionUser?.displayName||occasionUser?.email||'').split(/[ @]/)[0].trim()}
function personKey(v){return String(v||'').trim().toLowerCase().split(/[\s@._-]+/)[0]}
function samePerson(a,b){const ka=personKey(a),kb=personKey(b);return Boolean(ka&&kb&&ka===kb)}
function migrateEventWishlists(){let changed=false;for(const e of events){normalizeEvent(e);for(const x of (e.wishlist||[])){const w={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random()),owner:String(x.owner||'Onbekend').trim()||'Onbekend',text:String(x.text||'').trim(),price:x.price||'',link:x.shop||x.link||'',variant:x.variant||'',memo:x.memo||'',image:x.image||'',status:x.status||'free',createdAt:Date.now()};if(w.text&&!wishlists.some(y=>samePerson(y.owner,w.owner)&&String(y.text||'').trim().toLowerCase()===w.text.toLowerCase()&&String(y.link||'')===String(w.link||'')))wishlists.push(w)}if((e.wishlist||[]).length){e.wishlist=[];changed=true}}if(changed){localStorage.setItem(KEY,JSON.stringify(events));localStorage.setItem(WISH_KEY,JSON.stringify(wishlists))}return changed}
migrateEventWishlists();
function save(){localStorage.setItem(KEY,JSON.stringify(events));localStorage.setItem(WISH_KEY,JSON.stringify(wishlists));window.dispatchEvent(new Event('huize-chaos-occasions-changed'));render();scheduleCloudSync()}
function scheduleCloudSync(){if(!cloudReady||applyingCloud||!occasionUser)return;clearTimeout(syncTimer);setOccasionSyncStatus('Synchroniseren…');syncTimer=setTimeout(syncCloud,250)}
async function syncOccasionToPlanner(e){
  if(!occasionUser||!e?.id)return;
  const ref=plannerItemRef(e.id);
  if(!e.date){await deleteDoc(ref).catch(()=>{});return}
  const people=e.people?`${e.people} personen`:'';
  const note=[people,e.note,'Beheer via Feestdagen & gelegenheden'].filter(Boolean).join(' · ');
  await setDoc(ref,{
    localId:`occasion-${e.id}`,
    type:'appointment',date:String(e.date||''),deadline:'',urgent:false,category:'',
    title:String(e.name||'Gelegenheid'),time:'',endTime:'',personUid:'',personName:'',participants:[],
    linkedAppointmentId:'',note,done:false,repeat:'none',completedPeriods:[],createdAt:Number(e.createdAt||Date.now()),
    visibility:'shared',addedBy:occasionUser.uid,addedByName:(occasionUser.displayName||occasionUser.email||'Huize Chaos').split(/\s+/)[0],
    occasionId:String(e.id),source:'occasion',updatedAt:serverTimestamp()
  },{merge:true});
}
async function syncAllOccasionsToPlanner(){if(!occasionUser)return;await Promise.all(events.map(syncOccasionToPlanner))}
async function syncCloud(){if(!occasionUser)return;await setDoc(occasionRef,{events,wishlists,updatedAt:serverTimestamp(),updatedBy:occasionUser.uid},{merge:false});await syncAllOccasionsToPlanner();setOccasionSyncStatus('Gesynchroniseerd')}
function initCloud(){onAuthStateChanged(auth,async u=>{occasionUser=u;if(!u){setOccasionSyncStatus('Alleen op dit apparaat');render();return}try{const snap=await getDoc(occasionRef);if(snap.exists()){const d=snap.data();applyingCloud=true;if(Array.isArray(d.events))events=d.events.map(normalizeEvent);if(Array.isArray(d.wishlists))wishlists=d.wishlists;localStorage.setItem(KEY,JSON.stringify(events));localStorage.setItem(WISH_KEY,JSON.stringify(wishlists));migrateEventWishlists();applyingCloud=false;render()}cloudReady=true;await syncCloud();stopCloud?.();stopCloud=onSnapshot(occasionRef,snap=>{if(!snap.exists()||applyingCloud)return;const d=snap.data();if(!Array.isArray(d.events))return;applyingCloud=true;events=d.events.map(normalizeEvent);if(Array.isArray(d.wishlists))wishlists=d.wishlists;localStorage.setItem(KEY,JSON.stringify(events));localStorage.setItem(WISH_KEY,JSON.stringify(wishlists));migrateEventWishlists();applyingCloud=false;render();if(activeEventId&&events.some(e=>e.id===activeEventId))openDetail(activeEventId)},()=>{})}catch(err){console.warn('Synchronisatie gelegenheden niet beschikbaar',err);setOccasionSyncStatus('Alleen op dit apparaat')}})}
function catTotals(e){return ['Eten','Hapjes','Dranken','Overig'].map(c=>[c,(e.items||[]).filter(x=>x.category===c).reduce((a,x)=>a+(+x.cost||0),0)])}
function wishStatusLabel(v){return({free:'Vrij',reserved:'Gereserveerd',bought:'Gekocht',wrapped:'Ingepakt'}[v]||'Vrij')}
let openCentralWishId='';
function toggleCentralWish(id){openCentralWishId=String(openCentralWishId)===String(id)?'':String(id);renderWishlists()}
window.toggleCentralWish=toggleCentralWish;
function centralWishRow(w){const me=currentUserName(),own=Boolean(me&&samePerson(me,w.owner)),href=/^https?:\/\//i.test(String(w.link||'').trim())?String(w.link||'').trim():'',open=String(openCentralWishId)===String(w.id);return `<article class="central-wish-row ${open?'open':''}" onclick="toggleCentralWish('${esc(w.id)}')"><div class="wish-row-summary">${w.image?`<button class="wish-image-button" type="button" onclick="event.stopPropagation();openWishImage('${esc(w.id)}')"><img src="${esc(w.image)}" alt="Afbeelding van ${esc(w.text)}"></button>`:'<div class="wish-image-placeholder">🎁</div>'}<div class="central-wish-main"><div><strong>${esc(w.text||'')}</strong>${w.price?`<span class="wish-price">${money(String(w.price).replace(',','.'))}</span>`:''}</div>${w.variant?`<small>${esc(w.variant)}</small>`:''}</div><span class="wish-chevron">${open?'⌃':'⌄'}</span></div>${open?`<div class="wish-extra" onclick="event.stopPropagation()">${w.link?`<div>${href?`<a href="${esc(href)}" target="_blank" rel="noopener">Productlink openen ↗</a>`:esc(w.link)}</div>`:''}${w.memo?`<div><strong>Extra informatie</strong><br>${esc(w.memo)}</div>`:''}${!w.link&&!w.memo&&!w.variant?'<div class="wish-no-extra">Geen extra informatie toegevoegd.</div>':''}${!own&&me?`<label class="wish-status-label">Status<select onchange="updateCentralWishStatus('${esc(w.id)}',this.value)">${[['free','Vrij'],['reserved','Gereserveerd'],['bought','Gekocht'],['wrapped','Ingepakt']].map(([v,l])=>`<option value="${v}" ${w.status===v?'selected':''}>${l}</option>`).join('')}</select></label>`:''}${own?`<div class="central-wish-actions"><button type="button" onclick="editCentralWish('${esc(w.id)}')">Wijzigen</button><button type="button" class="danger" onclick="deleteCentralWish('${esc(w.id)}')">Verwijderen</button></div>`:''}</div>`:''}</article>`}
function renderWishlists(){const list=$('#list'),groups=new Map(),editing=wishlists.find(w=>String(w.id)===String(editingCentralWishId)),formOpen=Boolean(editingCentralWishId||window.hcWishFormOpen);wishlists.forEach(w=>{const owner=String(w.owner||'Onbekend').trim()||'Onbekend';if(!groups.has(owner))groups.set(owner,[]);groups.get(owner).push(w)});const ownerValue=editing?.owner||currentUserName(),textValue=editing?.text||'',priceValue=editing?String(editing.price||'').replace('.',','):'',linkValue=editing?.link||'',variantValue=editing?.variant||'',memoValue=editing?.memo||'';list.innerHTML=`<section class="wishlist-page"><div class="wishlist-head wishlist-head-actions"><button class="primary compact-wish-add hc-icon-add" type="button" onclick="openCentralWishForm()" aria-label="Wens toevoegen" title="Wens toevoegen">+</button></div>${[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'nl')).map(([owner,rows])=>`<section class="central-wish-person"><h3>${esc(owner)} <small>${rows.length}</small></h3>${rows.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(centralWishRow).join('')}</section>`).join('')||'<div class="empty"><h2>Nog geen wensen</h2><p>Voeg de eerste wens toe.</p></div>'}${formOpen?`<section class="central-wish-add" id="centralWishFormSection"><h3>${editing?'Wens wijzigen':'Wens toevoegen'}</h3><div class="central-wish-form"><input id="centralWishOwner" placeholder="Voor wie?" value="${esc(ownerValue)}" ${editing?'readonly':''}><input id="centralWishText" placeholder="Cadeauwens" value="${esc(textValue)}"><input id="centralWishPrice" inputmode="decimal" placeholder="Richtprijs €" value="${esc(priceValue)}"><input id="centralWishLink" placeholder="Productlink (optioneel)" value="${esc(linkValue)}"><input id="centralWishVariant" placeholder="Maat, kleur of uitvoering" value="${esc(variantValue)}"><textarea id="centralWishMemo" rows="2" placeholder="Memo (optioneel)">${esc(memoValue)}</textarea>${editing?.image?`<div class="wish-current-image"><img src="${esc(editing.image)}" alt="Huidige afbeelding"><span>Huidige afbeelding</span></div>`:''}<label class="wish-file-label">${editing?.image?'Andere afbeelding kiezen (optioneel)':'Afbeelding (optioneel)'}<input id="centralWishImage" type="file" accept="image/*"></label><div class="central-wish-form-actions"><button class="primary" type="button" onclick="addCentralWish()">${editing?'Wijzigingen opslaan':'Wens opslaan'}</button><button type="button" onclick="cancelCentralWishEdit()">Annuleren</button></div></div></section>`:''}</section>`}
function render(){const list=$('#list'),add=$('#addEvent'),eventsTab=$('#showEvents'),wishTab=$('#showWishlists');eventsTab?.classList.toggle('active',mainScreen==='events');wishTab?.classList.toggle('active',mainScreen==='wishlists');if(add)add.hidden=mainScreen==='wishlists';if(mainScreen==='wishlists'){renderWishlists();return}
  if(!events.length){list.innerHTML='<div class="empty"><h2>Nog geen gelegenheden</h2><p>Voeg een feestdag, verjaardag of andere gelegenheid toe.</p></div>';return}
  list.innerHTML=[...events].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(e=>{
    const total=(e.items||[]).reduce((a,x)=>a+(+x.cost||0),0);
    const openNeeds=(e.needs||[]).filter(x=>!x.done).length;
    const openPrep=(e.prep||[]).filter(x=>!x.done).length;
    return `<article class="event"><div class="event-head"><div><h2>${esc(e.name)}</h2><div class="meta">${esc(e.date?nlDate(e.date):'Geen datum')} · ${e.people?esc(e.people)+' personen':'Aantal personen niet ingevuld'}</div></div><button onclick="openDetail('${e.id}')">Bekijken</button></div><div class="totals">${catTotals(e).filter(x=>x[1]).map(([c,n])=>`<span class="chip">${c}: <strong>${money(n)}</strong></span>`).join('')}<span class="chip">Totaal: <strong>${money(total)}</strong></span>${openNeeds?`<span class="chip accent">${openNeeds} nog nodig</span>`:''}${openPrep?`<span class="chip accent">${openPrep} voor te bereiden</span>`:''}</div></article>`
  }).join('')
}
function openForm(e={},fromHistory=false){
  $('#formTitle').textContent=e.id?'Gelegenheid wijzigen':'Nieuwe gelegenheid';
  $('#eventId').value=e.id||'';
  $('#eventName').value=e.name||'';
  $('#eventDate').value=e.date||'';
  $('#eventPeople').value=e.people||'';
  $('#eventNote').value=e.note||'';
  if(occasionHistoryReady&&!fromHistory){const returnScreen=history.state?.hcOccasionScreen==='detail'?'detail':'list';history.pushState({...history.state,hcOccasionScreen:'form',hcOccasionId:String(e.id||''),hcOccasionReturn:returnScreen},'',location.href);}
  if(!$('#eventDialog').open)$('#eventDialog').showModal();$('#eventDialog').setAttribute('tabindex','-1');$('#eventDialog').focus({preventScroll:true})
}
function closeEventForm(){if(history.state?.hcOccasionScreen==='form'){history.back();return}if($('#eventDialog').open)$('#eventDialog').close()}
function closeOccasionDetail(){if(occasionDirectEvent&&history.state?.hcOccasionScreen==='detail'){occasionDirectEvent=false;history.replaceState({...history.state,hcOccasionScreen:'list',hcOccasionId:''},'',location.href);if($('#detailDialog').open)$('#detailDialog').close();activeEventId='';return}if(history.state?.hcOccasionScreen==='detail'){history.back();return}if($('#detailDialog').open)$('#detailDialog').close();activeEventId=''}
window.closeOccasionDetail=closeOccasionDetail;
$('#addEvent').onclick=()=>openForm();
$('#showEvents').onclick=()=>{mainScreen='events';localStorage.setItem('hc-occasions-screen',mainScreen);render()};
$('#showWishlists').onclick=()=>{mainScreen='wishlists';localStorage.setItem('hc-occasions-screen',mainScreen);render()};
$('#cancelEvent').onclick=closeEventForm;
$('#eventDialog').addEventListener('cancel',ev=>{ev.preventDefault();closeEventForm()});
$('#eventForm').onsubmit=ev=>{
  ev.preventDefault();
  const id=$('#eventId').value||String(Date.now());
  let e=events.find(x=>x.id===id);
  if(!e){e={id,items:[],needs:[],prep:[],menu:[],shopping:[],evaluation:'',createdAt:Date.now()};events.push(e)}
  normalizeEvent(e);
  e.name=$('#eventName').value.trim();
  e.date=$('#eventDate').value;
  refreshEventShoppingIfCreated(e);
  e.people=$('#eventPeople').value;
  e.note=$('#eventNote').value.trim();
  save();if($('#eventDialog').open)$('#eventDialog').close();if(history.state?.hcOccasionReturn==='detail'){history.back();return}history.replaceState({...history.state,hcOccasionScreen:'detail',hcOccasionId:String(id),hcOccasionReturn:''},'',location.href);openDetail(id,true)
};
window.openDetail=(id,fromHistory=false)=>{
  activeEventId=id;
  const e=events.find(x=>String(x.id)===String(id));if(!e)return;normalizeEvent(e);
  const detailDialog=$('#detailDialog');
  if(occasionHistoryReady&&!fromHistory&&!detailDialog.open)history.pushState({...history.state,hcOccasionScreen:'detail',hcOccasionId:String(id)},'',location.href);
  const sums=catTotals(e);
  $('#detail').innerHTML=`
    <div class="detail-top hc138-top"><div><h2>${esc(e.name)}</h2><div class="meta">${esc(e.date?nlDate(e.date):'Geen datum')} · ${e.people?esc(e.people)+' personen':''}</div>${e.note?`<p>${esc(e.note)}</p>`:''}</div><button class="close" aria-label="Sluiten" onclick="closeOccasionDetail()">×</button></div>
    <div class="summary">${sums.map(([c,n])=>`<div class="sum"><small>${c}</small><strong>${money(n)}</strong></div>`).join('')}</div>

    <section class="occasion-section hc138-menu">
      <div class="section-title"><h3>Menu</h3><button class="primary" onclick="toggleMenuAdd()">+ Gerecht toevoegen</button></div>
      <div class="menu-list">${groupedMenu(e.menu||[])||'<p class="meta empty-line">Nog geen gerechten toegevoegd.</p>'}</div>
      <div id="menuAddPanel" hidden>
        <label>Gang<select id="newMenuType">${gangOptions('Voorgerecht')}</select></label>
        <div class="menu-actions"><button onclick="showRecipeSearch('${id}')">Zoeken in recepten</button><button onclick="toggleLooseMenu()">Los gerecht</button></div>
        <div id="recipeSearchBox"></div>
        <div id="looseMenuBox" class="quick-add menu-add" hidden><input id="newMenuDish" placeholder="Gerecht of onderdeel"><input id="newMenuNeeded" placeholder="Benodigdheden (optioneel)"><button class="primary" onclick="addMenu('${id}')">Toevoegen</button></div>
      </div>
    </section>

    <section class="occasion-section">
      <div class="section-title"><div><h3>Wat heb ik nodig?</h3><p>Maak vooraf een lijst met wat je voor deze gelegenheid nodig hebt.</p></div></div>
      <div id="needsList" class="check-list">${(e.needs||[]).map((x,i)=>needHtml(x,i)).join('')||'<p class="meta empty-line">Nog niets op de lijst.</p>'}</div>
      <div class="quick-add needs-add"><input id="newNeed" placeholder="Bijv. chips, servetten of kaarsjes"><input id="newNeedQty" placeholder="Aantal / hoeveelheid"><button class="primary" onclick="addNeed('${id}')">+ Toevoegen</button></div>
    </section>

    <section class="occasion-section">
      <div class="section-title"><div><h3>Voorbereiden</h3><p>Zet klaar wat er gedaan moet worden. Datum en tijd zijn optioneel.</p></div></div>
      <div id="prepList" class="check-list">${prepSorted(e).map(({x,i})=>prepHtml(x,i)).join('')||'<p class="meta empty-line">Nog geen voorbereidingen toegevoegd.</p>'}</div>
      <div class="quick-add prep-add"><input id="newPrep" placeholder="Bijv. soep maken of tafel dekken"><label class="compact-date"><span>Datum (optioneel)</span><input id="newPrepDate" type="date"></label><label class="compact-date"><span>Tijd (optioneel)</span><input id="newPrepTime" type="time"></label><button class="primary" onclick="addPrep('${id}')">+ Toevoegen</button></div>
    </section>

    <section class="occasion-section shopping-section">
      <div class="section-title"><div><h3>Boodschappen</h3><p>Maak de lijst vanuit je benodigdheden en menu. De boodschappen verschijnen daarna bij Menu → Boodschappen.</p></div><button class="primary" onclick="createShopping('${id}')">Naar Boodschappen</button></div>
      ${(e.shopping||[]).length?`<p class="meta">${e.shopping.filter(x=>!x.done&&!x.removed).length} boodschappen gepland. Wil je iets vanwege een aanbieding eerder kopen, zet het dan op deze week.</p><div class="early-buy-list">${e.shopping.map((x,i)=>({...x,originalIndex:i})).filter(x=>!x.done&&!x.removed).map(x=>`<div class="early-buy-row"><span>${esc(x.text)} ${x.qty?`<small>${esc(x.qty)}</small>`:''}</span><button onclick="buyNow(${x.originalIndex})">Nu kopen</button></div>`).join('')}</div>`:'<p class="meta empty-line">Nog geen boodschappen doorgestuurd.</p>'}
    </section>

    <section class="occasion-section">
      <div class="section-title"><div><h3>Gekochte producten</h3><p>Leg achteraf vast hoeveel je kocht en of de hoeveelheid goed was.</p></div></div>
      <div id="items">${(e.items||[]).map((x,i)=>itemHtml(x,i)).join('')||'<p class="meta empty-line">Nog geen producten toegevoegd.</p>'}</div>
      <div class="add-row"><strong>Product toevoegen</strong><div class="add-grid"><input id="newProduct" placeholder="Product"><select id="newCategory"><option>Eten</option><option>Hapjes</option><option>Dranken</option><option>Overig</option></select><input id="newQty" placeholder="Aantal"><input id="newCost" inputmode="decimal" placeholder="Kosten €"><select id="newResult"><option value="">Evaluatie</option><option>Te veel</option><option>Precies goed</option><option>Te weinig</option></select><input id="newExcessQty" class="excess-add" placeholder="Aantal over" hidden></div><div class="actions"><button class="primary" onclick="addItem('${id}')">+ Toevoegen</button></div></div>
    </section>

    <div class="evaluation"><label>Algemene evaluatie<textarea id="evaluation" rows="3" placeholder="Wat wil je de volgende keer anders doen?">${esc(e.evaluation||'')}</textarea></label><button onclick="saveEvaluation('${id}')">Evaluatie opslaan</button></div>
    <div class="actions"><button onclick="editEvent('${id}')">Gelegenheid wijzigen</button><button class="danger" onclick="deleteEvent('${id}')">Verwijderen</button><button class="primary" onclick="closeOccasionDetail()">Klaar</button></div>`;
  const result=$('#newResult');
  if(result)result.onchange=()=>{const excess=$('#newExcessQty');excess.hidden=result.value!=='Te veel';if(excess.hidden)excess.value=''};
  if(!detailDialog.open)detailDialog.showModal()
};
const HC135_GANGEN=['Amuse','Hapje','Voorgerecht','Tussengerecht','Hoofdgerecht','Bijgerecht','Dessert','Drank','Overig'];
function gangOptions(value){return HC135_GANGEN.map(g=>`<option ${g===value?'selected':''}>${g}</option>`).join('')}
window.changeMenuGang=(i,value)=>{const e=current();if(!e?.menu?.[i]||!HC135_GANGEN.includes(value))return;e.menu[i].type=value;save();openDetail(e.id)};
function groupedMenu(menu){const groups=new Map();menu.forEach((x,i)=>{const type=x.type||'Overig';if(!groups.has(type))groups.set(type,[]);groups.get(type).push({x,i})});const rank=t=>HC135_GANGEN.includes(t)?HC135_GANGEN.indexOf(t):99;return [...groups].sort((a,b)=>rank(a[0])-rank(b[0])).map(([type,rows])=>`<div class="hc138-course"><h4>${esc(type)}</h4>${rows.map(({x,i})=>menuHtml(x,i)).join('')}</div>`).join('')}
function menuHtml(x,i){return `<div class="hc138-row">${x.recipeId?`<button class="menu-recipe-open" type="button" onclick="openMenuRecipe(${i})"><strong>${esc(x.dish||'')}</strong><span aria-hidden="true">›</span></button>`:`<strong>${esc(x.dish||'')}</strong>`}<details class="hc138-more"><summary aria-label="Gerecht wijzigen of verwijderen">⋯</summary><div><label>Gang<select onchange="changeMenuGang(${i},this.value)">${gangOptions(x.type||'Overig')}</select></label><button class="danger" onclick="if(confirm('Gerecht verwijderen?'))deleteMenu(${i})">Verwijderen</button></div></details></div>`}
window.toggleMenuAdd=()=>{const p=$('#menuAddPanel');p.hidden=!p.hidden;if(p.hidden){$('#recipeSearchBox').innerHTML='';$('#looseMenuBox').hidden=true}};
function recipeLibrary(){const base=window.HUIZE_CHAOS_RECIPES||[];let custom=[];try{custom=JSON.parse(localStorage.getItem('hc-recipe-custom-v1')||'[]')}catch(_){}const edits=new Map();base.forEach(r=>{try{const e=JSON.parse(localStorage.getItem('hc_recipe_'+r.id)||'null');if(e)edits.set(String(r.id),e)}catch(_){}});let deleted=[];try{deleted=JSON.parse(localStorage.getItem('hc-recipe-deleted-v1')||'[]')}catch(_){}return [...base.map(r=>edits.get(String(r.id))||r),...custom].filter(r=>!deleted.map(String).includes(String(r.id)))}
window.toggleLooseMenu=()=>{const box=$('#looseMenuBox');box.hidden=!box.hidden;$('#recipeSearchBox').innerHTML=''};
window.showRecipeSearch=id=>{const box=$('#recipeSearchBox');$('#looseMenuBox').hidden=true;box.innerHTML=`<div class="recipe-search"><input id="occasionRecipeQuery" placeholder="Zoek recept…" autocomplete="off"><div id="occasionRecipeResults" class="recipe-results"></div></div>`;const input=$('#occasionRecipeQuery');const draw=()=>{const q=input.value.trim().toLowerCase();const a=recipeLibrary().filter(r=>!q||(r.title||'').toLowerCase().includes(q)).slice(0,30);$('#occasionRecipeResults').innerHTML=a.map(r=>`<button onclick="addRecipeToOccasion('${id}','${esc(String(r.id))}')"><span><strong>${esc(r.title)}</strong><small>${esc(r.servings||'')} ${r.servings?'personen':''}</small></span><span>Toevoegen</span></button>`).join('')||'<p class="meta">Geen recepten gevonden.</p>'};input.oninput=draw;draw();input.focus()};
window.addRecipeToOccasion=(id,recipeId)=>{const e=events.find(x=>x.id===id),r=recipeLibrary().find(x=>String(x.id)===String(recipeId));if(!e||!r)return;normalizeEvent(e);const base=Number(r.servings)||Number(e.people)||1,target=Number(e.people)||base,factor=target/base;e.menu.push({type:$('#occasionRecipeGang')?.value||$('#newMenuType')?.value||'Hapje',dish:r.title,recipeId:String(r.id),recipeServings:String(r.servings||''),recipeBaseServings:String(base),servings:String(target),ingredients:(r.ingredients||[]).map(x=>({baseQty:x.qty||'',qty:scaledQty(x.qty||'',factor,x.unit,x.ingredient),unit:x.unit||'',ingredient:x.ingredient||'',memo:x.memo||'',enabled:true}))});refreshEventShoppingIfCreated(e);save();openDetail(id)};
window.openMenuRecipe=i=>{const e=current(),m=e?.menu?.[i];if(!m?.recipeId)return;window.location.href=`../recepten/?recipe=${encodeURIComponent(m.recipeId)}&view=ingredients&event=${encodeURIComponent(e.id)}&servings=${encodeURIComponent(m.servings||m.recipeServings||'')}`};
window.setMenuServings=(i,value)=>{const e=current(),m=e?.menu?.[i];if(!m?.recipeId)return;const target=Math.max(1,Number(value)||1),base=Math.max(1,Number(m.recipeBaseServings||m.recipeServings)||target),factor=target/base;m.servings=String(target);m.ingredients=(m.ingredients||[]).map(ing=>({...ing,baseQty:ing.baseQty??ing.qty??'',qty:scaledQty(ing.baseQty??ing.qty??'',factor,ing.unit,ing.ingredient)}));refreshEventShoppingIfCreated(e);save();openDetail(e.id)};
window.toggleMenuIngredient=(i,j,v)=>{const e=current();if(!e?.menu?.[i]?.ingredients?.[j])return;e.menu[i].ingredients[j].enabled=v;refreshEventShoppingIfCreated(e);save();openDetail(e.id)};
function shoppingHtml(x,i){return `<div class="check-row ${x.done?'done':''}"><input class="row-check" type="checkbox" ${x.done?'checked':''} onchange="updateShopping(${i},'done',this.checked)"><input class="grow" value="${esc(x.text||'')}" onchange="updateShopping(${i},'text',this.value)"><input class="qty" value="${esc(x.qty||'')}" placeholder="Aantal / hoeveelheid" onchange="updateShopping(${i},'qty',this.value)"><button class="del danger" onclick="deleteShopping(${i})">×</button></div>`}
function needHtml(x,i){return `<div class="check-row ${x.done?'done':''}"><input class="row-check" type="checkbox" ${x.done?'checked':''} onchange="updateNeed(${i},'done',this.checked)"><input class="grow" value="${esc(x.text||'')}" aria-label="Benodigd" onchange="updateNeed(${i},'text',this.value)"><input class="qty" value="${esc(x.qty||'')}" placeholder="Aantal / hoeveelheid" aria-label="Aantal" onchange="updateNeed(${i},'qty',this.value)"><button class="del danger" onclick="deleteNeed(${i})" aria-label="Verwijderen">×</button></div>`}
function prepSorted(e){return (e.prep||[]).map((x,i)=>({x,i})).sort((a,b)=>{if(a.x.done!==b.x.done)return a.x.done?1:-1;if(!a.x.date&&!b.x.date)return 0;if(!a.x.date)return 1;if(!b.x.date)return -1;return a.x.date.localeCompare(b.x.date)})}
function prepHtml(x,i){return `<div class="check-row prep-row ${x.done?'done':''}"><input class="row-check" type="checkbox" ${x.done?'checked':''} onchange="updatePrep(${i},'done',this.checked)"><input class="grow" value="${esc(x.text||'')}" aria-label="Voorbereiding" onchange="updatePrep(${i},'text',this.value)"><input class="date" type="date" value="${esc(x.date||'')}" aria-label="Datum" onchange="updatePrep(${i},'date',this.value)"><input class="time" type="time" value="${esc(x.time||'')}" aria-label="Tijd" onchange="updatePrep(${i},'time',this.value)"><button class="del danger" onclick="deletePrep(${i})" aria-label="Verwijderen">×</button></div>`}
function itemHtml(x,i){
  const excess=x.result==='Te veel'?`<input class="excess" value="${esc(x.excessQty||'')}" placeholder="Aantal over" aria-label="Aantal over" onchange="updateItem(${i},'excessQty',this.value)">`:'';
  return `<div class="item-wrap"><div class="item"><input class="product" value="${esc(x.product)}" onchange="updateItem(${i},'product',this.value)"><select onchange="updateItem(${i},'category',this.value)">${['Eten','Hapjes','Dranken','Overig'].map(c=>`<option ${x.category===c?'selected':''}>${c}</option>`).join('')}</select><input value="${esc(x.qty||'')}" placeholder="Aantal" onchange="updateItem(${i},'qty',this.value)"><input value="${esc(x.cost||'')}" inputmode="decimal" placeholder="Kosten" onchange="updateItem(${i},'cost',this.value)"><select onchange="updateItemResult(${i},this.value)"><option value="">—</option>${['Te veel','Precies goed','Te weinig'].map(c=>`<option ${x.result===c?'selected':''}>${c}</option>`).join('')}</select><button class="del danger" onclick="deleteItem(${i})">×</button></div>${excess?`<div class="excess-row"><label>Aantal over${excess}</label></div>`:''}</div>`
}
function wishlistHtml(e){
  const list=e.wishlist||[];if(!list.length)return '<p class="meta empty-line">Nog geen wensen toegevoegd.</p>';
  const groups=new Map();list.forEach((x,i)=>{const owner=String(x.owner||'Onbekend').trim()||'Onbekend';if(!groups.has(owner))groups.set(owner,[]);groups.get(owner).push({x,i})});
  return [...groups.entries()].map(([owner,rows])=>`<div class="wish-person"><h4>${esc(owner)}</h4>${rows.map(({x,i})=>wishRowHtml(x,i)).join('')}</div>`).join('');
}
function wishRowHtml(x,i){
  const link=String(x.shop||'').trim();const href=/^https?:\/\//i.test(link)?link:'';
  return `<div class="wish-row"><div class="wish-main"><strong>${esc(x.text||'')}</strong>${x.price?`<span class="wish-price">${money(String(x.price).replace(',','.'))}</span>`:''}${x.variant?`<small>${esc(x.variant)}</small>`:''}${link?`<small>${href?`<a href="${esc(href)}" target="_blank" rel="noopener">${esc(link)}</a>`:esc(link)}</small>`:''}${x.memo?`<small>Memo: ${esc(x.memo)}</small>`:''}</div><button type="button" onclick="editWish(${i})">Wijzigen</button><button class="del danger" type="button" onclick="deleteWish(${i})">×</button></div>`
}
window.addWish=id=>{const e=events.find(x=>String(x.id)===String(id));if(!e)return;normalizeEvent(e);const owner=$('#newWishOwner').value.trim(),text=$('#newWishText').value.trim();if(!owner||!text)return;e.wishlist.push({owner,text,price:$('#newWishPrice').value.trim().replace(',','.'),shop:$('#newWishShop').value.trim(),variant:$('#newWishVariant').value.trim(),memo:$('#newWishMemo').value.trim()});save();openDetail(id)};
window.editWish=i=>{const e=current(),x=e?.wishlist?.[i];if(!x)return;const owner=prompt('Voor wie?',x.owner||'');if(owner===null)return;const text=prompt('Cadeauwens',x.text||'');if(text===null)return;const price=prompt('Richtprijs',String(x.price||'').replace('.',','));if(price===null)return;const shop=prompt('Winkel of link',x.shop||'');if(shop===null)return;const variant=prompt('Maat, kleur of uitvoering',x.variant||'');if(variant===null)return;const memo=prompt('Memo',x.memo||'');if(memo===null)return;Object.assign(x,{owner:owner.trim(),text:text.trim(),price:price.trim().replace(',','.'),shop:shop.trim(),variant:variant.trim(),memo:memo.trim()});save();openDetail(e.id)};
window.deleteWish=i=>{const e=current();if(!e?.wishlist?.[i])return;if(!confirm('Deze wens verwijderen?'))return;e.wishlist.splice(i,1);save();openDetail(e.id)};

async function compressWishImage(file){if(!file)return '';return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(reader.error);reader.onload=()=>{const img=new Image();img.onerror=()=>reject(new Error('Afbeelding kon niet worden gelezen'));img.onload=()=>{const max=640,scale=Math.min(1,max/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.72))};img.src=reader.result};reader.readAsDataURL(file)})}
window.openCentralWishForm=()=>{window.hcWishFormOpen=true;editingCentralWishId='';renderWishlists();requestAnimationFrame(()=>$('#centralWishFormSection')?.scrollIntoView({behavior:'smooth',block:'nearest'}))};
window.addCentralWish=async()=>{const owner=$('#centralWishOwner')?.value.trim(),text=$('#centralWishText')?.value.trim();if(!owner||!text){alert('Vul voor wie de wens is en de cadeauwens in.');return}const existing=wishlists.find(x=>String(x.id)===String(editingCentralWishId));let image=existing?.image||'';const file=$('#centralWishImage')?.files?.[0];if(file){try{image=await compressWishImage(file)}catch(_){alert('De afbeelding kon niet worden toegevoegd.');return}}const values={owner,text,price:$('#centralWishPrice')?.value.trim().replace(',','.')||'',link:$('#centralWishLink')?.value.trim()||'',variant:$('#centralWishVariant')?.value.trim()||'',memo:$('#centralWishMemo')?.value.trim()||'',image};if(existing){if(!samePerson(currentUserName(),existing.owner))return;Object.assign(existing,values);editingCentralWishId=''}else{values.owner=currentUserName()||owner;wishlists.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),...values,ownerUid:occasionUser?.uid||'',status:'free',createdAt:Date.now()})}window.hcWishFormOpen=false;save()};
window.editCentralWish=id=>{const w=wishlists.find(x=>String(x.id)===String(id));if(!w||!samePerson(currentUserName(),w.owner))return;editingCentralWishId=String(id);renderWishlists();requestAnimationFrame(()=>$('#centralWishFormSection')?.scrollIntoView({behavior:'smooth',block:'start'}))};
window.cancelCentralWishEdit=()=>{editingCentralWishId='';window.hcWishFormOpen=false;renderWishlists()};
window.deleteCentralWish=id=>{const i=wishlists.findIndex(x=>String(x.id)===String(id));if(i<0||!samePerson(currentUserName(),wishlists[i].owner)||!confirm('Deze wens verwijderen?'))return;wishlists.splice(i,1);save()};
window.updateCentralWishStatus=(id,status)=>{const w=wishlists.find(x=>String(x.id)===String(id));if(!w)return;w.status=['free','reserved','bought','wrapped'].includes(status)?status:'free';save()};
window.openWishImage=id=>{const w=wishlists.find(x=>String(x.id)===String(id));if(!w?.image)return;const overlay=document.createElement('div');overlay.className='wish-image-overlay';overlay.innerHTML=`<button type="button" aria-label="Sluiten">×</button><img src="${esc(w.image)}" alt="${esc(w.text||'Verlanglijst afbeelding')}">`;overlay.onclick=e=>{if(e.target===overlay||e.target.tagName==='BUTTON')overlay.remove()};document.body.appendChild(overlay)};
function current(){return events.find(x=>x.id===activeEventId)}
window.addMenu=id=>{const e=events.find(x=>x.id===id);const dish=$('#newMenuDish').value.trim();if(!e||!dish)return;normalizeEvent(e);e.menu.push({type:$('#newMenuType').value,dish,needed:$('#newMenuNeeded').value.trim()});refreshEventShoppingIfCreated(e);save();openDetail(id)};
window.updateMenu=(i,k,v)=>{const e=current();if(!e)return;e.menu[i][k]=v;refreshEventShoppingIfCreated(e);save();openDetail(e.id)};
window.deleteMenu=i=>{const e=current();if(!e)return;e.menu.splice(i,1);refreshEventShoppingIfCreated(e);save();openDetail(e.id)};
// V1.3.116 - datum van een gelegenheid zonder lokale tijdzone naar ISO-week omzetten.
function eventWeekKey(date){let d;if(date){const m=String(date).match(/^(\d{4})-(\d{2})-(\d{2})$/);d=m?new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3]))):new Date(date)}else{const n=new Date();d=new Date(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate()))}if(Number.isNaN(d.getTime()))return '';const x=new Date(d);x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7));const y=new Date(Date.UTC(x.getUTCFullYear(),0,1));return `${x.getUTCFullYear()}-W${String(Math.ceil((((x-y)/86400000)+1)/7)).padStart(2,'0')}`}
function currentWeekKey(){return eventWeekKey('')}
function buildEventShopping(e){
  normalizeEvent(e);
  const old=e.shopping||[],rows=[];
  const add=(text,qty='')=>{
    text=String(text||'').trim();if(!text)return;
    const key=text.toLowerCase();
    const found=rows.find(r=>r.text.toLowerCase()===key);
    if(found){if(qty&&!found.qty)found.qty=qty;return}
    const previous=old.find(r=>String(r.text||'').trim().toLowerCase()===key);
    rows.push({text,removed:Boolean(previous?.removed),qty:previous?.qty||qty||'',done:Boolean(previous?.done),buyWeek:previous?.buyWeekOverride?previous.buyWeek:eventWeekKey(e.date),buyWeekOverride:Boolean(previous?.buyWeekOverride),store:previous?.store||'',category:previous?.category||'',unit:previous?.unit||''});
  };
  (e.needs||[]).filter(x=>!x.done).forEach(x=>add(x.text,x.qty));
  (e.menu||[]).forEach(x=>{
    if(x.ingredients?.length)x.ingredients.filter(i=>i.enabled!==false).forEach(i=>add(i.ingredient,[i.qty,i.unit].filter(Boolean).join(' ')));
    else String(x.needed||'').split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean).forEach(v=>add(v,''));
  });
  old.filter(x=>x.removed&&!rows.some(r=>r.text.toLowerCase()===String(x.text||'').trim().toLowerCase())).forEach(x=>rows.push(x));
  e.shopping=rows;
  return rows;
}
function refreshEventShoppingIfCreated(e){if(e?.shoppingCreated)buildEventShopping(e)}
window.createShopping=id=>{const e=events.find(x=>x.id===id);if(!e)return;normalizeEvent(e);e.shoppingCreated=true;buildEventShopping(e);save();window.location.href='../boodschappen/?page=list'};
window.buyNow=i=>{const e=current();if(!e||!e.shopping[i])return;e.shopping[i].buyWeek=currentWeekKey();e.shopping[i].buyWeekOverride=true;save();openDetail(e.id)};
window.updateShopping=(i,k,v)=>{const e=current();if(!e)return;e.shopping[i][k]=v;save();openDetail(e.id)};
window.deleteShopping=i=>{const e=current();if(!e)return;if(!e.shopping[i])return;e.shopping[i].removed=true;e.shopping[i].done=false;save();openDetail(e.id)};
window.clearShopping=id=>{const e=events.find(x=>x.id===id);if(!e||!confirm('Boodschappenlijst leegmaken?'))return;e.shopping=[];e.shoppingCreated=false;save();openDetail(id)};
window.addNeed=id=>{const e=events.find(x=>x.id===id);const text=$('#newNeed').value.trim();if(!e||!text)return;normalizeEvent(e);e.needs.push({text,qty:$('#newNeedQty').value.trim(),done:false});refreshEventShoppingIfCreated(e);save();openDetail(id)};
window.updateNeed=(i,k,v)=>{const e=current();if(!e)return;e.needs[i][k]=v;refreshEventShoppingIfCreated(e);save();openDetail(e.id)};
window.deleteNeed=i=>{const e=current();if(!e)return;e.needs.splice(i,1);refreshEventShoppingIfCreated(e);save();openDetail(e.id)};
window.addPrep=id=>{const e=events.find(x=>x.id===id);const text=$('#newPrep').value.trim();if(!e||!text)return;normalizeEvent(e);e.prep.push({text,date:$('#newPrepDate').value,time:$('#newPrepTime').value,done:false});save();openDetail(id)};
window.updatePrep=(i,k,v)=>{const e=current();if(!e)return;e.prep[i][k]=v;save();openDetail(e.id)};
window.deletePrep=i=>{const e=current();if(!e)return;e.prep.splice(i,1);save();openDetail(e.id)};
window.addItem=id=>{const e=events.find(x=>x.id===id);const product=$('#newProduct').value.trim();if(!product)return;const result=$('#newResult').value;e.items.push({product,category:$('#newCategory').value,qty:$('#newQty').value,cost:$('#newCost').value.replace(',','.'),result,excessQty:result==='Te veel'?$('#newExcessQty').value:''});save();openDetail(id)};
window.updateItem=(i,k,v)=>{const e=current();if(!e)return;e.items[i][k]=k==='cost'?v.replace(',','.'):v;save();openDetail(e.id)};
window.updateItemResult=(i,v)=>{const e=current();if(!e)return;e.items[i].result=v;if(v!=='Te veel')e.items[i].excessQty='';save();openDetail(e.id)};
window.deleteItem=i=>{const e=current();if(!e)return;e.items.splice(i,1);save();openDetail(e.id)};
window.saveEvaluation=id=>{const e=events.find(x=>x.id===id);e.evaluation=$('#evaluation').value;save();openDetail(id)};
window.editEvent=id=>{const e=events.find(x=>String(x.id)===String(id));if($('#detailDialog').open)$('#detailDialog').close();openForm(e)};
window.deleteEvent=id=>{if(!confirm('Deze gelegenheid verwijderen?'))return;events=events.filter(x=>String(x.id)!==String(id));if(occasionUser)deleteDoc(plannerItemRef(id)).catch(()=>{});save();if($('#detailDialog').open)$('#detailDialog').close();activeEventId='';if(history.state?.hcOccasionScreen==='detail')history.back()};
render();initCloud();
history.replaceState({...history.state,hcOccasionScreen:'list',hcOccasionId:''},'',location.href);occasionHistoryReady=true;
window.addEventListener('popstate',event=>{if($('#eventDialog').open)$('#eventDialog').close();if($('#detailDialog').open)$('#detailDialog').close();activeEventId='';const state=event.state||{};if(state.hcOccasionScreen==='detail'&&state.hcOccasionId){openDetail(state.hcOccasionId,true);return}if(state.hcOccasionScreen==='form'){const e=events.find(x=>String(x.id)===String(state.hcOccasionId));openForm(e||{},true)}});
const requestedEvent=new URLSearchParams(location.search).get('event');if(requestedEvent&&events.some(e=>String(e.id)===String(requestedEvent))){occasionDirectEvent=true;history.replaceState({...history.state,hcOccasionScreen:'detail',hcOccasionId:String(requestedEvent)},'',location.href);setTimeout(()=>openDetail(requestedEvent,true),0)};

// V1.3.116 - Ga/Enter voert de veldactie uit en sluit het mobiele toetsenbord.
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.tagName==='TEXTAREA')return;const input=e.target;if(!(input instanceof HTMLInputElement))return;if(input.id?.startsWith('menuServings')){e.preventDefault();const i=Number(input.id.replace('menuServings',''));window.setMenuServings(i,input.value);input.blur();return}if(input.type!=='search'){input.dispatchEvent(new Event('change',{bubbles:true}));input.blur();}});
