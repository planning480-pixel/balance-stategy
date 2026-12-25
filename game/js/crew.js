// People: jointed figures drawn with a handful of instanced meshes, posed on the CPU.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { sheet, Kit } from './geo.js';
import { clamp, lerp, rng, TAU, damp, wrapPi } from './util.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// body part from stacked elliptical rings: [y, halfWidth, halfDepth, zOffset]
function rings(list, seg = 10) {
  const n = list.length, g = sheet(seg, n + 1, (u, v, i, j) => { const k = clamp(j - 1, 0, n - 1), [y, a, b, z = 0] = list[k], cap = j === 0 || j === n + 1 ? 0 : 1, t = u * TAU; return [V(Math.sin(t) * a * cap, y, Math.cos(t) * b * cap + z), u, v]; }, { flip: list[0][0] < list[n - 1][0] }); const N = g.attributes.normal, w = seg + 1; for (let j = 0; j < n + 2; j++) { const a = j * w, b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; for (const q of [a, b]) N.setXYZ(q, x / l, y / l, z / l); } return g; // one smooth skin, no seam down the front
}
const PARTS = {
  torso: () => rings([[0, 0.135, 0.095], [0.08, 0.14, 0.10], [0.2, 0.15, 0.11], [0.33, 0.185, 0.12], [0.43, 0.20, 0.115], [0.49, 0.17, 0.095], [0.525, 0.075, 0.07], [0.56, 0.058, 0.058]], 12),
  pelvis: () => rings([[-0.13, 0.10, 0.09], [-0.09, 0.15, 0.115], [0, 0.152, 0.11], [0.06, 0.138, 0.098]]),
  head: () => { const k = new Kit(); k.add('h', rings([[0, 0.052, 0.055], [0.03, 0.062, 0.075, 0.012], [0.07, 0.076, 0.092, 0.01], [0.13, 0.082, 0.1], [0.19, 0.08, 0.098], [0.235, 0.06, 0.075], [0.255, 0.03, 0.04]], 12)); k.sph('h', 0.017, 0, 0.115, 0.105, 0xffffff, 1, 1.4, 1.1, 6, 5); for (const s of [1, -1]) { k.sph('h', 0.02, s * 0.085, 0.12, 0, 0xffffff, 0.5, 1.2, 0.8, 6, 5); k.sph('h', 0.0125, s * 0.034, 0.138, 0.094, 0x1a1210, 1.25, 0.8, 0.6, 7, 5); k.sph('h', 0.017, s * 0.035, 0.163, 0.094, 0x3a2a22, 1.2, 0.26, 0.5, 6, 4); } k.sph('h', 0.022, 0, 0.066, 0.094, 0xa86a60, 1.1, 0.26, 0.45, 7, 4); return k.build().h; },
  hair: () => { const k = new Kit(); k.sph('h', 0.101, 0, 0.182, -0.022, 0xffffff, 0.93, 0.96, 1.1, 14, 10); return k.build().h; },
  uarm: () => rings([[0.02, 0.05, 0.05], [-0.05, 0.056, 0.055], [-0.16, 0.045, 0.045], [-0.28, 0.037, 0.037]], 8),
  larm: () => rings([[0.01, 0.037, 0.037], [-0.08, 0.039, 0.039], [-0.24, 0.026, 0.028]], 8),
  hand: () => rings([[0.01, 0.022, 0.028], [-0.05, 0.022, 0.042], [-0.10, 0.016, 0.034]], 7),
  thigh: () => rings([[0.03, 0.078, 0.082], [-0.08, 0.083, 0.09], [-0.25, 0.066, 0.07], [-0.41, 0.052, 0.055]], 9),
  shin: () => rings([[0.02, 0.052, 0.055], [-0.1, 0.055, 0.062, -0.012], [-0.24, 0.043, 0.047, -0.006], [-0.39, 0.034, 0.036]], 8),
  foot: () => { const k = new Kit(); k.sph('f', 0.1, 0, -0.035, 0.05, 0xffffff, 0.46, 0.42, 1.3, 9, 6); return k.build().f; },
  ngob: () => { const k = new Kit(); k.lathe('h', [[0.30, 0.0], [0.27, 0.035], [0.15, 0.11], [0.085, 0.15], [0.075, 0.2], [0, 0.205]], 0, 0.2, 0, 0xffffff, 18); k.lathe('h', [[0, 0.14], [0.14, 0.09], [0.29, 0.0]], 0, 0.2, 0, 0x8a744a, 18); return k.build().h; },
  cap: () => { const k = new Kit(); k.cyl('h', 0.106, 0.108, 0.05, 0, 0.215, 0, 0xffffff, 14); k.cyl('h', 0.108, 0.135, 0.035, 0, 0.255, 0, 0xffffff, 16); k.cyl('h', 0.135, 0.10, 0.02, 0, 0.283, 0, 0xffffff, 16); k.sph('h', 0.09, 0, 0.198, 0.085, 0x22262e, 1.0, 0.14, 0.8, 10, 5); return k.build().h; },
  vest: () => rings([[0.07, 0.155, 0.118], [0.2, 0.168, 0.13], [0.33, 0.203, 0.14], [0.43, 0.212, 0.133], [0.475, 0.175, 0.108]], 12),
};
const PER = { uarm: 2, larm: 2, hand: 2, thigh: 2, shin: 2, foot: 2 };
let GEO = null;

