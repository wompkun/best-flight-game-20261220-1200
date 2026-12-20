// SALAR LINE — game orchestration: screens, sortie lifecycle, rings, landing,
// divert-or-push, bird strikes, Endless Dawn, save, deterministic ?shot= states.
import { CONTRACTS, STRIPS, stripById, airframeById, WEATHERS } from './config.js';
import { makeRng, clamp, angDiff, distKm, bearingDeg } from './rng.js';
import { makeThermals, ringRoute, windAt, crosswindKt, biomeAt } from './world.js';
import { stepFlight, gradeLanding, stallSpeedKt } from './physics.js';
import { newCareer, planSortie, settleSortie, checkFeats, buyRefit, buyAirframe, contractUnlocked } from './state.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawTitle, drawFlight, drawRefits, drawFeats, drawDebrief, W, H } from './render.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot');
const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = makeAudio();

function loadCareer() {
  try { const raw = localStorage.getItem('salar-line-career'); if (raw) return { ...newCareer(), ...JSON.parse(raw) }; }
  catch { /* private mode */ }
  return newCareer();
}
const G = {
  screen: 'title', career: shot ? demoCareer() : loadCareer(), buttons: [], time: 0,
  selContract: 4, selFrame: 'mule', fuelSel: null, plan: null, view: 'chase',
  paused: false, fly: null, debrief: null, mouse: { x: 0, y: 0 }, seed,
};
G.selFrame = G.career.frameId || 'mule';
function demoCareer() { // rich deterministic career for screenshots / first impression
  const c = newCareer();
  c.pesos = 4850; c.sorties = 9; c.done = { 1: 1, 2: 1, 3: 1 }; c.stars = { 1: 3, 2: 2, 3: 3 };
  c.refits = { tundra: 1, o2: 1, gps: 1, vg: 1 }; c.feats = { feat1: 1, feat3: 1, feat4: 1, feat5: 1, feat11: 1 };
  c.stripsVisited = ['salar', 'adobe', 'terraces', 'laguna'];
  c.log = ['#3 Flamingo Census — A landing, +612 pesos', '#2 Exam Papers — B landing, +402 pesos',
    '#1 Serum Before Sunrise — S landing, +567 pesos'];
  return c;
}
function save() { try { if (!shot) localStorage.setItem('salar-line-career', JSON.stringify(G.career)); } catch { /* ignore */ } }
function refreshPlan() {
  const ct = CONTRACTS.find(c => c.id === G.selContract);
  const frame = airframeById(G.selFrame);
  G.plan = planSortie(ct, frame, G.career.refits, G.fuelSel);
  if (G.fuelSel == null) G.fuelSel = G.plan.fuelGal;
}
refreshPlan();

// Backdrop sortie for title/debrief (salt flat -> canyon edge, thermal + ring ahead)
function makeBackdrop() {
  const ct = CONTRACTS[3], frame = airframeById('mule');
  return baseFly(ct, frame, { x: 52, y: 34, altFt: 14200, heading: 78, speedKt: 96, bank: -14, pitch: 3 });
}
function baseFly(contract, frame, over = {}) {
  const from = stripById(contract.from);
  const s = {
    contract, frame, x: from.x, y: from.y, altFt: from.elev, aglFt: 0, heading: from.hdg,
    speedKt: 0, vsFpm: 0, pitch: 0, bank: 0, throttle: 0, flaps: false, gearDown: true,
    onGround: true, fuelGal: 40, tankGal: frame.tank, heat: 18, hypoxia: 0, oxygenPct: 100,
    damage: { engine: 0, 'left wing': 0, 'right wing': 0, tail: 0, gear: 0, prop: 0 },
    rings: ringRoute(from, stripById(contract.to), contract.rings, seed + contract.id),
    thermals: makeThermals(seed + contract.id, contract.weather === 'thermal' ? 12 : 8),
    weather: contract.weather, wind: windAt(contract.weather, from.x, from.y, 390, seed),
    clockMin: 390, ringsHit: 0, thermalFpm: 0, thermalMin: 0, stalled: false,
    msg: '', msgUntil: 0, recorder: [], elapsed: 0, maxAltFt: from.elev, birdStrike: false,
    divertPrompt: false, diverted: false, pushed: false, endless: false, score: 0,
    fuelStart: 40, crossKt: 0, rng: makeRng(seed * 31 + contract.id),
    ...over,
  };
  s.fuelStart = s.fuelGal;
  return s;
}
G.backdrop = makeBackdrop();
G.backdrop.rings[0] = { x: 58, y: 36.5, altFt: 14400, rKm: 1.6, hit: false };
G.backdrop.thermals = [{ x: 57, y: 33, r: 3, strength: 950 }, ...G.backdrop.thermals];

