/* "ถังรายได้": WebGL view for the game on the ทำไมต้องเปลี่ยน page (source: tools/why3d). Glass tanks and a row of products stand along
   one stone ledge; the camera travels between them. Heights are always to scale from zero. */
import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { products, ORDER } from './products.js';
const A = '/assets/scene/';
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = A + src; });

export async function create(stage, opts) {
  const still = opts.still, small = stage.clientWidth < 700, YEARS = opts.years, COL = { oil: 0xd87400, car: 0x25a9ea, tob: 0x1f9a4e, oth: 0x0f3fa8 };
  const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const [iEnv, iCity, iStone] = await Promise.all([img('env.jpg'), img('city.jpg'), img('stone.jpg')]);
  R.toneMapping = T.NeutralToneMapping; const cv = R.domElement; cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; cv.setAttribute('aria-hidden', 'true'); stage.prepend(cv);
  const S = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, .1, 200);
  { const c = document.createElement('canvas'), w = c.width = iEnv.width, h = c.height = iEnv.height, x = c.getContext('2d'); x.drawImage(iEnv, 0, 0);
    const p = x.getImageData(0, 0, w, h).data, F = new Float32Array(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = ((h - 1 - j) * w + i) * 4, o = (j * w + i) * 4; for (let k = 0; k < 3; k++) { const v = p[s + k] / 255; F[o + k] = v * v * 16; } F[o + 3] = 1; }
    const t = new T.DataTexture(F, w, h, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
    const pm = new T.PMREMGenerator(R); S.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); S.environmentRotation.y = -Math.PI * .22; S.environmentIntensity = .62; }
  const key = new T.DirectionalLight(0xfff0dc, 1.5); key.position.set(-4, 9, 8); const sun = new T.DirectionalLight(0xffa24d, 1.9); sun.position.set(4, 3, -9); S.add(key, sun);

  // ---------- backdrop & ledge ----------
  const tex = (i, srgb) => { const t = new T.Texture(i); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const U = { map: { value: tex(iCity, true) }, uvS: { value: new T.Vector2(1, 1) }, uvO: { value: new T.Vector2() }, glow: { value: 0 } };
  const back = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: U, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec2 uvS,uvO; uniform float glow; varying vec2 vU; void main(){ vec2 u=vU*uvS+uvO; vec3 c=texture2D(map,u).rgb; float r=length((u-vec2(.618,.632))*vec2(1.79,1.));
      vec3 o=c*(1.35+.35*glow)+vec3(1.,.55,.2)*exp(-r*5.5)*(.22+.3*glow)+vec3(1.,.8,.5)*exp(-r*26.)*(.6+.8*glow)+vec3(.04,.08,.18)*smoothstep(.62,1.,u.y)*.5; gl_FragColor=vec4(o,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); back.renderOrder = -10; S.add(back);
  const GAP = 34, MX = GAP * 3, T2 = 1.55, stoneT = tex(iStone, true); stoneT.wrapS = stoneT.wrapT = T.RepeatWrapping;
  const ledge = new Reflector(new T.PlaneGeometry(240, 40), { textureWidth: small ? 512 : 1024, textureHeight: small ? 512 : 768, clipBias: .002, multisample: 0, shader: { name: 'Ledge',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, stone: { value: null } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vP; varying vec3 vW; void main(){ vP=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D tDiffuse,stone; varying vec4 vP; varying vec3 vW; void main(){ vec2 p=vP.xy/vP.w; vec3 v=normalize(cameraPosition-vW); float f=.08+.30*pow(1.-max(v.y,0.),3.4);
      vec3 r=vec3(0.); float w=0.; for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){ float k=exp(-float(i*i+j*j)*.28); r+=min(texture2D(tDiffuse,p+vec2(float(i),float(j)*1.7)*.0019).rgb,vec3(4.))*k; w+=k; } r/=w;
      gl_FragColor=vec4(texture2D(stone,vW.xz*.085).rgb*1.4+r*f,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` } });
  ledge.material.uniforms.stone.value = stoneT; ledge.rotation.x = -Math.PI / 2; ledge.position.set(GAP * 1.5, 0, 15); S.add(ledge);
  const brass = new T.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: .22 }), navy = new T.MeshPhysicalMaterial({ color: 0x0c2350, roughness: .3, clearcoat: 1, clearcoatRoughness: .08 });
  const rail = new T.Mesh(new T.CylinderGeometry(.05, .05, 240, 20), brass); rail.rotation.z = Math.PI / 2; rail.position.set(GAP * 1.5, .02, -5); S.add(rail);
  const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, 'rgba(0,4,16,.85)'); g.addColorStop(1, 'rgba(0,4,16,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }); })();

  // ---------- one glass tank with stacked liquids ----------
  const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .1, roughness: .03, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: .02, side: T.DoubleSide, depthWrite: false });
  const time = { value: 0 }, tanks = [];
  function liquid(col, r) {
    const m = new T.MeshPhysicalMaterial({ color: col, roughness: .12, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .42 }), u = m.userData.u = { uH: { value: 1 }, uB: { value: 0 }, uA: { value: new T.Vector2() }, uT: time };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uH,uB,uT; uniform vec2 uA; varying float vLy;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { float e = position.y > .5 ? 1. : uB; float w = uA.x*position.x/${r.toFixed(2)} + uA.y*sin(position.x*5.+uT*7.)*cos(position.z*4.-uT*5.); transformed.y += e*w/max(uH,.02); vLy = position.y; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLy;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float k = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * (.10 + .30*k*k + .12*vLy); }`); };
    m.customProgramCacheKey = () => 'liq' + r;
    const g = new T.CylinderGeometry(r, r, 1, 56, 1); g.translate(0, .5, 0); return new T.Mesh(g, m);
  }
  const lathe = (p, n = 64) => new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), n);
  const FLOOR = .24;
  function tank(x, r, H, cols, full) {
    const g = new T.Group(); g.position.x = x; S.add(g);
    const b = new T.Mesh(new T.PlaneGeometry(r * 3.4, r * 3), blob); b.rotation.x = -Math.PI / 2; b.position.y = .01; g.add(b);
    g.add(new T.Mesh(lathe([[0, 0], [r * 1.16, 0], [r * 1.18, .04], [r * 1.14, .13], [r * 1.06, .16], [0, .16]]), navy)); const f = new T.Mesh(lathe([[r * .9, .15], [r * 1.07, .15], [r * 1.08, .19], [r * 1.05, .24], [0, .24]]), brass); g.add(f);
    const w = new T.Mesh(new T.CylinderGeometry(r, r, H, 72, 1, true), glass); w.position.y = FLOOR + H / 2; w.renderOrder = 5; g.add(w);
    const rim = new T.Mesh(new T.TorusGeometry(r, .022 + r * .014, 14, 72), brass); rim.rotation.x = Math.PI / 2; rim.position.y = FLOOR + H; g.add(rim);
    const L = cols.map((c, i) => { const m = liquid(c, r * .955); m.material.userData.u.uB.value = i ? 1 : 0; g.add(m); return { m, v: 0, t: 0, s: 0 }; });
    const t = { g, x, r, H, L, full, top: 0, sl: 0, sv: 0, amp: 0, wait: 0 }; tanks.push(t); return t;
  }
  const HS = small ? 5.4 : 3.9;                                    // height that stands for the full scale of round 1
  const F1 = 640000, F2 = 280000, F3 = 700000, sp = 1.22;
  const r1 = YEARS.map((y, i) => { const t = tank((i - (YEARS.length - 1) / 2) * sp, .44, HS, [COL.oth, COL.tob, COL.car, COL.oil], F1); t.d = y; return t; });
  const r2 = [-1, 1].map(s => tank(GAP + s * T2, .92, 4, [COL.car], F2)), r3 = tank(MX, 1.35, 4.5, [COL.oth, COL.tob, COL.car, COL.oil], F3);
  const rod = (w, r = .02) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, w, 12), new T.MeshStandardMaterial({ color: 0xffd278, metalness: .6, roughness: .3, emissive: 0xffb23a, emissiveIntensity: .55 })); m.rotation.z = Math.PI / 2; S.add(m); return m; };
  const ring = (r, c = 0xffd278) => { const m = new T.Mesh(new T.TorusGeometry(r, .028, 12, 90), new T.MeshStandardMaterial({ color: c, metalness: .5, roughness: .3, emissive: 0xffb23a, emissiveIntensity: .7 })); m.rotation.x = Math.PI / 2; S.add(m); return m; };
  const y1 = v => FLOOR + v / F1 * HS, y2 = v => FLOOR + v / F2 * 4, y3 = v => FLOOR + v / F3 * 4.5;
  const ref = rod(sp * 7 + .9, .014); ref.position.set(0, y1(YEARS[0].car + YEARS[0].tob + YEARS[0].oth), .5); ref.visible = false;
  const guess = ring(.98); guess.position.x = GAP + T2; guess.visible = false; const goal = ring(1.42); goal.position.set(MX, y3(opts.target), 0);
  { const tk = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55 }); for (let i = 1; i < 7; i++) { const m = new T.Mesh(new T.TorusGeometry(1.352, .006, 6, 30, .42), tk); m.rotation.set(Math.PI / 2, 0, -Math.PI / 2 - .21 + .5); m.rotation.z = Math.PI / 2 - .21; m.position.set(MX, y3(i * 1e5), 0); S.add(m); } }

  // ---------- six products, each on a column as tall as its tax ----------
  const HP = small ? 4.5 : 2.2, sp3 = small ? 1.36 : 1.9, PB = .16, yP = v => v / opts.cols[0].b * HP;   // cols: {a: earlier year, b: later year}; the first one is the tallest
  try { await document.fonts.load('700 120px Kanit', 'ยาสูบ'); } catch (e) {}
  const prods = products(), goldM = new T.MeshPhysicalMaterial({ color: 0xffc04a, metalness: .3, roughness: .18, clearcoat: 1, emissive: 0xff9c1a, emissiveIntensity: .45 }), wasM = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .8 }), cols = ORDER.map((k, i) => {
    const g = new T.Group(), x = GAP * 2 + (i - 2.5) * sp3, r = small ? .46 : .6, a = yP(opts.cols[i].a), b = yP(opts.cols[i].b), pr = prods[k]; g.position.x = x; S.add(g);
    const sh = new T.Mesh(new T.PlaneGeometry(r * 3.4, r * 3), blob); sh.rotation.x = -Math.PI / 2; sh.position.y = .01; g.add(sh, new T.Mesh(lathe([[0, 0], [r * 1.2, 0], [r * 1.22, .04], [r * 1.12, .11], [r * 1.08, PB], [0, PB]]), navy));
    const m = liquid(COL[k] || COL.oth, r); m.position.y = PB; g.add(m); const up = new T.Mesh(new T.CylinderGeometry(r * 1.004, r * 1.004, 1, 56).translate(0, .5, 0), goldM); up.position.y = PB + a; g.add(up);
    const was = new T.Mesh(new T.TorusGeometry(r * 1.2, small ? .02 : .016, 10, 72), wasM); was.rotation.x = Math.PI / 2; was.position.y = PB + a + .04; g.add(was);   // where the column used to reach, for the ones that fell
    const top = new T.Group(); top.add(new T.Mesh(lathe([[0, 0], [r * 1.1, 0], [r * 1.14, .02], [r * 1.14, .06], [r * 1.1, .08], [0, .08]]), brass)); const ps = (small ? .86 : 1.25) * (k === 'car' ? .9 : 1), hold = new T.Group(); hold.position.y = .08; hold.scale.setScalar(ps); hold.add(pr.g); top.add(hold); g.add(top);
    return { g, x, a, b, m, was, up, top, hold, pr, spin: 0, hop: 9, y: PB + a };
  });
  const show2 = new T.Group(), kit = {}; show2.position.set(GAP, 0, 1.5); S.add(show2); show2.add(new T.Mesh(lathe([[0, 0], [.62, 0], [.64, .03], [.6, .1], [0, .1]]), navy), mesh2(lathe([[0, .1], [.58, .1], [.59, .13], [0, .13]]), brass)); let kit2 = 'car', pop = 1;
  function mesh2(g, m) { return new T.Mesh(g, m); }
  ORDER.forEach(k => { const h = new T.Group(); h.position.y = .13; h.visible = false; show2.add(h); kit[k] = h; if (k !== 'car') h.add(prods[k].g.clone()); });
  prods.car.ready.then(() => { kit.car.add(prods.car.g.clone()); if (!raf) draw(); }).catch(e => console.warn(e));
  let cardH = 250, cardT = 250; if (opts.card) new ResizeObserver(() => { if (opts.card.classList.contains('wide') && opts.card.parentNode === stage) { cardT = opts.card.offsetHeight + 40; if (still) { cardH = cardT; if (!raf) draw(); } } }).observe(opts.card);   // room the card takes at the bottom
  let foc = -1, fk = 0, fx = 0, fy = 1, grow = 0, growT = 0;

  // ---------- golden drops for the good moments ----------
  const N = 60, dots = new T.InstancedMesh(new T.SphereGeometry(.035, 10, 8), new T.MeshStandardMaterial({ color: 0xffc04a, metalness: 1, roughness: .25, emissive: 0xff9c1a, emissiveIntensity: .5 }), N), dp = [], M4 = new T.Matrix4(); let dotT = 9;
  for (let i = 0; i < N; i++) dp.push({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0 }); dots.frustumCulled = false; dots.visible = false; S.add(dots);

  // ---------- motion ----------
  let round = 1, cx = 0, cv0 = 0, zoom = [1, 0, 0, 0, 0], wide = 0, shift = 0, oil = 1, clock = 0, raf = 0, last = 0, vis = false, glow = 0, glowT = 0, px = 0, pxs = 0;
  const V = new T.Vector3(), setT = (t, a) => a.forEach((v, i) => { t.L[i].t = v; });
  function apply1() { r1.forEach((t, i) => { t.wait = still ? 0 : i * .07; t.want = [t.d.oth, t.d.tob, t.d.car, t.d.oil * oil]; }); }
  function sim(dt) {
    clock += dt; time.value = clock;
    const e = (a, b, k) => a + (b - a) * Math.min(1, dt * k), goalX = (round - 1) * GAP, zi = round === 1 && wide && !small ? 3 : round === 4 ? 4 : round - 1; const ac = (goalX - cx) * 9 - cv0 * 6; cv0 += ac * dt; cx += cv0 * dt;
    zoom = zoom.map((z, i) => e(z, i === zi ? 1 : 0, 3)); shift = e(shift, (round === 2 || round === 4) && !small ? 1 : 0, 3); pop = e(pop, 1, 7); cardH = e(cardH, cardT, 4); grow = e(grow, growT, 2.2); fk = e(fk, foc < 0 ? 0 : 1, 3.2); if (foc >= 0) { fx = e(fx, cols[foc].x - GAP * 2, fk < .1 ? 99 : 4); fy = e(fy, cols[foc].y, fk < .1 ? 99 : 4); } glow = e(glow, glowT, 1.5); pxs = e(pxs, px, 3); dotT += dt;
    tanks.forEach(t => {
      if (t.want) { t.wait -= dt; if (t.wait <= 0) { setT(t, t.want); t.want = null; } }
      let move = 0; t.L.forEach(l => { const k = 26, a = (l.t - l.v) * k - l.s * 9.4; l.s += a * dt; l.v = Math.max(0, l.v + l.s * dt); move += l.s; });
      const f = move / t.full; t.amp = Math.min(.05, e(t.amp, Math.abs(f) * .09, Math.abs(f) * .09 > t.amp ? 8 : 1.6)); t.sv += (-t.sl * 90 - t.sv * 3.2 + f * 5 * (t.x % 2 > 0 ? 1 : -1) + (Math.abs(t.g.position.x - cx) < 14 ? -cv0 * .12 : 0)) * dt; t.sl += t.sv * dt; t.sl = Math.max(-.12, Math.min(.12, t.sl));
    });
    cols.forEach((c, i) => { c.y = PB + c.a + (c.b - c.a) * grow; c.hop += dt; const on = i === foc; c.spin = on && !still ? c.spin + dt * 1.15 : e(((c.spin + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, 0, 3); c.pr.tick(still ? 1.3 : clock + i, on, still ? 0 : dt); });
    if (dotT < 2.4) dp.forEach(p => { p.vy -= 8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }); else dots.visible = false;
  }
  function draw() {
    tanks.forEach(t => { const near = Math.abs(t.g.position.x - cx) < 20; t.g.visible = near; if (!near) return; let y = FLOOR; const u = t === r1[0] ? HS : t.H;
      t.L.forEach((l, i) => { const h = l.v / t.full * t.H, m = l.m; m.visible = h > .004; m.position.y = y; m.scale.y = Math.max(.001, h); const q = m.material.userData.u; q.uH.value = Math.max(h, .001); q.uA.value.set(t.sl * t.r * .9, t.amp * .6); y += h; }); t.top = y; });
    cols.forEach((c, i) => { c.g.visible = Math.abs(c.x - cx) < 20; const d = (c.b - c.a) * grow, liq = c.a + Math.min(0, d); c.m.scale.y = liq; c.m.material.userData.u.uH.value = liq; c.up.visible = d > .002; c.up.scale.y = Math.max(.001, d); c.was.visible = d < -.004; c.top.position.y = c.y; const q = Math.max(0, Math.sin(Math.min(1, c.hop / .55) * Math.PI)); c.hold.position.y = .08 + q * .3; c.hold.rotation.y = c.pr.r + c.spin + (still ? 0 : Math.sin(clock * .6 + i * 1.3) * .28); });
    show2.visible = Math.abs(GAP - cx) < 20; ORDER.forEach(k => { const h = kit[k]; h.visible = k === kit2; if (h.visible) { h.scale.setScalar(1.08 * Math.max(.01, pop)); h.rotation.y = prods[k].r + (still ? 0 : clock * .5); } });
    U.glow.value = glow;
    if (dots.visible) { const k = Math.max(0, Math.min(1, (2.2 - dotT) * 1.5)); dp.forEach((p, i) => { const s = p.y < 0 ? 0 : k; M4.makeScale(s, s, s).setPosition(p.x, p.y, p.z); dots.setMatrixAt(i, M4); }); dots.instanceMatrix.needsUpdate = true; }
    const w = stage.clientWidth, h = stage.clientHeight, as = w / h, tn = Math.tan(cam.fov * Math.PI / 360), sum = zoom.reduce((a, b) => a + b, 0);
    const P = small ? [[10.1, 8.6, 2.6], [5.7, 7, 2.1], [8.5, 8.7, 3.0], [10.1, 8.6, 2.6], [4.6, 6.3, 2.3]] : [[11.2, 7.4, 1.35], [7.9, 6.7, 2.0], [12.2, 6, 1], [14.2, 10.2, .3], [7, 7.1, 2.2]];   // width, height to fit, look-at height
    if (!small) [0, 3].forEach(i => { const H = Math.max(P[i][0] / as, 4.3 * h / Math.max(170, h - cardH - 140)); P[i][1] = H; P[i][2] = 4.17 - (h / 2 - 104) / h * H; });   // keep the whole row between the heading and the card on short screens
    const fit = (top, tall, wide, y0 = 104) => { const H = Math.max(wide / as, tall * h / Math.max(170, h - cardH - 140)); return [H, top - (h / 2 - y0) / h * H]; };
    if (!small) [P[2][1], P[2][2]] = fit(4.3, 4.85, 12.2);
    { const [H, L] = small ? [3.1, fy + .55] : fit(fy + 1.72, 2.35, 4, 60), t = tnFit(P[2]); P[2] = [0, t + (H - t) * fk, P[2][2] + (L - P[2][2]) * fk]; } const camX = cx + fx * fk * (zoom[2] / sum);
    function tnFit(p) { return Math.max(p[0] / as, p[1]); }
    const D = P.reduce((a, p, i) => a + zoom[i] / sum * Math.max(p[0] / as, p[1]) / (2 * tn), 0), ly = P.reduce((a, p, i) => a + zoom[i] / sum * p[2], 0), el = .115, sw = pxs * .035;
    cam.position.set(camX + Math.sin(sw) * D, ly + Math.sin(el) * D, Math.cos(el) * Math.cos(sw) * D); cam.lookAt(camX, ly, 0);
    if (shift > .002) cam.setViewOffset(w, h, w * .17 * shift, 0, w, h); else cam.clearViewOffset(); cam.updateMatrixWorld();
    const zb = 120, hb = 2 * zb * tn * 1.12, wb = hb * as * 1.5; back.scale.set(wb, hb, 1); back.quaternion.copy(cam.quaternion); back.position.copy(cam.position).add(V.set(0, 0, -zb).applyQuaternion(cam.quaternion));
    const ia = 1600 / 893, a = wb / hb, z = .8, sx = Math.min(1, a / ia) * z, sy = Math.min(1, ia / a) * z; U.uvS.value.set(sx, sy); U.uvO.value.set(Math.max(0, Math.min(1 - sx, (1 - sx) * (.25 + cx / MX * .6) + pxs * .01)), Math.max(0, Math.min(1 - sy, .6 - .62 * sy)));
    R.render(S, cam); if (opts.onFrame) opts.onFrame(project);
  }
  function project(k, i, v) {      // where page labels go, in px inside the stage
    if (k === 'top1') V.set(r1[i].x, r1[i].top, 0); else if (k === 'rim1') V.set(r1[i].x, y1(v), .46); else if (k === 'foot1') V.set(r1[i].x, 0, .62); else if (k === 'ref') V.set(r1[i].x, y1(v), .5);
    else if (k === 'top2') V.set(r2[i].x, r2[i].top, 0); else if (k === 'foot2') V.set(r2[i].x, 0, 1.2); else if (k === 'guess') V.set(GAP + T2 + 1.0, y2(v), 0); else if (k === 'rim2') V.set(r2[i].x, FLOOR + 4, 0);
    else if (k === 'goal') V.set(MX + (small ? 0 : 1.46), y3(opts.target), 0); else if (k === 'layer') { let y = FLOOR; for (let j = 0; j < i; j++) y += r3.L[j].v / F3 * 4.5; V.set(MX, y + r3.L[i].v / F3 * 2.25, 1.35); } else if (k === 'top3') V.set(MX, r3.top, 0);
    else if (k === 'pfoot') V.set(cols[i].x, small ? 0 : -.16, .72); else if (k === 'pval') V.set(cols[i].x, cols[i].y - .02, small ? .46 : .6);
    V.project(cam); return [(V.x + 1) / 2 * stage.clientWidth, (1 - V.y) / 2 * stage.clientHeight];
  }
  let q = 1, slow = 0;
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.max(Math.min(1.25, devicePixelRatio || 1), Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.75) * q)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!raf) draw(); }
  function loop(now) { const ms = now - last; last = now; if (ms > 34 && ms < 400) { if (++slow > 60 && q > .5) { q -= .2; slow = 0; const k = raf; raf = 1; resize(); raf = k; } } else if (slow > 0) slow -= .5;
    const dt = Math.min(.05, ms / 1000 || .016), n = Math.max(1, Math.ceil(dt / .009)); for (let i = 0; i < n; i++) sim(dt / n); draw(); raf = vis ? requestAnimationFrame(loop) : 0; }
  const settle = () => { if (still) { for (let k = 0; k < 700; k++) sim(.009); dots.visible = false; draw(); } };
  new ResizeObserver(resize).observe(stage); resize();
  return {
    canvas: cv, project,
    go(n, w) { round = n; wide = w ? 1 : 0; settle(); }, fill() { apply1(); settle(); }, oil(k) { oil = k; ref.visible = !k; apply1(); settle(); },
    pair(a, b, col, g) { r2[0].L[0].t = a; r2[1].L[0].t = b; [0, 1].forEach(i => r2[i].L[0].m.material.color.set(COL[col || 'car'])); guess.visible = g != null; if (g != null) guess.position.y = y2(g); settle(); },
    mix(o) { setT(r3, o); settle(); }, item(k) { if (k !== kit2) { kit2 = k; pop = still ? 1 : 0; } settle(); }, prod(i, up) { if (i >= 0 && i !== foc) cols[i].hop = 0; foc = i; growT = up ? 1 : 0; settle(); },
    pick(clientX) { const r = stage.getBoundingClientRect(); let b = -1, bd = 1e9; const q = cols.map((c, i) => project('pval', i)[0]), half = (q[1] - q[0]) / 2; q.forEach((x, i) => { const d = Math.abs(clientX - r.left - x); if (d < bd) { bd = d; b = i; } }); return bd <= half ? b : -1; }, light(k) { glowT = k; settle(); }, look(x) { px = x; },
    burst() { if (still) return; dotT = 0; dots.visible = true; const y = round === 4 ? r3.top : round === 3 ? cols[0].y + 1.2 : 3; dp.forEach((p, i) => { const a = i / N * 6.283 + Math.random() * .3, r = 1 + Math.random() * 1.8; p.x = cx + Math.cos(a) * .5; p.y = y; p.z = Math.sin(a) * .5; p.vx = Math.cos(a) * r; p.vz = Math.sin(a) * r * .8; p.vy = 3 + Math.random() * 2.6; }); },
    valueAt(clientY) { const r = stage.getBoundingClientRect(), a = project2(FLOOR), b = project2(FLOOR + 4); return Math.max(0, Math.min(F2, (a - (clientY - r.top)) / (a - b) * F2)); }, pad() { const y0 = project2(FLOOR + 4), y1 = project2(0); V.set(GAP + T2 - 1.1, 2, 0).project(cam); const a = (V.x + 1) / 2 * stage.clientWidth; V.set(GAP + T2 + 1.1, 2, 0).project(cam); return [a, y0, (V.x + 1) / 2 * stage.clientWidth - a, y1 - y0]; }, inTank(clientX) { const r = stage.getBoundingClientRect(); V.set(GAP + T2 - 1.15, 2, 0).project(cam); const a = (V.x + 1) / 2 * r.width; V.set(GAP + T2 + 1.15, 2, 0).project(cam); const b = (V.x + 1) / 2 * r.width, x = clientX - r.left; return x > a && x < b; },
    show(v) { vis = v; if (v && !raf && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } }, run(s) { for (let k = 0; k < s / .009; k++) sim(.009); draw(); }
  };
  function project2(y) { V.set(GAP + T2, y, 0).project(cam); return (1 - V.y) / 2 * stage.clientHeight; }
}
