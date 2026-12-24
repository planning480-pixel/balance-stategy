// Everything that stands in or floats on the sea: karst islands, harbours, buoys, cargo, rafts.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { Kit, sheet, mat } from './geo.js';
import { rng, noise3, fbm3, lerp, clamp, smooth, TAU } from './util.js';
const { Fn, float, vec2, vec3, vec4, texture, uv, positionWorld, positionLocal, normalWorld, normalLocal, mix, max, sin, cos, smoothstep, saturate, vertexColor, normalMap, attribute, instanceIndex, abs, pow, time, uniform, normalize, transformNormalToView, dot, hash, length, faceDirection } = THREE.TSL;
const V = (x, y, z) => new THREE.Vector3(x, y, z), { BufferGeometryUtils: BGU } = THREE;

// leaf clusters painted once
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(4); g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) { const a = r() * TAU, d = Math.pow(r(), 0.55) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.9, k = r.range(0.35, 1) * lerp(0.7, 1.15, 1 - y / 256); g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = `rgb(${72 * k | 0},${112 * k | 0},${40 * k | 0})`; g.beginPath(); g.ellipse(0, 0, r.range(7, 15), r.range(3, 6), 0, 0, TAU); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function worldMaterials(tex, sea) {
  const wet = sea.uWet, t = sea.uTime;
  const rock = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.92 }), P = positionWorld;
  const k = vec2(uv().x, uv().y), s = texture(tex.rock.map, k), s2 = texture(tex.rock.map, k.mul(3.7).add(0.3)), tide = smoothstep(3.2, 0.6, P.y).toVar();
  rock.colorNode = Fn(() => { const c = s.rgb.mul(s2.r.mul(0.6).add(0.6)).toVar(); c.mulAssign(mix(vec3(1), vec3(0.42, 0.38, 0.30), smoothstep(3.0, 0.8, P.y.add(s2.a.mul(1.2))))); return c.mul(mix(1, 0.7, wet)); })();
  rock.normalNode = normalMap(texture(tex.rock.nor, k), vec2(1.3)); rock.roughnessNode = mix(float(0.93), float(0.3), saturate(smoothstep(2.6, 0.6, P.y).add(wet.mul(0.4))));
  const leaf = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, alphaTest: 0.45, map: leafTexture() });
  leaf.positionNode = Fn(() => { const p = positionLocal.toVar(); p.x.addAssign(sin(t.mul(1.6).add(P.x.mul(0.13)).add(p.y)).mul(0.10)); return p; })();
  leaf.normalNode = transformNormalToView(normalLocal); // soft, outward normals instead of flat cards
  leaf.setupSpecular = () => { THREE.TSL.specularColor.assign(vec3(0.004)); THREE.TSL.specularColorBlended.assign(vec3(0.004)); THREE.TSL.specularF90.assign(0.02); }; // foliage does not mirror the sky
  const plain = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.78 }), gold = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75 });
  const wood = new THREE.MeshStandardNodeMaterial({ vertexColors: true }); wood.colorNode = texture(tex.wood.map, uv()).rgb.mul(1.05).mul(mix(1, 0.62, wet)); wood.normalNode = normalMap(texture(tex.wood.nor, uv()), vec2(0.7)); wood.roughnessNode = mix(float(0.8), float(0.3), wet);
  const glow = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4 }); glow.emissiveNode = vertexColor().rgb.mul(sea.uGlow).mul(1.6);
  return { rock, leaf, plain, gold, wood, glow };
}

