// All sound is synthesised in WebAudio: sea, wind, rain, thunder, guns, timber, bells and an adaptive score.
import { clamp, rng, lerp } from './util.js';
const R = rng(99);
export class GameAudio {
  constructor() { this.on = false; this.vol = 0.8; this.music = 0.55; }
  start() {
    if (this.c) { this.c.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; let c; try { c = this.c = new C(); } catch { return; } this.on = true;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.master = c.createGain(); this.master.gain.value = this.vol; this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master); this.mus = c.createGain(); this.mus.gain.value = this.music; this.mus.connect(this.master);
    // hall reverb
    const L = c.sampleRate * 2.8, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < L; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / L, 2.6); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.32; this.rev.connect(rg); rg.connect(this.master);
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = R() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; } this.noise = n; // pink noise loop
    const loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; s.loopStart = R(); const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const G = c.createGain(); G.gain.value = g; s.connect(F); F.connect(G); G.connect(this.sfx); s.start(0, R() * 3); return { F, G }; };
    this.sea = loop('lowpass', 520, 0.3, 0); this.wash = loop('bandpass', 1500, 0.5, 0); this.windA = loop('bandpass', 420, 2.4, 0); this.windB = loop('bandpass', 900, 5, 0); this.rain = loop('highpass', 2600, 0.3, 0); this.rumble = loop('lowpass', 90, 0.6, 0); this.nextBeat = 0; this.bar = 0; this.t0 = 0;
  }
  setVol(v) { this.vol = v; if (this.c) this.master.gain.setTargetAtTime(v, this.c.currentTime, 0.05); }
  setMusic(v) { this.music = v; if (this.c) this.mus.gain.setTargetAtTime(v, this.c.currentTime, 0.1); }
  // one-shot helpers --------------------------------------------------------------------------------
  burst({ t = 0, type = 'lowpass', f0 = 1000, f1 = 200, q = 0.7, a = 0.005, d = 0.4, g = 0.5, wet = 0, rate = 1 }) { const c = this.c; if (!c) return; const T = c.currentTime + t, s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate; const F = c.createBiquadFilter(); F.type = type; F.Q.value = q; F.frequency.setValueAtTime(f0, T); F.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + d); const G = c.createGain(); G.gain.setValueAtTime(0.0001, T); G.gain.linearRampToValueAtTime(g, T + a); G.gain.exponentialRampToValueAtTime(0.0001, T + a + d); s.connect(F); F.connect(G); G.connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; G.connect(w); w.connect(this.rev); } s.start(T, R() * 2.5); s.stop(T + a + d + 0.1); }
  tone({ t = 0, f = 440, f1, type = 'sine', a = 0.005, d = 0.4, g = 0.2, wet = 0, out }) { const c = this.c; if (!c) return; const T = c.currentTime + t, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); if (f1) o.frequency.exponentialRampToValueAtTime(f1, T + d); const G = c.createGain(); G.gain.setValueAtTime(0.0001, T); G.gain.linearRampToValueAtTime(g, T + a); G.gain.exponentialRampToValueAtTime(0.0001, T + a + d); o.connect(G); G.connect(out ?? this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; G.connect(w); w.connect(this.rev); } o.start(T); o.stop(T + a + d + 0.1); }
  cannon(dist = 0, t = 0) { const k = 1 / (1 + dist / 60); this.burst({ t: t + dist / 340, f0: lerp(3800, 700, clamp(dist / 200)), f1: 60, d: 0.75, g: 0.85 * k, wet: 0.5 }); this.tone({ t: t + dist / 340, f: 92, f1: 34, d: 0.5, g: 0.8 * k }); }
  hit(k = 1) { this.burst({ f0: 2400, f1: 180, d: 0.32, g: 0.7 * k, wet: 0.3 }); for (let i = 0; i < 3; i++) this.burst({ t: 0.03 + i * 0.05, type: 'bandpass', f0: 900 + R() * 900, f1: 400, q: 3, d: 0.12, g: 0.35 * k }); }
  splash(k = 1, dist = 0) { const g = k / (1 + dist / 50); this.burst({ t: dist / 340, type: 'bandpass', f0: 1800, f1: 420, q: 0.4, a: 0.02, d: 0.9, g: 0.42 * g, wet: 0.1 }); }
  slam(k = 1) { this.burst({ f0: 420, f1: 60, d: 0.7, g: 0.75 * k, wet: 0.2 }); this.burst({ t: 0.05, type: 'bandpass', f0: 1500, f1: 500, q: 0.4, a: 0.05, d: 1.3, g: 0.32 * k }); }
  thunder(dist, p = 1) { const t = Math.min(dist / 340, 3.2), near = clamp(1 - dist / 500); if (near > 0.4) this.burst({ t, type: 'highpass', f0: 3000, f1: 500, d: 0.25, g: 0.6 * near * p }); for (let i = 0; i < 5; i++) this.burst({ t: t + i * 0.22 * R() + i * 0.12, f0: 420 - i * 50, f1: 40, a: 0.05, d: 1.5 + R() * 1.8, g: (0.75 - i * 0.09) * p * (0.45 + near * 0.55), wet: 0.6, rate: 0.6 }); }
  hammer() { this.tone({ f: 340 + R() * 60, f1: 150, type: 'triangle', d: 0.07, g: 0.4 }); this.burst({ type: 'bandpass', f0: 2100, f1: 900, q: 2, d: 0.06, g: 0.5 }); }
  coin(n = 0) { const b = 880 * Math.pow(2, [0, 2, 4, 7, 9, 12][Math.min(n, 5)] / 12); this.tone({ f: b, type: 'triangle', d: 0.22, g: 0.16, wet: 0.3 }); this.tone({ t: 0.06, f: b * 1.5, type: 'triangle', d: 0.35, g: 0.16, wet: 0.3 }); }
  good() { [0, 4, 7, 12].forEach((s, i) => this.tone({ t: i * 0.08, f: 523 * Math.pow(2, s / 12), type: 'triangle', d: 0.5, g: 0.14, wet: 0.5 })); }
  bad() { this.tone({ f: 220, f1: 140, type: 'sawtooth', d: 0.35, g: 0.12 }); }
  bell(n = 1) { for (let i = 0; i < n; i++) for (const [m, g] of [[1, 0.2], [2.76, 0.1], [5.4, 0.05]]) this.tone({ t: i * 0.32, f: 830 * m, d: 1.6 / m, g, wet: 0.5 }); }
  horn() { for (const f of [98, 147, 196]) this.tone({ f, type: 'sawtooth', a: 0.25, d: 2.2, g: 0.09, wet: 0.7 }); }
  click() { this.tone({ f: 620, f1: 480, type: 'triangle', d: 0.05, g: 0.12 }); }
  creak() { const f = 90 + R() * 90; this.tone({ f, f1: f * (0.8 + R() * 0.5), type: 'sawtooth', a: 0.12, d: 0.35 + R() * 0.4, g: 0.022, wet: 0.2 }); }
  whoosh() { this.burst({ type: 'bandpass', f0: 300, f1: 1100, q: 0.8, a: 0.35, d: 0.7, g: 0.4, wet: 0.2 }); }

  // continuous mix + music ------------------------------------------------------------------------------
  update(dt, s) { // s: { sea, wind, rain, speed, roll, tension, mood, menu }
    const c = this.c; if (!c || c.state !== 'running') return; const T = c.currentTime, set = (p, v, k = 0.4) => p.setTargetAtTime(v, T, k), gust = 0.7 + 0.3 * Math.sin(T * 0.7) * Math.sin(T * 0.31 + 1);
    set(this.sea.G.gain, 0.16 + s.sea * 0.42 * (0.8 + 0.2 * Math.sin(T * 0.6))); set(this.sea.F.frequency, 380 + s.sea * 520); set(this.wash.G.gain, clamp(s.speed / 14) * 0.13 + s.sea * 0.05); set(this.windA.G.gain, s.wind * 0.42 * gust); set(this.windA.F.frequency, 300 + s.wind * 380 * gust); set(this.windB.G.gain, Math.max(0, s.wind - 0.5) * 0.30 * gust); set(this.windB.F.frequency, 700 + 500 * gust * s.wind); set(this.rain.G.gain, s.rain * 0.20); set(this.rumble.G.gain, s.sea * 0.5);
    if (R() < dt * (0.12 + Math.abs(s.roll) * 2.4)) this.creak();
    if (this.nextBeat < T) this.nextBeat = T + 0.05; const bpm = lerp(66, 112, s.tension), spb = 60 / bpm / 2; while (this.nextBeat < T + 0.12) { this._step(this.nextBeat - T, this.bar++, s, spb); this.nextBeat += spb; }
  }
  _pluck(t, f, g, d = 1.1) { // hammered-string voice, in the spirit of a khim
    const o = this.mus; this.tone({ t, f, type: 'triangle', a: 0.002, d, g, wet: 0.45, out: o }); this.tone({ t, f: f * 2.003, type: 'sine', a: 0.002, d: d * 0.5, g: g * 0.45, wet: 0.3, out: o }); this.tone({ t, f: f * 3.01, type: 'sine', a: 0.001, d: d * 0.16, g: g * 0.3, out: o });
  }
  _pad(t, f, d, g) { const c = this.c, T = c.currentTime + t; for (const k of [0.996, 1.004]) { const o = c.createOscillator(), F = c.createBiquadFilter(), G = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f * k; F.type = 'lowpass'; F.frequency.value = 520; G.gain.setValueAtTime(0.0001, T); G.gain.linearRampToValueAtTime(g, T + d * 0.35); G.gain.linearRampToValueAtTime(0.0001, T + d * 1.15); o.connect(F); F.connect(G); G.connect(this.mus); G.connect(this.rev); o.start(T); o.stop(T + d * 1.2); } }
  _drum(t, g, f = 78) { this.tone({ t, f, f1: 38, d: 0.34, g, out: this.mus, wet: 0.35 }); this.burst({ t, f0: 700, f1: 90, d: 0.12, g: g * 0.35 }); }
  _step(t, i, s, spb) {
    const st = s.tension, dark = s.mood < 0, root = dark ? 146.8 : 196, pen = dark ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], q = i % 16, bar = Math.floor(i / 16), note = (n) => root * Math.pow(2, (pen[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12), prog = dark ? [0, -4, -2, -5] : [0, -3, 2, -5], ch = prog[bar % 4];
    if (q === 0) { const b = root * Math.pow(2, ch / 12) / 2; this._pad(t, b, spb * 16, 0.05 + st * 0.02); this._pad(t, b * 1.5, spb * 16, 0.035); this._pad(t, b * 2 * (dark ? 1.189 : 1.26), spb * 16, 0.022); }
    const r = rng(bar * 31 + 7); const mel = [...Array(16)].map((_, k) => (r() < (k % 4 === 0 ? 0.75 : k % 2 === 0 ? 0.42 : 0.14 + st * 0.12) ? Math.floor(r() * 6) + 3 : null)); if (mel[q] !== null && !(st > 0.75 && bar % 2)) this._pluck(t, note(mel[q] + (ch > 0 ? 1 : 0)), 0.085, 1.3);
    if (st > 0.3) { if (q === 0 || q === 6 || q === 10) this._drum(t, 0.20 + st * 0.30, q === 0 ? 72 : 88); if (st > 0.6 && (q === 3 || q === 12 || q === 14)) this._drum(t, 0.16 * st, 110); if (st > 0.5 && q % 2 === 0) this.tone({ t, f: root / 2 * Math.pow(2, ch / 12), type: 'sawtooth', a: 0.005, d: 0.12, g: 0.055 * st, out: this.mus, wet: 0.15 }); }
  }
}
