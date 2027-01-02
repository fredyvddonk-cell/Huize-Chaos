let expandedStockCategories = new Set(JSON.parse(localStorage.getItem('household-expanded-stock') || '[]'));
// Voorraadfilters zijn tijdelijk. Een Weekcheck of Maandcheck opent altijd
// met alle producten binnen die check, nooit met een oud opgeslagen filter.
// Eén controle per vaste plek; oude checkCycle-gegevens blijven bewaard voor compatibiliteit.
let stockView = 'location';
let stockLocationFilter = localStorage.getItem('household-stock-location-filter') || '';
const STOCK_VIEW_HELP = {
  standard: 'Standaard voorraad', meal: 'Maaltijdvoorraad',
  location: 'Per vaste plek', spices: 'Alle kruiden en specerijen'
};
const CHECK_LABEL = {week:'Weekcheck',month:'Maandcheck',work:'Alleen bij Wat kan ik maken?',rare:'Zelden'};
function stockSpice(p){return String(p.category||'').toLocaleLowerCase('nl').includes('kruiden') || /\b(kruidenmix|rub|specerij)\b/i.test(String(p.name||''));}
function stockLocationName(p){return String(p.stockLocation||'').trim() || 'Nog indelen';}
function compareStockLocationNames(a,b){
  if(a==='Nog indelen')return b==='Nog indelen'?0:1;
  if(b==='Nog indelen')return -1;
  const ai=stockLocations.indexOf(a),bi=stockLocations.indexOf(b);
  if(ai>=0&&bi>=0)return ai-bi;
  if(ai>=0)return -1;if(bi>=0)return 1;
  return a.localeCompare(b,'nl',{numeric:true});
}
function stockCheckTime(p){return Number(p.stockCheckedAt)||0;}
function stockCheckLabel(p){const t=stockCheckTime(p);return t?new Date(t).toLocaleDateString('nl-NL'):'Nog niet gecontroleerd';}
window.confirmStockProduct=id=>{
  const p=products.find(item=>String(item.id)===String(id));if(!p)return;
  p.stockCheckedAt=Date.now();
  save();
  // Alleen in de productdetails de controledatum tonen.
  const button=document.getElementById('stockConfirmDetail');
  if(button && button.dataset.stockCheck===String(id)){
    button.textContent='Gecontroleerd op '+stockCheckLabel(p);
    button.title='Opnieuw gecontroleerd markeren';
  }
  const visible=stockProductsForView(products.filter(x=>!x.temporary && x.name.toLowerCase().includes(String(search?.value||" ").trim().toLowerCase())));
  const progress=document.getElementById("stockProgress");
  if(progress)progress.textContent=`${visible.filter(item=>stockCheckTime(item)).length} van ${visible.length} met controledatum`;
};
window.setStockLocationFilter=value=>{
  stockLocationFilter=String(value||'');localStorage.setItem('household-stock-location-filter',stockLocationFilter);
  expandedStockCategories.clear(); if(stockLocationFilter)expandedStockCategories.add(stockLocationFilter);
  saveStockExpansion();render();
};
function updateStockLocationPicker(){
  const picker=document.getElementById('stockLocationPicker');
  if(!picker)return;
  picker.hidden=stockView!=='location';
  const select=document.getElementById('stockLocationFilter');
  const locations=[...new Set(products.filter(p=>!p.temporary && p.stockRole!=='hidden').map(stockLocationName))]
    .sort(compareStockLocationNames);
  if(stockLocationFilter&&!locations.includes(stockLocationFilter))stockLocationFilter='';
  select.innerHTML='<option value="">Alle plekken</option>'+locations.map(loc=>`<option value="${esc(loc)}" ${loc===stockLocationFilter?'selected':''}>${esc(loc)}</option>`).join('');
  document.getElementById('stockProgress').textContent='';
}
function saveStockExpansion() {
  localStorage.setItem('household-expanded-stock', JSON.stringify([...expandedStockCategories]));
}

