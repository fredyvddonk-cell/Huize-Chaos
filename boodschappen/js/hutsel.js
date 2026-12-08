let hutselItems = JSON.parse(localStorage.getItem('household-hutsel-v1') || '[]');

function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth()+1).padStart(2,'0');
  const d = String(date.getDate()).padStart(2,'0');
  return `${y}-${m}-${d}`;
}
function tomorrowKey() {
  const d = new Date(); d.setDate(d.getDate()+1); return localDateKey(d);
}
function saveHutsel(options = {}) {
  localStorage.setItem('household-hutsel-v1', JSON.stringify(hutselItems));
  if (!options.fromCloud) window.dispatchEvent(new Event('huize-chaos-hutsel-changed'));
}

function hutselItemKey(item){
  return item?.sourceProductId ? `product:${String(item.sourceProductId)}` : `item:${String(item?.id ?? '')}`;
}
function mergeHutselItems(remote = [], local = []){
  const merged = new Map();
  [...remote, ...local].forEach(item => {
    if (!item) return;
    const key = hutselItemKey(item);
    const current = merged.get(key);
    if (!current || Number(item.changedAt || item.id || 0) >= Number(current.changedAt || current.id || 0)) merged.set(key, item);
  });
  return [...merged.values()];
}
window.getHuizeChaosHutselData = () => ({
  hutselItems: hutselItems.map(x => ({...x})),
  freezerMeals: freezerMeals.map(x => ({...x}))
});
window.applyHuizeChaosHutselData = data => {
  const remoteHutsel = Array.isArray(data?.hutselItems) ? data.hutselItems : [];
  const remoteFreezer = Array.isArray(data?.freezerMeals) ? data.freezerMeals : [];
  hutselItems = remoteHutsel.map(x => ({...x}));
  freezerMeals = remoteFreezer.map(x => ({...x}));
  localStorage.setItem('household-hutsel-v1', JSON.stringify(hutselItems));
  localStorage.setItem('household-freezer-meals-v1', JSON.stringify(freezerMeals));
  if (typeof render === 'function' && page === 'hutsel') render();
};
window.mergeHuizeChaosHutselData = data => ({
  hutselItems: mergeHutselItems(Array.isArray(data?.hutselItems) ? data.hutselItems : [], hutselItems),
  freezerMeals: mergeHutselItems(Array.isArray(data?.freezerMeals) ? data.freezerMeals : [], freezerMeals)
});
function normalizeHutselDates() {
  const today = localDateKey();
  let changed = false;
  hutselItems.forEach(x => {
    // Alles waarvan de geplande dag verstreken is, hoort nu bij Vandaag.
    if (!x.useDate || x.useDate < today) { x.useDate = today; changed = true; }
  });
  if (changed) saveHutsel();
}
function openHutselModal(item=null) {
  $('#hutselEditId').value = item?.id || '';
  $('#hutselName').value = item?.name || '';
  $('#hutselNote').value = item?.note || '';
  const day = item?.useDate === tomorrowKey() ? 'tomorrow' : 'today';
  document.querySelector(`input[name="hutselDay"][value="${day}"]`).checked = true;
  window.openHuizeChaosOverlay?.('hutsel-edit', $('#hutselModal'));
}
function closeHutselModal(){ window.closeHuizeChaosOverlay?.('hutsel-edit', $('#hutselModal')); }

window.sendStockToHutsel = id => {
  const product = products.find(x => String(x.id) === String(id));
  if (!product) return;

  const quantity = [product.quantity, product.unit].filter(Boolean).join(' ');
  const note = quantity || product.memo || '';
  const isFreezer = String(product.stockLocation || '').toLowerCase() === 'vriezer';
  const existing = hutselItems.find(x => String(x.sourceProductId) === String(product.id));

  if (existing) {
    existing.name = product.name || existing.name;
    existing.note = note;
    existing.freezer = isFreezer;
    existing.changedAt = Date.now();
    if (!isFreezer && !existing.useDate) existing.useDate = localDateKey();
  } else {
    hutselItems.push({
      id: Date.now(),
      sourceProductId: String(product.id),
      name: product.name || '',
      note,
      useDate: isFreezer ? '' : localDateKey(),
      freezer: isFreezer,
      changedAt: Date.now()
    });
  }

  saveHutsel();
  render();
};



