// Pure backup validation, compact receipt encoding and restore planning.
export const VERSION='1.4.202.147.4';
export const ROOT='households/huize-chaos';
export const backupPaths=uid=>['insight','shoppingItems','plannerItems','plannerSettings'].map(x=>ROOT+'/'+x).concat(['privatePlannerItems','privateNotes'].map(x=>ROOT+'/members/'+uid+'/'+x));
export const localKey=k=>/^(hc(?:[-_0-9]|[A-Z])|household-|huize-chaos-|huizeChaos)/.test(k);
export function withTimeout(p,ms,label){
 let timer;
 return Promise.race([Promise.resolve(p),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' duurt te lang. Controleer je verbinding en probeer opnieuw.')),ms)})]).finally(()=>clearTimeout(timer));
}
export function localSnapshot(storage){
 const out=Object.create(null);
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key&&localKey(key)){const value=storage.getItem(key);if(typeof value==='string')out[key]=value;}}
 return out;
}
export function bytesToBase64(input){
 const a=input instanceof Uint8Array?input:new Uint8Array(input);let text='';
 for(let i=0;i<a.length;i+=0x6000)text+=String.fromCharCode(...a.subarray(i,i+0x6000));
 return btoa(text);
}
export function receiptBytes(f){
 if(Array.isArray(f.data)){if(!f.data.every(n=>Number.isInteger(n)&&n>=0&&n<=255))throw Error('Ongeldig bonbestand');return Uint8Array.from(f.data);}
 if(f.encoding!=='base64'||typeof f.data!=='string'||f.data.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(f.data))throw Error('Ongeldig bonbestand');
 const text=atob(f.data),a=new Uint8Array(text.length);for(let i=0;i<text.length;i++)a[i]=text.charCodeAt(i);
 if(a.length!==f.size)throw Error('Bonbestand is onvolledig');return a;
}
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const safeId=x=>typeof x==='string'&&x.length>0&&!x.includes('/')&&x!=='.'&&x!=='..';
export function validateFull(b,uid,decode){
 if(!uid||b?.format!=='huize-chaos-backup'||![1,2].includes(b.schema)||b.uid!==uid||!Number.isFinite(Date.parse(b.createdAt)))throw Error('Geen geldige volledige HC-back-up van dit account.');
 const expected=backupPaths(uid);
 const legacy=ROOT+'/purchases';
 if(b.cloud && Object.prototype.hasOwnProperty.call(b.cloud,legacy) && (!Array.isArray(b.cloud[legacy]) || b.cloud[legacy].length))throw Error('Oude back-up bevat afzonderlijke purchases-gegevens. Gericht herstel nodig; niets gewijzigd.');
 if(!isObject(b.cloud)||Object.keys(b.cloud).some(p=>!expected.includes(p)&&p!==legacy)||!isObject(b.local)||!Array.isArray(b.files))throw Error('Back-up is onvolledig.');
 for(const p of expected){
  if(!Array.isArray(b.cloud[p]))throw Error('Ontbrekende gegevensgroep: '+p.split('/').pop());
  const ids=new Set();
  for(const x of b.cloud[p]){if(!x||!safeId(x.id)||ids.has(x.id)||x.data?.[0]!=='map')throw Error('Ongeldig of dubbel document in '+p.split('/').pop());ids.add(x.id);decode(x.data);}
 }
 for(const [k,v] of Object.entries(b.local))if(!localKey(k)||typeof v!=='string')throw Error('Ongeldige lokale gegevens');
 const ids=new Set();for(const f of b.files){if(!f||typeof f.id!=='string'||!f.id||ids.has(f.id)||typeof f.type!=='string'||typeof f.name!=='string')throw Error('Ongeldig of dubbel bonbestand');ids.add(f.id);receiptBytes(f);}
 return b;
}
export function planRestore(before,backup,uid,mode='missing'){
 if(!['missing','replace'].includes(mode))throw Error('Onbekende herstelwijze');
 const ops=[];
 for(const p of backupPaths(uid)){
  if(!backup.cloud[p])continue;
  const old=new Map(before.cloud[p].map(x=>[x.id,x.data]));
  const wanted=new Map(backup.cloud[p].map(x=>[x.id,x.data]));
  if(mode==='replace')for(const [id,data] of old)if(!wanted.has(id))ops.push({path:p,id,old:data,data:null});
  for(const [id,data] of wanted)if(!old.has(id)||(mode==='replace'&&canonical(old.get(id))!==canonical(data)))ops.push({path:p,id,old:old.get(id)??null,data});
 }
 if(ops.length>450)throw Error('Meer dan 450 online wijzigingen; niets gewijzigd. Gebruik gericht herstel of vraag hulp.');
 return ops;
}
export function canonical(v){
 if(Array.isArray(v)){if(v[0]==='map'&&v.length===2&&Array.isArray(v[1]))return JSON.stringify(['map',v[1].slice().sort((a,b)=>a[0].localeCompare(b[0])).map(([k,x])=>[k,canonical(x)])]);return JSON.stringify(v.map(canonical));}
 return JSON.stringify(v);
}
export function backupCounts(b){return {documents:Object.values(b.cloud||{}).reduce((n,a)=>n+a.length,0),local:Object.keys(b.local||{}).length,files:b.files?.length||0};}