window.toggleStockCategory = encodedName => {
  const name = decodeURIComponent(encodedName);
  if (expandedStockCategories.has(name)) expandedStockCategories.delete(name);
  else expandedStockCategories.add(name);
  saveStockExpansion();
  render();
};

window.toggleAllStock = () => {
  if (expandedStockCategories.size) {
    expandedStockCategories.clear();
  } else {
    const visible=stockProductsForView(products);
    if(stockView==='location')visible.forEach(p=>expandedStockCategories.add(stockLocationName(p)));
    else groups(visible,'category').forEach(([name])=>expandedStockCategories.add(name||'Overig'));
  }
  saveStockExpansion();
  render();
};

window.setStockView = next => {
  if (!['all','standard','meal','location','spices'].includes(next)) return;
  stockView = next;
  expandedStockCategories.clear();
  saveStockExpansion();
  const menu = document.querySelector('.stock-filter-menu');
  if (menu) menu.open = false;
  render();
};

function updateStockViewControls(){
  document.querySelectorAll('[data-stock-view]').forEach(button=>button.classList.toggle('active',button.dataset.stockView===stockView));
  updateStockLocationPicker();
}

// V147.5: product name and three independent, compact row actions.
function stockItemHtml(x){
  const home=x.status==='In huis', standard=isWeeklyStock(x), id=esc(String(x.id)), name=esc(x.name);
  return `<div class="hc1475-stock-row" data-product-id="${id}">
    <button class="hc1475-stock-name" type="button" data-stock-edit="${id}" aria-label="Open ${name}"><span>${name}</span></button>
    <button class="hc1475-stock-action hc1475-stock-role" type="button" data-stock-role="${id}" role="checkbox" aria-checked="${standard}" aria-label="${name}: ${standard?'Standaardvoorraad':'Maaltijdvoorraad'} (wijzigen)" title="${standard?'Standaardvoorraad – tik voor maaltijdvoorraad':'Maaltijdvoorraad – tik voor standaardvoorraad'}">${standard?'S':'M'}</button>
    <button class="hc1475-stock-action hc1475-stock-status" type="button" data-stock-status="${id}" role="checkbox" aria-checked="${home}" aria-label="${name}: ${home?'In huis':'Niet in huis'} (wijzigen)" title="${home?'In huis':'Niet in huis'}"><span aria-hidden="true">${home?'✓':'✕'}</span></button>
    <button class="hc1475-stock-action hc1475-stock-remove" type="button" data-stock-remove="${id}" aria-label="${name} uit Voorraad halen" title="Uit voorraad halen"><span aria-hidden="true" class="hc1475-trash-icon"></span></button>
  </div>`;
}

window.setStockCheckCycle = (id, cycle) => {
  if (!['week','month','work','rare'].includes(cycle)) return;
  const product = products.find(x => String(x.id) === String(id));
  if (!product) return;
  product.checkCycle = cycle;
  save();
  render();
};

window.setStockRole = (id, role) => {
  if (!['standard','meal'].includes(role)) return;
  const product = products.find(x => String(x.id) === String(id));
  if (!product) return;
  product.stockRole = role;
  product.weeklyStock = role === 'standard';
  save();
  render();
};

window.hc1475ToggleStockRole = id => {
  const product=products.find(x=>String(x.id)===String(id));
  if(!product || product.stockExcluded || product.temporary || product.stockRole==='hidden')return;
  window.setStockRole(id,isWeeklyStock(product)?'meal':'standard');
};

function stockProductsForView(arr){
  const all=(arr||[]).filter(p=>!p.stockExcluded && !p.temporary && p.stockRole!=='hidden');
  const query=typeof search!=='undefined'&&String(search?.value||'').trim();
  // Zoeken blijft altijd wereldwijd, ongeacht de gekozen vaste plek.
  if(query)return all;
  if(stockView==='spices')return all.filter(stockSpice);
  let visible=all;
  if(stockView==='location'&&stockLocationFilter)visible=visible.filter(p=>stockLocationName(p)===stockLocationFilter);
  if(stockView==='standard')visible=visible.filter(isWeeklyStock);
  if(stockView==='meal')visible=visible.filter(p=>!isWeeklyStock(p));
  return visible;
}

