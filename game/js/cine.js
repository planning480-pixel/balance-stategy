// The teaser: 30 seconds shot inside the running game with a film camera. Every shot stages the real ship, sea and
// crew, lets them move under the game's own physics, and only the lens is directed. 144 bpm, so one bar is 50 frames at 30 fps.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { WEATHER } from './weather.js';
import { SHIPS } from './ship.js';
import { reseed, weatherAt } from './game.js';
import { Kit } from './geo.js';
import { clamp, lerp, smooth, rng, TAU, wrapPi } from './util.js';
const V3 = THREE.Vector3, V = (x, y, z) => new V3(x, y, z), B = 60 / 144, BAR = B * 4, OPEN = 5200; // OPEN: clear water, no islands
export const DUR = 30, ASPECT = 2.39;
const noop = new Proxy(() => {}, { get: (t, k) => (k === 'then' ? undefined : noop), apply: () => 0 });

// ---- light and sea for the film ------------------------------------------------------------------------------------------
const W = WEATHER, LOOK = {
  dawn: { ...W.dawn, el: 5, az: -52, cover: 0.52, sunVis: 0.36, sea: 0.03, exp: 0.34, warm: 0.30, fog: 0.00016, haze: 1.9 },
  front: { ...W.energy, el: 5, az: 10, cover: 0.74, sunVis: 0.42, rain: 0.05, sea: 0.34, exp: 0.78, fog: 0.00020, flash: 0, amb: [0.17, 0.15, 0.14] },
  tempest: { ...W.energy, el: 12, az: -28, cover: 0.86, dark: 1.1, sunVis: 0.30, rain: 0.70, sea: 0.96, exp: 0.80, fog: 0.00050, skyE: 0.30, tint: [0.96, 0.98, 0.96], amb: [0.24, 0.27, 0.28], deep: [0.003, 0.022, 0.027], scat: [0.0024, 0.0068, 0.0080], warm: 0.06, foam: 1.15, flash: 0 },
  night: { ...W.ai, el: 26, az: -24, sunVis: 0.62, rain: 0.55, sea: 0.80, exp: 1.65, fog: 0.00070, flash: 0 },
  gold: { ...W.gold, el: 6, az: -86, exp: 0.44, sunVis: 0.7, warm: 0.34, sea: 0.05 },
};
const GRADE = { // shadows, highlights, contrast
  dawn: [[0.02, 0.05, 0.14], [1.05, 1.0, 0.94], 1.06], front: [[0, 0.05, 0.10], [1.08, 1.0, 0.88], 1.12], tempest: [[-0.04, 0.05, 0.10], [1.08, 1.01, 0.90], 1.15], night: [[-0.06, 0.03, 0.14], [1.04, 1.0, 0.95], 1.10], gold: [[0.04, 0.02, 0.12], [1.06, 1.0, 0.92], 1.05],
};

