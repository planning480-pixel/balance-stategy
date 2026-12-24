// Procedural sailing ships: lofted plank hull, decks, guns, rigging, wind-filled sails.
// Local axes: +z bow, +y up, y = 0 waterline, +x port side.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { pow } from './tslx.js';
import { Kit, sheet, mat } from './geo.js';
import { beamAt } from './ocean.js';
import { lerp, smooth, clamp, TAU, rng } from './util.js';
const { clamp: tclamp, Fn, float, vec2, vec3, vec4, uniform, texture, attribute, uv, positionLocal, positionWorld, normalLocal, normalWorld, cameraPosition, mix, max, sin, cos, dot, normalize, saturate, smoothstep, transformNormalToView, userData, vertexColor, normalMap, faceDirection, varying, length, abs, floor, select } = THREE.TSL;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const TEAK = 0xb07a45, DARK = 0x5a3b22, NAVY = 0x16407f, WHITE = 0xf1ece0, GOLD = 0xe0b04a, KEEL = 0x5d2a20, ROPE = 0x7d6a4c;

export const SHIPS = {
  sampan: { id: 'sampan', name: 'สำเภาผาสุก', tag: 'สมดุลทุกด้าน', L: 13.5, B: 3.7, draft: 1.9, deck: 1.75, bul: 0.95, stern: 0.24, sheerB: 1.5, sheerS: 1.7, rake: 2.3, qT: 0.46, qH: 1.75, rig: 'junk', guns: 4, masts: [{ z: 1.2, h: 17.5, r: 0.27 }, { z: 7.9, h: 12.5, r: 0.2 }, { z: -11.0, h: 10.5, r: 0.17 }],
    stat: { speed: 13.2, turn: 0.40, hull: 100, guns: 4, stab: 1.0, crew: 12 }, pal: { hull: 0xb57c46, band: NAVY, trim: GOLD, stripe: WHITE, sail: 0xf2e8d2, accent: 0x1e5ac6 } },
  clipper: { id: 'clipper', name: 'เรือใบแม่นยำ', tag: 'เร็ว เลี้ยวไว บรรจุกระสุนเร็ว', L: 14.5, B: 3.05, draft: 1.8, deck: 1.5, bul: 0.8, stern: 0.32, sheerB: 1.25, sheerS: 0.7, rake: 3.2, qT: 0.6, qH: 0.95, rig: 'gaff', guns: 3, masts: [{ z: 4.4, h: 18.5, r: 0.23 }, { z: -3.4, h: 20, r: 0.25 }],
    stat: { speed: 15.6, turn: 0.50, hull: 78, guns: 3, stab: 0.8, crew: 9 }, pal: { hull: 0xf3efe4, band: 0xf3efe4, trim: 0x1e5ac6, stripe: NAVY, sail: 0xf8f4ea, accent: 0x3db1f1 } },
  galleon: { id: 'galleon', name: 'กำปั่นเป็นธรรม', tag: 'ลำใหญ่ ทนคลื่น ปืนมาก', L: 17, B: 4.7, draft: 2.4, deck: 2.3, bul: 1.05, stern: 0.16, sheerB: 1.7, sheerS: 1.9, rake: 2.6, qT: 0.42, qH: 2.2, fc: 0.62, rig: 'square', guns: 6, masts: [{ z: 8.2, h: 20, r: 0.3 }, { z: -0.6, h: 24, r: 0.36 }, { z: -12.9, h: 16.5, r: 0.24 }],
    stat: { speed: 11.8, turn: 0.31, hull: 138, guns: 6, stab: 1.35, crew: 15 }, pal: { hull: 0x9a6236, band: 0x16407f, trim: GOLD, stripe: 0xe9e2cf, sail: 0xefe6d2, accent: 0x123069 } },
  smuggler: { id: 'smuggler', name: 'เรือลักลอบ', L: 12, B: 3.1, draft: 1.8, deck: 1.6, bul: 0.85, stern: 0.25, sheerB: 1.3, sheerS: 1.3, rake: 2.4, qT: 0.5, qH: 1.3, rig: 'gaff', guns: 3, masts: [{ z: 3.4, h: 14.5, r: 0.22 }, { z: -3.4, h: 15.5, r: 0.22 }], pal: { hull: 0x3c2d24, band: 0x231c1a, trim: 0x7a2a1e, stripe: 0x5a1f18, sail: 0x6d5a4c, accent: 0x7d1d16, dark: 1 } },
  flagship: { id: 'flagship', name: 'เรือธงเครือข่ายเถื่อน', L: 18, B: 5, draft: 2.5, deck: 2.5, bul: 1.05, stern: 0.16, sheerB: 1.7, sheerS: 2.3, rake: 2.4, qT: 0.42, qH: 2.4, fc: 0.62, rig: 'square', guns: 6, masts: [{ z: 8.6, h: 21, r: 0.3 }, { z: -0.6, h: 25, r: 0.36 }, { z: -13.6, h: 17.5, r: 0.25 }], pal: { hull: 0x2b211d, band: 0x191416, trim: 0xa8752c, stripe: 0x641a14, sail: 0x3d3336, accent: 0x9c1f18, dark: 1 } },
};

// ---- hull shape ------------------------------------------------------------------------------------------------
function shape(c) {
  const { L, B, draft, deck, bul, stern, sheerB, sheerS, rake, qT, qH } = c;
  const deckY = (t) => deck + (t > 0 ? sheerB * Math.pow(t, 2.3) : sheerS * Math.pow(-t, 2.4) * 0.55);
  const raise = (t) => qH * smooth(-qT + 0.012, -qT - 0.012, t) + (c.fc ? 1.15 * smooth(c.fc - 0.012, c.fc + 0.012, t) : 0);
  const topY = (t) => deckY(t) + bul + raise(t) + (t < -0.9 ? 0.25 * smooth(-0.9, -1, t) : 0);
  const keelY = (t) => t > 0.55 ? lerp(-draft, -draft * 0.05, Math.pow((t - 0.55) / 0.45, 2.2)) : t < -0.5 ? lerp(-draft, 0.35, Math.pow((-t - 0.5) / 0.5, 1.7)) : -draft;
  const w = (t) => B * beamAt(t, stern);
  const pt = (side, t, y) => { // point on the shell at station t and height y
    const k = keelY(t), d = deckY(t), h = clamp((y - k) / (d - k), 0, 1.4), e = lerp(0.30, 0.78, Math.pow(Math.abs(t), 2.2)), f = Math.pow(Math.min(h, 1), e), over = Math.max(0, h - 1), tum = 1 - 0.05 * smooth(0.62, 1, h) * (1 - Math.abs(t)) - over * 0.10 * (1 - Math.abs(t));
    const flare = 1 + 0.16 * smooth(0.35, 1, t) * smooth(0.6, 1.25, h);
    const z = t * L + rake * Math.pow(Math.max(t, 0), 5) * (h - 1) - (t < 0 ? 0.9 * Math.pow(-t, 7) * (h - 0.6) : 0);
    return V(side * Math.max(w(t) * f * tum * flare, 0.035), y, z);
  };
  return { deckY, raise, topY, keelY, w, pt };
}

