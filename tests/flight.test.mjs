// SALAR LINE logic tests — pure modules only, no DOM. Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACTS, STRIPS, AIRFRAMES, REFITS, FEATS, airframeById, stripById } from '../game/src/config.js';
import { makeRng } from '../game/src/rng.js';
import { biomeAt, makeThermals, thermalLiftAt, ringRoute, windAt, crosswindKt } from '../game/src/world.js';
import { stepFlight, gradeLanding, stallSpeedKt, damageEffects, hypoxiaOnsetFt } from '../game/src/physics.js';
import { newCareer, planSortie, settleSortie, checkFeats, buyRefit, contractUnlocked } from '../game/src/state.js';

const mule = airframeById('mule');
function airborne(over = {}) {
  return { x: 66, y: 30, altFt: 14000, aglFt: 2200, heading: 90, speedKt: 95, vsFpm: 0,
    pitch: 0, bank: 0, throttle: 0.7, flaps: false, gearDown: false, onGround: false,
    fuelGal: 40, heat: 20, hypoxia: 0, oxygenPct: 100, clockMin: 390, thermalFpm: 0, stalled: false,
    damage: { engine: 0, 'left wing': 0, 'right wing': 0, tail: 0, gear: 0, prop: 0 }, ...over };
}
const env = (over = {}) => ({ thermals: [], wind: { dirDeg: 250, kt: 6, gustKt: 2 },
  weatherKey: 'calm', clockMin: 390, rng: makeRng(3), ...over });

test('content counts: 14 contracts, 10 strips, 4 airframes, 20 refits, 28 feats', () => {
  assert.equal(CONTRACTS.length, 14); assert.equal(STRIPS.length, 10);
  assert.equal(AIRFRAMES.length, 4); assert.equal(REFITS.length, 20); assert.equal(FEATS.length, 28);
  for (const c of CONTRACTS) { assert.ok(stripById(c.from)); assert.ok(stripById(c.to)); assert.ok(c.pay > 0); }
  assert.deepEqual([...new Set(CONTRACTS.map(c => c.type))].sort(), ['airdrop', 'delivery', 'photo', 'rescue']);
});

test('rng is deterministic per seed', () => {
  const a = makeRng(42), b = makeRng(42);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
  assert.notEqual(makeRng(1)(), makeRng(2)());
});

test('stall: slow + nose-up sinks and drops the nose; VG refit lowers stall', () => {
  const s = airborne({ speedKt: 30, pitch: 14, throttle: 0.25 });
  for (let i = 0; i < 60; i++) stepFlight(s, mule, {}, { pitch: 1, roll: 0, throttleDelta: 0 }, env(), 1 / 30);
  assert.equal(s.stalled, true);
  assert.ok(s.vsFpm < -300, `vs ${s.vsFpm}`);
  assert.equal(stallSpeedKt(mule, { vg: 1 }), stallSpeedKt(mule, {}) - 6);
});

test('thermal column gives real lift; glider soars harder', () => {
  const thermals = [{ x: 66, y: 30, r: 3, strength: 900 }];
  assert.ok(thermalLiftAt(thermals, 66, 30, 14000) > 800);
  assert.equal(thermalLiftAt(thermals, 20, 20, 14000), 0);
  const s1 = airborne(), s2 = airborne();
  for (let i = 0; i < 90; i++) {
    stepFlight(s1, mule, {}, { pitch: 0, roll: 0, throttleDelta: 0 }, env({ thermals }), 1 / 30);
    stepFlight(s2, airframeById('glider'), {}, { pitch: 0, roll: 0, throttleDelta: 0 }, env({ thermals }), 1 / 30);
  }
  assert.ok(s1.vsFpm > 400, `mule vs ${s1.vsFpm}`);
  assert.ok(s2.thermalFpm >= s1.thermalFpm);
});

test('fuel planner: trip + 30-min reserve, overweight and short-fuel warnings', () => {
  const plan = planSortie(CONTRACTS[3], mule, {});
  assert.ok(plan.distKm > 40 && plan.tripGal > 0 && plan.reserveGal > 0);
  assert.ok(plan.fuelGal >= plan.tripGal + plan.reserveGal);
  assert.equal(plan.overweight, false);
  assert.equal(planSortie(CONTRACTS[3], mule, {}, 4).shortFuel, true);
  assert.equal(planSortie(CONTRACTS[3], mule, {}, null, 9999).overweight, true);
  assert.ok(planSortie(CONTRACTS[3], mule, { tank: 1 }).tankGal > plan.tankGal);
});