function launch(endless = false) {
  const ct = endless
    ? { id: 99, name: 'Endless Dawn', from: 'salar', to: 'laguna', type: 'delivery', cargo: 'dawn itself', who: '', pay: 0, rings: 6, weather: 'thermal', brief: '' }
    : CONTRACTS.find(c => c.id === G.selContract);
  const frame = airframeById(G.selFrame);
  refreshPlan();
  const s = baseFly(ct, frame);
  s.endless = endless;
  s.fuelGal = endless ? Math.round(frame.tank * 0.8) : G.fuelSel;
  s.tankGal = frame.tank * (G.career.refits.tank ? 1.3 : 1);
  s.fuelStart = s.fuelGal;
  // start rolling on the departure strip, lined up
  s.speedKt = 8; s.throttle = 0.35;
  s.msg = endless ? 'ENDLESS DAWN — chase rings until the fuel or the light runs out'
    : `${ct.name}: ${ct.cargo}. ${stripById(ct.from).name} → ${stripById(ct.to).name}. Throttle up [SHIFT], rotate at ${stallSpeedKt(frame, G.career.refits) + 8} kt`;
  s.msgUntil = G.time + 7;
  G.fly = s; G.screen = 'fly'; G.view = 'chase'; G.paused = false;
  announce(s.msg);
}
function announce(m) { if (statusEl) statusEl.textContent = m; }
function say(s, m, secs = 4) { s.msg = m; s.msgUntil = G.time + secs; announce(m); }

function finishSortie(landing) {
  const s = G.fly, c = G.career, ct = s.contract;
  const damageTotal = Object.values(s.damage).reduce((a, b) => a + b, 0);
  const fuelUsed = Math.max(0, s.fuelStart - s.fuelGal);
  let settle, stars;
  if (s.endless) {
    settle = { gross: s.score, ringBonus: 0, repair: Math.round(damageTotal * 300), fuelCost: Math.round(fuelUsed * 6), net: Math.max(0, s.score) };
    stars = s.ringsHit >= 10 ? 3 : s.ringsHit >= 6 ? 2 : 1;
    c.endlessBest = Math.max(c.endlessBest || 0, s.ringsHit);
  } else {
    settle = settleSortie(ct, { ringsHit: s.ringsHit, grade: landing.grade, damageTotal, fuelUsedGal: fuelUsed }, c.refits);
    if (s.diverted) settle.net = Math.round(settle.net / 2);
    stars = settle.stars;
    c.done[ct.id] = 1; c.stars[ct.id] = Math.max(c.stars[ct.id] || 0, stars);
    const destId = s.diverted ? s.divertStrip : ct.to;
    if (!c.stripsVisited.includes(destId)) c.stripsVisited.push(destId);
  }
  c.pesos += settle.net; c.sorties += 1;
  const facts = { grade: landing.grade, thermalMin: s.thermalMin, weather: s.weather, landed: true,
    fuelLeftPct: s.fuelGal / s.tankGal * 100, payloadPct: 65, type: ct.type, ringsHit: s.ringsHit,
    crossKt: s.crossKt, centreM: landing.centreM, sinkFpm: landing.sinkFpm,
    deadStick: s.fuelGal <= 0.05, birdStrike: s.birdStrike, maxAltFt: s.maxAltFt, damageTotal };
  const newFeats = checkFeats(c, facts);
  const headline = s.endless ? `${s.ringsHit} rings threaded before the light changed.`
    : s.diverted ? `Diverted safely — ${ct.who} understands. Half pay, whole aeroplane.`
    : `${ct.cargo} delivered. ${ct.who} — done before breakfast.`;
  if (!s.endless) c.log.push(`#${ct.id} ${ct.name} — ${landing.grade} landing, +${settle.net} pesos`);
  G.debrief = { contract: ct, endless: s.endless, headline, grade: landing.grade,
    landingScore: landing.score, stars, notes: landing.notes, settle, newFeats,
    recorder: s.recorder, ringsHit: s.ringsHit, ringsTotal: s.rings.length,
    minutes: Math.max(1, Math.round(s.elapsed / 60)), fuelLeft: s.fuelGal };
  G.screen = 'debrief'; save(); audio.fanfare();
  announce(`Debrief: grade ${landing.grade}, net ${settle.net} pesos.`);
}

