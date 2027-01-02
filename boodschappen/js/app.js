const DEFAULT_STORES = ['Picnic','Jumbo','Albert Heijn','Lidl','Aldi','Bakker','Overig'];
const UNITS = ['', 'stuks', 'g', 'kg', 'ml', 'l', 'pakje', 'pak', 'zakje', 'zak', 'fles', 'blik', 'pot', 'doos', 'bakje', 'rol'];
const DEFAULT_STOCK_LOCATIONS = ['Kast 1','Kast 2','Kast 3','Kast 4','Kruidenrek','Koelkast','Vriezer','Overig'];
const DEFAULT_CATEGORIES = ['Bakproducten','Broodbeleg (zoet)','Broodbeleg (hartig)','Brood & ontbijtproducten','Diepvries','Dranken','Fruit','Groente','Kruiden','Olie / saus','Zuivel','Bewaarproducten (voorraad)','Snacks & tussendoor','Schoonmaak & huishouden','Huisdier','Persoonlijke verzorging','Keukenbenodigdheden'];

// V1.4.77 - rustige standaardvoorraad op basis van de oude Plan to Eat-controlelijst.
const STANDARD_STOCK_LAYOUT = [
  ['Bakproducten',['Bakpoeder','(GV) bloem','Droge gist','Suiker','Vanillesuiker']],
  ['Broodbeleg (zoet)',['Appelstroop','Hagelslag','Jam','(GV) pindakaas','Pindakaas','Speculoos','Vlokken','Vruchtenhagel']],
  ['Broodbeleg (hartig)',['Boterhamworst','Gelderse worst','Grillworst','Leverpastei','Palingworst','Salami','(GV) Smeerkaas','Smeerkaas']],
  ['Brood & ontbijtproducten',['(GV) broodjes','(GV) havermout','(GV) knackebrod','(GV) pitabroodjes','(GV) wraps']],
  ['Diepvries',['Bitterballen','Friet','Frikandellen','Gedroogd/diepvries fruit','Kroketten','(GV) Snacks']],
  ['Dranken',['Appelsap','Cola','Fanta lemon','Ice tea sparkling','Karvan Cevitam Aardbei','Karvan Cevitam Framboos','Karvan Cevitam Grenadine','Koffiebonen','Sinas','Thee green','Thee aardbeien','Thee Munt','Thee zwart','Wijn - Rood','Wijn - Rosé','Wijn - Wit']],
  ['Fruit',['Appels','Bananen','Druiven','Fruit','Kiwi']],
  ['Olie / saus',['Azijn','Curry','Frietsaus','Ketjap','Mayonaise','Olijfolie extra virgine','Sojasaus','Zonnebloemolie']],
  ['Zuivel',['Eieren','Halfvolle melk 2 liter','Halfvolle melk 1 liter','(GV) Halvarine','Halvarine','Jong belegen kaas','Yoghurt / kwark','Yoghurtdrink']],
  ['Bewaarproducten (voorraad)',['Augurk','Bouillonblokjes - Groente','Bouillonblokjes - kip','Bouillonblokjes - rund','Bouillonblokjes - vis','Frituurolie','Suikerklontjes','Tonijn op water']],
  ['Kruiden',['Zout','Peper']],
  ['Schoonmaak & huishouden',['Afwasmiddel','Allesreiniger','Bleek','GFT zakken','Glansspoelmiddel','Wc papier','Pedaalemmerzakken','PMD zakken','Schuursponsjes','Stofzuigerzakken','Vaatwastabletten','Vaatwaszout','Vuilniszakken','Waspoeder','Wasverzachter']],
  ['Huisdier',['Kattenbakvulling','Kattenbrokjes','Kattensnoepjes','Natvoer']],
  ['Persoonlijke verzorging',['Handzeep','Conditioner','Deodorant','Douchegel','Excedrin','Inlegkruisjes','Maandverband/tampons','Paracetamol','Pleisters','Scheerproducten','Shampoo','Tandpasta']],
  ['Keukenbenodigdheden',['Aluminiumfolie','Bakpapier','Boterhamzakjes','Diepvrieszakjes','Extra plastic bakjes','Vershoudfolie']]
];
const STANDARD_STOCK_NAMES = new Set(STANDARD_STOCK_LAYOUT.flatMap(([,names])=>names.map(normalizeStockName)));
const DURABLE_MEAL_RE = /(?:spaghetti|macaroni|pasta|penne|fusilli|tagliatelle|lasagne|orzo|rijst|couscous|bulgur|quinoa|linzen|kikkererwt|bonen|kokosmelk|tomatenblok|tomatenpuree|passata|noedel|mie|tortilla|wrap|naan|pitabrood|polenta|risotto)/i;
function normalizeStockName(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim()}
function defaultStockRole(product){
  const name=String(product?.name||''),category=String(product?.category||'');
  if(STANDARD_STOCK_NAMES.has(normalizeStockName(name))) return 'standard';
  return 'meal';
}

