// Flight model: pitch/bank/throttle/flaps/gear/brakes, stall, engine heat, fuel burn,
// oxygen/hypoxia, thermal lift, dust turbulence, 6-part damage effects. Pure step
// function over a plain state object — imported by Node tests, no DOM anywhere.
import { clamp, rad, angDiff } from './rng.js';
import { thermalLiftAt, terrainFt } from './world.js';

export function stallSpeedKt(frame, refits = {}, damage = {}) {
  let v = frame.stall - (refits.vg ? 6 : 0);
  v += (damage['left wing'] || 0) * 4 + (damage['right wing'] || 0) * 4; // bent wings stall early
  return v;
}
export function hypoxiaOnsetFt(refits = {}) { return 12500 + (refits.o2 ? 3000 : 0); }
export function burnGalPerHour(frame, throttle, refits = {}) {
  let b = frame.burn * (0.25 + throttle * throttle * 1.15);
  if (refits.lean) b *= 0.86;
  if (refits.prop) b *= 1.05;
  return b;
}
export function cruiseKt(frame, refits = {}) { return frame.cruise + (refits.prop ? 7 : 0); }

// Damage (0..1 per part) -> handling multipliers. This is what makes damage matter.
export function damageEffects(damage = {}, refits = {}) {
  const wing = ((damage['left wing'] || 0) + (damage['right wing'] || 0)) / 2;
  return {
    power: 1 - (damage.engine || 0) * 0.55 - (damage.prop || 0) * 0.3,
    rollRate: 1 - wing * (refits.spar ? 0.25 : 0.5),
    rollBias: ((damage['right wing'] || 0) - (damage['left wing'] || 0)) * 14, // deg bank pull
    yawWobble: (damage.tail || 0) * 6,
    gearOk: (damage.gear || 0) < 0.7,
    drag: 1 + wing * 0.18 + (damage.tail || 0) * 0.1,
  };
}

// Advance the aircraft dt seconds. ctrl: {pitch -1..1, roll -1..1, throttleDelta, brake}
// env: {thermals, wind {dirDeg,kt,gustKt}, weatherKey, clockMin, rng}
export function stepFlight(s, frame, refits, ctrl, env, dt) {
  const fx = damageEffects(s.damage, refits);
  const stall = stallSpeedKt(frame, refits, s.damage);
  // Controls -> attitude
  s.bank = clamp(s.bank + (ctrl.roll * 55 * frame.turn * fx.rollRate + fx.rollBias * 0.4) * dt, -62, 62);
  if (!ctrl.roll) s.bank *= Math.pow(0.35, dt); // wings level themselves, slowly
  s.pitch = clamp(s.pitch + ctrl.pitch * 26 * dt, -24, 26);
  if (!ctrl.pitch) s.pitch *= Math.pow(0.5, dt);
  s.throttle = clamp(s.throttle + (ctrl.throttleDelta || 0) * dt, 0, 1);
  if (s.fuelGal <= 0) s.throttle = 0;
  // Heading from bank (coordinated turn), tail damage adds wobble
  const turnRate = Math.tan(rad(s.bank)) * 1091 / Math.max(45, s.speedKt) * frame.turn;
  s.heading = (s.heading + turnRate * dt + Math.sin(env.clockMin * 2 + s.x) * fx.yawWobble * dt) % 360;
  if (s.heading < 0) s.heading += 360;
  // Speed: thrust vs drag vs gravity component of pitch; flaps/gear add drag
  const density = clamp(1 - Math.max(0, s.altFt - 10000) / 26000, 0.55, 1); // thin air up high
  const target = (cruiseKt(frame, refits) * (0.35 + s.throttle * 0.85) * fx.power) / fx.drag
    - s.pitch * 1.7 - (s.flaps ? 9 : 0) - (s.gearDown ? 6 : 0);
  s.speedKt += clamp(target - s.speedKt, -22 * dt, 14 * dt);
  // Vertical: pitch/climb capability, stall sink, thermal lift, dust turbulence
  const climbCap = frame.climb * (refits.turbo && s.altFt > 12000 ? 1.18 : 1) * density * fx.power;
  let vs = Math.sin(rad(s.pitch)) * s.speedKt * 101.3; // kt -> fpm along flight path
  vs = clamp(vs, -2600, Math.max(120, climbCap));
  s.stalled = s.speedKt < stall && !s.onGround;
  if (s.stalled) { vs -= (stall - s.speedKt) * 55; s.pitch -= 9 * dt; } // nose drops
  const lift = thermalLiftAt(env.thermals || [], s.x, s.y, s.altFt);
  s.thermalFpm = lift;
  vs += lift * (frame.id === 'glider' ? 1.35 : 1);
  if (env.weatherKey === 'dust') vs += Math.sin(env.clockMin * 7.3 + s.y * 3) * 320 * (env.rng ? 0.6 + env.rng() * 0.8 : 1);
  if (env.weatherKey === 'katabatic') vs += Math.sin(env.clockMin * 3.1 + s.x * 2) * 210;
  s.vsFpm += (vs - s.vsFpm) * Math.min(1, dt * 2.2);
  // Position: airspeed along heading + wind drift
  const ktToKmS = 0.000514444;
  const gs = s.onGround ? s.speedKt : s.speedKt;
  s.x += Math.sin(rad(s.heading)) * gs * ktToKmS * dt + Math.sin(rad(env.wind.dirDeg + 180)) * env.wind.kt * ktToKmS * dt * (s.onGround ? 0 : 1);
  s.y += Math.cos(rad(s.heading)) * gs * ktToKmS * dt + Math.cos(rad(env.wind.dirDeg + 180)) * env.wind.kt * ktToKmS * dt * (s.onGround ? 0 : 1);
  if (!s.onGround) s.altFt += s.vsFpm / 60 * dt;
  const ground = terrainFt(s.x, s.y);
  s.aglFt = s.altFt - ground;
  // Engine heat + fuel + oxygen
  const heatRate = (s.throttle > 0.82 ? (s.throttle - 0.82) * 46 : -7) * (refits.heat ? 0.6 : 1);
  s.heat = clamp(s.heat + heatRate * dt, 0, 118);
  if (s.heat > 108 && env.rng && env.rng() < dt * 0.05) s.damage.engine = clamp((s.damage.engine || 0) + 0.15, 0, 1);
  s.fuelGal = Math.max(0, s.fuelGal - burnGalPerHour(frame, s.throttle, refits) / 3600 * dt * (s.onGround && s.speedKt < 2 ? 0.15 : 1));
  const onset = hypoxiaOnsetFt(refits);
  s.hypoxia = s.altFt > onset ? clamp(s.hypoxia + dt * (s.altFt - onset) / 9000, 0, 1) : clamp(s.hypoxia - dt * 0.08, 0, 1);
  s.oxygenPct = Math.round((1 - s.hypoxia) * 100);
  // Ground roll: brakes + rolling friction; lift-off when fast enough and pitching up
  if (s.onGround) {
    s.altFt = ground; s.aglFt = 0; s.vsFpm = 0;
    if (ctrl.brake) s.speedKt = Math.max(0, s.speedKt - 16 * dt);
    if (s.throttle < 0.15) s.speedKt = Math.max(0, s.speedKt - 3.5 * dt);
    if (s.speedKt > stall + 6 && s.pitch > 4) { s.onGround = false; s.altFt = ground + 12; }
  }
  s.clockMin += dt / 60;
  return s;
}