function updateFlight(dt) {
  const s = G.fly, frame = s.frame, refits = G.career.refits;
  const axis = input.axis();
  // toggles
  if (input.consumePress('c')) { G.view = G.view === 'chase' ? 'cockpit' : 'chase'; audio.click(); }
  if (input.consumePress('f')) { s.flaps = !s.flaps; say(s, s.flaps ? 'Flaps 20° — slower, steeper' : 'Flaps up'); }
  if (input.consumePress('g')) {
    if (s.damage.gear >= 0.7) say(s, 'Gear jammed by damage — belly landing ahead!');
    else { s.gearDown = !s.gearDown; say(s, s.gearDown ? 'Gear down, three greens' : 'Gear up'); }
  }
  if (input.consumePress('v') && s.divertPrompt) doDivert();
  if (input.consumePress('b') && s.divertPrompt) doPush();
  s.wind = windAt(s.weather, s.x, s.y, s.clockMin, seed);
  const dest = stripById(s.contract.to);
  s.crossKt = crosswindKt(s.wind, dest.hdg);
  const wasAirborne = !s.onGround, prevVs = s.vsFpm, prevAgl = s.aglFt;
  stepFlight(s, frame, refits, { pitch: axis.pitch, roll: axis.roll,
    throttleDelta: input.throttleDelta(), brake: input.keys.has(' ') },
    { thermals: s.thermals, wind: s.wind, weatherKey: s.weather, clockMin: s.clockMin, rng: s.rng }, dt);
  s.elapsed += dt; s.maxAltFt = Math.max(s.maxAltFt, s.altFt);
  if (s.thermalFpm > 150) s.thermalMin += dt / 60;
  if (s.stalled && Math.floor(G.time * 2) !== Math.floor((G.time - dt) * 2)) audio.horn();
  // recorder (2 Hz)
  if (!s.recorder.length || s.elapsed - s.recorder[s.recorder.length - 1].t > 0.5)
    s.recorder.push({ t: s.elapsed, alt: s.altFt, spd: s.speedKt, ring: false });
  // rings
  const next = s.rings.find(r => !r.hit);
  if (next && !s.onGround) {
    const d = distKm(s.x, s.y, next.x, next.y);
    const wide = s.contract.type === 'airdrop' && refits.chute ? 1.3 : 1;
    if (d < next.rKm * wide && Math.abs(s.altFt - next.altFt) < 850) {
      next.hit = true; s.ringsHit++; s.score += 120;
      if (s.recorder.length) s.recorder[s.recorder.length - 1].ring = true;
      audio.ring();
      say(s, s.contract.type === 'photo' ? `Frame exposed ✓ (${s.ringsHit}/${s.rings.length})`
        : s.contract.type === 'airdrop' ? `Sack away — parachute open ✓ (${s.ringsHit}/${s.rings.length})`
        : `Ring ${s.ringsHit}/${s.rings.length} threaded ✓`, 3.5);
      if (s.endless) { // endless: spawn the next ring ahead
        const brg = s.heading + (s.rng() * 70 - 35);
        s.rings.push({ x: clamp(s.x + Math.sin(brg * Math.PI / 180) * 11, 8, 124),
          y: clamp(s.y + Math.cos(brg * Math.PI / 180) * 11, 8, 88),
          altFt: Math.round(clamp(s.altFt + (s.rng() * 2400 - 1200), 12500, 17500) / 50) * 50, rKm: 1.6, hit: false });
      }
    }
  }
  // dust front decision point
  if (s.weather === 'dust' && !s.divertPrompt && !s.pushed && !s.diverted && s.ringsHit >= 1 && !s.onGround) {
    s.divertPrompt = true; say(s, 'Dust front wall ahead — [V] divert or [B] push through', 9);
  }
  // bird strike over the lagoon / terraces at low altitude
  if (!s.onGround && s.aglFt < 1400 && (biomeAt(s.x, s.y) === 'laguna' || biomeAt(s.x, s.y) === 'terraces')) {
    const p = dt * 0.012 * (refits.paint ? 0.4 : 1);
    if (s.rng() < p) {
      s.birdStrike = true;
      const part = s.rng() < 0.5 ? 'prop' : (s.rng() < 0.5 ? 'left wing' : 'right wing');
      s.damage[part] = clamp(s.damage[part] + 0.3, 0, 1);
      say(s, `BIRD STRIKE — ${part} damaged! Handling will feel it.`, 6); audio.thump(true);
    }
  }
  // touchdown
  if (wasAirborne && s.aglFt <= 2 && s.vsFpm < 60) {
    const dDest = distKm(s.x, s.y, dest.x, dest.y);
    const nearStrip = STRIPS.map(st => ({ st, d: distKm(s.x, s.y, st.x, st.y) })).sort((a, b) => a.d - b.d)[0];
    const onStrip = nearStrip.d < 1.5;
    const strip = onStrip ? nearStrip.st : dest;
    const centreM = onStrip ? clamp(angDiff(bearingDeg(strip.x, strip.y, s.x, s.y), strip.hdg + 90), -40, 40) * 0.7 : 26;
    const landing = gradeLanding({ sinkFpm: prevVs, speedKt: s.speedKt,
      stallKt: stallSpeedKt(frame, refits, s.damage), centreM,
      headingDiffDeg: Math.min(Math.abs(angDiff(s.heading, strip.hdg)), Math.abs(angDiff(s.heading, strip.hdg + 180))),
      crossKt: crosswindKt(s.wind, strip.hdg), surface: strip.surface, frame, refits });
    if (!s.gearDown) { landing.score = Math.min(landing.score, 34); landing.grade = 'D';
      landing.notes.unshift('BELLY LANDING — gear was up!'); landing.damage = Math.max(landing.damage, 0.55); }
    if (!onStrip) { landing.score = Math.min(landing.score, 44); landing.grade = landing.score >= 50 ? 'C' : 'D';
      landing.notes.unshift('Off-strip forced landing in the puna'); landing.damage = Math.max(landing.damage, 0.4); }
    s.damage.gear = clamp(s.damage.gear + landing.damage, 0, 1);
    s.damage.engine = clamp(s.damage.engine + landing.damage * 0.35, 0, 1);
    audio.thump(landing.damage > 0.25);
    const allRings = s.rings.every(r => r.hit) || s.endless;
    const arrived = onStrip && (strip.id === dest.id || s.diverted || s.endless);
    if (arrived && (allRings || s.diverted)) { finishSortie({ ...landing, centreM, sinkFpm: prevVs }); return; }
    if (arrived && !allRings) say(s, `Landed at ${strip.name} but ${s.rings.length - s.ringsHit} rings remain — take off and finish the job!`, 7);
    else say(s, `Down at ${strip.name} (${landing.grade}). Take off again — contract still open.`, 7);
    s.onGround = true; s.altFt = strip.elev;
  }
  if (s.fuelGal <= 0 && !s.onGround) say(s, 'ENGINE SILENT — dead stick. Glide to a strip!', 5);
  if (s.x < 2 || s.x > 130 || s.y < 2 || s.y > 94) say(s, 'Edge of the chart — turn back to the salar', 4);
  audio.update(s.throttle, s.speedKt, true);
}
function doDivert() {
  const s = G.fly;
  const near = STRIPS.filter(st => st.id !== s.contract.to)
    .map(st => ({ st, d: distKm(s.x, s.y, st.x, st.y) })).sort((a, b) => a.d - b.d)[0].st;
  s.diverted = true; s.divertPrompt = false; s.divertStrip = near.id;
  s.contract = { ...s.contract, to: near.id };
  s.rings.forEach(r => { r.hit = true; });
  say(s, `Diverting to ${near.name} (${near.elev.toLocaleString()} ft). Safe beats sorry.`, 7);
}
function doPush() {
  const s = G.fly; s.pushed = true; s.divertPrompt = false;
  say(s, 'Pushing through the dust — full pay if you grease it.', 6);
}

