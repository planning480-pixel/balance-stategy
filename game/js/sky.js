// Sky: single-scattering atmosphere + ray-marched clouds baked into a hemisphere panorama.
// The panorama refreshes a few rows per frame and cross-fades, so good clouds stay cheap on phones.
// The same panorama lights the ship, colours the haze and is what the water reflects.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { pow, sqrt, acos, asin, sq, finite } from './tslx.js';
import { cloudVolume, detailTexture } from './noise-tex.js';
import { TAU, clamp, lerp } from './util.js';
const { Fn, If, Loop, Break, float, vec2, vec3, vec4, uniform, texture, texture3D, screenCoordinate, positionWorld, cameraPosition, mix, max, min, abs, exp, sin, cos, atan, dot, normalize, saturate, smoothstep, fract, length, clamp: tclamp, floor, varying, cameraProjectionMatrix, cameraViewMatrix, positionLocal, select, step } = THREE.TSL;

const RE = 6360e3, RA = 6420e3, HR = 8000, HM = 1200, BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 2.1e-5, SUN_E = 20;

export const hash12 = Fn(([p]) => { const q = fract(vec3(p.x, p.y, p.x).mul(0.1031)).toVar(); q.addAssign(dot(q, q.yzx.add(33.33))); return fract(q.x.add(q.y).mul(q.z)); });

class SkyEnvNode extends THREE.Node {      // plugs the panorama into three's PBR lighting
  static get type() { return 'SkyEnvNode'; }
  constructor(sky) { super('vec3'); this.sky = sky; }
  setup(builder) {
    const d = builder.context.getUV ? builder.context.getUV(this, builder) : vec3(0, 1, 0), rough = builder.context.getTextureLevel ? builder.context.getTextureLevel(this) : float(1);
    const s = this.sky, up = s.sample(normalize(vec3(d.x, max(d.y, 0.06), d.z)), rough.mul(6.0)), h = smoothstep(float(-0.35).mul(rough).sub(0.02), float(0.45).mul(rough).add(0.02), d.y);
    return mix(s.uSea, up, h).mul(s.uIBL);
  }
}