const rawSeed = [
['Bakpoeder','Bakproducten'],['(GV) bloem','Bakproducten'],['Droge gist','Bakproducten'],['Suiker','Bakproducten'],['Vanillesuiker','Bakproducten'],
['Appelstroop','Broodbeleg (zoet)','1','pot'],['Hagelslag','Broodbeleg (zoet)'],['Jam','Broodbeleg (zoet)','1','pot','','aardbeien'],['(GV) pindakaas','Broodbeleg (zoet)'],['Pindakaas','Broodbeleg (zoet)','1','pot'],['Speculoos','Broodbeleg (zoet)'],['Vlokken','Broodbeleg (zoet)'],['Vruchtenhagel','Broodbeleg (zoet)'],
['Boterhamworst','Broodbeleg (hartig)'],['Gelderse worst','Broodbeleg (hartig)'],['Grillworst','Broodbeleg (hartig)'],['(GV) Humus','Broodbeleg (hartig)','','','','wrap/rijstwafel/dip'],['Leverpastei','Broodbeleg (hartig)'],['Palingworst','Broodbeleg (hartig)'],['(GV) Roomkaas','Broodbeleg (hartig)'],['Salami','Broodbeleg (hartig)'],['(GV) Smeerkaas','Broodbeleg (hartig)'],['Smeerkaas','Broodbeleg (hartig)'],
['Brinta','Brood & ontbijtproducten','1'],['(GV) broodjes','Brood & ontbijtproducten'],['Chocopops','Brood & ontbijtproducten','1','','Jumbo'],['Cruesli','Brood & ontbijtproducten','1'],['(GV) granola','Brood & ontbijtproducten','1','pak','','Ontbijt-basis'],['(GV) havermout','Brood & ontbijtproducten','1','zak','','Ontbijt-basis'],['Honey rings','Brood & ontbijtproducten','','','Aldi'],['(GV) knackebrod','Brood & ontbijtproducten','1','pak','','Lunch-basis'],['Knackebrod','Brood & ontbijtproducten','1'],['(GV) Maiswafels','Brood & ontbijtproducten'],['Muesli','Brood & ontbijtproducten','1'],['(GV) pitabroodjes','Brood & ontbijtproducten'],['(GV) wraps','Brood & ontbijtproducten'],
['Gedroogd/diepvries fruit','Diepvries','','','','door yoghurt/oats'],['Roerbakmix','Diepvries','2','pak','','avond'],['Soepgroente','Diepvries','1','zak','','avond'],
['Appelsap','Dranken','1','pak'],['Cola','Dranken','','','Jumbo'],['Fanta lemon','Dranken'],['Ice tea sparkling','Dranken','2','fles'],['Karvan Cevitam Aardbei','Dranken','1','fles'],['Karvan Cevitam Framboos','Dranken','1','fles'],['Karvan Cevitam Grenadine','Dranken','1','fles'],['Koffiebonen','Dranken'],['Sinas','Dranken','1','fles'],['Thee green','Dranken'],['Thee aardbeien','Dranken'],['Thee Munt','Dranken'],['Thee zwart','Dranken'],['Wijn - Rood','Dranken'],['Wijn - Rosé','Dranken'],['Wijn - Wit','Dranken'],
['Appels','Fruit'],['Bananen','Fruit'],['Druiven','Fruit','','','','Witte druiven'],['Fruit','Fruit','2','kg','','appels, bananen, bessen, peren; Ontbijt-basis'],['Kiwi','Fruit'],
['Gemengde sla','Groente','1','zak','','Lunch-basis'],['Paprika','Groente'],
['Ajowan','Kruiden'],['Aleppopeper','Kruiden'],['Amchur (mangopoeder)','Kruiden'],['Anijszaad','Kruiden'],['Ancho chili','Kruiden'],['Asafoetida','Kruiden'],['Basilicum','Kruiden'],['Bieslook','Kruiden'],['Bird’s eye chili','Kruiden'],['Bonenkruid','Kruiden'],['Cayennepeper','Kruiden'],['Chilipoeder','Kruiden'],['Chilivlokken','Kruiden'],['Chipotle','Kruiden'],['Citroenbasilicum','Kruiden'],['Citroenmelisse','Kruiden'],['Citroenpeper','Kruiden'],['Citroentijm','Kruiden'],['Dille','Kruiden'],['Dragon','Kruiden'],['Fenegriek','Kruiden'],['Foelie','Kruiden'],['Galanga','Kruiden'],['Gedroogde citroenschil','Kruiden'],['Gedroogde knoflookvlokken','Kruiden'],['Gedroogde limoenschil','Kruiden'],['Gedroogde sinaasappelschil','Kruiden'],['Gedroogde ui','Kruiden'],['Gember','Kruiden'],['Gochugaru','Kruiden'],['Groene kardemom','Kruiden'],['Groene peperkorrels','Kruiden'],['Guajillo chili','Kruiden'],['Jeneverbes','Kruiden'],['Kaffir-limoenblad','Kruiden'],['Kaneel','Kruiden'],['Kardemom zwart','Kruiden'],['Karwijzaad','Kruiden'],['Kashmiri chili','Kruiden'],['Kervel','Kruiden'],['Knoflookgranulaat','Kruiden'],['Knoflookpoeder','Kruiden'],['Korianderblad','Kruiden'],['Korianderzaad','Kruiden'],['Kruidnagel','Kruiden'],['Komijn','Kruiden'],['Kurkuma','Kruiden'],['Laurierblad','Kruiden'],['Lavas','Kruiden'],['Mahlab','Kruiden'],['Marjolein','Kruiden'],['Mosterdpoeder','Kruiden'],['Mosterdzaad bruin','Kruiden'],['Mosterdzaad geel','Kruiden'],['Mosterdzaad zwart','Kruiden'],['Munt','Kruiden'],['Nigellazaad','Kruiden'],['Nootmuskaat','Kruiden'],['Oregano','Kruiden'],['Paprikapoeder gerookt','Kruiden'],['Paprikapoeder heet','Kruiden'],['Paprikapoeder mild','Kruiden'],['Paprikapoeder zoet','Kruiden'],['Pasilla chili','Kruiden'],['Peterselie','Kruiden'],['Piment','Kruiden'],['Piment d’Espelette','Kruiden'],['Pul biber','Kruiden'],['Roze peperkorrels','Kruiden'],['Rozemarijn','Kruiden'],['Saffraan','Kruiden'],['Salie','Kruiden'],['Selderijblad','Kruiden'],['Selderijzaad','Kruiden'],['Steranijs','Kruiden'],['Sumak','Kruiden'],['Szechuanpeper','Kruiden'],['Thaise basilicum','Kruiden'],['Tijm','Kruiden'],['Uiengranulaat','Kruiden'],['Uienpoeder','Kruiden'],['Urfa biber','Kruiden'],['Venkelzaad','Kruiden'],['Verveine','Kruiden'],['Vietnamese koriander','Kruiden'],['Witte peper','Kruiden'],['Zwarte peper','Kruiden'],['Aardappelkruiden','Kruiden'],['Aardappelwedges kruiden','Kruiden'],['Appeltaartkruiden','Kruiden'],['Baharat','Kruiden'],['Bak- en braadkruiden','Kruiden'],['Bami- of nasikruiden','Kruiden'],['BBQ dry rub','Kruiden'],['BBQ-kruiden','Kruiden'],['Berbere','Kruiden'],['Biryani masala','Kruiden'],['Bouquet garni','Kruiden'],['Brisket rub','Kruiden'],['Bruschetta kruiden','Kruiden'],['Bulgogi kruiden','Kruiden'],['Burritokruiden','Kruiden'],['Cajunkruiden','Kruiden'],['Chaat masala','Kruiden'],['Chai kruiden','Kruiden'],['Chermoula','Kruiden'],['Chicken rub','Kruiden'],['Chili con carne kruiden','Kruiden'],['Chinese vijfkruidenpoeder','Kruiden'],['Couscouskruiden','Kruiden'],['Creoolse kruiden','Kruiden'],['Currypoeder heet','Kruiden'],['Currypoeder mild','Kruiden'],['Dukkah','Kruiden'],['Eikruiden','Kruiden'],['Enchiladakruiden','Kruiden'],['Fajitakruiden','Kruiden'],['Falafelkruiden','Kruiden'],['Fines herbes','Kruiden'],['Franse kruiden','Kruiden'],['Furikake','Kruiden'],['Garam masala','Kruiden'],['Gehaktbalkruiden','Kruiden'],['Gehaktkruiden','Kruiden'],['Gomashio','Kruiden'],['Goulashkruiden','Kruiden'],['Griekse kruiden','Kruiden'],['Groentekruiden','Kruiden'],['Gyroskruiden','Kruiden'],['Hacheekruiden','Kruiden'],['Hamburgerkruiden','Kruiden'],['Harissa kruiden','Kruiden'],['Herbes de Provence','Kruiden'],['Italiaanse kruidenmix','Kruiden'],['Japanse zevenkruidenmix','Kruiden'],['Jerk kruiden','Kruiden'],['Kebabkruiden','Kruiden'],['Kipkruiden','Kruiden'],['Koekkruiden','Kruiden'],['Köftekruiden','Kruiden'],['Koreaanse BBQ-kruiden','Kruiden'],['Kruidenboterkruiden','Kruiden'],['Lebkuchen kruiden','Kruiden'],['Macaronikruiden','Kruiden'],['Madras curry','Kruiden'],['Mediterrane kruiden','Kruiden'],['Mexicaanse kruiden','Kruiden'],['Nanami togarashi','Kruiden'],['Nasi kruiden','Kruiden'],['Old Bay kruidenmix','Kruiden'],['Omeletkruiden','Kruiden'],['Paellakruiden','Kruiden'],['Pastakruiden','Kruiden'],['Patatkruiden','Kruiden'],['Peperkoekkruiden','Kruiden'],['Peri-peri kruiden','Kruiden'],['Pizzakruiden','Kruiden'],['Provençaalse kruiden','Kruiden'],['Pulled pork rub','Kruiden'],['Pumpkin spice','Kruiden'],['Ras el hanout','Kruiden'],['Rendang kruiden','Kruiden'],['Rib rub','Kruiden'],['Rundvleeskruiden','Kruiden'],['Salademix','Kruiden'],['Satékruiden','Kruiden'],['Shawarmakruiden','Kruiden'],['Shichimi togarashi','Kruiden'],['Shoarmakruiden','Kruiden'],['Smokey BBQ rub','Kruiden'],['Soto kruiden','Kruiden'],['Spaghettikruiden','Kruiden'],['Speculaaskruiden','Kruiden'],['Spekkoek kruiden','Kruiden'],['Steak kruiden','Kruiden'],['Steak rub','Kruiden'],['Stoofvleeskruiden','Kruiden'],['Tacokruiden','Kruiden'],['Tajinekruiden','Kruiden'],['Tandoori masala','Kruiden'],['Tex-mex kruidenmix','Kruiden'],['Thaise currykruiden','Kruiden'],['Thaise gele currymix','Kruiden'],['Thaise groene currymix','Kruiden'],['Thaise rode currymix','Kruiden'],['Tikka masala','Kruiden'],['Tom yum kruiden','Kruiden'],['Varkensvleeskruiden','Kruiden'],['Vindaloo kruiden','Kruiden'],['Viskruiden','Kruiden'],['Wildkruiden','Kruiden'],['Wokkruiden','Kruiden'],['Za’atar','Kruiden'],
['Azijn','Olie / saus'],['Curry','Olie / saus','1','fles'],['Frietsaus','Olie / saus','1','fles'],['Ketjap','Olie / saus','','','','avond'],['Mayonaise','Olie / saus'],['Olijfolie extra virgine','Olie / saus'],['Sojasaus','Olie / saus','','','','avond'],['Zonnebloemolie','Olie / saus'],
['Eieren','Zuivel','30','','','avond'],['Halfvolle melk 2 liter','Zuivel','3','fles'],['Halfvolle melk 1 liter','Zuivel','2','pak'],['(GV) Halvarine','Zuivel','','','','Groen'],['Halvarine','Zuivel','1','','','Blauw'],['Jong belegen kaas','Zuivel','1','blok'],['Yoghurt / kwark','Zuivel','2','bak','','500 gram; Ontbijt-basis'],['Yoghurtdrink','Zuivel','3','pak'],
['Augurk','Bewaarproducten (voorraad)','','','','Lunch-basis'],['Bouillonblokjes - Groente','Bewaarproducten (voorraad)'],['Bouillonblokjes - kip','Bewaarproducten (voorraad)'],['Bouillonblokjes - rund','Bewaarproducten (voorraad)'],['Bouillonblokjes - vis','Bewaarproducten (voorraad)'],['Currypasta','Bewaarproducten (voorraad)','1','pot','','avond'],['Frituurolie','Bewaarproducten (voorraad)','8'],['Suikerklontjes','Bewaarproducten (voorraad)','1','pak'],['Tonijn op water','Bewaarproducten (voorraad)','2','blik','','Lunch-basis'],
['Snoepjes','Snacks & tussendoor'],['Tussendoortjes','Snacks & tussendoor','2','pak'],
['Afwasmiddel','Schoonmaak & huishouden','1','fles'],['Allesreiniger','Schoonmaak & huishouden','1','fles'],['Bleek','Schoonmaak & huishouden','1','fles'],['GFT zakken','Schoonmaak & huishouden'],['Glansspoelmiddel','Schoonmaak & huishouden'],['Handzeep','Persoonlijke verzorging','1','fles'],['Wc papier','Schoonmaak & huishouden','1','pak'],['Pedaalemmerzakken','Schoonmaak & huishouden'],['PMD zakken','Schoonmaak & huishouden'],['Schuursponsjes','Schoonmaak & huishouden'],['Stofzuigerzakken','Schoonmaak & huishouden'],['Vaatwastabletten','Schoonmaak & huishouden','1','doos'],['Vaatwaszout','Schoonmaak & huishouden'],['Vuilniszakken','Schoonmaak & huishouden'],['Waspoeder','Schoonmaak & huishouden','','','Makro'],['Wasverzachter','Schoonmaak & huishouden','','','','Alleen Robijn in aanbieding'],
['Kattenbakvulling','Huisdier'],['Kattenbrokjes','Huisdier'],['Kattensnoepjes','Huisdier'],['Natvoer','Huisdier'],
['Conditioner','Persoonlijke verzorging'],['Deodorant','Persoonlijke verzorging'],['Douchegel','Persoonlijke verzorging'],['Excedrin','Persoonlijke verzorging'],['Inlegkruisjes','Persoonlijke verzorging'],['Maandverband/tampons','Persoonlijke verzorging'],['Paracetamol','Persoonlijke verzorging'],['Pleisters','Persoonlijke verzorging'],['Scheerproducten','Persoonlijke verzorging'],['Shampoo','Persoonlijke verzorging'],['Tandpasta','Persoonlijke verzorging'],
['Aluminiumfolie','Keukenbenodigdheden'],['Bakpapier','Keukenbenodigdheden'],['Boterhamzakjes','Keukenbenodigdheden'],['Diepvrieszakjes','Keukenbenodigdheden'],['Extra plastic bakjes','Keukenbenodigdheden'],['Vershoudfolie','Keukenbenodigdheden'],
['Bitterballen','Diepvries'],['Friet','Diepvries'],['Frikandellen','Diepvries'],['Kroketten','Diepvries'],['(GV) Snacks','Diepvries']
];
const seed = rawSeed.map((r,i)=>({id:i+1,name:r[0],category:r[1],quantity:r[2]||'',unit:r[3]||'',store:r[4]||'',memo:r[5]||'',status:'In huis',shopping:false,done:false}));
let stores = JSON.parse(localStorage.getItem('household-stores') || 'null') || [...DEFAULT_STORES];
let stockLocations = JSON.parse(localStorage.getItem('household-stock-locations') || 'null') || [...DEFAULT_STOCK_LOCATIONS];
stockLocations = [...new Set(stockLocations.map(v => String(v || '').trim()).filter(Boolean))];
if (!stockLocations.length) stockLocations = [...DEFAULT_STOCK_LOCATIONS];
let categories = JSON.parse(localStorage.getItem('household-categories') || 'null') || [...DEFAULT_CATEGORIES];
if (!categories.includes('Overig')) categories.push('Overig');
categories = categories.filter(x => x !== 'Overig').concat('Overig');

