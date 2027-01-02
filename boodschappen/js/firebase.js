import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js';
import { getFirestore, collection, deleteDoc, doc, getDoc, getDocsFromServer, onSnapshot, serverTimestamp, setDoc } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCk8GcRdAtmlGwfVu21YN_571A8KSQ-TFI',
  authDomain: 'huize-chaos.firebaseapp.com',
  projectId: 'huize-chaos',
  storageBucket: 'huize-chaos.firebasestorage.app',
  messagingSenderId: '742691644230',
  appId: '1:742691644230:web:1488577640944cc3d6bb47'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
const HOUSEHOLD_ID = 'huize-chaos';
const itemsRef = collection(db, 'households', HOUSEHOLD_ID, 'shoppingItems');
const insightRef = doc(db, 'households', HOUSEHOLD_ID, 'insight', 'shared');
const occasionsRef = doc(db, 'households', HOUSEHOLD_ID, 'insight', 'occasions');
const inventoryRef = doc(db, 'households', HOUSEHOLD_ID, 'insight', 'products');
const recipesRef = doc(db, 'households', HOUSEHOLD_ID, 'insight', 'recipes');
const hutselRef = doc(db, 'households', HOUSEHOLD_ID, 'insight', 'hutsel');
const locationOrderRef = doc(db, 'households', HOUSEHOLD_ID, 'insight', 'stockLocationOrder');
const RECIPE_WEEK_KEY = 'huize-chaos-recipe-weeks-v1';
const RECIPE_WEEK_DELETED_KEY = 'huize-chaos-recipe-weeks-deleted-v1';

const LOCATION_ORDER_TIME_KEY='household-stock-location-order-updated-at';
let locationOrderTimer=0;
let applyingLocationOrder=false;
let stopLocationOrder=null;
function localLocationOrderTime(){return Number(localStorage.getItem(LOCATION_ORDER_TIME_KEY))||0;}
function applyRemoteLocationOrder(data){
  if(!Array.isArray(data?.locations))return;
  const remoteTime=Number(data.changedAt)||0;
  if(remoteTime<localLocationOrderTime()) {scheduleLocationOrderSync();return;}
  applyingLocationOrder=true;
  window.applyHuizeChaosStockLocations?.(data.locations);
  localStorage.setItem(LOCATION_ORDER_TIME_KEY,String(remoteTime));
  applyingLocationOrder=false;
}
async function syncLocationOrderNow(){
  if(!user||!role||applyingLocationOrder)return;
  const localTime=localLocationOrderTime();
  const snapshot=await getDoc(locationOrderRef);
  const remoteTime=Number(snapshot.data()?.changedAt)||0;
  if(snapshot.exists() && remoteTime>localTime){applyRemoteLocationOrder(snapshot.data());return;}
  if(!localTime && snapshot.exists()){applyRemoteLocationOrder(snapshot.data());return;}
  await setDoc(locationOrderRef,{locations:window.getHuizeChaosStockLocations?.()||[],changedAt:localTime||Date.now(),updatedBy:user.uid});
}
function scheduleLocationOrderSync(){
  if(!user||!role||applyingLocationOrder)return;
  clearTimeout(locationOrderTimer);
  locationOrderTimer=setTimeout(()=>syncLocationOrderNow().catch(e=>console.error('Locatievolgorde sync mislukt',e)),400);
}
window.addEventListener('huize-chaos-locations-changed',()=>{
  localStorage.setItem(LOCATION_ORDER_TIME_KEY,String(Date.now()));
  scheduleLocationOrderSync();
});
async function startLocationOrderSync(){
  if(!user||!role)return;
  const snap=await getDoc(locationOrderRef);
  if(snap.exists())applyRemoteLocationOrder(snap.data());
  else if(localLocationOrderTime())scheduleLocationOrderSync();
  stopLocationOrder?.();
  stopLocationOrder=onSnapshot(locationOrderRef,snapshot=>{
    if(snapshot.exists())applyRemoteLocationOrder(snapshot.data());
  },e=>console.error('Locatievolgorde live sync mislukt',e));
}

let role = '';
let user = null;
let cloudReady = false;
let applyingCloud = false;
let syncPending = false;
let syncTimer = 0;
let remoteItems = new Map();
let stopItems = null;
let serverRefreshTimer = 0;
let stopInsight = null;
let stopOccasions = null;
let insightCloudReady = false;
let applyingInsightCloud = false;
let insightSyncTimer = 0;
let insightLocalDirty = false;
let inventoryCloudReady = false;
let applyingInventoryCloud = false;
let inventorySyncTimer = 0;
let stopInventory = null;
let recipeWeeksCloudReady = false;
let applyingRecipeWeeksCloud = false;
let recipeWeeksSyncTimer = 0;
let stopRecipeWeeks = null;
let hutselCloudReady = false;
let applyingHutselCloud = false;
let hutselSyncTimer = 0;
let stopHutsel = null;

const gate = document.getElementById('authGate');
const message = document.getElementById('authMessage');
const signInButton = document.getElementById('googleSignIn');
const signOutButton = document.getElementById('googleSignOut');
const accessBox = document.getElementById('accessCodeBox');
const accessUid = document.getElementById('accessUid');
const syncStatus = document.getElementById('syncStatus');
const accountButton = document.getElementById('accountButton');
const accountModal = document.getElementById('accountModal');
const currentAccountName = document.getElementById('currentAccountName');
const closeAccountButton = document.getElementById('closeAccount');
const accountSignOutButton = document.getElementById('accountSignOut');

// Publieke, eenvoudige authstatus voor de niet-module scripts.
window.huizeChaosAuthState = 'checking';

function setSyncStatus(text, state = '') {
  syncStatus.textContent = text;
  syncStatus.className = `sync-status ${state}`.trim();
}

