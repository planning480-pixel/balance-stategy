// Things that make fair weather worth sailing: buoy gates to thread and dolphins that come to ride the bow.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { Kit, mat } from './geo.js';
import { meshOf } from './world.js';
import { rng, TAU, clamp, wrapPi } from './util.js';
const R = rng(4711), V = (x, y, z) => new THREE.Vector3(x, y, z);

function buoy(red) { // red can to port, green cone to starboard when entering harbour (IALA region A)
  const k = new Kit(), c = red ? 0xd4231c : 0x0f9a4a; k.lathe('plain', [[0, -1.2], [1.5, -1], [1.7, 0], [1.5, 0.55], [0.7, 0.8]], 0, 0.1, 0, c, 20); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; k.bar('plain', V(Math.cos(a) * 1.05, 0.7, Math.sin(a) * 1.05), V(Math.cos(a) * 0.4, 4.1, Math.sin(a) * 0.4), 0.08, 0.07, c, 6); }
  if (red) k.cyl('plain', 0.62, 0.62, 1.15, 0, 4.7, 0, c, 16); else k.lathe('plain', [[0, 0], [0.8, 0], [0, 1.4]], 0, 4.1, 0, c, 16); k.sph('glow', 0.26, 0, 5.75, 0, red ? 0xff6a4a : 0x6dffa0); k.cyl('plain', 1.6, 1.6, 0.14, 0, 0.35, 0, 0xf4f3ee, 20); return k.build();
}
function dolphin() {
  const k = new Kit(), pr = [[0, -1.35], [0.10, -1.2], [0.2, -0.85], [0.33, -0.3], [0.37, 0.15], [0.32, 0.6], [0.22, 0.88], [0.17, 0.98], [0.075, 1.08], [0.06, 1.32], [0, 1.36]], g = new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(...p)), 16); g.rotateX(Math.PI / 2);
  { const p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(0x51697c), b = new THREE.Color(0xd9e2e6), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); p.setXYZ(i, p.getX(i) * 0.88, y * 1.05 - 0.10 * z * z, z); c.copy(a).lerp(b, clamp(-y * 5 + 0.1)); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); } k.add('plain', g);
  const fin = (w, h, d, m) => { const f = new THREE.ConeGeometry(w, h, 8); f.scale(d, 1, 1); k.add('plain', f, 0x465d70, m); }; fin(0.26, 0.5, 0.16, mat(0, 0.5, -0.12, -0.55)); for (const s of [1, -1]) { fin(0.16, 0.55, 0.3, mat(s * 0.42, -0.2, 0.36, -0.7, 0, -s * 2.0)); fin(0.17, 0.62, 0.3, mat(s * 0.26, -0.24, -1.42, -0.9, 0, -s * 1.45)); } return k.build();
}

export class Life {
  constructor(scene, wm, fx, ocean, audio) {
    this.fx = fx; this.oc = ocean; this.audio = audio; const G = [buoy(true), buoy(false)], mk = (g) => { const m = meshOf(g, wm, false); m.visible = false; scene.add(m); return m; };
    this.pool = Array.from({ length: 6 }, () => ({ a: mk(G[0]), b: mk(G[1]) })); const D = dolphin(); this.pod = [0, 1, 2].map((i) => { const m = mk(D); m.scale.setScalar([1.25, 1.1, 1.0][i]); return { m, t: i * 0.7, side: i === 1 ? -1 : 1, off: 0, up: 0 }; }); this.gates = []; this.happy = 0;
  }
  clear() { this.gates = []; this.happy = 0; for (const p of this.pool) p.a.visible = p.b.visible = false; for (const d of this.pod) d.m.visible = false; }
  gate(x, z, w = 13) { const p = this.pool.find((q) => !this.gates.some((g) => g.p === q)); if (p) this.gates.push({ x, z, w, p, t: R() * 9 }); }
  update(dt, p, play, onGate) {
    for (const g of this.gates) {
      g.t += dt; for (const [m, x] of [[g.p.a, g.x - g.w], [g.p.b, g.x + g.w]]) { const h = this.oc.height(x, g.z), hx = this.oc.height(x + 1.6, g.z), hz = this.oc.height(x, g.z + 1.6); m.visible = true; m.position.set(x, h - 0.1, g.z); m.rotation.set(Math.atan2(hz - h, 1.6) * 0.8, 0, -Math.atan2(hx - h, 1.6) * 0.8); if (!g.done) this.fx.beacon(x, h + 5, g.z, m === g.p.a ? [1.2, 0.14, 0.08] : [0.08, 1.1, 0.3], 1.6); }
      if (play && !g.done && p.z < g.z) { g.done = 1; onGate(Math.abs(p.x - g.x) < g.w + 1.5, g); } if (g.z > p.z + 60) { g.dead = 1; g.p.a.visible = g.p.b.visible = false; }
    } this.gates = this.gates.filter((g) => !g.dead);
    this.happy = Math.max(0, this.happy - dt); const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    for (const d of this.pod) { // each leap is a parabola beside the bow; between leaps they run just under the surface
      d.t += dt; const T = 2.7, A = 1.15, q = d.t % T, air = q < A; if (!air) { d.m.visible = false; if (d.up) { d.up = 0; this._wet(d); } if (this.happy <= 0) { d.live = 0; continue; } if (q > T - 0.05) { d.off = R.range(-3, 5); d.live = 1; if (R() < 0.25) d.side = -d.side; } continue; }
      if (!d.live) continue; const u = q / A, lx = -d.side * (15 + d.off), lz = 6 + d.off * 1.4 + u * 5, x = p.x + s * lz + c * lx, z = p.z + c * lz - s * lx, y = this.oc.height(x, z) + 11.5 * u * (1 - u) - 0.6; d.m.position.set(x, y, z); d.m.rotation.set((u - 0.5) * 1.9, p.yaw, Math.sin(q * 5) * 0.12, 'YXZ'); d.m.visible = true; if (!d.up) { d.up = 1; this._wet(d); }
    }
  }
  _wet(d) { const m = d.m.position; this.fx.splash(m.x, this.oc.height(m.x, m.z) + 0.2, m.z, 0.62); this.oc.emit(m.x, m.z, 1.6, -14, 0.7); if (R() < 0.5) this.audio.splash(0.35, 14, wrapPi(d.side)); }
}
