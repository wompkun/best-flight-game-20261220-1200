// Procedural WebAudio: engine putter, wind rush, ring chime, touchdown thump, stall horn.
// Created lazily on first user gesture; fully guarded so headless/shot mode stays silent.
export function makeAudio() {
  let ctx = null, engine = null, wind = null, muted = false;
  function ensure() {
    if (ctx || typeof AudioContext === 'undefined') return;
    try {
      ctx = new AudioContext();
      const mk = (type, freq, gain) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = freq; g.gain.value = 0;
        o.connect(g).connect(ctx.destination); o.start();
        return { o, g, base: gain };
      };
      engine = mk('sawtooth', 62, 0.05);
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 700;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(filt).connect(g).connect(ctx.destination); src.start();
      wind = { filt, g };
    } catch { ctx = null; }
  }
  function blip(freq, dur, gain, type = 'sine') {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  }
  return {
    unlock: ensure,
    toggleMute() { muted = !muted; if (muted && engine) { engine.g.gain.value = 0; wind.g.gain.value = 0; } return muted; },
    get muted() { return muted; },
    update(throttle, speedKt, flying) {
      if (!ctx || muted) return;
      engine.o.frequency.value = 52 + throttle * 88;
      engine.g.gain.value = flying ? 0.018 + throttle * 0.045 : 0;
      wind.filt.frequency.value = 380 + speedKt * 7;
      wind.g.gain.value = flying ? Math.min(0.05, speedKt / 2600) : 0;
    },
    ring() { blip(880, 0.35, 0.09); setTimeout(() => blip(1318, 0.4, 0.07), 90); },
    thump(hard) { blip(hard ? 58 : 84, 0.3, hard ? 0.22 : 0.1, 'triangle'); },
    horn() { blip(392, 0.18, 0.05, 'square'); },
    click() { blip(660, 0.06, 0.04); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.45, 0.08), i * 130)); },
  };
}
