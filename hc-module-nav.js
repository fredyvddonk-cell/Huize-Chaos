(function(){
  const homeTrigger=document.getElementById('openModuleMenu');
  const parts=location.pathname.split('/').filter(Boolean);
  const current=homeTrigger?'home':(parts.at(-1)==='index.html'?parts.at(-2):parts.at(-1));
  const base=homeTrigger?'./':'../';
  const items=[
    ['home','../','Home'],
    ['gezinsplanner','../gezinsplanner/?hcnav=module','Gezinsplanner'],
    ['boodschappen','../boodschappen/?hcnav=module','Voorraad & Boodschappen'],
    ['recepten','../recepten/?hcnav=module','Weekmenu & Recepten'],
    ['auto','../auto/?hcnav=module','Auto'],
    ['aankopen','../aankopen/?hcnav=module','Aankopen'],
    ['notities','../notities/?hcnav=module','Mijn notities'],
    ['gelegenheden','../gelegenheden/?hcnav=module','Feestdagen & gelegenheden'],
    ['backup','../backup/?hcnav=module','Importeren, exporteren en koppelingen'],
    ['manage','../boodschappen/?hcnav=module&page=manage','Beheer & instellingen']
  ];
  const header=document.querySelector('.fixed-head .top, .hc-module-top, .module-topbar, .topbar');
  if(!header||header.querySelector('.hc-global-module-menu')) return;

  const menu=document.createElement('div');
  menu.className='hc-global-module-menu';

  const trigger=homeTrigger||document.createElement('button');
  if(homeTrigger){homeTrigger.onclick=null;homeTrigger.className='home-icon-button menu-button';}
  trigger.type='button';
  trigger.className='hc-global-module-menu-trigger';
  trigger.setAttribute('aria-label','Open modulemenu');
  trigger.setAttribute('title','Ga naar een andere module');
  trigger.setAttribute('aria-expanded','false');
  trigger.innerHTML='<span aria-hidden="true">☰</span>';
  if(!homeTrigger){menu.appendChild(trigger);header.appendChild(menu);}

  const backdrop=document.createElement('div');
  backdrop.className='hc-global-module-menu-backdrop';
  backdrop.hidden=true;

  const panel=document.createElement('nav');
  panel.className='hc-global-module-menu-panel';
  panel.setAttribute('aria-label','Huize Chaos modules');
  panel.hidden=true;
  items.forEach(([key,href,label])=>{
    const a=document.createElement('a');
    a.href=new URL(base+href.slice(3),location.href).href;
    a.textContent=label;
    if(key===current && !(key==='boodschappen'&&new URLSearchParams(location.search).get('page')==='manage') || key==='manage'&&current==='boodschappen'&&new URLSearchParams(location.search).get('page')==='manage') a.classList.add('active');
    panel.appendChild(a);
  });

  const waste=document.createElement('a');waste.href=base+'?afval=1';waste.textContent='Afvalplanning';if(homeTrigger)waste.addEventListener('click',e=>{e.preventDefault();setOpen(false);window.hcWasteOpenEditor?.()});panel.appendChild(waste);
  // Body-level overlay avoids stacking-context conflicts with search fields and sticky headers.
  document.body.append(backdrop,panel);

  let open=false;
  function positionPanel(){
    if(!open||panel.hidden) return;
    const r=trigger.getBoundingClientRect();
    const gap=8;
    const side=12;
    const viewport=window.visualViewport;
    const height=viewport?.height||window.innerHeight;
    const width=Math.max(0,Math.min(292,(viewport?.width||window.innerWidth)-side*2));
    panel.style.setProperty('max-height',Math.max(80,height-side*2)+'px','important');
    panel.style.setProperty('width',width+'px','important');
    panel.style.setProperty('right','auto','important');
    panel.style.setProperty('left',Math.max(side,(viewport?.offsetLeft||0)+(viewport?.width||window.innerWidth)-width-side)+'px','important');
    const maxTop=Math.max(side,height-panel.offsetHeight-side);
    panel.style.setProperty('top',((viewport?.offsetTop||0)+Math.max(side,Math.min(r.bottom+gap,maxTop)))+'px','important');
  }
  function setOpen(next){
    open=!!next;
    trigger.setAttribute('aria-expanded',String(open));
    trigger.classList.toggle('active',open);
    backdrop.hidden=!open;
    panel.hidden=!open;
    document.body.classList.toggle('hc-module-menu-open',open);
    if(open) requestAnimationFrame(positionPanel);
  }

  trigger.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setOpen(!open)});
  backdrop.addEventListener('click',()=>setOpen(false));
  panel.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open)setOpen(false)});
  window.addEventListener('resize',positionPanel);
  window.visualViewport?.addEventListener('resize',positionPanel);
  window.visualViewport?.addEventListener('scroll',positionPanel);
  window.addEventListener('scroll',positionPanel,{passive:true});
})();