// ---- the shots -------------------------------------------------------------------------------------------------------------------
// c.at(lx, y, lz): beside the ship in her heading, y in metres above still water. c.onDeck(lx, y, lz): fixed to the deck, so the sea tilts instead.
const SHOTS = [
  { n: 'dawn', bars: 2, look: 'dawn', yaw: Math.PI + 0.5, sp: 4, pre: 1,
    cam: (c, t, u) => ({ e: c.at(lerp(-24, -14, u), 1.2 + u * 1.6, lerp(-140, -100, u)), l: c.at(lerp(-10, -6, u), lerp(16, 13, u), 20), f: 27, ap: 0.0003, fo: 110 }) },
  { n: 'front', bars: 1, look: 'front', yaw: Math.PI, sp: 7, pre: 1.6,
    stage: (c) => c.twisters([[-170, 560], [-58, 690], [66, 600], [186, 520]]),
    tick: (c, t) => { c.once(0.42, () => c.strike(-58, 660, 0.8)); c.once(1.15, () => c.strike(186, 560, 0.8)); },
    cam: (c, t, u) => ({ e: c.at(lerp(5.5, 4, u), lerp(17, 14, u), lerp(-72, -60, u)), l: c.at(9, lerp(13, 20, u), 90), f: 38, ap: 0.0010, fo: 66, r: 0.015 }) },
  { n: 'wall', bars: 1, look: 'tempest', yaw: Math.PI + 0.42, sp: 8, pre: 2.4, hitT: 1.75, A: 20, w: 33,
    tick: (c, t) => { c.once(0.0, () => { c.white = 0.9; c.strike(150, 300, 1.3); }); c.gale(5); c.once(1.1, () => c.sheet(0.9)); },
    cam: (c, t, u) => ({ e: c.at(lerp(22, 17, u), 1.4, lerp(-44, -36, u), 1.0), l: c.at(1, lerp(9, 21, u), 10), f: 38, ap: 0.001, fo: 40, r: -0.06 - u * 0.05, sh: 0.25 }) },
  { n: 'helm', bars: 1, look: 'tempest', yaw: Math.PI + 0.42, sp: 9, pre: 2.2, hitT: 0.72, A: 12, w: 25, wx: { exp: 0.95 },
    tick: (c, t) => { c.once(0.80, () => { c.sheet(1.5); c.kick(0.9); c.g.splashK = 0.8; }); c.once(1.10, () => c.sheet(0.9)); c.wheel = Math.sin(t * 5.5) * 0.9; c.lean = 0.34 * Math.sin(t * 2.6 - 0.5); },
    cam: (c, t, u) => { const h = c.g.ship.spots.helm; return { e: c.onDeck(lerp(-1.7, -1.45, u), h.y + 1.62, h.z - 2.3), l: c.onDeck(0.55, h.y + lerp(1.75, 1.15, u), h.z + 6), f: 52, ap: 0.003, fo: 2.9, up: 0.3, sh: 0.5, key: [c.onDeck(1.9, h.y + 2.2, h.z + 1.4), 7] }; } },
  { n: 'bow', bars: 1, look: 'tempest', yaw: Math.PI + 0.42 + Math.PI, sp: 10, pre: 2.4, hitT: 0.5, A: 14, w: 21, wx: { exp: 0.62 },
    tick: (c, t) => { c.once(0.36, () => { c.sheet(1.5); c.kick(0.5); }); c.once(0.92, () => { c.sheet(1.6); c.kick(1.0); c.g.splashK = 0.9; }); c.gale(4); },
    cam: (c, t, u) => ({ e: c.at(lerp(-15, -12, u), 1.4, lerp(56, 45, u), 1.0), l: c.at(0.5, lerp(15, 9.5, u), 0), f: 44, ap: 0.0012, fo: 44, r: 0.09, sh: 0.4 }) },
  { n: 'whirl', bars: 1, look: 'tempest', yaw: 0, sp: 9, pre: 2.4, wx: { sea: 0.40, foam: 0.62, rain: 0.5, exp: 0.95 },
    stage: (c) => { c.pool = { x: 0, z: OPEN, R: 44, d: 24 }; },
    tick: (c, t, u, dt) => { const a = -0.2 - (t + c.shot.pre) * 0.30, r = 41 - u * 6; c.p.x = Math.cos(a) * r; c.p.z = OPEN + Math.sin(a) * r; c.p.yaw = Math.atan2(Math.sin(a), -Math.cos(a)); c.p.dx = c.p.dz = 0; c.list = -0.20; },
    cam: (c, t, u) => { const a = 1.35 + u * 0.30; return { e: V(Math.cos(a) * 78, lerp(56, 43, u), OPEN + Math.sin(a) * 78), l: V(0, -9, OPEN), f: 48, ap: 0.0005, fo: 96, r: 0.06 + u * 0.06, sh: 0.12 }; } },
  { n: 'overboard', bars: 1, look: 'tempest', yaw: Math.PI + 0.42, sp: 5, pre: 2.0, wx: { sea: 0.56 },
    stage: (c) => { const q = c.world(-6.5, 45); c.man = c.g.item('man', q.x, q.z, { life: 99, up: 0.12 }); }, 
    cam: (c, t, u) => { const m = c.man, a = c.p.yaw + 0.10, d = lerp(4.9, 4.2, u), e = V(m.x + Math.sin(a) * d, 0, m.z + Math.cos(a) * d); e.y = Math.max(c.sea(e.x, e.z) + 0.85, c.sea(m.x, m.z) + 1.15, c.sea((e.x + m.x) / 2, (e.z + m.z) / 2) + 1.15); return { e, l: V(m.x + Math.sin(a + Math.PI) * 14, c.sea(m.x, m.z) + 1.9, m.z + Math.cos(a + Math.PI) * 14), f: 40, ap: 0.006, fo: lerp(d, 9, smooth(0.5, 1, u)), r: 0.06, sh: 0.35, splash: 0.5 }; } },
  { n: 'care', bars: 1, look: 'tempest', yaw: Math.PI + 0.42, sp: 6, pre: 1.6, crew: 'care', props: 1, wx: { exp: 0.62, sunVis: 0.12 },
    cam: (c, t, u) => { const z = c.seat, y = c.deck(z); return { e: c.onDeck(lerp(-0.95, -0.55, u), y + 1.02, z + lerp(0.55, 0.25, u)), l: c.onDeck(1.7, y + 0.80, z - 0.22), f: 42, ap: 0.0055, fo: 2.2, up: 0.6, sh: 0.18, wet: 0.08, key: [c.onDeck(0.75, y + 1.72, z - 1.25), 7] }; } },
  { n: 'reveal', bars: 1, look: 'night', yaw: Math.PI, sp: 5, pre: 2.0, wx: { exp: 1.05, fog: 0.0014 },
    stage: (c) => { c.g.ship.g.visible = false; c.rival('flagship', -2, 118, 0.14, 7); c.rival('smuggler', 30, 128, 0.24, 7); c.rival('smuggler', -36, 122, -0.06, 7); },
    tick: (c, t) => { c.once(0.02, () => c.strike(-22, 330, 2.2, 1)); c.once(0.84, () => c.strike(34, 300, 2.4, 1)); },
    cam: (c, t, u) => ({ e: c.at(0, 2.4, lerp(8, 18, u), 1.2), l: c.at(-1, 12.5, 116), f: 38, ap: 0.0008, fo: 96, r: 0.02, sh: 0.15 }) },
  { n: 'broadside', beats: 2, look: 'night', yaw: Math.PI - 0.9, sp: 8, pre: 1.6, glow: 2.6,
    stage: (c) => { c.rival('smuggler', -58, 6, 0, 8, 1); }, tick: (c, t) => { c.once(0.10, () => c.salvo(-1)); },
    cam: (c, t, u) => ({ e: c.onDeck(-8.6, 3.2, lerp(-10.5, -8.5, u)), l: c.onDeck(-5.2, 2.3, 8), f: 46, ap: 0.0030, fo: 12, up: 0.4, sh: 0.6 }) },
  { n: 'ball', beats: 2, look: 'night', yaw: Math.PI - 0.9, sp: 8, pre: 1.4,
    stage: (c) => { c.f = c.rival('smuggler', -72, 4, 0, 8, 1); },
    tick: (c, t) => { c.once(0, () => { const f = c.f, q = c.at(-22, 0, 2), a = Math.atan2(f.x - q.x, f.z - q.z), d = Math.hypot(f.x - q.x, f.z - q.z) - 2; c.ball = { x: q.x, y: 6.0, z: q.z, vx: Math.sin(a) * 82, vz: Math.cos(a) * 82, vy: 9.81 * d / 82 / 2 - 1.2, me: 1, t: 0 }; c.g.balls.push(c.ball); c.a = a; }); if (c.ball && !c.ball.dead) { const b = c.ball; for (let i = 0; i < 2; i++) c.fx.spawn(b.x, b.y, b.z, b.vx, b.vy, b.vz, 0.10, 0.95, 0.5, 3, 0, 26, 10, 2.2, 0.9); c.fx.spawn(b.x + (c.R() - 0.5) * 0.3, b.y, b.z, b.vx * 0.5, 0.6, b.vz * 0.5, 0.3, 0.35, 0.08, 3, 0, 20, 7, 1.5, 0.8); } if (c.ball?.dead && !c.boom) { c.boom = 1; c.blast(c.ball.x, c.ball.y, c.ball.z, 2.3); c.kick(1.3); } },
    cam: (c, t, u) => { const b = c.ball, a = c.a, h = c.hold ??= {}; if (!b) return { e: c.at(-10, 4, -4), l: c.at(-60, 5, 4), f: 50 }; if (!b.dead) { h.e = V(b.x - Math.sin(a) * 3.4 + Math.cos(a) * 0.5, b.y + 0.55, b.z - Math.cos(a) * 3.4); h.l = V(b.x + Math.sin(a) * 30, b.y + 1.0, b.z + Math.cos(a) * 30); } else { const k = 0.62; h.e.x -= Math.sin(a) * k; h.e.z -= Math.cos(a) * k; h.e.y += 0.10; } return { e: h.e, l: h.l, f: 50, ap: 0.003, fo: 5, sh: 0.3 }; } },
  { n: 'exchange', bars: 1, look: 'night', yaw: Math.PI - 0.9, sp: 8, pre: 1.8,
    stage: (c) => { c.f = c.rival('smuggler', -40, -13, 0, 8, 1); c.f2 = c.rival('smuggler', -78, 44, 0.06, 8, 1); },
    tick: (c, t, u, dt) => { c.once(0.08, () => c.salvo(-1)); c.once(0.62, () => { c.foeFire(c.f, 1); }); c.once(0.95, () => { const f = c.f; c.blast(f.x, 5, f.z, 2.4); c.kick(0.5); }); c.once(1.2, () => c.foeFire(c.f2, 1)); c.once(1.35, () => { const q = c.f; c.blast(q.x + 3, 7, q.z - 4, 2.0); }); c.flames(c.f, dt, 40); },
    cam: (c, t, u) => ({ e: c.at(lerp(25, 21, u), 6.0, lerp(-33, -27, u), 1.6), l: c.at(-20, 7.5, -4), f: 42, ap: 0.0006, fo: 50, r: -0.03, sh: 0.35 }) },
  { n: 'boss', bars: 1, look: 'night', yaw: Math.PI - 0.9, sp: 8, pre: 1.8,
    stage: (c) => { c.f = c.rival('flagship', -36, 2, 0, 8, 1); c.g.ship.g.visible = false; },
    tick: (c, t, u, dt) => { c.once(0.02, () => c.strike(-190, 30, 1.8, 1)); c.once(0.44, () => c.foeFire(c.f, 1, 0.10)); for (const [T, x, z, k] of [[0.74, -9, 7, 2.2], [0.92, -6, -9, 2.6], [1.10, -10, 1, 2.0]]) c.once(T, () => { const q = c.world(x, z); c.plume(q.x, q.z, k); c.kick(0.8); }); c.once(1.28, () => { c.white = 0.62; c.kick(1.4); c.g.splashK = 1; }); },
    cam: (c, t, u) => ({ e: c.at(-4, 2.2, lerp(-15, -11, u), 1.2), l: c.at(-36, lerp(9.5, 11.5, u), 5), f: 43, ap: 0.0016, fo: 34, r: 0.08, sh: 0.4 }) },
  { n: 'leak', beats: 2, look: 'night', yaw: Math.PI + 0.42, sp: 6, pre: 1.6, crew: 'leak', holes: 1, props: 2, wx: { exp: 1.25 },
    tick: (c, t, u, dt) => { c.jets(dt, 1); for (const k of [0, 1]) c.once(0.02 + k * B, () => c.spark()); },
    cam: (c, t, u) => { const z = c.holes[0].z, y = c.deck(z); return { e: c.onDeck(0.95, y + 0.60, z + lerp(2.35, 2.05, u)), l: c.onDeck(1.95, y + 0.78, z - 0.4), f: 46, ap: 0.0055, fo: 2.2, up: 0.6, sh: 0.5, key: [c.onDeck(1.5, y + 1.55, z - 1.1), 6] }; } },
  { n: 'bail', beats: 2, look: 'night', yaw: Math.PI + 0.42, sp: 6, pre: 1.6, crew: 'leak', holes: 1, props: 3, wx: { exp: 1.35 },
    tick: (c, t, u, dt) => { c.jets(dt, 1); for (const k of [0, 1]) c.once(0.02 + k * B, () => c.spark()); c.once(0.40, () => c.sheet(1.0)); },
    cam: (c, t, u) => { const z = c.holes[0].z, y = c.deck(z); return { e: c.onDeck(1.9, y + 0.78, z - lerp(4.1, 3.5, u)), l: c.onDeck(1.05, y + 0.85, z), f: 50, ap: 0.0045, fo: 3.0, up: 0.45, sh: 0.5, key: [c.onDeck(0.4, y + 1.75, z + 0.6), 9] }; } },
  { n: 'last', bars: 1, look: 'night', yaw: Math.PI - 0.55, sp: 8, pre: 2.6, hitT: 1.42, A: 23, w: 36, slow: (t) => (t < 0.9 ? 1 : 0.42),
    tick: (c, t) => { c.once(0.02, () => c.strike(-120, 420, 1.6, 1)); c.once(0.70, () => c.strike(110, 380, 2.2, 1)); c.gale(6); c.once(0.98, () => c.sheet(1.4)); },
    cam: (c, t, u) => ({ e: c.at(lerp(50, 44, u), 5, lerp(-34, -28, u), 2.2), l: c.at(0, lerp(9, 17, u), 9), f: 38, ap: 0.0005, fo: 56, r: 0.05, sh: 0.2 }) },
  { n: 'home', bars: 3, look: 'gold', yaw: Math.PI, sp: 5, pre: 1.2, x: 0, z: 6, crew: 'cheer',
    stage: (c) => { c.g.life.happy = 40; c.white = 0.8; }, tick: (c, t) => { c.g.life.happy = 20; },
    cam: (c, t, u) => { const k = 1 - (1 - u) ** 2.2; return { e: V(lerp(37, 66, k), lerp(3.2, 8, k), c.p.z + lerp(9, -2, k)), l: V(0, lerp(9, 19, k), c.p.z + lerp(-2, -4, k)), f: lerp(40, 45, k), ap: 0.0004, fo: 60, r: 0 }; } },
];
{ let t = 0; for (const s of SHOTS) { s.t0 = t; s.len = s.bars ? s.bars * BAR : s.beats * B; t += s.len; s.t1 = t; } }
export { SHOTS };