// ---------- actions / input ----------
function act(a) {
  audio.unlock(); audio.click();
  const c = G.career;
  if (a === 'title') { G.screen = 'title'; refreshPlan(); }
  else if (a === 'refits') G.screen = 'refits';
  else if (a === 'feats') G.screen = 'feats';
  else if (a === 'launch') launch(false);
  else if (a === 'endless') launch(true);
  else if (a === 'resume') G.paused = false;
  else if (a === 'abandon') { G.screen = 'title'; audio.update(0, 0, false); }
  else if (a === 'divert') doDivert();
  else if (a === 'push') doPush();
  else if (a === 'fuel-') { G.fuelSel = Math.max(6, (G.fuelSel || G.plan.fuelGal) - 4); refreshPlan(); }
  else if (a === 'fuel+') { G.fuelSel = Math.min(G.plan.tankGal, (G.fuelSel || G.plan.fuelGal) + 4); refreshPlan(); }
  else if (a.startsWith('contract:')) { G.selContract = Number(a.slice(9)); G.fuelSel = null; refreshPlan(); }
  else if (a.startsWith('frame:')) {
    const id = a.slice(6);
    if (c.ownedFrames.includes(id)) { G.selFrame = id; c.frameId = id; }
    else if (buyAirframe(c, id)) { G.selFrame = id; }
    G.fuelSel = null; refreshPlan(); save();
  }
  else if (a.startsWith('refit:')) { buyRefit(c, a.slice(6)); refreshPlan(); save(); }
}
const input = makeInput(canvas, e => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
});
input.steerDrag = true;

