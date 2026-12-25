// The sea surface: camera-following geo-morphing grid, displaced by the FFT cascades, plus rogue waves,
// whirlpools, an interactive wake field and a physically based water shader.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { pow, sqrt, sq, finite } from './tslx.js';
import { SIZES } from './spectrum.js';
import { OceanFFT } from './ocean-fft.js';
import { foamTexture } from './noise-tex.js';
import { clamp, TAU } from './util.js';
const { Fn, If, Loop, Discard, float, int, vec2, vec3, vec4, uniform, uniformArray, texture, screenCoordinate, positionWorld, cameraPosition, mix, max, min, abs, exp, sin, cos, atan, dot, normalize, saturate, smoothstep, fract, floor, length, varying, reflect, select, attribute, mod, clamp: tclamp, outputStruct } = THREE.TSL;

export const ROGUES = 3, WHIRLS = 2, HULLS = 4, OILS = 6, ISLES = 8, EMIT = 28;

// the same outline is used to loft the hulls and to cut the water out of them
export const beamAt = (t, stern) => t > 0 ? Math.pow(Math.max(1 - Math.pow(t, 2.4), 0), 0.78) : 1 - stern * Math.pow(-t, 2.6);

export class Ocean {
  constructor(renderer, spectrum, sky, q) {
    this.r = renderer; this.spec = spectrum; this.sky = sky; this.q = q; this.fft = new OceanFFT(renderer, spectrum, { aniso: q.aniso });
    const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
    this.rogue = v4(ROGUES); this.rogueP = v4(ROGUES); this.whirl = v4(WHIRLS); this.hullA = v4(HULLS); this.hullB = v4(HULLS); this.hullC = v4(HULLS); this.oil = v4(OILS); this.isle = v4(ISLES); this.em0 = v4(EMIT); this.em1 = v4(EMIT);
    this.whirl.forEach((w) => w.set(0, 1e6, 10, 0)); this.hullB.forEach((h) => h.set(1, 1, 0, 0)); this.hullA.forEach((h) => h.set(1e6, 1e6, 1, 0)); this.oil.forEach((o) => o.set(1e6, 1e6, 1, 0)); this.isle.forEach((o) => o.set(1e6, 1e6, 1, 0)); this.rogueP.forEach((o) => o.set(0, 10, 100, 0));
    const ua = (a) => uniformArray(a, 'vec4');
    this.u = { rogue: ua(this.rogue), rogueP: ua(this.rogueP), whirl: ua(this.whirl), hullA: ua(this.hullA), hullB: ua(this.hullB), hullC: ua(this.hullC), oil: ua(this.oil), isle: ua(this.isle), em0: ua(this.em0), em1: ua(this.em1),
      cam: uniform(new THREE.Vector2()), time: uniform(0), deep: uniform(new THREE.Vector3(0.0, 0.05, 0.09)), scat: uniform(new THREE.Vector3(0.02, 0.24, 0.26)), shallow: uniform(new THREE.Vector3(0.05, 0.55, 0.52)), sunDir: uniform(new THREE.Vector3(0, 1, 0)), sunCol: uniform(new THREE.Vector3(1, 1, 1)), rain: uniform(0), cut: uniform(99), foamAmt: uniform(1), variance: uniform(0.02), wakeO: uniform(new THREE.Vector2()), wakeShift: uniform(new THREE.Vector2()), dt: uniform(0.016), waveH: uniform(1), lamp: uniform(new THREE.Vector4(0, 0, 0, 0)), lampCol: uniform(new THREE.Vector3(1, 0.6, 0.25)), glow: uniform(new THREE.Vector3(0, 0, 0)) };
    this.foamTex = foamTexture(512);
    this._wake(); this._mesh();
  }