function renderHutsel() {
  normalizeHutselDates();
  const q = search.value.trim().toLowerCase();
  const arr = hutselItems.filter(x => !x.freezer && (x.name.toLowerCase().includes(q) || (x.note||'').toLowerCase().includes(q)));
  const today=localDateKey(), tomorrow=tomorrowKey();
  const section=(title,items,cls)=>`
    <section class="hutsel-section ${cls}">
      <h2 class="section">${title} <span class="hutsel-count">${items.length}</span></h2>
      ${items.length ? items.map(x=>`
        <div class="item hutsel-item">
          <button class="hutsel-done" type="button" onclick="finishHutsel(${x.id})" aria-label="${esc(x.name)} opgebruikt">✓</button>
          <div class="main" onclick="editHutsel(${x.id})" role="button">
            <div class="name">${esc(x.name)}</div>
            ${x.note ? `<div class="meta">${esc(x.note)}</div>`:''}
          </div>
          <button class="small" type="button" onclick="editHutsel(${x.id})">Wijzig</button>
        </div>`).join('') : `<div class="hutsel-empty">Niets voor ${title.toLowerCase()}.</div>`}
    </section>`;
  const t=arr.filter(x=>x.useDate===today);
  const tm=arr.filter(x=>x.useDate===tomorrow);
  content.innerHTML=`<div class="hutsel-intro"><strong>Wat moet eerst op?</strong><span>Restjes blijven los van je boodschappenlijst.</span></div>${localStorage.getItem("hc104-hutsel-undo")?'<button class="small" onclick="hc104UndoHutsel()">Laatste selectie ongedaan maken</button>':''}${section('Vandaag',t,'today')}${section('Morgen',tm,'tomorrow')}${freezerHtml(q)}`;
}
window.finishHutsel=id=>{
  const removed=hutselItems.find(x=>x.id===id);if(removed)localStorage.setItem("hc104-hutsel-undo",JSON.stringify({kind:"hutsel",item:removed}));hutselItems=hutselItems.filter(x=>x.id!==id);
  saveHutsel(); render();
};
window.editHutsel=id=>openHutselModal(hutselItems.find(x=>x.id===id));

function bindHutselEvents(){
  $('#hutselForm').onsubmit=e=>{
    e.preventDefault();
    const name=$('#hutselName').value.trim();
    if(!name)return;
    const id=Number($('#hutselEditId').value);
    const day=document.querySelector('input[name="hutselDay"]:checked').value;
    const data={name,note:$('#hutselNote').value.trim(),useDate:day==='tomorrow'?tomorrowKey():localDateKey(),changedAt:Date.now()};
    if(id) Object.assign(hutselItems.find(x=>x.id===id),data);
    else hutselItems.push({id:Date.now(),...data});
    saveHutsel(); closeHutselModal(); render();
  };
  $('#hutselCancel').onclick=closeHutselModal;
  $('#hutselModal').onclick=e=>{if(e.target.id==='hutselModal')closeHutselModal();};
}