// ---- words over the picture: [in, out, text] ----------------------------------------------------------------------------------
export const WORDS = [
  [0.75, 3.05, 'เรือลำเล็ก หนึ่งลำ'], [3.5, 4.88, 'กับพายุ สี่ลูก'], [6.8, 9.8, 'รักษาสมดุล'], [13.42, 14.88, 'ดูแลทุกคนบนเรือ'],
  [15.2, 16.55, 'หยุดเรือค้าของเถื่อน'], [21.8, 23.2, 'อุดทุกรอยรั่ว'],
];
export const TITLE = 26.67, CALL = 28.33;

export class Cine {
  constructor(x) { Object.assign(this, x); this.g = x.game; this.on = false; this.R = rng(7); this.v = V(0, 0, 0); this.m = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.key0 = x.lamp.color.clone(); this.el = document.querySelector('#tz'); this.lead = 0; }

  // ---- picture area: wide screen, or a taller window on an upright phone ------------------------------------------------
  frame() { if (this.size) return this.size; const w = innerWidth, h = innerHeight; if (h > w) return [w, Math.round(Math.min(h * 0.62, w / 0.82))]; return w / h > ASPECT ? [Math.round(h * ASPECT), h] : [w, Math.round(w / ASPECT)]; }
  fit() { const [w, h] = this.frame(), c = this.r.domElement; Object.assign(c.style, this.on ? { width: w + 'px', height: h + 'px', left: (innerWidth - w) / 2 + 'px', top: (innerHeight - h) / 2 + 'px', right: 'auto', bottom: 'auto' } : { width: '', height: '', left: '', top: '', right: '', bottom: '' }); if (this.el) { this.el.style.setProperty('--w', w + 'px'); this.el.style.setProperty('--h', h + 'px'); } this.resize(); }