export function buildShip(c, mats) {
  const K = new Kit(), S = shape(c), P = c.pal, R = rng(c.L * 100), { L, B } = c, { deckY, raise, topY, keelY, pt, w } = S;
  const wood = (hex, d = 1) => new THREE.Color(hex).multiplyScalar(d);
  const st = []; for (let i = 0; i <= 56; i++) st.push(-1 + 2 * i / 56); for (const q of [-c.qT - 0.013, -c.qT + 0.013, ...(c.fc ? [c.fc - 0.013, c.fc + 0.013] : [])]) st.push(q); st.sort((a, b) => a - b);
  // --- shell planking, coloured in strakes
  const bandTop = 0.12, bandLow = -0.95;
  for (const side of [1, -1]) {
    // one patch per paint band so the colour breaks stay crisp
    const bands = [[(t) => keelY(t), (t) => Math.max(keelY(t), 0.34), KEEL, 8], [(t) => Math.max(keelY(t), 0.34), (t) => deckY(t) + bandLow, P.hull, 5], [(t) => deckY(t) + bandLow, (t) => deckY(t) + bandTop, P.stripe, 4], [(t) => deckY(t) + bandTop, (t) => topY(t), P.band, 6]];
    for (const [lo, hi, col, rows] of bands) K.add('hull', sheet(st.length - 1, rows, (u, v, i) => { const t = st[i], y = lerp(lo(t), hi(t), v), p = pt(side, t, y), cc = new THREE.Color(col).multiplyScalar(0.95 + 0.10 * R()); if (y < 1.0) cc.multiplyScalar(lerp(0.5, 1, smooth(0.1, 1.0, y))); return [p, p.z / 6, y / 1.76, cc]; }, { flip: side < 0 }));
    const gi = sheet(st.length - 1, 3, (u, v, i) => { const t = st[i], y = lerp(deckY(t) + raise(t) - 0.05, topY(t), v), p = pt(side, t, y); p.x -= side * Math.min(0.13, Math.abs(p.x) * 0.8); return [p, p.z / 6, y / 1.76, wood(P.dark ? 0x3a2b22 : 0xc79a66, 0.9)]; }, { flip: side > 0 }); K.add('hull', gi);
    // cap rail, wales and gilded mouldings
    const line = (fy, off, a = -1, b = 0.995, n = 60) => { const pts = []; for (let i = 0; i <= n; i++) { const t = lerp(a, b, i / n), y = fy(t), p = pt(side, t, y); p.x += side * off; pts.push(p); } return pts; };
    const rail = (a, b) => { const pts = []; for (let i = 0; i <= 40; i++) { const t = lerp(a, b, i / 40), p = pt(side, t, topY(t)); p.x -= side * Math.min(0.06, Math.abs(p.x)); p.y += 0.03; pts.push(p); } K.sweep('wood', pts, 0.30, 0.10, P.dark ? 0x4a3527 : 0x8a5a30); };
    if (c.fc) { rail(-1, -c.qT - 0.02); rail(-c.qT + 0.02, c.fc - 0.02); rail(c.fc + 0.02, 0.995); } else { rail(-1, -c.qT - 0.02); rail(-c.qT + 0.02, 0.995); }
    K.sweep('trim', line((t) => deckY(t) + bandTop, 0.03), 0.09, 0.11, P.trim); K.sweep('trim', line((t) => deckY(t) + bandLow, 0.03), 0.10, 0.12, P.trim);
    K.sweep('wood', line((t) => Math.max(deckY(t) - 1.45, 0.45 + 0.3 * t * t), 0.04, -0.98, 0.97), 0.13, 0.20, P.dark ? 0x2a1d17 : DARK); K.sweep('trim', line((t) => topY(t) - 0.16, 0.025, -1, -c.qT - 0.02, 24), 0.06, 0.07, P.trim);
  }
  // stem post + keel
  { const pts = []; for (let i = 0; i <= 20; i++) { const y = lerp(keelY(1) - 0.2, topY(1) + 0.5, i / 20), p = pt(1, 1, y); pts.push(V(0, y, p.z + 0.08)); } K.sweep('wood', pts, 0.24, 0.36, DARK); }
  // --- transom with stern windows
  {
    const t = -1, k = keelY(t), top = topY(t), n = 14; K.add('hull', sheet(12, n, (u, v) => { const y = lerp(k, top, v), a = pt(1, t, y), x = lerp(a.x, -a.x, u); return [V(x, y, a.z - 0.10 * (1 - (2 * u - 1) ** 2)), x / 6, y / 1.76, y < deckY(t) - 0.2 ? wood(P.hull, 0.8) : new THREE.Color(P.band)]; }, { flip: true }));
    K.add('hull', sheet(8, 3, (u, v) => { const y = lerp(deckY(t) + raise(t) - 0.05, top, v), a = pt(1, t, y), x = lerp(a.x - 0.13, 0.13 - a.x, u); return [V(x, y, a.z + 0.13), x / 6, y / 1.76, wood(P.dark ? 0x3a2b22 : 0xc79a66, 0.9)]; }));
    const wy = deckY(t) + raise(t) * 0.46, zz = pt(1, t, wy).z, half = pt(1, t, wy).x, nW = Math.max(3, Math.round(half * 1.6)); for (let i = 0; i < nW; i++) { const x = lerp(-half * 0.74, half * 0.74, nW > 1 ? i / (nW - 1) : 0.5); K.box('trim', 0.62, 0.86, 0.1, x, wy, zz - 0.13, P.trim); K.box('glass', 0.48, 0.70, 0.06, x, wy, zz - 0.18, P.dark ? 0x7a2a12 : 0xffc36a); K.box('trim', 0.04, 0.70, 0.05, x, wy, zz - 0.22, P.trim); K.box('trim', 0.48, 0.04, 0.05, x, wy, zz - 0.22, P.trim); }
    for (const yy of [deckY(t) + 0.08, deckY(t) + raise(t) * 0.9, top]) { const p = pt(1, t, yy); K.box('trim', p.x * 2 + 0.16, 0.11, 0.16, 0, yy, p.z - 0.12, P.trim); }
    // rudder
    K.box('wood', 0.16, 3.0, 1.0, 0, 0.0, -L - 0.25, DARK, 0.12); for (const y of [-0.8, 0.2, 1.0]) K.box('metal', 0.22, 0.12, 0.9, 0, y, -L - 0.1, 0x4a4640);
    // stern lanterns
    for (const x of (B > 4 ? [-1.7, 0, 1.7] : [0])) { const y = top + 0.75, z = pt(1, t, top).z - 0.25; K.cyl('metal', 0.03, 0.03, 0.7, x, top + 0.3, z, 0x2f2a25, 6); K.cyl('glass', 0.15, 0.21, 0.42, x, y, z, 0xffb04a, 8); K.lathe('trim', [[0.02, 0.24], [0.1, 0.15], [0.26, 0.02], [0.24, 0]], x, y + 0.2, z, P.trim, 8); K.cyl('trim', 0.18, 0.16, 0.06, x, y - 0.22, z, P.trim, 8); }
  }
  // --- decks
  const deckSheet = (a, b, extra, col) => K.add('deck', sheet(14, 20, (u, v) => { const t = lerp(a, b, v), y = deckY(t) + extra, p = pt(1, t, y), x = lerp(-1, 1, u) * Math.max(p.x - 0.1, 0.01); return [V(x, y + 0.05 * (1 - (2 * u - 1) ** 2), p.z), p.z / 6, x / 1.6, col]; }, { flip: false }));
  const dk = P.dark ? 0x6a5442 : 0xd8b487; deckSheet(-c.qT, c.fc ?? 0.985, 0, dk); deckSheet(-0.995, -c.qT, c.qH, dk); if (c.fc) deckSheet(c.fc, 0.985, 1.15, dk);
  // bulkheads with doors and windows
  const bulk = (t, h, dir) => { const y0 = deckY(t), p0 = pt(1, t, y0 + h * 0.5), hw = p0.x - 0.08; K.add('hull', sheet(8, 4, (u, v) => [V(lerp(-hw, hw, u), y0 + h * v, p0.z), lerp(-hw, hw, u) / 6, (y0 + h * v) / 1.76, wood(P.dark ? 0x4a382c : 0xb9824c)], { flip: dir > 0 })); K.box('trim', hw * 2, 0.1, 0.12, 0, y0 + h, p0.z + dir * 0.05, P.trim);
    if (h > 1.4) { K.box('wood', 0.95, h * 0.84, 0.08, 0, y0 + h * 0.42, p0.z + dir * 0.05, DARK); K.sph('trim', 0.05, 0.3, y0 + h * 0.42, p0.z + dir * 0.12, P.trim); for (const x of [-1, 1]) { K.box('trim', 0.7, 0.62, 0.06, x * hw * 0.56, y0 + h * 0.58, p0.z + dir * 0.05, P.trim); K.box('glass', 0.56, 0.48, 0.05, x * hw * 0.56, y0 + h * 0.58, p0.z + dir * 0.08, P.dark ? 0x7a2a12 : 0xffc36a); } } };
  bulk(-c.qT, c.qH, 1); if (c.fc) bulk(c.fc, 1.15, -1);
  const zq = -c.qT * L, yq = deckY(-c.qT);
  for (const s of [1, -1]) { const n = Math.ceil(c.qH / 0.26), x = s * (w(-c.qT) - 0.95); for (let i = 0; i < n; i++) K.box('wood', 0.86, 0.07, 0.34, x, yq + (i + 1) * c.qH / n, zq + (n - i) * 0.24 - 0.1, 0xc09060); for (const q of [-0.46, 0.46]) K.bar('wood', V(x + q, yq + c.qH + 0.85, zq), V(x + q, yq + 0.9, zq + n * 0.24), 0.04, 0.04, P.trim, 6); }
  // rail with turned balusters across the quarterdeck edge
  { const hw = w(-c.qT) - 1.5, y = yq + c.qH; K.box('wood', hw * 2, 0.08, 0.14, 0, y + 0.86, zq - 0.05, 0x8a5a30); for (let i = 0; i <= 12; i++) K.lathe('trim', [[0.05, 0], [0.05, 0.1], [0.03, 0.2], [0.055, 0.45], [0.03, 0.65], [0.05, 0.82]], lerp(-hw, hw, i / 12), y, zq - 0.05, P.dark ? 0x5a4130 : WHITE, 6); }
  // --- helm
  const helmZ = zq - (c.qT < 0.5 ? 2.1 : 1.6), yh = deckY(helmZ / L) + c.qH;
  K.box('wood', 0.5, 0.8, 0.36, 0, yh + 0.4, helmZ, DARK); K.add('trim', new THREE.TorusGeometry(0.56, 0.045, 8, 28), P.trim, mat(0, yh + 1.12, helmZ - 0.26)); K.add('wood', new THREE.TorusGeometry(0.40, 0.03, 6, 24), 0x7a4a24, mat(0, yh + 1.12, helmZ - 0.26)); K.cyl('trim', 0.09, 0.09, 0.16, 0, yh + 1.12, helmZ - 0.22, P.trim, 10, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; K.bar('wood', V(Math.cos(a) * 0.06, yh + 1.12 + Math.sin(a) * 0.06, helmZ - 0.26), V(Math.cos(a) * 0.74, yh + 1.12 + Math.sin(a) * 0.74, helmZ - 0.26), 0.028, 0.024, 0x7a4a24, 6); }
  // --- guns
  const guns = []; const gz0 = (c.fc ? c.fc : 0.6) * L - 2, gz1 = zq + 2.6;
  for (const s of [1, -1]) for (let i = 0; i < c.guns; i++) {
    const z = lerp(gz0, gz1, c.guns > 1 ? i / (c.guns - 1) : 0.5), t = z / L, y = deckY(t) + 0.52, x = pt(1, t, y).x;
    K.box('metal', 0.05, 0.66, 0.74, s * (x + 0.02), y, z, 0x14110f); for (const q of [-1, 1]) K.box('trim', 0.09, 0.08, 0.86, s * (x + 0.05), y + q * 0.37, z, P.trim), K.box('trim', 0.09, 0.76, 0.07, s * (x + 0.05), y, z + q * 0.40, P.trim);
    K.box('hull', 0.07, 0.72, 0.80, s * (x + 0.36), y + 0.66, z, P.band, 0, 0, s * 1.05);
    K.lathe('metal', [[0, -0.12], [0.07, -0.1], [0.06, -0.02], [0.2, 0.02], [0.205, 0.3], [0.17, 0.36], [0.155, 1.0], [0.13, 1.7], [0.165, 1.78], [0.165, 1.86], [0.085, 1.86], [0.08, 1.4]], s * (x - 0.95), y, z, 0x34322f, 14, 0, 0, -s * Math.PI / 2);
    K.box('wood', 1.1, 0.26, 0.5, s * (x - 0.75), y - 0.24, z, 0x6e3f22); K.box('wood', 0.5, 0.2, 0.46, s * (x - 1.0), y - 0.06, z, 0x6e3f22); for (const a of [-0.3, -1.12]) for (const q of [-0.3, 0.3]) K.cyl('wood', 0.15, 0.15, 0.09, s * (x + a), y - 0.38, z + q, DARK, 10, 0, 0, Math.PI / 2);
    guns.push({ side: s, p: V(s * (x + 1.05), y, z) });
  }
  // --- deck furniture
  const dY = (z) => deckY(z / L), hz = (c.masts[0].z + c.masts[1].z) / 2;
  { const z = c.rig === 'gaff' ? 0.5 : c.masts.length > 2 ? lerp(c.masts[0].z, c.masts[1].z, 0.5) : hz, y = dY(z); K.box('wood', 2.0, 0.34, 2.3, 0, y + 0.17, z, 0x8a5a30); for (let i = 0; i < 6; i++) K.box('wood', 1.7, 0.07, 0.11, 0, y + 0.38, z - 0.85 + i * 0.34, 0x5a3b22); for (let i = 0; i < 6; i++) K.box('wood', 0.11, 0.07, 1.95, -0.75 + i * 0.3, y + 0.40, z, 0x6a4628); }
  const barrel = (x, z, y = dY(z), lay = 0, col = 0x9a6535) => { const m = mat(x, y + (lay ? 0.36 : 0), z, 0, R() * 3, lay ? Math.PI / 2 : 0), pr = [[0, 0], [0.27, 0], [0.33, 0.22], [0.355, 0.45], [0.33, 0.68], [0.27, 0.9], [0, 0.9]]; K.add('wood', new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(...p)), 14), col, m); for (const q of [0.14, 0.33, 0.57, 0.76]) K.add('metal', new THREE.CylinderGeometry(0.345 - Math.abs(q - 0.45) * 0.13, 0.345 - Math.abs(q - 0.45) * 0.13, 0.055, 14, 1, true), 0x4d4840, m.clone().multiply(mat(0, q, 0))); };
  const crate = (x, z, s, y = dY(z), ry = R() * 0.6) => { const m = (a, b, d, X, Y, Z, col) => K.add('wood', bx(a, b, d), col, mat(x, y + s / 2, z, 0, ry).multiply(mat(X, Y, Z))); m(s, s, s, 0, 0, 0, 0xc79a62); for (const u of [-1, 1]) for (const v of [-1, 1]) { m(s * 1.05, s * 0.1, s * 0.1, 0, u * s * 0.48, v * s * 0.48, 0x8a5f33); m(s * 0.1, s * 1.05, s * 0.1, u * s * 0.48, 0, v * s * 0.48, 0x8a5f33); m(s * 0.1, s * 0.1, s * 1.05, u * s * 0.48, v * s * 0.48, 0, 0x8a5f33); } };
  const bx = (a, b, d) => new THREE.BoxGeometry(a, b, d), sx = w(0) - 1.0;
  { const z = zq + 1.2; barrel(sx - 0.1, z); barrel(sx - 0.75, z - 0.25); barrel(-sx + 0.1, z + 0.1); crate(-sx + 0.95, z, 0.75); crate(-sx + 0.9, z, 0.5, dY(z) + 0.75); }
  if (c.fc) { barrel(1.6, c.fc * L - 0.8); barrel(2.2, c.fc * L - 1.1, undefined, 1); crate(-1.9, c.fc * L - 0.9, 0.8); } else crate(0.7, L * 0.62, 0.62);
  { const z = L * 0.72, y = dY(z) + (c.fc ? 1.15 : 0); K.lathe('wood', [[0.32, 0], [0.32, 0.1], [0.17, 0.2], [0.15, 0.65], [0.3, 0.75], [0.3, 0.95], [0, 0.98]], 0, y, z, 0x7a4a24, 10); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; K.bar('wood', V(0, y + 0.84, z), V(Math.cos(a) * 1.0, y + 0.84, z + Math.sin(a) * 1.0), 0.035, 0.03, 0x9a6535, 6); } } // capstan
  for (const s of [1, -1]) { const t = 0.86, y = topY(t) - 0.5, p = pt(s, t, y); p.x += s * 0.22; K.bar('metal', p.clone().add(V(0, 0.5, 0)), p.clone().add(V(0, -1.35, -0.1)), 0.07, 0.07, 0x3a3733, 8); K.bar('metal', p.clone().add(V(0, 0.32, -0.55)), p.clone().add(V(0, 0.32, 0.55)), 0.06, 0.06, 0x3a3733, 6); for (const q of [-1, 1]) K.bar('metal', p.clone().add(V(0, -1.35, -0.1)), p.clone().add(V(0, -0.75, -0.1 + q * 0.72)), 0.085, 0.03, 0x3a3733, 6); K.rope(p.clone().add(V(0, 0.55, 0)), V(p.x - s * 0.5, topY(t) + 0.1, p.z - 0.4), 0.05, 0x3a3733); }
  for (const [x, z] of [[sx - 0.2, 1], [-sx + 0.2, -0.5]]) for (let i = 0; i < 4; i++) K.add('rope', new THREE.TorusGeometry(0.34 - i * 0.035, 0.045, 5, 16), ROPE, mat(x, dY(z) + 0.05 + i * 0.075, z, Math.PI / 2));

  // --- masts, spars, rigging ------------------------------------------------------------------------------------
  const rigs = [], spar = P.dark ? 0x4a382c : 0xb98a55, bow = V(0, topY(0.99) + 0.1, pt(1, 0.99, topY(0.99)).z), sprit = bow.clone().add(V(0, 1.7, c.rig === 'junk' ? 1.6 : 5.2));
  K.bar('wood', bow.clone().add(V(0, -0.5, -2.4)), sprit, 0.2, 0.09, spar, 10);
  const top = {};
  c.masts.forEach((m, i) => {
    const t = m.z / L, y0 = deckY(t) + raise(t) - 0.3, h = m.h, a = V(0, y0, m.z), b = V(0, y0 + h, m.z - h * (i === c.masts.length - 1 && c.rig !== 'gaff' ? 0.045 : 0.02)); m.top = b; m.y0 = y0;
    K.bar('wood', a, b, m.r, m.r * 0.42, spar, 12); for (const q of [0.10, 0.2, 0.3, 0.42]) K.cyl('metal', m.r * (1 - q * 0.5) + 0.02, m.r * (1 - q * 0.5) + 0.02, 0.09, 0, y0 + h * q, lerp(a.z, b.z, q), 0x4d4840, 12); K.sph('trim', m.r * 0.62, b.x, b.y + 0.05, b.z, P.trim);
    // shrouds with ratlines
    const hw = pt(1, t, topY(t)).x + 0.12, up = c.rig === 'square' ? 0.62 : 0.80, n = c.rig === 'junk' ? 3 : 5, head = V(0, y0 + h * up, lerp(a.z, b.z, up));
    for (const s of [1, -1]) { const ft = []; for (let k = 0; k < n; k++) { const z = m.z - 0.2 - k * 0.62, tt = clamp(z / L, -0.98, 0.95), f = pt(s, tt, topY(tt)); f.x += s * 0.1; ft.push(f); K.rope(f, head, 0.026, 0x4a3b2a); K.sph('wood', 0.075, f.x, f.y + 0.12, f.z, 0x2e2219, 1, 1, 0.6, 6, 5); } if (n > 3) for (let r = 1; r < 22; r++) { const q = r / 24; K.rope(ft[0].clone().lerp(head, q), ft[n - 1].clone().lerp(head, q), 0.014, 0x5b4a35); } }
    // tops
    if (c.rig === 'square' && i < 2) { const y = y0 + h * 0.60; K.cyl('wood', 0.75, 0.98, 0.16, 0, y, lerp(a.z, b.z, 0.6), spar, 14); for (let k = 0; k < 10; k++) { const q = k / 10 * TAU; K.cyl('wood', 0.025, 0.025, 0.7, Math.cos(q) * 0.92, y + 0.4, lerp(a.z, b.z, 0.6) + Math.sin(q) * 0.92, spar, 5); } K.add('wood', new THREE.TorusGeometry(0.93, 0.04, 6, 20), P.trim, mat(0, y + 0.76, lerp(a.z, b.z, 0.6), Math.PI / 2)); }
    top[i] = b;
  });
  // fore-and-aft stays
  const M = c.masts, yT = (m, q) => V(0, m.y0 + m.h * q, lerp(m.z, m.top.z, q)); K.rope(yT(M[0], 0.97), sprit, 0.028, 0x4a3b2a); if (c.rig !== 'junk') { K.rope(yT(M[0], 0.72), bow.clone().lerp(sprit, 0.45), 0.028, 0x4a3b2a); K.rope(sprit, V(0, 0.8, L - c.rake * 0.55), 0.03, 0x3a3733); }
  for (let i = 0; i + 1 < M.length; i++) { K.rope(yT(M[i], 0.95), yT(M[i + 1], 0.93), 0.024, 0x4a3b2a, 0.25); K.rope(yT(M[i], 0.62), yT(M[i + 1], 0.60), 0.022, 0x4a3b2a, 0.25); }
  for (const s of [1, -1]) { const tt = -0.97; K.rope(yT(M[M.length - 1], 0.97), pt(s, tt, topY(tt)), 0.024, 0x4a3b2a); }

  // --- sails: each mast gets a swinging group (yards + cloth)
  const sailKit = () => { const k = new Kit(); k.keep = ['aS', 'aD', 'aU', 'aV']; return k; };
  const cloth = (kit, nu, nv, f, dir, belly, baseY, tint) => { const kd = tint.kind ?? 0, ac = new THREE.Color(P.accent); // f(u,v) -> Vector3
    const ps = [], aS = [], aD = [], aU = [], aV = [], uvs = [], col = [], idx = [], cc = new THREE.Color(), e = 0.02;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), du = f(u + e, v).sub(f(u - e, v)).multiplyScalar(0.5 / e), dv = f(u, v + e).sub(f(u, v - e)).multiplyScalar(0.5 / e); ps.push(p.x, p.y, p.z); aS.push(u, v, belly, baseY); aD.push(dir.x, dir.y, dir.z, ac.r); aU.push(du.x, du.y, du.z, ac.g); aV.push(dv.x, dv.y, dv.z, ac.b); uvs.push(u * 0.98 + kd * 10 + 0.01, v); cc.set(tint(u, v)); col.push(cc.r, cc.g, cc.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
    const g = new THREE.BufferGeometry(), A = (n, d, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s)); A('position', ps, 3); A('uv', uvs, 2); A('color', col, 3); A('aS', aS, 4); A('aD', aD, 4); A('aU', aU, 4); A('aV', aV, 4); g.setIndex(idx); g.computeVertexNormals(); kit.add('sail', g);
  };
  const plain = new THREE.Color(P.sail), acc = new THREE.Color(P.accent), tintS = (kind) => { const f = () => { const cc = plain.clone(); if (P.dark) cc.multiplyScalar(0.75 + 0.5 * R()); return cc; }; f.kind = { low: 1, stripe: 2 }[kind] ?? 0; return f; };
  const group = (m, i, fill) => { const K2 = sailKit(), sp = new Kit(); fill(K2, sp); rigs.push({ i, z: m.z, y: m.y0, geo: K2.build().sail, spar: sp.build(), fore: c.rig === 'square' }); };
  if (c.rig === 'junk') M.forEach((m, i) => group(m, i, (k, sp) => {
    const y0 = 2.0, H = m.h * 0.80, bl = [6.4, 4.7, 3.7][i], fw = [1.5, 1.1, 0.9][i], nb = [7, 6, 5][i];
    const f = (u, v) => { const luff = V(0.14, y0 + H * 0.82 * v, fw * (1 - v * 0.45)), leechL = bl * (1 - 0.42 * v * v) + Math.sin(v * Math.PI) * bl * 0.14, leech = V(0.14, y0 + 0.1 + H * Math.pow(v, 0.94) * 1.02 + v * 0.2, -leechL); return luff.lerp(leech, u); };
    cloth(k, 18, nb * 4, f, V(1, 0, 0), 0.55 + bl * 0.10, y0, tintS('low'));
    for (let b = 0; b <= nb; b++) cloth(k, 18, 1, (u, v) => { const q = b / nb + (v - 0.5) * 0.011 * (b % nb === 0 ? 1.5 : 1); return f(u, clamp(q, 0, 1)).add(V(0.035, (v - 0.5) * (b % nb === 0 ? 0.17 : 0.085), 0)); }, V(1, 0, 0), (0.55 + bl * 0.10), y0, () => new THREE.Color(spar).multiplyScalar(0.75));
    sp.bar('wood', V(0.14, y0 - 0.06, fw + 0.2), V(0.14, y0 + 0.02, -bl - 0.25), 0.10, 0.075, spar);
  }));
  if (c.rig === 'gaff') M.forEach((m, i) => group(m, i, (k, sp) => {
    const last = i === M.length - 1, y0 = 1.9, H = m.h * 0.60, bl = last ? 8.2 : 6.6, gl = last ? 5.2 : 4.2;
    const f = (u, v) => { const l = V(0, y0 + H * v, -0.22), e = V(0, y0 + 0.35 + (H + gl * 0.72 - 0.35) * v, -lerp(bl, gl, v) - Math.sin(v * Math.PI) * 0.25); return l.lerp(e, u); };
    cloth(k, 14, 16, f, V(1, 0, 0), 1.05, y0, tintS('stripe')); sp.bar('wood', V(0, y0 - 0.08, 0), V(0, y0 + 0.28, -bl - 0.4), 0.11, 0.08, spar); 
    cloth(k, 1, 18, (u, v) => { const p = f(v, 1); return p.add(V(0, 0.07 + (u - 0.5) * 0.17, 0)); }, V(1, 0, 0), 0.0, y0, () => new THREE.Color(spar)); 
    cloth(k, 8, 10, (u, v) => { const a = V(0, y0 + H + 0.35 + (m.h - y0 - H - 1.3) * v, -0.2), b = f(1, 1).add(V(0, 0.2, 0)), tp = V(0, m.h - 1.0, -0.2); const low = f(u, 1).add(V(0, 0.22, 0)); return low.lerp(tp, v); }, V(1, 0, 0), 0.4, y0, tintS('x'));
  }));
  if (c.rig === 'square') M.forEach((m, i) => group(m, i, (k, sp) => {
    if (i === M.length - 1) { const y0 = 2.3, H = m.h * 0.52, bl = 6.2, gl = 4.0, f = (u, v) => V(0, y0 + H * v, -0.25).lerp(V(0, y0 + 0.4 + (H + gl * 0.66) * v, -lerp(bl, gl, v)), u); cloth(k, 12, 14, f, V(1, 0, 0), 0.9, y0, tintS('stripe')); sp.bar('wood', V(0, y0 - 0.08, 0), V(0, y0 + 0.3, -bl - 0.3), 0.11, 0.08, spar); return; }
    const tiers = [[0.18, 0.555, 6.0, 5.2], [0.60, 0.80, 4.9, 3.8], [0.825, 0.945, 3.5, 2.7]], s = m.h / 24;
    tiers.forEach(([a, b, wl, wh], q) => { const yb = m.h * a, yt = m.h * b, f = (u, v) => V(lerp(-1, 1, u) * lerp(wl, wh, v) * s, lerp(yb + Math.sin(u * Math.PI) * 0.5 * s, yt - 0.12, v), 0.42 + 0.0 * v); cloth(k, 16, 12, f, V(0, 0, 1), [2.0, 1.45, 0.9][q] * s, yt - 0.1, q === 0 ? tintS('stripe') : tintS('x')); const yw = (wh + 0.5) * s; sp.bar('wood', V(0, yt, 0.35), V(yw, yt, 0.35), 0.13 * s, 0.06, spar); sp.bar('wood', V(0, yt, 0.35), V(-yw, yt, 0.35), 0.13 * s, 0.06, spar); });
  }));
  // headsails
  if (c.rig !== 'junk') { const K2 = sailKit(), heads = c.rig === 'gaff' ? [[0.93, 1, 0.16], [0.66, 0.5, 0.12]] : [[0.90, 1, 0.13], [0.60, 0.48, 0.10]]; for (const [q, e, lo] of heads) { const A = yT(M[0], q), T = bow.clone().lerp(sprit, e).add(V(0, 0.2, 0)), C = V(0, T.y + 1.3, M[0].z + 0.9), a = T.clone().lerp(A, lo * 0.4), b = T.clone().lerp(A, 0.96); cloth(K2, 10, 14, (u, v) => { const l = a.clone().lerp(b, v), r = C.clone().lerp(b, v); return l.lerp(r, u); }, V(1, 0, 0), 0.75, a.y, tintS('x')); } rigs.push({ i: -1, z: 0, y: 0, geo: K2.build().sail, spar: {}, fixed: true }); }

  // --- painted name on both bows, following the planking (as on the boat in the slide)
  const label = (side, t0, t1, y0, y1) => sheet(20, 4, (u, v) => { const t = side > 0 ? lerp(t1, t0, u) : lerp(t0, t1, u), y = lerp(y0, y1, v) + deckY(t) - deckY((t0 + t1) / 2), p = pt(side, t, y); p.x += side * 0.05; return [p, u, v]; }, { flip: true });
  const labels = P.dark ? null : { a: [label(1, 0.38, 0.80, deckY(0.6) - 0.86, deckY(0.6) + 0.03), label(-1, 0.38, 0.80, deckY(0.6) - 0.86, deckY(0.6) + 0.03)], b: [label(1, -0.62, 0.20, deckY(-0.2) - 0.80, deckY(-0.2) - 0.02), label(-1, -0.62, 0.20, deckY(-0.2) - 0.80, deckY(-0.2) - 0.02)] };
  // anything that needs to know where things are
  const spots = { helm: V(0, yh, helmZ - 0.75), guns, bow: V(0, 0.4, L * 0.96), stern: V(0, 0.5, -L), lamp: V(0, topY(-1) + 0.75, -L - 0.3), mastTop: top[c.rig === 'square' ? 1 : c.rig === 'gaff' ? 1 : 0], ensign: V(0, topY(-1) + 0.4, pt(1, -1, topY(-1)).z - 0.05), deckY: (z) => deckY(clamp(z / L, -1, 1)) + (z < zq ? c.qH : 0) + (c.fc && z > c.fc * L ? 1.15 : 0), half: (z) => w(clamp(z / L, -1, 1)), zq, crowd: [] };
  return { c, S, geo: K.build(), rigs, labels, spots };
}

