// Final image: bloom, sun shafts, rain on the lens, film grade.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { pow, finite, sqrt } from './tslx.js';
import { hash12 } from './sky.js';
const { rtt, clamp, abs, Fn, If, Loop, float, vec2, vec3, vec4, uniform, uv, pass, texture, mix, max, min, exp, sin, cos, dot, length, smoothstep, saturate, fract, floor, screenCoordinate, screenSize, renderOutput, convertToTexture, step } = THREE.TSL;

// ---- the film camera: used only by the teaser -------------------------------------------------------------------------------
// shutter blur from the camera's own movement (the ship moves with the lens, so she is held still), then a gathered depth of field
export function lensUniforms() {
  const m = () => uniform(new THREE.Matrix4()), v = () => uniform(new THREE.Vector3());
  return { cR: v(), cU: v(), cF: v(), cP: v(), tan: uniform(0.5), near: uniform(0.35), far: uniform(16000), prevVP: m(), shipInv: m(), shipPrev: m(), shipBox: uniform(new THREE.Vector4(4, 14, 2, 0)), shutter: uniform(0.5), focus: uniform(40), ap: uniform(0), maxC: uniform(0.012), streak: uniform(0.1), lo: uniform(new THREE.Vector3(0, 0, 0)), hi: uniform(new THREE.Vector3(1, 1, 1)), con: uniform(1), white: uniform(0), capK: uniform(0), capT: uniform(new THREE.Vector3(0.7, 0.6, 0.52)), titK: uniform(0) };
}
// words need a darker ground; tinting the finished picture keeps the sun golden, where a dark film laid on top would turn it grey
const ground = (c, U) => { const p = uv(), g = smoothstep(0.5, 1.0, p.y).mul(U.capK), r = length(p.sub(vec2(0.5, 0.44)).div(vec2(0.62, 0.78))), t = mix(vec3(0.54, 0.34, 0.19), vec3(0.82, 0.66, 0.52), smoothstep(0.15, 1.0, r)); return c.mul(mix(vec3(1), U.capT, g)).mul(mix(vec3(1), t, U.titK)); };
const ign = (p) => fract(fract(dot(p, vec2(0.06711056, 0.00583715))).mul(52.9829189));
function filmLens(src, dep, U, [MB, TAP]) {
  const zOf = (p) => { const d = dep.sample(p).r; return U.near.mul(U.far).div(max(U.far.sub(d.mul(U.far.sub(U.near))), 1e-4)); }; // distance along the lens axis
  const blur = Fn(() => {
    const p = uv().toVar(), z = zOf(p).toVar(), n = p.mul(2).sub(1).toVar();
    const rel = U.cF.add(U.cR.mul(n.x.mul(U.tan).mul(U.aspect))).sub(U.cU.mul(n.y.mul(U.tan))).mul(z).toVar(), w = U.cP.add(rel).toVar();
    const l = U.shipInv.mul(vec4(w, 1)).xyz.toVar(), inside = abs(l.z).lessThan(U.shipBox.y.mul(1.35)).and(l.y.greaterThan(U.shipBox.z)).and(l.y.lessThan(34)).and(abs(l.x).lessThan(select_(l.y.greaterThan(U.shipBox.z.add(2)), 13, U.shipBox.x.add(0.7))));
    const w0 = select_(inside.and(U.shipBox.w.greaterThan(0.5)), U.shipPrev.mul(vec4(l, 1)).xyz, w), c = U.prevVP.mul(vec4(w0, 1)).toVar(), q = vec2(c.x, c.y.negate()).div(max(c.w, 0.01)).mul(0.5).add(0.5);
    const v = p.sub(q).mul(U.shutter).toVar(), len = length(v).toVar(); v.mulAssign(min(float(0.045).div(max(len, 1e-5)), 1)); const o = src.sample(p).rgb.toVar();
    If(len.greaterThan(0.0007), () => { const s = vec3(0).toVar(), j = ign(screenCoordinate.xy); Loop(MB, ({ i }) => { const t = float(i).add(j).div(MB).sub(0.5); s.addAssign(min(src.sample(clamp(p.add(v.mul(t)), 0.001, 0.999)).rgb, vec3(40))); }); o.assign(s.div(MB)); });
    return vec4(finite(vec4(o, 1)).rgb, z);
  })();
  const A = rtt(blur, null, null, { type: THREE.HalfFloatType });
  const coc = (z) => clamp(U.ap.mul(z.sub(U.focus)).div(max(z, 0.05)), U.maxC.negate(), U.maxC);
  const dof = Fn(() => {
    const p = uv().toVar(), a = A.sample(p).toVar(), o = a.rgb.toVar();
    If(U.ap.greaterThan(0.00005), () => {
      const c0 = abs(coc(a.w)).toVar(), s = min(a.rgb, vec3(30)).toVar(), tot = float(1).toVar(), g0 = ign(screenCoordinate.xy).mul(6.2832);
      Loop(TAP, ({ i }) => { const k = float(i).add(0.6).div(TAP), r = sqrt(k).mul(U.maxC).toVar(), an = float(i).mul(2.39996).add(g0.mul(0.35)), t = A.sample(clamp(p.add(vec2(cos(an).div(U.aspect), sin(an)).mul(r)), 0.001, 0.999)).toVar(); const cs = abs(coc(t.w)).toVar(); cs.assign(select_(t.w.greaterThan(a.w), min(cs, c0.mul(2)), cs)); const w = smoothstep(r.sub(0.0011), r.add(0.0011), cs); s.addAssign(mix(s.div(tot), min(t.rgb, vec3(30)), w)); tot.addAssign(1); });
      o.assign(s.div(tot));
    });
    return vec4(o, 1);
  })();
  return rtt(dof, null, null, { type: THREE.HalfFloatType });
}
const select_ = THREE.TSL.select;
const streaks = (bl, p, U) => { const a = vec3(0).toVar(); If(U.streak.greaterThan(0.001), () => { Loop(14, ({ i }) => { const x = float(i).sub(6.5).div(6.5), w = exp(x.mul(x).mul(-2.2)); a.addAssign(max(bl.sample(vec2(p.x.add(x.mul(0.30)), p.y)).rgb.sub(0.12), 0).mul(w)); }); }); return a.mul(vec3(0.35, 0.62, 1.0)).mul(U.streak).div(7); };
const filmGrade = (c, U) => { const l = saturate(dot(c, vec3(0.2126, 0.7152, 0.0722)).mul(1.4)).toVar(), k = pow(max(c, 0).div(0.18), U.con).mul(0.18); return k.mul(mix(U.lo.add(1), U.hi, smoothstep(0.02, 0.55, l))).add(U.white); };