function showSignedOut() {
  window.huizeChaosAuthState = 'signed-out';
  gate.hidden = false;
  gate.classList.remove('ready');
  message.textContent = 'Meld je aan met Google om de gezamenlijke lijst te openen.';
  signInButton.hidden = false;
  signOutButton.hidden = true;
  accessBox.hidden = true;
  setSyncStatus('Niet aangemeld');
}

function showWaiting(currentUser) {
  window.huizeChaosAuthState = 'waiting-access';
  gate.hidden = false;
  gate.classList.remove('ready');
  message.textContent = `Je bent aangemeld als ${currentUser.displayName || currentUser.email || 'Google-gebruiker'}, maar hebt nog geen toegang.`;
  signInButton.hidden = true;
  signOutButton.hidden = false;
  accessBox.hidden = false;
  accessUid.textContent = currentUser.uid;
  setSyncStatus('Wacht op toegang');
}

function inventoryProductData(product){
  // Voorraad synchroniseert de productgegevens, maar NIET de boodschappenstatus.
  // `shoppingItems` is de enige bron voor Kopen aan/uit. Zo kunnen de twee
  // synchronisatieroutes elkaar niet meer terugtriggeren.
  const copy = { ...product };
  delete copy.cloudPending;
  delete copy.cloudId;
  delete copy.cloudSource;
  delete copy.cloudAddedBy;
  delete copy.cloudAddedByName;
  delete copy.shopping;
  delete copy.shoppingManual;
  delete copy.shoppingAutoStock;
  delete copy.done;
  delete copy.shoppingUpdatedAt;
  return copy;
}

function inventoryProducts(){
  return window.getHuizeChaosProducts().filter(product => !product.temporary).map(inventoryProductData);
}

const INVENTORY_DELETED_KEY='huize-chaos-inventory-deleted-v1';
function inventoryDeleted(){try{return JSON.parse(localStorage.getItem(INVENTORY_DELETED_KEY)||'{}')||{}}catch(_){return {}}}
function saveInventoryDeleted(value){localStorage.setItem(INVENTORY_DELETED_KEY,JSON.stringify(value||{}))}
window.markInventoryProductDeleted=id=>{const deleted=inventoryDeleted();deleted[String(id)]=Date.now();saveInventoryDeleted(deleted);scheduleInventorySync();};

function inventoryNameKey(value){
  return String(value||'').trim().toLocaleLowerCase('nl-NL').replace(/\s+/g,' ');
}

function dedupeInventoryRows(rows, deleted={}){
  const byName=new Map();
  const now=Date.now();
  for(const row of rows||[]){
    if(!row || deleted[String(row.id)]) continue;
    const key=inventoryNameKey(row.name);
    if(!key){ byName.set(`__id__${row.id}`,row); continue; }
    const current=byName.get(key);
    if(!current){ byName.set(key,row); continue; }
    const a=Number(current.inventoryUpdatedAt)||0, b=Number(row.inventoryUpdatedAt)||0;
    const winner=b>a?row:current, loser=winner===row?current:row;
    deleted[String(loser.id)]=Math.max(Number(deleted[String(loser.id)]||0),now);
    byName.set(key,winner);
  }
  return [...byName.values()];
}

async function syncInventoryNow(){
  if(!inventoryCloudReady || !user || applyingInventoryCloud) return;
  let localProducts = inventoryProducts();
  const latest = await getDoc(inventoryRef);
  let remoteProducts = latest.exists() && Array.isArray(latest.data()?.products) ? latest.data().products : [];
  const deleted={...(latest.data()?.deletedProducts||{}),...inventoryDeleted()};
  localProducts=dedupeInventoryRows(localProducts,deleted);
  remoteProducts=dedupeInventoryRows(remoteProducts,deleted);
  const remoteById = new Map(remoteProducts.filter(p=>!deleted[String(p.id)]).map(product => [String(product.id), product]));
  let products = localProducts.filter(p=>!deleted[String(p.id)]).map(local => {
    const remote = remoteById.get(String(local.id));
    if(!remote) return local;
    const localChanged = Number(local.inventoryUpdatedAt) || 0;
    const remoteChanged = Number(remote.inventoryUpdatedAt) || 0;
    return remoteChanged > localChanged ? remote : local;
  });
  remoteProducts.forEach(remote => {
    if(!deleted[String(remote.id)] && !products.some(local => String(local.id) === String(remote.id))) products.push(remote);
  });
  products=dedupeInventoryRows(products,deleted);
  saveInventoryDeleted(deleted);
  await setDoc(inventoryRef, {
    products, deletedProducts:deleted,
    updatedAt: serverTimestamp(),
    updatedBy: user.uid
  }, { merge: false });
  mergeInventoryFromCloud(products,deleted);
}