let freezerMeals = JSON.parse(localStorage.getItem('household-freezer-meals-v1') || '[]');
function saveFreezerMeals(options={}){localStorage.setItem('household-freezer-meals-v1',JSON.stringify(freezerMeals));if(!options.fromCloud)window.dispatchEvent(new Event('huize-chaos-hutsel-changed'));}
function openFreezerModal(item=null){
  $('#freezerModalTitle').textContent=item?'Diepvriesmaaltijd wijzigen':'Diepvriesmaaltijd toevoegen';
  $('#freezerEditId').value=item?.id||'';
  $('#freezerName').value=item?.name||'';
  $('#freezerPortions').value=item?.portions||1;
  $('#freezerDate').value=item?.frozenDate||localDateKey();
  $('#freezerNote').value=item?.note||'';
  window.openHuizeChaosOverlay?.('freezer-edit', $('#freezerModal'));
}
function closeFreezerModal(){window.closeHuizeChaosOverlay?.('freezer-edit', $('#freezerModal'));}
function freezerHtml(q=''){
  const meals=freezerMeals.filter(x=>x.name.toLowerCase().includes(q)||(x.note||'').toLowerCase().includes(q));
  const stockItems=hutselItems.filter(x=>x.freezer && (x.name.toLowerCase().includes(q)||(x.note||'').toLowerCase().includes(q)));
  const count=meals.reduce((n,x)=>n+Number(x.portions||0),0)+stockItems.length;
  const mealRows=meals.sort((a,b)=>a.name.localeCompare(b.name,'nl')).map(x=>`
      <div class="item hutsel-item">
        <button class="freezer-take" type="button" onclick="decrementFreezerMeal(${x.id})">−1</button>
        <div class="main" onclick="editFreezerMeal(${x.id})" role="button"><div class="name">${esc(x.name)}</div><div class="meta">${x.portions} ${Number(x.portions)===1?'portie':'porties'}${x.frozenDate?' · '+esc(x.frozenDate):''}${x.note?' · '+esc(x.note):''}</div></div>
        <button class="small" type="button" onclick="editFreezerMeal(${x.id})">Wijzig</button><button class="small" type="button" onclick="deleteFreezerMeal(${x.id})">Verwijder</button>
      </div>`).join('');
  const stockRows=stockItems.sort((a,b)=>a.name.localeCompare(b.name,'nl')).map(x=>`
      <div class="item hutsel-item">
        <button class="hutsel-done" type="button" onclick="finishHutsel(${x.id})" aria-label="${esc(x.name)} uit Hutsel Frutsel verwijderen">✓</button>
        <div class="main" role="button"><div class="name">${esc(x.name)}</div>${x.note?`<div class="meta">${esc(x.note)}</div>`:''}</div>
      </div>`).join('');
  return `<section class="hutsel-section freezer-section">
    <div class="freezer-heading"><h2 class="section">Diepvries <span class="hutsel-count">${count}</span></h2><button class="small freezer-add" type="button" onclick="openFreezerModal()">+ Maaltijd</button></div>
    ${stockRows}${mealRows}${(!stockRows&&!mealRows)?'<div class="hutsel-empty">Nog niets in Hutsel Frutsel diepvries.</div>':''}
  </section>`;
}
window.openFreezerModal=openFreezerModal;
window.editFreezerMeal=id=>openFreezerModal(freezerMeals.find(x=>x.id===id));
window.decrementFreezerMeal=id=>{
  const x=freezerMeals.find(x=>x.id===id); if(!x)return;
  localStorage.setItem("hc104-hutsel-undo",JSON.stringify({kind:"freezer",item:{...x}}));x.portions=Math.max(0,Number(x.portions||0)-1);
  if(x.portions===0) freezerMeals=freezerMeals.filter(m=>m.id!==id);
  saveFreezerMeals();render();
};
window.takeFreezerMeal=id=>{
  const x=freezerMeals.find(x=>x.id===id); if(!x)return;
  const choice=prompt('Wanneer wil je deze portie gebruiken? Typ Vandaag of Morgen.','Morgen');
  if(choice===null)return;
  const v=choice.trim().toLowerCase();
  if(v!=='vandaag'&&v!=='morgen'){alert('Kies Vandaag of Morgen.');return;}
  hutselItems.push({id:Date.now(),name:x.name,note:'1 portie uit diepvries',useDate:v==='morgen'?tomorrowKey():localDateKey(),changedAt:Date.now()});
  x.portions=Number(x.portions||1)-1;
  if(x.portions<=0) freezerMeals=freezerMeals.filter(m=>m.id!==id);
  saveFreezerMeals();saveHutsel();render();
};
function bindFreezerEvents(){
  $('#freezerForm').onsubmit=e=>{
    e.preventDefault(); const name=$('#freezerName').value.trim();if(!name)return;
    const id=Number($('#freezerEditId').value);
    const data={name,portions:Math.max(1,Number($('#freezerPortions').value)||1),frozenDate:$('#freezerDate').value,note:$('#freezerNote').value.trim(),changedAt:Date.now()};
    if(id)Object.assign(freezerMeals.find(x=>x.id===id),data);else freezerMeals.push({id:Date.now(),...data});
    saveFreezerMeals();closeFreezerModal();render();
  };
  $('#freezerCancel').onclick=closeFreezerModal;
  $('#freezerModal').onclick=e=>{if(e.target.id==='freezerModal')closeFreezerModal();};
}

window.deleteFreezerMeal=id=>{const x=freezerMeals.find(m=>m.id===id);if(!x||!confirm(`Alle porties van ${x.name} verwijderen?`))return;freezerMeals=freezerMeals.filter(m=>m.id!==id);saveFreezerMeals();render();};

window.hc104UndoHutsel=()=>{const u=JSON.parse(localStorage.getItem("hc104-hutsel-undo")||"null");if(!u)return;const a=u.kind==="freezer"?freezerMeals:hutselItems;const existing=a.find(x=>x.id===u.item.id);if(existing){if(u.kind==="freezer")existing.portions=Number(existing.portions||0)+1;existing.changedAt=Date.now()}else a.push({...u.item,portions:u.kind==="freezer"?1:u.item.portions,changedAt:Date.now()});localStorage.removeItem("hc104-hutsel-undo");if(u.kind==="freezer")saveFreezerMeals();else saveHutsel();render()};