  // ---- enter and leave ------------------------------------------------------------------------------------------------------------
  open() { // hands the running game to the film crew
    const g = this.g; this.on = true; this.was = { ship: g.pick, audio: g.audio, ui: g.ui, life: g.life.audio, q: g.input }; g.cine = this; g.audio = noop; g.life.audio = noop; g.ui = noop; g.input = { rudder: 0, brace: false, fire: false, lookX: 0, lookY: 0 }; if (g.pick !== 'sampan') g.setShip('sampan'); g.reset(true); this.posts = g.crew.list.map((p) => [p, { ...p }]); g.state = 'play'; g.leg = { t: 'calm', n: 0, e: 1e9 }; g.legI = 0; g.strikeR = 0; g.gustOn = 0; g.sail = 3; this.lens ??= this.film(); this.old = this.swap(this.lens); this.ocean.u.cut.value = 1.5; this.shot = null; this.T = 0; this.white = 0; this.sh = 0; this.fit();
  }
  close() { const g = this.g; if (!this.on) return; this.on = false; this.ocean.u.cut.value = 99; g.wipe(); g.balls = []; g.queue = []; this._drop(); for (const [p, was] of this.posts) Object.assign(p, was); g.ship.g.visible = true; this.fx.fl = null; this.sky.uFlash.value.z = 0; this.fx.bolts.forEach((o) => (o.visible = false)); this.fx.spouts.forEach((o) => (o.userData.op = 0)); g.cine = null; Object.assign(g, { audio: this.was.audio, ui: this.was.ui, input: this.was.q }); g.life.audio = this.was.life; if (this.was.ship !== 'sampan') g.setShip(this.was.ship); g.reset(true); g.state = 'menu'; g.camS.cy = undefined; g.camS.y = undefined; this.lamp.color.copy(this.key0); this.swap(this.old); this.cam.up.set(0, 1, 0); this.cam.fov = g.camS.fov; this.fit(); this.q = null; weatherAt(0, g.W); this.spec.update(this.clock(), g.W.sea); this.light(20); this.old.u.exp.value = g.W.exp; this.sky.k = 0; this.sky.bakeNow(); }
  _drop() { this.pr?.seat.removeFromParent(); this.pr?.lan.removeFromParent(); for (const o of this.extra ?? []) { o.removeFromParent(); } this.extra = []; this.g.swim.list = []; this.man = null; }