// Explicit weekly membership; legacy automatic classifications are not consent.
function isWeeklyStock(p){return !p.temporary&&!p.stockExcluded&&p.stockRole!=='hidden'&&(typeof p.weeklyStock==='boolean'?p.weeklyStock:p.stockRole==='standard'&&STANDARD_STOCK_NAMES.has(normalizeStockName(p.name)));}
window.hcSetWeeklyStock=function(id,checked){
 const p=products.find(x=>String(x.id)===String(id));if(!p)return;
 p.weeklyStock=Boolean(checked);p.stockRole=checked?'standard':'meal';
 if(checked){p.stockExcluded=false;p.temporary=false;}
 save();
};
// Boodschappenbehoeften zijn onafhankelijk van elkaar. Oude lijstregels
// hebben geen herkomst; behandel ze voorzichtig als handmatig.
function hc1476Needs(p, manual, auto) {
  const before=Boolean(p.shopping);
  p.shoppingManual=manual===undefined?(p.shoppingManual===undefined?before:Boolean(p.shoppingManual)):Boolean(manual);
  p.shoppingAutoStock=auto===undefined?Boolean(p.shoppingAutoStock):Boolean(auto);
  p.shopping=p.shoppingManual||p.shoppingAutoStock;
  if(before!==p.shopping)p.done=false;
  return p;
}
function hc1476StockNeed(p){
  return hc1476Needs(p,undefined,isWeeklyStock(p)&&p.status==='Niet in huis');
}
function hc1476Type(p){
  if(p.temporary)return 'temporary';
  return (typeof p.weeklyStock==='boolean'?p.weeklyStock:isWeeklyStock({...p,stockExcluded:false}))?'standard':'meal';
}
function hc1476ReconcileProducts(items,previous){
  const byId=new Map(previous.map(p=>[String(p.id),p]));
  items.forEach(p=>{
    const before=byId.get(String(p.id));
    if(p.shoppingManual===undefined&&p.shoppingAutoStock===undefined)hc1476Needs(p);
    else if(Boolean(p.shopping)!==Boolean(p.shoppingManual||p.shoppingAutoStock))hc1476Needs(p,Boolean(p.shopping),false);
    if(!before||['status','weeklyStock','stockRole','temporary','stockExcluded','stockCheckedAt'].some(k=>before[k]!==p[k]))hc1476StockNeed(p);
  });
}
function migrateProduct(x) {
  const product = {...x};

  if (product.quantity === undefined) {
    const oldAmount = String(product.amount || '').trim();
    const match = oldAmount.match(/^([\d.,]+)\s*(.*)$/);
    if (match) {
      product.quantity = match[1];
      product.unit = product.unit || match[2] || '';
    } else {
      product.quantity = oldAmount;
      product.unit = product.unit || '';
    }
  }

  product.quantity = String(product.quantity || '');
  product.unit = String(product.unit || '');
  product.packageSize = String(product.packageSize || '');
  product.packageUnit = String(product.packageUnit || '');
  product.memo = String(product.memo || '');
  product.store = String(product.store || '');
  product.category = String(product.category || '');
  const oldStatus = product.status;
  product.status = ({'Voldoende':'In huis','Aanvullen':'Niet in huis','Op':'Niet in huis','Kopen':'Niet in huis'}[oldStatus] || oldStatus || (product.stockRole === 'hidden' || product.temporary ? 'Niet in huis' : 'In huis'));
  if (!['In huis','Niet in huis'].includes(product.status)) product.status = 'In huis';
  product.shopping = Boolean(product.shopping || oldStatus === 'Op' || oldStatus === 'Kopen');
  product.done = Boolean(product.done);
  hc1476Needs(product);
  product.buyDirectWhenOut = Boolean(product.buyDirectWhenOut);
  product.temporary = Boolean(product.temporary);
  product.stockExcluded = Boolean(product.stockExcluded);
  product.cloudPending = Boolean(product.cloudPending);
  product.shoppingUpdatedAt = Number(product.shoppingUpdatedAt) || 0;
  product.aliases = Array.isArray(product.aliases) ? [...new Set(product.aliases.map(v => String(v || '').trim()).filter(Boolean))] : [];
  product.stockLocation = String(product.stockLocation || '');
  if (!['standard','meal','hidden'].includes(product.stockRole)) {
    product.stockRole = defaultStockRole(product);
  }
  if(typeof product.weeklyStock!=='boolean')product.weeklyStock=isWeeklyStock({...product,stockExcluded:false});
  if (!['week','month','work','rare'].includes(product.checkCycle)) {
    product.checkCycle = product.category === 'Kruiden' || product.category === 'Bakproducten' ? 'rare' : (product.category === 'Bewaarproducten (voorraad)' ? 'month' : 'week');
  }

  delete product.amount;
  return product;
}

let products = (JSON.parse(localStorage.getItem('household-products-v2') || 'null') || seed).map(migrateProduct);
// Voeg ontbrekende regels uit de oude PTE-controlelijst éénmalig terug toe. Bestaande producten blijven onaangetast.
if (!localStorage.getItem('hc-standard-stock-pte-v1')) {
  const existingNames = new Set(products.map(p=>normalizeStockName(p.name)));
  let nextId = Math.max(0,...products.map(p=>Number(p.id)||0)) + 1;
  STANDARD_STOCK_LAYOUT.forEach(([category,names])=>names.forEach(name=>{
    if(existingNames.has(normalizeStockName(name))) return;
    products.push(migrateProduct({id:nextId++,name,category,quantity:'',unit:'',store:'',memo:'',status:'In huis',shopping:false,done:false,stockRole:'standard'}));
  }));
  localStorage.setItem('hc-standard-stock-pte-v1','1');
  localStorage.setItem('household-products-v2', JSON.stringify(products));
}
stockLocations = [...new Set([...stockLocations, ...products.map(product => String(product.stockLocation || '').trim()).filter(Boolean)])];

function normalizedProductName(value) {
  return String(value || '').trim().toLocaleLowerCase('nl-NL').replace(/\s+/g,' ');
}
function dedupeProductsByName(items) {
  const byName = new Map();
  const withoutName = [];
  for (const item of items || []) {
    const product = migrateProduct(item);
    const key = normalizedProductName(product.name);
    if (!key) { withoutName.push(product); continue; }
    const current = byName.get(key);
    if (!current) { byName.set(key, product); continue; }
    const currentTime = Math.max(Number(current.inventoryUpdatedAt)||0, Number(current.shoppingUpdatedAt)||0);
    const productTime = Math.max(Number(product.inventoryUpdatedAt)||0, Number(product.shoppingUpdatedAt)||0);
    const newer = productTime > currentTime ? product : current;
    const older = newer === product ? current : product;
    byName.set(key, migrateProduct({
      ...older,
      ...newer,
      shopping: Boolean(current.shopping || product.shopping),
      shoppingManual: Boolean(current.shoppingManual || product.shoppingManual),
      shoppingAutoStock: Boolean(current.shoppingAutoStock || product.shoppingAutoStock),
      done: Boolean((newer.shopping ? newer.done : false)),
      temporary: Boolean(current.temporary && product.temporary),
      inventoryUpdatedAt: Math.max(Number(current.inventoryUpdatedAt)||0, Number(product.inventoryUpdatedAt)||0),
      shoppingUpdatedAt: Math.max(Number(current.shoppingUpdatedAt)||0, Number(product.shoppingUpdatedAt)||0)
    }));
  }
  return [...byName.values(), ...withoutName];
}

// Exact dezelfde productnaam hoort maar één voorraadregel te hebben.
// Ruim oude lokale dubbelen direct op; Firebase ruimt dubbele cloud-id's daarna op.
products = dedupeProductsByName(products);
localStorage.setItem('household-products-v2', JSON.stringify(products));

function findExistingProductByName(name, excludeId = 0) {
  const key = normalizedProductName(name);
  if (!key) return null;
  return products.find(product => String(product.id) !== String(excludeId || 0) && normalizedProductName(product.name) === key) || null;
}
window.findExistingHuizeChaosProductByName = name => findExistingProductByName(name);

// V1.3.116: voeg de uitgebreide kruidendatabase éénmalig toe aan bestaande voorraden.
// Bestaande producten blijven leidend: status, hoeveelheid, winkel en memo worden nooit overschreven.
(function migrateCompleteHerbDatabase() {
  const migrationKey = 'household-migration-complete-herbs-v1377';
  if (localStorage.getItem(migrationKey) === 'done') return;

  const herbSeed = seed.filter(product => product.category === 'Kruiden');
  const existingNames = new Set(products.map(product => String(product.name || '').trim().toLocaleLowerCase('nl-NL')));
  let nextId = Math.max(0, ...products.map(product => Number(product.id) || 0)) + 1;

  herbSeed.forEach(herb => {
    const key = String(herb.name || '').trim().toLocaleLowerCase('nl-NL');
    if (!key || existingNames.has(key)) return;
    products.push({
      ...herb,
      id: nextId++,
      status: 'In huis',
      shopping: false,
      done: false
    });
    existingNames.add(key);
  });

  localStorage.setItem('household-products-v2', JSON.stringify(products));
  localStorage.setItem(migrationKey, 'done');
})();
const wideDesktop=window.matchMedia('(min-width:851px)').matches;
const hc1473ShoppingParams = new URLSearchParams(location.search);
const requestedPage = hc1473ShoppingParams.get('page') || (hc1473ShoppingParams.has('hcresume') ? sessionStorage.getItem('hc-household-page-session') : null);
let page = ['list','stock','hutsel','insight','manage'].includes(requestedPage) ? requestedPage : 'list';
let group = localStorage.getItem('household-group') || 'store';

const $ = selector => document.querySelector(selector);
let content;
let search;
let pendingProductDelete = null;

function inventoryComparable(product = {}) {
  const copy = { ...product };
  ['shopping','shoppingManual','shoppingAutoStock','done','cloudPending','cloudId','cloudSource','cloudAddedBy','cloudAddedByName','inventoryUpdatedAt','shoppingUpdatedAt'].forEach(key => delete copy[key]);
  return JSON.stringify(copy);
}

function stampChangedInventoryProducts() {
  let previous = [];
  try { previous = JSON.parse(localStorage.getItem('household-products-v2') || '[]') || []; } catch (_) {}
  const previousById = new Map(previous.map(product => [String(product.id), product]));
  const now = Date.now();
  products.forEach(product => {
    if (product.temporary) return;
    const before = previousById.get(String(product.id));
    if (!before || inventoryComparable(before) !== inventoryComparable(product)) {
      product.inventoryUpdatedAt = Math.max(now, Number(product.inventoryUpdatedAt) || 0);
    }
  });
}

function shoppingComparable(product = {}) {
  return JSON.stringify({
    name:String(product.name||''), quantity:String(product.quantity||''), unit:String(product.unit||''),
    store:String(product.store||''), category:String(product.category||''), memo:String(product.memo||''),
    shopping:Boolean(product.shopping), shoppingManual:Boolean(product.shoppingManual), shoppingAutoStock:Boolean(product.shoppingAutoStock), done:Boolean(product.done), temporary:Boolean(product.temporary)
  });
}

function stampChangedShoppingProducts() {
  let previous = [];
  try { previous = JSON.parse(localStorage.getItem('household-products-v2') || '[]') || []; } catch (_) {}
  const previousById = new Map(previous.map(product => [String(product.id), product]));
  const now = Date.now();
  products.forEach(product => {
    const before = previousById.get(String(product.id));
    if (!before || shoppingComparable(before) !== shoppingComparable(product)) {
      product.shoppingUpdatedAt = Math.max(now, Number(product.shoppingUpdatedAt) || 0);
      if(product.cloudId)product.cloudPending=true;
    }
  });
}

function save() {
  let previous=[];try{previous=JSON.parse(localStorage.getItem('household-products-v2')||'[]')||[]}catch(_){}
  hc1476ReconcileProducts(products,previous);
  stampChangedInventoryProducts();
  stampChangedShoppingProducts();
  localStorage.setItem('household-products-v2', JSON.stringify(products));
  localStorage.setItem('household-stores', JSON.stringify(stores));
  localStorage.setItem('household-categories', JSON.stringify(categories));
  localStorage.setItem('household-stock-locations', JSON.stringify(stockLocations));
  const status = document.getElementById('syncStatus');
  // Toon alleen een synchronisatiewachtrij wanneer er echt een aangemelde
  // cloudsessie is. Anders kon mobiel na lokaal opslaan ten onrechte
  // 'Wacht op synchronisatie…' tonen terwijl de gebruiker nog moest inloggen.
  if (status && window.huizeChaosAuthState === 'signed-in') {
    status.textContent = 'Wacht op synchronisatie…';
    status.className = 'sync-status';
  }
  window.dispatchEvent(new Event('huize-chaos-products-changed'));
  window.scheduleCloudSync?.();
}

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[char]));
}