function stockUndoHtml(){
  const id=window.lastStockRemovedId;
  const product=id&&products.find(x=>String(x.id)===String(id)&&x.stockExcluded);
  return product?`<div class="stock-undo-message hc1475-undo" role="status"><span>${esc(product.name)} uit voorraad gehaald</span><button type="button" data-stock-restore="${esc(String(product.id))}">Ongedaan maken</button></div>`:'';
}
function renderStock(arr) {
  updateStockViewControls();
  const visible = stockProductsForView(arr);
  if (!visible.length) {
    const emptyText='Geen producten voor deze selectie.';
    content.innerHTML = `${stockUndoHtml()}<div class="empty">${emptyText}</div>`;
    return;
  }

  let rows='';
  const standardGrouping = stockView !== 'location';
  if(standardGrouping){
    // V1.4.103: de actuele productcategorie is leidend. De oude PTE-indeling
    // bepaalt alleen welke producten standaardvoorraad zijn, niet waar een
    // handmatig verplaatst product wordt weergegeven.
    const preferredOrder=stockView==='spices'?[]:[...STANDARD_STOCK_LAYOUT.map(([category])=>category),...(categories||[])];
    const order=[...new Set(preferredOrder)];
    const grouped=new Map();
    visible.forEach(product=>{
      const category=String(product.category||'Overig').trim()||'Overig';
      if(!grouped.has(category)) grouped.set(category,[]);
      grouped.get(category).push(product);
    });
    const categoryNames=[...grouped.keys()].sort((a,b)=>{
      const ai=order.indexOf(a),bi=order.indexOf(b);
      if(ai<0&&bi<0)return a.localeCompare(b,'nl',{sensitivity:'base'});
      if(ai<0)return 1;if(bi<0)return -1;return ai-bi;
    });
    rows=categoryNames.map(category=>{
      const items=grouped.get(category).sort(sortProducts);
      const collapsed=stockView==='spices'?false:!expandedStockCategories.has(category);
      return `<section class="stock-category ${collapsed?'collapsed':''}">
        <div class="shopping-group-head stock-category-head">
          <button class="stock-category-toggle" type="button" onclick="toggleStockCategory('${encodeURIComponent(category)}')"><span>${esc(category)}</span><span>${collapsed?'⌄':'⌃'}</span></button>
        </div>
        <div class="shopping-group-body">${items.map(stockItemHtml).join('')}</div>
      </section>`;
    }).join('');
  }else{
    const grouped=new Map();
    visible.forEach(p=>{const key=stockLocationName(p);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(p)});
    rows=[...grouped.entries()].sort((a,b)=>compareStockLocationNames(a[0],b[0])).map(([categoryName,items])=>{
      const collapsed=stockLocationFilter ? false : !expandedStockCategories.has(categoryName);
      return `<section class="stock-category ${collapsed?'collapsed':''}">
        <div class="shopping-group-head stock-category-head ${stockView==='location'?'stock-location-head':''}">
          <button class="stock-category-toggle" type="button" onclick="toggleStockCategory('${encodeURIComponent(categoryName)}')"><span>${esc(categoryName)}</span><span>${collapsed?'⌄':'⌃'}</span></button>
        </div>
        <div class="shopping-group-body">${items.sort((a,b)=>String(a.name).localeCompare(String(b.name),'nl',{sensitivity:'base'})).map(stockItemHtml).join('')}</div>
      </section>`;
    }).join('');
  }
  const intro=(stockView==='meal')?`<div class="stock-meal-intro"><strong>Eerst opmaken</strong><span>Hier blijft je volledige houdbare maaltijdvoorraad zichtbaar. <b>In huis</b> telt mee bij recepten; <b>Niet in huis</b> blijft hier staan zodat je het later eenvoudig weer op In huis kunt zetten.</span></div>`:'';
  const checked=visible.filter(p=>stockCheckTime(p)).length;
  const progress=document.getElementById('stockProgress');if(progress)progress.textContent=`${checked} van ${visible.length} met controledatum`;
  content.innerHTML = `${stockUndoHtml()}${intro}<div class="stock-tools"><button class="clear" type="button" onclick="toggleAllStock()">${expandedStockCategories.size?'Alles inklappen':'Alles uitklappen'}</button></div>${rows}`;

}

