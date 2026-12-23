/* Six unbranded products for the product round. Each group stands on y=0 and is about 1.1 units tall (the car about 1.7 long).
   Car: "Car Concept" (c) 2024 Darmstadt Graphics Group GmbH, model by Eric Chadwick, CC BY 4.0; exterior only, simplified, recoloured, logos removed. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const phys = o => new T.MeshPhysicalMaterial(o), std = o => new T.MeshStandardMaterial(o);
const lathe = (p, n = 56) => new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), n);
const curve = (pts, n) => new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0)), false, 'catmullrom', .35).getPoints(n).map(v => [Math.max(0, v.x), v.y]);
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const glassM = (o = {}) => phys({ color: 0xffffff, transparent: true, opacity: .16, roughness: .03, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: .02, side: T.DoubleSide, depthWrite: false, ...o });
const glow = (m, k) => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float k = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * (${k.toFixed(2)} + .35*k*k); }`); }; m.customProgramCacheKey = () => 'glow' + k; return m; };
const steel = std({ color: 0xc9d2dc, metalness: 1, roughness: .24 }), brass = std({ color: 0xd9a441, metalness: 1, roughness: .22 });

function drum() {
  const g = new T.Group(), r = .37, H = 1.0, p = [[0, 0], [r * .96, 0], [r * 1.03, .015], [r * 1.03, .045], [r, .06]];
  for (const y of [.335, .665]) p.push([r, y - .035], [r * 1.045, y - .012], [r * 1.045, y + .012], [r, y + .035]); p.push([r, H - .06], [r * 1.03, H - .045], [r * 1.03, H - .012], [r * 1.0, H], [r * .95, H - .004], [r * .94, H - .035], [0, H - .035]);
  const t = canvasTex(1024, 512, (x, w, h) => { x.fillStyle = '#123069'; x.fillRect(0, 0, w, h); x.fillStyle = '#f08a1d'; x.fillRect(0, h * .36, w, h * .28); x.fillStyle = '#fff';
    for (const k of [0.02, .52]) { const cx = w * k, cy = h * .5; x.beginPath(); x.moveTo(cx, cy - 52); x.bezierCurveTo(cx + 12, cy - 22, cx + 34, cy, cx + 34, cy + 18); x.arc(cx, cy + 18, 34, 0, Math.PI); x.bezierCurveTo(cx - 34, cy, cx - 12, cy - 22, cx, cy - 52); x.fill(); } });
  const G = lathe(p, 72), uv = G.attributes.uv, P = G.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, P.getY(i) / H);
  g.add(new T.Mesh(G, phys({ map: t, roughness: .32, metalness: .15, clearcoat: 1, clearcoatRoughness: .1 })));
  g.add(mesh(new T.CylinderGeometry(.055, .055, .03, 24), steel, .2, H - .02, .1), mesh(new T.CylinderGeometry(.03, .03, .025, 20), steel, -.2, H - .02, -.08));
  const drop = new T.Mesh(lathe(curve([[0, 0], [.09, .02], [.135, .1], [.125, .18], [.07, .27], [.02, .36], [0, .4]], 40), 40), glow(phys({ color: 0xe07b00, roughness: .06, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.1 }), .18)); drop.position.y = H + .12; g.add(drop);
  return { g, tick(t, on) { drop.position.y = H + .13 + Math.sin(t * 2.1) * .035; drop.rotation.y = t; const k = 1 + Math.sin(t * 4.2) * (on ? .05 : .02); drop.scale.set(k, 2 - k, k); } };
}

function beer() {
  const g = new T.Group(), r = .33, H = .92;
  const liq = glow(phys({ color: 0xd97c00, roughness: .1, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .35 }), .16);
  g.add(mesh(lathe([[0, .09], [r * .9, .09], [r * .93, .12], [r * .93, H - .1], [0, H - .1]]), liq));
  const N = 14, facets = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = new T.CapsuleGeometry(.05, .4, 4, 10); c.scale(1, 1, .35); c.translate(0, .42, r * .985); c.rotateY(a); facets.push(c); }
  g.add(new T.Mesh(mergeGeometries(facets), glassM({ opacity: .05 })));
  const wall = new T.Mesh(lathe([[0, 0], [r * .98, 0], [r * 1.05, .03], [r * 1.02, .09], [r, .14], [r, H], [r * .95, H + .01], [r * .945, .1], [0, .08]]), glassM({ opacity: .1 })); wall.renderOrder = 3; g.add(wall);
  const h = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[r * .96, .74, 0], [r + .16, .77, 0], [r + .27, .66, 0], [r + .28, .42, 0], [r + .2, .25, 0], [r * .96, .24, 0]].map(p => new T.Vector3(...p))), 40, .045, 14), glassM({ opacity: .34 })); h.renderOrder = 4; g.add(h);
  const foamM = phys({ color: 0xfffaf0, roughness: .75, sheen: .4, emissive: 0xfff2dc, emissiveIntensity: .14 }), fs = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  fs.push(new T.CylinderGeometry(r * .94, r * .93, .14, 40).translate(0, H - .04, 0)); for (let i = 0; i < 64; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r * .82, q = .035 + rnd() * .06; fs.push(new T.SphereGeometry(q, 10, 7).translate(Math.cos(a) * d, H + .03 + (1 - d / r) * .07 + rnd() * .02, Math.sin(a) * d)); }
  for (const [a, y] of [[.7, .1], [1.1, .16], [2.4, .08]]) fs.push(new T.CapsuleGeometry(.05, y, 6, 10).translate(0, H - .03 - y / 2, r * 1.0).rotateY(a)); g.add(new T.Mesh(mergeGeometries(fs.map(x => x.index ? x.toNonIndexed() : x)), foamM));
  const B = 34, bub = new T.InstancedMesh(new T.SphereGeometry(.011, 8, 6), std({ color: 0xffe9b0, emissive: 0xffd070, emissiveIntensity: .5, roughness: .2 }), B), M = new T.Matrix4(), bs = Array.from({ length: B }, () => [rnd() * 6.283, .3 + rnd() * .7, rnd(), .5 + rnd()]); g.add(bub);
  return { g, tick(t, on) { bs.forEach((b, i) => { const y = (b[2] + t * .22 * b[3] * (on ? 1.8 : 1)) % 1; M.makeScale(1, 1, 1).setPosition(Math.cos(b[0]) * r * .945, .12 + y * (H - .26), Math.sin(b[0]) * r * .945); bub.setMatrixAt(i, M); }); bub.instanceMatrix.needsUpdate = true; } };
}

function spirit() {
  const g = new T.Group(), body = curve([[.255, 0], [.27, .03], [.27, .4], [.262, .54], [.2, .66], [.105, .74], [.085, .82], [.085, .95]], 60);
  const lq = curve([[.235, .05], [.247, .08], [.247, .4], [.238, .53], [.18, .63], [.12, .685]], 40); const b = new T.Group(); b.position.set(-.14, 0, 0); g.add(b);
  b.add(new T.Mesh(lathe([[0, .05], ...lq, [0, .685]]), glow(phys({ color: 0x8a3806, roughness: .08, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .8 }), .12)));
  const w = new T.Mesh(lathe([[0, .01], ...body, [.1, .955], [.1, .99], [.06, .995]]), glassM({ opacity: .18 })); w.renderOrder = 3; b.add(w);
  b.add(mesh(new T.CylinderGeometry(.092, .092, .035, 32), brass, 0, 1.0, 0), mesh(new T.CylinderGeometry(.1, .092, .13, 32), phys({ color: 0x2a1a12, roughness: .5, clearcoat: .6 }), 0, 1.08, 0));
  const lab = canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#f6efe0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#123069'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.strokeStyle = '#c69236'; x.lineWidth = 4; x.strokeRect(28, 28, w - 56, h - 56); x.fillStyle = '#c69236'; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = i % 2 ? 30 : 52; x.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } x.fill(); x.fillStyle = '#123069'; x.fillRect(80, h / 2 - 3, 110, 6); x.fillRect(w - 190, h / 2 - 3, 110, 6); });
  const L = new T.Mesh(new T.CylinderGeometry(.2735, .2735, .25, 48, 1, true, -.95, 1.9), std({ map: lab, roughness: .7 })); L.position.y = .28; b.add(L);
  const c = new T.Group(); c.position.set(.28, 0, .14); g.add(c); c.add(new T.Mesh(lathe([[0, .04], [.112, .04], [.122, .13], [0, .13]]), glow(phys({ color: 0x8a3806, roughness: .08, clearcoat: 1 }), .14)));
  const cw = new T.Mesh(lathe([[0, 0], [.115, 0], [.125, .02], [.145, .25], [.135, .25], [.118, .05], [0, .035]]), glassM({ opacity: .24 })); cw.renderOrder = 3; c.add(cw); return { g, tick() {} };
}

function smoke() {
  const g = new T.Group(), W = .52, H = .78, D = .22, box = phys({ color: 0x6d6a4a, roughness: .55, clearcoat: .35, clearcoatRoughness: .3 }), white = std({ color: 0xf7f5ef, roughness: .8 }), tan = std({ color: 0xbf946a, roughness: .8 });
  g.add(mesh(new RoundedBoxGeometry(W, H * .74, D, 4, .022), box, 0, H * .37, 0)); g.add(mesh(new RoundedBoxGeometry(W * .93, H * .2, D * .86, 3, .012), std({ color: 0xe9e4d4, roughness: .7 }), 0, H * .74, -.004));
  const lid = new T.Group(); lid.position.set(0, H * .74, -D / 2 + .01); lid.rotation.x = -1.95; const l = new RoundedBoxGeometry(W, H * .26, D, 4, .022); l.translate(0, H * .13, D / 2 - .01); lid.add(new T.Mesh(l, box)); g.add(lid);
  const lab = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#f1eee4'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b2b26'; x.font = '700 120px Kanit,"Noto Sans Thai",sans-serif'; x.textAlign = 'center'; x.fillText('ยาสูบ', w / 2, h * .5); x.fillStyle = '#8d8a72'; x.fillRect(w * .2, h * .66, w * .6, 14); x.fillRect(w * .3, h * .75, w * .4, 14); });
  g.add(mesh(new T.PlaneGeometry(W * .8, H * .5), std({ map: lab, roughness: .75 }), 0, H * .36, D / 2 + .002));
  const cig = (x, y, z, up = 0) => { const c = new T.Group(); c.add(mesh(new T.CylinderGeometry(.036, .036, .3, 20), white, 0, 0, 0), mesh(new T.CylinderGeometry(.0366, .0366, .2, 20), tan, 0, .25, 0)); c.position.set(x, y + up, z); g.add(c); return c; };
  for (let i = 0; i < 6; i++) cig(-.2 + i * .08, H * .64, .035, [0, .1, .02, .16, 0, .05][i]); for (let i = 0; i < 6; i++) cig(-.2 + i * .08, H * .64, -.045, 0);
  const lie = new T.Group(); lie.add(mesh(new T.CylinderGeometry(.036, .036, .34, 20), white, 0, 0, 0), mesh(new T.CylinderGeometry(.0366, .0366, .18, 20), tan, 0, .26, 0)); lie.rotation.set(0, .35, Math.PI / 2); lie.position.set(.2, .037, .3); g.add(lie); return { g, tick() {} };
}

function can() {
  const g = new T.Group(), r = .29, H = .98; const tex = canvasTex(1024, 512, (x, w, h) => { const l = x.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#d9f3ff'); l.addColorStop(.35, '#5cc6f2'); l.addColorStop(1, '#0a55b8'); x.fillStyle = l; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.moveTo(0, h * .5); for (let i = 0; i <= w; i += 8) x.lineTo(i, h * .5 + Math.sin(i / w * 12.566) * 46); for (let i = w; i >= 0; i -= 8) x.lineTo(i, h * .62 + Math.sin(i / w * 12.566 + .5) * 40); x.fill();
    let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${.25 + R() * .5})`; x.beginPath(); x.arc(R() * w, h * .66 + R() * h * .34, 3 + R() * 12, 0, 7); x.fill(); } });
  const p = curve([[.215, .02], [.25, .03], [r, .1], [r, .5], [r, .84], [.27, .9], [.235, .945]], 60), G = lathe(p, 72), uv = G.attributes.uv, P = G.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, P.getY(i) / H);
  g.add(new T.Mesh(G, phys({ map: tex, metalness: .45, roughness: .24, clearcoat: 1, clearcoatRoughness: .06 }))); g.add(new T.Mesh(lathe([[.235, .943], [.247, .958], [.24, .975], [.225, .965], [.215, .94], [0, .94]]), steel), new T.Mesh(lathe([[0, .035], [.19, .01], [.215, 0], [.22, .022]]), steel));
  const tab = new T.Group(); tab.position.set(0, .953, .03); const ring = new T.Mesh(new T.TorusGeometry(.045, .012, 8, 28), steel); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 1.3, 1); tab.add(ring, mesh(new T.CylinderGeometry(.03, .03, .012, 20), steel, 0, 0, -.06)); g.add(tab);
  let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 110, d = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), phys({ color: 0xffffff, roughness: .02, transparent: true, opacity: .55, clearcoat: 1, envMapIntensity: 2.5, depthWrite: false }), N), M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3();
  for (let i = 0; i < N; i++) { const a = R() * 6.283, y = .13 + R() * .7, q = .006 + R() * R() * .017; Q.setFromAxisAngle(V.set(0, 1, 0), a); M.compose(V.set(Math.sin(a) * r, y, Math.cos(a) * r), Q, S.set(q, q * (1.1 + R() * .5), q * .6)); d.setMatrixAt(i, M); } g.add(d); return { g, tick() {} };
}

function car() {
  const g = new T.Group(), body = new T.Group(), wheels = [], mats = { paint: phys({ color: 0x1f8fe0, metalness: .35, roughness: .28, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1 }), dark: phys({ color: 0x10182a, metalness: .5, roughness: .3, clearcoat: 1, clearcoatRoughness: .1 }), glass: phys({ color: 0x0a1424, metalness: .2, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.8 }), black: std({ color: 0x0c0e13, roughness: .6 }), chrome: steel, rim: std({ color: 0xcfd6de, metalness: 1, roughness: .25 }), rubber: std({ color: 0x111215, roughness: .85 }), pad: std({ color: 0xd9a441, roughness: .4, metalness: .5 }),
    head: std({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 1.3 }), brake: std({ color: 0xc01010, emissive: 0xff1a10, emissiveIntensity: .9 }), signal: std({ color: 0xff9a1a, emissive: 0xff7a00, emissiveIntensity: .4 }) };
  const k = 1.62 / 4.36; body.scale.setScalar(k); body.position.z = -.24 * k; g.add(body); let spin = 0;
  const ready = fetch('/assets/scene/car.bin').then(r => { if (!r.ok) throw Error('car ' + r.status); return r.arrayBuffer(); }).then(b => {
    const L = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), o = 4 + L, W = new T.Group();
    H.parts.forEach(p => { const q = new T.BufferGeometry(), pos = new Int16Array(b, o + p.p, p.n * 4), f = new Float32Array(p.n * 3); for (let i = 0; i < p.n; i++) for (let j = 0; j < 3; j++) f[i * 3 + j] = pos[i * 4 + j] / 32767 * H.s; q.setAttribute('position', new T.BufferAttribute(f, 3)); q.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(b, o + p.q, p.n * 4), 4), 3, 0, true)); q.setIndex(new T.BufferAttribute(new Uint16Array(b, o + p.x, p.i), 1)); (p.k[0] === 'w' ? W : body).add(new T.Mesh(q, mats[p.k.slice(2)])); });
    [[.98, 1.49, 0], [-.98, 1.48, 1], [.98, -1.31, 0], [-.98, -1.31, 1]].forEach(([x, z, f]) => { const a = new T.Group(), s = W.clone(); a.position.set(x, .38, z); a.rotation.y = f ? Math.PI : 0; a.add(s); body.add(a); wheels.push([s, f]); });
  });
  return { g, ready, tick(t, on, dt) { spin += dt * (on ? 7 : 1.2); wheels.forEach(([w, f]) => { w.rotation.x = f ? -spin : spin; }); } };
}

export const ORDER = ['oil', 'car', 'beer', 'liq', 'tob', 'drink'];
export function products() { const P = { oil: drum(), car: car(), beer: beer(), liq: spirit(), tob: smoke(), drink: can() }; P.oil.r = .35; P.car.r = .75; P.beer.r = -.35; P.liq.r = -.1; P.tob.r = -.35; P.drink.r = .3; return P; }
