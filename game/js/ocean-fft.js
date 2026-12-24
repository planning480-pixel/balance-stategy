// GPU inverse FFT of three wave cascades. Written as TSL passes so the same code runs on WebGPU and on the WebGL2 fallback.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { sqrt, finite } from './tslx.js';
import { SIZES, CHOP, G } from './spectrum.js';
import { TAU } from './util.js';
const { Fn, vec2, vec4, ivec2, float, int, uniform, texture, textureLoad, screenCoordinate, outputStruct, mix, cos, sin, max, min, length, floor, mod, select, saturate, exp } = THREE.TSL;

const cmul = (a, b) => vec2(a.x.mul(b.x).sub(a.y.mul(b.y)), a.x.mul(b.y).add(a.y.mul(b.x)));
const muli = (a) => vec2(a.y.negate(), a.x);     // i * a

export class OceanFFT {
  constructor(renderer, spectrum, { aniso = 8 } = {}) {
    this.r = renderer; const N = this.N = spectrum.N, W = N * 3;
    this.uTime = uniform(0); this.uStorm = uniform(0); this.uDt = uniform(0.016); this.uFoam = uniform(1);
    const h0 = new THREE.DataTexture(spectrum.data, W, N, THREE.RGBAFormat, THREE.FloatType); h0.needsUpdate = true;
    const mk = () => { const t = new THREE.RenderTarget(W, N, { count: 2, type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }); return t; };
    const A = mk(), B = mk(); this.passes = [];
    const quad = (frag, target) => { const m = new THREE.NodeMaterial(); m.fragmentNode = frag; m.depthTest = false; m.depthWrite = false; m.blending = THREE.NoBlending; const q = new THREE.QuadMesh(m); q.target = target; this.passes.push(q); return q; };

    // 1. time-dependent spectrum --------------------------------------------------
    const spec = Fn(([which]) => {
      const p = ivec2(screenCoordinate.xy), c = p.x.div(N).toVar(), i = p.x.sub(c.mul(N)).toVar(), j = p.y.toVar();
      const L = select(c.equal(0), float(SIZES[0]), select(c.equal(1), float(SIZES[1]), float(SIZES[2])));
      const n = float(select(i.lessThan(N / 2), i, i.sub(N))), m = float(select(j.lessThan(N / 2), j, j.sub(N)));
      const k = vec2(n, m).mul(float(TAU).div(L)).toVar(), kl = max(length(k), 1e-5).toVar();
      const a = textureLoad(h0, p).toVar();
      const im = select(i.equal(0), int(0), int(N).sub(i)), jm = select(j.equal(0), int(0), int(N).sub(j));
      const b = textureLoad(h0, ivec2(c.mul(N).add(im), jm)).toVar();
      const ph = sqrt(kl.mul(G)).mul(this.uTime), e = vec2(cos(ph), sin(ph)).toVar();
      const ha = a.xy.mul(mix(a.z, a.w, this.uStorm)), hb = b.xy.mul(mix(b.z, b.w, this.uStorm));
      const h = cmul(ha, vec2(e.x, e.y.negate())).add(cmul(vec2(hb.x, hb.y.negate()), e)).toVar();
      const kn = k.div(kl).toVar(), ih = muli(h).toVar();
      const Dx = ih.mul(kn.x), Dz = ih.mul(kn.y), Dxz = h.mul(k.x.mul(kn.y)).negate();
      const Sx = ih.mul(k.x), Sz = ih.mul(k.y), Dxx = h.mul(k.x.mul(kn.x)).negate(), Dzz = h.mul(k.y.mul(kn.y)).negate();
      return mix(vec4(Dx.add(muli(h)), Dz.add(muli(Dxz))), vec4(Sx.add(muli(Sz)), Dxx.add(muli(Dzz))), which);
    });
    quad(outputStruct(spec(float(0)), spec(float(1))), A);

    // 2. Stockham butterflies, rows then columns -------------------------------------
    let src = A, dst = B; const stages = Math.log2(N);
    for (let dir = 0; dir < 2; dir++) for (let s = 1; s <= stages; s++) {
      const uS = uniform(2 ** s), uD = uniform(dir, 'int'), t0 = src.textures[0], t1 = src.textures[1];
      const fly = (tex) => Fn(() => {
        const p = ivec2(screenCoordinate.xy).toVar(), c = p.x.div(N).mul(N).toVar();
        const idx = float(select(uD.equal(0), p.x.sub(c), p.y)).toVar();
        const even = int(floor(idx.div(uS)).mul(uS.mul(0.5)).add(mod(idx, uS.mul(0.5)))).toVar(), odd = even.add(N / 2);
        const pe = select(uD.equal(0), ivec2(c.add(even), p.y), ivec2(p.x, even)), po = select(uD.equal(0), ivec2(c.add(odd), p.y), ivec2(p.x, odd));
        const E = textureLoad(tex, pe).toVar(), O = textureLoad(tex, po).toVar(), a = mod(idx, uS).div(uS).mul(TAU), w = vec2(cos(a), sin(a)).toVar();
        return E.add(vec4(cmul(w, O.xy), cmul(w, O.zw)));
      })();
      quad(outputStruct(fly(t0), fly(t1)), dst); [src, dst] = [dst, src];
    }

    // 3. unpack to one filtered, tileable map pair per cascade, with foam that lingers -------
    this.maps = [];
    const f0 = src.textures[0], f1 = src.textures[1];
    for (let c = 0; c < 3; c++) {
      const mkOut = () => { const t = new THREE.RenderTarget(N, N, { count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
        for (const x of t.textures) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.anisotropy = aniso; } return t; };
      const out = [mkOut(), mkOut()], prev = texture(out[1].textures[0]);
      const lam = CHOP[c];
      const disp = Fn(() => {
        const p = ivec2(screenCoordinate.xy), q = ivec2(p.x.add(c * N), p.y), a = textureLoad(f0, q).toVar(), b = textureLoad(f1, q).toVar();
        const J = float(1).add(b.z.mul(lam)).mul(float(1).add(b.w.mul(lam))).sub(a.w.mul(a.w).mul(lam * lam));
        const old = prev.sample(screenCoordinate.xy.div(N)).level(0).a;
        const bias = [0.80, 0.77, 0.70][c], gain = [4.2, 3.6, 2.0][c];
        const fresh = saturate(float(bias).sub(J).mul(gain).mul(this.uFoam)), life = [0.22, 0.55, 1.4][c];
        const f = max(old.mul(exp(this.uDt.mul(-life))).sub(this.uDt.mul(0.02)), fresh);
        return finite(vec4(a.x.mul(lam), a.y, a.z.mul(lam), saturate(f)));
      })();
      const der = Fn(() => {
        const p = ivec2(screenCoordinate.xy), b = textureLoad(f1, ivec2(p.x.add(c * N), p.y));
        return finite(vec4(b.x, b.y, b.z.mul(lam), b.w.mul(lam)));
      })();
      const q = quad(outputStruct(disp, der), out[0]); q.pp = { out, prev };
      this.maps.push({ disp: texture(out[0].textures[0]), der: texture(out[0].textures[1]), out });
    }
    this.flip = 0;
  }

  update(time, storm, dt) {
    const r = this.r; this.uTime.value = time; this.uStorm.value = storm; this.uDt.value = dt;
    const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; this.flip ^= 1; let c = 0;
    for (const q of this.passes) {
      if (q.pp) { const o = q.pp.out[this.flip], pr = q.pp.out[this.flip ^ 1]; q.target = o; q.pp.prev.value = pr.textures[0]; const m = this.maps[c++]; m.disp.value = o.textures[0]; m.der.value = o.textures[1]; }
      r.setRenderTarget(q.target); q.render(r);
    }
    r.setRenderTarget(old); r.autoClear = ac;
  }
}
