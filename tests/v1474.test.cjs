const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const stock=read('boodschappen/js/stock.js'),app=read('boodschappen/js/app.js'),html=read('boodschappen/index.html'),css=read('boodschappen/style.css');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
test('Compact row contains four native buttons, safely escaped product name, no repeated location, memo or checkbox',()=>{
 const ctx=vm.createContext({esc,isWeeklyStock:p=>p.weeklyStock===true});
 vm.runInContext(stock.slice(stock.indexOf('function stockItemHtml'),stock.indexOf('window.setStockCheckCycle')),ctx);
 const product={id:22,name:'Extra lange glutenvrije pasta <speciaal> "test"',status:'In huis',stockLocation:'Kast 1.1',memo:'Aantal bij inventarisatie',shopping:true,weeklyStock:true};
 const row=ctx.stockItemHtml(product);
 assert.equal((row.match(/<button\b/g)||[]).length,4);
 assert.match(row,/data-stock-edit="22"/);assert.match(row,/data-stock-status="22"/);
 assert.match(row,/aria-checked="true"/);assert.match(row,/✓/);assert.match(row,/&lt;speciaal&gt;/);
 assert.doesNotMatch(row,/Kast 1\.1|Aantal bij inventarisatie|Kopen|<input|stock-swipe|stock-actions/);
 assert.match(ctx.stockItemHtml({...product,status:'Niet in huis'}),/aria-checked="false".*✕/);
});
test('Status toggle saves stock and check date without implicitly adding groceries',()=>{
 const products=[{id:22,name:'Pasta',status:'In huis',shopping:false,done:false}];let saves=0,renders=0;
 const ctx=vm.createContext({products,Date,save:()=>saves++,render:()=>renders++});
 ctx.window=ctx;
 vm.runInContext(stock.slice(stock.indexOf('window.cycleStatus ='),stock.indexOf("document.addEventListener('DOMContentLoaded'")),ctx);
 ctx.cycleStatus('22');assert.equal(products[0].status,'Niet in huis');assert.equal(products[0].shopping,false);assert.ok(products[0].stockCheckedAt>0);
 ctx.cycleStatus('22');assert.equal(products[0].status,'In huis');assert.equal(products[0].shopping,false);
 assert.equal(saves,2);assert.equal(renders,2);
});
test('Controls fit narrow screens independently of legacy CSS; moved actions remain accessible',()=>{
 assert.match(css,/\.hc1475-stock-row\s*\{[^}]*grid-template-columns:minmax\(0,1fr\) repeat\(3,32px\)/);
 assert.match(css,/\.hc1475-stock-name>span\{[^}]*min-width:0;overflow-wrap:anywhere;white-space:normal/);
 assert.match(css,/\.hc1475-stock-row \.hc1475-stock-action\s*\{[^}]*width:32px;height:32px/);
 assert.match(stock,/button\[data-stock-edit\]/);assert.match(stock,/editProduct\(button.dataset.stockEdit\)/);
 for(const id of ['hc1474StockDetails','stockDetailBuy','stockConfirmDetail','stockRemoveDetail','memo','stockLocation','stockRole'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/if\(Boolean\(edited.shopping\)!==shopping\)\{edited.shopping=shopping;edited.done=false;\}/);
 assert.match(app,/removeFromStock\(id\)/);
});