// one limestone tower: vertical flutes, tidal undercut, leaning crown
function tower(r, R, H, seed, x, z, nu = 72, nv = 46) {
  const lx = r.range(-0.18, 0.18) * R, lz = r.range(-0.18, 0.18) * R;
  return sheet(nu, nv, (u, v) => {
    const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), body = v < 0.78 ? v / 0.78 : 1, cap = v < 0.78 ? 0 : (v - 0.78) / 0.22;
    const prof = lerp(1.04, 0.66, Math.pow(body, 1.5)) * (1 - 0.13 * smooth(0.10, 0.03, Math.abs(body - 0.035))), nx = ca * 1.6 + seed, nz = sa * 1.6;
    const big = fbm3(nx, body * 1.1 * H / 40, nz, 4) * 0.62, flute = Math.abs(noise3(ca * 5.5 + seed, body * 0.9, sa * 5.5)) * 0.20, ledge = fbm3(ca * 2.5, body * H / 7, sa * 2.5 + seed, 3) * 0.16;
    let rad = R * prof * (1 + big - flute + ledge); rad *= Math.sqrt(Math.max(0, 1 - cap * cap)) * (1 - 0.1 * cap); const dome = Math.sin(cap * Math.PI / 2) * R * 0.34 * (1 + fbm3(ca * cap * 2 + seed, 7, sa * cap * 2, 3) * 1.2);
    const y = -5 + body * (H + 5 + fbm3(ca * 1.2 + seed, 3, sa * 1.2, 3) * H * 0.35) + dome, k = y / H; return [V(x + ca * rad + lx * k * k, y, z + sa * rad + lz * k * k), u * Math.round(TAU * R / 14), y / 14];
  });
}
function cards(out, p, n, s, r, tint) { // a clump of leaf cards with normals pointing away from the clump centre
  for (let i = 0; i < 4; i++) {
    const g = new THREE.PlaneGeometry(s * r.range(0.8, 1.25), s * r.range(0.7, 1.0)), c = V(r.range(-0.3, 0.3) * s, r.range(-0.1, 0.35) * s, r.range(-0.3, 0.3) * s); g.applyMatrix4(mat(0, 0, 0, r.range(-0.5, 0.3), r() * TAU, r.range(-0.4, 0.4))); g.translate(c.x, c.y, c.z);
    const q = g.attributes.position, nn = g.attributes.normal, col = new Float32Array(q.count * 3), k = r.range(0.75, 1.2); for (let j = 0; j < q.count; j++) { const v = V(q.getX(j), q.getY(j) + s * 0.25, q.getZ(j)).normalize().lerp(n, 0.45).normalize(); nn.setXYZ(j, v.x, v.y, v.z); const h = clamp(0.55 + q.getY(j) / s * 0.8, 0.35, 1.1) * k; col[j * 3] = tint[0] * h; col[j * 3 + 1] = tint[1] * h; col[j * 3 + 2] = tint[2] * h; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(p.x, p.y, p.z); out.push(g.toNonIndexed());
  }
}
function palm(kit, leafs, x, y, z, h, r) {
  const lean = r.range(0.05, 0.28), dir = r() * TAU, pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(V(x + Math.cos(dir) * lean * h * t * t, y + h * t, z + Math.sin(dir) * lean * h * t * t)); } for (let i = 0; i < 6; i++) kit.bar('plain', pts[i], pts[i + 1], lerp(0.24, 0.13, i / 6), lerp(0.24, 0.13, (i + 1) / 6), 0x8d7a60, 7);
  const top = pts[6]; for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r() * 0.4, l = r.range(2.6, 3.6), up = r.range(0.25, 0.9); leafs.push(sheet(6, 2, (u, v) => { const d = u * l, w = (v - 0.5) * 0.95 * Math.sin(Math.min(1, u * 1.1 + 0.12) * Math.PI) ; return [V(top.x + Math.cos(a) * d - Math.sin(a) * w, top.y + up * d - d * d * 0.30 - Math.abs(v - 0.5) * 0.45, top.z + Math.sin(a) * d + Math.cos(a) * w), 0, 0, new THREE.Color(0.24 + 0.1 * v, 0.40, 0.12)]; }).toNonIndexed()); }
}
function finish(k, leafs, fronds) { const g = k.build(); if (leafs.length) g.leaf = BGU.mergeGeometries(leafs, false); if (fronds?.length) { const f = BGU.mergeGeometries(fronds, false); g.plain = g.plain ? BGU.mergeGeometries([g.plain, f], false) : f; } return g; }

