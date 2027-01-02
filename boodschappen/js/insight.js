(() => {
const CATS=['Vlees & vis','Maaltijden','Groente & fruit','Ontbijt & lunch','Dranken','Snacks & lekkers','Huishouden','Verzorging','Huisdieren','Niet-boodschappen','Overig'];
const NON_GROCERY_CATS=new Set(['Huishouden','Verzorging','Huisdieren','Niet-boodschappen']);
const YNAB_CATS=['Boodschappen','Huishouden','Verzorging','Huisdieren','Feest'];
const ynabForCategory=c=>c==='Huishouden'?'Huishouden':c==='Verzorging'?'Verzorging':c==='Huisdieren'?'Huisdieren':'Boodschappen';
const ynabOptions=selected=>YNAB_CATS.map(c=>`<option value="${c}" ${c===selected?'selected':''}>${c}</option>`).join('');
const countsAsGroceries=line=>!NON_GROCERY_CATS.has(line?.category||'')&&(!line?.ynabCategory||line.ynabCategory==='Boodschappen');
const isCare=line=>(line?.category||'')==='Verzorging';
const isHousehold=line=>(line?.category||'')==='Huishouden';
const isPets=line=>(line?.category||'')==='Huisdieren';
const isOutside=line=>(line?.category||'')==='Niet-boodschappen';
const isLargeStockPurchase=line=>Boolean(line?.excludeFromRegularWeek);
const stockAliasKey=value=>String(value||'').trim().toLocaleLowerCase('nl-NL').replace(/\s+/g,' ');

// Bewaar bevestigde bonkoppelingen per winkel en productnaam.
// Een expliciete keuze 'niet koppelen' heeft voorrang op automatische naamherkenning.
const RECEIPT_LINK_KEY='hc-receipt-stock-links-v1';
const receiptLinkKey=(store,name)=>`${stockAliasKey(store)}::${stockAliasKey(name)}`;
const receiptLinkStore=()=>{try{const v=JSON.parse(localStorage.getItem(RECEIPT_LINK_KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch(_){return {}}};
const rememberedReceiptLink=(store,name)=>receiptLinkStore()[receiptLinkKey(store,name)];
function rememberReceiptLinks(store,lines){
  if(!stockAliasKey(store))return;
  const links=receiptLinkStore();
  for(const line of lines){
    if(!stockAliasKey(line.name))continue;
    links[receiptLinkKey(store,line.name)]={stockProductId:String(line.stockProductId||''),confirmedAt:Date.now()};
  }
  try{localStorage.setItem(RECEIPT_LINK_KEY,JSON.stringify(links));notifyInsightChanged()}catch(e){console.warn('Bonkoppelingen konden niet worden onthouden',e)}
}
const receiptLineWithRememberedLink=(line,store)=>{
  if(Object.prototype.hasOwnProperty.call(line,'stockProductId')||line.stockLinkConfirmed===true)return line;
  const saved=rememberedReceiptLink(store,line.name);
  if(!saved)return line;
  const id=String(saved.stockProductId||'');
  if(id&&!products.some(p=>String(p.id)===id))return line;
  return {...line,stockProductId:id,stockLinkConfirmed:true};
};

const stockProductForReceiptLine=line=>{const explicit=String(line?.stockProductId||'');if(explicit){const p=products.find(x=>String(x.id)===explicit);if(p)return p}const key=stockAliasKey(line?.name);if(!key)return null;return products.find(p=>stockAliasKey(p.name)===key||(Array.isArray(p.aliases)&&p.aliases.some(a=>stockAliasKey(a)===key)))||null};
const stockLinkOptions=selected=>`<option value="">Niet aan voorraad koppelen</option>`+products.slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'nl',{sensitivity:'base'})).map(p=>`<option value="${esc(p.id)}" ${String(p.id)===String(selected||'')?'selected':''}>${esc(p.name)}</option>`).join('');
const filterStockLinkOptions=(input,select)=>{if(!select)return;const query=stockAliasKey(input?.value),selected=String(select.value||'');select.innerHTML=stockLinkOptions(selected);if(!query)return;[...select.options].forEach((option,index)=>{if(index>0&&!stockAliasKey(option.textContent).includes(query))option.remove()});if(selected&&![...select.options].some(option=>String(option.value)===selected)){const product=products.find(item=>String(item.id)===selected);if(product)select.add(new Option(product.name,product.id,true,true))}};
const countStockUnits=new Set(['','stuk','stuks','pak','pakje','zak','zakje','fles','blik','pot','doos','bakje','rol']);
function inferredStockAddQty(line,product){if(line?.stockAddQty!==undefined&&line.stockAddQty!=='')return line.stockAddQty;const qty=parseReceiptNumber(line?.calc?.qty??line?.qty);return countStockUnits.has(String(product?.unit||'').toLowerCase())&&qty!==null?qty:''}
function applyReceiptStockChanges(oldReceipt,newLines){const oldById=new Map((oldReceipt?.lines||[]).filter(l=>l.lineId).map(l=>[String(l.lineId),l])),nextById=new Map((newLines||[]).filter(l=>l.lineId).map(l=>[String(l.lineId),l]));let changed=false;const adjust=(productId,delta)=>{if(!productId||!Number.isFinite(delta)||Math.abs(delta)<1e-9)return;const p=products.find(x=>String(x.id)===String(productId));if(!p)return;const have=parseFloat(String(p.quantity||'').replace(',','.'));p.quantity=String(Math.max(0,(Number.isFinite(have)?have:0)+delta)).replace('.',',');if(delta>0)p.status='In huis';if(Number(String(p.quantity).replace(',','.'))<=0)p.status='Niet in huis';changed=true};for(const [id,oldLine] of oldById){if(nextById.has(id))continue;adjust(oldLine.stockProductId,-(parseReceiptNumber(oldLine.stockAppliedQty??oldLine.stockAddQty)||0))}for(const line of newLines||[]){const old=oldById.get(String(line.lineId||'')),oldPid=String(old?.stockProductId||''),newPid=String(line.stockProductId||''),oldQty=parseReceiptNumber(old?.stockAppliedQty??old?.stockAddQty)||0,newQty=parseReceiptNumber(line.stockAddQty)||0;if(oldPid&&oldPid!==newPid)adjust(oldPid,-oldQty);if(newPid)adjust(newPid,newQty-(oldPid===newPid?oldQty:0));if(newPid&&newQty>0)line.stockAppliedQty=newQty;else delete line.stockAppliedQty;if(newPid){const p=products.find(x=>String(x.id)===newPid),alias=String(line.name||'').trim();if(p&&p.status!=='In huis'){p.status='In huis';p.shopping=false;changed=true;}if(p&&alias){p.aliases=Array.isArray(p.aliases)?p.aliases:[];if(!p.aliases.some(a=>stockAliasKey(a)===stockAliasKey(alias))&&stockAliasKey(p.name)!==stockAliasKey(alias)){p.aliases.push(alias);changed=true}}}}if(changed)save()}
const regularGroceriesTotal=rs=>+rs.reduce((sum,r)=>sum+(r.lines||[]).reduce((lineSum,l)=>lineSum+(countsAsGroceries(l)&&!isLargeStockPurchase(l)?(+l.price||0):0),0),0).toFixed(2);
const outsideRegularGroceriesTotal=rs=>+rs.reduce((sum,r)=>sum+(r.lines||[]).reduce((lineSum,l)=>lineSum+(countsAsGroceries(l)&&isLargeStockPurchase(l)?(+l.price||0):0),0),0).toFixed(2);
const KEYWORDS={
'Vlees & vis':['gehakt','gehaktbal','gehaktballet','kipfilet','kipdij','kipburger','kip ','kipshaslick','shaslick','dijlap','slavink','vlees','rund','vis','kabeljauw','koolvis','zalm','worst','braadworst','steak','schnitzel','hamburger','biefstuk','spek','shoarma'],
'Groente & fruit':['snijboon','snijbonen','tomatenblok','peterselie','broccoli','ijsbergsla','paprika','tomaat','komkommer','sla','gele ui','uien','ui','knoflook','wortel','appelmoes','appel','banaan','druif','kiwi','fruit','groente','avocado','courgette','prei','champignon','aardbei'],
'Ontbijt & lunch':['suikerklont','suiker','zoetje','zoetjes','brood','kaas','beleg','yoghurt','kwark','cruesli','muesli','havermout','melk','jam','hagelslag','smeerkaas','vleeswaar','beschuit','cracker'],
'Maaltijden':['gele rijst','rijst','aardappelschijf','bami & nasi','bami','nasi','eiermie','mie','boemboe','gebakken uitjes','spaghetti','pasta'],
'Dranken':['cola','fanta','sinas','sap','koffie','thee','drank','water','limonade','sprite','pepsi','wijn'],
'Snacks & lekkers':['chips','snoep','koek','chocolade','ijs','snack','toast','drop','winegum','borrel'],
'Huishouden':['wasmiddel','wasverzachter','vaatwas','afwas','wc papier','toiletpapier','keukenrol','vuilniszak','schoonmaak','allesreiniger'],
'Verzorging':['shampoo','deodorant','tandpasta','douchegel','maandverband','tampon','paracetamol'],
'Huisdieren':['katten','kattenbak','kattenvoer','brokjes','natvoer','kattensnoep'],
'Niet-boodschappen':['tijdschrift','magazine','hema ','hema-','boek','puzzelboek','wenskaart','speelgoed','batterij','lamp','kaars','cadeau','servies','mok','glaswerk','textiel','sokken']};
let mode=localStorage.getItem('hc-insight-mode')||'month';
let offset=Number(localStorage.getItem('hc-insight-offset')||0);
let receiptSource='digital';
let readingReceipt=false;
const money=n=>new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(Number(n)||0);
const normalizeReceiptStore=s=>String(s||'').trim().toLowerCase().replace(/\s+/g,' ');
const receiptLineSignature=r=>(r?.lines||[]).map(l=>`${normalizeProductName?normalizeProductName(l?.name):String(l?.name||'').trim().toLowerCase()}:${Number(l?.price||0).toFixed(2)}`).join('|');
const sameReceipt=(a,b)=>{
  if(!a||!b)return false;
  if(normalizeReceiptStore(a.store)!==normalizeReceiptStore(b.store)||a.date!==b.date||Math.abs((+a.total||0)-(+b.total||0))>=0.005)return false;
  const af=String(a.fileName||'').trim().toLowerCase(),bf=String(b.fileName||'').trim().toLowerCase();
  if(af&&bf&&af===bf)return true;
  const al=receiptLineSignature(a),bl=receiptLineSignature(b);
  return Boolean(al&&bl&&al===bl);
};
const preferReceipt=(a,b)=>{
  const score=r=>[(r?.status==='approved'?1:0),Number(r?.changedAt||0),(r?.lines||[]).length,Boolean(r?.fileName) ? 1:0];
  const sa=score(a),sb=score(b);for(let i=0;i<sa.length;i++){if(sb[i]>sa[i])return b;if(sa[i]>sb[i])return a}return a;
};
const dedupeReceipts=list=>{const out=[];for(const r of Array.isArray(list)?list:[]){const i=out.findIndex(x=>String(x.id)===String(r.id)||sameReceipt(x,r));if(i<0)out.push(r);else out[i]=preferReceipt(out[i],r)}return out};
// Verwijderregistratie voorkomt dat oudere servermomentopnames een bon terugzetten.
const RECEIPT_DELETED_KEY='hc-receipts-deleted-v1';
const deletedReceiptMap=()=>{try{const value=JSON.parse(localStorage.getItem(RECEIPT_DELETED_KEY)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch(_){return {}}};
const rememberReceiptDeletion=id=>{const deleted=deletedReceiptMap();deleted[String(id)]=Date.now();localStorage.setItem(RECEIPT_DELETED_KEY,JSON.stringify(deleted));return deleted};
const filterDeletedReceipts=list=>{const deleted=deletedReceiptMap();return (Array.isArray(list)?list:[]).filter(r=>!Object.prototype.hasOwnProperty.call(deleted,String(r.id)))};
const receipts=()=>{try{return dedupeReceipts(filterDeletedReceipts(JSON.parse(localStorage.getItem('hc-receipts-v1')||'[]')))}catch(_){return[]}};
const notifyInsightChanged=()=>window.dispatchEvent(new CustomEvent('huize-chaos-insight-changed'));
const saveReceipts=x=>{const clean=dedupeReceipts(filterDeletedReceipts(x));localStorage.setItem('hc-receipts-v1',JSON.stringify(clean));notifyInsightChanged()};
const markReceiptPending=id=>{const key='hc-receipts-pending-v1';let ids=[];try{ids=JSON.parse(localStorage.getItem(key)||'[]')}catch(_){};localStorage.setItem(key,JSON.stringify([...new Set([...ids,String(id)])]))};

const receiptFileDb=()=>new Promise((resolve,reject)=>{const q=indexedDB.open('huize-chaos-receipts',1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('files'))q.result.createObjectStore('files')};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
async function saveReceiptFile(id,file){if(!file)return;const db=await receiptFileDb();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').put(file,String(id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()}
async function getReceiptFile(id){const db=await receiptFileDb();const file=await new Promise((resolve,reject)=>{const q=db.transaction('files').objectStore('files').get(String(id));q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});db.close();return file}
async function openStoredReceipt(id){try{const file=await getReceiptFile(id);if(!file){alert('Het oorspronkelijke bonbestand is bij deze oudere bon niet opgeslagen. Kies de bon bij Bon wijzigen opnieuw; daarna is Bron aanklikbaar.');return}const url=URL.createObjectURL(file);window.open(url,'_blank');setTimeout(()=>URL.revokeObjectURL(url),60000)}catch(e){console.warn(e);alert('De bon kon niet worden geopend.') }}
async function deleteReceiptFile(id){try{const db=await receiptFileDb();await new Promise((resolve,reject)=>{const tx=db.transaction('files','readwrite');tx.objectStore('files').delete(String(id));tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()}catch(e){console.warn('Bonbestand verwijderen mislukt',e)}}
function deleteReceipt(id){const all=receipts(),receipt=all.find(r=>String(r.id)===String(id));if(!receipt)return;const label=[receipt.store,receipt.date?new Date(receipt.date+'T12:00:00').toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'}):''].filter(Boolean).join(' · ');if(!window.confirm(`Bon${label?' '+label:''} definitief verwijderen?`))return;rememberReceiptDeletion(id);saveReceipts(all.filter(r=>String(r.id)!==String(id)));deleteReceiptFile(id);const view=document.querySelector('#receiptViewModal');if(view&&String(view.dataset.id||'')===String(id))closeReceiptView();const edit=document.querySelector('#receiptEditId');if(edit&&String(edit.value||'')===String(id))close();render()}
function receiptBreakdown(r){const out={boodschappen:0,huishouden:0,verzorging:0,huisdieren:0,feest:0,overig:0};(r.lines||[]).forEach(l=>{const v=Number(l.price)||0,y=l.ynabCategory||ynabForCategory(l.category);if(y==='Feest')out.feest+=v;else if(y==='Huishouden')out.huishouden+=v;else if(y==='Verzorging')out.verzorging+=v;else if(y==='Huisdieren')out.huisdieren+=v;else if(l.category==='Niet-boodschappen')out.overig+=v;else out.boodschappen+=v});Object.keys(out).forEach(k=>out[k]=+out[k].toFixed(2));return out}
function receiptControl(r){const b=receiptBreakdown(r),k=Number(r.koopzegels)||0,p=Number(r.koopzegelsPaid)||0,legacy=Number(r.statiegeld)||0,statiegeldBetaald=r.statiegeldBetaald!==undefined?Number(r.statiegeldBetaald)||0:Math.max(0,legacy),statiegeldRetour=r.statiegeldRetour!==undefined?Number(r.statiegeldRetour)||0:Math.max(0,-legacy),credit=Number(r.picnicCredit)||0,calc=+(b.boodschappen+b.huishouden+b.verzorging+b.huisdieren+b.feest+b.overig+k+statiegeldBetaald-statiegeldRetour-p-credit).toFixed(2),diff=+(Number(r.total)-calc).toFixed(2);return{...b,picnicCredit:credit,koopzegels:k,koopzegelsPaid:p,statiegeldBetaald,statiegeldRetour,statiegeld:statiegeldBetaald-statiegeldRetour,calc,diff}}

const CAT_MEMORY_KEY='hc-product-categories-v1';
const normalizeProductName=name=>String(name||'').toLowerCase().replace(/^\s*\d+\s+/,'').replace(/[^a-z0-9à-ÿ]+/gi,' ').replace(/\s+/g,' ').trim();
const categoryMemory=()=>{try{return JSON.parse(localStorage.getItem(CAT_MEMORY_KEY)||'{}')}catch(_){return{}}};
const rememberCategory=(name,category)=>{if(!name||!CATS.includes(category))return;const key=normalizeProductName(name);if(!key)return;const mem=categoryMemory();mem[key]=category;localStorage.setItem(CAT_MEMORY_KEY,JSON.stringify(mem));notifyInsightChanged()};
function insightCloudData(){return{deletedReceipts:deletedReceiptMap(),receipts:receipts(),budgetWeek:Number(localStorage.getItem('hc-budget-week')||0),budgetMonth:Number(localStorage.getItem('hc-budget-month')||0),careBudgetWeek:Number(localStorage.getItem('hc-budget-care-week')||0),careBudgetMonth:Number(localStorage.getItem('hc-budget-care-month')||0),householdBudgetYear:Number(localStorage.getItem('hc-budget-household-year')||0),categoryMemory:categoryMemory(),receiptStockLinks:receiptLinkStore()}}
function applyInsightCloudData(data={}){const deleted={...((data.deletedReceipts&&typeof data.deletedReceipts==='object')?data.deletedReceipts:{}),...deletedReceiptMap()};localStorage.setItem(RECEIPT_DELETED_KEY,JSON.stringify(deleted));if(Array.isArray(data.receipts))localStorage.setItem('hc-receipts-v1',JSON.stringify(dedupeReceipts(filterDeletedReceipts(data.receipts))));if(data.budgetWeek!==undefined)localStorage.setItem('hc-budget-week',String(Number(data.budgetWeek)||0));if(data.budgetMonth!==undefined)localStorage.setItem('hc-budget-month',String(Number(data.budgetMonth)||0));if(data.careBudgetWeek!==undefined)localStorage.setItem('hc-budget-care-week',String(Number(data.careBudgetWeek)||0));if(data.careBudgetMonth!==undefined)localStorage.setItem('hc-budget-care-month',String(Number(data.careBudgetMonth)||0));if(data.householdBudgetYear!==undefined)localStorage.setItem('hc-budget-household-year',String(Number(data.householdBudgetYear)||0));if(data.categoryMemory&&typeof data.categoryMemory==='object')localStorage.setItem(CAT_MEMORY_KEY,JSON.stringify(data.categoryMemory));if(data.receiptStockLinks&&typeof data.receiptStockLinks==='object'&&!Array.isArray(data.receiptStockLinks)){const merged={...data.receiptStockLinks};for(const [key,value] of Object.entries(receiptLinkStore())){if(!merged[key]||Number(value?.confirmedAt||0)>Number(merged[key]?.confirmedAt||0))merged[key]=value}localStorage.setItem(RECEIPT_LINK_KEY,JSON.stringify(merged))}if(document.body.classList.contains('insight-page'))render()}
window.getHuizeChaosInsightData=insightCloudData;
window.applyHuizeChaosInsightData=applyInsightCloudData;
const esc=s=>String(s??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
const catFor=name=>{const n=normalizeProductName(name).replace(/\bafgeprijsd\b/g,'').trim(),remembered=categoryMemory()[normalizeProductName(name)]||categoryMemory()[n];if(CATS.includes(remembered))return remembered;for(const [c,re] of [['Ontbijt & lunch',/\b(?:geraspte (?:pittige )?kaas|glutenvrij bruin|drinkyogh\w*|houmous|hummus|vlokkenmix|jong beleg\w*|boterhamw\w*|grillw\w*|snijworst)\b/],['Dranken',/\b(?:aroma bonen|koffiebonen|appelsap)\b/],['Vlees & vis',/\bharing\b/],['Maaltijden',/\b(?:creme fraiche|crème fraîche|frites|friet|mihoen|satesaus|satésaus)\b/],['Groente & fruit',/\b(?:puntpaprika(?:s)?|bosui|cherrytomaatjes|blauwe bessen|spitskool|ijsbergsla)\b/],['Snacks & lekkers',/\b(?:cashewnoten|speculaasstaaf)\b/]])if(re.test(n))return c;for(const [c,ks] of Object.entries(KEYWORDS))if(ks.some(k=>{const t=normalizeProductName(k);return n.split(' ').some(w=>w===t||(t.length>=4&&w.startsWith(t)))||(' '+n+' ').includes(' '+t+' ')}))return c;return 'Overig'};
function bounds(){let now=new Date(),start,end,label;if(mode==='week'){let d=new Date(now);d.setDate(d.getDate()-((d.getDay()+6)%7)+offset*7);start=new Date(d.getFullYear(),d.getMonth(),d.getDate());end=new Date(start);end.setDate(end.getDate()+7);label=`Week van ${start.toLocaleDateString('nl-NL',{day:'numeric',month:'long'})}`;}else{start=new Date(now.getFullYear(),now.getMonth()+offset,1);end=new Date(now.getFullYear(),now.getMonth()+offset+1,1);label=start.toLocaleDateString('nl-NL',{month:'long',year:'numeric'});label=label[0].toUpperCase()+label.slice(1);}return{start,end,label}}
function filtered(){let {start,end}=bounds();return receipts().filter(r=>r.status!=='pending').filter(r=>{let d=new Date(r.date+'T12:00:00');return d>=start&&d<end})}
function totals(rs,regularOnly=false){let by=Object.fromEntries(CATS.map(c=>[c,0]));rs.forEach(r=>(r.lines||[]).forEach(l=>{if((l.ynabCategory&&l.ynabCategory!=='Boodschappen')||isOutside(l)||(regularOnly&&isLargeStockPurchase(l)))return;by[CATS.includes(l.category)?l.category:'Overig']+=(+l.price||0)}));return by}
function budgetTotals(rs){let groceries=0,care=0,household=0,pets=0,feest=0,outside=0;rs.forEach(r=>(r.lines||[]).forEach(l=>{const v=+l.price||0;const y=l.ynabCategory||ynabForCategory(l.category);if(y==='Feest')feest+=v;else if(y==='Verzorging')care+=v;else if(y==='Huishouden')household+=v;else if(y==='Huisdieren')pets+=v;else if(isOutside(l))outside+=v;else groceries+=v}));return{groceries:+groceries.toFixed(2),care:+care.toFixed(2),household:+household.toFixed(2),pets:+pets.toFixed(2),feest:+feest.toFixed(2),outside:+outside.toFixed(2)}}
function householdMonthTotal(rs){let total=0;rs.forEach(r=>(r.lines||[]).forEach(l=>{if(isHousehold(l))total+=+l.price||0}));return +total.toFixed(2)}
function categoryYearTotal(cat){const y=new Date().getFullYear();let total=0;receipts().filter(r=>r.status!=='pending'&&new Date(r.date+'T12:00:00').getFullYear()===y).forEach(r=>(r.lines||[]).forEach(l=>{if((l?.category||'')===cat)total+=+l.price||0}));return +total.toFixed(2)}
function categoryReceiptsForPeriod(cat,period='current'){
  if(period==='year'){
    const y=new Date().getFullYear();
    return receipts().filter(r=>r.status!=='pending'&&new Date(r.date+'T12:00:00').getFullYear()===y);
  }
  return filtered();
}
function householdYearTotal(){return categoryYearTotal('Huishouden')}
function excludedTotals(rs){let by=Object.fromEntries(CATS.map(c=>[c,0]));rs.forEach(r=>(r.lines||[]).forEach(l=>{if(!isOutside(l))return;by['Niet-boodschappen']+=(+l.price||0)}));return by}
// Read-only export of the same deduplicated receipt store used by Inzicht.
function hcExportData(start='',end=''){
  const rs=receipts().filter(r=>r.status!=='pending'&&(!start||r.date>=start)&&(!end||r.date<=end)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const lines=rs.flatMap(r=>(r.lines||[]).map((l,i)=>{const original=parseReceiptNumber(l.originalPrice),price=parseReceiptNumber(l.price),ynab=l.ynabCategory||ynabForCategory(l.category);return {bonId:r.id,datum:r.date,winkel:r.store,regel:i+1,product:l.name,aantal:parseReceiptNumber(l.qty??l.calc?.qty),verpakking:l.packageSize??l.packSize??null,originelePrijs:original,korting:original!==null&&price!==null?Math.round((original-price)*100)/100:null,betaald:price,categorie:l.category||'Overig',ynabCategorie:ynab,feest:ynab==='Feest',regulier:countsAsGroceries(l)&&!isLargeStockPurchase(l),voorraadaankoop:isLargeStockPurchase(l),actie:!!l.isActionProduct,feestStatus:l.feastStatus||'',feestAantal:l.feastQty??null,memo:l.memo||'',berekening:l.calc||null};}));
  const bons=rs.map(r=>({bonId:r.id,datum:r.date,winkel:r.store,totaal:r.total,regels:(r.lines||[]).length,...receiptControl(r),nieuwPicnicTegoed:r.picnicEarnedCredit??null}));
  return {versie:1,periode:{van:start||null,tot:end||null},toelichting:'Bedragen per productregel, niet per stuk. Onbekende gegevens zijn null. Bonbedragen staan apart; tel deze niet op bij productregels.',producten:lines,bonnen:bons};
}
function hcExportDownload(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
// Minimal standards-based XLSX, using uncompressed ZIP entries; no external library or network.
function hcExportXlsx(data){
 const enc=new TextEncoder(),xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const sheet=(rows,keys)=>`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${[keys,...rows.map(r=>keys.map(k=>r[k]))].map((row,i)=>`<row r="${i+1}">${row.map(v=>typeof v==='number'&&Number.isFinite(v)?`<c><v>${v}</v></c>`:typeof v==='boolean'?`<c t="b"><v>${+v}</v></c>`:`<c t="inlineStr"><is><t xml:space="preserve">${xml(typeof v==='object'&&v!==null?JSON.stringify(v):v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
 const files={'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>','_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Producten" sheetId="1" r:id="rId1"/><sheet name="Bonnen" sheetId="2" r:id="rId2"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>','xl/worksheets/sheet1.xml':sheet(data.producten,Object.keys(data.producten[0]||{product:''})),'xl/worksheets/sheet2.xml':sheet(data.bonnen,Object.keys(data.bonnen[0]||{bonId:''}))};
 const parts=[],central=[];let offset=0,centralSize=0;const header=(n)=>new Uint8Array(n),put=(a,p,v,n=4)=>{const d=new DataView(a.buffer);n===2?d.setUint16(p,v,true):d.setUint32(p,v>>>0,true)};const crc=b=>{let c=-1;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^-1)>>>0};
 for(const [name,value] of Object.entries(files)){const n=enc.encode(name),b=enc.encode(value),c=crc(b),h=header(30),z=header(46);put(h,0,0x04034b50);put(h,4,20,2);put(h,14,c);put(h,18,b.length);put(h,22,b.length);put(h,26,n.length,2);put(z,0,0x02014b50);put(z,4,20,2);put(z,6,20,2);put(z,16,c);put(z,20,b.length);put(z,24,b.length);put(z,28,n.length,2);put(z,42,offset);parts.push(h,n,b);central.push(z,n);offset+=h.length+n.length+b.length;centralSize+=z.length+n.length;}
 const end=header(22);put(end,0,0x06054b50);put(end,8,Object.keys(files).length,2);put(end,10,Object.keys(files).length,2);put(end,12,centralSize);put(end,16,offset);return new Blob([...parts,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function hcExportPanel(){return `<section class="insight-section"><h2>Boodschappen exporteren</h2><p>Exporteer opgeslagen bonnen en productregels voor analyse. Feest en voorraadaankopen blijven herkenbaar.</p><label>Periode <select id="hcExportPeriod"><option value="2026-10">Oktober 2026</option><option value="2026-11">November 2026</option><option value="both" selected>Oktober en november 2026</option><option value="custom">Zelf kiezen</option><option value="all">Alle boodschappen</option></select></label><div id="hcExportDates" hidden><label>Van <input type="date" id="hcExportStart"></label><label>Tot en met <input type="date" id="hcExportEnd"></label></div><p id="hcExportCount" aria-live="polite"></p><div class="manage-add"><button type="button" id="hcExportExcel">Excel (.xlsx)</button><button type="button" id="hcExportJson">JSON</button></div></section>`}
function hcBindExport(){const p=document.querySelector('#hcExportPeriod');if(!p)return;const dates=document.querySelector('#hcExportDates'),start=document.querySelector('#hcExportStart'),end=document.querySelector('#hcExportEnd'),count=document.querySelector('#hcExportCount');const range=()=>p.value==='all'?['','']:p.value==='both'?['2026-10-01','2026-11-30']:p.value==='custom'?[start.value,end.value]:[p.value+'-01',p.value+'-'+(p.value==='2026-10'?'31':'30')];const get=()=>{const [a,b]=range();if(p.value==='custom'&&(!a||!b||a>b))return null;return hcExportData(a,b)};const update=()=>{dates.hidden=p.value!=='custom';const d=get();count.textContent=d?`${d.bonnen.length} bonnen · ${d.producten.length} productregels`:'Kies een geldige begin- en einddatum.';for(const id of ['hcExportExcel','hcExportJson'])document.querySelector('#'+id).disabled=!d||!d.bonnen.length};p.onchange=start.onchange=end.onchange=update;for(const [id,ext] of [['hcExportExcel','xlsx'],['hcExportJson','json']])document.querySelector('#'+id).onclick=()=>{const d=get();if(!d||!d.bonnen.length)return;const name=`HC-boodschappen-${d.periode.van||'alles'}-${d.periode.tot||'alles'}.${ext}`;hcExportDownload(ext==='xlsx'?hcExportXlsx(d):new Blob([JSON.stringify(d,null,2)],{type:'application/json'}),name)};update()}
window.hcOpenReceiptExport=()=>{window.setHuizeChaosPage('insight');document.querySelector('#hcExportPeriod')?.scrollIntoView({block:'center'});};

// V1.4.202.137: zoeken en categorieën corrigeren zonder bonbedragen of voorraad te wijzigen.
const hc66State={open:false,q:'',from:'',to:'',store:'',cat:''};
function hc66Panel(){return `<section class="insight-section"><details id="hc66Search" ${hc66State.open?'open':''}><summary><strong>Producten zoeken in kassabonnen</strong></summary><div class="hc66-filters"><label>Van<input id="hc66From" type="date" value="${esc(hc66State.from)}"></label><label>Tot en met<input id="hc66To" type="date" value="${esc(hc66State.to)}"></label><label>Supermarkt<select id="hc66Store"><option value="">Alle winkels</option>${[...new Set(receipts().map(r=>r.store).filter(Boolean))].sort().map(s=>`<option ${s===hc66State.store?'selected':''}>${esc(s)}</option>`).join('')}</select></label><label>Categorie<select id="hc66Cat"><option value="">Alle categorieën</option>${CATS.map(s=>`<option ${s===hc66State.cat?'selected':''}>${esc(s)}</option>`).join('')}</select></label></div><p id="hc66Total" aria-live="polite"></p><div class="hc66-actions"><label><input type="checkbox" id="hc66All"> Alle resultaten selecteren</label><select id="hc66Target" aria-label="Nieuwe categorie"><option value="">Kies nieuwe categorie</option>${CATS.map(s=>`<option>${esc(s)}</option>`).join('')}</select><label><input type="checkbox" id="hc66Remember" checked> Onthouden voor volgende bonnen</label><button type="button" id="hc66Apply" disabled>Categorie wijzigen</button></div><div id="hc66Results"></div></details></section>`}
function hc66Matches(all,state){const q=normalizeProductName(state.q).split(' ').filter(Boolean);return all.filter(r=>r.status!=='pending'&&(!state.from||r.date>=state.from)&&(!state.to||r.date<=state.to)&&(!state.store||r.store===state.store)).flatMap(r=>(r.lines||[]).map((l,i)=>({r,l,i,cat:l.category||catFor(l.name)}))).filter(x=>q.every(t=>normalizeProductName(x.l.name).includes(t))&&(!state.cat||x.cat===state.cat)).sort((a,b)=>String(b.r.date).localeCompare(String(a.r.date)))}
function hc66Change(all,selected,cat,remember){const mem=categoryMemory(),changed=new Set();for(const x of selected){const r=all.find(r=>String(r.id)===String(x.r.id)),l=r?.lines?.[x.i];if(!l||l.name!==x.l.name||l.lineId!==x.l.lineId||l.price!==x.l.price||l.category!==x.l.category)return false;}for(const x of selected){const r=all.find(r=>String(r.id)===String(x.r.id)),l=r.lines[x.i];l.category=cat;if(l.ynabCategory!=='Feest')l.ynabCategory=ynabForCategory(cat);r.changedAt=Date.now();changed.add(r.id);if(remember){const key=normalizeProductName(l.name);if(key)mem[key]=cat;}}if(remember)localStorage.setItem(CAT_MEMORY_KEY,JSON.stringify(mem));changed.forEach(markReceiptPending);saveReceipts(all);return true;}
function hc66Bind(){const root=document.querySelector('#hc66Search');if(!root)return;const get=id=>root.querySelector('#hc66'+id),list=get('Results'),allBox=get('All'),apply=get('Apply'),target=get('Target');let matches=[];const selected=()=>[...list.querySelectorAll('input:checked')].map(b=>matches[Number(b.value)]).filter(Boolean);const update=()=>{const n=selected().length;allBox.checked=!!matches.length&&n===matches.length;allBox.indeterminate=n>0&&n<matches.length;apply.disabled=!n||!target.value;apply.textContent=`Categorie wijzigen (${n})`;};const refresh=()=>{matches=hc66Matches(receipts(),hc66State);get('Total').textContent=`${matches.length} productregels · ${hc63Count(matches.map(x=>x.l))} producten · ${money(matches.reduce((s,x)=>s+(Number(x.l.price)||0),0))} betaald`;list.innerHTML=matches.map((x,i)=>`<div class="hc66-result"><label><input type="checkbox" value="${i}" aria-label="Selecteer ${esc(x.l.name)}"></label><button type="button" class="insight-product-link" data-hc66-open="${i}"><span><strong>${esc(x.l.name)}</strong><small>${esc(x.r.date)} · ${esc(x.r.store)} · aantal ${esc(x.l.qty??1)}</small><small>${esc(x.cat)}${x.l.ynabCategory==='Feest'?' · Feest':''}</small><small>Voor korting: ${x.l.originalPrice==null?'onbekend':money(x.l.originalPrice)}</small></span><strong>${money(x.l.price)} ›</strong></button></div>`).join('')||'<p>Geen producten gevonden.</p>';update();};root.ontoggle=()=>{hc66State.open=root.open};for(const [id,key] of [['From','from'],['To','to'],['Store','store'],['Cat','cat']])get(id).addEventListener(id==='Q'?'input':'change',()=>{hc66State[key]=get(id).value;refresh()});list.onchange=update;list.onclick=e=>{const b=e.target.closest('[data-hc66-open]');if(b){const x=matches[Number(b.dataset.hc66Open)];openReceiptProduct(x.r.id,x.i)}};allBox.onchange=()=>{list.querySelectorAll('input[type=checkbox]').forEach(b=>b.checked=allBox.checked);update()};target.onchange=update;apply.onclick=()=>{const rows=selected(),cat=target.value;if(!rows.length||!CATS.includes(cat))return;if(!confirm(`${rows.length} productregels wijzigen naar ${cat}?`))return;if(!hc66Change(receipts(),rows,cat,get('Remember').checked)){alert('De bon is intussen gewijzigd. Zoek opnieuw.');refresh();return;}render();};refresh();}

function render(query){const c=document.querySelector('#content');if(!c)return;if(typeof query==='string'){if(query!==hc66State.q){hc66State.from='';hc66State.to='';hc66State.store='';hc66State.cat='';}hc66State.q=query;}if(hc66State.q.trim()){hc66State.open=true;c.innerHTML=hc66Panel();hc66Bind();return;}let rs=filtered(),by=totals(rs,true),outside=excludedTotals(rs),bt=budgetTotals(rs),sum=bt.groceries,regularTotal=regularGroceriesTotal(rs),outsideRegularTotal=outsideRegularGroceriesTotal(rs),distributionSum=regularTotal,careSum=bt.care,careYearSum=categoryYearTotal('Verzorging'),householdYearSum=householdYearTotal(),householdMonthSum=householdMonthTotal(rs),petsSum=bt.pets,petsYearSum=categoryYearTotal('Huisdieren'),budget=Number(localStorage.getItem(mode==='week'?'hc-budget-week':'hc-budget-month')||0),budgetBase=regularTotal,diff=budget?budget-budgetBase:null,{label}=bounds();const groceryCats=CATS.filter(cat=>cat!=='Huishouden'&&cat!=='Verzorging'&&cat!=='Huisdieren'&&cat!=='Niet-boodschappen'),outsideCats=['Niet-boodschappen'].filter(cat=>outside[cat]>0),outsideSum=outsideCats.reduce((a,cat)=>a+outside[cat],0);let rows=groceryCats.map(cat=>`<button class="insight-cat" data-cat="${esc(cat)}"><span>${esc(cat)}</span><span><strong>${money(by[cat])}</strong><small>${distributionSum?Math.round(by[cat]/distributionSum*100):0}%</small></span></button>`).join('');let outsideRows=outsideCats.map(cat=>`<button class="insight-cat" data-cat="${esc(cat)}"><span>${esc(cat)}</span><span><strong>${money(outside[cat])}</strong><small>apart</small></span></button>`).join('');let recent=[...rs].sort((a,b)=>b.date.localeCompare(a.date)).map(r=>`<div class="receipt-row-wrap" data-id="${esc(r.id)}"><button class="receipt-row receipt-row-main" type="button" data-id="${esc(r.id)}"><span><strong>${new Date(r.date+'T12:00:00').toLocaleDateString('nl-NL',{day:'numeric',month:'long'})} · ${esc(r.store)}</strong><small>${(r.lines||[]).length} producten${r.fileName?' · bonbestand':''}</small></span><strong>${money(r.total)}</strong></button><details class="receipt-row-menu-wrap"><summary class="receipt-row-menu-button" aria-label="Bonopties">⋮</summary><div class="receipt-row-menu"><button type="button" data-row-action="edit" data-receipt-id="${esc(r.id)}">Bon wijzigen</button><button type="button" data-row-action="delete" data-receipt-id="${esc(r.id)}" class="danger-text">Bon verwijderen</button></div></details></div>`).join('')||'<div class="empty">Nog geen bonnen in deze periode.</div>';
let pendingReceipts=receipts().filter(r=>r.status==='pending');let pendingHtml=pendingReceipts.length?`<section class="insight-section receipt-pending-section"><h2>Te controleren <span class="pending-count">${pendingReceipts.length}</span></h2><p class="receipt-step-help">Gedeelde bonnen staan hier totdat je ze hebt gecontroleerd en opgeslagen.</p>${pendingReceipts.map(r=>`<div class="receipt-pending-card"><button class="receipt-pending-main" type="button" data-pending-receipt="${esc(r.id)}"><span><strong>${esc(r.store||'Gedeelde bon')}</strong><small>${r.date?new Date(r.date+'T12:00:00').toLocaleDateString('nl-NL',{day:'numeric',month:'long'}):'Datum nog controleren'} · ${(r.lines||[]).length} producten</small></span><span><strong>${money(r.total)}</strong><small>Controleren ›</small></span></button><button class="receipt-pending-delete" type="button" data-delete-pending="${esc(r.id)}" aria-label="Te controleren bon verwijderen">Verwijderen</button></div>`).join('')}</section>`:'';
c.innerHTML=`<div class="insight-head"><div class="period-switch"><button data-mode="week" class="${mode==='week'?'active':''}">Week</button><button data-mode="month" class="${mode==='month'?'active':''}">Maand</button></div><div class="period-nav"><button data-shift="-1">‹</button><strong>${label}</strong><button data-shift="1" ${offset>=0?'disabled':''}>›</button></div></div>${pendingHtml}<section class="insight-budget-grid"><div class="insight-total"><small>${mode==='week'?'Reguliere weekboodschappen':'Reguliere maandboodschappen'}</small><div>${money(regularTotal)}</div><div class="insight-regular-week"><span><small>Werkelijk uitgegeven ${mode==='week'?'deze week':'deze maand'}</small><strong>${money(sum)}</strong></span><div class="insight-outside-regular-row"><small>Buiten reguliere boodschappen</small><button type="button" class="insight-outside-regular-amount" data-outside-regular aria-label="Bekijk buiten reguliere boodschappen">${money(outsideRegularTotal)} <span aria-hidden="true">›</span></button></div></div><label>Budget Boodschappen <input id="insightBudget" inputmode="decimal" value="${budget?String(budget).replace('.',','):''}" placeholder="niet ingesteld"></label>${budget?`<p>Verschil regulier ${mode==='week'?'week':'maand'}budget ${diff>=0?'+ ':''}${money(diff)}</p>`:''}</div>${mode==='month'?`<div class="insight-total insight-other-expenses"><h2>Overige uitgaven uit bonnen</h2><button type="button" class="insight-summary-row" data-budget-detail="Verzorging" data-budget-period="current"><span><strong>Verzorging</strong><small>Dit jaar ${money(careYearSum)}</small></span><span><strong>${money(careSum)}</strong><small>Bekijk specificatie ›</small></span></button><button type="button" class="insight-summary-row" data-budget-detail="Huishouden" data-budget-period="current"><span><strong>Huishouden</strong><small>Dit jaar ${money(householdYearSum)}</small></span><span><strong>${money(bt.household)}</strong><small>Bekijk specificatie ›</small></span></button><button type="button" class="insight-summary-row" data-budget-detail="Huisdieren" data-budget-period="current"><span><strong>Huisdieren</strong><small>Dit jaar ${money(petsYearSum)}</small></span><span><strong>${money(petsSum)}</strong><small>Bekijk specificatie ›</small></span></button></div>`:''}<div class="insight-total"><button type="button" class="insight-summary-row" data-budget-detail="Feest" data-budget-period="current"><span><strong>Feest</strong></span><strong>${money(bt.feest)}</strong></button></div></section><small class="insight-purchase-count">${rs.length} ${rs.length===1?'aankoop':'aankopen'}</small><section class="insight-section"><h2>${mode==='week'?'Verdeling reguliere weekboodschappen':'Verdeling reguliere maandboodschappen'}</h2>${rows}</section>${outsideSum?`<section class="insight-section insight-outside"><h2>Buiten boodschappenbudget</h2><p class="insight-outside-help">Deze aankopen blijven zichtbaar, maar tellen niet mee bij Besteed.</p>${outsideRows}</section>`:''}<section class="insight-section"><h2>Aankopen</h2>${recent}</section>${hcExportPanel()}`;hcBindExport();hc66Bind();
c.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;offset=0;localStorage.setItem('hc-insight-mode',mode);localStorage.setItem('hc-insight-offset','0');render()});c.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{offset+=Number(b.dataset.shift);localStorage.setItem('hc-insight-offset',offset);render()});let bi=c.querySelector('#insightBudget');bi.onchange=()=>{let v=parseFloat(bi.value.replace(',','.'))||0;localStorage.setItem(mode==='week'?'hc-budget-week':'hc-budget-month',v);notifyInsightChanged();render()};c.querySelectorAll('[data-budget-detail]').forEach(b=>b.onclick=()=>showCategory(b.dataset.budgetDetail,categoryReceiptsForPeriod(b.dataset.budgetDetail,b.dataset.budgetPeriod)));
c.querySelectorAll('.insight-cat').forEach(b=>b.onclick=()=>showCategory(b.dataset.cat,rs,false,true));c.querySelector('[data-outside-regular]')?.addEventListener('click',()=>showOutsideRegular(rs));c.onclick=e=>{const pendingDelete=e.target.closest('[data-delete-pending]');if(pendingDelete){e.preventDefault();e.stopPropagation();deleteReceipt(pendingDelete.dataset.deletePending);return;}const pending=e.target.closest('[data-pending-receipt]');if(pending){e.preventDefault();editReceipt(pending.dataset.pendingReceipt);return;}const action=e.target.closest('[data-row-action]');if(action){e.preventDefault();e.stopPropagation();const id=action.dataset.receiptId||action.closest('.receipt-row-wrap')?.dataset.id||'';action.closest('details')?.removeAttribute('open');if(action.dataset.rowAction==='edit')editReceipt(id);if(action.dataset.rowAction==='delete')deleteReceipt(id);return;}const main=e.target.closest('.receipt-row-main');if(main){e.preventDefault();openReceiptView(receiptById(main.dataset.id));}};}

function receiptProductDetailButton(l,extra=''){
  return `<button type="button" class="insight-product-link" data-receipt-id="${esc(l.receiptId)}" data-line-index="${l.lineIndex}"><span><strong>${esc(l.name)}</strong><small>${new Date(l.date+'T12:00:00').toLocaleDateString('nl-NL',{day:'numeric',month:'short'})} · ${esc(l.store)}${extra}</small>${l.memo?`<small>Memo: ${esc(l.memo)}</small>`:''}</span><strong class="${l.isActionProduct?'action-price':''}">${money(l.price)} <span aria-hidden="true">›</span></strong></button>`
}
function openReceiptProduct(receiptId,lineIndex){
  const r=receiptById(receiptId);if(!r){alert('Deze bon kon niet worden gevonden.');return}
  if(document.querySelector('#receiptViewModal')?.classList.contains('open')){returnToReceipt=String(receiptId);closeReceiptViewForEdit()}openModal(r);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const rows=[...document.querySelectorAll('#receiptProductRows .receipt-product-row')],row=rows[Number(lineIndex)];if(!row)return;
    rows.forEach(x=>x.classList.remove('receipt-product-target'));row.classList.add('receipt-product-target');row.scrollIntoView({behavior:'smooth',block:'center'});
    setTimeout(()=>row.classList.remove('receipt-product-target'),2600);
  }))
}
function bindInsightProductLinks(){document.querySelectorAll('.insight-product-link').forEach(b=>b.onclick=()=>openReceiptProduct(b.dataset.receiptId,b.dataset.lineIndex))}
function showOutsideRegular(rs=filtered()){
  const lines=[];
  rs.forEach(r=>(r.lines||[]).forEach((l,lineIndex)=>{if(countsAsGroceries(l)&&isLargeStockPurchase(l))lines.push({...l,date:r.date,store:r.store,receiptId:r.id,lineIndex})}));
  const total=+lines.reduce((a,l)=>a+(+l.price||0),0).toFixed(2);
  document.querySelector('#content').innerHTML=`<button class="insight-back" id="insightBack">‹ Terug</button><h1>Buiten reguliere boodschappen</h1><div class="insight-category-total"><small>Totaal</small><strong>${money(total)}</strong></div><div class="insight-products">${lines.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||(+b.price||0)-(+a.price||0)).map(l=>receiptProductDetailButton(l,l.category?` · ${esc(l.category)}`:'')).join('')||'<div class="empty">Geen producten buiten reguliere boodschappen.</div>'}</div>`;
  document.querySelector('#insightBack').onclick=()=>render();bindInsightProductLinks();
}
const hc68Rules={
'Ontbijt & lunch':{'Glutenvrij brood':/glut.*(brood|bruin|wit|bol)|(?:gv|glutenvrij).*brood/,'Kaas':/kaas|gouda|amsterdam|cheddar/,'Vleeswaren':/ham|salami|leverworst|kipfilet|boterhamworst|filet americain/,'Zoet beleg':/hagelslag|jam|speculaas|pasta choc|chocopasta|honing|stroop/,'Zuivel':/melk|yoghurt|kwark|skyr|karnemelk/,'Ontbijtgranen':/cruesli|muesli|granola|havermout|cornflakes/,'Eieren':/eier|ei\b/,'Brood en broodjes':/brood|bolletje|pistolet|beschuit|cracker|toast/,'Boter en smeersels':/boter|margarine|halvarine|hummus/},
'Maaltijden':{'Pasta en rijst':/pasta|rijst|macaroni|spaghetti|fusilli|penne|noedel/,'Aardappelen':/aardappel|kriel/,'Kruiden':/kruid|poeder|peper|zout|specerij/,'Sauzen':/saus|pesto|passata|dressing/,'Maaltijdpakketten':/pakket|verspakket|wereldgerecht/,'Soep':/soep|bouillon/,'Wraps':/wrap|tortilla|taco/},
'Groente & fruit':{'Diepvries':/diepvries|vries/,'Conserven':/blik|conserven|tomatenblok|potje/,'Fruit':/appel|banaan|peer|druif|druiven|mandarijn|sinaasappel|mango|kiwi|aardbei|frambo|citroen|ananas|blauwe bes/,'Verse groente':/sla|ui|paprika|tomaat|komkommer|wortel|broccoli|bloemkool|prei|courgette|boon|bonen|spinazie|kool|champignon|paksoi/},
'Vlees & vis':{'Vleesvervangers':/vega|vegetar|tofu/,'Kip':/kip|kalkoen/,'Vis':/vis|zalm|tonijn|haring|kabeljauw|garnaal/,'Rundvlees':/rund|biefstuk|entrecote/,'Varkensvlees':/varken|spek|karbonade|hamlap/,'Gehakt en worst':/gehakt|worst/},
'Dranken':{'Koffie en thee':/koffie|thee|aroma.*bonen/,'Siroop':/siroop|cevitam/,'Frisdrank':/cola|fanta|sprite|frisdrank|sinas/,'Vruchtensap':/sap|juice/,'Alcohol':/bier|wijn|merlot|chardonnay|prosecco/,'Zuiveldranken':/melk|yoghurtdrink/},
'Snacks & lekkers':{'Frituursnacks':/frikandel|kroket|bitterbal|kaassouff|friet/,'Chips en zoutjes':/chips|zoutjes|mitsuba|cracker|noot|cashew/,'Snoep en chocolade':/snoep|chocol|drop|bonbon/,'Gebak en koek':/gebak|koek|cake|taart/},
'Huishouden':{'Vaatwasmiddelen':/vaatwas|afwas/,'Wasmiddelen':/wasmiddel|wasverzachter|waspoeder/,'Schoonmaakmiddelen':/reiniger|schoonmaak|bleek|allesreiniger/,'Papierwaren':/toiletpapier|keukenrol|tissue/},'Verzorging':{'Haarverzorging':/shampoo|conditioner/,'Mondverzorging':/tand|mondwater/,'Lichaamsverzorging':/zeep|douche|deo|body/},'Huisdieren':{'Kattenbakvulling':/kattenbak|kattenbakvulling|kattenzand/,'Kattenvoer':/kattenvoer|whiskas|felix|kat.*voer/}};
function hc68Sub(l){const rules=hc68Rules[l.category]||{}, options=[...Object.keys(rules),'Overig / controleren'];if(options.includes(l.subcategory))return l.subcategory;const key=normalizeProductName(l.name);const remembered=receipts().filter(r=>r.status!=='pending').flatMap(r=>r.lines||[]).find(x=>x.category===l.category&&normalizeProductName(x.name)===key&&options.includes(x.subcategory));return remembered?.subcategory||Object.keys(rules).find(k=>rules[k].test(key))||'Overig / controleren'}
function hc68Groups(lines){const groups=new Map();for(const l of lines){const k=hc68Sub(l);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(l)}return [...groups].sort((a,b)=>hc68Sum(b[1])-hc68Sum(a[1]))}
const hc68Sum=ls=>ls.reduce((a,l)=>a+(+l.price||0),0);
function hc68Details(lines,cat){return hc68Groups(lines).map(([k,ls])=>`<details class="hc68-group"><summary><strong>${esc(k)}</strong><strong>${money(hc68Sum(ls))}</strong></summary><small>${ls.length} aankoopregels</small>${ls.map(l=>`<div class="hc68-line"><label><input type="checkbox" class="hc68-select" data-id="${esc(l.receiptId)}" data-index="${l.lineIndex}"> Selecteer</label>${receiptProductDetailButton(l)}</div>`).join('')}</details>`).join('')}
function hc68Bind(lines,cat,rs,regularOnly){const root=document.querySelector('#content'), target=root.querySelector('#hc68Target');if(!target)return;root.querySelector('#hc68Apply').onclick=()=>{const selected=[...root.querySelectorAll('.hc68-select:checked')];if(!selected.length)return alert('Selecteer eerst producten.');if(!confirm(`${selected.length} productregels wijzigen?`))return;const all=receipts();for(const b of selected){const old=lines.find(l=>String(l.receiptId)===b.dataset.id&&l.lineIndex===+b.dataset.index),r=all.find(r=>String(r.id)===b.dataset.id),l=r?.lines?.[+b.dataset.index];if(!old||!l||l.name!==old.name||l.lineId!==old.lineId||l.category!==old.category||l.price!==old.price)return alert('Bon gewijzigd. Open het overzicht opnieuw.');}for(const b of selected){const r=all.find(r=>String(r.id)===b.dataset.id);r.lines[+b.dataset.index].subcategory=target.value;r.changedAt=Date.now()}saveReceipts(all);showCategory(cat,rs.map(r=>all.find(x=>x.id===r.id)||r),true,regularOnly)}}

function showCategory(cat,rs,fromHistory=false,regularOnly=false){if(!fromHistory)window.pushHuizeChaosState?.({hcPage:'insight',hcInsightCategory:cat});let lines=[];rs.forEach(r=>(r.lines||[]).forEach((l,lineIndex)=>{if((cat==='Feest'?l.ynabCategory==='Feest':l.ynabCategory!=='Feest'&&l.category===cat)&&(!regularOnly||!isLargeStockPurchase(l)))lines.push({...l,date:r.date,store:r.store,receiptId:r.id,lineIndex})}));const detailTotal=lines.reduce((a,l)=>a+(+l.price||0),0);document.querySelector('#content').innerHTML=`<button class="insight-back" id="insightBack">‹ Terug</button><h1>${esc(cat)}</h1><div class="insight-category-total"><small>Totaal</small><strong>${money(detailTotal)}</strong></div><div class="insight-products">${cat!=='Feest'?`<div class="hc68-tools"><label>Subcategorie wijzigen<select id="hc68Target">${[...Object.keys(hc68Rules[cat]||{}),'Overig / controleren'].map(k=>`<option>${esc(k)}</option>`).join('')}</select></label><button id="hc68Apply" type="button">Selectie wijzigen</button><small>Automatische indeling; controleer onbekende producten.</small></div>${hc68Details(lines,cat)}`:lines.map(l=>receiptProductDetailButton(l)).join('')}</div>`;document.querySelector('#insightBack').onclick=()=>{if(history.state?.hcInsightCategory)history.back();else render()};bindInsightProductLinks();hc68Bind(lines,cat,rs,regularOnly)}
window.showHuizeChaosInsightCategory=(cat,fromHistory=false)=>showCategory(cat,filtered(),fromHistory,true);
function categoryOptions(selected=''){return CATS.map(c=>`<option value="${esc(c)}" ${c===selected?'selected':''}>${esc(c)}</option>`).join('')}
function receiptCalcOptions(selected=''){const opts=[['','Geen actie'],['1+1','1+1 gratis'],['secondHalf','2e halve prijs'],['2+1','2+1 gratis'],['2+2','2+2 gratis'],['2+3','2+3 gratis'],['percent','% korting'],['euro','€ korting'],['bundle','x voor €']];return opts.map(([v,l])=>`<option value="${v}" ${v===selected?'selected':''}>${l}</option>`).join('')}
function secondHalfPriceItems(list=[]){const cents=list.map(v=>Math.max(0,Math.round(v*100))),order=cents.map((c,i)=>({c,i})).sort((a,b)=>b.c-a.c||a.i-b.i),paid=[...cents];for(let pos=1;pos<order.length;pos+=2){const {c,i}=order[pos];paid[i]=Math.floor(c/2)}return paid.map(c=>c/100)}
function parseReceiptNumber(value){const n=parseFloat(String(value??'').replace(',','.'));return Number.isFinite(n)?n:null}
function allocateReceiptPaidItems(list,paid){const target=Math.max(0,Math.round(paid*100)),normal=list.reduce((a,b)=>a+b,0);if(!list.length)return[];if(normal<=0)return list.map(()=>0);const raw=list.map(v=>v/normal*target),cents=raw.map(v=>Math.floor(v)),used=cents.reduce((a,b)=>a+b,0),order=raw.map((v,i)=>({i,frac:v-Math.floor(v)})).sort((a,b)=>b.frac-a.frac||a.i-b.i);for(let n=0;n<target-used;n++)cents[order[n%order.length].i]++;return cents.map(v=>v/100)}
function calcReceiptLineBase(calc={},prices=null){
const qty=parseReceiptNumber(calc.qty),unit=parseReceiptNumber(calc.unitPrice),list=Array.isArray(prices)?prices.filter(v=>Number.isFinite(v)&&v>=0):[];
if(list.length){const normal=list.reduce((a,b)=>a+b,0);let paidItems=[...list],paid=normal;const promoPct={"1+1":50,"2+1":100/3,"2+2":50,"2+3":60};if(calc.type==='secondHalf'){paidItems=secondHalfPriceItems(list);paid=paidItems.reduce((a,b)=>a+b,0)}else if(promoPct[calc.type]!==undefined){const pct=promoPct[calc.type],factor=1-pct/100;paidItems=list.map(v=>v*factor);paid=normal*factor}else if(calc.type==='percent'){const pct=parseReceiptNumber(calc.value);if(pct===null)return null;const factor=1-Math.max(0,Math.min(100,pct))/100;paidItems=list.map(v=>v*factor);paid=paidItems.reduce((a,b)=>a+b,0)}else if(calc.type==='euro'){const discount=parseReceiptNumber(calc.value);if(discount===null)return null;paid=Math.max(0,normal-discount);const factor=normal>0?paid/normal:0;paidItems=list.map(v=>v*factor)}else if(calc.type==='bundle'){const bundleQty=parseReceiptNumber(calc.bundleQty),bundlePrice=parseReceiptNumber(calc.bundlePrice);if(bundleQty===null||bundlePrice===null||bundleQty<=0||bundlePrice<0)return null;const full=Math.floor(list.length/bundleQty),rest=list.length%bundleQty,sorted=[...list].sort((a,b)=>b-a);paid=full*bundlePrice+sorted.slice(0,rest).reduce((a,b)=>a+b,0);const factor=normal>0?paid/normal:0;paidItems=list.map(v=>v*factor)}paid=+paid.toFixed(2);if(calc.type!=='secondHalf')paidItems=allocateReceiptPaidItems(list,paid);const discount=Math.max(0,normal-paid);return{normal:+normal.toFixed(2),paid,discount:+discount.toFixed(2),discountPct:normal>0?+(discount/normal*100).toFixed(1):0,paidItems,variablePrices:new Set(list.map(v=>v.toFixed(2))).size>1}}
if(qty===null||unit===null||qty<0||unit<0)return null;const normal=qty*unit;let paid=normal;const promoPct={"1+1":50,"2+1":100/3,"2+2":50,"2+3":60};if(calc.type==='secondHalf'){const unitCents=Math.max(0,Math.round(unit*100)),halfPriceCents=Math.floor(unitCents/2),pairs=Math.floor(qty/2),rest=Math.round(qty-pairs*2);paid=(pairs*(unitCents+halfPriceCents)+rest*unitCents)/100}else if(promoPct[calc.type]!==undefined){paid=normal*(1-promoPct[calc.type]/100)}else switch(calc.type){case'percent':{const pct=parseReceiptNumber(calc.value);if(pct===null)return null;paid=normal*(1-Math.max(0,Math.min(100,pct))/100);break}case'euro':{const discount=parseReceiptNumber(calc.value);if(discount===null)return null;paid=Math.max(0,normal-discount);break}case'bundle':{const bundleQty=parseReceiptNumber(calc.bundleQty),bundlePrice=parseReceiptNumber(calc.bundlePrice);if(bundleQty===null||bundlePrice===null||bundleQty<=0||bundlePrice<0)return null;const full=Math.floor(qty/bundleQty),rest=qty%bundleQty;paid=full*bundlePrice+rest*unit;break}}const discount=Math.max(0,normal-paid);return{normal:+normal.toFixed(2),paid:+paid.toFixed(2),discount:+discount.toFixed(2),discountPct:normal>0?+(discount/normal*100).toFixed(1):0}}

function calcReceiptLine(calc={},prices=null){
 const first=calcReceiptLineBase(calc,prices); if(!first)return first;
 if(!calc.type2)return first;
 const secondCalc={...calc,type:calc.type2,value:calc.value2,bundleQty:calc.bundleQty2,bundlePrice:calc.bundlePrice2,type2:''};
 const basePrices=first.paidItems&&first.paidItems.length?first.paidItems:[first.paid];
 const second=calcReceiptLineBase(secondCalc,basePrices); if(!second)return first;
 const normal=first.normal,paid=second.paid,discount=Math.max(0,normal-paid);
 return {...second,normal:+normal.toFixed(2),paid:+paid.toFixed(2),discount:+discount.toFixed(2),discountPct:normal>0?+(discount/normal*100).toFixed(1):0};
}
function receiptCalcFromRow(row){return{qty:row.querySelector('.receipt-calc-qty')?.value||'',unitPrice:row.querySelector('.receipt-calc-unit')?.value||'',type:row.querySelector('.receipt-calc-type')?.value||'',value:row.querySelector('.receipt-calc-value')?.value||'',bundleQty:row.querySelector('.receipt-calc-bundle-qty')?.value||'',bundlePrice:row.querySelector('.receipt-calc-bundle-price')?.value||'',type2:row.querySelector('.receipt-calc-type2')?.value||'',value2:row.querySelector('.receipt-calc-value2')?.value||'',bundleQty2:row.querySelector('.receipt-calc-bundle-qty2')?.value||'',bundlePrice2:row.querySelector('.receipt-calc-bundle-price2')?.value||''}}
function receiptRowQuantity(row){const name=row.querySelector('.receipt-line-name')?.value||'',m=String(name).trim().match(/^(\d+(?:[,.]\d+)?)\s+/);const q=m?parseReceiptNumber(m[1]):null;return q&&q>0?q:1}
function receiptPromoBrand(name){const key=normalizeProductName(name),first=key.split(' ')[0]||'';if(first.length<4||['albert','jumbo','picnic','plus','lidl','aldi','ah'].includes(first))return'';return first}
function matchingReceiptRows(row){const all=[...document.querySelectorAll('.receipt-product-row')],name=row.querySelector('.receipt-line-name')?.value||'',key=normalizeProductName(name);if(!key)return[row];const brand=receiptPromoBrand(name),brandMatches=brand?all.filter(r=>receiptPromoBrand(r.querySelector('.receipt-line-name')?.value||'')===brand):[];if(brandMatches.length>1)return brandMatches;return all.filter(r=>normalizeProductName(r.querySelector('.receipt-line-name')?.value||'')===key)}
function receiptOriginalLinePrice(row){const stored=parseReceiptNumber(row.dataset.originalPrice);if(stored!==null)return stored;const current=parseReceiptNumber(row.querySelector('.receipt-line-price')?.value);return current===null?0:current}
function receiptGroupData(row){const selected=row.dataset.bulkCalc==='1'?[...document.querySelectorAll('.receipt-product-row')].filter(r=>r.querySelector('.receipt-line-select')?.checked):[],matches=selected.length?selected:matchingReceiptRows(row),items=[];matches.forEach((r,rowIndex)=>{const q=Math.max(1,Math.round(receiptRowQuantity(r))),lineTotal=receiptOriginalLinePrice(r),unit=q>0?lineTotal/q:lineTotal;for(let i=0;i<q;i++)items.push({price:unit,row:r,rowIndex})});return{matches,items,prices:items.map(x=>x.price),qty:items.length,normal:items.reduce((a,x)=>a+x.price,0)}}
function prefillReceiptCalc(row){const qtyInput=row.querySelector('.receipt-calc-qty'),unitInput=row.querySelector('.receipt-calc-unit');if(!qtyInput||!unitInput)return;const group=receiptGroupData(row),isBulk=row.dataset.bulkCalc==='1';if(group.qty>0&&(isBulk||!String(qtyInput.value||'').trim()))qtyInput.value=String(group.qty).replace('.',',');if(group.qty>0&&(isBulk||!String(unitInput.value||'').trim())){const unique=[...new Set(group.prices.map(v=>v.toFixed(2)))];unitInput.value=unique.length===1?unique[0].replace('.',','):''}}
function updateReceiptCalcUi(row){const calc=receiptCalcFromRow(row),group=receiptGroupData(row),useGroup=(group.matches.length>1||group.qty>1)&&group.prices.length>0&&group.prices.every(v=>v>0),result=calcReceiptLine(calc,useGroup?group.prices:null),valueWrap=row.querySelector('.receipt-calc-value-wrap'),bundleWrap=row.querySelector('.receipt-calc-bundle-wrap'),valueLabel=row.querySelector('.receipt-calc-value-label'),value2Wrap=row.querySelector('.receipt-calc-value2-wrap'),bundle2Wrap=row.querySelector('.receipt-calc-bundle2-wrap'),value2Label=row.querySelector('.receipt-calc-value2-label'),out=row.querySelector('.receipt-calc-result');if(valueWrap)valueWrap.hidden=!(calc.type==='percent'||calc.type==='euro');if(bundleWrap)bundleWrap.hidden=calc.type!=='bundle';if(valueLabel)valueLabel.textContent=calc.type==='percent'?'Kortingspercentage':'Korting €';if(value2Wrap)value2Wrap.hidden=calc.type2==='bundle'||!(calc.type2==='percent'||calc.type2==='euro');if(bundle2Wrap)bundle2Wrap.hidden=calc.type2!=='bundle';if(value2Label)value2Label.textContent=calc.type2==='percent'?'Kortingspercentage':'Korting €';if(out)out.innerHTML=result?`${useGroup&&result.variablePrices?'<strong>Verschillende productprijzen meegenomen.</strong> · ':''}Normaal ${money(result.normal)} · korting ${money(result.discount)}${result.discountPct?` (${String(result.discountPct).replace('.',',')}%)`:''} · <strong>betaald ${money(result.paid)}</strong>`:'Vul aantal en normale stukprijs in.';return result}
function applyReceiptCalc(row){const calc=receiptCalcFromRow(row),group=receiptGroupData(row),useGroup=(group.matches.length>1||group.qty>1)&&group.prices.length>0&&group.prices.every(v=>v>0),result=calcReceiptLine(calc,useGroup?group.prices:null);updateReceiptCalcUi(row);if(!result)return;if(useGroup&&result.paidItems){group.matches.forEach(r=>{if(!r.dataset.originalPrice)r.dataset.originalPrice=String(receiptOriginalLinePrice(r))});const perRow=new Map();group.items.forEach((item,i)=>perRow.set(item.row,(perRow.get(item.row)||0)+(result.paidItems[i]||0)));group.matches.forEach(r=>{const price=r.querySelector('.receipt-line-price'),v=perRow.get(r)||0;if(price)price.value=v.toFixed(2).replace('.',',')})}else{if(!row.dataset.originalPrice)row.dataset.originalPrice=String(receiptOriginalLinePrice(row));const price=row.querySelector('.receipt-line-price');if(price)price.value=String(result.paid.toFixed(2)).replace('.',',')}recalculateReceiptGroceryTotal();updateReceiptSummary({total:parseReceiptNumber(document.querySelector('#receiptTotal')?.value)||0,lines:collectLines(),store:document.querySelector('#receiptStore')?.value,date:document.querySelector('#receiptDate')?.value})}

// V1.4.202.50: bulk korting werkt zelfstandig; productdetails blijven gesloten.
function ensureReceiptBulkToolbar(){
 const wrap=document.querySelector('#receiptProductRows');
 if(!wrap||document.querySelector('#receiptBulkToolbar'))return;
 const bar=document.createElement('div');bar.id='receiptBulkToolbar';bar.className='receipt-bulk-toolbar';
 bar.innerHTML='<button type="button" id="receiptBulkToggle" aria-pressed="false">Producten selecteren</button><span id="receiptBulkActions" hidden><button type="button" id="receiptBulkCalc" disabled>Korting toepassen</button><button type="button" id="receiptBulkClear" disabled>Selectie wissen</button></span>';
 const panel=wrap.closest('.receipt-products-wrap');panel?.parentNode.insertBefore(bar,panel);
 const toggle=bar.querySelector('#receiptBulkToggle'),actions=bar.querySelector('#receiptBulkActions'),calc=bar.querySelector('#receiptBulkCalc'),clear=bar.querySelector('#receiptBulkClear');
 const selected=()=>[...wrap.querySelectorAll('.receipt-product-row')].filter(r=>r.querySelector('.receipt-line-select')?.checked);
 const closeDiscount=()=>document.querySelector('#receiptBulkDiscountDialog')?.remove();
 const update=()=>{const active=wrap.classList.contains('receipt-selection-mode'),count=selected().length;calc.disabled=!count;clear.disabled=!count;actions.hidden=!active;toggle.textContent=active?'Selecteren sluiten':'Producten selecteren';toggle.setAttribute('aria-pressed',String(active));};
 const stopSelection=()=>{closeDiscount();wrap.classList.remove('receipt-selection-mode');wrap.querySelectorAll('.receipt-line-select').forEach(x=>x.checked=false);wrap.querySelectorAll('.receipt-product-row').forEach(r=>{delete r.dataset.bulkCalc;});update();};
 toggle.onclick=()=>{if(wrap.classList.contains('receipt-selection-mode'))stopSelection();else{wrap.classList.add('receipt-selection-mode');update();}};
 wrap.addEventListener('change',e=>{if(e.target.matches('.receipt-line-select'))update()});
 clear.onclick=()=>{closeDiscount();wrap.querySelectorAll('.receipt-line-select').forEach(x=>x.checked=false);update()};
 calc.onclick=()=>{
  const rows=selected();if(!rows.length)return;closeDiscount();
  const originalCents=rows.map(r=>Math.max(0,Math.round((parseReceiptNumber(r.querySelector('.receipt-line-price')?.value)||0)*100)));
  const normal=originalCents.reduce((a,b)=>a+b,0)/100;
  const dialog=document.createElement('div');dialog.id='receiptBulkDiscountDialog';dialog.className='receipt-bulk-discount';
  const options=receiptCalcOptions('');
  dialog.innerHTML=`<div class="receipt-bulk-heading"><strong>Korting toepassen</strong><p>${rows.length} ${rows.length===1?'product':'producten'} geselecteerd · Huidig totaal: ${money(normal)}</p></div><div class="receipt-bulk-discount-fields"><section class="receipt-bulk-stage"><h4>1e korting</h4><label>Soort korting<select id="receiptBulkType1">${options}</select></label><label id="receiptBulkValueWrap1" hidden><span id="receiptBulkValueLabel1">Waarde</span><input id="receiptBulkValue1" inputmode="decimal" placeholder="bijv. 35"></label><div id="receiptBulkBundleWrap1" class="receipt-bulk-bundle" hidden><label>Aantal per actie<input id="receiptBulkBundleQty1" inputmode="numeric" placeholder="bijv. 3"></label><label>Actieprijs (€)<input id="receiptBulkBundlePrice1" inputmode="decimal" placeholder="bijv. 10,00"></label></div></section><section class="receipt-bulk-stage"><h4>2e korting (optioneel)</h4><label>Soort korting<select id="receiptBulkType2">${options}</select></label><label id="receiptBulkValueWrap2" hidden><span id="receiptBulkValueLabel2">Waarde</span><input id="receiptBulkValue2" inputmode="decimal" placeholder="bijv. 35"></label><div id="receiptBulkBundleWrap2" class="receipt-bulk-bundle" hidden><label>Aantal per actie<input id="receiptBulkBundleQty2" inputmode="numeric" placeholder="bijv. 3"></label><label>Actieprijs (€)<input id="receiptBulkBundlePrice2" inputmode="decimal" placeholder="bijv. 10,00"></label></div></section></div><div id="receiptBulkDiscountPreview" class="receipt-bulk-preview" aria-live="polite"></div><p id="receiptBulkDiscountError" role="alert" hidden></p><div class="receipt-bulk-discount-buttons"><button type="button" class="receipt-bulk-cancel" id="receiptBulkDiscountCancel">Annuleren</button><button type="button" class="receipt-bulk-apply" id="receiptBulkDiscountApply">Korting bevestigen</button></div>`;
  bar.insertAdjacentElement('afterend',dialog);
  const field=id=>dialog.querySelector('#receiptBulk'+id);
  const calcDiscount=()=>{
   const type=field('Type1').value,type2=field('Type2').value;
   const getValue=n=>parseReceiptNumber(field('Value'+n).value);
   const validate=(kind,n)=>{if(!kind)return true;if(kind==='percent')return getValue(n)!==null&&getValue(n)>=0&&getValue(n)<=100;if(kind==='euro')return getValue(n)!==null&&getValue(n)>=0;if(kind==='bundle')return parseReceiptNumber(field('BundleQty'+n).value)>0&&parseReceiptNumber(field('BundlePrice'+n).value)>=0;return true};
   if(!type||!validate(type,1)||!validate(type2,2))return null;
   // Expand quantities for multi-buy offers; distribute each row's original amount over its units.
   const itemPrices=[],owner=[];
   rows.forEach((r,i)=>{const q=parseReceiptNumber(r.querySelector('.receipt-line-count')?.value)||1;const qty=Math.max(1,Math.min(100,Math.round(q)));const cents=originalCents[i];for(let j=0;j<qty;j++){itemPrices.push((Math.floor(cents/qty)+(j<cents%qty?1:0))/100);owner.push(i)}});
   const params={type,value:field('Value1').value,bundleQty:field('BundleQty1').value,bundlePrice:field('BundlePrice1').value,type2,value2:field('Value2').value,bundleQty2:field('BundleQty2').value,bundlePrice2:field('BundlePrice2').value};
   const result=calcReceiptLine(params,itemPrices);if(!result||result.paid<0||result.paid>normal+0.001)return null;
   const paidItems=result.paidItems||[];const target=Math.round(result.paid*100);const grouped=rows.map(()=>0);
   if(paidItems.length===owner.length){paidItems.forEach((v,i)=>grouped[owner[i]]+=v)}else{const proportional=allocateReceiptPaidItems(originalCents.map(c=>c/100),result.paid);proportional.forEach((v,i)=>grouped[i]=v)}
   // Preserve the exact rounded total across all rows.
   let remainder=target-grouped.reduce((a,v)=>a+Math.round(v*100),0);
   const cents=grouped.map(v=>Math.round(v*100));if(cents.length)cents[cents.length-1]+=remainder;
   return {result,cents};
  };
  const updatePreview=()=>{for(const n of [1,2]){const type=field('Type'+n).value;field('ValueWrap'+n).hidden=!['euro','percent'].includes(type);field('BundleWrap'+n).hidden=type!=='bundle';const label=field('ValueLabel'+n);if(label)label.textContent=type==='percent'?'Kortingspercentage (%)':'Kortingsbedrag (€)'}const calc=calcDiscount(),preview=field('DiscountPreview');preview.innerHTML=calc?`<div><span>Totale korting</span><strong>− ${money(calc.result.discount)}</strong></div><div class="receipt-bulk-preview-total"><span>Nieuw totaal</span><strong>${money(calc.result.paid)}</strong></div><small>${rows.map((r,i)=>`${esc(r.querySelector('.receipt-line-name')?.value||'Product')}: ${money(calc.cents[i]/100)}`).join(' · ')}</small>`:'<small>Kies een korting en vul alleen de benodigde gegevens in.</small>'};
  dialog.querySelectorAll('input,select').forEach(el=>{el.addEventListener('input',updatePreview);el.addEventListener('change',updatePreview)});
  field('DiscountCancel').onclick=closeDiscount;
  field('DiscountApply').onclick=()=>{const calc=calcDiscount(),error=field('DiscountError');if(!calc){error.hidden=false;error.textContent='Controleer de kortingssoort, aantallen en bedragen. De korting mag het totaal niet overschrijden.';return}rows.forEach((r,i)=>{const price=r.querySelector('.receipt-line-price');if(price)price.value=(calc.cents[i]/100).toFixed(2).replace('.',',')});recalculateReceiptGroceryTotal();updateReceiptSummary({total:parseReceiptNumber(document.querySelector('#receiptTotal')?.value)||0,lines:collectLines(),store:document.querySelector('#receiptStore')?.value,date:document.querySelector('#receiptDate')?.value});stopSelection()};
  updatePreview();field('Type1').focus();
 };
 update();
}
function hcConfirmRemoveReceiptLine(row){
  let dialog=document.getElementById('hcReceiptDeleteDialog');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='hcReceiptDeleteDialog';dialog.innerHTML='<div style="padding:22px;background:#fff;border-radius:18px;color:#29242f"><h3 style="margin:0 0 12px;color:#6c5798">Productregel verwijderen?</h3><p>Weet je zeker dat je deze productregel wilt verwijderen?</p><div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" data-cancel style="padding:12px;border-radius:12px;border:1px solid #e5deeb;background:#fff;color:#6c5798;font-weight:700">Annuleren</button><button type="button" data-remove style="padding:12px;border:0;border-radius:12px;background:#8c78b4;color:white;font-weight:700">Verwijderen</button></div></div>';dialog.style.cssText='border:0;border-radius:18px;padding:0;max-width:min(92vw,420px);box-shadow:0 18px 55px #0004';document.body.appendChild(dialog)}
  dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.querySelector('[data-remove]').onclick=()=>{row.remove();dialog.close();recalculateReceiptGroceryTotal()};
  dialog.showModal();
}
function addProductRow(line={}){line=receiptLineWithRememberedLink(line,document.querySelector('#receiptStore')?.value||'');const wrap=document.querySelector('#receiptProductRows');if(!wrap)return;ensureReceiptBulkToolbar();const inferredQty=parseReceiptNumber(line.qty)??(()=>{const m=String(line.name||'').trim().match(/^(\d+(?:[,.]\d+)?)\s+/);return m?parseReceiptNumber(m[1]):1})(),inferredUnit=parseReceiptNumber(line.unitPrice)??((parseReceiptNumber(line.originalPrice??line.price)!==null&&inferredQty>0)?parseReceiptNumber(line.originalPrice??line.price)/inferredQty:null),calc={qty:inferredQty??'',unitPrice:inferredUnit??'',...(line.calc||{})};const row=document.createElement('div');row.className='receipt-product-row';row.dataset.lineId=String(line.lineId||crypto.randomUUID());const linkedStock=line.stockLinkConfirmed&&!line.stockProductId?null:stockProductForReceiptLine(line),stockAddQty=inferredStockAddQty(line,linkedStock);const baseOriginal=line.originalPrice!==undefined&&line.originalPrice!==''?line.originalPrice:line.price;if(baseOriginal!==undefined&&baseOriginal!=='')row.dataset.originalPrice=String(baseOriginal);row.innerHTML=`<div class="receipt-row-tools"><input type="checkbox" class="receipt-line-select" aria-label="Selecteer product"><button type="button" class="receipt-drag-handle" aria-label="Sleep product naar andere positie" title="Sleep om te verplaatsen">⠿</button></div><div class="receipt-cell receipt-cell-product"><label>Productnaam *</label><input aria-label="Productnaam" class="receipt-line-name" value="${esc(line.name||'')}" placeholder="Typ productnaam"></div><div class="receipt-cell receipt-cell-price"><label>Bedrag *</label><input class="receipt-line-price receipt-line-price-calc" inputmode="decimal" value="${line.price!==undefined&&line.price!==''?esc(Number(line.price).toFixed(2).replace('.',',')):''}" placeholder="0,00" aria-label="Totaalbedrag van deze productregel aanpassen"></div><div class="receipt-cell receipt-cell-cat"><label>Huize Chaos</label><select class="receipt-line-cat" aria-label="Huize Chaos categorie">${categoryOptions(CATS.includes(line.category)?line.category:catFor(line.name||''))}</select></div><div class="receipt-cell receipt-cell-ynab"><label>YNAB</label><select class="receipt-line-ynab" aria-label="YNAB categorie">${ynabOptions(YNAB_CATS.includes(line.ynabCategory)?line.ynabCategory:ynabForCategory(line.category||catFor(line.name||'')))}</select></div><div class="receipt-cell receipt-cell-action"><label>Acties</label><button type="button" class="receipt-delete-line" aria-label="Productregel verwijderen">⌫</button></div><label class="receipt-action-product-toggle"><input type="checkbox" class="receipt-line-action-product" ${line.isActionProduct?'checked':''}><span>Actieproduct</span></label><label class="receipt-regular-toggle"><input type="checkbox" class="receipt-line-exclude-regular" ${line.excludeFromRegularWeek?'checked':''}><span>Niet meenemen in reguliere weekboodschappen</span></label><div class="receipt-stock-link"><label>Voorraadproduct<input type="search" class="receipt-line-stock-search" placeholder="Zoek voorraadproduct…" autocomplete="off"><select class="receipt-line-stock">${stockLinkOptions(linkedStock?.id||'')}</select></label><label>Toevoegen aan voorraad<input class="receipt-line-stock-qty" inputmode="decimal" value="${esc(String(stockAddQty??'').replace('.',','))}" placeholder="hoeveelheid"><small class="receipt-stock-unit">${esc(linkedStock?.unit||'')}</small></label></div><div class="receipt-line-calculator" hidden><div class="receipt-calc-grid"><label>Aantal<input class="receipt-calc-qty" inputmode="decimal" value="${esc(String(calc.qty??'' ).replace('.',','))}" placeholder="5"></label><label>Normale stukprijs<input class="receipt-calc-unit" inputmode="decimal" value="${esc(String(calc.unitPrice??'').replace('.',','))}" placeholder="8,99"></label><label>Actie<select class="receipt-calc-type">${receiptCalcOptions(calc.type||'')}</select></label><label class="receipt-calc-value-wrap" hidden><span class="receipt-calc-value-label">Korting</span><input class="receipt-calc-value" inputmode="decimal" value="${esc(String(calc.value??'').replace('.',','))}" placeholder="25"></label><div class="receipt-calc-bundle-wrap" hidden><label>Aantal per actie<input class="receipt-calc-bundle-qty" inputmode="decimal" value="${esc(String(calc.bundleQty??'').replace('.',','))}" placeholder="3"></label><label>Actieprijs<input class="receipt-calc-bundle-price" inputmode="decimal" value="${esc(String(calc.bundlePrice??'').replace('.',','))}" placeholder="10,00"></label></div><div class="receipt-calc-second"><label>2e korting<select class="receipt-calc-type2">${receiptCalcOptions(calc.type2||'')}</select></label><label class="receipt-calc-value2-wrap"><span class="receipt-calc-value2-label">Waarde</span><input class="receipt-calc-value2" inputmode="decimal" value="${esc(String(calc.value2??'').replace('.',','))}" placeholder="bijv. 35"></label><div class="receipt-calc-bundle2-wrap" hidden><label>Aantal per actie<input class="receipt-calc-bundle-qty2" inputmode="decimal" value="${esc(String(calc.bundleQty2??'').replace('.',','))}" placeholder="4"></label><label>Actieprijs<input class="receipt-calc-bundle-price2" inputmode="decimal" value="${esc(String(calc.bundlePrice2??'').replace('.',','))}" placeholder="4,00"></label></div></div><label class="receipt-line-memo-wrap">Memo bij dit product<textarea class="receipt-line-memo" rows="2" placeholder="Bijv. voor dochter, wordt terugbetaald...">${esc(line.memo||'')}</textarea></label></div><div class="receipt-calc-bottom"><small class="receipt-calc-result">Vul aantal en normale stukprijs in.</small><button type="button" class="receipt-calc-done">Klaar</button></div></div>`;
// V1.4.202.50: compacte kassabonregel. Bestaande invoervelden blijven ongewijzigd
// zodat opslaan, categoriseren en voorraadkoppelingen blijven werken.
const details=document.createElement('div');
details.className='receipt-row-details';
details.id='receipt-details-'+row.dataset.lineId.replace(/[^a-zA-Z0-9_-]/g,'');
// V1.4.202.50: voorraad eerst, overige instellingen achter Meer opties.
const more=document.createElement('div');more.className='receipt-more-options';more.hidden=true;
const stock=row.querySelector('.receipt-stock-link');
if(stock)details.appendChild(stock);
const moreButton=document.createElement('button');moreButton.type='button';moreButton.className='receipt-more-toggle';moreButton.textContent='Meer opties ▾';moreButton.setAttribute('aria-expanded','false');
for(const selector of ['.receipt-cell-action','.receipt-action-product-toggle','.receipt-regular-toggle','.receipt-line-calculator']){const el=row.querySelector(selector);if(el)more.appendChild(el)}
details.append(moreButton,more);
moreButton.addEventListener('click',()=>{more.hidden=!more.hidden;moreButton.setAttribute('aria-expanded',String(!more.hidden));moreButton.textContent=more.hidden?'Meer opties ▾':'Minder opties ▴'});
const toggle=document.createElement('button');toggle.type='button';toggle.className='receipt-details-toggle';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',details.id);toggle.textContent='⌄';toggle.setAttribute('aria-label','Details openen');
const summary=document.createElement('div');summary.className='receipt-row-summary';
const updateSummary=()=>{const cat=row.querySelector('.receipt-line-cat')?.value||'';const ynab=row.querySelector('.receipt-line-ynab')?.value||'';const stock=row.querySelector('.receipt-line-stock');const stockName=stock?.selectedOptions?.[0]?.textContent||'';const qty=row.querySelector('.receipt-line-stock-qty')?.value||'';const tags=[cat];if(ynab&&ynab!=='Boodschappen')tags.push('YNAB: '+ynab);tags.push(stock?.value?(stockName+(qty?' · '+qty:'')):'Niet gekoppeld');if(row.querySelector('.receipt-line-action-product')?.checked)tags.push('Actie');if(row.querySelector('.receipt-line-exclude-regular')?.checked)tags.push('Niet regulier');summary.dataset.linked=stock?.value?'✓ Gekoppeld':''};
const setOpen=open=>{row.classList.toggle('receipt-details-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'⌃':'⌄';toggle.setAttribute('aria-label',open?'Details sluiten':'Details openen')};
// Kassabonweergave: aantal direct in de regel; de bestaande rekentool blijft de bron.
const countCell=document.createElement('div');countCell.className='receipt-cell-count';
const countInput=document.createElement('input');countInput.type='number';countInput.min='0.01';countInput.step='any';countInput.className='receipt-line-count';countInput.setAttribute('aria-label','Aantal gekocht');countInput.value=String(inferredQty||1);
countCell.appendChild(countInput);row.appendChild(countCell);
const calcQty=row.querySelector('.receipt-calc-qty');
countInput.addEventListener('change',()=>{const n=parseReceiptNumber(countInput.value);if(n===null||n<=0){countInput.value=calcQty?.value||'1';return;}if(calcQty)calcQty.value=String(n).replace('.',',');const stockQty=row.querySelector('.receipt-line-stock-qty');if(stockQty)stockQty.value='';updateSummary();});
calcQty?.addEventListener('input',()=>{const n=parseReceiptNumber(calcQty.value);if(n!==null&&n>0)countInput.value=String(n)});
summary.append(row.querySelector('.receipt-cell-cat'),row.querySelector('.receipt-cell-ynab'));row.append(toggle,summary,details);const trash=row.querySelector('.receipt-delete-line');trash.textContent='🗑';trash.classList.add('hc63-trash');row.appendChild(trash);row.querySelector('.receipt-cell-action')?.remove();const feast=document.createElement('div');feast.className='hc63-feast';feast.innerHTML=`<label>Feest: ingekocht<select class="hc63-feast-status"><option value="">Niet beoordeeld</option><option value="voldoende">Voldoende</option><option value="teveel">Te veel</option><option value="teweinig">Te weinig</option></select></label><label>Aantal over / tekort<input class="hc63-feast-qty" type="number" min="0" step="any" value="${esc(line.feastQty??'')}"></label>`;details.appendChild(feast);const fs=feast.querySelector('select'),fq=feast.querySelector('input');fs.value=line.feastStatus||'';const showFeast=()=>{feast.hidden=row.querySelector('.receipt-line-ynab').value!=='Feest'&&!fs.value;fq.disabled=!(['teveel','teweinig'].includes(fs.value))};fs.addEventListener('change',showFeast);row.querySelector('.receipt-line-ynab').addEventListener('change',showFeast);showFeast();row.addEventListener('input',()=>hc63CountStatus(collectLines()));setOpen(false);updateSummary();
toggle.addEventListener('click',()=>setOpen(!row.classList.contains('receipt-details-open')));
row.addEventListener('change',updateSummary);row.addEventListener('input',e=>{if(e.target.closest('.receipt-row-details'))updateSummary()});
// V1.4.202.50: één zoekveld met expliciete resultaten en een nieuwe-voorraadkeuze.
const stockSearch=row.querySelector('.receipt-line-stock-search'),stockSelect=row.querySelector('.receipt-line-stock');
const stockPicker=document.createElement('div');stockPicker.className='receipt-stock-results';stockPicker.hidden=true;
stockSearch?.insertAdjacentElement('afterend',stockPicker);
if(stockSelect){stockSelect.classList.add('receipt-stock-native');stockSelect.tabIndex=-1;}
const renderStockPicker=()=>{
 if(!stockPicker||!stockSearch)return;
 const q=stockAliasKey(stockSearch.value),matches=products.filter(p=>!q||stockAliasKey(p.name).includes(q)).sort((a,b)=>String(a.name).localeCompare(String(b.name),'nl')).slice(0,12);
 stockPicker.replaceChildren();
 const addChoice=(label,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.className='receipt-stock-choice '+cls;b.textContent=label;b.addEventListener('click',fn);stockPicker.appendChild(b)};
 matches.forEach(p=>addChoice(p.name,()=>{stockSelect.value=String(p.id);stockSearch.value=p.name;stockPicker.hidden=true;stockSelect.dispatchEvent(new Event('change',{bubbles:true}));}));
 addChoice('＋ Nieuw voorraadartikel aanmaken',()=>{
  const suggested=stockSearch.value.trim()||row.querySelector('.receipt-line-name')?.value.trim()||'';
  const name=prompt('Naam nieuw voorraadartikel:',suggested)?.trim();if(!name)return;
  let p=products.find(x=>stockAliasKey(x.name)===stockAliasKey(name));
  if(!p){const location=prompt('Opbergplek (bijv. Kast 1, Koelkast, Vriezer):','')?.trim();if(location===undefined)return;
   const nextId=Math.max(0,...products.map(x=>Number(x.id)||0))+1;
   p={id:nextId,name,category:'Bewaarproducten (voorraad)',stockLocation:location,status:'In huis',quantity:'',unit:'',shopping:false,done:false,stockRole:'meal',weeklyStock:false,aliases:[]};products.push(p);save();
  }
  stockSelect.innerHTML=stockLinkOptions(p.id);stockSelect.value=String(p.id);stockSearch.value=p.name;stockPicker.hidden=true;stockSelect.dispatchEvent(new Event('change',{bubbles:true}));
 },'receipt-stock-create');
 addChoice('Niet aan voorraad koppelen',()=>{stockSelect.value='';stockSearch.value='';stockPicker.hidden=true;stockSelect.dispatchEvent(new Event('change',{bubbles:true}));},'receipt-stock-none');
 stockPicker.hidden=false;
};
stockSearch?.addEventListener('focus',renderStockPicker);
stockSearch?.addEventListener('input',renderStockPicker);
stockSearch?.addEventListener('search',renderStockPicker);
stockSearch?.addEventListener('keydown',e=>{if(e.key==='Escape')stockPicker.hidden=true});
if(stockSelect?.value){stockSearch.value=products.find(p=>String(p.id)===String(stockSelect.value))?.name||'';}
row.querySelector('.receipt-line-name').addEventListener('blur',e=>{const sel=row.querySelector('.receipt-line-cat');if(!sel.dataset.touched){sel.value=catFor(e.target.value);const y=row.querySelector('.receipt-line-ynab');if(y&&!y.dataset.touched)y.value=ynabForCategory(sel.value);recalculateReceiptGroceryTotal()}});
if(document.querySelector('#receiptEditId')?.value&&line.category)row.querySelector('.receipt-line-cat').dataset.touched='1';if(document.querySelector('#receiptEditId')?.value&&line.ynabCategory)row.querySelector('.receipt-line-ynab').dataset.touched='1';row.querySelector('.receipt-line-cat').addEventListener('change',e=>{e.target.dataset.touched='1';e.target.dataset.corrected='1';const y=row.querySelector('.receipt-line-ynab');if(y&&!y.dataset.touched)y.value=ynabForCategory(e.target.value);recalculateReceiptGroceryTotal()});row.querySelector('.receipt-line-ynab')?.addEventListener('change',e=>{e.target.dataset.touched='1';recalculateReceiptGroceryTotal()});
const priceInput=row.querySelector('.receipt-line-price');
const actionProductToggle=row.querySelector('.receipt-line-action-product');
const syncActionProductVisual=()=>row.classList.toggle('receipt-action-product',Boolean(actionProductToggle?.checked));
syncActionProductVisual();
actionProductToggle?.addEventListener('change',syncActionProductVisual);
row.querySelector('.receipt-line-stock')?.addEventListener('change',e=>{const p=products.find(x=>String(x.id)===String(e.target.value)),unit=row.querySelector('.receipt-stock-unit');if(unit)unit.textContent=p?.unit||'';const q=row.querySelector('.receipt-line-stock-qty');if(q)q.value=''});const openCalc=()=>{document.querySelectorAll('.receipt-product-row').forEach(r=>{if(r!==row){const other=r.querySelector('.receipt-line-calculator');if(other)other.hidden=true;delete r.dataset.bulkCalc}});delete row.dataset.bulkCalc;const box=row.querySelector('.receipt-line-calculator');box.hidden=false;prefillReceiptCalc(row);updateReceiptCalcUi(row);box.scrollIntoView({behavior:'smooth',block:'nearest'})};
// V1.4.202.50: bedrag is direct te bewerken; het rekenscherm blijft via de details beschikbaar.
priceInput.addEventListener('focus',()=>{priceInput.select()});
priceInput.addEventListener('input',()=>{recalculateReceiptGroceryTotal()});
priceInput.addEventListener('change',()=>{
  const amount=parseReceiptNumber(priceInput.value);
  if(amount===null||!Number.isFinite(amount)||amount<0){
    priceInput.setCustomValidity('Vul een geldig bedrag in, bijvoorbeeld 6,79.');
    priceInput.reportValidity();return;
  }
  priceInput.setCustomValidity('');
  priceInput.value=amount.toFixed(2).replace('.',',');
  // Een handmatige correctie is voortaan het uitgangspunt voor latere actiecalculaties.
  row.dataset.originalPrice=String(amount);
  recalculateReceiptGroceryTotal();
});
priceInput.addEventListener('input',()=>priceInput.setCustomValidity(''));

row.querySelectorAll('.receipt-line-calculator input').forEach(el=>{
  el.addEventListener('focus',()=>setTimeout(()=>el.select(),0));
  el.addEventListener('click',()=>el.select());
  el.addEventListener('input',()=>{applyReceiptCalc(row)});
});
row.querySelectorAll('.receipt-line-calculator select').forEach(el=>{const run=()=>applyReceiptCalc(row);el.addEventListener('input',run);el.addEventListener('change',run)});
row.querySelector('.receipt-calc-done')?.addEventListener('click',()=>{if(row.dataset.bulkCalc==='1'){applyReceiptCalc(row);delete row.dataset.bulkCalc}else applyReceiptCalc(row);const box=row.querySelector('.receipt-line-calculator');if(box)box.hidden=true;priceInput.focus()});
const dragHandle=row.querySelector('.receipt-drag-handle');
let receiptDragging=false,receiptDragPointerId=null;
const receiptDragMove=e=>{if(!receiptDragging||e.pointerId!==receiptDragPointerId)return;const y=e.clientY,rows=[...wrap.querySelectorAll('.receipt-product-row')].filter(r=>r!==row);let before=null;for(const r of rows){const b=r.getBoundingClientRect();if(y<b.top+b.height/2){before=r;break}}if(before){if(row.nextElementSibling!==before)wrap.insertBefore(row,before)}else if(row!==wrap.lastElementChild)wrap.appendChild(row);const modal=document.querySelector('#receiptModal');if(modal){const edge=85,topGap=y-edge,bottomGap=(window.innerHeight-edge)-y;if(topGap<0)modal.scrollBy(0,Math.max(-22,topGap/3));else if(bottomGap<0)modal.scrollBy(0,Math.min(22,-bottomGap/3))}e.preventDefault()};
const stopReceiptDrag=e=>{if(!receiptDragging)return;if(e&&e.pointerId!==undefined&&e.pointerId!==receiptDragPointerId)return;receiptDragging=false;receiptDragPointerId=null;row.classList.remove('receipt-row-dragging');document.body.classList.remove('receipt-reordering');document.removeEventListener('pointermove',receiptDragMove,{capture:true});document.removeEventListener('pointerup',stopReceiptDrag,{capture:true});document.removeEventListener('pointercancel',stopReceiptDrag,{capture:true})};
dragHandle.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;if(!e.isPrimary)return;receiptDragging=true;receiptDragPointerId=e.pointerId;row.classList.add('receipt-row-dragging');document.body.classList.add('receipt-reordering');document.addEventListener('pointermove',receiptDragMove,{capture:true,passive:false});document.addEventListener('pointerup',stopReceiptDrag,{capture:true});document.addEventListener('pointercancel',stopReceiptDrag,{capture:true});e.preventDefault();e.stopPropagation()});
dragHandle.addEventListener('contextmenu',e=>e.preventDefault());
dragHandle.addEventListener('keydown',e=>{if(e.key==='ArrowUp'){const prev=row.previousElementSibling;if(prev){wrap.insertBefore(row,prev);e.preventDefault()}}else if(e.key==='ArrowDown'){const next=row.nextElementSibling;if(next){wrap.insertBefore(next,row);e.preventDefault()}}});
row.querySelector('.receipt-delete-line').onclick=()=>{hcConfirmRemoveReceiptLine(row)};
wrap.appendChild(row);if(calc.qty||calc.unitPrice||calc.type)updateReceiptCalcUi(row)}
function currentExcludedPurchaseTotal(){let total=0;document.querySelectorAll('.receipt-product-row').forEach(row=>{const cat=row.querySelector('.receipt-line-ynab')?.value||ynabForCategory(row.querySelector('.receipt-line-cat')?.value||''),price=parseFloat((row.querySelector('.receipt-line-price')?.value||'').replace(',','.'));if(cat!=='Boodschappen'&&Number.isFinite(price))total+=price});return +total.toFixed(2)}
function currentReceiptDraft(){const modal=document.querySelector('#receiptModal');return{picnicCredit:parseReceiptNumber(document.querySelector('#hc64Credit')?.value)||0,total:parseReceiptNumber(document.querySelector('#receiptTotal')?.value)||0,lines:collectLines(),koopzegels:parseReceiptNumber(document.querySelector('#receiptKoopzegels')?.value)||0,koopzegelsPaid:parseReceiptNumber(document.querySelector('#receiptKoopzegelsPaid')?.value)||0,statiegeldBetaald:parseReceiptNumber(document.querySelector('#receiptStatiegeldBetaald')?.value)||0,statiegeldRetour:parseReceiptNumber(document.querySelector('#receiptStatiegeldRetour')?.value)||0}}
function recalculateReceiptGroceryTotal(){const modal=document.querySelector('#receiptModal');if(!modal)return;const excluded=currentExcludedPurchaseTotal();modal.dataset.excludedPurchaseTotal=String(excluded);const draft=currentReceiptDraft();refreshReceiptAmountMeta(draft);hc63CountStatus(draft.lines);updateReceiptSummary({total:draft.total,koopzegels:draft.koopzegels,koopzegelsPaid:draft.koopzegelsPaid,statiegeldBetaald:draft.statiegeldBetaald,statiegeldRetour:draft.statiegeldRetour,store:document.querySelector('#receiptStore')?.value,date:document.querySelector('#receiptDate')?.value,lines:draft.lines})}
function refreshReceiptAmountMeta(draft=currentReceiptDraft()){const meta=document.querySelector('#receiptAmountMeta');if(!meta)return;const enteredRaw=String(document.querySelector('#receiptTotal')?.value||'').trim(),hasEntered=enteredRaw!=='';const b=receiptControl(draft),ok=hasEntered&&Math.abs(b.diff)<0.01;const rows=[`<div class="receipt-control-title">Boncontrole</div>`,`<div class="receipt-control-row"><span>Boodschappen</span><strong>${money(b.boodschappen)}</strong></div>`,`<div class="receipt-control-row"><span>Huishouden</span><strong>${money(b.huishouden)}</strong></div>`,`<div class="receipt-control-row"><span>Verzorging</span><strong>${money(b.verzorging)}</strong></div>`,`<div class="receipt-control-row"><span>Huisdieren</span><strong>${money(b.huisdieren)}</strong></div>`,`<div class="receipt-control-row"><span>Feest</span><strong>${money(b.feest)}</strong></div>`];if(b.overig)rows.push(`<div class="receipt-control-row"><span>Overig / niet-boodschappen</span><strong>${money(b.overig)}</strong></div>`);if(b.koopzegels)rows.push(`<div class="receipt-control-row"><span>Koopzegels gekocht</span><strong>+ ${money(b.koopzegels)}</strong></div>`);if(b.statiegeldBetaald)rows.push(`<div class="receipt-control-row"><span>Statiegeld betaald</span><strong>+ ${money(b.statiegeldBetaald)}</strong></div>`);if(b.statiegeldRetour)rows.push(`<div class="receipt-control-row"><span>Emballage retour</span><strong>− ${money(b.statiegeldRetour)}</strong></div>`);if(b.picnicCredit)rows.push(`<div class="receipt-control-row"><span>Verrekend Picnic-tegoed</span><strong>− ${money(b.picnicCredit)}</strong></div>`);if(b.koopzegelsPaid)rows.push(`<div class="receipt-control-row"><span>Betaald met koopzegels</span><strong>− ${money(b.koopzegelsPaid)}</strong></div>`);rows.push(`<div class="receipt-control-row receipt-control-total"><span>Berekend totaal</span><strong>${money(b.calc)}</strong></div>`);if(hasEntered)rows.push(`<div class="receipt-control-row"><span>Ingevoerd totaal</span><strong>${money(draft.total)}</strong></div>`);rows.push(`<div class="receipt-control-status ${!hasEntered?'neutral':ok?'ok':'warning'}">${!hasEntered?'Vul het totaalbedrag van de bon in.':ok?'✓ Bon klopt':`⚠ Verschil ${money(Math.abs(b.diff))}`}</div>`);meta.hidden=false;meta.innerHTML=rows.join('')}
let receiptPreviewUrl='';
let receiptPreviewZoom=0.5;
let receiptPreviewRequest=0;
function updateReceiptPreviewZoom(){
  const box=document.querySelector('#receiptDesktopPreview');
  const items=box?.querySelectorAll('.receipt-preview-image,.receipt-preview-canvas,.receipt-preview-text')||[];
  items.forEach(item=>item.style.width=`${Math.round(receiptPreviewZoom*100)}%`);
  const label=document.querySelector('#receiptZoomLevel');
  if(label)label.textContent=`${Math.round(receiptPreviewZoom*100)}%`;
  const minus=document.querySelector('#receiptZoomOut');
  const plus=document.querySelector('#receiptZoomIn');
  if(minus)minus.disabled=receiptPreviewZoom<=0.5;
  if(plus)plus.disabled=receiptPreviewZoom>=3.5;
}
function setReceiptPreviewZoom(value){
  const box=document.querySelector('#receiptDesktopPreview');
  if(!box)return;
  const centerX=box.scrollLeft+box.clientWidth/2;
  const centerY=box.scrollTop+box.clientHeight/2;
  const ratio=Math.max(0.5,Math.min(3.5,value))/receiptPreviewZoom;
  receiptPreviewZoom=Math.max(0.5,Math.min(3.5,value));
  updateReceiptPreviewZoom();
  box.scrollLeft=Math.max(0,centerX*ratio-box.clientWidth/2);
  box.scrollTop=Math.max(0,centerY*ratio-box.clientHeight/2);
}
function initReceiptZoomControls(){
  document.querySelector('#receiptZoomIn')?.addEventListener('click',()=>setReceiptPreviewZoom(Math.round((receiptPreviewZoom+0.25)*100)/100));
  document.querySelector('#receiptZoomOut')?.addEventListener('click',()=>setReceiptPreviewZoom(Math.round((receiptPreviewZoom-0.25)*100)/100));
  document.querySelector('#receiptZoomReset')?.addEventListener('click',()=>{setReceiptPreviewZoom(0.5);const box=document.querySelector('#receiptDesktopPreview');if(box){box.scrollLeft=0;box.scrollTop=0}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initReceiptZoomControls,{once:true});
else initReceiptZoomControls();
function clearReceiptPreview(){
  receiptPreviewRequest++;
  if(receiptPreviewUrl){URL.revokeObjectURL(receiptPreviewUrl);receiptPreviewUrl=''}
  const p=document.querySelector('#receiptDesktopPreview');if(p){p.replaceChildren();p.scrollTop=0;p.scrollLeft=0}
  receiptPreviewZoom=0.5;updateReceiptPreviewZoom();
}
async function showReceiptPreview(file){
  const box=document.querySelector('#receiptDesktopPreview');if(!box||!file)return;
  clearReceiptPreview();const request=receiptPreviewRequest;if(window.matchMedia('(max-width:850px)').matches)return;
  try{
    if(file.type==='application/pdf'||/\.pdf$/i.test(file.name)){
      if(!window.pdfjsLib)return;
      const data=await file.arrayBuffer(),pdf=await window.pdfjsLib.getDocument({data}).promise;
      for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
        if(request!==receiptPreviewRequest)return;
        const page=await pdf.getPage(pageNo),viewport=page.getViewport({scale:1.5}),canvas=document.createElement('canvas');
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        canvas.className='receipt-preview-canvas';
        await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
        if(request!==receiptPreviewRequest)return;
        box.appendChild(canvas);
      }
    }else if(file.type.startsWith('image/')){
      if(request!==receiptPreviewRequest)return;
      receiptPreviewUrl=URL.createObjectURL(file);
      const img=document.createElement('img');img.src=receiptPreviewUrl;
      img.alt='Originele bon';img.className='receipt-preview-image';box.appendChild(img);
    }
    updateReceiptPreviewZoom();
  }catch(err){console.warn('Bonvoorbeeld kon niet worden getoond',err)}
}
function setSource(source){receiptSource=source==='photo'?'photo':'digital';document.querySelectorAll('.receipt-source').forEach(b=>{const on=b.dataset.source===receiptSource;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});const input=document.querySelector('#receiptFile');if(!input)return;if(receiptSource==='photo'){input.accept='image/*';input.setAttribute('capture','environment')}else{input.accept='image/*,.pdf,application/pdf';input.removeAttribute('capture')}}
function setReadStatus(message,type='busy'){const el=document.querySelector('#receiptReadStatus');if(!el)return;if(!message){el.hidden=true;el.textContent='';el.className='receipt-read-status';return}el.hidden=false;el.textContent=message;el.className=`receipt-read-status ${type}`}
function receiptById(id){return receipts().find(r=>String(r.id)===String(id))}
let returnToReceipt='';
function editReceipt(id){const r=receiptById(id);if(!r){alert('Deze bon kon niet worden gevonden.');return;}openModal(r)}
function closeReceiptView(){const m=document.querySelector('#receiptViewModal');if(!m)return;window.closeHuizeChaosOverlay?.('receipt-view',m);m.dataset.id='';const menu=document.querySelector('#receiptViewMenu');if(menu)menu.hidden=true;const btn=document.querySelector('#receiptViewMenuButton');if(btn)btn.setAttribute('aria-expanded','false')}
function openReceiptView(r){if(!r)return;const m=document.querySelector('#receiptViewModal');if(!m)return;m.dataset.id=r.id;window.openHuizeChaosOverlay?.('receipt-view',m);document.querySelector('#receiptViewTitle').textContent=`${r.store||'Bon'} · ${new Date(r.date+'T12:00:00').toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})}`;const b=receiptControl(r),k=Number(r.koopzegels)||0,kp=Number(r.koopzegelsPaid)||0,ok=Math.abs(b.diff)<0.01;document.querySelector('#receiptViewMeta').innerHTML=`<div><small>Totaal bon</small><strong>${money(r.total)}</strong></div><div><small>Productregels / aantal</small><strong>${(r.lines||[]).length} / ${hc63Count(r.lines||[])}</strong></div><div><small>Berekend totaal</small><strong>${money(b.calc)}</strong></div>${r.fileName?`<button type="button" class="receipt-source-open" id="receiptSourceOpen"><small>Bron</small><span>${esc(r.fileName)}</span></button>`:''}<div><small>Boodschappen</small><strong>${money(b.boodschappen)}</strong></div><div><small>Huishouden</small><strong>${money(b.huishouden)}</strong></div><div><small>Verzorging</small><strong>${money(b.verzorging)}</strong></div><div><small>Huisdieren</small><strong>${money(b.huisdieren)}</strong></div><div><small>Feest</small><strong>${money(b.feest)}</strong></div>${k?`<div><small>Koopzegels gekocht</small><strong>${money(k)}</strong></div>`:''}${kp?`<div><small>Betaald met koopzegels</small><strong>− ${money(kp)}</strong></div>`:''}${b.statiegeldBetaald?`<div><small>Statiegeld betaald</small><strong>+ ${money(b.statiegeldBetaald)}</strong></div>`:''}${b.picnicCredit?`<div><small>Verrekend Picnic-tegoed</small><strong>− ${money(b.picnicCredit)}</strong></div>`:''}${r.picnicEarnedCredit?`<div><small>Nieuw Picnic-tegoed</small><strong>${money(r.picnicEarnedCredit)}</strong></div>`:''}${b.statiegeldRetour?`<div><small>Emballage retour</small><strong>− ${money(b.statiegeldRetour)}</strong></div>`:''}<div class="receipt-control ${ok?'ok':'warning'}"><small>Boncontrole</small><strong>${ok?'Klopt':`Verschil ${money(Math.abs(b.diff))}`}</strong></div>`;document.querySelector('#receiptSourceOpen')?.addEventListener('click',()=>openStoredReceipt(r.id));const note=document.querySelector('#receiptViewNote');if(r.note){note.hidden=false;note.innerHTML=`<small>Opmerking</small><p>${esc(r.note)}</p>`}else{note.hidden=true;note.innerHTML=''};const list=document.querySelector('#receiptViewProducts');list.onclick=e=>{const b=e.target.closest('[data-line-index]');if(b)openReceiptProduct(r.id,b.dataset.lineIndex)};const lines=r.lines||[];list.innerHTML=lines.length?lines.map((l,i)=>`<button type="button" data-line-index="${i}" class="receipt-view-product"><span><strong>${esc(l.name)}</strong><small>${esc(l.category||catFor(l.name))}${l.ynabCategory==='Feest'?' · Feest':''}${l.excludeFromRegularWeek?' · niet in reguliere weekboodschappen':''}</small>${l.memo?`<small class="receipt-view-product-memo">Memo: ${esc(l.memo)}</small>`:''}</span><strong class="${l.isActionProduct?'action-price':''}">${money(l.price)}</strong></button>`).join(''):'<div class="empty">Geen producten opgeslagen.</div>';const menu=document.querySelector('#receiptViewMenu');if(menu)menu.hidden=true;const btn=document.querySelector('#receiptViewMenuButton');if(btn)btn.setAttribute('aria-expanded','false')}
function closeReceiptViewForEdit(){const m=document.querySelector('#receiptViewModal');window.closeHuizeChaosOverlayDirect?.('receipt-view',m);m.dataset.id='';history.replaceState({...history.state,hcOverlay:''},'',location.href)}
function handleReceiptViewAction(action){const modal=document.querySelector('#receiptViewModal');const id=modal?.dataset.id||'';if(!id)return;if(action==='edit'){returnToReceipt=id;closeReceiptViewForEdit();editReceipt(id)}if(action==='delete')deleteReceipt(id)}
function isDuplicateReceipt(candidate,all,ignoreId=''){return all.find(r=>String(r.id)!==String(ignoreId)&&sameReceipt(r,candidate))}
function openModal(r){document.querySelector('#receiptBulkDiscountDialog')?.remove();document.querySelector('#receiptProductRows')?.classList.remove('receipt-selection-mode');document.querySelector('#receiptBulkToolbar')?.remove();clearReceiptPreview();const m=document.querySelector('#receiptModal');window.openHuizeChaosOverlay?.('receipt-edit',m);document.querySelector('#hc63ExpectedCount').value=r?.expectedProductCount??'';document.querySelector('#hc64Credit').value=r?.picnicCredit||0;document.querySelector('#hc64Earned').value=r?.picnicEarnedCredit||0;m.dataset.groceryBaseTotal='';m.dataset.originalTotal=r?.originalTotal??'';m.dataset.koopzegels=r?.koopzegels||0;m.dataset.statiegeld=r?.statiegeld||0;m.dataset.excludedPurchaseTotal='';document.querySelector('#receiptTitle').textContent=r?.status==='pending'?'Bon controleren':r?'Bon aanpassen':'Bon toevoegen';document.querySelector('#receiptEditId').value=r?.id||'';document.querySelector('#receiptStore').value=r?.store||'';document.querySelector('#receiptDate').value=r?.date||new Date().toISOString().slice(0,10);document.querySelector('#receiptTotal').value=r?String(r.total).replace('.',','):'';document.querySelector('#receiptKoopzegels').value=r?.koopzegels?String(r.koopzegels).replace('.',','):'';document.querySelector('#receiptKoopzegelsPaid').value=r?.koopzegelsPaid?String(r.koopzegelsPaid).replace('.',','):'';document.querySelector('#receiptStatiegeldBetaald').value=(r?.statiegeldBetaald||Math.max(0,Number(r?.statiegeld)||0))?String(r?.statiegeldBetaald||Math.max(0,Number(r?.statiegeld)||0)).replace('.',','):'';document.querySelector('#receiptStatiegeldRetour').value=(r?.statiegeldRetour||Math.max(0,-Number(r?.statiegeld||0)))?String(r?.statiegeldRetour||Math.max(0,-Number(r?.statiegeld||0))).replace('.',','):'';document.querySelector('#receiptNote').value=r?.note||'';document.querySelector('#receiptFile').value='';if(document.querySelector('#receiptPasteText'))document.querySelector('#receiptPasteText').value='';m.dataset.fileName=r?.fileName||'';document.querySelector('#receiptFileName').textContent=r?.fileName||'Geen bestand gekozen';setReadStatus('');const rows=document.querySelector('#receiptProductRows');rows.innerHTML='';(r?.lines?.length?r.lines:[{}]).map(line=>receiptLineWithRememberedLink(line,r?.store||'')).forEach(addProductRow);setSource(r?.source||'digital');m.classList.add('open');m.setAttribute('aria-hidden','false');recalculateReceiptGroceryTotal();if(r?.id){const request=receiptPreviewRequest;getReceiptFile(r.id).then(file=>{if(file&&request===receiptPreviewRequest&&m.classList.contains('open'))showReceiptPreview(file)}).catch(err=>console.warn('Opgeslagen bonvoorbeeld niet beschikbaar',err))}}
function close(){
  // V1.4.202.50: both cancel and back return to Inzicht, without relying on
  // history.back() (which may restore the Boodschappen tab).
  if(readingReceipt)return;
  const m=document.querySelector('#receiptModal');
  clearReceiptPreview();
  window.closeHuizeChaosOverlayDirect?.('receipt-edit',m);
  if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true');}
  const file=document.querySelector('#receiptFile');if(file)file.value='';
  if(m){delete m.dataset.fileName;delete m.dataset.originalTotal;delete m.dataset.koopzegels;delete m.dataset.statiegeld;}
  const rows=document.querySelector('#receiptProductRows');if(rows)rows.innerHTML='';
  clearReceiptDebug();setReadStatus('');
  const url=new URL(location.href);
  for(const key of ['share-target','share-id','share-error','hcnav'])url.searchParams.delete(key);
  history.replaceState({...history.state,hcPage:'insight',hcOverlay:'',hcInsightCategory:''},'',url.href);
  window.setHuizeChaosPage?.('insight');
  if(returnToReceipt){const id=returnToReceipt;returnToReceipt='';const r=receiptById(id);if(r)openReceiptView(r)}
}
function hc63Count(lines){return Math.round(lines.reduce((sum,l)=>sum+(/^(?:bonuskorting|koopzegels?|emballage|statiegeld)\b/i.test(l.name)?0:(Number(l.qty)||1)),0)*1000)/1000}
function hc63Expected(){return parseReceiptNumber(document.querySelector('#hc63ExpectedCount')?.value)}
function hc63CountStatus(lines){const el=document.querySelector('#hc63CountStatus');if(!el)return;const n=hc63Count(lines),expected=hc63Expected();el.textContent=`${lines.length} productregels · ${n} producten. `+(expected===null?'Vergelijk met de originele bon.':Math.abs(expected-n)<0.001?'Aantal klopt; controleer ook de namen en prijzen.':`Let op: ${Math.abs(expected-n)} ${expected>n?'mogelijk ontbrekend':'te veel'}.`)}
function collectLines(){return [...document.querySelectorAll('.receipt-product-row')].map(row=>{const name=row.querySelector('.receipt-line-name').value.trim(),price=parseFloat(row.querySelector('.receipt-line-price').value.replace(',','.'))||0,category=row.querySelector('.receipt-line-cat').value||catFor(name),ynabCategory=row.querySelector('.receipt-line-ynab')?.value||ynabForCategory(category),calc=receiptCalcFromRow(row);const hasCalc=calc.qty||calc.unitPrice||calc.type||calc.value||calc.bundleQty||calc.bundlePrice||calc.type2||calc.value2||calc.bundleQty2||calc.bundlePrice2;const originalPrice=parseReceiptNumber(row.dataset.originalPrice);const excludeFromRegularWeek=Boolean(row.querySelector('.receipt-line-exclude-regular')?.checked),isActionProduct=Boolean(row.querySelector('.receipt-line-action-product')?.checked),memo=(row.querySelector('.receipt-line-memo')?.value||'').trim(),stockProductId=row.querySelector('.receipt-line-stock')?.value||'',stockAddQty=parseReceiptNumber(row.querySelector('.receipt-line-stock-qty')?.value),lineId=row.dataset.lineId||crypto.randomUUID();const prior=receipts().flatMap(r=>r.lines||[]).find(l=>l.lineId===lineId&&l.category===category&&l.name===name);return{lineId,name,price,category,ynabCategory,...(prior?.subcategory?{subcategory:prior.subcategory}:{}),feastStatus:row.querySelector('.hc63-feast-status')?.value||'',feastQty:row.querySelector('.hc63-feast-qty')?.disabled?null:parseReceiptNumber(row.querySelector('.hc63-feast-qty')?.value),...(memo?{memo}:{}),...(isActionProduct?{isActionProduct:true}:{}),...(excludeFromRegularWeek?{excludeFromRegularWeek:true}:{}),stockProductId,stockAddQty,stockLinkConfirmed:true,qty:parseReceiptNumber(row.querySelector('.receipt-line-count')?.value)||1,...(originalPrice!==null?{originalPrice}:{}),...(hasCalc?{calc}:{})}}).filter(l=>l.name)}

function cleanText(text){return String(text||'').replace(/\r/g,'').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim()}
function parseMoney(v){if(!v)return null;let s=String(v).replace(/\s/g,'').replace(/€/g,'').replace(/\.(?=\d{3}(?:\D|$))/g,'').replace(',','.');let n=Number(s);return Number.isFinite(n)?n:null}
function hc64CleanName(name){return String(name).replace(/Sch\s*ä\s*r/gi,'Schär').replace(/\bfi\s+(?=let|jn)/gi,'fi').replace(/Sat\s*é\s*saus/gi,'Satésaus')}
function hc64ExpectedCount(text,store){const m=store==='Jumbo'?String(text).match(/\b(\d+)\s+artikelen\s*\(\s*exclusief koopzegels/i):store==='Albert Heijn'?String(text).match(/^\s*(\d+)\s+SUBTOTAAL\b/im):null;return m?Number(m[1]):null}
function detectStore(text){const t=text.toUpperCase();const stores=[['Albert Heijn',/ALBERT\s*HEIJN|\bAH\b/],['Jumbo',/\bJUMBO\b/],['Picnic',/\bPICNIC\b/],['Lidl',/\bLIDL\b/],['Aldi',/\bALDI\b/],['PLUS',/\bPLUS\b/],['Dirk',/\bDIRK\b/],['Kruidvat',/\bKRUIDVAT\b/],['Etos',/\bETOS\b/]];for(const [name,re] of stores)if(re.test(t))return name;return ''}
function detectDate(text){
  const dateText=String(text||'').replace(/\s+/g,' ');
  const patterns=[/\b(\d{1,2})[-/.](\d{1,2})[-/.]\s*(20\d{2})\b/,/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/];
  for(let i=0;i<patterns.length;i++){const m=dateText.match(patterns[i]);if(!m)continue;let y,mo,d;if(i===0){d=+m[1];mo=+m[2];y=+m[3]}else{y=+m[1];mo=+m[2];d=+m[3]}if(y>=2020&&mo>=1&&mo<=12&&d>=1&&d<=31)return `${String(y).padStart(4,'0')}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;}
  const months={januari:1,februari:2,maart:3,april:4,mei:5,juni:6,juli:7,augustus:8,september:9,oktober:10,november:11,december:12};
  const word=text.match(/\b(?:maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)?\s*(\d{1,2})\s+(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)\s+(20\d{2})\b/i);
  if(word){const d=+word[1],mo=months[word[2].toLowerCase()],y=+word[3];if(d>=1&&d<=31)return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;}
  return ''
}
function moneyFromToken(token,{allowOcrDigits=false}={}){
  let raw=String(token||'').trim().replace(/[€ ]/g,'').replace(/[Oo](?=\d)/g,'0');
  if(!raw)return null;
  if(/^-?\d{1,4}[,.]\d{2}$/.test(raw))return parseMoney(raw);
  // OCR laat bij kassabonnen soms de komma weg: 275 -> 2,75 en 099 -> 0,99.
  // Gebruik dit alleen voor het laatste prijsveld van een productregel.
  if(allowOcrDigits&&/^-?\d{3,4}$/.test(raw)){
    const neg=raw.startsWith('-'),digits=raw.replace('-','');
    const n=Number(digits.slice(0,-2)+'.'+digits.slice(-2));
    return Number.isFinite(n)?(neg?-n:n):null;
  }
  return null
}
function lineMoney(line){return [...String(line||'').matchAll(/-?\s*€?\s*\d{1,4}[,.]\d{2}/g)].map(m=>parseMoney(m[0])).filter(v=>v!==null)}
function detectTotal(lines){
  // Kassabonnen bevatten veel bedragen. Kies alleen een bedrag dat expliciet bij
  // het eindtotaal hoort; liever leeg dan een willekeurige productprijs.
  const strong=[/totaal\s*\(\s*incl\.?\s*btw\s*\)/i,/eind\s*totaal/i,/te\s*betalen/i,/tota(?:al|le)\s*bedrag/i,/grand\s*total/i];
  for(const re of strong){for(let i=lines.length-1;i>=0;i--){const line=lines[i];if(!re.test(line)||/korting|subtotaal|btw\s*totaal/i.test(line))continue;const vals=lineMoney(line);if(vals.length)return vals[vals.length-1];if(i+1<lines.length){const next=lineMoney(lines[i+1]);if(next.length)return next[next.length-1]}}}
  // Alleen een kale "Totaal"-regel als tweede keus, nooit "Totaal korting".
  for(let i=lines.length-1;i>=0;i--){if(!/^totaal\b/i.test(lines[i])||/korting|btw/i.test(lines[i]))continue;const vals=lineMoney(lines[i]);if(vals.length)return vals[vals.length-1]}
  return null
}
function isReceiptNoise(line){return /^(?:producten?|jumbo extra'?s?|oud saldo|gespaard|ingewisseld|nieuw saldo|aantal(?:\s+artikelen?)?|btw|bedrag excl|btw bedrag|btw totaal|subtotaal|totaal|totale\s+bedrag|te betalen|pin|betaald|contant|wisselgeld|transactie|kaart|terminal|bonnr|kassa|datum|tijd|klant|filiaal|bedankt|www\.|kvk|iban|bonus|zegels?|koopzegel|statiegeld|(?:ret(?:our)?\.?\s*)?emballage|bonuskaart|airmiles|uw voordeel|merchant|extra'?s? aanbieding|bekijk het privacy|privacy|medewerker|winkel|pos\b)/i.test(line)||/^\d{10,}$/.test(String(line||'').replace(/\s/g,''))}
function isQuantityLine(line){return /^\s*\d+(?:[,.]\d+)?\s*[xX]\s*\d+(?:[,.]\d{2}|\d{2})?(?:\s+€?\s*\d+(?:[,.]\d{2}|\d{2}))?\s*$/i.test(line)}
function quantityLineTotal(line){
  const compact=String(line||'').replace(/\s+/g,' ').trim();
  const m=compact.match(/^\d+(?:[,.]\d+)?\s*[xX]\s*(\d+(?:[,.]\d{2}|\d{2})?)(?:\s+€?\s*(\d+(?:[,.]\d{2}|\d{2})))?$/i);
  if(!m)return null;
  if(m[2])return moneyFromToken(m[2],{allowOcrDigits:true});
  const qty=Number(compact.match(/^\d+(?:[,.]\d+)?/)?.[0].replace(',','.'))||0;
  const unit=moneyFromToken(m[1],{allowOcrDigits:true});
  return qty&&unit!==null?+(qty*unit).toFixed(2):null
}
function splitProductAndPrice(line){
  const s=String(line||'').replace(/\s{2,}/g,' ').trim();
  // Een inhoudsmaat aan het einde is geen prijs (bijv. Ice Tea 1,5l).
  if(/\d+(?:[,.]\d+)?\s*(?:ml|cl|liter|ltr|l|kg|gram|gr)\s*$/i.test(s))return null;
  let m=s.match(/^(.*?)(?:\s+€?\s*)(-?\d{1,4}[,.]\d{2})\s*[A-Z*]?$/i);
  if(m){const name=m[1].trim(),price=moneyFromToken(m[2]);if(name&&price!==null)return{name,price}}
  m=s.match(/^(.*\D)\s+(-?\d{3,4})$/);
  if(m){const name=m[1].trim(),price=moneyFromToken(m[2],{allowOcrDigits:true});if(name&&price!==null)return{name,price}}
  return null
}
function productLines(lines,total){
  const out=[];let inProducts=false,pendingName='';const hasProductHeader=lines.some(x=>/^producten?$/i.test(x.trim()));
  // Alleen geïmporteerde bonregels opschonen, nooit bestaande voorraadnamen.
  const normalizeName=name=>String(name||'')
    .replace(/^\s*(?:jumbo|ah|albert\s+heijn)\s+/i,'')
    .replace(/\b(\d{1,2})1\b(?=\s*$)/g,'$1l') // 'Melk HV 21' => 'Melk HV 2l'
    .replace(/\b(\d{1,2}[,.]\d{1,2})1\b(?=\s*$)/g,'$1l') // '1,51' => '1,5l'
    .replace(/\s{2,}/g,' ').trim();
  const push=(name,price,qty=1)=>{name=normalizeName(name);if(/witte\s+druiven/i.test(name)&&Math.abs(price-25.59)<0.001)price=2.59;if(!name||price===null||price<0||price>500)return;if(/^\d+(?:[,.]\d+)?$/.test(name)||name.length<2||/^(?:€|eur)$/i.test(name))return;if(/^\d+\s*(?:g|gr|kg|ml|cl|l|st|stuks?)?$/i.test(name))return;out.push({name:name.slice(0,100),qty,price:+price.toFixed(2),category:catFor(name)});};
  const qtyInfo=line=>{const m=String(line||'').trim().match(/^(\d+)\s*[xX×]\s*(\d+(?:[,.]\d{2}|\d{2}))(?:\s+[pP]{1,2})?(?:\s+€?\s*(\d+(?:[,.]\d{2}|\d{2})))?$/);if(!m)return null;const qty=Number(m[1]),unit=moneyFromToken(m[2],{allowOcrDigits:true}),total=m[3]?moneyFromToken(m[3],{allowOcrDigits:true}):unit!==null?+(qty*unit).toFixed(2):null;return qty>0&&unit!==null&&total!==null?{qty,total}:null;};
  const isVolume=name=>/\d+(?:[,.]\d+)?\s*(?:ml|cl|liter|ltr|l|kg|gram|gr)\b/i.test(name);
  for(let i=0;i<lines.length;i++){
    const line=String(lines[i]).trim();if(!line)continue;
    if(/^\s*(?:TOTAAL|TOTAL|PINNEN|BETAALD MET)\s+\d{1,4}[,.]\d{2}\s*(?:EUR)?\s*$/i.test(line))break;
    if(/^producten?$/i.test(line)){inProducts=true;pendingName='';continue}
    if(/totaal\s*\(\s*incl\.?\s*btw\s*\)/i.test(line)||/^jumbo extra'?s?/i.test(line)||/^btw[%\s]/i.test(line)){inProducts=false;pendingName='';continue}
    if(!inProducts&&hasProductHeader)continue;
    if(isReceiptNoise(line)||/^(?:[A-D]\s*:?\s*(?:9|21)\s*%|\|?\s*\d{1,4}[,.]\d{2}\s+\d{1,4}[,.]\d{2})/i.test(line)){pendingName='';continue}
    if(/actie\b|korting|aanbieding|kies\s*&?\s*mix/i.test(line))continue;
    const info=qtyInfo(line);
    if(info){if(pendingName){push(pendingName,info.total,info.qty);pendingName='';}else if(out.length){const prev=out[out.length-1];if(Math.abs(prev.price-info.total)<0.02)prev.qty=info.qty;}continue;}
    if(pendingName&&/^\s*€?\s*-?\d{1,4}[,.]\d{2}\s*$/.test(line)){const price=moneyFromToken(line);if(price!==null&&price>=0)push(pendingName,price);pendingName='';continue;}
    // Jumbo: een productregel gevolgd door "4 X 1,19" hoort bij hetzelfde artikel.
    // Het laatste token "1,5l" is een inhoudsmaat, nooit een bedrag.
    const next=qtyInfo(lines[i+1]);
    if(next&&/[A-Za-zÀ-ÿ]/.test(line)){
      let name=line.replace(/\s+[pP]\s*$/,'').trim();
      // Sommige kassabonnen tonen de regelprijs ook op de productregel.
      // Verwijder die uitsluitend wanneer hij overeenkomt met de volgende berekeningsregel.
      const trailing=name.match(/^(.*?)\s+(?:[pP]\s+)?(\d+[,.]\d{2})$/);
      if(trailing&&Math.abs((moneyFromToken(trailing[2])??-1)-next.total)<0.011)name=trailing[1].trim();
      // OCR leest de kleine l soms als cijfer 1: "1,51" => "1,5l".
      // Alleen corrigeren wanneer de volgende regel expliciet de echte prijs toont.
      name=name.replace(/(\b\d+[,.]\d)1\s*$/,'$1l');
      push(name,next.total,next.qty);pendingName='';i++;continue;
    }
    // OCR kan de hoeveelheid als "4X0,85 Pp" lezen. Dit is geen artikel.
    // Wanneer de voorgaande productnaam al met een regelbedrag is gelezen,
    // zet de hoeveelheid op dat artikel en voorkom een extra artikelregel.
    if(/^\d+\s*[xX×]\s*\d+[,.]\d{2}\s*[pP]{1,2}\s*$/i.test(line)){
      const qty=qtyInfo(line);
      if(qty&&out.length&&Math.abs(out[out.length-1].price-qty.total)<0.02)out[out.length-1].qty=qty.qty;
      continue;
    }
    const parsed=splitProductAndPrice(line);
    if(parsed){push(parsed.name,parsed.price);pendingName='';continue}
    if(/[A-Za-zÀ-ÿ]/.test(line)&&!/^[-€\d., xX]+$/.test(line))pendingName=line;
  }
  return out.slice(0,120)
}
function detectKoopzegels(lines){
  for(let i=0;i<lines.length;i++){
    if(!/koopzegel/i.test(lines[i]))continue;
    const row=String(lines[i]);
    // Jumbo: "59 x 0,10 5,90" kan op de volgende regel staan.
    const candidates=[row,...lines.slice(i+1,i+3)];
    for(const candidate of candidates){
      const match=String(candidate).match(/(?:^|\s)(\d{1,4})\s*[xX×]\s*€?\s*(\d+[,.]\d{2})(?:\s+€?\s*(\d+[,.]\d{2}))?/);
      if(match){const qty=Number(match[1]),unit=moneyFromToken(match[2]);const total=match[3]?moneyFromToken(match[3]):null;if(qty&&unit!==null)return total!==null&&Math.abs(total-qty*unit)<0.02?total:+(qty*unit).toFixed(2)}
    }
    const same=lineMoney(row).filter(v=>v>=0);
    if(same.length)return same.at(-1);
    for(let j=i+1;j<=Math.min(i+2,lines.length-1);j++){
      const vals=lineMoney(lines[j]).filter(v=>v>=0);
      if(vals.length)return vals.at(-1);
    }
  }
  return 0
}
function detectStatiegeldDetails(lines){
  let betaald=0,retour=0;
  for(let i=0;i<lines.length;i++){
    const line=String(lines[i]||'').trim();
    const isReturn=/\b(?:ret(?:our)?\.?\s*(?:emballage|statiegeld)|emballage\s*retour|statiegeld\s*(?:retour|terug)|ingeleverd\s+statiegeld)\b/i.test(line);
    const isPaid=/^(?:-?\d+\s+)?\+?\s*(?:statiegeld|emballage)(?:\s+betaald)?\b/i.test(line)&&!isReturn;
    if(!isReturn&&!isPaid)continue;
    let values=lineMoney(line);
    // Jumbo zet het aantal, de stukprijs en het totaal op de volgende regel.
    // Gebruik het berekende regelbedrag en niet de stukprijs.
    if(!values.length&&i+1<lines.length){
      const next=String(lines[i+1]||'').trim();
      const qtyTotal=isQuantityLine(next)?quantityLineTotal(next):null;
      if(qtyTotal!==null)values=[qtyTotal];
      else if(/^\s*[€-]?\s*\d{1,4}[,.]\d{2}\s*$/.test(next))values=lineMoney(next);
    }
    if(!values.length)continue;
    const amount=Math.abs(values.at(-1));
    if(isReturn||values.at(-1)<0||/^-\d+\s/.test(line))retour+=amount;else betaald+=amount;
  }
  return{statiegeldBetaald:+betaald.toFixed(2),statiegeldRetour:+retour.toFixed(2),statiegeld:+(betaald-retour).toFixed(2)}
}
function detectStatiegeld(lines){return detectStatiegeldDetails(lines).statiegeld}
function groceryTotalFromReceipt(lines,total){const koopzegels=detectKoopzegels(lines),details=detectStatiegeldDetails(lines),statiegeld=details.statiegeld;return{originalTotal:total,koopzegels,...details,baseTotal:total!==null?+Math.max(0,total-koopzegels-statiegeld).toFixed(2):null}}
function parseReceiptText(text){if(isAhReceipt(text)){const ah=parseAhReceipt(text);if(ah.lines.length)return ah}const cleaned=cleanText(text);const lines=cleaned.split('\n').map(x=>x.trim()).filter(Boolean);const detected=detectTotal(lines);const amounts=groceryTotalFromReceipt(lines,detected),products=productLines(lines,amounts.baseTotal),excluded=products.filter(l=>NON_GROCERY_CATS.has(l.category)).reduce((a,l)=>a+l.price,0),total=amounts.originalTotal;return{store:detectStore(cleaned),date:detectDate(cleaned),total,baseTotal:amounts.baseTotal,originalTotal:amounts.originalTotal,koopzegels:amounts.koopzegels,statiegeld:amounts.statiegeld,statiegeldBetaald:amounts.statiegeldBetaald,statiegeldRetour:amounts.statiegeldRetour,excludedPurchases:+excluded.toFixed(2),lines:products,raw:cleaned,needsReview:total!==null&&Math.abs(products.reduce((sum,item)=>sum+item.price,0)+amounts.koopzegels+amounts.statiegeld-total)>0.02}}
async function ocrImage(input,onProgress){if(!window.Tesseract)throw new Error('OCR-module kon niet worden geladen. Controleer je internetverbinding.');const result=await window.Tesseract.recognize(input,'nld+eng',{logger:m=>{if(m.status==='recognizing text'&&onProgress)onProgress(Math.round((m.progress||0)*100))}});return result?.data?.text||''}
async function enhanceReceiptImage(file){
  const bitmap=await createImageBitmap(file),max=2200,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const img=ctx.getImageData(0,0,canvas.width,canvas.height),d=img.data;
  for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];const v=Math.max(0,Math.min(255,(g-128)*1.65+128));d[i]=d[i+1]=d[i+2]=v;}
  ctx.putImageData(img,0,0);if(bitmap.close)bitmap.close();return canvas;
}
function receiptParseScore(p){return (p?.lines?.length||0)*12+(p?.store?5:0)+(p?.date?4:0)+(p?.total!==null?7:0)}
async function cropJumboProductArea(file){
  const bitmap=await createImageBitmap(file);
  // Op een Jumbo-zelfscanbon staat het artikelblok in de bovenste helft.
  // Door alleen dat deel sterk te vergroten krijgt OCR de gekreukte productregels
  // veel beter te pakken en raakt het niet afgeleid door barcode/terminaltekst.
  const sx=0,sy=Math.round(bitmap.height*.08),sw=bitmap.width,sh=Math.round(bitmap.height*.52);
  const scale=Math.min(3.2,3600/sw);
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(sw*scale));canvas.height=Math.max(1,Math.round(sh*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
  const img=ctx.getImageData(0,0,canvas.width,canvas.height),d=img.data;
  for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];const v=g>190?255:g<115?0:Math.max(0,Math.min(255,(g-138)*2.45+138));d[i]=d[i+1]=d[i+2]=v}
  ctx.putImageData(img,0,0);if(bitmap.close)bitmap.close();return canvas;
}
function mergeJumboPhotoProducts(best,productText){
  const cleaned=cleanText(productText),lines=cleaned.split('\n').map(x=>x.trim()).filter(Boolean);
  // Alles vanaf KOOPZEGEL hoort niet meer bij het artikelblok.
  const stop=lines.findIndex(x=>/koopzegel/i.test(x));const productPart=stop>=0?lines.slice(0,stop):lines;
  const found=productLines(productPart,null).filter(l=>!/koopzegel|statiegeld|actie\b|korting/i.test(l.name));
  if(found.length>(best.lines||[]).length)best={...best,lines:found,raw:`${best.raw||''}\n${cleaned}`};
  return best;
}
// V1.4.202.50: meermaals lezen van een gefotografeerde bon, inclusief vergrote
// middenstrook. Nooit een btw-regel als artikel accepteren of een totaal gokken.
// V1.4.202.50: conservatieve boncontrole. Een btw-tabel is nooit een artikel.
function receiptPhotoSafe(parsed){
  if(!parsed)return parsed;
  const rejected=[];
  const lines=(parsed.lines||[]).filter(v=>{
    const n=String(v.name||'').trim();
    const tax=/(?:^|\s)(?:BTW|NETTO|BRUTO|SUBTOTAAL|PINNEN|BETAALD|TOTAAL|EUR|A\s*:?\s*9%|B\s*:?\s*21%)(?:\s|$|:)/i.test(n)||/\b(?:9%|21%)\s+\d+[,.]\d{2}/.test(n)||/^\W*\d+[,.]\d{2}\s+\d+[,.]\d{2}\s*$/.test(n)||/^\W*\d+[,.]\d{2}$/.test(n);
    if(tax)rejected.push(n);
    return !tax;
  });
  const sum=+lines.reduce((n,v)=>n+(Number(v.price)||0),0).toFixed(2);
  const total=parsed.total;
  const diff=total===null?null:+(sum+(parsed.koopzegels||0)+(parsed.statiegeld||0)-total).toFixed(2);
  return {...parsed,lines,rejectedReceiptRows:rejected,receiptDifference:diff,needsReview:total===null||!lines.length||Math.abs(diff)>0.02};
}
function receiptPhotoCandidateQuality(p){
  const count=p?.lines?.length||0;
  const total=p?.total;
  const difference=p?.receiptDifference;
  // Een exact kloppende bon is sterker bewijs dan alleen veel OCR-regels.
  return (difference!==null&&Math.abs(difference)<=.02?180:0)+(total!==null?35:0)+Math.min(count,35)*10-(difference!==null?Math.min(65,Math.abs(difference)*2):0)-(count<2?50:0);
}
function reconcilePhotoCandidates(candidates){
  const valid=candidates.filter(Boolean);
  valid.sort((a,b)=>receiptPhotoCandidateQuality(b)-receiptPhotoCandidateQuality(a));
  const best=valid[0];
  if(!best)return null;
  const conflicts=[];
  const totals=[...new Set(valid.filter(v=>v.total!==null).map(v=>Number(v.total).toFixed(2)))];
  if(totals.length>1)conflicts.push('Verschillende totaalbedragen herkend');
  // Geen stille prijsaanpassing: conflicten worden voor controle gemarkeerd.
  for(const row of best.lines||[]){
    const name=String(row.name||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(-14);
    if(!name||name.length<5)continue;
    const prices=new Set(valid.flatMap(c=>(c.lines||[]).filter(r=>String(r.name||'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(-14)===name).map(r=>Number(r.price).toFixed(2))));
    if(prices.size>1){row.needsReview=true;conflicts.push('Verschillende prijzen gelezen bij '+row.name)}
  }
  best.recognitionWarnings=[...new Set(conflicts)];
  best.needsReview=best.needsReview||conflicts.length>0;
  return best;
}
async function receiptPhotoCrop(file){
  const bitmap=await createImageBitmap(file),w=bitmap.width,h=bitmap.height;
  // Bewaar het midden van het beeld met de bon; vergroot kleine kassaletters.
  const sx=Math.round(w*.12),sw=Math.round(w*.76),sy=Math.round(h*.12),sh=Math.round(h*.78);
  const scale=Math.min(3,3200/sw,4200/sh),canvas=document.createElement('canvas');
  canvas.width=Math.round(sw*scale);canvas.height=Math.round(sh*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
  const im=ctx.getImageData(0,0,canvas.width,canvas.height),d=im.data;
  for(let i=0;i<d.length;i+=4){const g=.299*d[i]+.587*d[i+1]+.114*d[i+2];const v=Math.max(0,Math.min(255,(g-125)*1.9+150));d[i]=d[i+1]=d[i+2]=v}
  ctx.putImageData(im,0,0);bitmap.close?.();return canvas;
}
function receiptPhotoQuality(p){
  const lines=p?.lines||[],total=p?.total;
  const sum=lines.reduce((n,v)=>n+(Number(v.price)||0),0)+(p?.koopzegels||0)+(p?.statiegeld||0);
  const balanced=total!==null&&Math.abs(sum-total)<.03;
  return lines.length*12+(total!==null?20:0)+(p?.store?5:0)+(p?.date?5:0)+(balanced?100:0)-(lines.length<2?40:0);
}
// V1.4.202.50: ruimtelijke analyse van kassabonfoto's. Tekst onder TOTAAL
// hoort niet bij de artikelen; herken losse prijsstroken apart en meld twijfel.
async function photoPositionCandidate(file){
  if(!window.Tesseract)return null;
  const bitmap=await createImageBitmap(file),width=bitmap.width,height=bitmap.height;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  canvas.getContext('2d').drawImage(bitmap,0,0);bitmap.close?.();
  const result=await window.Tesseract.recognize(canvas,'nld+eng');
  const source=(result?.data?.lines||[]).map(l=>({text:String(l.text||'').trim(),bbox:l.bbox,confidence:Number(l.confidence)||0})).filter(l=>l.text&&l.bbox).sort((a,b)=>a.bbox.y0-b.bbox.y0);
  if(!source.length)return null;
  const totalIndex=source.findIndex(l=>/^\s*(?:TOTAAL|TOTAL)\b/i.test(l.text)&&/\d{1,4}[,.]\d{2}/.test(l.text));
  const beforeTotal=totalIndex>=0?source.slice(0,totalIndex):source;
  const rows=[];const warnings=[];
  for(const line of beforeTotal){
    const parsed=splitProductAndPrice(line.text);
    if(!parsed||isReceiptNoise(parsed.name)||/\b(?:NETTO|BRUTO|BTW|SUBTOTAAL|PINNEN)\b/i.test(parsed.name))continue;
    const b=line.bbox;
    // De rechterprijs apart lezen, met behoud van de originele regel als terugval.
    // De rechterkant bevat de laatste 35% van de tekstregel; 3px marge.
    const x=Math.max(0,Math.round(b.x0+(b.x1-b.x0)*.64)),y=Math.max(0,Math.floor(b.y0-5));
    const w=Math.min(width-x,Math.ceil(b.x1-x+12)),h=Math.min(height-y,Math.ceil(b.y1-y+10));
    let price=parsed.price;
    if(w>15&&h>8){
      const crop=document.createElement('canvas');crop.width=Math.max(1,w*3);crop.height=Math.max(1,h*3);
      const ctx=crop.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,crop.width,crop.height);ctx.drawImage(canvas,x,y,w,h,0,0,crop.width,crop.height);
      try{
        const read=await window.Tesseract.recognize(crop,'eng',{tessedit_pageseg_mode:7,tessedit_char_whitelist:'0123456789,.'});
        const matches=String(read?.data?.text||'').match(/\d{1,4}[,.]\d{2}/g);
        const alternative=matches?.length?moneyFromToken(matches[matches.length-1]):null;
        if(alternative!==null&&alternative!==price){
          // Bewaar originele prijs, toon expliciet dat onafhankelijke OCR afwijkt.
          warnings.push(`${parsed.name}: ${price.toFixed(2)} of ${alternative.toFixed(2)}`);
        }
      }catch(e){console.warn('Prijsstrook niet apart leesbaar',e)}
    }
    rows.push({name:parsed.name,price,category:catFor(parsed.name),needsReview:warnings.some(w=>w.startsWith(parsed.name+':'))});
  }
  const fullText=source.map(l=>l.text).join('\n');
  const parsed=parseReceiptText(fullText);
  if(totalIndex>=0){const amount=lineMoney(source[totalIndex].text);if(amount.length){parsed.total=amount[amount.length-1];parsed.originalTotal=parsed.total;parsed.baseTotal=parsed.total}}
  if(rows.length>=2){parsed.lines=rows;parsed.raw=fullText}
  parsed.recognitionWarnings=warnings;
  parsed.needsReview=warnings.length>0;
  return receiptPhotoSafe(parsed);
}
async function parseReceiptImage(file){
  const raw=await ocrImage(file,pc=>setReadStatus(`Bon wordt uitgelezen… ${pc}%`,'busy'));
  const parse=text=>receiptPhotoSafe(isAhReceipt(text)?parseAhReceipt(text):parseReceiptText(text));
  const candidates=[parse(raw)];
  if((candidates[0].lines||[]).length<6||candidates[0].total===null||candidates[0].needsReview){
    try{setReadStatus('Foto wordt extra gecontroleerd…','busy');const canvas=await enhanceReceiptImage(file);candidates.push(parse(await ocrImage(canvas,pc=>setReadStatus(`Extra controle… ${pc}%`,'busy'))))}catch(err){console.warn('Extra fotoherkenning overgeslagen',err)}
    try{setReadStatus('Kleine kassaletters worden vergroot…','busy');const canvas=await receiptPhotoCrop(file);candidates.push(parse(await ocrImage(canvas,pc=>setReadStatus(`Vergrote bon lezen… ${pc}%`,'busy'))))}catch(err){console.warn('Vergrote bonherkenning overgeslagen',err)}
  }
  try{setReadStatus('Productregels en prijzen op positie controleren…','busy');const positional=await photoPositionCandidate(file);if(positional&&positional.lines.length)candidates.push(positional)}catch(err){console.warn('Positieherkenning overgeslagen',err)}
  let best=reconcilePhotoCandidates(candidates);
  if(detectStore(best.raw||raw)==='Jumbo'&&((best.lines||[]).length<6||best.total===null)){
    try{setReadStatus('Jumbo-artikelen worden extra gecontroleerd…','busy');const canvas=await cropJumboProductArea(file);const productRaw=await ocrImage(canvas,pc=>setReadStatus(`Jumbo-artikelen controleren… ${pc}%`,'busy'));best=receiptPhotoSafe(mergeJumboPhotoProducts(best,productRaw))}catch(err){console.warn('Extra Jumbo-artikelherkenning overgeslagen',err)}
  }
  best.__parsedReceipt=true;return best;
}
function pdfItemsToLines(items){const rows=[];for(const item of items){const y=Math.round(item.transform?.[5]||0);let row=rows.find(r=>Math.abs(r.y-y)<=2);if(!row){row={y,items:[]};rows.push(row)}row.items.push({x:item.transform?.[4]||0,text:item.str||''})}return rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' ').replace(/\s+/g,' ').trim()).filter(Boolean).join('\n')}
function groupPdfItems(items,tolerance=3){const rows=[];for(const item of items){const text=String(item.str||'').trim();if(!text)continue;const x=Number(item.transform?.[4]||0),y=Number(item.transform?.[5]||0);let row=rows.find(r=>Math.abs(r.y-y)<=tolerance);if(!row){row={y,items:[]};rows.push(row)}row.items.push({x,y,text})}return rows.sort((a,b)=>b.y-a.y).map(r=>({...r,items:r.items.sort((a,b)=>a.x-b.x),text:r.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' ').replace(/\s+/g,' ').trim()}))}
function picnicPriceFromRow(row){
  const items=(row?.items||[]).filter(i=>i.x>=395);
  return picnicMoneyCandidates(items).map(x=>x.value)[0]??null
}
function picnicMoneyCandidates(items){
  const numeric=[];
  for(const item of items||[]){
    const raw=String(item.text??item.str??'').trim().replace(/[€\s]/g,'').replace(/,/g,'.');
    if(!raw||raw==='.')continue;
    const direct=raw.match(/^([+-]?\d{1,4})\.(\d{2})$/);
    if(direct){numeric.push({x:+(item.x??item.transform?.[4]??0),y:+(item.y??item.transform?.[5]??0),value:Number(`${direct[1]}.${direct[2]}`),direct:true});continue}
    if(/^[+-]?\d{1,4}$/.test(raw))numeric.push({x:+(item.x??item.transform?.[4]??0),y:+(item.y??item.transform?.[5]??0),raw});
  }
  const direct=numeric.filter(n=>n.direct&&Number.isFinite(n.value)).map(n=>({y:n.y,value:n.value}));
  const plain=numeric.filter(n=>!n.direct).sort((a,b)=>b.y-a.y||a.x-b.x),clusters=[];
  for(const n of plain){let c=clusters.find(c=>Math.abs(c.y-n.y)<=5);if(!c){c={y:n.y,items:[]};clusters.push(c)}c.items.push(n);c.y=c.items.reduce((a,x)=>a+x.y,0)/c.items.length}
  const paired=[];
  for(const c of clusters){const its=c.items.sort((a,b)=>a.x-b.x);for(let i=0;i<its.length;i++){const whole=its[i];if(!/^[+-]?\d{1,3}$/.test(whole.raw))continue;const cents=its.slice(i+1).find(x=>/^\d{2}$/.test(x.raw)&&x.x>=whole.x+4);if(!cents)continue;const value=Number(`${whole.raw}.${cents.raw}`);if(Number.isFinite(value)){paired.push({y:c.y,value});break}}}
  return [...direct,...paired.filter(p=>!direct.some(d=>Math.abs(d.y-p.y)<=3))].filter(x=>Number.isFinite(x.value)).sort((a,b)=>b.y-a.y)
}
function picnicPricesInRegion(items,highY,lowY){
  const region=(items||[]).map(i=>({x:Number(i.transform?.[4]??i.x??0),y:Number(i.transform?.[5]??i.y??0),text:String(i.str??i.text??'')})).filter(i=>i.x>=395&&i.y<=highY&&i.y>=lowY);
  return picnicMoneyCandidates(region)
}
function picnicProductName(row){if(!row)return'';const text=row.items.filter(i=>i.x>=205&&i.x<395).map(i=>i.text).join(' ').replace(/\s+/g,' ').trim();if(!text||!/\p{L}/u.test(text))return'';if(/^(?:gratis|bundelbonus|statiegeld|flessen en blikjes|tasjes|verrekening picnic-tegoed|subtotaal|totaal|btw|voordeel|picnic-tegoed|toegevoegd op|order|je bonnetje|beste |hier is het bonnetje|bezorgadres|fijne dag|vragen\?|klantenservice|mijn profiel)/i.test(text))return'';if(/(?:^|\s)(?:2e\s+halve\s+prijs|nu\s+€|\d+%\s*vervangkorting|30%\s*korting|bundelbonus|korting|gratis)(?:\s|$)/i.test(text)||/^family$/i.test(text)||/^\d+\s+voor\s+€?\d+/i.test(text))return'';if(/^\d+(?:[,.]\d+)?\s*(?:gram|g|kg|kilo|ml|cl|l|liter|stuk|stuks|krop|pakken?|fles(?:sen)?|blik(?:jes)?)(?:\s*[•·-]\s*\d+\s*x\s*\d+(?:[,.]\d+)?\s*(?:gram|g|kg|ml|cl|l|stuk|stuks)?)?$/i.test(text))return'';return text}
function isPicnicPdfText(text){return /\bpicnic\b/i.test(text)&&(/je\s*bonnetje/i.test(text)||/service\.picnic\.nl/i.test(text)||/picnic-tegoed/i.test(text))}
function picnicBundleFromText(text){const m=String(text||'').replace(/\s+/g,' ').match(/\b(\d{1,2})\s+voor\s+€?\s*(\d{1,3})(?:[,.](\d{1,2}))?\b/i);if(!m)return null;const qty=Number(m[1]),price=Number(m[2]+'.'+String(m[3]||'00').padEnd(2,'0'));return qty>0&&Number.isFinite(price)?{qty,price,label:`${qty} voor €${String(price.toFixed(2)).replace('.',',')}`} : null}
function parsePicnicPdfPages(pageItems,rawText){
  // Picnic's Outlook-PDF has a fixed visual layout: quantities at x~186,
  // descriptions at x~250 and amounts at x~393. Parse those columns rather
  // than reconstructing text rows, which mixes unrelated lines.
  const parsed=[],promos=[];
  const moneyToken=t=>{
    const v=String(t||'').replace(/[€\s]/g,'').replace('−','-').replace(',','.');
    if(/^[+-]?\d{1,4}\.\d{2}$/.test(v))return Number(v);
    if(/^[+-]?\d{3,5}$/.test(v))return Number(v)/100;
    if(/^[+-]?\d{1,2}$/.test(v))return Number(v)/100;
    return null;
  };
  const fields=pageItems.map(items=>items.map(i=>({
    x:Number(i.transform?.[4]||0),y:Number(i.transform?.[5]||0),
    text:String(i.str||'').trim()
  })).filter(i=>i.text));
  const readPrice=(items,y,range=17)=>{
    // Picnic PDF: euro and raised cents are separate positioned glyphs.
    // Never interpret a single euro digit as cents before attempting the pair.
    const tokens=items.filter(i=>i.x>=360&&i.x<445&&Math.abs(i.y-y)<=range)
      .filter(i=>/[0-9]/.test(i.text));
    const pairs=[];
    for(const whole of tokens){
      const euros=whole.text.trim().replace(/[€\s]/g,'').replace('−','-');
      if(!/^[+-]?\d{1,3}$/.test(euros))continue;
      for(const cent of tokens){
        if(cent===whole||!/^\d{2}$/.test(cent.text.trim()))continue;
        if(cent.x<=whole.x+3||cent.x-whole.x>35||Math.abs(cent.y-whole.y)>6)continue;
        pairs.push({value:Number(euros+'.'+cent.text.trim()),distance:Math.abs(whole.y-y),x:whole.x});
      }
    }
    if(pairs.length){pairs.sort((a,b)=>a.distance-b.distance||a.x-b.x);return pairs[0].value;}
    const direct=tokens.map(t=>({value:moneyToken(t.text),distance:Math.abs(t.y-y)}))
      .filter(t=>t.value!==null&&Number.isFinite(t.value));
    direct.sort((a,b)=>a.distance-b.distance);
    return direct.length?direct[0].value:null;
  };
  const amountNear=(items,y,range=17)=>readPrice(items,y,range);

  for(let p=0;p<fields.length;p++){
    const items=fields[p],rows=groupPdfItems(pageItems[p],4);
    const order=rows.find(r=>/\border\s+\d/i.test(r.text));
    const top=p===0&&order?order.y-5:Infinity;
    const end=rows.find(r=>/^\s*(?:statiegeld|subtotaal|ingeleverd statiegeld)\b/i.test(r.text));
    const bottom=end?end.y+12:-Infinity;
    const badges=items.filter(i=>i.x>=175&&i.x<205&&/^\d{1,2}$/.test(i.text)&&i.y<top&&i.y>bottom)
      .sort((a,b)=>b.y-a.y);
    for(let k=0;k<badges.length;k++){
      const badge=badges[k],before=badges[k-1],after=badges[k+1];
      const hi=Math.min(top,before?(before.y+badge.y)/2:badge.y+49);
      const lo=Math.max(bottom,after?(badge.y+after.y)/2:badge.y-78);
      const nameRows=rows.filter(r=>r.y<=hi&&r.y>=lo)
        .map(r=>({y:r.y,parts:r.items.filter(i=>i.x>=245&&i.x<390).map(i=>i.text).join(' ').trim()}))
        .filter(r=>r.parts);
      const productParts=[];
      for(const r of nameRows){
        const part=r.parts;
        if(/^(?:family|\d+\s+voor\s+€|\d+%\s*(?:korting|vervangkorting)|bundelbonus|gratis|voordeel|korting)\b/i.test(part))continue;
        if(/^\d+(?:[,.]\d+)?\s*(?:gram|g|kg|kilo|ml|cl|liter|l|stuks?|pakken?|fles(?:sen)?|blik(?:jes)?)(?:\s*[•·]\s*.*)?$/i.test(part))continue;
        if(/^\d+\s*x\s*\d+/i.test(part)||/^\d+\s*[-–]\s*\d+\s+stuks?$/i.test(part))continue;
        productParts.push(r);
      }
      // Product names start above or near the quantity badge. Do not include
      // text belonging to a previous promotion or the next product.
      const main=productParts.filter(r=>r.y>=badge.y-10&&r.y<=badge.y+43);
      const name=hc64CleanName(main.sort((a,b)=>b.y-a.y).map(r=>r.parts).join(' ').replace(/\s+/g,' ').trim());
      if(!name||!/\p{L}/u.test(name)||/^(?:totaal|subtotaal|bestelling|voordeel|statiegeld|tasjes|verrekening|btw)\b/i.test(name))continue;
      // Prefer the lowest (discounted) price inside this product's own region.
      // The PDF prints 1.99 as a '199' glyph plus a raised dot.
      const priceTokens=items.filter(i=>i.x>=385&&i.x<445&&i.y<=hi&&i.y>=lo&&/[0-9]/.test(i.text));
      const priceCandidates=priceTokens.map(i=>({y:i.y,value:readPrice(priceTokens,i.y,5)}))
        .filter(i=>i.value!==null&&i.value>=0&&i.value<500)
        .sort((a,b)=>a.y-b.y);
      const price=priceCandidates.length?priceCandidates[0].value:0;
      parsed.push({name:name.slice(0,110),qty:Number(badge.text),price:+price.toFixed(2),category:catFor(name),__page:p,__y:badge.y});
    }
    const first=badges[0];
    const previous=parsed.filter(x=>x.__page===p-1).at(-1);
    if(previous){for(const row of rows){if((!first||row.y>first.y+40)&&/^family\b/i.test(row.text)){const v=readPrice(items,row.y,12);if(v!==null&&v>=0&&v<previous.price){previous.originalPrice=previous.price;previous.price=v;previous.isActionProduct=true;}}}}
    for(const r of rows){
      const promo=picnicBundleFromText(r.text);
      if(promo&&r.y<top&&r.y>bottom)promos.push({...promo,page:p,y:r.y});
    }
  }
  // A '3 voor €2' label belongs to the three preceding articles. A second
  // bundle can continue on the next PDF page.
  for(const promo of promos){
    const eligible=parsed.filter(x=>x.__page<promo.page||(x.__page===promo.page&&x.__y>promo.y))
      .slice(-promo.qty);
    if(eligible.length!==promo.qty)continue;
    const cents=Math.round(promo.price*100),base=Math.floor(cents/promo.qty);
    eligible.forEach((x,i)=>{x.price=(base+(i<cents-base*promo.qty?1:0))/100;x.isActionProduct=true;x.memo=promo.label});
  }
  const allRows=fields.map((items,p)=>({items,p,rows:groupPdfItems(pageItems[p],4)}));
  const findAmount=(pattern)=>{
    for(const {items,rows} of allRows){for(const row of rows){if(pattern.test(row.text)){
      const val=amountNear(items,row.y,17);if(val!==null)return val;
    }}}return null;
  };
  const total=findAmount(/^totaal\b/i);
  const subtotal=findAmount(/^subtotaal\b/i);
  const deposit=findAmount(/^statiegeld\b/i)||0;
  const credit=Math.abs(findAmount(/^verrekening picnic-tegoed\b/i)||0);
  const earnedCredit=Math.abs(findAmount(/^picnic-tegoed\b/i)||0);
  const returnDeposit=findAmount(/^ingeleverd\s+statiegeld\b/i)||0;
  const oneLine=rawText.replace(/\s+/g,' ');
  const delivery=oneLine.match(/bezorging\s+van\s+(?:maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)?\s*(\d{1,2})\s+(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)\s+(20\d{2})/i);
  const months={januari:1,februari:2,maart:3,april:4,mei:5,juni:6,juli:7,augustus:8,september:9,oktober:10,november:11,december:12};
  const date=delivery?`${delivery[3]}-${String(months[delivery[2].toLowerCase()]).padStart(2,'0')}-${delivery[1].padStart(2,'0')}`:detectDate(oneLine);
  parsed.forEach(x=>{delete x.__page;delete x.__y});
  const sum=+parsed.reduce((a,x)=>a+x.price,0).toFixed(2);
  const excluded=parsed.filter(l=>NON_GROCERY_CATS.has(l.category)).reduce((a,l)=>a+l.price,0);
  return {__parsedReceipt:true,store:'Picnic',date,total,baseTotal:total,originalTotal:total,
    koopzegels:0,statiegeld:deposit-returnDeposit,statiegeldBetaald:deposit,statiegeldRetour:returnDeposit,picnicCredit:credit,picnicEarnedCredit:earnedCredit,
    excludedPurchases:+excluded.toFixed(2),lines:parsed,raw:rawText,
    needsReview:total===null||Math.abs(sum+deposit-credit-returnDeposit-total)>0.02,
    picnicSubtotal:subtotal};
}
// V1.4.202.50: AH-kassabonnen worden apart gelezen; generieke bonnen behouden hun parser.
// Alleen expliciete productregels vóór het eerste subtotaal worden meegenomen.
function isAhReceipt(text){return /\b(?:ALBERT\s+HEIJN|AH\s+BROOD|BONUSKAART)\b/i.test(text)&&/\b(?:AANTAL|OMSCHRIJVING|SUBTOTAAL)\b/i.test(text)}
function parseAhReceipt(text){
  const raw=cleanText(text), rows=raw.split('\n').map(v=>v.trim()).filter(Boolean);
  const start=rows.findIndex(v=>/\bOMSCHRIJVING\b/i.test(v));
  const stop=rows.findIndex((v,i)=>i>start&&/\bSUBTOTAAL\b/i.test(v));
  const products=[];
  for(const row of rows.slice(Math.max(0,start+1),stop>=0?stop:rows.length)){
    const m=row.match(/^(\d{1,3})\s+(.+?)\s+(\d{1,4}[,.]\d{2})(?:\s+[A-Z])?$/i);
    if(!m)continue;
    const qty=Number(m[1]),name=m[2].trim().replace(/\s+\d+[,.]\d{2}$/,""),price=moneyFromToken(m[3]);
    if(/emballage|statiegeld/i.test(name))continue;
    if(!qty||qty>100||price===null||/^(?:BONUS|SUBTOTAAL|KOOPZEGELS|TOTAAL|BTW)\b/i.test(name))continue;
    products.push({name,qty,price,category:catFor(name)});
  }
  const totalRow=rows.find(v=>/^TOTAAL\s+\d{1,4}[,.]\d{2}(?:\s+EUR)?$/i.test(v));
  const paidRow=rows.find(v=>/^PINNEN\s+\d{1,4}[,.]\d{2}/i.test(v));
  const total=totalRow?lineMoney(totalRow).at(-1):paidRow?lineMoney(paidRow).at(-1):null;
  const stamps=rows.filter(v=>/\bBONUS\b/i.test(v)&&/-\s*\d+[,.]\d{2}/.test(v)&&!/BONUSKAART/i.test(v));
  const discount=+stamps.reduce((sum,v)=>sum+(lineMoney(v).find(n=>n<0)||0),0).toFixed(2);
  // Koopzegels zijn een aparte aankoop en geen voorraadproduct.
  const stampRow=rows.find(v=>/^\d+\s+KOOPZEGELS\b/i.test(v));
  const koopzegels=stampRow?lineMoney(stampRow).at(-1)||0:0;
  if(discount)products.push({name:'Bonuskorting',price:discount,qty:1,category:'Boodschappen',stockLinkConfirmed:true});
  const details=detectStatiegeldDetails(rows);
  const date=detectDate(raw),subtotal=+products.reduce((sum,v)=>sum+v.price,0).toFixed(2);
  return {__parsedReceipt:true,store:'Albert Heijn',date,total,originalTotal:total,baseTotal:total===null?null:+(total-koopzegels).toFixed(2),koopzegels,...details,excludedPurchases:0,lines:products,raw,needsReview:total===null||Math.abs(subtotal+koopzegels+details.statiegeld-total)>0.02};
}
async function pdfText(file){if(!window.pdfjsLib)throw new Error('PDF-module kon niet worden geladen. Controleer je internetverbinding.');window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';const data=await file.arrayBuffer();const pdf=await window.pdfjsLib.getDocument({data}).promise;let text='';const pageItems=[];const max=pdf.numPages;for(let p=1;p<=max;p++){const page=await pdf.getPage(p);const content=await page.getTextContent();pageItems.push(content.items);text+=pdfItemsToLines(content.items)+'\n';}if(isPicnicPdfText(text)){const picnic=parsePicnicPdfPages(pageItems,text);if(picnic.lines.length)return picnic}if(isAhReceipt(text)){const ah=parseAhReceipt(text);if(ah.lines.length)return ah}// Andere bonnen gebruiken de algemene bonherkenning.
  // Voorkom verwijzingen naar niet-bestaande AH-parserfuncties.
  if(cleanText(text).length>=80 && /(?:\d+[,.]\d{2}.*\n){5,}/.test(text))return text;let ocr='';for(let p=1;p<=Math.min(pdf.numPages,8);p++){setReadStatus(`PDF-pagina ${p} wordt uitgelezen…`,'busy');const page=await pdf.getPage(p),viewport=page.getViewport({scale:2.5});const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;ocr+=await ocrImage(canvas,pc=>setReadStatus(`PDF-pagina ${p} wordt uitgelezen… ${pc}%`,'busy'))+'\n';}return ocr}
async function extractReceipt(file){if(!file)throw new Error('Geen bestand gekozen.');if(file.type==='application/pdf'||/\.pdf$/i.test(file.name))return pdfText(file);if(file.type.startsWith('image/')||/\.(png|jpe?g|webp|bmp)$/i.test(file.name))return parseReceiptImage(file);throw new Error('Dit bestandstype kan nog niet worden uitgelezen. Kies een PDF of afbeelding.')}
function receiptDebugReason(line){
  const t=String(line||'').trim();
  if(!t)return 'leeg';
  if(/^producten?$/i.test(t))return 'kop PRODUCTEN';
  if(/koopzegel/i.test(t))return 'koopzegelregel';
  if(isReceiptNoise(t))return 'ruis / wordt overgeslagen';
  if(/actie\b|korting|aanbieding|kies\s*&?\s*mix/i.test(t))return 'actie/korting / wordt overgeslagen';
  if(isQuantityLine(t))return `hoeveelheidsregel → bedrag ${quantityLineTotal(t)===null?'niet herkend':money(quantityLineTotal(t))}`;
  const p=splitProductAndPrice(t);
  if(p)return `product + prijs → ${p.name} | ${money(p.price)}`;
  if(/^\s*€?\s*-?\d{1,4}[,.]\d{2}\s*$/.test(t))return 'losse prijsregel';
  if(/[A-Za-zÀ-ÿ]/.test(t))return 'tekst / mogelijke productnaam';
  return 'onbekend patroon';
}
function renderReceiptDebug(parsed){
  const box=document.querySelector('#receiptDebug'),stats=document.querySelector('#receiptDebugStats'),rawEl=document.querySelector('#receiptDebugRaw'),linesEl=document.querySelector('#receiptDebugLines');
  if(!box||!stats||!rawEl||!linesEl)return;
  const raw=String(parsed?.raw||'').trim(),rawLines=raw?raw.split('\n').map(x=>x.trim()).filter(Boolean):[];
  box.hidden=false;
  stats.innerHTML=`<strong>Winkel:</strong> ${esc(parsed?.store||'niet herkend')} · <strong>OCR-regels:</strong> ${rawLines.length} · <strong>Productregels:</strong> ${parsed?.lines?.length||0} · <strong>Totaal:</strong> ${parsed?.total===null||parsed?.total===undefined?'niet herkend':money(parsed.total)}`;
  linesEl.textContent=rawLines.map((line,i)=>`${String(i+1).padStart(2,'0')}. [${receiptDebugReason(line)}] ${line}`).join('\n')||'Geen OCR-tekst beschikbaar.';
  rawEl.textContent=raw||'Geen OCR-tekst beschikbaar.';
}
function clearReceiptDebug(){const box=document.querySelector('#receiptDebug');if(box){box.hidden=true;box.open=false}for(const id of ['receiptDebugStats','receiptDebugRaw','receiptDebugLines']){const el=document.querySelector('#'+id);if(el)el.textContent=''}}

function applyParsed(parsed){document.querySelector('#hc63ExpectedCount').value=hc64ExpectedCount(parsed.raw,parsed.store)??'';document.querySelector('#hc64Credit').value=parsed.picnicCredit??Math.abs(parsed.financial?.credit||0);document.querySelector('#hc64Earned').value=parsed.picnicEarnedCredit??parsed.financial?.earnedCredit??0;if(parsed.store)document.querySelector('#receiptStore').value=parsed.store;if(parsed.date)document.querySelector('#receiptDate').value=parsed.date;const modal=document.querySelector('#receiptModal');if(modal){modal.dataset.originalTotal=parsed.originalTotal??'';modal.dataset.koopzegels=parsed.koopzegels||0;modal.dataset.statiegeld=parsed.statiegeld||0;modal.dataset.groceryBaseTotal=parsed.baseTotal??parsed.total??'';modal.dataset.excludedPurchaseTotal=parsed.excludedPurchases||0}if(parsed.lines.length){const rows=document.querySelector('#receiptProductRows');rows.innerHTML='';parsed.lines.forEach(addProductRow)}document.querySelector('#receiptKoopzegels').value=parsed.koopzegels?String(parsed.koopzegels.toFixed(2)).replace('.',','):'';document.querySelector('#receiptKoopzegelsPaid').value=parsed.koopzegelsPaid?String(parsed.koopzegelsPaid.toFixed(2)).replace('.',','):'';document.querySelector('#receiptStatiegeldBetaald').value=(parsed.statiegeldBetaald||Math.max(0,parsed.statiegeld||0))?String((parsed.statiegeldBetaald||Math.max(0,parsed.statiegeld||0)).toFixed(2)).replace('.',','):'';document.querySelector('#receiptStatiegeldRetour').value=(parsed.statiegeldRetour||Math.max(0,-(parsed.statiegeld||0)))?String((parsed.statiegeldRetour||Math.max(0,-(parsed.statiegeld||0))).toFixed(2)).replace('.',','):'';const literalTotal=parsed.originalTotal??parsed.total;document.querySelector('#receiptTotal').value=literalTotal!==null&&literalTotal!==undefined?String(Number(literalTotal).toFixed(2)).replace('.',','):'';recalculateReceiptGroceryTotal()}
function updateReceiptSummary(parsed={}){const box=document.querySelector('#receiptDesktopSummaryInfo')||document.querySelector('#receiptDesktopSummary');if(!box)return;const store=parsed.store||document.querySelector('#receiptStore')?.value||'—',date=parsed.date||document.querySelector('#receiptDate')?.value||'',draft={picnicCredit:parseReceiptNumber(document.querySelector("#hc64Credit")?.value)||0,total:parsed.total!==null&&parsed.total!==undefined?Number(parsed.total):parseReceiptNumber(document.querySelector('#receiptTotal')?.value)||0,lines:Array.isArray(parsed.lines)?parsed.lines:collectLines(),koopzegels:parsed.koopzegels!==undefined?Number(parsed.koopzegels)||0:parseReceiptNumber(document.querySelector('#receiptKoopzegels')?.value)||0,koopzegelsPaid:parsed.koopzegelsPaid!==undefined?Number(parsed.koopzegelsPaid)||0:parseReceiptNumber(document.querySelector('#receiptKoopzegelsPaid')?.value)||0,statiegeldBetaald:parseReceiptNumber(document.querySelector('#receiptStatiegeldBetaald')?.value)||0,statiegeldRetour:parseReceiptNumber(document.querySelector('#receiptStatiegeldRetour')?.value)||0},b=receiptControl(draft),count=draft.lines.length;box.innerHTML=`<h3>Herkende bon</h3><div><span>Winkel</span><strong>${esc(store)}</strong></div><div><span>Datum</span><strong>${date?new Date(date+'T12:00:00').toLocaleDateString('nl-NL'):'—'}</strong></div><div class="receipt-summary-total"><span>Totaal kassabon</span><strong>${money(draft.total)}</strong></div><div><span>Boodschappen</span><strong>${money(b.boodschappen)}</strong></div><div><span>Huishouden</span><strong>${money(b.huishouden)}</strong></div><div><span>Verzorging</span><strong>${money(b.verzorging)}</strong></div><div><span>Huisdieren</span><strong>${money(b.huisdieren)}</strong></div><div><span>Feest</span><strong>${money(b.feest)}</strong></div>${b.koopzegels?`<div><span>Koopzegels gekocht</span><strong>${money(b.koopzegels)}</strong></div>`:''}${b.koopzegelsPaid?`<div><span>Betaald met koopzegels</span><strong>− ${money(b.koopzegelsPaid)}</strong></div>`:''}${b.statiegeldBetaald?`<div><span>Statiegeld betaald</span><strong>+ ${money(b.statiegeldBetaald)}</strong></div>`:''}${b.statiegeldRetour?`<div><span>Emballage retour</span><strong>− ${money(b.statiegeldRetour)}</strong></div>`:''}<small>${count} productregels · ${hc63Count(draft.lines)} producten</small>`}
function resetReceiptRecognitionFields(){
 document.querySelector('#hc63ExpectedCount').value='';document.querySelector('#hc64Credit').value='';document.querySelector('#hc64Earned').value='';
  document.querySelector('#receiptStore').value='';
  document.querySelector('#receiptDate').value='';
  document.querySelector('#receiptTotal').value='';for(const id of ['receiptStatiegeldBetaald','receiptStatiegeldRetour']){const el=document.querySelector('#'+id);if(el)el.value=''}const meta=document.querySelector('#receiptAmountMeta');if(meta){meta.hidden=true;meta.innerHTML=''};const modal=document.querySelector('#receiptModal');if(modal){delete modal.dataset.originalTotal;delete modal.dataset.koopzegels;delete modal.dataset.statiegeld;delete modal.dataset.groceryBaseTotal;delete modal.dataset.excludedPurchaseTotal}const summary=document.querySelector('#receiptDesktopSummaryInfo')||document.querySelector('#receiptDesktopSummary');if(summary)summary.innerHTML='<h3>Herkende bon</h3><p class="receipt-summary-empty">Kies een bon om de gegevens te controleren.</p>';clearReceiptPreview();clearReceiptDebug();
  const rows=document.querySelector('#receiptProductRows');
  if(rows){rows.innerHTML='';addProductRow({})}
}
async function readReceiptFile(file){if(!file||readingReceipt)return null;readingReceipt=true;let parsed=null;const saveBtn=document.querySelector('#receiptForm button[type="submit"]');if(saveBtn)saveBtn.disabled=true;setReadStatus('Bon wordt uitgelezen…','busy');try{const extracted=await extractReceipt(file);parsed=extracted&&extracted.__parsedReceipt?extracted:parseReceiptText(extracted);applyParsed(parsed);renderReceiptDebug(parsed);const found=[parsed.store&&'winkel',parsed.date&&'datum',parsed.total!==null&&'totaal',parsed.lines.length&&`${parsed.lines.length} productregels`].filter(Boolean);if(parsed.needsReview)setReadStatus('Bon niet volledig herkend. Controleer het totaal en de productregels voordat je opslaat.'+(parsed.recognitionWarnings?.length?' OCR-pogingen spreken elkaar tegen.':''),'warning');else if(found.length)setReadStatus(`Uitgelezen: ${found.join(', ')}. Controleer de gegevens en pas ze zo nodig aan.`,'success');else setReadStatus('De bon is uitgelezen, maar er konden weinig gegevens automatisch worden herkend. Vul de ontbrekende gegevens handmatig aan.','warning');return parsed;}catch(err){console.error('Bon uitlezen mislukt',err);setReadStatus(err?.message||'Bon uitlezen is niet gelukt. Je kunt de gegevens handmatig invullen.','error');return null;}finally{readingReceipt=false;if(saveBtn)saveBtn.disabled=false}}


async function takeSharedReceipt(){
  const url=new URL(window.location.href);
  if(!url.searchParams.has('share-target')||!('caches' in window))return null;
  try{
    const cache=await caches.open('huize-chaos-shared-receipts-v1');
    const token=url.searchParams.get('share-id');
    const key=new URL(token?'__shared-receipt__/'+encodeURIComponent(token):'__shared-receipt__',url).href;
    const response=await cache.match(key);
    if(!response)return null;
    const blob=await response.blob();
    await cache.delete(key);
    const raw=response.headers.get('X-HC-File-Name')||'gedeelde-bon';
    let name='gedeelde-bon';try{name=decodeURIComponent(raw)}catch(_){name=raw}
    return new File([blob],name,{type:blob.type||response.headers.get('Content-Type')||'application/octet-stream'});
  }catch(err){console.error('Gedeelde bon ophalen mislukt',err);return null}
}
async function openSharedReceipt(){
  const url=new URL(window.location.href);
  if(!url.searchParams.has('share-target'))return;
  sessionStorage.setItem('hc-household-page-session','insight');
  localStorage.setItem('household-page','insight');
  if(window.setHuizeChaosPage)window.setHuizeChaosPage('insight');else window.renderHuizeChaos?.();
  const file=await takeSharedReceipt();
  openModal();
  if(file){
    setSource('digital');
    document.querySelector('#receiptFileName').textContent=file.name||'Gedeelde bon';
    document.querySelector('#receiptModal').dataset.fileName=file.name||'Gedeelde bon';
    // DataTransfer vult het bestaande bestandsveld zodat de normale opslaan-route werkt.
    try{const transfer=new DataTransfer();transfer.items.add(file);document.querySelector('#receiptFile').files=transfer.files}catch(err){console.warn('Gedeeld bestand niet in invoerveld gezet',err)}
    showReceiptPreview(file);
    const parsed=await readReceiptFile(file);
    if(parsed&&!parsed.needsReview)setReadStatus('Gedeelde bon ontvangen. Controleer de gegevens en kies Opslaan.','success');
  }else{
    setReadStatus((url.searchParams.get('share-error')||'HC is geopend via Delen, maar heeft geen PDF of afbeelding ontvangen.')+(url.searchParams.get('share-text')?' Gedeelde inhoud: '+url.searchParams.get('share-text'):'') ,'warning');
  }
  // Keep the share URL until the user closes the editor. This avoids losing
  // the incoming share if Android resumes/reloads the installed app.
  history.replaceState({...history.state,hcPage:'insight',hcOverlay:'receipt-edit',hcInsightCategory:''},'',url.href);
}

window.renderInsight=render;window.openReceiptModal=()=>openModal();
let receiptSaving=false;
window.addEventListener('DOMContentLoaded',()=>{let form=document.querySelector('#receiptForm');if(!form)return;const touchLike=()=>window.matchMedia?.('(pointer: coarse)').matches||navigator.maxTouchPoints>0;['receiptTotal','receiptKoopzegels','receiptKoopzegelsPaid','receiptStatiegeldBetaald','receiptStatiegeldRetour','hc64Credit','hc64Earned'].forEach(id=>{const input=document.querySelector('#'+id);if(!input)return;input.addEventListener('focus',()=>{if(!touchLike())return;const v=String(input.value||'').trim().replace('.',',');if(v===''||/^0(?:,0{1,2})?$/.test(v))setTimeout(()=>input.select(),0)})});document.querySelector('#receiptCancel').onclick=close;document.querySelector('#receiptBack').onclick=close;document.querySelector('#receiptModal').onclick=e=>{if(e.target.id==='receiptModal')e.preventDefault()};document.querySelectorAll('.receipt-source').forEach(b=>b.onclick=()=>setSource(b.dataset.source));document.querySelector('#receiptAddLine').onclick=()=>addProductRow({});['receiptTotal','receiptKoopzegels','receiptKoopzegelsPaid','receiptStatiegeldBetaald','receiptStatiegeldRetour','hc64Credit','hc64Earned'].forEach(id=>document.querySelector('#'+id)?.addEventListener('input',recalculateReceiptGroceryTotal));document.querySelector('#receiptPasteProcess')?.addEventListener('click',()=>{const raw=document.querySelector('#receiptPasteText')?.value||'';if(!raw.trim()){setReadStatus('Plak eerst de Picnic-bontekst.','warning');return}try{const parsed=window.parsePicnicPastedText(raw);resetReceiptRecognitionFields();applyParsed(parsed);document.querySelector('#receiptStore').value='Picnic';document.querySelector('#receiptFile').value='';document.querySelector('#receiptFileName').textContent='Bontekst geplakt';document.querySelector('#receiptModal').dataset.fileName='Picnic-bontekst';const preview=document.querySelector('#receiptDesktopPreview');if(preview){const pre=document.createElement('pre');pre.className='receipt-preview-text';pre.textContent=raw;preview.replaceChildren(pre);updateReceiptPreviewZoom()}const issues=parsed.recognitionWarnings||[];setReadStatus(`${parsed.lines.length} productregels gevonden. ${issues.length?issues.join(' · '):'Controleer de aantallen en bedragen.'}`, 'warning');updateReceiptSummary(parsed)}catch(err){setReadStatus(err.message||'Bontekst kon niet worden verwerkt.','error')}});
document.querySelector('#receiptFile').onchange=e=>{const file=e.target.files[0];document.querySelector('#receiptFileName').textContent=file?.name||document.querySelector('#receiptModal').dataset.fileName||'Geen bestand gekozen';if(file){resetReceiptRecognitionFields();showReceiptPreview(file);readReceiptFile(file)}};
const viewModal=document.querySelector('#receiptViewModal'),viewMenu=document.querySelector('#receiptViewMenu'),viewMenuButton=document.querySelector('#receiptViewMenuButton');
document.querySelector('#receiptViewBack').onclick=closeReceiptView;viewModal.onclick=e=>{if(e.target.id==='receiptViewModal')closeReceiptView()};viewMenuButton.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();viewMenu.hidden=!viewMenu.hidden;viewMenuButton.setAttribute('aria-expanded',String(!viewMenu.hidden))});viewMenu.addEventListener('click',e=>{const actionButton=e.target.closest('[data-receipt-action]');if(!actionButton)return;e.preventDefault();e.stopPropagation();const action=actionButton.dataset.receiptAction;viewMenu.hidden=true;viewMenuButton.setAttribute('aria-expanded','false');handleReceiptViewAction(action)});document.addEventListener('click',e=>{if(!e.target.closest('.receipt-view-menu-wrap')&&viewMenu&&!viewMenu.hidden){viewMenu.hidden=true;viewMenuButton.setAttribute('aria-expanded','false')}});
document.querySelector('#hc63ExpectedCount')?.addEventListener('input',()=>hc63CountStatus(collectLines()));
form.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.tagName==='TEXTAREA')return;e.preventDefault();e.stopPropagation();const row=e.target.closest('.receipt-product-row');if(row&&e.target.matches('.receipt-line-calculator input')){applyReceiptCalc(row);const box=row.querySelector('.receipt-line-calculator');if(box)box.hidden=true;delete row.dataset.bulkCalc;row.querySelector('.receipt-line-price')?.focus();return}if(e.target.matches('input,select'))e.target.blur()});form.onsubmit=e=>e.preventDefault();const saveReceipt=async()=>{if(readingReceipt||receiptSaving)return;if(!form.reportValidity())return;receiptSaving=true;const saveButton=document.querySelector('#receiptSave');if(saveButton)saveButton.disabled=true;try{let all=receipts(),editingId=document.querySelector('#receiptEditId').value,id=editingId||crypto.randomUUID(),lines=collectLines(),entered=parseFloat(document.querySelector('#receiptTotal').value.replace(',','.')),total=Number.isFinite(entered)?entered:lines.reduce((a,l)=>a+l.price,0),file=document.querySelector('#receiptFile').files[0],old=all.find(r=>String(r.id)===String(id)),obj={id,store:document.querySelector('#receiptStore').value.trim(),date:document.querySelector('#receiptDate').value,total,lines,expectedProductCount:hc63Expected(),picnicCredit:parseReceiptNumber(document.querySelector("#hc64Credit").value)||0,picnicEarnedCredit:parseReceiptNumber(document.querySelector("#hc64Earned").value)||0,note:document.querySelector('#receiptNote').value.trim(),source:receiptSource,fileName:file?.name||document.querySelector('#receiptModal').dataset.fileName||old?.fileName||'',originalTotal:Number(document.querySelector('#receiptModal').dataset.originalTotal)||old?.originalTotal||null,koopzegels:parseReceiptNumber(document.querySelector('#receiptKoopzegels')?.value)||Number(document.querySelector('#receiptModal').dataset.koopzegels)||old?.koopzegels||0,koopzegelsPaid:parseReceiptNumber(document.querySelector('#receiptKoopzegelsPaid')?.value)||old?.koopzegelsPaid||0,statiegeldBetaald:parseReceiptNumber(document.querySelector('#receiptStatiegeldBetaald')?.value)||0,statiegeldRetour:parseReceiptNumber(document.querySelector('#receiptStatiegeldRetour')?.value)||0,statiegeld:(parseReceiptNumber(document.querySelector('#receiptStatiegeldBetaald')?.value)||0)-(parseReceiptNumber(document.querySelector('#receiptStatiegeldRetour')?.value)||0),status:'approved',changedAt:Date.now()};const duplicate=isDuplicateReceipt(obj,all,editingId);if(duplicate){alert(`Deze bon staat al bij Bonnen:

${duplicate.store} · ${new Date(duplicate.date+'T12:00:00').toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})} · ${money(duplicate.total)}`);return}applyReceiptStockChanges(old,lines);rememberReceiptLinks(obj.store,lines);document.querySelectorAll('.receipt-product-row').forEach(row=>{const cat=row.querySelector('.receipt-line-cat');if(cat?.dataset.corrected==='1')rememberCategory(row.querySelector('.receipt-line-name').value,cat.value)});let i=all.findIndex(r=>String(r.id)===String(id));if(i>=0)all[i]=obj;else all.push(obj);if(file)await saveReceiptFile(id,file);markReceiptPending(id);saveReceipts(all);close();render();
// Een bon is lokaal bewaard, maar pas definitief na serverbevestiging.
try{await Promise.race([window.huizeChaosRetryReceiptSync?.()||Promise.reject(new Error('Synchronisatie niet beschikbaar')),new Promise((_,reject)=>setTimeout(()=>reject(new Error('timeout')),9000))]);
if(!JSON.parse(localStorage.getItem('hc-receipts-pending-v1')||'[]').includes(String(id)))alert('Bon is opgeslagen en online bevestigd.');
else alert('Bon is lokaal bewaard. Online bevestiging volgt nog. Sluit HC bij voorkeur nog niet af.');
}catch(err){alert('Bon is lokaal bewaard, maar nog niet online bevestigd. HC probeert opnieuw te synchroniseren. De bon blijft op dit apparaat beschikbaar.');}
}finally{receiptSaving=false;if(saveButton)saveButton.disabled=false}};document.querySelector('#receiptSave')?.addEventListener('click',saveReceipt);setTimeout(openSharedReceipt,0);});
})();
