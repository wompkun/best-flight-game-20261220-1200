// SALAR LINE — static data: strips, contracts, airframes, refits, feats, weather.
// Pure data only (no DOM), so Node tests can import every table.
export const TITLE = 'SALAR LINE';
export const TAGLINE = '14 dawn contracts · 10 high-desert strips · 4 airframes · 20 refits · 28 feats · 3 weather systems';
export const WORLD = { w: 132, h: 96 }; // km, x east, y north

// 10 named strips: elevation ft, length m, surface, signature crosswind kt, heading.
export const STRIPS = [
  { id:'salar',   name:'Salar Grande',    x:66, y:30, elev:11800, len:2400, surface:'salt crust', cross:4,  hdg:90,  note:'white pan, dawn glare' },
  { id:'adobe',   name:'Adobe Wells',     x:38, y:22, elev:10400, len:1100, surface:'packed dirt',cross:7,  hdg:70,  note:'village + water tower' },
  { id:'laguna',  name:'Laguna Rosa',     x:92, y:52, elev:12900, len:900,  surface:'gravel',     cross:9,  hdg:130, note:'flamingo lagoon shore' },
  { id:'mesa',    name:'Mesa Observatory',x:58, y:78, elev:16100, len:800,  surface:'graded rock',cross:12, hdg:40,  note:'telescope dome, thin air' },
  { id:'canyon',  name:'Cañón Rojo',      x:24, y:58, elev:9600,  len:1000, surface:'sand',       cross:8,  hdg:160, note:'red gorge floor' },
  { id:'lithium', name:'Lithium Flats',   x:104,y:24, elev:11500, len:1800, surface:'salt crust', cross:5,  hdg:90,  note:'turquoise brine pools' },
  { id:'terraces',name:'River Terraces',  x:46, y:48, elev:11200, len:950,  surface:'grass strip',cross:6,  hdg:100, note:'green terraced fields' },
  { id:'rail',    name:'Salt Rail Halt',  x:80, y:70, elev:12300, len:1300, surface:'cinder',     cross:10, hdg:85,  note:'narrow-gauge salt train' },
  { id:'glacier', name:'Glaciar Survey',  x:18, y:86, elev:14800, len:750,  surface:'ice gravel', cross:11, hdg:55,  note:'moraine, katabatic gusts' },
  { id:'mission', name:'Misión Alta',     x:112,y:82, elev:13400, len:1050, surface:'packed dirt',cross:8,  hdg:115, note:'white chapel, bell tower' },
];
export const stripById = id => STRIPS.find(s => s.id === id);