export function karst(seed, towers) { // several towers + scrub + sometimes a beach
  const r = rng(seed), k = new Kit(), leafs = [], fr = []; const T = towers ?? r.pick([[[0, 0, 24, 68]], [[0, 0, 20, 52], [27, 9, 14, 34]], [[0, 0, 26, 44], [-24, 14, 13, 60], [18, 20, 10, 24]]]); let rad = 0;
  for (const [x, z, R, H] of T) {
    const g = tower(r, R, H, seed * 3.1 + x, x, z), p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3); rad = Math.max(rad, Math.hypot(x, z) + R);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), ny = n.getY(i), q = noise3(p.getX(i) * 0.09, y * 0.07, p.getZ(i) * 0.09), veg = clamp(smooth(0.18, 0.52, ny + q * 0.42 + (y / H - 0.6) * 0.25)) * smooth(4, 9, y), ao = lerp(0.72, 1.0, smooth(-0.35, 0.3, q)); const st = smooth(0.05, 0.35, noise3(p.getX(i) * 0.16, y * 0.02, p.getZ(i) * 0.16)), a = [lerp(0.66, 0.60, st) * ao, lerp(0.63, 0.47, st) * ao, lerp(0.58, 0.33, st) * ao], b = [0.24, 0.36, 0.12]; for (let c = 0; c < 3; c++) col[i * 3 + c] = lerp(a[c], b[c], veg * 0.9);
      if (y > 6 && veg > 0.35 && r() < 0.22 + veg * 0.30) cards(leafs, V(p.getX(i), y + 0.6, p.getZ(i)), V(n.getX(i), Math.max(n.getY(i), 0.3), n.getZ(i)).normalize(), r.range(2.8, 6.4), r, [r.range(1.1, 1.75), r.range(1.35, 1.8), r.range(0.8, 1.2)]); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); k.add('rock', g);
  }
  if (seed % 3 === 1 || towers) { const [x, z, R] = T[0], a = r() * TAU, cx = x + Math.cos(a) * R * 1.02, cz = z + Math.sin(a) * R * 1.02, S = R * 0.72; k.add('plain', sheet(28, 8, (u, v) => { const q = u * TAU, rr = v * S * (1 + 0.2 * noise3(Math.cos(q) * 1.5, seed, Math.sin(q) * 1.5)); return [V(cx + Math.cos(q) * rr, 1.7 * (1 - v * v * 2.0) + 0.12 * noise3(cx + rr, 0, q), cz + Math.sin(q) * rr), u, v, 0xcdb98f]; }, { flip: false })); for (let i = 0; i < 6; i++) palm(k, fr, cx + Math.cos(a + r.range(-1, 1)) * S * r.range(0.2, 0.55), 1.0, cz + Math.sin(a + r.range(-1, 1)) * S * r.range(0.2, 0.55), r.range(6, 9.5), r); rad += S * 0.6; }
  return { geo: finish(k, leafs, fr), r: rad };
}