const SKIN = [0xc98f63, 0xb87a50, 0xd9a57a, 0xa86c45], SHIRT = [0xe8e4da, 0x7aa7c7, 0xcf8f5a, 0x8fae7c, 0xb85c50, 0x5f7f9c, 0xd6c27a], PANT = [0x3a4252, 0x5a4a3a, 0x47566a, 0x6d5f49, 0x2f3338];
export function person(kind, r, o = {}) {
  const p = { kind, skin: r.pick(SKIN), shirt: r.pick(SHIRT), pant: r.pick(PANT), hair: 0x1c1815, hat: null, hatCol: 0xffffff, vest: null, h: r.range(0.95, 1.05), ph: r() * 10, x: 0, y: 0, z: 0, yaw: 0, anim: 'idle', tx: null, tz: null, tyaw: 0, tool: 0, vis: true, spd: 0, ...o };
  if (kind === 'child') { p.h = r.range(0.62, 0.74); p.shirt = r.pick([0xf1f1ee, 0xe8c84a, 0xe27b6a]); } if (kind === 'elder') { p.hair = 0xcfcac2; p.h *= 0.95; } if (kind === 'farmer') { p.hat = 'ngob'; p.hatCol = 0xd9c08a; p.shirt = 0x4f6a8f; } if (kind === 'sme') { p.vest = 0xe7e2d6; p.shirt = r.pick([0x7aa7c7, 0xcf8f5a]); }
  return p;
}

export class Crew {
  constructor(parent, max, mat) {
    GEO ??= Object.fromEntries(Object.entries(PARTS).map(([k, f]) => [k, f()])); this.max = max; this.list = []; this.m = {}; this.t = 0;
    for (const k in GEO) { const g = GEO[k]; const q = new THREE.InstancedMesh(g, mat, max * (PER[k] ?? 1)); q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; q.count = 0; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.setColorAt(0, new THREE.Color(1, 1, 1)); parent.add(q); this.m[k] = q; }
    this._M = new THREE.Matrix4(); this._c = new THREE.Color(); this.stack = Array.from({ length: 10 }, () => new THREE.Matrix4());
  }
  put(k, M, color) { const q = this.m[k], i = q.count; if (i >= q.instanceMatrix.count) return; q.setMatrixAt(i, M); q.setColorAt(i, this._c.set(color)); q.count = i + 1; }
  static T = new THREE.Matrix4();
  j(out, parent, x, y, z, rx = 0, ry = 0, rz = 0) { const e = Crew.E ??= new THREE.Euler(0, 0, 0, 'YXZ'), q = Crew.Q ??= new THREE.Quaternion(), s = Crew.S ??= V(1, 1, 1), v = Crew.VV ??= V(0, 0, 0); q.setFromEuler(e.set(rx, ry, rz)); Crew.T.compose(v.set(x, y, z), q, s); return out.multiplyMatrices(parent, Crew.T); }

