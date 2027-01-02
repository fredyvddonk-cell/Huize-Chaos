import {ensureDailyHistory,saveLocalRecovery,lossReport,dayKey} from '../hc-backup-history.js?v=1.4.202.147.2';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js';
import { getAuth, GoogleAuthProvider, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js';
import { collection, doc, getDoc, getDocFromServer, getDocsFromServer, getFirestore, onSnapshot, runTransaction, serverTimestamp, setDoc, writeBatch } from 'https://www.gstatic.com/firebasejs/12.2.1/firebase-firestore.js';

const firebaseConfig={apiKey:'AIzaSyCk8GcRdAtmlGwfVu21YN_571A8KSQ-TFI',authDomain:'huize-chaos.firebaseapp.com',projectId:'huize-chaos',storageBucket:'huize-chaos.firebasestorage.app',messagingSenderId:'742691644230',appId:'1:742691644230:web:1488577640944cc3d6bb47'};
const app=initializeApp(firebaseConfig,'planner');
const auth=getAuth(app);
const db=getFirestore(app);
const provider=new GoogleAuthProvider();
const HOUSEHOLD_ID='huize-chaos';
const sharedRef=collection(db,'households',HOUSEHOLD_ID,'plannerItems');
const bigStateRef=doc(db,'households',HOUSEHOLD_ID,'plannerSettings','bigChore');
const wasteRef=doc(db,'households',HOUSEHOLD_ID,'plannerSettings','wasteCollection');
const routineRef=doc(db,'households',HOUSEHOLD_ID,'plannerSettings','dailyRoutines');

const gate=document.getElementById('authGate');
const message=document.getElementById('authMessage');
const signInButton=document.getElementById('googleSignIn');
const signOutButton=document.getElementById('googleSignOut');
const accessBox=document.getElementById('accessCodeBox');
const accessUid=document.getElementById('accessUid');
const syncStatus=document.getElementById('syncStatus');

let user=null;
let role='';
let privateRef=null;
let sharedItems=new Map();
let privateItems=new Map();
let sharedReady=false;
let privateReady=false;
let cloudReady=false;
let applyingCloud=false;
let syncing=false;
let syncPending=false,revision=0,appliedShared=new Map(),appliedPrivate=new Map(),lossPending=false,blocked=false,backupDay='',backupAttempt=0;
const OWNER_KEY='hcBackupOwnerV144';
function sameAccount(){return localStorage.getItem(OWNER_KEY)===user?.uid||(!localStorage.getItem(OWNER_KEY)&&role==='owner')}
function localRecovery(items,reason){return user&&sameAccount()?saveLocalRecovery(user.uid,items,reason):Promise.resolve(null)}
function dailyBackup(){if(!user||role!=='owner'||backupDay===dayKey()||Date.now()-backupAttempt<300000)return;backupAttempt=Date.now();ensureDailyHistory(db,user.uid).then(()=>{backupDay=dayKey()}).catch(e=>{console.warn('Automatische back-up niet gelukt',e);if(!blocked)setStatus('Back-up controleren','error')})}
let syncTimer=0;
let stopListeners=[];
let routineRefreshTimer=0;
const LEGACY_HOUSEHOLD_IDS=new Set(['house-weekly-0','house-weekly-1','house-weekly-2','house-weekly-3','house-weekly-4']);
const HOME_PATCH_KEY='huizeChaosPlannerHomePatchesV164';
const ROUTINE_MIGRATION_KEY='huizeChaosRoutineCloudMigratedV189';
const firstName=value=>String(value||'').trim().split(/\s+/)[0]||'Gezinslid';

function setStatus(text,state=''){if(blocked&&state!=='error')return;syncStatus.textContent=text;syncStatus.className=`sync-status ${state}`.trim();syncStatus.hidden=/^(Gesynchroniseerd|Niet aangemeld)$/.test(text)}
function stopAll(){stopListeners.forEach(stop=>stop());stopListeners=[]}
function showSignedOut(){gate.hidden=false;gate.classList.remove('ready');message.textContent='Meld je aan met Google om de gezamenlijke gezinsplanner te openen.';signInButton.hidden=false;signOutButton.hidden=true;accessBox.hidden=true;setStatus('Niet aangemeld')}
function showWaiting(currentUser){gate.hidden=false;gate.classList.remove('ready');message.textContent=`Je bent aangemeld als ${currentUser.displayName||currentUser.email||'Google-gebruiker'}, maar hebt nog geen toegang.`;signInButton.hidden=true;signOutButton.hidden=false;accessBox.hidden=false;accessUid.textContent=currentUser.uid;setStatus('Wacht op toegang')}
  function cleanData(item){return {localId:String(item.id),type:item.type==='appointment'?'appointment':item.type==='checklist'?'checklist':'task',date:String(item.date||''),deadline:String(item.deadline||''),urgent:Boolean(item.urgent),rosterStatus:['definitief','nog-doorgeven','doorgegeven'].includes(item.rosterStatus)?item.rosterStatus:'gepland',rosterPaidMinutes:item.rosterPaidMinutes==null?null:Number(item.rosterPaidMinutes),category:['school','work','household'].includes(item.category)?item.category:'',title:String(item.title||''),time:String(item.time||''),endTime:String(item.endTime||''),personUid:String(item.personUid||''),personName:String(item.personName||''),participants:Array.isArray(item.participants)?item.participants.map(firstName).filter(Boolean):[],linkedAppointmentId:String(item.linkedAppointmentId||''),note:String(item.note||''),done:Boolean(item.done),repeat:String(item.repeat||'none'),completedPeriods:Array.isArray(item.completedPeriods)?item.completedPeriods:[],manualWeekKey:String(item.manualWeekKey||''),lastCompletedDate:String(item.lastCompletedDate||''),nextDueDate:String(item.nextDueDate||''),checklistTasks:Array.isArray(item.checklistTasks)?item.checklistTasks.map(value=>String(value)).filter(Boolean):[],showBeforeDays:Number(item.showBeforeDays||0),showMoment:String(item.showMoment||'evening'),checklistStates:item.checklistStates&&typeof item.checklistStates==='object'?item.checklistStates:{},skippedOccurrences:Array.isArray(item.skippedOccurrences)?item.skippedOccurrences:[],createdAt:Number(item.createdAt||Date.now()),visibility:item.visibility==='private'?'private':'shared',addedBy:item.addedBy||user.uid,addedByName:firstName(item.addedByName||user.displayName)} }
function fromCloud(data,cloudId,scope){return {...data,id:data.localId||cloudId,cloudId,cloudScope:scope,visibility:scope==='private'?'private':'shared',completedPeriods:Array.isArray(data.completedPeriods)?data.completedPeriods:[]} }


function homePatches(){try{const value=JSON.parse(localStorage.getItem(HOME_PATCH_KEY)||'[]');return Array.isArray(value)?value:[]}catch{return []}}
function mergeHomePatches(items,patches){if(!patches.length)return items;const byId=new Map(patches.map(patch=>[String(patch.id),patch.item]));return items.map(item=>{const patch=byId.get(String(item.id));return patch?{...item,...patch,id:item.id,cloudId:item.cloudId,cloudScope:item.cloudScope}:item})}

function combinedRemote(){let remote=[...sharedItems].map(([id,data])=>fromCloud(data,id,'shared')).filter(item=>!LEGACY_HOUSEHOLD_IDS.has(item.id));if(role==='owner')remote.push(...[...privateItems].map(([id,data])=>fromCloud(data,id,'private')));return remote;}
function applyCombined(accepted=false){
 if(!sharedReady||!privateReady||syncing||syncPending||lossPending||blocked)return;
 const local=window.getHuizeChaosPlannerEntries(),remote=combinedRemote(),pendingHome=sameAccount()?homePatches():[];
 const unsaved=(sameAccount()?local:[]).filter(item=>!item.cloudId&&(role==='owner'||(cloudReady&&item.visibility!=='private')));
 const next=[...mergeHomePatches(remote,pendingHome),...unsaved.filter(item=>!remote.some(saved=>saved.id===item.id))];
 const loss=lossReport(local.filter(x=>x.cloudId),next);
 if(!accepted&&sameAccount()&&loss.danger){lossPending=true;cloudReady=false;const account=user.uid;localRecovery(local,'voor onverwachte online verwijdering').then(saved=>{if(!saved)throw Error('Geen lokale veiligheidskopie');if(user?.uid!==account)return;lossPending=false;const latest=lossReport(window.getHuizeChaosPlannerEntries().filter(x=>x.cloudId),combinedRemote());if(!latest.danger){applyCombined();return}if(confirm('Online ontbreken '+latest.count+' planneritems. Er is een lokale veiligheidskopie gemaakt. Online gegevens accepteren? Annuleren bewaart het lokale rooster en blokkeert synchronisatie.')){applyCombined(true)}else{blocked=true;setStatus('Sync geblokkeerd · open Back-up','error')}}).catch(e=>{lossPending=false;blocked=true;console.error(e);setStatus('Sync geblokkeerd · veiligheidskopie mislukt','error')});return;}
 if(sameAccount())localRecovery(local,'dagelijks').catch(console.warn);
 appliedShared=new Map(sharedItems);appliedPrivate=new Map(privateItems);
 applyingCloud=true;window.replaceHuizeChaosPlannerEntries(next);applyingCloud=false;cloudReady=true;localStorage.setItem(OWNER_KEY,user.uid);
 localRecovery(next,'dagelijks').catch(console.warn);
 dailyBackup();setStatus('Gesynchroniseerd','online');
 if(unsaved.length||pendingHome.length||[...sharedItems.values()].some(data=>LEGACY_HOUSEHOLD_IDS.has(data.localId))||JSON.stringify(window.getHuizeChaosPlannerEntries().map(x=>[x.id,x.lastCompletedDate||'']))!==JSON.stringify(next.map(x=>[x.id,x.lastCompletedDate||''])))scheduleSync();
}
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value}
function equalData(a,b){return JSON.stringify(canonical(a))===JSON.stringify(canonical(b))}
function baselineData(raw,id,scope){return raw?cleanData(fromCloud(raw,id,scope)):null}
async function syncNow(){
 if(!cloudReady||!user||applyingCloud||blocked||syncing)return;
 syncing=true;const startRevision=revision,account=user.uid;
 const current=window.getHuizeChaosPlannerEntries().map(x=>({...x})),activeShared=new Set(),activePrivate=new Set(),ops=[],assigned=[];
 const before=[...appliedShared].map(([id,data])=>fromCloud(data,id,'shared')).concat(role==='owner'?[...appliedPrivate].map(([id,data])=>fromCloud(data,id,'private')):[]);
 const loss=lossReport(before,current);
 if(loss.count){const saved=await localRecovery(before,'voor verwijderen');if(!saved)throw Error('Veiligheidskopie niet opgeslagen.');if(loss.danger&&!confirm('Je staat op het punt '+loss.count+' planneritems te verwijderen. De veiligheidskopie is opgeslagen. Doorgaan?')){blocked=true;throw Error('Verwijderingen geannuleerd. Open Back-up of herlaad HC.');}}
 await localRecovery(current,'dagelijks').catch(console.warn);
 for(const item of current){const scope=role==='owner'&&item.visibility==='private'?'private':'shared',target=scope==='private'?privateRef:sharedRef,active=scope==='private'?activePrivate:activeShared,baseline=scope==='private'?appliedPrivate:appliedShared;if(!item.cloudId){item.cloudId=crypto.randomUUID();assigned.push(item)}active.add(item.cloudId);const raw=baseline.get(item.cloudId),old=baselineData(raw,item.cloudId,scope),data=cleanData({...item,visibility:scope});if(!equalData(old,data))ops.push({ref:doc(target,item.cloudId),old,data,id:item.cloudId,scope});}
 for(const [id,raw] of appliedShared)if(!activeShared.has(id))ops.push({ref:doc(sharedRef,id),old:baselineData(raw,id,'shared'),data:null,id,scope:'shared'});
 if(role==='owner')for(const [id,raw] of appliedPrivate)if(!activePrivate.has(id))ops.push({ref:doc(privateRef,id),old:baselineData(raw,id,'private'),data:null,id,scope:'private'});
 if(ops.length>450)throw Error('Te veel wijzigingen tegelijk; niets online gewijzigd. Maak eerst een back-up.');
 if(user?.uid!==account)throw Error('Account gewijzigd.');
 if(ops.length)await runTransaction(db,async t=>{const snaps=await Promise.all(ops.map(op=>t.get(op.ref)));for(let i=0;i<ops.length;i++){const op=ops[i],snap=snaps[i],live=snap.exists()?baselineData(snap.data(),op.id,op.scope):null;if(!equalData(live,op.old))throw Error('Online gegevens gewijzigd op een ander apparaat; niets overschreven.');}for(const op of ops){if(op.data)t.set(op.ref,{...op.data,updatedAt:serverTimestamp()},{merge:true});else t.delete(op.ref);}});
 if(user?.uid!==account)return;
 const live=window.getHuizeChaosPlannerEntries();for(const a of assigned){const x=live.find(e=>e.id===a.id);if(x&&!x.cloudId){x.cloudId=a.cloudId;x.cloudScope=a.visibility==='private'?'private':'shared';}}
 for(const op of ops){const map=op.scope==='private'?appliedPrivate:appliedShared;if(op.data)map.set(op.id,op.data);else map.delete(op.id);}
 localStorage.setItem('huizeChaosPlannerV130',JSON.stringify(live));localStorage.removeItem(HOME_PATCH_KEY);
 const sharedSnap=await getDocsFromServer(sharedRef);sharedItems=new Map();sharedSnap.forEach(item=>sharedItems.set(item.id,item.data()));sharedReady=true;
 if(role==='owner'){const privateSnap=await getDocsFromServer(privateRef);privateItems=new Map();privateSnap.forEach(item=>privateItems.set(item.id,item.data()));privateReady=true;}
 syncing=false;syncPending=revision!==startRevision;dailyBackup();if(syncPending)scheduleSync();else applyCombined();
}
function scheduleSync(){if(!cloudReady||applyingCloud||blocked)return;revision++;syncPending=true;clearTimeout(syncTimer);setStatus('Synchroniseren…');syncTimer=setTimeout(()=>syncNow().catch(error=>{syncing=false;syncPending=true;blocked=true;console.error(error);setStatus('Sync gepauzeerd · '+error.message,'error');localRecovery(window.getHuizeChaosPlannerEntries(),'syncfout').catch(console.warn)}),250)}
window.schedulePlannerCloudSync=scheduleSync;
window.schedulePlannerBigStateSync=state=>{if(!cloudReady||!user)return;setDoc(bigStateRef,{...state,updatedAt:serverTimestamp()},{merge:true}).catch(error=>{console.error(error);setStatus('Syncfout','error')})};