// ---------- deterministic screenshot states ----------
function setupShot(n) {
  G.career = demoCareer(); refreshPlan();
  if (n === 1) { G.screen = 'title'; G.selContract = 4; G.fuelSel = null; refreshPlan(); }
  if (n === 2 || n === 3) {
    const ct = CONTRACTS[10]; // Dust Front Serum Run — but show thermal chase for shot 2
    const frame = airframeById('mule');
    G.screen = 'fly';
    if (n === 2) {
      const s = baseFly({ ...CONTRACTS[3] }, frame, { x: 44, y: 40, altFt: 14650, aglFt: 2850,
        heading: 62, speedKt: 98, bank: -13, pitch: 4, throttle: 0.68, gearDown: false, flaps: false,
        onGround: false, fuelGal: 31.4, heat: 42, vsFpm: 640, thermalFpm: 820, crossKt: 7 });
      s.rings = [{ x: 47, y: 41.6, altFt: 14400, rKm: 1.6, hit: true },
        { x: 47.5, y: 41.9, altFt: 14800, rKm: 1.6, hit: false },
        { x: 54, y: 52, altFt: 15600, rKm: 1.6, hit: false }, { x: 58, y: 68, altFt: 16400, rKm: 1.6, hit: false }];
      s.thermals = [{ x: 51, y: 41, r: 3, strength: 980 }, { x: 46.8, y: 43.4, r: 2.6, strength: 760 }];
      s.damage['right wing'] = 0.32; s.ringsHit = 1;
      s.msg = 'Thermal lift +820 fpm — free altitude toward Mesa Observatory';
      s.msgUntil = 1e9; G.fly = s; G.view = 'chase';
    } else {
      const s = baseFly(ct, frame, { x: 95.5, y: 45.5, altFt: 13620, aglFt: 720,
        heading: 334, speedKt: 71, bank: 6, pitch: -3, throttle: 0.34, gearDown: true, flaps: true,
        onGround: false, fuelGal: 18.2, heat: 55, vsFpm: -420, weather: 'dust' });
      s.rings.forEach(r => { r.hit = true; }); s.ringsHit = s.rings.length;
      s.wind = { dirDeg: 238, kt: 17, gustKt: 11, vis: 0.45 };
      s.crossKt = 14; s.damage.gear = 0.2;
      s.msg = 'Crosswind 14 kt at Laguna Rosa — crab, flare, centreline';
      s.msgUntil = 1e9; G.fly = s; G.view = 'cockpit';
    }
  }
  if (n === 4) {
    G.screen = 'debrief';
    const trace = [];
    for (let i = 0; i < 90; i++) {
      const t = i / 89;
      trace.push({ t: i * 4, alt: 11800 + Math.sin(t * Math.PI) * 4600 + Math.sin(t * 22) * 240 - t * 900,
        spd: 62 + Math.sin(t * Math.PI) * 42 + Math.sin(t * 17) * 5, ring: [18, 38, 58, 78].includes(i) });
    }
    G.career.done = { 1: 1, 2: 1, 3: 1, 4: 1 }; G.career.stars[4] = 3; G.career.pesos = 5817;
    G.career.feats = { feat1: 1, feat3: 1, feat4: 1, feat5: 1, feat11: 1, feat14: 1, feat15: 1 };
    G.debrief = { contract: CONTRACTS[3], endless: false,
      headline: 'Telescope mirror segment delivered. Astronomer Vera, dome crew — done before breakfast.',
      grade: 'S', landingScore: 94, stars: 3,
      notes: ['Feather touchdown', 'On the centreline', 'Crosswind 12 kt handled'],
      settle: { gross: 1026, ringBonus: 180, repair: 0, fuelCost: 96, net: 1110 },
      newFeats: ['Thermal Rider', 'Crosswind Artist'], recorder: trace,
      ringsHit: 4, ringsTotal: 4, minutes: 14, fuelLeft: 22.6 };
  }
}
if (shot) setupShot(Number(shot));

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) G.time += dt;
  G.mouse = input.mouse;
  for (const click of input.drainClicks()) {
    const b = [...G.buttons].reverse().find(q => click.x >= q.x && click.x <= q.x + q.w && click.y >= q.y && click.y <= q.y + q.h);
    if (b) act(b.action);
  }
  if (input.consumePress('m')) { audio.unlock(); say0(audio.toggleMute() ? 'Muted' : 'Sound on'); }
  if (input.consumePress('p') || input.consumePress('escape')) {
    if (G.screen === 'fly') G.paused = !G.paused;
    else if (G.screen !== 'title') G.screen = 'title';
  }
  if (G.screen === 'fly' && !G.paused && !shot) updateFlight(dt);
  G.buttons = [];
  ctx.clearRect(0, 0, W, H);
  if (G.screen === 'title') drawTitle(ctx, G);
  else if (G.screen === 'fly') drawFlight(ctx, G);
  else if (G.screen === 'refits') drawRefits(ctx, G);
  else if (G.screen === 'feats') drawFeats(ctx, G);
  else if (G.screen === 'debrief') drawDebrief(ctx, G);
  requestAnimationFrame(frame);
}
function say0(m) { announce(m); }
requestAnimationFrame(frame);