  // ---- interactive wake field: a small 2D wave equation + foam that follows the ship ----------------------
  _wake() {
    const S = this.WS = this.q.wake, D = this.WD = 208, U = this.u;
    const mk = () => new THREE.RenderTarget(S, S, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false });
    this.wrt = [mk(), mk()]; this.wPrev = texture(this.wrt[0].texture); this.wake = texture(this.wrt[1].texture); this.wi = 0; this.wOrg = new THREE.Vector2(1e9, 0);
    const dx = D / S, m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending;
    m.fragmentNode = Fn(() => {
      const p = screenCoordinate.xy.toVar(), at = (ox, oy) => this.wPrev.sample(p.add(U.wakeShift).add(vec2(ox, oy)).div(S)).level(0);
      const c = at(0, 0).toVar(), l = at(-1, 0), r = at(1, 0), t = at(0, -1), b = at(0, 1), sum = l.add(r).add(t).add(b).toVar();
      const v = c.g.add(sum.r.sub(c.r.mul(4)).mul(U.dt).mul(30 / (dx * dx))).mul(exp(U.dt.mul(-0.75))).toVar(), h = c.r.toVar();
      const f = mix(c.b, sum.b.mul(0.25), saturate(U.dt.mul(1.4))).mul(exp(U.dt.mul(-0.17))).sub(U.dt.mul(0.006)).max(0).toVar();
      const w = p.sub(S / 2).mul(dx).add(U.wakeO).toVar();
      Loop(EMIT, ({ i }) => {
        const e = U.em0.element(i).toVar(), g = U.em1.element(i).toVar();
        If(e.z.greaterThan(0.01), () => { const q = length(w.sub(e.xy)).div(e.z).toVar(); const k = exp(q.mul(q).mul(-1.8)); v.addAssign(k.mul(e.w).mul(U.dt)); f.assign(max(f, k.mul(g.x))); });
      });
      h.addAssign(v.mul(U.dt)); h.mulAssign(exp(U.dt.mul(-0.35)));
      const ed = smoothstep(0, 0.06, min(p.x, min(p.y, min(float(S).sub(p.x), float(S).sub(p.y)))).div(S));
      return finite(vec4(tclamp(h, -3, 3).mul(ed), tclamp(v, -20, 20).mul(ed), min(f, 1.4).mul(ed), 1));
    })();
    this.wq = new THREE.QuadMesh(m); this.nEm = 0;
  }
  emit(x, z, r, push, foam) { if (this.nEm >= EMIT) return; this.em0[this.nEm].set(x, z, r, push); this.em1[this.nEm].set(foam, 0, 0, 0); this.nEm++; }

  // ---- geometry ----------------------------------------------------------------------------------------------
  _grid() {
    const M = this.q.grid, h = M / 2, pos = [], idx = []; this.levels = 9;
    for (let l = 0; l < this.levels; l++) {
      const base = pos.length / 3; for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) pos.push(i, l, j);
      const s = M + 1, q = M / 4;
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const a = i - h, b = j - h; if (l > 0 && a >= -q + 1 && a < q && b >= -q + 1 && b < q) continue; const v = base + j * s + i; if ((i + j) & 1) idx.push(v, v + s, v + 1, v + 1, v + s, v + s + 1); else idx.push(v, v + s, v + s + 1, v, v + s + 1, v + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }

  _rogueH(i, x) { // displaced height + slope of a travelling wall of water
    const U = this.u, a = U.rogue.element(i), p = U.rogueP.element(i), d = x.sub(a.xy).toVar(), s = dot(d, a.zw).toVar(), l = d.x.mul(a.w.negate()).add(d.y.mul(a.z)).div(p.z), w = select(s.greaterThan(0), p.y.mul(0.62), p.y.mul(1.25)).toVar();
    const e = exp(sq(s.div(w)).negate()).mul(exp(sq(sq(l)).negate())).mul(p.x).toVar(); return { h: e, ds: e.mul(-2).mul(s).div(w.mul(w)), dir: a.zw, s, w };
  }

  _mesh() {
    const { q, u: U, sky, fft } = this, C0 = q.cell, M = q.grid, geo = this._grid(), m = new THREE.MeshBasicNodeMaterial({ fog: false, toneMapped: false }); this.mat = m;
    const maps = fft.maps, hq = q.level > 0;
    const vX0 = varying(vec2(0), 'vX0');
    m.positionNode = Fn(() => {
      const a = attribute('position', 'vec3').toVar(), c = float(C0).mul(pow(2, a.y)).toVar(), c2 = c.mul(2), snap = floor(U.cam.div(c2)).mul(c2).toVar(), g = a.xz.toVar();
      const w = g.mul(c).add(snap).toVar(), ext = c.mul(M / 2), dd = abs(w.sub(U.cam)), k = smoothstep(0.62, 0.90, max(dd.x, dd.y).div(ext));
      w.subAssign(fract(g.mul(0.5)).mul(2).mul(c).mul(k));       // morph onto the next coarser grid
      vX0.assign(w); const dist = length(w.sub(U.cam)).toVar();
      const p = vec3(w.x, 0, w.y).toVar();
      const f0 = smoothstep(4200, 1800, dist), f1 = smoothstep(q.grid * 1.9, q.grid * 0.8, dist);
      p.addAssign(maps[0].disp.sample(w.div(SIZES[0])).level(0).xyz.mul(f0)); p.addAssign(maps[1].disp.sample(w.div(SIZES[1])).level(0).xyz.mul(f1));
      if (hq) p.addAssign(maps[2].disp.sample(w.div(SIZES[2])).level(0).xyz.mul(smoothstep(34, 14, dist)));
      Loop(ROGUES, ({ i }) => { If(U.rogueP.element(i).x.greaterThan(0.01), () => { const r = this._rogueH(i, p.xz); p.y.addAssign(r.h); p.xz.addAssign(r.dir.mul(r.h.mul(0.34).mul(exp(sq(r.s.div(r.w).sub(0.2)).negate())))); }); });
      Loop(WHIRLS, ({ i }) => { const v = U.whirl.element(i).toVar(); If(v.w.greaterThan(0.01), () => { const r2 = p.xz.sub(v.xy).div(v.z).toVar(), rr = dot(r2, r2); p.y.subAssign(v.w.mul(exp(rr.mul(-2.6))).add(v.w.mul(0.35).mul(exp(rr.mul(-0.7))))); }); });
      const wu = p.xz.sub(U.wakeO).div(this.WD).add(0.5); p.y.addAssign(this.wake.sample(wu).level(0).r.mul(smoothstep(105, 70, max(abs(p.x.sub(U.wakeO.x)), abs(p.z.sub(U.wakeO.y))))).mul(smoothstep(90, 50, dist)));
      return p;
    })();
    m.receivedShadowPositionNode = positionWorld;
    m.colorNode = this._shade(vX0);
    const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 10; o.castShadow = false; this.mesh = o;
  }

  _shade(vX0) {
    const { u: U, sky, fft, q } = this, maps = fft.maps, hq = q.level > 0, vhq = q.level > 1;
    return Fn(() => {
      const P = positionWorld.toVar(), X = vX0.toVar(), toC = cameraPosition.sub(P).toVar(), dist = length(toC).toVar(), V = toC.div(dist).toVar();
      // --- cut the water out of the hulls, and find the distance to them for bow foam and contact shade
      const hullD = float(1e3).toVar(), hullSpd = float(0).toVar(), hullT = float(0).toVar();
      Loop(HULLS, ({ i }) => {
        const a = U.hullA.element(i).toVar(), b = U.hullB.element(i).toVar(), c = U.hullC.element(i).toVar(), d = P.xz.sub(a.xy).toVar();
        If(dot(d, d).lessThan(b.x.mul(b.x).mul(2.0)), () => {
          const lx = d.x.mul(a.z).sub(d.y.mul(a.w)).toVar(), lz = d.x.mul(a.w).add(d.y.mul(a.z)).toVar(), t = tclamp(lz.div(b.x), -1, 1).toVar();   // lz: + toward the bow
          const w = select(t.greaterThan(0), pow(max(float(1).sub(pow(max(t, 1e-3), 2.4)), 0), 0.78), float(1).sub(b.z.mul(pow(max(t.negate(), 1e-3), 2.6)))).mul(b.y).toVar();
          const side = abs(lx).sub(w).toVar(), end = abs(lz).sub(b.x), sd = max(side, end).toVar(), deck = c.x.add(c.y.mul(lx)).add(c.z.mul(lz)).add(t.mul(t).mul(c.w));
          If(sd.lessThan(-0.10).and(P.y.greaterThan(deck.sub(0.55))).and(P.y.lessThan(deck.add(U.cut))), () => { Discard(); });
          If(sd.lessThan(hullD), () => { hullD.assign(sd); hullSpd.assign(b.w); hullT.assign(t); });
        });
      });
      // --- slope of the surface from every wave source
      const d0 = maps[0].der.sample(X.div(SIZES[0])).toVar(), d1 = maps[1].der.sample(X.div(SIZES[1])).toVar(), d2 = maps[2].der.sample(X.div(SIZES[2])).toVar();
      const farD = exp(dist.mul(-1 / 520)).toVar(), d = d0.add(d1).add(d2.mul(mix(0.35, 1.0, farD))).toVar();
      const sl = d.xy.div(max(vec2(d.z, d.w).add(1), 0.35)).toVar();
      const crest = float(0).toVar(), spin = float(0).toVar();
      Loop(ROGUES, ({ i }) => { If(U.rogueP.element(i).x.greaterThan(0.01), () => { const r = this._rogueH(i, P.xz); sl.addAssign(r.dir.mul(r.ds)); crest.assign(max(crest, smoothstep(-0.22, 0.10, r.s.div(r.w)).mul(smoothstep(0.62, 0.16, r.s.div(r.w))).mul(min(r.h.mul(0.115), 0.93)))); }); });
      Loop(WHIRLS, ({ i }) => { const v = U.whirl.element(i).toVar(); If(v.w.greaterThan(0.01), () => {
        const r = P.xz.sub(v.xy).div(v.z).toVar(), rr = dot(r, r).toVar(), g = v.w.mul(5.2).mul(exp(rr.mul(-2.6))).add(v.w.mul(0.49).mul(exp(rr.mul(-0.7)))).div(v.z); sl.addAssign(r.mul(g));
        const an = atan(r.y, r.x), rl = sqrt(rr).toVar(), arms = sin(an.mul(4).add(rl.mul(9)).sub(U.time.mul(3.4))).mul(0.5).add(0.5), k = min(v.w.mul(0.25), 1); spin.assign(max(spin, pow(arms, 1.5).mul(0.9).mul(smoothstep(1.7, 0.5, rl)).add(exp(sq(rl.sub(0.62).mul(5)).negate()).mul(0.45)).mul(smoothstep(0.10, 0.3, rl)).mul(k))); sl.addAssign(vec2(r.y.negate(), r.x).mul(arms.mul(0.30).mul(smoothstep(1.6, 0.4, rl)))); }); });
      const wu = P.xz.sub(U.wakeO).div(this.WD).add(0.5).toVar(), inW = smoothstep(104, 88, max(abs(P.x.sub(U.wakeO.x)), abs(P.z.sub(U.wakeO.y)))).toVar(), e = 1 / this.WS;
      const wk = this.wake.sample(wu).level(0).toVar(), wx = this.wake.sample(wu.add(vec2(e, 0))).level(0).r, wz = this.wake.sample(wu.add(vec2(0, e))).level(0).r;
      sl.addAssign(vec2(wx.sub(wk.r), wz.sub(wk.r)).mul(this.WS / this.WD).mul(inW));
      const foamWake = wk.b.mul(inW).toVar();
      // --- raindrop rings close to the camera
      if (hq) If(U.rain.greaterThan(0.02).and(dist.lessThan(70)), () => {
        const fade = smoothstep(70, 12, dist).mul(U.rain).toVar();
        for (const [s, o] of [[1.35, 0], [2.3, 17.3]]) {
          const g = P.xz.mul(s).add(o).toVar(), id = floor(g).toVar(), h = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5453)).toVar(), h2 = fract(h.mul(57.31)), ph = fract(U.time.mul(1.5).add(h.mul(7.0))).toVar();
          const c = fract(g).sub(vec2(h.mul(0.4).add(0.3), h2.mul(0.4).add(0.3))).toVar(), rl = max(length(c), 1e-3).toVar(), x = rl.sub(ph.mul(0.3)).mul(34).toVar(), ring = sin(x).mul(exp(x.mul(x).mul(-0.10))).mul(float(1).sub(ph)).mul(smoothstep(0.32, 0.25, rl));
          sl.addAssign(c.div(rl).mul(ring).mul(fade).mul(0.42));
        }
      });
      const N = normalize(vec3(sl.x.negate(), 1, sl.y.negate())).toVar();
      const nv0 = dot(N, V).toVar(); N.assign(normalize(N.add(V.mul(max(float(0.03).sub(nv0), 0).mul(1.02))))); const NoV = max(dot(N, V), 0.02).toVar();
      // --- roughness: the slopes that mip-mapping averages away come back as gloss loss
      const lost = U.variance.mul(float(1).sub(exp(dist.mul(-1 / 260)))).toVar(), a2 = float(0.0016).add(lost.mul(1.7)).add(U.rain.mul(0.010)).toVar(), alpha = sqrt(a2).toVar();
      // --- oil slicks
      const oilA = float(0).toVar(), burn = float(0).toVar();
      Loop(OILS, ({ i }) => { const o = U.oil.element(i).toVar(); If(o.w.greaterThan(0.01), () => { const r = length(P.xz.sub(o.xy)).div(o.z); const m = smoothstep(1.0, 0.55, r.add(texture(this.foamTex, P.xz.mul(0.016)).b.sub(0.5).mul(0.7))).toVar(); oilA.assign(max(oilA, m.mul(min(o.w, 1)))); burn.assign(max(burn, m.mul(max(o.w.sub(1), 0)))); }); });
      N.assign(normalize(mix(N, vec3(0, 1, 0), oilA.mul(0.55))));
      // --- reflection of the live sky
      const R = reflect(V.negate(), N).toVar(); R.y.assign(max(abs(R.y), 0.012)); R.assign(normalize(R.add(vec3(0, alpha.mul(0.35), 0))));
      const Fr = float(0.02).add(float(0.98).mul(pow(float(1).sub(NoV), 5).div(float(1).add(alpha.mul(4.2))))).toVar(), refl = sky.sample(R, alpha.mul(8).add(0.35)).toVar();
      refl.addAssign(sky.uFlashCol.mul(sky.uFlash.z).mul(0.35));
      // --- shadow of ships and islands on the water
      const sh = this.shadowNode ? this.shadowNode : float(1), sunC = U.sunCol.mul(sh).toVar();
      const L = U.sunDir, Hh = normalize(L.add(V)), NoH = max(dot(N, Hh), 0), NoL = max(dot(N, L), 0).toVar(), aS = a2.add(0.0009).toVar(), dn = NoH.mul(NoH).mul(aS.sub(1)).add(1);
      const D = aS.div(dn.mul(dn).mul(Math.PI)), VoH = max(dot(V, Hh), 0), spec = D.mul(0.25).mul(float(0.02).add(float(0.98).mul(pow(float(1).sub(VoH), 5)))).div(max(max(NoL, NoV), 0.08)).mul(smoothstep(0, 0.05, NoL)).toVar();
      // --- light that comes back out of the water: deep colour, crest translucency, shallows
      const amb = sky.sample(vec3(0.0, 1.0, 0.0), 6.0).toVar(), isl = float(1e3).toVar();
      Loop(ISLES, ({ i }) => { const a = U.isle.element(i).toVar(); const dl = length(P.xz.sub(a.xy)).sub(a.z); isl.assign(min(isl, dl)); });
      const wob = texture(this.foamTex, P.xz.mul(0.011).add(U.time.mul(0.002))).b.sub(0.5).toVar(); isl.addAssign(wob.mul(16));
      const shal = exp(max(isl, 0).mul(-1 / 34)).mul(smoothstep(900, 100, isl)).toVar(), patchy = texture(this.foamTex, P.xz.mul(0.0021)).b.sub(0.5);
      const body = mix(U.deep.mul(float(1).add(patchy.mul(0.7))), U.shallow, shal.mul(0.85)).toVar();
      const hgt = max(P.y.div(U.waveH).add(0.35), 0), back = pow(max(dot(L, V.negate()), 0), 3), tilt = pow(float(0.5).sub(dot(L, N).mul(0.5)), 2);
      const sss = U.scat.mul(sunC.mul(hgt.mul(back).mul(tilt).mul(2.4).add(NoL.mul(0.035))).add(amb.mul(hgt.mul(0.18).add(0.10)).mul(NoV.mul(0.7).add(0.3))));
      const water = body.mul(amb.mul(1.15).add(sunC.mul(NoL).mul(0.16))).add(sss).toVar();
      // --- foam: whitecaps from wave compression, wakes, shore lines, spin-drift
      const w0 = maps[0].disp.sample(X.div(SIZES[0])).a, w1 = maps[1].disp.sample(X.div(SIZES[1])).a, w2 = maps[2].disp.sample(X.div(SIZES[2])).a;
      const cov = saturate(w0.mul(1.05).add(w1.mul(0.62)).add(w2.mul(0.16)).mul(U.foamAmt)).toVar();
      const shore = smoothstep(13, 0, isl).mul(sin(isl.mul(0.62).sub(U.time.mul(0.85)).add(wob.mul(7))).mul(0.5).add(0.55)).add(smoothstep(3.2, 0.2, isl)).mul(0.9);
      const bowK = smoothstep(-0.1, 0.9, hullT), hullF = smoothstep(float(0.35).add(hullSpd.mul(mix(0.028, 0.10, bowK))), 0.0, hullD).mul(hullSpd.mul(mix(0.018, 0.062, bowK)).add(0.34)).toVar();
      cov.assign(max(max(cov, foamWake), max(saturate(shore), max(hullF, max(saturate(crest), saturate(spin)))))); cov.mulAssign(float(1).sub(oilA.mul(0.8)));
      const fuv = X.add(sl.mul(0.25)).toVar(), pa = texture(this.foamTex, fuv.mul(1 / 7.3)).toVar(), pb = texture(this.foamTex, fuv.mul(1 / 23.7).add(vec2(U.time.mul(0.004), 0.3))).toVar();
      const lace = mix(pa.r.mul(0.62).add(pb.r.mul(0.46)), 0.5, smoothstep(60, 420, dist)).toVar(), th = float(1.02).sub(cov.mul(1.02));
      const foam = smoothstep(th, th.add(mix(0.30, 0.55, cov)), lace).mul(smoothstep(0.02, 0.22, cov)).toVar(), milk = smoothstep(0.08, 0.95, cov).mul(0.55);
      water.addAssign(U.scat.mul(0.55).add(0.03).mul(sunC.mul(0.10).add(amb.mul(0.55))).mul(milk));      // trapped air just below
      const fN = normalize(N.add(vec3(pa.r.sub(0.4), 0, pb.r.sub(0.4)).mul(0.35))), foamLit = sunC.mul(max(dot(fN, L), 0).mul(0.72).add(0.10)).mul(0.29).add(amb.mul(0.80)).add(sky.uFlashCol.mul(sky.uFlash.z).mul(0.5)).mul(mix(0.66, 0.92, pa.g));
      // --- put it together
      const col = mix(water, refl, Fr).add(sunC.mul(spec)).toVar();
      const irid = vec3(sin(P.x.mul(0.23).add(P.z.mul(0.31)).add(wob.mul(26))).mul(0.5).add(0.5), sin(P.x.mul(0.19).sub(P.z.mul(0.27)).add(wob.mul(31)).add(2)).mul(0.5).add(0.5), sin(P.z.mul(0.21).add(wob.mul(29)).add(4)).mul(0.5).add(0.5));
      col.assign(mix(col, refl.mul(Fr.mul(1.4).add(0.05)).add(irid.mul(amb).mul(0.10)).add(vec3(0.004, 0.0035, 0.003)), oilA.mul(0.9)));
      If(burn.greaterThan(0.01), () => { const f1 = texture(this.foamTex, P.xz.mul(0.045).add(vec2(U.time.mul(0.05), U.time.mul(-0.11)))).b, f2 = texture(this.foamTex, P.xz.mul(0.13).add(vec2(U.time.mul(-0.16), U.time.mul(0.09)))).b, fl = smoothstep(0.42, 0.78, f1.mul(0.6).add(f2.mul(0.5))).mul(burn); col.addAssign(mix(vec3(3.4, 0.55, 0.05), vec3(11, 4.6, 0.8), fl).mul(fl)); });
      const lp = U.lamp.xyz.sub(P).toVar(), ld = length(lp).toVar(), lh = normalize(lp.div(ld).add(V)), lsp = pow(max(dot(N, lh), 0), 60).mul(2.2).add(foam.mul(0.35)).add(0.012);
      col.addAssign(U.lampCol.mul(lsp).mul(U.lamp.w).div(ld.mul(ld).mul(0.02).add(1)));
      col.assign(mix(col, foamLit, foam));
      col.mulAssign(mix(1.0, smoothstep(-0.2, 2.2, hullD).mul(0.55).add(0.45), step01(hullD)));
      const vd = V.negate(); col.assign(mix(col, sky.hazeColor(vd), sky.hazeAmount(dist, P.y)));
      return vec4(col, 1);
    })();
    function step01(h) { return smoothstep(3, 2, h); }
  }

  // ---- CPU side: what the hulls and floating things feel ----------------------------------------------------------
  height(x, z) {
    let h = this.spec.height(x, z);
    for (let i = 0; i < ROGUES; i++) { const p = this.rogueP[i]; if (p.x < 0.01) continue; const a = this.rogue[i], dx = x - a.x, dz = z - a.y, s = dx * a.z + dz * a.w; if (Math.abs(s) > p.y * 4) continue; const l = (-dx * a.w + dz * a.z) / p.z, w = s > 0 ? p.y * 0.62 : p.y * 1.25; h += p.x * Math.exp(-((s / w) ** 2)) * Math.exp(-(l ** 4)); }
    for (let i = 0; i < WHIRLS; i++) { const w = this.whirl[i]; if (w.w < 0.01) continue; const rr = ((x - w.x) ** 2 + (z - w.y) ** 2) / (w.z * w.z); if (rr < 12) h -= w.w * Math.exp(-2.6 * rr) + 0.35 * w.w * Math.exp(-0.7 * rr); }
    return h;
  }
  setHull(i, x, z, yaw, L, B, stern, speed, y0, ax, az, sheer) { // yaw: heading, bow along (sin, cos)
    this.hullA[i].set(x, z, Math.cos(yaw), Math.sin(yaw)); this.hullB[i].set(L, B, stern, speed); this.hullC[i].set(y0, ax, az, sheer);
  }
  clearHull(i) { this.hullA[i].set(1e6, 1e6, 1, 0); }

  update(time, dt, cam, focus) {
    const U = this.u, r = this.r; U.time.value = time; U.dt.value = clamp(dt, 0.001, 0.034); U.cam.value.set(cam.x, cam.z); U.waveH.value = 0.8 + this.spec.storm * 4.2; U.variance.value = 0.010 + 0.030 * this.spec.storm;
    this.fft.update(time, this.spec.storm, dt);
    const dx = this.WD / this.WS, ox = Math.round(focus.x / dx) * dx, oz = Math.round(focus.z / dx) * dx, first = this.wOrg.x > 1e8;
    U.wakeShift.value.set(first ? 0 : Math.round((ox - this.wOrg.x) / dx), first ? 0 : Math.round((oz - this.wOrg.y) / dx)); this.wOrg.set(ox, oz); U.wakeO.value.set(ox, oz);
    for (let i = this.nEm; i < EMIT; i++) this.em0[i].set(0, 0, 0, 0);
    this.wi ^= 1; const out = this.wrt[this.wi]; this.wPrev.value = this.wrt[this.wi ^ 1].texture; const old = r.getRenderTarget(); r.setRenderTarget(out); this.wq.render(r); r.setRenderTarget(old); this.wake.value = out.texture; this.nEm = 0;
  }
}