function normalizeRoutineData(data){
  const date=String(data?.date||'');
  const done=data?.done&&typeof data.done==='object'?data.done:{};
  return {date,done};
}
async function writeRoutineState(index,done,date,{quiet=false}={}){
  if(!cloudReady||!user)return;
  if(!quiet)setStatus('Synchroniseren…');
  await runTransaction(db,async transaction=>{
    const snapshot=await transaction.get(routineRef);
    const current=normalizeRoutineData(snapshot.exists()?snapshot.data():null);
    const merged=current.date===date?{...current.done}:{};
    merged[String(index)]=Boolean(done);
    transaction.set(routineRef,{date,done:merged,updatedAt:serverTimestamp()});
  });
  const verified=await getDocFromServer(routineRef);
  if(verified.exists())window.applyHuizeChaosRoutineState?.(normalizeRoutineData(verified.data()));
  if(!quiet)setStatus('Gesynchroniseerd','online');
}
window.saveHuizeChaosRoutineState=(index,done,date)=>writeRoutineState(Number(index),Boolean(done),String(date||'')).catch(error=>{console.error(error);setStatus('Syncfout','error')});

async function applyRoutineSnapshot(snapshot){
  const cloud=normalizeRoutineData(snapshot.exists()?snapshot.data():null);
  const local=window.getHuizeChaosRoutineState?.();
  if(!local)return;
  // Eenmalige V1.4.199-migratie: behoud de vinkjes die vóór cloud-sync op
  // telefoon/laptop lokaal stonden. Daarna is Firebase leidend, zodat een
  // bewuste ontvinking niet later door een oud apparaat wordt teruggezet.
  if(!localStorage.getItem(ROUTINE_MIGRATION_KEY)){
    const cloudDone=cloud.date===local.date?cloud.done:{};
    const localTrue=Object.keys(local.done||{}).filter(key=>local.done[key]===true&&cloudDone[key]!==true);
    if(localTrue.length){
      await runTransaction(db,async transaction=>{
        const latestSnap=await transaction.get(routineRef);
        const latest=normalizeRoutineData(latestSnap.exists()?latestSnap.data():null);
        const merged=latest.date===local.date?{...latest.done}:{};
        localTrue.forEach(key=>{merged[String(key)]=true});
        transaction.set(routineRef,{date:local.date,done:merged,updatedAt:serverTimestamp()});
      });
      const verified=await getDocFromServer(routineRef);
      if(verified.exists())window.applyHuizeChaosRoutineState?.(normalizeRoutineData(verified.data()));
    }else if(cloud.date===local.date){
      window.applyHuizeChaosRoutineState?.(cloud);
    }
    localStorage.setItem(ROUTINE_MIGRATION_KEY,'1');
    return;
  }
  if(cloud.date===local.date)window.applyHuizeChaosRoutineState?.(cloud);
}