// Herstelactie: maak oude voedingsregistraties expliciet ongeldig in de cloud.
// Alleen lokale filtering is niet voldoende: sync voegt oude records anders weer toe.
window.replaceHC202InventorySafely=async rows=>{
 if(!user || !role || !inventoryCloudReady) throw new Error('Meld je eerst aan en wacht tot de synchronisatie gereed is.');
 if(!Array.isArray(rows)||rows.length<250) throw new Error('De gecontroleerde inventarisatie is niet volledig geladen.');
 const local=window.getHuizeChaosProducts();
 const snap=await getDoc(inventoryRef);
 const remote=Array.isArray(snap.data()?.products)?snap.data().products:[];
 const all=new Map([...remote,...local].map(p=>[String(p.id),p]));
 const keepCategories=new Set(['Schoonmaak & huishouden','Persoonlijke verzorging','Keukenbenodigdheden','Huisdier','Huisdieren','Koopzegels']);
 const keep=p=>keepCategories.has(p.category)||p.category==='Diepvries'||/^(Vriezer|Diepvries)$/i.test(String(p.stockLocation||''));
 const kept=[...all.values()].filter(keep);
 const keptIds=new Set(kept.map(p=>String(p.id)));
 const shoppingOnly=[...all.values()].filter(p=>!keptIds.has(String(p.id))&&(p.shopping||p.done)).map(p=>({...p,stockExcluded:true,stockRole:'shopping',stockLocation:'',status:'Niet in huis'}));
 const deleted={...(snap.data()?.deletedProducts||{}),...inventoryDeleted()};
 const now=Date.now();
 for(const p of all.values())if(!keptIds.has(String(p.id)))deleted[String(p.id)]=now;
 let nextId=Math.max(now,...[...all.values()].map(p=>Number(p.id)||0))+1;
 const incoming=rows.map(r=>({id:nextId++,name:r.name,category:(r.stockLocation==='Kruidenrek'||r.stockLocation==='Kast 2.3'&&/kruiden|peper|bouillon|tijm|sumak|kerrie|dragon|lavas|laurier|zout|rozemarijn|nootmuskaat|basilicum/i.test(r.name))?'Kruiden':'Bewaarproducten (voorraad)',stockLocation:r.stockLocation,status:r.status,memo:r.memo||'',stockRole:'meal',weeklyStock:false,stockExcluded:false,temporary:false,inventoryUpdatedAt:now,shopping:false,done:false}));
 // Boodschappenregels blijven bestaan, maar mogen geen oude voedselvoorraad terugbrengen.
 const final=[...incoming,...kept,...shoppingOnly.filter(p=>!deleted[String(p.id)] || (p.shopping||p.done))];
 // Een boodschappenkopie met een verwijderde ID mag niet de voorraad terugbrengen.
 for(const p of shoppingOnly)delete deleted[String(p.id)];
 const clean=dedupeInventoryRows(final,deleted);
 await setDoc(inventoryRef,{products:clean.map(inventoryProductData),deletedProducts:deleted,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:false});
 saveInventoryDeleted(deleted);
 applyingInventoryCloud=true;
 window.replaceHuizeChaosProducts(clean);
 applyingInventoryCloud=false;
 const locations=[...new Set(clean.map(p=>p.stockLocation).filter(Boolean))];
 window.replaceHC202Locations?.(locations);
 return {incoming:incoming.length,preserved:kept.length+shoppingOnly.length};
};

function scheduleInventorySync(){
  if(applyingInventoryCloud) return;
  clearTimeout(inventorySyncTimer);
  inventorySyncTimer=setTimeout(()=>syncInventoryNow().catch(error=>{
    console.error('Voorraadsynchronisatie mislukt',error);
    setSyncStatus('Syncfout','error');
  }),300);
}

function mergeInventoryFromCloud(remoteProducts,remoteDeleted={}){
  const deleted={...remoteDeleted,...inventoryDeleted()}; saveInventoryDeleted(deleted);
  remoteProducts=dedupeInventoryRows((remoteProducts||[]).filter(p=>!deleted[String(p.id)]),deleted);
  const local=dedupeInventoryRows(window.getHuizeChaosProducts().filter(p=>!deleted[String(p.id)]),deleted);
  const localById=new Map(local.map(product=>[String(product.id),product]));
  let localNewer=false;
  // Per product wint de nieuwste wijziging. Daardoor kan een toestel met een
  // oudere lokale kopie niet meer een recentere voorraadstatus terugzetten.
  const merged=remoteProducts.map(remote=>{
    const current=localById.get(String(remote.id));
    if(!current) return { ...remote, shopping:false, shoppingManual:false, shoppingAutoStock:false, done:false };
    const localChanged=Number(current.inventoryUpdatedAt)||0;
    const remoteChanged=Number(remote.inventoryUpdatedAt)||0;
    const inventory = localChanged > remoteChanged ? current : remote;
    if(localChanged > remoteChanged) localNewer=true;
    return {
      ...current,
      ...inventory,
      shopping:Boolean(current.shopping),
      shoppingManual:Boolean(current.shoppingManual ?? current.shopping),
      shoppingAutoStock:Boolean(current.shoppingAutoStock),
      shoppingUpdatedAt:current.shoppingUpdatedAt,
      done:Boolean(current.done),
      cloudId:current.cloudId,
      cloudSource:current.cloudSource,
      cloudAddedBy:current.cloudAddedBy,
      cloudAddedByName:current.cloudAddedByName,
      cloudPending:current.cloudPending
    };
  });
  // Eenmalige/gezinsboodschappen bestaan alleen via shoppingItems.
  local.filter(product=>product.temporary || product.cloudSource==='family').forEach(product=>{
    if(!merged.some(x=>String(x.id)===String(product.id))) merged.push(product);
  });
  const cleanMerged=dedupeInventoryRows(merged,deleted);
  saveInventoryDeleted(deleted);
  applyingInventoryCloud=true;
  window.replaceHuizeChaosProducts(cleanMerged);
  applyingInventoryCloud=false;
  if(localNewer) scheduleInventorySync();
}

async function startInventorySync(){
  if(!user) return;
  try{
    const snap=await getDoc(inventoryRef);
    if(snap.exists() && Array.isArray(snap.data()?.products)){
      mergeInventoryFromCloud(snap.data().products,snap.data()?.deletedProducts||{});
    }else{
      inventoryCloudReady=true;
      await syncInventoryNow();
    }
    inventoryCloudReady=true;
    stopInventory?.();
    stopInventory=onSnapshot(inventoryRef,snapshot=>{
      if(!snapshot.exists() || applyingInventoryCloud) return;
      const data=snapshot.data()||{};
      if(!Array.isArray(data.products)) return;
      mergeInventoryFromCloud(data.products,data.deletedProducts||{});
      setSyncStatus('Gesynchroniseerd','online');
    },error=>console.error('Voorraad live synchronisatie mislukt',error));
  }catch(error){
    console.error('Voorraadsynchronisatie starten mislukt',error);
  }
}

