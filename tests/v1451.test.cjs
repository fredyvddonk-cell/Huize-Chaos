const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const coreP=import('data:text/javascript;base64,'+Buffer.from(read('hc-backup-core.js')).toString('base64'));
const storage=initial=>{const m=new Map(Object.entries(initial));return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const row=(id,val)=>({id,data:['map',[['value',['value',val]]]]});
const fixture=async(uid='owner-test')=>{const c=await coreP;const cloud=Object.fromEntries(c.backupPaths(uid).map(p=>[p,[row('old','data')]]));return {format:'huize-chaos-backup',schema:2,version:c.VERSION,uid,createdAt:'2027-01-02T10:00:00Z',cloud,local:{hc104Thing:'yes',huizeChaosPlannerV130:'[]'},files:[{id:'photo',name:'test.jpg',type:'image/jpeg',encoding:'base64',size:4,data:'AAH+/w=='}]}};
test('Volledige back-up: zes online groepen, oude en nieuwe lokale sleutels, alle bonbytes',async()=>{
 const c=await coreP,b=await fixture();assert.equal(c.validateFull(b,b.uid,x=>x),b);assert.equal(c.backupPaths(b.uid).length,6);
 const values={'hc98-prep-selection':'a','hcPersonalHousehold70':'b','hc-waste-schedules-v145':'c','huize-chaos-recipe-weeks-v1':'d','huizeChaosPlannerV130':'e','household-products-v2':'f','firebase:authUser:key':'private','unrelated':'no'};
 assert.equal(Object.keys(c.localSnapshot(storage(values))).length,6);
 const bytes=Uint8Array.from({length:200000},(_,i)=>i%256);const encoded=c.bytesToBase64(bytes);
 assert.deepEqual(c.receiptBytes({encoding:'base64',data:encoded,size:bytes.length}),bytes);
 assert.deepEqual([...c.receiptBytes({data:[0,1,254,255]})],[0,1,254,255]);
});
test('Onvolledige, vreemde, dubbele en beschadigde back-ups worden geweigerd',async()=>{
 const c=await coreP,b=await fixture(),check=x=>c.validateFull(x,b.uid,x=>x);
 assert.throws(()=>check({...b,uid:'other'}),/account/);
 const broken=structuredClone(b);delete broken.cloud[Object.keys(broken.cloud)[0]];assert.throws(()=>check(broken),/Ontbrekende/);
 const duplicate=structuredClone(b);duplicate.cloud[Object.keys(b.cloud)[0]].push(row('old','duplicate'));assert.throws(()=>check(duplicate),/dubbel/);
 assert.throws(()=>check({...b,files:[{...b.files[0],size:5}]}),/onvolledig/);
 assert.throws(()=>check({...b,format:'huize-chaos-local-emergency'}),/volledige/);
 const old=structuredClone(b);old.schema=1;old.files=[{id:'old',name:'',type:'',data:[1,2]}];delete old.cloud[c.ROOT+'/purchases'];assert.equal(check(old),old);old.cloud[c.ROOT+'/purchases']=[];assert.equal(check(old),old);old.cloud[c.ROOT+'/purchases']=[row('legacy','data')];assert.throws(()=>check(old),/gericht herstel/i);
});
test('Veilig herstel: standaard aanvullen zonder overschrijven of verwijderen; vervangen expliciet',async()=>{
 const c=await coreP,old=await fixture(),backup=structuredClone(old),p=c.backupPaths(old.uid)[0];
 old.cloud[p].push(row('newer','keep'));backup.cloud[p]=[row('old','changed'),row('missing','restore')];
 const ops=c.planRestore(old,backup,old.uid);assert.deepEqual(ops.map(o=>o.id),['missing']);assert.equal(ops[0].old,null);
 const replace=c.planRestore(old,backup,old.uid,'replace');assert.deepEqual(replace.map(o=>o.id),['newer','old','missing']);assert.equal(replace[0].data,null);
 backup.cloud[p]=Array.from({length:451},(_,i)=>row('x'+i,'test'));assert.throws(()=>c.planRestore(old,backup,old.uid),/450/);
});
test('Firestore mapvergelijking onafhankelijk van veldvolgorde, time-out geeft fout',async()=>{
 const c=await coreP;assert.equal(c.canonical(['map',[['a',['value',1]],['b',['value',2]]]]),c.canonical(['map',[['b',['value',2]],['a',['value',1]]]]));
 assert.notEqual(c.canonical(['value',1]),c.canonical(['value',2]));await assert.rejects(c.withTimeout(new Promise(()=>{}),10,'Gegevens'),/duurt te lang/);
});
function mockFirestore(uid,core){
 const store=new Map(),history=core.ROOT+'/members/'+uid+'/backupHistory';
 const key=(a,...parts)=>[typeof a==='string'?a:a?.path,...parts].filter(Boolean).join('/');
 const ref=(a,...parts)=>({path:key(a,...parts)});
 const snap=(p)=>({id:p.split('/').pop(),ref:{path:p},exists:()=>store.has(p),data:()=>store.get(p)});
 const getDocsFromServer=async r=>{if(r.path===core.ROOT+'/purchases')throw Error('permission-denied');const docs=[...store.keys()].filter(k=>k.startsWith(r.path+'/')&&!k.slice(r.path.length+1).includes('/')).sort().map(snap);return {docs,size:docs.length}};
 const getDocFromServer=async r=>snap(r.path);
 let writes=0;
 const runTransaction=async(_db,fn)=>{const ops=[];const result=await fn({get:getDocFromServer,set:(r,v)=>ops.push([r.path,v]),delete:r=>ops.push([r.path,null])});for(const [p,v] of ops){writes++;if(v===null)store.delete(p);else store.set(p,v);}return result;};
 const writeBatch=()=>{const ops=[];return {delete:r=>ops.push(r.path),commit:async()=>ops.forEach(p=>store.delete(p))}};
 const context={...core,collection:ref,doc:ref,getDocFromServer,getDocsFromServer,runTransaction,writeBatch,Timestamp:class{},Bytes:class{},GeoPoint:class{},DocumentReference:class{},dayKey:()=> '2027-01-02',lossReport(){},saveLocalRecovery(){},listLocalRecovery(){},console,TextEncoder,Map,Set,Date,JSON,Number,Array,Object,Promise,Error};
 for(const p of core.backupPaths(uid))store.set(p+'/doc',{name:'data '+p,emoji:'♻'});
 return {context,store,history,get writes(){return writes}};
}
test('Automatische online back-up: echte productielogica met nep-Firebase, eenmalig per dag, delen controleren',async()=>{
 const c=await coreP,m=mockFirestore('owner-test',c);const ctx=vm.createContext(m.context);
 const code=read('hc-backup-history.js').replace(/^import .*;\n/gm,'').replace(/^export \{.*?\};\n/gm,'').replace(/\bexport /g,'')+'\nthis.api={ensureDailyHistory,readCloudHistory,listCloudHistory};';
 vm.runInContext(code,ctx);
 const [first,second]=await Promise.all([ctx.api.ensureDailyHistory({},'owner-test'),ctx.api.ensureDailyHistory({},'owner-test')]);assert.equal(first.exists,false);assert.equal(second.exists,false);
 const backup=await ctx.api.readCloudHistory({},'owner-test','2027-01-02');assert.equal(Object.keys(backup.cloud).length,6);
 const writes=m.writes;assert.equal((await ctx.api.ensureDailyHistory({},'owner-test',{force:true})).exists,true);assert.equal(m.writes,writes);
 const meta=m.history+'/2027-01-02';m.store.delete(meta+'/parts/0');await assert.rejects(ctx.api.readCloudHistory({},'owner-test','2027-01-02'),/Niet alle/);
 await assert.rejects(ctx.api.ensureDailyHistory({},'owner-test',{force:true}),/Niet alle/);assert.equal(m.writes,writes);
});
test('Handmatige exportknop blijft bruikbaar als herstelgeschiedenis niet reageert; echte downloadlink na voorbereiding',async()=>{
 const core=await coreP;const elements=new Map(),ids=[...read('backup/index.html').matchAll(/id="([^"]+)"/g)].map(x=>x[1]);
 for(const id of ids)elements.set(id,{id,hidden:false,disabled:true,textContent:'',value:'',files:[],replaceChildren(){},add(){},removeAttribute(k){delete this[k]},scrollIntoView(){},addEventListener(){},removeEventListener(){}});
 const uid='owner-test';let authCallback,blob,cloudRead=0;
 const doc=(_db,p)=>({path:p});
 const dbObj={close(){},transaction(){return {objectStore(){return {getAllKeys:()=>mockRequest(['file']),getAll:()=>mockRequest([new Blob([Uint8Array.of(0,255)],{type:'image/jpeg'})])}}}}};
 function mockRequest(result){const q={result};queueMicrotask(()=>q.onsuccess?.());return q;}
 const local=storage({'hcPersonalHousehold70':'[]','firebase:secret':'secret'});
 const ctx=vm.createContext({...core,window:{HUIZE_CHAOS_RECIPES:[]},document:{getElementById:id=>elements.get(id)},navigator:{},console,Blob,File:globalThis.File,URL:{createObjectURL:b=>{blob=b;return 'blob:fixture'},revokeObjectURL(){}},setTimeout,clearTimeout,localStorage:local,indexedDB:{open:()=>mockRequest(dbObj)},initializeApp:()=>({}),getAuth:()=>({currentUser:{uid}}),getFirestore:()=>({}),getRedirectResult:async()=>null,onAuthStateChanged:(_auth,cb)=>{authCallback=cb},doc,collection:doc,getDocFromServer:async()=>({data:()=>({role:'owner'})}),getDocsFromServer:async r=>{cloudRead++;if(r.path===core.ROOT+'/purchases')throw Error('permission-denied');return {docs:r.path===core.ROOT+'/insight'?[{id:'largePurchase-test',data:()=>({kind:'largePurchase'})}]:[]}},listCloudHistory:()=>new Promise(()=>{}),listLocalRecovery:async()=>[],decodeCloud:(_db,v)=>v,encode:v=>['map',Object.entries(v)],Option:class{},confirm:()=>false});
 // Disable long timeout timers in this test's pending-history simulation.
 ctx.withTimeout=(p)=>p;
 const code=read('backup/app.js').replace(/^import .*;\n/gm,'');
 vm.runInContext(code,ctx);await authCallback({uid});assert.equal(elements.get('export').disabled,false);
 await elements.get('export').onclick();assert.equal(cloudRead,6);assert.equal(elements.get('downloadLink').href,'blob:fixture');assert.match(elements.get('exportStatus').textContent,/Back-up klaar/);
 const json=JSON.parse(await blob.text());assert.equal(json.schema,2);assert.equal(json.cloud[core.ROOT+'/insight'][0].id,'largePurchase-test');assert.equal(json.local.hcPersonalHousehold70,'[]');assert.equal(json.local['firebase:secret'],undefined);assert.deepEqual([...core.receiptBytes(json.files[0])],[0,255]);
});
test('Herstelknop: geen write vóór veiligheidskopie; aanvullen met nep-Firebase bewaart bestaande documenten',async()=>{
 const core=await coreP,uid='owner-test',before=await fixture(uid),backup=structuredClone(before),p=Object.keys(before.cloud)[0];
 backup.cloud[p]=[row('old','changed'),row('missing','restore')];backup.local.hcNewThing='new';backup.local.hc104Thing='changed';
 const elements=new Map();for(const m of read('backup/index.html').matchAll(/id="([^"]+)"/g)){const listeners=new Map();elements.set(m[1],{hidden:false,disabled:true,value:'',textContent:'',files:[],replaceChildren(){},add(){},removeAttribute(k){delete this[k]},scrollIntoView(){},addEventListener(k,fn){listeners.set(k,fn)},removeEventListener(k){listeners.delete(k)},fire(k){listeners.get(k)?.()}})}
 elements.get('restoreMode').value='missing';const local=storage(before.local);let authCallback,writes=[],localFiles=[],confirmations=0;
 const docs=new Map(before.cloud[p].map(x=>[p+'/'+x.id,x.data]));
 const ctx=vm.createContext({...core,window:{HUIZE_CHAOS_RECIPES:[]},document:{getElementById:id=>elements.get(id)},navigator:{},console,Blob,File:globalThis.File,URL:{createObjectURL:()=> 'blob:safety',revokeObjectURL(){}},setTimeout,clearTimeout,localStorage:local,initializeApp:()=>({}),getAuth:()=>({currentUser:{uid}}),getFirestore:()=>({}),getRedirectResult:async()=>null,onAuthStateChanged:(_auth,cb)=>{authCallback=cb},doc:(_db,path,id)=>({path:id?path+'/'+id:path}),collection(){},getDocFromServer:async()=>({data:()=>({role:'owner'})}),listCloudHistory:async()=>[],listLocalRecovery:async()=>[],decodeCloud:(_db,v)=>v,encode:v=>v,Option:class{},confirm:()=>{confirmations++;return true},runTransaction:async(_db,fn)=>{const pending=[];await fn({get:async ref=>({exists:()=>docs.has(ref.path),data:()=>docs.get(ref.path)}),set:(ref,data)=>pending.push([ref.path,data]),delete:ref=>pending.push([ref.path,null])});for(const [key,data] of pending){writes.push([key,data]);if(data!==null)docs.set(key,data);else docs.delete(key)}},fakeBefore:before,fakeBackup:backup,fakeFiles:(files,replace)=>{localFiles.push({files,replace})}});
 vm.runInContext(read('backup/app.js').replace(/^import .*;\n/gm,''),ctx);await authCallback({uid});
 vm.runInContext('snapshot=async()=>fakeBefore;writeFiles=async(files,replace)=>fakeFiles(files,replace);selected=fakeBackup;',ctx);
 // Cancel after preparing the safety copy.
 let pending=elements.get('restore').onclick();await new Promise(r=>setImmediate(r));assert.equal(writes.length,0);assert.equal(elements.get('safetyConfirm').disabled,true);elements.get('safetyCancel').onclick();await pending;assert.equal(writes.length,0);assert.equal(localFiles.length,0);
 // Retry; explicit download link click and confirmation.
 pending=elements.get('restore').onclick();await new Promise(r=>setImmediate(r));assert.equal(writes.length,0);elements.get('downloadLink').fire('click');assert.equal(elements.get('safetyConfirm').disabled,false);elements.get('safetyConfirm').onclick();await pending;
 assert.equal(writes.length,1);assert.equal(writes[0][0],p+'/missing');assert.deepEqual(docs.get(p+'/old'),before.cloud[p][0].data);assert.equal(local.getItem('hc104Thing'),before.local.hc104Thing);assert.equal(local.getItem('hcNewThing'),'new');assert.equal(localFiles[0].replace,false);assert.equal(confirmations,3);
});