async function openFor(currentUser){
  let stage='ledencontrole';
  try{
    const member=await getDoc(doc(db,'households',HOUSEHOLD_ID,'members',currentUser.uid));
    if(!member.exists()){showWaiting(currentUser);return}
    stage='rol bepalen';
    role=member.data().role==='owner'?'owner':'member';
    window.huizeChaosPlannerUserUid=currentUser.uid;window.huizeChaosPlannerUserName=currentUser.displayName||currentUser.email||'Gezinslid';
    stage='planner initialiseren';
    if(typeof window.applyHuizeChaosPlannerRole!=='function')throw new Error('applyHuizeChaosPlannerRole ontbreekt');
    window.applyHuizeChaosPlannerRole(role);
    privateRef=collection(db,'households',HOUSEHOLD_ID,'members',currentUser.uid,'privatePlannerItems');
    gate.classList.add('ready');gate.hidden=true;signOutButton.hidden=false;setStatus('Verbinden…');
    stage='luisteraars starten';
    stopAll();sharedReady=false;privateReady=role!=='owner';
    stopListeners.push(onSnapshot(sharedRef,{includeMetadataChanges:true},snapshot=>{if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;sharedItems=new Map();snapshot.forEach(item=>sharedItems.set(item.id,item.data()));sharedReady=true;applyCombined()},syncError));
    if(role==='owner')stopListeners.push(onSnapshot(privateRef,{includeMetadataChanges:true},snapshot=>{if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;privateItems=new Map();snapshot.forEach(item=>privateItems.set(item.id,item.data()));privateReady=true;applyCombined()},syncError));
    stopListeners.push(onSnapshot(bigStateRef,snapshot=>{if(snapshot.exists())window.applyHuizeChaosBigState(snapshot.data())},syncError));
    const stopWaste=window.hcWasteConnect?.(wasteRef,{db,onSnapshot,runTransaction});if(stopWaste)stopListeners.push(stopWaste);
    stopListeners.push(onSnapshot(routineRef,snapshot=>{applyRoutineSnapshot(snapshot).catch(syncError)},syncError));
  }catch(error){
    error.huizeChaosStage=stage;
    throw error;
  }
}