function localRecipeWeekPlans(){
  try{return JSON.parse(localStorage.getItem(RECIPE_WEEK_KEY)||'[]')||[]}catch(_){return[]}
}

function localRecipeWeekDeleted(){try{return JSON.parse(localStorage.getItem(RECIPE_WEEK_DELETED_KEY)||'{}')||{}}catch(_){return {}}}
function saveRecipeWeekDeleted(value){localStorage.setItem(RECIPE_WEEK_DELETED_KEY,JSON.stringify(value||{}))}
function mergeRecipeWeekDeleted(remote={},local={}){const out={...remote};Object.entries(local||{}).forEach(([id,ts])=>out[id]=Math.max(Number(out[id]||0),Number(ts||0)));return out}
function mergeRecipeWeekPlans(remote=[],local=[],deleted=localRecipeWeekDeleted()){
  const merged=new Map();
  remote.forEach(plan=>merged.set(String(plan.id),plan));
  local.forEach(plan=>{
    const id=String(plan.id),current=merged.get(id);
    if(!current||Number(plan.changedAt||0)>Number(current.changedAt||0))merged.set(id,plan);
  });
  return [...merged.values()].filter(plan=>Number(deleted[String(plan.id)]||0)<Number(plan.changedAt||0));
}

function applyRecipeWeekPlans(plans){
  applyingRecipeWeeksCloud=true;
  localStorage.setItem(RECIPE_WEEK_KEY,JSON.stringify(plans));
  window.dispatchEvent(new Event('huize-chaos-recipe-weeks-changed'));
  applyingRecipeWeeksCloud=false;
}

async function syncRecipeWeeksNow(){
  if(!recipeWeeksCloudReady||!user||applyingRecipeWeeksCloud)return;
  await setDoc(recipesRef,{weekPlans:localRecipeWeekPlans(),deletedWeekPlans:localRecipeWeekDeleted(),updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:true});
}

function scheduleRecipeWeeksSync(){
  if(applyingRecipeWeeksCloud)return;
  clearTimeout(recipeWeeksSyncTimer);
  recipeWeeksSyncTimer=setTimeout(()=>syncRecipeWeeksNow().catch(error=>console.error('Weekmenu synchroniseren mislukt',error)),250);
}

async function startRecipeWeeksSync(){
  if(!user)return;
  try{
    const snap=await getDoc(recipesRef);
    const remote=snap.exists()&&Array.isArray(snap.data()?.weekPlans)?snap.data().weekPlans:[];
    const deleted=mergeRecipeWeekDeleted(snap.data()?.deletedWeekPlans||{},localRecipeWeekDeleted());
    saveRecipeWeekDeleted(deleted);
    const merged=mergeRecipeWeekPlans(remote,localRecipeWeekPlans(),deleted);
    applyRecipeWeekPlans(merged);
    recipeWeeksCloudReady=true;
    await syncRecipeWeeksNow();
    stopRecipeWeeks?.();
    stopRecipeWeeks=onSnapshot(recipesRef,snapshot=>{
      if(!snapshot.exists()||applyingRecipeWeeksCloud)return;
      const plans=snapshot.data()?.weekPlans;
      if(Array.isArray(plans)){
        const deleted=mergeRecipeWeekDeleted(snapshot.data()?.deletedWeekPlans||{},localRecipeWeekDeleted());
        saveRecipeWeekDeleted(deleted);
        // V1.4.43: vergelijk cloud altijd met de lokale versie. Een nog niet
        // geüploade wijziging (zoals een verwijderd receptingrediënt) mag niet
        // door een oudere snapshot worden teruggedraaid.
        applyRecipeWeekPlans(mergeRecipeWeekPlans(plans,localRecipeWeekPlans(),deleted));
      }
    },error=>console.error('Weekmenu live synchronisatie mislukt',error));
  }catch(error){
    console.error('Weekmenu synchronisatie starten mislukt',error);
  }
}

function cloudData(product) {
  return {
    localId: String(product.id),
    name: String(product.name || ''),
    quantity: String(product.quantity || ''),
    unit: String(product.unit || ''),
    store: String(product.store || ''),
    category: String(product.category || ''),
    memo: String(product.memo || ''),
    done: Boolean(product.done),
    shoppingManual: Boolean(product.shoppingManual ?? product.shopping),
    shoppingAutoStock: Boolean(product.shoppingAutoStock),
    temporary: Boolean(product.temporary),
    source: product.cloudSource || (product.status === 'In huis' ? 'family' : 'stock'),
    addedBy: product.cloudAddedBy || user.uid,
    addedByName: product.cloudAddedByName || user.displayName || 'Gezinslid',
    clientUpdatedAt: Number(product.shoppingUpdatedAt) || 0
  };
}

function cloudChanged(current, next) {
  return Object.keys(next).some(key => current?.[key] !== next[key]);
}

const syncedFields = ['localId', 'name', 'quantity', 'unit', 'store', 'category', 'memo', 'done', 'shoppingManual', 'shoppingAutoStock', 'temporary', 'source', 'addedBy', 'addedByName', 'clientUpdatedAt'];

function sameRemoteItems(current, next) {
  if (current.size !== next.size) return false;
  for (const [cloudId, nextData] of next) {
    const currentData = current.get(cloudId);
    if (!currentData) return false;
    if (syncedFields.some(field => currentData[field] !== nextData[field])) return false;
  }
  return true;
}