// ---- materials -----------------------------------------------------------------------------------------------------
export function shipMaterials(tex, sea) {
  const { wood, canvas, sun } = tex, wet = sea.uWet, time = sea.uTime;
  const std = (o) => { const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, ...o }); return m; };
  const T = (t, k = 1) => texture(t, uv().mul(k));
  // rain and spray darken and gloss everything that faces the sky
  const up = saturate(normalWorld.y.mul(0.6).add(0.45)), wetK = wet.mul(up);
  const woody = (r, bump, kC = 1) => { const m = std({}); const s = T(wood.map); m.colorNode = s.rgb.mul(kC).mul(mix(1, 0.62, wetK)); m.roughnessNode = mix(float(r).add(s.r.oneMinus().mul(0.25)), 0.16, wetK.mul(0.85)); m.normalNode = normalMap(T(wood.nor), vec2(bump)); m.metalnessNode = float(0); return m; };
  const hull = woody(0.62, 0.9, 1.05), deck = woody(0.70, 1.0, 1.05), wd = woody(0.6, 0.5, 1.05);
  const trim = std({ roughness: 0.36, metalness: 0.55 }), metal = std({ roughness: 0.42, metalness: 0.75 }), rope = std({ roughness: 0.95 });
  // rigging is thinner than a pixel at sailing distance: widen it to about one pixel so it stays a line instead of breaking into crawling dots
  rope.positionNode = positionLocal.add(normalLocal.mul(tclamp(length(cameraPosition.sub(positionWorld)).mul(sea.uPx).mul(0.6).sub(0.02), 0, 0.045)));
  const glass = std({ roughness: 0.12 }); glass.emissiveNode = vertexColor().rgb.mul(sea.uGlow);
  const sail = std({ side: THREE.DoubleSide, roughness: 0.86 });
  const set = userData('set', 'float'), fill = userData('fill', 'float'), rag = userData('rag', 'float');
  const aS = attribute('aS', 'vec4'), aD4 = attribute('aD', 'vec4'), aU4 = attribute('aU', 'vec4'), aV4 = attribute('aV', 'vec4'), aD = aD4.xyz, aU = aU4.xyz, aV = aV4.xyz;
  const S0 = Fn(([u, v]) => { const f = u.mul(float(1).sub(u)).mul(4).max(0).pow(0.75), g = sin(v.mul(2.7).add(0.3)).max(0), slack = abs(fill).oneMinus().max(0.05); return f.mul(g).mul(fill).mul(aS.z).add(sin(time.mul(8.5).add(u.mul(9)).sub(v.mul(4)).add(aS.w)).mul(u).mul(slack.mul(0.20).add(0.022))).add(sin(time.mul(3.1).sub(u.mul(5)).add(v.mul(7))).mul(0.03).mul(f)); });
  sail.positionNode = Fn(() => { const p = positionLocal.toVar(); p.y.assign(mix(aS.w, p.y, set)); p.addAssign(aD.mul(S0(aS.x, aS.y)).mul(set.mul(0.85).add(0.15))); p.y.addAssign(sin(aS.x.mul(38).add(aS.y.mul(20))).mul(0.10).mul(set.oneMinus())); return p; })();
  const sn = Fn(() => { const e = 0.04, s0 = S0(aS.x, aS.y).toVar(), su = S0(aS.x.add(e), aS.y).sub(s0).div(e), sv = S0(aS.x, aS.y.add(e)).sub(s0).div(e); const tu = aU.add(aD.mul(su)), tv = aV.mul(max(set, 0.05)).add(aD.mul(sv)); const n = normalize(tu.cross(tv)); return n; })();
  const vN = varying(sn); const side0 = faceDirection; sail.normalNode = normalize(transformNormalToView(vN)).mul(side0).mul(float(1));
  const ct = texture(canvas.map, uv().mul(vec2(1.0, 1.3))), kd = floor(uv().x.mul(0.1)), sv = uv().y;
  const bnd = (a, b) => smoothstep(a, a + 0.004, sv).mul(smoothstep(b + 0.004, b, sv)), str = select(kd.equal(1), bnd(0.035, 0.085).add(bnd(0.10, 0.112)), select(kd.equal(2), bnd(0.80, 0.885).add(bnd(0.90, 0.912)), float(0)));
  const sc = ct.rgb.mul(mix(vertexColor().rgb, vec3(aD4.w, aU4.w, aV4.w), str));
  sail.vertexColors = false; sail.colorNode = vec4(sc.mul(mix(1, 0.72, wet)), 1); 
  sail.emissiveNode = Fn(() => { const nW = normalWorld, b = max(dot(nW.negate(), sea.uSunDir), 0); return sc.mul(sea.uSunCol).mul(b).mul(0.11).mul(sea.uSunShadow ?? 1); })();
  sail.maskNode = Fn(() => { const h = texture(canvas.nor, uv().mul(vec2(0.9, 0.7))).a, h2 = texture(canvas.nor, uv().mul(vec2(3.1, 2.7)).add(0.37)).a; return h.mul(0.35).add(h2.mul(0.65)).add(0.02).greaterThan(rag.mul(0.45)); })();
  // flag: position.x in 0..1 along the fly
  const flag = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.8 }); const fx = uv().x;
  flag.positionNode = Fn(() => { const p = positionLocal.toVar(), ph = time.mul(7.5).sub(uv().x.mul(7)); p.x.addAssign(sin(ph).mul(0.16).mul(uv().x)); p.y.addAssign(cos(ph.mul(0.8).add(1)).mul(0.07).mul(uv().x).sub(uv().x.mul(uv().x).mul(0.12))); return p; })();
  flag.colorNode = texture(tex.flag, uv()); flag.emissiveNode = texture(tex.flag, uv()).rgb.mul(sea.uSunCol).mul(0.03);
  return { hull, deck, wood: wd, trim, metal, rope, glass, sail, flag };
}

