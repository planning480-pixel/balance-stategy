// Rain, spray, smoke, fire, lightning, waterspouts, loot beacons, gun arcs.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { spriteAtlas } from './noise-tex.js';
import { sheet } from './geo.js';
import { rng, clamp, lerp, TAU } from './util.js';
const { Fn, If, float, vec2, vec3, vec4, uniform, texture, attribute, uv, positionLocal, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, mix, max, min, sin, cos, exp, abs, pow, mod, fract, floor, normalize, cross, dot, length, smoothstep, saturate, varying, instanceIndex, select, positionWorld, atan } = THREE.TSL;
const R = rng(1234);

export class FX {
  constructor(scene, sky, ocean, q) {
    this.scene = scene; this.sky = sky; this.oc = ocean; this.q = q; this.time = uniform(0); this.sun = ocean.u.sunCol; this.atlas = spriteAtlas(512); this.windV = uniform(new THREE.Vector3(0, 0, 0)); this.rain = uniform(0); this.px = uniform(0.0015); this.amb = uniform(new THREE.Vector3(1, 1, 1));
    this._particles(q.parts); this._rain(q.rain); this._bolts(); this._spouts(); this._beacons(48); this._arc(); this._balls(48);
  }
  // ---- particles: every quad is a closed-form trajectory, so the CPU only writes at spawn time ----------------------
  _particles(N) {
    this.N = N; this.pi = 0; const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv; g.instanceCount = N;
    const A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = { p: A('iP'), v: A('iV'), a: A('iA'), c: A('iC') }; for (let i = 0; i < N; i++) this.a.p.array[i * 4 + 3] = -1e3;
    const m = new THREE.NodeMaterial(); m.fog = false; m.transparent = true; m.depthWrite = false; m.premultipliedAlpha = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendEquation = THREE.AddEquation; m.side = THREE.DoubleSide;
    const iP = attribute('iP', 'vec4'), iV = attribute('iV', 'vec4'), iA = attribute('iA', 'vec4'), iC = attribute('iC', 'vec4');   // iA: size0, size1, sprite, gravity
    const vK = varying(vec4(0), 'vK'), vC = varying(vec4(0), 'vC'), vD = varying(vec3(0), 'vD');
    m.vertexNode = Fn(() => {
      const age = this.time.sub(iP.w).toVar(), t = age.div(iV.w).toVar(), alive = age.greaterThanEqual(0).and(t.lessThan(1)), dr = float(1).sub(exp(age.mul(-1.1))).div(1.1).toVar();
      const w = iP.xyz.add(iV.xyz.mul(dr)).add(vec3(0, iA.w.mul(-0.5), 0).mul(age.mul(age))).add(this.windV.mul(age.sub(dr)).mul(select(iA.w.greaterThan(2), 0.25, 0.8))).toVar();
      const s = mix(iA.x, iA.y, float(1).sub(pow(float(1).sub(saturate(t)), 2))).toVar(), seed = fract(iP.x.mul(3.17).add(iP.z.mul(7.31)).add(iP.w.mul(13.1))).toVar(), an = seed.mul(TAU).add(age.mul(seed.sub(0.5)).mul(1.2)).toVar(), c = cos(an), sn = sin(an), l = positionLocal.xy.mul(s).toVar();
      const v = cameraViewMatrix.mul(vec4(w, 1)).toVar(); v.xy.addAssign(vec2(l.x.mul(c).sub(l.y.mul(sn)), l.x.mul(sn).add(l.y.mul(c)))); vK.assign(vec4(uv(), t, iA.z)); vC.assign(iC); vD.assign(w.sub(cameraPosition));
      return select(alive, cameraProjectionMatrix.mul(v), vec4(0, 0, 2, 1));
    })();
    m.fragmentNode = Fn(() => {
      const spr = floor(vK.w.add(0.5)), cell = vec2(mod(spr, 2), floor(spr.div(2))), t = vK.z, tx = texture(this.atlas, vK.xy.mul(0.96).add(0.02).add(cell).mul(0.5)).toVar(), em = smoothstep(2.5, 3, vK.w).toVar();
      const fade = smoothstep(0, 0.06, t).mul(pow(float(1).sub(t), 1.3)), a = tx.a.mul(vC.w).mul(fade).toVar();
      const lit = vC.rgb.mul(tx.r).mul(this.amb.mul(0.95).add(this.sun.mul(0.13)).add(this.sky.uFlashCol.mul(this.sky.uFlash.z).mul(0.4))), d = length(vD), hz = this.sky.hazeAmount(d, 5);
      const col = mix(lit, vC.rgb.mul(mix(vec3(1), vec3(1, 0.32, 0.08), t)), em), o = mix(col, this.sky.hazeColor(vD.div(d)), hz.mul(em.oneMinus()));
      return vec4(o.mul(a), a.mul(em.mul(0.85).oneMinus()));
    })();
    const o = this.pm = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 60; this.scene.add(o); this.dirty = [N, -1];
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1, sprite, grav, r, g, b, a) {
    const i = this.pi, k = i * 4, A = this.a; this.pi = (i + 1) % this.N; A.p.array.set([x, y, z, this.time.value], k); A.v.array.set([vx, vy, vz, life], k); A.a.array.set([s0, s1, sprite, grav], k); A.c.array.set([r, g, b, a], k); this.touched = true;
  }
  splash(x, y, z, k = 1, dir = [0, 0]) { const n = Math.round(10 * Math.min(k, 2.4) * this.q.fx); for (let i = 0; i < n; i++) { const a = R() * TAU, s = R.range(0.6, 3.2) * k; this.spawn(x + Math.cos(a) * k * 0.4, y, z + Math.sin(a) * k * 0.4, Math.cos(a) * s + dir[0], R.range(3.5, 9.5) * Math.sqrt(k), Math.sin(a) * s + dir[1], R.range(0.9, 1.7), R.range(0.7, 1.4) * k, R.range(2.2, 4.4) * k, i % 3 ? 1 : 2, 9.8, 0.95, 0.98, 1, R.range(0.35, 0.8)); } }
  spray(x, y, z, vx, vy, vz, k) { this.spawn(x + R.range(-0.5, 0.5), y, z + R.range(-0.5, 0.5), vx + R.range(-1.6, 1.6), vy * R.range(0.6, 1.25), vz + R.range(-1.6, 1.6), R.range(0.7, 1.6), 0.6 * k, R.range(2.2, 4.6) * k, R() < 0.65 ? 1 : 2, 9.8, 0.94, 0.98, 1, R.range(0.25, 0.6)); }
  smoke(x, y, z, vx, vy, vz, k = 1, dark = 0.8, life = 2.6) { this.spawn(x, y, z, vx, vy, vz, life * R.range(0.7, 1.3), 0.7 * k, R.range(3.2, 5.6) * k, 0, -0.5, dark, dark * 0.98, dark * 0.95, R.range(0.35, 0.65)); }
  fire(x, y, z, k = 1) { this.spawn(x + R.range(-0.4, 0.4) * k, y, z + R.range(-0.4, 0.4) * k, R.range(-0.4, 0.4), R.range(1.6, 3.4), R.range(-0.4, 0.4), R.range(0.45, 1.0), 2.3 * k, 0.7 * k, 3, -1.5, 13, 5.2, 1.3, 0.75); if (R() < 0.35) this.smoke(x, y + 1, z, R.range(-0.5, 0.5), 3, R.range(-0.5, 0.5), 0.9 * k, 0.12, 3); }
  muzzle(x, y, z, dx, dz) { for (let i = 0; i < 3; i++) this.spawn(x + dx * i * 0.6, y, z + dz * i * 0.6, dx * 6, 0.3, dz * 6, 0.12, 1.8 - i * 0.3, 2.6, 3, 0, 60, 34, 12, 0.9); for (let i = 0; i < 7 * this.q.fx; i++) this.smoke(x + dx * R() * 1.6, y + R.range(-0.2, 0.3), z + dz * R() * 1.6, dx * R.range(4, 15) + R.range(-1, 1), R.range(0, 1.5), dz * R.range(4, 15) + R.range(-1, 1), R.range(0.7, 1.2), 0.86, 2.4); }
  hit(x, y, z, k = 1) { this.spawn(x, y, z, 0, 0.5, 0, 0.16, 2.5 * k, 4 * k, 3, 0, 40, 22, 8, 0.9); for (let i = 0; i < 9 * this.q.fx; i++) { this.spawn(x, y, z, R.range(-7, 7), R.range(2, 10), R.range(-7, 7), R.range(0.7, 1.5), 0.32, 0.22, 2, 12, 0.35, 0.22, 0.12, 1); if (i < 5) this.smoke(x, y, z, R.range(-2, 2), R.range(1, 3), R.range(-2, 2), 0.9 * k, 0.3, 2.2); } }
  burst(x, y, z, c, n = 14) { for (let i = 0; i < n; i++) { const a = R() * TAU; this.spawn(x, y, z, Math.cos(a) * R.range(1, 4), R.range(3, 8), Math.sin(a) * R.range(1, 4), R.range(0.6, 1.2), 0.55, 0.12, 3, 7, c[0], c[1], c[2], 1); } }