function applySnapshot(snapshot) {
  const nextRemote = new Map();
  snapshot.forEach(itemDoc => nextRemote.set(itemDoc.id, itemDoc.data()));

  if (cloudReady && sameRemoteItems(remoteItems, nextRemote)) {
    remoteItems = nextRemote;
    const localProducts = window.getHuizeChaosProducts();
    if (syncPending || localProducts.some(product => product.shopping && (!product.cloudId || product.cloudPending))) {
      scheduleSync();
    } else {
      setSyncStatus('Gesynchroniseerd', 'online');
    }
    return;
  }

  applyingCloud = true;
  let products = [...window.getHuizeChaosProducts()];
  let counter = 0;

  nextRemote.forEach((data, cloudId) => {
    let product = products.find(x => x.cloudId === cloudId);
    // Alleen eigen voorraadregels mogen via een lokaal nummer worden gekoppeld.
    // Gezinsleden gebruiken op ieder toestel andere lokale nummers; koppelen daarop
    // kan hun boodschap onbedoeld laten verdwijnen in een bestaand product.
    if (!product && data.localId && data.source === 'stock') {
      product = products.find(x => String(x.id) === String(data.localId));
    }
    if (!product && !data.temporary) {
      product=products.find(x=>!x.temporary&&!x.cloudId&&inventoryNameKey(x.name)===inventoryNameKey(data.name));
    }
    if (!product) {
      product = { id: Date.now() + counter++, status: 'Niet in huis', shopping: true, buyDirectWhenOut: false, temporary: Boolean(data.temporary), stockRole: data.temporary ? 'hidden' : 'meal', weeklyStock:false };
      products.push(product);
    }
    const localShoppingChanged=Number(product.shoppingUpdatedAt)||0;
    const remoteShoppingChanged=Number(data.clientUpdatedAt)||0;
    const keepLocalShopping=localShoppingChanged>remoteShoppingChanged;
    Object.assign(product, {
      cloudId,
      cloudSource: data.source || 'family',
      cloudAddedBy: data.addedBy || '',
      cloudAddedByName: data.addedByName || '',
      cloudPending: keepLocalShopping,
      ...(keepLocalShopping ? {} : {
        name: data.name || '',
        quantity: data.quantity || '',
        unit: data.unit || '',
        store: data.store || '',
        category: data.category || '',
        memo: data.memo || '',
        done: Boolean(data.done),
        shoppingManual: Boolean(data.shoppingManual ?? true),
        shoppingAutoStock: Boolean(data.shoppingAutoStock),
        shopping: true,
        temporary: Boolean(data.temporary),
        shoppingUpdatedAt: remoteShoppingChanged
      })
    });
    if(keepLocalShopping) syncPending=true;
    // Gezinsleden mogen bestaande voorraadboodschappen afvinken; de eigenaar
    // verwerkt daarna de voorraadstatus en verwijdert uitsluitend de auto-behoefte.
    if(!keepLocalShopping&&role==='owner'&&data.done&&product.shoppingAutoStock&&!product.temporary){
      product.status='In huis';
      product.shoppingAutoStock=false;
      product.shopping=Boolean(product.shoppingManual);
      product.done=Boolean(product.shoppingManual);
      product.shoppingUpdatedAt=Date.now();
      product.inventoryUpdatedAt=Date.now();
      product.cloudPending=true;
      syncPending=true;
      scheduleInventorySync();
    }
  });

  products = products.filter(product => {
    if (!product.cloudId || nextRemote.has(product.cloudId)) return true;
    if (product.cloudPending && product.shopping) return true;
    if (!product.temporary) {
      product.shopping = false;
      product.shoppingManual = false;
      product.shoppingAutoStock = false;
      product.done = false;
      delete product.cloudId;
      product.cloudPending=false;
      return true;
    }
    return false;
  });

  remoteItems = nextRemote;
  cloudReady = true;
  window.replaceHuizeChaosProducts(products);
  applyingCloud = false;
  setSyncStatus('Gesynchroniseerd', 'online');
  if (syncPending || products.some(x => x.shopping && !x.cloudId)) scheduleSync();
}

let hc134_refreshItemsFromServer=null;
function refreshItemsFromServer(...args){
 if(hc134_refreshItemsFromServer)return hc134_refreshItemsFromServer;
 hc134_refreshItemsFromServer=refreshItemsFromServerImpl(...args).finally(()=>{hc134_refreshItemsFromServer=null;});
 return hc134_refreshItemsFromServer;
}
async function refreshItemsFromServerImpl() {
  if (!user || !role || document.visibilityState === 'hidden') return;
  const snapshot = await getDocsFromServer(itemsRef);
  applySnapshot(snapshot);
}


let hc134_refreshSharedStateFromServer=null;
function refreshSharedStateFromServer(...args){
 if(hc134_refreshSharedStateFromServer)return hc134_refreshSharedStateFromServer;
 hc134_refreshSharedStateFromServer=refreshSharedStateFromServerImpl(...args).finally(()=>{hc134_refreshSharedStateFromServer=null;});
 return hc134_refreshSharedStateFromServer;
}
async function refreshSharedStateFromServerImpl(){
  if(!user || !role || document.visibilityState === 'hidden') return;
  const [inventorySnap, insightSnap, recipesSnap] = await Promise.all([
    getDoc(inventoryRef), getDoc(insightRef), getDoc(recipesRef)
  ]);
  if(inventorySnap.exists() && Array.isArray(inventorySnap.data()?.products)){
    mergeInventoryFromCloud(inventorySnap.data().products,inventorySnap.data()?.deletedProducts||{});
  }
  if(insightSnap.exists()){
    applyingInsightCloud=true;
    window.applyHuizeChaosInsightData?.(insightSnap.data());
    applyingInsightCloud=false;
  }
  if(recipesSnap.exists() && Array.isArray(recipesSnap.data()?.weekPlans)){
    const deleted=mergeRecipeWeekDeleted(recipesSnap.data()?.deletedWeekPlans||{},localRecipeWeekDeleted()); saveRecipeWeekDeleted(deleted); applyRecipeWeekPlans(mergeRecipeWeekPlans(recipesSnap.data().weekPlans,localRecipeWeekPlans(),deleted));
  }
}