export function harbour(final) { // pier, stilt houses, lighthouse, golden chedi on the hill
  const k = new Kit(), r = rng(final ? 91 : 90), leafs = [], fr = [], WOODC = 0xb48a5c;
  const hillH = 26, hx = 58, hz = -6; k.add('rock', sheet(80, 26, (u, v) => { const a = u * TAU, R = (final ? 74 : 60) * (1 + 0.16 * noise3(Math.cos(a) * 1.4, 2, Math.sin(a) * 1.4)), d = v * R, y = hillH * Math.pow(Math.cos(Math.min(1, v) * Math.PI / 2), 1.7) * (1 + 0.25 * noise3(d * 0.05, a, 3)) - 4 * v * v * v + 0.6 * noise3(Math.cos(a) * d * 0.12, 1, Math.sin(a) * d * 0.12), x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d * 1.35; const g = smooth(1.2, 4, y); return [V(x, y, z), x / 14, z / 14, new THREE.Color(lerp(0.74, 0.22, g), lerp(0.65, 0.34, g), lerp(0.49, 0.12, g))]; }, { flip: true }));
  const hill = (x, z) => { const d = Math.hypot(x - hx, (z - hz) / 1.35) / (final ? 74 : 60); return hillH * Math.pow(Math.cos(Math.min(1, d) * Math.PI / 2), 1.7) - 4 * d * d * d; };
  for (let i = 0; i < 330; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 58, x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d * 1.3, y = hill(x, z); if (y < 2.6 || Math.hypot(x - hx, z - hz) < 13 || (x < hx - 30 && Math.abs(z) < 30)) continue; cards(leafs, V(x, y + 1.6, z), V(0, 1, 0), r.range(3.8, 7), r, [r.range(1.1, 1.7), r.range(1.35, 1.8), r.range(0.8, 1.15)]); }
  for (let i = 0; i < 16; i++) { const z = r.range(-48, 40), x = 15 + r.range(0, 7); const y = hill(x, z); if (y > -0.5 && y < 4) palm(k, fr, x, y - 0.2, z, r.range(7, 11), r); }
  // pier
  const deck = (x0, x1, z0, z1, y) => { k.box('wood', x1 - x0, 0.18, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, WOODC); for (let x = x0 + 0.5; x <= x1; x += 3) for (const z of [z0 + 0.4, z1 - 0.4]) k.cyl('wood', 0.17, 0.17, 6.4, x, y - 3.0, z, 0x6b5138, 7); };
  deck(-14, 24, -2, 2, 2.3); deck(-18, -12, -16, 16, 2.3); for (let z = -15; z <= 15; z += 6) { k.cyl('plain', 0.05, 0.06, 2.6, -17.6, 3.6, z, 0x2f3b4c, 6); k.sph('glow', 0.2, -17.6, 5.0, z, 0xffc070, 1, 1, 1, 8, 6); }
  for (let i = 0; i < 9; i++) { const s = r.range(0.7, 1.1); k.box('wood', s, s, s, -13.4 + r() * 0.8, 2.4 + s / 2, r.range(-13, 13), 0xc79a62, 0, r() * 2); }
  // Thai stilt houses with steep gables
  const house = (x, z, ry, w, d, roof) => { const M = mat(x, 0, z, 0, ry), b = (key, a, bb, c, X, Y, Z, col, rz = 0) => k.add(key, new THREE.BoxGeometry(a, bb, c), col, M.clone().multiply(mat(X, Y, Z, 0, 0, rz))), y = Math.max(hill(x, z), 0) + 2.5; for (const u of [-1, 1]) for (const v of [-1, 0, 1]) b('plain', 0.24, y + 3, 0.24, u * w * 0.45, (y - 3) / 2, v * d * 0.45, 0x5e4630); b('plain', w + 1.6, 0.2, d + 1.4, 0, y, 0, 0x8a6a46); b('plain', w, 2.5, d, 0, y + 1.35, 0, r.pick([0xb98d5e, 0xe9e1cf, 0x9fb7c4])); for (const u of [-0.28, 0.28]) b('glow', 0.8, 0.95, 0.06, u * w, y + 1.55, d / 2 + 0.02, 0xffd08a), b('glow', 0.06, 0.95, 0.8, -w / 2 - 0.02, y + 1.55, u * d, 0xffd08a);
    const rh = w * 0.62; for (const s of [1, -1]) { b('plain', Math.hypot(w / 2 + 0.7, rh) + 0.25, 0.14, d + 1.7, s * (w / 4 + 0.32), y + 2.6 + rh / 2, 0, roof, -s * Math.atan2(rh, w / 2 + 0.7)); b('gold', 0.1, 1.1, 0.12, 0, y + 2.9 + rh, s * (d / 2 + 0.82), 0xe0b04a); } for (const s of [1, -1]) k.add('plain', new THREE.CylinderGeometry(0.02, w * 0.55, rh, 3, 1), 0xcaa877, M.clone().multiply(mat(0, y + 2.6 + rh / 2, s * (d / 2 - 0.05), 0, Math.PI / 6 * 0 + (s > 0 ? 0 : Math.PI), 0, 1, 1, 0.12))); };
  [[8, -14, 1.57, 5.4, 7], [9, -25, 1.5, 5, 6.5], [8, 13, 1.6, 5.6, 7.4], [10, 25, 1.7, 5, 6.4], [20, -18, 1.4, 5.8, 7.6], [21, 17, 1.75, 5.4, 7], [22, -31, 1.3, 5, 6], [23, 31, 1.8, 5, 6]].forEach((h, i) => house(...h, [0x9c3f2a, 0x28508c, 0x8a4a2e, 0x2f6a58][i % 4]));
  // chedi
  { const y = hill(hx, hz) - 1; const G = 0xf0b93a; k.lathe('plain', [[11, 0], [11, 1.2], [9.4, 1.2], [9.4, 2.4], [7.8, 2.4], [7.8, 3.4], [0, 3.4]], hx, y, hz, 0xf3efe6, 32); k.lathe('gold', [[6.4, 0], [6.6, 0.7], [5.8, 1.1], [6.0, 1.8], [5.2, 2.3], [5.5, 3.0], [5.3, 4.6], [4.4, 6.4], [3.0, 8.0], [2.0, 8.9], [2.1, 9.5], [2.0, 10.4], [1.55, 10.6], [1.5, 11.4], [1.2, 11.6], [1.15, 12.4], [0.9, 12.6], [0.85, 13.4], [0.6, 13.7], [0.32, 16.8], [0.12, 20.5], [0, 21]], hx, y + 3.4, hz, G, 32); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; k.lathe('gold', [[0.9, 0], [0.75, 0.8], [0.5, 1.5], [0.2, 2.4], [0, 4]], hx + Math.cos(a) * 8.6, y + 2.4, hz + Math.sin(a) * 8.6, G, 10); } }
  // lighthouse at the pier head
  { const x = -15, z = -27; k.lathe('rock', [[9, -4], [8, 0.6], [6.4, 1.9], [4.5, 2.5], [0, 2.7]], x, 0, z, 0xcfc6b4, 18); const bands = [[0, 4, 0xf4f3ee], [4, 7, 0x1e5ac6], [7, 11, 0xf4f3ee], [11, 14, 0x1e5ac6], [14, 17, 0xf4f3ee]]; for (const [a, b, c] of bands) k.cyl('plain', lerp(2.3, 1.5, a / 17), lerp(2.3, 1.5, b / 17), b - a, x, 2.4 + (a + b) / 2, z, c, 24); k.cyl('plain', 2.2, 2.2, 0.25, x, 19.5, z, 0x2f3b4c, 24); k.add('plain', new THREE.TorusGeometry(2.1, 0.05, 6, 28), 0xf4f3ee, mat(x, 20.5, z, Math.PI / 2)); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.cyl('plain', 0.03, 0.03, 0.95, x + Math.cos(a) * 2.1, 20.05, z + Math.sin(a) * 2.1, 0xf4f3ee, 5); } k.cyl('glow', 1.05, 1.05, 1.9, x, 20.6, z, 0xfff1c8, 14); k.lathe('plain', [[1.6, 0], [1.3, 0.5], [0.4, 1.3], [0.1, 2.3], [0, 2.4]], x, 21.6, z, 0x1e3f86, 18); }
  if (final) for (const [x, z] of [[92, -58], [112, -20], [104, 26]]) { const y = Math.max(0, hill(x, z)); k.cyl('plain', 1.4, 0.8, 46, x, y + 22, z, 0xf6f7f9, 16); k.box('plain', 5.4, 2.1, 2.2, x - 0.6, y + 45.6, z, 0xf6f7f9); }
  const lamp = V(-15, 20.6, -27), geo = finish(k, leafs, fr);
  const bl = new Kit(); for (const flip of [false, true]) for (let i = 0; i < 3; i++) bl.add('plain', sheet(1, 8, (u, v) => { const w = lerp(1.5, 0.28, v) * (u - 0.5), y = v * 19 + 0.6; return [V(0.25 * (1 - v) * (u - 0.5), y, w), 0, 0, 0xfafbfc]; }, { flip }), 0xffffff, mat(0, 0, 0, i * TAU / 3)); bl.sph('plain', 1.1, 0, 0, 0, 0xf6f7f9);
  return { geo, lamp, turbines: final ? [V(88.6, 45.6, -58), V(108.6, 45.6, -20), V(100.6, 45.6, 26)].map((p, i) => { p.y += Math.max(0, hill([92, 112, 104][i], [-58, -20, 26][i])); return p; }) : [], blade: bl.build().plain, r: final ? 78 : 62, c: V(hx, 0, hz) };
}

