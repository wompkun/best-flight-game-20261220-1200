// Keyboard + mouse input. Drag to steer, click buttons (registered by main).
export function makeInput(canvas, toGameCoords) {
  const keys = new Set();
  const input = { keys, mouse: { x: 0, y: 0, down: false, dragX: 0, dragY: 0 },
    clicks: [], pressed: new Set(),
    axis() { // pitch/roll from keys or mouse drag
      let pitch = 0, roll = 0;
      if (keys.has('arrowup') || keys.has('w')) pitch -= 1;   // push = nose down
      if (keys.has('arrowdown') || keys.has('s')) pitch += 1; // pull = nose up
      if (keys.has('arrowleft') || keys.has('a')) roll -= 1;
      if (keys.has('arrowright') || keys.has('d')) roll += 1;
      if (input.mouse.down && input.steerDrag) {
        roll += Math.max(-1, Math.min(1, input.mouse.dragX / 130));
        pitch += Math.max(-1, Math.min(1, -input.mouse.dragY / 110));
      }
      return { pitch: Math.max(-1, Math.min(1, pitch)), roll: Math.max(-1, Math.min(1, roll)) };
    },
    throttleDelta() {
      let d = 0;
      if (keys.has('shift')) d += 0.55;
      if (keys.has('control') || keys.has('x')) d -= 0.55;
      if (keys.has('r')) d += 0.3;
      if (keys.has('f') && !keys.has('shift')) d -= 0.0; // F is flaps toggle, handled on press
      return d;
    },
    consumePress(k) { const had = input.pressed.has(k); input.pressed.delete(k); return had; },
    drainClicks() { const c = input.clicks; input.clicks = []; return c; },
  };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) input.pressed.add(k);
    keys.add(k);
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointermove', e => {
    const p = toGameCoords(e); input.mouse.x = p.x; input.mouse.y = p.y;
    if (input.mouse.down) { input.mouse.dragX = p.x - input.mouse.startX; input.mouse.dragY = p.y - input.mouse.startY; }
  });
  canvas.addEventListener('pointerdown', e => {
    const p = toGameCoords(e);
    input.mouse.down = true; input.mouse.startX = p.x; input.mouse.startY = p.y;
    input.mouse.dragX = 0; input.mouse.dragY = 0;
    input.clicks.push(p);
  });
  addEventListener('pointerup', () => { input.mouse.down = false; input.mouse.dragX = 0; input.mouse.dragY = 0; });
  return input;
}
