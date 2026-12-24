// A small modelling kit: collect transformed primitives, colour them, merge per material.
import * as THREE from '../vendor/three-webgpu-r188.js';
const { BufferGeometryUtils: BGU } = THREE;
const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);

export class Kit {
  constructor() { this.b = {}; }
  add(key, g, color = 0xffffff, m = null) {
    g = g.index ? g.toNonIndexed() : g; if (m) g.applyMatrix4(m); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.color) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k) && !this.keep?.includes(k)) g.deleteAttribute(k);
    (this.b[key] ??= []).push(g); return this;
  }
  box(key, w, h, d, x, y, z, c, rx = 0, ry = 0, rz = 0) { const g = new THREE.BoxGeometry(w, h, d); boxUV(g, w, h, d); return this.add(key, g, c, mat(x, y, z, rx, ry, rz)); }
  cyl(key, r0, r1, h, x, y, z, c, seg = 10, rx = 0, ry = 0, rz = 0) { const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1); scaleUV(g, 0.12, h / 6, true); return this.add(key, g, c, mat(x, y, z, rx, ry, rz)); }
  sph(key, r, x, y, z, c, sx = 1, sy = 1, sz = 1, a = 12, b = 8) { return this.add(key, new THREE.SphereGeometry(r, a, b), c, mat(x, y, z, 0, 0, 0, sx, sy, sz)); }
  lathe(key, pts, x, y, z, c, seg = 14, rx = 0, ry = 0, rz = 0) { return this.add(key, new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), c, mat(x, y, z, rx, ry, rz)); }
  // round bar between two points
  bar(key, a, b, r0, r1, c, seg = 8) { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg, 1); scaleUV(g, 0.12, l / 6, true); const q = new THREE.Quaternion().setFromUnitVectors(Y, d.divideScalar(l)); return this.add(key, g, c, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V(1, 1, 1))); }
  rope(a, b, r = 0.022, c = 0x6b5a42, sag = 0, seg = 3) { // sagging line
    if (!sag) return this.bar('rope', a, b, r, r, c, seg); let p = a; const n = 6; for (let i = 1; i <= n; i++) { const t = i / n, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); this.bar('rope', p, q, r, r, c, seg); p = q; } return this;
  }
  // rectangular moulding swept along a path
  sweep(key, pts, w, h, c, closed = false) {
    const pos = [], uv = []; const n = pts.length, sec = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]; let run = 0; const fr = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = b.clone().sub(a).normalize(), s = V(0, 1, 0).cross(t).normalize(); return { p, s, u: t.clone().cross(s) }; });
    for (let i = 0; i < n - 1; i++) { const A = fr[i], B = fr[i + 1], l = A.p.distanceTo(B.p); for (let k = 0; k < 4; k++) { const s0 = sec[k], s1 = sec[(k + 1) % 4], P = (f, s) => f.p.clone().addScaledVector(f.s, s[0]).addScaledVector(f.u, s[1]); const a = P(A, s0), b = P(B, s0), c2 = P(B, s1), d = P(A, s1); for (const q of [a, b, c2, a, c2, d]) pos.push(q.x, q.y, q.z); const u0 = run / 3, u1 = (run + l) / 3; uv.push(u0, 0, u1, 0, u1, 0.12, u0, 0, u1, 0.12, u0, 0.12); } run += l; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return this.add(key, g, c);
  }
  build() { const out = {}; for (const k in this.b) { out[k] = BGU.mergeGeometries(this.b[k], false); out[k].computeBoundingSphere(); } return out; }
}
export function mat(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz)); }
function scaleUV(g, su, sv, swap) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) { const a = u.getX(i), b = u.getY(i); swap ? u.setXY(i, b * sv, a * su) : u.setXY(i, a * su, b * sv); } }
function boxUV(g, w, h, d) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); let a, b; if (ax > 0.5) { a = p.getZ(i); b = p.getY(i); if (h > d) [a, b] = [b, a]; } else if (ay > 0.5) { a = p.getZ(i); b = p.getX(i); if (w > d) [a, b] = [b, a]; } else { a = p.getX(i); b = p.getY(i); if (h > w) [a, b] = [b, a]; } u.setXY(i, a / 5 + 0.37, b / 1.76 + 0.21); } }
// parametric sheet; f(i,j) -> [Vector3, u, v, color?]
export function sheet(nu, nv, f, { flip = false, smooth = true } = {}) {
  const pos = [], uv = [], col = [], idx = [], c = new THREE.Color(); let hasC = false;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, u, v, k] = f(i / nu, j / nv, i, j); pos.push(p.x, p.y, p.z); uv.push(u, v); if (k !== undefined) { hasC = true; c.set(k); } col.push(c.r, c.g, c.b); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; flip ? idx.push(a, b, e, a, e, d) : idx.push(a, e, b, a, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (hasC) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return smooth ? g : g.toNonIndexed();
}