// Touchdown quality -> score 0..100, grade S-D, damage, verdict lines.
export function gradeLanding({ sinkFpm, speedKt, stallKt, centreM, headingDiffDeg, crossKt, surface, frame, refits = {} }) {
  const sink = Math.abs(sinkFpm);
  let score = 100;
  score -= clamp((sink - 120) / 9, 0, 42);                       // sink rate dominates
  score -= clamp(Math.abs(speedKt - (stallKt + 9)) * 0.9, 0, 20);
  score -= clamp(Math.abs(centreM) * 1.1, 0, 18);                // centreline offset
  score -= clamp(Math.abs(headingDiffDeg) * 0.8, 0, 14);
  const crossBonus = clamp(crossKt - 6, 0, 10) * 0.7;            // credit for a hard wind
  score = clamp(score + crossBonus, 0, 100);
  const rough = { 'salt crust': 0.4, 'cinder': 0.7, 'packed dirt': 0.8, 'gravel': 1, 'sand': 1.1,
    'grass strip': 0.9, 'graded rock': 1.2, 'ice gravel': 1.25 }[surface] ?? 1;
  let dmg = clamp((sink - 420) / 900, 0, 0.85) * rough / frame.rough;
  if (refits.tundra) dmg *= 0.6;
  if (refits.armor) dmg *= 0.65;
  if (refits.skis && surface === 'ice gravel') dmg *= 0.5;
  const grade = score >= 92 ? 'S' : score >= 80 ? 'A' : score >= 66 ? 'B' : score >= 50 ? 'C' : 'D';
  const notes = [
    sink < 180 ? 'Feather touchdown' : sink < 420 ? 'Firm arrival' : sink < 800 ? 'Heavy thump — gear groans' : 'Slammed in. Something bent.',
    Math.abs(centreM) < 3 ? 'On the centreline' : Math.abs(centreM) < 9 ? 'Off centre, recoverable' : 'Edge of the strip!',
    crossKt >= 9 ? `Crosswind ${Math.round(crossKt)} kt handled` : `Crosswind ${Math.round(crossKt)} kt`,
  ];
  return { score: Math.round(score), grade, damage: dmg, notes, crossBonus: Math.round(crossBonus) };
}
export { angDiff };
