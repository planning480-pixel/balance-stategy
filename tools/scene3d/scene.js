/* "สมดุล 4 ด้าน": WebGL scene for the BALANCE home page (source: tools/scene3d). */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import GLYPHS from './glyphs.json';

export function create(stage, opts) {
  const still = opts.still;
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.02;
  R.shadowMap.enabled = true; R.shadowMap.type = T.VSMShadowMap;
  const cv = R.domElement; cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  cv.setAttribute('aria-hidden', 'true'); stage.prepend(cv);

  const S = new T.Scene(), pm = new T.PMREMGenerator(R);
  S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .5;
  const cam = new T.PerspectiveCamera(27, 1, .1, 80);
  const sun = new T.DirectionalLight(0xfff6e8, 2.35); sun.position.set(-2.8, 10.5, 4); sun.castShadow = true;
  const sm = stage.clientWidth < 700 ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm); sun.shadow.radius = 7; sun.shadow.blurSamples = 14; sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 });
  const rim = new T.DirectionalLight(0x9cc8ff, 1.1); rim.position.set(6, 4, -6);
  S.add(sun, rim);

  // ---------- materials & helpers ----------
  const mat = (c, o) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .38, clearcoat: .55, clearcoatRoughness: .22 }, o));
  const gold = new T.MeshStandardMaterial({ color: 0xf2b640, metalness: 1, roughness: .24 });
  const white = mat(0xffffff, { roughness: .5, clearcoat: .25 }), ivory = mat(0xf7f3ea, { roughness: .55, clearcoat: .2 });
  const coin = new T.MeshStandardMaterial({ color: 0xffc440, metalness: .45, roughness: .3 });
  const plateM = new T.MeshPhysicalMaterial({ color: 0x0f2f6e, roughness: .55, clearcoat: .35, clearcoatRoughness: .3, envMapIntensity: .55 });
  const navy = mat(0x14367a, { roughness: .3, clearcoat: 1, clearcoatRoughness: .1 });
  const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
  const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);
  const cyl = (a, b, h, n = 48) => new T.CylinderGeometry(a, b, h, n);
  const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 128);
  const puck = (r, h, e) => { const p = [[0, 0]]; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 16; p.push([r - e + Math.cos(a) * e, e + Math.sin(a) * e]); } for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 16; p.push([r - e + Math.cos(a) * e, h - e + Math.sin(a) * e]); } p.push([0, h]); return lathe(p); };

  // ---------- ground, pivot, plate ----------
  const rig = new T.Group(); S.add(rig);
  const GY = -2.4;
  { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(18,48,105,.5)'); g.addColorStop(.45, 'rgba(18,48,105,.26)'); g.addColorStop(.8, 'rgba(18,48,105,.05)'); g.addColorStop(1, 'rgba(18,48,105,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const b = new T.Mesh(new T.PlaneGeometry(9, 5.6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); b.rotation.x = -Math.PI / 2; b.position.set(.1, GY + .004, 0); S.add(b); }
  mesh(puck(1.35, .2, .07), white, 0, GY, 0, rig); mesh(puck(.95, .16, .06), navy, 0, GY + .2, 0, rig);
  mesh(new T.SphereGeometry(.9, 64, 48), new T.MeshStandardMaterial({ color: 0xf5b93f, metalness: .75, roughness: .26, emissive: 0x7a4a00, emissiveIntensity: .75 }), 0, -.26 - .9, 0, rig);
  const plate = new T.Group(); rig.add(plate);
  mesh(puck(4, .28, .12), plateM, 0, -.28, 0, plate);
  const band = mesh(new T.TorusGeometry(3.995, .05, 20, 200), gold, 0, -.14, 0, plate); band.rotation.x = Math.PI / 2;
  const inlayM = new T.MeshStandardMaterial({ color: 0x3a6fd0, metalness: .1, roughness: .4 });
  const inlay = mesh(new T.RingGeometry(3.79, 3.84, 180), inlayM, 0, .004, 0, plate); inlay.rotation.x = -Math.PI / 2; inlay.castShadow = false;
  const waveM = new T.MeshBasicMaterial({ color: 0xffd278, transparent: true, opacity: 0, depthWrite: false });
  const wave = new T.Mesh(new T.RingGeometry(.93, 1, 128), waveM); wave.rotation.x = -Math.PI / 2; wave.position.y = .012; plate.add(wave);

  // ---------- the four sides ----------
  const POS = [[-2.4, -1.72], [2.4, -1.72], [-2.86, 1], [2.86, 1]];
  const spin = [], beat = [];
  function base() { const g = new T.Group(); mesh(puck(.68, .15, .05), white, 0, 0, 0, g); return g; }
  function revenue() {
    const g = base(), b = new T.Group(); b.position.set(0, .15, -.1); g.add(b);
    mesh(rbox(.98, .07, .66, .02), ivory, 0, .035, 0, b); mesh(rbox(.88, .07, .56, .02), ivory, 0, .105, 0, b);
    mesh(rbox(.6, .46, .3, .02), mat(0x224a91), 0, .37, -.05, b);
    for (let i = 0; i < 4; i++) { const x = -.33 + i * .22; mesh(cyl(.042, .05, .44, 24), white, x, .36, .19, b); mesh(rbox(.13, .035, .13, .01), ivory, x, .155, .19, b); mesh(rbox(.13, .035, .13, .01), ivory, x, .59, .19, b); }
    mesh(rbox(.9, .08, .58, .02), ivory, 0, .645, 0, b);
    const s = new T.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, .27); s.closePath();
    const roof = mesh(new T.ExtrudeGeometry(s, { depth: .52, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3 }), mat(0x224a91), 0, .7, -.26, b); roof.scale.set(.94, 1, 1);
    const c = mesh(cyl(.075, .075, .04, 40), coin, 0, .8, .29, b); c.rotation.x = Math.PI / 2;
    [[-.36, 5], [-.12, 3], [.38, 4]].forEach(([x, n]) => { for (let i = 0; i < n; i++) mesh(cyl(.095, .095, .036, 40), coin, x + (i % 2 ? .008 : -.006), .17 + i * .04, .46, g); });
    return g;
  }
  function health() {
    const g = base(), s = new T.Shape();
    s.moveTo(0, -.42); s.bezierCurveTo(-.1, -.3, -.5, -.08, -.5, .18); s.bezierCurveTo(-.5, .4, -.33, .5, -.2, .48); s.bezierCurveTo(-.1, .47, -.03, .4, 0, .31);
    s.bezierCurveTo(.03, .4, .1, .47, .2, .48); s.bezierCurveTo(.33, .5, .5, .4, .5, .18); s.bezierCurveTo(.5, -.08, .1, -.3, 0, -.42);
    const geo = new T.ExtrudeGeometry(s, { depth: .1, curveSegments: 40, bevelEnabled: true, bevelThickness: .15, bevelSize: .1, bevelOffset: -.05, bevelSegments: 14 }); geo.translate(0, 0, -.05);
    const h = mesh(geo, mat(0xe83e55, { roughness: .22, clearcoat: 1, clearcoatRoughness: .08 }), 0, .76, 0, g); h.rotation.y = -.22; beat.push(h);
    const p = new T.Group(); p.position.set(0, .06, .215); h.add(p);
    mesh(rbox(.26, .085, .05, .02), white, 0, 0, 0, p); mesh(rbox(.085, .26, .05, .02), white, 0, 0, 0, p);
    mesh(cyl(.09, .16, .12, 40), coin, 0, .2, 0, g); return g;
  }
  function environment() {
    const g = base(); mesh(puck(.6, .06, .025), mat(0x5fc77f, { roughness: .7, clearcoat: 0 }), 0, .14, 0, g);
    const trunk = mat(0x8a5a3a, { roughness: .8, clearcoat: 0 }), l1 = mat(0x2aa755, { roughness: .6, clearcoat: .15 }), l2 = mat(0x43c06c, { roughness: .6, clearcoat: .15 });
    const tree = (x, z, k) => { const t = new T.Group(); t.position.set(x, .2, z); t.scale.setScalar(k); g.add(t); mesh(cyl(.045, .065, .36, 20), trunk, 0, .16, 0, t);
      [[0, .55, 0, .27, l1], [-.17, .43, .06, .19, l2], [.18, .45, .03, .2, l1], [.03, .75, .02, .2, l2]].forEach(q => mesh(new T.SphereGeometry(q[3], 32, 24), q[4], q[0], q[1], q[2], t)); };
    tree(.2, .02, .95); tree(-.16, .32, .56);
    mesh(cyl(.022, .04, 1.12, 24), white, -.36, .74, -.16, g);
    const hub = new T.Group(); hub.position.set(-.36, 1.3, -.09); g.add(hub); mesh(new T.SphereGeometry(.05, 24, 16), white, 0, 0, 0, hub);
    for (let i = 0; i < 3; i++) { const a = new T.Group(); a.rotation.z = i * Math.PI * 2 / 3; hub.add(a); const s = new T.Shape(); s.moveTo(-.018, 0); s.quadraticCurveTo(-.05, .12, -.012, .44); s.lineTo(.012, .44); s.lineTo(.018, 0);
      mesh(new T.ExtrudeGeometry(s, { depth: .016, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 2 }), white, 0, .03, 0, a); }
    spin.push(hub); return g;
  }
  function business() {
    const g = base();
    [[-.36, .34, 0x74c9f7], [-.12, .52, 0x3db1f1], [.12, .74, 0x1e5ac6], [.36, .98, 0x224a91]].forEach(q => mesh(rbox(.19, q[1], .24, .035), mat(q[2], { clearcoat: .9 }), q[0], .15 + q[1] / 2, -.06, g));
    const pts = [[-.42, .5], [-.14, .74], [.06, .82], [.36, 1.28]].map(p => new T.Vector3(p[0], p[1] + .06, .14)), c = new T.CatmullRomCurve3(pts);
    mesh(new T.TubeGeometry(c, 48, .03, 16), gold, 0, 0, 0, g); mesh(new T.SphereGeometry(.03, 16, 12), gold, pts[0].x, pts[0].y, .14, g);
    const cone = mesh(new T.ConeGeometry(.085, .17, 32), gold, 0, 0, 0, g), d = c.getTangent(1); cone.position.copy(pts[3]).addScaledVector(d, .05); cone.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d);
    return g;
  }
  const tok = [revenue, health, environment, business].map((f, i) => {
    const g = f(); g.position.set(POS[i][0], 0, POS[i][1]); g.rotation.y = POS[i][0] < 0 ? .16 : -.16; plate.add(g);
    g.traverse(o => { o.userData.side = i; }); return { g, sx: Math.sign(POS[i][0]), sz: Math.sign(POS[i][1]), on: false, y: 7, v: 0, sq: 0, sv: 0 };
  });

  // ---------- BA LA N C E ----------
  const BZ = .42; let X = 0; const W = { BA: .94, LA: .94, N: .6, C: .6, E: .6 }, COL = { BA: 0x2aa755, LA: 0x224a91, N: 0x839099, C: 0xff7800, E: 0x3db1f1 };
  const letterM = mat(0xffffff, { roughness: .35, clearcoat: .5 }), blocks = [], total = 3.68 + .28;
  Object.keys(W).forEach((k, i) => {
    const w = W[k], H = .84, g = new T.Group(), x = -total / 2 + X + w / 2; X += w + .07; g.position.set(x, 0, BZ); plate.add(g);
    const slot = mesh(rbox(w * .96, .04, .56, .018), mat(COL[k]), x, .004, BZ, plate); slot.castShadow = false;
    mesh(rbox(w, H, .62, .085), mat(COL[k], { roughness: .26, clearcoat: 1, clearcoatRoughness: .08 }), 0, H / 2, 0, g);
    const q = GLYPHS[k], sp = new T.ShapePath();
    q.c.forEach(c => { if (c[0] === 'M') sp.moveTo(c[1], c[2]); else if (c[0] === 'L') sp.lineTo(c[1], c[2]); else if (c[0] === 'Q') sp.quadraticCurveTo(c[1], c[2], c[3], c[4]); else if (c[0] === 'C') sp.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); });
    let shapes = sp.toShapes(false); const area = a => a.reduce((s, h) => s + Math.abs(T.ShapeUtils.area(h.getPoints())), 0), alt = sp.toShapes(true); if (alt.length < shapes.length || (alt.length === shapes.length && area(alt) > area(shapes))) shapes = alt;
    const geo = new T.ExtrudeGeometry(shapes, { depth: .05, curveSegments: 14, bevelEnabled: true, bevelSize: .008, bevelThickness: .014, bevelSegments: 3 }); geo.translate(-q.cx, -q.cy, 0);
    const L = mesh(geo, letterM, 0, H / 2, .3, g); L.scale.set(.6, .6, 1);
    blocks.push({ g, s: 0, v: 0, d: i * .12 });
  });

  // ---------- gold & brand specks when it balances ----------
  const N = 54, dots = new T.InstancedMesh(new T.SphereGeometry(.045, 12, 8), new T.MeshStandardMaterial({ roughness: .3, metalness: .2 }), N), dp = [], M4 = new T.Matrix4();
  const GOLD = new T.Color(0xffc23e);
  const pal = [0xf2b640, 0x2aa755, 0x3db1f1, 0xff7800, 0xf2b640, 0xffffff];
  for (let i = 0; i < N; i++) { dots.setColorAt(i, new T.Color(pal[i % 6])); dp.push({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0 }); }
  dots.frustumCulled = false; dots.visible = false; S.add(dots); let dotT = 9;
  function burst() { dotT = 0; dots.visible = true; dp.forEach((p, i) => { const a = i / N * Math.PI * 2 + Math.random() * .3, r = 1.2 + Math.random() * 1.6; p.x = Math.cos(a) * .6; p.y = .5; p.z = Math.sin(a) * .4; p.vx = Math.cos(a) * r; p.vz = Math.sin(a) * r * .8; p.vy = 4.2 + Math.random() * 2.6; }); }

  // ---------- motion ----------
  let ax = 0, az = 0, vx = 0, vz = 0, px = 0, pz = 0, yaw = 0, yawV = 0, yawT = 0, full = false, since = 0, waveT = 9, glow = 0, time = 0, raf = 0, last = 0, vis = false;
  function sim(dt) {
    time += dt; let gx = px, gz = pz;
    tok.forEach(t => {
      if (t.on) {
        if (t.y > 0 || t.v) { t.v -= 21 * dt; t.y += t.v * dt; if (t.y <= 0) { t.y = 0; if (t.v < -1.6) { vx += t.sx * .5; vz += t.sz * .34; t.sv -= 3.2; t.v *= -.22; } else t.v = 0; } }
        if (t.y < .25) { gx += t.sx * .098; gz += t.sz * .07; }
      } else if (t.y < 7) { t.v += 24 * dt; t.y = Math.min(7, t.y + t.v * dt); }
      t.sv += (-t.sq * 260 - t.sv * 14) * dt; t.sq += t.sv * dt;
    });
    vx += ((gx - ax) * 52 - vx * 4.9) * dt; ax += vx * dt; vz += ((gz - az) * 52 - vz * 4.9) * dt; az += vz * dt;
    const all = tok.every(t => t.on && t.y < .02);
    if (all && !full) { full = true; since = 0; waveT = 0; burst(); opts.onFull && opts.onFull(); }
    if (!all) full = false; since += dt; waveT += dt; dotT += dt;
    glow += ((full ? 1 : 0) - glow) * Math.min(1, dt * 4);
    blocks.forEach(b => { const goal = full && since > .12 + b.d ? 1 : 0; b.v += ((goal - b.s) * 150 - b.v * 12) * dt; b.s += b.v * dt; });
    yawV += ((yawT - yaw) * 30 - yawV * 9) * dt; yaw += yawV * dt;
    if (dotT < 2.6) dp.forEach(p => { p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; });
    else dots.visible = false;
  }
  function draw() {
    plate.rotation.set(az, 0, -ax); rig.rotation.y = yaw;
    tok.forEach(t => { t.g.visible = t.y < 6.9; t.g.position.y = t.y; const q = Math.max(-.3, Math.min(.3, t.sq)); t.g.scale.set(1 - q * .5, 1 + q, 1 - q * .5); });
    blocks.forEach(b => { const s = Math.max(.0001, b.s); b.g.visible = b.s > .02; b.g.scale.set(Math.min(1, .5 + s * .5), s, Math.min(1, .5 + s * .5)); b.g.rotation.y = (1 - Math.min(1, s)) * 1.6; });
    spin.forEach(h => { h.rotation.z = -time * 1.7; });
    beat.forEach(h => { const b = Math.pow(Math.max(0, Math.sin(time * 4.2)), 8) * .05; h.scale.setScalar(1 + b); h.rotation.y = -.22 + Math.sin(time * .9) * .16; });
    inlayM.color.set(0x3a6fd0).lerp(GOLD, glow);
    const w = Math.min(1, waveT / 1.15), e = 1 - Math.pow(1 - w, 3); wave.scale.setScalar(  .3 + e * 3.6); waveM.opacity = w < 1 ? (1 - w) * .95 : 0;
    if (dots.visible) { const k = Math.max(0, Math.min(1, (2.4 - dotT) * 1.4)); dp.forEach((p, i) => { const s = p.y < GY ? 0 : k; M4.makeScale(s, s, s).setPosition(p.x, p.y, p.z); dots.setMatrixAt(i, M4); }); dots.instanceMatrix.needsUpdate = true; }
    R.render(S, cam); labels();
  }
  const V = new T.Vector3();
  function labels() {
    if (!opts.labels) return; const w = stage.clientWidth, h = stage.clientHeight;
    opts.labels.forEach((el, i) => {
      const back = i < 2, half = el.offsetWidth / 2;
      if (back) V.set(POS[i][0] * 1.08, 1.5, POS[i][1]); else V.set(POS[i][0] * 1.12, -.5, 2.6);
      rig.localToWorld(V); V.project(cam);
      const x = Math.max(half + 6, Math.min(w - half - 6, (V.x + 1) / 2 * w)), y = (1 - V.y) / 2 * h;
      el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,' + (back ? '-100%' : '0') + ')';
    });
  }
  let q = 1, slow = 0;   // quality steps down by itself on slower devices
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    R.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.75) * q); R.setSize(w, h, false); cam.aspect = w / h;
    const need = 8.7 / (2 * Math.tan(cam.fov * Math.PI / 360)), dist = Math.max(need / cam.aspect * .98, 13), el = .27;
    cam.position.set(0, Math.sin(el) * dist, Math.cos(el) * dist); cam.lookAt(0, -.42, 0); cam.updateProjectionMatrix(); if (!raf) draw();
  }
  function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); const ms = now - last; last = now; if (ms > 30 && ms < 400) { if (++slow > 45 && q > .55) { q -= .22; slow = 0; const k = raf; raf = 1; resize(); raf = k; } } else if (slow > 0) slow -= .5; const n = Math.max(1, Math.ceil(dt / .009)); for (let i = 0; i < n; i++) sim(dt / n); draw(); raf = vis ? requestAnimationFrame(loop) : 0; }
  const ray = new T.Raycaster(), P2 = new T.Vector2();
  new ResizeObserver(resize).observe(stage); resize();
  return {
    set(i, on) { const t = tok[i]; t.on = on; t.v = 0; if (still) { for (let k = 0; k < 700; k++) sim(.009); dots.visible = false; waveT = 9; time = 0; draw(); } },
    show(v) { vis = v; if (v && !raf && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    lean(x, z) { px = x * .1; pz = z * .07; }, turn(a) { yawT = Math.max(-.6, Math.min(.6, a)); },
    hit(x, y) { const r = cv.getBoundingClientRect(); P2.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(P2, cam); const h = ray.intersectObject(plate, true).find(o => o.object.visible); return h && h.object.userData.side !== undefined ? h.object.userData.side : -1; },
    run(sec) { for (let k = 0; k < sec / .009; k++) sim(.009); draw(); }, canvas: cv
  };
}