export const meshOf = (geo, M, shadows = true) => { const g = new THREE.Group(); for (const k in geo) { const m = new THREE.Mesh(geo[k], M[k]); m.castShadow = shadows; m.receiveShadow = shadows; g.add(m); } return g; };

// ---- floating things you can pick up -----------------------------------------------------------------------------
export function floaters() {
  const out = {}, bx = (k, s, x, y, z, ry, col, band) => { const M = mat(x, y, z, 0.06, ry, 0.05); k.add('wood', new THREE.BoxGeometry(s, s, s), col, M); for (const u of [-1, 1]) for (const v of [-1, 1]) { k.add('wood', new THREE.BoxGeometry(s * 1.06, s * 0.1, s * 0.1), 0x8a5f33, M.clone().multiply(mat(0, u * s * 0.48, v * s * 0.48))); k.add('wood', new THREE.BoxGeometry(s * 0.1, s * 1.06, s * 0.1), 0x8a5f33, M.clone().multiply(mat(u * s * 0.48, 0, v * s * 0.48))); } if (band) { k.add('plain', new THREE.BoxGeometry(s * 1.035, s * 0.2, s * 1.035), band, M); k.add('plain', new THREE.BoxGeometry(s * 0.32, s * 1.04, s * 1.04), band, M); } };
  { const k = new Kit(); bx(k, 1.5, 0, 0.35, 0, 0.3, 0xd2a468, 0x1e5ac6); bx(k, 1.0, 1.4, 0.15, 0.5, 1.1, 0xc79a62, 0x1e5ac6); bx(k, 0.9, -0.3, 1.45, 0.1, 0.8, 0xc79a62, 0xe0b04a); out.cargo = k.build(); }
  { const k = new Kit(); bx(k, 1.5, 0, 0.3, 0, 0.2, 0x5d4632, 0x9c1f18); bx(k, 1.2, 1.5, 0.15, 0.2, 0.9, 0x5d4632, 0x9c1f18); bx(k, 1.0, 0.2, 1.4, 0, 0.5, 0x5d4632, 0x9c1f18); out.seized = k.build(); }
  { const k = new Kit(), B = (x, z, ry, rx, c) => { const m = mat(x, 0.18, z, rx, ry, 0), pr = [[0, -0.75], [0.46, -0.75], [0.5, -0.7], [0.48, -0.28], [0.52, -0.25], [0.48, -0.22], [0.48, 0.22], [0.52, 0.25], [0.48, 0.28], [0.5, 0.7], [0.46, 0.75], [0, 0.75]]; k.add('plain', new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(...p)), 18), c, m); }; B(0, 0, 0.4, 1.5, 0x2b2e33); B(1.25, 0.4, 1.5, 1.35, 0xa33420); B(0.3, 1.2, 2.4, 0.25, 0x2b2e33); out.oil = k.build(); }
  { const k = new Kit(); for (let i = 0; i < 6; i++) k.bar('wood', V(-1.6, 0.12, -1.25 + i * 0.5), V(1.6, 0.12, -1.25 + i * 0.5), 0.23, 0.23, 0xb48a5c, 8); k.bar('wood', V(-1.2, 0.38, -1.4), V(-1.2, 0.38, 1.4), 0.08, 0.08, 0x6b5138, 6); k.bar('wood', V(1.2, 0.38, -1.4), V(1.2, 0.38, 1.4), 0.08, 0.08, 0x6b5138, 6); k.bar('wood', V(-0.9, 0.3, -0.7), V(-0.9, 2.5, -0.7), 0.05, 0.04, 0x8a6a46, 6); k.box('plain', 0.04, 0.7, 1.0, -0.9, 2.1, -0.18, 0xff7800); bx(k, 0.7, 0.9, 0.75, 0.7, 0.4, 0xc79a62); out.raft = k.build(); }
  { const k = new Kit(); k.add('plain', new THREE.TorusGeometry(0.42, 0.13, 10, 24), 0xff6a13, mat(0, 0.06, 0, Math.PI / 2)); for (let i = 0; i < 4; i++) k.add('plain', new THREE.TorusGeometry(0.42, 0.136, 10, 5, 0.42), 0xf6f6f4, mat(0, 0.06, 0, Math.PI / 2, i * Math.PI / 2, 0)); out.ring = k.build(); }
  { const k = new Kit(); k.lathe('plain', [[0, -1], [1.3, -0.8], [1.45, 0], [1.3, 0.5], [0.4, 0.7], [0.3, 0.7]], 0, 0.2, 0, 0x1e5ac6, 20); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; k.bar('plain', V(Math.cos(a) * 0.95, 0.75, Math.sin(a) * 0.95), V(Math.cos(a) * 0.25, 3.5, Math.sin(a) * 0.25), 0.06, 0.05, 0xf4f3ee, 6); } k.cyl('plain', 0.42, 0.42, 0.12, 0, 3.5, 0, 0xf4f3ee, 14); k.sph('glow', 0.32, 0, 3.95, 0, 0x7fe0ff); k.add('plain', new THREE.TorusGeometry(0.75, 0.05, 6, 20), 0xffd278, mat(0, 1.6, 0, Math.PI / 2)); out.data = k.build(); }
  { const k = new Kit(); k.lathe('plain', [[0, -1], [1.1, -0.8], [1.2, 0], [1.05, 0.5], [0.32, 1.0], [0.22, 3.0], [0, 3.1]], 0, 0.1, 0, 0xffa31a, 18); k.sph('glow', 0.28, 0, 3.4, 0, 0xffe08a); out.buoy = k.build(); }
  { const k = new Kit(), m = mat(0, 0.25, 0, 0.35, 0.4, 0.15, 2.1, 2.1, 2.1), L = (key, pr, c) => k.add(key, new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(...p)), 18), c, m); L('plain', [[0, -0.62], [0.27, -0.62], [0.3, -0.56], [0.3, 0.12], [0.24, 0.32], [0.11, 0.46], [0.1, 0.74], [0.13, 0.76], [0.13, 0.82], [0, 0.82]], 0x4fb39a); L('plain', [[0, 0.8], [0.095, 0.8], [0.1, 0.96], [0, 0.97]], 0xb48a5c); L('plain', [[0.305, -0.4], [0.31, -0.4], [0.31, 0.02], [0.305, 0.02]], 0xfff4d6); L('plain', [[0.312, -0.24], [0.314, -0.24], [0.314, -0.14], [0.312, -0.14]], 0x1e5ac6); out.note = k.build(); }
  return out;
}
