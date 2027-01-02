const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const stock=read('boodschappen/js/stock.js'),app=read('boodschappen/js/app.js'),css=read('boodschappen/style.css');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
test('S/M switch uses weekly-stock membership and persists the new role independently of presence and shopping',()=>{
 const products=[{id:1,name:'Pasta',stockRole:'meal',weeklyStock:false,status:'Niet in huis',shopping:true,done:true,stockLocation:'Kast 1.1'}];
 let saves=0,renders=0;
 const ctx=vm.createContext({products,esc,isWeeklyStock:p=>p.weeklyStock===true,save:()=>saves++,render:()=>renders++});ctx.window=ctx;
 vm.runInContext(stock.slice(stock.indexOf('function stockItemHtml'),stock.indexOf('function stockProductsForView')),ctx);
 assert.match(ctx.stockItemHtml(products[0]),/data-stock-role="1"[^>]*aria-checked="false"[^>]*>M</);
 ctx.hc1475ToggleStockRole('1');assert.equal(products[0].weeklyStock,true);assert.equal(products[0].stockRole,'standard');
 assert.match(ctx.stockItemHtml(products[0]),/data-stock-role="1"[^>]*aria-checked="true"[^>]*>S</);
 assert.equal(products[0].status,'Niet in huis');assert.equal(products[0].shopping,true);assert.equal(products[0].stockLocation,'Kast 1.1');assert.equal(products[0].done,true);
 ctx.hc1475ToggleStockRole('1');assert.equal(products[0].weeklyStock,false);assert.equal(products[0].stockRole,'meal');assert.equal(saves,2);assert.equal(renders,2);
});
test('Remove and undo only change stock visibility; several removals can be reversed independently',()=>{
 const products=[{id:1,name:'Pasta',stockRole:'standard',weeklyStock:true,shopping:true,status:'In huis',done:true,stockLocation:'Kast 1.1'},{id:2,name:'Rijst',stockRole:'meal',weeklyStock:false,status:'Niet in huis'}];
 const before=structuredClone(products),ctx=vm.createContext({products,esc,save(){},render(){},Date});ctx.window=ctx;
 vm.runInContext(app.slice(app.indexOf('window.lastStockRemovedId = null;'),app.indexOf('// Alleen voor de mobiele swipe in Voorraad')),ctx);
 vm.runInContext(stock.slice(stock.indexOf('function stockUndoHtml'),stock.indexOf('function renderStock')),ctx);
 ctx.removeFromStock('1');ctx.removeFromStock('2');assert.equal(products.length,2);assert.equal(products[0].stockExcluded,true);assert.equal(products[1].stockExcluded,true);
 assert.match(ctx.stockUndoHtml(),/data-stock-restore="2"/);
 ctx.restoreToStock('2');assert.match(ctx.stockUndoHtml(),/data-stock-restore="1"/);
 ctx.restoreToStock('1');assert.equal(ctx.stockUndoHtml(),'');
 for(let i=0;i<products.length;i++){assert.equal(products[i].stockExcluded,false);for(const key of Object.keys(before[i]))assert.deepEqual(products[i][key],before[i][key]);}
 assert.match(stock,/window\.removeFromStock\?\.\(button.dataset.stockRemove\)/);assert.match(stock,/window\.restoreToStock\(button.dataset.stockRestore\)/);
});
test('Narrow viewport width budget: 320, 360, 375 and 390 CSS pixels; fixed action tracks do not overlap name column',()=>{
 const row=css.match(/\.hc1475-stock-row\{([^}]+)\}/)[1];
 assert.match(row,/grid-template-columns:minmax\(0,1fr\) repeat\(3,32px\)/);
 assert.match(row,/gap:4px/);assert.match(row,/padding:0 6px/);assert.match(row,/min-height:36px/);
 assert.match(css,/\.hc1475-stock-name>span\{[^}]+overflow-wrap:anywhere/);
 // Conservative outer page allowance 40px, then 12px row padding, 3 gaps and 3 actions.
 for(const viewport of [320,360,375,390]){const nameWidth=viewport-40-12-3*4-3*32;assert.ok(nameWidth>=160,viewport+'px '+nameWidth);}
 assert.match(css,/\.hc1475-stock-row \.hc1475-stock-action\{[^}]*width:32px;height:32px/);
});