function startServerRefresh() {
  clearInterval(serverRefreshTimer);
  serverRefreshTimer = setInterval(() => {
    refreshItemsFromServer().catch(error => console.error('Servercontrole boodschappen mislukt', error));
  }, 30000);
}

async function syncNow() {
  if (!cloudReady || !user || applyingCloud) return;
  const products = window.getHuizeChaosProducts();
  const activeIds = new Set();

  for (const product of products.filter(x => x.shopping)) {
    if (!product.cloudId) {
      product.cloudId = crypto.randomUUID();
      product.cloudSource = product.temporary || role==='member' ? 'family' : 'stock';
      product.cloudAddedBy = user.uid;
      product.cloudAddedByName = user.displayName || 'Gezinslid';
      product.cloudPending = true;
      product.shoppingUpdatedAt = Number(product.shoppingUpdatedAt) || Date.now();
      localStorage.setItem('household-products-v2', JSON.stringify(products));
    }
    activeIds.add(product.cloudId);
    const nextData = cloudData(product);
    if (product.cloudPending || !remoteItems.has(product.cloudId) || cloudChanged(remoteItems.get(product.cloudId), nextData)) {
      if(role==='member'&&remoteItems.has(product.cloudId)){
        // Bestaande rechten: leden mogen uitsluitend afvinken.
        const current=remoteItems.get(product.cloudId);
        await setDoc(doc(itemsRef,product.cloudId),{done:nextData.done,updatedAt:serverTimestamp()},{merge:true});
        product.shoppingUpdatedAt=Number(current.clientUpdatedAt)||0;
        product.cloudPending=false;
        remoteItems.set(product.cloudId,{...current,done:nextData.done});
        continue;
      }
      await setDoc(doc(itemsRef, product.cloudId), { ...nextData, updatedAt: serverTimestamp() }, { merge: true });
      product.cloudPending = false;
      remoteItems.set(product.cloudId, nextData);
    }
  }

  for (const [cloudId, data] of remoteItems) {
    if (!activeIds.has(cloudId) && (role === 'owner' || data.addedBy === user.uid)) {
      await deleteDoc(doc(itemsRef, cloudId));
      const cleared=products.find(p=>p.cloudId===cloudId&&!p.shopping);
      if(cleared){cleared.cloudPending=false;delete cleared.cloudId;}
      remoteItems.delete(cloudId);
    }
  }
  localStorage.setItem('household-products-v2', JSON.stringify(products));
  syncPending = false;
  setSyncStatus('Gesynchroniseerd', 'online');
}

function scheduleSync() {
  // Lokale wijzigingen mogen de aanmeldstatus niet overschrijven.
  if (!user) {
    syncPending = false;
    return;
  }
  syncPending = true;
  if (!cloudReady || applyingCloud) {
    setSyncStatus('Wacht op synchronisatie…');
    return;
  }
  clearTimeout(syncTimer);
  setSyncStatus('Synchroniseren…');
  syncTimer = setTimeout(() => syncNow().catch(error => {
    console.error(error);
    setSyncStatus('Syncfout', 'error');
    setTimeout(() => scheduleSync(), 5000);
  }), 250);
}


function hasMeaningfulInsightData(data) {
  return Boolean((data?.receipts?.length) || Number(data?.budgetWeek) || Number(data?.budgetMonth) || Object.keys(data?.categoryMemory || {}).length || Object.keys(data?.receiptStockLinks || {}).length);
}

