const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('Weekcheck selection survives a module change, groups by location and clears after add',()=>{
 const map=new Map(),sessionStorage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 const products=[{id:1,name:'Melk',location:'Koelkast'},{id:2,name:'Rijst',location:'Voorraadkast'},{id:3,name:'Bestaand',location:'Koelkast',shopping:true,done:true}];
 function load(resume){
  const host={hidden:true,innerHTML:''};const ctx={sessionStorage,hc1473ShoppingParams:new URLSearchParams(resume?'hcresume=1':''),Date,products,page:'list',isWeeklyStock:()=>true,stockLocationName:p=>p.location,compareStockLocationNames:(a,b)=>a.localeCompare(b),esc:s=>s,save(){},render(){},scrollTo(){},document:{body:{classList:{toggle(){}}},getElementById:id=>id==='hcWeeklyCheck'?host:null}};ctx.window=ctx;
  vm.createContext(ctx);vm.runInContext(read('boodschappen/js/shopping.js').split('let expandedShoppingGroups')[0],ctx);return {ctx,host};
 }
 let a=load(false);a.ctx.hcToggleWeekPanel();a.ctx.hcToggleWeekBuy(1,true);
 a=load(true);a.ctx.renderHcWeekCheck();assert.match(a.host.innerHTML,/Koelkast/);assert.match(a.host.innerHTML,/Voorraadkast/);assert.match(a.host.innerHTML,/data-hc-week-buy="1" checked/);assert.doesNotMatch(a.host.innerHTML,/Bestaand/);
 a.ctx.hcAddWeekSelected();assert.equal(products[0].shopping,true);assert.equal(products[2].done,true);
 a=load(true);a.ctx.renderHcWeekCheck();assert.doesNotMatch(a.host.innerHTML,/data-hc-week-buy/);assert.equal(JSON.parse(map.get('hc1473-week-check-session')).ids.length,0);
});
test('Navigation links resolve from repository subpath; all six modules and legacy tools available',()=>{
 class El {constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.classList={toggle(){},add(){}}}append(...x){this.children.push(...x)}appendChild(x){this.append(x);return x}setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}addEventListener(){}}
 for(const route of ['', 'gezinsplanner/', 'boodschappen/index.html','backup/','onderhoud/']){
  const body=new El('body'),tiles=new El('nav'),here='https://example.test/HC/'+route;
  body.dataset.hcPlannerModule='household';
  const ctx={URL,location:new URL(here),history:{state:{}},document:{currentScript:{src:'https://example.test/HC/hc-module-nav.js?v=1.4.202.147.6'},body,createElement:t=>new El(t),getElementById:k=>k==='hc1473-module-tiles'&&route===''?tiles:null,querySelectorAll:()=>[],addEventListener(){}},addEventListener(){}};ctx.window=ctx;
  vm.runInNewContext(read('hc-module-nav.js'),ctx);
  const bar=body.children.at(-1),panel=body.children.at(-2);
  assert.equal(bar.children.length,8);assert.equal(bar.children[0].href,'https://example.test/HC/');
  for(const a of [...bar.children,...panel.children].filter(x=>x.href)){const url=new URL(a.href);assert.ok(url.pathname.startsWith('/HC/'));const p=url.pathname.slice(4)||'index.html';assert.ok(fs.existsSync(path.join(root,p.endsWith('/')?p+'index.html':p)),p);}
  if(route==='')assert.equal(tiles.children.length,6);
 }
});
test('All active HTML pages use one versioned shared nav; service worker assets exist',()=>{
 for(const dir of ['','boodschappen','gezinsplanner','recepten','aankopen','auto','notities','gelegenheden','backup','onderhoud'])assert.match(read(path.join(dir,'index.html')),/hc-module-nav\.js\?v=1\.4\.202\.147\.6/);
 const assets=JSON.parse(read('service-worker.js').match(/const ASSETS=(\[.*?\]);/)[1]);
 for(const a of assets){const p=a.split('?')[0];assert.ok(fs.existsSync(path.join(root,p)),p)}
});
