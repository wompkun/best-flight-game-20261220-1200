// All drawing: pseudo-3D dawn desert (chase + cockpit), HUD, chart, title/career
// screens, debrief with flight-recorder trace. Reads game state, registers buttons.
import { CONTRACTS, STRIPS, AIRFRAMES, REFITS, FEATS, WEATHERS, DAMAGE_PARTS, stripById } from './config.js';
import { biomeAt, BIOME_COLORS, terrainFt } from './world.js';
import { clamp, rad, angDiff, hash2, bearingDeg, distKm } from './rng.js';
import { panel, text, chip, button, bar, gauge, attitudeBall, compassStrip, wrap,
  INK, DIM, GOLD, TEAL, RED, PANEL2 } from './ui.js';
import { contractUnlocked, seasonProgress } from './state.js';
import { stallSpeedKt } from './physics.js';

export const W = 1280, H = 720;
const TYPE_ICON = { delivery: '✉ DELIVERY', airdrop: '⬇ AIRDROP', photo: '◎ PHOTO', rescue: '✚ RESCUE' };

// ---------- sky + ground ----------
function drawSky(ctx, horizon, dust) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon + 40);
  if (dust) { g.addColorStop(0, '#8a5a34'); g.addColorStop(0.7, '#c98a4a'); g.addColorStop(1, '#e8b878'); }
  else { g.addColorStop(0, '#2c4a7c'); g.addColorStop(0.45, '#7a6aa8'); g.addColorStop(0.78, '#e87a5a'); g.addColorStop(1, '#ffc94d'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 42);
  // sun low on the horizon + dawn cloud bands
  const sx = W * 0.72, sy = horizon - 26;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
  sg.addColorStop(0, 'rgba(255,240,200,0.95)'); sg.addColorStop(0.25, 'rgba(255,180,90,0.55)'); sg.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = sg; ctx.fillRect(sx - 160, sy - 160, 320, 320);
  ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(70,44,80,0.5)';
  for (let i = 0; i < 6; i++) {
    const y = 36 + i * 34, x = ((i * 317) % 1100) - 60;
    ctx.beginPath(); ctx.ellipse(x, y, 190 - i * 14, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
}
function mesaSilhouettes(ctx, horizon, heading) {
  for (let i = 0; i < 9; i++) {
    const brg = i * 41 + 12, rel = angDiff(brg, heading);
    if (Math.abs(rel) > 62) continue;
    const x = W / 2 + rel * 13.5, w = 120 + hash2(i, 7) * 150, h = 24 + hash2(i, 3) * 40;
    ctx.fillStyle = i % 2 ? 'rgba(122,58,44,0.88)' : 'rgba(94,52,58,0.9)';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, horizon + 4); ctx.lineTo(x - w * 0.34, horizon - h);
    ctx.lineTo(x + w * 0.34, horizon - h); ctx.lineTo(x + w / 2, horizon + 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,170,100,0.35)'; ctx.fillRect(x - w * 0.34, horizon - h, w * 0.68, 4);
  }
}
// Perspective ground: rows of biome quads sampled ahead of the aircraft.
function drawGround(ctx, s, horizon, dust) {
  const fwd = { x: Math.sin(rad(s.heading)), y: Math.cos(rad(s.heading)) };
  const right = { x: Math.cos(rad(s.heading)), y: -Math.sin(rad(s.heading)) };
  const rows = 38, cols = 46;
  const agl = clamp(s.aglFt, 60, 9000);
  for (let i = rows - 1; i >= 0; i--) {
    const t0 = i / rows, t1 = (i + 1) / rows;
    const y0 = horizon + (H - horizon) * Math.pow(t0, 1.65);
    const y1 = horizon + (H - horizon) * Math.pow(t1, 1.65) + 1.5;
    const d = 0.12 + (1 - t0) * (1 - t0) * (10 + agl / 260); // km ahead
    const halfW = d * 1.25 + 0.25;
    for (let j = 0; j < cols; j++) {
      const lat = -halfW + (2 * halfW) * (j + 0.5) / cols;
      const wx = s.x + fwd.x * d + right.x * lat, wy = s.y + fwd.y * d + right.y * lat;
      const b = biomeAt(wx, wy);
      let col = BIOME_COLORS[b];
      const chk = hash2(Math.floor(wx * 2.8), Math.floor(wy * 2.8));
      if (b === 'salt') col = chk > 0.5 ? '#f6eeda' : '#eee1c6';            // salt polygons
      if (b === 'lithium') col = chk > 0.45 ? '#2fbdb2' : '#7fe0d4';        // brine pool grid
      if (b === 'terraces') col = Math.floor(wy * 2.2) % 2 ? '#679c4b' : '#7cae5c';
      if (b === 'laguna') col = chk > 0.6 ? '#f6c3d4' : '#e88fb4';
      if (b === 'canyon') col = chk > 0.5 ? '#a83e24' : '#c85a34';
      if (b === 'puna') col = chk > 0.5 ? '#c6a05c' : '#bb9855';
      const x0 = W * j / cols, x1 = W * (j + 1) / cols + 1;
      ctx.fillStyle = col; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (b === 'laguna' && chk > 0.93 && d < 7) { // flamingo specks
        ctx.fillStyle = '#ff5f9e'; ctx.beginPath();
        ctx.arc((x0 + x1) / 2, (y0 + y1) / 2, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    // distance haze
    ctx.fillStyle = dust ? `rgba(214,150,84,${(1 - t0) * 0.55})` : `rgba(255,170,110,${(1 - t0) * 0.17})`;
    ctx.fillRect(0, y0, W, y1 - y0);
  }
  if (dust) { ctx.fillStyle = 'rgba(205,140,72,0.28)'; ctx.fillRect(0, horizon - 60, W, H - horizon + 60); }
}
// Project a world point to screen; null if behind.
function project(s, horizon, wx, wy, altFt) {
  const d = distKm(s.x, s.y, wx, wy);
  const rel = angDiff(bearingDeg(s.x, s.y, wx, wy), s.heading);
  if (Math.abs(rel) > 68 || d < 0.05) return null;
  const x = W / 2 + rel * 13.2;
  const y = horizon + clamp((s.altFt - altFt) / Math.max(0.4, d) * 0.055, -230, 300);
  return { x, y, d, rel };
}
function drawThermals(ctx, G, horizon) {
  const s = G.fly;
  for (const t of s.thermals) {
    const p = project(s, horizon, t.x, t.y, terrainFt(t.x, t.y));
    if (!p || p.d > 20) continue;
    const wdt = clamp(330 / p.d, 36, 200), hgt = clamp(920 / p.d, 120, 420);
    const cg = ctx.createLinearGradient(0, p.y - hgt, 0, p.y);
    cg.addColorStop(0, 'rgba(255,220,160,0)'); cg.addColorStop(1, 'rgba(255,220,160,0.30)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.moveTo(p.x - wdt / 2, p.y); ctx.lineTo(p.x - wdt * 0.32, p.y - hgt);
    ctx.lineTo(p.x + wdt * 0.32, p.y - hgt); ctx.lineTo(p.x + wdt / 2, p.y); ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,220,0.95)'; ctx.lineWidth = 3.6;
    for (let i = 0; i < 5; i++) {
      const yy = p.y - (i / 5) * hgt, ww = wdt * (1 - i * 0.13);
      ctx.beginPath(); ctx.ellipse(p.x, yy, ww / 2, ww / 6.5, 0, 0.15 * Math.PI, 1.75 * Math.PI); ctx.stroke();
    }
    // rising dust motes
    ctx.fillStyle = 'rgba(255,230,180,0.9)';
    for (let i = 0; i < 7; i++) {
      const ph = (G.time * 0.35 + hash2(i, Math.floor(t.x))) % 1;
      ctx.beginPath(); ctx.arc(p.x + Math.sin(ph * 9 + i) * wdt * 0.3, p.y - ph * hgt, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    if (p.d < 13) text(ctx, `THERMAL +${Math.round(t.strength)} fpm`, p.x, p.y - hgt - 8, 13, '#fff0c8', 'center', 800);
  }
}
function drawRings(ctx, G, horizon) {
  const s = G.fly;
  s.rings.forEach((r, i) => {
    if (r.hit) return;
    const p = project(s, horizon, r.x, r.y, r.altFt);
    if (!p || p.d > 30) return;
    const next = i === s.rings.findIndex(q => !q.hit);
    const radPx = clamp(210 / Math.max(0.5, p.d), 20, 190);
    ctx.strokeStyle = next ? GOLD : 'rgba(255,201,77,0.45)';
    ctx.lineWidth = next ? 7 : 4;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, radPx, radPx * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, radPx * 0.86, radPx * 0.79, 0, 0, Math.PI * 2); ctx.stroke();
    if (next) {
      text(ctx, `${s.contract.type === 'photo' ? 'PHOTO' : s.contract.type === 'airdrop' ? 'DROP' : 'RING'} ${i + 1}/${s.rings.length} · ${r.altFt.toLocaleString()} ft · ${p.d.toFixed(1)} km`,
        p.x, p.y - radPx - 12, 15, GOLD, 'center', 800);
      // guide chevrons
      ctx.fillStyle = TEAL;
      for (let k = 0; k < 3; k++) {
        const cy = p.y + radPx + 16 + k * 15 + Math.sin(G.time * 4 - k) * 3;
        ctx.beginPath(); ctx.moveTo(p.x - 13, cy); ctx.lineTo(p.x + 13, cy); ctx.lineTo(p.x, cy + 10); ctx.fill();
      }
    }
  });
}
function drawRunway(ctx, G, horizon) {
  const s = G.fly, dest = stripById(s.contract.to);
  const p = project(s, horizon, dest.x, dest.y, dest.elev);
  if (!p || p.d > 22) return;
  const near = clamp(1 - p.d / 16, 0.12, 1);
  const wNear = 24 + near * 215, lenPx = 70 + near * 305;
  const dA = angDiff(dest.hdg, s.heading), dB = angDiff(dest.hdg + 180, s.heading);
  const skew = clamp(Math.abs(dA) < Math.abs(dB) ? dA : dB, -50, 50) * 1.6;
  const bx = p.x, by = Math.min(H - 96, p.y + lenPx * 0.55);
  const tx = p.x + skew, ty = by - lenPx;
  const surf = dest.surface === 'salt crust' ? '#e9dfc6' : dest.surface === 'ice gravel' ? '#d7e6ec' : '#7a5c40';
  ctx.fillStyle = surf; ctx.strokeStyle = '#fff7e8'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bx - wNear / 2, by); ctx.lineTo(tx - wNear * 0.09, ty);
  ctx.lineTo(tx + wNear * 0.09, ty); ctx.lineTo(bx + wNear / 2, by); ctx.closePath(); ctx.fill(); ctx.stroke();
  // threshold bars + centreline dashes
  ctx.fillStyle = '#fff';
  for (let i = -2; i <= 2; i++) ctx.fillRect(bx + i * wNear * 0.16 - 3, by - 16, 6, 14);
  for (let i = 1; i <= 6; i++) {
    const t = i / 7, cx = bx + (tx - bx) * t, cy = by + (ty - by) * t, ww = 3 + (1 - t) * 7;
    ctx.fillRect(cx - ww / 2, cy - 3, ww, 5 + (1 - t) * 9);
  }
  // PAPI lights: white/red by glidepath
  const glide = (s.altFt - dest.elev) / Math.max(1, p.d * 3280);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = glide > 0.045 + i * 0.012 ? '#ffffff' : '#ff4030';
    ctx.beginPath(); ctx.arc(bx - wNear / 2 - 16 - i * 15, by - 8, 5, 0, Math.PI * 2); ctx.fill();
  }
  // windsock + strip label
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(bx + wNear / 2 + 24, by); ctx.lineTo(bx + wNear / 2 + 24, by - 44); ctx.stroke();
  ctx.fillStyle = '#ff7a3c'; ctx.beginPath();
  ctx.moveTo(bx + wNear / 2 + 24, by - 44); ctx.lineTo(bx + wNear / 2 + 58, by - 38); ctx.lineTo(bx + wNear / 2 + 24, by - 32); ctx.fill();
  panel(ctx, tx - 150, ty - 52, 300, 40, 'rgba(20,12,8,0.78)');
  text(ctx, `${dest.name.toUpperCase()} · ${dest.elev.toLocaleString()} FT`, tx, ty - 30, 15, GOLD, 'center', 800);
  text(ctx, `${dest.len} m ${dest.surface} · RWY ${String(Math.round(dest.hdg / 10)).padStart(2, '0')}`, tx, ty - 13, 12, INK, 'center', 700);
}

// ---------- aircraft (chase) + cockpit ----------
function drawAircraft(ctx, G, cx, cy, scale) {
  const s = G.fly, f = s.frame;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rad(s.bank) * 0.92); ctx.scale(scale, scale);
  const bob = Math.sin(G.time * 7) * (s.weather === 'dust' ? 3.2 : 1.1);
  ctx.translate(0, bob);
  // wings (flaps deflect trailing edge)
  const flapDrop = s.flaps ? 13 : 0;
  ctx.fillStyle = f.color; ctx.strokeStyle = 'rgba(40,20,10,0.65)'; ctx.lineWidth = 2;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 14, -6); ctx.lineTo(dir * 168, 12 + (dir < 0 ? 0 : 0));
    ctx.lineTo(dir * 172, 30); ctx.lineTo(dir * 60, 26 + flapDrop); ctx.lineTo(dir * 14, 20);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff7e8'; ctx.fillRect(dir > 0 ? 128 : -168, 13, 40, 15); // tip stripes
    ctx.fillStyle = f.color;
    // aileron / damage scorch
    if ((dir < 0 ? s.damage['left wing'] : s.damage['right wing']) > 0.25) {
      ctx.fillStyle = 'rgba(30,22,18,0.75)';
      ctx.beginPath(); ctx.ellipse(dir * 95, 17, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // tailplane + fin
  ctx.fillStyle = f.color;
  ctx.beginPath(); ctx.moveTo(-58, 62); ctx.lineTo(58, 62); ctx.lineTo(46, 80); ctx.lineTo(-46, 80); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-7, 66); ctx.lineTo(0, 6); ctx.lineTo(9, 66); ctx.closePath();
  ctx.fillStyle = '#c73e2e'; ctx.fill(); ctx.stroke();
  text(ctx, 'SL', 1, 52, 13, '#fff7e8', 'center', 900);
  // fuselage
  const fg = ctx.createLinearGradient(-26, 0, 26, 0);
  fg.addColorStop(0, '#8a7a66'); fg.addColorStop(0.5, '#f2e8d5'); fg.addColorStop(1, '#8a7a66');
  ctx.fillStyle = fg;
  ctx.beginPath(); ctx.ellipse(0, 18, 27, 58, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#274b63'; // canopy
  ctx.beginPath(); ctx.ellipse(0, -16, 17, 27, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180,230,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-6, -26, 6, 13, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c73e2e'; ctx.fillRect(-27, 34, 54, 9); // cheatline
  // cargo pod + gear
  ctx.fillStyle = '#6a5138'; ctx.beginPath(); ctx.roundRect(-19, 46, 38, 17, 6); ctx.fill();
  if (s.gearDown) {
    ctx.strokeStyle = '#2b2119'; ctx.lineWidth = 5;
    for (const dir of [-1, 1]) { ctx.beginPath(); ctx.moveTo(dir * 16, 52); ctx.lineTo(dir * 34, 86); ctx.stroke();
      ctx.fillStyle = '#1c1512'; ctx.beginPath(); ctx.ellipse(dir * 36, 92, 10, 13, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(0, 58); ctx.lineTo(0, 84); ctx.stroke();
    ctx.fillStyle = '#1c1512'; ctx.beginPath(); ctx.ellipse(0, 89, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  // prop blur disc ahead of nose (top of frame from behind)
  ctx.strokeStyle = `rgba(240,240,235,${0.25 + s.throttle * 0.4})`; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -46, 58, 11, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#3a2c20'; ctx.beginPath(); ctx.ellipse(0, -44, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // engine smoke trail
  if (s.damage.engine > 0.3) {
    for (let i = 0; i < 8; i++) {
      const ph = (G.time * 1.4 + i / 8) % 1;
      ctx.fillStyle = `rgba(50,44,40,${0.4 * (1 - ph)})`;
      ctx.beginPath(); ctx.arc(cx + Math.sin(ph * 6) * 14, cy - 30 - ph * 90, 6 + ph * 17, 0, Math.PI * 2); ctx.fill();
    }
  }
}
function drawCockpit(ctx, G) {
  const s = G.fly;
  // windshield pillars + glareshield
  ctx.fillStyle = '#241a13';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, 0); ctx.lineTo(150, 470); ctx.lineTo(0, 540); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 120, 0); ctx.lineTo(W - 150, 470); ctx.lineTo(W, 540); ctx.fill();
  ctx.fillRect(0, 0, W, 34);
  // panel
  const py = 478;
  const pg = ctx.createLinearGradient(0, py, 0, H);
  pg.addColorStop(0, '#3a2a1e'); pg.addColorStop(1, '#1d140e');
  ctx.fillStyle = pg; ctx.fillRect(0, py, W, H - py);
  ctx.fillStyle = '#c9a45c'; ctx.fillRect(0, py, W, 3);
  text(ctx, `${s.frame.name} · ${s.contract.name}`, 26, py + 26, 14, GOLD, 'left', 800);
  text(ctx, `OAT −4°C · QNH 1013 · ${WEATHERS[s.weather].label.toUpperCase()}`, W - 26, py + 26, 13, DIM, 'right', 700);
  // seven live gauges
  const gy = py + 108, r = 62, xs = [118, 268, 418, 568, 718, 868, 1018];
  gauge(ctx, xs[0], gy, r, 'AIRSPEED KT', s.speedKt, 0, 180, '', 150);
  attitudeBall(ctx, xs[1], gy, r, s.pitch, s.bank);
  gauge(ctx, xs[2], gy, r, 'ALTITUDE ×100 FT', s.altFt / 100, 0, 220, '');
  gauge(ctx, xs[3], gy, r, 'VSI ×100 FPM', s.vsFpm / 100, -25, 25, '');
  gauge(ctx, xs[4], gy, r, 'RPM ×100', 6 + s.throttle * 19, 0, 30, '', 26);
  gauge(ctx, xs[5], gy, r, 'FUEL GAL', s.fuelGal, 0, Math.max(40, s.tankGal), '');
  gauge(ctx, xs[6], gy, r, 'ENG HEAT °C', 62 + s.heat * 0.55, 40, 130, '°', 112);
  // right stack: gear/flaps/trim lamps + throttle quadrant
  const lx = 1128;
  const lamp = (y, on, label, col = TEAL) => {
    ctx.fillStyle = on ? col : 'rgba(90,76,60,0.7)';
    ctx.beginPath(); ctx.arc(lx, y, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, lx + 16, y + 5, 12.5, on ? INK : DIM, 'left', 800);
  };
  lamp(py + 58, s.gearDown, s.gearDown ? 'GEAR DOWN' : 'GEAR UP');
  lamp(py + 86, s.flaps, s.flaps ? 'FLAPS 20°' : 'FLAPS UP');
  lamp(py + 114, s.thermalFpm > 120, `THERMAL +${Math.round(s.thermalFpm)}`, GOLD);
  lamp(py + 142, s.stalled, 'STALL', RED);
  lamp(py + 170, s.hypoxia > 0.35, `O₂ ${s.oxygenPct}%`, RED);
  bar(ctx, lx - 8, py + 196, 128, 13, s.throttle, GOLD, 'THROTTLE', `${Math.round(s.throttle * 100)}%`);
  // yoke
  ctx.save(); ctx.translate(640, H - 26); ctx.rotate(rad(s.bank) * 0.8);
  ctx.strokeStyle = '#120d0a'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(0, 26, 74, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.restore();
  compassStrip(ctx, 788, 42, 400, s.heading);
}
// ---------- HUD + chart ----------
function drawChart(ctx, G, x, y, w, h) {
  const s = G.fly;
  panel(ctx, x, y, w, h, 'rgba(24,18,14,0.88)');
  text(ctx, 'CHART', x + 10, y + 18, 11, GOLD, 'left', 800);
  const mx = wx => x + 8 + (wx / 132) * (w - 16), my = wy => y + h - 8 - (wy / 96) * (h - 34);
  for (let gx = 0; gx < 22; gx++) for (let gy = 0; gy < 16; gy++) {
    ctx.fillStyle = BIOME_COLORS[biomeAt(gx * 6 + 3, gy * 6 + 3)];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(mx(gx * 6), my(gy * 6 + 6), (w - 16) / 22 + 0.5, (h - 34) / 16 + 0.5);
  }
  ctx.globalAlpha = 1;
  // route + rings + strips
  const from = stripById(s.contract.from), to = stripById(s.contract.to);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(mx(from.x), my(from.y));
  for (const r of s.rings) ctx.lineTo(mx(r.x), my(r.y));
  ctx.lineTo(mx(to.x), my(to.y)); ctx.stroke(); ctx.setLineDash([]);
  for (const st of STRIPS) {
    ctx.fillStyle = st.id === to.id ? GOLD : '#fff7e8';
    ctx.beginPath(); ctx.arc(mx(st.x), my(st.y), st.id === to.id ? 4.4 : 2.6, 0, Math.PI * 2); ctx.fill();
  }
  s.rings.forEach(r => { if (!r.hit) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(mx(r.x), my(r.y), 4.6, 0, Math.PI * 2); ctx.stroke(); } });
  if (G.career.refits.gps) for (const t of s.thermals) {
    ctx.strokeStyle = 'rgba(255,240,200,0.9)'; ctx.beginPath();
    ctx.arc(mx(t.x), my(t.y), 5, 0, Math.PI * 2); ctx.stroke();
  }
  // own ship
  ctx.save(); ctx.translate(mx(s.x), my(s.y)); ctx.rotate(rad(s.heading));
  ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(-5.5, 6); ctx.fill();
  ctx.restore();
  text(ctx, `${to.name} ${distKm(s.x, s.y, to.x, to.y).toFixed(0)} km`, x + w - 10, y + 18, 11, INK, 'right', 800);
}
function drawHud(ctx, G) {
  const s = G.fly, dest = stripById(s.contract.to);
  // top instrument bar: ALT / IAS / HDG always readable
  panel(ctx, 14, 12, 560, 58, 'rgba(18,12,9,0.86)');
  const cell = (x, label, val, col = INK) => {
    text(ctx, label, x, 32, 11, DIM, 'left', 800);
    text(ctx, val, x, 60, 25, col, 'left', 900);
  };
  cell(28, 'ALTITUDE FT', Math.round(s.altFt).toLocaleString());
  cell(196, 'AIRSPEED KT', String(Math.round(s.speedKt)), s.stalled ? RED : INK);
  cell(330, 'HEADING', `${String(Math.round(s.heading)).padStart(3, '0')}°`);
  cell(452, 'VERT FPM', `${s.vsFpm >= 0 ? '+' : ''}${Math.round(s.vsFpm)}`, s.thermalFpm > 150 ? TEAL : INK);
  // objective banner
  const nextRing = s.rings.find(r => !r.hit);
  const obj = s.endless ? `ENDLESS DAWN · ring ${s.ringsHit + 1} · score ${s.score}`
    : nextRing ? `${TYPE_ICON[s.contract.type]} · ${s.contract.name} — ring ${s.ringsHit + 1}/${s.rings.length} at ${nextRing.altFt.toLocaleString()} ft`
    : `${TYPE_ICON[s.contract.type]} · Land at ${dest.name} (${dest.elev.toLocaleString()} ft, ${dest.len} m ${dest.surface})`;
  panel(ctx, 330, 78, 620, 36, 'rgba(120,52,20,0.88)', GOLD);
  text(ctx, obj, 640, 101, 16.5, '#fff7e8', 'center', 800);
  // left systems panel: wind, fuel, heat, oxygen, damage
  panel(ctx, 14, 82, 252, 252, 'rgba(18,12,9,0.84)');
  text(ctx, `WIND ${String(Math.round(s.wind.dirDeg)).padStart(3, '0')}° / ${Math.round(s.wind.kt)} kt G${Math.round(s.wind.kt + s.wind.gustKt)}`, 26, 106, 14.5, TEAL, 'left', 800);
  text(ctx, WEATHERS[s.weather].label, 26, 126, 12.5, DIM, 'left', 700);
  if (s.crossKt != null) text(ctx, `Crosswind at ${dest.name}: ${s.crossKt.toFixed(0)} kt`, 26, 144, 12.5, s.crossKt > 11 ? RED : INK, 'left', 700);
  bar(ctx, 26, 168, 228, 13, s.fuelGal / s.tankGal, s.fuelGal < 9 ? RED : GOLD, 'FUEL', `${s.fuelGal.toFixed(1)} gal`);
  bar(ctx, 26, 204, 228, 13, s.heat / 118, s.heat > 100 ? RED : '#ff9a3c', 'ENGINE HEAT', `${Math.round(62 + s.heat * 0.55)}°C`);
  bar(ctx, 26, 240, 228, 13, 1 - s.hypoxia, s.hypoxia > 0.4 ? RED : TEAL, 'OXYGEN', `${s.oxygenPct}%`);
  text(ctx, 'DAMAGE', 26, 278, 11, DIM, 'left', 800);
  DAMAGE_PARTS.forEach((p, i) => {
    const d = s.damage[p] || 0, bx = 26 + (i % 3) * 78, by = 286 + Math.floor(i / 3) * 24;
    ctx.fillStyle = d < 0.15 ? 'rgba(46,230,200,0.25)' : d < 0.5 ? 'rgba(255,180,60,0.55)' : 'rgba(255,80,60,0.75)';
    ctx.beginPath(); ctx.roundRect(bx, by, 72, 19, 4); ctx.fill();
    text(ctx, p.replace(' wing', ' wg').toUpperCase(), bx + 36, by + 14, 10, INK, 'center', 800);
  });
  drawChart(ctx, G, 1002, 12, 264, 196);
  // bottom-left flight state chips
  let cx = 14;
  cx += chip(ctx, `THR ${Math.round(s.throttle * 100)}%`, cx, H - 18, GOLD) + 8;
  cx += chip(ctx, s.gearDown ? 'GEAR ▼' : 'GEAR ▲', cx, H - 18, s.gearDown ? TEAL : DIM) + 8;
  cx += chip(ctx, s.flaps ? 'FLAPS 20°' : 'FLAPS UP', cx, H - 18, s.flaps ? TEAL : DIM) + 8;
  cx += chip(ctx, `${Math.round(s.aglFt)} FT AGL`, cx, H - 18, s.aglFt < 500 ? RED : INK) + 8;
  if (s.thermalFpm > 120) cx += chip(ctx, `▲ THERMAL +${Math.round(s.thermalFpm)} FPM`, cx, H - 18, TEAL) + 8;
  if (s.stalled) chip(ctx, '⚠ STALL — NOSE DOWN', cx, H - 18, RED);
  text(ctx, `${G.view === 'chase' ? 'CHASE' : 'COCKPIT'} [C] · pause [P] · mute [M]`, W - 16, H - 18, 12, DIM, 'right', 700);
  if (s.msg && G.time < s.msgUntil) {
    panel(ctx, 355, 126, 570, 38, 'rgba(18,12,9,0.88)', TEAL);
    text(ctx, s.msg, 640, 151, 16, TEAL, 'center', 800);
  }
  if (s.hypoxia > 0.25) { // hypoxia vignette
    const vg = ctx.createRadialGradient(640, 360, 240, 640, 360, 720);
    vg.addColorStop(0, 'rgba(20,10,40,0)'); vg.addColorStop(1, `rgba(20,10,50,${s.hypoxia * 0.72})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    text(ctx, 'HYPOXIA — DESCEND OR O₂ ON', 640, 196, 19, '#c9b8ff', 'center', 900);
  }
  if (s.divertPrompt) {
    panel(ctx, 340, 560, 600, 92, 'rgba(90,30,16,0.94)', RED);
    text(ctx, 'DUST FRONT AHEAD — DIVERT OR PUSH?', 640, 592, 19, '#ffd9c9', 'center', 900);
    text(ctx, 'Divert: safe, half pay. Push: full pay, turbulence + bird risk.', 640, 616, 13.5, INK, 'center', 700);
    G.buttons.push({ x: 415, y: 618, w: 190, h: 30, action: 'divert' });
    G.buttons.push({ x: 675, y: 618, w: 190, h: 30, action: 'push' });
    text(ctx, '[V] DIVERT', 510, 639, 14, TEAL, 'center', 900);
    text(ctx, '[B] PUSH THROUGH', 770, 639, 14, GOLD, 'center', 900);
  }
}
export function drawFlight(ctx, G) {
  const s = G.fly;
  const horizon = clamp(318 - s.pitch * 5.5 - clamp(s.aglFt, 0, 6000) / 90, 190, 400);
  ctx.save();
  ctx.translate(640, 380); ctx.rotate(rad(-s.bank) * 0.32); ctx.translate(-640, -380);
  drawSky(ctx, horizon, s.weather === 'dust');
  mesaSilhouettes(ctx, horizon, s.heading);
  drawGround(ctx, s, horizon, s.weather === 'dust');
  drawThermals(ctx, G, horizon);
  drawRunway(ctx, G, horizon);
  drawRings(ctx, G, horizon);
  ctx.restore();
  if (G.view === 'cockpit') drawCockpit(ctx, G);
  else drawAircraft(ctx, G, 640, 512, 1.02);
  drawHud(ctx, G);
  if (G.paused) {
    ctx.fillStyle = 'rgba(10,6,4,0.62)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, 440, 250, 400, 210);
    text(ctx, 'PAUSED', 640, 312, 40, GOLD, 'center', 900);
    text(ctx, 'The dawn waits for no pilot… except now.', 640, 344, 14, DIM, 'center', 600);
    button(ctx, G, 520, 366, 240, 44, 'RESUME  [P]', 'resume', { primary: true });
    button(ctx, G, 520, 418, 240, 38, 'ABANDON SORTIE', 'abandon');
  }
}

// ---------- title / career ----------
export function drawTitle(ctx, G) {
  // living backdrop: dawn over the salt flat, aircraft in frame
  drawFlightBackdrop(ctx, G);
  ctx.fillStyle = 'rgba(16,9,6,0.34)'; ctx.fillRect(0, 0, W, H);
  const c = G.career, prog = seasonProgress(c);
  text(ctx, 'SALAR LINE', 36, 86, 76, '#fff7e8', 'left', 900);
  text(ctx, 'Dawn contracts over the high desert — serum, telescopes, dresses.', 40, 116, 16.5, '#ffe2b0', 'left', 700);
  let cx = 40;
  for (const chipTxt of ['14 CONTRACTS', '10 STRIPS', '4 AIRFRAMES', '20 REFITS', '28 FEATS', '3 WEATHERS']) {
    cx += chip(ctx, chipTxt, cx, 146, GOLD) + 8;
  }
  panel(ctx, 36, 162, 596, 54, 'rgba(18,12,9,0.88)');
  text(ctx, `Season ${prog.done}/${prog.total} contracts · ★ ${prog.stars} · ${c.pesos.toLocaleString()} pesos · ${Object.keys(c.feats).length}/28 feats · ${c.sorties} sorties`,
    52, 196, 16, INK, 'left', 800);
  // airframe cards
  text(ctx, 'AIRFRAME — click to select / buy', 40, 244, 13, GOLD, 'left', 800);
  AIRFRAMES.forEach((f, i) => {
    const x = 36 + i * 152, y = 254, owned = c.ownedFrames.includes(f.id), sel = G.selFrame === f.id;
    panel(ctx, x, y, 144, 118, sel ? 'rgba(120,52,20,0.94)' : 'rgba(24,16,12,0.9)', sel ? GOLD : 'rgba(255,201,77,0.4)');
    ctx.fillStyle = f.color; ctx.beginPath(); ctx.roundRect(x + 10, y + 10, 124, 12, 5); ctx.fill();
    text(ctx, f.name, x + 10, y + 44, 13.5, INK, 'left', 800);
    text(ctx, f.role, x + 10, y + 61, 11, DIM, 'left', 700);
    text(ctx, `${f.cruise} kt · stall ${f.stall}`, x + 10, y + 79, 11.5, INK, 'left', 700);
    text(ctx, `ceil ${(f.ceiling / 1000).toFixed(1)}k ft · ${f.cargo} kg`, x + 10, y + 95, 11.5, INK, 'left', 700);
    text(ctx, owned ? (sel ? '● SELECTED' : 'OWNED') : `${f.price.toLocaleString()} pesos`, x + 10, y + 112, 11.5, owned ? TEAL : GOLD, 'left', 800);
    G.buttons.push({ x, y, w: 144, h: 118, action: 'frame:' + f.id });
  });
  // controls + modes
  panel(ctx, 36, 386, 596, 150, 'rgba(18,12,9,0.88)');
  text(ctx, 'CONTROLS', 52, 412, 13, GOLD, 'left', 800);
  const ctl = [
    '↑↓ / W S pitch (pull = climb)    ←→ / A D bank & turn    drag mouse to steer',
    'SHIFT / CTRL throttle · F flaps · G gear · SPACE brake · C chase/cockpit',
    'Fly the gold rings, mind thermals ▲, dust fronts and katabatic gusts.',
    'Land graded S–D: sink, speed, centreline, heading, crosswind bonus.',
    'Fuel planner + 30-min reserve before every sortie. O₂ above 12,500 ft!',
  ];
  ctl.forEach((l, i) => text(ctx, l, 52, 436 + i * 20, 13.5, INK, 'left', 600));
  button(ctx, G, 36, 548, 188, 46, '↻ ENDLESS DAWN', 'endless', { size: 15 });
  button(ctx, G, 236, 548, 188, 46, `⚙ REFITS (${Object.keys(c.refits).length}/20)`, 'refits', { size: 15 });
  button(ctx, G, 436, 548, 196, 46, `★ FEATS (${Object.keys(c.feats).length}/28)`, 'feats', { size: 15 });
  text(ctx, 'Progress saves in your browser · M mute · seed in URL (?seed=7)', 40, 626, 12.5, DIM, 'left', 600);
  text(ctx, 'Salt flat · red canyon · flamingo lagoon · mesa observatory · lithium pools', 40, 648, 12.5, '#ffe2b0', 'left', 700);
  // contract board (right)
  panel(ctx, 652, 24, 604, 672, 'rgba(18,12,9,0.92)');
  text(ctx, 'DAWN CONTRACT BOARD', 674, 56, 20, GOLD, 'left', 900);
  text(ctx, 'click a contract, check the planner, launch', 1234, 56, 12, DIM, 'right', 700);
  CONTRACTS.forEach((ct, i) => {
    const y = 68 + i * 31, unlocked = contractUnlocked(c, ct), done = c.done[ct.id], sel = G.selContract === ct.id;
    ctx.fillStyle = sel ? 'rgba(160,74,28,0.95)' : i % 2 ? 'rgba(255,247,232,0.05)' : 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.roundRect(664, y, 580, 28, 6); ctx.fill();
    if (sel) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke(); }
    const from = stripById(ct.from), to = stripById(ct.to);
    text(ctx, unlocked ? `${String(ct.id).padStart(2, '0')}` : '🔒', 676, y + 19, 13, DIM, 'left', 800);
    text(ctx, ct.name, 706, y + 19, 14.5, unlocked ? INK : '#8a7a66', 'left', 800);
    text(ctx, `${from.name} → ${to.name}`, 938, y + 19, 10.5, DIM, 'left', 700);
    text(ctx, TYPE_ICON[ct.type].split(' ')[0], 1152, y + 19, 13, TEAL, 'center', 800);
    text(ctx, done ? '★'.repeat(c.stars[ct.id] || 1) : `${ct.pay}`, 1232, y + 19, 13, done ? GOLD : INK, 'right', 800);
    if (unlocked) G.buttons.push({ x: 664, y, w: 580, h: 28, action: 'contract:' + ct.id });
  });
  // selected contract + planner + launch
  const ct = CONTRACTS.find(q => q.id === G.selContract), plan = G.plan;
  const py = 68 + 14 * 31 + 8;
  text(ctx, `${ct.name} — ${ct.cargo}`, 674, py + 18, 16, GOLD, 'left', 900);
  wrap(ctx, `${ct.brief} ${ct.who}. Weather: ${WEATHERS[ct.weather].label}.`, 674, py + 38, 560, 12.5, INK, 16);
  text(ctx, `PLANNER  ${plan.distKm} km · ${plan.minutes} min @ ${plan.cruiseKt} kt · burn ${plan.burnGph} gph · trip ${plan.tripGal} gal + reserve ${plan.reserveGal} gal (30 min)`,
    674, py + 76, 12.5, TEAL, 'left', 800);
  text(ctx, `Payload ${plan.payloadKg} kg · fuel aboard ${plan.fuelGal}/${plan.tankGal} gal — ${plan.verdict}`,
    674, py + 94, 12.5, plan.overweight || plan.shortFuel ? RED : INK, 'left', 800);
  button(ctx, G, 674, py + 104, 52, 40, '− FUEL', 'fuel-', { size: 13 });
  button(ctx, G, 732, py + 104, 52, 40, '+ FUEL', 'fuel+', { size: 13 });
  button(ctx, G, 800, py + 104, 444, 40, `▶  LAUNCH AT DAWN — ${ct.name.toUpperCase()}`, 'launch', { primary: true, size: 16 });
}
function drawFlightBackdrop(ctx, G) {
  const saved = G.fly;
  G.fly = G.backdrop;
  const horizon = 330;
  drawSky(ctx, horizon, false);
  mesaSilhouettes(ctx, horizon, G.backdrop.heading);
  drawGround(ctx, G.backdrop, horizon, false);
  drawThermals(ctx, G, horizon);
  drawRings(ctx, G, horizon);
  drawAircraft(ctx, G, 330, 672, 0.72);
  G.fly = saved;
}
// ---------- refits / feats ----------
export function drawRefits(ctx, G) {
  drawFlightBackdrop(ctx, G);
  ctx.fillStyle = 'rgba(14,8,5,0.72)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'TURNAROUND REFITS', 44, 62, 40, GOLD, 'left', 900);
  text(ctx, `20 upgrades bought with contract pesos · you have ${G.career.pesos.toLocaleString()} pesos · owned ${Object.keys(G.career.refits).length}/20`,
    46, 90, 15, INK, 'left', 700);
  REFITS.forEach((r, i) => {
    const x = 44 + (i % 4) * 302, y = 112 + Math.floor(i / 4) * 104, owned = G.career.refits[r.id];
    panel(ctx, x, y, 290, 92, owned ? 'rgba(20,70,58,0.92)' : 'rgba(24,16,12,0.92)', owned ? TEAL : 'rgba(255,201,77,0.4)');
    text(ctx, r.name, x + 14, y + 28, 15.5, INK, 'left', 800);
    wrap(ctx, r.desc, x + 14, y + 50, 262, 12.5, DIM, 15);
    text(ctx, owned ? '✓ FITTED' : `${r.cost} pesos — click to fit`, x + 14, y + 80, 13, owned ? TEAL : GOLD, 'left', 800);
    if (!owned) G.buttons.push({ x, y, w: 290, h: 92, action: 'refit:' + r.id });
  });
  button(ctx, G, 44, 648, 220, 44, '← CONTRACT BOARD', 'title', { primary: true });
}
export function drawFeats(ctx, G) {
  drawFlightBackdrop(ctx, G);
  ctx.fillStyle = 'rgba(14,8,5,0.72)'; ctx.fillRect(0, 0, W, H);
  const got = Object.keys(G.career.feats).length;
  text(ctx, 'FEATS OF THE SALAR', 44, 62, 40, GOLD, 'left', 900);
  text(ctx, `${got}/28 earned · season ${seasonProgress(G.career).done}/14 contracts · strips visited ${G.career.stripsVisited.length}/10`,
    46, 90, 15, INK, 'left', 700);
  FEATS.forEach((f, i) => {
    const x = 44 + (i % 4) * 302, y = 112 + Math.floor(i / 4) * 66, has = G.career.feats[f.id];
    panel(ctx, x, y, 290, 54, has ? 'rgba(110,74,16,0.94)' : 'rgba(24,16,12,0.85)', has ? GOLD : 'rgba(255,247,232,0.18)');
    text(ctx, has ? '★' : '☆', x + 16, y + 36, 22, has ? GOLD : DIM, 'left', 900);
    text(ctx, f.name, x + 48, y + 34, 14.5, has ? INK : '#9a8b74', 'left', 800);
  });
  button(ctx, G, 44, 648, 220, 44, '← CONTRACT BOARD', 'title', { primary: true });
}
// ---------- debrief ----------
export function drawDebrief(ctx, G) {
  drawFlightBackdrop(ctx, G);
  ctx.fillStyle = 'rgba(14,8,5,0.66)'; ctx.fillRect(0, 0, W, H);
  const d = G.debrief, c = G.career;
  panel(ctx, 54, 28, 1172, 664, 'rgba(20,13,9,0.95)');
  text(ctx, d.endless ? 'ENDLESS DAWN — DEBRIEF' : `DEBRIEF — ${d.contract.name.toUpperCase()}`, 84, 88, 32, GOLD, 'left', 900);
  text(ctx, d.headline, 84, 118, 16, INK, 'left', 700);
  // grade medallion
  ctx.fillStyle = d.grade === 'S' ? GOLD : d.grade === 'A' ? TEAL : '#c97e4a';
  ctx.beginPath(); ctx.arc(150, 212, 62, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff7e8'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, d.grade, 150, 238, 72, '#241a10', 'center', 900);
  text(ctx, `LANDING ${d.landingScore}/100`, 150, 300, 14, INK, 'center', 800);
  text(ctx, '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars), 150, 328, 26, GOLD, 'center', 900);
  d.notes.forEach((n, i) => text(ctx, '• ' + n, 84, 362 + i * 22, 13.5, DIM, 'left', 700));
  // payout ledger
  panel(ctx, 84, 440, 330, 196, PANEL2);
  text(ctx, 'PAYOUT LEDGER', 102, 468, 14, GOLD, 'left', 900);
  const rows = [
    ['Contract + grade bonus', `+${d.settle.gross}`], ['Ring bonus', `+${d.settle.ringBonus}`],
    ['Repairs (damage)', `−${d.settle.repair}`], ['Fuel used', `−${d.settle.fuelCost}`],
    ['NET PESOS', `${d.settle.net}`], ['Career balance', `${c.pesos.toLocaleString()}`],
  ];
  rows.forEach((r, i) => {
    text(ctx, r[0], 102, 496 + i * 22, 13.5, i === 4 ? GOLD : INK, 'left', i === 4 ? 900 : 700);
    text(ctx, r[1], 396, 496 + i * 22, 13.5, i === 4 ? GOLD : INK, 'right', 800);
  });
  // flight recorder trace: altitude + speed
  panel(ctx, 438, 140, 760, 250, PANEL2);
  text(ctx, 'FLIGHT RECORDER — altitude (gold) · airspeed (teal) · rings (dots)', 458, 168, 13.5, GOLD, 'left', 800);
  const rx = 458, ry = 184, rw = 720, rh = 176;
  ctx.strokeStyle = 'rgba(255,247,232,0.25)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(rx, ry + rh * i / 4); ctx.lineTo(rx + rw, ry + rh * i / 4); ctx.stroke(); }
  const trace = d.recorder.length > 1 ? d.recorder : [{ alt: 12000, spd: 90 }, { alt: 14000, spd: 100 }];
  const maxAlt = Math.max(...trace.map(p => p.alt)) * 1.05, minAlt = Math.min(...trace.map(p => p.alt)) * 0.94;
  const plot = (get, max, min, col) => {
    ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.beginPath();
    trace.forEach((p, i) => {
      const x = rx + rw * i / (trace.length - 1), y = ry + rh - (get(p) - min) / (max - min) * rh;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }); ctx.stroke();
  };
  plot(p => p.alt, maxAlt, minAlt, GOLD);
  plot(p => p.spd, 170, 0, TEAL);
  trace.forEach((p, i) => { if (p.ring) { ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(rx + rw * i / (trace.length - 1), ry + 14, 4, 0, Math.PI * 2); ctx.fill(); } });
  text(ctx, `max ${Math.round(maxAlt).toLocaleString()} ft · ${d.ringsHit}/${d.ringsTotal} rings · ${d.minutes} min · fuel left ${d.fuelLeft.toFixed(1)} gal`,
    458, 382, 13, DIM, 'left', 700);
  // feats + season log
  panel(ctx, 438, 406, 760, 230, PANEL2);
  text(ctx, d.newFeats.length ? `NEW FEATS: ${d.newFeats.join(' · ')}` : 'SEASON LOG', 458, 434, 14.5, TEAL, 'left', 900);
  const log = c.log.slice(-6).reverse();
  if (!log.length) text(ctx, 'First entry in the logbook. The salar remembers.', 458, 462, 13.5, DIM, 'left', 600);
  log.forEach((l, i) => text(ctx, l, 458, 462 + i * 21, 13, i ? DIM : INK, 'left', 600));
  text(ctx, `Season ${seasonProgress(c).done}/14 · ★ ${seasonProgress(c).stars} · feats ${Object.keys(c.feats).length}/28 · refits ${Object.keys(c.refits).length}/20`,
    458, 612, 14, GOLD, 'left', 800);
  button(ctx, G, 820, 640, 378, 44, '→ NEXT DAWN (CONTRACT BOARD)', 'title', { primary: true, size: 16 });
  button(ctx, G, 438, 640, 360, 44, '⚙ TURNAROUND REFITS', 'refits', { size: 15 });
}
export { stallSpeedKt };
