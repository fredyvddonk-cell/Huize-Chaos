let hc57Future=true;
const STORAGE_KEY='huizeChaosPlannerV130';
const SEED_KEY='huizeChaosCarTasksV131';
const HOUSE_SEED_KEY='huizeChaosHouseTasksV138';
const ROUTINE_KEY='huizeChaosDailyRoutinesV132';
const BIG_STATE_KEY='huizeChaosBigChoreV132';
const HOUSEHOLD_TIME_KEY='huizeChaosHouseholdTimeV120';
const STUDY_TIME_KEY='huizeChaosStudyTimeV121';
const STUDY_PERIOD_KEY='huizeChaosStudyPeriodV121';
const DEADLINE_SEED_KEY='huizeChaosOldCarDeadlineV133';
const HOUSEHOLD_SCHEDULE_WEEK_KEY='huizeChaosHouseholdScheduleWeekV160';
const ROUTINES=['Keuken opruimen en aanrecht afnemen','Vaatwasser in- of uitruimen','Woonkamer opruimen','Was bijwerken','Kattenbak controleren en zo nodig verschonen','Toilet kort reinigen: doekje en borstel'];
const BIG_CHORES=[];
const WASTE_SCHEDULES=[
  {type:'Papier',firstFriday:'2026-08-21',regular:'Deze week al het oud papier bij het oud papier leggen',lastDay:'Vandaag laatste dag: al het oud papier bij het oud papier leggen'},
  {type:'Restafval',firstFriday:'2026-09-11',regular:'Deze week al het restafval in de restafvalkliko doen',lastDay:'Vandaag laatste dag: al het restafval in de restafvalkliko doen'}
];
const HOUSEHOLD_GROUPS={weekly:'Iedere week',biweekly:'Iedere twee weken',monthly:'Iedere maand',bimonthly:'Iedere twee maanden',quarterly:'Ieder kwartaal',semiannual:'Twee keer per jaar',yearly:'Ieder jaar',once:'Eenmalig'};
const LONG_HOUSEHOLD_REPEATS=new Set(['biweekly','monthly','bimonthly','quarterly','semiannual','yearly']);
const TASK_LIST_HOUSEHOLD_REPEATS=new Set(['semiannual','yearly']);
const WEEK_SCHEDULE_HOUSEHOLD_REPEATS=new Set(['monthly','bimonthly','quarterly']);
const HOUSEHOLD_WEEK_LIMIT=8;
const HOUSEHOLD_TASKS=[
  ['floor-downstairs','Benedenverdieping stofzuigen en aansluitend dweilen','weekly','Vloeren'],
  ['dust-downstairs','Bereikbare oppervlakken beneden afstoffen','weekly','Benedenverdieping'],
  ['windowsill','Vensterbank afnemen','weekly','Benedenverdieping'],
  ['cat-hair-seats','Kattenharen van banken en stoelen verwijderen waar nodig','weekly','Benedenverdieping'],
  ['kitchen-deep','Aanrecht en achterwand grondig reinigen','weekly','Keuken'],
  ['sink','Spoelbak en kraan reinigen','weekly','Keuken'],
  ['hob','Kookplaat grondig reinigen','weekly','Keuken'],
  ['kitchen-fronts-spots','Zichtbare vlekken van keukenfronten verwijderen','weekly','Keuken'],
  ['bin-check','Pedaalemmer controleren en zo nodig reinigen','weekly','Keuken'],
  ['fridge-food','Koelkast controleren op bedorven producten en restjes','weekly','Keuken'],
  ['microwave-check','Magnetron vanbinnen controleren en zo nodig reinigen','weekly','Keuken'],
  ['bath-sink','Wastafel en kraan reinigen','weekly','Badkamer'],
  ['shower','Douche reinigen','weekly','Badkamer'],
  ['bath-toilet','Toilet in de badkamer reinigen','weekly','Badkamer'],
  ['mirror','Spiegel afnemen','weekly','Badkamer'],
  ['bath-bin','Afvalbak in de badkamer legen','weekly','Badkamer'],
  ['toilet-clean','Overige toilet reinigen','weekly','Toilet'],
  ['plants','Planten controleren en zo nodig water geven','weekly','Overig'],
  ['cat-litter','Kattenbak bijvullen en omgeving reinigen','weekly','Katten'],
  ['waste','Papier, glas en ander afval wegbrengen wanneer nodig','weekly','Overig'],
  ['appliance-alerts','Controleren of de apparatenapps onderhoud aangeven','weekly','Apparaten'],
  ['coffee-alert','Controleren of het koffiezetapparaat een ontkalkingsmelding geeft','weekly','Apparaten'],
  ['floor-upstairs','Bovenverdieping stofzuigen en aansluitend dweilen','biweekly','Vloeren'],
  ['dust-upstairs','Bereikbare oppervlakken boven afstoffen','biweekly','Bovenverdieping'],
  ['bedside','Nachtkastjes en vensterbanken afnemen','biweekly','Bovenverdieping'],
  ['upstairs-handles','Deuren en handgrepen boven plaatselijk afnemen','biweekly','Bovenverdieping'],
  ['bedding','Beddengoed verschonen','biweekly','Slaapkamers'],
  ['under-beds','Onder bereikbare delen van de bedden stofzuigen','biweekly','Slaapkamers'],
  ['cat-hair-upstairs','Kattenharen boven verwijderen waar nodig','biweekly','Slaapkamers'],
  ['floor-whole-house','Hele huis inclusief zolder grondig stofzuigen en aansluitend dweilen','monthly','Vloeren'],
  ['dust-high-low','Hele huis hoog en laag afstoffen','monthly','Hele huis'],
  ['baseboards','Plinten afnemen','monthly','Hele huis'],
  ['doors-spots','Deuren, deurposten en handgrepen afnemen','monthly','Hele huis'],
  ['radiators-dust','Radiatoren en roosters stofvrij maken','monthly','Hele huis'],
  ['living-touches','Afstandsbedieningen en veel aangeraakte oppervlakken reinigen','monthly','Woonkamer'],
  ['kitchen-fronts','Keukenfronten volledig afnemen','monthly','Keuken'],
  ['fridge-outside','Koelkast aan de buitenkant en bij de handgrepen reinigen','monthly','Keuken'],
  ['fridge-shelves','Koelkastplanken plaatselijk reinigen','monthly','Keuken'],
  ['oven-microwave','Magnetron of oven vanbinnen reinigen','monthly','Keuken'],
  ['bin-deep','Pedaalemmer volledig reinigen','monthly','Keuken'],
  ['small-appliances','Kleine apparaten aan de buitenkant afnemen','monthly','Keuken'],
  ['hood-outside','Afzuigkap aan de buitenkant reinigen','monthly','Keuken'],
  ['bath-tiles','Tegelwerk en voegen in badkamer en toilet grondig reinigen','monthly','Badkamer en toilet'],
  ['limescale','Kalkaanslag verwijderen','monthly','Badkamer en toilet'],
  ['shower-screen','Douchewand reinigen','monthly','Badkamer'],
  ['drain','Afvoerputje controleren en reinigen','monthly','Badkamer'],
  ['toilet-brush','Toiletborstel en houder reinigen','monthly','Toilet'],
  ['bath-bins-deep','Afvalbakken badkamer en toilet volledig reinigen','monthly','Badkamer en toilet'],
  ['vent-dust','Ventilatierooster stofvrij maken','monthly','Badkamer'],
  ['inside-windows-check','Binnenzijde ramen beoordelen en zo nodig wassen','monthly','Ramen'],
  ['pantry-check','Koelkast, vriezer en keukenkasten controleren op producten die op moeten','monthly','Keukenvoorraad'],
  ['doors-deep','Deuren en sponningen in het hele huis afnemen','bimonthly','Hele huis'],
  ['radiators-deep','Radiatoren en ventilatieroosters reinigen','bimonthly','Hele huis'],
  ['baseboards-deep','Plinten grondig afnemen','bimonthly','Hele huis'],
  ['hood-filter-check','Afzuigkapfilters controleren en zo nodig reinigen','bimonthly','Keuken'],
  ['inside-windows','Ramen aan de binnenkant wassen als dit nodig is','bimonthly','Ramen'],
  ['bins-deep','Veelgebruikte afvalbakken volledig reinigen','bimonthly','Hele huis'],
  ['cobwebs','Plafonds en hoeken controleren op spinrag','quarterly','Hele huis'],
  ['lights','Lampen en plafondarmaturen afstoffen','quarterly','Hele huis'],
  ['behind-furniture','Achter en onder bereikbare grotere meubels stofzuigen','quarterly','Hele huis'],
  ['fridge-deep','Koelkast volledig uitnemen en reinigen','quarterly','Keuken'],
  ['freezer-stock','Vriezer controleren en inventariseren','quarterly','Keuken'],
  ['mattress-turn','Matrassen keren of draaien als het type dit toestaat','quarterly','Slaapkamers'],
  ['vents-deep','Ventilatieopeningen grondig reinigen','quarterly','Hele huis'],
  ['showerhead','Douchekop ontkalken','quarterly','Badkamer'],
  ['sealant','Kit- en voegranden controleren','quarterly','Badkamer'],
  ['attic-tidy','Zolder nalopen en opruimen','quarterly','Zolder'],
  ['front-garden','Voortuin vegen en opruimen','quarterly','Buiten'],
  ['back-garden','Achtertuin vegen en opruimen','quarterly','Buiten'],
  ['curtains','Gordijnen wassen volgens het wasvoorschrift','semiannual','Raambekleding'],
  ['net-curtains','Vitrage wassen volgens het wasvoorschrift','semiannual','Raambekleding'],
  ['roller-blinds','Rolgordijnen in de slaapkamers afstoffen en plaatselijk reinigen','semiannual','Raambekleding'],
  ['bath-blinds','Lamellen in de badkamer grondig afnemen','semiannual','Raambekleding'],
  ['attic-blinds','Luxaflex in beide ruimtes op zolder grondig afnemen','semiannual','Raambekleding'],
  ['outside-windows','Ramen aan de buitenkant wassen','semiannual','Ramen'],
  ['high-cupboards','Bovenkanten van hoge kasten reinigen','semiannual','Hele huis'],
  ['duvets-pillows','Dekbedden en kussens wassen volgens het wasvoorschrift','semiannual','Slaapkamers'],
  ['mattresses-vacuum','Matrassen grondig stofzuigen','semiannual','Slaapkamers'],
  ['freezer-defrost','Vriezer ontdooien en reinigen wanneer nodig','semiannual','Keuken'],
  ['oven-deep','Oven grondig reinigen','semiannual','Keuken'],
  ['hood-deep','Afzuigkap en filters grondig reinigen','semiannual','Keuken'],
  ['bath-descale','Badkamer en toilet volledig ontkalken','semiannual','Badkamer en toilet'],
  ['chairs-dining','Eetkamerstoelen stofzuigen, inclusief naden en randen','semiannual','Zitmeubels'],
  ['chairs-desk','Bureaustoelen stofzuigen, inclusief naden en randen','semiannual','Zitmeubels'],
  ['leather-sofas','Leren banken onderhouden volgens het juiste onderhoudsadvies','semiannual','Zitmeubels'],
  ['evaluate-list','Huishoudtaken en frequenties evalueren','yearly','Overig'],
  ['unused-items','Ongebruikte spullen per ruimte nalopen','yearly','Opruimen'],
  ['attic-review','Zolder volledig nalopen','yearly','Zolder'],
  ['hard-to-reach','Moeilijk bereikbare plekken achter grote meubels schoonmaken','yearly','Hele huis'],
  ['ventilation-service','Ventilatiesysteem onderhouden volgens het onderhoudsadvies','yearly','Onderhoud'],
  ['heating-service','Cv-ketel of andere installatie laten onderhouden volgens het advies','yearly','Onderhoud'],
  ['fire-safety','Brandveiligheid en vluchtroute controleren','yearly','Veiligheid'],
  ['smoke-choose','Geschikte rookmelders bepalen','none','Eenmalig'],
  ['smoke-buy','Nieuwe rookmelders kopen','none','Eenmalig'],
  ['smoke-install','Rookmelders plaatsen en werking controleren','none','Eenmalig'],
  ['leather-advice','Type leer en onderhoudsadvies van de banken achterhalen','none','Eenmalig'],
  ['leather-product','Geschikt onderhoudsmiddel voor de banken kopen','none','Eenmalig']
];
const HOUSEHOLD_BLOCKS=[
  {id:'weekly-kitchen',title:'Keuken schoonmaken',repeat:'weekly',taskIds:['house-kitchen-deep','house-sink','house-hob','house-kitchen-fronts-spots','house-bin-check','house-fridge-food','house-microwave-check']},
  {id:'weekly-bathroom',title:'Badkamer en toiletten schoonmaken',repeat:'weekly',taskIds:['house-bath-sink','house-shower','house-bath-toilet','house-mirror','house-bath-bin','house-toilet-clean']},
  {id:'weekly-other',title:'Overige wekelijkse taken',repeat:'weekly',taskIds:['house-dust-downstairs','house-windowsill','house-cat-hair-seats','house-plants','house-cat-litter','house-waste','house-appliance-alerts','house-coffee-alert']},
  {id:'biweekly-upstairs',title:'Bovenverdieping bijwerken',repeat:'biweekly',taskIds:['house-floor-upstairs','house-dust-upstairs','house-bedside','house-upstairs-handles','house-bedding','house-under-beds','house-cat-hair-upstairs']}
];
const HOUSEHOLD_OPEN_BLOCKS=new Set();
const localDateKey=(date=new Date())=>{const local=new Date(date.getTime()-date.getTimezoneOffset()*60000);return local.toISOString().slice(0,10)};
const todayKey=()=>localDateKey();
const currentWeekEndKey=()=>{const date=new Date();date.setDate(date.getDate()+(7-(date.getDay()||7)));return localDateKey(date)};
const uid=()=>`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;
let entries=loadEntries();
const rosterDrafts=new Map();
const proposalDrafts=new Map();
let activeRosterWeek='';
let fourWeekMonday=null;
let followupBaseDate='';
let followupDraft=null;
let pendingDeleteId='';
let studyTimerInterval=null;
let householdTimerInterval=null;
let plannerHistoryReady=false;

const els={date:document.getElementById('todayDate'),dateSearch:document.getElementById('plannerDateSearch'),dateSearchToday:document.getElementById('plannerDateToday'),dateSearchClear:document.getElementById('plannerDateClear'),dateSearchStatus:document.getElementById('plannerDateSearchStatus'),dateSearchResults:document.getElementById('plannerDateSearchResults'),wastePanel:document.getElementById('wasteReminderPanel'),wasteTitle:document.getElementById('wasteReminderTitle'),wasteText:document.getElementById('wasteReminderText'),appointments:document.getElementById('appointmentList'),appointmentSearch:document.getElementById('appointmentSearch'),appointmentSearchStatus:document.getElementById('appointmentSearchStatus'),clearAppointmentSearch:document.getElementById('clearAppointmentSearch'),tasks:document.getElementById('taskList'),progress:document.getElementById('taskProgress'),upcoming:document.getElementById('upcomingList'),routines:document.getElementById('routineList'),householdDue:document.getElementById('householdDueList'),householdLibrary:document.getElementById('householdLibrary'),todayPage:document.getElementById('todayPage'),routinesPage:document.getElementById('routinesPage'),householdPage:document.getElementById('householdPage'),modal:document.getElementById('entryModal'),form:document.getElementById('entryForm'),id:document.getElementById('entryId'),type:document.getElementById('entryType'),category:document.getElementById('entryCategory'),title:document.getElementById('entryTitle'),time:document.getElementById('entryTime'),endTime:document.getElementById('entryEndTime'),entryDate:document.getElementById('entryDate'),participants:document.getElementById('entryParticipants'),schoolTask:document.getElementById('entrySchoolTask'),hasDeadline:document.getElementById('entryHasDeadline'),deadline:document.getElementById('entryDeadline'),urgent:document.getElementById('entryUrgent'),private:document.getElementById('entryPrivate'),school:document.getElementById('entrySchool'),repeat:document.getElementById('entryRepeat'),note:document.getElementById('entryNote'),timeField:document.getElementById('timeField'),endTimeField:document.getElementById('endTimeField'),workQuickField:document.getElementById('workQuickField'),followupQuickField:document.getElementById('followupQuickField'),participantsField:document.getElementById('participantsField'),schoolTaskField:document.getElementById('schoolTaskField'),hasDeadlineField:document.getElementById('hasDeadlineField'),deadlineField:document.getElementById('deadlineField'),urgentField:document.getElementById('urgentField'),privateField:document.getElementById('privateField'),schoolField:document.getElementById('schoolField'),repeatField:document.getElementById('repeatField'),modalTitle:document.getElementById('modalTitle'),titleLabel:document.getElementById('titleLabel'),rosterModal:document.getElementById('rosterModal'),rosterForm:document.getElementById('rosterForm'),rosterYear:document.getElementById('rosterYear'),rosterPeriod:document.getElementById('rosterPeriod'),rosterPeriodRange:document.getElementById('rosterPeriodRange'),rosterWeekTabs:document.getElementById('rosterWeekTabs'),rosterDays:document.getElementById('rosterDays')};

const checklistEls={
  section:document.getElementById('recurringChecklistSection'),
  today:document.getElementById('recurringChecklistToday'),
  library:document.getElementById('recurringChecklistLibrary'),
  modal:document.getElementById('checklistModal'),
  form:document.getElementById('checklistForm'),
  id:document.getElementById('checklistId'),
  title:document.getElementById('checklistTitle'),
  startDate:document.getElementById('checklistStartDate'),
  repeat:document.getElementById('checklistRepeat'),
  showBefore:document.getElementById('checklistShowBefore'),
  showMoment:document.getElementById('checklistShowMoment'),
  tasks:document.getElementById('checklistTasks'),
  modalTitle:document.getElementById('checklistModalTitle')
};

seedCarPlanning();
seedHouseholdPlanning();
seedOldCarDeadline();
initializeHouseholdWeekSchedule();
balanceHouseholdWeekSchedule();
els.date.textContent=new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long'}).format(new Date())+' · W'+isoWeekValue(new Date()).slice(-2);
renderWasteReminder();
render();
initializePlannerHistory();

document.querySelectorAll('[data-add]').forEach(button=>button.addEventListener('click',()=>openModal(button.dataset.add)));
document.querySelectorAll('[data-type]').forEach(button=>button.addEventListener('click',()=>setType(button.dataset.type)));
document.getElementById('cancelEntry').addEventListener('click',closeModal);
els.modal.addEventListener('click',event=>{if(event.target===els.modal)closeModal()});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeModal();closeChecklistModal();closeDeleteModal()}});
els.form.addEventListener('submit',saveEntry);
els.hasDeadline.addEventListener('change',()=>{els.deadlineField.hidden=!els.hasDeadline.checked;if(!els.hasDeadline.checked)els.deadline.value='' });
els.school.addEventListener('change',()=>{if(els.school.checked){els.private.checked=true;els.category.value='';document.querySelectorAll('[data-shift]').forEach(item=>item.classList.remove('active'))}els.private.disabled=els.school.checked});
document.querySelectorAll('[data-shift]').forEach(button=>button.addEventListener('click',()=>{els.category.value='work';els.school.checked=false;els.private.disabled=false;els.title.value=button.dataset.shift;els.time.value=button.dataset.start;els.endTime.value=button.dataset.end;document.querySelectorAll('[data-shift]').forEach(item=>item.classList.toggle('active',item===button))}));
const plannerSectionMenu=document.getElementById('plannerSectionMenu');
const plannerSectionToggle=document.getElementById('plannerSectionToggle');
const plannerSectionPopover=document.getElementById('plannerSectionPopover');
let plannerSectionMenuOpen=false;

// Zelfde aanpak als Boodschappen/Voorraad: popup direct onder <body>,
// zodat de paarse tabbalk de tekst niet kan vasthouden of afknippen.
if(plannerSectionPopover){
  plannerSectionPopover.hidden=true;
  plannerSectionPopover.classList.add('hc-floating-section-menu');
  document.body.appendChild(plannerSectionPopover);
}
const positionPlannerSectionMenu=()=>{
  if(!plannerSectionMenuOpen||!plannerSectionToggle||!plannerSectionPopover||plannerSectionPopover.hidden)return;
  const r=plannerSectionToggle.getBoundingClientRect();
  const side=12;
  const gap=6;
  const width=Math.min(196,window.innerWidth-side*2);
  plannerSectionPopover.style.width=width+'px';
  const left=Math.max(side,Math.min(window.innerWidth-width-side,r.right-width));
  plannerSectionPopover.style.left=left+'px';
  plannerSectionPopover.style.right='auto';
  const maxTop=Math.max(side,window.innerHeight-plannerSectionPopover.offsetHeight-side);
  plannerSectionPopover.style.top=Math.max(side,Math.min(r.bottom+gap,maxTop))+'px';
};
const setPlannerSectionMenuOpen=open=>{
  plannerSectionMenuOpen=!!open;
  if(plannerSectionToggle){
    plannerSectionToggle.setAttribute('aria-expanded',String(plannerSectionMenuOpen));
    plannerSectionToggle.classList.toggle('active',plannerSectionMenuOpen);
  }
  if(plannerSectionPopover)plannerSectionPopover.hidden=!plannerSectionMenuOpen;
  if(plannerSectionMenu)plannerSectionMenu.removeAttribute('open');
  if(plannerSectionMenuOpen)requestAnimationFrame(positionPlannerSectionMenu);
};
if(plannerSectionToggle){
  plannerSectionToggle.setAttribute('aria-expanded','false');
  plannerSectionToggle.addEventListener('click',event=>{
    event.preventDefault();
    event.stopPropagation();
    setPlannerSectionMenuOpen(!plannerSectionMenuOpen);
  });
}
window.addEventListener('resize',positionPlannerSectionMenu);
window.addEventListener('scroll',positionPlannerSectionMenu,{passive:true});
document.addEventListener('pointerdown',event=>{
  if(!plannerSectionMenuOpen)return;
  if(plannerSectionToggle?.contains(event.target)||plannerSectionPopover?.contains(event.target))return;
  setPlannerSectionMenuOpen(false);
});

document.querySelectorAll('[data-planner-page]').forEach(button=>button.addEventListener('click',()=>{
  showPlannerPage(button.dataset.plannerPage);
  setPlannerSectionMenuOpen(false);
}));
document.addEventListener('click',event=>{const activeMenu=event.target.closest('.item-menu');document.querySelectorAll('.item-menu[open]').forEach(menu=>{if(menu!==activeMenu||event.target.closest('.item-menu-popover button'))menu.removeAttribute('open')})});
document.getElementById('openHouseholdFromTasks').addEventListener('click',()=>showPlannerPage('household'));
document.getElementById('openHouseholdFromTime')?.addEventListener('click',()=>showPlannerPage('household'));
els.wastePanel.addEventListener('click',shareWasteReminder);
els.wastePanel.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();shareWasteReminder()}});
document.getElementById('openChecklistModal')?.addEventListener('click',()=>openChecklistModal());
document.getElementById('cancelChecklist')?.addEventListener('click',()=>closeChecklistModal());
checklistEls.modal?.addEventListener('click',event=>{if(event.target===checklistEls.modal)closeChecklistModal()});
checklistEls.form?.addEventListener('submit',saveRecurringChecklist);
document.getElementById('openRoster').addEventListener('click',openRosterModal);
const fourWeekModal=document.getElementById('fourWeekModal');
document.getElementById('openFourWeek')?.addEventListener('click',()=>{openModal('appointment');openFollowupWeek(6)});
document.getElementById('openFollowupWeek')?.addEventListener('click',()=>openFollowupWeek(6));
document.getElementById('closeFourWeek').addEventListener('click',returnToEntryFromFollowup);
document.getElementById('previousFourWeek').addEventListener('click',()=>changeFourWeek(-7));
document.getElementById('resetFourWeek').addEventListener('click',()=>setFollowupWeeks(6));
document.getElementById('nextFourWeek').addEventListener('click',()=>changeFourWeek(7));
document.querySelectorAll('[data-followup-weeks]').forEach(button=>button.addEventListener('click',()=>setFollowupWeeks(Number(button.dataset.followupWeeks))));
fourWeekModal.addEventListener('click',event=>{if(event.target===fourWeekModal)returnToEntryFromFollowup()});
const maintenanceModal=document.getElementById('maintenanceModal');
const maintenanceForm=document.getElementById('maintenanceForm');
const maintenanceDevice=document.getElementById('maintenanceDevice');
const maintenanceOtherDeviceField=document.getElementById('maintenanceOtherDeviceField');
const maintenanceOtherDevice=document.getElementById('maintenanceOtherDevice');
const maintenanceAction=document.getElementById('maintenanceAction');
const maintenanceOtherActionField=document.getElementById('maintenanceOtherActionField');
const maintenanceOtherAction=document.getElementById('maintenanceOtherAction');
const deleteModal=document.getElementById('deleteModal');
document.getElementById('openMaintenance').addEventListener('click',openMaintenanceModal);
document.getElementById('cancelMaintenance').addEventListener('click',closeMaintenanceModal);
maintenanceModal.addEventListener('click',event=>{if(event.target===maintenanceModal)closeMaintenanceModal()});
maintenanceDevice.addEventListener('change',updateMaintenanceChoices);
maintenanceForm.addEventListener('submit',saveMaintenanceTask);
document.getElementById('cancelDelete').addEventListener('click',closeDeleteModal);
document.getElementById('confirmDelete').addEventListener('click',confirmDeleteEntry);
document.getElementById('hc128DeleteEntry').onclick=()=>{const item=entries.find(x=>x.id===els.id.value);if(!item||!confirm('Dit item definitief verwijderen?'))return;pendingDeleteId=item.id;confirmDeleteEntry();};
deleteModal.addEventListener('click',event=>{if(event.target===deleteModal)closeDeleteModal()});
function hc63Search(){els.appointmentSearch.blur();render()}
document.getElementById('hc63Search').addEventListener('click',hc63Search);
els.appointmentSearch.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();hc63Search()}});
els.appointmentSearch.addEventListener('search',hc63Search);
els.appointmentSearch.addEventListener('input',()=>{els.clearAppointmentSearch.hidden=!els.appointmentSearch.value;render()});
els.clearAppointmentSearch.addEventListener('click',()=>{els.appointmentSearch.value='';els.clearAppointmentSearch.hidden=true;els.appointmentSearch.focus();render()});
const plannerDateButton=document.getElementById('plannerDateButton');
function openPlannerDatePicker(event){
  event?.preventDefault();
  if(els.dateSearch) openHcPicker(els.dateSearch);
}
plannerDateButton?.addEventListener('click',openPlannerDatePicker);
els.dateSearch?.addEventListener('change',renderDateSearch);
els.dateSearchToday?.addEventListener('click',()=>{els.dateSearch.value=todayKey();renderDateSearch()});
els.dateSearchClear?.addEventListener('click',()=>{els.dateSearch.value='';renderDateSearch()});
document.getElementById('cancelRoster').addEventListener('click',closeRosterModal);
document.getElementById('exportRoster').addEventListener('click',exportRosterCalendar);
document.getElementById('rosterConfirmPeriod').onclick=()=>setPeriodStatus('definitief');
document.getElementById('rosterPlanPeriod').onclick=()=>setPeriodStatus('gepland');
els.rosterModal.addEventListener('click',event=>{if(event.target===els.rosterModal)closeRosterModal()});
els.rosterYear.addEventListener('change',changeRosterPeriod);
els.rosterPeriod.addEventListener('change',changeRosterPeriod);
els.rosterForm.addEventListener('submit',saveRoster);

function normalizePlannerEntries(items){return items.map(item=>{const normalized=item.note==='Onderhoudsmelding van apparaat'?{...item,category:''}:item;return normalized.title==='School informeren dat hij wel naar school gaat'?{...normalized,title:'School informeren over de ziekenhuisafspraak'}:normalized})}
function loadEntries(){try{return normalizePlannerEntries(JSON.parse(localStorage.getItem(STORAGE_KEY))||[])}catch{return []}}
function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(entries));window.schedulePlannerCloudSync?.()}
function mondayForDate(value){const date=new Date(value);date.setHours(12,0,0,0);date.setDate(date.getDate()-(date.getDay()||7)+1);return date}
function weeksAheadMonday(baseKey,weeks){const base=new Date(`${baseKey}T12:00:00`);base.setDate(base.getDate()+(weeks*7));return mondayForDate(base)}
function captureEntryDraft(){return {id:els.id.value,type:els.type.value,category:els.category.value,title:els.title.value,time:els.time.value,endTime:els.endTime.value,date:els.entryDate.value,participants:els.participants.value,schoolTask:els.schoolTask.checked,hasDeadline:els.hasDeadline.checked,deadline:els.deadline.value,urgent:els.urgent.checked,private:els.private.checked,school:els.school.checked,repeat:els.repeat.value,note:els.note.value}}
function restoreEntryDraft(draft){if(!draft)return;els.id.value=draft.id||'';els.category.value=draft.category||'';els.title.value=draft.title||'';els.time.value=draft.time||'';els.endTime.value=draft.endTime||'';els.entryDate.value=draft.date||todayKey();els.participants.value=draft.participants||'';els.schoolTask.checked=Boolean(draft.schoolTask);els.hasDeadline.checked=Boolean(draft.hasDeadline);els.deadline.value=draft.deadline||'';els.urgent.checked=Boolean(draft.urgent);els.private.checked=Boolean(draft.private);els.school.checked=Boolean(draft.school);els.repeat.value=draft.repeat||'none';els.note.value=draft.note||'';setType('appointment')}
function openFollowupWeek(weeks=6){followupDraft=captureEntryDraft();followupBaseDate=els.entryDate.value||todayKey();els.modal.classList.remove('open');els.modal.setAttribute('aria-hidden','true');fourWeekMonday=weeksAheadMonday(followupBaseDate,weeks);document.querySelectorAll('[data-followup-weeks]').forEach(button=>{button.classList.toggle('primary',Number(button.dataset.followupWeeks)===weeks);button.classList.toggle('secondary',Number(button.dataset.followupWeeks)!==weeks)});renderFourWeek();history.replaceState({...history.state,hcPlannerPage:currentPlannerPage(),hcPlannerOverlay:'four-week'},'',location.href);fourWeekModal.classList.add('open');fourWeekModal.setAttribute('aria-hidden','false');fourWeekModal.setAttribute('tabindex','-1');try{fourWeekModal.focus({preventScroll:true})}catch(_){fourWeekModal.focus()}}
function setFollowupWeeks(weeks){fourWeekMonday=weeksAheadMonday(followupBaseDate||todayKey(),weeks);document.querySelectorAll('[data-followup-weeks]').forEach(button=>{button.classList.toggle('primary',Number(button.dataset.followupWeeks)===weeks);button.classList.toggle('secondary',Number(button.dataset.followupWeeks)!==weeks)});renderFourWeek()}
function returnToEntryFromFollowup(){fourWeekModal.classList.remove('open');fourWeekModal.setAttribute('aria-hidden','true');history.replaceState({...history.state,hcPlannerPage:currentPlannerPage(),hcPlannerOverlay:'entry'},'',location.href);els.modal.classList.add('open');els.modal.setAttribute('aria-hidden','false');restoreEntryDraft(followupDraft)}
function closeFourWeekModal(direct=false){if(direct){fourWeekModal.classList.remove('open');fourWeekModal.setAttribute('aria-hidden','true');return}returnToEntryFromFollowup()}
function changeFourWeek(days){fourWeekMonday.setDate(fourWeekMonday.getDate()+days);document.querySelectorAll('[data-followup-weeks]').forEach(button=>{button.classList.remove('primary');button.classList.add('secondary')});renderFourWeek()}
function renderFourWeek(){const end=new Date(fourWeekMonday);end.setDate(end.getDate()+6);const fmt=new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long'});document.getElementById('fourWeekRange').textContent=`${fmt.format(fourWeekMonday)} t/m ${new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long',year:'numeric'}).format(end)}`;const base=new Date(`${followupBaseDate||todayKey()}T12:00:00`);document.getElementById('followupBaseDate').textContent=`Gerekend vanaf ${new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long'}).format(base)}`;document.getElementById('fourWeekDays').innerHTML=Array.from({length:7},(_,index)=>{const date=new Date(fourWeekMonday);date.setDate(fourWeekMonday.getDate()+index);const key=localDateKey(date);const planned=entries.filter(item=>!isProposal(item)&&item.type==='appointment'&&item.date===key).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));const rows=planned.map(item=>`<li><strong>${escapeHtml(item.time?appointmentTime(item):'Tijd onbekend')}</strong><span>${escapeHtml(item.title)}${item.category==='work'&&item.title!=='School'?' · Werk':''}</span></li>`).join('');return `<section class="availability-day ${planned.length?'has-appointments':'is-free'}"><div><strong>${new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'short'}).format(date)}</strong><button type="button" data-plan-date="${key}">Kies deze dag</button></div>${rows?`<ul>${rows}</ul>`:'<p class="availability-empty">Geen afspraken</p>'}</section>`}).join('');document.querySelectorAll('[data-plan-date]').forEach(button=>button.addEventListener('click',()=>{const date=button.dataset.planDate;followupDraft={...followupDraft,date};fourWeekModal.classList.remove('open');fourWeekModal.setAttribute('aria-hidden','true');history.replaceState({...history.state,hcPlannerPage:currentPlannerPage(),hcPlannerOverlay:'entry'},'',location.href);els.modal.classList.add('open');els.modal.setAttribute('aria-hidden','false');restoreEntryDraft(followupDraft)}))}
function openMaintenanceModal(){maintenanceForm.reset();maintenanceOtherDeviceField.hidden=true;maintenanceOtherDevice.required=false;maintenanceOtherActionField.hidden=true;maintenanceOtherAction.required=false;maintenanceAction.disabled=true;maintenanceAction.innerHTML='<option value="">Kies eerst een apparaat</option>';document.getElementById('maintenanceDeadline').value=currentWeekEndKey();openPlannerOverlay('maintenance',maintenanceModal)}
function closeMaintenanceModal(direct=false){closePlannerOverlay('maintenance',maintenanceModal,direct)}
function updateMaintenanceChoices(){const other=maintenanceDevice.value==='Ander apparaat';maintenanceOtherDeviceField.hidden=!other;maintenanceOtherDevice.required=other;if(!other)maintenanceOtherDevice.value='';maintenanceOtherActionField.hidden=!other;maintenanceOtherAction.required=other;if(!other)maintenanceOtherAction.value='';const choices=maintenanceDevice.value==='Vaatwasser'?[['filter reinigen','Reiniging filter'],['glansspoelmiddel bijvullen','Glansspoelmiddel'],['zout bijvullen','Zout']]:maintenanceDevice.value==='Koffiezetapparaat'?[['ontkalken','Ontkalken']]:[];maintenanceAction.disabled=!choices.length;maintenanceAction.required=Boolean(choices.length);maintenanceAction.innerHTML=choices.length?'<option value="">Kies het onderhoud</option>'+choices.map(([value,label])=>`<option value="${value}">${label}</option>`).join(''):'<option value="">Zelf omschrijven</option>'}
function saveMaintenanceTask(event){event.preventDefault();const other=maintenanceDevice.value==='Ander apparaat';const device=other?maintenanceOtherDevice.value.trim():maintenanceDevice.value;const action=other?maintenanceOtherAction.value.trim():maintenanceAction.value;const deadline=document.getElementById('maintenanceDeadline').value;if(!device||!action)return;entries.push({id:uid(),cloudId:'',cloudScope:'',type:'task',date:todayKey(),deadline,urgent:false,category:'',visibility:'shared',title:`${device}: ${action}`,time:'',endTime:'',personUid:'',personName:'',participants:[],note:'Onderhoudsmelding van apparaat',done:false,repeat:'none',completedPeriods:[],createdAt:Date.now()});persist();closeMaintenanceModal();render()}
function seedCarPlanning(){
  if(localStorage.getItem(SEED_KEY))return;
  const planned=[
    {id:'car-pickup-2026',type:'appointment',date:'2026-08-21',title:'Auto ophalen',time:'13:00',note:'',done:false,repeat:'none',completedPeriods:[],createdAt:1786900000000},
    {id:'car-tidy-weekly',type:'task',date:todayKey(),title:'Auto opruimen',time:'',note:'Wekelijkse autoverzorging',done:false,repeat:'weekly',completedPeriods:[],createdAt:1786900000001},
    {id:'car-wash-monthly',type:'task',date:todayKey(),title:'Auto wassen',time:'',note:'Maandelijkse autoverzorging',done:false,repeat:'monthly',completedPeriods:[],createdAt:1786900000002},
    {id:'car-care-seasonal',type:'task',date:todayKey(),title:'Extra onderhoud auto',time:'',note:'Seizoenscontrole en extra verzorging',done:false,repeat:'seasonal',completedPeriods:[],createdAt:1786900000003}
  ];
  planned.forEach(item=>{if(!entries.some(entry=>entry.id===item.id||(entry.title===item.title&&entry.date===item.date)))entries.push(item)});
  persist();localStorage.setItem(SEED_KEY,'1');
}
function seedHouseholdPlanning(){
  if(localStorage.getItem(HOUSE_SEED_KEY))return;
  const obsoleteIds=new Set(['house-weekly-0','house-weekly-1','house-weekly-2','house-weekly-3','house-weekly-4']);
  entries=entries.filter(item=>!obsoleteIds.has(item.id));
  const planned=HOUSEHOLD_TASKS.map(([key,title,repeat,room],index)=>({id:`house-${key}`,type:'task',category:'household',visibility:'shared',date:todayKey(),title,time:'',note:room,done:false,repeat,completedPeriods:[],createdAt:1786901000000+index}));
  planned.forEach(item=>{if(!entries.some(entry=>entry.id===item.id||entry.title===item.title))entries.push(item)});
  persist();localStorage.setItem(HOUSE_SEED_KEY,'1');
}
function seedOldCarDeadline(){
  if(localStorage.getItem(DEADLINE_SEED_KEY))return;
  if(!entries.some(entry=>entry.id==='old-car-empty'))entries.push({id:'old-car-empty',type:'task',date:todayKey(),deadline:'2026-08-20',title:'Oude auto helemaal leegmaken',time:'',note:'Klaar vóór het ophalen van de auto',done:false,repeat:'none',completedPeriods:[],createdAt:1786900000150});
  persist();localStorage.setItem(DEADLINE_SEED_KEY,'1');
}
function currentPlannerPage(){
  if(!els.householdPage.hidden)return 'household';
  if(!els.routinesPage.hidden)return 'routines';
  return 'today';
}
function renderPlannerPage(page,scroll=true){
  const safe=['today','routines','household'].includes(page)?page:'today';
  els.todayPage.hidden=safe!=='today';els.routinesPage.hidden=safe!=='routines';els.householdPage.hidden=safe!=='household';
  document.querySelectorAll('[data-planner-page]').forEach(button=>button.classList.toggle('active',button.dataset.plannerPage===safe));
  if(safe==='routines')renderRoutines();
  if(safe==='household'){renderHousehold();if(scroll)window.scrollTo({top:0,behavior:'smooth'})}
}
function showPlannerPage(page,fromHistory=false){
  const safe=['today','routines','household'].includes(page)?page:'today';
  const previous=currentPlannerPage();
  renderPlannerPage(safe,!fromHistory);
  if(plannerHistoryReady&&!fromHistory&&safe!==previous){history.pushState({...history.state,hcPlannerPage:safe,hcPlannerOverlay:''},'',location.href)}
}
function initializePlannerHistory(){
  const initial=new URLSearchParams(location.search).get('section')==='household'?'household':(['today','routines','household'].includes(history.state?.hcPlannerPage)?history.state.hcPlannerPage:'today');
  history.replaceState({...history.state,hcPlannerPage:initial,hcPlannerOverlay:''},'',location.href);
  plannerHistoryReady=true;
  renderPlannerPage(initial,false);
}
function openPlannerOverlay(name,element){
  if(!element||element.classList.contains('open'))return;
  history.pushState({...history.state,hcPlannerPage:currentPlannerPage(),hcPlannerOverlay:name},'',location.href);
  element.classList.add('open');element.setAttribute('aria-hidden','false');
  // V1.4.8 - laat een geopend formulier eerst als overzicht zien, zonder toetsenbord.
  element.setAttribute('tabindex','-1');try{element.focus({preventScroll:true})}catch(_){element.focus()}
}
function closePlannerOverlay(name,element,direct=false){
  if(!element)return;
  if(direct!==true&&element.classList.contains('open')&&history.state?.hcPlannerOverlay===name){history.back();return}
  element.classList.remove('open');element.setAttribute('aria-hidden','true');
}
function closeAllPlannerOverlaysDirect(){
  [['entry','entryModal'],['maintenance','maintenanceModal'],['four-week','fourWeekModal'],['roster','rosterModal'],['roster-year','rosterYearModal'],['delete','deleteModal']].forEach(([,id])=>{const el=document.getElementById(id);if(el){el.classList.remove('open');el.setAttribute('aria-hidden','true')}});
  pendingDeleteId='';
}
window.addEventListener('popstate',event=>{
  closeAllPlannerOverlaysDirect();
  const page=event.state?.hcPlannerPage;
  if(page)renderPlannerPage(page,false);
  if(event.state?.hcPlannerOverlay==='roster'){els.rosterModal.classList.add('open');els.rosterModal.setAttribute('aria-hidden','false');}else if(event.state?.hcPlannerOverlay==='roster-year'){hc131RestoreAgenda(event.state.hcAgendaView);}
});
function tomorrowKey(){const date=new Date();date.setDate(date.getDate()+1);return localDateKey(date)}
function wasteReminderForDate(date=new Date()){
  const day=date.getDay();if(day===0||day===5||day===6)return null;
  const friday=new Date(date);friday.setHours(12,0,0,0);friday.setDate(date.getDate()+(5-day));
  return WASTE_SCHEDULES.find(schedule=>{const first=new Date(`${schedule.firstFriday}T12:00:00`);const days=Math.round((friday-first)/86400000);return days>=0&&days%28===0})||null;
}
function renderWasteReminder(){const schedule=wasteReminderForDate();els.wastePanel.hidden=!schedule;if(!schedule)return;els.wasteTitle.textContent=`${schedule.type} wordt vrijdag opgehaald`;els.wasteText.textContent=new Date().getDay()===4?schedule.lastDay:schedule.regular}
async function shareWasteReminder(){const schedule=wasteReminderForDate();if(!schedule)return;const now=new Date();const friday=new Date(now);friday.setHours(12,0,0,0);friday.setDate(now.getDate()+(5-now.getDay()));const date=new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long'}).format(friday);const instruction=now.getDay()===4?schedule.lastDay:schedule.regular;const title=`${schedule.type} wordt opgehaald`;const lines=[`Vrijdag ${date}`,instruction];const text=[title,...lines].join('\n');await shareWithCard(title,lines,text,`afval-${schedule.type.toLowerCase()}.png`)}
const SHIFTS={day:{title:'Dagdienst',start:'07:00',end:'13:30'},longday:{title:'Lange dagdienst',start:'07:00',end:'15:30'},shortday:{title:'Korte dagdienst',start:'07:00',end:'11:00'},evening:{title:'Avonddienst',start:'15:15',end:'22:45'},shortevening:{title:'Korte avonddienst',start:'16:30',end:'21:30'},leave:{title:'Verlof',start:'',end:''},school:{title:'School',start:'09:00',end:'15:30'},free:{title:'Vrij',start:'',end:''}};
function isoWeekValue(date=new Date()){const d=new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));const start=new Date(Date.UTC(d.getUTCFullYear(),0,1));return `${d.getUTCFullYear()}-W${String(Math.ceil((((d-start)/86400000)+1)/7)).padStart(2,'0')}`}
function mondayFromWeek(value){const [year,week]=value.split('-W').map(Number);const jan4=new Date(year,0,4,12);const monday=new Date(jan4);monday.setDate(jan4.getDate()-(jan4.getDay()||7)+1+(week-1)*7);return monday}
function rosterOwnerMatches(item){const current=window.huizeChaosPlannerUserUid||'';return item.personUid===current||(!item.personUid&&window.huizeChaosPlannerRole==='owner')}
function shiftKey(item){if(!item)return '';const start=item.time??item.start??'';const end=item.endTime??item.end??'';for(const [key,shift] of Object.entries(SHIFTS))if(item.title===shift.title&&start===shift.start&&end===shift.end)return key;return 'custom'}
const ROSTER_PERIOD_ANCHOR=new Date('2026-09-14T12:00:00');
function rosterPeriodStart(year,period){const index=(Number(year)-2026)*13+(Number(period)-10);const date=new Date(ROSTER_PERIOD_ANCHOR);date.setDate(date.getDate()+index*28);return date}
function rosterPeriodForDate(date=new Date()){const clean=new Date(date);clean.setHours(12,0,0,0);const index=Math.floor((Date.UTC(clean.getFullYear(),clean.getMonth(),clean.getDate())-Date.UTC(2026,8,14))/(28*86400000));const ordinal=9+index;return {year:2026+Math.floor(ordinal/13),period:((ordinal%13)+13)%13+1}}
function setRosterPeriodOptions(){const currentYear=new Date().getFullYear();els.rosterYear.innerHTML=[currentYear-1,currentYear,currentYear+1].map(year=>`<option value="${year}">${year}</option>`).join('');els.rosterPeriod.innerHTML=Array.from({length:13},(_,index)=>`<option value="${index+1}">Periode ${index+1}</option>`).join('')}
function hc63RosterWeek(start,date=new Date()){return Array.from({length:4},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+7*i);return isoWeekValue(d)}).indexOf(isoWeekValue(date))<0?0:Array.from({length:4},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+7*i);return isoWeekValue(d)}).indexOf(isoWeekValue(date))}
function openRosterModal(){rosterDrafts.clear();proposalDrafts.clear();setRosterPeriodOptions();const current=rosterPeriodForDate();els.rosterYear.value=String(current.year);els.rosterPeriod.value=String(current.period);renderRosterPeriod(hc63RosterWeek(rosterPeriodStart(current.year,current.period)));openPlannerOverlay('roster',els.rosterModal)}
function closeRosterModal(direct=false){rosterDrafts.clear();proposalDrafts.clear();activeRosterWeek='';closePlannerOverlay('roster',els.rosterModal,direct)}
function changeRosterPeriod(){stashRosterWeek();renderRosterPeriod(0)}
function renderRosterPeriod(weekIndex=0){const start=rosterPeriodStart(els.rosterYear.value,els.rosterPeriod.value);const end=new Date(start);end.setDate(end.getDate()+27);document.getElementById('rosterExportFrom').value=localDateKey(start);document.getElementById('rosterExportTo').value=localDateKey(end);els.rosterPeriodRange.textContent=`${new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short'}).format(start)} t/m ${new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short',year:'numeric'}).format(end)}`;els.rosterWeekTabs.innerHTML=Array.from({length:4},(_,index)=>{const monday=new Date(start);monday.setDate(start.getDate()+index*7);const week=isoWeekValue(monday);return `<button type="button" data-roster-week="${week}" class="${index===weekIndex?'active':''}">Week ${week.slice(-2)}</button>`}).join('');els.rosterWeekTabs.querySelectorAll('[data-roster-week]').forEach(button=>button.addEventListener('click',()=>{stashRosterWeek();activeRosterWeek=button.dataset.rosterWeek;els.rosterWeekTabs.querySelectorAll('button').forEach(item=>item.classList.toggle('active',item===button));renderRosterDays()}));activeRosterWeek=els.rosterWeekTabs.querySelectorAll('button')[weekIndex].dataset.rosterWeek;renderRosterDays()}
function isProposal(e){return ['nog-doorgeven','doorgegeven'].includes(e?.rosterStatus)}
function proposalLabel(e){return e.rosterStatus==='doorgegeven'?'Doorgegeven':'Nog doorgeven'}
function rosterSaved(date,proposal=false){return entries.find(e=>e.category==='work'&&e.date===date&&rosterOwnerMatches(e)&&isProposal(e)===proposal)}
function rosterItem(date){return rosterDrafts.has(date)?rosterDrafts.get(date):rosterSaved(date)}
function proposalItem(date){return proposalDrafts.has(date)?proposalDrafts.get(date):rosterSaved(date,true)}
function isRosterDuty(e){return Boolean(e&&(e.time||e.start)&&(e.endTime||e.end)&&!['Vrij','School','Verlof'].includes(e.title))}
const ROSTER_PAID={day:360,longday:480,shortday:240,evening:420,shortevening:330};
function rosterMinutes(e){if(!e)return 0;const key=shiftKey(e);if(Object.hasOwn(ROSTER_PAID,key))return ROSTER_PAID[key];if(key==='free'||key==='school')return 0;if(e.rosterPaidMinutes!==null&&e.rosterPaidMinutes!==undefined&&e.rosterPaidMinutes!==''&&Number.isFinite(Number(e.rosterPaidMinutes)))return Math.max(0,Number(e.rosterPaidMinutes));if(!isRosterDuty(e))return 0;const a=minutes(e.time||e.start),b=minutes(e.endTime||e.end);return (b-a+1440)%1440;}
function rosterHours(n){const sign=n<0?'−':'';n=Math.abs(Math.round(n));const h=Math.floor(n/60),m=n%60;return `${sign}${h} u${m?' '+m+' m':''}`}
function rosterDelta(n){return (n>0?'+':'')+rosterHours(n)}
function rosterPeriodDates(){const start=rosterPeriodStart(els.rosterYear.value,els.rosterPeriod.value);return Array.from({length:28},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return localDateKey(d)})}
function rosterTotals(dates){return dates.reduce((t,date)=>{const base=rosterItem(date),proposal=proposalItem(date),v=rosterMinutes(base);t.base+=v;if(proposal){t.delta+=rosterMinutes(proposal)-v;t.count++}return t},{base:0,delta:0,count:0})}
function updateRosterSummary(){const dates=rosterPeriodDates(),total=rosterTotals(dates);const week=dates.filter(d=>isoWeekValue(new Date(d+'T12:00:00'))===activeRosterWeek),w=rosterTotals(week);document.getElementById('rosterHoursSummary').innerHTML=`<div class="roster-hours-main"><div><small>Periode · contract 112 u</small><strong>${rosterHours(total.base)}</strong></div><div><small>Verwacht na wijzigingen</small><strong>${rosterHours(total.base+total.delta)}</strong></div></div><div class="roster-hours-meta">Voorstellen: ${rosterDelta(total.delta)} · Saldo verwacht: ${rosterDelta(total.base+total.delta-6720)}</div><div class="roster-hours-week">Deze week: <b>${rosterHours(w.base)}</b>${w.count?' · verwacht '+rosterHours(w.base+w.delta):''}</div>`;els.rosterWeekTabs.querySelectorAll('button').forEach(button=>{const t=rosterTotals(dates.filter(d=>isoWeekValue(new Date(d+'T12:00:00'))===button.dataset.rosterWeek));button.innerHTML=`Week ${button.dataset.rosterWeek.slice(-2)}<small>${rosterHours(t.base)}${t.count?' → '+rosterHours(t.base+t.delta):''}</small>`});const list=document.getElementById('rosterProposalList');const pending=dates.filter(d=>proposalItem(d));list.hidden=!pending.length;list.innerHTML=pending.length?`<strong>Voorstellen aan planning (${pending.length})</strong>`+pending.map(date=>{const p=proposalItem(date);return `<button type="button" class="roster-proposal-link ${p.rosterStatus}" data-proposal-date="${date}"><span>${escapeHtml(date.slice(8)+'-'+date.slice(5,7))} · ${escapeHtml(p.title)} · ${rosterDelta(rosterMinutes(p)-rosterMinutes(rosterItem(date)))}</span><small>${proposalLabel(p)}${p.note?' · '+escapeHtml(p.note):''}</small></button>`}).join(''):'';list.querySelectorAll('button').forEach(button=>button.onclick=()=>{const week=isoWeekValue(new Date(button.dataset.proposalDate+'T12:00:00'));els.rosterWeekTabs.querySelector(`[data-roster-week="${week}"]`)?.click();els.rosterDays.querySelector(`[data-roster-date="${button.dataset.proposalDate}"]`)?.scrollIntoView({block:'nearest'});});}
function rosterShiftOptions(selected,key,proposal=false){const school=key<='2026-10-31'||selected==='school'?[['school','School 09.00–15.30']]:[];return [...(proposal?[]:[['','Geen invoer']]),['day','A1.6 · 07.00–13.30'],['longday','A1.8 · 07.00–15.30'],['shortday','A1.4 · 07.00–11.00'],['evening','L2.7 · 15.15–22.45'],['shortevening','J3.5.5 · 16.30–21.30'],...school,['free','Vrij'],['leave','Verlof'],['custom','Andere tijd']].map(([value,label])=>`<option value="${value}" ${selected===value?'selected':''}>${label}</option>`).join('')}
function rosterFields(item,key,name,proposal=false){const selected=shiftKey(item)||(proposal?'day':'');return `<select class="roster-shift" aria-label="${proposal?'Voorgestelde dienst':'Dienst'} op ${name}">${rosterShiftOptions(selected,key,proposal)}</select><div class="custom-times" ${selected==='custom'?'':'hidden'}><input type="time" class="roster-start" value="${escapeHtml(item?.time??item?.start??'')}" aria-label="Begintijd"><input type="time" class="roster-end" value="${escapeHtml(item?.endTime??item?.end??'')}" aria-label="Eindtijd"></div><label class="roster-paid" ${['custom','leave'].includes(selected)?'':'hidden'}>Betaalde uren <input class="roster-paid-input" type="number" min="0" max="24" step="0.01" placeholder="${selected==='leave'?'Verplicht':'Optioneel'}" value="${item?.rosterPaidMinutes!=null?escapeHtml(String(item.rosterPaidMinutes/60)):''}"></label>`}
function renderRosterDays(){
 if(!activeRosterWeek)return;const monday=mondayFromWeek(activeRosterWeek),names=['Maandag','Dinsdag','Woensdag','Donderdag','Vrijdag','Zaterdag','Zondag'];
 els.rosterDays.innerHTML=names.map((name,index)=>{const date=new Date(monday);date.setDate(monday.getDate()+index);const key=localDateKey(date),item=rosterItem(key),prop=proposalItem(key);return `<div class="roster-row ${key===todayKey()?'hc63-today':''}" data-roster-date="${key}" data-status="${item?.rosterStatus==='definitief'?'definitief':'gepland'}"><div><strong>${name}${key===todayKey()?' · Vandaag':''}</strong><small>${new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short'}).format(date)}</small></div><div class="roster-base-fields">${rosterFields(item,key,name)}<button type="button" class="roster-status">${item?.rosterStatus==='definitief'?'✓ Definitief':'Gepland'}</button></div><button type="button" class="roster-add-proposal" ${prop?'hidden':''}>+ Voorstel aan planning</button>${prop?`<div class="roster-proposal ${prop.rosterStatus}" data-status="${prop.rosterStatus}"><select class="roster-proposal-status" aria-label="Status voorstel"><option value="nog-doorgeven" ${prop.rosterStatus==='nog-doorgeven'?'selected':''}>Nog doorgeven</option><option value="doorgegeven" ${prop.rosterStatus==='doorgegeven'?'selected':''}>Doorgegeven</option></select>${rosterFields(prop,key,name,true)}<input type="text" class="roster-proposal-note" placeholder="Opmerking (optioneel)" maxlength="300" value="${escapeHtml(prop.note||'')}"><div class="roster-proposal-actions"><button type="button" class="secondary roster-discard-proposal">Verwijderen</button><button type="button" class="primary roster-approve-proposal">Definitief maken</button></div></div>`:''}</div>`}).join('');
 for(const row of els.rosterDays.querySelectorAll('.roster-row')){const base=row.querySelector('.roster-base-fields'),prop=row.querySelector('.roster-proposal'),status=base.querySelector('.roster-status');const refresh=(fields)=>{const choice=fields.querySelector('.roster-shift').value;fields.querySelector('.custom-times').hidden=choice!=='custom';fields.querySelector('.roster-paid').hidden=!['custom','leave'].includes(choice);fields.querySelector('.roster-paid-input').placeholder=choice==='leave'?'Verplicht':'Optioneel';if(fields===base){status.hidden=!choice||choice==='free'||choice==='school';status.textContent=row.dataset.status==='definitief'?'✓ Definitief':'Gepland'}};const changed=()=>{stashRosterWeek()};for(const fields of [base,prop].filter(Boolean)){const select=fields.querySelector('.roster-shift');select.onchange=()=>{fields.querySelector('.roster-paid-input').value='';if(fields===base)row.dataset.status='gepland';refresh(fields);changed()};for(const input of fields.querySelectorAll('input'))input.oninput=()=>{if(fields===base)row.dataset.status='gepland';refresh(fields);changed()};refresh(fields)}status.onclick=()=>{row.dataset.status=row.dataset.status==='definitief'?'gepland':'definitief';refresh(base);changed()};row.querySelector('.roster-add-proposal').onclick=()=>{stashRosterWeek();const date=row.dataset.rosterDate;const current=rosterItem(date);proposalDrafts.set(date,{...(current||SHIFTS.day),date,rosterStatus:'nog-doorgeven',note:''});renderRosterDays()};if(prop){prop.querySelector('.roster-proposal-status').onchange=e=>{prop.dataset.status=e.target.value;prop.className='roster-proposal '+e.target.value;changed()};prop.querySelector('.roster-discard-proposal').onclick=()=>{if(!confirm('Dit voorstel verwijderen? De bestaande dienst blijft staan.'))return;stashRosterWeek();proposalDrafts.set(row.dataset.rosterDate,null);renderRosterDays()};prop.querySelector('.roster-approve-proposal').onclick=()=>{stashRosterWeek();const date=row.dataset.rosterDate,p=proposalItem(date);if(!validRosterChoice(p))return;if(!confirm('Dit voorstel definitief maken en de bestaande dienst vervangen?'))return;rosterDrafts.set(date,{...p,rosterStatus:'definitief'});proposalDrafts.set(date,null);renderRosterDays()}}}
 updateRosterSummary();
}
function rosterChoiceFromRow(row,proposal=false){const box=row.querySelector(proposal?'.roster-proposal':'.roster-base-fields');if(!box)return null;const choice=box.querySelector('.roster-shift').value;if(!choice)return null;const old=proposal?proposalItem(row.dataset.rosterDate):rosterItem(row.dataset.rosterDate);const shift=choice==='custom'?{title:shiftKey(old)==='custom'?old.title:'Andere dienst',start:box.querySelector('.roster-start').value,end:box.querySelector('.roster-end').value}:SHIFTS[choice];const paid=box.querySelector('.roster-paid-input').value;return {date:row.dataset.rosterDate,...shift,time:shift.start,endTime:shift.end,shiftKey:choice,rosterStatus:proposal?box.dataset.status:row.dataset.status,rosterPaidMinutes:['custom','leave'].includes(choice)&&paid!==''?Math.round(Number(paid)*60):null,note:proposal?box.querySelector('.roster-proposal-note').value.trim():old?.note||''}}
function stashRosterWeek(){if(!activeRosterWeek||!els.rosterDays.children.length)return;for(const row of els.rosterDays.querySelectorAll('.roster-row')){rosterDrafts.set(row.dataset.rosterDate,rosterChoiceFromRow(row));proposalDrafts.set(row.dataset.rosterDate,rosterChoiceFromRow(row,true))}updateRosterSummary()}
function validRosterChoice(shift){if(!shift)return true;if(shift.shiftKey==='custom'&&(!shift.start||!shift.end||shift.start===shift.end)){alert('Vul geldige begin- en eindtijden in.');return false}if(shift.shiftKey==='leave'&&shift.rosterPaidMinutes==null){alert('Vul de betaalde verlofuren in.');return false}if(shift.rosterPaidMinutes!=null&&(!Number.isFinite(shift.rosterPaidMinutes)||shift.rosterPaidMinutes<0||shift.rosterPaidMinutes>1440)){alert('Vul betaalde uren tussen 0 en 24 in.');return false}return true}
function setPeriodStatus(status){stashRosterWeek();if(!confirm('Alle bestaande diensten in deze periode '+status+' maken? Voorstellen blijven ongewijzigd.'))return;for(const date of rosterPeriodDates()){const item=rosterItem(date);if(isRosterDuty(item)||item?.title==='Verlof')rosterDrafts.set(date,{...item,start:item.start??item.time,end:item.end??item.endTime,rosterStatus:status})}renderRosterDays()}
function upsertRosterChoice(date,shift,proposal=false){const old=rosterSaved(date,proposal);if(!shift){if(old)entries=entries.filter(e=>e.id!==old.id);return}const currentUid=window.huizeChaosPlannerUserUid||'',currentName=window.huizeChaosPlannerUserName||'Gezinslid';const value={id:uid(),cloudId:'',cloudScope:'',type:'appointment',date,deadline:'',urgent:false,category:'work',visibility:'shared',personUid:currentUid,personName:currentName,note:'',done:false,repeat:'none',completedPeriods:[],createdAt:Date.now(),...old,title:shift.title,time:shift.start??shift.time??'',endTime:shift.end??shift.endTime??'',note:shift.note??old?.note??'',rosterPaidMinutes:shift.rosterPaidMinutes??null,rosterStatus:shift.rosterStatus};if(old)entries=entries.map(e=>e.id===old.id?value:e);else entries.push(value)}
function saveRoster(event){event.preventDefault();stashRosterWeek();for(const shift of [...rosterDrafts.values(),...proposalDrafts.values()])if(!validRosterChoice(shift))return;for(const [map,proposal] of [[rosterDrafts,false],[proposalDrafts,true]])for(const [date,shift] of map)upsertRosterChoice(date,shift,proposal);persist();closeRosterModal();render()}
function icsEscape(value=''){return String(value).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;')}
function icsDate(date,time){return `${date.replaceAll('-','')}T${time.replace(':','')}00`}
function rosterUtc(date,time,dayOffset=0){const [y,m,d]=date.split('-').map(Number),[h,min]=time.split(':').map(Number);const target=Date.UTC(y,m-1,d+dayOffset,h,min);let guess=target;const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Amsterdam',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});for(let i=0;i<3;i++){const parts=Object.fromEntries(fmt.formatToParts(new Date(guess)).map(p=>[p.type,p.value]));guess+=target-Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute)}return new Date(guess).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}
function calendarText(items){const events=items.filter(item=>item.type==='appointment'&&item.time).map(item=>['BEGIN:VEVENT',`UID:${item.id}@huize-chaos`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTSTART:${rosterUtc(item.date,item.time)}`,item.endTime?`DTEND:${rosterUtc(item.date,item.endTime,item.endTime<item.time?1:0)}`:'DURATION:PT1H',`SUMMARY:${icsEscape(item.title)}`,item.note?`DESCRIPTION:${icsEscape(item.note)}`:'', 'BEGIN:VALARM','TRIGGER:-PT1H','ACTION:DISPLAY',`DESCRIPTION:${icsEscape(item.title)} begint over 1 uur`,'END:VALARM','END:VEVENT'].filter(Boolean).join('\r\n')).join('\r\n');return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Huize Chaos//Gezinsplanner//NL','CALSCALE:GREGORIAN','METHOD:PUBLISH',events,'END:VCALENDAR',''].filter(Boolean).join('\r\n')+'\r\n'}
function downloadCalendar(items,name){const blob=new Blob([calendarText(items)],{type:'text/calendar;charset=utf-8'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
function exportRosterCalendar(){const from=document.getElementById('rosterExportFrom').value,to=document.getElementById('rosterExportTo').value,status=document.getElementById('rosterExportStatus').value;if(!from||!to||from>to){alert('Kies een geldige exportperiode.');return}if(!window.huizeChaosPlannerUserUid){alert('Meld je eerst aan om je eigen rooster te exporteren.');return}if(!confirm('Exporteer opgeslagen diensten. Niet-opgeslagen wijzigingen worden niet meegenomen. Maak de gekozen Outlook-agenda eerst leeg om dubbele of verouderde diensten te voorkomen. Doorgaan?'))return;const own=entries.filter(e=>e.category==='work'&&!isProposal(e)&&rosterOwnerMatches(e)&&isRosterDuty(e)&&e.date>=from&&e.date<=to);const groups=status==='beide'?['gepland','definitief']:[status];for(const group of groups){const items=own.filter(e=>(e.rosterStatus==='definitief'?'definitief':'gepland')===group);downloadCalendar(items.map(e=>({...e,note:'',title:e.title+' – '+group})),`werkrooster-${group}-${from}-${to}.ics`)} }
function getBigState(){
  let state;try{state=JSON.parse(localStorage.getItem(BIG_STATE_KEY))}catch{state=null}
  if(!state)state={index:0,snoozeUntil:''};
  localStorage.setItem(BIG_STATE_KEY,JSON.stringify(state));return state;
}
function saveBigState(state){localStorage.setItem(BIG_STATE_KEY,JSON.stringify(state));window.schedulePlannerBigStateSync?.(state)}
function currentBigChore(){const state=getBigState();if(state.index>=BIG_CHORES.length||state.snoozeUntil>todayKey())return null;return {id:'big-chore-current',type:'task',date:todayKey(),title:BIG_CHORES[state.index],time:'',note:'Periodieke grote klus',done:false,repeat:'none',createdAt:1786900000200,_big:true}}
function upcomingBigChore(){const state=getBigState();if(state.index>=BIG_CHORES.length||state.snoozeUntil<=todayKey())return null;return {id:'big-chore-current',type:'task',date:state.snoozeUntil,title:BIG_CHORES[state.index],time:'',note:'Periodieke grote klus · doorgeschoven',done:false,repeat:'none',createdAt:1786900000200,_bigUpcoming:true}}
function getRoutineState(){
  let state;try{state=JSON.parse(localStorage.getItem(ROUTINE_KEY))}catch{state=null}
  if(!state||state.date!==todayKey())state={date:todayKey(),done:{}};
  localStorage.setItem(ROUTINE_KEY,JSON.stringify(state));return state;
}
function renderRoutines(){const state=getRoutineState();els.routines.innerHTML=ROUTINES.map((title,index)=>`<article class="planner-item${state.done[index]?' done':''}"><input class="check" type="checkbox" data-routine="${index}" aria-label="Routine afronden" ${state.done[index]?'checked':''}><div class="item-copy"><strong>${escapeHtml(title)}</strong></div></article>`).join('');document.querySelectorAll('[data-routine]').forEach(input=>input.addEventListener('change',()=>{const current=getRoutineState();const index=Number(input.dataset.routine);current.done[index]=input.checked;localStorage.setItem(ROUTINE_KEY,JSON.stringify(current));renderRoutines();window.saveHuizeChaosRoutineState?.(index,input.checked,current.date)}))}

window.getHuizeChaosRoutineState=()=>getRoutineState();
window.applyHuizeChaosRoutineState=state=>{
  if(!state||state.date!==todayKey())return;
  const done=state.done&&typeof state.done==='object'?state.done:{};
  localStorage.setItem(ROUTINE_KEY,JSON.stringify({date:state.date,done}));
  renderRoutines();if(!els.householdPage.hidden)renderHousehold();
};
function escapeHtml(value=''){return String(value).replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]))}
function periodKey(repeat,date=new Date()){
  if(repeat==='biweekly'){const week=periodKey('weekly',date);const number=Number(week.slice(-2));return `${week.slice(0,4)}-B${Math.ceil(number/2)}`}
  if(repeat==='monthly')return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
  if(repeat==='bimonthly')return `${date.getFullYear()}-B${Math.floor(date.getMonth()/2)+1}`;
  if(repeat==='quarterly'||repeat==='seasonal')return `${date.getFullYear()}-K${Math.floor(date.getMonth()/3)+1}`;
  if(repeat==='semiannual')return `${date.getFullYear()}-H${Math.floor(date.getMonth()/6)+1}`;
  if(repeat==='yearly')return String(date.getFullYear());
  const d=new Date(date);d.setHours(0,0,0,0);d.setDate(d.getDate()+3-(d.getDay()+6)%7);const week1=new Date(d.getFullYear(),0,4);return `${d.getFullYear()}-W${String(1+Math.round(((d-week1)/86400000-3+(week1.getDay()+6)%7)/7)).padStart(2,'0')}`;
}
function isTaskDone(item){return item.repeat&&item.repeat!=='none'?(item.completedPeriods||[]).includes(periodKey(item.repeat)):Boolean(item.done)}
function currentWeekStartKey(){const date=new Date();const day=date.getDay()||7;date.setDate(date.getDate()-day+1);return localDateKey(date)}
function householdRepeatWeeks(repeat){return ({biweekly:2,monthly:4,bimonthly:8,quarterly:13,semiannual:26,yearly:52})[repeat]||1}
function addWeeksKey(value,weeks){const date=new Date(`${value}T12:00:00`);date.setDate(date.getDate()+weeks*7);return localDateKey(date)}
function nextHouseholdDueDate(repeat){return addWeeksKey(currentWeekStartKey(),householdRepeatWeeks(repeat))}
function householdTaskWeight(item){const title=String(item.title||'').toLowerCase();if(/volledig|grondig|ramen|oven|koelkast|vriezer|achter en onder|hele huis/.test(title))return 3;if(/wassen|reinigen|afnemen|ontkalken|inventariseren/.test(title))return 2;return 1}
function initializeHouseholdWeekSchedule(){let changed=false;const start=currentWeekStartKey(),globalLoads=Array(13).fill(0);WEEK_SCHEDULE_HOUSEHOLD_REPEATS.forEach(repeat=>{const cycle=householdRepeatWeeks(repeat),group=entries.filter(item=>item.type==='task'&&item.category==='household'&&item.repeat===repeat&&!item.nextDueDate);const open=group.filter(item=>!isTaskDone(item));group.filter(isTaskDone).forEach(item=>{item.nextDueDate=addWeeksKey(start,cycle);item.lastCompletedDate=item.lastCompletedDate||todayKey();changed=true});const capacities=Array.from({length:cycle},(_,slot)=>Math.ceil((slot+1)*open.length/cycle)-Math.ceil(slot*open.length/cycle));const loads=Array(cycle).fill(0);open.sort((a,b)=>householdTaskWeight(b)-householdTaskWeight(a)||a.createdAt-b.createdAt).forEach(item=>{let best=-1;for(let slot=0;slot<cycle;slot+=1){if(capacities[slot]<=0)continue;if(best<0||loads[slot]+globalLoads[slot]<loads[best]+globalLoads[best])best=slot}if(best<0)best=0;item.nextDueDate=addWeeksKey(start,best);capacities[best]-=1;loads[best]+=householdTaskWeight(item);globalLoads[best]+=householdTaskWeight(item);changed=true})});if(changed)persist()}
function balanceHouseholdWeekSchedule(){const week=currentWeekStartKey();if(localStorage.getItem(HOUSEHOLD_SCHEDULE_WEEK_KEY)===week)return;const weekEnd=currentWeekEndKey(),nextWeek=addWeeksKey(week,1);const due=entries.filter(item=>item.type==='task'&&item.category==='household'&&WEEK_SCHEDULE_HOUSEHOLD_REPEATS.has(item.repeat)&&item.nextDueDate&&item.nextDueDate<=weekEnd).sort((a,b)=>a.nextDueDate.localeCompare(b.nextDueDate)||a.createdAt-b.createdAt);due.slice(HOUSEHOLD_WEEK_LIMIT).forEach(item=>{item.nextDueDate=nextWeek});localStorage.setItem(HOUSEHOLD_SCHEDULE_WEEK_KEY,week);if(due.length>HOUSEHOLD_WEEK_LIMIT)persist()}
function householdTaskAddedThisWeek(item){return Boolean(item.manualWeekKey)}
function householdTaskDueFromCompletion(item){return Boolean(item.nextDueDate&&item.nextDueDate<=currentWeekEndKey())}
function scheduledHouseholdItems(){return householdItems().filter(item=>WEEK_SCHEDULE_HOUSEHOLD_REPEATS.has(item.repeat)&&householdTaskDueFromCompletion(item)).sort((a,b)=>Number(Boolean(b.manualWeekKey))-Number(Boolean(a.manualWeekKey))||a.nextDueDate.localeCompare(b.nextDueDate)||a.createdAt-b.createdAt).slice(0,HOUSEHOLD_WEEK_LIMIT)}
function householdTaskActive(item){return householdTaskAddedThisWeek(item)||(WEEK_SCHEDULE_HOUSEHOLD_REPEATS.has(item.repeat)&&householdTaskDueFromCompletion(item))}
function householdScheduleLabel(item){if(!item.nextDueDate)return '';const planned=periodKey('weekly',new Date(`${item.nextDueDate}T12:00:00`)),current=periodKey('weekly'),next=periodKey('weekly',new Date(`${addWeeksKey(currentWeekStartKey(),1)}T12:00:00`));if(planned===current)return 'Gepland: deze week';if(planned===next)return 'Gepland: volgende week';return `Gepland: week ${planned.slice(-2)}${planned.slice(0,4)!==current.slice(0,4)?` · ${planned.slice(0,4)}`:''}`}
function todayHouseholdItems(){return householdItems().filter(item=>TASK_LIST_HOUSEHOLD_REPEATS.has(item.repeat)&&(householdTaskDueFromCompletion(item)||(householdTaskAddedThisWeek(item)&&!isTaskDone(item))))}
function todayEntries(type){return entries.filter(item=>{if(item.type!==type||item.category==='household')return false;if(type==='appointment')return item.date===todayKey();if(item.date>todayKey())return false;if(item.repeat&&item.repeat!=='none')return true;return item.date===todayKey()||!isTaskDone(item)})}
function householdItems(){return entries.filter(item=>item.type==='task'&&item.category==='household')}
function householdTimeState(){
  let state={date:todayKey(),seconds:1800,running:false,finished:false};
  try{const saved=JSON.parse(localStorage.getItem(HOUSEHOLD_TIME_KEY)||'null');if(saved&&saved.date===todayKey())state={...state,...saved}}catch{}
  if(state.running&&state.startedAt){state.seconds=Math.max(0,state.seconds-Math.floor((Date.now()-state.startedAt)/1000));state.startedAt=Date.now();if(state.seconds===0){state.running=false;state.finished=true}}
  return state;
}
function saveHouseholdTime(state){localStorage.setItem(HOUSEHOLD_TIME_KEY,JSON.stringify(state))}
function householdTimeElements(){return {timer:document.getElementById('householdTimer'),text:document.getElementById('householdTimeText'),start:document.getElementById('startHouseholdTimer'),pause:document.getElementById('pauseHouseholdTimer'),reset:document.getElementById('resetHouseholdTimer'),extra:document.getElementById('householdExtraActions')}}
function renderHouseholdTime(){
  const el=householdTimeElements();if(!el.timer)return;const state=householdTimeState();saveHouseholdTime(state);
  const m=Math.floor(state.seconds/60),sec=state.seconds%60;el.timer.textContent=`${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  el.timer.classList.toggle('running',state.running);el.timer.setAttribute('aria-label',state.running?'Huishoudtimer pauzeren':'Huishoudtimer starten');
  const due=householdItems().filter(item=>!isTaskDone(item)).length;
  el.text.textContent=state.finished?'30 minuten gedaan. Voor vandaag is dit voldoende. Meer mag, maar hoeft niet.':'Iedere dag 30 minuten.';
  el.start.hidden=state.running||state.finished;el.start.textContent=state.seconds<1800?'Verder':'Start 30 minuten';el.pause.hidden=!state.running;el.reset.hidden=!(state.running||state.seconds<1800)&&!state.finished;el.extra.hidden=!state.finished;
  clearInterval(householdTimerInterval);if(state.running)householdTimerInterval=setInterval(tickHouseholdTime,1000);
}
function tickHouseholdTime(){const state=householdTimeState();saveHouseholdTime(state);const el=householdTimeElements();const m=Math.floor(state.seconds/60),sec=state.seconds%60;el.timer.textContent=`${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;if(!state.running)renderHouseholdTime()}
function startHouseholdTime(){const state=householdTimeState();state.running=true;state.finished=false;state.startedAt=Date.now();saveHouseholdTime(state);renderHouseholdTime()}
function pauseHouseholdTime(){const state=householdTimeState();state.running=false;delete state.startedAt;saveHouseholdTime(state);renderHouseholdTime()}
function finishHouseholdTime(){const state=householdTimeState();state.running=false;state.finished=true;state.seconds=0;delete state.startedAt;saveHouseholdTime(state);renderHouseholdTime()}
function addHouseholdTime(minutes){const state=householdTimeState();state.seconds=minutes*60;state.running=true;state.finished=false;state.startedAt=Date.now();saveHouseholdTime(state);renderHouseholdTime()}
document.getElementById('startHouseholdTimer')?.addEventListener('click',startHouseholdTime);
document.getElementById('pauseHouseholdTimer')?.addEventListener('click',pauseHouseholdTime);
document.getElementById('resetHouseholdTimer')?.addEventListener('click',finishHouseholdTime);
document.getElementById('householdTimer')?.addEventListener('click',()=>householdTimeState().running?pauseHouseholdTime():startHouseholdTime());
document.querySelectorAll('[data-household-extra]').forEach(button=>button.addEventListener('click',()=>addHouseholdTime(Number(button.dataset.householdExtra))));

function studyPeriod(){let state={endDate:'2026-11-15',ended:false};try{state={...state,...JSON.parse(localStorage.getItem(STUDY_PERIOD_KEY)||'{}')}}catch{}return state}
function saveStudyPeriod(state){localStorage.setItem(STUDY_PERIOD_KEY,JSON.stringify(state))}
function studyState(){let state={date:todayKey(),elapsed:0,running:false,phase:'minimum'};try{const x=JSON.parse(localStorage.getItem(STUDY_TIME_KEY)||'null');if(x&&x.date===todayKey())state={...state,...x}}catch{}if(state.running&&state.startedAt){state.elapsed+=Math.floor((Date.now()-state.startedAt)/1000);state.startedAt=Date.now()}return state}
function saveStudyState(state){localStorage.setItem(STUDY_TIME_KEY,JSON.stringify(state))}
function studyEls(){return {timer:document.getElementById('studyTimer'),text:document.getElementById('studyTimeText'),start:document.getElementById('startStudyTimer'),pause:document.getElementById('pauseStudyTimer'),finish:document.getElementById('finishStudyTimer'),extra:document.getElementById('studyExtraActions'),period:document.getElementById('studyPeriodText')}}
function renderStudy(){const e=studyEls();if(!e.timer)return;const p=studyPeriod(),st=studyState();saveStudyState(st);const min=Math.floor(st.elapsed/60),sec=st.elapsed%60;e.timer.textContent=st.elapsed<3600?`${String(Math.floor((3600-st.elapsed)/60)).padStart(2,'0')}:${String((3600-st.elapsed)%60).padStart(2,'0')}`:`${Math.floor(st.elapsed/3600)}u ${String(Math.floor((st.elapsed%3600)/60)).padStart(2,'0')}m`;e.timer.classList.toggle('running',st.running);e.timer.setAttribute('aria-label',st.running?'Studietimer pauzeren':'Studietimer starten');e.text.textContent=p.ended?'Studieperiode afgerond.':st.elapsed>=5400?'Streefdoel gehaald. Je kunt stoppen of lekker doorgaan zolang het goed gaat.':st.elapsed>=3600?'Minimum gehaald. Nog 30 minuten tot je streefdoel.':`Iedere dag minimaal 60 minuten. Streefdoel: 90 minuten.`;e.start.hidden=st.running||p.ended;e.start.textContent=st.elapsed?'Verder studeren':'Start 60 minuten';e.pause.hidden=!st.running;e.finish.hidden=p.ended||(!st.running&&!st.elapsed);e.extra.hidden=p.ended||st.elapsed<3600||st.elapsed>=5400;e.period.textContent=p.ended?'Studieperiode beëindigd.':`Studieperiode t/m ${new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long',year:'numeric'}).format(new Date(p.endDate+'T12:00:00'))}.`;clearInterval(studyTimerInterval);if(st.running)studyTimerInterval=setInterval(tickStudy,1000)}
function tickStudy(){const st=studyState();saveStudyState(st);renderStudy()}
function startStudy(){const st=studyState();st.running=true;st.startedAt=Date.now();saveStudyState(st);renderStudy()}
function pauseStudy(){const st=studyState();st.running=false;delete st.startedAt;saveStudyState(st);renderStudy()}
function finishStudy(){pauseStudy()}
function continueStudy(){startStudy()}
document.getElementById('startStudyTimer')?.addEventListener('click',startStudy);document.getElementById('pauseStudyTimer')?.addEventListener('click',pauseStudy);document.getElementById('finishStudyTimer')?.addEventListener('click',finishStudy);document.getElementById('continueStudy30')?.addEventListener('click',continueStudy);
document.getElementById('studyTimer')?.addEventListener('click',()=>{if(studyPeriod().ended)return;studyState().running?pauseStudy():startStudy()});
document.getElementById('finishStudyPeriod')?.addEventListener('click',()=>{if(confirm('Zijn alle examens, T-opdrachten en IOP’s klaar? Dan wordt het dagelijkse studieblok beëindigd.')){const p=studyPeriod();p.ended=true;saveStudyPeriod(p);renderStudy()}});
document.getElementById('extendStudyPeriod')?.addEventListener('click',()=>{const p=studyPeriod(),v=prompt('Nieuwe einddatum (JJJJ-MM-DD):',p.endDate);if(v&&/^\d{4}-\d{2}-\d{2}$/.test(v)){p.endDate=v;p.ended=false;saveStudyPeriod(p);renderStudy()}});

function hcHouseRoom(item){
  if(item.type!=='task')return '';
  const t=String(item.title||'').toLowerCase(), n=String(item.note||'').toLowerCase();
  if(/^car-/.test(item.id)||item.id==='old-car-empty'||item.category==='car'||/autoverzorging|seizoenscontrole en extra verzorging/.test(n)||/^(auto|mazda|extra onderhoud auto|oude auto)\b/.test(t))return 'Auto';
  if(item.category!=='household'&&item.category!=='maintenance'&&n!=='onderhoudsmelding van apparaat'&&!/^(wasmachine|droger|frietpan|frituurpan|mandje.*frietpan|vaatwasser|koffiezetapparaat)\b/.test(t))return '';
  if(/wasmachine|droger/.test(t))return 'Was';
  if(/frietpan|frituurpan|vaatwasser|koffiezetapparaat/.test(t))return 'Keuken';
  const groups={'benedenverdieping':'Benedenverdieping','bovenverdieping':'Bovenverdieping','badkamer en toilet':'Badkamer en toilet','keukenvoorraad':'Keuken','zitmeubels':'Woonkamer','vloeren':'Vloeren','hele huis':'Hele huis','raambekleding':'Ramen en raambekleding','ramen':'Ramen en raambekleding','opruimen':'Overig','eenmalig':'Overig'};
  if(groups[n])return groups[n];
  for(const room of ['Keuken','Woonkamer','Badkamer','Toilet','Slaapkamers','Katten','Zolder','Buiten','Apparaten','Onderhoud','Veiligheid','Was','Overig'])if(n===room.toLowerCase())return room;
  return 'Overig';
}
var hcRoomSelection, hcRoomStarted, hcRoomExtra, hcRoomCompleted;
function hcDue(item){
 if(item.category==='household'){
   if(item.nextDueDate)return householdTaskDueFromCompletion(item);
   if(TASK_LIST_HOUSEHOLD_REPEATS.has(item.repeat))return householdTaskAddedThisWeek(item)&&!isTaskDone(item);
   return !isTaskDone(item);
 }
 return !isTaskDone(item)&&((item.date||'')<=todayKey()||Boolean(item.deadline&&item.deadline<=todayKey()));
}

var hc70View, hc70Selected, hc70Extra, hc70Session;
function hc70Load(){try{const x=JSON.parse(localStorage.getItem('hcPersonalHousehold70'));if(x&&Array.isArray(x.tasks))return x}catch{}return {tasks:[{"id": "p0", "room": "Woonkamer", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p1", "room": "Woonkamer", "title": "Dweilen", "repeat": "weekly", "last": ""}, {"id": "p2", "room": "Woonkamer", "title": "Kasten", "repeat": "weekly", "last": ""}, {"id": "p3", "room": "Woonkamer", "title": "Banken", "repeat": "weekly", "last": ""}, {"id": "p4", "room": "Woonkamer", "title": "Stoelen stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p5", "room": "Woonkamer", "title": "Bijzettafel", "repeat": "weekly", "last": ""}, {"id": "p6", "room": "Woonkamer", "title": "Vensterbank", "repeat": "weekly", "last": ""}, {"id": "p7", "room": "Woonkamer", "title": "Televisie en soundbar", "repeat": "weekly", "last": ""}, {"id": "p8", "room": "Woonkamer", "title": "Plinten", "repeat": "monthly", "last": ""}, {"id": "p9", "room": "Woonkamer", "title": "Onder en achter meubels", "repeat": "monthly", "last": ""}, {"id": "p10", "room": "Woonkamer", "title": "Bovenkant kasten", "repeat": "monthly", "last": ""}, {"id": "p11", "room": "Woonkamer", "title": "Deuren en kozijnen", "repeat": "monthly", "last": ""}, {"id": "p12", "room": "Woonkamer", "title": "Lichtschakelaars", "repeat": "monthly", "last": ""}, {"id": "p13", "room": "Woonkamer", "title": "Radiator", "repeat": "monthly", "last": ""}, {"id": "p14", "room": "Woonkamer", "title": "Convectorrooster", "repeat": "monthly", "last": ""}, {"id": "p15", "room": "Woonkamer", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p16", "room": "Woonkamer", "title": "Ramen en raamkozijnen", "repeat": "quarterly", "last": ""}, {"id": "p17", "room": "Woonkamer", "title": "Radiator binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p18", "room": "Woonkamer", "title": "Convectorput", "repeat": "quarterly", "last": ""}, {"id": "p19", "room": "Woonkamer", "title": "Boekenkast inclusief boeken", "repeat": "quarterly", "last": ""}, {"id": "p20", "room": "Woonkamer", "title": "Wandkast binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p21", "room": "Woonkamer", "title": "Achter televisie", "repeat": "quarterly", "last": ""}, {"id": "p22", "room": "Woonkamer", "title": "Verlichting", "repeat": "quarterly", "last": ""}, {"id": "p23", "room": "Woonkamer", "title": "Vitrage wassen", "repeat": "semiannual", "last": ""}, {"id": "p24", "room": "Woonkamer", "title": "Overgordijnen laten reinigen", "repeat": "none", "last": ""}, {"id": "p25", "room": "Keuken", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p26", "room": "Keuken", "title": "Dweilen", "repeat": "weekly", "last": ""}, {"id": "p27", "room": "Keuken", "title": "Kastfronten", "repeat": "weekly", "last": ""}, {"id": "p28", "room": "Keuken", "title": "Magnetron", "repeat": "weekly", "last": ""}, {"id": "p29", "room": "Keuken", "title": "Wandtegels", "repeat": "weekly", "last": ""}, {"id": "p30", "room": "Keuken", "title": "Achterwand fornuis", "repeat": "weekly", "last": ""}, {"id": "p31", "room": "Keuken", "title": "Afvalbakken", "repeat": "weekly", "last": ""}, {"id": "p32", "room": "Keuken", "title": "Apparaten op het aanrecht", "repeat": "weekly", "last": ""}, {"id": "p33", "room": "Keuken", "title": "Vaatwasserfilter", "repeat": "weekly", "last": ""}, {"id": "p34", "room": "Keuken", "title": "Afzuigkap buitenzijde", "repeat": "weekly", "last": ""}, {"id": "p35", "room": "Keuken", "title": "Koelkast", "repeat": "monthly", "last": ""}, {"id": "p36", "room": "Keuken", "title": "Oven", "repeat": "monthly", "last": ""}, {"id": "p37", "room": "Keuken", "title": "Afzuigkapfilters", "repeat": "monthly", "last": ""}, {"id": "p38", "room": "Keuken", "title": "Vaatwasser", "repeat": "monthly", "last": ""}, {"id": "p39", "room": "Keuken", "title": "Wandplank", "repeat": "monthly", "last": ""}, {"id": "p40", "room": "Keuken", "title": "Kruidenrek", "repeat": "monthly", "last": ""}, {"id": "p41", "room": "Keuken", "title": "Voorraadrek", "repeat": "monthly", "last": ""}, {"id": "p42", "room": "Keuken", "title": "Keukenplinten", "repeat": "monthly", "last": ""}, {"id": "p43", "room": "Keuken", "title": "Achterdeur", "repeat": "monthly", "last": ""}, {"id": "p44", "room": "Keuken", "title": "Kattenluik", "repeat": "monthly", "last": ""}, {"id": "p45", "room": "Keuken", "title": "Lichtschakelaars", "repeat": "monthly", "last": ""}, {"id": "p46", "room": "Keuken", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p47", "room": "Keuken", "title": "Ramen en raamkozijnen", "repeat": "quarterly", "last": ""}, {"id": "p48", "room": "Keuken", "title": "Keukenkasten binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p49", "room": "Keuken", "title": "Keukenlades", "repeat": "quarterly", "last": ""}, {"id": "p50", "room": "Keuken", "title": "Verlichting", "repeat": "quarterly", "last": ""}, {"id": "p51", "room": "Keuken", "title": "Magneetbord", "repeat": "quarterly", "last": ""}, {"id": "p52", "room": "Keuken", "title": "Bovenkant keukenkasten", "repeat": "semiannual", "last": ""}, {"id": "p53", "room": "Keuken", "title": "Onder keukenkasten", "repeat": "semiannual", "last": ""}, {"id": "p54", "room": "WC", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p55", "room": "WC", "title": "Dweilen", "repeat": "weekly", "last": ""}, {"id": "p56", "room": "WC", "title": "Toilet grondig schoonmaken", "repeat": "weekly", "last": ""}, {"id": "p57", "room": "WC", "title": "Spiegel", "repeat": "weekly", "last": ""}, {"id": "p58", "room": "WC", "title": "Toiletborstel en houder", "repeat": "weekly", "last": ""}, {"id": "p59", "room": "WC", "title": "Afvalbakje", "repeat": "weekly", "last": ""}, {"id": "p60", "room": "WC", "title": "Wandplanken", "repeat": "weekly", "last": ""}, {"id": "p61", "room": "WC", "title": "Wandtegels", "repeat": "monthly", "last": ""}, {"id": "p62", "room": "WC", "title": "Deur en kozijn", "repeat": "monthly", "last": ""}, {"id": "p63", "room": "WC", "title": "Lichtschakelaar", "repeat": "monthly", "last": ""}, {"id": "p64", "room": "WC", "title": "Toiletrolhouder", "repeat": "monthly", "last": ""}, {"id": "p65", "room": "WC", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p66", "room": "WC", "title": "Ventilatierooster", "repeat": "quarterly", "last": ""}, {"id": "p67", "room": "WC", "title": "Verlichting", "repeat": "quarterly", "last": ""}, {"id": "p68", "room": "WC", "title": "Tegelvoegen", "repeat": "quarterly", "last": ""}, {"id": "p69", "room": "Hal", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p70", "room": "Hal", "title": "Dweilen", "repeat": "weekly", "last": ""}, {"id": "p71", "room": "Hal", "title": "Kast", "repeat": "weekly", "last": ""}, {"id": "p72", "room": "Hal", "title": "Spiegel", "repeat": "weekly", "last": ""}, {"id": "p73", "room": "Hal", "title": "Kist", "repeat": "weekly", "last": ""}, {"id": "p74", "room": "Hal", "title": "Kapstok", "repeat": "monthly", "last": ""}, {"id": "p75", "room": "Hal", "title": "Radiator", "repeat": "monthly", "last": ""}, {"id": "p76", "room": "Hal", "title": "Voordeur", "repeat": "monthly", "last": ""}, {"id": "p77", "room": "Hal", "title": "Deuren en kozijnen", "repeat": "monthly", "last": ""}, {"id": "p78", "room": "Hal", "title": "Lichtschakelaars", "repeat": "monthly", "last": ""}, {"id": "p79", "room": "Hal", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p80", "room": "Hal", "title": "Ramen en raamkozijnen", "repeat": "quarterly", "last": ""}, {"id": "p81", "room": "Hal", "title": "Radiator binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p82", "room": "Hal", "title": "Verlichting", "repeat": "quarterly", "last": ""}, {"id": "p83", "room": "Hal", "title": "Kast binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p84", "room": "Hal", "title": "Meterkast stofzuigen", "repeat": "semiannual", "last": ""}, {"id": "p85", "room": "Trap naar eerste verdieping", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p86", "room": "Trap naar eerste verdieping", "title": "Treden afnemen", "repeat": "weekly", "last": ""}, {"id": "p87", "room": "Trap naar eerste verdieping", "title": "Trapleuning", "repeat": "weekly", "last": ""}, {"id": "p88", "room": "Trap naar eerste verdieping", "title": "Onderzijde treden", "repeat": "monthly", "last": ""}, {"id": "p89", "room": "Trap naar eerste verdieping", "title": "Trapbomen", "repeat": "monthly", "last": ""}, {"id": "p90", "room": "Ouderlijke slaapkamer", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p91", "room": "Ouderlijke slaapkamer", "title": "Bed verschonen", "repeat": "weekly", "last": ""}, {"id": "p92", "room": "Ouderlijke slaapkamer", "title": "Bedframe", "repeat": "weekly", "last": ""}, {"id": "p93", "room": "Ouderlijke slaapkamer", "title": "Nachtkastjes", "repeat": "weekly", "last": ""}, {"id": "p94", "room": "Ouderlijke slaapkamer", "title": "Kledingkast", "repeat": "weekly", "last": ""}, {"id": "p95", "room": "Ouderlijke slaapkamer", "title": "Vensterbank", "repeat": "weekly", "last": ""}, {"id": "p96", "room": "Ouderlijke slaapkamer", "title": "Televisie", "repeat": "weekly", "last": ""}, {"id": "p97", "room": "Ouderlijke slaapkamer", "title": "Onder het bed stofzuigen", "repeat": "monthly", "last": ""}, {"id": "p98", "room": "Ouderlijke slaapkamer", "title": "Plinten", "repeat": "monthly", "last": ""}, {"id": "p99", "room": "Ouderlijke slaapkamer", "title": "Schoenenrek", "repeat": "monthly", "last": ""}, {"id": "p100", "room": "Ouderlijke slaapkamer", "title": "Kapstok", "repeat": "monthly", "last": ""}, {"id": "p101", "room": "Ouderlijke slaapkamer", "title": "Hoeden afstoffen", "repeat": "monthly", "last": ""}, {"id": "p102", "room": "Ouderlijke slaapkamer", "title": "Radiator", "repeat": "monthly", "last": ""}, {"id": "p103", "room": "Ouderlijke slaapkamer", "title": "Deur en kozijn", "repeat": "monthly", "last": ""}, {"id": "p104", "room": "Ouderlijke slaapkamer", "title": "Lichtschakelaars", "repeat": "monthly", "last": ""}, {"id": "p105", "room": "Ouderlijke slaapkamer", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p106", "room": "Ouderlijke slaapkamer", "title": "Ramen en raamkozijnen", "repeat": "quarterly", "last": ""}, {"id": "p107", "room": "Ouderlijke slaapkamer", "title": "Radiator binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p108", "room": "Ouderlijke slaapkamer", "title": "Verlichting", "repeat": "quarterly", "last": ""}, {"id": "p109", "room": "Ouderlijke slaapkamer", "title": "Kledingkast binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p110", "room": "Ouderlijke slaapkamer", "title": "Schuifdeurrails", "repeat": "quarterly", "last": ""}, {"id": "p111", "room": "Ouderlijke slaapkamer", "title": "Matras stofzuigen", "repeat": "quarterly", "last": ""}, {"id": "p112", "room": "Ouderlijke slaapkamer", "title": "Molton wassen", "repeat": "semiannual", "last": ""}, {"id": "p113", "room": "Ouderlijke slaapkamer", "title": "Dekbed luchten", "repeat": "semiannual", "last": ""}, {"id": "p114", "room": "Ouderlijke slaapkamer", "title": "Matras draaien indien toegestaan", "repeat": "semiannual", "last": ""}, {"id": "p115", "room": "Ouderlijke slaapkamer", "title": "Vitrage wassen", "repeat": "semiannual", "last": ""}, {"id": "p116", "room": "Ouderlijke slaapkamer", "title": "Overgordijnen wassen", "repeat": "yearly", "last": ""}, {"id": "p117", "room": "Badkamer (voorlopig)", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p118", "room": "Badkamer (voorlopig)", "title": "Dweilen", "repeat": "weekly", "last": ""}, {"id": "p119", "room": "Badkamer (voorlopig)", "title": "Wastafel", "repeat": "weekly", "last": ""}, {"id": "p120", "room": "Badkamer (voorlopig)", "title": "Douche", "repeat": "weekly", "last": ""}, {"id": "p121", "room": "Badkamer (voorlopig)", "title": "Spiegel", "repeat": "weekly", "last": ""}, {"id": "p122", "room": "Overloop", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p123", "room": "Overloop", "title": "Decoratie", "repeat": "weekly", "last": ""}, {"id": "p124", "room": "Overloop", "title": "Plinten", "repeat": "monthly", "last": ""}, {"id": "p125", "room": "Overloop", "title": "Deuren en kozijnen", "repeat": "monthly", "last": ""}, {"id": "p126", "room": "Overloop", "title": "Lichtschakelaars", "repeat": "monthly", "last": ""}, {"id": "p127", "room": "Overloop", "title": "Traphek", "repeat": "monthly", "last": ""}, {"id": "p128", "room": "Overloop", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p129", "room": "Overloop", "title": "Verlichting", "repeat": "quarterly", "last": ""}, {"id": "p130", "room": "Overloop", "title": "Vlekken op muren verwijderen", "repeat": "quarterly", "last": ""}, {"id": "p131", "room": "Trap naar tweede verdieping", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p132", "room": "Trap naar tweede verdieping", "title": "Trapleuningen", "repeat": "weekly", "last": ""}, {"id": "p133", "room": "Trap naar tweede verdieping", "title": "Trapbomen", "repeat": "monthly", "last": ""}, {"id": "p134", "room": "Trap naar tweede verdieping", "title": "Onderzijde trap", "repeat": "monthly", "last": ""}, {"id": "p135", "room": "Trap naar tweede verdieping", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p136", "room": "Wasruimte", "title": "Stofzuigen", "repeat": "weekly", "last": ""}, {"id": "p137", "room": "Wasruimte", "title": "Dweilen", "repeat": "weekly", "last": ""}, {"id": "p138", "room": "Wasruimte", "title": "Werkblad", "repeat": "weekly", "last": ""}, {"id": "p139", "room": "Wasruimte", "title": "Spoelbak en kraan", "repeat": "weekly", "last": ""}, {"id": "p140", "room": "Wasruimte", "title": "Vensterbank", "repeat": "weekly", "last": ""}, {"id": "p141", "room": "Wasruimte", "title": "Wasmachine buitenzijde", "repeat": "weekly", "last": ""}, {"id": "p142", "room": "Wasruimte", "title": "Droger buitenzijde", "repeat": "weekly", "last": ""}, {"id": "p143", "room": "Wasruimte", "title": "Wasmiddellade", "repeat": "monthly", "last": ""}, {"id": "p144", "room": "Wasruimte", "title": "Deurrubber wasmachine", "repeat": "monthly", "last": ""}, {"id": "p145", "room": "Wasruimte", "title": "Kasten", "repeat": "monthly", "last": ""}, {"id": "p146", "room": "Wasruimte", "title": "Wandtegels", "repeat": "monthly", "last": ""}, {"id": "p147", "room": "Wasruimte", "title": "Wasmanden", "repeat": "monthly", "last": ""}, {"id": "p148", "room": "Wasruimte", "title": "Jaloezieën", "repeat": "monthly", "last": ""}, {"id": "p149", "room": "Wasruimte", "title": "Plinten", "repeat": "monthly", "last": ""}, {"id": "p150", "room": "Wasruimte", "title": "Spinnenwebben", "repeat": "monthly", "last": ""}, {"id": "p151", "room": "Wasruimte", "title": "Ramen en raamkozijnen", "repeat": "quarterly", "last": ""}, {"id": "p152", "room": "Wasruimte", "title": "Verlichting", "repeat": "quarterly", "last": ""}, {"id": "p153", "room": "Wasruimte", "title": "Kastlades binnenzijde", "repeat": "quarterly", "last": ""}, {"id": "p154", "room": "Wasruimte", "title": "Onder en achter apparatuur", "repeat": "quarterly", "last": ""}, {"id": "p155", "room": "Wasruimte", "title": "CV-ketel buitenzijde", "repeat": "quarterly", "last": ""}, {"id": "p156", "room": "Wasruimte", "title": "Boiler buitenzijde", "repeat": "quarterly", "last": ""}, {"id": "p157", "room": "Wasruimte", "title": "Leidingen afstoffen", "repeat": "quarterly", "last": ""}, {"id": "p158", "room": "Woonkamer", "title": "Opruimen", "repeat": "daily", "last": ""}, {"id": "p159", "room": "Woonkamer", "title": "Eettafel afnemen", "repeat": "daily", "last": ""}, {"id": "p160", "room": "Woonkamer", "title": "Salontafel afnemen", "repeat": "daily", "last": ""}, {"id": "p161", "room": "Woonkamer", "title": "Banken netjes maken", "repeat": "daily", "last": ""}, {"id": "p162", "room": "Woonkamer", "title": "Stofzuigen indien nodig", "repeat": "daily", "last": ""}, {"id": "p163", "room": "Keuken", "title": "Opruimen", "repeat": "daily", "last": ""}, {"id": "p164", "room": "Keuken", "title": "Aanrecht", "repeat": "daily", "last": ""}, {"id": "p165", "room": "Keuken", "title": "Spoelbak en kraan", "repeat": "daily", "last": ""}, {"id": "p166", "room": "Keuken", "title": "Gasfornuis", "repeat": "daily", "last": ""}, {"id": "p167", "room": "Keuken", "title": "Vaatwasser in- en uitruimen", "repeat": "daily", "last": ""}, {"id": "p168", "room": "WC", "title": "Toilet", "repeat": "daily", "last": ""}, {"id": "p169", "room": "WC", "title": "Fonteintje en kraan", "repeat": "daily", "last": ""}, {"id": "p170", "room": "Slaapkamer", "title": "Bed luchten", "repeat": "daily", "last": ""}, {"id": "p171", "room": "Slaapkamer", "title": "Kleding opruimen", "repeat": "daily", "last": ""}, {"id": "p172", "room": "Herinneringen", "title": "Was controleren", "repeat": "daily", "last": ""}, {"id": "p173", "room": "Herinneringen", "title": "Katten verzorgen", "repeat": "daily", "last": ""}],rooms:["Woonkamer", "Keuken", "WC", "Hal", "Trap naar eerste verdieping", "Ouderlijke slaapkamer", "Badkamer (voorlopig)", "Overloop", "Trap naar tweede verdieping", "Wasruimte"],disabled:[],projects:['Meterkast','Opbergruimte zolder','Voormalige slaapkamer oudste','Inloopkast oudste'],maintenance:[]}}
function hc70Save(x){localStorage.setItem('hcPersonalHousehold70',JSON.stringify(x))}
const hc71Groups={"p15": ["Plafond en verlichting", 0, 0], "p22": ["Plafond en verlichting", 0, 1], "p46": ["Plafond en verlichting", 0, 2], "p50": ["Plafond en verlichting", 0, 3], "p65": ["Plafond en verlichting", 0, 4], "p66": ["Plafond en verlichting", 0, 5], "p67": ["Plafond en verlichting", 0, 6], "p79": ["Plafond en verlichting", 0, 7], "p82": ["Plafond en verlichting", 0, 8], "p105": ["Plafond en verlichting", 0, 9], "p108": ["Plafond en verlichting", 0, 10], "p128": ["Plafond en verlichting", 0, 11], "p129": ["Plafond en verlichting", 0, 12], "p135": ["Plafond en verlichting", 0, 13], "p150": ["Plafond en verlichting", 0, 14], "p152": ["Plafond en verlichting", 0, 15], "p29": ["Wanden", 1, 0], "p30": ["Wanden", 1, 1], "p61": ["Wanden", 1, 2], "p68": ["Wanden", 1, 3], "p130": ["Wanden", 1, 4], "p146": ["Wanden", 1, 5], "p6": ["Raam", 2, 0], "p16": ["Raam", 2, 1], "p23": ["Raam", 2, 2], "p24": ["Raam", 2, 3], "p47": ["Raam", 2, 4], "p80": ["Raam", 2, 5], "p95": ["Raam", 2, 6], "p106": ["Raam", 2, 7], "p115": ["Raam", 2, 8], "p116": ["Raam", 2, 9], "p140": ["Raam", 2, 10], "p148": ["Raam", 2, 11], "p151": ["Raam", 2, 12], "p11": ["Deuren en schakelaars", 3, 0], "p12": ["Deuren en schakelaars", 3, 1], "p43": ["Deuren en schakelaars", 3, 2], "p44": ["Deuren en schakelaars", 3, 3], "p45": ["Deuren en schakelaars", 3, 4], "p62": ["Deuren en schakelaars", 3, 5], "p63": ["Deuren en schakelaars", 3, 6], "p76": ["Deuren en schakelaars", 3, 7], "p77": ["Deuren en schakelaars", 3, 8], "p78": ["Deuren en schakelaars", 3, 9], "p103": ["Deuren en schakelaars", 3, 10], "p104": ["Deuren en schakelaars", 3, 11], "p125": ["Deuren en schakelaars", 3, 12], "p126": ["Deuren en schakelaars", 3, 13], "p10": ["Kasten", 4, 0], "p2": ["Kasten", 4, 1], "p19": ["Kasten", 4, 2], "p20": ["Kasten", 4, 3], "p52": ["Kasten", 4, 4], "p27": ["Kasten", 4, 5], "p48": ["Kasten", 4, 6], "p49": ["Kasten", 4, 7], "p42": ["Kasten", 4, 8], "p53": ["Kasten", 4, 9], "p71": ["Kasten", 4, 10], "p83": ["Kasten", 4, 11], "p94": ["Kasten", 4, 12], "p109": ["Kasten", 4, 13], "p110": ["Kasten", 4, 14], "p145": ["Kasten", 4, 15], "p153": ["Kasten", 4, 16], "p39": ["Wandplanken en decoratie", 5, 0], "p40": ["Wandplanken en decoratie", 5, 1], "p41": ["Wandplanken en decoratie", 5, 2], "p51": ["Wandplanken en decoratie", 5, 3], "p60": ["Wandplanken en decoratie", 5, 4], "p101": ["Wandplanken en decoratie", 5, 5], "p123": ["Wandplanken en decoratie", 5, 6], "p7": ["Televisie", 6, 0], "p21": ["Televisie", 6, 1], "p96": ["Televisie", 6, 2], "p13": ["Radiator", 7, 0], "p17": ["Radiator", 7, 1], "p75": ["Radiator", 7, 2], "p81": ["Radiator", 7, 3], "p102": ["Radiator", 7, 4], "p107": ["Radiator", 7, 5], "p14": ["Convector", 8, 0], "p18": ["Convector", 8, 1], "p34": ["Afzuigkap", 9, 0], "p37": ["Afzuigkap", 9, 1], "p36": ["Oven", 10, 0], "p28": ["Magnetron", 11, 0], "p35": ["Koelkast", 12, 0], "p33": ["Vaatwasser", 13, 0], "p38": ["Vaatwasser", 13, 1], "p32": ["Aanrecht en apparaten", 14, 0], "p138": ["Aanrecht en apparaten", 14, 1], "p139": ["Aanrecht en apparaten", 14, 2], "p92": ["Bed", 15, 0], "p91": ["Bed", 15, 1], "p111": ["Bed", 15, 2], "p114": ["Bed", 15, 3], "p112": ["Bed", 15, 4], "p113": ["Bed", 15, 5], "p93": ["Nachtkastjes", 16, 0], "p99": ["Schoenenrek en kapstok", 17, 0], "p100": ["Schoenenrek en kapstok", 17, 1], "p74": ["Schoenenrek en kapstok", 17, 2], "p3": ["Meubels", 18, 0], "p4": ["Meubels", 18, 1], "p5": ["Meubels", 18, 2], "p73": ["Meubels", 18, 3], "p57": ["Spiegel", 19, 0], "p72": ["Spiegel", 19, 1], "p121": ["Spiegel", 19, 2], "p56": ["Toilet", 20, 0], "p58": ["Toilet", 20, 1], "p64": ["Toilet", 20, 2], "p119": ["Wastafel", 21, 0], "p120": ["Douche", 22, 0], "p31": ["Afvalbakken", 23, 0], "p59": ["Afvalbakken", 23, 1], "p87": ["Trap en leuning", 24, 0], "p132": ["Trap en leuning", 24, 1], "p127": ["Trap en leuning", 24, 2], "p88": ["Trap en leuning", 24, 3], "p89": ["Trap en leuning", 24, 4], "p133": ["Trap en leuning", 24, 5], "p134": ["Trap en leuning", 24, 6], "p86": ["Trap en leuning", 24, 7], "p84": ["Meterkast", 25, 0], "p141": ["Wasmachine", 26, 0], "p143": ["Wasmachine", 26, 1], "p144": ["Wasmachine", 26, 2], "p142": ["Droger", 27, 0], "p147": ["Wasmanden", 28, 0], "p155": ["Installaties", 29, 0], "p156": ["Installaties", 29, 1], "p157": ["Installaties", 29, 2], "p8": ["Vloer", 30, 0], "p9": ["Vloer", 30, 1], "p0": ["Vloer", 30, 2], "p1": ["Vloer", 30, 3], "p25": ["Vloer", 30, 4], "p26": ["Vloer", 30, 5], "p54": ["Vloer", 30, 6], "p55": ["Vloer", 30, 7], "p69": ["Vloer", 30, 8], "p70": ["Vloer", 30, 9], "p85": ["Vloer", 30, 10], "p97": ["Vloer", 30, 11], "p98": ["Vloer", 30, 12], "p90": ["Vloer", 30, 13], "p117": ["Vloer", 30, 14], "p118": ["Vloer", 30, 15], "p124": ["Vloer", 30, 16], "p122": ["Vloer", 30, 17], "p131": ["Vloer", 30, 18], "p149": ["Vloer", 30, 19], "p154": ["Vloer", 30, 20], "p136": ["Vloer", 30, 21], "p137": ["Vloer", 30, 22]};
function hc71Group(t){return t.group||hc71Groups[t.id]?.[0]||'Overige klussen'}
function hc71Order(t){const g=hc71Group(t);const v=Object.values(hc71Groups).find(a=>a[0]===g);return (v?.[1]??30.5)*1000+(hc71Groups[t.id]?.[2]??999)}
function hc71Init(x){let changed=false;for(const t of x.tasks){if(Object.hasOwn(t,'firstDue')){delete t.firstDue;changed=true}}if(Object.hasOwn(x,'spread71')){delete x.spread71;changed=true}if(changed)hc70Save(x)}
function hc78Next(t){if(!t.last||t.repeat==='none')return '';const d=new Date(t.last+'T12:00:00');if(!Number.isFinite(d.getTime()))return '';const days={daily:1,weekly:7,biweekly:14};if(days[t.repeat])d.setDate(d.getDate()+days[t.repeat]);else {const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+({monthly:1,bimonthly:2,quarterly:3,semiannual:6,yearly:12}[t.repeat]||1));d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))}return localDateKey(d)}
function hc70Due(t){if(t.repeat==='none')return false;const next=hc78Next(t);return !next||next<=todayKey()}
function hc78Date(key){return new Date(key+'T12:00:00').toLocaleDateString('nl-NL',{day:'numeric',month:'long',year:'numeric'})}
function hc78Details(t){const next=hc78Next(t);return `<span class="hc78-dates"><span>${t.last?'Laatst gedaan: '+hc78Date(t.last):'Nog niet uitgevoerd'}</span><span>${next?'Volgende keer: '+hc78Date(next):t.repeat==='none'?'Zo nodig':'Aan de beurt'}</span></span>`}
function hc73Done(t){return Boolean(t.last)&&(t.repeat==='none'||!hc70Due(t))}

var hc74Open;
const hc74Floors=['Begane grond','Eerste verdieping','Tweede verdieping','Nog indelen','Algemeen'];
function hc74Floor(x,r){return x.floor74?.[r]||(['Woonkamer','Keuken','WC','Hal','Trap naar eerste verdieping'].includes(r)?hc74Floors[0]:['Ouderlijke slaapkamer','Badkamer (voorlopig)','Overloop','Trap naar tweede verdieping'].includes(r)?hc74Floors[1]:r==='Wasruimte'?hc74Floors[2]:r==='Herinneringen'?hc74Floors[4]:hc74Floors[3]);}
function hc74Rooms(x){return [...new Set([...x.rooms,...x.tasks.map(t=>t.room)])];}
function hc74Tasks(x,r){return x.tasks.filter(t=>t.room===r).sort((a,b)=>(a.order74??hc71Order(a))-(b.order74??hc71Order(b)));}
function hc75Groups(x,r){const actual=[...new Set(hc74Tasks(x,r).map(hc71Group))];const saved=Object.hasOwn(x.groups75||{},r)?x.groups75[r]:[];return [...new Set([...saved,...actual])];}
function hc75SetGroups(x,r,groups){x.groups75||={};Object.defineProperty(x.groups75,r,{value:groups,writable:true,enumerable:true,configurable:true});}
function hc75Grouped(x,r,ts,render){return hc75Groups(x,r).map(g=>{const a=ts.filter(t=>hc71Group(t)===g);return a.length?render(g,a):''}).join('');}
var hc79ManageQuery='',hc79WorkQuery='',hc79Group='';
function hc79Search(value,kind){return `<div class="hc79-search"><input type="search" data-h79-search="${kind}" placeholder="Zoek een klus…" value="${escapeHtml(value)}" aria-label="Zoek een klus"><button type="button" class="hc74-icon" data-h79-clear="${kind}" aria-label="Zoekopdracht wissen">×</button></div>`}
function hc79Rooms(x){return hc74Floors.flatMap(f=>hc74Rooms(x).filter(r=>hc74Floor(x,r)===f))}
function hc74Manage(x,labels,e){
 const icon=(attr,val,label,sign)=>`<button type="button" class="hc74-icon" ${attr}="${e(val)}" aria-label="${label}" title="${label}">${sign}</button>`;
 const menu=content=>`<details class="hc79-menu"><summary aria-label="Meer opties">⋮</summary><div>${content}</div></details>`;
 const task=(t,search=false)=>`<div class="hc74-task"><div><strong>${e(t.title)}</strong><small>${search?e(t.room+' · '+hc71Group(t))+' · ':''}${e(labels[t.repeat]||'')}</small></div>${icon('data-h70-edit',t.id,'Taak wijzigen','✎')}${menu(icon('data-h74-up',t.id,'Taak omhoog','↑')+icon('data-h74-down',t.id,'Taak omlaag','↓')+icon('data-h70-delete',t.id,'Taak verwijderen','×'))}</div>`;
 const top=hc79Search(hc79ManageQuery,'manage')+`<div class="hc74-add"><button class="secondary" data-h70="addroom">+ Ruimte</button><button class="secondary" data-h70="addtask">+ Klus of reminder</button></div>`;
 if(hc79ManageQuery.trim()){const q=hc79ManageQuery.trim().toLowerCase();const ts=hc79Rooms(x).flatMap(r=>hc74Tasks(x,r)).filter(t=>[t.title,t.room,hc71Group(t)].some(v=>v.toLowerCase().includes(q)));return top+`<p>${ts.length} klussen gevonden</p>`+ts.map(t=>task(t,true)).join('')}
 return top+hc74Floors.map(f=>{const rs=hc74Rooms(x).filter(r=>hc74Floor(x,r)===f);return rs.length?`<h4 class="hc74-floor">${f}</h4>`+rs.map(r=>`<details class="hc74-room" data-h74-room="${e(r)}" ${hc74Open===r?'open':''}><summary>${e(r)}${x.disabled.includes(r)?' (uitgeschakeld)':''}</summary><div class="hc74-actions">${icon('data-h70-rename',r,'Ruimte wijzigen','✎')}${menu(icon('data-h74-roomup',r,'Ruimte omhoog','↑')+icon('data-h74-roomdown',r,'Ruimte omlaag','↓')+`<button class="secondary" data-h70-disable="${e(r)}">${x.disabled.includes(r)?'Inschakelen':'Uitschakelen'}</button>`)}</div>${hc75Grouped(x,r,hc74Tasks(x,r),(g,ts)=>{const key=JSON.stringify([r,g]);return `<details class="hc79-group" data-h79-group="${e(key)}" ${hc79Group===key?'open':''}><summary>${e(g)} <small>(${ts.length})</small></summary><div class="hc74-actions">${icon('data-h75-grouprename',key,'Groep wijzigen','✎')}${menu(icon('data-h75-groupup',key,'Groep omhoog','↑')+icon('data-h75-groupdown',key,'Groep omlaag','↓'))}</div>${ts.map(t=>task(t)).join('')}</details>`})}</details>`).join(''):''}).join('');}
function hc74Dialog(title,fields,save){const d=document.createElement('dialog');d.className='hc74-dialog';const e=escapeHtml;d.innerHTML=`<form><h3>${e(title)}</h3>${fields.map(f=>`<label>${e(f.label)}${f.options?`<select name="${f.name}">${f.options.map(([v,l])=>`<option value="${e(v)}" ${v===f.value?'selected':''}>${e(l)}</option>`).join('')}</select>`:`<input name="${f.name}" value="${e(f.value||'')}" required>`}</label>`).join('')}<p class="hc74-error" role="alert"></p><div class="hc74-add"><button type="button" class="secondary" data-cancel>Annuleren</button><button type="submit" class="secondary">${fields.length?'Opslaan':'Verwijderen'}</button></div></form>`;document.body.append(d);d.querySelector('[data-cancel]').onclick=()=>d.close();d.onclose=()=>d.remove();d.querySelector('form').onsubmit=ev=>{ev.preventDefault();const result=save(Object.fromEntries(new FormData(ev.target)));if(result){d.querySelector('.hc74-error').textContent=result;return}d.close()};d.showModal();return d;}
function hc74Room(x,labels,refresh,r){hc74Dialog(r?'Ruimte wijzigen':'Ruimte toevoegen',[{name:'name',label:'Naam ruimte',value:r},{name:'floor',label:'Verdieping',value:r?hc74Floor(x,r):hc74Floors[3],options:hc74Floors.map(f=>[f,f])}],v=>{const n=v.name.trim();if(!n||n!==r&&hc74Rooms(x).includes(n))return 'Kies een unieke naam.';x.floor74||={};if(r){x.rooms=x.rooms.map(a=>a===r?n:a);x.disabled=x.disabled.map(a=>a===r?n:a);x.tasks.forEach(t=>{if(t.room===r)t.room=n});delete x.floor74[r];if(x.groups75?.[r]){hc75SetGroups(x,n,x.groups75[r]);if(n!==r)delete x.groups75[r]}hc70Selected.delete(r)}if(!x.rooms.includes(n))x.rooms.push(n);x.floor74[n]=v.floor;hc74Open=n;refresh()});}
function hc74Task(x,labels,refresh,t){const room=t?.room||hc74Open||x.rooms[0];const group=t?hc71Group(t):'Overige klussen';const d=hc74Dialog(t?'Taak wijzigen':'Klus of reminder toevoegen',[{name:'title',label:'Taaknaam',value:t?.title},{name:'room',label:'Ruimte',value:room,options:hc74Rooms(x).map(r=>[r,r])},{name:'repeat',label:'Frequentie',value:t?.repeat||'weekly',options:Object.entries(labels)},{name:'group',label:'Objectgroep',value:group,options:[[group,group]]}],v=>{const g=v.group==='__new75__'?v.newgroup.trim():v.group;if(!v.title.trim()||!g)return 'Vul een taaknaam en objectgroep in.';if(!t){t={id:'p'+Date.now(),last:''};x.tasks.push(t)}if(t.repeat!==v.repeat)delete t.firstDue;Object.assign(t,{title:v.title.trim(),room:v.room,repeat:v.repeat,group:g});hc75SetGroups(x,v.room,[...new Set([...hc75Groups(x,v.room),g])]);hc74Open=v.room;refresh()});const rs=d.querySelector('[name=room]'),gs=d.querySelector('[name=group]');const extra=document.createElement('label');extra.textContent='Nieuwe objectgroep';const input=document.createElement('input');input.name='newgroup';extra.append(input);gs.parentElement.after(extra);const toggle=()=>{extra.hidden=gs.value!=='__new75__';extra.style.display=extra.hidden?'none':'';input.required=!extra.hidden};const fill=preferred=>{const groups=[...new Set([...hc75Groups(x,rs.value),'Overige klussen'])];gs.replaceChildren(...groups.map(g=>new Option(g,g)),new Option('+ Nieuwe objectgroep','__new75__'));gs.value=groups.includes(preferred)?preferred:'Overige klussen';toggle()};rs.onchange=()=>fill('Overige klussen');gs.onchange=toggle;fill(group);}
function hc74Bind(box,x,labels,refresh){const bind=(a,fn)=>box.querySelectorAll('['+a+']').forEach(b=>b.onclick=()=>fn(b.getAttribute(a)));box.querySelectorAll('[data-h74-room]').forEach(d=>d.querySelector('summary').onclick=ev=>{ev.preventDefault();const open=!d.open;box.querySelectorAll('[data-h74-room]').forEach(z=>z.open=false);d.open=open;hc74Open=open?d.dataset.h74Room:undefined});bind('data-h75-grouprename',v=>{const [r,g]=JSON.parse(v);hc74Dialog('Objectgroep wijzigen',[{name:'name',label:'Naam',value:g}],v=>{const n=v.name.trim();if(!n||n!==g&&hc75Groups(x,r).includes(n))return 'Kies een unieke naam.';const groups=hc75Groups(x,r).map(a=>a===g?n:a);x.tasks.filter(t=>t.room===r&&hc71Group(t)===g).forEach(t=>t.group=n);hc75SetGroups(x,r,groups);refresh()})});for(const [a,delta] of [['up',-1],['down',1]])bind('data-h75-group'+a,v=>{const [r,g]=JSON.parse(v),groups=hc75Groups(x,r),i=groups.indexOf(g),j=i+delta;if(j<0||j>=groups.length)return;[groups[i],groups[j]]=[groups[j],groups[i]];hc75SetGroups(x,r,groups);refresh()});bind('data-h70-rename',r=>hc74Room(x,labels,refresh,r));bind('data-h70-edit',id=>hc74Task(x,labels,refresh,x.tasks.find(t=>t.id===id)));bind('data-h70-delete',id=>hc74Dialog('Klus verwijderen: '+x.tasks.find(t=>t.id===id).title+'?',[],()=>{x.tasks=x.tasks.filter(t=>t.id!==id);refresh()}));for(const [a,delta] of [['up',-1],['down',1]]){bind('data-h74-'+a,id=>{const t=x.tasks.find(t=>t.id===id),ts=hc74Tasks(x,t.room).filter(a=>hc71Group(a)===hc71Group(t)),i=ts.indexOf(t),j=i+delta;if(j<0||j>=ts.length)return;[ts[i],ts[j]]=[ts[j],ts[i]];hc75SetGroups(x,t.room,hc75Groups(x,t.room));ts.forEach((t,k)=>t.order74=k);refresh()});bind('data-h74-room'+a,r=>{const rs=hc74Rooms(x),same=rs.filter(z=>hc74Floor(x,z)===hc74Floor(x,r)),j=same.indexOf(r)+delta;if(j<0||j>=same.length)return;const i=rs.indexOf(r),k=rs.indexOf(same[j]);[rs[i],rs[k]]=[rs[k],rs[i]];x.rooms=rs.filter(z=>x.rooms.includes(z));refresh()})}}

function renderHousehold(){
 const x=hc70Load(),box=els.householdDue;hc71Init(x);hc70Selected ||= new Set();hc70Session ||= new Map();hc70View ||= 'home';
 const e=escapeHtml, labels={daily:'Dagelijks',weekly:'Wekelijks',biweekly:'Iedere twee weken',monthly:'Maandelijks',bimonthly:'Iedere twee maanden',quarterly:'Per kwartaal',semiannual:'Halfjaarlijks',yearly:'Jaarlijks',none:'Zo nodig'};
 const btn=(id,title)=>`<button type="button" class="secondary" data-h70="${id}">${e(title)}</button>`;
 const row=t=>`<label class="hc71-task"><input class="check" type="checkbox" data-h70-task="${e(t.id)}" ${hc73Done(t)?'checked':''}><span class="hc78-copy">${e(t.title)}${(hc70View==='tasks'||hc70View==='rooms'&&hc79WorkQuery.trim())&&hc70Extra?hc78Details(t):''}</span><small>${labels[t.repeat]||''}</small></label>`;
 let html=hc70View==='home'?'':`<div class="hc72-nav">${btn('home','‹ Huishouden')}${hc70View==='tasks'?btn('rooms','Ruimtes kiezen'):''}</div>`;
 if(hc70View==='home')html+=['Dagelijkse basis','Schoonmaak per ruimte','Opruimen en ontspullen','Overig onderhoud','Beheer'].map((v,i)=>btn(['daily','rooms','projects','maintenance','manage'][i],v)).join('');
 if(hc70View==='daily'){for(const room of [...new Set(x.tasks.filter(t=>t.repeat==='daily').map(t=>t.room))])html+=`<h3>${e(room)}</h3>`+x.tasks.filter(t=>t.repeat==='daily'&&t.room===room).map(row).join('')}
 if(hc70View==='rooms'){html+=hc79Search(hc79WorkQuery,'work');if(hc79WorkQuery.trim()){const q=hc79WorkQuery.trim().toLowerCase();const all=hc79Rooms(x).filter(r=>!x.disabled.includes(r)).flatMap(r=>hc74Tasks(x,r)).filter(t=>t.title.toLowerCase().includes(q));const ts=all.filter(t=>hc70Extra||hc70Due(t)||hc70Session.has(t.id));html+=`<p>${ts.length} klussen · ${ts.filter(hc73Done).length} klaar</p>`;for(const r of hc79Rooms(x)){const a=ts.filter(t=>t.room===r);if(a.length)html+=`<h3>${e(r)}</h3>`+a.map(row).join('')}if(!ts.length)html+='<p>Geen passende klussen aan de beurt.</p>';if(hc70Session.size)html+=btn('undo','Laatste afvinkactie ongedaan maken');html+=btn('extra',hc70Extra?'Alleen aan de beurt':'Toon alle klussen')}else html+='<div class="hc-room-grid">'+x.rooms.filter(r=>!x.disabled.includes(r)).map(r=>`<label class="hc-room-choice"><input type="checkbox" data-h70-room="${e(r)}" ${hc70Selected.has(r)?'checked':''}>${e(r)}</label>`).join('')+'</div>'+btn('tasks','Toon klussen')}
 if(hc70View==='tasks'){for(const r of hc70Selected){const daily=x.tasks.filter(t=>t.room===r&&t.repeat==='daily').sort((a,b)=>(a.order74??hc71Order(a))-(b.order74??hc71Order(b)));const ts=x.tasks.filter(t=>t.room===r&&t.repeat!=='daily'&&(hc70Extra||hc70Due(t))).sort((a,b)=>(a.order74??hc71Order(a))-(b.order74??hc71Order(b)));html+=`<h3>${e(r)}</h3>`;if(daily.length)html+=`<section class="hc71-group"><h4>Dagelijkse klussen</h4>${daily.map(row).join('')}</section>`;if(!daily.length&&!ts.length)html+='<p>Geen klussen aan de beurt.</p>';html+=hc75Grouped(x,r,ts,(g,visible)=>`<section class="hc71-group"><h4>${e(g)}</h4>${visible.map(row).join('')}</section>`)}if(hc70Session.size)html+=btn('undo','Laatste afvinkactie ongedaan maken');html+=btn('extra',hc70Extra?'Alleen aan de beurt':'Toon alle klussen')}

 if(['projects','maintenance'].includes(hc70View)){html+=x[hc70View].map((v,i)=>`<div class="planner-item"><strong>${e(v)}</strong><button type="button" data-h70-remove="${i}">Afronden</button></div>`).join('')+btn('additem','Toevoegen')}
 if(hc70View==='manage')html+=hc74Manage(x,labels,e);

 box.classList.toggle('hc72-compact',hc70View==='tasks');box.innerHTML=html;const refresh=()=>{const y=window.scrollY;hc70Save(x);renderHousehold();window.scrollTo(0,y)};
 box.querySelectorAll('[data-h79-search]').forEach(i=>i.oninput=()=>{const v=i.value,pos=i.selectionStart,kind=i.dataset.h79Search;if(kind==='manage')hc79ManageQuery=v;else{hc79WorkQuery=v;hc70Extra=false}renderHousehold();const n=box.querySelector('[data-h79-search]');n.focus();try{n.setSelectionRange(pos,pos)}catch{}});
 box.querySelectorAll('[data-h79-clear]').forEach(b=>b.onclick=()=>{if(b.dataset.h79Clear==='manage')hc79ManageQuery='';else hc79WorkQuery='';renderHousehold()});
 box.querySelectorAll('[data-h79-group]').forEach(d=>d.querySelector('summary').onclick=ev=>{ev.preventDefault();const open=!d.open;box.querySelectorAll('[data-h79-group]').forEach(z=>z.open=false);d.open=open;hc79Group=open?d.dataset.h79Group:''});
 box.querySelectorAll('[data-h70]').forEach(b=>b.onclick=()=>{const v=b.dataset.h70;if(v==='undo'){const id=[...hc70Session.keys()].pop();const t=x.tasks.find(a=>a.id===id);if(t)t.last=hc70Session.get(id)||'';hc70Session.delete(id);refresh();return}if(v==='extra'){hc70Extra=!hc70Extra;renderHousehold();return}if(v==='additem'){const n=prompt('Omschrijving');if(n?.trim()){x[hc70View].push(n.trim());refresh()}return}if(v==='addroom'){hc74Room(x,labels,refresh);return}if(v==='addtask'){hc74Task(x,labels,refresh);return}if(v==='tasks'&&!hc70Selected.size)return;hc70View=v;hc70Session.clear();hc70Extra=false;renderHousehold()});
 box.querySelectorAll('[data-h70-room]').forEach(b=>b.onchange=()=>b.checked?hc70Selected.add(b.dataset.h70Room):hc70Selected.delete(b.dataset.h70Room));
 box.querySelectorAll('[data-h70-task]').forEach(b=>b.onchange=()=>{const t=x.tasks.find(t=>t.id===b.dataset.h70Task);if(!t)return;if(b.checked){hc70Session.set(t.id,t.last);t.last=todayKey()}else{t.last=hc70Session.get(t.id)||'';hc70Session.delete(t.id);delete t.firstDue}refresh()});
 box.querySelectorAll('[data-h70-remove]').forEach(b=>b.onclick=()=>{if(confirm('Afronden?')){x[hc70View].splice(+b.dataset.h70Remove,1);refresh()}});
 box.querySelectorAll('[data-h70-disable]').forEach(b=>b.onclick=()=>{const r=b.dataset.h70Disable;x.disabled=x.disabled.includes(r)?x.disabled.filter(a=>a!==r):[...x.disabled,r];hc70Selected.delete(r);refresh()});
 hc74Bind(box,x,labels,refresh);

}
function renderHouseholdLibrary(){
  renderHouseholdTime();
  const items=householdItems();
  els.householdLibrary.innerHTML=Object.entries(HOUSEHOLD_GROUPS).map(([key,label])=>{const repeat=key==='once'?'none':key;const group=items.filter(item=>(item.repeat||'none')===repeat);if(!group.length)return '';return `<details><summary>${escapeHtml(label)} <span>${group.length}</span></summary><div class="library-list">${group.map(item=>{const addable=TASK_LIST_HOUSEHOLD_REPEATS.has(item.repeat)||WEEK_SCHEDULE_HOUSEHOLD_REPEATS.has(item.repeat),active=householdTaskActive(item),schedule=householdScheduleLabel(item);return `<div class="library-task-row"><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.note||'')}</small>${schedule?`<small>${escapeHtml(schedule)}</small>`:''}</div>${addable?`<button type="button" class="library-add-button${active?' added':''}" data-house-add="${escapeHtml(item.id)}" aria-label="${active?'Al ingepland':'Eenmalig aan deze week toevoegen'}" ${active?'disabled':''}>${active?'✓':'+'}</button>`:''}</div>`}).join('')}</div></details>`}).join('');
  bindHouseholdActions();
}
function renderHouseholdTask(item,keepVisible=false){const due=WEEK_SCHEDULE_HOUSEHOLD_REPEATS.has(item.repeat)&&householdTaskDueFromCompletion(item),done=due?false:isTaskDone(item),postponable=due;return `<article class="planner-item compact-house-task${done?' done':''}${keepVisible?' household-main':''}"><input class="check" type="checkbox" data-house-check="${item.id}" aria-label="Huishoudtaak afronden" ${done?'checked':''}><div class="item-copy"><strong>${escapeHtml(item.title)}</strong>${keepVisible?'':`<small>${escapeHtml(repeatLabel(item.repeat))}</small>`}</div>${postponable?`<button type="button" class="house-postpone" data-house-postpone="${escapeHtml(item.id)}">Volgende week</button>`:''}</article>`}
function renderHouseholdBlock(block,children){const done=children.every(isTaskDone);const completed=children.filter(isTaskDone).length;return `<article class="planner-item household-block${done?' done':''}"><input class="check" type="checkbox" data-house-block="${block.id}" aria-label="Huishoudblok afronden" ${done?'checked':''}><div class="item-copy"><div class="block-title-row"><strong>${escapeHtml(block.title)}</strong><small class="block-progress">${completed}/${children.length}</small></div><details class="block-details" data-block-details="${block.id}" ${HOUSEHOLD_OPEN_BLOCKS.has(block.id)?'open':''}><summary>Onderdelen</summary><div class="subtask-list">${children.map(item=>`<label class="subtask${isTaskDone(item)?' done':''}"><input type="checkbox" data-house-subtask="${item.id}" ${isTaskDone(item)?'checked':''}><span>${escapeHtml(item.title)}</span></label>`).join('')}</div></details></div></article>`}
function completeHousehold(item){item.completedPeriods=item.completedPeriods||[];if(item.repeat==='none')item.done=true;else{const key=periodKey(item.repeat);if(!item.completedPeriods.includes(key))item.completedPeriods.push(key)}if(item.id==='house-floor-whole-house'){['house-floor-downstairs','house-floor-upstairs'].forEach(id=>{const floor=entries.find(entry=>entry.id===id);if(!floor)return;floor.completedPeriods=floor.completedPeriods||[];const key=periodKey(floor.repeat);if(!floor.completedPeriods.includes(key))floor.completedPeriods.push(key)})}persist();renderHousehold()}
function setHouseholdCompletion(item,checked){item.completedPeriods=item.completedPeriods||[];if(item.repeat==='none')item.done=checked;else{const key=periodKey(item.repeat);if(checked&&!item.completedPeriods.includes(key))item.completedPeriods.push(key);if(!checked)item.completedPeriods=item.completedPeriods.filter(value=>value!==key)}if(LONG_HOUSEHOLD_REPEATS.has(item.repeat)){if(checked){item.lastCompletedDate=todayKey();item.nextDueDate=nextHouseholdDueDate(item.repeat);item.manualWeekKey=''}else{item.lastCompletedDate='';item.nextDueDate='';item.manualWeekKey=periodKey('weekly')}}}
function bindHouseholdActions(){
  document.querySelectorAll('[data-block-details]').forEach(details=>details.addEventListener('toggle',()=>{if(details.open)HOUSEHOLD_OPEN_BLOCKS.add(details.dataset.blockDetails);else HOUSEHOLD_OPEN_BLOCKS.delete(details.dataset.blockDetails)}));
  document.querySelectorAll('[data-house-check]').forEach(input=>input.addEventListener('change',()=>{const item=entries.find(entry=>entry.id===input.dataset.houseCheck);if(!item)return;if(input.checked&&item.id==='house-floor-whole-house'){completeHousehold(item);return}setHouseholdCompletion(item,input.checked);persist();renderHousehold()}));
  document.querySelectorAll('[data-house-subtask]').forEach(input=>input.addEventListener('change',()=>{const item=entries.find(entry=>entry.id===input.dataset.houseSubtask);if(!item)return;setHouseholdCompletion(item,input.checked);persist();renderHousehold()}));
  document.querySelectorAll('[data-house-block]').forEach(input=>input.addEventListener('change',()=>{const block=HOUSEHOLD_BLOCKS.find(item=>item.id===input.dataset.houseBlock);if(!block)return;block.taskIds.map(id=>entries.find(entry=>entry.id===id)).filter(Boolean).forEach(item=>setHouseholdCompletion(item,input.checked));persist();renderHousehold()}));
  document.querySelectorAll('[data-house-postpone]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.housePostpone);if(!item)return;item.nextDueDate=addWeeksKey(currentWeekStartKey(),1);item.manualWeekKey='';persist();renderHousehold()}));
  document.querySelectorAll('[data-house-add]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.houseAdd);if(!item)return;if(TASK_LIST_HOUSEHOLD_REPEATS.has(item.repeat)){if(isTaskDone(item))setHouseholdCompletion(item,false);item.manualWeekKey=periodKey('weekly')}else if(WEEK_SCHEDULE_HOUSEHOLD_REPEATS.has(item.repeat)){if(scheduledHouseholdItems().length>=HOUSEHOLD_WEEK_LIMIT){alert('Er staan al 8 extra huishoudtaken voor deze week. Rond eerst een taak af of kies deze taak volgende week.');return}item.manualWeekKey=periodKey('weekly');item.nextDueDate=currentWeekStartKey()}else return;persist();render();renderHousehold()}));
}
function checklistItems(){return entries.filter(item=>item.type==='checklist')}
function checklistRepeatLabel(value){return ({daily:'Iedere dag',weekly:'Iedere week',biweekly:'Iedere 2 weken',fourweekly:'Iedere 4 weken',monthly:'Iedere maand',quarterly:'Ieder kwartaal',yearly:'Ieder jaar'})[value]||value}
function checklistMomentLabel(value){return ({morning:'ochtend',afternoon:'middag',evening:'avond'})[value]||'avond'}
function checklistMomentHour(value){return ({morning:6,afternoon:12,evening:18})[value]??18}
function checklistDate(value){return new Date(`${value}T12:00:00`)}
function daysInMonth(year,month){return new Date(year,month+1,0).getDate()}
function addChecklistMonths(date,months){const base=new Date(date);const day=base.getDate();const targetMonth=base.getMonth()+months;const year=base.getFullYear()+Math.floor(targetMonth/12);const month=((targetMonth%12)+12)%12;return new Date(year,month,Math.min(day,daysInMonth(year,month)),12)}
function addChecklistOccurrence(date,repeat){const next=new Date(date);if(repeat==='daily')next.setDate(next.getDate()+1);else if(repeat==='weekly')next.setDate(next.getDate()+7);else if(repeat==='biweekly')next.setDate(next.getDate()+14);else if(repeat==='fourweekly')next.setDate(next.getDate()+28);else if(repeat==='monthly')return addChecklistMonths(next,1);else if(repeat==='quarterly')return addChecklistMonths(next,3);else if(repeat==='yearly')return addChecklistMonths(next,12);else next.setDate(next.getDate()+7);return next}
function checklistOccurrencePair(item,targetKey=todayKey()){
  const target=checklistDate(targetKey);let current=checklistDate(item.date);if(Number.isNaN(current.getTime()))return {previous:null,next:null};
  if(current>target)return {previous:null,next:localDateKey(current)};
  let previous=current;let guard=0;
  while(guard++<5000){const upcoming=addChecklistOccurrence(previous,item.repeat);if(upcoming>target)return {previous:localDateKey(previous),next:localDateKey(upcoming)};previous=upcoming}
  return {previous:localDateKey(previous),next:null};
}
function checklistState(item,occurrence){item.checklistStates=item.checklistStates&&typeof item.checklistStates==='object'?item.checklistStates:{};const raw=item.checklistStates[occurrence]||{};return {checked:Array.isArray(raw.checked)?raw.checked:[],completed:Boolean(raw.completed)}}
function checklistSkipped(item,occurrence){return Array.isArray(item.skippedOccurrences)&&item.skippedOccurrences.includes(occurrence)}
function checklistOccurrenceDone(item,occurrence){return !occurrence||checklistSkipped(item,occurrence)||checklistState(item,occurrence).completed}
function daysBetween(a,b){return Math.round((checklistDate(b)-checklistDate(a))/86400000)}
function visibleChecklistOccurrence(item){
  const today=todayKey();const pair=checklistOccurrencePair(item,today);
  if(pair.previous&&!checklistOccurrenceDone(item,pair.previous))return pair.previous;
  const next=pair.next||(pair.previous&&item.repeat==='daily'?localDateKey(addChecklistOccurrence(checklistDate(pair.previous),item.repeat)):null);if(!next)return null;
  const showBefore=Math.max(0,Number(item.showBeforeDays||0));const until=daysBetween(today,next);if(until<0||until>showBefore)return null;
  if(until===showBefore&&showBefore>0&&new Date().getHours()<checklistMomentHour(item.showMoment))return null;
  if(until===0&&showBefore===0&&new Date().getHours()<checklistMomentHour(item.showMoment))return null;
  return checklistOccurrenceDone(item,next)?null:next;
}
function checklistDateLabel(value){const label=new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long'}).format(checklistDate(value));return label.charAt(0).toUpperCase()+label.slice(1)}
function checklistIntro(occurrence){const difference=daysBetween(todayKey(),occurrence);if(difference<0)return `Nog niet afgerond · gepland voor ${checklistDateLabel(occurrence)}`;if(difference===0)return 'Vandaag is deze checklist aan de beurt.';if(difference===1)return 'Morgen is deze checklist aan de beurt.';return `Over ${difference} dagen is deze checklist aan de beurt.`}
function renderRecurringChecklistCard(item,occurrence){const state=checklistState(item,occurrence);const tasks=Array.isArray(item.checklistTasks)?item.checklistTasks:[];const checked=new Set(state.checked.map(Number));return `<article class="hc-checklist-card" data-checklist-card="${escapeHtml(item.id)}"><header><span>HUIZE CHAOS</span><h3>${escapeHtml(item.title)}</h3></header><div class="hc-checklist-body"><strong class="hc-checklist-date">${escapeHtml(checklistDateLabel(occurrence))}</strong><p>${escapeHtml(checklistIntro(occurrence))}</p>${tasks.length?`<div class="hc-checklist-tasks">${tasks.map((task,index)=>`<label class="hc-checklist-task${checked.has(index)?' done':''}"><input type="checkbox" data-checklist-check="${escapeHtml(item.id)}" data-occurrence="${occurrence}" data-task-index="${index}" ${checked.has(index)?'checked':''}><span>${escapeHtml(task)}</span></label>`).join('')}</div>`:''}<div class="hc-checklist-actions">${tasks.length?'':`<button type="button" class="primary" data-checklist-complete="${escapeHtml(item.id)}" data-occurrence="${occurrence}">Afronden</button>`}<button type="button" class="secondary" data-checklist-edit="${escapeHtml(item.id)}">Wijzigen</button><button type="button" class="secondary" data-checklist-skip="${escapeHtml(item.id)}" data-occurrence="${occurrence}">Deze keer overslaan</button></div></div><footer><i></i><span>Een beetje orde in de chaos.</span></footer></article>`}
function renderRecurringChecklistLibrary(){
  if(!checklistEls.library)return;const items=checklistItems().sort((a,b)=>a.title.localeCompare(b.title,'nl'));
  checklistEls.library.innerHTML=items.length?items.map(item=>`<article class="checklist-library-item"><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(checklistRepeatLabel(item.repeat))} · vanaf ${escapeHtml(checklistDateLabel(item.date))} · ${Number(item.showBeforeDays||0)===0?'op de dag zelf':`${Number(item.showBeforeDays)} ${Number(item.showBeforeDays)===1?'dag':'dagen'} ervoor`} (${escapeHtml(checklistMomentLabel(item.showMoment))})</small><small>${Array.isArray(item.checklistTasks)?item.checklistTasks.length:0} taken</small></div><div class="item-actions"><button class="icon-button" type="button" data-checklist-edit="${escapeHtml(item.id)}" aria-label="Checklist wijzigen">✎</button><button class="icon-button delete" type="button" data-checklist-delete="${escapeHtml(item.id)}" aria-label="Checklist verwijderen">×</button></div></article>`).join(''):'<div class="empty">Nog geen terugkerende checklists</div>';
}
function renderRecurringChecklists(){
  if(!checklistEls.today)return;const due=checklistItems().map(item=>({item,occurrence:visibleChecklistOccurrence(item)})).filter(row=>row.occurrence).sort((a,b)=>a.occurrence.localeCompare(b.occurrence));
  checklistEls.section.hidden=!due.length;checklistEls.today.innerHTML=due.map(row=>renderRecurringChecklistCard(row.item,row.occurrence)).join('');renderRecurringChecklistLibrary();bindRecurringChecklistActions();
}
function bindRecurringChecklistActions(){
  document.querySelectorAll('[data-checklist-check]').forEach(input=>input.addEventListener('change',()=>{const item=entries.find(entry=>entry.id===input.dataset.checklistCheck&&entry.type==='checklist');if(!item)return;const occurrence=input.dataset.occurrence;const state=checklistState(item,occurrence);const index=Number(input.dataset.taskIndex);const checked=new Set(state.checked.map(Number));input.checked?checked.add(index):checked.delete(index);const total=Array.isArray(item.checklistTasks)?item.checklistTasks.length:0;item.checklistStates[occurrence]={checked:[...checked].sort((a,b)=>a-b),completed:total>0&&checked.size>=total};persist();renderRecurringChecklists()}));
  document.querySelectorAll('[data-checklist-edit]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.checklistEdit&&entry.type==='checklist');if(item)openChecklistModal(item)}));
  document.querySelectorAll('[data-checklist-delete]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.checklistDelete&&entry.type==='checklist');if(!item)return;if(confirm(`Checklist ‘${item.title}’ verwijderen?`)){entries=entries.filter(entry=>entry.id!==item.id);persist();render()}}));
  document.querySelectorAll('[data-checklist-skip]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.checklistSkip&&entry.type==='checklist');if(!item)return;const occurrence=button.dataset.occurrence;if(confirm(`‘${item.title}’ deze keer overslaan?`)){item.skippedOccurrences=[...new Set([...(item.skippedOccurrences||[]),occurrence])];persist();render()}}));
  document.querySelectorAll('[data-checklist-complete]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.checklistComplete&&entry.type==='checklist');if(!item)return;const occurrence=button.dataset.occurrence;item.checklistStates=item.checklistStates&&typeof item.checklistStates==='object'?item.checklistStates:{};item.checklistStates[occurrence]={checked:[],completed:true};persist();render()}));
}
function openChecklistModal(item=null){
  if(!checklistEls.modal)return;checklistEls.form.reset();checklistEls.id.value=item?.id||'';checklistEls.title.value=item?.title||'';checklistEls.startDate.value=item?.date||todayKey();checklistEls.repeat.value=item?.repeat||'fourweekly';checklistEls.showBefore.value=String(item?.showBeforeDays??1);checklistEls.showMoment.value=item?.showMoment||'evening';checklistEls.tasks.value=Array.isArray(item?.checklistTasks)?item.checklistTasks.join('\n'):'';checklistEls.modalTitle.textContent=item?'Terugkerende checklist wijzigen':'Terugkerende checklist toevoegen';openPlannerOverlay('checklist',checklistEls.modal)
}
function closeChecklistModal(direct=false){if(checklistEls.modal)closePlannerOverlay('checklist',checklistEls.modal,direct)}
function saveRecurringChecklist(event){event.preventDefault();const title=checklistEls.title.value.trim();const tasks=checklistEls.tasks.value.split(/\r?\n/).map(value=>value.trim()).filter(Boolean);if(!title)return;const existing=entries.find(entry=>entry.id===checklistEls.id.value&&entry.type==='checklist');const value={id:existing?.id||uid(),cloudId:existing?.cloudId||'',cloudScope:existing?.cloudScope||'',type:'checklist',date:checklistEls.startDate.value,deadline:'',urgent:false,category:'',visibility:'shared',title,time:'',endTime:'',personUid:'',personName:'',participants:[],note:'',done:false,repeat:checklistEls.repeat.value,completedPeriods:[],checklistTasks:tasks,showBeforeDays:Number(checklistEls.showBefore.value||0),showMoment:checklistEls.showMoment.value,checklistStates:existing?.checklistStates||{},skippedOccurrences:existing?.skippedOccurrences||[],createdAt:existing?.createdAt||Date.now()};if(existing)entries=entries.map(entry=>entry.id===existing.id?value:entry);else entries.push(value);persist();closeChecklistModal();render();showPlannerPage('routines')}

function deadlineInfo(item){
  if(!item.deadline)return '';
  const today=new Date(`${todayKey()}T12:00:00`);const deadline=new Date(`${item.deadline}T12:00:00`);const days=Math.round((deadline-today)/86400000);
  if(days<0)return `<span class="deadline-badge late">${Math.abs(days)} ${Math.abs(days)===1?'dag':'dagen'} te laat</span>`;
  if(days===0)return '<span class="deadline-badge today">Vandaag deadline</span>';
  if(days===1)return '<span class="deadline-badge soon">Morgen deadline</span>';
  return `<span class="deadline-badge">Nog ${days} dagen</span>`;
}

function dateSearchLabel(value){if(!value)return '';const date=new Date(`${value}T12:00:00`);return new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(date)}
function dateSearchItems(value){
  if(!value)return [];
  return entries.filter(item=>{
    if(item.type==='appointment')return item.date===value;
    if(item.type==='task'&&item.category!=='household')return item.date===value||(!isTaskDone(item)&&item.deadline&&value>=item.date&&value<=item.deadline);
    return false;
  }).sort((a,b)=>{
    const aOrder=a.type==='appointment'?0:1,bOrder=b.type==='appointment'?0:1;
    return aOrder-bOrder||(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title,'nl');
  });
}
function renderDateSearchItem(item,value){
  const work=item.category==='work';
  const typeLabel=item.type==='appointment'?(work?(item.title==='School'?'School':'Werk'):'Afspraak'):'Taak';
  let meta='';
  if(item.type==='appointment'&&item.time)meta=`${appointmentTime(item)} uur`;
  if(item.type==='task'&&item.deadline===value&&item.date!==value)meta='Deadline';
  else if(item.type==='task'&&item.time)meta=`${item.time} uur`;
  return `<article class="planner-item date-search-result"><span class="date-result-type">${escapeHtml(typeLabel)}</span><div class="item-copy"><strong>${escapeHtml(item.title)}</strong>${meta?`<small>${escapeHtml(meta)}</small>`:''}${item.note?`<small>${escapeHtml(item.note)}</small>`:''}${item.type==='appointment'&&!work?participantsLine(item):''}${privacyBadge(item)}</div>${actionButtons(item.id,false,item.type==='appointment'&&Boolean(item.time),item.type==='appointment')}</article>`;
}
function renderDateSearch(){
  if(!els.dateSearch||!els.dateSearchResults||!els.dateSearchStatus)return;
  const value=els.dateSearch.value;
  els.dateSearchClear.hidden=!value;
  if(!value){els.dateSearchStatus.textContent='';els.dateSearchResults.hidden=true;els.dateSearchResults.innerHTML='';return}
  const found=dateSearchItems(value).filter(e=>!isProposal(e));
  els.dateSearchStatus.textContent=found.length?`${dateSearchLabel(value)} · ${found.length} ${found.length===1?'item':'items'} gepland`:`${dateSearchLabel(value)} · niets gepland`;
  els.dateSearchResults.hidden=false;
  els.dateSearchResults.innerHTML=found.length?found.map(item=>renderDateSearchItem(item,value)).join(''):'<div class="empty">Nog niets gepland op deze datum</div>';
}

function hc130Removable(x){return x.type==='task'&&x.category!=='household'&&!hcHouseRoom(x)&&isTaskDone(x)&&(!x.repeat||x.repeat==='none')}
function hc128Cleanup(manual=false){
 const cutoff=new Date();cutoff.setDate(cutoff.getDate()-7);const key=localDateKey(cutoff);let changed=false;
 entries=entries.filter(x=>{if(!hc130Removable(x))return true;
 if(manual||!x.lastCompletedDate||x.lastCompletedDate<=key){changed=true;return false;}
 return true;});
 if(changed)persist();return changed;
}
function render(){hc128Cleanup();if(document.getElementById("rosterYearModal").classList.contains("open"))renderRosterYear();renderHouseholdTime();renderStudy();renderRecurringChecklists();renderDateSearch();
  const appointments=todayEntries('appointment').filter(e=>!isProposal(e)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
  const tasks=todayEntries('task').filter(item=>!hcHouseRoom(item)).sort((a,b)=>Number(isTaskDone(a))-Number(isTaskDone(b))||Number(Boolean(b.urgent))-Number(Boolean(a.urgent))||(a.deadline||'9999-12-31').localeCompare(b.deadline||'9999-12-31')||a.createdAt-b.createdAt);const big=currentBigChore();if(big)tasks.push(big);
  const futureEntries=entries.filter(item=>!isProposal(item)&&(item.type==='appointment'||(item.type==='task'&&!isTaskDone(item)))&&item.date>todayKey()&&!hcHouseRoom(item)).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99:99').localeCompare(b.time||'99:99'));
  const weekEndKey=currentWeekEndKey();
  const upcoming=futureEntries.filter(item=>item.category!=='work'||item.date<=weekEndKey);const bigUpcoming=upcomingBigChore();if(bigUpcoming)upcoming.push(bigUpcoming);upcoming.sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99:99').localeCompare(b.time||'99:99'));upcoming.splice(8);
  document.getElementById('hc62TodayAppointments').innerHTML=appointments.length?appointments.map(renderAppointment).join(''):'<div class="empty">Geen afspraken vandaag</div>';
  const query=els.appointmentSearch.value.trim().toLocaleLowerCase('nl-NL');
  if(query||hc57Future||document.getElementById('hc57Past').checked){
    const filter=document.getElementById('hc58Filter').value;
    const found=entries.filter(item=>!isProposal(item)&&item.type==='appointment'&&(document.getElementById('hc57Past').checked||query? (document.getElementById('hc57Past').checked||item.date>=todayKey()):item.date>todayKey())&&(filter==='all'||(filter==='work')===(item.category==='work'))&&[item.title,item.note,...participantNames(item)].join(' ').toLocaleLowerCase('nl-NL').includes(query)).sort(appointmentSearchSort);
    els.appointmentSearchStatus.textContent=query?`${found.length} afspraken gevonden`: '';
    let last='';els.appointments.innerHTML=found.map(item=>{const first=last!==item.date;last=item.date;const date=first?`<button class="hc59-day" type="button" data-hc57-day="${escapeHtml(item.date)}" aria-label="${escapeHtml(dateSearchLabel(item.date))}">${escapeHtml(new Intl.DateTimeFormat('nl-NL',{weekday:'short',day:'numeric',month:'short',year:'2-digit'}).format(new Date(item.date+'T12:00:00')))}</button>`:'';return `<div class="hc59-row"><div class="hc59-when">${date}<small>${escapeHtml(appointmentTime(item))}</small></div><button class="hc59-detail" type="button" data-edit="${escapeHtml(item.id)}"><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(participantNames(item).join(', '))}</small>${privacyBadge(item)}</span><span>›</span></button></div>`}).join('')||'<div class="empty">Geen afspraak gevonden</div>';
  }else{els.appointmentSearchStatus.textContent='';els.appointments.innerHTML=appointments.length?appointments.map(renderAppointment).join(''):'<div class="empty">Geen afspraken voor vandaag</div>'}
  const active=tasks.filter(x=>!isTaskDone(x)),completed=entries.filter(x=>x.type==='task'&&x.category!=='household'&&!hcHouseRoom(x)&&x.date<=todayKey()&&isTaskDone(x));els.tasks.innerHTML=(active.map(renderTask).join('')||'<div class="empty">Geen open taken</div>')+(completed.length?`<details><summary>Afgeronde taken (${completed.length})</summary>${completed.map(renderTask).join('')}${completed.some(hc130Removable)?'<button type="button" class="hc128-clean" id="hc129Clean">Afgeronde taken opschonen</button>':''}</details>`:'');
  els.upcoming.innerHTML=upcoming.length?upcoming.map((item,i)=>(i===0||upcoming[i-1].date!==item.date?`<div class="hc128-day">${escapeHtml(new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long'}).format(new Date(item.date+'T12:00:00')))}</div>`:'')+renderUpcoming(item)).join(''):'<div class="empty">Geen geplande items</div>';
  const todayTasks=tasks.filter(x=>!isTaskDone(x)||x.lastCompletedDate===todayKey()||x.repeat&&x.repeat!=='none');const done=todayTasks.filter(isTaskDone).length;els.progress.textContent=todayTasks.length?`${done} van ${todayTasks.length} afgerond`:'';
  const cleanButton=document.getElementById('hc129Clean');if(cleanButton)cleanButton.onclick=()=>{if(confirm('Alle afgeronde eenmalige taken verwijderen?')){hc128Cleanup(true);render();}};
  bindItemActions();
}
function appointmentSearchSort(a,b){const aFuture=a.date>=todayKey(),bFuture=b.date>=todayKey();if(aFuture!==bFuture)return aFuture?-1:1;return aFuture?a.date.localeCompare(b.date)||(a.time||'99:99').localeCompare(b.time||'99:99'):b.date.localeCompare(a.date)||(a.time||'99:99').localeCompare(b.time||'99:99')}
function privacyBadge(item){return item.visibility==='private'?'<span class="private-badge">Privé</span>':''}
function schoolBadge(item){return item.category==='school'?'<span class="school-badge">School</span>':''}
function firstName(value=''){return String(value).trim().split(/\s+/)[0]||''}
function addedByLine(item){const name=firstName(item.addedByName),current=firstName(window.huizeChaosPlannerUserName);return name&&name.toLocaleLowerCase('nl-NL')!==current.toLocaleLowerCase('nl-NL')?`<small class="added-by">Toegevoegd door ${escapeHtml(name)}</small>`:''}
function appointmentTime(item){return item.time?`${item.time}${item.endTime?'–'+item.endTime:''}`:'—'}
function participantNames(item){if(Array.isArray(item.participants)&&item.participants.length)return item.participants;if(item.personName)return [firstName(item.personName)];if(item.addedByName)return [firstName(item.addedByName)];return []}
function participantsLine(item){const names=participantNames(item);return names.length?`<small class="participants">Voor: ${escapeHtml(names.join(' + '))}</small>`:''}
function renderAppointment(item){const work=item.category==='work';return `<article class="planner-item"><span class="time-badge">${escapeHtml(appointmentTime(item))}</span><div class="item-copy"><strong>${escapeHtml(item.title)}</strong>${item.note?`<small>${escapeHtml(item.note)}</small>`:''}${!work?participantsLine(item):''}${addedByLine(item)}${work?`<span class="work-badge ${isRosterDuty(item)?'roster-'+(item.rosterStatus==='definitief'?'definitief':'gepland'):''}">${item.title==='School'?'School':isRosterDuty(item)?(item.rosterStatus==='definitief'?'Definitief':'Gepland'):'Werk'}</span>`:''}${schoolBadge(item)}${privacyBadge(item)}</div>${actionButtons(item.id,false,Boolean(item.time),true)}</article>`}
function repeatLabel(value){return ({weekly:'Deze week',biweekly:'Deze twee weken',monthly:'Deze maand',bimonthly:'Deze twee maanden',quarterly:'Dit kwartaal',seasonal:'Dit seizoen',semiannual:'Dit halfjaar',yearly:'Dit jaar',none:'Eenmalig'})[value]||''}
function renderTask(item){const done=isTaskDone(item);return `<article class="planner-item compact-task-card${done?' done':''}"><input class="check" type="checkbox" data-check="${item.id}" aria-label="Taak afronden" ${done?'checked':''}><div class="item-copy"><strong>${escapeHtml(item.title)}</strong>${item.note?`<small>${escapeHtml(item.note)}</small>`:''}${addedByLine(item)}<div class="task-statuses">${!done&&item.urgent?'<span class="urgent-badge">Urgent</span>':''}${schoolBadge(item)}${privacyBadge(item)}${done?'':deadlineInfo(item)}${item.repeat&&item.repeat!=='none'?`<span class="repeat-badge">${repeatLabel(item.repeat)}</span>`:''}</div></div>${item._big?bigActionButtons():taskActionMenu(item.id)}</article>`}
function renderUpcoming(item){const date=new Date(`${item.date}T12:00:00`);const label=new Intl.DateTimeFormat('nl-NL',{weekday:'short',day:'numeric',month:'short'}).format(date);const details=item.time?`${appointmentTime(item)} uur${item.note?' · '+item.note:''}`:item.note||'';const work=item.category==='work';return `<article class="planner-item"><span class="upcoming-date">${escapeHtml(label)}</span><div class="item-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(details)}</small>${item.type==='appointment'&&!work?participantsLine(item):''}${work?`<span class="work-badge ${isRosterDuty(item)?'roster-'+(item.rosterStatus==='definitief'?'definitief':'gepland'):''}">${item.title==='School'?'School':isRosterDuty(item)?(item.rosterStatus==='definitief'?'Definitief':'Gepland'):'Werk'}</span>`:''}${schoolBadge(item)}${privacyBadge(item)}${item.type==='task'?deadlineInfo(item):''}</div>${item._bigUpcoming?'':actionButtons(item.id,false,item.type==='appointment'&&Boolean(item.time),item.type==='appointment')}</article>`}
function actionButtons(id,snooze=false,calendar=false,share=false){return `<details class="item-menu hc128-actions"><summary aria-label="Acties">⋮</summary><div class="item-menu-popover">${snooze?`<button class="icon-button snooze-button" type="button" data-snooze="${id}" aria-label="Doorschuiven naar morgen" title="Doorschuiven naar morgen">Doorschuiven</button>`:''}${share?`<button class="icon-button" type="button" data-share-appointment="${id}" aria-label="Afspraak delen" title="Afspraak delen">Delen</button>`:''}${calendar?`<button class="icon-button calendar-button" type="button" data-calendar="${id}" aria-label="In telefoonagenda zetten" title="In telefoonagenda zetten">Naar telefoonagenda</button>`:''}<button class="icon-button" type="button" data-edit="${id}" aria-label="Wijzigen">Wijzigen</button><button class="icon-button delete" type="button" data-delete="${id}" aria-label="Verwijderen">Verwijderen</button></div></details>`}
function taskActionMenu(id){return `<details class="item-menu"><summary aria-label="Taakacties" title="Taakacties">⋮</summary><div class="item-menu-popover"><button type="button" data-snooze="${id}">Doorschuiven</button><button type="button" data-edit="${id}">Wijzigen</button><button type="button" data-delete="${id}" class="delete">Verwijderen</button></div></details>`}
function bigActionButtons(){return `<div class="item-actions"><button class="icon-button snooze-button" type="button" data-big-snooze="1" aria-label="Doorschuiven naar morgen" title="Doorschuiven naar morgen">↪</button></div>`}
function bindItemActions(){
  document.querySelectorAll('[data-check]').forEach(input=>input.addEventListener('change',()=>{if(input.dataset.check==='big-chore-current'){const state=getBigState();state.index+=1;state.snoozeUntil='';saveBigState(state);render();return}const item=entries.find(entry=>entry.id===input.dataset.check);if(!item)return;if(item.category==='household'&&TASK_LIST_HOUSEHOLD_REPEATS.has(item.repeat)){setHouseholdCompletion(item,input.checked);persist();render();renderHousehold();return}if(item.repeat&&item.repeat!=='none'){item.completedPeriods=item.completedPeriods||[];const key=periodKey(item.repeat);if(input.checked&&!item.completedPeriods.includes(key))item.completedPeriods.push(key);if(!input.checked)item.completedPeriods=item.completedPeriods.filter(value=>value!==key)}else {item.done=input.checked;item.lastCompletedDate=input.checked?todayKey():'';}persist();render()}));
  document.querySelectorAll('[data-edit]').forEach(button=>button.addEventListener('click',()=>editEntry(button.dataset.edit)));
  document.querySelectorAll('[data-share-appointment]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.shareAppointment);if(item)shareAppointment(item)}));
  document.querySelectorAll('[data-calendar]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.calendar);if(item)downloadCalendar([item],`${item.title.toLowerCase().replace(/[^a-z0-9]+/gi,'-')||'afspraak'}.ics`)}));
  document.querySelectorAll('[data-delete]').forEach(button=>button.addEventListener('click',()=>openDeleteModal(button.dataset.delete)));
  document.querySelectorAll('[data-snooze]').forEach(button=>button.addEventListener('click',()=>{const item=entries.find(entry=>entry.id===button.dataset.snooze);if(!item)return;const tomorrow=tomorrowKey();if(item.deadline&&tomorrow>item.deadline){alert('Deze taak kan niet voorbij de deadline worden doorgeschoven.');return}if(item.urgent&&!confirm('Deze taak is urgent. Toch doorschuiven naar morgen?'))return;item.date=tomorrow;persist();render()}));
  document.querySelectorAll('[data-big-snooze]').forEach(button=>button.addEventListener('click',()=>{const state=getBigState();state.snoozeUntil=tomorrowKey();saveBigState(state);render()}));
}
async function shareAppointment(item){const date=new Intl.DateTimeFormat('nl-NL',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(`${item.date}T12:00:00`));const names=participantNames(item);const lines=[date,item.time?`${appointmentTime(item)} uur`:'',names.length?`Voor: ${names.join(' en ')}`:'',item.note||''].filter(Boolean);const text=[item.title,...lines].join('\n');await shareWithCard(item.title,lines,text,`${item.title.toLowerCase().replace(/[^a-z0-9]+/gi,'-')||'afspraak'}.png`)}
function openDeleteModal(id){const item=entries.find(entry=>entry.id===id);if(!item)return;pendingDeleteId=id;document.getElementById('deleteTitle').textContent=`${item.type==='appointment'?'Afspraak':'Taak'} verwijderen?`;document.getElementById('deleteText').textContent=`Weet je zeker dat je ‘${item.title}’ wilt verwijderen? Dit kan niet ongedaan worden gemaakt.`;document.getElementById('deleteLinkedText').hidden=!(item.type==='appointment'&&entries.some(entry=>entry.linkedAppointmentId===id));openPlannerOverlay('delete',deleteModal);setTimeout(()=>document.getElementById('cancelDelete').focus(),0)}
function closeDeleteModal(direct=false){pendingDeleteId='';closePlannerOverlay('delete',deleteModal,direct)}
function confirmDeleteEntry(){if(!pendingDeleteId)return;const id=pendingDeleteId;const appointment=entries.find(item=>item.id===id&&item.type==='appointment');entries=entries.filter(item=>item.id!==id).map(item=>item.linkedAppointmentId===id?{...item,title:'School informeren dat de ziekenhuisafspraak niet doorgaat',date:todayKey(),deadline:todayKey(),urgent:true,done:false,completedPeriods:[],linkedAppointmentId:'',note:appointment?`Ziekenhuisafspraak op ${new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long'}).format(new Date(`${appointment.date}T12:00:00`))} gaat niet door`:'Ziekenhuisafspraak gaat niet door'}:item);persist();if(els.modal.classList.contains('open')){closeDeleteModal(true);closeModal(true);if(history.state?.hcPlannerOverlay==='entry')history.back();}else closeDeleteModal();render()}
async function shareWithCard(title,lines,text,fileName){try{const file=await createShareCard(title,lines,fileName);if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title,text});return}}catch(error){if(error.name==='AbortError')return}if(navigator.share){try{await navigator.share({title,text});return}catch(error){if(error.name==='AbortError')return}}window.open(`https://wa.me/?text=${encodeURIComponent(text)}`,'_blank','noopener')}
function createShareCard(title,lines,fileName){return new Promise((resolve,reject)=>{const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1080;const context=canvas.getContext('2d');if(!context){reject(new Error('Canvas niet beschikbaar'));return}context.fillStyle='#f7f3fb';context.fillRect(0,0,1080,1080);roundedRect(context,60,60,960,960,48);context.fillStyle='#ffffff';context.fill();roundedRect(context,60,60,960,245,48);context.fillStyle='#957ac1';context.fill();context.fillStyle='#ffffff';context.font='700 38px system-ui, sans-serif';context.fillText('HUIZE CHAOS',110,135);context.font='700 58px system-ui, sans-serif';const titleLines=wrapCanvasText(context,title,850);titleLines.slice(0,2).forEach((line,index)=>context.fillText(line,110,205+index*65));context.fillStyle='#2d2d37';context.font='600 43px system-ui, sans-serif';let y=365;lines.forEach(line=>{wrapCanvasText(context,line,850).slice(0,3).forEach(part=>{context.fillText(part,110,y);y+=58});y+=22});context.fillStyle='#3fa7a3';context.fillRect(110,940,170,10);context.fillStyle='#74707a';context.font='500 28px system-ui, sans-serif';context.fillText('Een beetje orde in de chaos.',110,985);canvas.toBlob(blob=>blob?resolve(new File([blob],fileName,{type:'image/png'})):reject(new Error('Afbeelding maken mislukt')),'image/png')})}
function roundedRect(context,x,y,width,height,radius){context.beginPath();context.moveTo(x+radius,y);context.lineTo(x+width-radius,y);context.quadraticCurveTo(x+width,y,x+width,y+radius);context.lineTo(x+width,y+height-radius);context.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);context.lineTo(x+radius,y+height);context.quadraticCurveTo(x,y+height,x,y+height-radius);context.lineTo(x,y+radius);context.quadraticCurveTo(x,y,x+radius,y);context.closePath()}
function wrapCanvasText(context,text,maxWidth){const words=String(text).split(/\s+/);const lines=[];let line='';words.forEach(word=>{const test=line?`${line} ${word}`:word;if(context.measureText(test).width>maxWidth&&line){lines.push(line);line=word}else line=test});if(line)lines.push(line);return lines}
function setType(type){els.type.value=type;document.querySelectorAll('[data-type]').forEach(button=>button.classList.toggle('active',button.dataset.type===type));const task=type==='task';els.timeField.hidden=task;els.endTimeField.hidden=task;els.workQuickField.hidden=task;els.followupQuickField.hidden=task;els.participantsField.hidden=task;els.schoolTaskField.hidden=task;els.hasDeadlineField.hidden=!task;els.deadlineField.hidden=!task||!els.hasDeadline.checked;els.urgentField.hidden=!task;els.repeatField.hidden=!task;if(task)document.getElementById('hc57Extra').open=true;els.modalTitle.textContent=`${task?'Taak':'Afspraak'} ${els.id.value?'wijzigen':'toevoegen'}`;els.titleLabel.textContent=task?'Wat moet er gebeuren? *':'Welke afspraak? *'}
function openModal(type,item=null){els.form.reset();document.querySelectorAll('#entryForm details').forEach(d=>d.open=false);els.id.value=item?.id||'';document.getElementById('hc128DeleteEntry').hidden=!item?.id;els.category.value=item?.category||'';els.title.value=item?.title||'';els.time.value=item?.time||'';els.endTime.value=item?.endTime||'';els.entryDate.value=item?.date||todayKey();els.participants.value=Array.isArray(item?.participants)&&item.participants.length?item.participants.join(', '):firstName(window.huizeChaosPlannerUserName||'');els.schoolTask.checked=Boolean(item&&entries.some(entry=>entry.linkedAppointmentId===item.id));els.hasDeadline.checked=Boolean(item?.deadline);els.deadline.value=item?.deadline||'';els.urgent.checked=Boolean(item?.urgent);els.school.checked=item?.category==='school';els.private.checked=item?.visibility==='private'||els.school.checked;els.private.disabled=els.school.checked;els.repeat.value=item?.repeat||'none';els.note.value=item?.note||'';document.querySelectorAll('[data-shift]').forEach(button=>button.classList.toggle('active',item?.category==='work'&&button.dataset.start===item?.time&&button.dataset.end===item?.endTime));setType(type);document.getElementById('hc57Extra').open=type==='task'||Boolean(item&&(item.note||item.visibility==='private'||item.category==='school'||els.schoolTask.checked));hc57People();openPlannerOverlay('entry',els.modal)}
function closeModal(direct=false){closePlannerOverlay('entry',els.modal,direct)}
function editEntry(id){const item=entries.find(entry=>entry.id===id);if(item)openModal(item.type,item)}
function parseParticipants(value){return [...new Set(String(value||'').split(',').map(firstName).filter(Boolean))]}
function minutes(value){if(!value)return null;const [hour,minute]=value.split(':').map(Number);return hour*60+minute}
function appointmentsOverlap(candidate,other){if(isProposal(other)||candidate.date!==other.date||!candidate.time||!other.time)return false;const startA=minutes(candidate.time),endA=minutes(candidate.endTime)??startA+60,startB=minutes(other.time),endB=minutes(other.endTime)??startB+60;return startA<endB&&startB<endA}
function sharedParticipant(a,b){const namesA=new Set(participantNames(a).map(name=>firstName(name).toLocaleLowerCase('nl-NL')));return participantNames(b).some(name=>namesA.has(firstName(name).toLocaleLowerCase('nl-NL')))}
function conflictWarning(candidate){const conflicts=entries.filter(item=>item.type==='appointment'&&item.id!==candidate.id&&appointmentsOverlap(candidate,item)&&sharedParticipant(candidate,item));if(!conflicts.length)return true;const lines=conflicts.slice(0,3).map(item=>`${item.title} (${appointmentTime(item)})`).join('\n');return confirm(`Mogelijk conflict voor ${participantNames(candidate).join(' en ')} met:\n${lines}\n\nToch opslaan?`)}
function syncSchoolTask(appointment,enabled){const existing=entries.find(item=>item.linkedAppointmentId===appointment.id);if(!enabled){if(existing)entries=entries.filter(item=>item.id!==existing.id);return}const task={id:existing?.id||uid(),cloudId:existing?.cloudId||'',cloudScope:existing?.cloudScope||'',type:'task',date:todayKey(),deadline:appointment.date,urgent:true,category:'',visibility:appointment.visibility,title:'School informeren over de ziekenhuisafspraak',time:'',endTime:'',personUid:'',personName:'',participants:appointment.participants,note:`Ziekenhuisafspraak op ${new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'long'}).format(new Date(`${appointment.date}T12:00:00`))}`,done:existing?.done||false,repeat:'none',completedPeriods:[],linkedAppointmentId:appointment.id,lastCompletedDate:existing?.lastCompletedDate||'',createdAt:existing?.createdAt||Date.now()};if(existing)entries=entries.map(item=>item.id===existing.id?task:item);else entries.push(task)}
function saveEntry(event){event.preventDefault();const title=els.title.value.trim();if(!title)return;const deadline=els.type.value==='task'&&els.hasDeadline.checked?els.deadline.value:'';if(els.type.value==='task'&&els.hasDeadline.checked&&!deadline){alert('Kies een deadline.');return}if(deadline&&deadline<els.entryDate.value){alert('De deadline kan niet vóór de startdatum liggen.');return}const existing=entries.find(item=>item.id===els.id.value);const school=window.huizeChaosPlannerRole==='owner'&&els.school.checked;const category=school?'school':els.type.value==='appointment'&&els.category.value==='work'?'work':'';const visibility=window.huizeChaosPlannerRole==='owner'&&(els.private.checked||school)?'private':'shared';const participants=els.type.value==='appointment'?parseParticipants(els.participants.value):existing?.participants||[];if(els.type.value==='appointment'&&!participants.length){alert('Vul minimaal één persoon in bij Voor wie?');return}const value={id:existing?.id||uid(),cloudId:existing?.cloudId||'',cloudScope:existing?.cloudScope||'',type:els.type.value,date:els.entryDate.value,deadline,urgent:els.type.value==='task'&&els.urgent.checked,category,rosterStatus:category==='work'&&existing?.category==='work'&&existing.date===els.entryDate.value&&existing.time===els.time.value&&existing.endTime===els.endTime.value&&existing.title===title&&existing.rosterStatus==='definitief'?'definitief':'gepland',rosterPaidMinutes:existing?.rosterPaidMinutes??null,visibility,title,time:els.type.value==='appointment'?els.time.value:'',endTime:els.type.value==='appointment'?els.endTime.value:'',personUid:category==='work'?(existing?.personUid||window.huizeChaosPlannerUserUid||''):'',personName:category==='work'?(existing?.personName||window.huizeChaosPlannerUserName||'Gezinslid'):'',participants,note:els.note.value.trim(),done:existing?.done||false,repeat:els.type.value==='task'?els.repeat.value:'none',completedPeriods:existing?.completedPeriods||[],lastCompletedDate:existing?.lastCompletedDate||'',createdAt:existing?.createdAt||Date.now()};if(value.type==='appointment'&&!conflictWarning(value))return;if(existing)entries=entries.map(item=>item.id===existing.id?value:item);else entries.push(value);if(value.type==='appointment')syncSchoolTask(value,els.schoolTask.checked);persist();closeModal();render()}

window.getHuizeChaosPlannerEntries=()=>entries;
window.replaceHuizeChaosPlannerEntries=next=>{const obsoleteIds=new Set(['house-weekly-0','house-weekly-1','house-weekly-2','house-weekly-3','house-weekly-4']);const normalized=normalizePlannerEntries(next.filter(item=>!obsoleteIds.has(item.id)));if(JSON.stringify(entries)===JSON.stringify(normalized))return;entries=normalized;localStorage.setItem(STORAGE_KEY,JSON.stringify(entries));initializeHouseholdWeekSchedule();balanceHouseholdWeekSchedule();render();if(!els.householdPage.hidden)renderHousehold()};
window.applyHuizeChaosPlannerRole=role=>{window.huizeChaosPlannerRole=role;els.privateField.hidden=role!=='owner';els.schoolField.hidden=role!=='owner';if(role!=='owner'){els.private.checked=false;els.school.checked=false}};
window.applyHuizeChaosBigState=state=>{localStorage.setItem(BIG_STATE_KEY,JSON.stringify(state));render()};


/* V1.4.179 — eigen HC datum- en tijdkiezer; voorkomt de donkere systeemkiezer. */
let hcPickerTarget=null;
let hcPickerType='date';
let hcPickerMonth=new Date();
let hcPickerSelected='';

function hcPad(value){return String(value).padStart(2,'0')}
function hcDateValue(date){return `${date.getFullYear()}-${hcPad(date.getMonth()+1)}-${hcPad(date.getDate())}`}
function hcPrettyDate(value){if(!value)return 'Geen datum gekozen';const d=new Date(`${value}T12:00:00`);return new Intl.DateTimeFormat('nl-NL',{weekday:'short',day:'numeric',month:'long',year:'numeric'}).format(d)}
function hcPrettyTime(value){return value?value.replace(':','.'):'Geen tijd gekozen'}

function setupHcPicker(){
  const modal=document.getElementById('hcPickerModal');
  if(!modal)return;
  const hour=document.getElementById('hcPickerHour');
  const minute=document.getElementById('hcPickerMinute');
  if(hour&&!hour.options.length)hour.innerHTML=Array.from({length:24},(_,i)=>`<option value="${hcPad(i)}">${hcPad(i)}</option>`).join('');
  if(minute&&!minute.options.length)minute.innerHTML=Array.from({length:60},(_,i)=>`<option value="${hcPad(i)}">${hcPad(i)}</option>`).join('');
  document.getElementById('hcPrevMonth')?.addEventListener('click',()=>{hcPickerMonth.setMonth(hcPickerMonth.getMonth()-1);renderHcCalendar()});
  document.getElementById('hcNextMonth')?.addEventListener('click',()=>{hcPickerMonth.setMonth(hcPickerMonth.getMonth()+1);renderHcCalendar()});
  hour?.addEventListener('change',updateHcPickerValue);
  minute?.addEventListener('change',updateHcPickerValue);
  document.getElementById('hcPickerClear')?.addEventListener('click',()=>finishHcPicker('clear'));
  document.getElementById('hcPickerCancel')?.addEventListener('click',()=>finishHcPicker('cancel'));
  document.getElementById('hcPickerSet')?.addEventListener('click',()=>finishHcPicker('set'));
  modal.addEventListener('click',event=>{if(event.target===modal)finishHcPicker('cancel')});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&modal.classList.contains('open'))finishHcPicker('cancel')});

  document.querySelectorAll('input[type="date"],input[type="time"]').forEach(prepareHcPickerInput);
  document.addEventListener('pointerdown',event=>{const input=event.target.closest?.('input[type="date"],input[type="time"]');if(!input)return;prepareHcPickerInput(input);event.preventDefault();openHcPicker(input)});
  document.addEventListener('click',event=>{const input=event.target.closest?.('input[type="date"],input[type="time"]');if(input)event.preventDefault()},true);
}

function prepareHcPickerInput(input){if(!input||input.dataset.hcPickerReady==='1')return;input.dataset.hcPickerReady='1';input.classList.add('hc-custom-picker');input.setAttribute('inputmode','none')}

function openHcPicker(input){
  if(!input)return;
  const modal=document.getElementById('hcPickerModal');
  if(!modal)return;
  hcPickerTarget=input;
  hcPickerType=input.type==='time'?'time':'date';
  hcPickerSelected=input.value||'';
  document.getElementById('hcPickerTitle').textContent=hcPickerType==='time'?'Kies tijd':'Kies datum';
  document.getElementById('hcDatePicker').hidden=hcPickerType!=='date';
  document.getElementById('hcTimePicker').hidden=hcPickerType!=='time';
  if(hcPickerType==='date'){
    const base=hcPickerSelected?new Date(`${hcPickerSelected}T12:00:00`):new Date();
    hcPickerMonth=new Date(base.getFullYear(),base.getMonth(),1);
    renderHcCalendar();
  }else{
    const parts=(hcPickerSelected||new Date().toTimeString().slice(0,5)).split(':');
    document.getElementById('hcPickerHour').value=parts[0]||'00';
    document.getElementById('hcPickerMinute').value=parts[1]||'00';
    updateHcPickerValue();
  }
  modal.classList.add('open');modal.setAttribute('aria-hidden','false');
}

function closeHcPicker(){const modal=document.getElementById('hcPickerModal');modal?.classList.remove('open');modal?.setAttribute('aria-hidden','true');hcPickerTarget=null}

function renderHcCalendar(){
  const grid=document.getElementById('hcCalendarGrid');
  const label=document.getElementById('hcMonthLabel');
  if(!grid||!label)return;
  label.textContent=new Intl.DateTimeFormat('nl-NL',{month:'long',year:'numeric'}).format(hcPickerMonth);
  const year=hcPickerMonth.getFullYear(),month=hcPickerMonth.getMonth();
  const first=new Date(year,month,1);
  const offset=(first.getDay()+6)%7;
  const days=new Date(year,month+1,0).getDate();
  const today=hcDateValue(new Date());
  let html='';
  for(let i=0;i<offset;i++)html+='<span></span>';
  for(let day=1;day<=days;day++){const value=`${year}-${hcPad(month+1)}-${hcPad(day)}`;html+=`<button type="button" data-hc-date="${value}" class="${value===today?'today ':''}${value===hcPickerSelected?'selected':''}">${day}</button>`}
  grid.innerHTML=html;
  grid.querySelectorAll('[data-hc-date]').forEach(button=>button.addEventListener('click',()=>{hcPickerSelected=button.dataset.hcDate;renderHcCalendar();updateHcPickerValue()}));
  updateHcPickerValue();
}

function updateHcPickerValue(){
  const value=document.getElementById('hcPickerValue');if(!value)return;
  if(hcPickerType==='time'){const h=document.getElementById('hcPickerHour')?.value||'00',m=document.getElementById('hcPickerMinute')?.value||'00';hcPickerSelected=`${h}:${m}`;value.textContent=hcPrettyTime(hcPickerSelected)}else value.textContent=hcPrettyDate(hcPickerSelected);
}

function finishHcPicker(action){
  const target=hcPickerTarget;if(!target){closeHcPicker();return}
  if(action==='set'){target.value=hcPickerSelected;target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}))}
  if(action==='clear'){target.value='';target.dispatchEvent(new Event('input',{bubbles:true}));target.dispatchEvent(new Event('change',{bubbles:true}))}
  closeHcPicker();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setupHcPicker);else setupHcPicker();

function hc57People(){const box=document.getElementById('hc57People');box.replaceChildren();const key=n=>String(n).trim().toLocaleLowerCase('nl-NL');const names=new Map();for(const n of [firstName(window.huizeChaosPlannerUserName||''),...entries.flatMap(participantNames),...parseParticipants(els.participants.value)]){if(n&&!names.has(key(n)))names.set(key(n),key(n).replace(/^./,c=>c.toUpperCase()))}for(const [k,name] of names){const b=document.createElement('button');b.type='button';b.textContent=name;b.setAttribute('aria-pressed',String(parseParticipants(els.participants.value).some(n=>key(n)===k)));b.onclick=()=>{const selected=parseParticipants(els.participants.value);els.participants.value=(selected.some(n=>key(n)===k)?selected.filter(n=>key(n)!==k):[...selected,name]).join(', ');hc57People()};box.append(b)}}
els.participants.addEventListener('change',hc57People);
for(const input of [els.time,els.endTime]){input.addEventListener('input',()=>{const digits=input.value.replace(/\D/g,'').slice(0,4);input.value=digits.length>2?digits.slice(0,2)+':'+digits.slice(2):digits;if(digits.length===4&&input===els.time&&input.validity.valid)els.endTime.focus()});input.addEventListener('blur',()=>{if(/^\d{1,2}:\d{2}$/.test(input.value))input.value=input.value.padStart(5,'0')})}
document.getElementById('hc57Past').onchange=render;
els.appointments.addEventListener('click',e=>{const b=e.target.closest('[data-hc57-day]');if(b){els.dateSearch.value=b.dataset.hc57Day;renderDateSearch();els.dateSearchResults.scrollIntoView({block:'start'})}});

document.getElementById("hc58Filter").onchange=()=>{hc57Future=true;render()};

{const b=document.getElementById('hc60AppointmentsToggle'), body=document.getElementById('hc60AppointmentsBody');if(b&&body)b.addEventListener('click',()=>{body.hidden=!body.hidden;b.setAttribute('aria-expanded',String(!body.hidden));b.querySelector('span').textContent=body.hidden?'▸':'▾'});}

if(new URLSearchParams(location.search).get("roster")==="1")window.addEventListener("load",()=>openRosterModal(),{once:true});

const yearViewModal=document.getElementById('rosterYearModal');
const yearViewYear=document.getElementById('yearViewYear');
const yearViewMonth=document.getElementById('yearViewMonth');
const yearViewMode=document.getElementById('yearViewMode');
const yearMonthNames=Array.from({length:12},(_,m)=>new Intl.DateTimeFormat('nl-NL',{month:'long'}).format(new Date(2026,m,1)));
yearViewMonth.innerHTML=yearMonthNames.map((name,m)=>`<option value="${m}">${name}</option>`).join('');
function renderRosterYear(){
 const year=Number(yearViewYear.value);if(!Number.isInteger(year)||year<1900||year>2200)return;
 const byDate=new Map(), proposalsByDate=new Map(), appointmentsByDate=new Map();for(const e of entries){if(isProposal(e)){if(rosterOwnerMatches(e))proposalsByDate.set(e.date,e);continue;}if(e.type==='task'&&e.deadline&&!isTaskDone(e)&&e.category!=='household'){const start=e.date||e.deadline;const first=start>`${year}-01-01`?start:`${year}-01-01`;const last=e.deadline<`${year}-12-31`?e.deadline:`${year}-12-31`;for(let d=new Date(first+'T12:00:00');localDateKey(d)<=last;d.setDate(d.getDate()+1)){const k=localDateKey(d);if(!appointmentsByDate.has(k))appointmentsByDate.set(k,[]);appointmentsByDate.get(k).push(e);}continue;}if(e.type!=='appointment')continue;if(e.category==='work'&&rosterOwnerMatches(e)&&!byDate.has(e.date)){byDate.set(e.date,e);continue;}if(!appointmentsByDate.has(e.date))appointmentsByDate.set(e.date,[]);appointmentsByDate.get(e.date).push(e);}
 const monthly=yearViewMode.value==='month', selected=Number(yearViewMonth.value);
 yearViewModal.classList.toggle('ry-month-mode',monthly);
 document.getElementById('rosterYearTitle').textContent=`Agendaoverzicht · ${monthly?yearMonthNames[selected]+' ':''}${year}`;
 document.getElementById('yearViewPrev').hidden=!monthly;document.getElementById('yearViewNext').hidden=!monthly;
 yearViewMonth.disabled=!monthly;
 document.getElementById('yearViewGrid').innerHTML=yearMonthNames.map((name,m)=>{
 if(monthly&&m!==selected)return '';
 const offset=(new Date(year,m,1,12).getDay()+6)%7,days=new Date(year,m+1,0,12).getDate();
 const cells=Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{const day=i-offset+1; const week=i%7===0?`<div class="ry-week">${isoWeekValue(new Date(year,m,day,12)).slice(-2)}</div>`:"";if(day<1||day>days)return week+'<div class="ry-blank"></div>';
 const key=localDateKey(new Date(year,m,day,12)),e=byDate.get(key);let cls='ry-empty',label='—';
 if(e){if(e.title==='Vrij'){cls='ry-free';label='Vrij';}else if(e.title==='School'){cls='ry-school';label='School';}else if(isRosterDuty(e)){cls=e.rosterStatus==='definitief'?'ry-final':'ry-plan';label=`${e.time||e.start}–${e.endTime||e.end}`;}else{label=e.title||'Onbekend';}}
 const proposal=proposalsByDate.get(key);const proposalHtml=proposal?`<button type="button" class="ry-proposal ${proposal.rosterStatus}" data-agenda-proposal="${key}" title="${escapeHtml(proposalLabel(proposal)+(proposal.note?' · '+proposal.note:''))}"><strong>${monthly?escapeHtml(proposalLabel(proposal)):(proposal.rosterStatus==='doorgegeven'?'DG':'NG')}</strong><span>${escapeHtml(proposal.time?appointmentTime(proposal):proposal.title)}</span></button>`:'';
 const appointments=(appointmentsByDate.get(key)||[]).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 const extra=!monthly?(appointments.length?`<span class="ry-dot" aria-label="${appointments.length} afspraken" title="${appointments.length} afspraken">●</span>`:''):appointments.map(a=>a.type==='task'?`<div class="ry-appointment hc132-task"><input type="checkbox" data-agenda-check="${escapeHtml(a.id)}" aria-label="Taak afronden"><button type="button" data-agenda-edit="${escapeHtml(a.id)}">${escapeHtml(a.title)}</button></div>`:`<div class="ry-appointment" role="button" tabindex="0" data-agenda-edit="${escapeHtml(a.id)}"><strong>${escapeHtml(a.time?appointmentTime(a):'Geen tijd')}</strong><span>${escapeHtml(a.title||'Afspraak')}</span>${participantNames(a).length?`<small>${escapeHtml(participantNames(a).join(', '))}</small>`:''}</div>`).join('');
 return week+`<div class="ry-day ${cls}${key===todayKey()?' ry-today':''}"><b>${day}<small class="ry-mobile-day"> ${["zo","ma","di","wo","do","vr","za"][new Date(year,m,day,12).getDay()]}</small></b><span>${escapeHtml(label)}</span>${monthly?`<button type="button" class="ry-add" data-agenda-date="${key}" aria-label="Toevoegen op ${key}">+</button>`:""}${proposalHtml}${extra}</div>`;}).join('');
 return `<section class="ry-month" id="ry-month-${m}"><h3>${name}</h3><div class="ry-calendar">${['wk','ma','di','wo','do','vr','za','zo'].map(d=>`<div class="ry-weekday">${d}</div>`).join('')}${cells}</div></section>`;}).join('');
}
function hc131RestoreAgenda(view){if(view){yearViewYear.value=view.year;yearViewMonth.value=view.month;yearViewMode.value=view.mode;}yearViewModal.classList.add('open');yearViewModal.setAttribute('aria-hidden','false');renderRosterYear();yearViewModal.querySelector('.roster-year-card').scrollTop=view?.scroll??hc128AgendaScroll;}
function openAgenda(){hc128AgendaScroll=0;yearViewYear.value=new Date().getFullYear();yearViewMonth.value=new Date().getMonth();yearViewMode.value='month';renderRosterYear();openPlannerOverlay('roster-year',yearViewModal);requestAnimationFrame(()=>{if(yearViewModal.classList.contains('open'))yearViewModal.querySelector('.ry-today')?.scrollIntoView({block:'center'});});}
document.getElementById('hc128AgendaTab').onclick=openAgenda;
if(new URLSearchParams(location.search).get('agenda')==='1')window.addEventListener('load',openAgenda,{once:true});
let hc128AgendaScroll=0;
function agendaHide(){hc128AgendaScroll=yearViewModal.querySelector('.roster-year-card').scrollTop;history.replaceState({...history.state,hcAgendaView:{year:yearViewYear.value,month:yearViewMonth.value,mode:yearViewMode.value,scroll:hc128AgendaScroll}},'',location.href);yearViewModal.classList.remove('open');yearViewModal.setAttribute('aria-hidden','true');}
function agendaEdit(id){const item=entries.find(e=>e.id===id);if(!item)return;agendaHide();openModal(item.type,item);}
function agendaRoster(date){agendaHide();openRosterModal();const d=new Date(date+'T12:00:00'),p=rosterPeriodForDate(d);if(!Array.from(els.rosterYear.options).some(o=>o.value===String(p.year)))els.rosterYear.add(new Option(p.year,p.year));els.rosterYear.value=p.year;els.rosterPeriod.value=p.period;renderRosterPeriod(hc63RosterWeek(rosterPeriodStart(p.year,p.period),d));els.rosterDays.querySelector(`[data-roster-date="${date}"]`)?.scrollIntoView({block:'center'});}

yearViewYear.onchange=renderRosterYear;
yearViewMonth.onchange=renderRosterYear;
yearViewMode.onchange=renderRosterYear;
function stepAgendaMonth(delta){const d=new Date(Number(yearViewYear.value),Number(yearViewMonth.value)+delta,1,12);if(d.getFullYear()<1900||d.getFullYear()>2200)return;yearViewYear.value=d.getFullYear();yearViewMonth.value=d.getMonth();renderRosterYear();}
document.getElementById('yearViewPrev').onclick=()=>stepAgendaMonth(-1);
document.getElementById('yearViewNext').onclick=()=>stepAgendaMonth(1);
document.getElementById('yearViewGrid').addEventListener('click',event=>{const proposed=event.target.closest('[data-agenda-proposal]');if(proposed){const date=proposed.dataset.agendaProposal,menu=document.getElementById('agendaDayActions');menu.hidden=false;menu.dataset.date=date;document.getElementById('agendaDayLabel').textContent=hcPrettyDate(date);showAgendaQuickRoster(date);menu.scrollIntoView({block:'nearest'});return;}const edit=event.target.closest('[data-agenda-edit]');if(edit){agendaEdit(edit.dataset.agendaEdit);return;}const add=event.target.closest('[data-agenda-date]');if(add){const date=add.dataset.agendaDate;const menu=document.getElementById('agendaDayActions');menu.hidden=false;menu.dataset.date=date;document.getElementById('agendaDayLabel').textContent=hcPrettyDate(date);showAgendaQuickRoster(date);menu.scrollIntoView({block:'nearest'});return;}const month=event.target.closest('.ry-month');if(month&&yearViewMode.value==='year'){yearViewMonth.value=month.id.slice(9);yearViewMode.value='month';renderRosterYear();}});
document.getElementById('yearViewToday').onclick=()=>{yearViewYear.value=new Date().getFullYear();yearViewMonth.value=new Date().getMonth();yearViewMode.value='month';renderRosterYear();yearViewModal.querySelector('.ry-today')?.scrollIntoView({block:'center'});};
document.getElementById('yearViewClose').onclick=()=>closePlannerOverlay('roster-year',yearViewModal);
document.getElementById('yearViewPrint').onclick=()=>{document.body.classList.add('ry-print');try{window.print();}finally{document.body.classList.remove('ry-print');}};

function showAgendaQuickRoster(date){
 const box=document.getElementById('agendaQuickRoster'),base=rosterSaved(date),proposal=rosterSaved(date,true);
 const initial=proposal?.rosterStatus||base?.rosterStatus||'gepland';
 box.innerHTML=`<label>Status<select id="agendaQuickStatus"><option value="gepland">Gepland</option><option value="definitief">Definitief</option><option value="nog-doorgeven">Nog doorgeven</option><option value="doorgegeven">Doorgegeven</option></select></label><div id="agendaQuickFields"></div><input id="agendaQuickNote" type="text" maxlength="300" placeholder="Opmerking (optioneel)"><button type="button" class="primary" id="agendaQuickSave">Dienst opslaan</button>${proposal?'<button type="button" class="secondary" id="agendaQuickApprove">Voorstel definitief maken</button>':''}`;
 const status=box.querySelector('#agendaQuickStatus'),field=box.querySelector('#agendaQuickFields'),note=box.querySelector('#agendaQuickNote');status.value=['gepland','definitief','nog-doorgeven','doorgegeven'].includes(initial)?initial:'gepland';
 function fields(){const pending=isProposal({rosterStatus:status.value}),item=pending?proposal:base;field.innerHTML=rosterFields(item||SHIFTS.day,date,'deze datum',true);note.value=item?.note||'';const pick=field.querySelector('.roster-shift');pick.onchange=()=>{field.querySelector('.custom-times').hidden=pick.value!=='custom';field.querySelector('.roster-paid').hidden=!['custom','leave'].includes(pick.value);field.querySelector('.roster-paid-input').value='';}}
 status.onchange=fields;fields();
 if(proposal)box.querySelector('#agendaQuickApprove').onclick=()=>{if(!confirm('Dit voorstel definitief maken? De huidige dienst op deze dag wordt vervangen.'))return;upsertRosterChoice(date,{...proposal,rosterStatus:'definitief'},false);upsertRosterChoice(date,null,true);persist();document.getElementById('agendaDayActions').hidden=true;render();};
 box.querySelector('#agendaQuickSave').onclick=()=>{const key=field.querySelector('.roster-shift').value,paid=field.querySelector('.roster-paid-input').value,pending=isProposal({rosterStatus:status.value});const old=pending?proposal:base;const shift=key==='custom'?{title:shiftKey(old)==='custom'?old.title:'Andere dienst',start:field.querySelector('.roster-start').value,end:field.querySelector('.roster-end').value}:SHIFTS[key];const value={...shift,shiftKey:key,rosterStatus:status.value,rosterPaidMinutes:['custom','leave'].includes(key)&&paid!==''?Math.round(Number(paid)*60):null,note:note.value.trim()};if(!validRosterChoice(value))return;if(old&&!confirm(pending?'Bestaand voorstel aanpassen?':'Bestaande dienst op deze dag aanpassen?'))return;upsertRosterChoice(date,value,pending);persist();document.getElementById('agendaDayActions').hidden=true;render();};
}
document.getElementById('agendaDayActions').addEventListener('click',event=>{const action=event.target.dataset.action;if(!action)return;const menu=document.getElementById('agendaDayActions'),date=menu.dataset.date;menu.hidden=true;if(action==='appointment'){agendaHide();openModal('appointment');els.entryDate.value=date;}if(action==='roster')agendaRoster(date);if(action==='task'){agendaHide();openModal('task');els.entryDate.value=date;els.hasDeadline.checked=true;els.hasDeadline.dispatchEvent(new Event('change'));els.deadline.value=date;}});
document.getElementById('yearViewGrid').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-agenda-edit]')){e.preventDefault();agendaEdit(e.target.dataset.agendaEdit);}});