let hc134_refreshRoutineFromServer=null;
function refreshRoutineFromServer(...args){
 if(hc134_refreshRoutineFromServer)return hc134_refreshRoutineFromServer;
 hc134_refreshRoutineFromServer=refreshRoutineFromServerImpl(...args).finally(()=>{hc134_refreshRoutineFromServer=null;});
 return hc134_refreshRoutineFromServer;
}
async function refreshRoutineFromServerImpl({quiet=false}={}){
  if(!user || !role || document.visibilityState === 'hidden') return;
  try{
    const routineSnap=await getDocFromServer(routineRef);
    if(routineSnap.exists())window.applyHuizeChaosRoutineState?.(normalizeRoutineData(routineSnap.data()));
  }catch(error){
    if(!quiet)throw error;
    console.error('Routine servercontrole',error);
  }
}
let hc134_refreshPlannerFromServer=null;
function refreshPlannerFromServer(...args){
 if(hc134_refreshPlannerFromServer)return hc134_refreshPlannerFromServer;
 hc134_refreshPlannerFromServer=refreshPlannerFromServerImpl(...args).finally(()=>{hc134_refreshPlannerFromServer=null;});
 return hc134_refreshPlannerFromServer;
}
async function refreshPlannerFromServerImpl(){
  if(!user || !role || document.visibilityState === 'hidden') return;
  const sharedSnap=await getDocsFromServer(sharedRef);
  sharedItems=new Map();sharedSnap.forEach(item=>sharedItems.set(item.id,item.data()));sharedReady=true;
  if(role==='owner'){
    const privateSnap=await getDocsFromServer(privateRef);
    privateItems=new Map();privateSnap.forEach(item=>privateItems.set(item.id,item.data()));privateReady=true;
  }
  await refreshRoutineFromServer();
  applyCombined();
}
function startRoutineRefreshTimer(){
  clearInterval(routineRefreshTimer);
  routineRefreshTimer=setInterval(()=>{refreshRoutineFromServer({quiet:true});dailyBackup()},30000);
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refreshPlannerFromServer().catch(syncError)});
window.addEventListener('focus',()=>refreshPlannerFromServer().catch(syncError));
startRoutineRefreshTimer();

