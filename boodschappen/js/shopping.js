
// Weekboodschappen: een compacte controle van standaardvoorraad, zonder maaltijdvoorraad.
// Iedere kalenderweek start een nieuwe controle; productstatussen worden via de bestaande sync bewaard.
function hcWeekCheckKey(){
  const d=new Date(), day=(d.getDay()+6)%7;
  d.setHours(12,0,0,0); d.setDate(d.getDate()-day);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function hcWeekCheckState(){
  const key='hc-weekcheck-'+hcWeekCheckKey();
  try{return {key,checked:JSON.parse(localStorage.getItem(key)||'{}')}}catch(_){return {key,checked:{}}}
}
let hcWeekBuyWeek=hcWeekCheckKey();
let hcWeekOpen=false;
function hcWeekLayout(){document.body.classList.toggle('hc146-week-open',hcWeekOpen&&page==='list');}
const hcWeekBuySelection=new Set();
function hcEnsureWeekBuy(){const week=hcWeekCheckKey();if(week!==hcWeekBuyWeek){hcWeekBuyWeek=week;hcWeekBuySelection.clear()}}
window.hcToggleWeekBuy=function(id,checked){hcEnsureWeekBuy();const key=String(id);if(checked)hcWeekBuySelection.add(key);else hcWeekBuySelection.delete(key);const b=document.getElementById("hcAddSelectedBuy");if(b){b.disabled=!hcWeekBuySelection.size;b.textContent="Afgevinkte te kopen producten toevoegen ("+hcWeekBuySelection.size+")"}};
window.hcToggleWeekCheck=function(id,checked){
  const state=hcWeekCheckState(); state.checked[String(id)]=Boolean(checked);
  localStorage.setItem(state.key,JSON.stringify(state.checked));
  const product=products.find(p=>String(p.id)===String(id));if(product){product.status=checked?"In huis":"Niet in huis";product.stockCheckedAt=Date.now();if(!checked)product.done=false;save();}
  // Niet de hele pagina opnieuw tekenen bij een vinkje: behoud scrollpositie.
  const counter=document.getElementById('hcWeekCheckCounter');
  if(counter){
    const rows=products.filter(p=>p.stockRole==='standard'&&!p.temporary&&!p.stockExcluded);
    const inHouse=rows.filter(p=>state.checked[String(p.id)]).length;
    counter.textContent=`Weekboodschappen · ${inHouse}/${rows.length} in huis`;
  }
};
window.hcAddWeekSelected=function(){
  hcEnsureWeekBuy();
  let added=0;
  products.filter(p=>p.stockRole==='standard'&&!p.temporary&&!p.stockExcluded&&hcWeekBuySelection.has(String(p.id))).forEach(p=>{if(!p.shopping){p.shopping=true;p.done=false;added++;}});
  hcWeekBuySelection.clear();hcWeekOpen=false;hcWeekLayout();if(added)save();render();window.scrollTo(0,0);
};
function renderHcWeekCheck(){
  hcEnsureWeekBuy();
  const host=document.getElementById('hcWeeklyCheck'); if(!host)return;
  host.hidden=false;
  const rows=products.filter(p=>p.stockRole==='standard'&&!p.temporary&&!p.stockExcluded)
    .sort((a,b)=>(a.stockLocation||'Nog niet ingesteld').localeCompare(b.stockLocation||'Nog niet ingesteld','nl',{numeric:true}) || a.name.localeCompare(b.name,'nl'));
  const state=hcWeekCheckState();
  const groups=new Map();
  rows.forEach(p=>{const place=p.stockLocation||'Nog niet ingesteld';if(!groups.has(place))groups.set(place,[]);groups.get(place).push(p);});
  const groupedRows=[...groups].map(([place,items])=>`<section class="hc-weekcheck-place"><h3>${esc(place)}</h3>${items.map(p=>`<div class="hc145-week-row"><span>${esc(p.name)}</span><label><input type="checkbox" data-hc-week-id="${esc(String(p.id))}" ${state.checked[String(p.id)]?'checked':''} aria-label="${esc(p.name)} in huis" onchange="hcToggleWeekCheck(this.dataset.hcWeekId,this.checked)"> In huis</label><label><input type="checkbox" data-hc-week-buy="${esc(String(p.id))}" ${p.shopping||hcWeekBuySelection.has(String(p.id))?'checked':''} ${p.shopping?'disabled':''} aria-label="${esc(p.name)} kopen" onchange="hcToggleWeekBuy(this.dataset.hcWeekBuy,this.checked)"> ${p.shopping?'Op lijst':'Kopen'}</label></div>`).join('')}</section>`).join('');
  const count=rows.filter(p=>state.checked[String(p.id)]).length;
  const expanded=hcWeekOpen;hcWeekLayout();
  host.innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong id="hcWeekCheckCounter">Weekboodschappen · ${count}/${rows.length} in huis</strong><button type="button" class="hc117-check" onclick="hcToggleWeekPanel()">${expanded?'Terug naar boodschappen':'Controleren'}</button></div>`+
    (expanded?`<p style="margin:6px 0">Vink In huis aan na controle. Vink afzonderlijk Kopen aan voor producten die je op de boodschappenlijst wilt zetten.</p><div class="hc146-week-rows">${groupedRows}</div><button class="hc146-week-add" type="button" id="hcAddSelectedBuy" onclick="hcAddWeekSelected()" ${hcWeekBuySelection.size?'':'disabled'}>Afgevinkte te kopen producten toevoegen (${hcWeekBuySelection.size})</button>`:'');
}

window.hcToggleWeekPanel=()=>{hcWeekOpen=!hcWeekOpen;renderHcWeekCheck();window.scrollTo(0,0)};
let expandedShoppingGroups = new Set(JSON.parse(localStorage.getItem('household-expanded-shopping') || '[]'));
let shoppingStoreFilter = localStorage.getItem('household-shopping-store-filter') || 'all';


function positionShoppingMenu(details) {
  if (!details || !details.open) return;
  const summary = details.querySelector('summary');
  const popover = details.querySelector('.shopping-item-menu-popover');
  if (!summary || !popover) return;

  const anchor = summary.getBoundingClientRect();
  popover.style.visibility = 'hidden';
  popover.style.display = 'grid';
  const menuRect = popover.getBoundingClientRect();
  const margin = 8;

  let top = anchor.top;
  if (top + menuRect.height > window.innerHeight - margin) {
    top = window.innerHeight - menuRect.height - margin;
  }
  top = Math.max(margin, top);

  let left = anchor.right - menuRect.width;
  left = Math.max(margin, Math.min(left, window.innerWidth - menuRect.width - margin));

  popover.style.top = `${Math.round(top)}px`;
  popover.style.left = `${Math.round(left)}px`;
  popover.style.right = 'auto';
  popover.style.visibility = 'visible';
}

document.addEventListener('toggle', event => {
  const details = event.target.closest?.('.shopping-item-menu');
  if (!details) return;
  if (details.open) {
    document.querySelectorAll('.shopping-item-menu[open]').forEach(other => {
      if (other !== details) other.removeAttribute('open');
    });
    requestAnimationFrame(() => positionShoppingMenu(details));
  }
}, true);

document.addEventListener('click', event => {
  const active = event.target.closest('.shopping-item-menu');
  document.querySelectorAll('.shopping-item-menu[open]').forEach(menu => {
    if (!active || menu !== active || event.target.closest('.shopping-item-menu-popover button')) {
      menu.removeAttribute('open');
    }
  });
});

window.addEventListener('scroll', () => {
  document.querySelectorAll('.shopping-item-menu[open]').forEach(menu => menu.removeAttribute('open'));
}, true);
window.addEventListener('resize', () => {
  document.querySelectorAll('.shopping-item-menu[open]').forEach(menu => positionShoppingMenu(menu));
});

function saveShoppingExpansion() {
  localStorage.setItem('household-expanded-shopping', JSON.stringify([...expandedShoppingGroups]));
}

function shoppingGroupKey(level, parent, name) {
  return `${group}:${level}:${parent || ''}:${name}`;
}


function shoppingPrioritySort(a, b) {
  const priority = status => status === 'Niet in huis' ? 0 : 1;
  return priority(a.status) - priority(b.status) || sortProducts(a, b);
}

function firstName(value = '') {
  const name = String(value).trim();
  if (!name) return '';
  return name.split(/[\s@]+/)[0];
}

function renderShoppingGroup(title, items, level, parent, row) {
  const key = shoppingGroupKey(level, parent, title);
  const collapsed = !expandedShoppingGroups.has(key);
  const inner = [...items].sort(shoppingPrioritySort).map(item => row(item)).join('');
  return `<section class="shopping-group shopping-level-1 ${collapsed ? 'collapsed' : ''}">
    <button class="shopping-group-head" type="button" onclick="toggleShoppingGroup('${encodeURIComponent(key)}')">
      <span>${esc(title)}</span><span class="chevron">⌄</span>
    </button>
    <div class="shopping-group-body">${inner}</div>
  </section>`;
}

window.toggleShoppingGroup = encodedKey => {
  const key = decodeURIComponent(encodedKey);
  const parts = key.split(':');
  const level = Number(parts[1]);

  if (expandedShoppingGroups.has(key)) {
    expandedShoppingGroups.delete(key);
  } else {
    expandedShoppingGroups.add(key);

  }
  saveShoppingExpansion();
  render();
};

window.toggleAllShopping = () => {
  if (expandedShoppingGroups.size) {
    expandedShoppingGroups.clear();
  } else {
    let arr = products.filter(x => x.shopping);
    if (group === 'store' && shoppingStoreFilter !== 'all') {
      arr = arr.filter(x => (x.store || 'Overig') === shoppingStoreFilter);
    }
    groups(arr, group).forEach(([mainName]) => {
      expandedShoppingGroups.add(shoppingGroupKey(1, '', mainName));
    });
  }
  saveShoppingExpansion();
  render();
};


// V1.3.116 - weekberekening volledig in UTC, zodat gelegenheden in een ander jaar correct aan de boodschappenweek gekoppeld blijven.
function dateOnlyUtc(value){
  if(value instanceof Date)return new Date(Date.UTC(value.getFullYear(),value.getMonth(),value.getDate()));
  const m=String(value||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(m)return new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3])));
  const d=new Date(value);
  return Number.isNaN(d.getTime())?null:new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()));
}
function isoWeekKeyFromDate(value){const d=dateOnlyUtc(value);if(!d)return '';const x=new Date(d);x.setUTCDate(x.getUTCDate()+4-(x.getUTCDay()||7));const y=new Date(Date.UTC(x.getUTCFullYear(),0,1));return `${x.getUTCFullYear()}-W${String(Math.ceil((((x-y)/86400000)+1)/7)).padStart(2,'0')}`}
function isoWeekMonday(key){const m=String(key||'').match(/^(\d{4})-W(\d{2})$/);if(!m)return null;const year=Number(m[1]),week=Number(m[2]);const jan4=new Date(Date.UTC(year,0,4));const jan4Day=jan4.getUTCDay()||7;const monday=new Date(jan4);monday.setUTCDate(jan4.getUTCDate()-(jan4Day-1)+(week-1)*7);return monday}
function weekContainsDate(key,date){const monday=isoWeekMonday(key),d=dateOnlyUtc(date);if(!monday||!d)return false;const sunday=new Date(monday);sunday.setUTCDate(sunday.getUTCDate()+6);return d>=monday&&d<=sunday}
const currentShoppingWeekKey=()=>isoWeekKeyFromDate(new Date());
let selectedShoppingWeek=sessionStorage.getItem('hc-shopping-return-week')||localStorage.getItem('hc-shopping-selected-week')||currentShoppingWeekKey();
if(!isoWeekMonday(selectedShoppingWeek))selectedShoppingWeek=currentShoppingWeekKey();
function shoppingWeekKey(){return selectedShoppingWeek}
function eventWeekKey(date){return date?isoWeekKeyFromDate(date):currentShoppingWeekKey()}
function weekLabel(){const [year,week]=shoppingWeekKey().split('-W');return `Week ${Number(week)} · ${year}`}
function shiftShoppingWeek(delta){const monday=isoWeekMonday(selectedShoppingWeek)||isoWeekMonday(currentShoppingWeekKey());monday.setUTCDate(monday.getUTCDate()+Number(delta||0)*7);selectedShoppingWeek=isoWeekKeyFromDate(monday);localStorage.setItem('hc-shopping-selected-week',selectedShoppingWeek);localStorage.removeItem('hc-shopping-week-offset');render()}
function inferShoppingMeta(name){const n=String(name||'').toLowerCase();const p=products.find(x=>String(x.name||'').toLowerCase()===n)||products.find(x=>n.includes(String(x.name||'').toLowerCase())||String(x.name||'').toLowerCase().includes(n));return {category:p?.category||'Overig',store:p?.store||'Overig',status:p?.status||'Niet in huis'} }
function recipeWeekPlans(){try{return window.hc101Plans(JSON.parse(localStorage.getItem('huize-chaos-recipe-weeks-v1')||'[]'))}catch(_){return[]}}
function recipeNormFood(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\(gv\)/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\b(blik|blikje|pot|zak|pak|stuks?|verse|vers|diepvries|gekookte|gesneden)\b/g,' ').replace(/\s+/g,' ').trim().replace(/en$/,'')}
const RECIPE_PASTA_TYPES=['spaghetti','macaroni','fusilli','penne','farfalle','rigatoni','tagliatelle','linguine','vermicelli','orzo'];function recipePastaType(s){const w=recipeNormFood(s).split(/\s+/);return RECIPE_PASTA_TYPES.find(x=>w.includes(x))||''}function recipeGenericPasta(s){const w=recipeNormFood(s).split(/\s+/);return w.includes('pasta')&&!recipePastaType(s)}function recipeIsGlutenFreeProduct(product){const raw=String(product?.name||'')+' '+String(product?.memo||'');return /(?:^|\b)(glutenvrij|gluten[ -]?vrij|gv)(?:\b|$)/i.test(raw)}
function recipeIsSensitiveBread(s){const n=recipeNormFood(s);return /(?:^|\b)(naanbrood|naan|stokbrood|wrap|wraps|pita|pitabrood|pitabroodjes|tortilla|tortillas)(?:\b|$)/i.test(n)}
function recipeIngredientMatchesProduct(ingredient,product){
  const raw=String(ingredient||''),ingredientGf=/glutenvrij|gluten[ -]?vrij|\bgv\b/i.test(raw);
  if(ingredientGf&&!recipeIsGlutenFreeProduct(product))return false;
  if(recipeIsSensitiveBread(raw)&&!ingredientGf&&recipeIsGlutenFreeProduct(product))return false;
  const a=recipeNormFood(ingredient),b=recipeNormFood(product?.name);if(!a||!b)return false;
  const colors=['rood','rode','geel','gele','groen','groene','wit','witte'];
  const canonicalColor=w=>({rode:'rood',gele:'geel',groene:'groen',witte:'wit'}[w]||w);
  const ac=a.split(' ').filter(w=>colors.includes(w)).map(canonicalColor),bc=b.split(' ').filter(w=>colors.includes(w)).map(canonicalColor);
  if(ac.length&&bc.length&&!ac.some(c=>bc.includes(c)))return false;
  const words=x=>x.split(/\s+/).filter(Boolean),aw=words(a),bw=words(b),subset=(need,have)=>need.length>0&&need.every(w=>have.includes(w));
  const aDressing=aw.some(w=>w.includes('dressing')),bDressing=bw.some(w=>w.includes('dressing'));
  if(aDressing||bDressing){if(!(aDressing&&bDressing))return false;const ad=aw.filter(w=>!w.includes('dressing')),bd=bw.filter(w=>!w.includes('dressing'));if(!ad.length||!bd.length||!(subset(ad,bd)||subset(bd,ad)))return false}
  const at=recipePastaType(a),bt=recipePastaType(b);if((recipeGenericPasta(a)&&bt)||(recipeGenericPasta(b)&&at))return true;if(at&&bt&&at!==bt)return false;
  const meaningful=w=>w.length>1&&!/^(rood|rode|geel|gele|groen|groene|wit|witte|zwart|zwarte|klein|kleine|groot|grote|heel|halve|half)$/.test(w),aa=aw.filter(meaningful),bb=bw.filter(meaningful);
  return subset(bb,aw)||subset(aa,bw)
}
function recipeUnit(u){const x=String(u||'').trim().toLowerCase();return ({gram:'g',gr:'g',kilogram:'kg',milliliter:'ml',milliliters:'ml',liter:'l',liters:'l',stuk:'stuks',potje:'pot',potten:'pot',blikje:'blik',blikjes:'blik',zakje:'zak',zakjes:'zak',pakje:'pak',pakjes:'pak',flesje:'fles',flesjes:'fles'}[x]||x)}
function recipeAmount(q,u){const n=parseFloat(String(q??'').replace(',','.'));if(!Number.isFinite(n))return null;u=recipeUnit(u);if(u==='kg')return {n:n*1000,u:'g'};if(u==='l')return {n:n*1000,u:'ml'};return {n,u}}
function recipeStockCoverage(i){
  const all=(products||[]).filter(p=>p.stockRole!=='hidden' && !p.temporary && !p.stockExcluded);
  const preferredRaw=i.stockProductId?all.find(x=>String(x.id)===String(i.stockProductId)):null;
  const preferred=preferredRaw&&preferredRaw.status==='In huis'&&recipeIngredientMatchesProduct(i.ingredient,preferredRaw)?preferredRaw:null;
  const p=preferred||all.find(x=>x.status==='In huis'&&recipeIngredientMatchesProduct(i.ingredient,x));
  if(!p)return {enough:false,matched:false,shortage:[i.qty,i.unit].filter(Boolean).join(' '),product:null};
  // V1.4.54: voorraadmatching voor recepten gebeurt alleen op product/variant.
  // Hoeveelheden worden niet meer automatisch vergeleken; gebruiker controleert zelf of er genoeg is.
  return {enough:true,matched:true,shortage:'',product:p};
}
function plannedRecipeTitles(){return [...new Set(recipeWeekPlans().filter(p=>p.week===shoppingWeekKey()).map(p=>p.title).filter(Boolean))]}
function materializeOccasionShopping(e){
  const saved=Array.isArray(e.shopping)?e.shopping:[];
  if(!e.shoppingCreated && !saved.length)return [];
  const rows=[];
  const add=(text,qty='')=>{
    text=String(text||'').trim();if(!text)return;
    const key=text.toLowerCase(),found=rows.find(r=>r.text.toLowerCase()===key);
    if(found){if(qty&&!found.qty)found.qty=qty;return}
    const old=saved.find(r=>String(r.text||'').trim().toLowerCase()===key);
    if(old?.removed)return;
    rows.push({text,qty:old?.qty||qty||'',done:Boolean(old?.done),buyWeek:old?.buyWeekOverride?old.buyWeek:eventWeekKey(e.date),buyWeekOverride:Boolean(old?.buyWeekOverride),store:old?.store||'',category:old?.category||'',unit:old?.unit||''});
  };
  (e.needs||[]).filter(x=>!x.done).forEach(x=>add(x.text,x.qty));
  (e.menu||[]).forEach(x=>{if(x.ingredients?.length)x.ingredients.filter(i=>i.enabled!==false).forEach(i=>add(i.ingredient,[i.qty,i.unit].filter(Boolean).join(' ')));else String(x.needed||'').split(/[,;\n]+/).map(v=>v.trim()).filter(Boolean).forEach(v=>add(v,''))});
  saved.forEach(old=>{if(old.manual&&!old.removed&&!rows.some(r=>r.text.toLowerCase()===String(old.text||'').trim().toLowerCase()))rows.push({...old})});
  return rows;
}
function occasionShoppingData(){const week=shoppingWeekKey();try{return (JSON.parse(localStorage.getItem('huize-chaos-occasions-v1')||'[]')||[]).map(e=>({...e,shopping:materializeOccasionShopping(e).filter(x=>(x.buyWeekOverride?x.buyWeek===week:weekContainsDate(week,e.date)))})).filter(e=>e.shopping.length)}catch(_){return []}}
function occasionShoppingRows(){return occasionShoppingData().flatMap(e=>(e.shopping||[]).map((x,i)=>{const m=inferShoppingMeta(x.text);return {...m,category:x.category||m.category,store:x.store||m.store,name:x.text,qty:x.qty||'',sourceName:e.name||'Gelegenheid',sourceType:'occasion',eventId:e.id,index:i,done:Boolean(x.done)}}))}
function hc98Category(name,category){if(category&&category!=='Overig')return category;const n=String(name).toLowerCase();if(/kwark|kaas|melk|yoghurt|^ei(?:eren)?$/.test(n))return 'Zuivel';if(/groenten|rauwkost|komkommer|paprika(?!poeder)|tomaat|sla/.test(n))return 'Groente';if(/banaan|appel|aardbei/.test(n))return 'Fruit';if(/kipfilet|gehakt|ham|spek/.test(n))return 'Vlees';if(/tonijn/.test(n))return 'Bewaarproducten (voorraad)';return category||'Overig'}
function hc98ShoppingLabel(x){if(/^glutenvrij brood$/i.test(x.name)){const m=String(x.qty).match(/^(\d+)\s+sneetjes?$/i);if(m){const n=Number(m[1]),packs=Math.ceil(n/16);return `AH Madeleine glutenvrij brood · ${packs} ${packs===1?"verpakking":"verpakkingen"} (${n} sneetjes nodig)`}}if(/^ei(?:eren)?$/i.test(x.name)&&/^\d+\s+stuks?$/.test(x.qty))return x.qty.replace(/\s+stuks?$/,'')+(parseInt(x.qty)===1?' ei':' eieren');return [x.qty,x.name].filter(Boolean).join(' ').replace(/\b(stuks?)\s+(?=banaan|appel|wrap)/gi,'')}
function hc98RecipeLinks(id,index){const row=recipeShoppingRows().find(x=>String(x.planId)===String(id)&&x.index===Number(index));if(!row)return;const d=document.createElement('dialog');d.className='source-shopping-edit';const h=document.createElement('h3');h.textContent=row.name;d.append(h);const seen=new Set();for(const m of row.members){if(seen.has(m.recipeId))continue;seen.add(m.recipeId);const b=document.createElement('button');b.type='button';b.textContent=String(m.sourceName).replace(/\s*\(week \d+ nieuw\)$/i,'');b.onclick=()=>{d.close();openShoppingRecipe(m.recipeId,m.planId,m.servings)};d.append(b)}const b=document.createElement('button');b.textContent='Sluiten';b.onclick=()=>d.close();d.append(b);d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal()}
function hc123PersonalNeed(plan,i){return ['Ontbijt zoet','Ontbijt hartig','Lunch','Snaaimomentjes'].includes(plan.mealKind)&&!i.shoppingRemovedAt&&!i.ordered&&!i.hc103PreviousBuy&&(i.shoppingSelected!==false||i.stockEnough===true)}
function recipeShoppingRawRows(){const week=shoppingWeekKey();return recipeWeekPlans().filter(p=>p.week===week).flatMap(plan=>(plan.ingredients||[]).map((i,index)=>({i,index})).filter(x=>!x.i.ordered&&(x.i.shoppingSelected!==false||hc123PersonalNeed(plan,x.i))).map(({i,index})=>{const m=inferShoppingMeta(i.ingredient),coverage=recipeStockCoverage(i);/* V1.3.116: een net afgevinkt receptingrediënt blijft zichtbaar als doorgestreepte boodschap, ook nadat Voorraad op In huis is gezet. */if(coverage.enough&&!i.done&&!i.hc103ExplicitBuy&&!hc123PersonalNeed(plan,i))return null;return {...m,category:hc98Category(i.ingredient,i.category&&i.category!=='Overig'?i.category:m.category),store:i.store||m.store,name:i.ingredient,qty:i.shoppingQty||(coverage.shortage||[i.qty,i.unit].filter(Boolean).join(' ')),amount: i.shoppingQty?shoppingParseAmount(i.shoppingQty):recipeAmount(i.qty,i.unit),sourceName:plan.title,sourceType:'recipe',planId:plan.id,recipeId:plan.recipeId,servings:plan.servings,index,done:Boolean(i.done)}}).filter(Boolean))}
function shoppingParseAmount(v){const m=String(v||'').trim().match(/^([0-9]+(?:[.,][0-9]+)?)\s*(.*)$/);return m?recipeAmount(m[1],m[2]):null}
function shoppingIngredientKey(name){const n=String(name||'').normalize('NFC').toLowerCase().trim().replace(/\s+/g,' ');return ({eieren:'ei',komkommers:'komkommer',tomaten:'tomaat',appels:'appel',bananen:'banaan',"paprika's":'paprika'}[n]||n)}
function recipeShoppingRows(){
 const groups=new Map();
 for(const row of recipeShoppingRawRows()){
  const key=shoppingIngredientKey(row.name);if(key==='ei'&&row.amount&&['','ei','eieren','stuks'].includes(row.amount.u)){row.amount={n:row.amount.n,u:'stuks'};row.name='eieren';}
  if(!groups.has(key))groups.set(key,{...row,members:[]});
  groups.get(key).members.push(row);
 }
 return [...groups.values()].map(g=>{
  const amounts=new Map(),other=new Set();
  for(const r of g.members){if(r.amount){const {n,u}=r.amount;amounts.set(u,(amounts.get(u)||0)+n)}else if(r.qty)other.add(r.qty)}
  const parts=[...amounts].filter(([u,n])=>n!==0).map(([u,n])=>{if(u==='g'&&n>=1000){n/=1000;u='kg'}else if(u==='ml'&&n>=1000){n/=1000;u='liter'}return [Number(n.toFixed(3)).toLocaleString('nl-NL',{maximumFractionDigits:3,useGrouping:false}),u].filter(Boolean).join(' ')});
  g.qty=[...parts,...other].join(' + ');g.done=g.members.every(r=>r.done);g.sourceName=[...new Set(g.members.map(r=>r.sourceName))].join(', ');return g;
 });
}
function recipeShoppingMembers(id,index){return recipeShoppingRows().find(x=>String(x.planId)===String(id)&&x.index===Number(index))?.members||[]}
function changeRecipeShoppingGroup(id,index,fn){const members=recipeShoppingMembers(id,index),plans=recipeWeekPlans();for(const [j,m] of members.entries()){const p=plans.find(x=>String(x.id)===String(m.planId));if(p?.ingredients?.[m.index]){fn(p.ingredients[m.index],j);p.changedAt=Date.now()}}localStorage.setItem('huize-chaos-recipe-weeks-v1',JSON.stringify(plans));window.dispatchEvent(new Event('huize-chaos-recipe-weeks-changed'));render()}
function sourceShoppingHtml(){const rows=[...occasionShoppingRows(),...recipeShoppingRows()];if(!rows.length)return '';const key=group==='store'?'store':'category',grouped={};rows.forEach(x=>(grouped[x[key]||'Overig']??=[]).push(x));return Object.entries(grouped).map(([title,items])=>`<section class="shopping-group"><div class="shopping-group-head"><span>${esc(title)}</span><span>${items.length}</span></div><div class="shopping-group-body">${items.map(x=>`<div class="item shopping-item source-shopping-item ${x.done?'done':''}" role="button" tabindex="0" onclick="openSourceShoppingEdit('${x.sourceType}','${x.sourceType==='occasion'?String(x.eventId).replace(/'/g,"\\'"):String(x.planId).replace(/'/g,"\\'")}',${x.index})"><input class="check" type="checkbox" aria-label="${esc(x.name)} in huis" ${x.done?'checked':''} onclick="event.stopPropagation()" onchange="${x.sourceType==='occasion'?`markOccasionBought('${String(x.eventId).replace(/'/g,"\\'")}',${x.index},this.checked)`:`markRecipeIngredientBought('${x.planId}',${x.index},this.checked)`}"><div class="main"><div class="name source-shopping-name">${esc(hc98ShoppingLabel(x))}</div>${x.sourceType==='occasion'?`<div class="meta source-shopping-meta">${esc(x.sourceName)}</div>`:''}</div>${x.sourceType==='recipe'&&x.recipeId?`<button class="mini-recipe-button" type="button" title="Recept bekijken" aria-label="Recept bekijken" onclick="event.stopPropagation();hc98RecipeLinks('${String(x.planId).replace(/'/g,"\\'")}',${x.index})">R</button>`:''}</div>`).join('')}</div></section>`).join('')}
function ensureSourceEditDialog(){let d=document.getElementById('sourceShoppingEditDialog');if(d)return d;d=document.createElement('dialog');d.id='sourceShoppingEditDialog';d.innerHTML=`<form class="source-shopping-edit"><h2>Boodschap wijzigen</h2><p id="sourceEditName" class="source-edit-name"></p><label>Hoeveelheid<input id="sourceEditQty" autocomplete="off"></label><label>Winkel<select id="sourceEditStore"></select></label><label>Categorie<select id="sourceEditCategory"></select></label><p id="sourceEditOrigin" class="meta"></p><div class="actions"><button id="sourceEditRemove" type="button" class="danger-button" hidden>Verwijderen</button><button id="sourceEditCancel" type="button">Annuleren</button><button id="sourceEditSave" type="button" class="primary">Opslaan</button></div></form>`;document.body.appendChild(d);d.querySelector('#sourceEditCancel').onclick=()=>window.closeHuizeChaosOverlay?.('source-shopping-edit',d);d.addEventListener('cancel',e=>{e.preventDefault();window.closeHuizeChaosOverlay?.('source-shopping-edit',d)});return d}
window.openShoppingRecipe=(recipeId,planId='',servings='')=>{sessionStorage.setItem('hc-shopping-return-scroll',String(window.scrollY||0));sessionStorage.setItem('hc-shopping-return-week',shoppingWeekKey());localStorage.setItem('household-page','list');sessionStorage.setItem('hc-household-page-session','list');window.location.href=`../recepten/?recipe=${encodeURIComponent(recipeId)}&readonly=shopping&view=ingredients${planId?`&plan=${encodeURIComponent(planId)}`:''}${servings?`&servings=${encodeURIComponent(servings)}`:''}`};
window.openSourceShoppingEdit=(type,id,index)=>{const d=ensureSourceEditDialog();let row=type==='occasion'?occasionShoppingRows().find(x=>String(x.eventId)===String(id)&&x.index===Number(index)):recipeShoppingRows().find(x=>String(x.planId)===String(id)&&x.index===Number(index));if(!row)return;sourceEditName.textContent=row.name;sourceEditQty.value=row.qty||'';const storeValues=[...new Set(['Overig',...(stores||[]),...(products||[]).map(x=>x.store),row.store].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nl'));const categoryValues=[...new Set(['Overig',...(categories||[]),...(products||[]).map(x=>x.category),row.category].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nl'));sourceEditStore.innerHTML=storeValues.map(value=>`<option value="${esc(value)}">${esc(value)}</option>`).join('');sourceEditCategory.innerHTML=categoryValues.map(value=>`<option value="${esc(value)}">${esc(value)}</option>`).join('');sourceEditStore.value=row.store||'Overig';sourceEditCategory.value=row.category||'Overig';sourceEditOrigin.textContent=`Herkomst: ${row.sourceName}`;sourceEditRemove.hidden=false;sourceEditRemove.onclick=()=>{if(confirm(`${row.name} van de boodschappenlijst verwijderen?`)){(type==='occasion'?removeOccasionShopping:removeRecipeIngredientFromShopping)(id,Number(index));window.closeHuizeChaosOverlay?.('source-shopping-edit',d)}};sourceEditSave.onclick=()=>{saveSourceShoppingEdit(type,id,Number(index));window.closeHuizeChaosOverlay?.('source-shopping-edit',d)};window.openHuizeChaosOverlay?.('source-shopping-edit',d)}
window.saveSourceShoppingEdit=(type,id,index)=>{const qty=sourceEditQty.value.trim(),store=sourceEditStore.value.trim(),category=sourceEditCategory.value.trim();if(type==='occasion'){let events=[];try{events=JSON.parse(localStorage.getItem('huize-chaos-occasions-v1')||'[]')||[]}catch(_){}const e=events.find(x=>String(x.id)===String(id));if(!e)return;const visible=materializeOccasionShopping(e).filter(x=>(x.buyWeekOverride?x.buyWeek===shoppingWeekKey():weekContainsDate(shoppingWeekKey(),e.date))),target=visible[index];if(!target)return;const key=String(target.text||'').toLowerCase();let actual=(e.shopping||[]).find(x=>String(x.text||'').toLowerCase()===key);if(!actual){actual={...target};(e.shopping??=[]).push(actual)}actual.qty=qty;actual.store=store;actual.category=category;e.shoppingCreated=true;localStorage.setItem('huize-chaos-occasions-v1',JSON.stringify(events));window.dispatchEvent(new Event('huize-chaos-occasions-changed'));window.syncHuizeChaosOccasions?.(events)}else{const old=recipeShoppingRows().find(x=>String(x.planId)===String(id)&&x.index===Number(index));changeRecipeShoppingGroup(id,index,(i,j)=>{if(qty!==old?.qty)i.shoppingQty=j===0?qty:'';i.store=store;i.category=category});return}render()}
function changeOccasionShopping(eventId,visibleIndex,change){
  let events=[];try{events=JSON.parse(localStorage.getItem('huize-chaos-occasions-v1')||'[]')||[]}catch(_){}
  const e=events.find(x=>String(x.id)===String(eventId));if(!e)return;
  const target=materializeOccasionShopping(e).filter(x=>x.buyWeekOverride?x.buyWeek===shoppingWeekKey():weekContainsDate(shoppingWeekKey(),e.date))[visibleIndex];if(!target)return;
  const key=target.text.trim().toLowerCase();
  e.shopping=(e.shopping||[]).filter(x=>String(x.text||'').trim().toLowerCase()!==key);
  e.shopping.push({...target,...change});e.shoppingCreated=true;
  localStorage.setItem('huize-chaos-occasions-v1',JSON.stringify(events));window.syncHuizeChaosOccasions?.(events);render();
}
window.markOccasionBought=(id,index,checked)=>changeOccasionShopping(id,index,{done:Boolean(checked)});
window.removeOccasionShopping=(id,index)=>changeOccasionShopping(id,index,{done:false,removed:true});


window.removeRecipeIngredientFromShopping=(id,index)=>changeRecipeShoppingGroup(id,index,i=>{i.shoppingSelected=false;i.done=false;i.shoppingRemovedAt=Date.now()});
function hc104BoughtIngredient(i){let p=products.find(x=>!x.temporary&&x.stockRole!=="hidden"&&recipeIngredientMatchesProduct(i.ingredient,x)&&String(x.id)===String(i.stockProductId))||products.find(x=>!x.temporary&&x.stockRole!=="hidden"&&recipeIngredientMatchesProduct(i.ingredient,x));if(!p){p=migrateProduct({id:Date.now()+products.length,name:i.ingredient,category:i.category||"Overig",store:i.store||"",stockRole:"standard",status:"In huis"});products.push(p)}p.status="In huis";i.stockProductId=p.id;save()}
window.markRecipeIngredientBought=(id,index,checked)=>changeRecipeShoppingGroup(id,index,i=>{i.done=Boolean(checked);if(checked)hc104BoughtIngredient(i)});
window.addEventListener('huize-chaos-recipe-weeks-changed',()=>{if(typeof page!=='undefined'&&page==='list')render()});
window.addEventListener('huize-chaos-occasions-changed',()=>{if(typeof page!=='undefined'&&page==='list')render()});

function renderShopping(allProducts) {
  renderHcWeekCheck();
  const wl=document.getElementById('shoppingWeekLabel');if(wl)wl.textContent=weekLabel();
  const sourceRows=[...occasionShoppingRows(),...recipeShoppingRows()];
  // Receptregels hebben voorrang: toon hetzelfde product niet nogmaals als losse boodschap.
  // Bestaande producten blijven bewaard, ook bij een handmatig toegevoegd product.
  const arr = allProducts.filter(x => x.shopping && !(x.stockRole==='hidden' && sourceRows.some(r => r.sourceType==='recipe' && recipeIngredientMatchesProduct(r.name,x))));
  const done = arr.filter(x => x.done).length + sourceRows.filter(x=>x.done).length;
  const occasionCount=sourceRows.length;

  $('#count').textContent = `${arr.length + occasionCount} boodschappen · ${done} afgevinkt`;
  const collapseBtn = $('#collapseShoppingBtn');
  if (collapseBtn) collapseBtn.textContent = expandedShoppingGroups.size ? 'Alles inklappen' : 'Alles uitklappen';
  $('#processDoneBar').classList.toggle('visible', done > 0);
  $('#clearDone').textContent = done ? `Afgevinkte producten van lijst halen (${done})` : 'Afgevinkte producten van lijst halen';

  document.querySelectorAll('[data-group]').forEach(button => {
    button.classList.toggle('active', button.dataset.group === group);
  });

  if (!arr.length && !occasionCount) {
    content.innerHTML = '<div class="empty">Geen producten gevonden.</div>';
    return;
  }

  const stores = groups(arr, 'store');
  const chips = document.getElementById('storeChips');
  if (chips) {
    chips.innerHTML = `<button class="store-chip ${shoppingStoreFilter === 'all' ? 'active' : ''}" type="button" onclick="setShoppingStoreFilter('all');document.getElementById('storeFilterMenu')?.removeAttribute('open')">Alle winkels (${arr.length})</button>` +
      stores.map(([storeName, items]) => `<button class="store-chip ${shoppingStoreFilter === storeName ? 'active' : ''}" type="button" onclick="setShoppingStoreFilter('${encodeURIComponent(storeName)}');document.getElementById('storeFilterMenu')?.removeAttribute('open')">${esc(storeName)} (${items.length})</button>`).join('');
    const storeSummary = document.querySelector('#storeFilterMenu>summary');
    if (storeSummary) storeSummary.innerHTML = `${shoppingStoreFilter === 'all' ? 'Winkel' : esc(shoppingStoreFilter)} <span aria-hidden="true">▾</span>`;
  }

  const row = (x, showLocation = false) => {
    const isUrgent = x.status === 'Niet in huis' && x.buyDirectWhenOut;
    return `
    <div class="item shopping-item ${x.done ? 'done' : ''} ${isUrgent ? 'urgent-item' : ''}" data-product-id="${esc(String(x.id))}" role="button" tabindex="0" onclick="editProduct(${x.id})">
      <input class="check" type="checkbox" aria-label="${esc(x.name)} in huis" ${x.done ? 'checked' : ''} onclick="event.stopPropagation()" onchange="markBought(${x.id}, this.checked)">
      <div class="main">
        <div class="name">${esc([quantityText(x), x.name].filter(Boolean).join(' '))}</div>
        ${[showLocation ? x.store : '', showLocation ? x.category : ''].filter(Boolean).length ? `<div class="meta">${[showLocation ? x.store : '', showLocation ? x.category : ''].filter(Boolean).map(esc).join(' · ')}</div>` : ''}
        ${x.cloudSource === 'family' && x.cloudAddedByName ? `<div class="added-by">Toegevoegd door ${esc(firstName(x.cloudAddedByName))}</div>` : ''}
        ${memoHtml(x)}
      </div>
      <details class="shopping-item-menu" onclick="event.stopPropagation()">
        <summary aria-label="Acties voor ${esc(x.name)}" title="Acties">⋮</summary>
        <div class="shopping-item-menu-popover">
          <button type="button" onclick="editProduct(${x.id})">Wijzigen</button>
          <button class="delete" type="button" onclick="removeFromShopping(${x.id})">Verwijderen</button>
        </div>
      </details>
    </div>`;
  };

  let html = '';
  let visibleItems = arr.map(x=>({...x,_shoppingSource:'stock'}));
  let visibleSource = sourceRows.map(x=>({...x,_shoppingSource:'source'}));
  if (group === 'store' && shoppingStoreFilter !== 'all') {
    visibleItems = visibleItems.filter(x => (x.store || 'Overig') === shoppingStoreFilter);
    visibleSource = visibleSource.filter(x => (x.store || 'Overig') === shoppingStoreFilter);
  }
  const sourceRow=x=>`<div class="item shopping-item source-shopping-item ${x.done?'done':''}" role="button" tabindex="0" onclick="openSourceShoppingEdit('${x.sourceType}','${x.sourceType==='occasion'?String(x.eventId).replace(/'/g,"\\'"):String(x.planId).replace(/'/g,"\\'")}',${x.index})"><input class="check" type="checkbox" aria-label="${esc(x.name)} in huis" ${x.done?'checked':''} onclick="event.stopPropagation()" onchange="${x.sourceType==='occasion'?`markOccasionBought('${String(x.eventId).replace(/'/g,"\\'")}',${x.index},this.checked)`:`markRecipeIngredientBought('${x.planId}',${x.index},this.checked)`}"><div class="main"><div class="name source-shopping-name">${esc(hc98ShoppingLabel(x))}</div>${x.sourceType==='occasion'?`<div class="meta source-shopping-meta">${esc(x.sourceName)}</div>`:''}</div>${x.sourceType==='recipe'&&x.recipeId?`<button class="mini-recipe-button" type="button" title="Recept bekijken" aria-label="Recept bekijken" onclick="event.stopPropagation();hc98RecipeLinks('${String(x.planId).replace(/'/g,"\\'")}',${x.index})">R</button>`:''}</div>`;
  const combined=[...visibleSource,...visibleItems];
  if(combined.length){
    html=groups(combined,group).map(([groupName,items])=>renderShoppingGroup(groupName,items,1,'',x=>x._shoppingSource==='source'?sourceRow(x):row(x))).join('');
  }

  const sourcePrintable=[...occasionShoppingRows(),...recipeShoppingRows()].filter(x=>!x.done).map(x=>({name:x.name,category:x.category||'Overig',quantity:x.qty||'',unit:'',memo:x.sourceName||'',status:x.status||'Niet in huis'})); const printable = [...arr.filter(x => !x.done),...sourcePrintable];
  // Printblokken worden bewust kleiner gemaakt dan een hele categorie.
  // Zo kan een grote categorie over meerdere kolommen lopen en blijven de 4 kolommen
  // veel gelijkmatiger gevuld. Kleine categorieën blijven als één blok bij elkaar.
  const printCategories = [];
  groups(printable, 'category').forEach(([categoryName, items]) => {
    const sorted=[...items].sort(shoppingPrioritySort);
    const chunkSize = sorted.length <= 7 ? sorted.length : 6;
    for(let start=0; start<sorted.length; start+=chunkSize){
      const chunk=sorted.slice(start,start+chunkSize);
      let weight = 1.35;
      const rows = chunk.map(x => {
        const isUrgent = x.status === 'Niet in huis' && x.buyDirectWhenOut;
        const qtxt=quantityText(x); const details = [x.memo].filter(Boolean).map(esc).join(' · ');
        weight += 1 + (details ? .55 : 0) + (String(x.name).length > 28 ? .4 : 0) + (details.length > 36 ? .35 : 0);
        return `<div class="print-item ${isUrgent ? 'urgent-item' : ''}">
          <span class="print-check" aria-hidden="true"></span>
          <div><div class="print-name">${esc([qtxt,x.name].filter(Boolean).join(' '))}</div>${details ? `<div class="print-meta">${details}</div>` : ''}</div>
        </div>`;
      }).join('');
      const heading = start===0 ? categoryName : `${categoryName} · vervolg`;
      printCategories.push({weight,html:`<section class="print-category"><h2>${esc(heading)}</h2>${rows}</section>`});
    }
  });

  // V1.3.116 - natuurlijke printvolgorde: eerst de huidige kolom vullen,
  // daarna pas doorstromen naar de volgende kolom.
  const printHtml=printCategories.map(category=>category.html).join('');

  const recipeHeads=plannedRecipeTitles(); const headsHtml=recipeHeads.length?`<div class="print-week-recipes"><h1>Week ${Number(shoppingWeekKey().slice(-2))}</h1><ul>${recipeHeads.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''; content.innerHTML = `<div class="screen-shopping">${html}</div>${headsHtml}<div class="print-shopping">${printHtml}</div>`;
}


window.setShoppingStoreFilter = encodedStore => {
  const store = encodedStore === 'all' ? 'all' : decodeURIComponent(encodedStore);
  shoppingStoreFilter = store;
  localStorage.setItem('household-shopping-store-filter', store);
  render();
};

window.markBought = (id, checked) => {
  const x = products.find(x => x.id === id);
  if (!x) return;
  x.done = Boolean(checked);
  if(checked){x.status="In huis";x.temporary=false;if(x.stockRole==="hidden")x.stockRole="standard";}
  save();
  render();
};

window.removeFromShopping = id => {
  requestProductDelete(id, 'shopping');
};

function bindShoppingEvents() {
  document.querySelectorAll('[data-group]').forEach(button => {
    button.onclick = () => {
      group = button.dataset.group;
      localStorage.setItem('household-group', group);
      render();
    };
  });

  $('#collapseShoppingBtn').onclick = toggleAllShopping; const wl=$('#shoppingWeekLabel');if(wl){wl.textContent=weekLabel();wl.onclick=()=>{selectedShoppingWeek=currentShoppingWeekKey();localStorage.setItem('hc-shopping-selected-week',selectedShoppingWeek);render()};wl.title='Tik om naar de huidige week te gaan';wl.style.cursor='pointer'}$('#prevShoppingWeek').onclick=()=>shiftShoppingWeek(-1);$('#nextShoppingWeek').onclick=()=>shiftShoppingWeek(1);
  $('#printList').onclick = () => window.print();
  document.addEventListener('click', event => {
    document.querySelectorAll('.shopping-item-menu[open]').forEach(menu => {
      if (!menu.contains(event.target)) menu.removeAttribute('open');
    });
  });
  document.addEventListener('toggle', event => {
    if (!event.target.matches?.('.shopping-item-menu') || !event.target.open) return;
    document.querySelectorAll('.shopping-item-menu[open]').forEach(menu => {
      if (menu !== event.target) menu.removeAttribute('open');
    });
  }, true);

  $('#clearDone').onclick = () => {
    products = products.filter(x => {
      if (x.shopping && x.done && x.temporary) return false;
      if (x.shopping && x.done) {
        x.status = 'In huis';
        x.shopping = false;
        x.done = false;
        if (x.cloudSource === 'family') x.cloudSource = 'stock';
      }
      return true;
    });
    // Verwijder ook afgevinkte recept- en gelegenheidsboodschappen pas na deze knop.
    let events=[];try{events=JSON.parse(localStorage.getItem('huize-chaos-occasions-v1')||'[]')||[]}catch(_){}
    events.forEach(e=>{if(Array.isArray(e.shopping))e.shopping=e.shopping.map(x=>x.done?{...x,done:false,removed:true}:x)});
    localStorage.setItem('huize-chaos-occasions-v1',JSON.stringify(events));window.syncHuizeChaosOccasions?.(events);
    const plans=recipeWeekPlans();plans.forEach(p=>{let changed=false;if(Array.isArray(p.ingredients))p.ingredients.forEach(x=>{if(x.done){x.done=false;x.shoppingSelected=false;x.shoppingRemovedAt=Date.now();changed=true}});if(changed)p.changedAt=Date.now()});
    localStorage.setItem('huize-chaos-recipe-weeks-v1',JSON.stringify(plans));window.dispatchEvent(new Event('huize-chaos-recipe-weeks-changed'));
    save();
    render();
  };
}

// V1.3.116 - terug uit recept naar dezelfde plek in boodschappenlijst
window.addEventListener('load',()=>{const wk=sessionStorage.getItem('hc-shopping-return-week');if(wk){selectedShoppingWeek=wk;localStorage.setItem('hc-shopping-selected-week',wk);sessionStorage.removeItem('hc-shopping-return-week');setTimeout(()=>{render();const y=Number(sessionStorage.getItem('hc-shopping-return-scroll')||0);sessionStorage.removeItem('hc-shopping-return-scroll');window.scrollTo(0,y)},80)}});

document.querySelector('#hc105Week')?.addEventListener('click',()=>{sessionStorage.setItem('hc105-return-week',shoppingWeekKey());sessionStorage.setItem('hc-shopping-return-scroll',String(window.scrollY));location.href='../recepten/?hc104return=1&hcnav=1'});