// 14 dawn contracts. type: delivery | airdrop | photo | rescue. rings = gate count en route.
export const CONTRACTS = [
  { id:1,  name:'Serum Before Sunrise', from:'salar',   to:'adobe',    type:'delivery', cargo:'antivenom serum, iced',      who:'Dr. Quispe waits at the clinic', pay:420,  rings:3, weather:'calm',    brief:'Clinic fridge failed at midnight. Land before the ice melts.' },
  { id:2,  name:'Exam Papers, Sealed',  from:'adobe',   to:'terraces', type:'delivery', cargo:'sealed exam papers',         who:'Teacher Inti, school bell at 07:00', pay:380, rings:3, weather:'calm', brief:'Thirty kids, one national exam, zero road.' },
  { id:3,  name:'Flamingo Census',      from:'terraces',to:'laguna',   type:'photo',    cargo:'survey camera, 40 frames',   who:'Ranger Poma counts the flock', pay:520, rings:4, weather:'thermal', brief:'Photo rings over the pink lagoon. Mind the birds.' },
  { id:4,  name:'Telescope Mirror',     from:'salar',   to:'mesa',     type:'delivery', cargo:'telescope mirror segment',   who:'Astronomer Vera, dome crew', pay:760, rings:4, weather:'thermal', brief:'Fragile glass, thin air, short rock strip at 16,100 ft.' },
  { id:5,  name:'Feed Drop: Cañón',     from:'terraces',to:'canyon',   type:'airdrop',  cargo:'alpaca feed, 6 sacks',       who:'Herder Tomás signals with a mirror', pay:540, rings:4, weather:'dust', brief:'Drop through the rings into the gorge. No landing.' },
  { id:6,  name:'Beacon in the Moraine',from:'canyon',  to:'glacier',  type:'rescue',   cargo:'rescue beacon + medic kit',  who:'Two climbers, one broken ankle', pay:880, rings:5, weather:'katabatic', brief:'Find the flare, land on ice gravel, bring them down.' },
  { id:7,  name:'Brine Samples',        from:'laguna',  to:'lithium',  type:'delivery', cargo:'lithium brine samples',      who:'Chemist Ada at the turquoise pools', pay:600, rings:4, weather:'dust', brief:'Dust devil alley over the white pan. Divert or push?' },
  { id:8,  name:'Salt Train Parts',     from:'lithium', to:'rail',     type:'delivery', cargo:'locomotive brake shoes',     who:'Driver Bruno, train held at the halt', pay:640, rings:4, weather:'thermal', brief:'The salt train does not move until you land.' },
  { id:9,  name:'Chapel Bell Rope',     from:'rail',    to:'mission',  type:'delivery', cargo:'bell rope + feast cheese',   who:'Padre Anselmo, fiesta at noon', pay:580, rings:4, weather:'calm', brief:'A gentle run — unless the evening wind wakes early.' },
  { id:10, name:'Glacier Photo Survey', from:'mesa',    to:'glacier',  type:'photo',    cargo:'mapping camera, gyro mount', who:'Glaciologist Ren maps the retreat', pay:920, rings:5, weather:'katabatic', brief:'High rings, thin air, oxygen on. Watch the vignette.' },
  { id:11, name:'Dust Front Serum Run', from:'mission', to:'laguna',   type:'delivery', cargo:'second serum batch, iced',   who:'Dr. Quispe again — storm season', pay:980, rings:5, weather:'dust', brief:'A dust front eats the horizon. Push through or divert.' },
  { id:12, name:'Night Mail, Dawn Post',from:'glacier', to:'salar',    type:'delivery', cargo:'mail sacks for three villages', who:'Postmistress Lúa sorts at dawn', pay:840, rings:5, weather:'thermal', brief:'Ride the thermals home and save the fuel money.' },
  { id:13, name:'Observatory Night Crew',from:'salar',  to:'mesa',     type:'rescue',   cargo:'relief crew + oxygen bottles', who:'Vera\'s crew, snowed in by wind', pay:1150, rings:6, weather:'katabatic', brief:'The hardest strip on the line, in katabatic gusts.' },
  { id:14, name:'The Whole Salar',      from:'adobe',   to:'mission',  type:'delivery', cargo:'wedding dress, boxed in cedar', who:'Marisol waits at Misión Alta', pay:1400, rings:6, weather:'dust', brief:'Every system at once: dust, thermals, crosswind, love.' },
];

// 4 airframes with genuinely different handling envelopes.
export const AIRFRAMES = [
  { id:'mule',  name:'Mula-6 "Mule"',    role:'STOL bush hauler', cruise:92,  stall:38, climb:900,  turn:1.0, burn:9.5,  tank:64, rough:1.4, ceiling:17500, cargo:520, price:0,    color:'#e8b13a', desc:'Slow, forgiving, lands on a handkerchief.' },
  { id:'kestrel',name:'Cernícalo K-2',   role:'fast courier',     cruise:138, stall:52, climb:1150, turn:1.25,burn:13.0, tank:72, rough:0.8, ceiling:19000, cargo:340, price:2600, color:'#d84f35', desc:'Quick between strips; hates rough ground.' },
  { id:'condor',name:'Cóndor C-9',      role:'heavy twin',       cruise:118, stall:58, climb:780,  turn:0.72,burn:21.0, tank:150,rough:1.1, ceiling:20500, cargo:1100,price:6400, color:'#3a7ca5', desc:'Carries anything. Drinks like it, too.' },
  { id:'glider',name:'Albatros Glider', role:'thermal rider', cruise:84, stall:34, climb:620, turn:1.1, burn:5.5, tank:40, rough:0.9, ceiling:21500, cargo:220, price:4200, color:'#e8e3d8', desc:'Sips fuel, soars thermals, climbs on sunshine.' },
];
export const airframeById = id => AIRFRAMES.find(a => a.id === id);