test('landing grades S..D respond to sink, centreline, crosswind credit', () => {
  const base = { speedKt: 47, stallKt: 38, centreM: 1, headingDiffDeg: 2, crossKt: 4, surface: 'salt crust', frame: mule };
  assert.equal(gradeLanding({ ...base, sinkFpm: -90 }).grade, 'S');
  assert.ok(gradeLanding({ ...base, sinkFpm: -900 }).score < gradeLanding({ ...base, sinkFpm: -200 }).score);
  assert.ok(gradeLanding({ ...base, sinkFpm: -300, crossKt: 14 }).score >
            gradeLanding({ ...base, sinkFpm: -300, crossKt: 2 }).score);
  assert.ok(gradeLanding({ ...base, sinkFpm: -800, surface: 'ice gravel' }).damage >
            gradeLanding({ ...base, sinkFpm: -800, surface: 'salt crust', refits: { tundra: 1 } }).damage);
});

test('damage changes handling: power, roll bias, gear', () => {
  const fx = damageEffects({ engine: 0.8, 'left wing': 0, 'right wing': 0.9, tail: 0.5, gear: 0.8, prop: 0.4 });
  assert.ok(fx.power < 0.65); assert.ok(fx.rollBias > 8); assert.equal(fx.gearOk, false);
  assert.ok(damageEffects({}).power === 1);
});

test('hypoxia builds above onset, oxygen refit raises onset', () => {
  assert.equal(hypoxiaOnsetFt({ o2: 1 }), hypoxiaOnsetFt({}) + 3000);
  const s = airborne({ altFt: 16500 });
  for (let i = 0; i < 300; i++) stepFlight(s, mule, {}, { pitch: 1, roll: 0, throttleDelta: 0 }, env(), 1 / 30);
  assert.ok(s.hypoxia > 0.2 && s.oxygenPct < 85);
});

test('world: biomes recognisable, rings bow off direct line, katabatic veers', () => {
  assert.equal(biomeAt(66, 28), 'salt');
  assert.equal(biomeAt(92, 52), 'laguna');
  assert.equal(biomeAt(104, 24), 'lithium');
  assert.equal(biomeAt(58, 80), 'mesa');
  const rings = ringRoute(stripById('salar'), stripById('mesa'), 4, 11);
  assert.equal(rings.length, 4);
  assert.ok(rings.every(r => r.altFt > 13000));
  assert.ok(windAt('katabatic', 20, 80, 1200).kt > windAt('katabatic', 20, 80, 900).kt);
  assert.ok(crosswindKt({ dirDeg: 180, kt: 20 }, 90) > 19);
  assert.ok(makeThermals(7).length >= 8);
});

test('career: unlock chain, refit purchase, payout, feats', () => {
  const c = newCareer();
  assert.equal(contractUnlocked(c, CONTRACTS[0]), true);
  assert.equal(contractUnlocked(c, CONTRACTS[1]), false);
  c.done[1] = 1; assert.equal(contractUnlocked(c, CONTRACTS[1]), true);
  c.pesos = 1000; assert.equal(buyRefit(c, 'tundra'), true); assert.equal(c.pesos, 700);
  assert.equal(buyRefit(c, 'tundra'), false);
  const settle = settleSortie(CONTRACTS[0], { ringsHit: 3, grade: 'S', damageTotal: 0, fuelUsedGal: 10 }, {});
  assert.ok(settle.net > CONTRACTS[0].pay && settle.stars === 3);
  c.sorties = 1; c.stars = { 1: 3 };
  const earned = checkFeats(c, { grade: 'S', landed: true, thermalMin: 2 });
  assert.ok(earned.includes('First Dawn') && earned.includes('S-Grade Touchdown'));
});

test('full sortie simulation: takeoff roll, climb, fuel burn, no NaN', () => {
  const s = airborne({ onGround: true, altFt: 11800, aglFt: 0, speedKt: 0, throttle: 0, fuelGal: 40 });
  const fuel0 = s.fuelGal;
  for (let i = 0; i < 30 * 90; i++) {
    const pitch = s.speedKt > 48 ? 0.8 : 0;
    stepFlight(s, mule, {}, { pitch, roll: 0, throttleDelta: 0.6 }, env(), 1 / 30);
    if (s.altFt > 13500) break;
  }
  assert.equal(s.onGround, false);
  assert.ok(s.altFt > 12500, `alt ${s.altFt}`);
  assert.ok(s.fuelGal < fuel0);
  for (const v of [s.x, s.y, s.altFt, s.speedKt, s.heading]) assert.ok(Number.isFinite(v));
});