function diagnosticText(error){
  const stage=error?.huizeChaosStage||'onbekende stap';
  const code=String(error?.code||'geen foutcode');
  const detail=String(error?.message||error||'onbekende fout').replace(/^FirebaseError:\s*/,'');
  return `Toegangsfout bij ${stage}. Foutcode: ${code}. ${detail}`;
}
function syncError(error){console.error(error);setStatus('Geen verbinding','error')}

signInButton.addEventListener('click',async()=>{try{await signInWithPopup(auth,provider)}catch(error){if(error.code==='auth/popup-blocked'||error.code==='auth/cancelled-popup-request')await signInWithRedirect(auth,provider);else message.textContent=`Aanmelden is niet gelukt: ${error.message}`}});
signOutButton.addEventListener('click',()=>signOut(auth));
document.getElementById('copyAccessUid').addEventListener('click',async()=>{await navigator.clipboard.writeText(accessUid.textContent);document.getElementById('copyAccessUid').textContent='Gekopieerd'});
getRedirectResult(auth).catch(console.error);
onAuthStateChanged(auth,currentUser=>{user=currentUser;cloudReady=false;syncPending=false;syncing=false;blocked=false;lossPending=false;appliedShared=new Map();appliedPrivate=new Map();backupDay='';backupAttempt=0;clearTimeout(syncTimer);stopAll();if(!currentUser){role='';showSignedOut();return}openFor(currentUser).catch(error=>{console.error('Gezinsplanner diagnose',error);message.textContent=diagnosticText(error);setStatus('Toegangsfout','error')})});