function sortProducts(a, b) {
  return a.name.localeCompare(b.name, 'nl', {sensitivity:'base'});
}

function quantityText(x) {
  const base = [x.quantity, x.unit].filter(Boolean).join(' ');
  const packaged = x.packageSize && x.packageUnit && /^(pakje|pak|zakje|zak|fles|blik|pot|doos|bakje)$/i.test(String(x.unit||''));
  return packaged ? `${base} · ${x.packageSize} ${x.packageUnit} per verpakking` : base;
}

function meta(x) {
  return [quantityText(x), x.store]
    .filter(Boolean)
    .map(esc)
    .join(' · ');
}

function memoHtml(x) {
  return x.memo ? `<div class="memo">${esc(x.memo)}</div>` : '';
}

function groups(items, key) {
  const grouped = {};
  items.forEach(x => {
    const name = x[key] || 'Overig';
    (grouped[name] ??= []).push(x);
  });

  let keys = Object.keys(grouped);
  if (key === 'store') {
    keys.sort((a,b) =>
      (stores.indexOf(a) < 0 ? 999 : stores.indexOf(a)) -
      (stores.indexOf(b) < 0 ? 999 : stores.indexOf(b)) ||
      a.localeCompare(b, 'nl')
    );
  } else {
    keys.sort((a,b) => {
      if (a === 'Overig') return 1;
      if (b === 'Overig') return -1;
      const ai = categories.indexOf(a);
      const bi = categories.indexOf(b);
      return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi) || a.localeCompare(b,'nl');
    });
  }

  return keys.map(keyName => [keyName, grouped[keyName].sort(sortProducts)]);
}

function drawGrouped(arr, key, row) {
  if (!arr.length) {
    content.innerHTML = '<div class="empty">Geen producten gevonden.</div>';
    return;
  }

  content.innerHTML = groups(arr, key)
    .map(([groupName, items]) => `<h2 class="section">${esc(groupName)}</h2>${items.map(row).join('')}`)
    .join('');
}

function refreshCats() {
  const box = $('#categorySuggestions');
  if (!box) return;
  box.innerHTML = '';
  box.hidden = true;
}

function renderCategorySuggestions(query='') {
  const box = $('#categorySuggestions');
  if (!box) return;
  const q = String(query || '').trim().toLowerCase();
  const matches = categories
    .filter(Boolean)
    .filter(x => !q || String(x).toLowerCase().includes(q));
  box.innerHTML = matches.map(x => `<button type="button" class="category-suggestion" role="option" data-category-choice="${esc(x)}">${esc(x)}</button>`).join('');
  box.hidden = !matches.length;
  box.querySelectorAll('[data-category-choice]').forEach(button => {
    button.onclick = () => {
      const input = $('#category');
      input.value = button.dataset.categoryChoice || '';
      box.hidden = true;
      input.blur();
    };
  });
}

// V1.3.152 - één geschiedenislaag voor alle schermen en modals in Boodschappen.
// Hierdoor sluit de Android/browser-terugknop eerst het huidige venster en pas daarna de pagina.
let huizeChaosHistoryState = history.state || {};
function openHuizeChaosOverlay(name, element) {
  if (!element) return;
  element.dataset.hcOverlay = name;
  if (history.state?.hcOverlay !== name) {
    const nextState = {...history.state, hcPage: page, hcOverlay: name};
    history.pushState(nextState, '', location.href);
    huizeChaosHistoryState = nextState;
  }
  if (element.tagName === 'DIALOG') {
    if (!element.open) element.showModal();
  } else {
    element.classList.add('open');
    element.setAttribute('aria-hidden', 'false');
  }
  // V1.4.8 - open schermen neutraal: geen invoerveld krijgt automatisch focus.
  element.setAttribute('tabindex', '-1');
  try { element.focus({preventScroll:true}); } catch (_) { element.focus(); }
}
function closeHuizeChaosOverlayDirect(name, element = null) {
  const targets = element ? [element] : [...document.querySelectorAll(`[data-hc-overlay="${CSS.escape(name)}"]`)];
  targets.forEach(target => {
    if (!target) return;
    if (target.tagName === 'DIALOG') {
      if (target.open) target.close();
    } else {
      target.classList.remove('open');
      target.setAttribute('aria-hidden', 'true');
    }
  });
}
function closeHuizeChaosOverlay(name, element) {
  if (!element) return;
  if ((element.classList.contains('open') || element.open) && history.state?.hcOverlay === name) {
    history.back();
    return;
  }
  closeHuizeChaosOverlayDirect(name, element);
}
window.openHuizeChaosOverlay = openHuizeChaosOverlay;
window.closeHuizeChaosOverlay = closeHuizeChaosOverlay;
window.closeHuizeChaosOverlayDirect = closeHuizeChaosOverlayDirect;
window.pushHuizeChaosState = patch => {
  const nextState={...history.state,hcPage:page,hcOverlay:'',hcInsightCategory:'',...(patch||{})};
  history.pushState(nextState,'',location.href);
  huizeChaosHistoryState=nextState;
  return nextState;
};

function openModal(x = null, prefillName = '') {
  $('#store').innerHTML = '<option value="">Geen</option>' + stores.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
  refreshStockLocationSelect();
  $('#modalTitle').textContent = x ? 'Product wijzigen' : 'Product toevoegen';
  $('#editId').value = x?.id || '';
  $('#productName').value = x?.name || prefillName || '';
  $('#quantity').value = x?.quantity || '';
  if(x?.unit&&!Array.from($('#unit').options).some(o=>o.value===x.unit))$('#unit').add(new Option(x.unit,x.unit));
  $('#unit').value = x?.unit || '';
  $('#packageSize').value = x?.packageSize || '';
  if(x?.packageUnit&&!Array.from($('#packageUnit').options).some(o=>o.value===x.packageUnit))$('#packageUnit').add(new Option(x.packageUnit,x.packageUnit));
  $('#packageUnit').value = x?.packageUnit || '';
  if(x?.store&&!Array.from($('#store').options).some(o=>o.value===x.store))$('#store').add(new Option(x.store,x.store));
  $('#store').value = x?.store || '';
  $('#category').value = x?.category || '';
  $('#memo').value = x?.memo || '';
  $('#stockLocation').value = x?.stockLocation || '';
  $('#checkCycle').value = x?.checkCycle || (x?.category === 'Kruiden' || x?.category === 'Bakproducten' ? 'rare' : (x?.category === 'Bewaarproducten (voorraad)' ? 'month' : 'week'));
  $('#stockRole').value = x ? hc1476Type(x) : page==='list'?'temporary':'meal';
  $('#stockRole').querySelector('[value="temporary"]').disabled=Boolean(x&&!x.temporary);
  $('#stockStatus').value = x?.status || (page==='list'?'Niet in huis':'In huis');
  updatePackageSizeFields();
  $('#buyDirectWhenOut').checked = Boolean(x?.buyDirectWhenOut);
  $('#hc1476ProductExtra').open=false;
  $('#stockDetailBuy').checked = Boolean(x?.shoppingManual ?? x?.shopping);
  const deleteFromProduct = $('#deleteFromProduct');
  deleteFromProduct.hidden = !(x && !x.temporary);
  deleteFromProduct.dataset.productId = x?.id || '';
  const stockDetails = $('#hc1474StockDetails');
  const showStockDetails = Boolean(x && !x.temporary && !x.stockExcluded && x.stockRole!=='hidden');
  stockDetails.hidden = !showStockDetails;
  hc1476UpdateFormType();
  const checkDetail=$('#stockConfirmDetail');
  checkDetail.dataset.stockCheck=showStockDetails?String(x.id):'';
  checkDetail.textContent=showStockDetails&&stockCheckTime(x)?'Gecontroleerd op '+stockCheckLabel(x):'Gecontroleerd markeren';
  $('#stockRemoveDetail').dataset.productId=showStockDetails?String(x.id):'';
  const stockRecipeWrap = $('#stockRecipeSuggestionWrap');
  const stockRecipeSuggestions = $('#stockRecipeSuggestions');
  const showRecipeSuggestions = Boolean(x && !x.temporary && String(x.name||'').trim());
  if (stockRecipeWrap) stockRecipeWrap.hidden = !showRecipeSuggestions;
  if (stockRecipeSuggestions) {
    stockRecipeSuggestions.onclick = showRecipeSuggestions ? (() => {
      const params = new URLSearchParams({ ingredient: String(x.name||'').trim(), stockProductId: String(x.id||''), hcnav: '1' });
      window.location.href = `../recepten/?${params.toString()}`;
    }) : null;
  }
  openHuizeChaosOverlay('product-edit', $('#modal'));
  const categoryInput = $('#category');
  const categorySuggestions = $('#categorySuggestions');
  categoryInput.onfocus = () => {
    categoryInput.select();
    renderCategorySuggestions(categoryInput.value);
  };
  categoryInput.onclick = () => {
    categoryInput.select();
    renderCategorySuggestions(categoryInput.value);
  };
  categoryInput.oninput = () => renderCategorySuggestions(categoryInput.value);
  categoryInput.onblur = () => setTimeout(() => {
    if (categorySuggestions) categorySuggestions.hidden = true;
  }, 120);
  $('#clearCategory').onclick = () => {
    categoryInput.value = '';
    categoryInput.focus();
    renderCategorySuggestions('');
  };
}

function closeModal() {
  closeHuizeChaosOverlay('product-edit', $('#modal'));
}

function accordion(title, key, inner) {
  return `<section class="accordion ${openManageSection === key ? 'open' : ''}">
    <button class="accordion-head" type="button" onclick="toggleManageSection('${key}')">
      <span>${title}</span><span class="chevron">⌄</span>
    </button>
    <div class="accordion-body">${inner}</div>
  </section>`;
}

let openManageSection = localStorage.getItem('household-manage-section') || '';
let manageSelectMode = false;
let manageSelectedProducts = new Set();
let manageBulkMessage = '';
let manageCategoryFilter = '';
let manageLocationFilter = '';
window.toggleManageSection = key => {
  openManageSection = openManageSection === key ? '' : key;
  localStorage.setItem('household-manage-section', openManageSection);
  render();
};

function categoryRows() {
  return categories.map((c,i)=>`<div class="manage-row category-order" draggable="${c !== 'Overig'}" data-category="${esc(c)}">
    <button class="drag-handle" type="button" aria-label="Sleep ${esc(c)}" title="Slepen">☰</button>
    <span>${esc(c)}</span>
    ${c !== 'Overig' ? `<button onclick="moveCategory(${i},-1)" ${i===0?'disabled':''} aria-label="Omhoog">↑</button><button onclick="moveCategory(${i},1)" ${i===categories.length-2?'disabled':''} aria-label="Omlaag">↓</button>` : ''}
    <button onclick="renameCategory('${encodeURIComponent(c)}')">Wijzig</button>
    <button onclick="deleteCategory('${encodeURIComponent(c)}')">Verwijder</button>
  </div>`).join('');
}

window.moveCategory = (index, direction) => {
  if (categories[index] === 'Overig') return;
  const overigIndex = categories.indexOf('Overig');
  const target = index + direction;
  if (target < 0 || target >= categories.length || target === overigIndex) return;
  [categories[index], categories[target]] = [categories[target], categories[index]];
  save(); render();
};