export class Post {
  constructor(renderer, scene, camera, q, sky, film = false) {
    this.r = renderer; const U = this.u = { exp: uniform(0.5), warm: uniform(0), sat: uniform(1.06), wet: uniform(0), splash: uniform(0), time: uniform(0), hurt: uniform(0), fade: uniform(0), sun: uniform(new THREE.Vector3(0.5, 0.5, 0)), aspect: uniform(1.6), speed: uniform(0) }; if (film) Object.assign(U, lensUniforms());
    const sp = this.pass = pass(scene, camera, { samples: q.msaa, type: THREE.HalfFloatType }), raw = sp.getTextureNode(), src = film ? filmLens(raw, sp.getTextureNode('depth'), U, q.level > 1 ? [12, 44] : [8, 24]) : raw;
    if (q.scale) sp.setResolutionScale(1);
    const rp = this.rp = new THREE.RenderPipeline(renderer); rp.outputColorTransform = false;
    const bl = q.bloom ? THREE.bloom(Fn(() => finite(vec4(min(raw.rgb.mul(U.exp), vec3(9)), 1)))(), 0.32, 0.55, 1.25) : null, blT = bl ? bl.getTextureNode() : null;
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
      if (film) c.addAssign(streaks(blT, q2, U));
      // grade
      const v = p.sub(0.5).mul(vec2(1.0, 0.9)), vg = smoothstep(0.98, 0.32, length(v)); c.mulAssign(mix(0.60, 1.0, vg));
      c.mulAssign(vec3(float(1).add(U.warm.mul(0.22)), 1, float(1).sub(U.warm.mul(0.26))));
      const l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c.assign(max(mix(vec3(l), c, U.sat), 0));
      c.assign(mix(c, vec3(0.32, 0.01, 0.0), U.hurt.mul(float(1).sub(vg)).mul(0.9)));
      if (film) c.assign(filmGrade(c, U));
      return vec4(c, 1);
    })();
    let out = renderOutput(image, THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace);
    if (q.fxaa) out = THREE.fxaa(convertToTexture(out));
    rp.outputNode = Fn(() => { const c = out.toVar(); if (film) c.rgb.assign(ground(c.rgb, U)); const g = hash12(screenCoordinate.xy.add(fract(U.time).mul(311))).sub(0.5); return vec4(c.rgb.add(g.mul(0.018)).mul(float(1).sub(U.fade)), 1); })();
  }
  render() { this.rp.render(); }
}