// 20 turnaround refits, bought with payout, each a real modifier in physics/state.
export const REFITS = [
  { id:'tundra',   name:'Tundra tyres',        cost:300,  desc:'Rough-strip damage −40%' },
  { id:'turbo',    name:'Turbo-normaliser',    cost:900,  desc:'Climb +18% above 12,000 ft' },
  { id:'o2',       name:'Oxygen system',       cost:650,  desc:'Hypoxia onset +3,000 ft' },
  { id:'tank',     name:'Ferry tank',          cost:700,  desc:'Fuel capacity +30%' },
  { id:'gps',      name:'Moving-map GPS',      cost:550,  desc:'Chart shows wind + rings' },
  { id:'storm',    name:'Stormscope',          cost:800,  desc:'Dust front edges marked' },
  { id:'vg',       name:'Vortex generators',   cost:600,  desc:'Stall speed −6 kt' },
  { id:'prop',     name:'3-blade prop',        cost:750,  desc:'Cruise +7 kt, burn +5%' },
  { id:'lean',     name:'Lean-of-peak kit',    cost:680,  desc:'Fuel burn −14%' },
  { id:'armor',    name:'Belly armour plate',  cost:500,  desc:'Airframe damage −35%' },
  { id:'radio',    name:'HF radio',            cost:350,  desc:'Divert advice + rescue ping' },
  { id:'lights',   name:'Strip floodlights',   cost:320,  desc:'Dawn glare penalty removed' },
  { id:'skis',     name:'Glacier skis',        cost:580,  desc:'Ice-gravel landings softened' },
  { id:'camera',   name:'Gyro camera mount',   cost:620,  desc:'Photo rings score double' },
  { id:'chute',    name:'Cargo parachutes',    cost:420,  desc:'Airdrop rings widen 30%' },
  { id:'heat',     name:'Cowl cooling doors',  cost:460,  desc:'Engine heat builds 40% slower' },
  { id:'seat',     name:'Crashworthy seats',   cost:380,  desc:'Hard landings hurt crew less' },
  { id:'beacon',   name:'406 MHz beacon',      cost:300,  desc:'Rescue contracts pay +15%' },
  { id:'paint',    name:'High-vis dawn paint', cost:260,  desc:'Birds see you: strikes −60%' },
  { id:'spar',     name:'Reinforced spar',     cost:1100, desc:'Wing damage effect halved' },
];

// 28 feats checked against career + sortie stats.
export const FEATS = [
  'First Dawn','Salt Flat Regular','Three-Star Landing','S-Grade Touchdown','Thermal Rider','Dust Runner',
  'Katabatic Survivor','Full Tanks, Empty Worries','Featherweight','Heavy Hauler','Photo Ace','Drop Master',
  'Rescue Angel','Crosswind Artist','Centreline Saint','Greased It','Dead Stick Landing','Bird Strike Survivor',
  'Hypoxia Dodger','Season Finisher','Ten Strips Visited','All Four Airframes','Refit Collector','Millionaire of the Salar',
  'No Damage Season','Endless Dawn 10','Night Mail Hero','Wedding Saver',
].map((name, i) => ({ id: 'feat' + (i + 1), name }));

export const WEATHERS = {
  calm:      { label:'Calm dawn',        windKt:5,  gust:2,  vis:1.0 },
  thermal:   { label:'Thermal columns',  windKt:8,  gust:4,  vis:1.0 },
  dust:      { label:'Dust front',       windKt:16, gust:11, vis:0.45 },
  katabatic: { label:'Katabatic evening wind', windKt:19, gust:14, vis:0.9 },
};

export const DAMAGE_PARTS = ['engine','left wing','right wing','tail','gear','prop'];
export const GRADE_BANDS = [ [92,'S'], [80,'A'], [66,'B'], [50,'C'], [0,'D'] ];
export const RESERVE_MIN = 30; // planner reserve, minutes
