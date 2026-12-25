// Sound: an adaptive orchestral score in layers, recorded-style effects placed left and right, and a synthesised weather bed.
// Files live in ../audio (cues.json lists where every cue sits). If they cannot load, the small synth below still plays the effects.
import { clamp, rng, lerp } from './util.js';
const MUS = 1.4, FX = 0.72, R = rng(99), at = (f) => new URL('../audio/' + f, import.meta.url), STEP = [0, 2, 5, 7, 12, 14, 17, 19], pick = (n) => Math.floor(R() * n);
const PRE = 0.15; // every loop file starts this long before its first beat, so any decoder delay stays inside the loop
export class GameAudio {
  constructor() { this.on = false; this.vol = 0.8; this.music = 0.7; this.muted = false; this.raw = {}; this.buf = {}; this.busy = {}; this.S = {}; this.voices = 0; this.hitAt = 0; this.last = {}; this.layer = { b: 0, c: 0 }; this.beat = 0; }

  // ---- files ---------------------------------------------------------------------------------------------------
  async preload(light) { // fetch and decode before the first tap, so the score starts at once
    this.rate = light ? 32000 : 44100;
    try { this.cues = await (await fetch(at('cues.json'))).json(); } catch { return; }
    await Promise.all([this._cue('title'), this._sheet('sfx', 'sfx'), this._sheet('sting', 'sting')]); await this._sheet('loops', 'loops'); this._beds(); this._cue('sail');
  }
  async _load(f, tries = 2) { for (;;) try { const r = await fetch(at(f)); if (!r.ok) throw r.status; const a = await r.arrayBuffer(); return await new Promise((ok, no) => { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, p = new O(1, 1, this.rate).decodeAudioData(a, ok, no); p?.catch?.(() => {}); }); } catch (e) { if (!--tries) throw e; } }
  async _sheet(f, key) { try { const b = await this._load(f + '.mp3'), d = b.getChannelData(0), n = b.sampleRate * 0.35; let m = 0, i0 = 0; for (let i = 0; i < n; i++) if (d[i] > m) { m = d[i]; i0 = i; } this.S[key] = { b, t0: i0 / b.sampleRate, at: this.cues[key] }; } catch { /* the synth voices stand in */ } }
  _cue(n) { if (this.buf[n]) return this.busy[n]; const C = this.cues?.music[n]; if (!C) return null; this.buf[n] = {}; return (this.busy[n] = Promise.all(C.stems.map(async (s) => { const b = await this._load(`${n}_${s}.mp3`); if (this.buf[n]) this.buf[n][s] = b; })).then(() => { if (this.buf[n]) this.buf[n].ok = 1; }).catch(() => { delete this.buf[n]; this.last['x' + n] = 1; })); }
  _keep(list) { for (const n in this.buf) if (this.buf[n].ok && !list.includes(n) && n !== this.cur?.n) delete this.buf[n]; for (const n of list) if (!this.buf[n] && !this.last['x' + n]) this._cue(n); } // long cues are decoded only around the leg that needs them