export function flagTexture() { // Thai flag 1:1:2:1:1
  const c = document.createElement('canvas'); c.width = 96; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#a51931'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#f4f5f8'; g.fillRect(0, 64 / 6, 96, 64 * 4 / 6); g.fillStyle = '#2d2a4a'; g.fillRect(0, 64 / 3, 96, 64 / 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function textTexture(txt, color, w = 1024, font = '700 92px Kanit, "Noto Sans Thai", sans-serif') {
  const c = document.createElement('canvas'); c.width = w; c.height = 128; const g = c.getContext('2d'); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(txt, w / 2, 70, w - 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---- a ship in the scene ---------------------------------------------------------------------------------------------
export class Ship {
  constructor(built, M, { shadows = true, flag = true, tex } = {}) {
    const g = this.g = new THREE.Group(), { geo, rigs, c, spots } = built; this.built = built; this.c = c; this.spots = spots; this.sails = []; this.rigs = [];
    for (const k in geo) { const m = new THREE.Mesh(geo[k], M[k]); m.castShadow = shadows && k !== 'glass'; m.receiveShadow = shadows; g.add(m); }
    for (const r of rigs) { const q = new THREE.Group(); q.position.set(0, r.y, r.z); const s = new THREE.Mesh(r.geo, M.sail); s.castShadow = shadows; s.receiveShadow = shadows; s.userData = { set: 1, fill: 0.8, rag: c.pal.dark ? 0.40 : 0 }; s.frustumCulled = false; q.add(s); this.sails.push(s); for (const k in r.spar) { const m = new THREE.Mesh(r.spar[k], M[k]); m.castShadow = shadows; m.receiveShadow = shadows; q.add(m); } g.add(q); this.rigs.push({ q, r }); }
    if (flag && !c.pal.dark) {
      const fg = new THREE.PlaneGeometry(1, 1, 20, 6); fg.translate(0.5, 0, 0); fg.rotateY(Math.PI / 2); // flies toward -z
      const a = new THREE.Mesh(fg, M.flag); a.scale.set(1, 1.5, 2.25); a.position.copy(spots.mastTop).add(V(0, 0.95, 0)); a.castShadow = shadows; g.add(a); const e = new THREE.Mesh(fg, M.flag); e.scale.set(1, 1.15, 1.75); e.position.copy(spots.ensign).add(V(0, 2.0, -0.1)); g.add(e);
      const K = new Kit(); K.cyl('wood', 0.045, 0.03, 2.9, spots.ensign.x, spots.ensign.y + 1.2, spots.ensign.z, 0xf1ece0, 6); K.cyl('wood', 0.05, 0.03, 2.2, spots.mastTop.x, spots.mastTop.y + 0.8, spots.mastTop.z, 0xf1ece0, 6); g.add(new THREE.Mesh(K.build().wood, M.wood)); this.flags = [a, e];
    }
    if (built.labels && tex) for (const [k, t] of [['a', tex.nameA], ['b', tex.nameB]]) for (const l of built.labels[k]) { const m = new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); const o = new THREE.Mesh(l, m); o.receiveShadow = shadows; o.renderOrder = 1; g.add(o); }
    this.set = 1; this.trim = 0; this.fill = 0.8;
  }
  // set: 0 furled .. 1 full; wind: signed angle of the wind relative to the bow
  sailState(set, wind, power, dt) {
    const k = 1 - Math.exp(-dt * 1.6); this.set += (set - this.set) * k; this.trim += (clamp(wind, -1, 1) - this.trim) * k; const f = clamp(power, 0.15, 1); this.fill += (f - this.fill) * k;
    this.sails.forEach((s, i) => { // running before the wind: square yards brace round, fore-and-aft sails swing out on alternate sides
      const R = this.rigs[i], last = this.c.masts.length - 1, sq = R.r.fore && R.r.i !== last && R.r.i >= 0; s.userData.set = Math.max(0.05, this.set); if (sq) { s.userData.fill = this.fill; R.q.rotation.y = this.trim * 0.45; return; }
      const side = R.r.i % 2 ? -1 : 1, an = R.r.fixed ? 0 : side * (this.c.rig === 'junk' ? 0.82 : 0.70) + this.trim * 0.35; s.userData.fill = (R.r.fixed ? (this.trim >= 0 ? -1 : 1) * 0.7 : an > 0 ? -1 : 1) * this.fill; if (!R.r.fixed) R.q.rotation.y = an;
    });
  }
}
