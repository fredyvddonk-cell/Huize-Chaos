const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const app=read('boodschappen/js/app.js'), html=read('boodschappen/index.html'), firebase=read('boodschappen/js/firebase.js');
function context(page='stock'){
 const fields=new Map(), get=id=>{if(!fields.has(id))fields.set(id,{value:'',checked:false,hidden:false,open:false,dataset:{},options:[],querySelector:()=>({disabled:false}),add(o){this.options.push(o)}});return fields.get(id)};
 let previous=[],saves=0;
 const ctx=vm.createContext({page,products:[],stores:[],esc:String,Option:function(text,value){this.value=value},$:get,refreshStockLocationSelect(){},updatePackageSizeFields(){},stockCheckTime:()=>0,stockCheckLabel:()=>'',openHuizeChaosOverlay(){},refreshCats(){},closeModal(){},render(){},renderCategorySuggestions(){},alert(){},Date,URLSearchParams,window:{},save(){ctx.hc1476ReconcileProducts(ctx.products,previous);previous=JSON.parse(JSON.stringify(ctx.products));saves++}});
 vm.runInContext("const STANDARD_STOCK_NAMES=new Set();function normalizeStockName(n){return n;}"+app.slice(app.indexOf('function isWeeklyStock'),app.indexOf('window.hcSetWeeklyStock'))+app.slice(app.indexOf('function hc1476Needs'),app.indexOf('function migrateProduct'))+app.slice(app.indexOf('function normalizedProductName'),app.indexOf('function dedupeProductsByName'))+app.slice(app.indexOf('function findExistingProductByName'),app.indexOf('// V1.3.116'))+app.slice(app.indexOf('function openModal'),app.indexOf('function closeModal'))+app.slice(app.indexOf('function hc1476UpdateFormType'),app.indexOf('function initApp')),ctx);
 return {ctx,get,submit(){ctx.hc1476SubmitProduct({preventDefault(){}})},snapshot(){previous=JSON.parse(JSON.stringify(ctx.products))}};
}
for(const page of ['list','stock','manage'])test('Unified form create/edit route '+page,()=>{
 const {ctx,get,submit}=context(page);ctx.openModal();assert.equal(get('#hc1476ProductExtra').open,false);
 assert.equal(get('#stockRole').value,page==='list'?'temporary':'meal');
 get('#productName').value='Testpasta';get('#stockRole').value='standard';get('#stockStatus').value='Niet in huis';get('#stockLocation').value='Kast 1.1';get('#memo').value='bewaar';submit();
 const p=ctx.products[0];assert.equal(p.shopping,true);assert.equal(p.shoppingAutoStock,true);assert.equal(p.shoppingManual,false);assert.equal(p.stockLocation,'Kast 1.1');
 p.id='uuid-123';ctx.openModal(p);assert.equal(get('#memo').value,'bewaar');assert.equal(get('#stockRole').value,'standard');get('#stockStatus').value='In huis';submit();assert.equal(p.shopping,false);assert.equal(ctx.products.length,1);
});
test('Manual need survives stock toggles, recipe plans untouched',()=>{
 const {ctx,snapshot}=context(),p={id:1,weeklyStock:true,stockRole:'standard',status:'In huis',shopping:true,shoppingManual:true,done:false};ctx.products.push(p);snapshot();
 p.status='Niet in huis';ctx.save();assert.equal(p.shoppingAutoStock,true);p.status='In huis';ctx.save();assert.equal(p.shoppingAutoStock,false);assert.equal(p.shopping,true);assert.equal(p.shoppingManual,true);
});
test('Meal has no auto need; S/M and exclusion undo reconcile',()=>{
 const {ctx,snapshot}=context(),p={id:1,weeklyStock:false,stockRole:'meal',status:'Niet in huis',shopping:false};ctx.products.push(p);snapshot();p.weeklyStock=true;p.stockRole='standard';ctx.save();assert.equal(p.shopping,true);p.stockExcluded=true;ctx.save();assert.equal(p.shopping,false);p.stockExcluded=false;ctx.save();assert.equal(p.shopping,true);p.stockRole='meal';p.weeklyStock=false;ctx.save();assert.equal(p.shopping,false);
});
test('Duplicate one-time entry reuses product and adds manual need',()=>{
 const {ctx,get,submit}=context('list');ctx.products.push({id:'uuid-1',name:'Pasta',weeklyStock:true,stockRole:'standard',shopping:true,shoppingManual:false,shoppingAutoStock:true,status:'Niet in huis'});ctx.openModal();get('#productName').value=' pasta ';submit();assert.equal(ctx.products.length,1);assert.equal(ctx.products[0].shoppingManual,true);assert.equal(ctx.products[0].shoppingAutoStock,true);
});
test('One-time grocery and optional fields preserved',()=>{
 const {ctx,get,submit}=context('list');ctx.openModal();get('#productName').value='Eenmalig';submit();assert.equal(ctx.products[0].temporary,true);assert.equal(ctx.products[0].shopping,true);assert.equal(ctx.products[0].stockRole,'hidden');
});
test('Cloud shopping fields independent of inventory',()=>{
 const c=vm.createContext({user:{uid:'owner',displayName:'Fredy'}});vm.runInContext(firebase.slice(firebase.indexOf('function inventoryProductData'),firebase.indexOf('function inventoryProducts'))+firebase.slice(firebase.indexOf('function cloudData'),firebase.indexOf('function cloudChanged')),c);
 const p={id:1,name:'Pasta',shopping:true,shoppingManual:false,shoppingAutoStock:true};const inv=c.inventoryProductData(p),cloud=c.cloudData(p);
 assert.equal('shoppingAutoStock' in inv,false);assert.equal('shoppingManual' in inv,false);assert.equal(cloud.shoppingAutoStock,true);assert.equal(cloud.shoppingManual,false);
});
test('One form, collapsed extras and three selectable types',()=>{
 assert.equal((html.match(/id="form"/g)||[]).length,1);assert.match(html,/<details id="hc1476ProductExtra" class=/);assert.doesNotMatch(html,/id="fixedProduct"/);assert.match(html,/value="temporary">Eenmalige boodschap/);
 assert.match(app,/window.editProduct = id => openModal/);assert.match(app,/openModal\(null, prefillName\)/);
});
test('Cloud snapshot keeps newer local deletion, uses provenance for remote need, preserves fixed inventory on remote removal',()=>{
 let products=[{id:'p',name:'Pasta',shopping:false,shoppingManual:false,shoppingAutoStock:false,status:'In huis',cloudId:'item',cloudSource:'stock',shoppingUpdatedAt:100}];
 const c=vm.createContext({Map,Date,cloudReady:false,remoteItems:new Map(),syncPending:false,applyingCloud:false,role:'owner',window:{getHuizeChaosProducts:()=>products,replaceHuizeChaosProducts:p=>{products=p}},scheduleSync(){},scheduleInventorySync(){},setSyncStatus(){},sameRemoteItems:()=>false,inventoryNameKey:n=>n.toLowerCase()});
 vm.runInContext(firebase.slice(firebase.indexOf('function applySnapshot'),firebase.indexOf('let hc134_refreshItemsFromServer')),c);
 const snap=(rows)=>({forEach:cb=>rows.forEach(([id,data])=>cb({id,data:()=>data}))});
 c.applySnapshot(snap([['item',{localId:'p',name:'Pasta',source:'stock',temporary:false,shoppingAutoStock:true,shoppingManual:false,clientUpdatedAt:50}]]));
 assert.equal(products[0].shopping,false);assert.equal(products[0].cloudPending,true);
 c.applySnapshot(snap([]));assert.equal(products.length,1);assert.equal(products[0].status,'In huis');assert.equal(products[0].cloudId,undefined);
 c.applySnapshot(snap([['new',{localId:'p',name:'Pasta',source:'stock',temporary:false,shoppingAutoStock:true,shoppingManual:false,clientUpdatedAt:200}]]));
 assert.equal(products.length,1);assert.equal(products[0].shoppingAutoStock,true);assert.equal(products[0].shoppingManual,false);
 products[0].status='Niet in huis';c.applySnapshot(snap([]));assert.equal(products[0].status,'Niet in huis');assert.equal(products[0].shopping,false);
});
test('Recipe stock mutation preserves manual need and changes automatic provenance independently',()=>{
 const source=read('recepten/app.js');const key='household-products-v2';
 let p={id:'a',status:'Niet in huis',weeklyStock:true,stockRole:'standard',shopping:true,shoppingManual:true,shoppingAutoStock:true};
 let memory=JSON.stringify([p]);const c=vm.createContext({Date,localStorage:{getItem:k=>memory,setItem:(k,v)=>{assert.equal(k,key);memory=v}}});
 vm.runInContext(source.slice(source.indexOf('function hc1476SaveRecipeStock'),source.indexOf('const stockRecipeButton')),c);
 p.status='In huis';c.hc1476SaveRecipeStock([p]);assert.equal(p.shoppingAutoStock,false);assert.equal(p.shoppingManual,true);assert.equal(p.shopping,true);
});