  // ---- desk ------------------------------------------------------------------------------------------------------
  start(ctx) {
    if (this.c) { if (this.c.state !== 'running' && !document.hidden) this.c.resume?.().catch?.(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C && !ctx) return; let c; try { c = this.c = ctx ?? new C({ latencyHint: 'interactive' }); } catch { return; } this.on = true;
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16; const clip = c.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x) * 1.6; cv[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22)); } clip.curve = cv; clip.connect(c.destination); const post = G(1.2 / 1.6, clip); lim.connect(post); // rounded ceiling just under full scale
    this.master = G(this.muted ? 0 : this.vol, lim); this.sfx = G(FX, this.master); this.bed = G(1, this.sfx); this.mus = G(this.music * MUS, this.master); this.veil = c.createBiquadFilter(); this.veil.type = 'lowpass'; this.veil.frequency.value = 19000; this.veil.Q.value = 0.4; this.veil.connect(this.mus); this.duckG = G(1, this.veil);
    const L = Math.floor(c.sampleRate * 2.8), ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < L; i++) { const q = i / L; y += (R() * 2 - 1 - y) * (0.75 - 0.6 * q); d[i] = y * Math.pow(1 - q, 2.8); } } this.rev = c.createConvolver(); this.rev.buffer = ir; this.rev.connect(G(0.42, this.sfx));
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = R() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; } this.noise = n; // pink noise for wind and rain
    const loop = (type, f, q, pan = 0) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const F = c.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = G(0, this._pan(pan, this.bed)); s.connect(F); F.connect(g); s.start(0, R() * 3); return { F, G: g }; };
    this.wash = loop('bandpass', 1500, 0.5); this.windA = loop('bandpass', 420, 2.4, -0.45); this.windB = loop('bandpass', 900, 5, 0.5); this.rain = loop('highpass', 2600, 0.3, 0.2); this.rumble = loop('lowpass', 90, 0.6); this._beds();
  }
  _pan(v, to) { const c = this.c; if (!c.createStereoPanner) return to; const p = c.createStereoPanner(); p.pan.value = clamp(v, -1, 1); p.connect(to); return p; }
  _beds() { // long looping beds: sea on both sides, rain on deck, and hazards that swell as they come near
    const s = this.S.loops, c = this.c; if (!s || !c || this.B) return; this.B = {}; const mk = (k, name, pan, off = 0, rate = 1) => { const [t, d] = s.at[name], b = c.createBufferSource(), g = c.createGain(); b.buffer = s.b; b.loop = true; b.loopStart = s.t0 + t; b.loopEnd = s.t0 + t + d; b.playbackRate.value = rate; g.gain.value = 0; const p = c.createStereoPanner?.(); if (p) { p.pan.value = pan; g.connect(p); p.connect(this.bed); } else g.connect(this.bed); b.connect(g); b.start(0, s.t0 + t + off); this.B[k] = { g: g.gain, p: p?.pan }; };
    mk('seaL', 'ocean', -0.7); mk('seaR', 'ocean', 0.7, 7.3, 0.94); for (const k of ['deck', 'leak', 'fire', 'whirl', 'spout']) mk(k, k, 0);
  }
  _level() { if (this.c) this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol, this.c.currentTime, 0.05); }
  setVol(v) { this.vol = v; this._level(); }
  setMusic(v) { this.music = v; if (this.c) this.mus.gain.setTargetAtTime(v * MUS, this.c.currentTime, 0.1); }
  mute(v = !this.muted) { this.muted = v; this._level(); return v; }
  // ---- the teaser brings its own finished mix ----
  film() { return (this.filmB ??= this._load('teaser.mp3').then((b) => (this.filmBuf = b)).catch(() => { this.filmB = null; })); }
  filmStart(d) { const c = this.c; if (!c || !this.filmBuf || c.state !== 'running') return null; const T = c.currentTime; this.mus.gain.setTargetAtTime(0, T, 0.1); this.sfx.gain.setTargetAtTime(0, T, 0.1); const s = (this.filmS = c.createBufferSource()), g = (this.filmG = c.createGain()); s.buffer = this.filmBuf; g.gain.value = 1.05; s.connect(g); g.connect(this.master); s.start(T + d); return s; }
  film0(on) { if (!this.c) return; const T = this.c.currentTime; this.mus.gain.setTargetAtTime(on ? 0 : this.music * MUS, T + (on ? 0 : 0.4), on ? 0.1 : 0.4); this.sfx.gain.setTargetAtTime(on ? 0 : FX, T + (on ? 0 : 0.4), on ? 0.1 : 0.3); } // the film brings its own sound
  filmStop() { const c = this.c; if (!c) return; const T = c.currentTime; if (this.filmG) { this.filmG.gain.setTargetAtTime(0, T, 0.18); try { this.filmS.stop(T + 1); } catch { /* already over */ } this.filmG = this.filmS = null; } this.mus.gain.setTargetAtTime(this.music * MUS, T + 0.5, 0.4); this.sfx.gain.setTargetAtTime(FX, T + 0.5, 0.3); }
  pause(on) { this.held = on; if (!this.c) return; const T = this.c.currentTime; this.sfx.gain.setTargetAtTime(on ? 0 : FX, T, 0.08); this.veil.frequency.setTargetAtTime(on ? 620 : 19000, T, on ? 0.12 : 0.25); } // the score drops behind a wall while the game waits
  hush(on) { if (!this.c) return; const T = this.c.currentTime; this.sfx.gain.setTargetAtTime(on ? FX * 0.35 : FX, T, 0.15); this.veil.frequency.setTargetAtTime(on ? 1500 : 19000, T, on ? 0.15 : 0.3); } // the world steps back while the captain thinks
  hide(h) { if (this.c) (h ? this.c.suspend?.() : this.c.resume?.())?.catch?.(() => {}); }
  duck(k = 0.6, d = 0.35) { const g = this.duckG?.gain; if (!g) return; const T = this.c.currentTime; if (T < (this.duckT ?? 0)) return; this.duckT = T + 0.12; g.cancelScheduledValues(T); g.setTargetAtTime(k, T, 0.015); g.setTargetAtTime(1, T + 0.08, d); }

  // ---- one-shots --------------------------------------------------------------------------------------------------
  play(name, { g = 1, rate = 1, pan = 0, t = 0, lp = 0, wet = 0, sheet = 'sfx', out, prio = 0 } = {}) {
    const c = this.c, S = this.S[sheet], q = S?.at?.[name]; if (!c || !q) return false; if (this.voices > 30 && !prio) return true; const T = c.currentTime + t, s = c.createBufferSource(); s.buffer = S.b; s.playbackRate.value = rate; let n = s; if (lp) { const F = c.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = lp; n.connect(F); n = F; } const G = c.createGain(); G.gain.value = g; n.connect(G); const P = this._pan(pan, out ?? this.sfx); G.connect(P); if (wet) { const w = c.createGain(); w.gain.value = wet; G.connect(w); w.connect(this.rev); } this.voices++; s.onended = () => { this.voices--; if (P !== (out ?? this.sfx)) P.disconnect(); }; s.start(T, S.t0 + q[0], q[1]); return true;
  }
  sting(name, g = 1, o = {}) { const T = this.c?.currentTime ?? 0, k = 's' + name; if (T - (this.last[k] ?? -9) < (o.gap ?? 1.2)) return true; this.last[k] = T; return this.play(name, { sheet: 'sting', g: g * lerp(0.55, 1, clamp(this.music / 0.7)), out: this.master, prio: 1, ...o }); }
  burst({ t = 0, type = 'lowpass', f0 = 1000, f1 = 200, q = 0.7, a = 0.005, d = 0.4, g = 0.5, wet = 0, rate = 1 }) { const c = this.c; if (!c) return; const T = c.currentTime + t, s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate; const F = c.createBiquadFilter(); F.type = type; F.Q.value = q; F.frequency.setValueAtTime(f0, T); F.frequency.exponentialRampToValueAtTime(Math.max(20, f1), T + d); const G = c.createGain(); G.gain.setValueAtTime(0.0001, T); G.gain.linearRampToValueAtTime(g, T + a); G.gain.exponentialRampToValueAtTime(0.0001, T + a + d); s.connect(F); F.connect(G); G.connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; G.connect(w); w.connect(this.rev); } s.start(T, R() * 2.5); s.stop(T + a + d + 0.1); }
  tone({ t = 0, f = 440, f1, type = 'sine', a = 0.005, d = 0.4, g = 0.2, wet = 0 }) { const c = this.c; if (!c) return; const T = c.currentTime + t, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, T); if (f1) o.frequency.exponentialRampToValueAtTime(f1, T + d); const G = c.createGain(); G.gain.setValueAtTime(0.0001, T); G.gain.linearRampToValueAtTime(g, T + a); G.gain.exponentialRampToValueAtTime(0.0001, T + a + d); o.connect(G); G.connect(this.sfx); if (wet) { const w = c.createGain(); w.gain.value = wet; G.connect(w); w.connect(this.rev); } o.start(T); o.stop(T + a + d + 0.1); }
  cannon(dist = 0, t = 0, pan = 0) {
    const k = 1 / (1 + dist / 75), D = t + Math.min(dist / 340, 0.6), far = dist > 95; if (!dist) this.duck(0.55, 0.3);
    if (this.play(far ? 'far' + pick(2) : 'cannon' + pick(4), { t: D, pan, g: (dist ? 1.0 : 0.72) * (far ? k * 1.5 : k), rate: 0.9 + R() * 0.2, lp: dist > 30 ? lerp(9000, 1600, clamp(dist / 260)) : 0, wet: 0.22, prio: !dist })) return;
    this.burst({ t: D, f0: lerp(3800, 700, clamp(dist / 200)), f1: 60, d: 0.75, g: 0.85 * k, wet: 0.5 }); this.tone({ t: D, f: 92, f1: 34, d: 0.5, g: 0.8 * k });
  }
  flyby(pan = 0) { this.play('fly' + pick(2), { g: 0.7, rate: 0.85 + R() * 0.35, pan }); }
  hit(k = 1, pan = 0) { this.duck(0.65, 0.25); if (this.play('hit' + pick(4), { g: 0.85 * k, rate: 0.88 + R() * 0.24, pan, wet: 0.12, prio: 1 })) return; this.burst({ f0: 2400, f1: 180, d: 0.32, g: 0.7 * k, wet: 0.3 }); for (let i = 0; i < 3; i++) this.burst({ t: 0.03 + i * 0.05, type: 'bandpass', f0: 900 + R() * 900, f1: 400, q: 3, d: 0.12, g: 0.35 * k }); }
  smash(k = 1, pan = 0) { this.duck(0.5, 0.4); if (!this.play('smash', { g: k, rate: 0.9 + R() * 0.15, pan, wet: 0.2, prio: 1 })) this.hit(k); }
  splash(k = 1, dist = 0, pan = 0) { const g = k / (1 + dist / 45); if (this.play('splash' + pick(3), { t: Math.min(dist / 340, 0.5), g: 0.55 * g, rate: 0.85 + R() * 0.3, pan })) return; this.burst({ t: dist / 340, type: 'bandpass', f0: 1800, f1: 420, q: 0.4, a: 0.02, d: 0.9, g: 0.42 * g, wet: 0.1 }); }
  slam(k = 1) { if (this.play('crash' + pick(2), { g: 0.34 * k, rate: 1.12 + R() * 0.2 })) return; this.burst({ f0: 420, f1: 60, d: 0.7, g: 0.75 * k, wet: 0.2 }); this.burst({ t: 0.05, type: 'bandpass', f0: 1500, f1: 500, q: 0.4, a: 0.05, d: 1.3, g: 0.32 * k }); }
  crash(k = 1) { this.duck(0.4, 0.6); this.play('crash' + pick(2), { g: 0.72 * k, rate: 0.86 + R() * 0.1, wet: 0.12, prio: 1 }); this.play('groan', { t: 0.35, g: 0.5 * k, rate: 0.9 }); }
  thunder(dist, p = 1, pan = 0) {
    const t = Math.min(dist / 340, 2.2), near = clamp(1 - dist / 420), c = near > 0.45; if (c) this.duck(0.5, 0.6);
    if (this.play((c ? 'near' : 'roll') + pick(2), { t, pan: pan * (c ? 0.7 : 1), g: p * (c ? 0.34 + near * 0.36 : 0.16 + near * 0.26), rate: 0.86 + R() * 0.26, wet: 0.25, prio: c })) return;
    for (let i = 0; i < 5; i++) this.burst({ t: t + i * 0.22 * R() + i * 0.12, f0: 420 - i * 50, f1: 40, a: 0.05, d: 1.5 + R() * 1.8, g: (0.75 - i * 0.09) * p * (0.45 + near * 0.55), wet: 0.6, rate: 0.6 });
  }
  hammer() { if (this.play('ham' + pick(3), { g: 0.75, rate: 0.92 + R() * 0.16, pan: R() * 0.4 - 0.2, wet: 0.08, prio: 1 })) return; this.tone({ f: 340 + R() * 60, f1: 150, type: 'triangle', d: 0.07, g: 0.4 }); this.burst({ type: 'bandpass', f0: 2100, f1: 900, q: 2, d: 0.06, g: 0.5 }); }
  coin(n = 0) { const r = Math.pow(2, STEP[Math.min(n, 7)] / 12); if (this.play('coin', { sheet: 'sting', g: 0.9, rate: r, prio: 1 })) { this.play('coins', { g: 0.35, t: 0.04, rate: 0.95 + R() * 0.15 }); return; } this.tone({ f: 880 * r, type: 'triangle', d: 0.22, g: 0.16, wet: 0.3 }); this.tone({ t: 0.06, f: 1320 * r, type: 'triangle', d: 0.35, g: 0.16, wet: 0.3 }); }
  buy() { this.play('coins', { g: 0.9, prio: 1 }); this.play('ham1', { t: 0.22, g: 0.5 }); this.good(); }
  good() { if (this.sting('good', 1, { gap: 0.4 })) return; [0, 4, 7, 12].forEach((s, i) => this.tone({ t: i * 0.08, f: 523 * Math.pow(2, s / 12), type: 'triangle', d: 0.5, g: 0.14, wet: 0.5 })); }
  bad() { this.tone({ f: 220, f1: 140, type: 'sawtooth', d: 0.35, g: 0.12 }); }
  bell(n = 1) { for (let i = 0; i < n; i++) { const t = Math.floor(i / 2) * 0.95 + (i % 2) * 0.34; if (!this.play('bell', { t, g: 0.55, wet: 0.25, pan: -0.2, prio: 1 })) for (const [m, g] of [[1, 0.2], [2.76, 0.1], [5.4, 0.05]]) this.tone({ t, f: 830 * m, d: 1.6 / m, g, wet: 0.5 }); } }
  horn() { if (this.sting('horn', 1)) return; for (const f of [98, 147, 196]) this.tone({ f, type: 'sawtooth', a: 0.25, d: 2.2, g: 0.09, wet: 0.7 }); }
  click() { this.tone({ f: 620, f1: 480, type: 'triangle', d: 0.05, g: 0.12 }); }
  pipe() { this.play('pipe', { g: 0.35, rate: 0.96 + R() * 0.08, wet: 0.15 }); }
  clunk() { this.play('clunk', { g: 0.6, rate: 0.95 + R() * 0.1 }); }
  creak(k = 1) { if (this.play('creak' + pick(3), { g: 0.2 * k, rate: 0.75 + R() * 0.5, pan: R() * 1.4 - 0.7, wet: 0.1 })) return; const f = 90 + R() * 90; this.tone({ f, f1: f * (0.8 + R() * 0.5), type: 'sawtooth', a: 0.12, d: 0.35 + R() * 0.4, g: 0.022, wet: 0.2 }); }
  brace() { this.play('groan', { g: 0.6, rate: 1.15, prio: 1 }); this.play('creak1', { g: 0.4, rate: 0.8, pan: 0.4 }); }
  sail() { this.play('sail' + pick(2), { g: 0.85, rate: 0.9 + R() * 0.2, wet: 0.08 }); }
  whoosh() { if (this.play('sail' + pick(2), { g: 0.5, rate: 0.62, wet: 0.15 })) return; this.burst({ type: 'bandpass', f0: 300, f1: 1100, q: 0.8, a: 0.35, d: 0.7, g: 0.4, wet: 0.2 }); }
  firework(pan = 0) { if (!this.play('fw' + pick(2), { g: 0.16 + R() * 0.12, rate: 0.85 + R() * 0.35, pan, wet: 0.35 })) this.cannon(150); }
  // story beats: the hit inside the cue is where the next piece of music drops in
  storm() { this.sting('storm'); this.hitAt = (this.c?.currentTime ?? 0) + 1.5; this._fade(0.5); this.bell(2); this.layer.b = 0.8; }
  boss() { this.sting('boss'); this.hitAt = (this.c?.currentTime ?? 0) + 2; this._fade(0.3); }
  foe() { if (!this.sting('foe', 1, { gap: 6 })) this.bell(1); }
  rise(eta) { if (!this.sting('rise', 0.9, { rate: clamp(4.2 / eta, 0.85, 1.25) })) this.horn(); }
  perfect() { if (!this.sting('perfect')) this.good(); }
  capture() { if (!this.sting('win')) this.good(); }
  lose() { this._fade(0.25); this.cur = null; this.smash(1); this.play('sink', { t: 0.5, g: 0.9, prio: 1 }); this.sting('lose', 1, { t: 0.5 }); }
  port() { this.sting('port'); this.bell(2); this.play('clap', { sheet: 'sting', t: 1.6, g: 0.55, wet: 0.2 }); }
  cheer() { this.play('clap', { sheet: 'sting', t: 1.2, g: 0.9, wet: 0.2, prio: 1 }); this.bell(4); }

  // ---- score --------------------------------------------------------------------------------------------------------
  _fade(k, T = this.c?.currentTime) { const q = this.cur; if (q && this.c) { q.out.gain.cancelScheduledValues(T); q.out.gain.setTargetAtTime(0, T, k); for (const s of q.src) try { s.stop(T + k * 7); } catch { /* already over */ } } }
  _play(n, T) { // all layers start on the same sample and stay locked together
    const c = this.c, C = this.cues.music[n], B = this.buf[n], out = c.createGain(), q = { n, T, C, out, g: {}, src: [] }; out.gain.value = 1; out.connect(this.duckG); for (const s of C.stems) { const b = c.createBufferSource(), g = c.createGain(); b.buffer = B[s]; if (!C.once) { b.loop = true; b.loopStart = PRE; b.loopEnd = PRE + C.len; } const v = s === 'a' ? 1 : this.layer[s] ?? 0; g.gain.value = v; q.g[s] = { p: g.gain, v }; b.connect(g); g.connect(out); b.start(T, C.once ? 0 : PRE); q.src.push(b); } this.cur = q; return q;
  }
  _score(dt, s, T) {
    if (!this.cues) return; let want = s.scene; const q = this.cur; if (want === 'win' && q?.n === 'win' && T > q.T + q.C.len - 1) this.won = 1; if (want !== 'win') this.won = 0; if (this.won) want = 'sail';
    this._keep([want, ...(s.next ?? [])].filter((n) => this.cues.music[n]));
    const L = this.layer, up = s.fight ? 1 : 0; this.hot = up || s.wave ? 4 : Math.max(0, (this.hot ?? 0) - dt); const hot = this.hot > 0 ? 1 : 0, tgt = want === 'sail' ? { b: s.calm ? 0 : clamp((s.speed - 4) / 5) * 0.65 + hot * 0.35, c: hot } : want === 'boss' ? { b: s.bossHp < 0.62 ? 1 : 0.35 } : { b: 0.62 + clamp((s.storm - 0.3) / 0.5) * 0.2 + hot * 0.18, c: Math.max(hot, s.peril > 0.6 ? 0.8 : 0) }; for (const k of ['b', 'c']) L[k] += ((tgt[k] ?? 0) - L[k]) * Math.min(1, dt * ((tgt[k] ?? 0) > L[k] ? 3.2 : 0.55));
    if (q) for (const k in q.g) if (k !== 'a' && Math.abs(q.g[k].v - L[k]) > 0.02) { q.g[k].v = L[k]; q.g[k].p.setTargetAtTime(L[k], T, 0.08); }
    if (want === 'none' || q?.n === want || !this.buf[want]?.ok) { if (want === 'none' && q) { this._fade(0.5); this.cur = null; } return; }
    let t = T + 0.06; if (this.hitAt > T) t = this.hitAt; else if (q && !q.C.once) { const bar = 240 / q.C.bpm, k = T + 0.1 - q.T; t = q.T + Math.ceil(k / bar) * bar; if (t < T) t = T + 0.06; } // change on the bar line
    if (this.hitAt <= T) this._fade(0.35, t); this._play(want, t);
  }
  update(dt, s) { // s comes from Game.audioState()
    const c = this.c; if (!c || (c.state !== 'running' && !this.force)) return; const T = c.currentTime, set = (p, v, k = 0.4) => p.setTargetAtTime(v, T, k), gust = 0.7 + 0.3 * Math.sin(T * 0.7) * Math.sin(T * 0.31 + 1), B = this.B, k = s.scene === 'title' ? 0.6 : 1;
    set(this.wash.G.gain, (clamp(s.speed / 14) * 0.10 + s.sea * 0.05) * k); set(this.windA.G.gain, s.wind * 0.34 * gust * k); set(this.windA.F.frequency, 300 + s.wind * 380 * gust); set(this.windB.G.gain, Math.max(0, s.wind - 0.5) * 0.30 * gust); set(this.windB.F.frequency, 700 + 500 * gust * s.wind); set(this.rain.G.gain, s.rain * 0.10); set(this.rumble.G.gain, s.sea * 0.4);
    if (B) { const v = (0.12 + s.sea * 0.30) * k; set(B.seaL.g, v); set(B.seaR.g, v); set(B.deck.g, s.rain * 0.17); set(B.leak.g, s.leak ? 0.12 + Math.min(s.leak, 4) * 0.05 : 0, 0.15); for (const h of ['fire', 'whirl', 'spout']) { set(B[h].g, s[h][0], 0.25); if (B[h].p) set(B[h].p, s[h][1], 0.2); } }
    if (R() < dt * (0.10 + Math.abs(s.roll) * 1.8)) this.creak(0.6 + Math.abs(s.roll) * 1.5);
    if (s.storm < 0.12 && s.sea < 0.45 && R() < dt * 0.09) this.play('gull' + pick(2), { g: 0.12 + R() * 0.12, rate: 0.9 + R() * 0.25, pan: R() * 1.6 - 0.8, wet: 0.4 });
    if (s.peril > 0) { this.beat -= dt; if (this.beat <= 0) { this.beat = lerp(1.05, 0.62, s.peril); this.play('heart', { g: 0.45 + s.peril * 0.4, prio: 1 }); } } else this.beat = 0;
    this._score(dt, s, T);
  }
}