export class Sky {
  constructor(renderer, { width = 1024, height = 384, steps = 36, slices = 32 } = {}) {
    this.r = renderer; this.W = width; this.H = height; this.slices = slices; this.k = 0;
    const U = this.U = {
      sun: uniform(new THREE.Vector3(0, 1, 0)), haze: uniform(1), cover: uniform(0.4), dens: uniform(1), base: uniform(1100), top: uniform(2600), wind: uniform(new THREE.Vector2()), dark: uniform(0), rain: uniform(0), tint: uniform(new THREE.Vector3(1, 1, 1)), sunc: uniform(new THREE.Vector3(1, 1, 1)), amb: uniform(new THREE.Vector3(0.3, 0.45, 0.7)), night: uniform(0), e: uniform(1),
    };
    this.uMix = uniform(1); this.uSea = uniform(new THREE.Vector3(0.05, 0.12, 0.16)); this.uIBL = uniform(1.25); this.uFlash = uniform(new THREE.Vector4(1, 0, 0, 0)); this.uFlashCol = uniform(new THREE.Vector3(0.7, 0.8, 1)); this.uTime = uniform(0);
    this.uSunDir = uniform(new THREE.Vector3(0, 1, 0)); this.uSunDisc = uniform(new THREE.Vector3(1, 1, 1)); this.uRainbow = uniform(0); this.uStars = uniform(0);
    this.fogDens = uniform(0.00012); this.fogTint = uniform(new THREE.Vector3(1, 1, 1));
    this.vol = cloudVolume(64); this.detail = detailTexture(256);
    const mk = () => { const t = new THREE.RenderTarget(width, height, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, generateMipmaps: true }); t.texture.mipmapsAutoUpdate = false; t.scissorTest = true; return t; };
    this.rt = [mk(), mk(), mk()]; this.nA = texture(this.rt[0].texture); this.nB = texture(this.rt[1].texture);
    const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; m.blending = THREE.NoBlending; m.fragmentNode = this._pano(steps); this.quad = new THREE.QuadMesh(m);
    this.env = new SkyEnvNode(this); this.dome = this._dome();
  }

  // panorama lookup with the two most recent bakes cross-faded; alpha = how clear the sky is there
  sample4(dir, lod) {
    const u = atan(dir.z, dir.x).div(TAU).add(0.5), v = sqrt(asin(tclamp(dir.y, 0, 1)).div(Math.PI / 2)), uv = vec2(u, tclamp(v, 0.5 / this.H, 1 - 0.5 / this.H)).toVar();
    return mix(this.nA.sample(uv).level(lod), this.nB.sample(uv).level(lod), this.uMix);
  }
  sample(dir, lod) { return this.sample4(dir, lod).rgb; }
  // colour of the far haze in a direction, matched to the panorama so sea and sky meet without a seam
  hazeColor(dir) { return this.sample(normalize(vec3(dir.x, 0.012, dir.z)), float(3.0)).mul(this.fogTint); }
  hazeAmount(dist, y) { return float(1).sub(exp(dist.mul(this.fogDens).negate().mul(exp(max(y, 0).mul(-0.004))))); }

  _pano(steps) {
    const U = this.U, vol = this.vol, { W, H } = this;
    const optical = (h, mu) => { // cheap air-mass fit, metres of equivalent sea-level air for Rayleigh and Mie
      const c = max(mu, 0).toVar(), am = float(1).div(c.add(float(0.15).mul(pow(max(float(93.885).sub(acos(c).mul(57.2958)), 1.0), -1.253))));
      return vec2(exp(h.div(-HR)).mul(HR), exp(h.div(-HM)).mul(HM)).mul(am);
    };
    const dens = Fn(([p, h]) => {
      const q = p.add(vec3(U.wind.x, 0, U.wind.y)).toVar();
      const big = texture3D(vol, q.mul(1 / 21000)).level(0).b, s = texture3D(vol, q.mul(vec3(1 / 5200, 1 / 4200, 1 / 5200))).level(0).toVar();
      const cov = saturate(U.cover.add(big.sub(0.5).mul(1.5))).toVar();
      const prof = smoothstep(0.0, 0.10, h).mul(smoothstep(1.0, mix(0.25, 0.75, U.dark), h));
      const d = saturate(s.r.sub(float(1).sub(cov)).div(max(cov, 0.05))).mul(prof).toVar();
      const e = texture3D(vol, q.mul(1 / 1150)).level(0).toVar();
      return saturate(d.sub(float(1).sub(d).mul(e.g.mul(0.7).add(e.a.mul(0.3))).mul(0.42))).mul(U.dens);
    });
    const hg = (c, g) => float((1 - g * g) / (4 * Math.PI)).div(pow(float(1 + g * g).sub(c.mul(2 * g)), 1.5));
    return Fn(() => {
      const uv = screenCoordinate.xy.div(vec2(W, H)).toVar(), az = uv.x.sub(0.5).mul(TAU), el = uv.y.mul(uv.y).mul(Math.PI / 2);
      const d = vec3(cos(az).mul(cos(el)), sin(el), sin(az).mul(cos(el))).toVar(), mu = dot(d, U.sun).toVar();
      // --- clear air
      const tmax = d.y.mul(-RE).add(sqrt(d.y.mul(d.y).mul(RE * RE).add(RA * RA - RE * RE))).toVar(), ds = tmax.div(14).toVar(), od = vec2(0).toVar(), sR = vec3(0).toVar(), sM = vec3(0).toVar(), ms = vec3(0).toVar();
      const bR = vec3(...BR), bM = float(BM).mul(U.haze).toVar();
      Loop(14, ({ i }) => {
        const f = float(i).add(0.5).div(14), t = f.mul(f).mul(tmax).toVar(), w = f.mul(2).mul(ds), y = sqrt(t.mul(t).add(RE * RE).add(t.mul(d.y).mul(2 * RE))).sub(RE).toVar();
        const l = vec2(exp(y.div(-HR)), exp(y.div(-HM))).mul(w).toVar(); od.addAssign(l);
        const up = d.mul(t).add(vec3(0, RE, 0)).normalize(), sm = dot(up, U.sun), so = optical(y, sm), vis = smoothstep(-0.12, 0.02, sm);
        const oz = vec3(0.65e-6, 1.881e-6, 0.085e-6).mul(so.x.mul(2.1));
        const T = exp(bR.mul(od.x.add(so.x)).add(bM.mul(od.y.add(so.y)).mul(1.1)).add(oz).negate()).mul(vis).toVar();
        sR.addAssign(T.mul(l.x)); sM.addAssign(T.mul(l.y));
        ms.addAssign(bR.mul(l.x).add(bM.mul(l.y)).mul(exp(bR.mul(od.x).add(bM.mul(od.y)).negate())));
      });
      const phR = float(3 / (16 * Math.PI)).mul(mu.mul(mu).add(1)), phM = hg(mu, 0.76);
      const sunUp = smoothstep(-0.16, 0.25, U.sun.y);
      const air = sR.mul(bR).mul(phR).add(sM.mul(bM).mul(phM)).mul(SUN_E).add(ms.mul(U.sunc).mul(vec3(0.86, 1.02, 1.20)).mul(sunUp).mul(1.05)).toVar();
      air.mulAssign(U.tint.mul(U.e)); air.addAssign(vec3(0.010, 0.017, 0.034).mul(U.night).mul(float(1.6).sub(d.y)));
      // --- clouds
      const RC = RE, sh = (h) => d.y.negate().add(sqrt(d.y.mul(d.y).add(h.mul(2 / RC)))).mul(RC);
      const t0 = sh(U.base).toVar(), t1 = min(sh(U.top), t0.add(14000)).toVar(), dt = t1.sub(t0).div(steps).toVar();
      const jit = hash12(screenCoordinate.xy), T = float(1).toVar(), C = vec3(0).toVar(), far = float(0).toVar(), wsum = float(1e-4).toVar();
      const ph = mix(hg(mu, 0.62), hg(mu, -0.18), 0.45).add(0.035).toVar(), ph2 = hg(mu, 0.25).add(0.02);
      If(t0.lessThan(90000), () => {
        Loop(steps, ({ i }) => {
          const t = t0.add(dt.mul(float(i).add(jit))).toVar(), p = d.mul(t).toVar(), y = p.y.add(t.mul(t).div(2 * RC)).toVar(), h = saturate(y.sub(U.base).div(U.top.sub(U.base))).toVar(), q = vec3(p.x, y, p.z).toVar();
          const de = dens(q, h).toVar();
          If(de.greaterThan(0.002), () => {
            let L = float(0).toVar();
            for (const [k, w] of [[90, 90], [240, 200], [560, 420], [1200, 800]]) { const pl = q.add(U.sun.mul(k)), hl = saturate(pl.y.sub(U.base).div(U.top.sub(U.base))); L.addAssign(dens(pl, hl).mul(w)); }
            const s = de.mul(0.020).toVar(), od = L.mul(0.020), pow1 = float(1).sub(exp(de.mul(-9))).mul(0.6).add(0.4);
            const sun = exp(od.negate()).mul(ph).add(exp(od.mul(-0.22)).mul(ph2).mul(0.42)).add(exp(od.mul(-0.05)).mul(0.012)).mul(pow1).mul(U.e.mul(SUN_E));
            const amb = U.amb.mul(mix(0.32, 1.0, h)).mul(mix(1.0, 0.36, U.dark.mul(float(1).sub(h.mul(0.6)))));
            const e = U.sunc.mul(sun).add(amb).toVar(), st = exp(s.mul(dt).negate()).toVar(), a = T.mul(float(1).sub(st)).toVar();
            C.addAssign(e.mul(a)); far.addAssign(t.mul(a)); wsum.addAssign(a); T.mulAssign(st);
          });
          If(T.lessThan(0.015), () => { Break(); });
        });
      });
      far.divAssign(wsum);
      const ap = float(1).sub(exp(far.mul(mix(-0.000045, -0.00007, U.dark)).mul(U.haze.mul(0.35).add(0.65)))).toVar();
      const cl = C.mul(U.tint).add(air.mul(float(1).sub(T)).mul(ap).mul(0.0)).toVar();
      const col = mix(cl, air.mul(float(1).sub(T)), ap).add(air.mul(T)).toVar();
      // --- hanging rain curtains below a storm base
      const nz = texture(this.detail, vec2(uv.x.mul(6), 0.13)).level(0).toVar(), nz2 = texture(this.detail, vec2(uv.x.mul(17), uv.y.mul(0.35))).level(0);
      const cur = smoothstep(0.42, 0.78, nz.x.mul(0.6).add(nz.y.mul(0.5))).mul(nz2.b.mul(0.7).add(0.45)).mul(smoothstep(0.42, 0.08, uv.y)).mul(U.rain).toVar();
      col.assign(mix(col, U.amb.mul(vec3(0.34, 0.37, 0.40)).mul(U.tint), saturate(cur.mul(0.75))));
      const hz = smoothstep(0.2, 0.0, uv.y).mul(U.rain).mul(0.7); col.assign(mix(col, U.amb.mul(vec3(0.60, 0.65, 0.68)).mul(U.tint), hz)); T.mulAssign(float(1).sub(hz)).mulAssign(float(1).sub(saturate(cur)));
      return finite(vec4(min(col, vec3(60)), T), 0.05);
    })();
  }

  _dome() {
    const g = new THREE.SphereGeometry(1, 48, 32), m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false });
    const p = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(positionLocal, 0)).xyz, 1)); m.vertexNode = vec4(p.xy, p.w.mul(0.999999), p.w);
    const vd = varying(positionLocal);
    m.colorNode = Fn(() => {
      const d = normalize(vd).toVar(), dd = vec3(d.x, max(d.y, 0.0), d.z).toVar();
      const n = texture(this.detail, vec2(atan(d.z, d.x).mul(7.0), d.y.mul(9.0)).add(this.uTime.mul(0.0006))).level(0).toVar(), n2 = texture(this.detail, vec2(atan(d.z, d.x).mul(23.0), d.y.mul(29.0))).level(0);
      const w = vec3(n.g.sub(0.5), n.b.sub(0.5), n.r.sub(0.5)).mul(0.010).add(vec3(n2.g.sub(0.5), n2.b.sub(0.5), n2.r.sub(0.5)).mul(0.0045)).mul(smoothstep(0.015, 0.12, d.y));
      const s = this.sample4(normalize(dd.add(w)), 0).toVar(), col = s.rgb.toVar(), clear = s.a.toVar();
      const mu = dot(d, this.uSunDir).toVar();
      const disc = smoothstep(0.99985, 0.99994, mu).mul(420).add(pow(max(mu, 0), 900).mul(5.0)).add(pow(max(mu, 0), 90).mul(0.34));
      col.addAssign(this.uSunDisc.mul(disc).mul(clear.mul(clear)));
      // stars
      const sp = d.mul(210).toVar(), cell = floor(sp), rnd = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))).mul(43758.5453)).toVar(), q = length(fract(sp).sub(0.5));
      col.addAssign(vec3(0.9, 0.95, 1).mul(step(0.9925, rnd)).mul(smoothstep(0.32, 0.0, q)).mul(this.uStars).mul(clear).mul(sin(this.uTime.mul(2.5).add(rnd.mul(900))).mul(0.3).add(0.7)).mul(1.3));
      // rainbow opposite the sun
      const ra = acos(tclamp(mu.negate(), -1, 1)).mul(57.2958).toVar(), band = (c, wd) => exp(sq(ra.sub(c).div(wd)).negate());
      col.addAssign(vec3(band(42.4, 0.7), band(41.5, 0.7), band(40.6, 0.7)).add(vec3(band(50.6, 1.1), band(51.8, 1.1), band(53.0, 1.1)).mul(0.28)).mul(this.uRainbow).mul(smoothstep(0.0, 0.08, d.y)).mul(0.36));
      col.mulAssign(float(1).sub(smoothstep(42, 50, ra).mul(float(1).sub(smoothstep(50, 53, ra))).mul(this.uRainbow).mul(0.10)));
      // lightning lights the cloud bellies from inside
      const fd = max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(this.uFlash.x, 0, this.uFlash.y))), 0), fl = pow(fd, 6).mul(smoothstep(0.9, 0.05, d.y)).add(0.12).mul(this.uFlash.z);
      const cl = texture(this.detail, vec2(atan(d.z, d.x).mul(1.3), d.y.mul(2.2)).add(this.uFlash.xy.mul(0.0007))).level(0), lum = dot(s.rgb, vec3(0.33)).div(dot(this.U.amb, vec3(0.33)).add(0.01));
      col.addAssign(this.uFlashCol.mul(fl).mul(float(1).sub(clear).mul(0.85).add(0.15)).mul(smoothstep(0.35, 0.75, cl.r.mul(0.55).add(cl.g.mul(0.45))).mul(1.1).add(0.12)).mul(lum.mul(0.35).add(0.3)));
      return vec4(col, 1);
    })();
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50; o.castShadow = o.receiveShadow = false; return o;
  }

  // direct sunlight that reaches sea level, computed on the CPU with the same coefficients
  sunLight(dir, haze = 1) {
    const mu = Math.max(dir.y, 0), z = Math.acos(clamp(mu)) * 57.2958, am = 1 / (mu + 0.15 * Math.pow(Math.max(93.885 - z, 1), -1.253)), up = clamp((dir.y + 0.03) / 0.06);
    return BR.map((b, i) => Math.exp(-(b * HR + BM * haze * 1.1 * HM + [0.65e-6, 1.881e-6, 0.085e-6][i] * HR * 2.1) * am) * up);
  }

  // set from the blended weather each frame; the bake only reads them at the start of a cycle
  setWeather(w) { this.next = w; }
  _latch() {
    const w = this.next, U = this.U; if (!w) return; U.sun.value.copy(w.sunDir); U.haze.value = w.haze; U.cover.value = w.cover; U.dens.value = w.dens; U.base.value = w.base; U.top.value = w.top; U.dark.value = w.dark; U.rain.value = w.rain; U.tint.value.fromArray(w.tint); U.amb.value.fromArray(w.amb); U.night.value = w.night; U.e.value = w.skyE;
    const hi = new THREE.Vector3(w.sunDir.x, Math.max(w.sunDir.y, 0) + 0.055, w.sunDir.z).normalize(), s = this.sunLight(hi, w.haze * 0.6), g = clamp((w.sunDir.y + 0.08) / 0.1); U.sunc.value.set(s[0] * g, s[1] * g, s[2] * g); U.wind.value.set(this.uTime.value * 26, this.uTime.value * 9);
  }
  _slice(n) {
    const r = this.r, T = this.rt[2], y0 = Math.floor(this.H * this.k / n), y1 = Math.floor(this.H * (this.k + 1) / n), last = this.k === n - 1;
    T.scissor.set(0, y0, this.W, y1 - y0); T.texture.mipmapsAutoUpdate = last; const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.setRenderTarget(T); this.quad.render(r); r.setRenderTarget(old); r.autoClear = ac;
    if (last) { this.k = 0; this.rt = [this.rt[1], this.rt[2], this.rt[0]]; this.nA.value = this.rt[0].texture; this.nB.value = this.rt[1].texture; return true; } this.k++; return false;
  }
  bakeNow() { this._latch(); this.k = 0; this._slice(1); this.k = 0; this._slice(1); this.uMix.value = 1; }
  update(dt) { this.uTime.value += dt; if (this.k === 0) this._latch(); this.uMix.value = Math.min(1, (this.k + 1) / this.slices); this._slice(this.slices); }
}
