// Final image: bloom, sun shafts, rain on the lens, film grade.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { pow, finite } from './tslx.js';
import { hash12 } from './sky.js';
const { Fn, If, Loop, float, vec2, vec3, vec4, uniform, uv, pass, texture, mix, max, min, exp, sin, cos, dot, length, smoothstep, saturate, fract, floor, screenCoordinate, screenSize, renderOutput, convertToTexture, step } = THREE.TSL;

export class Post {
  constructor(renderer, scene, camera, q, sky) {
    this.r = renderer; const U = this.u = { exp: uniform(0.5), warm: uniform(0), sat: uniform(1.06), wet: uniform(0), splash: uniform(0), time: uniform(0), hurt: uniform(0), fade: uniform(0), sun: uniform(new THREE.Vector3(0.5, 0.5, 0)), aspect: uniform(1.6), speed: uniform(0) };
    const sp = this.pass = pass(scene, camera, { samples: q.msaa, type: THREE.HalfFloatType }), src = sp.getTextureNode();
    if (q.scale) sp.setResolutionScale(1);
    const rp = this.rp = new THREE.RenderPipeline(renderer); rp.outputColorTransform = false;
    const bl = q.bloom ? THREE.bloom(Fn(() => finite(vec4(min(src.rgb.mul(U.exp), vec3(9)), 1)))(), 0.32, 0.55, 1.25) : null, blT = bl ? bl.getTextureNode() : null;
    const dropsOn = q.level > 0;
    const image = Fn(() => {
      const p = uv().toVar(), off = vec2(0).toVar(), dropLight = float(0).toVar();
      if (dropsOn) If(U.wet.add(U.splash).greaterThan(0.01), () => {      // beads and runnels on the lens
        for (const [n, sp2, sz] of [[9, 0.16, 1], [15, 0.05, 0.75], [26, 0.0, 0.55]]) {
          const g = p.mul(vec2(U.aspect, 1)).mul(n).toVar(), cx = floor(g.x), col = fract(sin(cx.mul(91.7 + n)).mul(4375.5)).toVar(); g.y.subAssign(U.time.mul(sp2 * n).mul(col.mul(0.8).add(0.4)));
          const id = floor(g).toVar(), h = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.54)).toVar(), h2 = fract(h.mul(91.3)), f = fract(g).sub(vec2(h.mul(0.5).add(0.25), h2.mul(0.5).add(0.25))).toVar();
          const life = fract(U.time.mul(0.22).add(h.mul(9))).toVar(), rad = h2.mul(0.13).add(0.07).mul(sz).mul(smoothstep(0, 0.06, life)).mul(smoothstep(1, 0.55, life)).toVar(), on = step(float(1).sub(U.wet.mul(0.42).add(U.splash.mul(0.8))), h);
          const d = length(f.mul(vec2(1, 0.8))).toVar(), k = smoothstep(max(rad, 0.004), max(rad, 0.004).mul(0.35), d).mul(on).mul(step(0.006, rad)).toVar(); off.subAssign(f.mul(k).mul(0.85 / n * 2.2)); dropLight.addAssign(k.mul(smoothstep(0.0, 1.0, f.y.negate().div(rad.add(0.001)))).mul(0.05));
        }
      });
      const q2 = p.add(off).toVar(), c = finite(src.sample(q2)).rgb.mul(U.exp).toVar();
      if (blT) {
        c.addAssign(blT.sample(q2).rgb.mul(0.8));
        if (q.level > 0) If(U.sun.z.greaterThan(0.001), () => { const a = vec3(0).toVar(), dv = U.sun.xy.sub(q2).toVar(); Loop(10, ({ i }) => { const t = float(i).add(hash12(screenCoordinate.xy)).div(10); a.addAssign(blT.sample(q2.add(dv.mul(t.mul(0.92)))).rgb.mul(exp(t.mul(-1.6)))); }); c.addAssign(a.mul(U.sun.z).mul(0.030)); });
      }
      c.addAssign(dropLight);
      // grade
      const v = p.sub(0.5).mul(vec2(1.0, 0.9)), vg = smoothstep(0.98, 0.32, length(v)); c.mulAssign(mix(0.60, 1.0, vg));
      c.mulAssign(vec3(float(1).add(U.warm.mul(0.22)), 1, float(1).sub(U.warm.mul(0.26))));
      const l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c.assign(max(mix(vec3(l), c, U.sat), 0));
      c.assign(mix(c, vec3(0.32, 0.01, 0.0), U.hurt.mul(float(1).sub(vg)).mul(0.9)));
      return vec4(c, 1);
    })();
    let out = renderOutput(image, THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace);
    if (q.fxaa) out = THREE.fxaa(convertToTexture(out));
    rp.outputNode = Fn(() => { const c = out.toVar(); const g = hash12(screenCoordinate.xy.add(fract(U.time).mul(311))).sub(0.5); return vec4(c.rgb.add(g.mul(0.018)).mul(float(1).sub(U.fade)), 1); })();
  }
  render() { this.rp.render(); }
}