window.openStockCategoryAdd = encodedCategory => {
  openModal(null);
  const name = decodeURIComponent(encodedCategory);
  if (stockView === 'location') {
    $('#stockLocation').value = name === 'Locatie nog instellen' ? '' : name;
    $('#checkCycle').value = 'week';
  } else {
    $('#category').value = name;
  }
};

window.setCategoryStockStatus = (encodedCategory, status) => {
  const category = decodeURIComponent(encodedCategory);
  if (!['Kruiden', 'Bewaarproducten (voorraad)'].includes(category)) return;
  if (!['In huis', 'Niet in huis'].includes(status)) return;
  if (!confirm(`Alle producten in ${category} op “${status}” zetten?`)) return;
  products.forEach(product => {
    if (product.category === category) {
      product.status = status;
      product.done = false;
    }
  });
  save();
  render();
};

window.cycleStatus = id => {
  const x = products.find(x => String(x.id) === String(id));
  if (!x) return;
  const statuses = ['In huis', 'Niet in huis'];
  x.status = statuses[(statuses.indexOf(x.status) + 1) % statuses.length];
  if(x.status==='Niet in huis')x.done = false;
  x.stockCheckedAt = Date.now();
  save();
  render();
};

window.toggleStockBuy = (id, checked) => {
  const x = products.find(x => String(x.id) === String(id));
  if (!x) return;
  if(x.shopping===Boolean(checked))return;
  x.shopping = Boolean(checked);
  x.done = false;
  save();
  render();
};

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('stockLocationFilter')?.addEventListener('change',event=>setStockLocationFilter(event.target.value));
  document.querySelectorAll('[data-stock-view]').forEach(button => {
    button.addEventListener('click', () => setStockView(button.dataset.stockView));
  });
  document.addEventListener('click', event => {
    const button=event.target.closest?.('button[data-stock-check]');
    if(!button)return;
    event.preventDefault();event.stopPropagation();
    window.confirmStockProduct(button.dataset.stockCheck);
  });
  document.addEventListener('click', event => {
    const button=event.target.closest?.('button[data-stock-edit]');
    if(!button)return;
    event.preventDefault();
    editProduct(button.dataset.stockEdit);
  });
  document.addEventListener('click', event => {
    const button=event.target.closest?.('button[data-stock-role]');
    if(!button)return;
    event.preventDefault();event.stopPropagation();
    window.hc1475ToggleStockRole(button.dataset.stockRole);
  });
  document.addEventListener('click', event => {
    const button=event.target.closest?.('button[data-stock-restore]');
    if(!button)return;
    event.preventDefault();event.stopPropagation();
    window.restoreToStock(button.dataset.stockRestore);
  });
  // V1.4.113: voorraadstatus en Kopen via event-delegatie. Zo blijven beide acties
  // los van elkaar werken, ook op mobiel en na een her-render van de voorraadlijst.
  document.addEventListener('click', event => {
    const button=event.target.closest?.('button[data-stock-status]');
    if(!button)return;
    event.preventDefault();
    event.stopPropagation();
    window.cycleStatus(button.dataset.stockStatus);
  });
  document.addEventListener('change', event => {
    const input=event.target.closest?.('input[data-stock-buy]');
    if(!input)return;
    event.stopPropagation();
    window.toggleStockBuy(input.dataset.stockBuy,input.checked);
  });
  document.addEventListener('click', event => {
    const button=event.target.closest?.('button[data-stock-remove]');
    if(!button)return;
    event.preventDefault();event.stopPropagation();
    window.removeFromStock?.(button.dataset.stockRemove);
  });
  updateStockViewControls();
});