// 132: mobile controls reuse existing desktop controls.
const hc132Card=yearViewModal.querySelector('.roster-year-card');
function hc132SyncPeriod(){document.getElementById('hc132Period').textContent=(yearViewMode.value==='month'?yearMonthNames[Number(yearViewMonth.value)]+' ':'')+yearViewYear.value;}
new MutationObserver(hc132SyncPeriod).observe(document.getElementById('rosterYearTitle'),{childList:true});hc132SyncPeriod();
for(const [a,b] of [['hc132Prev','yearViewPrev'],['hc132Next','yearViewNext'],['hc132Print','yearViewPrint'],['hc132Close','yearViewClose']])document.getElementById(a).onclick=()=>document.getElementById(b).click();
document.getElementById('hc132Period').onclick=()=>hc132Card.classList.toggle('hc132-period-open');
document.getElementById('hc132Info').onclick=e=>e.currentTarget.setAttribute('aria-expanded',String(hc132Card.classList.toggle('hc132-info-open')));
document.getElementById('yearViewGrid').addEventListener('change',e=>{const id=e.target.dataset.agendaCheck;if(!id)return;const item=entries.find(x=>x.id===id&&x.type==='task');if(!item)return;if(item.repeat&&item.repeat!=='none'){item.completedPeriods=[...new Set([...(item.completedPeriods||[]),periodKey(item.repeat)])];}else{item.done=true;item.lastCompletedDate=todayKey();}persist();render();});
