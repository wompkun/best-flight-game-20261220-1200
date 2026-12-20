// Career state, fuel & weight planner, sortie lifecycle, payout, feats. Pure logic.
import { CONTRACTS, REFITS, FEATS, RESERVE_MIN, stripById, airframeById } from './config.js';
import { clamp, distKm } from './rng.js';
import { burnGalPerHour, cruiseKt } from './physics.js';

export function newCareer() {
  return { pesos: 900, done: {}, stars: {}, ownedFrames: ['mule'], frameId: 'mule',
    refits: {}, feats: {}, stripsVisited: ['salar'], sorties: 0, log: [], endlessBest: 0 };
}
export function contractUnlocked(career, c) {
  return c.id === 1 || !!career.done[c.id - 1] || !!career.done[c.id];
}
export function seasonProgress(career) {
  const done = CONTRACTS.filter(c => career.done[c.id]).length;
  return { done, total: CONTRACTS.length, stars: Object.values(career.stars).reduce((a, b) => a + b, 0) };
}

// Fuel & weight planner shown before every sortie: distance, time, burn, 30-min
// reserve, payload vs cargo capacity, overweight warning. All numbers real.
export function planSortie(contract, frame, refits = {}, fuelGal = null, payloadKg = null) {
  const from = stripById(contract.from), to = stripById(contract.to);
  const dist = distKm(from.x, from.y, to.x, to.y) * 1.18; // ring-route detour factor
  const cruise = cruiseKt(frame, refits);
  const hours = dist / (cruise * 1.852);
  const burn = burnGalPerHour(frame, 0.72, refits);
  const tripGal = burn * hours;
  const reserveGal = burn * RESERVE_MIN / 60;
  const tankGal = frame.tank * (refits.tank ? 1.3 : 1);
  const payload = payloadKg ?? Math.round(frame.cargo * (0.45 + (contract.id % 5) * 0.11));
  const fuel = fuelGal ?? Math.min(tankGal, Math.ceil(tripGal + reserveGal + 4));
  const grossKg = 780 + payload + fuel * 2.72;
  const mtowKg = 780 + frame.cargo + tankGal * 2.72;
  return { distKm: Math.round(dist), minutes: Math.round(hours * 60), cruiseKt: cruise,
    burnGph: +burn.toFixed(1), tripGal: +tripGal.toFixed(1), reserveGal: +reserveGal.toFixed(1),
    tankGal: Math.round(tankGal), fuelGal: fuel, payloadKg: payload,
    overweight: payload > frame.cargo || grossKg > mtowKg,
    shortFuel: fuel < tripGal + reserveGal,
    verdict: payload > frame.cargo ? 'OVERWEIGHT — payload exceeds cargo bay'
      : fuel < tripGal + reserveGal ? 'BELOW RESERVE — add fuel or divert plan'
      : 'Plan legal: trip + 30 min reserve aboard' };
}

// Payout: base, ring/photo/drop bonuses, grade multiplier, damage + fuel deductions.
export function settleSortie(contract, result, refits = {}) {
  const ringBonus = result.ringsHit * (contract.type === 'photo' && refits.camera ? 90 : 45);
  const gradeMul = { S: 1.35, A: 1.18, B: 1.0, C: 0.82, D: 0.6 }[result.grade] || 1;
  let gross = Math.round((contract.pay + ringBonus) * gradeMul);
  if (contract.type === 'rescue' && refits.beacon) gross = Math.round(gross * 1.15);
  const repair = Math.round(result.damageTotal * 620);
  const fuelCost = Math.round(result.fuelUsedGal * 6);
  const net = Math.max(0, gross - repair - fuelCost);
  const stars = result.grade === 'S' || result.grade === 'A' ? 3 : result.grade === 'B' ? 2 : 1;
  return { gross, ringBonus, repair, fuelCost, net, stars };
}

// Feat checks from career + last sortie facts. Returns newly earned feat names.
export function checkFeats(career, facts = {}) {
  const earned = [];
  const give = i => { const f = FEATS[i]; if (f && !career.feats[f.id]) { career.feats[f.id] = 1; earned.push(f.name); } };
  if (career.sorties >= 1) give(0);
  if ((career.stripsVisited || []).includes('salar') && career.sorties >= 3) give(1);
  if (Object.values(career.stars).some(s => s >= 3)) give(2);
  if (facts.grade === 'S') give(3);
  if (facts.thermalMin >= 1) give(4);
  if (facts.weather === 'dust' && facts.landed) give(5);
  if (facts.weather === 'katabatic' && facts.landed) give(6);
  if (facts.fuelLeftPct >= 55) give(7);
  if (facts.payloadPct <= 40 && facts.landed) give(8);
  if (facts.payloadPct >= 90 && facts.landed) give(9);
  if (facts.type === 'photo' && facts.ringsHit >= 4) give(10);
  if (facts.type === 'airdrop' && facts.ringsHit >= 4) give(11);
  if (facts.type === 'rescue' && facts.landed) give(12);
  if (facts.crossKt >= 11 && facts.landed) give(13);
  if (Math.abs(facts.centreM ?? 99) < 2 && facts.landed) give(14);
  if (facts.sinkFpm != null && Math.abs(facts.sinkFpm) < 110 && facts.landed) give(15);
  if (facts.deadStick && facts.landed) give(16);
  if (facts.birdStrike && facts.landed) give(17);
  if (facts.maxAltFt >= 16000 && facts.landed) give(18);
  if (seasonProgress(career).done >= CONTRACTS.length) give(19);
  if ((career.stripsVisited || []).length >= 10) give(20);
  if ((career.ownedFrames || []).length >= 4) give(21);
  if (Object.keys(career.refits || {}).length >= 8) give(22);
  if (career.pesos >= 20000) give(23);
  if (seasonProgress(career).done >= 7 && facts.damageTotal === 0) give(24);
  if ((career.endlessBest || 0) >= 10) give(25);
  if (career.done[12]) give(26);
  if (career.done[14]) give(27);
  return earned;
}

export function buyRefit(career, refitId) {
  const r = REFITS.find(x => x.id === refitId);
  if (!r || career.refits[refitId] || career.pesos < r.cost) return false;
  career.pesos -= r.cost; career.refits[refitId] = 1; return true;
}
export function buyAirframe(career, frameId) {
  const f = airframeById(frameId);
  if (!f || career.ownedFrames.includes(frameId) || career.pesos < f.price) return false;
  career.pesos -= f.price; career.ownedFrames.push(frameId); career.frameId = frameId; return true;
}
export const clamp01 = v => clamp(v, 0, 1);