  // ---- stage hands ------------------------------------------------------------------------------------------------------------------
  get p() { return this.g.p; }
  sea(x, z) { return this.ocean.height(x, z); }
  world(lx, lz) { const p = this.p, s = Math.sin(p.yaw), k = Math.cos(p.yaw); return { x: p.x + lx * k + lz * s, z: p.z - lx * s + lz * k }; }
  at(lx, y, lz, clear = 0) { const q = this.world(lx, lz); if (clear) { const h = Math.max(this.sea(q.x, q.z), this.sea(q.x + 1.5, q.z), this.sea(q.x, q.z + 1.5)); this.wy = this.wy === undefined ? h : lerp(this.wy, h, 1 - Math.exp(-(this.dt ?? 0.03) * 7)); y = Math.max(y + (this.shot.A ? this.wy : this.wy * 0.6), h + clear); } return V(q.x, y, q.z); }
  onDeck(x, y, z) { return V(x, y, z).applyMatrix4(this.g.ship.g.matrixWorld); }
  deck(z) { return this.g.ship.spots.deckY(z); }
  once(t, f) { const k = t + '|' + f.toString().length; if (this.t >= t && !this.done.has(k)) { this.done.add(k); f(); } }
  kick(v) { this.sh = Math.max(this.sh, v); }
  rival(id, lx, lz, dyaw, sp, along) { const g = this.g; g.foe(id, { hp: 1e6, side: 1 }); const f = g.foes.at(-1), q = this.world(lx, lz); Object.assign(f, { x: q.x, z: q.z, yaw: wrapPi(this.p.yaw + (along ? 0 : Math.PI) + dyaw), sp, y: this.sea(q.x, q.z), set: 1 }); f.s.set = 1; for (const r of f.s.rigs) r.q.visible = true; f.s.g.visible = true; f.rail = (o, dt) => { o.x += Math.sin(o.yaw) * o.sp * dt; o.z += Math.cos(o.yaw) * o.sp * dt; }; return f; }
  strike(lx, lz, pw = 1, big = 0) { const q = this.world(lx, lz); this.fx.strike(q.x, 0, q.z, this.cam.position, pw); if (big) this.fx.fl.p *= 1.5; }
  twisters(list) { const src = this.fx.spouts[0]; this.extra = list.map(([x, z], i) => { const q = this.world(x, z), o = i < 2 ? this.fx.spouts[i] : new THREE.Mesh(src.geometry, src.material); if (i > 1) { o.frustumCulled = false; o.renderOrder = 56; this.scene.add(o); } o.visible = true; o.userData.op = 1; o.position.set(q.x, 0, q.z); o.scale.setScalar(1); return o; }).filter((o, i) => i > 1); }
  props(kind) { // a crate to sit on and a storm lantern, built once and hung on the ship
    const S = this.g.ship, z = this.seat = S.spots.zq + 5.0, y = this.deck(z); if (!this.pr) { const k = new Kit(), c = 0x9a6f43; k.box('wood', 0.62, 0.42, 1.9, 0, 0.21, 0, c); for (const q of [-0.6, 0.6]) k.box('wood', 0.65, 0.06, 0.1, 0, 0.43, q, 0x6f4c2c); const a = k.build().wood, l = new Kit(); l.cyl('glass', 0.075, 0.075, 0.17, 0, 0, 0, 0xffb45a, 12); l.sph('glass', 0.05, 0, 0, 0, 0xffffff); l.cyl('metal', 0.11, 0.09, 0.035, 0, -0.10, 0, 0x5a4a30, 12); l.cyl('metal', 0.09, 0.03, 0.08, 0, 0.13, 0, 0x5a4a30, 12); for (let i = 0; i < 4; i++) l.cyl('metal', 0.008, 0.008, 0.2, Math.cos(i * 1.571) * 0.088, 0, Math.sin(i * 1.571) * 0.088, 0x5a4a30, 5); l.cyl('metal', 0.007, 0.007, 0.5, 0, 0.4, 0, 0x2e2618, 5); const L = l.build(), M = this.g.mats, seat = new THREE.Mesh(a, M.wood), lan = new THREE.Group(); for (const q in L) lan.add(new THREE.Mesh(L[q], M[q])); seat.castShadow = seat.receiveShadow = true; this.pr = { seat, lan }; }
    const { seat, lan } = this.pr; seat.removeFromParent(); lan.removeFromParent(); if (!kind) return; S.g.add(lan); if (kind === 1) { S.g.add(seat); seat.position.set(1.95, y, z - 0.35); lan.position.set(1.35, y + 1.66, z - 1.42); } else { const h = this.holes[0]; lan.position.set(kind === 3 ? 0.55 : 1.05, this.deck(h.z) + 1.62, h.z + (kind === 3 ? 1.1 : -2.3)); }
  }
  sheet(k) { // a sheet of water thrown up and back from the bow
    const p = this.p, g = this.g, s = Math.sin(p.yaw), c = Math.cos(p.yaw), R = this.R, n = Math.round(46 * k), nk = this.shot.look === 'night' ? 3 : 1.1; for (let i = 0; i < n; i++) { const d = i & 1 ? 1 : -1, l = g.c.L * R.range(0.55, 1.05), b = d * R.range(0.3, 3.2), a = this.world(b, l), v = R.range(3, 13) * k, up = R.range(7, 17) * Math.sqrt(k); this.fx.spawn(a.x, p.hb + R.range(0, 1.6), a.z, c * d * v - s * R.range(-3, 7), up, -s * d * v - c * R.range(-3, 7), R.range(1.0, 2.1), R.range(0.5, 1.2) * k, R.range(2.2, 5.4) * k, R() < 0.6 ? 1 : 2, 9.8, 0.94 * nk, 0.98 * nk, nk, R.range(0.3, 0.72)); }
    this.ocean.emit(p.x + s * g.c.L * 0.9, p.z + c * g.c.L * 0.9, 7 * k, -50 * k, 1.3);
  }
  plume(x, z, k) { const R = this.R, y = this.sea(x, z), b = this.shot.look === 'night' ? 3.4 : 1.1; for (let i = 0; i < 26 * k; i++) { const a = R() * TAU, s = R.range(0.3, 2.6) * k; this.fx.spawn(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, Math.cos(a) * s, R.range(4, 13) * Math.sqrt(k), Math.sin(a) * s, R.range(1.0, 1.9), R.range(0.3, 0.8), R.range(1.2, 2.8) * k, R() < 0.5 ? 1 : 2, 9.8, 0.92 * b, 0.97 * b, b, R.range(0.35, 0.75)); } this.ocean.emit(x, z, 3, -50, 1.2); }
  gale(n) { this.gn = (this.gn ?? 0) + n * 9 * this.dt; const R = this.R, e = this.cam.position; while (this.gn > 1) { this.gn--; const a = R() * TAU, d = R.range(9, 60), x = this.p.x + Math.sin(a) * d, z = this.p.z + Math.cos(a) * d, h = this.sea(x, z); if (h < 1.2 || Math.hypot(x - e.x, z - e.z) < 9) continue; this.fx.spawn(x, h + 0.4, z, 9 + R() * 8, R.range(0.6, 2.4), -7 - R() * 5, R.range(0.7, 1.3), 0.9, R.range(2.6, 5), 1, 4, 0.92, 0.97, 1, R.range(0.10, 0.26)); } }
  salvo(side) { const g = this.g, R = this.R; g.ship.spots.guns.filter((q) => q.side === side).forEach((q, i) => g.queue.push({ t: i * 0.10, f: () => { const w = g.toWorld(g, q.p, this.v), p = this.p, dx = Math.cos(p.yaw) * side, dz = -Math.sin(p.yaw) * side; this.fx.muzzle(w.x, w.y, w.z, dx, dz); for (let k = 0; k < 9; k++) this.fx.smoke(w.x + dx * k * 0.35, w.y, w.z + dz * k * 0.35, dx * R.range(6, 20), R.range(0, 2), dz * R.range(6, 20), R.range(0.8, 1.5), 0.8, 2.4); g.balls.push({ x: w.x, y: w.y, z: w.z, vx: dx * 62 + p.dx, vz: dz * 62 + p.dz, vy: 4.6, me: 1, t: 0 }); this.gun = [w.x + dx * 1.8, w.y + 0.7, w.z + dz * 1.8, this.shot.glow ? 0.62 : 1]; this.kick(0.55); } })); }
  foeFire(f, side, gap = 0.1) { const g = this.g; f.s.spots.guns.filter((q) => q.side === side).forEach((q, i) => g.queue.push({ t: i * gap, f: () => { const w = g.toWorld(f, q.p, this.v), dx = Math.cos(f.yaw) * side, dz = -Math.sin(f.yaw) * side; this.fx.muzzle(w.x, w.y, w.z, dx, dz); for (let k = 0; k < 6; k++) this.fx.smoke(w.x, w.y, w.z, dx * this.R.range(5, 18), 1, dz * this.R.range(5, 18), 1.2, 0.75, 2.2); this.gun = [w.x + dx * 2, w.y + 0.6, w.z + dz * 2, 1]; g.balls.push({ x: w.x, y: w.y, z: w.z, vx: dx * 60, vz: dz * 60, vy: 7 + this.R.range(-1, 4), me: 1, t: 0 }); } })); }
  blast(x, y, z, k) { const F = this.fx, R = this.R; F.hit(x, y, z, 1.3 * k); for (let i = 0; i < 26 * k; i++) { const a = R() * TAU, s = R.range(2, 11) * k; F.spawn(x, y, z, Math.cos(a) * s, R.range(1, 11) * k, Math.sin(a) * s, R.range(0.35, 0.95), 1.6 * k, 0.5, 3, 2, 17, 6.2, 1.5, 0.8); F.spawn(x, y, z, Math.cos(a) * s * 1.4, R.range(4, 15), Math.sin(a) * s * 1.4, R.range(0.8, 1.6), R.range(0.15, 0.5), 0.2, 2, 12, 0.30, 0.19, 0.11, 1); if (i % 3 === 0) F.smoke(x, y, z, R.range(-4, 4), R.range(2, 6), R.range(-4, 4), 1.5 * k, 0.2, 2.6); if (i % 4 === 0) F.burst(x, y, z, [14, 7, 2], 2); } this.gun = [x, y + 1.5, z, 1.6]; }
  flames(f, dt, rate) { this.fn = (this.fn ?? 0) + rate * dt; const R = this.R; while (this.fn > 1) { this.fn--; const w = this.g.toWorld(f, this.g.v.set(R.range(-1.6, 1.6), f.c.deck + 0.8 + R() * 2, R.range(-6, 4)), this.v); this.fx.fire(w.x, w.y, w.z, R.range(1.6, 3.2)); if (R() < 0.5) this.fx.smoke(w.x, w.y + 3, w.z, 1, 5, 0, 2, 0.08, 3.2); } }
  jets(dt, k) { this.jn = (this.jn ?? 0) + 330 * dt * k; const R = this.R, q = this.g.ship, y = this.p.yaw, c = Math.cos(y), s = Math.sin(y); while (this.jn > 1) { this.jn--; const h = this.holes[R() < 0.5 ? 0 : R() < 0.75 ? 1 : 2], w = this.onDeck(h.x - 0.05, this.deck(h.z) + 0.25 + R() * 0.12, h.z + R.range(-0.08, 0.08)), v = h.up ? R.range(-0.7, 0.7) : -Math.sign(h.x) * R.range(2.4, 4.6), u = h.up ? R.range(3.4, 5.6) : R.range(1.4, 3.6); this.fx.spawn(w.x, w.y, w.z, v * c + this.p.dx, u, -v * s + this.p.dz, R.range(0.45, 0.85), 0.10, R.range(0.35, 0.85), R() < 0.4 ? 1 : 2, 9.8, 5.2, 5.8, 6.4, R.range(0.35, 0.8)); } }
  spark() { const h = this.holes[0], w = this.onDeck(h.x - 0.25, this.deck(h.z) + 0.45, h.z), R = this.R; for (let i = 0; i < 16; i++) { const a = R() * TAU; this.fx.spawn(w.x, w.y, w.z, Math.cos(a) * R.range(1, 4) + this.p.dx, R.range(1.5, 4.5), Math.sin(a) * R.range(1, 4) + this.p.dz, R.range(0.2, 0.5), 0.09, 0.03, 3, 7, 30, 15, 5, 1); } this.kick(0.3); }