function bindCategoryDrag() {
  document.querySelectorAll('.category-order[draggable="true"]').forEach(row => {
    row.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', row.dataset.category); row.classList.add('dragging'); });
    row.addEventListener('dragend', () => row.classList.remove('dragging'));
    row.addEventListener('dragover', e => e.preventDefault());
    row.addEventListener('drop', e => {
      e.preventDefault();
      const from = e.dataTransfer.getData('text/plain');
      const to = row.dataset.category;
      if (!from || !to || from === to || to === 'Overig') return;
      const fi = categories.indexOf(from), ti = categories.indexOf(to);
      if (fi < 0 || ti < 0) return;
      categories.splice(fi,1);
      categories.splice(categories.indexOf(to),0,from);
      if (categories.includes('Overig')) categories = categories.filter(x=>x!=='Overig').concat('Overig');
      save(); render();
    });
  });
}

function refreshStockLocationSelect() {
  const select = document.getElementById('stockLocation');
  if (!select) return;
  const current = select.value;
  select.innerHTML = stockLocationOptions(current, true);
  if ([...select.options].some(option => option.value === current)) select.value = current;
}

function stockLocationOptions(selected = '', includeUnset = true) {
  const first = includeUnset ? `<option value="">Niet ingesteld</option>` : '';
  return first + stockLocations.map(location => `<option value="${esc(location)}" ${String(selected||'') === location ? 'selected' : ''}>${esc(location)}</option>`).join('');
}