  // ---- rain ---------------------------------------------------------------------------------------------------------------------
  _rain(N) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv; g.instanceCount = N; const s = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) s[i] = R(); g.setAttribute('iR', new THREE.InstancedBufferAttribute(s, 4));
    const m = new THREE.NodeMaterial(); m.fog = false; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; m.blending = THREE.NormalBlending; const r = attribute('iR', 'vec4'), vA = varying(float(0), 'vA'), B = vec3(44, 30, 44), D = varying(vec3(0), 'vRd');
    m.vertexNode = Fn(() => {
      const near = r.w, box = B.mul(mix(0.42, 1.0, near)), vel = vec3(this.windV.x.mul(0.85), float(-23).sub(r.w.mul(7)), this.windV.z.mul(0.85)).toVar(), p = r.xyz.mul(box).add(vel.mul(this.time)).toVar(); const rel = mod(p.sub(cameraPosition).add(box.mul(0.5)), box).sub(box.mul(0.5)).toVar(), w = cameraPosition.add(rel).toVar();
      const dir = normalize(vel), side = normalize(cross(dir, normalize(rel.add(vec3(0.001))))), len = mix(0.75, 1.5, near), ds = length(rel), w0 = mix(0.009, 0.018, near), wd = max(w0, ds.mul(this.px).mul(1.15)).toVar(), q = w.add(dir.mul(positionLocal.y.mul(len))).add(side.mul(positionLocal.x.mul(wd))); vA.assign(smoothstep(1.2, 4, length(rel)).mul(smoothstep(22, 14, length(rel))).mul(min(1, w0.div(wd).mul(1.5)))); D.assign(rel);
      return select(float(instanceIndex).div(N).lessThan(this.rain), cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(q, 1))), vec4(0, 0, 2, 1));
    })();
    m.fragmentNode = Fn(() => { const e = uv(), a = smoothstep(0, 0.35, e.y).mul(smoothstep(1, 0.65, e.y)).mul(float(1).sub(abs(e.x.sub(0.5)).mul(1.6))).mul(vA).mul(0.42); return vec4(this.amb.mul(1.35).add(this.sun.mul(0.03)).add(this.sky.uFlashCol.mul(this.sky.uFlash.z).mul(1.2)), a); })();
    const o = this.rm = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 70; this.scene.add(o);
  }

  // ---- lightning ----------------------------------------------------------------------------------------------------------------
  _bolts() {
    this.bolts = []; const m = this.bm = new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); this.boltI = uniform(0); m.colorNode = vec4(vec3(0.75, 0.86, 1.0).mul(attribute('bI', 'float')).mul(this.boltI).mul(smoothstep(0.5, 0.1, abs(uv().x.sub(0.5)))), 1);
    for (let i = 0; i < 2; i++) { const g = new THREE.BufferGeometry(), n = 900; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('bI', new THREE.BufferAttribute(new Float32Array(n), 1)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 55; this.scene.add(o); this.bolts.push(o); } this.bt = 9;
  }
  strike(x, y, z, cam, power = 1) { // draws a forked bolt that ends at x,y,z
    const o = this.bolts[this.bk = (this.bk ?? 0) ^ 1], P = o.geometry.attributes.position, U = o.geometry.attributes.uv, I = o.geometry.attributes.bI; let n = 0; const dist = Math.hypot(x - cam.x, z - cam.z), wd = clamp(dist * 0.0042, 0.35, 5), sx = -(z - cam.z) / dist, sz = (x - cam.x) / dist;
    const seg = (a, b, w, k) => { if (n + 6 > P.count) return; const q = [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]; for (const [p, s] of q) { P.setXYZ(n, p[0] + sx * w * s, p[1], p[2] + sz * w * s); U.setXY(n, s * 0.5 + 0.5, 0); I.setX(n, k); n++; } };
    const path = (a, b, rough, w, k, depth) => { const pts = [a, b]; for (let it = 0, r = rough; it < (depth ? 4 : 5); it++, r *= 0.52) for (let i = pts.length - 1; i > 0; i--) { const p = pts[i - 1], q = pts[i]; pts.splice(i, 0, [(p[0] + q[0]) / 2 + R.range(-r, r), (p[1] + q[1]) / 2 + R.range(-r, r) * 0.3, (p[2] + q[2]) / 2 + R.range(-r, r)]); } for (let i = 1; i < pts.length; i++) { seg(pts[i - 1], pts[i], w, k); if (!depth && R() < 0.16 && i > 3) path(pts[i], [pts[i][0] + R.range(-90, 90), pts[i][1] - R.range(50, 160), pts[i][2] + R.range(-90, 90)], rough * 0.34, w * 0.5, k * 0.35, 1); } };
    path([x + R.range(-130, 130), y + 520, z + R.range(-130, 130)], [x, y, z], 62, wd, 1, 0); for (let i = n; i < P.count; i++) P.setXYZ(i, 0, -1e4, 0); P.needsUpdate = U.needsUpdate = I.needsUpdate = true; o.visible = true; this.bt = 0; this.bp = power; this.flash(x - cam.x, z - cam.z, power * clamp(520 / (dist + 160), 0.35, 1.7));
  }
  flash(dx, dz, p) { this.sky.uFlash.value.set(dx, dz, p, 0); this.fl = { t: 0, p }; }

  // ---- waterspouts --------------------------------------------------------------------------------------------------------------
  _spouts() {
    const g = sheet(40, 60, (u, v) => [new THREE.Vector3(Math.cos(u * TAU), v, Math.sin(u * TAU)), u, v]), m = new THREE.NodeMaterial(); m.fog = false; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; const op = THREE.TSL.userData('op', 'float'), vP = varying(vec3(0), 'vSp'), vUv = varying(vec2(0), 'vSu'), vF = varying(float(0), 'vSf');
    m.vertexNode = Fn(() => { const p = positionLocal, h = p.y.mul(230).toVar(), r = float(2.2).add(pow(p.y, 2.1).mul(46)).add(exp(h.mul(-0.22)).mul(4.5)).mul(op.mul(0.5).add(0.5)).toVar(), sw = vec2(sin(this.time.mul(0.7).add(h.mul(0.017))), cos(this.time.mul(0.53).add(h.mul(0.021)))).mul(h.mul(0.075)); const c = THREE.TSL.modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz, w = c.add(vec3(p.x.mul(r).add(sw.x), h, p.z.mul(r).add(sw.y))).toVar(); const nn = normalize(vec3(p.x, 0, p.z)); vF.assign(abs(dot(nn, normalize(cameraPosition.sub(w).mul(vec3(1, 0, 1)))))); vP.assign(w); vUv.assign(uv()); return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(w, 1))); })();
    m.fragmentNode = Fn(() => { const a = vUv.x.add(vUv.y.mul(1.6)).sub(this.time.mul(0.55)), n = texture(this.atlas, vec2(0.25, 0.25)).r.mul(0), d = texture(this.sky.detail, vec2(a.mul(2), vUv.y.mul(5).sub(this.time.mul(0.35)))), d2 = texture(this.sky.detail, vec2(a.mul(5).add(0.3), vUv.y.mul(11).sub(this.time.mul(0.9)))); const k = d.b.mul(0.6).add(d2.g.mul(0.55)).add(n), al = smoothstep(0.32, 0.85, k).mul(0.75).add(0.16).mul(smoothstep(0.0, 0.45, vF)).mul(smoothstep(1.0, 0.72, vUv.y)).mul(op), v = vP.sub(cameraPosition), ds = length(v); const col = this.amb.mul(mix(0.24, 0.75, k)).add(this.sky.uFlashCol.mul(this.sky.uFlash.z).mul(0.5)); return vec4(mix(col, this.sky.hazeColor(v.div(ds)), this.sky.hazeAmount(ds, 20)), al); })();
    this.spouts = [0, 1].map(() => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 56; o.userData.op = 0; this.scene.add(o); return o; });
  }

  // ---- light pillars over loot, so it can be read in heavy seas -------------------------------------------------------
  _beacons(N) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv; g.instanceCount = 0; const p = this.bcP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), c = this.bcC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); p.setUsage(THREE.DynamicDrawUsage); c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', p); g.setAttribute('iC', c);
    const m = new THREE.NodeMaterial(); m.fog = false; m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; m.side = THREE.DoubleSide; const iP = attribute('iP', 'vec4'), vC = varying(vec4(0), 'vBc'); m.vertexNode = Fn(() => { const w = iP.xyz.toVar(), to = cameraPosition.sub(w).toVar(), s = normalize(vec3(to.z, 0, to.x.negate())), d = length(to), wd = max(float(0.55), d.mul(0.0055)).mul(iP.w); w.addAssign(s.mul(positionLocal.x.mul(wd).mul(2))); w.y.addAssign(positionLocal.y.add(0.5).mul(float(11).add(d.mul(0.03))).add(0.4)); vC.assign(attribute('iC', 'vec4')); return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(w, 1))); })();
    m.fragmentNode = Fn(() => { const e = uv(), a = exp(abs(e.x.sub(0.5)).mul(-11)).mul(pow(max(float(1).sub(e.y), 0), 1.6)).mul(smoothstep(0, 0.05, e.y)); return vec4(vC.rgb.mul(a).mul(vC.w).mul(sin(this.time.mul(3)).mul(0.15).add(0.85)), 1); })(); const o = this.bc = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 58; this.scene.add(o); this.bcN = N; this.bcn = 0;
  }
  beacon(x, y, z, c, k = 1) { const i = this.bcn; if (i >= this.bcN) return; this.bcP.array.set([x, y, z, 1], i * 4); this.bcC.array.set([c[0], c[1], c[2], k], i * 4); this.bcn++; }

  // ---- gun arc dots and cannon balls -----------------------------------------------------------------------------------------
  _arc() { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }); this.arcCol = uniform(new THREE.Vector3(1, 1, 1)); m.colorNode = vec4(this.arcCol, 0.9); this.arc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), m, 30); this.arc.count = 0; this.arc.frustumCulled = false; this.arc.renderOrder = 65; const rg = new THREE.RingGeometry(0.86, 1, 40); rg.rotateX(-Math.PI / 2); const rm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide }); rm.colorNode = vec4(this.arcCol, 0.75); this.ring = new THREE.Mesh(rg, rm); this.ring.visible = false; this.ring.renderOrder = 66; this.scene.add(this.arc, this.ring); }
  _balls(N) { this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshStandardNodeMaterial({ color: 0x1c1b1a, roughness: 0.4, metalness: 0.7 }), N); this.balls.count = 0; this.balls.frustumCulled = false; this.scene.add(this.balls); }

  update(dt, cam, W) {
    this.time.value += dt; this.rain.value = W.rain * (this.rainMax ?? 1); this.windV.value.set(W.wx, 0, W.wz); this.rm.visible = W.rain > 0.01; if (this.touched) { for (const k in this.a) this.a[k].needsUpdate = true; this.touched = false; }
    this.bc.geometry.instanceCount = this.bcn; this.bc.visible = this.bcn > 0; if (this.bcn) { this.bcP.needsUpdate = this.bcC.needsUpdate = true; } this.bcn = 0;
    this.bt += dt; const f = this.bt < 0.34 ? (this.bt < 0.07 ? 1 : this.bt < 0.11 ? 0.25 : this.bt < 0.17 ? 0.9 : Math.max(0, 1 - (this.bt - 0.17) / 0.17) * 0.7) : 0; this.boltI.value = f * 60 * (this.bp ?? 1); if (!f) this.bolts.forEach((b) => (b.visible = false));
    if (this.fl) { const q = this.fl; q.t += dt; const e = q.t < 0.05 ? 1 : q.t < 0.1 ? 0.35 : q.t < 0.18 ? 0.95 : Math.exp(-(q.t - 0.18) * 7); this.sky.uFlash.value.z = q.p * e * (W.flashGain ?? 1); if (q.t > 1.2) { this.fl = null; this.sky.uFlash.value.z = 0; } }
  }
}
