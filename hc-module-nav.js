/* One shared navigation layer. Existing routes and data ownership stay intact. */
(function(){
  const root=new URL('./',document.currentScript.src);
  const route=location.pathname.slice(root.pathname.length).replace(/index\.html$/,'').replace(/\/$/,'');
  const modules=[
    ['home','Home','⌂','./','Home'],
    ['household','Huishouden','▤','gezinsplanner/?section=household&hcresume=1','Huis'],
    ['shopping','Boodschappen','🛒','boodschappen/?hcresume=1','Boodsch.'],
    ['meals','Maaltijden','🍴','recepten/?hcnav=module&hcresume=1','Eten'],
    ['planner','Gezinsplanner','▦','gezinsplanner/?hcresume=1','Planner'],
    ['occasions','Feestdagen','🎁','gelegenheden/','Feestdagen'],
    ['maintenance','Onderhoud','⚒','onderhoud/','Onderhoud']
  ];
  function current(){
    if(route==='gezinsplanner')return document.body.dataset.hcPlannerModule==='household'?'household':'planner';
    return ({'':'home',boodschappen:'shopping',recepten:'meals',gelegenheden:'occasions',onderhoud:'maintenance',auto:'maintenance',aankopen:'maintenance',notities:'maintenance',backup:'settings'})[route]||'home';
  }
  function link(item,compact=false){
    const [key,label,icon,path,short]=item;
    const a=document.createElement('a');a.href=new URL(path,root).href;a.dataset.hcModule=key;
    a.setAttribute('aria-label',label);
    const symbol=document.createElement('span');symbol.className='hc1473-icon';symbol.textContent=icon;symbol.setAttribute('aria-hidden','true');
    const text=document.createElement('span');text.textContent=compact?short:label;
    a.append(symbol,text);return a;
  }
  // Existing global search, waste editor and settings remain reachable.
  const bar=document.createElement('nav');bar.className='hc1473-nav';bar.setAttribute('aria-label','Hoofdnavigatie');
  modules.forEach(item=>bar.appendChild(link(item,true)));
  const more=document.createElement('button');more.type='button';more.className='hc1473-more';more.setAttribute('aria-expanded','false');more.setAttribute('aria-label','Meer modules en instellingen');more.innerHTML='<span class="hc1473-icon" aria-hidden="true">•••</span><span>Meer</span>';bar.append(more);
  const backdrop=document.createElement('div');backdrop.className='hc1473-backdrop';backdrop.hidden=true;
  const panel=document.createElement('nav');panel.id='hc1473-more-menu';panel.className='hc1473-panel';panel.setAttribute('aria-label','Meer modules en instellingen');panel.hidden=true;more.setAttribute('aria-controls',panel.id);
  modules.slice(5).forEach(item=>panel.append(link(item)));
  const extra=[
    ['auto','Auto','auto/'],['purchases','Aankopen','aankopen/'],['notes','Mijn notities','notities/'],
    ['waste','Afvalplanning','?afval=1'],['backup','Importeren, exporteren en koppelingen','backup/'],
    ['settings','Beheer & instellingen','boodschappen/?page=manage']
  ];
  for(const [key,label,path] of extra){
    const a=document.createElement('a');a.href=new URL(path,root).href;a.textContent=label;
    if(key==='waste'&&route===''){a.addEventListener('click',e=>{e.preventDefault();setOpen(false);window.hcWasteOpenEditor?.()});}
    panel.append(a);
  }
  const old=document.getElementById('openModuleMenu');
  if(old){old.onclick=null;old.hidden=true;}
  document.body.append(backdrop,panel,bar);
  document.body.classList.add('hc1473-enabled');
  function setOpen(open,focus=false){
    panel.hidden=backdrop.hidden=!open;more.setAttribute('aria-expanded',String(open));
    if(open&&focus)Array.from(panel.querySelectorAll('a')).find(a=>a.getClientRects().length)?.focus();else if(!open&&focus)more.focus();
  }
  more.addEventListener('click',()=>setOpen(panel.hidden,true));
  backdrop.addEventListener('click',()=>setOpen(false,true));
  panel.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();setOpen(false,true)}});
  const tiles=document.getElementById('hc1473-module-tiles');
  if(tiles)modules.slice(1).forEach(item=>tiles.append(link(item)));
  function update(){
    const active=current();
    document.querySelectorAll('[data-hc-module]').forEach(a=>{const on=a.dataset.hcModule===active;a.classList.toggle('hc1473-active',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
    more.classList.toggle('hc1473-active',['occasions','maintenance','settings'].includes(active));
  }
  // Local tabs of the planner also change the logical module.
  window.addEventListener('hc:planner-page',update);
  window.addEventListener('popstate',()=>requestAnimationFrame(update));
  window.addEventListener('pageshow',()=>{setOpen(false);update()});
  update();
})();
