// Optional sound, made with Web Audio: porcelain, a soft stop, a steam sigh and a bell. Off until asked for.
(() => {
  'use strict';
  const { LIVE } = window;
  let ctx = null;
  let out;
  let on = false;

  function tone(frequency, { at = 0, length = 0.12, level = 0.12, type = 'sine', bend = 1 } = {}) {
    const t = ctx.currentTime + 0.01 + at;
    const [o, g] = [ctx.createOscillator(), ctx.createGain()];
    o.type = type;
    o.frequency.setValueAtTime(frequency, t);
    o.frequency.exponentialRampToValueAtTime(frequency * bend, t + length);
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + length);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + length + 0.02);
  }
  function steam(length, level) {
    const t = ctx.currentTime + 0.01;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const [s, f, g] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createGain()];
    s.buffer = buffer;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(5200, t);
    f.frequency.exponentialRampToValueAtTime(1800, t + length);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.exponentialRampToValueAtTime(level, t + length * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0005, t + length);
    s.connect(f).connect(g).connect(out);
    s.start(t);
  }
  const SCALE = [0, 2, 4, 7, 9];
  const sounds = {
    set: (n = 0) => { const step = n % 15; const f = 620 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12); tone(f, { length: 0.16, level: 0.09 }); tone(f * 2.76, { length: 0.07, level: 0.04 }); },
    lift: () => tone(480, { length: 0.1, level: 0.07, bend: 1.5 }),
    stop: () => { tone(150, { length: 0.16, level: 0.2, type: 'triangle', bend: 0.7 }); tone(120, { at: 0.09, length: 0.16, level: 0.16, type: 'triangle', bend: 0.7 }); },
    send: () => steam(1.3, 0.12),
    done: () => [784, 988, 1175, 1568].forEach((f, i) => { tone(f, { at: i * 0.11, length: 1.3, level: 0.09 }); tone(f * 2.01, { at: i * 0.11, length: 0.6, level: 0.03 }); }),
    late: () => { tone(392, { length: 0.6, level: 0.1 }); tone(311, { at: 0.22, length: 0.9, level: 0.1 }); },
  };
  function toggle() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0.8; out.connect(ctx.destination); }
    on = !on;
    if (on) ctx.resume().then(() => sounds.set(2)); else ctx.suspend();
    return on;
  }
  const play = (name, detail) => { if (on) sounds[name](detail); };
  LIVE.sound = { toggle, play };
})();