  // sway: ship roll/pitch so that people lean against it; storm 0..1 makes them crouch and hold on
  update(dt, sway = { r: 0, p: 0 }, storm = 0, deckY = null) {
    this.t += dt; for (const k in this.m) this.m[k].count = 0; const [R, HIP, TOR, HD, A1, A2, L1, L2, X] = this.stack;
    for (const p of this.list) {
      if (!p.vis) continue; const t = this.t + p.ph; let a = p.anim;
      if (p.tx !== null) { // walk to a station
        const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); if (d < 0.12) { p.x = p.tx; p.z = p.tz; p.tx = null; } else { const s = Math.min(d, dt * (p.run ? 4.2 : 2.6)); p.x += dx / d * s; p.z += dz / d * s; p.yaw += clamp(wrapPi(Math.atan2(dx, dz) - p.yaw), -dt * 9, dt * 9); a = 'walk'; }
      } else p.yaw += clamp(wrapPi(p.tyaw - p.yaw), -dt * 5, dt * 5);
      if (deckY) p.y = deckY(p.z) + 0.04;
      // pose: [leanX, leanZ, twist, headX, headY, armL(pitch, roll, elbow), armR, legL(pitch, knee), legR, hipDrop, spread]
      let lean = 0.03 + Math.sin(t * 1.1) * 0.012, lz = 0, tw = Math.sin(t * 0.5) * 0.05, hx = 0, hy = Math.sin(t * 0.37) * 0.35, aL = [0.05 + Math.sin(t) * 0.03, 0.12, 0.2], aR = [0.05 - Math.sin(t) * 0.03, 0.12, 0.2], lL = [0, 0], lR = [0, 0], drop = 0, spread = 0.05, yOff = 0;
      if (a === 'walk') { const w = t * (p.run ? 11 : 8), s = Math.sin(w), k = p.run ? 1.35 : 1; lL = [-s * 0.55 * k, Math.max(0, Math.cos(w)) * 0.9 * k]; lR = [s * 0.55 * k, Math.max(0, -Math.cos(w)) * 0.9 * k]; aL = [s * 0.55 * k, 0.1, 0.5 * k]; aR = [-s * 0.55 * k, 0.1, 0.5 * k]; lean = 0.08 * k; yOff = Math.abs(Math.cos(w)) * 0.03; hy = 0; }
      else if (a === 'helm') { const w = p.wheel ?? 0; lean = 0.10; aL = [-1.15 - w * 0.35, 0.30, 0.5]; aR = [-1.15 + w * 0.35, 0.30, 0.5]; tw = w * 0.25; hy = w * 0.4 + Math.sin(t * 0.3) * 0.15; spread = 0.13; drop = 0.05; lL = [-0.12, 0.2]; lR = [-0.05, 0.16]; }
      else if (a === 'bail') { const w = (t * 1.35) % 1, up = w < 0.5 ? Math.sin(w * Math.PI) : Math.sin(w * Math.PI) ** 0.5 * (1 - (w - 0.5) * 2); lean = lerp(0.95, 0.12, up); tw = up * 0.9; aL = [-0.9 - up * 0.9, 0.05, 0.4]; aR = [-0.9 - up * 0.9, 0.05, 0.4]; drop = lerp(0.22, 0.05, up); lL = [-0.55, 0.9]; lR = [-0.25, 0.6]; hy = 0; hx = -0.2; }
      else if (a === 'hammer') { const w = Math.pow(Math.abs(Math.sin(t * 6.2)), 0.7); drop = 0.42; lean = 0.55; aR = [-0.7 - w * 1.5, 0.15, 0.6 + w * 0.7]; aL = [-1.05, 0.2, 0.35]; lL = [-1.45, 1.75]; lR = [0.15, 1.75]; hx = 0.25; hy = 0; tw = -0.15 + w * 0.15; }
      else if (a === 'gun') { const w = Math.sin(t * 3.4); lean = 0.32 + w * 0.12; aL = [-1.25 + w * 0.35, 0.05, 0.45 - w * 0.3]; aR = [-1.25 + w * 0.35, 0.05, 0.45 - w * 0.3]; lL = [-0.45, 0.45]; lR = [0.35, 0.25]; hy = 0; drop = 0.08; }
      else if (a === 'haul') { const w = t * 3.1, s = Math.sin(w); lean = -0.20 + s * 0.14; aL = [-1.5 + s * 0.5, 0.05, 0.5 + s * 0.4]; aR = [-1.5 - s * 0.5, 0.05, 0.5 - s * 0.4]; lL = [-0.35, 0.35]; lR = [0.25, 0.3]; drop = 0.10; hx = -0.3; hy = 0; }
      else if (a === 'spy') { lean = -0.02; aL = [-1.7, 0.35, 1.25]; aR = [-1.55, 0.25, 0.7]; hy = 0; hx = -0.05; }
      else if (a === 'care') { lean = 0.42 + Math.sin(t * 1.6) * 0.06; aL = [-0.95, 0.15, 0.5]; aR = [-0.85 + Math.sin(t * 2.2) * 0.2, 0.15, 0.6]; drop = 0.16; lL = [-0.6, 0.85]; lR = [-0.2, 0.5]; hx = 0.1; hy = 0; }
      else if (a === 'kneel') { const w = Math.sin(t * 1.7); drop = 0.42; lean = 0.34 + w * 0.03; aL = [-1.12 + w * 0.08, 0.12, 0.45]; aR = [-0.95 - w * 0.10, 0.16, 0.55]; lL = [-1.45, 1.75]; lR = [0.15, 1.75]; hx = 0.05; hy = 0; tw = 0; }
      else if (a === 'cheer') { const w = Math.sin(t * 6); aL = [-2.7 + w * 0.2, 0.35, 0.25]; aR = [-2.7 - w * 0.2, 0.35, 0.25]; lean = -0.05; yOff = Math.max(0, w) * 0.07; }
      else if (a === 'sit') { drop = 0.45; lL = [-1.5, 1.45]; lR = [-1.45, 1.4]; aL = [-0.6, 0.1, 0.7]; aR = [-0.6, 0.1, 0.7]; }
      else if (a === 'swim') { const w = Math.sin(t * 5); yOff = -1.12 + Math.sin(t * 2) * 0.06; lean = -0.12; aL = [-2.6 + w * 0.35, 0.5, 0.2]; aR = [-2.3 - w * 0.35, 0.5, 0.35]; lL = [-1.5 + w * 0.2, 2.3]; lR = [-1.5 - w * 0.2, 2.3]; hx = -0.35; hy = Math.sin(t * 1.3) * 0.5; }
      if (storm > 0.25 && a !== 'swim' && a !== 'walk') { const k = clamp((storm - 0.25) * 1.3); if (a === 'idle') { drop += 0.30 * k; lL = [lL[0] - 0.75 * k, lL[1] + 1.15 * k]; lR = [lR[0] - 0.55 * k, lR[1] + 1.0 * k]; lean += 0.35 * k; aL = [lerp(aL[0], -1.1, k), 0.25, lerp(aL[2], 0.9, k)]; aR = [lerp(aR[0], -1.2, k), 0.25, lerp(aR[2], 0.7, k)]; hx -= 0.2 * k; } spread += 0.06 * k; }
      if (deckY) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw); lz += (-sway.r * c - sway.p * s) * 0.7; lean += (-sway.p * c + sway.r * s) * -0.7; }
      const H = p.h; this.j(R, Crew.I ??= new THREE.Matrix4(), p.x, p.y + yOff * H, p.z, 0, p.yaw, 0); R.scale(Crew.SC ? Crew.SC.set(H, H, H) : (Crew.SC = V(H, H, H)));
      this.j(HIP, R, 0, 0.89 - drop, 0, lean * 0.35, 0, lz * 0.5); this.put('pelvis', HIP, p.pant);
      this.j(TOR, HIP, 0, 0.05, 0, lean * 0.75, tw, lz * 0.5); this.put('torso', TOR, p.shirt); if (p.vest !== null) this.put('vest', TOR, p.vest);
      this.j(HD, TOR, 0, 0.555, 0.005, hx - lean * 0.6, hy, 0); this.put('head', HD, p.skin); this.put('hair', HD, p.hair); if (p.hat) this.put(p.hat, HD, p.hatCol);
      for (const s of [1, -1]) {
        const A = s > 0 ? aL : aR, L = s > 0 ? lL : lR; this.j(A1, TOR, s * 0.205, 0.43, 0, A[0], 0, s * A[1]); this.put('uarm', A1, p.shirt); this.j(A2, A1, 0, -0.27, 0, -A[2], 0, 0); this.put('larm', A2, p.sleeve ? p.shirt : p.skin); this.j(X, A2, 0, -0.245, 0); this.put('hand', X, p.skin);
        this.j(L1, HIP, s * 0.082, -0.05, 0, L[0] - lean * 0.35, 0, s * spread - lz * 0.5); this.put('thigh', L1, p.pant); this.j(L2, L1, 0, -0.41, 0, L[1]); this.put('shin', L2, p.pant); this.j(X, L2, 0, -0.385, 0, -L[0] - L[1] + (a === 'walk' ? 0.1 : 0)); this.put('foot', X, 0x2a2420);
      }
    }
    for (const k in this.m) { const q = this.m[k]; q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; }
  }
}