// Pending bonnen blijven lokaal staan tot de server de wijziging bevestigt.
const RECEIPT_PENDING_KEY='hc-receipts-pending-v1';
const RECEIPT_DELETED_KEY='hc-receipts-deleted-v1';
function localDeletedReceipts(){try{const v=JSON.parse(localStorage.getItem(RECEIPT_DELETED_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch(_){return {}}}
function mergeDeletedReceipts(remote){
  const remoteDeleted=(remote?.deletedReceipts&&typeof remote.deletedReceipts==='object')?remote.deletedReceipts:{};
  const deleted={...remoteDeleted};
  for(const [id,when] of Object.entries(localDeletedReceipts()))deleted[id]=Math.max(Number(deleted[id])||0,Number(when)||0);
  localStorage.setItem(RECEIPT_DELETED_KEY,JSON.stringify(deleted));
  return {...remote,deletedReceipts:deleted,receipts:(remote?.receipts||[]).filter(r=>!Object.prototype.hasOwnProperty.call(deleted,String(r.id)))};
}

function pendingReceiptIds(){try{return JSON.parse(localStorage.getItem(RECEIPT_PENDING_KEY)||'[]')}catch(_){return []}}
function pendingReceipts(){const ids=new Set(pendingReceiptIds());return (window.getHuizeChaosInsightData?.().receipts||[]).filter(r=>ids.has(String(r.id)))}
function mergePendingReceipts(remote){
  const pending=pendingReceipts();if(!pending.length)return remote;
  const merged={...remote,receipts:[...(remote.receipts||[])]};
  for(const receipt of pending){if(Object.prototype.hasOwnProperty.call(merged.deletedReceipts,String(receipt.id)))continue;const i=merged.receipts.findIndex(r=>String(r.id)===String(receipt.id));if(i<0)merged.receipts.push(receipt);else if(Number(receipt.changedAt||0)>Number(merged.receipts[i].changedAt||0))merged.receipts[i]=receipt}
  return merged;
}
let insightWriting=false;
async function syncInsightNow() {
  if (!user || !role || !insightCloudReady || applyingInsightCloud || !window.getHuizeChaosInsightData) return false;
  if(insightWriting){insightLocalDirty=true;return false}
  insightWriting=true;
  try{
    const data=window.getHuizeChaosInsightData();
    insightLocalDirty=false;
    await setDoc(insightRef,{...data,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:true});
    // Bevestiging is pas geldig na servercontrole (niet alleen lokale Firestore-cache).
    const verified=await getDocsFromServer(collection(db,'households',HOUSEHOLD_ID,'insight'));
    const server=verified.docs.find(d=>d.id==='shared')?.data();
    const pending=pendingReceiptIds();
    const confirmed=pending.filter(id=>(server?.receipts||[]).some(r=>String(r.id)===id));
    if(confirmed.length){localStorage.setItem(RECEIPT_PENDING_KEY,JSON.stringify(pending.filter(id=>!confirmed.includes(id))));window.dispatchEvent(new CustomEvent('huize-chaos-receipt-sync-confirmed',{detail:{ids:confirmed}}))}
    const deleted=localDeletedReceipts();
    const remaining=Object.keys(deleted).filter(id=>(server?.receipts||[]).some(r=>String(r.id)===id));
    if(remaining.length)throw new Error('Verwijdering van bonnen nog niet bevestigd: '+remaining.length);
    setSyncStatus('Gesynchroniseerd');
    if(insightLocalDirty)scheduleInsightSync();
    return true;
  }catch(error){insightLocalDirty=true;setSyncStatus('Syncfout', 'error');throw error}
  finally{insightWriting=false}
}
function scheduleInsightSync() {
  if(applyingInsightCloud)return;
  insightLocalDirty=true;
  if(!insightCloudReady)return;
  clearTimeout(insightSyncTimer);
  insightSyncTimer=setTimeout(()=>syncInsightNow().catch(error=>{
    console.error('Synchronisatie Inzicht mislukt',error);
    setSyncStatus('Syncfout','error');
    // Herhaal automatisch zolang de app open is; lokale bonnen blijven behouden.
    insightSyncTimer=setTimeout(()=>syncInsightNow().catch(e=>console.error('Herhaling Inzicht sync mislukt',e)),12000);
  }),300);
}
window.huizeChaosRetryReceiptSync=async()=>{
  if(!user||!role||!insightCloudReady)throw new Error('Geen verbinding met Huize Chaos.');
  clearTimeout(insightSyncTimer);return syncInsightNow();
};
async function startInsightSync() {
  stopInsight?.();insightCloudReady=false;
  const first=await getDoc(insightRef);
  const local=window.getHuizeChaosInsightData?.()||{};
  if(first.exists()){
    applyingInsightCloud=true;
    window.applyHuizeChaosInsightData?.(mergePendingReceipts(first.data()));
    applyingInsightCloud=false;
  }else if(hasMeaningfulInsightData(local)){
    await setDoc(insightRef,{...local,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:false});
  }
  insightCloudReady=true;
  stopInsight=onSnapshot(insightRef,snapshot=>{
    if(!snapshot.exists()||insightLocalDirty)return;
    applyingInsightCloud=true;
    window.applyHuizeChaosInsightData?.(mergePendingReceipts(snapshot.data()));
    applyingInsightCloud=false;
  },error=>console.error('Inzicht live synchronisatie mislukt',error));
  if(pendingReceiptIds().length||Object.keys(localDeletedReceipts()).length)scheduleInsightSync();
}
window.addEventListener('huize-chaos-insight-changed',scheduleInsightSync);


async function syncHutselNow(){
  if(!hutselCloudReady || !user || applyingHutselCloud || !window.getHuizeChaosHutselData) return;
  const data = window.getHuizeChaosHutselData();
  await setDoc(hutselRef,{...data,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:false});
}
function scheduleHutselSync(){
  if(applyingHutselCloud) return;
  clearTimeout(hutselSyncTimer);
  hutselSyncTimer=setTimeout(()=>syncHutselNow().catch(error=>{
    console.error('Hutsel Frutsel synchronisatie mislukt',error);
    setSyncStatus('Syncfout','error');
  }),250);
}
async function startHutselSync(){
  if(!user || !window.getHuizeChaosHutselData) return;
  try{
    const first=await getDoc(hutselRef);
    if(first.exists()){
      const merged=window.mergeHuizeChaosHutselData?.(first.data()) || first.data();
      applyingHutselCloud=true;
      window.applyHuizeChaosHutselData?.(merged);
      applyingHutselCloud=false;
      hutselCloudReady=true;
      await syncHutselNow();
    }else{
      hutselCloudReady=true;
      await syncHutselNow();
    }
    stopHutsel?.();
    stopHutsel=onSnapshot(hutselRef,snapshot=>{
      if(!snapshot.exists() || applyingHutselCloud) return;
      applyingHutselCloud=true;
      window.applyHuizeChaosHutselData?.(snapshot.data());
      applyingHutselCloud=false;
      setSyncStatus('Gesynchroniseerd','online');
    },error=>console.error('Hutsel Frutsel live synchronisatie mislukt',error));
  }catch(error){
    console.error('Hutsel Frutsel synchronisatie starten mislukt',error);
  }
}

window.syncHuizeChaosOccasions=async events=>{
  if(!user||!Array.isArray(events))return;
  try{await setDoc(occasionsRef,{events,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:true})}catch(error){console.error('Gelegenheden synchroniseren mislukt',error)}
};

async function startOccasionsSync(){
  stopOccasions?.();
  const first=await getDoc(occasionsRef);
  if(first.exists()&&Array.isArray(first.data()?.events)){
    localStorage.setItem('huize-chaos-occasions-v1',JSON.stringify(first.data().events));
    window.dispatchEvent(new Event('huize-chaos-occasions-changed'));
  }
  stopOccasions=onSnapshot(occasionsRef,snapshot=>{
    if(!snapshot.exists()||!Array.isArray(snapshot.data()?.events))return;
    localStorage.setItem('huize-chaos-occasions-v1',JSON.stringify(snapshot.data().events));
    window.dispatchEvent(new Event('huize-chaos-occasions-changed'));
  },error=>console.error('Gelegenheden live synchronisatie mislukt',error));
}

window.scheduleCloudSync = scheduleSync;
window.addEventListener('huize-chaos-products-changed', scheduleSync);
window.addEventListener('huize-chaos-products-changed', scheduleInventorySync);
window.addEventListener('huize-chaos-recipe-weeks-changed', scheduleRecipeWeeksSync);
window.addEventListener('huize-chaos-hutsel-changed', scheduleHutselSync);

async function openFor(currentUser) {
  const memberRef = doc(db, 'households', HOUSEHOLD_ID, 'members', currentUser.uid);
  const member = await getDoc(memberRef);
  if (!member.exists()) {
    showWaiting(currentUser);
    return;
  }
  role = member.data().role === 'owner' ? 'owner' : 'member';
  window.huizeChaosAuthState = 'signed-in';
  gate.classList.add('ready');
  gate.hidden = true;
  signOutButton.hidden = false;
  window.applyHuizeChaosRole(role);
  setSyncStatus('Verbinden…');
  stopItems?.();
  stopItems = onSnapshot(itemsRef, applySnapshot, error => {
    console.error(error);
    setSyncStatus('Geen verbinding', 'error');
  });
  startServerRefresh();
  await startInsightSync();
  await startOccasionsSync();
  await startInventorySync();
  await startLocationOrderSync();
  await startRecipeWeeksSync();
  await startHutselSync();
  refreshItemsFromServer().catch(error => {
    console.error(error);
    setSyncStatus('Geen verbinding', 'error');
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refreshItemsFromServer().catch(error => console.error('Servercontrole boodschappen mislukt', error));
    refreshSharedStateFromServer().catch(error => console.error('Servercontrole gedeelde gegevens mislukt', error));
  }
});
window.addEventListener('focus', () => {
  refreshItemsFromServer().catch(error => console.error('Servercontrole boodschappen mislukt', error));
  refreshSharedStateFromServer().catch(error => console.error('Servercontrole gedeelde gegevens mislukt', error));
});

signInButton.addEventListener('click', async () => {
  signInButton.disabled = true;
  message.textContent = 'Aanmelden met Google…';
  setSyncStatus('Aanmelden…');
  window.huizeChaosAuthState = 'signing-in';
  try {
    const mobileOrInstalled =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    // Redirect is op mobiele browsers/PWA's betrouwbaarder dan een popup.
    if (mobileOrInstalled) {
      await signInWithRedirect(auth, provider);
      return;
    }

    await signInWithPopup(auth, provider);
  } catch (error) {
    if (error.code === 'auth/popup-blocked' || error.code === 'auth/cancelled-popup-request') {
      try {
        await signInWithRedirect(auth, provider);
        return;
      } catch (redirectError) {
        console.error(redirectError);
        showSignedOut();
        message.textContent = `Aanmelden is niet gelukt: ${redirectError.message}`;
      }
    } else {
      console.error(error);
      showSignedOut();
      message.textContent = `Aanmelden is niet gelukt: ${error.message}`;
    }
  } finally {
    signInButton.disabled = false;
  }
});

signOutButton.addEventListener('click', () => signOut(auth));
accountButton?.addEventListener('click', () => {
  if (!user) return;
  currentAccountName.textContent = user.displayName || user.email || 'Google-account';
  window.openHuizeChaosOverlay?.('account', accountModal);
});

function closeAccountModal() {
  window.closeHuizeChaosOverlay?.('account', accountModal);
}

closeAccountButton.addEventListener('click', closeAccountModal);
accountModal.addEventListener('click', event => {
  if (event.target === accountModal) closeAccountModal();
});
accountSignOutButton.addEventListener('click', async () => {
  accountSignOutButton.disabled = true;
  accountSignOutButton.textContent = 'Afmelden…';
  try {
    await signOut(auth);
    closeAccountModal();
  } finally {
    accountSignOutButton.disabled = false;
    accountSignOutButton.textContent = 'Afmelden';
  }
});
document.getElementById('copyAccessUid').addEventListener('click', async () => {
  await navigator.clipboard.writeText(accessUid.textContent);
  document.getElementById('copyAccessUid').textContent = 'Gekopieerd';
});

getRedirectResult(auth).catch(error => {
  console.error(error);
  showSignedOut();
  message.textContent = `Aanmelden is niet gelukt: ${error.message}`;
});
onAuthStateChanged(auth, currentUser => {
  window.huizeChaosAuthState = 'checking';
  user = currentUser;
  cloudReady = false;
  stopItems?.();
  stopItems = null;
  stopInsight?.();
  stopInsight = null;
  stopOccasions?.();
  stopOccasions = null;
  stopInventory?.();
  stopInventory = null;
  inventoryCloudReady = false;
  insightCloudReady = false;
  clearInterval(serverRefreshTimer);
  if (!currentUser) {
    role = '';
    showSignedOut();
    return;
  }
  openFor(currentUser).catch(error => {
    console.error(error);
    message.textContent = 'Toegang controleren is niet gelukt. Controleer de Firebase-instellingen.';
    setSyncStatus('Toegangsfout', 'error');
  });
});
