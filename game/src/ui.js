// Canvas UI primitives: panels, buttons, bars, round gauges, compass strip.
export const INK = '#fff7e8', DIM = '#d8c9a8', GOLD = '#ffc94d', TEAL = '#2ee6c8',
  RED = '#ff6b57', PANEL = 'rgba(24,16,12,0.82)', PANEL2 = 'rgba(46,28,18,0.88)';

export function panel(ctx, x, y, w, h, fill = PANEL, stroke = 'rgba(255,201,77,0.45)') {
  ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
}
export function text(ctx, s, x, y, size = 14, color = INK, align = 'left', weight = 600) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(String(s), x, y);
}
export function chip(ctx, s, x, y, color = GOLD) {
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(s).width + 16;
  ctx.fillStyle = 'rgba(20,12,8,0.75)'; ctx.strokeStyle = color; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y - 15, w, 21, 10); ctx.fill(); ctx.stroke();
  text(ctx, s, x + w / 2, y, 12, color, 'center', 700);
  return w;
}
export function button(ctx, G, x, y, w, h, label, action, opts = {}) {
  const hover = G.mouse && G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = opts.disabled ? 'rgba(70,58,48,0.8)' : hover ? '#b3541e' : opts.primary ? '#c75b21' : 'rgba(60,38,24,0.92)';
  ctx.strokeStyle = opts.primary ? GOLD : 'rgba(255,201,77,0.55)'; ctx.lineWidth = opts.primary ? 2 : 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + (opts.size || 15) * 0.36, opts.size || 15,
    opts.disabled ? '#9a8b74' : INK, 'center', 800);
  if (!opts.disabled) G.buttons.push({ x, y, w, h, action });
}
export function bar(ctx, x, y, w, h, frac, color, label, valueText) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, Math.min(1, frac)) * w, h, 4); ctx.fill();
  if (label) text(ctx, label, x, y - 4, 11, DIM, 'left', 700);
  if (valueText) text(ctx, valueText, x + w, y - 4, 11, INK, 'right', 700);
}
// Round instrument gauge with ticks, needle, label and digital readout.
export function gauge(ctx, cx, cy, r, label, value, min, max, unit, dangerFrom = null) {
  ctx.fillStyle = '#17110d'; ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  for (let i = 0; i <= 10; i++) {
    const a = a0 + (a1 - a0) * i / 10, big = i % 5 === 0;
    ctx.strokeStyle = dangerFrom != null && min + (max - min) * i / 10 >= dangerFrom ? RED : '#e8dcc0';
    ctx.lineWidth = big ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - (big ? 11 : 7)), cy + Math.sin(a) * (r - (big ? 11 : 7)));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); ctx.stroke();
  }
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = a0 + (a1 - a0) * t;
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.beginPath();
  ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13)); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  text(ctx, label, cx, cy + r * 0.52, 10.5, DIM, 'center', 800);
  text(ctx, `${Math.round(value)}${unit}`, cx, cy + r * 0.52 + 15, 12.5, INK, 'center', 800);
}
export function attitudeBall(ctx, cx, cy, r, pitchDeg, bankDeg) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-bankDeg * Math.PI / 180);
  const py = pitchDeg * 2.2;
  ctx.fillStyle = '#7ec8e8'; ctx.fillRect(-r * 1.4, -r * 1.4 + py, r * 2.8, r * 1.4);
  ctx.fillStyle = '#b3541e'; ctx.fillRect(-r * 1.4, py, r * 2.8, r * 1.4);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, py); ctx.lineTo(r, py); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - 9, cy); ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx + 9, cy); ctx.lineTo(cx + r * 0.62, cy); ctx.stroke();
  text(ctx, 'ATTITUDE', cx, cy + r * 0.72, 10.5, DIM, 'center', 800);
}
export function compassStrip(ctx, cx, y, w, heading) {
  panel(ctx, cx - w / 2, y - 17, w, 34, 'rgba(16,12,9,0.9)');
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -60; d <= 60; d += 5) {
    const h = ((Math.round((heading + d) / 5) * 5) % 360 + 360) % 360;
    const x = cx + (h - heading > 180 ? h - heading - 360 : h - heading < -180 ? h - heading + 360 : h - heading) * (w / 130);
    if (x < cx - w / 2 + 8 || x > cx + w / 2 - 8) continue;
    if (names[h]) text(ctx, names[h], x, y + 5, 14, GOLD, 'center', 800);
    else if (h % 30 === 0) text(ctx, String(h / 10).padStart(2, '0'), x, y + 5, 11.5, INK, 'center', 700);
    else { ctx.fillStyle = DIM; ctx.fillRect(x, y - 4, 1.4, 7); }
  }
  ctx.fillStyle = RED; ctx.beginPath();
  ctx.moveTo(cx - 6, y - 17); ctx.lineTo(cx + 6, y - 17); ctx.lineTo(cx, y - 7); ctx.fill();
  text(ctx, `HDG ${String(Math.round(heading)).padStart(3, '0')}°`, cx, y + 30, 11, GOLD, 'center', 800);
}
export function wrap(ctx, s, x, y, maxW, size = 13, color = INK, lh = 17) {
  ctx.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = String(s).split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) { text(ctx, line, x, yy, size, color); line = w; yy += lh; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lh;
}
