import {VERSION,localSnapshot,withTimeout,bytesToBase64,receiptBytes,validateFull,planRestore,canonical,backupCounts} from '../hc-backup-core.js?v=1.4.202.145.1';
import {ensureDailyHistory,listCloudHistory,readCloudHistory,listLocalRecovery,saveLocalRecovery,backupPaths,encode,decode as decodeCloud} from '../hc-backup-history.js?v=1.4.202.145.1';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signInWithRedirect,getRedirectResult} from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js';
import {getFirestore,collection,doc,getDocFromServer,getDocsFromServer,runTransaction,Timestamp} from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js';
const firebaseConfig={apiKey:'AIzaSyCk8GcRdAtmlGwfVu21YN_571A8KSQ-TFI',authDomain:'huize-chaos.firebaseapp.com',projectId:'huize-chaos',storageBucket:'huize-chaos.firebasestorage.app',messagingSenderId:'742691644230',appId:'1:742691644230:web:1488577640944cc3d6bb47'};
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app),$=id=>document.getElementById(id);
const root='households/huize-chaos';let owner=null,selected=null,busy=false,recipeSelected=null,historySelected=null,historySources=new Map();
const paths=backupPaths;
const decode=v=>decodeCloud(db,v);
const say=text=>{$('status').textContent=text};
const progress=text=>{$('exportStatus').textContent=text;say(text)};
const bounded=(p,label,ms=25000)=>withTimeout(p,ms,label);
let authGeneration=0,downloadUrl='',downloadGeneration=0,cancelSafety=null;
const authTimer=setTimeout(()=>{if(!authGeneration){say('Aanmelding controleren duurt te lang. Controleer internet of meld je opnieuw aan.');$('exportStatus').textContent='Aanmelding nog niet bevestigd.';}},20000);
const openFiles=()=>bounded(new Promise((resolve,reject)=>{
 const q=indexedDB.open('huize-chaos-receipts',1);
 q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains('files'))q.result.createObjectStore('files')};
 q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error('Bonopslag niet bereikbaar'));q.onblocked=()=>reject(Error('Bonopslag geblokkeerd. Sluit andere HC-tabbladen.'));
}),'Bonopslag openen');
const request=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error||Error('Bonopslag niet bereikbaar'))});
const transactionDone=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=t.onerror=()=>reject(t.error||Error('Bonopslag mislukt'))});
async function readFiles(report=()=>{}){
 const d=await openFiles();
 try{
  const t=d.transaction('files','readonly'),s=t.objectStore('files');
  const [keys,values]=await bounded(Promise.all([request(s.getAllKeys()),request(s.getAll())]),'Bonbestanden lezen');
  if(keys.length!==values.length)throw Error('Bonopslag onvolledig.');
  const result=[];
  // Encode sequentially, avoiding large arrays of one JS number per byte.
  for(let i=0;i<values.length;i++){const b=values[i];if(!(b instanceof Blob))throw Error('Onbekend bonbestand: '+i);report('Bonbestanden verwerken ('+(i+1)+'/'+values.length+')…');const a=new Uint8Array(await bounded(b.arrayBuffer(),'Bonbestand lezen'));result.push({id:String(keys[i]),type:b.type,name:b.name||'',encoding:'base64',size:a.length,data:bytesToBase64(a)});await new Promise(r=>setTimeout(r,0));}
  return result;
 }finally{d.close()}
}
async function writeFiles(files,replace){
 const payload=files.map(f=>{const b=receiptBytes(f);return [f.id,f.name?new File([b],f.name,{type:f.type}):new Blob([b],{type:f.type})]});
 const d=await openFiles();
 try{
  const t=d.transaction('files','readwrite'),end=transactionDone(t),s=t.objectStore('files');
  if(replace)s.clear();
  for(const [id,b] of payload){if(replace)s.put(b,id);else{const r=s.getKey(id);r.onsuccess=()=>{if(r.result===undefined)s.put(b,id)}}}
  await end;
 }finally{d.close()}
}
async function assertOwner(){const u=auth.currentUser;if(!u||u.uid!==owner)throw Error('Meld je opnieuw aan als eigenaar.');const m=await bounded(getDocFromServer(doc(db,root+'/members/'+u.uid)),'Eigenaarscontrole');if(m.data()?.role!=='owner'||auth.currentUser?.uid!==u.uid)throw Error('Alleen de eigenaar heeft toegang.');return u.uid;}
async function snapshot(report=()=>{}){
 report('Eigenaarsrechten controleren…');const uid=await assertOwner(),local=localSnapshot(localStorage);
 const groups=paths(uid);let count=0;
 const results=await Promise.allSettled(groups.map(async p=>{try{const snap=await bounded(getDocsFromServer(collection(db,p)),'Online '+p.split('/').pop());report('Online gegevens ophalen ('+(++count)+'/'+groups.length+')…');return [p,snap.docs.map(d=>({id:d.id,data:encode(d.data())}))]}catch(e){throw Error(p.split('/').pop()+': '+(e.code==='permission-denied'?'geen toegangsrechten':e.message))}}));
 const failures=results.filter(r=>r.status==='rejected');if(failures.length)throw Error('Volledige back-up niet mogelijk. Gegevensgroepen: '+failures.map(r=>r.reason.message).join('; ')+'. Je kunt wel een afzonderlijke lokale noodkopie maken.');
 const files=await readFiles(report);
 if(auth.currentUser?.uid!==uid||owner!==uid)throw Error('Account gewijzigd tijdens de back-up.');
 return validateFull({format:'huize-chaos-backup',schema:2,version:VERSION,uid,createdAt:new Date().toISOString(),cloud:Object.fromEntries(results.map(r=>r.value)),local,files},uid,decode);
}
function clearDownload(){
 if(cancelSafety){const cancel=cancelSafety;cancelSafety=null;cancel()}
 downloadGeneration++;if(downloadUrl)URL.revokeObjectURL(downloadUrl);downloadUrl='';
 const a=$('downloadLink');a.removeAttribute('href');a.removeAttribute('download');$('downloadPanel').hidden=true;$('shareBackup').hidden=true;
}
function download(b,prefix){
 clearDownload();const blob=new Blob([JSON.stringify(b)],{type:'application/json'}),name=`HC-${prefix}-V${b.version||VERSION}-${b.createdAt.replace(/[:.]/g,'-')}.json`;
 downloadUrl=URL.createObjectURL(blob);const a=$('downloadLink');a.href=downloadUrl;a.download=name;a.textContent='Download '+name;$('downloadPanel').hidden=false;
 $('downloadInfo').textContent=(blob.size/1024/1024).toFixed(2)+' MB · Klaar om op te slaan. Controleer na downloaden de map Downloads.';
 let file=null;try{if(typeof File==='function')file=new File([blob],name,{type:'application/json'});}catch{}
 const share=$('shareBackup');let canShare=false;try{canShare=Boolean(file&&navigator.canShare?.({files:[file]}))}catch{}share.hidden=!canShare;share.onclick=()=>{navigator.share({files:[file]}).then(()=>say('Bestand aangeboden om te delen. Controleer waar het is opgeslagen.')).catch(e=>{if(e.name!=='AbortError')say('Delen mislukt. Gebruik de downloadlink. '+e.message)});};
 $('downloadPanel').scrollIntoView?.({block:'nearest'});
 return {name,generation:downloadGeneration};
}
async function safetyDownload(b,prefix){
 const prepared=download(b,prefix);$('safetyActions').hidden=false;$('safetyConfirm').disabled=true;
 say('Sla de veiligheidskopie op voordat je verdergaat. Klik daarna op de bevestiging.');
 return new Promise(resolve=>{
  const link=$('downloadLink'),share=$('shareBackup'),prev=share.onclick;
  function enable(){if(prepared.generation===downloadGeneration)$('safetyConfirm').disabled=false}
  function done(value){cancelSafety=null;$('safetyActions').hidden=true;link.removeEventListener('click',enable);share.onclick=prev;$('safetyConfirm').onclick=null;$('safetyCancel').onclick=null;resolve(value&&prepared.generation===downloadGeneration)}
  cancelSafety=()=>done(false);link.addEventListener('click',enable);
  // A share action may be cancelled: explicit confirmation still required.
  share.onclick=()=>{prev?.();enable()};
  $('safetyConfirm').onclick=()=>done(true);$('safetyCancel').onclick=()=>done(false);
 });
}
const validate=b=>validateFull(b,owner,decode);
function controls(){
 $('login').disabled=busy;$('export').disabled=!owner||busy;$('localExport').disabled=!owner||busy;$('file').disabled=!owner||busy;$('restore').disabled=!owner||busy||!selected;$('restoreMode').disabled=!owner||busy;
 for(const id of ['historyRefresh','historyMake','historyChoice','historyFile','historyKind','historyMode'])$(id).disabled=!owner||busy;
 $('historyRestore').disabled=!owner||busy||!historySelected;$('historyDownload').disabled=!owner||busy||!historySelected;
 for(const id of ['recipeExport','recipeFile'])$(id).disabled=!owner||busy;$('recipeImport').disabled=!owner||busy||!recipeSelected;
}
async function run(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){const msg='Niet voltooid: '+(e?.message||String(e));say(msg);$('exportStatus').textContent=msg;console.error(e)}finally{busy=false;controls()}}
$('login').onclick=()=>run(async()=>{say('Google-aanmelding openen…');try{await signInWithPopup(auth,new GoogleAuthProvider());}catch(e){if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment'].includes(e.code)){await signInWithRedirect(auth,new GoogleAuthProvider());return}throw e}});
getRedirectResult(auth).catch(e=>say('Aanmelden mislukt: '+e.message));
onAuthStateChanged(auth,async u=>{
 clearTimeout(authTimer);const generation=++authGeneration;owner=null;selected=null;recipeSelected=null;historySelected=null;historySources.clear();clearDownload();$('login').hidden=false;controls();
 try{
  if(!u){say('Meld je aan als eigenaar.');return}
  say('Eigenaarsrechten controleren…');
  const m=await bounded(getDocFromServer(doc(db,root+'/members/'+u.uid)),'Eigenaarscontrole');
  if(generation!==authGeneration)return;
  if(m.data()?.role!=='owner')throw Error('Alleen de eigenaar heeft toegang.');
  owner=u.uid;$('login').hidden=true;say('Aangemeld als eigenaar.');$('exportStatus').textContent='Klaar om een back-up voor te bereiden.';controls();
  // History may be unavailable, but it never blocks the manual export.
  refreshHistory(generation).catch(e=>{if(generation===authGeneration)$('historyStatus').textContent='Online geschiedenis niet beschikbaar: '+e.message});
 }catch(e){if(generation===authGeneration){say(e.message);$('exportStatus').textContent=e.message;controls()}}
},e=>{clearTimeout(authTimer);say('Aanmelding mislukt: '+e.message);$('exportStatus').textContent=e.message;controls()});
$('export').onclick=()=>run(async()=>{clearDownload();progress('Back-up wordt voorbereid…');const b=await snapshot(progress);download(b,'backup');const c=backupCounts(b);progress(`Back-up klaar: ${c.documents} online documenten, ${c.local} lokale gegevensvelden en ${c.files} bonbestanden. Druk op de downloadlink.`);});
$('localExport').onclick=()=>run(async()=>{clearDownload();progress('Lokale noodkopie voorbereiden…');const uid=owner;if(!uid||auth.currentUser?.uid!==uid)throw Error('Meld je aan als eigenaar.');const local=localSnapshot(localStorage),files=await readFiles(progress);if(owner!==uid||auth.currentUser?.uid!==uid)throw Error('Account gewijzigd.');download({format:'huize-chaos-local-emergency',schema:2,version:VERSION,uid,createdAt:new Date().toISOString(),local,files},'lokale-noodkopie');progress('Lokale noodkopie klaar. Dit is GEEN volledige online back-up en kan niet als volledige back-up worden teruggezet.');});
$('file').onchange=()=>run(async()=>{selected=null;$('preview').textContent='';const f=$('file').files[0];if(!f)return;selected=validate(JSON.parse(await f.text()));const c=backupCounts(selected);$('preview').textContent=`Back-up van ${new Date(selected.createdAt).toLocaleString('nl-NL')}: ${c.documents} online documenten, ${c.local} lokale gegevensvelden en ${c.files} bonbestanden.`;});
$('restore').onclick=()=>run(async()=>{
 const b=validate(selected),uid=owner,mode=$('restoreMode').value,replace=mode==='replace';
 if(!confirm(replace?'Let op: volledig vervangen kan nieuwere gegevens verwijderen. Veiligheidsback-up voorbereiden?':'Alleen ontbrekende gegevens toevoegen? Bestaande documenten en lokale velden worden niet overschreven.'))return;
 const before=await snapshot(progress),ops=planRestore(before,b,uid,mode);
 if(!await safetyDownload(before,'veiligheidsbackup')){say('Herstel geannuleerd. Niets gewijzigd.');return}
 if(!confirm('Is de veiligheidsback-up daadwerkelijk opgeslagen en zijn andere HC-tabbladen gesloten? Nu '+(replace?'vervangen':'aanvullen')+'?'))return;
 await assertOwner();if(owner!==uid)throw Error('Account gewijzigd.');
 // Recheck cloud data after the safety copy and before any write.
 const current=await snapshot(progress);
 if(canonical(encode(current.cloud))!==canonical(encode(before.cloud))||canonical(encode(current.local))!==canonical(encode(before.local))||JSON.stringify(current.files)!==JSON.stringify(before.files))throw Error('Gegevens zijn gewijzigd sinds de veiligheidskopie. Niets hersteld. Begin opnieuw.');
 if(ops.length)await runTransaction(db,async t=>{
  const refs=ops.map(op=>doc(db,op.path,op.id)),snaps=await Promise.all(refs.map(ref=>t.get(ref)));
  for(let i=0;i<ops.length;i++){const actual=snaps[i].exists()?encode(snaps[i].data()):null;if(canonical(actual)!==canonical(ops[i].old))throw Error('Online gegevens gewijzigd; niets hersteld.');}
  for(let i=0;i<ops.length;i++){if(ops[i].data===null)t.delete(refs[i]);else t.set(refs[i],decode(ops[i].data));}
 });
 try{
  if(replace)for(const k of Object.keys(localSnapshot(localStorage)))if(!Object.hasOwn(b.local,k))localStorage.removeItem(k);
  for(const [k,v] of Object.entries(b.local))if(replace||localStorage.getItem(k)===null)localStorage.setItem(k,v);
  await writeFiles(b.files,replace);
 }catch(e){throw Error('Online herstel is uitgevoerd, maar lokaal herstel is mislukt. Bewaar de veiligheidsback-up. '+e.message)}
 selected=null;$('preview').textContent='';say('Herstel voltooid. Open HC opnieuw op dit apparaat. Andere apparaten kunnen nog oude lokale gegevens bevatten.');
});

const recipeRef=doc(db,root+'/insight/recipes');
const base=window.HUIZE_CHAOS_RECIPES||[];
const baseIds=new Set(base.map(r=>String(r.id)));
const recipeKeys={custom:'hc-recipe-custom-v1',pending:'hc-recipe-pending-v1',meta:'hc-recipe-meta-v1',deleted:'hc-recipe-deleted-v1'};
const localArray=k=>{const x=JSON.parse(localStorage.getItem(k)||'[]');if(!Array.isArray(x))throw Error('Ongeldige lokale receptgegevens');return x};
const merge=(a,b)=>[...new Map([...a,...b].map(x=>[String(x.id),x])).values()];
async function recipeSnapshot(){const uid=await assertOwner();const d=(await bounded(getDocFromServer(recipeRef),'Recepten ophalen')).data()||{};const deleted=[...new Set([...(d.deleted||[]),...localArray(recipeKeys.deleted)].map(String))];const edits=base.flatMap(r=>{const v=localStorage.getItem('hc_recipe_'+r.id);return v?[JSON.parse(v)]:[]});const custom=merge(d.custom||[],localArray(recipeKeys.custom));return {format:'huize-chaos-recipes',schema:1,version:'1.4.202.145.1',uid,createdAt:new Date().toISOString(),recipes:merge(merge(base,edits),custom).filter(r=>!deleted.includes(String(r.id))),pending:merge(d.pending||[],localArray(recipeKeys.pending)),meta:merge(d.meta||[],localArray(recipeKeys.meta)),deleted,filterOptions:JSON.parse(localStorage.getItem('hc-recipe-filter-options-v1')||'null')||d.filterOptions||null};}
function validateRecipes(b){if(b?.format!=='huize-chaos-recipes'||b.schema!==1||!Array.isArray(b.recipes)||!Array.isArray(b.pending)||!Array.isArray(b.meta)||!Array.isArray(b.deleted))throw Error('Geen geldig receptenbestand.');for(const group of [b.recipes,b.pending,b.meta]){const ids=new Set();for(const r of group){if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id))throw Error('Ongeldig of dubbel recept-ID.');ids.add(r.id);if(group===b.recipes&&(typeof r.title!=='string'||!r.title.trim()||!Array.isArray(r.ingredients)||!r.ingredients.every(i=>i&&typeof i.ingredient==='string')))throw Error('Ongeldig recept.');}}if(!b.deleted.every(x=>typeof x==='string'))throw Error('Ongeldige verwijderlijst.');return b;}
$('recipeExport').onclick=()=>run(async()=>{const b=await recipeSnapshot();download(b,'recepten');$('status').textContent=`Receptenback-up klaar: ${b.recipes.length} recepten. Druk op de downloadlink.`});
$('recipeFile').onchange=()=>run(async()=>{recipeSelected=null;$('recipePreview').textContent='';const f=$('recipeFile').files[0];if(!f)return;recipeSelected=validateRecipes(JSON.parse(await f.text()));$('recipePreview').textContent=`${recipeSelected.recipes.length} recepten gevonden.`});
$('recipeImport').onclick=()=>run(async()=>{const b=validateRecipes(recipeSelected),before=await recipeSnapshot(),replace=$('recipeMode').value==='replace';const existing=new Set(before.recipes.map(r=>String(r.id)));const incoming=replace?b.recipes:b.recipes.filter(r=>!existing.has(r.id));if(!confirm(replace?'Receptenbibliotheek vervangen? Bestaande weekmenu’s blijven staan, maar kunnen verwijzen naar verwijderde recepten.':'Ontbrekende recepten toevoegen? Bestaande recepten blijven behouden.'))return;if(!await safetyDownload(before,'recepten-veiligheidsbackup'))return;if(!confirm('Is de veiligheids-back-up opgeslagen? Doorgaan?'))return;const uid=await assertOwner();const all=replace?incoming:merge(before.recipes,incoming);const ids=new Set(all.map(r=>r.id));const custom=all.filter(r=>!baseIds.has(r.id));const deleted=[...new Set([...(replace?b.deleted:before.deleted),...base.filter(r=>!ids.has(String(r.id))).map(r=>String(r.id))])].filter(id=>!ids.has(id));const meta=replace?b.meta:merge(b.meta.filter(m=>!existing.has(m.id)),before.meta);const pending=replace?b.pending:merge(b.pending,before.pending);await runTransaction(db,async t=>{const snap=await t.get(recipeRef);const d=snap.data()||{};t.set(recipeRef,{...d,custom,deleted,meta,pending,updatedAt:Timestamp.now(),updatedBy:uid},{merge:false})});try{for(const r of all.filter(r=>baseIds.has(r.id))){const original=base.find(x=>String(x.id)===r.id);if(JSON.stringify(original)===JSON.stringify(r))localStorage.removeItem('hc_recipe_'+r.id);else localStorage.setItem('hc_recipe_'+r.id,JSON.stringify(r));}for(const [k,v] of Object.entries({custom,deleted,meta,pending}))localStorage.setItem(recipeKeys[k],JSON.stringify(v));}catch(e){throw Error('Online recepten opgeslagen, lokale opslag mislukt. Gebruik de veiligheidsback-up. '+e.message)}recipeSelected=null;$('recipePreview').textContent='';$('status').textContent='Recepten geïmporteerd. Open Recepten opnieuw. Basisreceptaanpassingen zijn lokaal op dit apparaat opgeslagen.'});


function historyDate(value){return new Date(value).toLocaleString('nl-NL',{dateStyle:'medium',timeStyle:'short'});}
async function refreshHistory(generation=authGeneration){
 const uid=await assertOwner();
 const [cloud,local]=await Promise.allSettled([bounded(listCloudHistory(db,uid),'Online herstelgeschiedenis'),bounded(listLocalRecovery(uid),'Lokale herstelgeschiedenis')]);
 if(generation!==authGeneration||uid!==owner)return;historySources.clear();historySelected=null;
 const select=$('historyChoice');select.replaceChildren(new Option('Kies een opgeslagen moment',''));
 if(cloud.status==='fulfilled'){for(const item of cloud.value){const id='cloud:'+item.id;historySources.set(id,item);select.add(new Option(historyDate(item.createdAt)+' · Online · '+item.documents+' documenten',id))}}
 if(local.status==='fulfilled'){for(const item of local.value){const id='local:'+item.key;historySources.set(id,item);select.add(new Option(historyDate(item.createdAt)+' · Dit apparaat · '+item.reason,id))}}
 $('historyStatus').textContent=(cloud.status==='fulfilled'?(cloud.value.length?'Laatste online back-up: '+historyDate(cloud.value[0].createdAt):'Nog geen online herstelmoment. Maak er vandaag één.'):'Online geschiedenis niet beschikbaar: '+(cloud.reason?.message||'controleer Firebase-rechten en verbinding')+'')+' '+(local.status==='fulfilled'?local.value.length+' lokale herstelmomenten.':'Lokale geschiedenis niet beschikbaar.');
 $('historyPreview').textContent='';controls();
}
function rowsForHistory(b){const shared=root+'/plannerItems',priv=root+'/members/'+owner+'/privatePlannerItems';if(b.format==='huize-chaos-local-planner'){if(b.uid!==owner||!Array.isArray(b.items))throw Error('Geen geldige lokale plannerback-up');return b.items.filter(x=>x&&x.id).map(x=>{const {id,cloudId,cloudScope,localId,updatedAt,...data}=x;return {id:cloudId||crypto.randomUUID(),path:x.visibility==='private'||cloudScope==='private'?priv:shared,data:{...data,localId:id}};});}
 if(b.uid!==owner||!['huize-chaos-daily','huize-chaos-backup'].includes(b.format)||![1,2].includes(b.schema))throw Error('Geen geldige back-up van dit account.');return [shared,priv].flatMap(path=>{if(!Array.isArray(b.cloud?.[path]))throw Error('Plannergegevens ontbreken');return b.cloud[path].map(x=>{if(typeof x.id!=='string'||!x.id||x.id.includes('/')||x.data?.[0]!=='map')throw Error('Ongeldig planneritem');return {id:x.id,path,data:decode(x.data)};});});}
function scopedRows(b){const kind=$('historyKind').value;return rowsForHistory(b).filter(x=>x.data.type==='appointment'&&(kind==='work'?x.data.category==='work':x.data.category!=='work'))}
function previewHistory(){if(!historySelected){$('historyPreview').textContent='';return}const rows=scopedRows(historySelected);$('historyPreview').textContent=historyDate(historySelected.createdAt)+' · '+rows.length+' items in de gekozen categorie. Er worden geen andere gegevens verwijderd.';controls();}
$('historyRefresh').onclick=()=>run(refreshHistory);
$('historyMake').onclick=()=>run(async()=>{const uid=await assertOwner();$('historyStatus').textContent='Online back-up maken…';const result=await ensureDailyHistory(db,uid,{force:true});await refreshHistory();say(result.exists?'De online back-up van vandaag bestaat al.':'Online back-up van vandaag gemaakt.');});
$('historyChoice').onchange=()=>run(async()=>{historySelected=null;const key=$('historyChoice').value;if(!key){previewHistory();return}const item=historySources.get(key);if(!item)throw Error('Herstelmoment ontbreekt');historySelected=key.startsWith('cloud:')?await bounded(readCloudHistory(db,owner,item.id),'Herstelmoment ophalen'):{format:'huize-chaos-local-planner',schema:1,uid:owner,createdAt:item.createdAt,items:item.items};previewHistory();});
$('historyFile').onchange=()=>run(async()=>{const f=$('historyFile').files[0];if(!f)return;historySelected=null;const b=JSON.parse(await f.text());rowsForHistory(b);historySelected=b;previewHistory();});
$('historyKind').onchange=()=>run(async()=>previewHistory());
$('historyDownload').onclick=()=>run(async()=>{if(!historySelected)return;download(historySelected,'herstelmoment');});
$('historyRestore').onclick=()=>run(async()=>{
 const uid=await assertOwner(),rows=scopedRows(historySelected),replace=$('historyMode').value==='replace';
 if(!rows.length)throw Error('Geen items in deze categorie.');
 const locations=[root+'/plannerItems',root+'/members/'+uid+'/privatePlannerItems'];const current=(await Promise.all(locations.map(async path=>(await getDocsFromServer(collection(db,path))).docs.map(d=>({path,id:d.id,data:d.data()}))))).flat();
 const byLocal=new Map(current.map(x=>[String(x.data.localId||x.id),x]));const byDoc=new Map(current.map(x=>[x.path+'/'+x.id,x]));
 const seen=new Set(),ops=[];for(const row of rows){const key=String(row.data.localId||row.id);if(seen.has(key))throw Error('Dubbele planner-ID in herstelmoment');seen.add(key);const old=byLocal.get(key)||byDoc.get(row.path+'/'+row.id);if(old&&(!replace||old.data.type!=='appointment'||(old.data.category==='work')!==(row.data.category==='work')))continue;const target=old||row;ops.push({ref:doc(db,target.path,target.id),old,data:{...row.data,localId:key,visibility:target.path.includes('/privatePlannerItems')?'private':'shared'}});}
 if(!ops.length){$('historyStatus').textContent='Alle geselecteerde items zijn al aanwezig. Niets gewijzigd.';return}
 if(ops.length>450)throw Error('Meer dan 450 herstelitems; niets gewijzigd.');
 if(!confirm(ops.length+' items '+(replace?'toevoegen of vervangen':'toevoegen')+'? Andere afspraken, diensten en taken blijven intact.'))return;
 const before={format:'huize-chaos-local-planner',schema:1,uid,createdAt:new Date().toISOString(),items:current.map(x=>({...x.data,id:x.data.localId||x.id,cloudId:x.id,cloudScope:x.path.includes('/privatePlannerItems')?'private':'shared'}))};
 if(before.items.length)await saveLocalRecovery(uid,before.items,'voor selectief herstel');
 if(!await safetyDownload(before,'veiligheidsbackup-planner'))return;
 if(!confirm('Controleer of de veiligheidsback-up is opgeslagen en alle andere HC-tabbladen gesloten zijn. Doorgaan met herstel?'))return;
 await assertOwner();await runTransaction(db,async t=>{const snaps=await Promise.all(ops.map(op=>t.get(op.ref)));for(let i=0;i<ops.length;i++){const op=ops[i],snap=snaps[i];if(Boolean(op.old)!==snap.exists()||(op.old&&JSON.stringify(encode(op.old.data))!==JSON.stringify(encode(snap.data()))))throw Error('Online gegevens gewijzigd; niets hersteld. Vernieuw het overzicht.');}for(const op of ops)t.set(op.ref,op.data,{merge:false});});
 $('historyStatus').textContent=ops.length+' items online hersteld. Open HC opnieuw en laat synchroniseren.';historySelected=null;$('historyPreview').textContent='';
});

window.hcBackupReady=true;say('Aanmelding controleren…');controls();
