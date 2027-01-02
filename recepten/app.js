// V1.4.199 - receptfilterbeheer (categorie/soort/hoofdingrediënt/tijd) synchroniseert via Firebase tussen apparaten.
// V1.4.199 - Receptweergave compacter; sortering klein; recente sortering telt pas vanaf 5 oktober 2026.
// V1.4.187 - Receptsortering A-Z/laatst toegevoegd; veilige eenheidsparser; filterverwijdering toont gebruikte recepten.
// V1.4.187 - Receptfilters beheerbaar; zoeken + filteren gecombineerd; bronfilter; weekmenu-ingrediënten gereserveerd voor voorraadadvies.
// V1.4.187 - Per recept lokaal bestand importeren (DOCX/TXT/PDF/foto), altijd eerst controleren.
// V1.4.182 - Past bij voorraad sneller: voorraad- en matchcaches blijven geldig tot de voorraad echt wijzigt; matches worden rustig vooraf berekend.
// V1.4.181 - receptenmenu sneller: metadata/indexcaches, snelle id-lookup, zoek-debounce en render na directe tabfeedback.
// V1.4.113 - receptingrediënten tonen direct ✓ in huis, ✕ niet in huis of ≈ alternatief mogelijk; weekmenu-knop blijft beschikbaar.
// V1.4.113 - laptopfilters lopen door op meerdere regels; Past bij voorraad toont ook gedeeltelijke voorraadmatches.
// V1.4.104 - categorie, soort en hoofdingrediënt uitgebreid en handmatig wijzigbaar; stoof/peulvruchten worden herkend.
// V1.4.47 - receptkeuze tekstueel opgebouwd: categorie = keuken, soort = gerechtvorm, plus hoofdingrediënt en tijd thuis.
// V1.4.47 - weekmenuvariatie houdt rekening met keuken, gerechtvorm en hoofdingrediënt.
// V1.4.47 - voorraadproduct opent eigen receptsuggesties; online zoeken blijft een rustige tweede stap.
// V1.4.44 - rustiger en sneller receptenmenu, recept eerst openen, categorie wijzigen, voorraad- en variatiefilters.
// V1.3.116 - de receptenmodule start altijd lokaal. Firebase wordt pas daarna dynamisch geladen,
// zodat een netwerk/CDN-probleem het Weekmenu niet meer kan blokkeren.
const firebaseConfig={apiKey:'AIzaSyCk8GcRdAtmlGwfVu21YN_571A8KSQ-TFI',authDomain:'huize-chaos.firebaseapp.com',projectId:'huize-chaos',storageBucket:'huize-chaos.firebasestorage.app',messagingSenderId:'742691644230',appId:'1:742691644230:web:1488577640944cc3d6bb47'};
let auth=null,db=null,recipeRef=null,occasionRef=null;
let fbOnAuthStateChanged=null,fbGetDoc=null,fbOnSnapshot=null,fbServerTimestamp=null,fbSetDoc=null,fbDoc=null,fbCollection=null,fbRunTransaction=null;
const BASE=window.HUIZE_CHAOS_RECIPES||[];const PENDING_KEY='hc-recipe-pending-v1',CUSTOM_KEY='hc-recipe-custom-v1',META_KEY='hc-recipe-meta-v1',DELETED_KEY='hc-recipe-deleted-v1',RECIPE_WEEK_KEY='huize-chaos-recipe-weeks-v1',RECIPE_WEEK_DELETED_KEY='huize-chaos-recipe-weeks-deleted-v1';
const list=document.querySelector('#list'),pendingBox=document.querySelector('#pending'),detail=document.querySelector('#detail'),search=document.querySelector('#search'),syncStatus=document.querySelector('#recipeSyncStatus');
const RECIPE_RECENT_START=new Date('2026-10-05T00:00:00+02:00').getTime();
let current=null,edited=null,cloudReady=false,applyingCloud=false,syncTimer=0,user=null,stopCloud=null,openedFromWeekMenu=false,returnEventId='',displayServings='';
let recipeModuleView='weekmenu',recipeHistoryReady=false;
const hc1473RecipeResume=new URLSearchParams(location.search).has('hcresume');
let hc1473RecipeState={};try{hc1473RecipeState=JSON.parse(sessionStorage.getItem('hc1473-meals-view')||'{}')||{}}catch(_){}
const launchParams=new URLSearchParams(location.search),stockIngredientQuery=String(launchParams.get('ingredient')||'').trim(),stockIngredientProductId=String(launchParams.get('stockProductId')||'').trim();
const FILTER_OPTIONS_KEY='hc-recipe-filter-options-v1',FILTER_OPTIONS_CHANGED_KEY='hc-recipe-filter-options-changed-v1';

const MEAL_KINDS=['Avondeten','Ontbijt zoet','Ontbijt hartig','Lunch','Snaaimomentjes'];
let mealFilter='Alles';
function mealKind(r){return MEAL_KINDS.includes(r?.mealKind)?r.mealKind:'Avondeten'}
function mealTitleKey(v){return String(v||'').trim().toLocaleLowerCase('nl').replace(/\s+/g,' ')}
const PERSONAL_TYPES={'Snaaimomentjes':['Hartig','Zoet','Gemengd','Anders'],'Ontbijt zoet':['Overnight oats','Kwarkpotje','Yoghurtpotje','Ontbijtcakeje','Pannenkoek','Smoothie','Anders'],'Ontbijt hartig':['Eigerecht','Hartig cakeje','Miniquiche','Hartig potje','Hartige havermout','Broodgerecht','Anders'],'Lunch':['Broodgerecht','Wrap / tortilla','Salade','Soep','Omelet','Bowl','Pastagerecht','Lunchbox','Anders']};
const PERSONAL_MAINS=['Havermout','Kwark','Yoghurt','Ei','Kaas','Kip','Varken','Rund','Vis','Vegetarisch','Groente','Fruit','Anders'];
function mealSelector(r){return `<label>Eetmoment<select id="mealKindEdit">${MEAL_KINDS.map(k=>`<option ${mealKind(r)===k?'selected':''}>${k}</option>`).join('')}</select></label>`}
function mealFields(r){return `<div class="review-fields">${[['protein','Eiwit per portie (g)'],['calories','Energie per portie (kcal)'],['cost','Kosten per portie (€)'],['prepMinutes','Bereidingstijd (min)'],['storageDays','Koelkast (dagen)']].map(([k,l])=>`<label>${l}<input type="number" min="0" step="any" data-meal-field="${k}" value="${esc(r[k]??'')}"></label>`).join('')}<label>Invriesbaar<select data-meal-field="freezable"><option value="">Onbekend</option><option ${r.freezable==='Ja'?'selected':''}>Ja</option><option ${r.freezable==='Nee'?'selected':''}>Nee</option></select></label></div>`}
function bindMealFields(manual=false){
 const k=detail.querySelector('#mealKindEdit');if(!k)return;
 const get=(a,b)=>detail.querySelector(manual?a:b),serv=get('#newRecipeServings','#servingsEdit'),cat=get('#newRecipeCategory','#categoryEdit'),typ=get('#newRecipeType','#typeEdit'),main=get('#newRecipeMainIngredient','#mainIngredientEdit'),home=get('#newRecipeHomeTime','#homeTimeEdit');
 const options=(el,values,value)=>{if(!el)return;el.replaceChildren(...values.map(v=>new Option(v||'Niet ingesteld',v)));el.value=values.includes(value)?value:values[0]};
 const update=(changed=false)=>{const personal=k.value!=='Avondeten';edited.mealKind=k.value;if(changed){serv.value=personal?'1':'4';edited.servings=serv.value;}
 options(cat,personal?['']:RECIPE_CATEGORIES,personal?'':(edited.category??cat.value));cat.closest('label').style.display=personal?'none':'';
 options(typ,personal?PERSONAL_TYPES[k.value]:RECIPE_TYPES,changed?'Anders':(edited.type??typ.value));
 options(main,personal?PERSONAL_MAINS:MAIN_INGREDIENT_OPTIONS,changed?'Anders':(edited.mainIngredient??main.value));
 if(home){home.closest('label').style.display=personal?'none':'';if(personal){home.value='';edited.homeTime=''}}
 edited.category=cat.value;edited.type=typ.value;edited.mainIngredient=main.value;
 };if(manual&&!serv.value){serv.value='4';edited.servings='4'}update();k.onchange=()=>update(true);
 detail.querySelectorAll('[data-meal-field]').forEach(x=>{x.oninput=()=>edited[x.dataset.mealField]=x.value;x.onchange=x.oninput});
}
function showPersonalMealPlanner(r,week=''){
 detail.querySelector('.recipe-week-picker')?.remove();const box=document.createElement('div');box.className='panel recipe-week-picker';const date=weekDateKeys(week||selectedMenuWeek)[0];const slot=({'Ontbijt zoet':'06:30','Ontbijt hartig':'10:00','Lunch':'12:30'})[mealKind(r)];
 box.innerHTML=`<h3>Persoonlijk eetmoment</h3><label>Datum <input type="date" id="personalDate" value="${esc(date)}"></label><label>Drinken <select id="personalDrink"><option value="">Geen / water / koffie / thee</option><option>Halfvolle melk</option><option>Karnemelk</option></select></label><button class="btn primary" id="personalSave">Inplannen (1 persoon)</button>`;detail.append(box);
 box.querySelector('#personalSave').onclick=()=>{const d=box.querySelector('#personalDate').value;if(!d)return;const w=isoWeekKey(new Date(d+'T12:00:00')),plans=recipeWeekPlans();if(plans.some(p=>p.mealDate===d&&p.mealSlot===slot)){alert('Dit eetmoment is al gepland. Verwijder het eerst uit het weekmenu.');return}const drink=box.querySelector('#personalDrink').value,items=scaledRecipe(r,1).ingredients||[];const ingredients=[...items,...(drink?[{ingredient:drink,qty:'250',unit:'ml'}]:[])].map((i,n)=>{const c=stockCoverage(i,i.stockProductId||'',/glutenvrij/i.test(i.ingredient)?'gf':'');return {id:String(n),qty:i.qty||'',unit:i.unit||'',ingredient:i.ingredient||'',memo:i.memo||'',done:false,ordered:false,shoppingSelected:!c.enough,stockEnough:!!c.enough,stockProductId:c.product?.id??'',stockLabel:c.label||'',shoppingQty:c.enough?'':[i.qty,i.unit].filter(Boolean).join(' '),store:c.product?.store||'',category:c.product?.category||''}});const plan={id:crypto.randomUUID(),recipeId:String(r.id),title:r.title,week:w,mealDate:d,mealSlot:slot,drink,servings:'1',gfPersons:1,ingredients};plans.push(plan);saveRecipeWeekPlans(plans,plan);box.remove();alert('Eetmoment ingepland.');};
}

const DEFAULT_FILTER_OPTIONS={categories:['Nederlands','Italiaans','Aziatisch','Thais','Indonesisch','Indiaas','Japans','Chinees','Koreaans','Grieks / Mediterraan','Mexicaans / Tex-Mex','Midden-Oosters','Amerikaans','Frans','Spaans','Overig'],types:['Pastagerecht','Rijstgerecht','Noedelgerecht','Aardappelgerecht','Bowl','Wrap / tortilla','Ovenschotel','Stoofgerecht','Curry','Soep','Salade','Pizza / plaatgerecht','Broodgerecht','Stamppot','Eenpansgerecht','Anders'],mains:['Kip','Rund','Varken','Vis','Schaal- en schelpdieren','Ei','Kaas','Peulvruchten','Tofu / tempeh','Groente','Vegetarisch','Anders'],times:['Kort','Middellang','Lang']};
function normalizedFilterOptions(x={}){return {categories:Array.isArray(x.categories)&&x.categories.length?x.categories:[...DEFAULT_FILTER_OPTIONS.categories],types:Array.isArray(x.types)&&x.types.length?x.types:[...DEFAULT_FILTER_OPTIONS.types],mains:Array.isArray(x.mains)&&x.mains.length?x.mains:[...DEFAULT_FILTER_OPTIONS.mains],times:Array.isArray(x.times)&&x.times.length?x.times:[...DEFAULT_FILTER_OPTIONS.times]}}
function filterOptionsDifferFromDefaults(x){const n=normalizedFilterOptions(x);return ['categories','types','mains','times'].some(k=>JSON.stringify(n[k])!==JSON.stringify(DEFAULT_FILTER_OPTIONS[k]))}
function loadFilterOptions(){try{const raw=localStorage.getItem(FILTER_OPTIONS_KEY),x=JSON.parse(raw||'null')||{};if(raw&&!localStorage.getItem(FILTER_OPTIONS_CHANGED_KEY)&&filterOptionsDifferFromDefaults(x))localStorage.setItem(FILTER_OPTIONS_CHANGED_KEY,String(Date.now()));return normalizedFilterOptions(x)}catch(_){return JSON.parse(JSON.stringify(DEFAULT_FILTER_OPTIONS))}}
function filterOptionsChangedAt(){return Number(localStorage.getItem(FILTER_OPTIONS_CHANGED_KEY)||0)||0}
function applyFilterOptions(next,changedAt=0){filterOptions=normalizedFilterOptions(next);localStorage.setItem(FILTER_OPTIONS_KEY,JSON.stringify(filterOptions));if(changedAt)localStorage.setItem(FILTER_OPTIONS_CHANGED_KEY,String(changedAt));RECIPE_CATEGORIES=filterOptions.categories;RECIPE_TYPES=filterOptions.types;MAIN_INGREDIENT_OPTIONS=filterOptions.mains;HOME_TIME_OPTIONS=filterOptions.times;invalidateRecipeCaches();renderSmartRecipePicker()}
let filterOptions=loadFilterOptions(),RECIPE_CATEGORIES=filterOptions.categories,RECIPE_TYPES=filterOptions.types,MAIN_INGREDIENT_OPTIONS=filterOptions.mains,HOME_TIME_OPTIONS=filterOptions.times;
function saveFilterOptions(){localStorage.setItem(FILTER_OPTIONS_CHANGED_KEY,String(Date.now()));applyFilterOptions(filterOptions,filterOptionsChangedAt());scheduleSync()}
let allRecipesCache=null,allRecipesByIdCache=null,recipeMetaArrayCache=null,recipeMetaMapCache=null,recipeClassCache=new Map(),stockFitCache=new Map(),stockIngredientMatchCache=new Map(),smartRecipeMode='all',smartRecipeLimit=24,smartRecipeTime='Alles',smartRecipeSort='recent',recipeListScrollY=0;
function invalidateRecipeCaches(){allRecipesCache=null;allRecipesByIdCache=null;recipeClassCache.clear();stockFitCache.clear()}
function invalidateRecipeMetaCache(){recipeMetaArrayCache=null;recipeMetaMapCache=null}
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const read=(k,f=[])=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return Array.isArray(v)?v:f}catch(_){return f}};const pending=()=>read(PENDING_KEY),custom=()=>read(CUSTOM_KEY).map(window.hc101Recipe),deletedRecipes=()=>read(DELETED_KEY);
function recipeMeta(){if(recipeMetaArrayCache)return recipeMetaArrayCache;recipeMetaArrayCache=read(META_KEY);return recipeMetaArrayCache}
function recipeMetaMap(){if(recipeMetaMapCache)return recipeMetaMapCache;recipeMetaMapCache=new Map(recipeMeta().map(x=>[String(x.id),x]));return recipeMetaMapCache}
function saveDeletedRecipes(ids){write(DELETED_KEY,[...new Set((ids||[]).map(String))]);invalidateRecipeCaches();scheduleSync()}
function metaFor(id){return recipeMetaMap().get(String(id))||{id:String(id),favorite:false,memo:''}}
function saveMetaFor(id,patch){const a=recipeMeta(),key=String(id),i=a.findIndex(x=>String(x.id)===key),next={...(i>=0?a[i]:{id:key,favorite:false,memo:''}),...patch,id:key};if(i>=0)a[i]=next;else a.push(next);write(META_KEY,a);scheduleSync();renderList();return next}
const write=(k,v)=>{localStorage.setItem(k,JSON.stringify(v));if(k===META_KEY)invalidateRecipeMetaCache()};const mergeById=(a,b)=>{const m=new Map();[...a,...b].forEach(x=>m.set(String(x.id),x));return [...m.values()]};
function recipeWeekDeleted(){try{return JSON.parse(localStorage.getItem(RECIPE_WEEK_DELETED_KEY)||'{}')||{}}catch(_){return {}}}
function saveRecipeWeekDeleted(v){localStorage.setItem(RECIPE_WEEK_DELETED_KEY,JSON.stringify(v||{}))}
function mergeWeekDeleted(remote={},local={}){const out={...remote};Object.entries(local||{}).forEach(([id,ts])=>out[id]=Math.max(Number(out[id]||0),Number(ts||0)));return out}
function mergeWeekPlans(remote=[],local=[],deleted=recipeWeekDeleted()){const merged=new Map();(remote||[]).forEach(plan=>merged.set(String(plan.id),plan));(local||[]).forEach(plan=>{const id=String(plan.id),current=merged.get(id);if(!current||Number(plan.changedAt||0)>Number(current.changedAt||0))merged.set(id,plan)});return [...merged.values()].filter(plan=>Number(deleted[String(plan.id)]||0)<Number(plan.changedAt||0))}
function allRecipes(){if(allRecipesCache)return allRecipesCache;const deleted=new Set(deletedRecipes().map(String)),edits=new Map();BASE.forEach(r=>{if(deleted.has(String(r.id)))return;try{const x=JSON.parse(localStorage.getItem('hc_recipe_'+r.id)||'null');if(x)edits.set(String(r.id),x)}catch(_){}});allRecipesCache=[...BASE.filter(r=>!deleted.has(String(r.id))).map(r=>edits.get(String(r.id))||r),...custom().filter(r=>!deleted.has(String(r.id)))];allRecipesCache=allRecipesCache.map(window.hc101Recipe);allRecipesByIdCache=new Map(allRecipesCache.map(r=>[String(r.id),r]));return allRecipesCache}
function setStatus(t){if(syncStatus){syncStatus.textContent=t;syncStatus.hidden=/^(Gesynchroniseerd|Recepten laden…)$/.test(t)}}
function scheduleSync(){if(!cloudReady||applyingCloud||!user)return;clearTimeout(syncTimer);setStatus('Synchroniseren…');syncTimer=setTimeout(syncCloud,250)}
async function syncCloud(){if(!user||!recipeRef||!fbSetDoc||!fbServerTimestamp)return;await fbSetDoc(recipeRef,{pending:pending(),custom:custom(),meta:recipeMeta(),deleted:deletedRecipes(),weekPlans:recipeWeekPlans(),deletedWeekPlans:recipeWeekDeleted(),filterOptions:filterOptions,filterOptionsChangedAt:filterOptionsChangedAt(),updatedAt:fbServerTimestamp(),updatedBy:user.uid},{merge:false});setStatus('Gesynchroniseerd')}
async function initCloud(){
  try{
    const [appMod,authMod,fireMod]=await Promise.all([
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js')
    ]);
    const firebaseApp=appMod.initializeApp(firebaseConfig);
    auth=authMod.getAuth(firebaseApp);db=fireMod.getFirestore(firebaseApp);
    recipeRef=fireMod.doc(db,'households','huize-chaos','insight','recipes');occasionRef=fireMod.doc(db,'households','huize-chaos','insight','occasions');
    fbOnAuthStateChanged=authMod.onAuthStateChanged;fbGetDoc=fireMod.getDoc;fbOnSnapshot=fireMod.onSnapshot;fbServerTimestamp=fireMod.serverTimestamp;fbSetDoc=fireMod.setDoc;fbDoc=fireMod.doc;fbCollection=fireMod.collection;fbRunTransaction=fireMod.runTransaction;
    fbOnAuthStateChanged(auth,async u=>{user=u;if(!u){setStatus('Alleen op dit apparaat');return}setStatus('Synchroniseren…');try{const snap=await fbGetDoc(recipeRef);if(snap.exists()){applyingCloud=true;const d=snap.data()||{};write(PENDING_KEY,mergeById(d.pending||[],pending()));write(CUSTOM_KEY,mergeById(d.custom||[],custom()));write(META_KEY,mergeById(d.meta||[],recipeMeta()));write(DELETED_KEY,[...new Set([...(d.deleted||[]),...deletedRecipes()].map(String))]);const weekDeleted=mergeWeekDeleted(d.deletedWeekPlans||{},recipeWeekDeleted());saveRecipeWeekDeleted(weekDeleted);write(RECIPE_WEEK_KEY,mergeWeekPlans(d.weekPlans||[],recipeWeekPlans(),weekDeleted));const remoteFilterChanged=Number(d.filterOptionsChangedAt||0),localFilterChanged=filterOptionsChangedAt();if(d.filterOptions&&remoteFilterChanged>=localFilterChanged)applyFilterOptions(d.filterOptions,remoteFilterChanged);applyingCloud=false;invalidateRecipeCaches();renderList();renderWeekMenu?.();}cloudReady=true;await syncCloud();stopCloud?.();stopCloud=fbOnSnapshot(recipeRef,snap=>{if(!snap.exists()||applyingCloud)return;const d=snap.data()||{},remoteFilterChanged=Number(d.filterOptionsChangedAt||0),localFilterChanged=filterOptionsChangedAt();applyingCloud=true;write(PENDING_KEY,d.pending||[]);write(CUSTOM_KEY,d.custom||[]);write(META_KEY,d.meta||[]);write(DELETED_KEY,(d.deleted||[]).map(String));const weekDeleted=mergeWeekDeleted(d.deletedWeekPlans||{},recipeWeekDeleted());saveRecipeWeekDeleted(weekDeleted);write(RECIPE_WEEK_KEY,mergeWeekPlans(d.weekPlans||[],recipeWeekPlans(),weekDeleted));if(d.filterOptions&&remoteFilterChanged>=localFilterChanged)applyFilterOptions(d.filterOptions,remoteFilterChanged);applyingCloud=false;invalidateRecipeCaches();renderList();renderWeekMenu?.();if(remoteFilterChanged<localFilterChanged)scheduleSync();else setStatus('Gesynchroniseerd')},()=>setStatus('Synchronisatie niet beschikbaar'));}catch(err){console.warn(err);setStatus('Alleen op dit apparaat')}});
  }catch(err){console.warn('Firebase kon niet worden geladen; lokaal gebruik blijft beschikbaar.',err);setStatus('Alleen op dit apparaat')}
}
function savePending(a){write(PENDING_KEY,a);renderList();scheduleSync()}function saveCustom(a){write(CUSTOM_KEY,a);invalidateRecipeCaches();renderList();scheduleSync()}
function sourceLabel(r){try{return r.sourceUrl?new URL(r.sourceUrl).hostname.replace(/^www\./,''):r.source||'Gedeeld'}catch(_){return r.source||'Gedeeld'}}
function recipeSearchText(r){return `${r.title||''} ${r.source||''} ${(r.ingredients||[]).map(i=>i.ingredient||'').join(' ')}`.toLowerCase()}
function renderList(){
  const q=search.value.trim().toLowerCase(),drafts=pending();
  pendingBox.innerHTML=drafts.length?`<section class="pending-recipes"><div class="pending-head"><h2>Te controleren</h2><span>${drafts.length}</span></div><p>Gedeelde recepten staan hier tot je ze hebt nagekeken.</p>${drafts.map(r=>`<button class="pending-recipe-card" data-pending="${esc(r.id)}"><span><strong>${esc(r.title||'Gedeeld recept')}</strong><small>${esc(sourceLabel(r))}</small></span><span>Controleren ›</span></button>`).join('')}</section>`:'';
  pendingBox.querySelectorAll('[data-pending]').forEach(b=>b.onclick=()=>openPending(b.dataset.pending));
  if(!q){list.innerHTML='';return}
  const a=allRecipes().filter(r=>(mealFilter==='Alles'||mealKind(r)===mealFilter)&&recipeSearchText(r).includes(q)).sort((a,b)=>Number(metaFor(b.id).favorite)-Number(metaFor(a.id).favorite)).slice(0,40);
  list.innerHTML=a.length?a.map(r=>`<button class="recipe-card compact ${r.photo?'has-photo':''}" data-id="${esc(r.id)}">${r.photo?`<img loading="lazy" decoding="async" class="recipe-card-photo" src="${esc(r.photo)}" alt="">`:''}<span class="recipe-card-copy"><strong>${metaFor(r.id).favorite?'★ ':''}${esc(r.title)}</strong><small>${esc(recipeCategory(r))}${r.servings?' · '+esc(r.servings)+' personen':''}</small></span><span class="go">›</span></button>`).join(''):`<div class="empty">Geen recepten gevonden.</div>`;
  list.querySelectorAll('.recipe-card').forEach(b=>b.onclick=()=>openRecipe(b.dataset.id))
}
function hideList(){if(recipeModuleView==='recipes')recipeListScrollY=window.scrollY||0;list.classList.add('hidden');pendingBox.classList.add('hidden');search.classList.add('hidden');recipeLibraryPanel?.classList.add('hidden');weekMenuPanel?.classList.add('hidden');detail.classList.remove('hidden');document.querySelector('.recipes')?.classList.add('recipe-detail-open');window.scrollTo({top:0,behavior:'instant'})}
function pushRecipeHistory(state){if(!recipeHistoryReady)return;history.pushState({...history.state,hcRecipeScreen:'detail',hcRecipeModule:recipeModuleView,...state},'',location.href)}
function backListDirect(refresh=false){detail.classList.add('hidden');document.querySelector('.recipes')?.classList.remove('recipe-detail-open');current=null;edited=null;displayServings='';const target=openedFromWeekMenu?'weekmenu':recipeModuleView;openedFromWeekMenu=false;showRecipeModule(target,true);if(refresh&&target==='recipes')renderList();if(target==='recipes')requestAnimationFrame(()=>window.scrollTo({top:recipeListScrollY,behavior:'instant'}))}
function backList(refresh=false){if(returnEventId){const id=returnEventId;returnEventId='';window.location.href=`../gelegenheden/?event=${encodeURIComponent(id)}`;return}if(history.state?.hcRecipeScreen==='detail'){history.back();return}backListDirect(refresh)}
function getRecipe(id){if(!allRecipesByIdCache)allRecipes();const r=allRecipesByIdCache.get(String(id));return r?hc100Bread(r):null}function isCustom(id){return custom().some(r=>String(r.id)===String(id))}
function openRecipe(id,{fromHistory=false}={}){const recipe=getRecipe(id);if(!recipe)return;if(!fromHistory)pushRecipeHistory({hcRecipeKind:'recipe',hcRecipeId:String(id),hcRecipeReturn:recipeModuleView});current=String(id);edited=JSON.parse(JSON.stringify(recipe));displayServings=String(edited?.servings||'');hideList();showView('ingredients')}
function openPending(id,{fromHistory=false}={}){const r=pending().find(x=>String(x.id)===String(id));if(!r)return;if(!fromHistory)pushRecipeHistory({hcRecipeKind:'pending',hcRecipeId:String(id),hcRecipeReturn:recipeModuleView});current='pending:'+id;edited=JSON.parse(JSON.stringify(r));hideList();showReview()}
function parseQtyNumber(value){let s=String(value??'').trim().replace(',','.');if(!s)return null;const u={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};if(u[s]!=null)return u[s];const mixed=s.match(/^(\d+)\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/);if(mixed)return Number(mixed[1])+u[mixed[2]];const m=s.match(/^(\d+)\s+(\d+)\/(\d+)$/);if(m)return Number(m[1])+Number(m[2])/Number(m[3]);const f=s.match(/^(\d+)\/(\d+)$/);if(f)return Number(f[1])/Number(f[2]);const n=Number(s);return Number.isFinite(n)?n:null}
function isPieceIngredient(unit='',ingredient=''){const u=String(unit||'').trim().toLowerCase(),food=String(ingredient||'').toLowerCase();if(/^(stuks?|stuk|blik(?:je)?|zak(?:je)?|teen|tenen)$/.test(u))return true;if(u)return false;return /(?:^|\b)(komkommer|ui|uien|tomaat|tomaten|avocado|avocado's|paprika|courgette|ei|eieren|citroen|limoen|naanbrood|stokbrood|wraps?|pita(?:broodjes?)?|tortilla's?|bosje|krop)(?:\b|$)/i.test(food)}
function hc89Spoon(n,u){if(n<=0)return '0';const tl=/^(tl|theelepels?)$/i.test(u),base=Math.floor(n),choices=tl?[0,.125,.25,.5,1]:[0,.5,1];let v=base+choices.reduce((a,b)=>Math.abs(b-(n-base))<=Math.abs(a-(n-base))?b:a);if(v===0)v=tl?.125:.5;const w=Math.floor(v),f={.125:'⅛',.25:'¼',.5:'½'}[v-w];return f?(w?w+' '+f:f):String(w)}
function hc89Qty(q,u){const n=parseQtyNumber(q);return n==null?q:/^(tl|theelepels?|el|eetlepels?)$/i.test(u)?hc89Spoon(n,u):formatScaledNumber(n,u)}
function hc89Directions(raw){const t=String(raw||'Nog geen bereidingswijze.').trim();const lines=t.split(/\n+/).map(x=>x.trim()).filter(Boolean);const marked=lines.some(x=>/^(?:\d+[.)]\s*)?stap\s*\d+\b/i.test(x));let steps=[];if(marked){let current='';for(const line of lines){const m=line.match(/^(?:\d+[.)]\s*)?stap\s*\d+\s*[.):]?\s*(.*)$/i);if(m){if(current)steps.push(current);current=m[1];}else{current=[current,line].filter(Boolean).join(' ');}}if(current)steps.push(current);}else{steps=lines.length>1?lines:t.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ü])/);}return steps.length?'<ol class="hc89-steps">'+steps.map(x=>'<li>'+esc(x.replace(/^\s*\d+[.)]\s*/,''))+'</li>').join('')+'</ol>':esc(t)}
function formatScaledNumber(n,unit='',ingredient=''){if(!Number.isFinite(n))return '';const u=String(unit||'').toLowerCase(),food=String(ingredient||'').toLowerCase();let v=n;if(/^(tl|theelepels?|el|eetlepels?)$/.test(u))return hc89Spoon(n,u);else if(['g','gr','gram','ml'].includes(u))v=Math.round(v);else if(isPieceIngredient(unit,ingredient))v=Math.round(v*100)/100;else if(!u&&/(limoen|citroen)/.test(food))v=Math.round(v*2)/2;else v=Math.round(v*100)/100;const whole=Math.floor(v),fr=Math.round((v-whole)*16)/16,fm={0.25:'¼',0.5:'½',0.75:'¾'};if(fm[fr]&&Math.abs(v-(whole+fr))<1e-8)return whole?`${whole} ${fm[fr]}`:fm[fr];return String(Number(v.toFixed(4))).replace('.',',')}
function scaledQty(qty,factor,unit,ingredient){const n=parseQtyNumber(qty);return n==null?String(qty||''):formatScaledNumber(n*factor,unit,ingredient)}
function scaledIngredient(x,factor){const n=parseQtyNumber(x.qty);if(n==null)return {...x};const exact=n*factor;if(isPieceIngredient(x.unit,x.ingredient)&&Math.abs(exact-Math.round(exact))>1e-8){return {...x,qty:String(Math.ceil(exact)),exactQty:formatScaledNumber(exact,x.unit,x.ingredient)}}return {...x,qty:formatScaledNumber(exact,x.unit,x.ingredient),exactQty:''}}
function scaledRecipe(r,servings=displayServings){r=hc100Bread(r);const base=Number(r?.servings)||0,target=Number(servings)||base;if(!base||!target||base===target)return JSON.parse(JSON.stringify(r));const factor=target/base;const copy=JSON.parse(JSON.stringify(r));copy.servings=String(target);copy.ingredients=(copy.ingredients||[]).map(x=>scaledIngredient(x,factor));return copy}
function linkedRecipeForIngredient(x){return x?.linkedRecipeId?getRecipe(x.linkedRecipeId):null}
function ingredientStockState(x){
  const coverage=stockCoverage(x,x.stockProductId||'',explicitGlutenFree(x.ingredient)?'gf':'');
  if(coverage.matched)return coverage.alternative?{symbol:'≈',text:'Alternatief mogelijk',kind:'alternative',title:coverage.label||'Alternatief in huis'}:{symbol:'✓',text:'In huis',kind:'in',title:coverage.label||'In huis'};
  const inHouse=stockProducts().filter(p=>p.stockRole!=='hidden'&&p.status==='In huis'&&isFoodProduct(p));
  const breadKey=sensitiveBreadKey(x.ingredient);
  if(breadKey&&inHouse.some(p=>sensitiveBreadKey(p.name)===breadKey))return {symbol:'≈',text:'Alternatief mogelijk',kind:'alternative',title:'Andere variant in huis'};
  if(isPastaIngredient(x.ingredient)&&pastaStockOptionsForIngredient(x.ingredient,false).length)return {symbol:'≈',text:'Alternatief mogelijk',kind:'alternative',title:'Andere variant in huis'};
  return {symbol:'✕',text:'Niet in huis',kind:'out',title:'Niet in huis'};
}
function hc59DisplayQty(qty,unit){const n=parseQtyNumber(qty);if(n==null)return qty;const u=String(unit||'').toLowerCase();if(/^(tl|theelepels?|el|eetlepels?)$/.test(u))return hc89Spoon(n,u);let step=['el','tl','eetlepel','eetlepels','theelepel','theelepels'].includes(u)?.25:/^(teen|tenen|teentje|teentjes)$/.test(u)?.5:/^(g|gr|gram|ml)$/.test(u)?1:.1;let v=Math.round(n/step)*step;if(n>0&&v===0)return String(Number(n.toPrecision(2))).replace('.',',');return String(Number(v.toFixed(2))).replace('.',',')}
function ingredients(r){const shown=scaledRecipe(r);const factor=(Number(shown.servings)||1)/(Number(r.servings)||Number(shown.servings)||1);return `<div class="panel hc140-ingredients">${(shown.ingredients||[]).length?`<div class="hc140-ing-head"><span>Ingrediënten</span><span title="Glutenvrij alternatief">GV</span><span title="Voorraad">Voorraad</span></div>`+shown.ingredients.map((x,i)=>{const original=parseQtyNumber(r.ingredients[i]?.qty);const display=x.exactQty||original==null?x.qty:String(original*factor);const linked=linkedRecipeForIngredient(x),exact=x.exactQty?`<small class="piece-exact">Berekend nodig: ${esc(x.exactQty)} ${esc(x.unit||'stuk')}</small>`:'',state=ingredientStockState(x);return `<div class="ing"><span class="qty">${esc([hc59DisplayQty(display,x.unit),x.unit].filter(Boolean).join(' '))}</span><span class="hc140-ing-name">${esc(x.ingredient)}${linked?` <button type="button" class="subrecipe-link" data-subrecipe="${esc(linked.id)}">Recept</button>`:''}${exact}</span><label class="hc135-gv" title="Glutenvrij alternatief"><input aria-label="Glutenvrij alternatief voor ${esc(x.ingredient)}" type="checkbox" data-hc135-gv="${i}" ${hc133Split(x)?'checked':''} ${explicitGlutenFree(x.ingredient)?'disabled':''}></label>${x.memo?`<span class="memo">${esc(x.memo)}</span>`:''}<button type="button" data-hc142-stock="${i}" class="ingredient-stock-state ${state.kind}" title="${esc(state.title)}" aria-label="${esc(x.ingredient)}: ${esc(state.text)}; voorraad wijzigen"><b>${state.symbol}</b><small>${state.text}</small></button></div>`}).join('')+`<div class="hc140-ing-legend"><span>✓ In huis</span><span>✕ Niet in huis</span><span>≈ Alternatief</span></div>`:'<div class="empty">Nog geen ingrediënten.</div>'}</div>`}
detail.addEventListener('click',async e=>{
  const button=e.target.closest('[data-hc142-stock]');if(!button||!edited)return;
  const ing=edited.ingredients?.[Number(button.dataset.hc142Stock)];if(!ing?.ingredient)return;
  const products=stockProducts();const state=ingredientStockState(ing);
  const coverage=stockCoverage(ing,ing.stockProductId||'',explicitGlutenFree(ing.ingredient)?'gf':'');
  const matches=products.filter(p=>!p.temporary&&!p.stockExcluded&&p.stockRole!=='hidden'&&ingredientMatchesProduct(ing.ingredient,p));
  let product=state.kind==='in'?coverage.product:matches.find(p=>String(p.id)===String(ing.stockProductId||''))||matches.find(p=>p.status==='In huis')||matches[0];
  if(!product){product={id:crypto.randomUUID(),name:ing.ingredient,category:'Overig',quantity:'',unit:'',status:'Niet in huis',shopping:false,done:false,stockRole:'meal',weeklyStock:false};products.push(product)}
  product.status=state.kind==='in'?'Niet in huis':'In huis';product.inventoryUpdatedAt=Date.now();
  hc1476SaveRecipeStock(products);const changed={...product};window.dispatchEvent(new Event('huize-chaos-products-changed'));
  const body=detail.querySelector('#recipeViewBody');if(body)body.innerHTML=ingredients(edited);bindSubrecipeLinks();
  if(user&&fbRunTransaction&&fbDoc){try{const ref=fbDoc(db,'households','huize-chaos','insight','products');await fbRunTransaction(db,async tx=>{const snap=await tx.get(ref),data=snap.data()||{},rows=Array.isArray(data.products)?data.products:[];if(data.deletedProducts?.[String(changed.id)])return;const idx=rows.findIndex(p=>String(p.id)===String(changed.id));if(idx>=0&&Number(rows[idx].inventoryUpdatedAt||0)>changed.inventoryUpdatedAt)return;const clean={...changed};for(const key of ['shopping','shoppingManual','shoppingAutoStock','done','shoppingUpdatedAt','cloudPending','cloudId','cloudSource','cloudAddedBy','cloudAddedByName'])delete clean[key];if(idx>=0)rows[idx]={...rows[idx],...clean};else rows.push(clean);tx.set(ref,{products:rows,updatedAt:fbServerTimestamp(),updatedBy:user.uid},{merge:true})});}catch(err){console.warn('Voorraad lokaal opgeslagen; cloudsynchronisatie mislukt',err);setStatus('Voorraad lokaal opgeslagen – sync niet beschikbaar')}}
});
detail.addEventListener('change',e=>{const cb=e.target.closest('[data-hc135-gv]');if(!cb||!edited)return;const before=getRecipe(edited.id);if(!before)return;const n=Number(cb.dataset.hc135Gv),after=JSON.parse(JSON.stringify(before));if(!after.ingredients[n])return;after.ingredients[n].hc133Gv=cb.checked;if(isCustom(after.id))saveCustom(custom().map(x=>String(x.id)===String(after.id)?after:x));else{localStorage.setItem('hc_recipe_'+after.id,JSON.stringify(after));invalidateRecipeCaches();scheduleSync()}hc115RefreshPlans(before,after);edited=JSON.parse(JSON.stringify(after));const picker=detail.querySelector('.recipe-week-picker'),week=picker?.querySelector('#recipePlanWeek')?.value,gf=picker?.querySelector('#gfPersons')?.value;showView('ingredients');if(picker)showWeekPlanner(edited,week,gf);});
function bindSubrecipeLinks(){detail.querySelectorAll('[data-subrecipe]').forEach(btn=>btn.onclick=()=>{const target=getRecipe(btn.dataset.subrecipe);if(!target)return;const parent=current;current=String(target.id);edited=JSON.parse(JSON.stringify(target));displayServings=String(target.servings||'');showView('ingredients');const back=detail.querySelector('#backList');if(back){back.textContent='← Terug naar hoofdrecept';back.onclick=()=>{const r=getRecipe(parent);if(!r)return;current=String(r.id);edited=JSON.parse(JSON.stringify(r));displayServings=String(r.servings||'');showView('ingredients')}}})}

function showView(view){
  if(view==='edit')edited.ingredients=edited.ingredients||[];const r=edited;if(!displayServings)displayServings=String(r.servings||'');
  const sourceBits=[];
  if(r.source)sourceBits.push(`Bron: ${esc(r.source)}`);
  if(r.sourceUrl)sourceBits.push(`<a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener">Bron openen</a>`);
  const sourceLine=sourceBits.length?`<div class="recipe-source">${sourceBits.join(' · ')}</div>`:'';
  const servingsBox=view==='edit'?'':`<div class="recipe-serving-control"><label>${mealKind(r)==='Avondeten'?'Aantal personen':'Aantal te bereiden porties'} <input id="displayServings" type="number" min="1" inputmode="numeric" enterkeyhint="go" value="${esc(displayServings||r.servings||'')}"></label></div>`;
  const meta=metaFor(r.id);detail.innerHTML=`${r.photo?`<div class="recipe-detail-photo-wrap"><img class="recipe-detail-photo" src="${esc(r.photo)}" alt="${esc(r.title)}"></div>`:''}<div class="detail-head"><div><h2>${esc(r.title)}</h2><small>${[r.servings?`Basis: ${esc(r.servings)} ${mealKind(r)==='Avondeten'?'personen':'porties'}`:'',mealKind(r)==='Avondeten'?`Categorie: ${esc(recipeCategory(r))}`:'',`Soort: ${esc(recipeType(r))}`,`Hoofdingrediënt: ${esc(recipeMainIngredient(r))}`,recipeHomeTime(r)?`Tijd thuis: ${esc(recipeHomeTime(r))}`:''].filter(Boolean).join(' · ')}</small>${sourceLine}<small>${esc(mealKind(r))}${r.protein?` · ${esc(r.protein)} g eiwit`:""}${r.calories?` · ${esc(r.calories)} kcal`:""}${r.cost?` · € ${esc(r.cost)}`:""}${r.storageDays?` · ${esc(r.storageDays)} dagen koelkast`:""}${r.freezable?` · Invriesbaar: ${esc(r.freezable)}`:""}</small></div><div class="actions"><button class="btn favorite-recipe ${meta.favorite?'active':''}" id="favoriteRecipe" type="button">${meta.favorite?'★ Favoriet':'☆ Favoriet'}</button><button class="btn" id="backList">${returnEventId?'Terug naar gelegenheid':'Terug'}</button></div></div>${servingsBox}<div class="recipe-memo-panel"><label>Memo <textarea id="recipeMemo" placeholder="Eigen aanpassingen of opmerkingen…">${esc(meta.memo||'')}</textarea></label></div><div class="tabs"><button class="tab ${view==='ingredients'?'active':''}" data-v="ingredients">Ingrediënten</button><button class="tab ${view==='directions'?'active':''}" data-v="directions">Bereiding</button><button class="tab ${view==='edit'?'active':''}" data-v="edit">Wijzigen</button></div><div id="recipeViewBody">${view==='ingredients'?ingredients(r):view==='directions'?`<div class="panel directions">${hc89Directions(r.directions)}</div>`:editForm(r,false)}</div>`;
  detail.querySelector('#backList').onclick=backList;
  detail.querySelector('#favoriteRecipe')?.addEventListener('click',()=>{const m=saveMetaFor(r.id,{favorite:!metaFor(r.id).favorite});const b=detail.querySelector('#favoriteRecipe');if(b){b.textContent=m.favorite?'★ Favoriet':'☆ Favoriet';b.classList.toggle('active',m.favorite)}});
  detail.querySelector('#recipeMemo')?.addEventListener('change',e=>saveMetaFor(r.id,{memo:e.target.value}));
  detail.querySelectorAll('.tab').forEach(b=>b.onclick=()=>showView(b.dataset.v));
  const servingInput=detail.querySelector('#displayServings');
  if(servingInput){
    const applyServings=(refreshPlanner=false)=>{displayServings=String(Math.max(1,Number(servingInput.value)||1));if(view==='ingredients'){const body=detail.querySelector('#recipeViewBody');if(body)body.innerHTML=ingredients(r);ensureRecipeActions?.();if(refreshPlanner&&detail.querySelector('.recipe-week-picker')){const picker=detail.querySelector('.recipe-week-picker'),wk=picker.querySelector('#recipePlanWeek')?.value||'',gf=picker.querySelector('#gfPersons')?.value;showWeekPlanner(r,wk,gf)}}};
    servingInput.addEventListener('input',()=>applyServings(false));servingInput.addEventListener('change',()=>applyServings(true));servingInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyServings(true);servingInput.blur()}});
  }
  bindSubrecipeLinks();
  if(view==='edit')bindEdit(false)
}
function ingredientRows(r){const options=stockProducts().slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'nl',{sensitivity:'base'}));return (r.ingredients||[]).map((x,i)=>{const linked=linkedRecipeForIngredient(x),matches=options.filter(p=>p.stockRole!=='hidden'&&!p.temporary&&!p.stockExcluded&&ingredientMatchesProduct(x.ingredient,p)),selected=x.stockProductId||(x.hc61NoAuto?'':matches.length===1?matches[0].id:'');return `<details class="hc60-ing" data-hc60-linked="${selected||linked?1:0}"><summary><span class="hc60-ing-name">${esc([x.qty,x.unit,x.ingredient].filter(Boolean).join(' '))||'Nieuw ingrediënt'}</span><label class="hc133-gv" title="Glutenvrij alternatief">GV <input type="checkbox" data-hc133-gv="${i}" ${hc133Split(x)?'checked':''} ${explicitGlutenFree(x.ingredient)?'disabled':''}></label><small class="hc60-link-state">${selected||linked?'Gekoppeld: '+esc(linked?.title||options.find(p=>String(p.id)===String(selected))?.name||'Voorraadproduct'):'Niet gekoppeld'}</small></summary><div class="edit-row ingredient-edit-row" data-row="${i}"><input data-f="qty" data-i="${i}" value="${esc(x.qty)}" placeholder="Aantal"><input data-f="unit" data-i="${i}" value="${esc(x.unit)}" placeholder="Eenheid"><input data-f="ingredient" data-i="${i}" value="${esc(x.ingredient)}" placeholder="Ingrediënt"><button type="button" class="remove-ing" data-remove="${i}" aria-label="Ingrediënt verwijderen">×</button><label class="ingredient-stock-link">Voorraadproduct zoeken<input type="search" data-hc60-search="${i}" placeholder="Zoek voorraadproduct…"><select data-stock-product="${i}"><option value="">Niet gekoppeld</option>${options.map(p=>`<option value="${esc(p.id)}" ${String(p.id)===String(selected)?'selected':''}>${esc(p.name)}</option>`).join('')}</select><div class="hc62-stock-results" data-hc62-results></div></label><div class="subrecipe-editor"><button type="button" class="btn link-subrecipe" data-link-subrecipe="${i}">${linked?'Gekoppeld: '+esc(linked.title):'Koppel recept'}</button>${linked?`<button type="button" class="btn unlink-subrecipe" data-unlink-subrecipe="${i}">Ontkoppelen</button>`:''}</div></div></details>`}).join('')}
function chooseSubrecipe(index){const q=prompt('Zoek een recept om aan dit ingrediënt te koppelen:');if(!q)return;const matches=allRecipes().filter(r=>String(r.id)!==String(edited.id)&&(r.title||'').toLowerCase().includes(q.trim().toLowerCase())).slice(0,12);if(!matches.length){alert('Geen passend recept gevonden.');return}let chosen=matches[0];if(matches.length>1){const answer=prompt('Kies een nummer:\n'+matches.map((r,i)=>`${i+1}. ${r.title}`).join('\n'),'1');const n=Number(answer);if(!Number.isInteger(n)||n<1||n>matches.length)return;chosen=matches[n-1]}edited.ingredients[index].linkedRecipeId=String(chosen.id);showReviewOrEdit()}


function resizeRecipePhoto(file){
  return new Promise((resolve,reject)=>{
    if(!file||!file.type?.startsWith('image/')){reject(new Error('Kies een afbeelding.'));return}
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error('Foto kon niet worden gelezen.'));
    reader.onload=()=>{
      const img=new Image();
      img.onerror=()=>reject(new Error('Foto kon niet worden geopend.'));
      img.onload=()=>{
        const maxW=720,maxH=540,scale=Math.min(1,maxW/img.width,maxH/img.height),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));
        const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
        const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,w,h);
        resolve(canvas.toDataURL('image/jpeg',0.72));
      };
      img.src=reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function photoEditor(r){
  return `<div class="recipe-photo-editor"><span>Foto</span>${r.photo?`<img class="recipe-photo-preview" src="${esc(r.photo)}" alt="Receptfoto">`:''}<div class="recipe-photo-actions"><button class="btn recipe-photo-pick" id="chooseRecipePhoto" type="button">${r.photo?'Foto vervangen':'Foto toevoegen'}</button><input id="recipePhotoInput" class="recipe-photo-input" type="file" accept="image/jpeg,image/png,image/webp,image/*">${r.photo?'<button class="btn" id="removeRecipePhoto" type="button">Foto verwijderen</button>':''}</div><small class="field-help">Kies een foto uit je galerij. De foto wordt automatisch verkleind zodat Huize Chaos snel blijft.</small></div>`;
}
function bindRecipePhotoControls(afterChange){
  const input=detail.querySelector('#recipePhotoInput'),choose=detail.querySelector('#chooseRecipePhoto');
  if(choose&&input)choose.onclick=()=>input.click();
  if(input)input.onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{edited.photo=await resizeRecipePhoto(file);afterChange?.()}catch(err){alert(err.message||'Foto kon niet worden toegevoegd.')}};
  detail.querySelector('#removeRecipePhoto')?.addEventListener('click',()=>{edited.photo='';afterChange?.()});
}

function editForm(r,review){return `${photoEditor(r)}<div class="review-fields"><label>Titel<input id="titleEdit" value="${esc(r.title||'')}"></label>${mealSelector(r)}<label>Personen<input id="servingsEdit" type="number" min="1" inputmode="numeric" value="${esc(r.servings||'')}"></label><label>Categorie <small class="field-help">Keuken / smaakrichting</small><select id="categoryEdit">${RECIPE_CATEGORIES.map(c=>`<option value="${esc(c)}" ${recipeCategory(r)===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>Soort <small class="field-help">Vorm van het gerecht</small><select id="typeEdit">${RECIPE_TYPES.map(c=>`<option value="${esc(c)}" ${recipeType(r)===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>Hoofdingrediënt<select id="mainIngredientEdit">${MAIN_INGREDIENT_OPTIONS.map(c=>`<option value="${esc(c)}" ${recipeMainIngredient(r)===c?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>Tijd thuis<select id="homeTimeEdit"><option value="">Niet ingesteld</option>${HOME_TIME_OPTIONS.map(c=>`<option value="${esc(c)}" ${recipeHomeTime(r)===c?'selected':''}>${esc(c)}</option>`).join('')}</select><small class="field-help">Kort = binnen ±30 min · Middellang = ±30–60 min · Lang = langer</small></label><label class="source-field">Bron<input id="sourceEdit" value="${esc(r.source||'')}" placeholder="Bijv. Picnic, Allerhande, eigen recept"></label><label class="source-field">Bron / URL<input id="sourceUrlEdit" type="url" value="${esc(r.sourceUrl||'')}" placeholder="https://…"></label></div>${mealFields(r)}<div class="edit-section open"><button type="button">Ingrediënten <span>▾</span></button><div class="edit-body"><label class="hc60-filter"><input type="checkbox" id="hc60Unlinked"> Alleen niet gekoppeld</label><div id="ingredientEditor">${ingredientRows(r)}</div><button type="button" class="btn add-ing" id="addIngredient">+ Ingrediënt</button></div></div><div class="edit-section open"><button type="button">Bereiding <span>▾</span></button><div class="edit-body"><textarea id="directionsEdit">${esc(r.directions||'')}</textarea></div></div><div class="actions review-actions">${review?'<button class="btn primary" id="approve">Goedkeuren</button><button class="btn" id="keepPending">Bewaren voor later</button><button class="btn danger" id="deletePending">Verwijderen</button>':'<button class="btn primary" id="save">Opslaan</button><button class="btn" id="cancel">Annuleren</button><button class="btn danger" id="deleteRecipe">Verwijder recept</button>'}</div>`}
function bindCommonEdit(){bindMealFields();hc60BindIngredients();detail.querySelector('#titleEdit').oninput=e=>edited.title=e.target.value;detail.querySelector('#servingsEdit').oninput=e=>edited.servings=e.target.value;detail.querySelector('#categoryEdit')?.addEventListener('change',e=>edited.category=e.target.value);detail.querySelector('#typeEdit')?.addEventListener('change',e=>edited.type=e.target.value);detail.querySelector('#mainIngredientEdit')?.addEventListener('change',e=>edited.mainIngredient=e.target.value);detail.querySelector('#homeTimeEdit')?.addEventListener('change',e=>edited.homeTime=e.target.value);detail.querySelector('#sourceEdit')?.addEventListener('input',e=>edited.source=e.target.value);detail.querySelector('#sourceUrlEdit')?.addEventListener('input',e=>edited.sourceUrl=e.target.value);bindRecipePhotoControls(showReviewOrEdit);const directionsField=detail.querySelector('#directionsEdit');const resizeDirections=()=>{if(!directionsField.offsetWidth)return;directionsField.style.height='auto';directionsField.style.height=(directionsField.scrollHeight+2)+'px'};directionsField.oninput=e=>{edited.directions=e.target.value;resizeDirections()};requestAnimationFrame(resizeDirections);detail.querySelectorAll('.edit-section>button').forEach(b=>b.onclick=()=>{b.parentElement.classList.toggle('open');resizeDirections()});detail.querySelectorAll('input[data-f]').forEach(el=>el.oninput=()=>{const i=edited.ingredients[+el.dataset.i];if(el.dataset.f==='ingredient'&&i.ingredient!==el.value){delete i.stockProductId;delete i.linkedRecipeId;i.hc61NoAuto=false}i[el.dataset.f]=el.value});detail.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{edited.ingredients.splice(+b.dataset.remove,1);showReviewOrEdit()});detail.querySelectorAll('[data-link-subrecipe]').forEach(b=>b.onclick=()=>chooseSubrecipe(+b.dataset.linkSubrecipe));detail.querySelectorAll('[data-unlink-subrecipe]').forEach(b=>b.onclick=()=>{delete edited.ingredients[+b.dataset.unlinkSubrecipe].linkedRecipeId;showReviewOrEdit()});detail.querySelectorAll('[data-stock-product]').forEach(sel=>sel.onchange=()=>{const i=+sel.dataset.stockProduct,ing=edited.ingredients[i];if(!ing)return;ing.stockProductId=sel.value||'';ing.hc61NoAuto=!sel.value;if(sel.value){const all=stockProducts(),prod=all.find(p=>String(p.id)===String(sel.value)),alias=String(ing.ingredient||'').trim();if(prod&&alias){prod.aliases=Array.isArray(prod.aliases)?prod.aliases:[];if(!prod.aliases.some(a=>normFood(a)===normFood(alias))&&normFood(prod.name)!==normFood(alias))prod.aliases.push(alias);localStorage.setItem(STOCK_KEY,JSON.stringify(all));window.dispatchEvent(new Event('huize-chaos-products-changed'))}}});detail.querySelector('#addIngredient').onclick=()=>{edited.ingredients.push({qty:'',unit:'',ingredient:'',memo:'',linkedRecipeId:'',stockProductId:''});showReviewOrEdit();const row=detail.querySelectorAll('.hc60-ing');const last=row[row.length-1];if(last){last.open=true;last.querySelector('[data-f=ingredient]')?.focus()}}}
function showReviewOrEdit(){if(detail.querySelector('#saveDocumentRecipe'))showImportedDocumentRecipeReview(edited.source||'PDF');else if(detail.querySelector('#savePhotoRecipe'))showImportedPhotoRecipeReview();else if(String(current).startsWith('pending:'))showReview();else showView('edit')}
function confirmRecipeDeletion(title,plannedCount){
  return new Promise(resolve=>{
    const overlay=document.createElement('div');
    overlay.className='hc-confirm-overlay';
    overlay.innerHTML=`<div class="hc-confirm-card" role="dialog" aria-modal="true" aria-labelledby="hcDeleteRecipeTitle" aria-describedby="hcDeleteRecipeText"><h3 id="hcDeleteRecipeTitle">Recept verwijderen?</h3><p id="hcDeleteRecipeText"></p><div class="hc-confirm-actions"><button type="button" class="btn hc-confirm-cancel">Annuleren</button><button type="button" class="btn primary hc-confirm-remove">Verwijderen</button></div></div>`;
    const usage=plannedCount===1?'Dit recept staat nog in 1 weekmenu. Het wordt daar ook verwijderd.':plannedCount>1?`Dit recept staat nog in ${plannedCount} weekmenu's. Het wordt daar ook verwijderd.`:'';
    overlay.querySelector('#hcDeleteRecipeText').textContent=`${title} definitief uit Recepten verwijderen?${usage?' '+usage:''}`;
    document.body.appendChild(overlay);
    const cancel=overlay.querySelector('.hc-confirm-cancel'),remove=overlay.querySelector('.hc-confirm-remove');
    let done=false;
    const finish=value=>{if(done)return;done=true;document.removeEventListener('keydown',onKey);overlay.remove();resolve(value)};
    const onKey=e=>{if(e.key==='Escape')finish(false)};
    document.addEventListener('keydown',onKey);
    cancel.addEventListener('click',()=>finish(false));
    remove.addEventListener('click',()=>finish(true));
    overlay.addEventListener('click',e=>{if(e.target===overlay)finish(false)});
    requestAnimationFrame(()=>cancel.focus());
  });
}
async function deleteCurrentRecipe(){
  const id=String(current||edited?.id||''),title=edited?.title||'Dit recept';
  if(!id||id.startsWith('pending:'))return;
  const plans=recipeWeekPlans(),usedPlans=plans.filter(p=>String(p.recipeId)===id);
  if(!await confirmRecipeDeletion(title,usedPlans.length))return;
  if(usedPlans.length){
    const deleted=recipeWeekDeleted(),stamp=Date.now();
    usedPlans.forEach(p=>{deleted[String(p.id)]=stamp});
    saveRecipeWeekDeleted(deleted);
    saveRecipeWeekPlans(plans.filter(p=>String(p.recipeId)!==id));
  }
  if(isCustom(id)){
    write(CUSTOM_KEY,custom().filter(r=>String(r.id)!==id));
    saveDeletedRecipes([...deletedRecipes(),id]);
  }else{
    saveDeletedRecipes([...deletedRecipes(),id]);
    localStorage.removeItem('hc_recipe_'+id);
  }
  write(META_KEY,recipeMeta().filter(m=>String(m.id)!==id));
  stockRankCache=stockRankCache.filter(x=>String(x.r?.id)!==id);
  stockResultsReady=Boolean(stockFilterIds.length);
  invalidateRecipeCaches();
  scheduleSync();
  renderWeekMenu?.();
  backList(true);
}
function readClassificationEdits(){
  const category=detail.querySelector('#categoryEdit'),type=detail.querySelector('#typeEdit'),main=detail.querySelector('#mainIngredientEdit'),home=detail.querySelector('#homeTimeEdit');
  if(category)edited.category=category.value;if(type)edited.type=type.value;if(main)edited.mainIngredient=main.value;if(home)edited.homeTime=home.value;
}
function bindEdit(){bindCommonEdit();detail.querySelector('#save').onclick=()=>{readClassificationEdits();edited.ingredients=(edited.ingredients||[]).filter(i=>String(i.ingredient||'').trim());const before=getRecipe(current);if(isCustom(current)){const a=custom(),i=a.findIndex(x=>String(x.id)===String(current));a[i]={...edited,imported:true};saveCustom(a)}else{localStorage.setItem('hc_recipe_'+edited.id,JSON.stringify(edited))}invalidateRecipeCaches();hc115RefreshPlans(before,edited);stockResultsReady=false;showView('ingredients')};detail.querySelector('#cancel').onclick=()=>{edited=JSON.parse(JSON.stringify(getRecipe(current)));showView('ingredients')};detail.querySelector('#deleteRecipe')?.addEventListener('click',deleteCurrentRecipe)}
function showReview(){edited.ingredients=edited.ingredients||[];detail.innerHTML=`<div class="detail-head"><div><div class="review-label">Te controleren</div><h2>${esc(edited.title||'Gedeeld recept')}</h2><small>${esc(sourceLabel(edited))}</small></div><div class="actions"><button class="btn" id="backList">${returnEventId?'Terug naar gelegenheid':'Terug'}</button></div></div><div class="review-note">Controleer het recept. Je kunt dit nu doen of later op een ander apparaat.</div>${editForm(edited,true)}`;detail.querySelector('#backList').onclick=()=>{savePendingEdit();backList()};bindCommonEdit();detail.querySelector('#keepPending').onclick=()=>{savePendingEdit();backList()};detail.querySelector('#approve').onclick=approvePending;detail.querySelector('#deletePending').onclick=()=>{const id=String(current).replace('pending:','');savePending(pending().filter(x=>String(x.id)!==id));backList()}}
function savePendingEdit(){const id=String(current).replace('pending:','');const a=pending(),i=a.findIndex(x=>String(x.id)===id);if(i>=0){a[i]={...edited,id};savePending(a)}}
function approvePending(){readClassificationEdits();if(mealKind(edited)!=='Avondeten'&&(edited.ingredients||[]).some(window.hc101Generic)&&!confirm('Gebruik concrete groenten. Toch opslaan?'))return;if(allRecipes().some(r=>mealTitleKey(r.title)===mealTitleKey(edited.title)&&mealKind(r)===mealKind(edited))&&!confirm("Een recept met deze naam en dit eetmoment bestaat al. Toch toevoegen?"))return;edited.directions=stripIngredientAmountsFromDirections(edited.directions,edited.ingredients);if(!edited.title.trim()){alert('Vul eerst een titel in.');return}const id=String(current).replace('pending:',''),clean={...edited,id:'import-'+id,title:edited.title.trim(),ingredients:(edited.ingredients||[]).filter(x=>x.ingredient.trim()),status:'approved',imported:true};clean.addedAt=clean.addedAt||Date.now();saveCustom([...custom(),clean]);savePending(pending().filter(x=>String(x.id)!==id));current=clean.id;edited=JSON.parse(JSON.stringify(clean));showView('ingredients')}
function parseIngredient(line){let s=String(line||'').replace(/^[-•*]\s*/,'').trim();const m=s.match(/^(\d+(?:[.,]\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞])?(?:\s*(g|gr|kg|ml|cl|dl|l|el|tl|eetlepel(?:s)?|theelepel(?:s)?|stuks?|stuk|stengels?|gram|krop|kroppen|bos|bossen|bol|bollen|blik(?:je)?|zak(?:je)?|teen|tenen|teentje|teentjes|snuf(?:je)?)(?=\s|$))?\s*(.*)$/i);return hc58Ingredient({qty:(m?.[1]||'').replace(',','.'),unit:(m?.[2]||'').replace(/eetlepels?/i,'el').replace(/theelepels?/i,'tl'),ingredient:(m ? m[3] : s).trim(),memo:''})}
function hc58Ingredient(item){let unit=String(item.unit||'').toLowerCase(),ingredient=hc58Clean(String(item.ingredient||'')); if(/^(?:stuks?|stuk\(s\))$/.test(unit)||!unit){const m=ingredient.match(/^(.*?)\s+(krop|kroppen|bos|bossen|bol|bollen)$/i);if(m&&item.qty){ingredient=m[1];unit=m[2].toLowerCase()}else if(/^stuks?$|^stuk\(s\)$/.test(unit))unit=''}if(item.qty==='1'&&/^elstar appels$/i.test(ingredient))ingredient=ingredient.replace(/appels$/i,'appel');return {...item,unit,ingredient}}
function hc58Split(line){
  const text=hc58Clean(line).trim();
  const amount=String.raw`(?:\d+(?:[.,]\d+)?|[¼½¾⅓⅔])\s*(?:g|gram|kg|ml|el|tl|stuks?|stengels?|teentjes?|tenen?|krop|bos|bol|zakjes?)\b`;
  const seasoning=String.raw`(?:(?:zwarte|witte|gemalen)\s+)*peper\b|zout\b`;
  return text.split(new RegExp(String.raw`(?:,\s*(?:en\s+)?|\s+en\s+|\s*&\s*|\s*/\s*)(?=(?:${amount}|${seasoning}))`,'i')).map(x=>x.trim()).filter(Boolean);
}
function hc114IngredientLines(lines){
  const out=[];
  for(const raw of lines){
    const line=hc58Clean(raw).trim();if(!line)continue;
    const prev=out[out.length-1];
    if(prev && !looksLikeAmountLine(line) && !/^\d|^[¼½¾⅓⅔]/.test(line) && (looksLikeAmountLine(prev)||/\b(?:g|gram|kg|ml|el|tl|stengels?|teentjes?)$/i.test(prev))){out[out.length-1]=prev+' '+line;}
    else out.push(line);
  }
  return out.flatMap(hc58Split);
}

function hc58Clean(text){return String(text||'').replace(/ﬁ/g,'fi').replace(/ﬂ/g,'fl').replace(/\bfi\s+jn\b/gi,'fijn').replace(/\b(?:(kipdij|kip|vis)\s*)?fi\s*lets?\b/gi,(m)=>m.replace(/\s+/g,'')).replace(/\bkno\s+fl\s*ook\b/gi,'knoflook').replace(/\s+([,.;:!?])/g,'$1')}

function parseSharedText(payload){const raw=[payload.title,payload.text].filter(Boolean).join('\n').replace(/\r/g,'').trim(),url=payload.url||raw.match(/https?:\/\/\S+/)?.[0]||'';const lines=raw.split('\n').map(x=>x.trim()).filter(Boolean).filter(x=>!/^https?:\/\//.test(x));let title=(payload.title||lines[0]||'Gedeeld recept').replace(/https?:\/\/\S+/g,'').trim();let ingStart=lines.findIndex(x=>/^ingred/i.test(x)),dirStart=lines.findIndex(x=>/^(zo maak je het!?|aan de slag|bereiding|bereidingswijze|werkwijze|instructies?)/i.test(x));let ingLines=[],directions='';if(ingStart>=0){const end=dirStart>ingStart?dirStart:lines.length;ingLines=lines.slice(ingStart+1,end)}if(dirStart>=0)directions=lines.slice(dirStart+1).join('\n');else if(lines.length>1&&ingStart<0)directions=lines.slice(1).join('\n');return{id:crypto.randomUUID(),title,servings:'',ingredients:hc114IngredientLines(ingLines).map(parseIngredient).filter(x=>x.ingredient),directions,sourceUrl:url,source:sourceFromUrl(url),status:'pending',sharedAt:new Date().toISOString()}}
function sourceFromUrl(url){try{const h=new URL(url).hostname.toLowerCase();if(h.includes('picnic'))return 'Picnic';if(h.includes('ah.nl'))return 'Allerhande';return h.replace(/^www\./,'')}catch(_){return 'Gedeeld'}}
function findRecipeJson(value){if(!value)return null;if(Array.isArray(value)){for(const x of value){const f=findRecipeJson(x);if(f)return f}}else if(typeof value==='object'){const t=value['@type'];if(t==='Recipe'||(Array.isArray(t)&&t.includes('Recipe')))return value;if(value['@graph'])return findRecipeJson(value['@graph'])}return null}
function instructionText(v){if(Array.isArray(v))return v.map(x=>typeof x==='string'?x:(x?.text||x?.name||instructionText(x?.itemListElement))).filter(Boolean).join('\n');if(typeof v==='string')return v;return v?.text||''}
function parseYield(y){const s=Array.isArray(y)?y[0]:y;return String(s||'').match(/\d+/)?.[0]||''}
function recipeImageUrl(image){if(Array.isArray(image))image=image[0];if(typeof image==='string')return image;if(image&&typeof image==='object')return image.url||image.contentUrl||'';return ''}
async function fetchRecipeHtml(url){
  const attempts=[
    ()=>fetch(url,{credentials:'omit'}),
    ()=>fetch('https://api.allorigins.win/raw?url='+encodeURIComponent(url)),
    ()=>fetch('https://corsproxy.io/?url='+encodeURIComponent(url)),
    // Publieke leesweergaven als receptsites directe browsertoegang blokkeren (CORS).
    ()=>fetch('https://r.jina.ai/'+url,{headers:{'Accept':'text/plain'},credentials:'omit'}),
    ()=>fetch('https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(url),{credentials:'omit'})
  ];
  let lastErr=null;
  for(const attempt of attempts){
    try{const res=await attempt();if(res.ok){const html=await res.text();if(html&&html.length>200)return html}lastErr=new Error('HTTP '+res.status)}catch(err){lastErr=err}
  }
  throw lastErr||new Error('Receptpagina kon niet worden opgehaald');
}
function cleanAhText(s){return String(s||'').replace(/&nbsp;/gi,' ').replace(/\s+/g,' ').trim()}
function recipeFromAhReadableText(text,url,draft={}){
  const raw=String(text||'').replace(/\r/g,'');
  if(!/Ingrediënten/i.test(raw)||!/Aan de slag/i.test(raw))return null;
  const lines=raw.split('\n').map(x=>cleanAhText(x.replace(/^\s*[-*]+\s*/,''))).filter(Boolean);
  let title=draft.title||'';
  const titleIdx=lines.findIndex(x=>/^#{1,2}\s+/.test(x));
  if(titleIdx>=0)title=lines[titleIdx].replace(/^#{1,2}\s+/,'').trim();
  if(!title||title==='Geïmporteerd recept'){
    const candidate=lines.find(x=>x&&!/^Title:|^URL Source:|^Markdown Content:/i.test(x)&&!/^(Ingrediënten|Aan de slag)$/i.test(x));
    if(candidate)title=candidate.replace(/^#+\s*/,'').trim();
  }
  const servings=(raw.match(/Aantal personen\s*:?\s*(\d+)/i)||raw.match(/\(Op basis van\s+(\d+)\s+personen\)/i)||raw.match(/\b(\d+)\s+personen\b/i)||[])[1]||draft.servings||'';
  const ingMatches=[...raw.matchAll(/(?:^|\n)#{1,3}\s*Ingrediënten\s*\n([\s\S]*?)(?=\n#{1,3}\s*(?:Dit heb je nodig|Aan de slag|Voedingswaarden)|$)/gi)];
  const ingBlock=ingMatches.length?ingMatches[ingMatches.length-1][1]:'';
  const ingredients=[];
  if(ingBlock){
    ingBlock.split('\n').map(x=>cleanAhText(x.replace(/^\s*[-*]+\s*/,''))).filter(Boolean).forEach(line=>{
      if(/^\(Op basis van|^Aantal personen|^\[?Input\]?$/i.test(line))return;
      const cleaned=line.replace(/^(?:\[Input\]\s*)+/i,'').replace(/\s+\d+(?:[.,]\d+)?\s*(?:g|gram|ml|cl|dl|l|el|eetlepel|tl|theelepel|stuks?)\s+.*$/i,'').trim();
      const x=parseIngredient(cleaned);if(x.ingredient)ingredients.push(x);
    });
  }
  const dirMatches=[...raw.matchAll(/(?:^|\n)#{1,3}\s*Aan de slag\s*\n([\s\S]*?)(?=\n#{1,3}\s*(?:Ingrediënten|Voedingswaarden)|$)/gi)];
  let directions='';
  if(dirMatches.length){
    const block=dirMatches[dirMatches.length-1][1];
    const steps=block.split('\n').map(x=>cleanAhText(x.replace(/^\s*[-*]+\s*/,''))).filter(Boolean).filter(x=>!/^\d+\.?$/.test(x)&&!/^variatietip|^combinatietip|^vegantip/i.test(x));
    directions=steps.join('\n');
  }
  if(!ingredients.length||!directions)return null;
  return {...draft,title:title||'Geïmporteerd recept',servings,ingredients,directions:stripIngredientAmountsFromDirections(parseBulkDirections(directions),ingredients),sourceUrl:url,source:'Allerhande',category:draft.category||'Overig',type:draft.type||'Anders',mainIngredient:draft.mainIngredient||'Anders',homeTime:draft.homeTime||'',status:'pending',sharedAt:new Date().toISOString()};
}
function recipeFromAhHtml(docu,url,draft={}){
  let title=cleanAhText(docu.querySelector('h1')?.textContent)||draft.title||'Geïmporteerd recept';
  const body=docu.body?.innerText||'';
  const servings=(body.match(/Aantal personen\s*:?\s*(\d+)/i)||body.match(/(\d+)\s+personen/i)||[])[1]||draft.servings||'';
  const headings=[...docu.querySelectorAll('h2,h3')];
  const ingHead=headings.find(h=>/^Ingrediënten$/i.test(cleanAhText(h.textContent)));
  const startHead=headings.find(h=>/^Aan de slag$/i.test(cleanAhText(h.textContent)));
  const ingredients=[];
  if(ingHead){
    let n=ingHead.nextElementSibling;
    while(n && !/^H[23]$/.test(n.tagName)){
      const candidates=[...n.querySelectorAll('li')];
      if(candidates.length)candidates.forEach(li=>{const t=cleanAhText(li.textContent);if(t&&!/^\[?Input\]?$/i.test(t)){const x=parseIngredient(t);if(x.ingredient)ingredients.push(x)}});
      n=n.nextElementSibling;
    }
  }
  // AH renders a second, compact ingredient block. Use text lines if DOM list extraction failed.
  if(!ingredients.length){
    const m=body.match(/Ingrediënten\s*(?:\(Op basis van\s+\d+\s+personen\))?([\s\S]*?)(?:Dit heb je nodig|Aan de slag)/i);
    if(m){m[1].split(/\n+/).map(cleanAhText).filter(Boolean).forEach(t=>{if(!/^(Aantal personen|Kies producten|\d+)$/.test(t)){const x=parseIngredient(t);if(x.ingredient)ingredients.push(x)}})}
  }
  let directions='';
  if(startHead){
    const steps=[];let n=startHead.nextElementSibling;
    while(n && !/^H[23]$/.test(n.tagName)){
      if(n.matches('ol,ul'))[...n.querySelectorAll(':scope > li')].forEach(li=>{const t=cleanAhText(li.textContent).replace(/^\d+\s*/,'');if(t)steps.push(t)});
      else {const t=cleanAhText(n.textContent);if(t&&!/^variatietip/i.test(t))steps.push(t.replace(/^\d+\s*/,''))}
      n=n.nextElementSibling;
    }
    directions=steps.filter((v,i,a)=>v&&a.indexOf(v)===i).join('\n');
  }
  if(!ingredients.length||!directions){const readable=recipeFromAhReadableText(docu.body?.innerText||docu.documentElement?.textContent||'',url,draft);if(readable)return readable;return null}
  return {...draft,title,servings,ingredients,directions:stripIngredientAmountsFromDirections(parseBulkDirections(directions),ingredients),sourceUrl:url,source:'Allerhande',category:draft.category||'Overig',type:draft.type||'Anders',mainIngredient:draft.mainIngredient||'Anders',homeTime:draft.homeTime||'',status:'pending',sharedAt:new Date().toISOString()};
}
function recipeFromHtml(html,url,draft={}){
  // Jina/proxy kan leesbare Markdown/tekst teruggeven in plaats van HTML.
  // Voor Allerhande proberen we die bron eerst rechtstreeks te lezen.
  if(isAllerhandeUrl(url)){
    const readable=recipeFromAhReadableText(html,url,draft);
    if(readable)return readable;
  }
  const docu=new DOMParser().parseFromString(html,'text/html');
  for(const el of docu.querySelectorAll('script[type="application/ld+json"]')){
    try{
      const recipe=findRecipeJson(JSON.parse(el.textContent));if(!recipe)continue;
      const rawDirections=instructionText(recipe.recipeInstructions)||draft.directions||'';
      const ingredients=(recipe.recipeIngredient||[]).map(parseIngredient).filter(x=>x.ingredient);
      const directions=stripIngredientAmountsFromDirections(parseBulkDirections(rawDirections),ingredients);
      return {...draft,title:recipe.name||draft.title||'Geïmporteerd recept',servings:parseYield(recipe.recipeYield)||draft.servings||'',ingredients,directions,photo:recipeImageUrl(recipe.image)||draft.photo||'',sourceUrl:url,source:sourceFromUrl(url),category:draft.category||'Overig',type:draft.type||'Anders',mainIngredient:draft.mainIngredient||'Anders',homeTime:draft.homeTime||'',status:'pending',sharedAt:new Date().toISOString()};
    }catch(_){ }
  }
  if(/(^|\.)ah\.nl$/i.test((()=>{try{return new URL(url).hostname}catch(_){return ''}})())){const ah=recipeFromAhHtml(docu,url,draft);if(ah)return ah}
  throw new Error('Geen receptgegevens gevonden op deze pagina');
}

function isAllerhandeUrl(url){try{return /(^|\.)ah\.nl$/i.test(new URL(url).hostname)&&/\/allerhande\/recept\/R-R\d+/i.test(new URL(url).pathname)}catch(_){return false}}
function ahRecipeIdFromUrl(url){const m=String(url||'').match(/\/R-R(\d+)/i);return m?Number(m[1]):0}
async function fetchAhRecipeApi(url){
  const id=ahRecipeIdFromUrl(url);if(!id)throw new Error('Geen Allerhande receptnummer gevonden');
  const common={'Accept':'application/json','Content-Type':'application/json','x-client-name':'appie-ios','x-client-version':'9.28','x-application':'AHWEBSHOP'};
  const tokenRes=await fetch('https://api.ah.nl/mobile-auth/v1/auth/token/anonymous',{method:'POST',headers:common,body:JSON.stringify({clientId:'appie-ios'}),credentials:'omit'});
  if(!tokenRes.ok)throw new Error('AH anonieme toegang niet beschikbaar ('+tokenRes.status+')');
  const tokenData=await tokenRes.json(),token=tokenData.accessToken||tokenData.access_token;if(!token)throw new Error('AH gaf geen toegangstoken terug');
  const query=`{ recipe(id: ${id}) { id title slug description cookTime prepTime servings ingredients { text quantity name { singular plural } unit { singular plural } } steps { text index } images { rendition { url } } } }`;
  const gqlRes=await fetch('https://api.ah.nl/graphql',{method:'POST',headers:{...common,'Authorization':'Bearer '+token},body:JSON.stringify({query}),credentials:'omit'});
  if(!gqlRes.ok)throw new Error('AH receptservice niet beschikbaar ('+gqlRes.status+')');
  const data=await gqlRes.json();if(data.errors?.length)throw new Error(data.errors[0]?.message||'AH receptservice gaf een fout');
  const r=data.data?.recipe;if(!r)throw new Error('Allerhande recept niet gevonden');return r;
}
function recipeFromAhApi(r,url,draft={}){
  const ingredients=(r.ingredients||[]).map(x=>parseIngredient(x.text||[x.quantity,x.unit?.singular||x.unit?.plural,x.name?.singular||x.name?.plural].filter(Boolean).join(' '))).filter(x=>x.ingredient);
  const directions=(r.steps||[]).slice().sort((a,b)=>Number(a.index||0)-Number(b.index||0)).map(x=>String(x.text||'').trim()).filter(Boolean).join('\n');
  const photo=r.images?.[0]?.rendition?.url||draft.photo||'';
  if(!ingredients.length||!directions)throw new Error('Onvolledige Allerhande receptgegevens');
  return {...draft,title:r.title||draft.title||'Geïmporteerd recept',servings:String(r.servings||draft.servings||''),ingredients,directions:stripIngredientAmountsFromDirections(parseBulkDirections(directions),ingredients),photo,sourceUrl:url,source:'Allerhande',category:draft.category||'Overig',type:draft.type||'Anders',mainIngredient:draft.mainIngredient||'Anders',homeTime:draft.homeTime||'',status:'pending',sharedAt:new Date().toISOString()};
}
function classifyImportedRecipe(r){
  const out={...r};
  if(!out.category||out.category==='Overig'){const probe={...out,category:''};out.category=recipeCategory(probe)}
  if(!out.type||out.type==='Anders'){const probe={...out,type:''};out.type=recipeType(probe)}
  if(!out.mainIngredient||out.mainIngredient==='Anders'){const probe={...out,mainIngredient:''};out.mainIngredient=recipeMainIngredient(probe)}
  return out;
}
async function importRecipeFromUrl(url,base){
  // Allerhande heeft een eigen route. Dit verandert de bestaande Jumbo/HelloFresh/algemene import niet.
  if(isAllerhandeUrl(url)){
    // In een gewone browser blokkeert de AH API vaak cross-origin toegang.
    // Daarom eerst de publieke pagina/leesweergave; de API blijft een extra terugvalroute.
    try{return recipeFromHtml(await fetchRecipeHtml(url),url,base)}catch(htmlErr){
      console.info('Allerhande pagina-route niet beschikbaar; API-route wordt geprobeerd.',htmlErr);
      return recipeFromAhApi(await fetchAhRecipeApi(url),url,base);
    }
  }
  return recipeFromHtml(await fetchRecipeHtml(url),url,base);
}

async function enrichFromUrl(draft){if(!draft.sourceUrl)return draft;try{return await importRecipeFromUrl(draft.sourceUrl,draft)}catch(err){console.info('Receptlink kon niet worden uitgelezen; bron blijft bij concept.',err);return draft}}
function showRecipeUrlImport(){
  pushRecipeHistory({hcRecipeKind:'new',hcRecipeId:'import-url',hcRecipeReturn:recipeModuleView});
  hideList();
  detail.innerHTML=`<div class="detail-head"><div><h2>Recept importeren</h2><small>Via een receptlink of één bestand vanaf je laptop of telefoon</small></div><div class="actions"><button class="btn" id="cancelRecipeUrlImport" type="button">Terug</button></div></div><div class="panel recipe-url-import"><label>Receptlink<input id="recipeUrlImportInput" type="url" inputmode="url" autocomplete="off" placeholder="https://…"></label><p class="bulk-help">Huize Chaos probeert naam, foto, personen, ingrediënten en bereidingsstappen automatisch over te nemen. Je controleert alles voordat het wordt opgeslagen.</p><div class="actions"><button class="btn primary" id="fetchRecipeUrl" type="button">Recept ophalen</button></div><div id="recipeUrlImportStatus" class="recipe-url-import-status" aria-live="polite"></div><div class="recipe-local-import"><strong>Of kies één receptbestand</strong><small>DOCX, TXT of PDF. Foto's blijven ook mogelijk. Het recept wordt altijd eerst ter controle geopend.</small><button class="btn" id="chooseRecipeLocalFile" type="button">Bestand kiezen</button><input id="recipeLocalFileInput" class="recipe-photo-input" type="file" accept="image/*,application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,text/plain,.txt,application/json,.json,.hc-recept" multiple></div></div>`;
  const input=detail.querySelector('#recipeUrlImportInput'),status=detail.querySelector('#recipeUrlImportStatus'),button=detail.querySelector('#fetchRecipeUrl');
  const cancel=()=>backList();detail.querySelector('#cancelRecipeUrlImport').onclick=cancel;
  const localButton=detail.querySelector('#chooseRecipeLocalFile'),localInput=detail.querySelector('#recipeLocalFileInput');
  localButton.onclick=()=>{localInput.value='';localInput.click()};
  localInput.onchange=()=>handleRecipeImportFiles([...(localInput.files||[])]);
  const run=async()=>{
    const url=String(input.value||'').trim();
    if(!/^https?:\/\//i.test(url)){status.textContent='Plak eerst een geldige receptlink.';input.focus();return}
    button.disabled=true;button.textContent='Ophalen…';status.textContent='Receptgegevens worden opgehaald.';
    try{
      const id=crypto.randomUUID();
      const base={id,title:'Geïmporteerd recept',servings:'',ingredients:[],directions:'',sourceUrl:url,source:sourceFromUrl(url),photo:'',category:'Overig',type:'Anders',mainIngredient:'Anders',homeTime:'',status:'pending',sharedAt:new Date().toISOString()};
      const draft=hc60NormalizeImport(classifyImportedRecipe(await importRecipeFromUrl(url,base)));
      savePending([...pending(),draft]);
      current='pending:'+id;edited=JSON.parse(JSON.stringify(draft));displayServings=String(draft.servings||'');
      showReview();
    }catch(err){
      console.warn(err);status.innerHTML='Automatisch uitlezen lukte niet. Je kunt het recept nog steeds via <strong>+ Recept toevoegen</strong> plakken.';
      button.disabled=false;button.textContent='Opnieuw proberen';
    }
  };
  button.onclick=run;input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();run()}});setTimeout(()=>input.focus(),0);
}
document.querySelector('#importRecipeUrl')?.addEventListener('click',showRecipeUrlImport);
async function takeSharedRecipe(){const url=new URL(location.href);if(!url.searchParams.has('share-target')||!('caches'in window))return null;try{const cache=await caches.open('huize-chaos-shared-content-v1'),key=new URL('__shared-recipe__',url).href,res=await cache.match(key);if(!res)return null;await cache.delete(key);return await res.json()}catch(err){console.warn(err);return null}}
async function receiveSharedRecipe(){const payload=await takeSharedRecipe();if(!payload)return;let draft=parseSharedText(payload);draft=await enrichFromUrl(draft);draft=hc60NormalizeImport(draft);savePending([...pending(),draft]);history.replaceState({...history.state,hcRecipeScreen:'module',hcRecipeModule:recipeModuleView},'',location.pathname+location.hash);openPending(draft.id)}
renderList();setStatus('Recepten geladen');initCloud();receiveSharedRecipe();

// V1.3.116 - voorraad koppelen aan recepten
// Voorraadstatus uit Recepten gebruikt dezelfde gescheiden lijstbehoeften.
function hc1476SaveRecipeStock(items){
  let before=[];try{before=JSON.parse(localStorage.getItem(STOCK_KEY)||'[]')}catch(_){}
  const previous=new Map(before.map(p=>[String(p.id),p]));
  for(const p of items){
    const old=previous.get(String(p.id));
    if(!old||old.status!==p.status){
      const shopping=Boolean(p.shopping),auto=Boolean(p.shoppingAutoStock);
      p.shoppingManual=Boolean(p.shoppingManual ?? shopping);
      p.shoppingAutoStock=p.weeklyStock===true&&!p.temporary&&!p.stockExcluded&&p.stockRole!=='hidden'&&p.status==='Niet in huis';
      p.shopping=p.shoppingManual||p.shoppingAutoStock;
      if(shopping!==p.shopping)p.done=false;
      if(shopping!==p.shopping||auto!==p.shoppingAutoStock){p.shoppingUpdatedAt=Date.now();if(p.cloudId)p.cloudPending=true;}
      p.inventoryUpdatedAt=Date.now();
    }
  }
  localStorage.setItem(STOCK_KEY,JSON.stringify(items));
}
const STOCK_KEY='household-products-v2';
const stockRecipeButton=document.querySelector('#stockRecipeButton'),stockPicker=document.querySelector('#stockPicker');
let stockFilterIds=[],stockRankCache=[],stockResultsReady=false;
let stockProductsRawCache=null,stockProductsValueCache=[];
function stockProducts(){
  const raw=localStorage.getItem(STOCK_KEY)||'[]';
  if(raw===stockProductsRawCache)return stockProductsValueCache;
  stockProductsRawCache=raw;
  try{stockProductsValueCache=JSON.parse(raw)||[]}catch(_){stockProductsValueCache=[]}
  stockFitCache.clear();stockIngredientMatchCache.clear();
  return stockProductsValueCache;
}
function isFoodProduct(product){
  const category=String(product?.category||'').trim();
  return !/^(Schoonmaak(?:\s*&\s*huishouden)?|Huishouden|Huisdier(?:en)?|Persoonlijke verzorging|Verzorging|Keukenbenodigdheden)$/i.test(category);
}
function relevantStock(){return stockProducts().filter(x=>x.stockRole!=='hidden'&&x.status==='In huis'&&isFoodProduct(x)).sort((a,b)=>String(a.category||'').localeCompare(String(b.category||''),'nl',{sensitivity:'base'})||String(a.name||'').localeCompare(String(b.name||''),'nl',{sensitivity:'base'}))}
function normFood(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(gv\)/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\b(blik|blikje|pot|zak|pak|stuks?|verse|vers|diepvries|gekookte|gesneden)\b/g,' ').replace(/\s+/g,' ').trim().replace(/en$/,'')}
const PASTA_TYPES=['spaghetti','macaroni','fusilli','penne','farfalle','rigatoni','tagliatelle','linguine','vermicelli','orzo','noedels','noedel','mie','lasagne'];
function isGlutenFreeProduct(p){const raw=String(p?.name||'')+' '+String(p?.memo||'');return /(?:^|\b)(glutenvrije?|gluten[ -]?vrije?|gv)(?:\b|$)/i.test(raw)}
function isGlutenSensitiveBread(s){return !hc133Composite(s)&&Boolean(sensitiveBreadKey(s))}
function hc133Composite(s){return /\b(?:kruiden\w*|saus\w*|mix\w*|salade\w*|soep\w*|beleg\w*|vulling\w*)\b/i.test(normFood(s))}
function hc133Split(i){return !explicitGlutenFree(i.ingredient)&&(typeof i.hc133Gv==='boolean'?i.hc133Gv:isPastaIngredient(i.ingredient)||isGlutenSensitiveBread(i.ingredient))}
function hc133Other(i){return hc133Split(i)&&!isPastaIngredient(i.ingredient)}
function pastaStockOptions(includeUnavailable=false){return stockProducts().filter(p=>p.stockRole!=='hidden'&&pastaType(p.name)&&(includeUnavailable||p.status==='In huis'))}
function pastaStockOptionsForIngredient(ingredient,includeUnavailable=false){const type=pastaType(ingredient);return pastaStockOptions(includeUnavailable).filter(p=>!type||pastaType(p.name)===type)}
function explicitGlutenFree(s){return /glutenvrije?|gluten[ -]?vrije?|\bgv\b/i.test(String(s||''))}
function stripGlutenWords(s){return normFood(String(s||'').replace(/glutenvrije?|gluten[ -]?vrije?|\bgv\b/ig,' '))}
function sensitiveBreadKey(s){
  const n=stripGlutenWords(s),w=n.split(/\s+/);
  if(w.includes('naanbrood')||w.includes('naan'))return 'naan';
  if(w.includes('stokbrood'))return 'stokbrood';
  if(w.includes('wrap')||w.includes('wraps'))return 'wrap';
  if(w.includes('pita')||w.includes('pitabrood')||w.includes('pitabroodjes'))return 'pita';
  if(w.includes('tortilla')||w.includes('tortillas'))return 'tortilla';
  if(/\b(brood|broodjes?|boterham|boterhammen|sandwichbrood|knackebrod)\b/.test(n))return 'brood';
  if(/\b(bloem|tarwebloem|tarwemeel|meel|volkorenmeel|paneermeel)\b/.test(n))return n;
  return '';
}
function sensitiveBreadStockOptions(ingredient,includeUnavailable=false){
  const key=sensitiveBreadKey(ingredient);
  return stockProducts().filter(p=>p.stockRole!=='hidden'&&!p.temporary&&!p.stockExcluded&&(key&&!hc133Composite(ingredient)?!hc133Composite(p.name)&&sensitiveBreadKey(p.name)===key:stripGlutenWords(p.name)===stripGlutenWords(ingredient))&&(includeUnavailable||p.status==='In huis'));
}

function splitQty(qty,part,total,unit,ingredient){const n=qtyNumber(qty);if(n==null||!total)return qty;return formatScaledNumber(n*part/total,unit,ingredient)}
function isGenericPasta(s){return !hc133Composite(s)&&normFood(s).split(/\s+/).includes('pasta')}
function isPastaIngredient(s){return isGenericPasta(s)||Boolean(pastaType(s))}
function pastaType(s){if(hc133Composite(s))return '';const words=normFood(s).split(/\s+/);return PASTA_TYPES.find(x=>words.includes(x))||''}
function pastaVariantWords(s){
  const type=pastaType(s);
  return stripGlutenWords(s).split(/\s+/).filter(w=>w&&w!==type&&w!=='pasta'&&!/^(normaal|normale|regulier|reguliere)$/.test(w));
}
function pastaVariantRelation(ingredient,product){
  const it=pastaType(ingredient),pt=pastaType(product?.name);
  if(it&&pt&&it!==pt)return 'none';
  const need=pastaVariantWords(ingredient),have=pastaVariantWords(product?.name);
  if(!need.length&&!have.length)return 'exact';
  if(need.length===have.length&&need.every(w=>have.includes(w)))return 'exact';
  return 'alternative';
}
function stockAvailableAmount(product){
  const qty=qtyNumber(product?.quantity),unit=normalizedUnit(product?.unit);
  if(qty==null)return null;
  if(['g','kg','ml','l','stuks'].includes(unit))return toBaseAmount(qty,unit);
  const size=qtyNumber(product?.packageSize),sizeUnit=normalizedUnit(product?.packageUnit);
  if(size!=null&&sizeUnit){
    const one=toBaseAmount(size,sizeUnit);
    return one?{n:one.n*qty,u:one.u}:null;
  }
  return null;
}
function stockAvailableLabel(product){ return 'aanwezig'; }
function ingredientMatchesProduct(ingredient,product){
  const raw=String(ingredient?.ingredient??ingredient??'');
  const cacheKey=`${raw}\u0001${product?.id??''}\u0001${product?.name??''}\u0001${Array.isArray(product?.aliases)?product.aliases.join('\u0002'):''}`;
  if(stockIngredientMatchCache.has(cacheKey))return stockIngredientMatchCache.get(cacheKey);
  const remember=value=>{stockIngredientMatchCache.set(cacheKey,value);return value};
  const ingredientIsGf=/glutenvrije?|gluten[ -]?vrije?|\bgv\b/i.test(raw);
  if(ingredientIsGf&&!isGlutenFreeProduct(product))return remember(false);
  if(isGlutenSensitiveBread(raw)&&!ingredientIsGf&&isGlutenFreeProduct(product))return remember(false);
  const a=normFood(raw),b=normFood(product.name);
  const aliases=Array.isArray(product?.aliases)?product.aliases:[];
  if(!a||!b)return remember(false);
  const canonical=s=>normFood(s).split(/\s+/).map(w=>({rode:'rood',gele:'geel',groene:'groen',witte:'wit',zwarte:'zwart',halfvolle:'halfvol',volle:'vol',magere:'mager'}[w]||w)).sort().join(' ');
  const ca=canonical(raw),cb=canonical(product.name);
  const groups=[['rood','geel','groen','wit','zwart'],['halfvol','vol','mager']];
  for(const group of groups){const x=ca.split(' ').filter(w=>group.includes(w)),y=cb.split(' ').filter(w=>group.includes(w));if(x.length&&y.length&&!x.some(w=>y.includes(w)))return remember(false);}
  return remember(ca===cb||aliases.some(alias=>canonical(alias)===ca));
}
function recipeStockScore(r,selected,allInHouse){const ingredients=r.ingredients||[];const hits=selected.filter(p=>ingredients.some(i=>ingredientMatchesProduct(i.ingredient,p))).length;const missing=ingredients.filter(i=>!allInHouse.some(p=>ingredientMatchesProduct(i.ingredient,p))).length;return{hits,missing}}
function renderStockResults(){const q=search.value.trim().toLowerCase();const ranked=stockRankCache.filter(x=>(x.r.title||'').toLowerCase().includes(q)).slice(0,150);pendingBox.innerHTML='';list.innerHTML=ranked.length?ranked.map(({r,s})=>`<button class="recipe-card" data-id="${esc(r.id)}"><span><strong>${esc(r.title)}</strong><small>${r.servings?esc(r.servings)+' personen':''}</small><div class="match-label">${s.missing===0?'Alles in huis':s.missing<=1?'Bijna compleet':'Past bij voorraad'} · ${s.hits} gekozen product${s.hits===1?'':'en'}</div></span><span class="go">›</span></button>`).join(''):'<div class="empty">Geen passende recepten gevonden.</div>';list.querySelectorAll('.recipe-card').forEach(b=>b.onclick=()=>openRecipe(b.dataset.id))}
function buildStockRecipeResults(){const selected=relevantStock().filter(x=>stockFilterIds.includes(String(x.id)));if(!selected.length){stockRankCache=[];stockResultsReady=true;renderStockResults();return}const allInHouse=stockProducts().filter(p=>p.stockRole!=='hidden'&&p.status==='In huis');stockRankCache=allRecipes().map(r=>({r,s:recipeStockScore(r,selected,allInHouse)})).filter(x=>x.s.hits>0).sort((a,b)=>b.s.hits-a.s.hits||a.s.missing-b.s.missing);stockResultsReady=true;renderStockResults()}
function renderStockPicker(){const a=relevantStock();stockPicker.innerHTML=`<div class="stock-picker"><h2>Kies uit alle voedingsmiddelen</h2><p>Alle eet- en drinkbare producten die op In huis staan. Kies één of meer producten.</p>${a.length?`<div class="stock-product-search"><input id="stockProductSearch" type="search" placeholder="Zoek voedingsmiddel…" autocomplete="off"></div><div class="actions stock-picker-actions"><button class="btn" id="clearStockSelection">Alles deselecteren</button></div><div class="stock-options">${a.map(x=>`<label class="stock-option" data-stock-name="${esc(`${x.name||''} ${x.category||''}`.toLowerCase())}"><input type="checkbox" data-stock-id="${esc(x.id)}" ${stockFilterIds.includes(String(x.id))?'checked':''}><span>${esc(x.name)} <small>${x.category?esc(x.category):''}</small></span></label>`).join('')}</div><div class="actions"><button class="btn primary" id="findStockRecipes">Passende recepten zoeken</button><button class="btn" id="closeStockPicker">Sluiten</button></div>`:'<div class="empty">Er staan geen voedingsmiddelen op In huis.</div>'}</div>`;stockPicker.querySelector('#closeStockPicker')?.addEventListener('click',()=>stockPicker.innerHTML='');stockPicker.querySelector('#stockProductSearch')?.addEventListener('input',e=>{const q=String(e.target.value||'').trim().toLowerCase();stockPicker.querySelectorAll('.stock-option').forEach(row=>row.hidden=q&&!String(row.dataset.stockName||'').includes(q))});stockPicker.querySelector('#clearStockSelection')?.addEventListener('click',()=>{stockFilterIds=[];stockRankCache=[];stockResultsReady=false;stockPicker.querySelectorAll('[data-stock-id]').forEach(x=>x.checked=false);renderList()});stockPicker.querySelector('#findStockRecipes')?.addEventListener('click',()=>{stockFilterIds=[...stockPicker.querySelectorAll('[data-stock-id]:checked')].map(x=>x.dataset.stockId);buildStockRecipeResults()})}
stockRecipeButton?.addEventListener('click',renderStockPicker);
const originalRenderList=renderList;
renderList=function(){if(!stockFilterIds.length)return originalRenderList();if(stockResultsReady)return renderStockResults();return originalRenderList()};
let recipeSearchTimer=0;search.oninput=()=>{clearTimeout(recipeSearchTimer);recipeSearchTimer=setTimeout(()=>{renderList();renderSmartRecipePicker()},90)};
function deductionCandidates(r){const stock=stockProducts().filter(p=>p.status==='In huis');return (r.ingredients||[]).map(i=>{const p=stock.find(p=>i.stockProductId&&String(p.id)===String(i.stockProductId))||stock.find(p=>ingredientMatchesProduct(i.ingredient,p));return p?{ingredient:i,product:p}:null}).filter(Boolean)}
function showDeduct(r){const rows=deductionCandidates(r);detail.innerHTML=`<div class="detail-head"><div><h2>Recept gemaakt</h2><small>${esc(r.title)}</small></div></div><div class="panel deduct-panel"><p>Controleer wat van de voorraad wordt afgeboekt. Pas een hoeveelheid aan als je minder of meer hebt gebruikt.</p>${rows.length?rows.map((x,i)=>`<div class="deduct-row"><span>${esc(x.product.name)}</span><input data-deduct="${i}" inputmode="decimal" value="${esc(x.ingredient.qty||'')}" aria-label="Hoeveelheid"><span>${esc(x.ingredient.unit||x.product.unit||'')}</span></div>`).join(''):'<div class="empty">Geen ingrediënten gevonden die aan je voorraad gekoppeld kunnen worden.</div>'}</div><div class="actions"><button class="btn primary" id="confirmDeduct" ${rows.length?'':'disabled'}>Bevestigen en afboeken</button><button class="btn" id="cancelDeduct">Annuleren</button></div>`;detail.querySelector('#cancelDeduct').onclick=()=>showView('ingredients');detail.querySelector('#confirmDeduct')?.addEventListener('click',()=>{const products=stockProducts();rows.forEach((row,i)=>{const p=products.find(x=>String(x.id)===String(row.product.id));if(!p)return;const used=parseFloat(String(detail.querySelector(`[data-deduct="${i}"]`).value).replace(',','.'));const have=parseFloat(String(p.quantity).replace(',','.'));if(Number.isFinite(used)&&Number.isFinite(have)){p.quantity=String(Math.max(0,have-used));if(+p.quantity===0){p.status='Niet in huis';p.done=false}}});hc1476SaveRecipeStock(products);window.dispatchEvent(new Event('huize-chaos-products-changed'));alert('Voorraad is bijgewerkt.');showView('ingredients')})}
function ensureRecipeActions(){
  if(!edited || !detail || detail.classList.contains('hidden')) return;
  const body=detail.querySelector('#recipeViewBody');
  const panel=body?.querySelector('.panel');
  if(!panel) return;
  let actions=detail.querySelector('.recipe-occasion-actions');
  if(!actions){
    actions=document.createElement('div');
    actions.className='actions recipe-occasion-actions';
    panel.insertAdjacentElement('afterend',actions);
  }
  let made=actions.querySelector('#madeRecipe');
  if(!made){made=document.createElement('button');made.className='btn primary';made.id='madeRecipe';made.textContent='Recept gemaakt';actions.appendChild(made)}
  made.onclick=()=>showDeduct(scaledRecipe(edited));
  let occasion=actions.querySelector('#addToOccasion');
  if(!occasion){occasion=document.createElement('button');occasion.className='btn';occasion.id='addToOccasion';occasion.textContent='Toevoegen aan gelegenheid';actions.appendChild(occasion)}
  occasion.onclick=()=>showOccasionPicker(edited);
  if(typeof showWeekPlanner==='function'){
    let plan=actions.querySelector('#planRecipeWeek');
    if(!plan){plan=document.createElement('button');plan.className='btn';plan.id='planRecipeWeek';plan.textContent='Toevoegen aan weekmenu';actions.appendChild(plan)}
    plan.onclick=()=>showWeekPlanner(edited);
  }
  actions.querySelector('#orderAtPicnic')?.remove();
  actions.querySelector('.hc103-repeat')?.remove();
  if(mealKind(edited)==='Avondeten'){const label=document.createElement('label');label.className='hc103-repeat';label.innerHTML=`<input type="checkbox" ${edited.hc103Repeat?'checked':''}> Voor herhaling vatbaar <select ${edited.hc103Repeat?'':'hidden'}>${[2,3,4,6,8].map(n=>`<option value="${n}" ${Number(edited.hc103Weeks||4)===n?'selected':''}>${n} weken</option>`).join('')}</select>`;actions.append(label);const save=()=>{const r=getRecipe(edited.id);if(!r)return;const updated={...r,hc103Repeat:label.querySelector('input').checked,hc103Weeks:Number(label.querySelector('select').value)};edited.hc103Repeat=updated.hc103Repeat;edited.hc103Weeks=updated.hc103Weeks;if(BASE.some(x=>String(x.id)===String(r.id))){write('hc_recipe_'+r.id,updated);invalidateRecipeCaches();scheduleSync()}else saveCustom(custom().map(x=>String(x.id)===String(r.id)?updated:x));label.querySelector('select').hidden=!updated.hc103Repeat};label.onchange=save;}
}
function picnicOrderItems(recipe){
  const shown=scaledRecipe(recipe);
  return (shown.ingredients||[]).map((ingredient,index)=>{
    const coverage=stockCoverage(ingredient,ingredient.stockProductId||'',/glutenvrij/i.test(ingredient.ingredient)?'gf':'');
    if(coverage.enough)return null;
    const qty=coverage.shortage?[coverage.shortage.qty,coverage.shortage.unit].filter(Boolean).join(' '):[ingredient.qty,ingredient.unit].filter(Boolean).join(' ');
    return {index,ingredient:String(ingredient.ingredient||'Ingrediënt').trim(),qty,memo:String(ingredient.memo||'').trim(),coverage};
  }).filter(Boolean)
}
async function copyPicnicText(text,button){
  try{
    await navigator.clipboard.writeText(text);
    if(button){const old=button.textContent;button.textContent='Gekopieerd';setTimeout(()=>button.textContent=old,1200)}
    return true;
  }catch(_){
    const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}ta.remove();
    if(ok&&button){const old=button.textContent;button.textContent='Gekopieerd';setTimeout(()=>button.textContent=old,1200)}
    return ok;
  }
}
async function addPicnicItemsToShopping(recipe,button){
  const items=picnicOrderItems(recipe);
  if(!items.length){alert('Voor dit recept hoef je volgens je voorraad niets meer te bestellen.');return}
  const products=stockProducts();
  let added=0,already=0;
  for(const item of items){
    const key=normFood(item.ingredient);
    let product=products.find(p=>p.stockRole!=='hidden' && !p.temporary && (normFood(p.name)===key||(Array.isArray(p.aliases)&&p.aliases.some(a=>normFood(a)===key))) ) || products.find(p=>p.stockRole==='hidden' && normFood(p.name)===key);
    if(!product){
      product={id:Date.now()+added,name:item.ingredient,category:'Overig',quantity:'',unit:'',store:'Picnic',memo:item.memo||'',status:'Niet in huis',shopping:false,done:false,temporary:true,stockRole:'hidden'};
      products.push(product);
    }
    if(product.shopping && !product.shoppingAutoStock){already++;continue}
    product.shopping=true;product.shoppingManual=true;product.done=false;product.shoppingUpdatedAt=Date.now();
    if(!product.store||product.store==='Overig')product.store='Picnic';
    if(!product.cloudId)product.cloudId=crypto.randomUUID();
    product.cloudSource=product.temporary?'family':'stock';
    product.cloudAddedBy=user?.uid||product.cloudAddedBy||'';
    product.cloudAddedByName=user?.displayName||product.cloudAddedByName||'Gezinslid';
    product.cloudPending=true;
    added++;
    if(user&&fbDoc&&fbCollection&&fbSetDoc&&db){
      const ref=fbDoc(fbCollection(db,'households','huize-chaos','shoppingItems'),product.cloudId);
      const data={localId:String(product.id),name:String(product.name||''),quantity:String(product.quantity||''),unit:String(product.unit||''),store:String(product.store||''),category:String(product.category||''),memo:String(product.memo||''),done:false,shoppingManual:true,shoppingAutoStock:Boolean(product.shoppingAutoStock),clientUpdatedAt:Number(product.shoppingUpdatedAt)||0,temporary:Boolean(product.temporary),source:product.cloudSource,addedBy:product.cloudAddedBy,addedByName:product.cloudAddedByName,updatedAt:fbServerTimestamp()};
      try{await fbSetDoc(ref,data,{merge:true});product.cloudPending=false}catch(err){console.warn('Boodschap staat lokaal klaar; cloudsynchronisatie volgt later.',err)}
    }
  }
  hc1476SaveRecipeStock(products);
  window.dispatchEvent(new Event('huize-chaos-products-changed'));
  if(button){const old=button.textContent;button.textContent='Toegevoegd aan Bestellen';setTimeout(()=>button.textContent=old,1600)}
  alert(added?`${added} product${added===1?'':'en'} toegevoegd aan Voorraad & Boodschappen → Bestellen.${already?` ${already} stond${already===1?'':'en'} al op de lijst.`:''}`:'Deze producten staan al bij Bestellen.');
}
function showPicnicOrder(recipe){
  const button=detail.querySelector('#orderAtPicnic');
  addPicnicItemsToShopping(recipe,button);
}
const originalShowView=showView;
showView=function(view){originalShowView(view);if(view==='ingredients'&&edited)ensureRecipeActions()};
const OCCASION_KEY='huize-chaos-occasions-v1';
function localOccasions(){try{return JSON.parse(localStorage.getItem(OCCASION_KEY)||'[]')}catch(_){return[]}}
function showOccasionPicker(r){const a=localOccasions();detail.insertAdjacentHTML('beforeend',`<div class="panel occasion-picker"><h3>Toevoegen aan gelegenheid</h3><label>Gerechttype<select id="hc135OccasionGang">${['Amuse','Hapje','Voorgerecht','Tussengerecht','Hoofdgerecht','Bijgerecht','Dessert','Drank','Overig'].map(g=>`<option ${g==='Hoofdgerecht'?'selected':''}>${g}</option>`).join('')}</select></label>${a.length?a.map(e=>`<button class="btn occasion-choice" data-occ="${esc(e.id)}">${esc(e.name)} <small>${esc(e.date||'')}</small></button>`).join(''):'<p>Nog geen gelegenheden gevonden. Maak eerst een gelegenheid aan.</p>'}</div>`);detail.querySelectorAll('[data-occ]').forEach(b=>b.onclick=()=>addCurrentRecipeToOccasion(r,b.dataset.occ))}
let occasionAddBusy=false;
async function addCurrentRecipeToOccasion(r,id){
  if(occasionAddBusy)return;
  const gang=detail.querySelector('#hc135OccasionGang')?.value||'Overig';
  occasionAddBusy=true;
  const buttons=[...detail.querySelectorAll('[data-occ]')];buttons.forEach(b=>b.disabled=true);
  try{
    const append=events=>{
      const e=events.find(x=>String(x.id)===String(id));
      if(!e)throw new Error('Gelegenheid niet gevonden. Open de gelegenheid opnieuw.');
      const base=Number(r.servings)||Number(e.people)||1,target=Number(e.people)||Number(displayServings)||base;
      e.menu=[...(e.menu||[]),{type:gang,dish:r.title,recipeId:String(r.id),recipeServings:String(r.servings||''),recipeBaseServings:String(base),servings:String(target),ingredients:(r.ingredients||[]).map(x=>({baseQty:x.qty||'',qty:scaledQty(x.qty||'',target/base,x.unit,x.ingredient),unit:x.unit||'',ingredient:x.ingredient||'',memo:x.memo||'',enabled:true}))}];
      return e;
    };
    if(!auth||!fbRunTransaction||!occasionRef)throw new Error('Synchronisatie is nog niet beschikbaar. Probeer opnieuw.');
    await auth.authStateReady();
    const u=auth.currentUser;
    let events,e;
    if(u){
      const result=await fbRunTransaction(db,async tx=>{
        const snap=await tx.get(occasionRef);
        const events=snap.exists()?snap.data().events:localOccasions();
        if(!Array.isArray(events))throw new Error('Gelegenheden konden niet worden geladen.');
        const e=append(events);
        tx.set(occasionRef,{events,updatedAt:fbServerTimestamp(),updatedBy:u.uid},{merge:true});
        return {events,name:e.name};
      });
      events=result.events;e={name:result.name};
    }else{events=localOccasions();e=append(events);}
    localStorage.setItem(OCCASION_KEY,JSON.stringify(events));
    window.dispatchEvent(new Event('huize-chaos-occasions-changed'));
    alert('Recept toegevoegd aan '+e.name+' als '+gang+(u?'.':' (alleen op dit apparaat).'));
    detail.querySelectorAll('.occasion-picker').forEach(x=>x.remove());showView('ingredients');
  }catch(err){console.warn('Toevoegen aan gelegenheid mislukt',err);alert('Recept kon niet worden toegevoegd: '+(err.message||'Probeer opnieuw.'));}
  finally{occasionAddBusy=false;buttons.forEach(b=>b.disabled=false);}
}



// V1.3.116 - recepten per week plannen (zonder dagen)
function recipeWeekPlans(){try{const plans=JSON.parse(localStorage.getItem(RECIPE_WEEK_KEY)||'[]');for(const p of plans){if((p.mealKind==='Lunch'||p.mealSlot==='12:30')&&!p.hc100Bread){for(const i of p.ingredients||[]){if(/^glutenvrij brood$/i.test(i.ingredient)&&/^(sneetjes?|stuks?)$/i.test(i.unit)){const q=String(4*(Number(p.servings)||1));if(String(i.qty)!==q){i.qty=q;i.unit='sneetjes';i.shoppingQty=q+' sneetjes';i.shoppingSelected=true;i.done=false;i.ordered=false;}}}p.hc100Bread=true;}}return window.hc101Plans(plans)}catch(_){return[]}}
function isoWeekKey(d=new Date()){const x=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7));const y=new Date(Date.UTC(x.getUTCFullYear(),0,1));return `${x.getUTCFullYear()}-W${String(Math.ceil((((x-y)/86400000)+1)/7)).padStart(2,'0')}`}
function weekOptions(count=16){let d=new Date(),out=[];for(let i=0;i<count;i++){const x=new Date(d);x.setDate(x.getDate()+i*7);const k=isoWeekKey(x),n=Number(k.slice(-2));out.push(`<option value="${k}">Week ${n}</option>`)}return out.join('')}
function upcomingWeekKey(){const d=new Date();d.setDate(d.getDate()+7);return isoWeekKey(d)}
function normalizedUnit(u){
  const x=String(u||'').trim().toLowerCase();
  return ({gram:'g',gr:'g',kilogram:'kg',milliliter:'ml',milliliters:'ml',liter:'l',liters:'l',stuk:'stuks',stuks:'stuks',potje:'pot',potten:'pot',blikje:'blik',blikjes:'blik',zakje:'zak',zakjes:'zak',pakje:'pak',pakjes:'pak',flesje:'fles',flesjes:'fles'}[x]||x)
}
function qtyNumber(v){return parseQtyNumber(v)}
function toBaseAmount(qty,unit){const n=qtyNumber(qty),u=normalizedUnit(unit);if(n==null)return null;if(u==='kg')return {n:n*1000,u:'g'};if(u==='l')return {n:n*1000,u:'ml'};return {n,u}}
function stockCoverage(ingredient,preferredProductId='',glutenMode=''){
  const allProducts=stockProducts().filter(p=>p.stockRole!=='hidden' && !p.temporary && !p.stockExcluded);
  const preferredId=String(preferredProductId||ingredient?.stockProductId||'');
  const pasta=isPastaIngredient(ingredient?.ingredient);
  let matches=(pasta?pastaStockOptionsForIngredient(ingredient?.ingredient,true):allProducts.filter(p=>ingredientMatchesProduct(ingredient.ingredient,p))).filter(p=>p.status==='In huis');
  if(glutenMode==='gf')matches=matches.filter(isGlutenFreeProduct);
  if(glutenMode==='regular')matches=matches.filter(p=>!isGlutenFreeProduct(p));
  if(!glutenMode&&pasta){
    if(explicitGlutenFree(ingredient?.ingredient))matches=matches.filter(isGlutenFreeProduct);
    else matches=matches.filter(p=>!isGlutenFreeProduct(p));
  }
  const preferredRaw=preferredId?allProducts.find(p=>String(p.id)===preferredId):null;
  const preferredValid=preferredRaw&&preferredRaw.status==='In huis'
    &&(pasta?isPastaIngredient(preferredRaw.name)&&pastaVariantRelation(ingredient?.ingredient,preferredRaw)!=='none':ingredientMatchesProduct(ingredient.ingredient,preferredRaw))
    &&(!explicitGlutenFree(ingredient?.ingredient)||isGlutenFreeProduct(preferredRaw))&&(!pasta||glutenMode||explicitGlutenFree(ingredient?.ingredient)||!isGlutenFreeProduct(preferredRaw))&&(glutenMode!=='gf'||isGlutenFreeProduct(preferredRaw))
    &&(glutenMode!=='regular'||!isGlutenFreeProduct(preferredRaw));
  let product=preferredValid?preferredRaw:null;
  if(!product&&pasta){
    product=matches.find(p=>pastaVariantRelation(ingredient?.ingredient,p)==='exact')||matches[0]||null;
  }else if(!product){
    product=matches.find(p=>String(p.id)===preferredId)||(matches.length===1?matches[0]:null);
  }
  if(!product)return {matched:false,enough:false,label:'',product:null,shortage:null,matches,available:'',comparable:false,alternative:false};

  // V1.4.77: voorraad is aanwezig/niet aanwezig. De gebruiker controleert de hoeveelheid zelf.
  const comparable=false,available='aanwezig',enough=true,shortage=null;
  const alternative=pasta&&pastaVariantRelation(ingredient?.ingredient,product)==='alternative';
  const prefix=alternative?'Alternatief in huis':'In huis';
  const productName=String(product.name||'').trim();
  const showName=pasta||alternative;
  const label=`${prefix}${showName&&productName?`: ${productName}`:''}`;
  return {matched:true,enough,label,product,shortage,matches,available,comparable,alternative};
}

function pastaSplitRows(i,n,oldRows,gfPersons,totalPersons){
  const prevFor=mode=>(Array.isArray(oldRows)?oldRows.find(x=>String(x.id)===`${n}-${mode}`):oldRows)||{};
  const regularPersons=Math.max(0,totalPersons-gfPersons),rows=[];
  const optionsFor=mode=>pastaStockOptionsForIngredient(i.ingredient,true).filter(p=>mode==='gf'?isGlutenFreeProduct(p):!isGlutenFreeProduct(p));
  if(regularPersons>0){
    const ing={...i,qty:splitQty(i.qty,regularPersons,totalPersons,i.unit,i.ingredient)};
    const cov=stockCoverage(ing,prevFor('regular')?.stockProductId||prevFor('regular')?.regularStockProductId||'','regular');
    rows.push({mode:'regular',label:`Regulier · ${regularPersons} ${regularPersons===1?'persoon':'personen'}`,ingredient:ing,coverage:cov,options:optionsFor('regular'),shoppingSelected:prevFor('regular')?.shoppingSelected});
  }
  if(gfPersons>0){
    const ing={...i,qty:splitQty(i.qty,gfPersons,totalPersons,i.unit,i.ingredient)};
    const cov=stockCoverage(ing,prevFor('gf')?.stockProductId||prevFor('gf')?.gfStockProductId||'','gf');
    rows.push({mode:'gf',label:`Glutenvrij · ${gfPersons} ${gfPersons===1?'persoon':'personen'}`,ingredient:ing,coverage:cov,options:optionsFor('gf'),shoppingSelected:prevFor('gf')?.shoppingSelected});
  }
  return rows.map(row=>{
    const c=row.coverage,info=c.matched?(c.enough?c.label:`${c.label} · tekort ${[c.shortage?.qty,c.shortage?.unit].filter(Boolean).join(' ')}`):'Niet in huis';
    const checked=row.shoppingSelected!==false&&!c.enough;
    return `<div class="pasta-diet-row"><span class="order-ingredient-line">${esc([row.ingredient.qty,row.ingredient.unit,row.mode==='gf'?'glutenvrije '+row.ingredient.ingredient:row.ingredient.ingredient||'pasta'].filter(Boolean).join(' '))}</span>${row.options.length?`<details class="hc135-product"><summary>Product wijzigen</summary><select class="stock-alternative-select" data-pasta-split-choice="${n}:${row.mode}">${row.options.map(p=>{const rel=pastaVariantRelation(row.ingredient.ingredient,p);return `<option value="${esc(p.id)}" ${String(c.product?.id)===String(p.id)?'selected':''}>${esc(p.name)}${rel==='alternative'?' · alternatief':''} · ${p.status==='In huis'?`In huis: ${esc(stockAvailableLabel(p))}`:'Niet in huis'}</option>`}).join('')}</select></details>`:`<small class="stock-coverage missing">Geen ${row.mode==='gf'?'glutenvrije':'reguliere'} ${esc(pastaType(i.ingredient)||'pasta')} in voorraadbeheer</small>`}<small class="stock-coverage ${c.enough?'enough':c.matched?'partial':'missing'}">${esc(info)}</small>${true?`<label class="pasta-shopping-choice"><input type="checkbox" data-pasta-shopping="${n}:${row.mode}" ${checked?'checked':''} aria-label="Op boodschappenlijst"></label>`:''}</div>`
  }).join('')
}


function breadVariantCoverage(ingredient,options,preferredId=''){
  const candidates=(options||[]).filter(p=>p.status==='In huis');
  const product=candidates.find(p=>preferredId&&String(p.id)===String(preferredId))||candidates[0]||null;
  if(!product)return {matched:false,enough:false,label:'',product:null,shortage:null,matches:options||[],available:'',comparable:false};
  const available='aanwezig';
  return {matched:true,enough:true,label:'In huis',product,shortage:null,matches:options||[],available,comparable:false};
}
function breadSplitRows(i,n,oldRows,gfPersons,totalPersons){
  const prevFor=mode=>(Array.isArray(oldRows)?oldRows.find(x=>String(x.id)===`${n}-bread-${mode}`):null)||{};
  const regularPersons=Math.max(0,totalPersons-gfPersons),rows=[];
  const baseName=String(i.ingredient||'brood');
  if(regularPersons>0){
    const ing={...i,qty:splitQty(i.qty,regularPersons,totalPersons,i.unit,i.ingredient),ingredient:baseName.replace(/glutenvrije?|gluten[ -]?vrije?|\bgv\b/ig,'').trim()};
    const options=sensitiveBreadStockOptions(baseName,true).filter(p=>!isGlutenFreeProduct(p));
    const cov=breadVariantCoverage(ing,options,prevFor('regular')?.stockProductId||'');
    rows.push({mode:'regular',label:`Glutenvol · ${regularPersons} ${regularPersons===1?'persoon':'personen'}`,ingredient:ing,coverage:cov,options,shoppingSelected:prevFor('regular')?.shoppingSelected});
  }
  if(gfPersons>0){
    const gfName=explicitGlutenFree(baseName)?baseName:`glutenvrij ${baseName}`;
    const ing={...i,qty:splitQty(i.qty,gfPersons,totalPersons,i.unit,i.ingredient),ingredient:gfName};
    const options=sensitiveBreadStockOptions(baseName,true).filter(isGlutenFreeProduct);
    const cov=breadVariantCoverage(ing,options,prevFor('gf')?.stockProductId||'');
    rows.push({mode:'gf',label:`Glutenvrij · ${gfPersons} ${gfPersons===1?'persoon':'personen'}`,ingredient:ing,coverage:cov,options,shoppingSelected:prevFor('gf')?.shoppingSelected});
  }
  return rows.map(row=>{
    const c=row.coverage;
    const info=c.matched?(c.enough?c.label:`${c.label}${c.shortage?` · tekort ${[c.shortage.qty,c.shortage.unit].filter(Boolean).join(' ')}`:''}`):'Niet in huis';
    const checked=row.shoppingSelected!==false&&!c.enough;
    return `<div class="pasta-diet-row"><span class="order-ingredient-line">${esc([row.ingredient.qty,row.ingredient.unit,row.ingredient.ingredient].filter(Boolean).join(' '))}</span>${row.options.length?`<details class="hc135-product"><summary>Product wijzigen</summary><select class="stock-alternative-select" data-bread-split-choice="${n}:${row.mode}">${row.options.map(p=>`<option value="${esc(p.id)}" ${String(c.product?.id)===String(p.id)?'selected':''}>${esc(p.name)} · ${p.status==='In huis'?`In huis: ${esc([p.quantity,p.unit].filter(Boolean).join(' ')||'aanwezig')}`:'Niet in huis'}</option>`).join('')}</select></details><small class="stock-coverage ${c.enough?'enough':c.matched?'partial':'missing'}">${esc(info)}</small>`:`<small class="stock-coverage missing">Geen ${row.mode==='gf'?'glutenvrije':'glutenvolle'} variant in voorraadbeheer</small>`}${true?`<label class="pasta-shopping-choice"><input type="checkbox" data-bread-shopping="${n}:${row.mode}" ${checked?'checked':''} aria-label="Op boodschappenlijst"></label>`:''}</div>`;
  }).join('');
}

function subrecipePreview(linked,parentIndex,checked){if(!linked||!checked)return '';const sub=scaledRecipe(linked,linked.servings);return `<div class="subrecipe-plan-preview"><small>Ingrediënten voor ${esc(linked.title)}</small>${(sub.ingredients||[]).map((si,j)=>{const sc=stockCoverage(si),info=sc.matched?(sc.enough?sc.label:`${sc.label}${sc.shortage?` · tekort ${[sc.shortage.qty,sc.shortage.unit].filter(Boolean).join(' ')}`:''}`):'Niet in huis';return `<label class="subrecipe-plan-row ${sc.enough?'in-stock':''}"><input type="checkbox" data-sub-shopping="${parentIndex}:${j}" ><span><span>${esc([si.qty,si.unit,si.ingredient].filter(Boolean).join(' '))}</span><small class="stock-coverage ${sc.enough?'enough':sc.matched?'partial':'missing'}">${esc(info)}</small></span></label>`}).join('')}</div>`} 
function stockCheckWeek(week){return week===isoWeekKey(new Date())||week===upcomingWeekKey()}
function plannerOrderRows(shown,existing,week,gfPersons=1){
  
  const old=existing?.ingredients||[],total=Math.max(1,Number(shown.servings)||1);
  return `<div class="recipe-order-box"><h4>Voorraad & boodschappen</h4><label><input type="checkbox" data-hc106-picnic ${existing?.hc103Picnic||old.some(x=>x.ordered)?'checked':''}> Bestellen bij Picnic</label><div class="recipe-order-list">${(shown.ingredients||[]).map((i,n)=>{if(isPastaIngredient(i.ingredient)&&hc133Split(i)){return `<div class="recipe-order-row pasta-split"><span class="pasta-split-wrap"><span class="order-ingredient-line">${esc([i.qty,i.unit,i.ingredient||'Pasta'].filter(Boolean).join(' '))}</span>${pastaSplitRows(i,n,old,gfPersons,total)}</span></div>`}if(hc133Other(i)&&gfPersons>0){return `<div class="recipe-order-row pasta-split"><span class="pasta-split-wrap"><span class="order-ingredient-line">${esc([i.qty,i.unit,i.ingredient||'Brood'].filter(Boolean).join(' '))}</span>${breadSplitRows(i,n,old,gfPersons,total)}</span></div>`}const prev=old.find(x=>String(x.id)===String(n)),coverage=stockCoverage(i),disabled=coverage.enough?'disabled':'',info=coverage.matched?(coverage.enough?coverage.label:`${coverage.label} · tekort ${[coverage.shortage?.qty,coverage.shortage?.unit].filter(Boolean).join(' ')}`):'Niet in huis';const linked=linkedRecipeForIngredient(i);return `<div class="recipe-order-row hc106-normal"><input type="checkbox" data-plan-ordered="${n}" ${prev?.shoppingSelected&&!prev?.ordered?'checked':''}><span><span class="order-ingredient-line">${esc([i.qty,i.unit,i.ingredient||'Ingrediënt'].filter(Boolean).join(' '))}</span><small class="stock-coverage ${coverage.enough?'enough':coverage.matched?'partial':'missing'}">${esc(info)}</small>${linked&&!coverage.enough?`<label class="make-subrecipe-choice"><input type="checkbox" data-make-subrecipe="${n}" ${prev?.makeSubrecipe?'checked':''}> Zelf maken: ${esc(linked.title)}</label>${subrecipePreview(linked,n,Boolean(prev?.makeSubrecipe))}`:''}</span></div>`}).join('')}</div></div>`
}
function hc106BindPlanner(root,shown,existing,gf){
 const picnic=root.querySelector('[data-hc106-picnic]');if(!picnic)return;
 const old=existing?.ingredients||[];
 function bind(){root.querySelectorAll('[data-plan-ordered],[data-pasta-shopping],[data-bread-shopping],[data-sub-shopping]').forEach(cb=>{
 const normal=cb.hasAttribute('data-plan-ordered'),sub=cb.hasAttribute('data-sub-shopping'),bread=cb.hasAttribute('data-bread-shopping');
 const raw=cb.dataset.planOrdered??cb.dataset.subShopping??cb.dataset.breadShopping??cb.dataset.pastaShopping;
 const [n,mode]=raw.split(':');const row=cb.closest(normal?'.recipe-order-row':sub?'.subrecipe-plan-row':'.pasta-diet-row');if(!row||row.dataset.hc106Id)return;
 const id=normal?n:sub?`${n}-sub-${mode}`:bread?`${n}-bread-${mode}`:`${n}-${mode}`;row.dataset.hc106Id=id;
 const prev=old.find(x=>String(x.id)===id);row.dataset.ordered=prev?.ordered?'1':'0';row.dataset.previousBuy=prev?.hc103PreviousBuy?'1':'0';cb.checked=prev?!!prev.shoppingSelected&&!prev.ordered:cb.checked;cb.disabled=!!prev?.ordered;
 const info=row.querySelector('.stock-coverage');const stock=document.createElement('button');stock.type='button';stock.className='hc103-stock stock-coverage';stock.textContent=info?.classList.contains('enough')?'In huis':'Geen voorraad';if(info)info.replaceWith(stock);else row.append(stock);
 const p=document.createElement('button');p.type='button';p.textContent='P';p.className='hc103-p';row.append(p);
 function draw(){p.hidden=!picnic.checked;p.classList.toggle('ordered',row.dataset.ordered==='1');p.setAttribute('aria-pressed',String(row.dataset.ordered==='1'));cb.disabled=row.dataset.ordered==='1'}
 p.onclick=()=>{if(row.dataset.ordered==='1'){row.dataset.ordered='0';cb.checked=row.dataset.previousBuy==='1'}else{row.dataset.previousBuy=cb.checked?'1':'0';row.dataset.ordered='1';cb.checked=false}draw()};
 stock.onclick=()=>{let ing=shown.ingredients[Number(n)];if(sub){const linked=linkedRecipeForIngredient(ing);ing=linked&&scaledRecipe(linked,linked.servings).ingredients[Number(mode)]}if(!ing)return;let name=ing.ingredient;const sel=row.querySelector('select');if(!normal&&!sub&&mode==='gf')name=explicitGlutenFree(name)?name:'glutenvrij '+name;const products=stockProducts();let product=products.find(x=>String(x.id)===String(row.dataset.stockId||sel?.value||ing.stockProductId||'')&&x.stockRole!=='hidden'&&!x.temporary&&!x.stockExcluded);if(!product)product=products.find(x=>x.stockRole!=='hidden'&&!x.temporary&&!x.stockExcluded&&ingredientMatchesProduct(name,x)&&((normal||sub)||isGlutenFreeProduct(x)===(mode==='gf')));if(!product){product={id:crypto.randomUUID(),name,category:'Overig',quantity:'',unit:'',status:'Niet in huis',shopping:false,done:false,stockRole:'meal',weeklyStock:false};products.push(product)}product.status=product.status==='In huis'?'Niet in huis':'In huis';product.inventoryUpdatedAt=Date.now();row.dataset.stockId=product.id;stock.textContent=product.status==='In huis'?'In huis':'Geen voorraad';if(product.status==='In huis')cb.checked=false;hc1476SaveRecipeStock(products);window.dispatchEvent(new Event('huize-chaos-products-changed'));scheduleSync()};draw();
 });}
 picnic.onchange=()=>{root.querySelectorAll('[data-hc106-id]').forEach(row=>{const p=row.querySelector('.hc103-p');if(!picnic.checked&&row.dataset.ordered==='1')p.click();p.hidden=!picnic.checked})};bind();root.onchange=e=>{if(e.target.matches('[data-make-subrecipe]'))bind()};
}
function showWeekPlanner(r,preferredWeek='',preferredGf=null){
  if(!['Avondeten','Snaaimomentjes'].includes(mealKind(r))){showPersonalMealPlanner(r,preferredWeek);return;}
  detail.querySelector('.recipe-week-picker')?.remove();
  const box=document.createElement('div');box.className='panel recipe-week-picker';
  const shown=scaledRecipe(r),plans=recipeWeekPlans();
  box.innerHTML=`<h3>Plan voor week</h3><p>Geen dag nodig. De ingrediënten voor ${esc(displayServings||r.servings||'?')} personen verschijnen alleen op de boodschappenlijst van deze week.</p><select id="recipePlanWeek">${weekOptions()}</select><label class="gf-person-control">Glutenvrij <input id="gfPersons" type="number" min="0" max="${Math.max(1,Number(shown.servings)||1)}" value="1"> van ${esc(shown.servings||1)} personen</label><div id="recipePlanOrdered"></div><div class="actions"><button class="btn primary" id="saveRecipeWeek">Inplannen</button></div>`;
  detail.appendChild(box);
  const select=box.querySelector('#recipePlanWeek'),orderedBox=box.querySelector('#recipePlanOrdered'),gfInput=box.querySelector('#gfPersons');
  if(preferredWeek&&[...select.options].some(o=>o.value===preferredWeek))select.value=preferredWeek;if(preferredGf!==null&&preferredGf!==undefined){gfInput.value=preferredGf;gfInput.dataset.touched='1'}
  const refreshOrdered=()=>{
    const week=select.value,existing=plans.find(x=>String(x.recipeId)===String(r.id)&&x.week===week);
    if(existing?.gfPersons!=null&&!gfInput.dataset.touched)gfInput.value=existing.gfPersons;const gfPersons=Math.max(0,Math.min(Number(shown.servings)||1,Number(gfInput.value)||0));orderedBox.innerHTML=plannerOrderRows(shown,existing,week,gfPersons);
    orderedBox.querySelectorAll('[data-stock-choice]').forEach(choice=>choice.addEventListener('change',()=>{
      const n=Number(choice.dataset.stockChoice),ingredient=shown.ingredients?.[n];if(!ingredient)return;
      const coverage=stockCoverage(ingredient,choice.value),row=choice.closest('.recipe-order-row'),info=row?.querySelector('.stock-coverage'),cb=row?.querySelector('[data-plan-ordered]');
      if(info){info.textContent=coverage.matched?(coverage.enough?coverage.label:`${coverage.label}${coverage.shortage?` · tekort ${[coverage.shortage.qty,coverage.shortage.unit].filter(Boolean).join(' ')}`:''}`):'Niet in huis';info.className=`${info.tagName==='BUTTON'?'hc103-stock ':''}stock-coverage ${coverage.enough?'enough':coverage.matched?'partial':'missing'}`;if(info.tagName==='BUTTON')info.textContent=coverage.enough?'In huis':'Geen voorraad'}
      row?.classList.toggle('in-stock',Boolean(coverage.enough));if(cb){cb.disabled=Boolean(coverage.enough);if(coverage.enough)cb.checked=false}
    }));
    orderedBox.querySelectorAll('[data-make-subrecipe]').forEach(cb=>cb.addEventListener('change',()=>{const n=Number(cb.dataset.makeSubrecipe),linked=linkedRecipeForIngredient(shown.ingredients?.[n]),holder=cb.closest('.recipe-order-row')?.querySelector('span');holder?.querySelector('.subrecipe-plan-preview')?.remove();if(cb.checked&&linked)holder?.insertAdjacentHTML('beforeend',subrecipePreview(linked,n,true))}));
    orderedBox.querySelectorAll('[data-pasta-split-choice]').forEach(choice=>choice.addEventListener('change',()=>{const [idx,mode]=String(choice.dataset.pastaSplitChoice).split(':'),ingredient=shown.ingredients?.[Number(idx)];if(!ingredient)return;const count=mode==='gf'?gfPersons:Math.max(0,(Number(shown.servings)||1)-gfPersons),total=Math.max(1,Number(shown.servings)||1),ing={...ingredient,qty:splitQty(ingredient.qty,count,total,ingredient.unit,ingredient.ingredient)},coverage=stockCoverage(ing,choice.value,mode),row=choice.closest('.pasta-diet-row'),info=row?.querySelector('.stock-coverage'),shopping=row?.querySelector('[data-pasta-shopping]');if(info){info.textContent=coverage.matched?(coverage.enough?coverage.label:`${coverage.label}${coverage.shortage?` · tekort ${[coverage.shortage.qty,coverage.shortage.unit].filter(Boolean).join(' ')}`:''}`):'Niet in huis';info.className=`${info.tagName==='BUTTON'?'hc103-stock ':''}stock-coverage ${coverage.enough?'enough':coverage.matched?'partial':'missing'}`;if(info.tagName==='BUTTON')info.textContent=coverage.enough?'In huis':'Geen voorraad'}if(shopping){shopping.closest('.pasta-shopping-choice').style.display='flex'}}));
    orderedBox.querySelectorAll('[data-bread-split-choice]').forEach(choice=>choice.addEventListener('change',()=>{
      const [idx,mode]=String(choice.dataset.breadSplitChoice).split(':'),ingredient=shown.ingredients?.[Number(idx)];if(!ingredient)return;
      const count=mode==='gf'?gfPersons:Math.max(0,(Number(shown.servings)||1)-gfPersons),total=Math.max(1,Number(shown.servings)||1);
      const name=mode==='gf'?(explicitGlutenFree(ingredient.ingredient)?ingredient.ingredient:`glutenvrij ${ingredient.ingredient}`):String(ingredient.ingredient||'').replace(/glutenvrije?|gluten[ -]?vrije?|\bgv\b/ig,'').trim();
      const ing={...ingredient,ingredient:name,qty:splitQty(ingredient.qty,count,total,ingredient.unit,ingredient.ingredient)};
      const options=sensitiveBreadStockOptions(ingredient.ingredient,true).filter(p=>mode==='gf'?isGlutenFreeProduct(p):!isGlutenFreeProduct(p));
      const coverage=breadVariantCoverage(ing,options,choice.value),row=choice.closest('.pasta-diet-row'),info=row?.querySelector('.stock-coverage'),shopping=row?.querySelector('[data-bread-shopping]');
      if(info){info.textContent=coverage.matched?(coverage.enough?coverage.label:`${coverage.label}${coverage.shortage?` · tekort ${[coverage.shortage.qty,coverage.shortage.unit].filter(Boolean).join(' ')}`:''}`):'Niet in huis';info.className=`${info.tagName==='BUTTON'?'hc103-stock ':''}stock-coverage ${coverage.enough?'enough':coverage.matched?'partial':'missing'}`;if(info.tagName==='BUTTON')info.textContent=coverage.enough?'In huis':'Geen voorraad'}
      if(shopping){shopping.closest('.pasta-shopping-choice').style.display='flex'}
    }));
    hc106BindPlanner(orderedBox,shown,existing,gfPersons);
  };
  select.addEventListener('change',refreshOrdered);gfInput.addEventListener('input',()=>{gfInput.dataset.touched='1';refreshOrdered()});gfInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();gfInput.blur();refreshOrdered()}});refreshOrdered();
  box.querySelector('#saveRecipeWeek').onclick=()=>{const week=select.value,existing=plans.find(x=>String(x.recipeId)===String(r.id)&&x.week===week),old=existing?.ingredients||[],gfPersons=Math.max(0,Math.min(Number(shown.servings)||1,Number(gfInput.value)||0)),total=Math.max(1,Number(shown.servings)||1),planned=[];(shown.ingredients||[]).forEach((i,n)=>{if(isPastaIngredient(i.ingredient)&&hc133Split(i)){const reg=total-gfPersons;[['regular',reg,i.ingredient||'pasta'],['gf',gfPersons,`glutenvrije ${i.ingredient||'pasta'}`]].forEach(([mode,count,name])=>{if(!count)return;const ing={...i,qty:splitQty(i.qty,count,total,i.unit,i.ingredient)},sel=box.querySelector(`[data-pasta-split-choice=\"${n}:${mode}\"]`),cov=stockCoverage(ing,sel?.value||'',mode);const shoppingSelected=Boolean(box.querySelector(`[data-pasta-shopping=\"${n}:${mode}\"]`)?.checked);planned.push({id:`${n}-${mode}`,qty:ing.qty||'',unit:i.unit||'',ingredient:cov.product?.name||name,memo:i.memo||'',done:false,ordered:false,shoppingSelected,stockEnough:Boolean(cov.enough),stockProductId:cov.product?.id??'',stockLabel:cov.matched?cov.label:'',shoppingQty:cov.shortage?[cov.shortage.qty,cov.shortage.unit].filter(Boolean).join(' '):'',store:cov.product?.store||'',category:cov.product?.category||''})});return}if(hc133Other(i)&&gfPersons>0){const reg=total-gfPersons;[['regular',reg],['gf',gfPersons]].forEach(([mode,count])=>{if(!count)return;const name=mode==='gf'?`glutenvrij ${i.ingredient}`:i.ingredient,ing={...i,ingredient:name,qty:splitQty(i.qty,count,total,i.unit,i.ingredient)},sel=box.querySelector(`[data-bread-split-choice=\"${n}:${mode}\"]`),options=sensitiveBreadStockOptions(i.ingredient,true).filter(p=>mode==='gf'?isGlutenFreeProduct(p):!isGlutenFreeProduct(p)),cov=breadVariantCoverage(ing,options,sel?.value||''),shoppingSelected=Boolean(box.querySelector(`[data-bread-shopping=\"${n}:${mode}\"]`)?.checked);planned.push({id:`${n}-bread-${mode}`,qty:ing.qty||'',unit:i.unit||'',ingredient:cov.product?.name||name,memo:i.memo||'',done:false,ordered:false,shoppingSelected,stockEnough:Boolean(cov.enough),stockProductId:cov.product?.id??'',stockLabel:cov.matched?cov.label:'',shoppingQty:cov.enough?'':(cov.shortage?[cov.shortage.qty,cov.shortage.unit].filter(Boolean).join(' '):[ing.qty,ing.unit].filter(Boolean).join(' ')),store:cov.product?.store||'',category:cov.product?.category||''})});return}const coverage=stockCoverage(i),ordered=stockCheckWeek(week)?Boolean(box.querySelector(`[data-plan-ordered=\"${n}\"]`)?.checked):false,makeSubrecipe=Boolean(box.querySelector(`[data-make-subrecipe=\"${n}\"]`)?.checked),linked=linkedRecipeForIngredient(i);if(makeSubrecipe&&linked){const sub=scaledRecipe(linked,linked.servings);(sub.ingredients||[]).forEach((si,j)=>{const sc=stockCoverage(si),subShopping=box.querySelector(`[data-sub-shopping=\"${n}:${j}\"]`);const oldSub=old.find(x=>String(x.id)===`${n}-sub-${j}`)||{};planned.push({id:`${n}-sub-${j}`,qty:si.qty||'',unit:si.unit||'',ingredient:si.ingredient||'',memo:`Voor zelfgemaakte ${i.ingredient||'component'}${si.memo?' · '+si.memo:''}`,done:false,ordered:false,shoppingSelected:oldSub.shoppingSelected,shoppingRemovedAt:oldSub.shoppingRemovedAt,makeSubrecipe:true,parentIngredient:i.ingredient||'',subRecipeId:String(linked.id),stockEnough:Boolean(sc.enough),stockProductId:sc.product?.id??'',stockLabel:sc.matched?sc.label:'',shoppingQty:sc.shortage?[sc.shortage.qty,sc.shortage.unit].filter(Boolean).join(' '):'',store:sc.product?.store||'',category:sc.product?.category||''})})}else planned.push({id:String(n),qty:i.qty||'',unit:i.unit||'',ingredient:i.ingredient||'',memo:i.memo||'',done:old[n]?.done||false,ordered,shoppingSelected:old[n]?.shoppingSelected,shoppingRemovedAt:old[n]?.shoppingRemovedAt,makeSubrecipe:false,linkedRecipeId:i.linkedRecipeId||'',stockEnough:Boolean(coverage.enough),stockProductId:coverage.product?.id??'',stockLabel:coverage.matched?coverage.label:'',shoppingQty:coverage.shortage?[coverage.shortage.qty,coverage.shortage.unit].filter(Boolean).join(' '):'',store:coverage.product?.store||'',category:coverage.product?.category||''})});planned.forEach(i=>{const row=orderedBox.querySelector(`[data-hc106-id="${CSS.escape(String(i.id))}"]`);if(!row)return;const cb=row.querySelector('[data-plan-ordered],[data-pasta-shopping],[data-bread-shopping],[data-sub-shopping]');i.ordered=row.dataset.ordered==='1';i.shoppingSelected=!!cb?.checked&&!i.ordered;i.hc103ExplicitBuy=i.shoppingSelected;i.hc103PreviousBuy=row.dataset.previousBuy==='1';i.shoppingQty=i.shoppingSelected?[i.qty,i.unit].filter(Boolean).join(' '):'';if(row.dataset.stockId)i.stockProductId=row.dataset.stockId;});const plan={id:existing?.id||String(Date.now()),recipeId:String(r.id),title:r.title,week,servings:shown.servings||r.servings||'',gfPersons,ingredients:planned,hc103Picnic:!!orderedBox.querySelector('[data-hc106-picnic]')?.checked};if(existing)Object.assign(existing,plan);else plans.push(plan);saveRecipeWeekPlans(plans,existing||plan);box.remove()}
}
const _showViewWeek=showView;showView=function(view){_showViewWeek(view);if(view==='ingredients'&&edited)ensureRecipeActions()};

// V1.3.116 - Weekmenu-overzicht: recepten per week bekijken, verplaatsen en verwijderen
const weekMenuPanel=document.querySelector('#weekMenuPanel');
const recipeLibraryPanel=document.querySelector('#recipeLibraryPanel');
const showWeekMenuButton=document.querySelector('#showWeekMenu');
const showRecipesButton=document.querySelector('#showRecipes');
const weekMenuList=document.querySelector('#weekMenuList');
const weekMenuTitle=document.querySelector('#weekMenuTitle');
const expandedWeekPlans=new Set(JSON.parse(sessionStorage.getItem("hc104-expanded")||"[]"));
const weekGatherChecks=new Map();
const WEEK_MENU_SELECTED_KEY='huize-chaos-weekmenu-selected-v1';
let selectedMenuWeek=hc1473RecipeResume&&/^\d{4}-W\d{2}$/.test(hc1473RecipeState.week||"")?hc1473RecipeState.week:isoWeekKey(new Date());

function weekMondayFromKey(key){
  const m=String(key||'').match(/^(\d{4})-W(\d{2})$/);if(!m)return new Date();
  const year=Number(m[1]),week=Number(m[2]);
  const jan4=new Date(Date.UTC(year,0,4));
  const jan4Day=jan4.getUTCDay()||7;
  const monday=new Date(jan4);monday.setUTCDate(jan4.getUTCDate()-(jan4Day-1)+(week-1)*7);
  return monday;
}
function shiftMenuWeek(key,amount){const d=weekMondayFromKey(key);d.setUTCDate(d.getUTCDate()+amount*7);return isoWeekKey(new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()))}
function weekNumberLabel(key){const m=String(key).match(/^(\d{4})-W(\d{2})$/);return m?`Week ${Number(m[2])} · ${m[1]}`:'Week'}
function menuWeekOptions(selected){let out=[];for(let i=-8;i<=24;i++){const k=shiftMenuWeek(selectedMenuWeek,i);out.push(`<option value="${k}" ${k===selected?'selected':''}>${esc(weekNumberLabel(k))}</option>`)}return out.join('')}
function saveRecipeWeekPlans(plans,changedPlan=null){if(changedPlan)changedPlan.changedAt=Date.now();localStorage.setItem(RECIPE_WEEK_KEY,JSON.stringify(plans));window.dispatchEvent(new Event('huize-chaos-recipe-weeks-changed'));scheduleSync()}

function weekDateKeys(key){const monday=weekMondayFromKey(key),out=[];for(let i=0;i<7;i++){const d=new Date(monday);d.setUTCDate(monday.getUTCDate()+i);out.push(d.toISOString().slice(0,10))}return out}
function plannerEntries(){try{const x=JSON.parse(localStorage.getItem('huizeChaosPlannerV130')||'[]');return Array.isArray(x)?x:[]}catch(_){return[]}}
function lateShiftsForWeek(key){const dates=new Set(weekDateKeys(key));return plannerEntries().filter(x=>x.category==='work'&&dates.has(x.date)&&(/avond/i.test(x.title||'')||Number(String(x.time||'').slice(0,2))>=14)).sort((a,b)=>a.date.localeCompare(b.date))}
function variationTypeLabel(r){
  const type=recipeType(r);
  return ({
    'Pastagerecht':'Pasta','Rijstgerecht':'Rijst','Noedelgerecht':'Noedels','Aardappelgerecht':'Aardappel',
    'Bowl':'Bowl','Wrap / tortilla':'Wrap/Tex-Mex','Ovenschotel':'Ovenschotel','Stoofgerecht':'Stoof',
    'Curry':'Curry','Soep':'Soep/brood','Salade':'Salade','Pizza / plaatgerecht':'Pizza/plaat',
    'Broodgerecht':'Brood','Stamppot':'Stamppot','Eenpansgerecht':'Eenpans'
  })[type]||'';
}
function variationMainLabel(r){const main=recipeMainIngredient(r);return main==='Anders'?'':main}
function variationWarning(types,mains){
  const typeNames={Pasta:'pastamaaltijden',Rijst:'rijstmaaltijden',Noedels:'noedelmaaltijden','Wrap/Tex-Mex':'wraps/Tex-Mex-maaltijden','Soep/brood':'soep-/broodmaaltijden',Aardappel:'aardappelmaaltijden',Ovenschotel:'ovenschotels',Bowl:'bowls',Stoof:'stoofgerechten',Curry:'currymaaltijden',Salade:'salades','Pizza/plaat':'pizza-/plaatgerechten',Brood:'broodmaaltijden',Stamppot:'stamppotten',Eenpans:'eenpansgerechten'};
  const repeatedType=Object.entries(types).find(([,count])=>count>=3);
  if(repeatedType)return `Je hebt al ${repeatedType[1]} ${typeNames[repeatedType[0]]||repeatedType[0].toLowerCase()} gekozen.`;
  const repeatedMain=Object.entries(mains).find(([,count])=>count>=3);
  if(repeatedMain)return `Je hebt al ${repeatedMain[1]} maaltijden met ${repeatedMain[0].toLowerCase()} gekozen.`;
  return '';
}
function hutselOpenItems(){try{const x=JSON.parse(localStorage.getItem('household-hutsel-v1')||'[]');return Array.isArray(x)?x:[]}catch(_){return[]}}
function suggestionRecipes(plans,lates){
 const ids=new Set(recipeWeekPlans().filter(p=>p.week===shiftMenuWeek(selectedMenuWeek,-4)).map(p=>String(p.recipeId)));
 const selected=new Set(plans.map(p=>String(p.recipeId)));
 return {repeat:allRecipes().filter(r=>mealKind(r)==='Avondeten'&&r.hc103Repeat&&ids.has(String(r.id))&&!selected.has(String(r.id))),freezer:[],fresh:[],fit:[],old:[],frequent:[]};
}
function quickAddRecipeToWeek(r){
  if(r&&!['Avondeten','Snaaimomentjes'].includes(mealKind(r))){openRecipe(r.id);showPersonalMealPlanner(r,selectedMenuWeek);return;}
  if(!r)return;const plans=recipeWeekPlans();if(plans.some(p=>p.week===selectedMenuWeek&&String(p.recipeId)===String(r.id)))return;
  const servings=String(Math.max(1,Number(r.servings)||4)),shown=scaledRecipe(r,servings),gfPersons=Math.min(1,Number(servings)||1);
  const planned=(shown.ingredients||[]).map((i,n)=>{const coverage=stockCoverage(i,i.stockProductId||'',/glutenvrij/i.test(i.ingredient)?'gf':'');return {id:String(n),qty:i.qty||'',unit:i.unit||'',ingredient:i.ingredient||'',memo:i.memo||'',done:false,ordered:false,stockEnough:Boolean(coverage.enough),stockProductId:coverage.product?.id??'',stockLabel:coverage.matched?coverage.label:'',shoppingQty:coverage.enough?'':(coverage.shortage?[coverage.shortage.qty,coverage.shortage.unit].filter(Boolean).join(' '):[i.qty,i.unit].filter(Boolean).join(' ')),store:coverage.product?.store||'',category:coverage.product?.category||''}});
  const plan={id:crypto.randomUUID(),recipeId:String(r.id),title:r.title,mealKind:mealKind(r),week:selectedMenuWeek,servings,gfPersons,ingredients:planned};plans.push(plan);saveRecipeWeekPlans(plans,plan);renderWeekMenu();
}
// HC122: een voorstel vult alleen vrije plaatsen; bestaande bestellingen blijven staan.
function hc122Ingredients(r,persons=4){return (scaledRecipe(r,persons).ingredients||[]).flatMap((i,n)=>hc133PlanRows(i,n,persons,persons,[]))}
function hc133PlanRows(i,n,total,gf,previous=[]){const split=gf>0&&hc133Split(i),other=hc133Other(i);return (split?[['regular',total-gf],['gf',gf]]:[['',total]]).filter(([,count])=>count>0).map(([mode,count])=>{const id=String(n)+(mode?(other?'-bread-':'-')+mode:''),old=previous.find(x=>String(x.id)===id)||{},ing={...i,ingredient:mode==='gf'?'glutenvrij '+i.ingredient:i.ingredient,qty:split?splitQty(i.qty,count,total,i.unit,i.ingredient):i.qty};const c=split&&other?breadVariantCoverage(ing,sensitiveBreadStockOptions(i.ingredient,true).filter(p=>mode==='gf'?isGlutenFreeProduct(p):!isGlutenFreeProduct(p)),old.stockProductId):stockCoverage(ing,old.stockProductId||i.stockProductId||'',mode||(explicitGlutenFree(ing.ingredient)?'gf':''));return {...old,id,ingredient:c.product?.name||ing.ingredient,qty:ing.qty||'',unit:ing.unit||'',memo:i.memo||'',done:!!old.done,ordered:!!old.ordered,shoppingSelected:old.shoppingSelected??!c.enough,stockEnough:!!c.enough,stockProductId:c.product?.id||'',stockLabel:c.label||'',shoppingQty:c.enough?'':[ing.qty,ing.unit].filter(Boolean).join(' '),store:c.product?.store||'',category:c.product?.category||''}})}
function hc124Eligible(r){if(!r)return false;let picnic=/^picnic$/i.test(String(r.source||'').trim());try{const h=new URL(r.sourceUrl).hostname;picnic=picnic||/(^|\.)picnic\.(app|nl|com|de|fr)$/i.test(h)}catch(_){}const t=String(r.title||'').trim();return picnic&&mealKind(r)==='Avondeten'&&r.ingredients?.length>=3&&Number(r.servings)>0&&metaFor(r.id).hc118Rating!=='no'&&recipeType(r)!=='Soep'&&!/^(friet|patat|kruidenmix(?:en)?|pizzatwisters?|pizza[ -]?twisters?|zelfgemaakte verse pasta|huzarensalade|basisrecept|dressing|saus|marinade|dip|bouillon)\b/i.test(t)&&! /^(bijgerecht|basisrecept|saus|dressing|kruidenmix|dessert|voorgerecht)$/i.test(String(r.type||r.category||''))}
function hc122Pick(all,week,exclude=[]){const current=all.filter(p=>p.week===week&&hc91Kind(p)==='Avondeten');const used=new Set([...current.map(p=>String(p.recipeId)),...exclude]);const recent=new Set(all.filter(p=>p.week<week&&p.week>=shiftMenuWeek(week,-3)).map(p=>String(p.recipeId)));const pool=allRecipes().filter(r=>hc124Eligible(r)&&!used.has(String(r.id)));const score=r=>variationScore(r,current.filter(p=>!exclude.includes(String(p.recipeId)))).score-(recent.has(String(r.id))?20:0)+(metaFor(r.id).hc118Rating==='yes'||r.hc103Repeat?2:0)+recipeStockFit(r).ratio*2+(r.cost&&Number.isFinite(Number(r.cost))?Math.max(0,3-Number(r.cost)):0);return pool.map(r=>({r,score:score(r)})).sort((a,b)=>b.score-a.score||String(a.r.id).localeCompare(String(b.r.id)))[0]?.r}
function hc122Plan(r,date,persons=4){return {id:crypto.randomUUID(),recipeId:String(r.id),title:r.title,mealKind:'Avondeten',week:selectedMenuWeek,servings:String(persons),gfPersons:persons,ingredients:hc122Ingredients(r,persons),hc122Date:date,hc122Auto:true,changedAt:Date.now()}}
let hc125Swap=null;
function hc125Date(p){return p.hc122Date||p.mealDate||''}
function hc125SetDate(p,date){p.hc122Date=date;p.mealDate=date;p.changedAt=Date.now()}
function hc125Assign(current,dates){const occupied=new Set();const pending=[];for(const p of current){const d=hc125Date(p);if(dates.includes(d)&&!occupied.has(d))occupied.add(d);else pending.push(p)}const free=dates.filter(d=>!occupied.has(d));for(const p of pending){if(!free.length)break;hc125SetDate(p,free.shift())}return free}
function hc126Skipped(all,date){return all.some(p=>p.hc126Skip&&p.week===selectedMenuWeek&&p.mealDate===date)}
function hc126Dates(all){return weekDateKeys(selectedMenuWeek).filter((d,i)=>![2,5].includes(i)&&!hc126Skipped(all,d))}
function hc126Toggle(date){const all=recipeWeekPlans(),marker=all.find(p=>p.hc126Skip&&p.week===selectedMenuWeek&&p.mealDate===date);if(marker){const deleted=recipeWeekDeleted();deleted[String(marker.id)]=Date.now();saveRecipeWeekDeleted(deleted);saveRecipeWeekPlans(all.filter(p=>p!==marker));}else{const meals=all.filter(p=>p.week===selectedMenuWeek&&hc91Kind(p)==='Avondeten'&&hc125Date(p)===date);if(meals.length&&!confirm('Geplande maaltijd verwijderen? Reeds gekochte boodschappen blijven gekocht.'))return;const deleted=recipeWeekDeleted();for(const p of meals)deleted[String(p.id)]=Date.now();saveRecipeWeekDeleted(deleted);saveRecipeWeekPlans([...all.filter(p=>!meals.includes(p)),{id:crypto.randomUUID(),week:selectedMenuWeek,mealDate:date,mealKind:'Geen maaltijd',title:'Geen maaltijd',hc126Skip:true,ingredients:[],changedAt:Date.now()}]);}renderWeekMenu()}
function hc126Place(id,date){const all=recipeWeekPlans(),p=all.find(p=>String(p.id)===id&&p.week===selectedMenuWeek&&hc91Kind(p)==='Avondeten');if(!p||!hc126Dates(all).includes(date))return;const q=all.find(q=>q!==p&&q.week===selectedMenuWeek&&hc91Kind(q)==='Avondeten'&&hc125Date(q)===date);if(q)return;hc125SetDate(p,date);saveRecipeWeekPlans(all);renderWeekMenu()}
function hc122Fill(){const all=recipeWeekPlans(),current=all.filter(p=>p.week===selectedMenuWeek&&hc91Kind(p)==='Avondeten');const dates=hc126Dates(all);const free=hc125Assign(current,dates);let missing=0;for(const date of free){const r=hc122Pick(all,selectedMenuWeek);if(!r){missing++;continue}all.push(hc122Plan(r,date))}hc125Swap=null;saveRecipeWeekPlans(all);renderWeekMenu();if(missing)alert('Niet genoeg geschikte Picnic-recepten om alle dagen te vullen.');}
function hc125Ruil(id){const all=recipeWeekPlans(),dates=weekDateKeys(selectedMenuWeek).filter((_,i)=>![2,5].includes(i));const find=id=>all.find(p=>String(p.id)===String(id)&&p.week===selectedMenuWeek&&hc91Kind(p)==='Avondeten'&&dates.includes(hc125Date(p)));const p=find(id);if(!p)return;const q=hc125Swap?.week===selectedMenuWeek?find(hc125Swap.id):null;if(!q){hc125Swap={week:selectedMenuWeek,id:String(id)};renderWeekMenu();return}hc125Swap=null;if(p!==q){const d=hc125Date(p),e=hc125Date(q);hc125SetDate(p,e);hc125SetDate(q,d);saveRecipeWeekPlans(all)}renderWeekMenu()}
function hc122Replace(id){const all=recipeWeekPlans(),p=all.find(x=>String(x.id)===String(id));if(!p)return;if(p.cooked||p.ingredients?.some(i=>i.ordered||i.done)){alert('Dit gerecht is al bereid of besteld. Wijzig het zo nodig handmatig.');return}const r=hc122Pick(all,p.week,[String(p.recipeId)]);if(!r){alert('Geen ander geschikt Picnic-recept gevonden.');return}const next=hc122Plan(r,p.mealDate||p.hc122Date,Number(p.servings)||4);next.week=p.week;next.id=p.id;if(p.mealDate)next.mealDate=p.mealDate;if(p.mealSlot)next.mealSlot=p.mealSlot;expandedWeekPlans.delete(String(p.id));saveRecipeWeekPlans(all.map(x=>x===p?next:x),next);renderWeekMenu()}

function renderWeekContext(plans){
  const box=document.querySelector('#weekMenuContext');if(!box)return;
  const lates=lateShiftsForWeek(selectedMenuWeek),hutsel=hutselOpenItems(),types={'Snelle maaltijd':1,'Soep/brood':1},mains={};
  plans.forEach(p=>{const r=getRecipe(p.recipeId)||p,type=variationTypeLabel(r),main=variationMainLabel(r);if(type)types[type]=(types[type]||0)+1;if(main)mains[main]=(mains[main]||0)+1});
  const dayFmt=d=>new Intl.DateTimeFormat('nl-NL',{weekday:'short',day:'numeric',month:'short'}).format(new Date(d+'T12:00:00'));
  const typeSummary=Object.entries(types).map(([k,v])=>`${k} ${v}`).join(' · '),mainSummary=Object.entries(mains).map(([k,v])=>`${k} ${v}`).join(' · '),warning=variationWarning(types,mains),sug=suggestionRecipes(plans,lates);
  const summary=`<span>${esc(typeSummary)}</span>${mainSummary?`<span>${esc(mainSummary)}</span>`:''}${warning?`<small class="week-variation-warning">${esc(warning)}</small>`:''}`;
  const group=(title,arr)=>arr.length?`<div class="meal-suggestion-group"><strong>${title}</strong>${arr.map(r=>{const v=variationScore(r,plans);return `<button type="button" data-suggest-recipe="${esc(r.id)}"><span>${esc(r.title)}</span><small>${esc(v.type)} · ${esc(v.mainIngredient)}</small></button>`}).join('')}</div>`:'';
  const infoBits=['Wo friet','Za soep',plans.some(p=>!recipeWeekPlans().some(x=>String(x.recipeId)===String(p.recipeId)&&x.week<selectedMenuWeek))?'Nieuw recept gepland':''];
  if(lates.length)infoBits.push(`${lates.length} late ${lates.length===1?'dienst':'diensten'}`);
  if(hutsel.length)infoBits.push(`${hutsel.length} ${hutsel.length===1?'restje':'restjes'}`);
  box.innerHTML=`<details class="week-info"><summary><strong>Weekinfo</strong><span>${esc(infoBits.join(' · '))}</span></summary><div class="week-info-body"><div class="week-fixed-meals"><strong>Vaste maaltijden</strong><span>Woensdag · friet met snacks</span><span>Zaterdag · soep met broodjes</span></div><div class="week-work-info"><strong>${lates.length} late ${lates.length===1?'dienst':'diensten'} deze week</strong>${lates.length?`<span>${lates.map(x=>dayFmt(x.date)).join(' · ')}</span>`:'<span>Geen late diensten in je werkrooster.</span>'}</div>${hutsel.length?`<div class="week-hutsel"><strong>Hutsel Frutsel · ${hutsel.length} ${hutsel.length===1?'restje':'restjes'} opmaken</strong><span>Restanten kunnen bij geplande maaltijden worden gebruikt.</span></div>`:''}</div></details><div class="week-menu-tools"><button class="btn primary week-add-recipe" id="weekAddRecipe" type="button">Recept kiezen</button><button class="btn week-print-button" id="weekPrintButton" type="button">Print</button></div><div class="week-quick-picker hidden" id="weekQuickPicker"><div class="week-quick-title"><strong>Kies je volgende maaltijd</strong><small>Alleen herhalingen van vier weken geleden.</small></div>${group('Voor herhaling vatbaar',sug.repeat)}${group('Met geselecteerde diepvriesvoorraad',sug.freezer)}${group('Nieuw proberen',sug.fresh)}${group('Past bij deze week',sug.fit)}${group('Al even niet gegeten',sug.old)}${group('Vaak gegeten',sug.frequent)}<div class="week-quick-actions"><button class="btn" id="weekAllRecipes" type="button">Alle recepten bekijken</button></div></div>`;
  const picker=box.querySelector('#weekQuickPicker'),toggle=box.querySelector('#weekAddRecipe');
  box.querySelector('#weekPrintButton')?.addEventListener('click',()=>printWeekOverview());
  toggle?.addEventListener('click',()=>{picker?.classList.toggle('hidden');toggle.textContent=picker?.classList.contains('hidden')?'Recept kiezen':'Keuze sluiten'});
  box.querySelector('#weekAllRecipes')?.addEventListener('click',()=>showRecipeModule('recipes'));
  box.querySelectorAll('[data-suggest-recipe]').forEach(b=>b.addEventListener('click',()=>{const r=getRecipe(b.dataset.suggestRecipe);if(!r)return;quickAddRecipeToWeek(r);requestAnimationFrame(()=>{const p=document.querySelector('#weekQuickPicker'),t=document.querySelector('#weekAddRecipe');p?.classList.remove('hidden');if(t)t.textContent='Keuze sluiten'})}))
}


function printWeekOverview(){
  const plans=recipeWeekPlans().filter(p=>p.week===selectedMenuWeek);
  if(!plans.length){alert('Er staan nog geen recepten in deze week.');return}
  document.querySelector('#weekPrintSheet')?.remove();
  const sheet=document.createElement('section');sheet.id='weekPrintSheet';sheet.className='week-print-sheet';
  sheet.innerHTML=`<header><h1>${esc(weekNumberLabel(selectedMenuWeek))}</h1><p>${plans.length} ${plans.length===1?'recept':'recepten'}</p></header><ol>${plans.map(p=>`<li><strong>${esc(p.title||'Recept')}</strong>${p.servings?`<span>${esc(p.servings)} personen</span>`:''}</li>`).join('')}</ol>`;
  document.body.appendChild(sheet);
  const clean=()=>sheet.remove();
  window.addEventListener('afterprint',clean,{once:true});
  requestAnimationFrame(()=>window.print());
  setTimeout(()=>{if(document.body.contains(sheet))clean()},30000);
}

function recipeCategory(r){
  const saved=String(r?.category||'').trim();if(mealKind(r)!=='Avondeten'&&!saved)return 'Overig';if(RECIPE_CATEGORIES.includes(saved))return saved;
  const t=`${r.title||''} ${(r.ingredients||[]).map(i=>i.ingredient||'').join(' ')} ${r.directions||''}`.toLowerCase();
  if(/gyros|tzatziki|feta|orzo|mediter|grieks/.test(t))return 'Grieks / Mediterraan';
  if(/thai|teriyaki|nasi|bami|soja|sambal|wok|saté|sate|curry|kokosmelk|aziat/.test(t))return 'Aziatisch';
  if(/taco|tortilla|burrito|nacho|enchilada|tex.?mex|mexica/.test(t))return 'Mexicaans / Tex-Mex';
  if(/pasta|spaghetti|lasagne|tagliatelle|penne|risotto|pizza|italia/.test(t))return 'Italiaans';
  if(/shoarma|falafel|harissa|lahmacun|midden.?oost/.test(t))return 'Midden-Oosters';
  if(/burger|hotdog|bbq|barbecue|amerika/.test(t))return 'Amerikaans';
  if(/stamppot|andijvie|boerenkool|hutspot|hollands|nederlands/.test(t))return 'Nederlands';
  return 'Overig'
}
function recipeType(r){
  const saved=String(r?.type||'').trim();if(RECIPE_TYPES.includes(saved)||PERSONAL_TYPES[mealKind(r)]?.includes(saved))return saved;
  const t=`${r.title||''} ${(r.ingredients||[]).map(i=>i.ingredient||'').join(' ')}`.toLowerCase();
  if(/bowl/.test(t))return 'Bowl';
  if(/stoof|stew/.test(t))return 'Stoofgerecht';
  if(/curry/.test(t))return 'Curry';
  if(/wrap|tortilla|burrito|taco|lahmacun/.test(t))return 'Wrap / tortilla';
  if(/stamppot/.test(t))return 'Stamppot';
  if(/soep/.test(t))return 'Soep';
  if(/salade/.test(t))return 'Salade';
  if(/pizza|flammkuchen|plaat/.test(t))return 'Pizza / plaatgerecht';
  if(/oven|ovenschotel|schotel|lasagne/.test(t))return 'Ovenschotel';
  if(/noedel|noodle|bami/.test(t))return 'Noedelgerecht';
  if(/pasta|spaghetti|macaroni|tagliatelle|penne|orzo/.test(t))return 'Pastagerecht';
  if(/rijst|nasi|risotto/.test(t))return 'Rijstgerecht';
  if(/aardappel|krielt|puree/.test(t))return 'Aardappelgerecht';
  if(/brood|naan|pita|baguette/.test(t))return 'Broodgerecht';
  if(/eenpans|one.?pot/.test(t))return 'Eenpansgerecht';
  return 'Anders'
}
function recipeMainIngredient(r){
  const saved=String(r?.mainIngredient||'').trim();if(MAIN_INGREDIENT_OPTIONS.includes(saved)||(mealKind(r)!=='Avondeten'&&PERSONAL_MAINS.includes(saved)))return saved;
  const t=`${r.title||''} ${(r.ingredients||[]).map(i=>i.ingredient||'').join(' ')}`.toLowerCase();
  if(/kip|kalkoen/.test(t))return 'Kip';if(/rund|runder|biefstuk|hamburger/.test(t))return 'Rund';if(/varken|ham|spek|pancetta|worst|salami/.test(t))return 'Varken';if(/zalm|tonijn|kabeljauw|vis|garnal|scampi/.test(t))return 'Vis';if(/tofu|tempeh|linzen|kikkererwt|vegetar|vega/.test(t))return 'Vegetarisch';return 'Anders'
}
function recipeHomeTime(r){const saved=String(r?.homeTime||'').trim();return HOME_TIME_OPTIONS.includes(saved)?saved:''}
function variationScore(r,plans){const cats=new Map(),types=new Map(),mains=new Map();(plans||[]).forEach(p=>{const pr=getRecipe(p.recipeId)||p,c=recipeCategory(pr),typ=recipeType(pr),main=recipeMainIngredient(pr);cats.set(c,(cats.get(c)||0)+1);types.set(typ,(types.get(typ)||0)+1);mains.set(main,(mains.get(main)||0)+1)});const c=recipeCategory(r),typ=recipeType(r),main=recipeMainIngredient(r);let score=8-(cats.get(c)||0)*1.5-(types.get(typ)||0)*2-(mains.get(main)||0)*2;if(c==='Overig')score-=.5;if(typ==='Anders')score-=.25;if(main==='Anders')score-=.25;return {score,category:c,type:typ,mainIngredient:main}}
function lateMealMode(r){const d=String(r.directions||'').toLowerCase(),t=String(r.title||'').toLowerCase();if(/lasagne|ovenschotel|stamppot|nasi|bami|chili|curry|stoof|soep/.test(t)||/opwarmen|verwarm.*opnieuw|bewaren.*koelkast/.test(d))return 'Opwarmen';if(/oven|ovenschaal/.test(d)&&/verwarm de oven|bak.*oven|zet.*oven/.test(d))return 'Afmaken';return 'Vers maken'}
function reservedStockIdsForWeek(exceptRecipeId=''){const ids=new Set();recipeWeekPlans().filter(p=>p.week===selectedMenuWeek&&String(p.recipeId)!==String(exceptRecipeId)).forEach(p=>(p.ingredients||[]).forEach(i=>{if(i.done)return;if(i.stockProductId)ids.add(String(i.stockProductId));else stockProducts().filter(x=>x.status==='In huis'&&ingredientMatchesProduct(i.ingredient,x)).forEach(x=>ids.add(String(x.id)))}));return ids}
function recipeStockFit(r,inhouse=null){const key=String(r.id)+'|'+selectedMenuWeek;if(!inhouse)inhouse=stockProducts().filter(p=>p.status==='In huis'&&isFoodProduct(p));if(stockFitCache.has(key))return stockFitCache.get(key);const reserved=reservedStockIdsForWeek(r.id),stock=inhouse.filter(p=>!reserved.has(String(p.id)));let need=0,have=0;(r.ingredients||[]).forEach(i=>{const name=String(i.ingredient||'').toLowerCase();if(!name||/water|zout|peper|olie|boter|kruid|specer|bouillon/.test(name))return;need++;if(stock.some(p=>ingredientMatchesProduct(i.ingredient,p)))have++});const result={need,have,missing:Math.max(0,need-have),ratio:need?have/need:0};stockFitCache.set(key,result);return result}
let smartRecipeCategory='Alles',smartRecipeType='Alles',smartRecipeMain='Alles',smartRecipeSource='Alles';
function stockIngredientMatches(r){
  if(!stockIngredientQuery)return false;
  const known=stockProducts().find(p=>String(p.id)===stockIngredientProductId);
  const pseudo=known||{name:stockIngredientQuery,aliases:[]};

  // Bij een specifieke pastasoort alleen recepten tonen die dezelfde soort gebruiken.
  // Een generieke ingrediëntregel "pasta" mag nog wel, behalve wanneer titel of andere
  // ingrediënten duidelijk een andere pastasoort noemen (bijv. spaghetti bij orzo).
  const selectedPastaType=pastaType(pseudo.name)||pastaType(stockIngredientQuery);
  if(selectedPastaType){
    const recipeText=[r.title||'',...(r.ingredients||[]).map(i=>i.ingredient||'')].join(' ');
    const recipeTypes=new Set(normFood(recipeText).split(/\s+/).filter(w=>PASTA_TYPES.includes(w)));
    if([...recipeTypes].some(type=>type!==selectedPastaType))return false;
  }

  return (r.ingredients||[]).some(i=>ingredientMatchesProduct(i.ingredient,pseudo));
}
function renderStockIngredientSuggestions(box){
  const plans=recipeWeekPlans().filter(p=>p.week===selectedMenuWeek);
  const inhouse=stockProducts().filter(p=>p.stockRole!=='hidden'&&p.status==='In huis'&&isFoodProduct(p));
  const matches=allRecipes().filter(stockIngredientMatches).map(r=>({r,f:recipeStockFit(r,inhouse),v:variationScore(r,plans)})).sort((a,b)=>b.f.ratio-a.f.ratio||a.f.missing-b.f.missing||b.v.score-a.v.score||String(a.r.title).localeCompare(String(b.r.title),'nl'));
  const visible=matches.slice(0,24);
  const onlineUrl=`https://www.google.com/search?q=${encodeURIComponent('recept met '+stockIngredientQuery)}`;
  box.innerHTML=`<div class="stock-ingredient-suggestions"><button class="stock-suggestion-back" id="stockSuggestionBack" type="button">‹ Alle recepten</button><div class="stock-suggestion-head"><strong>Wat kan ik maken met ${esc(stockIngredientQuery)}?</strong><small>Eerst je eigen recepten. Recepten die ook goed bij je voorraad en week passen staan hoger.</small></div><div class="smart-category-results">${visible.length?visible.map(({r,f,v})=>`<button class="smart-recipe ${r.photo?'has-photo':''}" type="button" data-smart-recipe="${esc(r.id)}">${r.photo?`<img loading="lazy" decoding="async" class="smart-recipe-photo" src="${esc(r.photo)}" alt="">`:''}<span>${esc(r.title)}</span><small>${f.missing===0?'Alles in huis':f.missing===1?'Nog 1 product nodig':`${f.missing} producten nodig`} · ${esc(v.category)} · ${esc(v.protein)}</small></button>`).join(''):'<div class="empty">In je eigen recepten staat nog niets dat goed bij dit product past.</div>'}</div>${matches.length>24?`<small class="stock-more-note">Er zijn nog ${matches.length-24} andere eigen recepten gevonden. Gebruik Zoeken als je een specifiek recept zoekt.</small>`:''}<div class="stock-online-step"><span>Geen passende eigen suggestie?</span><a href="${onlineUrl}" target="_blank" rel="noopener">Online zoeken</a></div></div>`;
  box.insertAdjacentHTML('afterbegin',`<label>Eetmoment <select id="mealFilter">${['Alles',...MEAL_KINDS].map(k=>`<option ${mealFilter===k?'selected':''}>${k}</option>`).join('')}</select></label>`);box.querySelector('#mealFilter').onchange=e=>{mealFilter=e.target.value;smartRecipeCategory='Alles';smartRecipeType='Alles';smartRecipeMain='Alles';smartRecipeTime='Alles';smartRecipeLimit=24;renderSmartRecipePicker()};
  box.querySelectorAll('[data-smart-recipe]').forEach(b=>b.onclick=()=>openRecipe(b.dataset.smartRecipe));
  box.querySelector('#stockSuggestionBack')?.addEventListener('click',()=>{const u=new URL(location.href);u.searchParams.delete('ingredient');u.searchParams.delete('stockProductId');history.replaceState(history.state,'',u);location.reload()});
}
function renderSmartRecipePicker(){
  const box=document.querySelector('#smartRecipePicker');if(!box||recipeLibraryPanel?.classList.contains('hidden'))return;
  if(stockIngredientQuery){renderStockIngredientSuggestions(box);return}
  const q=search.value.trim().toLowerCase();
  const plans=recipeWeekPlans().filter(p=>p.week===selectedMenuWeek),selected=new Set(plans.map(p=>String(p.recipeId))),all=allRecipes().filter(r=>mealFilter==='Alles'||mealKind(r)===mealFilter),history=recipeWeekPlans(),counts=new Map();
  history.filter(p=>p.week<selectedMenuWeek).forEach(p=>{const id=String(p.recipeId||'');counts.set(id,(counts.get(id)||0)+1)});
  const personal=mealFilter!=='Alles'&&mealFilter!=='Avondeten',cats=['Alles',...RECIPE_CATEGORIES],sources=['Alles',...new Set(allRecipes().map(r=>String(r.source||'').trim()).filter(Boolean).sort((a,b)=>a.localeCompare(b,'nl')))];
  let rows=[...all],labelFor=()=>'';
  if(smartRecipeMode==='stock'){
    // Voorraadwijzigingen legen de cache automatisch. Daardoor hoeft een tweede tik op
    // Past bij voorraad niet opnieuw alle recepten en ingrediënten door te rekenen.
    const inhouse=stockProducts().filter(p=>p.stockRole!=='hidden'&&p.status==='In huis'&&isFoodProduct(p));
    // 'Past bij voorraad' is een rangschikking, geen 45%-drempel. Zodra minimaal één
    // relevant ingrediënt in huis is, blijft het recept zichtbaar; beste matches eerst.
    rows=rows.map(r=>({r,f:recipeStockFit(r,inhouse)})).filter(x=>x.f.need>=1&&x.f.have>0).sort((a,b)=>b.f.ratio-a.f.ratio||a.f.missing-b.f.missing||String(a.r.title).localeCompare(String(b.r.title),'nl')).map(x=>x.r);
    labelFor=r=>{const f=recipeStockFit(r,inhouse);return f.missing===0?'Alles in huis':`${f.missing} ${f.missing===1?'product':'producten'} nodig`}
  }else if(smartRecipeMode==='variation'){
    rows=rows.map(r=>({r,v:variationScore(r,plans)})).sort((a,b)=>b.v.score-a.v.score||String(a.r.title).localeCompare(String(b.r.title),'nl')).map(x=>x.r);
    labelFor=r=>{const v=variationScore(r,plans);return `Meer afwisseling · ${v.category} · ${v.mainIngredient}`}
  }else if(smartRecipeMode==='frequent'){
    rows=rows.filter(r=>(counts.get(String(r.id))||0)>0).sort((a,b)=>(counts.get(String(b.id))||0)-(counts.get(String(a.id))||0));
    labelFor=r=>`${counts.get(String(r.id))||0}× eerder gepland`
  }else{
    rows.sort((a,b)=>Number(metaFor(b.id).favorite)-Number(metaFor(a.id).favorite)||String(a.title).localeCompare(String(b.title),'nl'));
    labelFor=r=>[mealKind(r)==='Avondeten'?recipeCategory(r):'',recipeMainIngredient(r),r.servings?r.servings+' personen':''].filter(Boolean).join(' · ')
  }
  if(q)rows=rows.filter(r=>recipeSearchText(r).includes(q));
  if(smartRecipeCategory!=='Alles')rows=rows.filter(r=>recipeCategory(r)===smartRecipeCategory);
  if(smartRecipeType!=='Alles')rows=rows.filter(r=>recipeType(r)===smartRecipeType);
  if(smartRecipeMain!=='Alles')rows=rows.filter(r=>recipeMainIngredient(r)===smartRecipeMain);
  if(smartRecipeTime!=='Alles')rows=rows.filter(r=>recipeHomeTime(r)===smartRecipeTime);
  if(smartRecipeSource!=='Alles')rows=rows.filter(r=>String(r.source||'').trim()===smartRecipeSource);
  // Sortering is een keuze van de gebruiker, ook bij de andere weergaven.
  // Alleen toevoegingen sinds 5 oktober tellen als recent; oudere recepten krijgen
  // geen verzonnen datum. Gelijke of ontbrekende datums sorteren alfabetisch.
  if(smartRecipeSort==='recent'){
    const recentTime=r=>{const n=Number(r.addedAt||0);return Number.isFinite(n)&&n>=RECIPE_RECENT_START?n:0};
    rows.sort((a,b)=>recentTime(b)-recentTime(a)||String(a.title||'').localeCompare(String(b.title||''),'nl'));
  }else{
    rows.sort((a,b)=>String(a.title||'').localeCompare(String(b.title||''),'nl'));
  }
  const visible=rows.slice(0,smartRecipeLimit);
  const button=r=>`<button class="smart-recipe ${r.photo?'has-photo':''}" type="button" data-smart-recipe="${esc(r.id)}">${r.photo?`<img loading="lazy" decoding="async" class="smart-recipe-photo" src="${esc(r.photo)}" alt="">`:''}<span>${metaFor(r.id).favorite?'★ ':''}${esc(r.title)}</span><small>${esc(labelFor(r))}</small></button>`;
  const filtersActive=smartRecipeCategory!=='Alles'||smartRecipeType!=='Alles'||smartRecipeMain!=='Alles'||smartRecipeTime!=='Alles'||smartRecipeSource!=='Alles';
  box.innerHTML=`<div class="smart-picker calm"><div class="smart-picker-title"><strong>Recept kiezen</strong><small>Tik op een recept om het eerst te bekijken.</small></div><div class="smart-modes"><button type="button" data-smart-mode="all" class="${smartRecipeMode==='all'?'active':''}">Alles</button><button type="button" data-smart-mode="stock" class="${smartRecipeMode==='stock'?'active':''}">Past bij voorraad</button><button type="button" data-smart-mode="variation" class="${smartRecipeMode==='variation'?'active':''}">Variatie</button><button type="button" data-smart-mode="frequent" class="${smartRecipeMode==='frequent'?'active':''}">Vaak gegeten</button></div><div class="smart-sort"><span>Sorteren</span><button type="button" data-smart-sort="recent" class="${smartRecipeSort==='recent'?'active':''}">Laatst toegevoegd</button><button type="button" data-smart-sort="az" class="${smartRecipeSort==='az'?'active':''}">A–Z</button></div><details class="smart-filters" ${filtersActive?'open':''}><summary>Filters${filtersActive?' · actief':''}</summary><div class="smart-filters-body"><div class="smart-filter-block" ${personal?'hidden':''}><span>Categorie</span><div class="smart-categories">${cats.map(c=>`<button type="button" data-smart-cat="${esc(c)}" class="${smartRecipeCategory===c?'active':''}">${esc(c)}</button>`).join('')}</div></div><div class="smart-filter-block"><span>Soort</span><div class="smart-times">${['Alles',...(personal?PERSONAL_TYPES[mealFilter]:RECIPE_TYPES)].map(t=>`<button type="button" data-smart-type="${esc(t)}" class="${smartRecipeType===t?'active':''}">${esc(t)}</button>`).join('')}</div></div><div class="smart-filter-block"><span>Hoofdingrediënt</span><div class="smart-times">${['Alles',...(personal?PERSONAL_MAINS:MAIN_INGREDIENT_OPTIONS)].map(t=>`<button type="button" data-smart-main="${esc(t)}" class="${smartRecipeMain===t?'active':''}">${esc(t)}</button>`).join('')}</div></div><div class="smart-time-row" ${personal?'hidden':''}><span>Tijd thuis</span><div class="smart-times">${['Alles',...HOME_TIME_OPTIONS].map(t=>`<button type="button" data-smart-time="${esc(t)}" class="${smartRecipeTime===t?'active':''}">${esc(t)}</button>`).join('')}</div></div><div class="smart-filter-block"><span>Bron</span><div class="smart-times">${sources.map(t=>`<button type="button" data-smart-source="${esc(t)}" class="${smartRecipeSource===t?'active':''}">${esc(t)}</button>`).join('')}</div></div></div></details><div class="smart-category-results">${visible.length?visible.map(button).join(''):'<div class="empty">Geen recepten binnen deze keuze.</div>'}</div>${rows.length>visible.length?`<button class="btn smart-more" id="smartMore" type="button">Meer recepten tonen</button>`:''}</div>`;
  box.insertAdjacentHTML('afterbegin',`<label>Eetmoment <select id="mealFilter">${['Alles',...MEAL_KINDS].map(k=>`<option ${mealFilter===k?'selected':''}>${k}</option>`).join('')}</select></label>`);box.querySelector('#mealFilter').onchange=e=>{mealFilter=e.target.value;smartRecipeCategory='Alles';smartRecipeType='Alles';smartRecipeMain='Alles';smartRecipeTime='Alles';smartRecipeLimit=24;renderSmartRecipePicker()};
  box.querySelectorAll('[data-smart-recipe]').forEach(b=>b.onclick=()=>openRecipe(b.dataset.smartRecipe));
  box.querySelectorAll('[data-smart-mode]').forEach(b=>b.onclick=()=>{smartRecipeMode=b.dataset.smartMode;smartRecipeLimit=24;renderSmartRecipePicker()});
  box.querySelectorAll('[data-smart-sort]').forEach(b=>b.onclick=()=>{smartRecipeSort=b.dataset.smartSort;smartRecipeLimit=24;renderSmartRecipePicker()});
  box.querySelectorAll('[data-smart-cat]').forEach(b=>b.onclick=()=>{smartRecipeCategory=b.dataset.smartCat;smartRecipeLimit=24;renderSmartRecipePicker()});
  box.querySelectorAll('[data-smart-type]').forEach(b=>b.onclick=()=>{smartRecipeType=b.dataset.smartType;smartRecipeLimit=24;renderSmartRecipePicker()});
  box.querySelectorAll('[data-smart-main]').forEach(b=>b.onclick=()=>{smartRecipeMain=b.dataset.smartMain;smartRecipeLimit=24;renderSmartRecipePicker()});
  box.querySelectorAll('[data-smart-time]').forEach(b=>b.onclick=()=>{smartRecipeTime=b.dataset.smartTime;smartRecipeLimit=24;renderSmartRecipePicker()});
  box.querySelectorAll('[data-smart-source]').forEach(b=>b.onclick=()=>{smartRecipeSource=b.dataset.smartSource;smartRecipeLimit=24;renderSmartRecipePicker()});
  box.querySelector('#smartMore')?.addEventListener('click',()=>{smartRecipeLimit+=24;renderSmartRecipePicker()})
}


function confirmWeekPlanRemoval(plan,week){
  return new Promise(resolve=>{
    const overlay=document.createElement('div');
    overlay.className='hc-confirm-overlay';
    overlay.innerHTML=`<div class="hc-confirm-card" role="dialog" aria-modal="true" aria-labelledby="hcConfirmTitle" aria-describedby="hcConfirmText"><h3 id="hcConfirmTitle">Uit weekmenu verwijderen?</h3><p id="hcConfirmText"></p><div class="hc-confirm-actions"><button type="button" class="btn hc-confirm-cancel">Annuleren</button><button type="button" class="btn primary hc-confirm-remove">Verwijderen</button></div></div>`;
    overlay.querySelector('#hcConfirmText').textContent=`${plan.title||'Dit recept'} uit ${weekNumberLabel(week)} verwijderen?`;
    document.body.appendChild(overlay);
    const cancel=overlay.querySelector('.hc-confirm-cancel');
    const remove=overlay.querySelector('.hc-confirm-remove');
    let done=false;
    const finish=value=>{if(done)return;done=true;document.removeEventListener('keydown',onKey);overlay.remove();resolve(value)};
    const onKey=e=>{if(e.key==='Escape')finish(false)};
    document.addEventListener('keydown',onKey);
    cancel.addEventListener('click',()=>finish(false));
    remove.addEventListener('click',()=>finish(true));
    overlay.addEventListener('click',e=>{if(e.target===overlay)finish(false)});
    requestAnimationFrame(()=>remove.focus());
  });
}

function isSnackPlan(p){return p.mealKind==='Snaaimomentjes'||mealKind(getRecipe(p.recipeId))==='Snaaimomentjes'}
function snackCode(p){const a=recipeWeekPlans().filter(x=>x.week===p.week&&isSnackPlan(x));const n=a.findIndex(x=>x.id===p.id);return 'S'+(Number(p.week.slice(-2))%2===0?String.fromCharCode(65+n):String(n+1))}
function renderSnackTools(context,plans){
 const tabs=context.querySelector('.week-meal-tabs');context.replaceChildren(tabs);
 const box=document.createElement('div');box.innerHTML=`<div class="week-menu-tools"><button class="btn primary" id="snackChoose">Recept kiezen</button><button class="btn" id="snackCollect">Ingrediënten verzamelen</button></div><div id="snackPicker" hidden><input id="snackSearch" placeholder="Zoek snaaimomentje"><div id="snackResults"></div></div><div id="snackGather" hidden></div>`;context.append(box);
 const picker=box.querySelector('#snackPicker'),search=box.querySelector('#snackSearch'),results=box.querySelector('#snackResults');
 const draw=()=>{results.innerHTML=allRecipes().filter(r=>mealKind(r)==='Snaaimomentjes'&&!plans.some(p=>String(p.recipeId)===String(r.id))&&r.title.toLowerCase().includes(search.value.toLowerCase())).map(r=>`<button class="btn" data-snack-add="${esc(r.id)}">${esc(r.title)}</button>`).join('')||'Geen recepten gevonden';results.querySelectorAll('[data-snack-add]').forEach(b=>b.onclick=()=>{quickAddRecipeToWeek(getRecipe(b.dataset.snackAdd));document.querySelector('#snackChoose')?.click()})};
 box.querySelector('#snackChoose').onclick=()=>{picker.hidden=!picker.hidden;if(!picker.hidden){draw();search.focus()}};search.oninput=draw;
 const gather=box.querySelector('#snackGather');box.querySelector('#snackCollect').onclick=()=>{gather.hidden=!gather.hidden;if(gather.hidden)return;const groups=new Map();for(const p of plans)for(const i of p.ingredients||[]){const key=i.ingredient.trim().toLowerCase()+'|'+i.unit;let g=groups.get(key);if(!g){g={name:i.ingredient,unit:i.unit,qty:0,other:[],codes:new Set(),memos:new Set()};groups.set(key,g)}const n=parseQtyNumber(i.qty);if(n===null)g.other.push(i.qty);else g.qty+=n;g.codes.add(p.title);if(i.memo)g.memos.add(i.memo)}const storageKey='hc-snack-gather-'+selectedMenuWeek;let checked;try{checked=JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{checked={}}gather.innerHTML='<h3>Ingrediënten verzamelen</h3><p>Chips en toastjes in originele verpakking laten. Verse ingrediënten voor enkele dagen voorbereiden.</p>'+[...groups].map(([key,g])=>`<label class="snack-gather-row"><input type="checkbox" data-gather-key="${esc(key)}" ${checked[key]?'checked':''}><span>${esc([g.qty?formatScaledNumber(g.qty,g.unit,g.name):'',...g.other,g.unit,g.name].filter(Boolean).join(' '))} · ${esc([...g.codes].join(', '))}<small>${esc([...g.memos].join(' · '))}</small></span></label>`).join('');gather.querySelectorAll('[data-gather-key]').forEach(x=>x.onchange=()=>{checked[x.dataset.gatherKey]=x.checked;localStorage.setItem(storageKey,JSON.stringify(checked))})};
}
let weekMealView=(new URLSearchParams(location.search).has("hcnav") && sessionStorage.getItem("hc-shopping-return-week") ? sessionStorage.getItem("hc104-week-view") : "")||"dinner";
function hc91Kind(p){return p.mealKind||({'06:30':'Ontbijt zoet','10:00':'Ontbijt hartig','12:30':'Lunch'}[p.mealSlot])||mealKind(getRecipe(p.recipeId))}
function hc107Read(key){try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}}
function hc107Selection(){try{return JSON.parse(localStorage.getItem('hc107-freezer-selection')||'{}')[selectedMenuWeek]||{}}catch{return {}}}
function hc107Rows(){const stock=stockProducts().filter(p=>p.status==='In huis'&&p.stockRole!=='hidden'&&(/vriezer|diepvries/i.test(p.stockLocation||'')||p.category==='Diepvries'));const rows=stock.map(p=>({key:'stock:'+p.id,name:p.name,max:1,note:[p.quantity,p.unit].filter(Boolean).join(' '),source:'stock',id:p.id}));for(const [source,items] of [['meal',hc107Read('household-freezer-meals-v1')],['hutsel',hutselOpenItems().filter(x=>x.freezer)]])for(const m of items){if(m.sourceProductId&&stock.some(p=>String(p.id)===String(m.sourceProductId)))continue;const max=source==='meal'?Math.max(0,Number(m.portions)||0):1;if(max)rows.push({key:source+':'+m.id,name:m.name,max,note:m.note||'',source,id:m.id})}return rows}
function hc91Freezer(){const sel=hc107Selection();return `<details class="hc91-freezer"><summary>Diepvriesvoorraad</summary>${hc107Rows().map(x=>`<div class="hc107-freezer-row"><span>${esc(x.name)}<small>${x.max} ${x.source==='meal'?'porties':'voorraadregel'} · ${esc(x.note)}</small></span><button type="button" data-hc107-key="${esc(x.key)}" data-hc107-delta="-1" ${!sel[x.key]?'disabled':''}>−</button><b>${Math.min(x.max,sel[x.key]||0)}</b><button type="button" data-hc107-key="${esc(x.key)}" data-hc107-delta="1" ${(sel[x.key]||0)>=x.max?'disabled':''}>+</button></div>`).join('')||'Geen diepvriesproducten geregistreerd.'}<small><a href="../boodschappen/?page=hutsel">Hutsel Frutsel beheren</a></small></details>`}
function hc107Bind(context){context.querySelectorAll('[data-hc107-key]').forEach(b=>b.onclick=()=>{const row=hc107Rows().find(x=>x.key===b.dataset.hc107Key);if(!row)return;let all;try{all=JSON.parse(localStorage.getItem('hc107-freezer-selection')||'{}')}catch{all={}}const sel=all[selectedMenuWeek]||{};sel[row.key]=Math.max(0,Math.min(row.max,(sel[row.key]||0)+Number(b.dataset.hc107Delta)));all[selectedMenuWeek]=sel;localStorage.setItem('hc107-freezer-selection',JSON.stringify(all));const pickerOpen=!context.querySelector('#weekQuickPicker')?.classList.contains('hidden');renderWeekMenu();document.querySelector('.hc91-freezer')?.setAttribute('open','');if(pickerOpen){document.querySelector('#weekQuickPicker')?.classList.remove('hidden');const t=document.querySelector('#weekAddRecipe');if(t)t.textContent='Keuze sluiten'}})}
const hc97Selections=new Map(Object.entries((()=>{try{return JSON.parse(localStorage.getItem('hc98-prep-selection')||'{}')}catch{return {}}})()));
function hc98Save(){localStorage.setItem('hc98-prep-selection',JSON.stringify(Object.fromEntries(hc97Selections)))}
function hc98Directions(raw,n){return hc89Directions(String(raw||'').replace(/\b(?:\d+|een|twee|drie|vier|vijf|zes|zeven|acht|negen|tien|elf|twaalf)\s+(vakjes|cakevormpjes|potjes|porties|bakjes)\b/gi,(m,unit)=>`${n} ${n===1?({vakjes:'vakje',cakevormpjes:'cakevormpje',potjes:'potje',porties:'portie',bakjes:'bakje'}[unit.toLowerCase()]):unit}`))}

const hc99Rounds=(()=>{try{return JSON.parse(localStorage.getItem('hc99-prep-rounds')||'{}')}catch{return {}}})();
function hc99Rows(plans){return hc96Group(plans.filter(p=>hc91Kind(p)!=='Avondeten')).map(ps=>{const p=ps[0],r=getRecipe(p.recipeId),key=JSON.stringify([selectedMenuWeek,p.recipeId,hc91Kind(p)]),total=ps.reduce((n,x)=>n+(Number(x.servings)||1),0),done=(hc99Rounds[selectedMenuWeek]||[]).reduce((n,x)=>n+(Number(x[key])||0),0),max=Math.max(0,total-done),n=Math.min(max,Math.max(0,Number(hc97Selections.get(key))||0));return {p,r,key,total,done,max,n}})}
function hc99SaveRounds(){localStorage.setItem('hc99-prep-rounds',JSON.stringify(hc99Rounds))}
function hc99Picker(group){const x=hc99Rows(group)[0];return `<div class="hc99-controls ${x.n?'chosen':''}"><button type="button" data-prep-key="${esc(x.key)}" data-prep-delta="-1" aria-label="Minder" ${x.n?'':'disabled'}>−</button><strong>${x.n}/${x.max}</strong><button type="button" data-prep-key="${esc(x.key)}" data-prep-delta="1" aria-label="Meer" ${x.n>=x.max?'disabled':''}>+</button></div>`}
function hc99Bind(plans){weekMenuList.querySelectorAll('[data-prep-delta]').forEach(e=>e.onclick=()=>{const x=hc99Rows(plans).find(x=>x.key===e.dataset.prepKey);if(!x)return;hc97Selections.set(x.key,Math.min(x.max,Math.max(0,x.n+Number(e.dataset.prepDelta))));hc98Save();renderWeekMenu()});}
function hc99Clear(plans){const keys=plans?new Set(hc99Rows(plans).map(x=>x.key)):null;for(const key of hc97Selections.keys()){if(JSON.parse(key)[0]===selectedMenuWeek&&(!keys||keys.has(key)))hc97Selections.delete(key)}hc98Save()}
function hc91Prep(plans){
 const rows=hc99Rows(plans);
 const selected=rows.filter(x=>x.n>0),totals=new Map();
 for(const x of selected){x.items=x.r?scaledRecipe(x.r,x.n).ingredients||[]:scaledRecipe({servings:x.p.servings||1,ingredients:x.p.ingredients||[]},x.n).ingredients||[];for(const i of x.items){if(x.p.drink&&i.ingredient===x.p.drink)continue;const key=String(i.ingredient).toLowerCase().trim()+'|'+i.unit,t=totals.get(key)||{...i,n:0,other:[]},n=parseQtyNumber(i.qty);if(n==null)t.other.push(i.qty);else t.n+=n;totals.set(key,t)}}
 const check=t=>`<label class="snack-gather-row"><input type="checkbox"><span>${esc(t)}</span></label>`;
 const line=i=>[i.n?formatScaledNumber(i.n,i.unit,i.ingredient):'',...i.other,i.unit,i.ingredient].filter(Boolean).join(' ');
 return `<section class="hc91-prep"><button class="btn" id="hc99Back">Recepten kiezen</button> <button class="btn" id="hc97Clear">Nieuwe ronde</button><h3>${selected.reduce((n,x)=>n+x.n,0)} porties bereiden</h3>${selected.length?`<h4>1. Klaarzetten</h4>${[...totals.values()].map(i=>check(line(i))).join('')}<h4>2. Afwegen en voorbereiden</h4>${check('Zet mengkommen, potjes en bakjes klaar.')}${check('Weeg droge ingrediënten per recept direct samen af in de mengkom.')}${check('Was en snijd groenten en fruit volgens de recepten.') }<details><summary>Optioneel: droge mixen</summary>Alleen voor deze week en als het tijd bespaart. Bewaar gelabelde zakjes samen in één afgesloten bakje bij de glutenvrije bakingrediënten. Geen losse zakjes voor kleine hoeveelheden kruiden.</details><h4>3. Bereiden</h4><small>Gebruik de herberekende ingrediënten; controleer overige aantallen in de bereidingswijze.</small>${selected.map(x=>`<details class="hc91-prep-recipe" open><summary>${esc(hc96Title(x.p.title))} · ${x.n}×</summary>${x.items.map(i=>check([i.qty,i.unit,i.ingredient].filter(Boolean).join(' '))).join('')}<div>${hc98Directions(x.r?.directions,x.n)}</div><small>${x.r?.storageDays!=null?esc(x.r.storageDays)+' dagen koelkast · ':''}${x.r?.freezable?'Invriesbaar: '+esc(x.r.freezable):''}</small></details>`).join('')}<h4>4. Opbergen</h4>${check('Verdeel in porties en label met datum.')}${check('Koel bederfelijke gerechten binnen twee uur; vries geschikte extra porties in.')}`:'<p>Selecteer recepten om de ingrediëntenlijst te maken.</p>'}${selected.length?'<button class="btn primary" id="hc99Finish">Mealprepronde afronden</button>':''}${(hc99Rounds[selectedMenuWeek]||[]).length?'<button class="btn" id="hc99Undo">Laatste ronde corrigeren</button>':''}</section>`;
}
function hc96Group(plans){
 const groups=new Map();
 for(const p of plans){const key=JSON.stringify([p.recipeId,hc91Kind(p)]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 return [...groups.values()];
}
function hc96Title(title){return String(title||'Recept').replace(/\s*\(week\s+\d+\s+nieuw\)\s*$/i,'')}
let hc100Mode='plan',hc100Search='',hc100Only=true,hc100Back='personal';
function hc100Bread(r){if(!r||mealKind(r)!=='Lunch')return r;const base=Number(r.servings)||1;return {...r,ingredients:(r.ingredients||[]).map(i=>/^glutenvrij brood$/i.test(i.ingredient)&&/^(sneetjes?|stuks?)$/i.test(i.unit)?{...i,qty:String(4*base),unit:'sneetjes'}:i)}}
function hc100Change(r,delta){const all=recipeWeekPlans(),group=all.filter(p=>p.week===selectedMenuWeek&&String(p.recipeId)===String(r.id)&&hc91Kind(p)===mealKind(r)),row=hc99Rows(group)[0],total=(row?.total||0)+delta;if(total<0||total<(row?.done||0))return;const old=group[0],kind=mealKind(r),drink=old?.drink??(kind==='Snaaimomentjes'?'':'Halfvolle melk');const items=scaledRecipe(r,total).ingredients||[];const ingredients=[...items,...(drink?[{ingredient:drink,qty:String(250*total),unit:'ml'}]:[])].map((i,n)=>{const c=stockCoverage(i,i.stockProductId||'',/glutenvrij/i.test(i.ingredient)?'gf':'');return {id:String(n),qty:i.qty||'',unit:i.unit||'',ingredient:i.ingredient||'',memo:i.memo||'',done:false,ordered:false,shoppingSelected:true,hc103ExplicitBuy:true,stockEnough:!!c.enough,stockProductId:c.product?.id??'',stockLabel:c.label||'',shoppingQty:[i.qty,i.unit].filter(Boolean).join(' '),store:c.product?.store||'',category:c.product?.category||''}});const next=all.filter(p=>!group.includes(p));if(total){const plan={...old,id:old?.id||crypto.randomUUID(),recipeId:String(r.id),title:r.title,week:selectedMenuWeek,mealKind:kind,mealSlot:({'Ontbijt zoet':'06:30','Ontbijt hartig':'10:00','Lunch':'12:30'})[kind]||'',drink,servings:String(total),gfPersons:1,ingredients,changedAt:Date.now()};delete plan.mealDate;next.push(plan)}if(row){hc97Selections.set(row.key,Math.min(row.n,Math.max(0,total-row.done)));hc98Save()}saveRecipeWeekPlans(next);localStorage.setItem('hc-shopping-selected-week',selectedMenuWeek);renderWeekMenu()}
function hc100Render(plans){const kinds=weekMealView==='personal'?['Ontbijt zoet','Ontbijt hartig']:weekMealView==='lunch'?['Lunch']:['Snaaimomentjes'];const rows=hc99Rows(plans.filter(p=>kinds.includes(hc91Kind(p)))),n=rows.reduce((a,x)=>a+x.n,0);const lib=allRecipes().filter(r=>kinds.includes(mealKind(r)));const rowFor=r=>rows.find(x=>String(x.p.recipeId)===String(r.id)&&hc91Kind(x.p)===mealKind(r));const visible=r=>(hc100Mode==='plan'&&!hc100Only||rowFor(r))&&hc96Title(r.title).toLowerCase().includes(hc100Search.toLowerCase());weekMenuList.innerHTML=`<div class="hc117-search"><input id="hc100Search" type="search" placeholder="Recept zoeken" value="${esc(hc100Search)}">${hc100Mode==='plan'?`<button type="button" class="btn hc116-choose" id="hc116Choose">${hc100Only?'Recept kiezen':'Gereed'}</button>`:''}</div>${kinds.map(k=>`<section class="hc96-section"><h3>${k==='Snaaimomentjes'?'Snaaien':k} · ${rows.filter(x=>hc91Kind(x.p)===k).reduce((a,x)=>a+x.total,0)}${k==='Snaaimomentjes'?'':' / 7'}</h3>${lib.filter(r=>mealKind(r)===k&&visible(r)).sort((a,b)=>a.title.localeCompare(b.title,'nl')).map(r=>{const x=rowFor(r),total=x?.total||0;return `<div class="hc100-row"><button class="hc100-name" data-detail="${esc(r.id)}">${esc(hc96Title(r.title))}</button>${hc100Mode==='prep'?hc99Picker(plans.filter(p=>String(p.recipeId)===String(r.id)&&hc91Kind(p)===k)):`<div class="hc99-controls ${total?'chosen':''}"><button data-week-id="${esc(r.id)}" data-week-delta="-1" ${total<=(x?.done||0)?'disabled':''}>−</button><strong>${total}</strong><button data-week-id="${esc(r.id)}" data-week-delta="1">+</button></div>`}</div>`}).join('')||'<small>Geen recepten.</small>'}</section>`).join('')}${hc100Mode==='prep'?`<button class="btn primary" id="hc99Start" ${n?'':'disabled'}>Mealprep starten (${n})</button>`:''}`;weekMenuList.querySelectorAll('[data-week-delta]').forEach(b=>b.onclick=()=>hc100Change(getRecipe(b.dataset.weekId),Number(b.dataset.weekDelta)));weekMenuList.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>openRecipe(b.dataset.detail));weekMenuList.querySelector('#hc116Choose')?.addEventListener('click',()=>{hc100Only=!hc100Only;if(hc100Only){hc100Search='';for(const k of Object.keys(sessionStorage))if(k.startsWith('hc118-open-'))sessionStorage.removeItem(k)}renderWeekMenu()});const search=weekMenuList.querySelector('#hc100Search');search.oninput=()=>{hc100Search=search.value;if(hc100Mode==='plan'&&hc100Search)hc100Only=false;renderWeekMenu();const f=weekMenuList.querySelector('#hc100Search');f.focus();try{f.setSelectionRange(hc100Search.length,hc100Search.length)}catch{}};weekMenuList.querySelector('#hc100Only')?.addEventListener('change',e=>{hc100Only=e.target.checked;renderWeekMenu()});weekMenuList.querySelector('#hc99Start')?.addEventListener('click',()=>{hc100Back=weekMealView;weekMealView='prep';renderWeekMenu()});hc99Bind(plans);hc118PersonalUI(plans,kinds);if(hc100Mode==='plan'){const hint=document.createElement('div');hint.className='hc117-note';hint.textContent='Aantallen zijn porties voor de hele week. +/− past ook de boodschappen aan.';weekMenuList.prepend(hint);if(weekMealView==='snacks'){const b=document.createElement('button');b.type='button';b.className='btn';b.textContent='Avondsnacks aanvullen tot 7 porties';b.onclick=hc130SuggestSnacks;hint.after(b);}}}

function hc130SnackRecipes(){
 const make=(id,title,items,directions)=>({id:'hc130-'+id,title,mealKind:'Snaaimomentjes',type:'Hartig',hc118Base:'Stevig knapperig',hc118GF:true,servings:'1',ingredients:items.map(([ingredient,qty,unit])=>({ingredient,qty:String(qty),unit})),directions});
 return [make('kaas','Knäckebröd met belegen kaas',[['Glutenvrij knäckebröd',3,'stuks'],['Belegen kaas',30,'g']],'Beleg vlak voor het eten.'),make('tortilla','Krokante tortillapuntjes met kwarkdip',[['Glutenvrije tortilla',1,'stuks'],['Zonnebloemolie',1,'tl'],['Magere kwark',100,'g'],['Paprikapoeder',0.5,'tl']],'Snijd in puntjes, bestrijk met olie en bak op 180 °C circa 8–12 minuten tot krokant. Laat afkoelen. Serveer met gekruide kwark.'),make('kikkererwt','Geroosterde kikkererwten',[['Kikkererwten uit blik (uitgelekt)',120,'g'],['Zonnebloemolie',1,'tl'],['Paprikapoeder',0.5,'tl']],'Dep droog. Meng met olie en bak op 200 °C circa 25–40 minuten, schud tussendoor. Laat afkoelen. Gebruik gecontroleerd glutenvrije kruiden.')];
}
function hc130SuggestSnacks(){const seeds=hc130SnackRecipes(),deleted=new Set(deletedRecipes().map(String));const add=seeds.filter(r=>!getRecipe(r.id)&&!deleted.has(r.id));if(add.length)saveCustom([...custom(),...add]);const pool=seeds.map(r=>getRecipe(r.id)).filter(r=>r&&metaFor(r.id).hc118Rating!=='no').sort((a,b)=>Number(metaFor(b.id).hc118Rating==='yes')-Number(metaFor(a.id).hc118Rating==='yes'));let left=Math.max(0,7-hc99Rows(recipeWeekPlans().filter(p=>p.week===selectedMenuWeek&&hc91Kind(p)==='Snaaimomentjes')).reduce((n,x)=>n+x.total,0));for(const r of pool.slice(0,2)){if(!left)break;const n=Math.min(left,pool.length===1?left:Math.ceil(left/2));hc100Change(r,n);left-=n;}if(left&&pool.length)hc100Change(pool[0],left);renderWeekMenu();}
function hc118Group(r){return r.hc118Base||r.type||'Overige recepten'}
function hc118PersonalUI(plans,kinds){
 if(hc100Mode!=='plan')return;
 if(!hc100Only&&!hc100Search){for(const section of weekMenuList.querySelectorAll('.hc96-section')){const groups=new Map();for(const row of [...section.querySelectorAll('.hc100-row')]){const r=getRecipe(row.querySelector('[data-detail]').dataset.detail);const key=hc118Group(r);if(!groups.has(key)){const d=document.createElement('details');d.className='hc118-group';const sum=document.createElement('summary');sum.textContent=key;d.append(sum);section.append(d);groups.set(key,d);d.open=sessionStorage.getItem('hc118-open-'+key)==='1';d.ontoggle=()=>sessionStorage.setItem('hc118-open-'+key,d.open?'1':'0')}groups.get(key).append(row)}}}
 for(const row of weekMenuList.querySelectorAll('.hc100-row')){const id=row.querySelector('[data-detail]').dataset.detail;const planned=plans.some(p=>String(p.recipeId)===id);
 const recipe=getRecipe(id);if(recipe&&['Ontbijt zoet','Ontbijt hartig','Lunch'].includes(mealKind(recipe))){const fixed=document.createElement('button');fixed.type='button';fixed.className='hc120-fixed';fixed.textContent=metaFor(id).hc120Fixed?'Vast ✓':'Vast';fixed.title='Vaste maaltijd voor volgende weken';fixed.onclick=()=>{const enabled=!metaFor(id).hc120Fixed;const kinds=mealKind(recipe)==='Lunch'?['Lunch']:['Ontbijt zoet','Ontbijt hartig'];if(enabled){for(const other of allRecipes().filter(r=>kinds.includes(mealKind(r))&&String(r.id)!==id&&metaFor(r.id).hc120Fixed))saveMetaFor(other.id,{hc120Fixed:false});}saveMetaFor(id,{hc120Fixed:enabled});renderWeekMenu()};row.append(fixed);}
 if(!planned)continue;
 const wrap=document.createElement('div');wrap.className='hc119-rating';const button=document.createElement('button');button.type='button';button.className='hc119-status';button.setAttribute('aria-haspopup','true');button.setAttribute('aria-expanded','false');
 const options=[['','?','Nog niet beoordeeld'],['no','×','Niet herhalen'],['yes','✓','Voor herhaling']];
 const update=()=>{const value=metaFor(id).hc118Rating||'',option=options.find(x=>x[0]===value)||options[0];button.dataset.rating=option[0];button.textContent=option[1];button.title=option[2];button.setAttribute('aria-label',option[2]+' – wijzigen')};update();wrap.append(button);
 button.onclick=()=>{const existing=wrap.querySelector('.hc119-options');document.querySelectorAll('.hc119-options').forEach(x=>{x.previousElementSibling.setAttribute('aria-expanded','false');x.remove()});if(existing)return;const menu=document.createElement('div');menu.className='hc119-options';for(const [value,symbol,label] of options){if(value===(metaFor(id).hc118Rating||''))continue;const choice=document.createElement('button');choice.type='button';choice.dataset.rating=value;choice.textContent=symbol;choice.title=label;choice.setAttribute('aria-label',label);choice.onclick=()=>{saveMetaFor(id,{hc118Rating:value});menu.remove();button.setAttribute('aria-expanded','false');update();button.focus()};menu.append(choice)}wrap.append(menu);button.setAttribute('aria-expanded','true');menu.firstElementChild?.focus()};
 wrap.onkeydown=e=>{if(e.key==='Escape'){wrap.querySelector('.hc119-options')?.remove();button.setAttribute('aria-expanded','false');button.focus()}};row.insertBefore(wrap,row.querySelector('.hc99-controls'));
 }
}
document.addEventListener('click',e=>{if(!e.target.closest('.hc119-rating'))document.querySelectorAll('.hc119-options').forEach(x=>{x.previousElementSibling.setAttribute('aria-expanded','false');x.remove()})});
function hc118Start(){return localStorage.getItem('hc118-trial-start')||''}
function hc120Fixed(kind){return allRecipes().find(r=>mealKind(r)===kind&&metaFor(r.id).hc120Fixed&&metaFor(r.id).hc118Rating!=='no')}
function hc120SeedBreakfast(){const id="hc120-zoete-kwark";if(getRecipe(id)||deletedRecipes().map(String).includes(id))return;saveCustom([...custom(),{id,title:"Zoete kwark met havermout",mealKind:"Ontbijt zoet",type:"Kwarkpotje",servings:"1",hc118GF:true,ingredients:[["Magere kwark",250,"g"],["Glutenvrije havermout",40,"g"],["Banaan",1,"stuks"],["Honing",1,"tl"],["Bourbon-vanillesuiker",0.5,"tl"]].map(([ingredient,qty,unit])=>({ingredient,qty:String(qty),unit})),directions:"Pureer banaan met kwark, honing en vanillesuiker. Roer de havermout erdoor."}])}
function hc121Seed(){
 const make=(id,title,mealKind,base,items,directions)=>({id:'hc121-'+id,title,mealKind,type:base,hc118Base:base,servings:'1',hc118GF:true,ingredients:items.map(([ingredient,qty,unit])=>({ingredient,qty:String(qty),unit})),directions});
 const fruit=[['Appel',1,'stuks'],['Honing',1,'el'],['Pindakaas',1,'el']];
 const shared=[['Eieren',2,'stuks'],['Belegen kaas',40,'g'],['Ham',50,'g'],['Tomaat',1,'stuks']];
 const recipes=[make('kwark','Kwark met appel, honing en pindakaas','Ontbijt zoet','Kwarkontbijt',[['Magere kwark',200,'g'],...fruit],'Meng en verdeel over twee bakjes. Koel bewaren.'),make('yoghurt','Griekse yoghurt met appel, honing en pindakaas','Ontbijt zoet','Kwarkontbijt',[['Griekse yoghurt 10%',200,'g'],...fruit],'Meng en verdeel over twee bakjes. Koel bewaren.'),make('werk','Werklunch – crackers met kaas, ham en ei','Lunch','Werklunch',[['Glutenvrije crackers',4,'stuks'],...shared,['Halvarine',10,'g']],'Kook de eieren. Neem crackers en beleg apart gekoeld mee.'),make('thuis','Thuislunch – kaas, ham, ei en rauwkost','Lunch','Thuislunch',[...shared,['Komkommer',0.5,'stuks'],['Griekse yoghurt 10%',50,'g'],['Chilisaus',1,'tl']],'Snijd kaas, ham en rauwkost. Kook de eieren. Meng yoghurt met chilisaus als dip.')];
 const add=recipes.filter(r=>!getRecipe(r.id)&&!deletedRecipes().map(String).includes(r.id));if(add.length)saveCustom([...custom(),...add]);
}
function hc121WorkDays(){const dates=weekDateKeys(selectedMenuWeek);return dates.filter(date=>plannerEntries().some(e=>e.date===date&&e.category==='work'&&!/^(vrij|school)$/i.test(e.title||'')&&e.time&&e.endTime&&e.time<='12:30'&&e.endTime>'12:30')).length}
function hc121Settings(){try{return JSON.parse(localStorage.getItem('hc121-meals')||'{}')}catch{return {}}}
function hc120Fill(){const plans=recipeWeekPlans(),cfg=hc121Settings();if(!plans.some(p=>p.week===selectedMenuWeek&&['Ontbijt zoet','Ontbijt hartig'].includes(hc91Kind(p)))){const r=(cfg.breakfast&&getRecipe(cfg.breakfast))||hc120Fixed('Ontbijt zoet')||hc120Fixed('Ontbijt hartig');if(r)hc100Change(r,7)}if(plans.some(p=>p.week===selectedMenuWeek&&hc91Kind(p)==='Lunch'))return;if(cfg.split){const work=getRecipe('hc121-werk'),home=getRecipe('hc121-thuis'),n=hc121WorkDays();if(work&&home){if(n)hc100Change(work,n);if(n<7)hc100Change(home,7-n)}}else{const r=hc120Fixed('Lunch');if(r)hc100Change(r,7)}}
function hc118Panel(context,plans){const box=document.createElement('details');box.className='hc118-panel';box.innerHTML=`<summary>Vast eetpatroon</summary><div><button class="btn" type="button" data-seed>Basisrecepten toevoegen</button><label><input type="checkbox" data-split> Werklunch / thuislunch volgens rooster</label><label>Ontbijt <select data-breakfast><option value="">Bestaande vaste keuze</option><option value="hc121-kwark">Kwark met appel</option><option value="hc121-yoghurt">Tijdelijk: Griekse yoghurt met appel</option></select></label><small>Lunch op werk bij dienst rond 12:30 · ${hc121WorkDays()} werkdagen. Pas aantallen aan met +/−. Bestaande planning blijft staan.</small><button class="btn primary" type="button" data-fill>Vaste maaltijden overnemen</button></div>`;context.append(box);const cfg=hc121Settings(),split=box.querySelector('[data-split]'),breakfast=box.querySelector('[data-breakfast]');split.checked=!!cfg.split;breakfast.value=cfg.breakfast||'';const save=()=>{hc121Seed();localStorage.setItem('hc121-meals',JSON.stringify({split:split.checked,breakfast:breakfast.value}))};split.onchange=save;breakfast.onchange=save;box.querySelector('[data-seed]').onclick=()=>{hc121Seed();alert('Basisrecepten beschikbaar bij Ontbijt en Lunch.')};box.querySelector('[data-fill]').onclick=()=>{save();hc120Fill();renderWeekMenu()};}
function hc118Seed(){
 const make=(title,mealKind,type,base,servings,items,directions,cost)=>({id:'hc118-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'),title,mealKind,type,hc118Base:base,servings:String(servings),ingredients:items.map(([ingredient,qty,unit])=>({ingredient,qty:String(qty),unit})),directions,cost:String(cost),source:'HC proefmaand',hc118GF:true});
 const q=(title,fruit,qty,unit)=>make(title,'Ontbijt zoet','Kwarkpotje','Kwarkontbijt',1,[['Magere kwark',150,'g'],[fruit,qty,unit]],'Meng de kwark met het fruit. Koel bewaren.',0.65);
 const cake=(title,extra)=>make(title,'Ontbijt zoet','Ontbijtcakeje','Zoete ontbijtcakejes',3,[['Glutenvrije havervlokken',75,'g'],['Magere kwark',150,'g'],['Eieren',2,'stuks'],['Glutenvrij bakpoeder',1,'tl'],...extra],'Meng het beslag, laat 10 minuten rusten. Verdeel over 6 vormpjes. Bak 20–25 minuten op 175 °C. Twee cakejes per portie.',0.55);
 const savory=(title,extra)=>make(title,'Ontbijt hartig','Hartig cakeje','Hartige ontbijtcakejes',3,[['Glutenvrije havervlokken',50,'g'],['Magere kwark',100,'g'],['Eieren',3,'stuks'],['Belegen kaas',40,'g'],['Glutenvrij bakpoeder',1,'tl'],...extra],'Meng alles, verdeel over 6 vormpjes en bak 20–25 minuten op 175 °C. Twee cakejes per portie.',0.65);
 return [q('Banaan-kwark HC','Banaan',1,'stuks'),q('Appel-kwark HC','Appel',1,'stuks'),cake('Banaan ontbijtcakejes',[['Banaan',1,'stuks']]),cake('Appel-kaneel ontbijtcakejes',[['Appel',1,'stuks'],['Kaneel',1,'tl']]),savory('Kaas-bieslookcakejes',[['Bieslook',1,'tl']]),savory('Ham-kaascakejes HC',[['Achterham',75,'g']]),make('Eiersalade HC','Ontbijt hartig','Hartig potje','Eiersalade',1,[['Eieren',2,'stuks'],['Magere kwark',30,'g'],['Mosterd',1,'tl']],'Kook de eieren, koel af, prak met kwark en mosterd.',0.65),make('Kaasomelet HC','Lunch','Omelet','Omelet',1,[['Eieren',2,'stuks'],['Belegen kaas',25,'g']],'Bak de geklopte eieren met kaas in een pan.',0.75),make('Ei-kaasbrood HC','Lunch','Broodgerecht','Broodgerecht',1,[['Glutenvrij brood',4,'sneetjes'],['Eieren',1,'stuks'],['Belegen kaas',25,'g']],'Kook het ei en beleg het brood met ei en kaas.',1.1),make('Appel-kaneel snack','Snaaimomentjes','Zoet','Fruit',1,[['Appel',1,'stuks'],['Kaneel',0.25,'tl']],'Snijd de appel en bestrooi met kaneel.',0.35),make('Banaan snack','Snaaimomentjes','Zoet','Fruit',1,[['Banaan',1,'stuks']],'Pel de banaan.',0.3),make('Wortel met kwarkdip','Snaaimomentjes','Hartig','Rauwkost',1,[['Wortel',100,'g'],['Magere kwark',50,'g'],['Mosterd',0.5,'tl']],'Snijd de wortel. Meng kwark en mosterd.',0.35),make('Kaasblokjes HC','Snaaimomentjes','Hartig','Snackbakje',1,[['Belegen kaas',40,'g']],'Snijd de kaas in blokjes.',0.5)];
}
function hc118Generate(){
 const start=hc118Start(),phase=Math.round((weekMondayFromKey(selectedMenuWeek)-weekMondayFromKey(start))/604800000);if(phase<0){alert('Deze week ligt vóór de proefmaand.');return}
 const seed=hc118Seed();if(phase<4){const ids=new Set(allRecipes().map(r=>String(r.id)));const added=seed.filter(r=>!ids.has(r.id)&&!deletedRecipes().map(String).includes(r.id));if(added.length)saveCustom([...custom(),...added])}
 const pool=allRecipes().filter(r=>mealKind(r)!=='Avondeten'&&metaFor(r.id).hc118Rating!=='no'&&(phase>=4?metaFor(r.id).hc118Rating==='yes'&&r.hc118GF:r.hc118GF));
 const targets=[['Ontbijt zoet','',7],['Ontbijt hartig','',7],['Lunch','',7],['Snaaimomentjes','Zoet',4],['Snaaimomentjes','Hartig',4]],missing=[];
 for(const [kind,type,target] of targets){const match=r=>mealKind(r)===kind&&(!type||r.type===type);let remaining=target-recipeWeekPlans().filter(p=>p.week===selectedMenuWeek&&getRecipe(p.recipeId)&&match(getRecipe(p.recipeId))).reduce((n,p)=>n+Number(p.servings||1),0);if(remaining<=0)continue;
 const candidates=pool.filter(match).sort((a,b)=>{const score=r=>Number(r.cost||2)-0.25*(r.ingredients||[]).filter(i=>stockCoverage(i,'',/glutenvrij/i.test(i.ingredient)?'gf':'').enough).length+(phase<4&&metaFor(r.id).hc118Rating==='yes'?0.15:0);return score(a)-score(b)});if(!candidates.length){missing.push(type||kind);continue}
 const ordered=phase<4?candidates.slice(phase%candidates.length).concat(candidates.slice(0,phase%candidates.length)):candidates;
 for(const r of ordered){const batch=Math.max(1,Number(r.servings)||1);const n=Math.floor(remaining/batch)*batch;if(!n)continue;hc100Change(r,n);remaining-=n;if(!remaining)break}if(remaining)missing.push((type||kind)+' ('+remaining+' porties)');
 }renderWeekMenu();if(missing.length)alert('Niet volledig ingevuld: '+missing.join(', ')+'. Geen geschikte hele batch of goedgekeurd recept.');
}

function hc101Rest(plans){const sizes={'magere kwark':[1000,'g'],'roomkaas light':[200,'g'],'ham':[200,'g'],'glutenvrij brood':[16,'sneetjes']};const totals={};for(const p of plans)for(const i of p.ingredients||[]){const k=String(i.ingredient).toLowerCase().trim(),spec=sizes[k];if(!spec||!String(i.unit).toLowerCase().startsWith(spec[1]==='g'?'g':'sneetje'))continue;const q=parseQtyNumber(i.qty);if(q>0)totals[k]=(totals[k]||0)+q;}return `<details class="hc96-section"><summary>Restjescontrole (indicatie)</summary><small>Voorbeeldverpakkingen; zonder voorraadcorrectie. Controleer je eigen verpakking.</small>${Object.entries(totals).map(([k,q])=>{const [size,u]=sizes[k],rest=Math.ceil(q/size)*size-q;return `<div>${esc(k)}: ${Math.round(q)} ${u} nodig · ${Math.round(rest)} ${u} over</div>`}).join('')||'<small>Geen bekende verpakkingen.</small>'}</details>`}
function hc1473RememberMeals(){try{sessionStorage.setItem("hc1473-meals-view",JSON.stringify({view:recipeModuleView,week:selectedMenuWeek,meal:weekMealView,mode:hc100Mode,back:hc100Back}))}catch(_){}}
function renderWeekMenu(){
  hc1473RememberMeals();
  const y=window.scrollY, openEmpty=new Set([...document.querySelectorAll('.hc104-empty[open]')].map(e=>e.closest('[data-plan-card]')?.dataset.planCard));
  try { renderWeekMenuContent(); } finally {
    document.querySelectorAll('.hc104-empty').forEach(e=>{if(openEmpty.has(e.closest('[data-plan-card]')?.dataset.planCard))e.open=true});
    if(window.scrollY!==y)window.scrollTo(0,y);
  }
}
function renderWeekMenuContent(){
  if(!weekMenuList||!weekMenuTitle)return;
  weekMenuTitle.textContent=weekNumberLabel(selectedMenuWeek);
  const plans=recipeWeekPlans().filter(p=>p.week===selectedMenuWeek).sort((a,b)=>(a.mealDate||a.hc122Date||'9999').localeCompare(b.mealDate||b.hc122Date||'9999')||String(a.mealSlot||'').localeCompare(String(b.mealSlot||'')));
  const context=document.querySelector('#weekMenuContext');
  context.after(weekMenuList); // keep the existing list and its rendering logic
  weekMenuList.classList.add('hidden');
  renderWeekContext(plans.filter(p=>hc91Kind(p)==='Avondeten'));
  const info=context.querySelector('.week-info'), tools=context.querySelector('.week-menu-tools'), picker=context.querySelector('#weekQuickPicker');
  const print=context.querySelector('#weekPrintButton');
  print.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6z"/></svg>';print.title='Weekmenu printen';print.setAttribute('aria-label','Weekmenu printen');
  const modeBar=document.createElement('div');modeBar.className='hc100-tools hc117-mode';modeBar.innerHTML=`<button class="btn ${hc100Mode==='plan'?'primary':''}" data-mode="plan">Plannen</button><button class="btn ${hc100Mode==='prep'?'primary':''}" data-mode="prep">Mealprep</button>`;context.append(modeBar);modeBar.querySelectorAll('button').forEach(b=>b.onclick=()=>{hc100Mode=b.dataset.mode;weekMealView=hc100Mode==='plan'?'dinner':'';hc100Search='';hc100Only=true;renderWeekMenu()});
  if(hc100Mode==='plan')hc118Panel(context,plans);
  const categories=[['info','Weekinfo & voorraad',[]],['dinner','Avondeten',['Avondeten']],['personal','Ontbijt',['Ontbijt zoet','Ontbijt hartig']],['lunch','Lunch',['Lunch']],['snacks','Snaaien',['Snaaimomentjes']]];
  const active=weekMealView==='prep'?hc100Back:weekMealView;
  for(const [key,label,kinds] of categories){
    if(hc100Mode==='prep'&&key==='info')continue;
    const section=document.createElement('section');section.className='hc116-section';
    const count=new Set(plans.filter(p=>kinds.includes(hc91Kind(p))).map(p=>String(p.recipeId))).size;
    const open=active===key;
    section.innerHTML=`<button type="button" class="hc116-toggle ${open?'active':''}" aria-expanded="${open}"><strong>${label}</strong>${key==='info'?'':`<small>${count} ${count===1?'recept':'recepten'}</small>`}<span aria-hidden="true">${open?'⌃':'⌄'}</span></button>`;
    section.firstElementChild.onclick=()=>{weekMealView=open?'':key;hc100Only=true;hc100Search='';renderWeekMenu()};
    context.append(section);
    if(open){
      if(key==='info'){section.insertAdjacentHTML('beforeend',hc91Freezer()+hc101Rest(plans));info.open=true;section.append(info);hc107Bind(section);}
      else {if(key==='dinner'&&weekMealView!=='prep'&&hc100Mode==='plan'){const toolbar=document.createElement("div");toolbar.className="hc1477-dinner-tools";toolbar.append(tools);const auto=document.createElement("button");auto.type="button";auto.className="btn primary";auto.textContent="Weekmenu aanvullen";auto.onclick=hc122Fill;toolbar.append(auto);section.append(toolbar,picker);}section.append(weekMenuList);weekMenuList.classList.remove('hidden');}
    }
  }
  const printRow=document.createElement('div');printRow.className='hc116-print';printRow.append(print);context.append(printRow);
  if(info.parentElement===context)info.remove();if(tools.parentElement===context)tools.remove();if(picker.parentElement===context)picker.remove();
  if(!active||active==='info'){weekMenuList.innerHTML='';return;}
  if(['personal','lunch','snacks'].includes(weekMealView)){hc100Render(plans);return}
  if(weekMealView==='dinner'&&hc100Mode==='prep'){weekMenuList.innerHTML='<p class="hc117-note">Avondeten wordt via het weekmenu bereid; mealpreprondes zijn beschikbaar voor ontbijt, lunch en snaaien.</p>';return;}
  if(weekMealView==='prep'){const roundKinds=categories.find(c=>c[0]===hc100Back)?.[2]||[];const roundPlans=plans.filter(p=>roundKinds.includes(hc91Kind(p)));weekMenuList.innerHTML=hc91Prep(roundPlans);weekMenuList.querySelector('#hc99Back').onclick=()=>{weekMealView=hc100Back;renderWeekMenu()};weekMenuList.querySelector('#hc97Clear').onclick=()=>{hc99Clear(roundPlans);weekMealView=hc100Back;renderWeekMenu()};weekMenuList.querySelector('#hc99Finish')?.addEventListener('click',()=>{const selected=hc99Rows(roundPlans).filter(x=>x.n>0);if(!selected.length)return;if(!confirm('Deze porties als bereid registreren?'))return;(hc99Rounds[selectedMenuWeek]??=[]).push(Object.fromEntries(selected.map(x=>[x.key,x.n])));hc99SaveRounds();hc99Clear(roundPlans);weekMealView=hc100Back;renderWeekMenu()});weekMenuList.querySelector('#hc99Undo')?.addEventListener('click',()=>{if(!confirm('Laatste afgeronde ronde terugdraaien?'))return;hc99Rounds[selectedMenuWeek].pop();hc99SaveRounds();renderWeekMenu()});return;}

  const visiblePlans=plans.filter(p=>weekMealView==='personal'?['Ontbijt zoet','Ontbijt hartig','Lunch'].includes(hc91Kind(p)):weekMealView==='snacks'?isSnackPlan(p):hc91Kind(p)==='Avondeten');
  if(weekMealView==='snacks')renderSnackTools(context,visiblePlans);
  if(!visiblePlans.length&&weekMealView!=='dinner'){weekMenuList.innerHTML=`<div class="week-menu-empty">Voor deze week zijn nog geen recepten geselecteerd.<br><button class="btn primary" id="weekMenuFindRecipes" type="button">Recept kiezen</button></div>`;weekMenuList.querySelector('#weekMenuFindRecipes')?.addEventListener('click',()=>{if(weekMealView==='snacks')context.querySelector('#snackChoose')?.click();else showRecipeModule('recipes')});return}
  const stockStatusText=(coverage)=>{if(!coverage.matched)return 'Niet in voorraad';return coverage.alternative?`Alternatief in huis: ${coverage.product?.name||''}`:'In huis'};
  const renderCard=(p,compact=false)=>{const expanded=expandedWeekPlans.has(String(p.id));const personal=hc91Kind(p)!=='Avondeten',all=p.ingredients||[],last=all.at(-1),drinkIndex=p.drink&&last&&last.ingredient===p.drink&&parseQtyNumber(last.qty)===250&&last.unit==='ml'?all.length-1:-1;const rows=(drink=false)=>all.map((i,index)=>{if((index===drinkIndex)!==drink)return '';const coverage=stockCoverage(i,i.stockProductId||'',/glutenvrij/i.test(i.ingredient)?'gf':'');return `<div class="week-stock-row ${coverage.enough?'enough':coverage.matched?'partial':'missing'}"><label class="week-gather-label"><input type="checkbox" data-hc103-buy="${index}" ${!i.ordered&&(i.shoppingSelected??!coverage.enough)?'checked':''} ${i.ordered?'disabled':''}><span class="hc89-ing">${esc([hc89Qty(i.qty,i.unit),i.unit,i.ingredient||'Ingrediënt'].filter(Boolean).join(' '))}</span></label><button type="button" class="hc103-stock" data-hc103-stock="${index}">${coverage.enough?'In huis':'Geen voorraad'}</button>${p.hc103Picnic||i.ordered?`<button type="button" class="hc103-p ${i.ordered?'ordered':''}" data-hc103-p="${index}" aria-pressed="${!!i.ordered}">P</button>`:''}</div>`}).join('');return `<article class="week-menu-card ${compact?'hc96-compact':''} ${expanded?'expanded':''}" data-plan-card="${esc(p.id)}"><button class="week-menu-recipe-link" data-toggle-week-recipe="${esc(p.id)}" type="button" aria-expanded="${expanded?'true':'false'}"><span><strong>${esc(compact?hc96Title(p.title):p.title||'Recept')}${all.some(i=>i.ordered)?' <span class="hc103-p ordered">P</span>':''}</strong>${personal?`<small>${compact?esc(p.servings||1)+'×':p.servings?esc(p.servings)+(personal?(Number(p.servings)===1?' portie':' porties'):(Number(p.servings)===1?' persoon':' personen')):''}</small>`:''}</span><span class="go">${expanded?'⌃':'⌄'}</span></button>${expanded?`<div class="week-menu-expanded"><div class="hc89-toolbar"><label class="week-menu-servings">${personal?'Porties':'Personen'} <input type="number" min="1" inputmode="numeric" ${p.mealDate?'disabled':''} data-plan-servings="${esc(p.id)}" value="${esc(p.servings||getRecipe(p.recipeId)?.servings||1)}"></label><button class="btn" data-open-week-recipe="${esc(p.recipeId)}" title="Wijzigen" aria-label="Wijzigen">✎</button><button class="btn danger" data-remove-plan="${esc(p.id)}" title="Verwijderen" aria-label="Verwijderen">✕</button><details class="hc89-move"><summary aria-label="Verplaatsen" title="Verplaatsen">↔</summary><select data-move-week="${esc(p.id)}" aria-label="Andere week">${menuWeekOptions(p.week)}</select><button class="btn" data-move-plan="${esc(p.id)}">Verplaatsen</button></details></div><div class="week-menu-stock-check"><div class="week-menu-stock-title">Ingrediënten</div><label class="hc103-picnic"><input type="checkbox" data-hc103-picnic ${p.hc103Picnic||all.some(i=>i.ordered)?'checked':''}> Bestellen bij Picnic</label>${rows()}</div><div class="week-inline-directions"><div class="week-menu-stock-title">Bereiding</div><div class="week-directions-text">${hc89Directions(getRecipe(p.recipeId)?.directions)}</div></div>${drinkIndex>=0?`<div class="week-inline-directions"><div class="week-menu-stock-title">Erbij drinken</div>${rows(true)}</div>`:''}${!personal?`<label class="week-eaten"><input type="checkbox" data-snack-eaten="${esc(p.id)}" ${p.cooked?'checked':''}> Gegeten</label>${p.cooked?`<details class="hc104-empty"><summary>Welke ingrediënten zijn op?</summary>${all.map((i,j)=>`<label><input type="checkbox" data-hc104-empty="${j}" ${i.hc104Empty?'checked':''}> ${esc(i.ingredient)}</label>`).join('')}</details>`:''}<label class="hc103-repeat"><input type="checkbox" data-hc104-repeat ${getRecipe(p.recipeId)?.hc103Repeat?'checked':''}> Voor herhaling vatbaar</label>${getRecipe(p.recipeId)?.hc103Repeat?`<label>Opnieuw voorstellen na <select data-hc104-weeks>${[2,3,4,6,8].map(n=>`<option value="${n}" ${Number(getRecipe(p.recipeId)?.hc103Weeks||4)===n?'selected':''}>${n} weken</option>`).join('')}</select></label>`:''}`:''}</div>`:''}</article>`};
  const compactGroups=ps=>hc96Group(ps).map(group=>{
    if(group.length===1)return renderCard(group[0],true).replace('</button>','</button>'+hc99Picker(group));
    const id='hc96:'+group.map(p=>String(p.id)).join('|'),expanded=expandedWeekPlans.has(id),total=group.reduce((n,p)=>n+(Number(p.servings)||1),0);
    return `<article class="week-menu-card hc96-compact ${expanded?'expanded':''}"><button type="button" class="week-menu-recipe-link" data-toggle-week-recipe="${esc(id)}" aria-expanded="${expanded}"><span><strong>${esc(hc96Title(group[0].title))}</strong><small>${total}×</small></span><span class="go">${expanded?'⌃':'⌄'}</span></button>${hc99Picker(group)}${expanded?`<div class="hc96-group-detail"><details open><summary>Ingrediënten en bereiding voor ${total} porties</summary>${(scaledRecipe(getRecipe(group[0].recipeId)||{ingredients:[],servings:1},total).ingredients||[]).map(i=>`<div>${esc([hc89Qty(i.qty,i.unit),i.unit,i.ingredient].filter(Boolean).join(' '))}</div>`).join('')}<div class="week-directions-text">${hc89Directions(getRecipe(group[0].recipeId)?.directions)}</div></details><details><summary>Afzonderlijke planningen wijzigen</summary>${group.map(p=>renderCard(p,true)).join('')}</details></div>`:''}</article>`;
  }).join('');
  if(weekMealView==='personal'){
    weekMenuList.innerHTML=['Ontbijt zoet','Ontbijt hartig','Lunch'].map(k=>`<section class="personal-meal-day hc96-section"><h3>${k}</h3>${compactGroups(visiblePlans.filter(p=>hc91Kind(p)===k))}</section>`).join('');
  }else if(weekMealView==='snacks')weekMenuList.innerHTML=['Hartig','Zoet','Overig'].map(k=>`<section class="personal-meal-day hc96-section"><h3>${k}</h3>${compactGroups(visiblePlans.filter(p=>{const t=recipeType(getRecipe(p.recipeId));return k==='Overig'?!['Hartig','Zoet'].includes(t):t===k}))}</section>`).join('');else {const dates=weekDateKeys(selectedMenuWeek),labels=['Ma','Di','Wo','Do','Vr','Za','Zo'];const assigned=new Set();const row=p=>{assigned.add(String(p.id));return `<div class="hc124-meal">${renderCard(p)}<button type="button" class="hc124-swap" data-hc122-replace="${esc(p.id)}" aria-label="Ander gerecht" title="Ander gerecht">↻</button>${dates.filter((_,i)=>![2,5].includes(i)).includes(hc125Date(p))?`<button type="button" class="hc124-swap hc125-ruil ${hc125Swap?.week===selectedMenuWeek&&hc125Swap.id===String(p.id)?'hc125-active':''}" data-hc125-ruil="${esc(p.id)}" aria-label="Dag ruilen" title="Dag ruilen">⇄</button>`:''}</div>`};weekMenuList.innerHTML=dates.map((d,i)=>{const ps=visiblePlans.filter(p=>hc125Date(p)===d);return `<div class="hc124-day${d===hc131TodayKey()?' hc131-today':''}" data-hc131-date="${d}"><span>${labels[i]}</span><div class="hc1477-day-content"><div class="hc1477-day-meals">${hc126Skipped(plans,d)?'Geen maaltijd':ps.length?ps.map(row).join(''):i===2?'Friet met snacks':i===5?'Soep met brood':'Nog niet gepland'}</div><button type="button" class="hc124-swap" data-hc126-skip="${d}" title="${hc126Skipped(plans,d)?'Dag vrijgeven':'Geen maaltijd'}">${hc126Skipped(plans,d)?'+':'−'}</button></div></div>`}).join('')+visiblePlans.filter(p=>!assigned.has(String(p.id))).map(p=>row(p)+`<select data-hc126-place="${esc(p.id)}" aria-label="Dag kiezen"><option value="">Dag kiezen</option>${hc126Dates(plans).filter(d=>!visiblePlans.some(q=>hc125Date(q)===d)).map(d=>`<option value="${d}">${labels[dates.indexOf(d)]}</option>`).join('')}</select>`).join('');weekMenuList.querySelectorAll('[data-hc126-skip]').forEach(b=>b.onclick=()=>hc126Toggle(b.dataset.hc126Skip));weekMenuList.querySelectorAll('[data-hc126-place]').forEach(b=>b.onchange=()=>hc126Place(b.dataset.hc126Place,b.value));if(hc125Swap?.week===selectedMenuWeek)weekMenuList.insertAdjacentHTML('afterbegin','<p class="hc125-hint">Kies het gerecht waarmee je wilt ruilen.</p>');weekMenuList.querySelectorAll('[data-hc125-ruil]').forEach(b=>b.onclick=()=>hc125Ruil(b.dataset.hc125Ruil));weekMenuList.querySelectorAll('[data-hc122-replace]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();hc122Replace(b.getAttribute('data-hc122-replace'))}));}
  if(['personal','snacks'].includes(weekMealView)){const n=hc99Rows(plans).reduce((sum,x)=>sum+x.n,0);weekMenuList.insertAdjacentHTML('afterbegin',`<div class="hc99-start"><button class="btn primary" id="hc99Start" ${n?'':'disabled'}>Mealprep starten (${n})</button><small>Te bereiden / nog gepland</small></div>`);weekMenuList.querySelector('#hc99Start').onclick=()=>{weekMealView='prep';renderWeekMenu()};hc99Bind(plans)}
  weekMenuList.querySelectorAll('[data-hc103-buy],[data-hc103-stock],[data-hc103-p],[data-hc103-picnic]').forEach(el=>{const handler=()=>{const a=recipeWeekPlans(),p=a.find(x=>String(x.id)===el.closest('[data-plan-card]')?.dataset.planCard);if(!p)return;if(el.hasAttribute('data-hc103-picnic')){if(!el.checked&&p.ingredients.some(i=>i.ordered)&&!confirm('Picnic-markeringen verwijderen?')){el.checked=true;return}p.hc103Picnic=el.checked;if(!el.checked)p.ingredients.forEach(i=>{if(i.ordered){i.ordered=false;i.shoppingSelected=i.hc103PreviousBuy??false}})}else{const i=p.ingredients[Number(el.dataset.hc103Buy??el.dataset.hc103Stock??el.dataset.hc103P)];if(!i)return;if(el.hasAttribute('data-hc103-buy')){i.shoppingSelected=el.checked;i.hc103ExplicitBuy=el.checked;i.done=false;i.shoppingQty=el.checked?[i.qty,i.unit].filter(Boolean).join(' '):''}else if(el.hasAttribute('data-hc103-p')){if(!i.ordered){i.hc103PreviousBuy=i.shoppingSelected??!stockCoverage(i).enough;i.shoppingSelected=false;i.done=false;i.ordered=true}else{i.ordered=false;i.shoppingSelected=i.hc103PreviousBuy??false}}else{const products=stockProducts(),matches=products.filter(x=>x.stockRole!=='hidden'&&!x.temporary&&!x.stockExcluded&&ingredientMatchesProduct(i.ingredient,x));let product=matches.find(x=>String(x.id)===String(i.stockProductId))||matches.find(x=>x.status==='In huis')||matches[0];if(!product){product={id:Date.now(),name:i.ingredient,category:i.category||'Overig',quantity:'',unit:'',status:'Niet in huis',shopping:false,done:false};products.push(product)}product.status=product.status==='In huis'?'Niet in huis':'In huis';product.inventoryUpdatedAt=Date.now();product.stockRole=product.stockRole||'standard';i.stockProductId=product.id;if(product.status==='In huis'){i.shoppingSelected=false;i.done=false;i.shoppingQty=''}hc1476SaveRecipeStock(products);window.dispatchEvent(new Event('huize-chaos-products-changed'))}}saveRecipeWeekPlans(a,p);renderWeekMenu()};if(el.tagName==='INPUT')el.onchange=handler;else el.onclick=handler});
  weekMenuList.querySelectorAll('[data-week-gather]').forEach(x=>x.onchange=()=>{const id=x.closest('[data-plan-card]').dataset.planCard,p=visiblePlans.find(p=>String(p.id)===id),index=Number(x.dataset.weekGather),i=p?.ingredients?.[index];if(!i)return;const key=JSON.stringify([index,i.qty,i.unit,i.ingredient]),checks=weekGatherChecks.get(id)||new Set();if(x.checked)checks.add(key);else checks.delete(key);weekGatherChecks.set(id,checks)});
  weekMenuList.querySelectorAll('[data-hc104-empty],[data-hc104-repeat],[data-hc104-weeks]').forEach(el=>el.onchange=()=>{const a=recipeWeekPlans(),p=a.find(x=>String(x.id)===el.closest('[data-plan-card]').dataset.planCard);if(!p)return;if(el.hasAttribute('data-hc104-empty')){const i=p.ingredients[Number(el.dataset.hc104Empty)],products=stockProducts(),product=products.find(x=>String(x.id)===String(i.stockProductId)&&ingredientMatchesProduct(i.ingredient,x))||products.find(x=>x.stockRole!=='hidden'&&!x.temporary&&!x.stockExcluded&&ingredientMatchesProduct(i.ingredient,x));if(product){product.status=el.checked?'Niet in huis':'In huis';product.inventoryUpdatedAt=Date.now();hc1476SaveRecipeStock(products);window.dispatchEvent(new Event('huize-chaos-products-changed'))}i.hc104Empty=el.checked;hc105SkipRender=true;try{saveRecipeWeekPlans(a,p)}finally{hc105SkipRender=false}return}const r=getRecipe(p.recipeId);if(!r)return;const updated={...r,hc103Repeat:el.hasAttribute('data-hc104-repeat')?el.checked:r.hc103Repeat,hc103Weeks:el.hasAttribute('data-hc104-weeks')?Number(el.value):Number(r.hc103Weeks||4)};if(BASE.some(x=>String(x.id)===String(r.id))){write('hc_recipe_'+r.id,updated);invalidateRecipeCaches();scheduleSync()}else saveCustom(custom().map(x=>String(x.id)===String(r.id)?updated:x));renderWeekMenu()});
  weekMenuList.querySelectorAll('[data-snack-eaten]').forEach(x=>x.onchange=()=>{const a=recipeWeekPlans(),p=a.find(p=>String(p.id)===x.dataset.snackEaten);if(p){p.cooked=x.checked;p.hc104EatenAt=x.checked?Date.now():null;saveRecipeWeekPlans(a,p);renderWeekMenu();if(x.checked)weekMenuList.querySelector('[data-plan-card="'+CSS.escape(String(p.id))+'"] .hc104-empty')?.setAttribute('open','')}});
  weekMenuList.querySelectorAll('[data-toggle-week-recipe]').forEach(btn=>btn.addEventListener('click',()=>{const id=String(btn.dataset.toggleWeekRecipe);if(expandedWeekPlans.has(id))expandedWeekPlans.delete(id);else expandedWeekPlans.add(id);renderWeekMenu()}));
  const applyPlannedServings=(input)=>{const plans=recipeWeekPlans(),plan=plans.find(x=>String(x.id)===String(input.dataset.planServings)),target=Math.max(1,Number(input.value)||1);if(!plan)return;const recipe=getRecipe(plan.recipeId);if(!recipe)return;const previous=plan.ingredients||[],scaled=scaledRecipe(recipe,target),gf=Math.max(0,Math.min(target,Number(plan.gfPersons)||0));plan.servings=String(target);plan.ingredients=(scaled.ingredients||[]).flatMap((i,n)=>hc133PlanRows(i,n,target,gf,previous));if(plan.drink){const i=previous.find(x=>x.ingredient===plan.drink);if(i)plan.ingredients.push({...i,id:String(plan.ingredients.length),qty:String(target*250),shoppingQty:String(target*250)+' ml'});}plan.gfPersons=gf;saveRecipeWeekPlans(plans,plan);input.blur();renderWeekMenu()};
  weekMenuList.querySelectorAll('[data-plan-servings]').forEach(input=>{input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyPlannedServings(input)}});input.addEventListener('change',()=>applyPlannedServings(input))});
  weekMenuList.querySelectorAll('[data-open-week-recipe]').forEach(btn=>btn.addEventListener('click',()=>{const r=getRecipe(btn.dataset.openWeekRecipe);if(!r){alert('Dit recept is niet meer beschikbaar in Recepten.');return}const plan=recipeWeekPlans().find(x=>String(x.id)===btn.closest("[data-plan-card]")?.dataset.planCard);pushRecipeHistory({hcRecipeKind:'recipe',hcRecipeId:String(r.id),hcRecipeReturn:'weekmenu'});openedFromWeekMenu=true;current=String(r.id);edited=JSON.parse(JSON.stringify(r));if(hc91Kind(plan||{})==='Avondeten'&&plan?.ingredients?.length&&!plan.mealDate)edited.ingredients=JSON.parse(JSON.stringify(plan.ingredients));displayServings=String(hc91Kind(plan||{})==='Avondeten'?(plan?.servings||r.servings||''):(r.servings||1));weekMenuPanel?.classList.add('hidden');recipeLibraryPanel?.classList.add('hidden');hideList();showView('ingredients')}));
  weekMenuList.querySelectorAll('[data-move-plan]').forEach(btn=>btn.addEventListener('click',()=>{const plans=recipeWeekPlans(),plan=plans.find(x=>String(x.id)===String(btn.dataset.movePlan)),select=weekMenuList.querySelector(`[data-move-week="${CSS.escape(String(btn.dataset.movePlan))}"]`);if(!plan||!select)return;const oldWeek=plan.week,newWeek=select.value;if(newWeek===oldWeek)return;if(plan.mealDate){const day=weekDateKeys(oldWeek).indexOf(plan.mealDate);const next=weekDateKeys(newWeek)[Math.max(0,day)];if(plans.some(p=>p.id!==plan.id&&p.mealDate===next&&p.mealSlot===plan.mealSlot)){alert("Dit eetmoment is al bezet.");return}plan.mealDate=next}plan.week=newWeek;saveRecipeWeekPlans(plans,plan);expandedWeekPlans.delete(String(plan.id));renderWeekMenu()}));
  weekMenuList.querySelectorAll('[data-remove-plan]').forEach(btn=>btn.addEventListener('click',async()=>{const plans=recipeWeekPlans(),plan=plans.find(x=>String(x.id)===String(btn.dataset.removePlan));if(!plan)return;const ok=await confirmWeekPlanRemoval(plan,selectedMenuWeek);if(!ok)return;expandedWeekPlans.delete(String(plan.id));const removedId=String(btn.dataset.removePlan),deleted=recipeWeekDeleted();deleted[removedId]=Date.now();saveRecipeWeekDeleted(deleted);saveRecipeWeekPlans(plans.filter(x=>String(x.id)!==removedId));renderWeekMenu()}));
}
function hc131TodayKey(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function hc131ScrollToday(){if(recipeModuleView==='weekmenu'&&selectedMenuWeek===isoWeekKey(new Date()))weekMenuList.querySelector('.hc131-today')?.scrollIntoView({block:'start'});}
let hc131FirstMenu=true;
function showRecipeModule(view,fromHistory=false){
  const safe=view==='recipes'?'recipes':'weekmenu',recipes=safe==='recipes',changed=recipeModuleView!==safe;
  recipeModuleView=safe;
  hc1473RememberMeals();
  document.querySelector('.recipes')?.classList.remove('recipe-detail-open');
  detail?.classList.add('hidden');
  weekMenuPanel?.classList.toggle('hidden',recipes);
  recipeLibraryPanel?.classList.toggle('hidden',!recipes);
  showWeekMenuButton?.classList.toggle('active',!recipes);
  showRecipesButton?.classList.toggle('active',recipes);
  if(recipes){
    list.classList.remove('hidden');pendingBox.classList.remove('hidden');search.classList.remove('hidden');
    // Eerst de tab direct zichtbaar maken; de zwaardere receptenlijst volgt in het volgende frame.
    requestAnimationFrame(()=>{renderList();renderSmartRecipePicker()});
  }else{
    const fresh=hc131FirstMenu||(!fromHistory&&changed);hc131FirstMenu=false;const returning=new URLSearchParams(location.search).has("hc104return")||new URLSearchParams(location.search).has("hcnav");if(fresh&&!returning){selectedMenuWeek=isoWeekKey(new Date());weekMealView="dinner";}requestAnimationFrame(()=>{renderWeekMenu();if(fresh&&!returning)hc131ScrollToday();});
  }
  if(recipeHistoryReady&&!fromHistory&&changed)history.pushState({...history.state,hcRecipeScreen:'module',hcRecipeModule:safe,hcRecipeKind:'',hcRecipeId:''},'',location.href);
}
window.hcShowRecipeModule=showRecipeModule;
showWeekMenuButton?.addEventListener('click',()=>showRecipeModule('weekmenu'));
showRecipesButton?.addEventListener('click',()=>showRecipeModule('recipes'));
document.querySelector('#weekMenuPrev')?.addEventListener('click',()=>{selectedMenuWeek=shiftMenuWeek(selectedMenuWeek,-1);localStorage.setItem(WEEK_MENU_SELECTED_KEY,selectedMenuWeek);renderWeekMenu()});
document.querySelector('#weekMenuNext')?.addEventListener('click',()=>{selectedMenuWeek=shiftMenuWeek(selectedMenuWeek,1);localStorage.setItem(WEEK_MENU_SELECTED_KEY,selectedMenuWeek);hc120Fill();renderWeekMenu()});
document.querySelector('#weekMenuTitle')?.addEventListener('click',()=>{selectedMenuWeek=isoWeekKey(new Date());weekMealView='dinner';localStorage.setItem(WEEK_MENU_SELECTED_KEY,selectedMenuWeek);renderWeekMenu();hc131ScrollToday()});
function warmStockFitCache(){
  const recipes=allRecipes(),inhouse=stockProducts().filter(p=>p.stockRole!=='hidden'&&p.status==='In huis'&&isFoodProduct(p));
  let i=0;
  const step=deadline=>{
    const started=performance.now();
    while(i<recipes.length&&(deadline?.timeRemaining?.()>3||performance.now()-started<8)){recipeStockFit(recipes[i++],inhouse)}
    if(i<recipes.length){if('requestIdleCallback'in window)requestIdleCallback(step,{timeout:800});else setTimeout(()=>step(null),20)}
  };
  if('requestIdleCallback'in window)requestIdleCallback(step,{timeout:1200});else setTimeout(()=>step(null),400);
}
warmStockFitCache();
let hc105SkipRender=false;
window.addEventListener('huize-chaos-recipe-weeks-changed',()=>{if(!hc105SkipRender)renderWeekMenu();if(recipeModuleView==='recipes')renderSmartRecipePicker()});
window.addEventListener('huize-chaos-products-changed',()=>{stockProductsRawCache=null;stockFitCache.clear();stockIngredientMatchCache.clear();if(recipeModuleView==='recipes'&&smartRecipeMode==='stock')renderSmartRecipePicker()});
window.addEventListener('storage',e=>{if(e.key===RECIPE_WEEK_KEY)renderWeekMenu();if(e.key===STOCK_KEY){stockProductsRawCache=null;stockFitCache.clear();stockIngredientMatchCache.clear();if(recipeModuleView==='recipes'&&smartRecipeMode==='stock')renderSmartRecipePicker()}});
if(hc1473RecipeResume){if(['','info','dinner','personal','lunch','snacks','prep'].includes(hc1473RecipeState.meal))weekMealView=hc1473RecipeState.meal;if(['plan','prep'].includes(hc1473RecipeState.mode))hc100Mode=hc1473RecipeState.mode;if(['personal','lunch','snacks'].includes(hc1473RecipeState.back))hc100Back=hc1473RecipeState.back;}
const hc1473InitialMeals=stockIngredientQuery?'recipes':hc1473RecipeResume&&hc1473RecipeState.view==='recipes'?'recipes':'weekmenu';
showRecipeModule(hc1473InitialMeals,true);
history.replaceState({...history.state,hcRecipeScreen:'module',hcRecipeModule:hc1473InitialMeals,hcRecipeKind:'',hcRecipeId:''},'',location.href);
recipeHistoryReady=true;
window.addEventListener('popstate',event=>{
  const state=event.state||{};
  if(state.hcRecipeScreen==='module'){openedFromWeekMenu=false;returnEventId='';backListDirect();showRecipeModule(state.hcRecipeModule||'weekmenu',true);return}
  if(state.hcRecipeScreen==='detail'&&state.hcRecipeId){
    recipeModuleView=state.hcRecipeReturn||state.hcRecipeModule||'recipes';
    if(state.hcRecipeKind==='pending')openPending(state.hcRecipeId,{fromHistory:true});else openRecipe(state.hcRecipeId,{fromHistory:true});
  }
});
function updateShoppingPlanServings(recipe,target){
  const params=new URLSearchParams(location.search),planId=params.get('plan')||'';
  if(!planId)return;
  const plans=recipeWeekPlans(),plan=plans.find(x=>String(x.id)===String(planId));
  if(!plan)return;
  const previous=plan.ingredients||[],scaled=scaledRecipe(recipe,target);
  const gf=Math.max(0,Math.min(target,Number(plan.gfPersons)||0));
  plan.servings=String(target);
  plan.ingredients=(scaled.ingredients||[]).map((i,n)=>{
    const old=previous.find(x=>String(x.id)===String(n))||previous[n]||{};
    const coverage=stockCoverage(i,old.stockProductId||i.stockProductId||'',/glutenvrij/i.test(i.ingredient)?'gf':'');
    return {
      ...old,
      id:String(n),
      qty:i.qty||'',
      unit:i.unit||'',
      ingredient:i.ingredient||'',
      memo:i.memo||'',
      done:Boolean(old.done),
      ordered:Boolean(old.ordered),
      stockEnough:Boolean(coverage.enough),
      stockProductId:coverage.matched?(coverage.product?.id??''):'',
      stockLabel:coverage.matched?coverage.label:'',
      shoppingQty:coverage.enough?'':(coverage.shortage?[coverage.shortage.qty,coverage.shortage.unit].filter(Boolean).join(' '):[i.qty,i.unit].filter(Boolean).join(' ')),
      store:coverage.matched?(coverage.product?.store||''):'',
      category:coverage.matched?(coverage.product?.category||''):(old.category||'')
    };
  });
  plan.gfPersons=gf;
  saveRecipeWeekPlans(plans,plan);
}

function showReadonlyRecipe(r,view='ingredients'){
  const m=metaFor(r.id),memo=m.memo||'';current=String(r.id);edited=JSON.parse(JSON.stringify(r));displayServings=String(new URLSearchParams(location.search).get('servings')||r.servings||'');hideList();
  const sourceBits=[];if(r.source)sourceBits.push(`Bron: ${esc(r.source)}`);if(r.sourceUrl)sourceBits.push(`<a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener">Bron openen</a>`);
  const render=tab=>{detail.innerHTML=`<div class="detail-head"><div><h2>${esc(r.title)}</h2><small>Basis: ${esc(r.servings||displayServings||'?')} personen</small>${sourceBits.length?`<div class="recipe-source">${sourceBits.join(' · ')}</div>`:''}</div><div class="actions"><button class="btn primary" id="backShopping">← Terug naar boodschappenlijst</button></div></div><div class="recipe-serving-control"><label>Aantal personen <input id="readonlyServings" type="number" min="1" inputmode="numeric" value="${esc(displayServings||r.servings||1)}"></label><small>Ingrediënten en de gekoppelde boodschappenlijst worden direct aangepast.</small></div>${memo?`<div class="recipe-readonly-memo"><strong>Memo</strong><div>${esc(memo)}</div></div>`:''}<div class="tabs readonly-tabs"><button class="tab ${tab==='ingredients'?'active':''}" data-ro-v="ingredients">Ingrediënten</button><button class="tab ${tab==='directions'?'active':''}" data-ro-v="directions">Bereiding</button></div><div id="recipeViewBody">${tab==='ingredients'?ingredients(r):`<div class="panel directions">${hc89Directions(r.directions)}</div>`}</div>`;
    detail.querySelector('#backShopping').onclick=()=>{window.location.href='../boodschappen/?page=list'};detail.querySelectorAll('[data-ro-v]').forEach(b=>b.onclick=()=>render(b.dataset.roV));const servings=detail.querySelector('#readonlyServings');if(servings){const apply=()=>{const target=Math.max(1,Number(servings.value)||1);displayServings=String(target);updateShoppingPlanServings(r,target);render(tab)};servings.addEventListener('change',apply);servings.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply()}})}
  };render(view==='directions'?'directions':'ingredients');
}
const directParams=new URLSearchParams(location.search),directRecipe=directParams.get('recipe');
if(directRecipe){const r=getRecipe(directRecipe);if(r){weekMenuPanel?.classList.add('hidden');recipeLibraryPanel?.classList.add('hidden');if(directParams.get('readonly')==='shopping')showReadonlyRecipe(r,directParams.get('view')||'ingredients');else{returnEventId=directParams.get('event')||'';current=String(r.id);edited=JSON.parse(JSON.stringify(r));displayServings=directParams.get('servings')||String(r.servings||'');hideList();showView(directParams.get('view')==='directions'?'directions':'ingredients')}}}

// V1.3.116 - slimme bulkinvoer voor handmatige recepten toegevoegd.


// V1.3.116 - handmatig recept toevoegen met slimme algemene bulkinvoer
function normalizeBulkUnit(unit){
  const u=String(unit||'').trim().toLowerCase().replace(/^stuk\(s\)$/,'stuk');
  const map={'g':'gram','gr':'gram','gram':'gram','eetlepel':'el','eetlepels':'el','tablespoon':'el','tablespoons':'el','tbsp':'el','theelepel':'tl','theelepels':'tl','teaspoon':'tl','teaspoons':'tl','tsp':'tl','stuk':'','stuks':'','stuk(s)':'','zakje(s)':'zakje','zakjes':'zakje','teentje':'teentje','teentjes':'teentjes'};
  return Object.prototype.hasOwnProperty.call(map,u)?map[u]:u;
}
function bulkFractionNumber(value){
  const s=String(value||'').trim();
  const map={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
  if(map[s]!=null)return s;
  const mixed=s.match(/^(\d+)\s*([¼½¾⅓⅔⅛⅜⅝⅞])$/);if(mixed&&map[mixed[2]]!=null)return `${mixed[1]}${mixed[2]}`;
  const hfHalf=s.match(/^(\d)1\/2$/);if(hfHalf)return `${hfHalf[1]}½`;
  const frac=s.match(/^(\d+)\/(\d+)$/);if(frac&&Number(frac[2]))return s;
  return s.replace('.',',');
}
function looksLikeAmountLine(line){
  const s=String(line||'').trim();
  return /^(?:\d+(?:[.,]\d+)?|\d+\s*[¼½¾⅓⅔⅛⅜⅝⅞]|[¼½¾⅓⅔⅛⅜⅝⅞]|\d+\/\d+)(?:\s+(?:g|gr|gram|kg|ml|cl|dl|l|el|tl|eetlepel(?:s)?|theelepel(?:s)?|stuks?|stengels?|stuk(?:\(s\))?|blik(?:je)?s?|zak(?:je)?s?|teen|tenen|teentje|teentjes|snuf(?:je)?))?$/i.test(s)||/^naar smaak$/i.test(s);
}
function parseBulkAmount(line){
  const s=String(line||'').trim();
  if(/^naar smaak$/i.test(s))return {qty:'naar smaak',unit:''};
  const m=s.match(/^((?:\d+(?:[.,]\d+)?|\d+\s*[¼½¾⅓⅔⅛⅜⅝⅞]|[¼½¾⅓⅔⅛⅜⅝⅞]|\d+\/\d+))\s*(.*)$/);
  if(!m)return {qty:'',unit:'',warning:'Hoeveelheid niet herkend'};
  return {qty:bulkFractionNumber(m[1]),unit:normalizeBulkUnit(m[2])};
}
function cleanBulkLines(text){
  return String(text||'').replace(/\r/g,'').split('\n').map(x=>x.trim()).map(x=>{
    const md=x.match(/^\[([^\]]+)\]\(https?:\/\/[^)]+\)$/i);if(md)return md[1];
    return x.replace(/\*\*/g,'').replace(/^#{1,6}\s*/,'').trim();
  }).filter(Boolean).filter(x=>!/^\(?bevat\s*:/i.test(x)&&!/^niet inbegrepen in (?:jouw|je) bezorging$/i.test(x));
}
function parseBulkIngredients(text){
  let lines=hc114IngredientLines(cleanBulkLines(text)).filter(x=>!/^ingrediënten?$/i.test(x)&&!/^bereiding(?:swijze)?$/i.test(x)&&!/^waarschijnlijk al in huis$/i.test(x));
  const out=[];
  for(let i=0;i<lines.length;){
    const line=lines[i],next=lines[i+1],after=lines[i+2];
    // HelloFresh-kopie: hoeveelheid en productnaam kunnen in beide volgordes staan.
    if(looksLikeAmountLine(line)&&next&&!looksLikeAmountLine(next)){
      const a=parseBulkAmount(line);out.push({qty:a.qty,unit:a.unit,ingredient:next,memo:'',warning:false});i+=2;continue;
    }
    if(!looksLikeAmountLine(line)&&!/^\d/.test(line)&&next&&looksLikeAmountLine(next)){
      const a=parseBulkAmount(next);
      // Bij gekopieerde sites staat de productnaam soms nogmaals na de hoeveelheid.
      if(after&&after.toLocaleLowerCase('nl')===line.toLocaleLowerCase('nl'))i++;
      out.push({qty:a.qty,unit:a.unit,ingredient:line,memo:'',warning:false});i+=2;continue;
    }
    if(i+1<lines.length&&lines[i+1].toLocaleLowerCase('nl')===line.toLocaleLowerCase('nl')){i++;continue}
    const parsed=parseIngredient(line);out.push({...parsed,warning:!parsed.ingredient});i++;
  }
  const split=[];
  out.filter(x=>x.ingredient||x.qty||x.unit).forEach(x=>{
    if(/^peper\s+en\s+zout$/i.test(String(x.ingredient||'').trim())){
      split.push({...x,ingredient:'Peper'});split.push({...x,ingredient:'Zout'});
    }else split.push(hc58Ingredient(x));
  });
  return hc61SplitItems(split);
}
function parseBulkDirections(text){
  const rawLines=String(text||'').replace(/\r/g,'').split('\n');
  const steps=[];
  let current=[];
  let sawStepMarker=false;
  const cleanLine=value=>String(value||'').replace(/\*\*/g,'').replace(/^\s*[-•]\s+/,'').trim();
  const push=()=>{
    while(current.length&&!current[0])current.shift();
    while(current.length&&!current[current.length-1])current.pop();
    if(current.some(Boolean))steps.push(current.slice());
    current=[];
  };
  for(const rawLine of rawLines){
    const line=cleanLine(rawLine);
    if(/^bereiding(?:swijze)?$/i.test(line))continue;
    if(!line){
      if(current.length&&current[current.length-1]!=='')current.push('');
      continue;
    }
    let marker=line.match(/^stap\s*(\d+)[.):]?\s*(.*)$/i);
    if(!marker)marker=line.match(/^(\d{1,2})[.)]\s*(.*)$/);
    if(!marker&&/^\d{1,2}$/.test(line))marker=[line,line,''];
    if(marker){
      sawStepMarker=true;
      push();
      if((marker[2]||'').trim())current.push((marker[2]||'').trim());
      continue;
    }
    current.push(line);
  }
  push();
  if(!steps.length)return '';
  return steps.map((lines,i)=>`Stap ${i+1}\n${hc58Clean(lines.filter(Boolean).join(' '))}`).join('\n\n');
}
function escapeRegExp(value){return String(value||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function stripIngredientAmountsFromDirections(text,ingredients){
  let out=hc58Clean(text);
  const countUnits=new Set(['stuk','stuks','st','x']);
  (ingredients||[]).forEach(item=>{
    const qty=String(item?.qty||'').trim();
    const unit=String(item?.unit||'').trim();
    const ingredient=hc58Clean(String(item?.ingredient||'')).trim();
    if(!qty||!ingredient||/^naar smaak$/i.test(qty))return;
    const amountPattern='(?:\\d+(?:[.,]\\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞]|\\d+\\/\\d+)';
    const unitGroups=[['teen','tenen','teentje','teentjes'],['g','gr','gram'],['el','eetlepel','eetlepels'],['tl','theelepel','theelepels'],['krop','kroppen'],['bos','bossen','bosje','bosjes'],['bol','bollen'],['blik','blikken','blikje','blikjes'],['zak','zakken','zakje','zakjes'],['snuf','snufje','snufjes']];const group=unitGroups.find(g=>g.includes(unit.toLowerCase()));const unitPattern=unit?(group?'(?:'+group.map(escapeRegExp).join('|')+')':escapeRegExp(unit)):'';
    const ingredientPattern=escapeRegExp(ingredient).replace(/\\ /g,'\\s+');
    const patterns=[];
    if(!unitPattern)patterns.push(`\\b${amountPattern}\\s+(?:stuks?\\s+)?${ingredientPattern}\\b`);
    if(unitPattern)patterns.push(`\\b${amountPattern}\\s*${unitPattern}\\s+${ingredientPattern}\\b`);
    if(!unitPattern||countUnits.has(unit.toLowerCase()))patterns.push(`\\b${amountPattern}\\s+${ingredientPattern}\\b`);
    patterns.forEach(pattern=>{out=out.replace(new RegExp(pattern,'gi'),ingredient)});
    if(!unit){const short=ingredient.replace(/^(?:elstar|eetrijpe)\s+/i,'');if(short!==ingredient)out=out.replace(new RegExp(`\\b${amountPattern}\\s+${escapeRegExp(short)}\\b`,'gi'),short);}
  });
  for(const item of ingredients||[]){if(item.unit)continue;const name=hc58Clean(item.ingredient).replace(/^(?:elstar|eetrijpe)\s+/i,'');if(!name)continue;const variants=[name];if(/'s$/i.test(name))variants.push(name.slice(0,-2));else if(/s$/i.test(name))variants.push(name.slice(0,-1));else if(/en$/i.test(name))variants.push(name.slice(0,-2));for(const v of variants.filter(x=>x.length>2))out=out.replace(new RegExp('(^|[^\\p{L}\\d])\\d+(?:[.,]\\d+)?\\s+'+escapeRegExp(v)+'(?=$|[^\\p{L}])','giu'),'$1'+v);}
  out=out.replace(/(^|[^\p{L}\d])(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s*[¼½¾⅓⅔⅛⅜⅝⅞]?|[¼½¾⅓⅔⅛⅜⅝⅞])\s*(?:teentjes?|tenen|teen|gram|kg|gr|g|ml|cl|dl|liter|l|eetlepels?|theelepels?|el|tl|kroppen|krop|bosjes?|bossen|bos|bollen|bol|blikjes?|blikken|blik|zakjes?|zakken|zak|snufjes?|snuf|stuks?)\s+(?:van\s+)?(?=\p{L})/giu,'$1');
  return out;
}
function showManualRecipeForm(){
  pushRecipeHistory({hcRecipeKind:'new',hcRecipeId:'new',hcRecipeReturn:recipeModuleView});
  current='new:'+Date.now();edited={id:'custom-'+Date.now(),title:'',servings:'',ingredients:[],directions:'',source:'Handmatig',photo:'',imported:true};displayServings='';hideList();
  detail.innerHTML=`<div class="detail-head"><div><h2>Recept toevoegen</h2><small>Handmatig of door tekst te plakken</small></div><div class="actions"><button class="btn" id="cancelNewRecipe">Terug</button></div></div>
  <div class="panel bulk-recipe-panel">${photoEditor(edited)}<label>Titel<input id="newRecipeTitle" placeholder="Naam van het recept"></label>${mealSelector(edited)}<label>Aantal personen<input id="newRecipeServings" type="number" min="1" inputmode="numeric" placeholder="4"></label><label>Categorie <small class="field-help">Keuken / smaakrichting</small><select id="newRecipeCategory">${RECIPE_CATEGORIES.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><label>Soort <small class="field-help">Vorm van het gerecht</small><select id="newRecipeType">${RECIPE_TYPES.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><label>Hoofdingrediënt<select id="newRecipeMainIngredient">${MAIN_INGREDIENT_OPTIONS.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><label>Tijd thuis<select id="newRecipeHomeTime"><option value="">Niet ingesteld</option>${HOME_TIME_OPTIONS.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></label><label>Bron<input id="newRecipeSource" placeholder="Bijv. Picnic, Allerhande, eigen recept"></label><label>Bron / URL (optioneel)<input id="newRecipeSourceUrl" type="url" placeholder="https://…"></label>
  ${mealFields(edited)}<h3>Ingrediënten</h3><p class="bulk-help">Plak een complete ingrediëntenlijst. Huize Chaos zet ieder ingrediënt op een eigen regel. Dit werkt ook met lijsten waarin productnamen dubbel voorkomen.</p><textarea id="bulkIngredients" placeholder="800 g kipdrumsticks\n3 el sojasaus\n2 tenen knoflook"></textarea><button class="btn" id="processBulkIngredients" type="button">Ingrediënten verwerken</button><div id="bulkIngredientPreview"></div><button class="btn" id="newIngredientRow" type="button">+ Ingrediënt</button>
  <h3>Bereiding</h3><p class="bulk-help">Plak de volledige bereidingswijze. Stapnummers worden automatisch verwerkt als Stap 1, Stap 2 enzovoort. Tussen losse handelingen blijft witruimte staan. Hoeveelheden die al bij de ingrediënten staan, worden uit de stappen weggelaten.</p><textarea id="bulkDirections" placeholder="Verwarm de oven...\n2\nMeng de ingrediënten..."></textarea><button class="btn" id="processBulkDirections" type="button">Bereiding verwerken</button><div id="bulkDirectionsPreview"></div>
  <div class="actions bulk-save-actions"><button class="btn primary" id="saveNewRecipe" type="button">Recept opslaan</button><button class="btn" id="cancelNewRecipe2" type="button">Annuleren</button></div></div>`;
  bindMealFields(true);const refreshManualPhoto=()=>{const wrap=detail.querySelector('.recipe-photo-editor');if(wrap)wrap.outerHTML=photoEditor(edited);bindRecipePhotoControls(refreshManualPhoto)};bindRecipePhotoControls(refreshManualPhoto);
  let bulkProcessed=false;
  const renderPreview=()=>{const box=detail.querySelector('#bulkIngredientPreview');box.innerHTML=edited.ingredients.length?`<div class="bulk-preview-title">Controleer de ingrediënten</div>${edited.ingredients.map((x,i)=>`<div class="edit-row ingredient-edit-row ${x.warning?'bulk-warning':''}"><input data-new-f="qty" data-new-i="${i}" value="${esc(x.qty||'')}" placeholder="Aantal"><input data-new-f="unit" data-new-i="${i}" value="${esc(x.unit||'')}" placeholder="Eenheid"><input data-new-f="ingredient" data-new-i="${i}" value="${esc(x.ingredient||'')}" placeholder="Ingrediënt"><button class="remove-ing" data-new-remove="${i}" type="button">×</button>${x.warning?'<small class="bulk-warning-text">Controleer deze regel</small>':''}</div>`).join('')}`:'';box.querySelectorAll('[data-new-f]').forEach(el=>el.oninput=()=>edited.ingredients[+el.dataset.newI][el.dataset.newF]=el.value);box.querySelectorAll('[data-new-remove]').forEach(b=>b.onclick=()=>{edited.ingredients.splice(+b.dataset.newRemove,1);renderPreview()})};
  detail.querySelector('#processBulkIngredients').onclick=()=>{edited.ingredients.push(...parseBulkIngredients(detail.querySelector('#bulkIngredients').value));bulkProcessed=true;detail.querySelector('#bulkIngredients').value='';renderPreview()};
  detail.querySelector('#newIngredientRow').onclick=()=>{if(!bulkProcessed&&detail.querySelector('#bulkIngredients').value.trim()){edited.ingredients.push(...parseBulkIngredients(detail.querySelector('#bulkIngredients').value));detail.querySelector('#bulkIngredients').value=''}bulkProcessed=true;edited.ingredients.push({qty:'',unit:'',ingredient:''});renderPreview();const fields=detail.querySelectorAll('[data-new-f=ingredient]');fields[fields.length-1]?.focus()};
  detail.querySelector('#processBulkDirections').onclick=()=>{edited.directions=stripIngredientAmountsFromDirections(parseBulkDirections(detail.querySelector('#bulkDirections').value),edited.ingredients);detail.querySelector('#bulkDirectionsPreview').innerHTML=edited.directions?`<div class="bulk-preview-title">Controleer de bereiding</div><textarea id="parsedDirections">${esc(edited.directions)}</textarea>`:'';detail.querySelector('#parsedDirections')?.addEventListener('input',e=>edited.directions=e.target.value)};
  const cancel=()=>backList();detail.querySelector('#cancelNewRecipe').onclick=cancel;detail.querySelector('#cancelNewRecipe2').onclick=cancel;
  detail.querySelector('#saveNewRecipe').onclick=()=>{edited.title=detail.querySelector('#newRecipeTitle').value.trim();edited.servings=detail.querySelector('#newRecipeServings').value.trim();edited.category=detail.querySelector('#newRecipeCategory')?.value||(mealKind(edited)==='Avondeten'?'Overig':'');edited.type=detail.querySelector('#newRecipeType')?.value||'Anders';edited.mainIngredient=detail.querySelector('#newRecipeMainIngredient')?.value||'Anders';edited.homeTime=detail.querySelector('#newRecipeHomeTime')?.value||'';edited.source=detail.querySelector('#newRecipeSource').value.trim()||'Handmatig';edited.sourceUrl=detail.querySelector('#newRecipeSourceUrl').value.trim();if(detail.querySelector('#bulkIngredients').value.trim())edited.ingredients.push(...parseBulkIngredients(detail.querySelector('#bulkIngredients').value));if(!edited.directions&&detail.querySelector('#bulkDirections').value.trim())edited.directions=parseBulkDirections(detail.querySelector('#bulkDirections').value);edited.directions=stripIngredientAmountsFromDirections(edited.directions,edited.ingredients);if(!edited.title){alert('Vul eerst een titel in.');return}if(allRecipes().some(r=>mealTitleKey(r.title)===mealTitleKey(edited.title)&&mealKind(r)===mealKind(edited))&&!confirm('Een recept met deze naam en dit eetmoment bestaat al. Toch toevoegen?'))return;edited.ingredients=edited.ingredients.filter(x=>x.ingredient.trim()).map(({warning,...x})=>x);edited.addedAt=edited.addedAt||Date.now();saveCustom([...custom(),edited]);current=String(edited.id);displayServings=String(edited.servings||'');showView('ingredients')};
}
document.querySelector('#addRecipeManual')?.addEventListener('click',()=>{const b=document.querySelector('#recipeAddChoices');b.hidden=!b.hidden;document.querySelector('#addRecipeManual').setAttribute('aria-expanded',String(!b.hidden))});
document.querySelector('#addRecipeText')?.addEventListener('click',showManualRecipeForm);
document.querySelector('#recipeAddChoices')?.addEventListener('click',e=>{if(e.target.closest('button')){document.querySelector('#recipeAddChoices').hidden=true;document.querySelector('#addRecipeManual').setAttribute('aria-expanded','false')}});

// V1.4.88 - Picnic-recept importeren vanaf 1 of 2 screenshots, met verbeterde OCR.
async function recipeImportImageData(file, cropPhoto=false){
  const src=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=reject;r.readAsDataURL(file)});
  const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src});
  const canvas=document.createElement('canvas');
  let sx=0,sy=0,sw=img.width,sh=img.height;
  if(cropPhoto && img.width/img.height>1.6){sw=Math.round(img.width*.535)}
  else if(cropPhoto && img.height>img.width*1.25){sh=Math.round(img.height*.42)}
  const max=1200,scale=Math.min(1,max/sw,max/sh);canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
  canvas.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
  return canvas.toDataURL('image/jpeg',.82)
}

async function recipeOcrImageData(file){
  const src=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result||''));r.onerror=reject;r.readAsDataURL(file)});
  const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src});
  let sx=0,sy=0,sw=img.width,sh=img.height;
  // Bij een brede Picnic-screenshot staat de recepttekst rechts van de grote gerechtfoto.
  if(img.width/img.height>1.8){sx=Math.round(img.width*.52);sw=img.width-sx}
  const targetW=Math.min(2200,Math.max(1500,sw*2));
  const scale=targetW/sw;
  const canvas=document.createElement('canvas');canvas.width=Math.round(sw*scale);canvas.height=Math.round(sh*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
  // Rustige grijswaarde + extra contrast geeft Tesseract meer houvast bij screenshots.
  const im=ctx.getImageData(0,0,canvas.width,canvas.height),d=im.data;
  for(let i=0;i<d.length;i+=4){let g=.299*d[i]+.587*d[i+1]+.114*d[i+2];g=(g-128)*1.35+128;g=Math.max(0,Math.min(255,g));d[i]=d[i+1]=d[i+2]=g}
  ctx.putImageData(im,0,0);return canvas;
}
function cleanPicnicOcrText(text){
  return String(text||'')
    .replace(/\bmiddelnoog\b/gi,'middelhoog')
    .replace(/\bmiddelhoog\s+vuur\s+ul\b/gi,'middelhoog vuur uit')
    .replace(/\bVeri\b/g,'Verhit')
    .replace(/\bSnijg\b/gi,'Snij')
    .replace(/\bnet vuur ager\b/gi,'het vuur lager')
    .replace(/\baat afgedekt\b/gi,'laat afgedekt')
    .replace(/\bot de\b/gi,'tot de');
}
function normalizeOcrLines(text){return String(text||'').replace(/\r/g,'').split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean)}
function looksAmount(s){return /(?:^|\s)(?:\d+(?:[.,]\d+)?|[¼½¾⅓⅔])\s*(?:g|gr|kg|ml|cl|dl|l|el|tl|stuks?|stuk|stengels?|teentjes?|tenen?|blik(?:je)?s?|zak(?:je)?s?)\b/i.test(s)||/naar smaak/i.test(s)}
function parsePicnicIngredientLine(line){
  let s=String(line||'').replace(/^[•\-–]\s*/,'').trim();
  let m=s.match(/^(.*?)(\d+(?:[.,]\d+)?|[¼½¾⅓⅔])\s*(g|gr|kg|ml|cl|dl|l|el|tl|stuks?|stuk|stengels?|teentjes?|tenen?|blik(?:je)?s?|zak(?:je)?s?)\s*$/i);
  if(m&&m[1].trim())return {qty:m[2].replace(',','.'),unit:m[3],ingredient:m[1].trim(),memo:''};
  m=s.match(/^(.*?)(naar smaak)\s*$/i);if(m&&m[1].trim())return {qty:'',unit:'',ingredient:m[1].trim(),memo:'naar smaak'};
  return parseIngredient(s)
}
function parsePicnicOcr(texts){
  const lines=texts.flatMap(normalizeOcrLines), all=lines.join('\n');
  let title='';
  const skip=/^(alle recepten|ingrediënten|bereiding|waarschijnlijk al in huis|picnic|\d+\s*min)$/i;
  for(const l of lines){if(skip.test(l)||looksAmount(l)||/^\d+[.)]?$/.test(l)||l.length<8)continue;if(/[.!?]$/.test(l)&&l.length>55)continue;if(l.length>=12&&l.length<=90){title=l;break}}
  const directionLines=[];let inDirections=false;
  for(const l of lines){
    if(/^(bereiding|zo maak je het!?|aan de slag)$/i.test(l)){inDirections=true;continue}
    if(inDirections||/^\d+[.)]?\s+/.test(l)||/^\d+[.)]?$/.test(l))directionLines.push(l)
  }
  let directions=parseBulkDirections(directionLines.join('\n'));
  const ingredientLines=[];let inIngredients=false;
  for(const l of lines){
    if(/^ingrediënten$/i.test(l)){inIngredients=true;continue}
    if(/^(bereiding|zo maak je het!?|aan de slag)$/i.test(l)){inIngredients=false;continue}
    if(inIngredients){if(/^(waarschijnlijk al in huis|variatie tip)[:]?$/i.test(l))continue;ingredientLines.push(l)}
  }
  if(!ingredientLines.length){
    for(const l of lines){if(looksAmount(l)&&!/^\d+\s*min$/i.test(l))ingredientLines.push(l)}
  }
  const ingredients=[];let pendingName='';
  for(const l of hc114IngredientLines(ingredientLines)){
    if(/^(ingrediënten|bereiding|waarschijnlijk al in huis)$/i.test(l))continue;
    if(looksAmount(l)||/^\d/.test(l)){
      let parsed=parsePicnicIngredientLine(l);
      if(pendingName){if(!parsed.ingredient){parsed.ingredient=pendingName;}else{ingredients.push({qty:'',unit:'',ingredient:pendingName,memo:''});}pendingName=''}
      if(parsed.ingredient&&parsed.ingredient.length>1)ingredients.push(parsed)
    } else if(!/^\d+[.)]?$/.test(l)&&l.length<70){
      if(pendingName){ingredients.push({qty:'',unit:'',ingredient:pendingName,memo:''})}
      pendingName=l
    }
  }
  if(pendingName&&!ingredients.some(x=>x.ingredient===pendingName))ingredients.push({qty:'',unit:'',ingredient:pendingName,memo:''});
  const cleanIngredients=ingredients.filter(x=>x.ingredient&&!/^(alle recepten|ingrediënten|bereiding)$/i.test(x.ingredient));
  directions=stripIngredientAmountsFromDirections(directions,cleanIngredients);
  return {title:title||'Picnic recept',servings:'4',ingredients:cleanIngredients,directions,source:'Picnic'}
}
async function importRecipeFromPhotos(files){
  files=[...files].slice(0,2);if(!files.length)return;
  if(!window.Tesseract){alert('De foto-import kon niet worden geladen. Controleer je internetverbinding en probeer opnieuw.');return}
  hideList();
  detail.innerHTML='<div class="panel bulk-recipe-panel"><h2>Recept uit foto\'s halen</h2><p id="photoImportStatus">Foto 1 van '+files.length+' lezen…</p><div class="recipe-import-progress"><span id="photoImportBar"></span></div><p class="field-help">Dit kan op je telefoon even duren. Je krijgt daarna eerst een controlescherm.</p></div>';
  try{
    const texts=[];
    for(let i=0;i<files.length;i++){
      const status=detail.querySelector('#photoImportStatus'),bar=detail.querySelector('#photoImportBar');if(status)status.textContent=`Foto ${i+1} van ${files.length} lezen…`;
      const ocrImage=await recipeOcrImageData(files[i]);
      const result=await Tesseract.recognize(ocrImage,'nld',{logger:m=>{if(m.status==='recognizing text'){const pct=Math.round((m.progress||0)*100);if(status)status.textContent=`Foto ${i+1} van ${files.length} lezen… ${pct}%`;if(bar)bar.style.width=`${Math.round(((i+(m.progress||0))/files.length)*100)}%`}}});
      texts.push(cleanPicnicOcrText(result?.data?.text||''))
    }
    const parsed=parsePicnicOcr(texts),id=crypto.randomUUID();
    let photo='';try{photo=await recipeImportImageData(files[0],true)}catch(_){photo=''}
    edited={id:'custom-'+id,...parsed,photo,category:'Overig',type:'Anders',mainIngredient:'Anders',homeTime:'',sourceUrl:'',imported:true};current='new:'+id;displayServings='4';
    edited=hc60NormalizeImport(edited);showImportedPhotoRecipeReview();
  }catch(err){console.error(err);detail.innerHTML=`<div class="panel bulk-recipe-panel"><h2>Foto-import niet gelukt</h2><p>De tekst kon niet goed uit de foto worden gelezen.</p><div class="actions"><button class="btn" id="photoImportBack" type="button">Terug</button></div></div>`;detail.querySelector('#photoImportBack').onclick=backList}
}
function showImportedPhotoRecipeReview(){
  detail.innerHTML=`<div class="detail-head"><div><div class="review-label">Uit foto gehaald</div><h2>Controleer het recept</h2><small>Picnic · standaard 4 personen</small></div></div>${editForm(edited,false)}`;
  bindCommonEdit();
  const actions=detail.querySelector('.review-actions');if(actions)actions.innerHTML='<button class="btn primary" id="savePhotoRecipe">Recept opslaan</button><button class="btn" id="cancelPhotoRecipe">Annuleren</button>';
  detail.querySelector('#savePhotoRecipe').onclick=()=>{edited.directions=stripIngredientAmountsFromDirections(edited.directions,edited.ingredients);if(!edited.title.trim()){alert('Vul eerst een titel in.');return}edited.ingredients=(edited.ingredients||[]).filter(x=>String(x.ingredient||'').trim());edited.addedAt=edited.addedAt||Date.now();saveCustom([...custom(),edited]);current=String(edited.id);displayServings=String(edited.servings||'4');showView('ingredients')};
  detail.querySelector('#cancelPhotoRecipe').onclick=backList;
}
// V1.4.182 - foto en PDF delen één compacte importknop; afhandeling staat na de PDF-import.


// V1.4.107 - Recept importeren uit PDF. Eerst tekstlaag, bij scan-PDF OCR als terugvalroute.
function parseRecipeDocumentText(text,fileName='Recept'){
  const raw=String(text||'').replace(/\r/g,'').split(/wat vond je van dit gerecht/i)[0].replace(/[ \t]+/g,' ').trim();
  const lines=raw.split('\n').map(x=>x.trim()).filter(Boolean);
  const sectionIndex=(rx)=>lines.findIndex(x=>rx.test(x));
  const ingIdx=sectionIndex(/^(ingrediënten|ingredienten|benodigdheden)(?:\s|$|:)/i);
  let dirIdx=sectionIndex(/^(zo maak je het!?|bereiding|bereidingswijze|werkwijze|aan de slag|instructies)(?:\s|$|:)/i);
  const implicit=lines.findIndex((x,i)=>i>ingIdx&&/^(?:stap\s*1\b|1[.)]\s+|(?:verwarm|verhit|snijd|kook|bak|meng|pel|was|breng)\s+)/i.test(x));
  const implicitDirections=implicit>=0&&(dirIdx<0||implicit<dirIdx);if(implicitDirections)dirIdx=implicit;
  const metaRx=/^(recept|hoofdgerecht|bijgerecht|nagerecht|lunch|ontbijt|\d+\s*(?:personen|pers\.?|minuten|min\.?|uur)|bereidingstijd|oventijd|wachten|allergie|voedingswaarden)/i;
  let title='';
  const titleEnd=[ingIdx,dirIdx].filter(i=>i>=0).sort((a,b)=>a-b)[0] ?? Math.min(lines.length,12);
  for(const line of lines.slice(0,titleEnd)){
    const clean=line.replace(/^#+\s*/,'').trim();
    if(clean.length<4||clean.length>110||metaRx.test(clean)||looksAmount(clean))continue;
    title=clean;break;
  }
  const picnicTitle=raw.match(/(?:^|\n)Recept:\s*([^\n]+)(?:\n([^\n]+))?/i);if(picnicTitle)title=[picnicTitle[1],picnicTitle[2]&&!/^(?:Van:|Aan:|Verstuurd:)/i.test(picnicTitle[2].trim())?picnicTitle[2]:''].filter(Boolean).join(' ').trim();
  if(!title) title=fileName.replace(/\.(?:pdf|docx|txt)$/i,'').replace(/[-_]+/g,' ').trim();
  // Sommige recept-PDF's zetten de intro op dezelfde regel als de titel. Knip bij een duidelijke tweede zin.
  title=title.replace(/\s+(?=(?:Poffen|Bak|Kook|Snijd|Verwarm|Serveer|Deze|Dit|Een)\b.*[.!?])/i,'\n').split('\n')[0].trim();
  let ingLines=[];
  if(ingIdx>=0){const end=dirIdx>ingIdx?dirIdx:lines.length;ingLines=lines.slice(ingIdx+1,end)}
  if(!ingLines.length){
    const beforeDir=dirIdx>=0?lines.slice(0,dirIdx):lines;
    ingLines=beforeDir.filter(x=>looksAmount(x)&&!/\b(?:personen|minuten|min\.?|uur|°c|kcal)\b/i.test(x)).slice(0,60);
  }
  const ingredients=hc114IngredientLines(ingLines).map(x=>x.replace(/^[•·▪◦\-–—]\s*/,''))
    .filter(x=>x.length<180&&!/^(bereiding|bereidingswijze|werkwijze|aan de slag)$/i.test(x))
    .flatMap(hc58Split).map(parseIngredient).filter(x=>x.ingredient&&x.ingredient.length<140);
  let directions='';
  if(dirIdx>=0) directions=lines.slice(dirIdx+(implicitDirections?0:1)).filter(x=>!/^voedingswaarden/i.test(x)).join('\n');
  const servings=(raw.match(/(?:aantal personen|voor)\s*:?[ ]*(\d+)\s*(?:personen|pers)?/i)||raw.match(/\b(\d+)\s+(?:personen|pers\.)\b/i)||[])[1]||'';
  const time=(raw.match(/(?:bereidingstijd|bereiden)\s*:?[ ]*(\d+)\s*(?:minuten|min\.?)/i)||raw.match(/\b(\d+)\s*minuten\b/i)||[])[1]||'';
  const homeTime=time?(Number(time)<=30?'short':Number(time)<=60?'medium':'long'):'';
  return {title,servings,ingredients,directions:stripIngredientAmountsFromDirections(parseBulkDirections(hc58Clean(directions)),ingredients),homeTime,source:'PDF'};
}
function pdfItemsToRecipeLines(items){
  const rows=[];
  for(const item of items||[]){
    const str=String(item.str||'').trim(); if(!str)continue;
    const x=Number(item.transform?.[4]||0),y=Number(item.transform?.[5]||0);
    let row=rows.find(r=>Math.abs(r.y-y)<=3);
    if(!row){row={y,items:[]};rows.push(row)}
    row.items.push({x,str});
  }
  return rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ').replace(/\s+/g,' ').trim()).filter(Boolean);
}
async function readRecipePdf(file,status){
  const pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
  const bytes=new Uint8Array(await file.arrayBuffer()),pdf=await pdfjs.getDocument({data:bytes}).promise;
  const pageTexts=[];
  for(let n=1;n<=pdf.numPages;n++){
    if(status)status.textContent=`PDF lezen… pagina ${n} van ${pdf.numPages}`;
    const page=await pdf.getPage(n),content=await page.getTextContent();
    pageTexts.push(pdfItemsToRecipeLines(content.items).join('\n'));
  }
  let text=pageTexts.join('\n');
  if(text.replace(/\s/g,'').length<80 && window.Tesseract){
    const ocr=[]; const limit=Math.min(pdf.numPages,4);
    for(let n=1;n<=limit;n++){
      if(status)status.textContent=`Scan-PDF lezen… pagina ${n} van ${limit}`;
      const page=await pdf.getPage(n),viewport=page.getViewport({scale:1.8}),canvas=document.createElement('canvas');
      canvas.width=Math.round(viewport.width);canvas.height=Math.round(viewport.height);
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
      const result=await Tesseract.recognize(canvas,'nld');ocr.push(result?.data?.text||'');
    }
    text=ocr.join('\n');
  }
  return text;
}
async function importRecipeFromPdf(file){
  hideList();detail.innerHTML='<div class="panel bulk-recipe-panel"><h2>Recept uit PDF halen</h2><p id="pdfImportStatus">PDF openen…</p><p class="field-help">Huize Chaos leest eerst de tekst uit de PDF. Daarna controleer je het recept voordat je het opslaat.</p></div>';
  const status=detail.querySelector('#pdfImportStatus');
  try{
    const text=await readRecipePdf(file,status),parsed=parseRecipeDocumentText(text,file.name),id=crypto.randomUUID();
    if(!parsed.ingredients.length&&!parsed.directions){throw new Error('Geen recepttekst herkend')}
    edited=classifyImportedRecipe({id:'custom-'+id,...parsed,photo:'',category:'Overig',type:'Anders',mainIngredient:'Anders',homeTime:parsed.homeTime||'',sourceUrl:'',imported:true});
    current='new:'+id;displayServings=String(edited.servings||'');edited=hc60NormalizeImport(edited);showImportedPdfRecipeReview();
  }catch(err){console.error(err);detail.innerHTML='<div class="panel bulk-recipe-panel"><h2>PDF-import niet gelukt</h2><p>Huize Chaos kon uit deze PDF geen bruikbaar recept halen.</p><div class="actions"><button class="btn" id="pdfImportBack" type="button">Terug</button></div></div>';detail.querySelector('#pdfImportBack').onclick=backList}
}
function showImportedPdfRecipeReview(){
  showImportedDocumentRecipeReview('PDF');
}
function showImportedDocumentRecipeReview(kind='bestand'){
  const label=kind==='PDF'?'Uit PDF gehaald':`Uit ${kind.toLowerCase()} gehaald`;
  detail.innerHTML=`<div class="detail-head"><div><div class="review-label">${esc(label)}</div><h2>Controleer het recept</h2><small>${esc(kind)}-import · pas alles aan voordat je opslaat</small></div></div>${editForm(edited,false)}`;bindCommonEdit();
  const actions=detail.querySelector('.review-actions');if(actions)actions.innerHTML='<button class="btn primary" id="saveDocumentRecipe">Recept opslaan</button><button class="btn" id="cancelDocumentRecipe">Annuleren</button>';
  detail.querySelector('#saveDocumentRecipe').onclick=()=>{edited.directions=stripIngredientAmountsFromDirections(edited.directions,edited.ingredients);if(!edited.title.trim()){alert('Vul eerst een titel in.');return}edited.ingredients=(edited.ingredients||[]).filter(x=>String(x.ingredient||'').trim());edited.addedAt=edited.addedAt||Date.now();saveCustom([...custom(),edited]);current=String(edited.id);displayServings=String(edited.servings||'');showView('ingredients')};
  detail.querySelector('#cancelDocumentRecipe').onclick=backList;
}
async function readRecipeDocx(file,status){
  if(!window.mammoth?.extractRawText)throw new Error('Word-lezer kon niet worden geladen');
  if(status)status.textContent='Word-bestand lezen…';
  const result=await window.mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
  return String(result?.value||'');
}
async function importRecipeFromTextDocument(file,kind){
  hideList();detail.innerHTML=`<div class="panel bulk-recipe-panel"><h2>Recept uit ${esc(kind)} halen</h2><p id="documentImportStatus">Bestand openen…</p><p class="field-help">Huize Chaos leest één receptbestand. Daarna controleer en wijzig je het recept voordat je het opslaat.</p></div>`;
  const status=detail.querySelector('#documentImportStatus');
  try{
    const text=kind==='Word'?await readRecipeDocx(file,status):await file.text();
    if(status)status.textContent='Recept herkennen…';
    const parsed=parseRecipeDocumentText(text,file.name),id=crypto.randomUUID();
    if(!parsed.ingredients.length&&!parsed.directions)throw new Error('Geen recepttekst herkend');
    parsed.source=kind==='Word'?'Eigen Word-bestand':'Eigen tekstbestand';
    edited=classifyImportedRecipe({id:'custom-'+id,...parsed,photo:'',category:'Overig',type:'Anders',mainIngredient:'Anders',homeTime:parsed.homeTime||'',sourceUrl:'',imported:true});
    current='new:'+id;displayServings=String(edited.servings||'');edited=hc60NormalizeImport(edited);showImportedDocumentRecipeReview(kind);
  }catch(err){console.error(err);detail.innerHTML=`<div class="panel bulk-recipe-panel"><h2>Bestand importeren niet gelukt</h2><p>Huize Chaos kon uit dit ${esc(kind.toLowerCase())}-bestand geen bruikbaar recept halen.</p><div class="actions"><button class="btn" id="documentImportBack" type="button">Terug</button></div></div>`;detail.querySelector('#documentImportBack').onclick=backList}
}
function handleRecipeImportFiles(files){
  files=[...(files||[])];if(!files.length)return;
  const isPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name||'');
  const isDocx=f=>f.type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document'||/\.docx$/i.test(f.name||'');
  const isTxt=f=>f.type==='text/plain'||/\.txt$/i.test(f.name||'');
  if(files.some(f=>/\.(json|hc-recept)$/i.test(f.name))){if(files.length!==1){alert('Kies één HC-receptbestand.');return}files[0].text().then(hc132Import).catch(e=>alert(e.message));return}
  const documentFiles=files.filter(f=>isPdf(f)||isDocx(f)||isTxt(f));
  if(documentFiles.length){
    if(files.length!==1){alert('Kies één receptbestand tegelijk. Voor foto\'s kun je maximaal 2 afbeeldingen van hetzelfde recept kiezen.');return}
    const file=files[0];
    if(isPdf(file)){importRecipeFromPdf(file);return}
    if(isDocx(file)){importRecipeFromTextDocument(file,'Word');return}
    if(isTxt(file)){importRecipeFromTextDocument(file,'tekst');return}
  }
  if(files.length>2){alert('Kies maximaal 2 foto\'s van hetzelfde recept.');return}
  if(files.some(f=>!String(f.type||'').startsWith('image/'))){alert('Dit bestandstype wordt nog niet ondersteund. Kies DOCX, TXT, PDF of een afbeelding.');return}
  importRecipeFromPhotos(files);
}
function setupUnifiedRecipeImport(){
  const b=document.querySelector('#addRecipeFromFile'),input=document.querySelector('#recipeFileImportInput');if(!b||!input)return;
  b.onclick=()=>{input.value='';input.click()};
  input.onchange=()=>handleRecipeImportFiles([...(input.files||[])]);
}
setupUnifiedRecipeImport();


// V1.3.116 - Ga/Enter: invoer toepassen en toetsenbord sluiten; textarea houdt nieuwe regels.
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.tagName==='TEXTAREA')return;const input=e.target;if(!(input instanceof HTMLInputElement))return;if(input.type==='search')return;e.preventDefault();input.dispatchEvent(new Event('change',{bubbles:true}));input.blur();});

// V1.4.88 - foto toevoegen/vervangen gebruikt een expliciete bestandskiezer voor betrouwbare werking op mobiel en desktop.
// V1.4.88 - dubbele ingrediënthoeveelheden worden bij nieuwe recepten uit de bereidingsstappen verwijderd.

// V1.4.187 - centraal beheer van de vaste receptfilterwaarden.
function showFilterUsage(value,recipes){
  const overlay=document.createElement('div');overlay.className='hc-confirm-overlay filter-usage-overlay';
  overlay.innerHTML=`<div class="hc-confirm-card filter-usage-card" role="dialog" aria-modal="true"><h3>${esc(value)} kan nog niet worden verwijderd</h3><p>Wordt nog gebruikt bij ${recipes.length} recept${recipes.length===1?'':'en'}. Pas ${recipes.length===1?'dit recept':'deze recepten'} eerst aan:</p><div class="filter-usage-recipes">${recipes.map(r=>`<button class="btn filter-usage-recipe" type="button" data-filter-recipe="${esc(r.id)}">${esc(r.title||'Naamloos recept')}</button>`).join('')}</div><div class="hc-confirm-actions"><button type="button" class="btn filter-usage-close">Sluiten</button></div></div>`;
  document.body.appendChild(overlay);const close=()=>overlay.remove();overlay.querySelector('.filter-usage-close').onclick=close;overlay.addEventListener('click',e=>{if(e.target===overlay)close()});overlay.querySelectorAll('[data-filter-recipe]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.filterRecipe;close();openRecipe(id)});
}
function manageRecipeFilters(){
  hideList();
  const groups=[['categories','Categorie'],['types','Soort'],['mains','Hoofdingrediënt'],['times','Tijd thuis']];
  detail.innerHTML=`<div class="detail-head"><div><h2>Filters beheren</h2><small>Toevoegen, hernoemen, verwijderen en volgorde aanpassen</small></div><button class="btn" id="filterManageBack" type="button">Terug</button></div><div class="panel filter-manager">${groups.map(([key,label])=>`<section><h3>${label}</h3><div data-filter-group="${key}">${filterOptions[key].map((v,i)=>`<div class="filter-manage-row"><input value="${esc(v)}" data-filter-value="${key}:${i}"><button class="btn" data-filter-up="${key}:${i}" ${i===0?'disabled':''}>↑</button><button class="btn" data-filter-down="${key}:${i}" ${i===filterOptions[key].length-1?'disabled':''}>↓</button><button class="btn danger" data-filter-delete="${key}:${i}">Verwijder</button></div>`).join('')}</div><button class="btn" data-filter-add="${key}" type="button">+ Toevoegen</button></section>`).join('')}</div>`;
  detail.querySelector('#filterManageBack').onclick=()=>backListDirect(true);
  detail.querySelectorAll('[data-filter-value]').forEach(input=>input.onchange=()=>{const [key,idx]=input.dataset.filterValue.split(':');const old=filterOptions[key][+idx],val=input.value.trim();if(!val||val===old){input.value=old;return}filterOptions[key][+idx]=val;allRecipes().forEach(r=>{const prop=key==='categories'?'category':key==='types'?'type':key==='mains'?'mainIngredient':'homeTime';if(String(r[prop]||'')===old){const c=custom().find(x=>String(x.id)===String(r.id));if(c)c[prop]=val;else localStorage.setItem('hc_recipe_'+r.id,JSON.stringify({...r,[prop]:val}))}});saveCustom(custom());saveFilterOptions();manageRecipeFilters()});
  detail.querySelectorAll('[data-filter-add]').forEach(b=>b.onclick=()=>{const val=prompt(`Nieuwe ${b.dataset.filterAdd==='categories'?'categorie':'waarde'}:`)?.trim();if(!val)return;if(!filterOptions[b.dataset.filterAdd].includes(val))filterOptions[b.dataset.filterAdd].push(val);saveFilterOptions();manageRecipeFilters()});
  detail.querySelectorAll('[data-filter-delete]').forEach(b=>b.onclick=()=>{const [key,idx]=b.dataset.filterDelete.split(':'),val=filterOptions[key][+idx],prop=key==='categories'?'category':key==='types'?'type':key==='mains'?'mainIngredient':'homeTime',used=allRecipes().filter(r=>String(r[prop]||'')===val);if(used.length){showFilterUsage(val,used);return}filterOptions[key].splice(+idx,1);saveFilterOptions();manageRecipeFilters()});
  const move=(spec,delta)=>{const [key,idxs]=spec.split(':'),i=+idxs,j=i+delta;if(j<0||j>=filterOptions[key].length)return;[filterOptions[key][i],filterOptions[key][j]]=[filterOptions[key][j],filterOptions[key][i]];saveFilterOptions();manageRecipeFilters()};
  detail.querySelectorAll('[data-filter-up]').forEach(b=>b.onclick=()=>move(b.dataset.filterUp,-1));detail.querySelectorAll('[data-filter-down]').forEach(b=>b.onclick=()=>move(b.dataset.filterDown,1));
}
document.querySelector('#manageRecipeFilters')?.addEventListener('click',manageRecipeFilters);

function hc61SplitItems(items){return items.flatMap(x=>{const parts=hc58Split(hc58Clean(x.ingredient));return parts.length<=1?[hc58Ingredient(x)]:parts.map((part,i)=>i===0?hc58Ingredient({...x,ingredient:part,stockProductId:'',linkedRecipeId:''}):parseIngredient(part))})}
function hc60NormalizeImport(r){const ingredients=hc61SplitItems(r.ingredients||[]);return {...r,ingredients,directions:stripIngredientAmountsFromDirections(r.directions,ingredients)}}
function hc60BindIngredients(){detail.querySelectorAll('[data-hc133-gv]').forEach(cb=>{cb.addEventListener('click',e=>e.stopPropagation());cb.onchange=()=>{edited.ingredients[Number(cb.dataset.hc133Gv)].hc133Gv=cb.checked};});detail.querySelectorAll('[data-f=ingredient]').forEach(input=>input.addEventListener('input',()=>{const i=edited.ingredients[Number(input.dataset.i)],cb=detail.querySelector(`[data-hc133-gv="${input.dataset.i}"]`);if(cb){cb.disabled=explicitGlutenFree(input.value);cb.checked=hc133Split({...i,ingredient:input.value})}}));const filter=detail.querySelector('#hc60Unlinked');const rows=[...detail.querySelectorAll('.hc60-ing')];const apply=()=>rows.forEach(row=>row.hidden=!!filter?.checked&&row.dataset.hc60Linked==='1');if(filter)filter.onchange=apply;rows.forEach(row=>{const search=row.querySelector('[data-hc60-search]'),sel=row.querySelector('[data-stock-product]');if(!search||!sel)return;const options=[...sel.options].map(o=>({value:o.value,text:o.textContent}));const results=row.querySelector('[data-hc62-results]');sel.hidden=true;const draw=()=>{const q=search.value.trim().toLocaleLowerCase('nl');results.replaceChildren();const matches=options.filter(o=>o.value&&o.text.toLocaleLowerCase('nl').includes(q));const visible=q?matches.slice(0,30):matches.filter(o=>o.value===sel.value);const add=(o)=>{const b=document.createElement('button');b.type='button';b.textContent=o.text;b.className='hc62-stock-choice';b.onclick=()=>{sel.value=o.value;sel.dispatchEvent(new Event('change',{bubbles:true}));search.value='';draw();row.open=false};results.append(b)};visible.forEach(add);if(sel.value)add({value:'',text:'Ontkoppelen'});if(q&&!matches.length)results.textContent='Geen voorraadproduct gevonden';if(q&&matches.length>30){const hint=document.createElement('small');hint.textContent='Verfijn je zoekopdracht';results.append(hint)}};search.oninput=draw;draw();row.addEventListener('toggle',()=>{if(row.open)rows.forEach(other=>{if(other!==row)other.open=false})});sel.addEventListener('change',()=>{row.dataset.hc60Linked=sel.value?'1':'0';row.querySelector('.hc60-link-state').textContent=sel.value?'Gekoppeld: '+sel.selectedOptions[0].textContent:'Niet gekoppeld';apply()});row.querySelectorAll('input[data-f]').forEach(input=>input.addEventListener('input',()=>{row.querySelector('.hc60-ing-name').textContent=[...row.querySelectorAll('input[data-f]')].map(x=>x.value).filter(Boolean).join(' ')||'Nieuw ingrediënt'}));if(!row.querySelector('[data-f="ingredient"]').value)row.open=true;});}

// HC82: structured personal week import, preview before writing.
function preparePersonalImport(raw){
 let data;try{data=JSON.parse(raw.trim().replace(/^\uFEFF/,''))}catch{throw Error('JSON is leeg, onvolledig of ongeldig. Kies het volledige bestand.')}const snacks=data.snacks??[],slots={'Ontbijt zoet':'06:30','Ontbijt hartig':'10:00','Lunch':'12:30'};
 if(!Array.isArray(data.recipes)||!Array.isArray(data.meals)||!Array.isArray(snacks)||(!data.meals.length&&!data.recipes.length&&!snacks.length))throw Error('Verwacht recipes en meals als lijsten.');
 const library=allRecipes(),existing=recipeWeekPlans(),added=[],lookup=new Map(),used=new Set(),plans=[],notes=[];
 for(const rawRecipe of data.recipes){
  const r=rawRecipe&&['Snaai zoet','Snaai hartig'].includes(rawRecipe.mealKind)?{...rawRecipe,mealKind:'Snaaimomentjes',type:rawRecipe.mealKind==='Snaai zoet'?'Zoet':'Hartig'}:rawRecipe;
  if(!r||typeof r.title!=='string'||!r.title.trim()||(!slots[r.mealKind]&&r.mealKind!=='Snaaimomentjes')||!Number.isInteger(Number(r.servings))||Number(r.servings)<1||!Array.isArray(r.ingredients)||!r.ingredients.length||typeof r.directions!=='string')throw Error('Ongeldig recept: '+(r?.title||'?'));
  const key=r.mealKind+'|'+mealTitleKey(r.title);if(lookup.has(key))throw Error('Dubbel recept in import: '+r.title);
  let found=library.find(x=>mealKind(x)===r.mealKind&&mealTitleKey(x.title)===mealTitleKey(r.title));
  if(found)notes.push('Hergebruiken: '+found.title);else{
   const ingredients=r.ingredients.map(i=>{if(typeof i?.ingredient!=='string'||!i.ingredient.trim())throw Error('Ongeldig ingrediënt in '+r.title);return {ingredient:i.ingredient.trim(),qty:String(i.qty??''),unit:String(i.unit??''),memo:String(i.memo??'')}});
   found={id:'custom-'+crypto.randomUUID(),title:r.title.trim(),mealKind:r.mealKind,servings:String(r.servings),ingredients,directions:r.directions,category:'',homeTime:'',type:PERSONAL_TYPES[r.mealKind].includes(r.type)?r.type:'Anders',mainIngredient:PERSONAL_MAINS.includes(r.mainIngredient)?r.mainIngredient:'Anders',source:'ChatGPT',imported:true,addedAt:Date.now()};
   for(const k of ['protein','calories','cost','prepMinutes','storageDays'])if(r[k]!=null&&Number.isFinite(Number(r[k]))&&Number(r[k])>=0)found[k]=String(r[k]);if(['Ja','Nee'].includes(r.freezable))found.freezable=r.freezable;added.push(found);notes.push('Nieuw: '+found.title);
  }lookup.set(key,found);
 }
 for(const m of data.meals){
  const date=m.date,weekly=!date,portions=weekly?Number(m.portions):1,slot=slots[m.mealKind],r=lookup.get(m.mealKind+'|'+mealTitleKey(m.title));
  if((weekly?(!/^\d{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$/.test(m.week||'')||!Number.isInteger(portions)||portions<1):(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))||!slot||!r)throw Error('Ongeldige maaltijd: '+(m.title||'?'));
  const key=weekly?m.week+'|'+slot+'|'+mealTitleKey(m.title):date+'|'+slot;if(used.has(key))throw Error('Dubbel eetmoment: '+key);used.add(key);
  if(existing.some(p=>weekly?p.week===m.week&&String(p.recipeId)===String(r.id):p.mealDate===date&&p.mealSlot===slot)){notes.push('Bezet, overgeslagen: '+date+' '+slot);continue;}
  const drink=m.drink||'';if(!['','Halfvolle melk','Karnemelk'].includes(drink))throw Error('Onbekend drankje: '+drink);
  const items=scaledRecipe(r,portions).ingredients||[];
  const ingredients=[...items,...(drink?[{ingredient:drink,qty:String(250*portions),unit:'ml'}]:[])].map((i,n)=>{const c=stockCoverage(i,i.stockProductId||'',/glutenvrij/i.test(i.ingredient)?'gf':'');return {id:String(n),qty:i.qty||'',unit:i.unit||'',ingredient:i.ingredient||'',memo:i.memo||'',done:false,ordered:false,shoppingSelected:!c.enough,stockEnough:!!c.enough,stockProductId:c.product?.id??'',stockLabel:c.label||'',shoppingQty:c.enough?'':[i.qty,i.unit].filter(Boolean).join(' '),store:c.product?.store||'',category:c.product?.category||''}});
  plans.push({id:crypto.randomUUID(),recipeId:String(r.id),title:r.title,week:weekly?m.week:isoWeekKey(new Date(date+'T12:00:00')),...(weekly?{}:{mealDate:date}),mealKind:m.mealKind,mealSlot:slot,prepRound:String(m.prepRound||''),prepSteps:Array.isArray(m.prepSteps)?m.prepSteps.filter(x=>typeof x==='string'):[],drink,servings:String(portions),gfPersons:1,ingredients,changedAt:Date.now()});
 }
 for(const m of snacks){
  const week=m?.week, portions=Number(m?.portions),r=lookup.get('Snaaimomentjes|'+mealTitleKey(m?.title))||library.find(x=>mealKind(x)==='Snaaimomentjes'&&mealTitleKey(x.title)===mealTitleKey(m?.title));
  if(!/^\d{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$/.test(week||'')||!Number.isInteger(portions)||portions<1||!r)throw Error('Ongeldig snaaimomentje: '+(m?.title||'?'));
  const key=week+'|snack|'+mealTitleKey(r.title);if(used.has(key))throw Error('Dubbel snaaimomentje: '+r.title);used.add(key);
  if(existing.some(p=>p.week===week&&String(p.recipeId)===String(r.id))){notes.push('Snaaimomentje bestaat al: '+r.title);continue;}
  const ingredients=(scaledRecipe(r,portions).ingredients||[]).map((i,n)=>{const c=stockCoverage(i,i.stockProductId||'',/glutenvrij/i.test(i.ingredient)?'gf':'');return {id:String(n),qty:i.qty||'',unit:i.unit||'',ingredient:i.ingredient||'',memo:i.memo||'',done:false,ordered:false,shoppingSelected:!c.enough,stockEnough:!!c.enough,stockProductId:c.product?.id??'',stockLabel:c.label||'',shoppingQty:c.enough?'':[i.qty,i.unit].filter(Boolean).join(' '),store:c.product?.store||'',category:c.product?.category||''}});
  plans.push({id:crypto.randomUUID(),recipeId:String(r.id),title:r.title,mealKind:'Snaaimomentjes',week,prepRound:String(m.prepRound||''),prepSteps:Array.isArray(m.prepSteps)?m.prepSteps.filter(x=>typeof x==='string'):[],servings:String(portions),gfPersons:1,ingredients,changedAt:Date.now()});
 }return {added,plans,notes};
}
function showPersonalImport(){
 hideList();detail.innerHTML='<div class="panel bulk-recipe-panel"><h2>Weekplan importeren</h2><p>Plak een HC-weekplan (JSON). Bestaande recepten worden hergebruikt; bezette eetmomenten worden overgeslagen.</p><label>JSON-bestand kiezen <input id="hc91File" type="file" accept=".json,application/json"></label><textarea id="hc82Text" rows="10" placeholder="Plak het weekplan hier"></textarea><div class="actions"><button class="btn primary" id="hc82Check">Controleren</button><button class="btn" id="hc82Back">Terug</button></div><div id="hc82Preview"></div></div>';
 const input=detail.querySelector('#hc82Text'),out=detail.querySelector('#hc82Preview');input.oninput=()=>out.replaceChildren();detail.querySelector('#hc91File').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;input.value=await f.text();out.replaceChildren();detail.querySelector('#hc82Check').click()}catch{out.textContent='Bestand kon niet worden gelezen.'}};detail.querySelector('#hc82Back').onclick=()=>backListDirect(true);
 detail.querySelector('#hc82Check').onclick=()=>{try{const p=preparePersonalImport(input.value);out.innerHTML=`<h3>${p.added.length} nieuwe recepten · ${p.plans.length} maaltijden</h3>${p.notes.map(n=>`<div>${esc(n)}</div>`).join('')}${p.plans.map(m=>`<div>${esc(m.mealDate||m.week)} ${esc(m.mealSlot||'Snaaimomentje')} – ${esc(m.title)} ${esc(m.drink|| (m.mealDate?'':m.servings+' porties'))}</div>`).join('')}<button class="btn primary" id="hc82Save">Importeren</button>`;out.querySelector('#hc82Save').onclick=()=>{try{const fresh=preparePersonalImport(input.value);if(fresh.notes.join('|')!==p.notes.join('|')||fresh.plans.length!==p.plans.length)throw Error('Planning gewijzigd. Controleer opnieuw.');saveCustom([...custom(),...fresh.added]);saveRecipeWeekPlans([...recipeWeekPlans(),...fresh.plans]);alert(`${fresh.added.length} recepten en ${fresh.plans.length} maaltijden toegevoegd.`);backListDirect(true);renderWeekMenu()}catch(e){out.textContent=e.message}}}catch(e){out.textContent=e.message}};
}
document.querySelector('#importPersonalWeek')?.addEventListener('click',showPersonalImport);

if(new URLSearchParams(location.search).has("hc104return")){const wk=sessionStorage.getItem("hc105-return-week");if(wk){selectedMenuWeek=wk;localStorage.setItem(WEEK_MENU_SELECTED_KEY,wk);sessionStorage.removeItem("hc105-return-week")}showRecipeModule("weekmenu");setTimeout(()=>window.scrollTo(0,Number(sessionStorage.getItem("hc104-week-scroll")||0)),250)}

document.querySelector('#hc105Shop')?.addEventListener('click',()=>{sessionStorage.setItem('hc104-expanded',JSON.stringify([...expandedWeekPlans]));sessionStorage.setItem('hc104-week-view',weekMealView);sessionStorage.setItem('hc104-week-scroll',String(window.scrollY));sessionStorage.setItem('hc-shopping-return-week',selectedMenuWeek);location.href='../boodschappen/?page=list&hcnav=1'});

// HC115: update unconsumed current/future plans, retaining unchanged shopping choices.
function hc115RefreshPlans(before,after){
 if(!before)return;const plans=recipeWeekPlans(),today=isoWeekKey(new Date());let changed=false;
 const key=i=>[normFood(i.ingredient),String(i.qty||''),String(i.unit||''),String(i.stockProductId||''),String(i.linkedRecipeId||''),String(hc133Split(i))].join('|');
 
 for(const p of plans){if(String(p.recipeId)!==String(after.id)||p.week<today||p.cooked)continue;
 const old=p.ingredients||[],prev=scaledRecipe(before,p.servings).ingredients||[],next=scaledRecipe(after,p.servings).ingredients||[],used=new Set(),rows=[];
 next.forEach((i,n)=>{const j=prev.findIndex((v,k)=>!used.has(k)&&key(v)===key(i));if(j>=0){used.add(j);const group=old.filter(v=>String(v.id)===String(j)||String(v.id).startsWith(j+'-'));if(group.length&&(!group.some(v=>/-(?:bread-)?(?:regular|gf)$/.test(String(v.id)))||hc133Split(i))){group.forEach(v=>rows.push({...v,id:String(n)+String(v.id).slice(String(j).length)}));return}}
 const total=Math.max(1,Number(p.servings)||1),gf=Math.min(total,Math.max(0,Number(p.gfPersons)||0));const split=gf&&hc133Split(i);const variants=split?[['regular',total-gf],['gf',gf]]:[['',total]];
 for(const [mode,count] of variants){if(!count)continue;const ing={...i,ingredient:mode==='gf'?'glutenvrij '+i.ingredient:i.ingredient,qty:split?splitQty(i.qty,count,total,i.unit,i.ingredient):i.qty};const c=split&&hc133Other(i)?breadVariantCoverage(ing,sensitiveBreadStockOptions(i.ingredient,true).filter(x=>mode==='gf'?isGlutenFreeProduct(x):!isGlutenFreeProduct(x)),''):stockCoverage(ing,split?'':i.stockProductId||'',mode||(/glutenvrij/i.test(i.ingredient)?'gf':''));rows.push({id:String(n)+(mode?(hc133Other(i)?'-bread-':'-')+mode:''),ingredient:ing.ingredient,qty:ing.qty||'',unit:ing.unit||'',memo:i.memo||'',done:false,ordered:false,shoppingSelected:!c.enough,stockEnough:!!c.enough,stockProductId:c.product?.id??'',stockLabel:c.label||'',shoppingQty:c.enough?'':(c.shortage?[c.shortage.qty,c.shortage.unit].filter(Boolean).join(' '):[ing.qty,ing.unit].filter(Boolean).join(' ')),store:c.product?.store||'',category:c.product?.category||''});}
 });if(p.drink){const drink=old.find(v=>v.ingredient===p.drink&&Number(v.qty)===250*Number(p.servings));if(drink)rows.push({...drink,id:String(next.length)})}p.ingredients=rows;p.changedAt=Date.now();changed=true;
 }if(changed)saveRecipeWeekPlans(plans);
}

// 132: complete recipe text or a single HC JSON recipe, always review before saving.
function hc132Import(raw){
 let r;const text=String(raw||'').trim();if(!text)throw Error('Plak eerst een recept.');
 if(text.startsWith('{')||text.startsWith('[')){
 const j=JSON.parse(text);const x=j.recipe||j;if(!x||typeof x.title!=='string'||!Array.isArray(x.ingredients)||!x.ingredients.length)throw Error('Ongeldig HC-receptbestand: titel en ingrediënten ontbreken.');
 r={title:x.title,servings:String(x.servings||''),ingredients:x.ingredients.map(i=>typeof i==='string'?parseIngredient(i):{qty:String(i.qty??''),unit:String(i.unit??''),ingredient:String(i.ingredient??'')}),directions:Array.isArray(x.directions)?x.directions.join('\n'):String(x.directions||''),mealKind:MEAL_KINDS.includes(x.mealKind)?x.mealKind:undefined,category:RECIPE_CATEGORIES.includes(x.category)?x.category:'Overig',homeTime:HOME_TIME_OPTIONS.includes(x.homeTime)?x.homeTime:'',source:String(x.source||'HC-recept'),sourceUrl:/^https?:\/\//i.test(x.sourceUrl||'')?x.sourceUrl:'',photo:/^(https?:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(x.photo||'')?x.photo:''};
 }else{
 const clean=text.replace(/^\s*#{1,6}\s*/gm,'').replace(/\*\*/g,'');r=parseRecipeDocumentText(clean,'');
 const meta=k=>clean.match(new RegExp('^'+k+'\\s*:\\s*(.+)$','im'))?.[1]?.trim()||'';
 r.title=meta('(?:titel|naam|recept)')||r.title;r.source=meta('bron')||'Geplakte tekst';r.sourceUrl=meta('(?:bronlink|url)')||clean.match(/https?:\/\/[^\s]+/)?.[0]||'';if(!/^https?:\/\//i.test(r.sourceUrl))r.sourceUrl='';const meal=meta('(?:eetmoment|categorie)');if(MEAL_KINDS.includes(meal))r.mealKind=meal;
 }
 if(!r.ingredients.length&&!r.directions)throw Error('Geen ingrediënten of bereiding herkend. Gebruik de kopjes Ingrediënten en Bereidingswijze.');
 const id=crypto.randomUUID();edited=hc60NormalizeImport(classifyImportedRecipe({photo:'',category:'Overig',type:'Anders',mainIngredient:'Anders',sourceUrl:'',...r,id:'custom-'+id,imported:true}));current='new:'+id;displayServings=String(edited.servings||'');hideList();showImportedDocumentRecipeReview('HC-recept');
}
function hc132PasteScreen(){pushRecipeHistory({hcRecipeKind:'new',hcRecipeId:'import-paste',hcRecipeReturn:recipeModuleView});hideList();detail.innerHTML='<div class="panel bulk-recipe-panel"><h2>Compleet recept plakken</h2><p>Plak alles in één keer, inclusief titel, ingrediënten en bereiding.</p><textarea id="hc132Raw" rows="12" placeholder="Titel, personen, ingrediënten, bereidingswijze…"></textarea><p id="hc132Error" role="alert"></p><div class="actions"><button class="btn primary" id="hc132Read">Recept controleren</button><button class="btn" id="hc132Cancel">Terug</button></div></div>';detail.querySelector('#hc132Read').onclick=()=>{try{hc132Import(detail.querySelector('#hc132Raw').value)}catch(e){detail.querySelector('#hc132Error').textContent=e.message}};detail.querySelector('#hc132Cancel').onclick=backList;}
document.querySelector('#hc132Paste')?.addEventListener('click',hc132PasteScreen);
