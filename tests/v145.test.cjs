const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))}};
const env=(extra={})=>{const c={Date,JSON,console,URL,URLSearchParams,location:{search:""},scrollTo(){},Response,crypto:require('node:crypto').webcrypto,localStorage:storage(),document:{body:{classList:{toggle(){}}},getElementById:()=>null,addEventListener(){}},addEventListener(){},...extra};c.window=c;return vm.createContext(c)};
const execute=(c,s)=>vm.runInContext(s,c);
test('Weekcheck: selectie bewaart productstatus, geen dubbele of onbedoelde toevoegingen',()=>{
 const products=[{id:1,stockRole:'standard',status:'Niet in huis'},{id:2,stockRole:'standard'},{id:3,stockRole:'standard',shopping:true,done:true},{id:4,stockRole:'meal'},{id:5,stockRole:'standard',stockExcluded:true}];let saves=0;
 const sessionStorage=storage(),c=env({products,page:"list",sessionStorage,hc1473ShoppingParams:new URLSearchParams(),isWeeklyStock:p=>p.stockRole==='standard'&&!p.stockExcluded,save:()=>saves++,render(){}});execute(c,read('boodschappen/js/shopping.js').split('function renderHcWeekCheck()')[0]);
 c.hcToggleWeekBuy(2,true);c.hcToggleWeekBuy(3,true);c.hcToggleWeekBuy(4,true);c.hcToggleWeekBuy(5,true);c.hcAddWeekSelected();
 assert.equal(products[0].status,'Niet in huis');assert.equal(products[0].shopping,undefined);assert.equal(products[1].shopping,true);assert.equal(products[2].done,true);assert.equal(products[3].shopping,undefined);assert.equal(products[4].shopping,undefined);assert.equal(saves,1);
 c.hcAddWeekSelected();assert.equal(saves,1);
});
test('Voorraad: status omzetten en bestaande boodschappenstatus behouden bij herhaalde selecties',()=>{
 const products=[{id:1,status:'Niet in huis',shopping:true,done:true}];const c=env({products,save(){},render(){}});
 const s=read('boodschappen/js/stock.js');execute(c,s.slice(s.indexOf('window.cycleStatus ='),s.indexOf("document.addEventListener('DOMContentLoaded'")));
 c.cycleStatus(1);assert.equal(products[0].status,'In huis');c.toggleStockBuy(1,true);assert.equal(products[0].done,true);c.cycleStatus(1);assert.equal(products[0].done,false);
});
test('Home: alleen avondeten, geplande gerechten met én zonder datum, geen overslaan-markers',()=>{
 const c=env({readJson:()=>[],HUIZE_CHAOS_RECIPES:[]});const s=read('index.html');execute(c,s.slice(s.indexOf('  function homeMealGroup('),s.indexOf('  function renderWeekMenu()')));
 c.plans=[{recipeId:'1',title:'Zonder dag',mealKind:'Avondeten'},{recipeId:'2',title:'Met dag',mealKind:'Avondeten',mealDate:'2027-01-03'},{recipeId:'3',title:'Legacy',mealDate:'2027-01-03'},{recipeId:'4',title:'Lunch',mealKind:'Lunch'},{recipeId:'5',title:'Ontbijt',mealSlot:'06:30'},{hc126Skip:true,title:'Overslaan'}];
 const out=execute(c,'homeGroupedMeals(plans,null,p=>p.title+";")');assert.match(out,/Wel avondeten gepland/);assert.match(out,/Zonder dag;Met dag;Legacy;/);assert.doesNotMatch(out,/Lunch|Ontbijt|Overslaan/);
 assert.match(execute(c,'homeGroupedMeals([],null,p=>p.title)'),/Geen avondeten/);
 assert.match(s,/plan\.cooked=Boolean\(input\.checked\)/);
});
test('Afval: datumvalidatie, eenmalig, tweewekelijkse cyclus, datumgrens en zomertijd',()=>{
 const c=env();execute(c,read('hc-waste.js'));const t=c.hcWasteTest;
 assert.throws(()=>t.normalize([{type:'Papier',date:'2027-02-30',interval:4}]));
 assert.throws(()=>t.normalize([{type:'Papier',date:'2027-02-20',interval:53}]));
 assert.equal(t.nextPickup({date:'2027-01-01',interval:0},new Date(2027,0,2,12)),null);
 assert.equal(t.nextPickup({date:'2027-01-01',interval:2},new Date(2027,0,2,12)),'2027-01-15');
 assert.equal(t.nextPickup({date:'2027-03-19',interval:2},new Date(2027,3,2,12)),'2027-04-02');
 assert.equal(t.nextPickup({date:'2027-01-01',interval:4},new Date(2027,0,1,12)),'2027-01-01');
 assert.equal(t.normalize([]).length,0);
});
test('Offline routes: each module gets its own HTML, unknown path not Home, assets not HTML',async()=>{
 const handlers={};const cache={match:async k=>typeof k==='string'&&k.endsWith('index.html')?new Response(k):undefined};
 const c=env({self:{location:{origin:'https://test.example'},registration:{scope:'https://test.example/HC/'},addEventListener:(k,fn)=>handlers[k]=fn},caches:{open:async()=>cache},fetch:async()=>{throw Error('offline')}});
 execute(c,read('service-worker.js'));
 const request=async(relative,mode='navigate')=>{let result;handlers.fetch({request:{url:'https://test.example/HC/'+relative,method:'GET',mode},respondWith:p=>result=p});return result};
 for(const mod of ['boodschappen','recepten','gezinsplanner','auto','aankopen','notities','gelegenheden','backup','onderhoud'])assert.equal(await (await request(mod+'/?hcnav=module')).text(),'./'+mod+'/index.html');
 assert.equal((await request('onbekend/')).status,503);
 assert.equal((await request('onbekend.js','cors')).type,'error');
});
test('Kassabon en menu: herkenbaar invoerveld, navigatie naar juiste module, versie 147.3',()=>{
 assert.match(read('boodschappen/js/insight.js'),/aria-label="Productnaam" class="receipt-line-name"/);
 assert.match(read('boodschappen/style.css'),/input\.receipt-line-name\{border:1px solid/);
 assert.match(read('hc-module-nav.js'),/recepten\/\?hcnav=module/);
 assert.match(read('index.html'),/id="homeShoppingQuick" href="boodschappen\/\?hcnav=home&page=list"/);
 assert.match(read('hc-module-nav.js'),/hc1473-nav/);
 assert.match(read('index.html'),/V1\.4\.202\.147\.3/);
});

test('146: afval alleen huidige kalenderweek, inclusief reeds verstreken ophaaldag',()=>{const c=env();execute(c,read('hc-waste.js'));const rows=[{type:'Papier',date:'2026-12-28',interval:4},{type:'GFT',date:'2027-01-03',interval:0},{type:'Rest',date:'2027-01-04',interval:0}];assert.equal(c.hcWasteTest.weekPickups(rows,new Date(2027,0,2,12)).map(x=>x.type).join(','),'Papier,GFT');});
test('146: producten vóór boncontrole, bestaande velden behouden',()=>{const s=read('boodschappen/index.html');assert.ok(s.indexOf('id="receiptProductRows"')<s.indexOf('id="receiptTotal"'));for(const id of ['receiptPasteText','receiptFile','receiptKoopzegels','receiptStatiegeldRetour','receiptNote','receiptSave'])assert.ok(s.includes('id="'+id+'"'));});