  // ---- called from inside the game's own tick --------------------------------------------------------------------------------
  weather(o) { Object.assign(o, LOOK[this.shot.look]); if (this.shot.wx) Object.assign(o, this.shot.wx); }
  people(s) { // blocking for the close shots
    s.cap.wheel = this.wheel ?? 0; const c = this.shot.crew, zq = s.spots.zq, set = (q, o) => Object.assign(q, { tx: null, vis: true }, o, o.yaw !== undefined ? { tyaw: o.yaw } : {});
    s.off.forEach((o, i) => { const st = s.st[i]; set(o, { x: st[0], z: st[1], anim: st[2], yaw: st[3], run: 0 }); }); s.hands.forEach((h, i) => set(h, { x: i ? 1.5 : -1.5, z: zq + 5.5 + i, anim: 'haul', yaw: i ? 0.4 : -0.3 }));
    if (c === 'care') { const z = zq + 5.0, [la, e] = [s.off[1], s.off[0]]; set(la, { x: 1.12, z: z + 0.62, anim: 'kneel', yaw: 2.45 }); set(e, { x: 0.2, z: z - 3.4, anim: 'haul', yaw: 2.6 }); const P = s.pass, seat = [[1.80, z + 0.02, -1.15], [1.82, z - 0.50, -1.35], [1.82, z - 1.04, -1.5], [-1.6, z - 4.2, 0.5]]; const order = [2, 3, 1, 6]; P.forEach((q, i) => { const k = order.indexOf(i); if (k >= 0) set(q, { x: seat[k][0], z: seat[k][1], yaw: seat[k][2], anim: k === 3 ? 'idle' : 'sit' }); else set(q, { x: (i % 2 ? 1 : -1) * 1.7, z: 6 + i * 0.6, anim: 'idle', yaw: 0 }); }); s.hands.forEach((h, i) => set(h, { x: -1.2 + i * 0.6, z: z - 4.6 - i, anim: 'haul', yaw: 0.3 })); }
    else if (c === 'leak') { const h = this.holes; set(s.off[4], { x: h[0].x - 0.66, z: h[0].z - 0.5, anim: 'hammer', yaw: 1.25 }); set(s.off[3], { x: h[2].x + 0.65, z: h[2].z, anim: 'hammer', yaw: -Math.PI / 2 }); set(s.hands[0], { x: 0.75, z: h[0].z - 1.35, anim: 'bail', yaw: 0.9 }); set(s.hands[1], { x: -1.0, z: h[0].z - 0.5, anim: 'bail', yaw: 1.5 }); set(s.off[1], { x: 0.2, z: h[0].z + 4.4, anim: 'haul', yaw: 3 }); s.pass.forEach((q, i) => set(q, { vis: i < 3, x: -1.8 + i * 1.3, z: 8 + i * 0.5, anim: 'sit', yaw: Math.PI })); }
    else if (c === 'cheer') { [...s.off, ...s.hands].forEach((q) => { q.anim = 'cheer'; }); s.pass.forEach((q, i) => { set(q, { x: q.home[0], z: q.home[1], anim: 'cheer', yaw: 1.4 }); }); }
    else s.pass.forEach((q, i) => set(q, { x: q.home[0], z: q.home[1], anim: 'idle', yaw: q.tyaw }));
  }
  camera(dt) { // place the lens; runs after ships and people have moved
    const s = this.shot, cam = this.cam, t = this.t, u = clamp(t / s.len), q = s.cam(this, Math.max(0, t), u), T = this.T, asp = cam.aspect, wide = Math.min(ASPECT / asp, 2.6), f = 2 * Math.atan(Math.tan(q.f * Math.PI / 360) * (wide > 1.02 ? lerp(1, wide, 0.42) : 1)); this.q = q; const up = this.v.set(0, 1, 0); if (q.up) { up.lerp(this.upv ??= V(0, 1, 0), 0); const e = this.g.ship.g.matrixWorld.elements; up.set(e[4], e[5], e[6]).lerp(new V3(0, 1, 0), 1 - q.up).normalize(); }
    cam.up.copy(up); cam.position.copy(q.e); cam.lookAt(q.l); this.sh = Math.max(0, this.sh - dt * 2.4); const k = this.sh * this.sh * 0.028 + (q.sh ?? 0.08) * 0.0065, n = (a, b) => Math.sin(T * a + b) * 0.6 + Math.sin(T * a * 1.73 + b * 2.1) * 0.4; cam.rotateX(n(6.1, 1) * k * 0.7 + n(43, 2) * this.sh * this.sh * 0.012); cam.rotateY(n(5.3, 4) * k * 0.7 + n(39, 5) * this.sh * this.sh * 0.012); cam.rotateZ((q.r ?? 0) + n(4.1, 7) * k + n(35, 1) * this.sh * this.sh * 0.010);
    cam.fov = f * 180 / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  // ---- one shot ------------------------------------------------------------------------------------------------------------------------
  cut(s, gpu = true) {
    const g = this.g, i = SHOTS.indexOf(s), sameSky = this.shot && this.shot.look === s.look; reseed(100 + i); this.R = rng(40 + i); g.wipe(); g.balls = []; g.queue = []; this._drop(); this.fx.spouts.forEach((o) => { o.visible = false; o.userData.op = 0; }); this.fx.bolts.forEach((o) => (o.visible = false)); this.fx.fl = null; this.sky.uFlash.value.z = 0; { const a = this.fx.a.p.array; for (let k = 3; k < a.length; k += 4) a[k] = -1e3; this.fx.touched = true; }
    Object.assign(this, { shot: s, done: new Set(), wy: undefined, pool: null, wheel: 0, list: 0, lean: 0, h0: undefined, lift: 0, ball: null, boom: 0, hold: null, gun: null, white: 0, sh: 0, holes: s.holes ? [{ x: 2.95, z: 1.6 }, { x: 1.55, z: 1.95, up: 1 }, { x: -2.95, z: 2.9 }] : [], first: true });
    this.clock(1000 + s.t0 * 1.7 + i * 11 + (s.ot ?? 0)); Object.assign(g.p, { x: s.x ?? 0, z: s.z ?? OPEN, yaw: s.yaw, sp: s.sp, vy: 0, vp: 0, vr: 0, pi: 0, ro: 0, yr: 0, rud: 0, dx: Math.sin(s.yaw) * s.sp, dz: Math.cos(s.yaw) * s.sp }); g.ship.set = 1; g.sail = 3; g.hull = g.hullMax; g.splashK = 0; g.reload = 0; g.ship.g.visible = true; this.weather(g.W); this.spec.update(this.clock(), g.W.sea); g.p.y = this.sea(g.p.x, g.p.z); this.props(s.props); s.stage?.(this); g.isT = 0; this.t = -s.pre; this.ocean.wOrg.set(1e9, 0);
    const h = 1 / 30, n = Math.round(s.pre / h); this._sim(h, 1, false); this.light(20); this._light(); if (gpu && !sameSky) { this.sky.k = 0; this.sky.bakeNow(); } this.t = -s.pre; // the sea needs a run-up so foam and wake are already there
    for (let k = 0; k < n; k++) { this.t = -s.pre + (k + 1) * h; this._sim(h, 1, gpu); } this.t = 0; g.splashK = 0; this.lens.u.splash.value = 0; this.lens.u.exp.value = g.W.exp; this.lens.u.wet.value = g.W.rain * 0.55;
  }
  _sim(dt, rate, gpu) { // one tick of the world at film speed
    const d = dt * rate, g = this.g, s = this.shot, p = g.p, u = clamp(this.t / s.len); this.dt = d; const T = this.clock(this.clock() + d); this.spec.update(T, s.wx?.sea ?? LOOK[s.look].sea); if (!s.A) g.water = 0; g.morale = 90; g.leaks.length = 0; p.sp = s.sp; if (this.away) { /* our ship is behind the lens */ }
    if (s.A) { const k = (s.hitT - this.fxT()) * (17.5 + s.sp), dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), a = this.ocean.rogue[0]; a.set(p.x - dx * k, p.z - dz * k, dx, dz); this.ocean.rogueP[0].set(s.A, s.w, 300, 1); } if (this.pool) { const w = this.pool; this.ocean.whirl[0].set(w.x, w.z, w.R, w.d); this.ocean.whirl[0].t = w.d; }
    if (s.A) { const h = this.sea(p.x, p.z), v = this.h0 === undefined ? 0 : clamp((h - this.h0) / d, -26, 30); this.h0 = h; this.lift = lerp(this.lift ?? 0, v > 0 ? v * 0.56 : v * 0.50, 0.4); g.water = -this.lift / 0.0085; }
    if (this.t >= 0 || s.n === 'whirl') s.tick?.(this, this.t, u, d); if (s.n === 'whirl') p.ro = lerp(p.ro, this.list, 0.05); if (this.lean) p.vr += (this.lean - p.ro) * 9 * d; g.update(d, T); this.light(d); this._light(); if (gpu) this.ocean.update(T, d, this.cam.position, p); else this.ocean.nEm = 0; this.fx.update(d, this.cam, { ...this.wx, flashGain: LOOK[s.look].night > 0.5 ? 0.85 : 1 });
  }
  fxT() { return this.slowT ?? this.t; }
  _light() { const l = this.lamp, k = this.q?.key; if (k) { l.position.copy(k[0]); l.intensity = k[1]; } if (this.gun) { const q = this.gun; if (q[3] > 0.02) { l.position.set(q[0], q[1], q[2]); l.intensity = 170 * q[3]; this.ocean.u.lamp.value.set(q[0], q[1], q[2], 5 * q[3]); q[3] *= Math.exp(-this.dt * (this.shot.glow ?? 9)); } else this.gun = null; } }
  _lens(dt) {
    const U = this.lens.u, c = this.cam, e = c.matrixWorld.elements, q = this.q, s = this.shot, G = GRADE[s.look], M = this.g.ship.g.matrixWorld; U.cR.value.set(e[0], e[1], e[2]); U.cU.value.set(e[4], e[5], e[6]); U.cF.value.set(-e[8], -e[9], -e[10]); U.cP.value.copy(c.position); U.tan.value = Math.tan(c.fov * Math.PI / 360); U.near.value = c.near; U.far.value = c.far; this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); if (this.first) { this.vp.copy(this.m); (this.sm ??= new THREE.Matrix4()).copy(M); this.first = false; }
    U.prevVP.value.copy(this.vp); this.vp.copy(this.m); U.shipPrev.value.copy(this.sm); U.shipInv.value.copy(M).invert(); this.sm.copy(M); const C = this.g.c; U.shipBox.value.set(C.B, C.L, 0.4, 1); U.shutter.value = 0.5; U.focus.value = q.fo ?? 40; U.ap.value = (q.ap ?? 0) * 2.2; U.streak.value = s.look === 'night' ? 0.30 : 0.16; U.lo.value.fromArray(G[0]); U.hi.value.fromArray(G[1]); U.con.value = G[2]; this.white = Math.max(0, this.white - dt * 4.6); U.white.value = this.white * this.white * 2.2; if (q.wet !== undefined) U.wet.value = q.wet; if (q.splash) U.splash.value = Math.max(U.splash.value, q.splash * 0.5);
    U.fade.value = this.T < 0.7 ? 1 - this.T / 0.7 : this.T > DUR - 0.02 && this.tail ? 1 : (1 - (q.dim ?? 1)) * 0;
  }
  // move to film time T, simulating the gap; draw decides whether the picture is made
  to(T, dt, draw = true, gpu = true) {
    const s = SHOTS.find((q) => T < q.t1 - 1e-4) ?? SHOTS.at(-1); this.T = T; if (s !== this.shot) { this.cut(s, gpu); this.slowT = undefined; } const t = T - s.t0, rate = s.slow ? s.slow(t) : 1; if (s.slow) this.slowT = (this.slowT ?? 0) + dt * rate; else this.slowT = undefined; this.t = t; this._sim(dt, rate, gpu); this.sky.update(gpu ? dt : 0); this._lens(dt); if (draw) this.lens.render();
  }

  // ---- playing it live, on the clock of its own soundtrack -------------------------------------------------------------
  async play(onEnd) { // called from a tap, so sound is allowed
    if (this.on || this.busy) return; this.busy = true; this.onEnd = onEnd; const A = this.audio, E = this.el; A.start(); const load = A.film(); this.ui.veil(true); await new Promise((r) => setTimeout(r, 820)); E.hidden = false; E.classList.add('live'); E.classList.remove('done'); this.words(0);
    this.open(); this.fresh = true; document.documentElement.classList.add('film'); await Promise.race([load, new Promise((r) => setTimeout(r, 6000))]); this.busy = false; this.wait = 3; // three frames in the dark let the picture settle before the clock starts
  }
  clockNow() { return this.src ? this.audio.c.currentTime - this.t00 : (performance.now() - this.t00) / 1000; }
  live(dt) {
    if (this.busy) return; if (this.wait > 0) { this.to(0, 1 / 60); this.lens.u.fade.value = 1; if (--this.wait === 0) { this.ui.veil(false); this.src = this.audio.filmStart(0.08); this.t00 = this.src ? this.audio.c.currentTime + 0.08 : performance.now(); this.last = 0; } return; }
    let T = Math.max(0, this.clockNow()); const s = this.shot, next = SHOTS[SHOTS.indexOf(s) + 1]; dt = clamp(T - this.last, 0, 0.05); if (T <= this.last && T < DUR) dt = 0; if (T >= DUR) dt = Math.min(0.033, performance.now() / 1000 - (this.lastR ?? 0)); this.lastR = performance.now() / 1000;
    T = Math.max(T, s?.t0 ?? 0); if (next && T + this.lead >= next.t0 && T < next.t0) T = next.t0; // stage the next set just before the cut, so the cut lands on the beat
    const was = this.shot, w0 = performance.now(); this.to(Math.min(T, DUR - 0.001), dt); if (this.shot !== was) this.lead = clamp(lerp(this.lead, (performance.now() - w0) / 1000, 0.6), 0, 0.28); this.last = Math.max(T, this.last); this.words(T);
  }
  words(T) { // the same words for the live picture and for the video file
    const E = this.el; if (!E) return; const q = (n) => E.querySelector(n), w = WORDS.find(([a, b]) => T >= a && T < b), C = q('.tzw'); let o = 0; if (w) { o = Math.min(1, (T - w[0]) / 0.22, (w[1] - T) / 0.22); if (C.textContent !== w[2]) C.textContent = w[2]; C.style.transform = `translateX(-50%) scale(${(0.965 + 0.035 * smooth(0, 1, (T - w[0]) / (w[1] - w[0]))).toFixed(4)})`; } C.style.opacity = o.toFixed(3);
    const k = clamp((T - TITLE) / 0.28), z = 1 + 0.07 * (1 - clamp((T - TITLE) / 1.1)) ** 3; const L = this.lens?.u; if (L) { L.capK.value = o; if (T < 5) L.capT.value.set(0.66, 0.52, 0.42); else L.capT.value.set(0.52, 0.54, 0.60); L.titK.value = k; } const B = q('.tzt'); B.style.opacity = k.toFixed(3); B.style.transform = `scale(${z.toFixed(4)})`; const e = clamp((T - CALL) / 0.4); q('.tzc').style.opacity = e.toFixed(3); if (T >= CALL !== E.classList.contains('done')) { E.classList.toggle('done', T >= CALL); if (T >= CALL && this.src !== undefined) q('#tzGo').focus({ preventScroll: true }); }
  }
  stop(how) { // 'game' sails off, 'menu' goes back to the title, 'again' runs it once more
    if (!this.on || this.busy) return; this.busy = true; this.ui.veil(true); this.audio.filmStop(); setTimeout(() => { this.src = null; this.shot = null; this.el.hidden = true; document.documentElement.classList.remove('film'); this.close(); this.busy = false; if (how === 'again') { this.play(this.onEnd); return; } this.onEnd?.(how); }, 820);
  }
}
