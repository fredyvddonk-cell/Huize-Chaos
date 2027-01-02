/* V145: waste collection is information, never a planner task. */
(function(){
  'use strict';
  const KEY='hc-waste-schedules-v145';
  const defaults=[
    {type:'Papier',date:'2026-08-21',interval:4},
    {type:'Restafval',date:'2026-09-11',interval:4}
  ];
  const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
  function normalize(rows){
    if(!Array.isArray(rows)||rows.length>100)throw Error('Ongeldige afvalplanning.');
    return rows.map(r=>{
      const type=String(r.type||'').trim(),date=String(r.date||''),interval=Number(r.interval);
      if(!type||type.length>70||!validDate(date)||!Number.isInteger(interval)||interval<0||interval>52)throw Error('Vul een afvalsoort, geldige datum en herhaling in.');
      return {type,date,interval};
    });
  }
  function load(){try{const raw=localStorage.getItem(KEY);return raw===null?defaults.map(x=>({...x})):normalize(JSON.parse(raw))}catch{return defaults.map(x=>({...x}))}}
  function store(rows){localStorage.setItem(KEY,JSON.stringify(normalize(rows)))}
  function todayKey(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')}
  function nextPickup(row,now=new Date()){
    const day=Date.parse(todayKey(now)),first=Date.parse(row.date),step=row.interval*7*86400000;
    if(day<=first)return row.date;
    if(!step)return null;
    return new Date(first+Math.ceil((day-first)/step)*step).toISOString().slice(0,10);
  }
  function weekPickups(rows,now=new Date()){const start=new Date(now);start.setDate(start.getDate()-(start.getDay()+6)%7);const end=new Date(start);end.setDate(end.getDate()+6);return rows.map(r=>({...r,next:nextPickup(r,start)})).filter(r=>r.next&&r.next<=todayKey(end)).sort((a,b)=>a.next.localeCompare(b.next));}
  const format=date=>new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long'}).format(new Date(date+'T12:00:00'));
  const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
  let remoteWriter=null,remoteVersion=null,remoteStatus='local';
  function render(){
    const host=document.getElementById('hcWastePanel');if(!host)return;
    const head=el('div',undefined,'hc145-waste-head'), title=el('h2','♻ Afval ophalen'),edit=el('button','Wijzigen');
    edit.type='button';edit.onclick=openEditor;head.append(title,edit);
    host.replaceChildren(head);
    const upcoming=weekPickups(load());host.hidden=!upcoming.length;
    if(!upcoming.length)host.append(el('p','Geen nieuwe ophaaldagen gepland.','hc145-waste-empty'));
    upcoming.forEach(row=>{
      const line=el('div',undefined,'hc145-waste-line');
      line.append(el('strong',row.type+' · '+format(row.next)));
      const days=Math.round((Date.parse(row.next)-Date.parse(todayKey()))/86400000);
      if(days===0)line.append(el('small','Vandaag ophalen'));
      else if(days===1)line.append(el('small','Morgen ophalen'));

      host.append(line);
    });
    if(upcoming.length&&window.hcWasteShare){
      const share=el('button','Delen via WhatsApp ›','hc145-waste-share');share.type='button';share.onclick=()=>window.hcWasteShare('Afval ophalen',upcoming.map(r=>r.type+' · '+format(r.next)));host.append(share);
    }
  }
  function openEditor(){
    if(document.getElementById('hcWasteDialog'))return;
    const dialog=el('dialog',undefined,'hc145-waste-dialog');dialog.id='hcWasteDialog';
    const form=el('form');const heading=el('h2','Afvalophaaldagen wijzigen'),hint=el('p','Kies een ophaaldatum en eventueel een herhaling. Bij een afwijkende datum kun je een aparte eenmalige regel toevoegen.');
    const scope=el('small',remoteStatus==='ready'?'Wijzigingen worden gedeeld met het gezin.':remoteStatus==='connecting'?'Verbinding met gezin wordt geladen.':'Wijzigingen worden alleen op dit apparaat bewaard zolang je niet verbonden bent.');
    const list=el('div',undefined,'hc145-waste-editor'), error=el('p',undefined,'hc145-waste-error');error.setAttribute('role','alert');
    const base=remoteVersion;
    function row(data={type:'',date:todayKey(),interval:0}){
      const wrap=el('div',undefined,'hc145-waste-edit-row');
      const field=(label,input)=>{const l=el('label',label);l.append(input);return l};
      const name=el('input');name.required=true;name.maxLength=70;name.placeholder='Bijv. GFT';name.value=data.type;name.dataset.wasteField='type';
      const date=el('input');date.type='date';date.required=true;date.value=data.date;date.dataset.wasteField='date';
      const repeat=el('select');for(let i=0;i<=52;i++){const opt=el('option',i===0?'Eenmalig':i===1?'Elke week':`Elke ${i} weken`);opt.value=String(i);repeat.append(opt);}repeat.value=String(data.interval);repeat.dataset.wasteField='interval';
      const del=el('button','🗑','hc146-waste-delete');del.setAttribute('aria-label','Afvalsoort verwijderen');del.type='button';del.onclick=()=>wrap.remove();
      wrap.append(field('Afvalsoort',name),field('Ophaaldatum (eerste datum)',date),field('Herhaling',repeat),del);list.append(wrap);
    }
    load().forEach(row);
    const add=el('button','+ Ophaaldag toevoegen');add.type='button';add.onclick=()=>row();
    const actions=el('div',undefined,'hc145-waste-head'),cancel=el('button','Annuleren'),save=el('button','Opslaan');cancel.type='button';save.type='submit';cancel.onclick=()=>dialog.close();
    actions.append(cancel,save);form.append(heading,hint,scope,list,add,error,actions);dialog.append(form);document.body.append(dialog);
    dialog.addEventListener('close',()=>dialog.remove());
    form.onsubmit=async e=>{
      e.preventDefault();error.textContent='';save.disabled=true;
      try{
        const rows=normalize([...list.children].map(r=>Object.fromEntries([...r.querySelectorAll('[data-waste-field]')].map(i=>[i.dataset.wasteField,i.value]))));
        if(remoteStatus==='connecting')throw Error('Wacht tot de verbinding met het gezin klaar is.');
        if(remoteWriter){await remoteWriter(rows,base);}else if(remoteStatus==='error'){throw Error('Geen online verbinding. Probeer opnieuw wanneer HC verbonden is.');}
        store(rows);render();dialog.close();
      }catch(err){error.textContent=err.message||'Opslaan mislukt.';}finally{save.disabled=false;}
    };
    dialog.showModal();
  }
  // Existing authenticated plannerSettings collection, no new rules.
  window.hcWasteConnect=function(ref,api){
    remoteStatus='connecting';remoteWriter=null;remoteVersion=null;
    const stop=api.onSnapshot(ref,{includeMetadataChanges:true},snap=>{
      if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
      try{
        const data=snap.exists()?snap.data():null;
        remoteVersion=data?.revision||null;
        if(data)store(normalize(data.rows));
        remoteStatus='ready';
        remoteWriter=async(rows,base)=>{
          const revision=crypto.randomUUID();
          await api.runTransaction(api.db,async tx=>{
            const live=await tx.get(ref);
            if((live.exists()?live.data().revision||null:null)!==base)throw Error('De afvalplanning is op een ander apparaat gewijzigd. Sluit dit venster en open het opnieuw.');
            tx.set(ref,{rows,revision});
          });
          remoteVersion=revision;
        };
        render();
      }catch(e){remoteStatus='error';remoteWriter=null;console.warn('Afvalplanning',e)}
    },e=>{remoteStatus='error';remoteWriter=null;console.warn('Afvalplanning',e)});
    return ()=>{stop();remoteStatus='local';remoteWriter=null;remoteVersion=null};
  };
  window.hcWasteTest={normalize,nextPickup,todayKey,weekPickups};
  window.hcWasteOpenEditor=openEditor;
  document.getElementById('hcWasteSettings')?.addEventListener('click',()=>{document.getElementById('closeModuleMenu')?.click();openEditor()});
  window.addEventListener('storage',e=>{if(e.key===KEY)render()});
  window.addEventListener('pageshow',render);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
  document.addEventListener('DOMContentLoaded',render);
  render();
  if(new URLSearchParams(location.search).has('afval'))openEditor();
})();
