// Boot, quality levels, input, frame loop.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { Spectrum } from './spectrum.js';
import { Sky } from './sky.js';
import { Ocean } from './ocean.js';
import { FX } from './fx.js';
import { Post } from './post.js';
import { sunVec } from './weather.js';
import { SHIPS, shipMaterials, flagTexture, textTexture } from './ship.js';
import { karst, harbour, worldMaterials, floaters } from './world.js';
import { woodTextures, canvasTextures, rockTextures } from './noise-tex.js';
import { GameAudio } from './audio.js';
import { UI, $ } from './ui.js';
import { Game } from './game.js';
import { Teaser } from './teaser.js';
import { Cine } from './cine.js';
import { clamp, damp, lerp } from './util.js';

const qs = new URLSearchParams(location.search), TEST = window.__test ?? (qs.has('test') ? {} : null), store = { get(k, d) { try { return localStorage.getItem('nava-' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('nava-' + k, v); } catch { /* private mode */ } } };
const QUALITY = {
  low: { level: 0, N: 128, grid: 64, cell: 0.8, wake: 192, aniso: 2, msaa: 0, fxaa: 1, bloom: 1, parts: 520, rain: 1700, fx: 0.55, sky: [768, 288, 22, 56], shadow: 1024, dpr: [0.6, 1.0], tex: 256 },
  mid: { level: 1, N: 128, grid: 80, cell: 0.6, wake: 256, aniso: 4, msaa: 4, fxaa: 0, bloom: 1, parts: 900, rain: 3200, fx: 0.8, sky: [1024, 352, 28, 48], shadow: 1536, dpr: [0.7, 1.35], tex: 512 },
  high: { level: 2, N: 128, grid: 96, cell: 0.5, wake: 384, aniso: 8, msaa: 4, fxaa: 0, bloom: 1, parts: 1500, rain: 6000, fx: 1, sky: [1536, 512, 38, 40], shadow: 2048, dpr: [0.75, 1.6], tex: 512 },
  ultra: { level: 2, N: 256, grid: 128, cell: 0.35, wake: 512, aniso: 16, msaa: 4, fxaa: 0, bloom: 1, parts: 2200, rain: 9000, fx: 1.3, sky: [2048, 640, 48, 40], shadow: 4096, dpr: [1, 2], tex: 512 },
};
const tick = () => new Promise((r) => (document.hidden ? setTimeout(r, 0) : requestAnimationFrame(() => r())));

async function boot() {
  const ui = new UI(); ui.progress(0.04, 'กำลังเปิดระบบภาพ');
  const coarse = matchMedia('(pointer:coarse)').matches, want = TEST?.q ?? store.get('q', 'auto');
  let gpu = false; try { gpu = !!(navigator.gpu && !TEST?.gl && (await navigator.gpu.requestAdapter())); } catch { gpu = false; }
  const auto = coarse ? (gpu ? 'mid' : 'low') : gpu ? 'high' : 'mid', key = QUALITY[want] ? want : auto, q = QUALITY[key]; if (coarse && key === 'mid') { q.msaa = 0; q.fxaa = 1; } // phones: the cheaper edge smoothing
  const canvas = $('#c'), r = new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: !gpu, powerPreference: 'high-performance' }); await r.init();
  const backend = r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  let dpr = clamp(Math.min(devicePixelRatio || 1, q.dpr[1]), q.dpr[0], q.dpr[1]); if (coarse) dpr = Math.min(dpr, (q.dpr[0] + q.dpr[1]) / 2 + 0.1);
  ui.progress(0.12, 'กำลังก่อเมฆและท้องฟ้า'); await tick();
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.35, 16000), sky = new Sky(r, { width: q.sky[0], height: q.sky[1], steps: q.sky[2], slices: q.sky[3] }); scene.environmentNode = sky.env;
  ui.progress(0.26, 'กำลังคำนวณคลื่นทะเล'); await tick();
  const spec = new Spectrum(q.N), ocean = new Ocean(r, spec, sky, q), sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 190 }); sun.shadow.bias = -0.0007; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  const sh = THREE.TSL.shadow(sun); sun.shadow.shadowNode = sh; ocean.shadowNode = sh; ocean.mat.colorNode = ocean._shade(THREE.TSL.varying(THREE.TSL.vec2(0), 'vX0')); scene.add(sky.dome, ocean.mesh);
  const lamp = new THREE.PointLight(0xffa24a, 0, 46, 1.6); scene.add(lamp);
  // haze for everything that uses a standard material
  const { positionWorld, cameraPosition, length, Fn, mix, output, vec4 } = THREE.TSL; scene.fogNode = Fn(() => { const v = positionWorld.sub(cameraPosition).toVar(), d = length(v).toVar(); return vec4(mix(output.rgb, sky.hazeColor(v.div(d)), sky.hazeAmount(d, positionWorld.y)), output.a); })();
  ui.progress(0.4, 'กำลังต่อเรือ'); await tick(); try { await Promise.race([Promise.all([document.fonts.load('700 74px Kanit', 'ประเทศไทย'), document.fonts.load('500 16px Kanit', 'ก')]), new Promise((s) => setTimeout(s, 2500))]); } catch { /* fallback font */ }
  const tex = { wood: woodTextures(q.tex), canvas: canvasTextures(q.tex), rock: rockTextures(q.tex), flag: flagTexture(), nameA: textTexture('ประเทศไทย', '#0d2f66', 760), nameB: textTexture('วินัยการคลัง + เสถียรภาพ', '#0d2f66', 1700) };
  const { uniform } = THREE.TSL, sea = { uWet: uniform(0), uTime: uniform(0), uGlow: uniform(0.2), uPx: uniform(0.0015), uSunDir: ocean.u.sunDir, uSunCol: ocean.u.sunCol }, mats = shipMaterials(tex, sea), wm = worldMaterials(tex, sea), crewMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.82 });
  ui.progress(0.56, 'กำลังปั้นเกาะแก่ง'); await tick(); const karsts = []; for (const s of [1, 2, 3, 4]) { karsts.push(karst(s)); await tick(); } const port = harbour(false), home = harbour(true), float = floaters();
  ui.progress(0.7, 'กำลังเรียกลูกเรือ'); await tick(); const fx = new FX(scene, sky, ocean, q), audio = new GameAudio(); audio.vol = +store.get('vol', 0.8); audio.music = +store.get('music', 0.7); audio.muted = store.get('mute', '0') === '1'; if (!TEST) audio.preload(coarse);
  const game = new Game({ scene, cam, sky, ocean, spec, fx, ui, audio, mats, wm, crewMat, tex, karsts, port, home, float, q }); game.opt.diff = +store.get('diff', 1); game.quiz = store.get('quiz', '1') === '1'; game.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let post = new Post(r, scene, cam, q, sky), cine = null;

  // ---- weather → light, water, lens ---------------------------------------------------------------------------------------------------
  const sd = new THREE.Vector3(), sp = new THREE.Vector3(), wx = { rain: 0, wx: 0, wz: 0, flashGain: 1 }; let time = 40, sunTex = 0;
  function light(dt) {
    const W = game.W, u = ocean.u; sunVec(W.el, W.az, sd); W.sunDir = sd; sky.setWeather(W); const l = sky.sunLight(sd, W.haze), k = W.sunVis * W.moon, link = 1 - Math.min(game.stats?.data ?? 0, 8) * 0.075 * (W.night ?? 0), fog = W.fog * link * (game.focus === 2 ? 0.8 : 1);
    sky.uSunDir.value.copy(sd); sky.uSunDisc.value.set(l[0], l[1], l[2]).multiplyScalar(k * (W.night > 0.5 ? 2 : 1)); u.sunDir.value.copy(sd); u.sunCol.value.set(l[0], l[1], l[2]).multiplyScalar(20 * k); sun.color.setRGB(l[0], l[1], l[2]); sun.intensity = 20 * k; u.deep.value.fromArray(W.deep); u.scat.value.fromArray(W.scat); u.rain.value = W.rain; u.foamAmt.value = W.foam; sky.fogDens.value = fog; sky.uStars.value = W.night; sky.uRainbow.value = W.bow; sky.uSea.value.set(W.amb[0] * 0.10 + W.deep[0], W.amb[1] * 0.16 + W.deep[1], W.amb[2] * 0.20 + W.deep[2]); fx.amb.value.set(W.amb[0], W.amb[1], W.amb[2]).multiplyScalar(0.95);
    // shadow box follows the ship in whole texels so edges do not crawl
    const p = game.p, txl = 68 / q.shadow, t = sun.target.position; sp.set(p.x, p.y + 5, p.z); const m = sun.shadow.camera.matrixWorldInverse; sp.applyMatrix4(m); const ox = sp.x - Math.round(sp.x / txl) * txl, oy = sp.y - Math.round(sp.y / txl) * txl; t.set(p.x, p.y + 5, p.z); sun.position.copy(t).addScaledVector(sd.y > 0.02 ? sd : sp.set(sd.x, 0.05, sd.z).normalize(), 95); if (Number.isFinite(ox)) { const e = sun.shadow.camera.matrixWorld.elements; for (const o of [t, sun.position]) { o.x -= e[0] * ox + e[4] * oy; o.y -= e[1] * ox + e[5] * oy; o.z -= e[2] * ox + e[6] * oy; } } sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    sea.uWet.value = damp(sea.uWet.value, clamp(W.rain * 1.3 + W.sea * 0.25), 0.6, dt); sea.uTime.value = time; const dark = clamp(1 - k * 1.4) * 0.6 + W.night * 1.8; sea.uGlow.value = 0.25 + dark * 1.6; game.lampK = Math.max(0, (game.lampK ?? 0) - dt * 7); const lw = game.ship.spots.lamp; sp.copy(lw).applyMatrix4(game.ship.g.matrixWorld); lamp.position.copy(sp); lamp.intensity = 2 + dark * 16 + game.lampK * 80; u.lamp.value.set(sp.x, sp.y, sp.z, dark * 0.6 + game.lampK * 3);
    const P = post.u; P.exp.value = damp(P.exp.value, W.exp, 1.5, dt); P.warm.value = W.warm; P.time.value = time; P.wet.value = damp(P.wet.value, W.rain * 0.55, 1, dt); game.splashK = Math.max(0, (game.splashK ?? 0) - dt * 0.55); P.splash.value = clamp(game.splashK); P.aspect.value = cam.aspect; P.sat.value = 1.06; sp.copy(sd).multiplyScalar(4000).add(cam.position).project(cam); const vis = sp.z < 1 ? clamp(1.5 - Math.max(Math.abs(sp.x), Math.abs(sp.y))) : 0; P.sun.value.set(sp.x * 0.5 + 0.5, 0.5 - sp.y * 0.5, vis * W.sunVis * (W.night > 0.5 ? 0.3 : 1));
    wx.rain = W.rain; const gw = 3 + W.wind * 9; wx.wx = gw * 0.55 + game.gust * 14; wx.wz = -gw * 0.6; wx.flashGain = W.night > 0.5 ? 0.35 : 0.8; sea.uPx.value = fx.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / ((cine?.on ? cine.frame()[1] : innerHeight) * dpr);
  }
  function step(dt, draw = true) {
    time += dt; spec.update(time, game.W.sea); game.update(dt, time); light(dt); if (!draw) { fx.update(dt, cam, wx); ocean.nEm = 0; return; }
    ocean.update(time, dt, cam.position, game.p); sky.update(dt); fx.update(dt, cam, wx); audio.update(dt, game.audioState()); post.render();
  }
  function resize() { const [w, h] = cine?.on ? cine.frame() : [innerWidth, innerHeight]; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } addEventListener('resize', () => (cine?.on ? cine.fit() : resize())); resize();
  cine = new Cine({ game, sky, ocean, spec, fx, cam, scene, light, lamp, audio, ui, r, resize, wx, clock: (v) => (v === undefined ? time : (time = v)), film: () => { const p = new Post(r, scene, cam, q, sky, true); return p; }, swap: (p) => { const o = post; post = p; return o; } });
  ui.progress(0.82, 'กำลังปล่อยน้ำทะเล'); await tick(); light(1); post.u.exp.value = game.W.exp; if (!TEST?.lazy) { sky.bakeNow(); ui.progress(0.86, 'กำลังซ้อมรับพายุ'); await tick(); step(1 / 60); game.warm(() => { fx.update(0.02, cam, { ...wx, rain: 1 }); post.render(); }); ui.progress(0.96, 'พร้อมออกเรือ'); await tick(); step(1 / 60); }

  // ---- input ------------------------------------------------------------------------------------------------------------------------------------------
  const I = game.input, K = game.keys; const setSail = (d) => { if (game.state !== 'play') return; const s = clamp(game.sail + d, 0, 3); if (s !== game.sail) { game.sail = s; audio.sail(); audio.creak(1.5); } };
  addEventListener('keydown', (e) => { if (tz.on) { if (e.code === 'Escape') tz.stop('menu'); else if (e.code === 'KeyM') setMute(!audio.muted); return; } if (cine.on) { if (e.code === 'Escape') cine.stop('menu'); else if (e.code === 'KeyM') setMute(!audio.muted); return; } if (game.asking && ui.askKey(e)) return; if (e.repeat) return; if (/^(Space|Arrow)/.test(e.code) && !$('#panel').contains(document.activeElement)) e.preventDefault(); K[e.code] = 1; if (e.code === 'KeyW' || e.code === 'ArrowUp') setSail(1); if (e.code === 'KeyS' || e.code === 'ArrowDown') setSail(-1); if (e.code === 'KeyF') game.hammer(); if (e.code === 'KeyM') setMute(!audio.muted); if (/^Digit[1-5]$/.test(e.code)) game.setFocus(+e.code[5] - 1); if (e.code === 'Escape' || e.code === 'KeyP') pause(); }); addEventListener('keyup', (e) => (K[e.code] = 0)); addEventListener('blur', () => { for (const k in K) K[k] = 0; I.fire = I.brace = false; });
  let drag = null; canvas.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; canvas.setPointerCapture?.(e.pointerId); }); canvas.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId) return; I.lookX += e.clientX - drag.x; I.lookY += e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => (drag = null)); addEventListener('contextmenu', (e) => e.preventDefault());
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); on(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => off?.()); };
  hold('#bFire', () => (I.fire = true), () => (I.fire = false)); hold('#bBrace', () => (I.brace = true), () => (I.brace = false)); hold('#bPatch', () => game.hammer()); hold('#sUp', () => setSail(1)); hold('#sDn', () => setSail(-1)); ui.crew.forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); game.setFocus(i); }));
  { const w = $('#steer'); let s = null; w.addEventListener('pointerdown', (e) => { e.preventDefault(); w.setPointerCapture?.(e.pointerId); const b = w.getBoundingClientRect(); s = { x: b.left + b.width / 2, w: b.width * 0.42 }; I.rudder = clamp((e.clientX - s.x) / s.w, -1, 1); }); w.addEventListener('pointermove', (e) => { if (s) I.rudder = clamp((e.clientX - s.x) / s.w, -1, 1); }); for (const n of ['pointerup', 'pointercancel']) w.addEventListener(n, () => { s = null; I.rudder = 0; }); }
  const pad = () => { const g = navigator.getGamepads?.().find((x) => x); if (!g) return; const dz = (v) => (Math.abs(v) < 0.14 ? 0 : v), B = (i) => g.buttons[i]?.pressed, P = (pad.p ??= {}), once = (i, f) => { if (B(i) && !P[i]) f(); P[i] = B(i); }; I.rudder = dz(g.axes[0]); I.lookX += dz(g.axes[2] ?? 0) * 9; I.lookY += dz(g.axes[3] ?? 0) * 6; I.fire = B(7) || B(0); I.brace = B(6) || B(1); once(12, () => setSail(1)); once(13, () => setSail(-1)); once(2, () => game.hammer()); once(5, () => game.setFocus((game.focus + 1) % 5)); once(4, () => game.setFocus((game.focus + 4) % 5)); once(9, pause); };

  // ---- menus --------------------------------------------------------------------------------------------------------------------------------------------
  let teaserMute = null; const mB = $('#bMute'), setMute = (v) => { audio.mute(v); teaserMute?.(v); store.set('mute', v ? 1 : 0); mB.setAttribute('aria-pressed', v); mB.setAttribute('aria-label', v ? 'เปิดเสียง' : 'ปิดเสียง'); }; setMute(audio.muted); mB.onclick = () => setMute(!audio.muted); for (const n of ['pointerup', 'click', 'keydown']) addEventListener(n, () => audio.start(), true); // sound may only begin after a touch or a key
  // the teaser: a first visit is offered it before the title, later it waits behind a button
  const tz = new Teaser({ cine, audio, ui }), stopFilm = (how) => (tz.on ? tz.stop(how) : cine.stop(how)); teaserMute = (v) => tz.mute(v);
  const film = () => { audio.start(); store.set('film', '1'); $('#tzGate').hidden = true; ui.show('#menu', false); tz.play((how) => { if (how === 'game') { audio.setVol(audio.vol); game.start(); ui.show('#hud', true); ui.cine(false); ui.veil(false); canvas.focus({ preventScroll: true }); } else { ui.show('#menu', true); ui.veil(false); } }); };
  $('#bFilm').onclick = film; $('#tzPlay').onclick = film; $('#tzPass').onclick = () => { store.set('film', '1'); $('#tzGate').hidden = true; ui.show('#menu', true); }; $('#tzSkip').onclick = () => stopFilm('menu'); $('#tzGo').onclick = () => stopFilm('game'); $('#tzHome').onclick = () => stopFilm('menu'); $('#tzRe').onclick = () => stopFilm('again'); $('#bFilm').addEventListener('pointerenter', () => tz.ready(), { once: true });
  let paused = false; const list = [SHIPS.sampan, SHIPS.clipper, SHIPS.galleon];
  const opts = () => ({ vol: audio.vol, music: audio.music, q: want, diff: game.opt.diff, quiz: game.quiz, backend }), onOpt = (k, v) => { store.set(k, v); if (k === 'vol') audio.setVol(v); else if (k === 'music') audio.setMusic(v); else if (k === 'diff') game.opt.diff = v; else if (k === 'quiz') game.quiz = v === 1; else if (k === 'q') location.reload(); };
  const pickShip = (id) => { game.setShip(id); game.reset(true); ui.shipInfo(SHIPS[id]); store.set('ship', id); audio.start(); audio.click(); }; const first = SHIPS[store.get('ship', 'sampan')]?.stat ? store.get('ship', 'sampan') : 'sampan'; if (first !== 'sampan') { game.setShip(first); game.reset(true); } ui.menuShips(list, first, pickShip); ui.shipInfo(SHIPS[first]);
  const start = () => { audio.start(); audio.setVol(audio.vol); ui.show('#menu', false); ui.veil(true); setTimeout(() => { game.start(); ui.show('#hud', true); ui.cine(false); ui.veil(false); canvas.focus({ preventScroll: true }); }, 700); };
  const saved = () => { try { const c = JSON.parse(localStorage.getItem('nava-ckpt')); return c && SHIPS[c.ship] && c.data ? c : null; } catch { return null; } }, cont = () => { $('#bCont').hidden = !saved(); }; cont(); new MutationObserver(cont).observe($('#menu'), { attributes: true, attributeFilter: ['hidden'] });
  $('#bCont').onclick = () => { const c = saved(); if (!c) return; audio.start(); ui.show('#menu', false); ui.veil(true); setTimeout(() => { game.resume(c); ui.show('#hud', true); ui.cine(false); ui.veil(false); canvas.focus({ preventScroll: true }); }, 700); };
  $('#bBook').onclick = () => ui.book(() => ui.close()); ui.bookCount(); $('#bStart').onclick = start; $('#bHow').onclick = () => ui.how(() => ui.close()); $('#bSet').onclick = () => ui.settings(opts(), onOpt, () => ui.close());
  function pause() { if (cine.on || tz.on) return; if (paused) { resume(); return; } if (game.state !== 'play' || game.asking) return; paused = true; audio.pause(true); const menu = () => ui.pause(resume, () => ui.settings(opts(), onOpt, menu), () => ui.how(menu), () => ui.book(menu), () => { resume(); game.quit(); }); menu(); } function resume() { paused = false; ui.close(); audio.pause(false); canvas.focus({ preventScroll: true }); } $('#bPause').onclick = pause; document.addEventListener('visibilitychange', () => { audio.hide(document.hidden); if (document.hidden && game.state === 'play' && !paused) pause(); });

  // ---- loop with adaptive resolution ----------------------------------------------------------------------------------------------------------------------
  if (TEST) { Object.assign(window, { G: { game, step, post, r, ui, cam, sky, ocean, spec, fx, audio, start, SHIPS, resize, light, cine } }); $('#menu').hidden = false; ui.loaded(); window.ready = 1; return; }
  let last = performance.now(), acc = 0, n = 0, hot = 0, slow = 0, want2 = 0, cap = 9; // want2: a new resolution, applied before the next frame is drawn (a canvas resized after drawing shows blank)
  const ideal = coarse ? 1000 / 45 : 1000 / 58;
  r.setAnimationLoop(() => { const now = performance.now(), ms = now - last; last = now; if (tz.on) return; if (cine.on) { if (want2) { dpr = want2; want2 = 0; resize(); } cine.live(Math.min(ms / 1000, 0.05)); return; } pad(); if (paused) return; if (want2) { dpr = want2; want2 = 0; resize(); } step(Math.min(ms / 1000, 0.05) * (game.asking ? 0.06 : 1)); // the sea almost stops while a question is open
   if (ms < 250) { acc += ms; n++; } if (n >= 40) { const m = acc / n; acc = n = 0; if (++hot > 2) { let d = dpr; if (m > ideal * 1.18) d = Math.max(q.dpr[0], dpr * (m > ideal * 1.7 ? 0.82 : 0.91)); else if (m < ideal * 0.8) d = Math.min(q.dpr[1], devicePixelRatio || 1, cap, dpr * 1.08); if (Math.abs(d - dpr) > 0.03) { if (d < dpr) cap = dpr * 0.96; want2 = d; hot = 0; } else if (m > ideal * 1.6 && ++slow === 3) { q.fx *= 0.6; fx.rainMax = 0.55; if (key !== 'low') ui.feed('เครื่องทำงานหนัก ลดภาพได้ที่ ตั้งค่า', '#ffd278'); } } } });
  ui.progress(1); if (store.get('film', '0') === '1') $('#menu').hidden = false; else { $('#tzGate').hidden = false; tz.ready(); } ui.loaded();
}
boot().catch((e) => { console.error(e); const t = document.querySelector('#loadT'); if (t) t.textContent = 'เปิดเกมไม่สำเร็จบนเครื่องนี้ ลองเปิดด้วย Chrome หรือ Safari รุ่นล่าสุด (' + (e?.message ?? e).toString().slice(0, 120) + ')'; });