function checkCycleOptions(selected = '') {
  const labels = [['week','Weekcheck'],['month','Maandcheck'],['rare','Zelden checken'],['work','Alleen meenemen bij ‘Wat kan ik maken?’']];
  return labels.map(([value,label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('');
}

function manageBulkToolbar() {
  const selectedCount = manageSelectedProducts.size;
  const hasManageSelection = selectedCount >= 1;
  if (!manageSelectMode) {
    return `<div class="manage-bulk-start"><button type="button" class="small manage-select-button" onclick="toggleManageSelectionMode()">Selecteren</button><span>Selecteer, wijzig of verwijder meerdere producten</span></div>`;
  }
  return `<div class="manage-bulk-toolbar">
    <div class="manage-bulk-top">
      <strong>${selectedCount} geselecteerd</strong>
      <button type="button" class="small" onclick="toggleManageSelectionMode()">Klaar</button>
    </div>
    <div class="manage-bulk-filter">
      <label>Categorie
        <select onchange="setManageCategoryFilter(this.value)">
          <option value="">Alle categorieën</option>
          ${categories.map(category => `<option value="${esc(category)}" ${manageCategoryFilter === category ? 'selected' : ''}>${esc(category)}</option>`).join('')}
        </select>
      </label>
      <label>Vaste plek
        <select onchange="setManageLocationFilter(this.value)">
          <option value="">Alle vaste plekken</option>
          ${stockLocations.map(location => `<option value="${esc(location)}" ${manageLocationFilter === location ? 'selected' : ''}>${esc(location)}</option>`).join('')}
        </select>
      </label>
    </div>
    <div class="manage-bulk-selection-actions">
      <button type="button" class="small" onclick="selectAllVisibleManageProducts()">Alles selecteren</button>
      <button type="button" class="small" onclick="deselectAllManageProducts()" ${hasManageSelection ? '' : 'disabled'}>Alles deselecteren</button>
    </div>
    ${hasManageSelection ? `<div class="manage-bulk-message">Wijzig ${selectedCount} geselecteerd product${selectedCount === 1 ? '' : 'en'}; je keuze wordt pas na bevestiging opgeslagen.</div>` : `<div class="manage-bulk-message">Selecteer minimaal 1 product. Kies daarna Categorie of Vaste plek; de keuze wordt pas na bevestiging opgeslagen.</div>`}
    <div class="manage-bulk-actions">
      <label>Categorie
        <div class="manage-bulk-field-row">
          <select id="manageBulkCategory" ${hasManageSelection ? '' : 'disabled'}>
            <option value="">Kies categorie…</option>
            ${categories.map(category => `<option value="${esc(category)}">${esc(category)}</option>`).join('')}
          </select>
        </div>
      </label>
      <label>Vaste plek
        <div class="manage-bulk-field-row">
          <select id="manageBulkLocation" ${hasManageSelection ? '' : 'disabled'}>
            <option value="">Kies vaste plek…</option>
            ${stockLocations.map(location => `<option value="${esc(location)}">${esc(location)}</option>`).join('')}
          </select>
        </div>
      </label>
      <label hidden>Controleren bij
        <div class="manage-bulk-field-row">
          <select id="manageBulkCheckCycle" ${hasManageSelection ? '' : 'disabled'}>
            <option value="">Kies checkmoment…</option>
            <option value="week">Weekcheck</option>
            <option value="month">Maandcheck</option>
            <option value="rare">Zelden checken</option>
            <option value="work">Alleen meenemen bij ‘Wat kan ik maken?’</option>
          </select>
        </div>
      </label>
    </div>
    <div class="manage-bulk-selection-actions">
      <button type="button" class="small" ${hasManageSelection ? '' : 'disabled'} onclick="deleteSelectedManageProducts()">Geselecteerde producten verwijderen (${selectedCount})</button>
    </div>
    ${manageBulkMessage ? `<div class="manage-bulk-message">${esc(manageBulkMessage)}</div>` : ''}
  </div>`;
}

window.toggleManageSelectionMode = () => {
  const opening = !manageSelectMode;
  manageSelectMode = opening;
  // Iedere nieuwe selectieronde begint bewust leeg. Nooit automatisch producten aanvinken.
  manageSelectedProducts.clear();
  manageBulkMessage = '';
  manageCategoryFilter = '';
  manageLocationFilter = '';
  if (manageSelectMode) {
    openManageSection = 'products';
    localStorage.setItem('household-manage-section', openManageSection);
  }
  render();
};
window.toggleManageProductSelection = (id, checked) => {
  const key = String(id);
  if (checked) manageSelectedProducts.add(key); else manageSelectedProducts.delete(key);
  manageBulkMessage = '';
  render();
};
window.selectAllVisibleManageProducts = () => {
  document.querySelectorAll('.manage-product-select input[data-manage-product-id]').forEach(input => {
    manageSelectedProducts.add(String(input.dataset.manageProductId));
  });
  manageBulkMessage = '';
  render();
};
window.deselectAllManageProducts = () => {
  manageSelectedProducts.clear();
  manageBulkMessage = '';
  render();
};
window.setManageCategoryFilter = value => {
  manageCategoryFilter = String(value || '');
  manageBulkMessage = '';
  render();
};
window.setManageLocationFilter = value => {
  manageLocationFilter = String(value || '');
  manageBulkMessage = '';
  render();
};
function confirmBulkUpdate(kind, value) {
  const count = manageSelectedProducts.size;
  return count > 0 && confirm(`Je gaat ${kind} van ${count} geselecteerde producten wijzigen naar "${value}".\n\nWil je deze wijziging toepassen?`);
}
window.deleteSelectedManageProducts = () => {
  const ids = new Set(manageSelectedProducts);
  const count = products.filter(product => ids.has(String(product.id))).length;
  if (!count) return;
  if (!confirm(`LET OP: Je gaat ${count} geselecteerde producten definitief verwijderen uit Voorraad en Beheer.\n\nMaak eerst een voorraadexport als reservekopie.\n\nDoorgaan?`)) return;
  if (!confirm(`Laatste bevestiging: echt ${count} producten verwijderen? Dit kan niet ongedaan worden gemaakt.`)) return;
  products.forEach(product => { if (ids.has(String(product.id))) window.markInventoryProductDeleted?.(product.id); });
  products = products.filter(product => !ids.has(String(product.id)));
  manageSelectedProducts.clear();
  manageBulkMessage = `${count} producten verwijderd.`;
  save(); render();
};
window.clearEntireInventory = () => {
  const count = products.length;
  if (!count) { alert('De productlijst is al leeg.'); return; }
  if (!confirm(`LET OP: Je gaat ALLE ${count} producten wissen, ook huishoudproducten, diepvriesproducten en boodschappenproducten.\n\nRecepten, instellingen en andere HC-modules blijven bestaan. Maak eerst een voorraadexport!\n\nWil je verder?`)) return;
  const typed = prompt(`Typ WISSEN om alle ${count} producten definitief te verwijderen:`);
  if (typed !== 'WISSEN') { alert('Wissen geannuleerd.'); return; }
  if (!confirm(`Definitieve bevestiging: ${count} producten verwijderen?`)) return;
  products.forEach(product => window.markInventoryProductDeleted?.(product.id));
  products = [];
  manageSelectedProducts.clear();
  manageBulkMessage = '';
  save(); render();
  alert('De productlijst is leeggemaakt. Controleer de synchronisatie voordat je importeert.');
};
window.applyManageBulkCategory = value => {
  if (!value || !confirmBulkUpdate('de categorie', value)) return;
  products.forEach(product => {
    if (manageSelectedProducts.has(String(product.id))) product.category = value;
  });
  manageBulkMessage = `Categorie ingesteld op ${value} voor ${manageSelectedProducts.size} product${manageSelectedProducts.size === 1 ? '' : 'en'}.`;
  save();
  render();
};
window.applyManageBulkLocation = value => {
  if (!value || !confirmBulkUpdate('de vaste plek', value)) return;
  products.forEach(product => {
    if (manageSelectedProducts.has(String(product.id))) product.stockLocation = value;
  });
  manageBulkMessage = `Vaste plek ingesteld op ${value} voor ${manageSelectedProducts.size} product${manageSelectedProducts.size === 1 ? '' : 'en'}.`;
  save();
  render();
};
window.applyManageBulkCheckCycle = value => {
  if (!value || !confirmBulkUpdate('het checkmoment', value)) return;
  const labels = {week:'Weekcheck',month:'Maandcheck',rare:'Zelden checken',work:'Alleen meenemen bij ‘Wat kan ik maken?’'};
  products.forEach(product => {
    if (manageSelectedProducts.has(String(product.id))) product.checkCycle = value;
  });
  manageBulkMessage = `${labels[value] || value} ingesteld voor ${manageSelectedProducts.size} product${manageSelectedProducts.size === 1 ? '' : 'en'}.`;
  save();
  render();
};

function handleManageBulkChange(event) {
  const select = event.target;
  if (!(select instanceof HTMLSelectElement) || !content?.contains(select)) return;
  if (!manageSelectedProducts.size) return;

  const value = select.value || '';
  if (!value) return;

  if (select.id === 'manageBulkCategory') {
    window.applyManageBulkCategory(value);
    return;
  }
  if (select.id === 'manageBulkLocation') {
    window.applyManageBulkLocation(value);
    return;
  }
  if (select.id === 'manageBulkCheckCycle') {
    window.applyManageBulkCheckCycle(value);
  }
}

window.updateManageProductLocation = (id, value) => {
  const product = products.find(x => Number(x.id) === Number(id));
  if (!product) return;
  product.stockLocation = String(value || '');
  save();
  render();
};
window.updateManageProductCheckCycle = (id, value) => {
  if (!['week','month','rare','work'].includes(value)) return;
  const product = products.find(x => Number(x.id) === Number(id));
  if (!product) return;
  product.checkCycle = value;
  save();
  render();
};

function stockLocationRows() {
  return `<div class="manage-add"><input id="newStockLocation" placeholder="Nieuwe vaste plek"><button onclick="addStockLocation()">+</button></div>` +
    `<div class="location-order-help">Sleep via ≡ om de volgorde aan te passen. Met de pijlen kan het ook.</div>` +
    stockLocations.map((location,index) => {
      const count = products.filter(product => product.stockLocation === location).length;
      const encoded=encodeURIComponent(location);
      return `<div class="manage-row location-sort-row" data-location-order="${esc(location)}">
        <span class="location-drag" role="button" tabindex="0" aria-label="Sleep ${esc(location)}" title="Verschuif locatie">≡</span>
        <span class="location-sort-name">${esc(location)} <small>(${count})</small></span>
        <button type="button" class="location-move" aria-label="${esc(location)} omhoog" ${index===0?'disabled':''} onclick="moveStockLocation('${encoded}',-1)">↑</button>
        <button type="button" class="location-move" aria-label="${esc(location)} omlaag" ${index===stockLocations.length-1?'disabled':''} onclick="moveStockLocation('${encoded}',1)">↓</button>
        <button onclick="renameStockLocation('${encoded}')">Wijzig</button><button onclick="deleteStockLocation('${encoded}')">Verwijder</button></div>`;
    }).join('');
}
window.moveStockLocation=(encoded,direction)=>{
  const name=decodeURIComponent(encoded),i=stockLocations.indexOf(name),j=i+direction;
  if(i<0||j<0||j>=stockLocations.length)return;
  [stockLocations[i],stockLocations[j]]=[stockLocations[j],stockLocations[i]];
  save();window.dispatchEvent(new Event('huize-chaos-locations-changed'));render();
};
// Pointer Events werken ook op een Android-telefoon; alleen in Beheer slepen.
let locationDragStart=null;
document.addEventListener('pointerdown',event=>{
  const handle=event.target.closest('.location-drag');if(!handle)return;
  locationDragStart={from:handle.closest('[data-location-order]')?.dataset.locationOrder,x:event.clientX,y:event.clientY};
});
document.addEventListener('pointerup',event=>{
  if(!locationDragStart)return;
  const start=locationDragStart;locationDragStart=null;
  if(Math.abs(event.clientY-start.y)<12)return;
  const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-location-order]');
  const from=stockLocations.indexOf(start.from),to=stockLocations.indexOf(target?.dataset.locationOrder);
  if(from<0||to<0||from===to)return;
  stockLocations.splice(to,0,stockLocations.splice(from,1)[0]);save();window.dispatchEvent(new Event('huize-chaos-locations-changed'));render();
});
document.addEventListener('pointercancel',()=>{locationDragStart=null});
window.addStockLocation = () => {
  const input = document.getElementById('newStockLocation');
  const value = String(input?.value || '').trim();
  if (!value || stockLocations.includes(value)) return;
  stockLocations.push(value);
  save();
  refreshStockLocationSelect();
  render();
};
window.renameStockLocation = encoded => {
  const oldName = decodeURIComponent(encoded);
  const value = prompt('Nieuwe naam voor vaste plek:', oldName)?.trim();
  if (!value || value === oldName) return;
  if (stockLocations.includes(value)) { alert('Deze vaste plek bestaat al.'); return; }
  products.forEach(product => { if (product.stockLocation === oldName) product.stockLocation = value; });
  stockLocations = stockLocations.map(location => location === oldName ? value : location);
  save();
  refreshStockLocationSelect();
  render();
};
window.deleteStockLocation = encoded => {
  const name = decodeURIComponent(encoded);
  const count = products.filter(product => product.stockLocation === name).length;
  const message = count
    ? `${name} verwijderen? Bij ${count} product${count === 1 ? '' : 'en'} wordt Vaste plek daarna 'Niet ingesteld'.`
    : `${name} verwijderen?`;
  if (!confirm(message)) return;
  products.forEach(product => { if (product.stockLocation === name) product.stockLocation = ''; });
  stockLocations = stockLocations.filter(location => location !== name);
  save();
  refreshStockLocationSelect();
  render();
};

// Handmatige gegevensoverdracht: export maakt een momentopname zonder wijzigingen.
window.exportVoorraad = () => {
  const payload = {format:'huize-chaos-voorraad',schema:1,exportedAt:new Date().toISOString(),
    products:products.map(x=>({...x})), stores:[...stores], categories:[...categories], stockLocations:[...stockLocations]};
  const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url;
  a.download='Huize-Chaos-Voorraad-'+new Date().toISOString().slice(0,10)+'.json';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
window.importVoorraad = async input => {
  const file=input.files?.[0]; if(!file)return;
  try {
    const data=JSON.parse(await file.text());
    if(data.format!=='huize-chaos-voorraad'||data.schema!==1||!Array.isArray(data.products)||
       !data.products.every(p=>p&&typeof p.name==='string'&&p.name.trim()&&p.id!==undefined)) throw Error('Geen geldig Huize Chaos voorraadbestand.');
    const incoming=data.products.map(migrateProduct);
    const currentIds=new Set(products.map(p=>String(p.id)));
    const existingById=new Map(products.map(p=>[String(p.id),p]));
    const newItems=incoming.filter(p=>!currentIds.has(String(p.id)));
    const changed=incoming.filter(p=>currentIds.has(String(p.id))&&JSON.stringify(existingById.get(String(p.id)))!==JSON.stringify(p));
    const ok=confirm(`Importbestand: ${incoming.length} producten.\n${newItems.length} nieuw, ${changed.length} bestaande producten met verschillen.\n\nBij doorgaan worden bestaande producten met hetzelfde ID vervangen. Maak eerst een export als reservekopie. Doorgaan?`);
    if(!ok)return;
    const merged=new Map(products.map(p=>[String(p.id),p]));
    incoming.forEach(p=>merged.set(String(p.id),p));
    products=[...merged.values()];
    if(Array.isArray(data.stockLocations)) stockLocations=[...new Set([...stockLocations,...data.stockLocations.filter(x=>typeof x==='string'&&x.trim())])];
    if(Array.isArray(data.categories)) categories=[...new Set([...categories,...data.categories.filter(x=>typeof x==='string'&&x.trim())])];
    if(Array.isArray(data.stores)) stores=[...new Set([...stores,...data.stores.filter(x=>typeof x==='string'&&x.trim())])];
    save();render();alert('Import verwerkt. Controleer de synchronisatiestatus.');
  } catch(err){alert('Import niet uitgevoerd: '+err.message)}
  finally{input.value=''}
};
function renderManage(arr) {
  const hasSearch = Boolean(search.value.trim());
  if (hasSearch) openManageSection = 'products';
  const categoryFiltered = manageSelectMode && manageCategoryFilter
    ? arr.filter(product => product.category === manageCategoryFilter)
    : arr;
  const locationFiltered = manageSelectMode && manageLocationFilter
    ? categoryFiltered.filter(product => String(product.stockLocation || '') === manageLocationFilter)
    : categoryFiltered;
  const sorted = locationFiltered.slice().sort(sortProducts);
  const productsHtml = sorted.length ? `<div class="hc147-stock-heading">Standaardvoorraad</div><div class="manage-product-list">${sorted.map(x => `
    <div class="item manage-product-item ${manageSelectedProducts.has(String(x.id)) ? 'selected' : ''}">
      ${manageSelectMode ? `<label class="manage-product-select"><input type="checkbox" autocomplete="off" data-manage-product-id="${esc(String(x.id))}" ${manageSelectedProducts.has(String(x.id)) ? 'checked' : ''} onchange="toggleManageProductSelection(this.dataset.manageProductId, this.checked)" aria-label="Selecteer ${esc(x.name)}"><span></span></label>` : ''}
      <div class="main"><div class="name">${esc(x.name)}</div>${meta(x) ? `<div class="meta">${meta(x)}</div>` : ''}${manageSelectMode ? `<div class="manage-stock-info"><span class="manage-stock-info-label">Vaste plek: <strong>${esc(x.stockLocation || 'Nog niet ingesteld')}</strong></span><span class="manage-stock-info-label" hidden>Controleren bij: <strong>${esc(({week:'Weekcheck',month:'Maandcheck',rare:'Zelden checken',work:'Alleen bij maken'})[x.checkCycle] || 'Nog niet ingesteld')}</strong></span></div>` : `<div class="manage-inline-fields"><label>Vaste plek<select onchange="updateManageProductLocation(${JSON.stringify(x.id)}, this.value)">${stockLocationOptions(x.stockLocation, true)}</select></label><label hidden>Controleren bij<select onchange="updateManageProductCheckCycle(${JSON.stringify(x.id)}, this.value)">${checkCycleOptions(x.checkCycle)}</select></label></div>`}${memoHtml(x)}${x.stockExcluded ? `<button type="button" class="small" onclick="restoreToStock(${JSON.stringify(x.id)})">Terug in Voorraad</button>` : ''}</div>
      <label class="hc147-stock-toggle"><input type="checkbox" data-weekly-stock="${esc(String(x.id))}" ${isWeeklyStock(x)?'checked':''} onchange="hcSetWeeklyStock(this.dataset.weeklyStock,this.checked)" aria-label="${esc(x.name)} standaardvoorraad"></label>
      ${manageSelectMode ? '' : `<div class="actions"><button class="small" onclick="editProduct(${JSON.stringify(x.id)})">Wijzig</button><button class="small" onclick="removeProduct(${JSON.stringify(x.id)})">Verwijder</button></div>`}
    </div>`).join('')}</div>` : `<div class="empty">${hasSearch ? 'Geen producten gevonden.' : 'Nog geen producten.'}</div>`;

  const cats = `<div class="manage-add"><input id="newCategory" placeholder="Nieuwe categorie"><button onclick="addCategory()">+</button></div><p class="manage-help">Sleep met ☰ of gebruik ↑ en ↓ om de volgorde te wijzigen. Overig blijft onderaan.</p>${categoryRows()}`;
  const locations = stockLocationRows();
  const shops = `<div class="manage-add"><input id="newStore" placeholder="Nieuwe winkel"><button onclick="addStore()">+</button></div>${stores.map(c=>`<div class="manage-row"><span>${esc(c)}</span><button onclick="renameStore('${encodeURIComponent(c)}')">Wijzig</button><button onclick="deleteStore('${encodeURIComponent(c)}')">Verwijder</button></div>`).join('')}`;

  content.innerHTML = `<div class="manage-add"><button type="button" class="small" onclick="location.href='../backup/'">Back-up en herstel</button><button type="button" class="small" onclick="hcOpenReceiptExport()">Boodschappen exporteren</button><button type="button" class="small" onclick="exportVoorraad()">Voorraad exporteren</button><button type="button" class="small" onclick="clearEntireInventory()">Volledige productlijst leegmaken</button><label class="small" style="cursor:pointer">Voorraad importeren <input type="file" accept=".json,application/json" onchange="importVoorraad(this)" style="display:none"></label></div>` + manageBulkToolbar() + accordion('Producten','products',productsHtml) + accordion('Categorieën','categories',cats) + accordion('Vaste plekken','locations',locations) + accordion('Winkels','stores',shops);
  bindCategoryDrag();
}
window.addCategory=()=>{const v=$('#newCategory').value.trim();if(v&&!categories.includes(v)){categories.push(v);save();refreshCats();render();}};
window.addStore=()=>{const v=$('#newStore').value.trim();if(v&&!stores.includes(v)){stores.splice(Math.max(0,stores.length-1),0,v);save();render();}};
window.renameCategory=e=>{const old=decodeURIComponent(e),v=prompt('Nieuwe naam voor categorie:',old)?.trim();if(!v||v===old)return;products.forEach(x=>{if(x.category===old)x.category=v});categories=categories.map(x=>x===old?v:x);save();refreshCats();render();};
window.deleteCategory=e=>{const old=decodeURIComponent(e);if(old==='Overig'){alert('Overig blijft beschikbaar.');return;}if(confirm(`Categorie ${old} verwijderen? Producten gaan naar Overig.`)){products.forEach(x=>{if(x.category===old)x.category='Overig'});categories=categories.filter(x=>x!==old);if(!categories.includes('Overig'))categories.push('Overig');save();refreshCats();render();}};
window.renameStore=e=>{const old=decodeURIComponent(e),v=prompt('Nieuwe naam voor winkel:',old)?.trim();if(!v||v===old)return;products.forEach(x=>{if(x.store===old)x.store=v});stores=stores.map(x=>x===old?v:x);save();render();};
window.deleteStore=e=>{const old=decodeURIComponent(e);if(old==='Overig'){alert('Overig blijft beschikbaar.');return;}if(confirm(`Winkel ${old} verwijderen? Producten gaan naar Overig.`)){products.forEach(x=>{if(x.store===old)x.store='Overig'});stores=stores.filter(x=>x!==old);if(!stores.includes('Overig'))stores.push('Overig');save();render();}};
function render() {
  const keepY=window.scrollY;
  document.body.classList.toggle('hc146-week-open',page==='list'&&typeof hcWeekOpen!=='undefined'&&hcWeekOpen);
  document.querySelectorAll('.tab, .tab-secondary').forEach(button => {
    button.classList.toggle('active', button.dataset.page === page);
  });

  $('#title').textContent = page === 'list' ? 'Boodschappen' : page === 'stock' ? 'Voorraad' : page === 'hutsel' ? 'Hutsel Frutsel' : page === 'insight' ? 'Inzicht' : 'Beheer';
  const stockControls = $('#stockControls');
  if (stockControls) stockControls.hidden = page !== 'stock';
  search.placeholder = page === 'insight' ? 'Zoek product in kassabonnen...' : page === 'list' ? 'Zoek boodschap...' : 'Zoek product...';
  if(page !== 'list') $('#hcWeeklyCheck').hidden=true;
  document.body.classList.toggle('shopping-page', page === 'list');
  document.body.classList.toggle('search-page', page === 'list' || page === 'stock' || page === 'manage' || page === 'insight');
  document.body.classList.toggle('insight-page', page === 'insight');
  $('#listControls').style.display = page === 'list' ? 'block' : 'none';
  const addBtn = $('#add');
  addBtn.textContent = '+';
  const addLabel = page === 'insight' ? 'Bon toevoegen' : page === 'hutsel' ? 'Restje toevoegen' : 'Product toevoegen';
  addBtn.setAttribute('aria-label', addLabel);
  addBtn.setAttribute('title', addLabel);

  const query = page === 'list' || page === 'stock' || page === 'manage' ? search.value.trim().toLowerCase() : '';
  const arr = products.filter(x =>
    x.name.toLowerCase().includes(query) &&
    ((page !== 'stock' && page !== 'manage') || !x.temporary)
  );

  if (page === 'list') renderShopping(arr);
  else if (page === 'stock') renderStock(arr);
  else if (page === 'hutsel') renderHutsel();
  else if (page === 'insight') window.renderInsight ? window.renderInsight(search.value) : (content.innerHTML = '');
  else renderManage(arr);
  if(page==='list'||page==='stock')window.scrollTo(0,keepY);
}

function setPage(nextPage,{fromHistory=false}={}) {
  if(!['list','stock','hutsel','insight','manage'].includes(nextPage)) return;
  const changed=page!==nextPage;
  if(changed && (page==='insight'||nextPage==='insight')) {search.value=''; $('#clearSearch').classList.remove('visible');}
  page=nextPage;
  localStorage.setItem('household-page',page);
  sessionStorage.setItem('hc-household-page-session',page);
  if(changed&&!fromHistory) {
    const nextState={...history.state,hcPage:page,hcOverlay:'',hcInsightCategory:''};
    history.pushState(nextState,'',location.href);
    huizeChaosHistoryState=nextState;
  }
  render();
  const sectionMenu=document.getElementById('shoppingSectionMenu');
  if(sectionMenu) sectionMenu.open=false;
  window.closeShoppingSectionMenu?.();
}
// V1.4.202.50: keep the share destination active during startup.
if(new URLSearchParams(location.search).has('share-target')){
  page='insight';
  localStorage.setItem('household-page','insight');
  sessionStorage.setItem('hc-household-page-session','insight');
  // Rendering happens in initApp after DOMContentLoaded, once search/content exist.
}
window.setHuizeChaosPage = nextPage => setPage(nextPage);
window.addEventListener('popstate',e=>{
  const previousOverlay=huizeChaosHistoryState?.hcOverlay||'';
  const targetOverlay=e.state?.hcOverlay||'';
  huizeChaosHistoryState=e.state||{};
  if(previousOverlay && previousOverlay!==targetOverlay) closeHuizeChaosOverlayDirect(previousOverlay);
  if(e.state?.hcPage) {
    setPage(e.state.hcPage,{fromHistory:true});
    if(e.state.hcPage==='insight'&&e.state.hcInsightCategory) window.showHuizeChaosInsightCategory?.(e.state.hcInsightCategory,true);
  }
});
sessionStorage.setItem('hc-household-page-session',page);
const initialHistoryState={...history.state,hcPage:page,hcOverlay:'',hcInsightCategory:''};
history.replaceState(initialHistoryState,'',location.href);
huizeChaosHistoryState=initialHistoryState;
window.getHuizeChaosStockLocations=()=>[...stockLocations];
window.applyHuizeChaosStockLocations=locations=>{
  if(!Array.isArray(locations))return;
  stockLocations=[...new Set([...locations,...stockLocations].map(x=>String(x||'').trim()).filter(Boolean))];
  localStorage.setItem('household-stock-locations',JSON.stringify(stockLocations));
  refreshStockLocationSelect();render();
};
window.replaceHC202Locations=locations=>{
 if(!Array.isArray(locations))return;
 stockLocations=[...new Set(locations.map(x=>String(x||'').trim()).filter(Boolean))];
 localStorage.setItem('household-stock-locations',JSON.stringify(stockLocations));
 window.dispatchEvent(new Event('huize-chaos-locations-changed'));
 refreshStockLocationSelect();render();
};
window.renderHuizeChaos = () => render();
window.getHuizeChaosProducts = () => products;
window.replaceHuizeChaosProducts = nextProducts => {
  products = dedupeProductsByName(nextProducts.map(migrateProduct));
  stockLocations = [...new Set([...stockLocations, ...products.map(product => String(product.stockLocation || '').trim()).filter(Boolean)])];
  refreshStockLocationSelect();
  localStorage.setItem('household-products-v2', JSON.stringify(products));
  render();
};

window.applyHuizeChaosRole = role => {
  document.body.dataset.role = role || '';
  if (role === 'member') {
    page = 'list';
    localStorage.setItem('household-page', page); sessionStorage.setItem('hc-household-page-session', page);
  }
  render();
};

window.requestProductDelete = (id, mode = 'product') => {
  const product = products.find(x => String(x.id) === String(id));
  if (!product) return;
  pendingProductDelete = { id: product.id, mode };
  const fromShopping = mode === 'shopping';
  $('#deleteTitle').textContent = fromShopping ? 'Boodschap verwijderen' : 'Product definitief verwijderen';
  $('#deleteProductName').textContent = product.name;
  $('#deleteMessage').textContent = fromShopping
    ? product.temporary
      ? 'Dit is een eenmalige boodschap. Het product wordt volledig verwijderd.'
      : 'Het product wordt alleen van de boodschappenlijst verwijderd. Het blijft bewaard in Voorraad en Beheer.'
    : 'Dit product wordt definitief verwijderd uit Voorraad en Beheer. Dit kan niet ongedaan worden gemaakt.';
  $('#confirmDelete').textContent = fromShopping && !product.temporary ? 'Van lijst verwijderen' : 'Verwijderen';
  openHuizeChaosOverlay('product-delete', $('#deleteModal'));
};

function closeProductDelete() {
  pendingProductDelete = null;
  closeHuizeChaosOverlay('product-delete', $('#deleteModal'));
}

window.removeProduct = id => requestProductDelete(id, 'product');
window.lastStockRemovedId = null;
const hc1475StockUndoIds=[];
window.removeFromStock = id => {
  const product = products.find(x => String(x.id) === String(id));
  if (!product || product.stockExcluded) return;
  product.stockExcluded = true;
  hc1475StockUndoIds.push(String(id));
  window.lastStockRemovedId = String(id);
  product.inventoryUpdatedAt = Date.now();
  save();
  render();
  // De productkaart blijft beschikbaar via Beheer en Boodschappen.
};
window.restoreToStock = id => {
  const product = products.find(x => String(x.id) === String(id));
  if (!product) return;
  product.stockExcluded = false;
  const undoIndex=hc1475StockUndoIds.lastIndexOf(String(id));
  if(undoIndex>=0)hc1475StockUndoIds.splice(undoIndex,1);
  while(hc1475StockUndoIds.length&&!products.some(p=>String(p.id)===hc1475StockUndoIds.at(-1)&&p.stockExcluded))hc1475StockUndoIds.pop();
  window.lastStockRemovedId = hc1475StockUndoIds.at(-1)||null;
  product.inventoryUpdatedAt = Date.now();
  save();render();
};


// Alleen voor de mobiele swipe in Voorraad: direct verwijderen zonder
// bevestigingsvenster. De gewone verwijderknoppen blijven de veilige
// bevestigingsstap gebruiken.
window.deleteStockProductDirect = id => {
  const product = products.find(x => String(x.id) === String(id));
  if (!product) return;
  products = products.filter(x => String(x.id) !== String(id));
  if (String($('#editId').value) === String(id)) closeHuizeChaosOverlayDirect('product-edit', $('#modal'));
  save();
  refreshCats();
  render();
};

window.editProduct = id => openModal(products.find(x => String(x.id) === String(id)));

function updatePackageSizeFields() {
  const unit = String($('#unit')?.value || '');
  const show = /^(pakje|pak|zakje|zak|fles|blik|pot|doos|bakje)$/i.test(unit);
  const row = $('#packageSizeRow'), help = $('#packageSizeHelp');
  if (row) row.hidden = !show;
  if (help) help.hidden = !show;

}

function hc1476UpdateFormType(){
  const temporary=$('#stockRole').value==='temporary';
  $('#stockStatusField').hidden=temporary;
  $('#hc1476ManualRow').hidden=temporary;
}
function hc1476SubmitProduct(event){
  event.preventDefault();
  const id=$('#editId').value;
  const name=$('#productName').value.trim();
  if(!name)return;
  const edited=id?products.find(p=>String(p.id)===String(id)):null;
  if(id&&!edited)return;
  const type=$('#stockRole').value;
  if(edited&&!edited.temporary&&type==='temporary')return;
  const temporary=type==='temporary';
  const data={
    name,quantity:$('#quantity').value.trim(),unit:$('#unit').value,
    packageSize:$('#packageSize').value.trim(),packageUnit:$('#packageUnit').value,
    store:$('#store').value,category:$('#category').value.trim(),stockLocation:$('#stockLocation').value,
    checkCycle:$('#checkCycle').value,stockRole:temporary?'hidden':type,weeklyStock:type==='standard',
    status:temporary?(edited?.status||'Niet in huis'):$('#stockStatus').value,
    memo:$('#memo').value.trim(),buyDirectWhenOut:$('#buyDirectWhenOut').checked,temporary
  };
  const duplicate=findExistingProductByName(name,id);
  if(duplicate){
    if(!edited&&page==='list'&&temporary){
      hc1476Needs(duplicate,true);
      duplicate.done=false;
      for(const field of ['quantity','unit','packageSize','packageUnit','store','memo'])if(data[field])duplicate[field]=data[field];
      save();closeModal();render();
    }else alert(duplicate.name+' bestaat al. Open het bestaande product om het te wijzigen.');
    return;
  }
  const product=edited||{id:Date.now(),shopping:false,done:false};
  const promote=Boolean(edited?.temporary&&!temporary);
  if(edited&&!edited.temporary&&edited.stockRole==='hidden'&&type==='meal')data.stockRole='hidden';
  Object.assign(product,data);
  if(promote)product.stockExcluded=false;
  hc1476Needs(product,temporary||$('#stockDetailBuy').checked);
  hc1476StockNeed(product);
  if(!edited)products.push(product);
  save();refreshCats();closeModal();render();
}

function initApp() {
  content = $('#content');
  search = $('#search');
  content.addEventListener('change', handleManageBulkChange);

  $('#store').innerHTML = '<option value="">Geen</option>' + stores.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
  refreshStockLocationSelect();
  $('#unit').innerHTML = '<option value="">Geen eenheid</option>' + UNITS.filter(Boolean).map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
  $('#unit').addEventListener('change', updatePackageSizeFields);
  updatePackageSizeFields();

  $('#stockRole').onchange=()=>{if(!$('#editId').value&&page==='list')$('#stockDetailBuy').checked=$('#stockRole').value==='meal';hc1476UpdateFormType();};
  $('#form').onsubmit = hc1476SubmitProduct;

  $('#add').onclick = () => {
    if (page === 'hutsel') { openHutselModal(); return; }
    if (page === 'insight') { if (window.openReceiptModal) window.openReceiptModal(); return; }
    const prefillName = search.value.trim();
    openModal(null, prefillName);
  };
  $('#cancel').onclick = closeModal;
  $('#stockRemoveDetail').onclick = () => {
    const id=$('#stockRemoveDetail').dataset.productId;
    if(!id)return;
    closeModal();
    removeFromStock(id);
  };
  $('#deleteFromProduct').onclick = () => {
    const id = $('#deleteFromProduct').dataset.productId;
    if (id) requestProductDelete(id, 'product');
  };
  $('#modal').onclick = event => {
    if (event.target.id === 'modal') closeModal();
  };
  $('#cancelDelete').onclick = closeProductDelete;
  $('#deleteModal').onclick = event => {
    if (event.target.id === 'deleteModal') closeProductDelete();
  };
  $('#confirmDelete').onclick = () => {
    if (!pendingProductDelete) return;
    const { id, mode } = pendingProductDelete;
    const product = products.find(x => String(x.id) === String(id));
    if (!product) return closeProductDelete();
    if (mode === 'shopping' && !product.temporary) {
      product.shopping = false;
      product.done = false;
    } else {
      window.markInventoryProductDeleted?.(id);
      products = products.filter(x => String(x.id) !== String(id));
      if (String($('#editId').value) === String(id)) {
        closeHuizeChaosOverlayDirect('product-edit', $('#modal'));
      }
    }
    closeProductDelete();
    save();
    refreshCats();
    render();
  };
  const updateSearchClear = () => {
    $('#clearSearch').classList.toggle('visible', Boolean(search.value));
  };
  const productSearchSuggestions = $('#productSearchSuggestions');
  const hideProductSearchSuggestions = () => { if(productSearchSuggestions) productSearchSuggestions.hidden = true; };
  const suggestionSource = () => {
    // Zoeken is app-breed binnen alle bekende producten en staat los van
    // de actieve boodschappen-/voorraadfilters.
    return products.filter(x => x && String(x.name || '').trim());
  };
  const renderProductSearchSuggestions = () => {
    if(!productSearchSuggestions) return;
    const q = search.value.trim().toLowerCase();
    if(q.length < 1 || !['list','stock','manage'].includes(page)){ hideProductSearchSuggestions(); return; }
    const matches = suggestionSource()
      .filter(x => String(x.name||'').toLowerCase().includes(q))
      .sort((a,b) => {
        const an=String(a.name||'').toLowerCase(), bn=String(b.name||'').toLowerCase();
        const as=an.startsWith(q)?0:1, bs=bn.startsWith(q)?0:1;
        return as-bs || an.localeCompare(bn,'nl');
      });
    if(!matches.length){ hideProductSearchSuggestions(); return; }
    productSearchSuggestions.innerHTML = matches.map(x => `<button type="button" class="product-search-suggestion" role="option" data-product-suggestion="${esc(String(x.id))}">${esc(x.name)}</button>`).join('');
    productSearchSuggestions.hidden = false;
  };
  const jumpToProduct = id => {
    const targetId=String(id||'');
    const product=products.find(x=>String(x.id)===targetId);
    if(!product)return;

    // Zoekactie is klaar: suggesties weg, zoekveld leeg en toetsenbord direct dicht.
    hideProductSearchSuggestions();
    search.value='';
    updateSearchClear();
    search.blur();
    if(document.activeElement && typeof document.activeElement.blur==='function') document.activeElement.blur();

    // Zorg dat het gekozen product bij deze render zichtbaar blijft, ook als het
    // buiten de huidige Week-/Maandcheck of het tijdelijke filter valt.
    window.__hcPendingProductJumpId=targetId;

    if(product.shopping){
      shoppingStoreFilter='all';
      const groupName=group==='category' ? (product.category||'Overig') : (product.store||'Overig');
      expandedShoppingGroups.add(shoppingGroupKey(1,'',groupName));
      saveShoppingExpansion();
      if(page!=='list') setPage('list'); else render();
    } else {
      stockView='location';
      stockLocationFilter=String(product.stockLocation||'').trim()||'Nog indelen';
      localStorage.setItem('household-stock-location-filter',stockLocationFilter);
      expandedStockCategories.add(stockLocationFilter);
      saveStockExpansion();
      if(page!=='stock') setPage('stock'); else render();
    }

    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const row=document.querySelector(`[data-product-id="${CSS.escape(targetId)}"]`);
      if(!row){ window.__hcPendingProductJumpId=''; return; }
      row.scrollIntoView({behavior:'smooth',block:'center'});
      row.classList.add('search-jump-highlight');
      setTimeout(()=>{
        row.classList.remove('search-jump-highlight');
        window.__hcPendingProductJumpId='';
      },1600);
    }));
  };
  window.jumpToHuizeChaosProduct = jumpToProduct;
  search.oninput = () => {
    updateSearchClear();
    render();
    renderProductSearchSuggestions();
  };
  search.addEventListener('focus', renderProductSearchSuggestions);
  productSearchSuggestions?.addEventListener('click', event => {
    const button=event.target.closest('[data-product-suggestion]');
    if(!button)return;
    jumpToProduct(button.dataset.productSuggestion);
  });
  document.addEventListener('pointerdown', event => {
    if(!event.target.closest('.search-wrap')) hideProductSearchSuggestions();
  });
  $('#clearSearch').onclick = () => {
    search.value = '';
    updateSearchClear();
    hideProductSearchSuggestions();
    search.focus();
    render();
  };
  updateSearchClear();

  const sectionMenu=document.getElementById('shoppingSectionMenu');
  const sectionToggle=document.getElementById('shoppingSectionToggle');
  const sectionPopover=document.getElementById('shoppingSectionPopover');
  let sectionMenuOpen=false;

  // Put the popup directly under <body>. The tabs have horizontal overflow,
  // which otherwise clips a dropdown even when it uses a large z-index.
  if(sectionPopover){
    sectionPopover.hidden=true;
    sectionPopover.classList.add('hc-floating-section-menu');
    document.body.appendChild(sectionPopover);
  }
  const positionSectionMenu=()=>{
    if(!sectionMenuOpen||!sectionToggle||!sectionPopover||sectionPopover.hidden)return;
    const r=sectionToggle.getBoundingClientRect();
    const side=12;
    const gap=6;
    const width=Math.min(196,window.innerWidth-side*2);
    sectionPopover.style.width=width+'px';
    const left=Math.max(side,Math.min(window.innerWidth-width-side,r.right-width));
    sectionPopover.style.left=left+'px';
    sectionPopover.style.right='auto';
    const maxTop=Math.max(side,window.innerHeight-sectionPopover.offsetHeight-side);
    sectionPopover.style.top=Math.max(side,Math.min(r.bottom+gap,maxTop))+'px';
  };
  const setSectionMenuOpen=open=>{
    sectionMenuOpen=!!open;
    if(sectionToggle){
      sectionToggle.setAttribute('aria-expanded',String(sectionMenuOpen));
      sectionToggle.classList.toggle('active',sectionMenuOpen);
    }
    if(sectionPopover)sectionPopover.hidden=!sectionMenuOpen;
    if(sectionMenu) sectionMenu.removeAttribute('open'); // never use native details positioning
    if(sectionMenuOpen) requestAnimationFrame(positionSectionMenu);
  };
  window.closeShoppingSectionMenu=()=>setSectionMenuOpen(false);
  if(sectionToggle){
    sectionToggle.setAttribute('aria-expanded','false');
    sectionToggle.addEventListener('click',event=>{
      event.preventDefault();
      event.stopPropagation();
      setSectionMenuOpen(!sectionMenuOpen);
    });
  }
  window.addEventListener('resize',positionSectionMenu);
  window.addEventListener('scroll',positionSectionMenu,{passive:true});
  document.addEventListener('pointerdown',event=>{
    if(!sectionMenuOpen)return;
    if(sectionToggle?.contains(event.target)||sectionPopover?.contains(event.target))return;
    setSectionMenuOpen(false);
  });

  document.querySelectorAll('.tab, .tab-secondary').forEach(button => {
    button.onclick = () => {
      const nextPage=button.dataset.page;
      if (nextPage === 'hutsel') {
        search.value = '';
        updateSearchClear();
      }
      const moreMenu=document.getElementById('shoppingMoreMenu'); if(moreMenu) moreMenu.open=false;
      if(sectionMenu) sectionMenu.open=false;
      window.closeShoppingSectionMenu?.();
      setPage(nextPage);
    };
  });

  bindShoppingEvents();
  bindHutselEvents();
  bindFreezerEvents();
  refreshCats();
  save();
  render();
}

window.addEventListener('DOMContentLoaded', initApp);

// V147.3: restore the scroll position for the last visited shopping screen.
window.addEventListener('pagehide',()=>{try{sessionStorage.setItem('hc1473-shopping-scroll',JSON.stringify({page,y:window.scrollY,weekOpen:hcWeekOpen}))}catch(_){}});
if(hc1473ShoppingParams.has('hcresume'))window.addEventListener('load',()=>{try{const state=JSON.parse(sessionStorage.getItem('hc1473-shopping-scroll')||'null');if(state?.page===page&&state.weekOpen===hcWeekOpen)requestAnimationFrame(()=>window.scrollTo(0,Number(state.y)||0))}catch(_){}},{once:true});
