/* "สมดุล 4 ด้าน" v2: realistic WebGL scene for the BALANCE home page (source: tools/scene3d). */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import GLYPHS from './glyphs.json';
const A = '/assets/scene/';

const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = A + src; });
const tex = (i, srgb = true, rep) => { const t = new T.Texture(i); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); } t.anisotropy = 8; t.needsUpdate = true; return t; };
const canvasTex = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
async function treeGeo(name) {
  const b = await (await fetch(A + name + '.bin')).arrayBuffer(), d = new DataView(b), out = []; let o = 0;
  for (let k = 0; k < 2; k++) {
    const n = d.getUint32(o, true), m = d.getUint32(o + 4, true), um = d.getFloat32(o + 8, true); o += 12;
    const g = new T.BufferGeometry(), P = new Float32Array(n * 3), U = new Float32Array(n * 2), N = new Float32Array(n * 3), I = new Uint16Array(m);
    for (let i = 0; i < n * 3; i++, o += 2) P[i] = d.getInt16(o, true) / 32000; for (let i = 0; i < n * 2; i++, o += 2) U[i] = d.getInt16(o, true) / 32000 * um;
    for (let i = 0; i < n * 3; i++, o++) N[i] = d.getInt8(o) / 127; for (let i = 0; i < m; i++, o += 2) I[i] = d.getUint16(o, true);
    if (o % 4) o += 4 - o % 4;
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(new T.BufferAttribute(I, 1)); out.push(g);
  }
  return out;
}

export async function create(stage, opts) {
  const still = opts.still, small = stage.clientWidth < 700;
  const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const [iEnv, iCity, iMarble, iStone, iBark, iL1, iL2, t1, t2] = await Promise.all([img('env.jpg'), img('city.jpg'), img('marble.jpg'), img('stone.jpg'), img('bark.jpg'), img('t1-leaf.webp'), img('t2-leaf.webp'), treeGeo('t1'), treeGeo('t2')]);
  R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = T.VSMShadowMap;
  const cv = R.domElement; cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; cv.setAttribute('aria-hidden', 'true'); stage.prepend(cv);
  const S = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .1, 120);

  { // light from a real sunrise
    const c = document.createElement('canvas'), w = c.width = iEnv.width, h = c.height = iEnv.height, x = c.getContext('2d'); x.drawImage(iEnv, 0, 0);
    const p = x.getImageData(0, 0, w, h).data, F = new Float32Array(w * h * 4);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = ((h - 1 - j) * w + i) * 4, o = (j * w + i) * 4; for (let k = 0; k < 3; k++) { const v = p[s + k] / 255; F[o + k] = v * v * 16; } F[o + 3] = 1; }
    const t = new T.DataTexture(F, w, h, T.RGBAFormat, T.FloatType); t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
    const pm = new T.PMREMGenerator(R); S.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); S.environmentRotation.y = -Math.PI * .22;
  }
  const key = new T.DirectionalLight(0xfff0dc, 2.2); key.position.set(-4.2, 9.5, 6.5); key.castShadow = true;
  const sm = small ? 1024 : 2048; key.shadow.mapSize.set(sm, sm); key.shadow.radius = 5; key.shadow.blurSamples = 12; key.shadow.bias = -.0005; key.shadow.normalBias = .02;
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 2, far: 22 });
  const sunL = new T.DirectionalLight(0xffa24d, 3.4); sunL.position.set(3.2, 2.6, -9);
  S.add(key, sunL);

  const std = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .5 }, o));
  const lac = (c, o) => new T.MeshPhysicalMaterial(Object.assign({ color: c, roughness: .34, clearcoat: 1, clearcoatRoughness: .06 }, o));
  const brass = std(0xd9a441, { metalness: 1, roughness: .2 }), brassD = std(0xb98a35, { metalness: 1, roughness: .32 });
  const mesh = (g, m, x = 0, y = 0, z = 0, p) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (p) p.add(o); return o; };
  const rbox = (w, h, d, r, s = 4) => new RoundedBoxGeometry(w, h, d, s, r), cyl = (a, b, h, n = 48) => new T.CylinderGeometry(a, b, h, n);
  const lathe = (p, n = 128) => new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), n);
  const puck = (r, h, e, n) => { const p = [[0, 0]]; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 16; p.push([r - e + Math.cos(a) * e, e + Math.sin(a) * e]); } for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 16; p.push([r - e + Math.cos(a) * e, h - e + Math.sin(a) * e]); } p.push([0, h]); return lathe(p, n); };
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20570);

  // ---------- backdrop: Bangkok at sunrise; it turns grey and rainy when the plate is out of balance ----------
  const U = { map: { value: tex(iCity) }, storm: { value: 0 }, haze: { value: 0 }, glow: { value: 1 }, time: { value: 0 }, uvS: { value: new T.Vector2(1, 1) }, uvO: { value: new T.Vector2() } };
  const back = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({
    uniforms: U, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform float storm,haze,glow,time; uniform vec2 uvS,uvO; varying vec2 vU;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
      void main(){ vec2 u=vU*uvS+uvO; vec3 c=texture2D(map,u).rgb;
        vec2 d=(u-vec2(.618,.632))*vec2(1.79,1.); float r=length(d);
        vec3 fair=c*(1.5+.3*glow)+vec3(1.,.55,.2)*exp(-r*5.5)*(.22+.34*glow)+vec3(1.,.8,.5)*exp(-r*26.)*(.7+.9*glow)+vec3(.05,.10,.21)*smoothstep(.62,1.,u.y)*.55;
        float g=dot(c,vec3(.3,.55,.15)); float cl=fb(vec2(u.x*3.+time*.05,u.y*7.-time*.01));
        vec3 bad=mix(vec3(g),c,.22)*vec3(.62,.74,.95)*.95; bad*=mix(1.,.45+cl*.9,smoothstep(.45,.8,u.y)); 
        float rain=pow(n(vec2(u.x*420.+u.y*26.,u.y*9.+time*9.)),9.); bad+=rain*.10;
        vec3 o=mix(fair,bad,storm); o=mix(o,vec3(.30,.25,.18)*(.55+.5*cl),haze*.55*smoothstep(.95,.3,u.y));
        gl_FragColor=vec4(o,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  back.renderOrder = -10; S.add(back);

  // ---------- polished stone ledge that reflects the scene ----------
  const GY = -2.25, stoneT = tex(iStone, true, 1);
  const ledge = new Reflector(new T.PlaneGeometry(70, 34), { textureWidth: small ? 512 : 1024, textureHeight: small ? 512 : 768, clipBias: .002, multisample: 0, shader: {
    name: 'Ledge', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, stone: { value: null }, storm: { value: 0 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vP; varying vec3 vW; void main(){ vP=textureMatrix*vec4(position,1.); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D tDiffuse,stone; uniform float storm; varying vec4 vP; varying vec3 vW;
      void main(){ vec2 p=vP.xy/vP.w; vec3 v=normalize(cameraPosition-vW); float f=.16+.62*pow(1.-max(v.y,0.),3.2);
        vec3 r=vec3(0.); float w=0.; for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){ float k=exp(-float(i*i+j*j)*.28); r+=min(texture2D(tDiffuse,p+vec2(float(i),float(j)*1.7)*.0019).rgb,vec3(4.))*k; w+=k; } r/=w;
        vec3 s=texture2D(stone,vW.xz*.085).rgb; float sh=length(vW.xz*vec2(.78,1.05)); float ao=mix(.22,1.,smoothstep(.6,4.6,sh));
        vec3 c=s*ao*mix(vec3(1.5,1.45,1.5),vec3(.8,.9,1.05),storm)+r*f*mix(1.,.9,storm); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` } });
  ledge.material.uniforms.stone.value = stoneT; ledge.rotation.x = -Math.PI / 2; ledge.position.set(0, GY, 11.5); S.add(ledge);
  mesh(cyl(.05, .05, 60, 20), brass, 0, GY + .02, -5.5, S).rotation.z = Math.PI / 2;

  // ---------- stand & marble plate ----------
  const rig = new T.Group(); S.add(rig); const navyL = lac(0x0c2350, { roughness: .3 });
  mesh(puck(1.3, .16, .06), navyL, 0, GY, 0, rig); mesh(puck(1.02, .1, .045), brass, 0, GY + .16, 0, rig);
  mesh(lathe([[.0, 0], [.74, 0], [.7, .06], [.5, .14], [.42, .2], [.0, .2]]), navyL, 0, GY + .26, 0, rig);
  const ballR = (-.3 - (GY + .4)) / 2; mesh(new T.SphereGeometry(ballR, 64, 48), brass, 0, -.3 - ballR, 0, rig);
  const plate = new T.Group(); rig.add(plate);
  const marble = new T.MeshPhysicalMaterial({ map: tex(iMarble, true, .115), color: 0xdcd8d2, roughness: .28, clearcoat: .55, clearcoatRoughness: .12, envMapIntensity: .7 }); marble.map.offset.set(.5, .5);
  const top = mesh(new T.CircleGeometry(3.9, 160), marble, 0, .001, 0, plate); top.rotation.x = -Math.PI / 2; top.castShadow = false;
  { const u = top.geometry.attributes.uv, p = top.geometry.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), p.getY(i)); }
  mesh(puck(3.93, .3, .13), std(0xd8d4ce, { roughness: .3 }), 0, -.302, 0, plate);
  mesh(new T.TorusGeometry(3.94, .055, 20, 200), brass, 0, -.15, 0, plate).rotation.x = Math.PI / 2;
  mesh(lathe([[0, -.52], [.62, -.5], [1.1, -.4], [2.6, -.3], [0, -.3]]), brassD, 0, 0, 0, plate);
  const inlayM = std(0xd9a441, { metalness: 1, roughness: .25, emissive: 0xffb347, emissiveIntensity: 0 });
  const inlay = mesh(new T.RingGeometry(3.7, 3.735, 180), inlayM, 0, .006, 0, plate); inlay.rotation.x = -Math.PI / 2; inlay.castShadow = false;
  const waveM = new T.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0, depthWrite: false });
  const wave = new T.Mesh(new T.RingGeometry(.94, 1, 128), waveM); wave.rotation.x = -Math.PI / 2; wave.position.y = .014; plate.add(wave);

  // ---------- the four sides ----------
  const POS = [[-2.38, -1.66], [2.38, -1.66], [-2.8, .98], [2.8, .98]], spin = [], beat = [], sway = [];
  const coaster = () => { const g = new T.Group(); mesh(puck(.7, .1, .035), navyL, 0, 0, 0, g); mesh(new T.TorusGeometry(.695, .014, 12, 90), brass, 0, .05, 0, g).rotation.x = Math.PI / 2; return g; };
  function revenue() {
    const g = coaster(), r = .185, h = .046;
    const face = canvasTex(256, 256, x => { x.fillStyle = '#777'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#fff'; x.lineWidth = 13; x.beginPath(); x.arc(128, 128, 116, 0, 7); x.stroke(); x.fillStyle = '#eee'; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; x.beginPath(); x.arc(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98, 3, 0, 7); x.fill(); } x.font = '700 128px Kanit, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('฿', 128, 134); }, false);
    const edge = canvasTex(1024, 4, x => { for (let i = 0; i < 256; i++) { x.fillStyle = i % 2 ? '#fff' : '#333'; x.fillRect(i * 4, 0, 4, 4); } }, false);
    const m = { color: 0xf0b63a, metalness: 1, roughness: .24 }, mats = [std(0, { ...m, bumpMap: edge, bumpScale: 1.2 }), std(0, { ...m, bumpMap: face, bumpScale: 2.2 })]; mats.forEach(q => q.color.set(m.color)); mats.push(mats[1]);
    const L = [], st = (x, z, n) => { for (let i = 0; i < n; i++) L.push([x + (rnd() - .5) * .022, .1 + h / 2 + i * h, z + (rnd() - .5) * .022, 0, rnd() * 6, 0]); };
    st(-.36, -.16, 14); st(.02, -.3, 21); st(.4, -.12, 17); st(-.19, .2, 7); st(.24, .22, 10); st(-.02, -.02, 4);
    L.push([-.46, .124, .3, 0, 1, 0], [.02, .124, .5, 0, 2, 0], [.09, .17, .52, .06, .4, -.09], [-.4, .2, .22, .5, .3, .25]);
    const I = new T.InstancedMesh(cyl(r, r, h, 72), mats, L.length), o = new T.Object3D(); L.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(q[3], q[4], q[5]); o.updateMatrix(); I.setMatrixAt(i, o.matrix); });
    I.castShadow = I.receiveShadow = true; g.add(I); return g;
  }
  function health() {
    const g = coaster(), s = new T.Shape();
    s.moveTo(0, -.45); s.bezierCurveTo(-.1, -.31, -.52, -.08, -.52, .19); s.bezierCurveTo(-.52, .41, -.34, .51, -.21, .49); s.bezierCurveTo(-.1, .475, -.03, .4, 0, .315);
    s.bezierCurveTo(.03, .4, .1, .475, .21, .49); s.bezierCurveTo(.34, .51, .52, .41, .52, .19); s.bezierCurveTo(.52, -.08, .1, -.31, 0, -.45);
    const geo = new T.ExtrudeGeometry(s, { depth: .06, curveSegments: 56, bevelEnabled: true, bevelThickness: .21, bevelSize: .16, bevelOffset: -.11, bevelSegments: 24 }); geo.translate(0, 0, -.03);
    const h = mesh(geo, new T.MeshPhysicalMaterial({ color: 0xc3112c, roughness: .22, clearcoat: 1, clearcoatRoughness: .03, sheen: .3, sheenColor: new T.Color(0xff5a6a) }), 0, .94, 0, g); beat.push(h);
    const p = new T.Group(); p.position.set(0, .06, .232); h.add(p); const w = lac(0xffffff); mesh(rbox(.27, .085, .05, .022), w, 0, 0, 0, p); mesh(rbox(.085, .27, .05, .022), w, 0, 0, 0, p);
    mesh(lathe([[0, 0], [.3, 0], [.28, .035], [.1, .06], [.035, .12], [.03, .36], [.05, .4], [0, .4]], 64), brass, 0, .1, 0, g); return g;
  }
  function environment() {
    const g = coaster();
    const grassT = canvasTex(256, 256, x => { x.fillStyle = '#4c6b2a'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { x.fillStyle = ['#3d5a20', '#5f8233', '#73963f', '#46602a', '#8aa552'][i % 5]; x.fillRect(rnd() * 256, rnd() * 256, 1.6, 4); } });
    const mound = mesh(new T.SphereGeometry(.64, 48, 20, 0, 7, 0, Math.PI / 2), std(0xffffff, { map: grassT, roughness: 1 }), 0, .09, 0, g); mound.scale.y = .2;
    const bl = new T.PlaneGeometry(.012, .075, 1, 2); bl.translate(0, .037, 0); { const p = bl.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / .075; p.setX(i, p.getX(i) * (1 - y * .9)); p.setZ(i, y * y * .02); } }
    const n = small ? 900 : 1800, B = new T.InstancedMesh(bl, std(0xffffff, { side: T.DoubleSide, roughness: .9 }), n), o = new T.Object3D(), c = new T.Color();
    for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * .62; o.position.set(Math.cos(a) * q, .09 + .128 * Math.sqrt(1 - (q / .64) ** 2), Math.sin(a) * q); o.rotation.set((rnd() - .5) * .5, rnd() * 6, (rnd() - .5) * .5); o.scale.setScalar(.6 + rnd() * .8); o.updateMatrix(); B.setMatrixAt(i, o.matrix); B.setColorAt(i, c.setHSL(.24 + rnd() * .05, .5, .2 + rnd() * .16)); }
    B.receiveShadow = true; g.add(B);
    const bark = std(0xc9b7a4, { map: tex(iBark, true, 1), roughness: .95 });
    const put = (t, leaf, k, x, z, ry, tint) => { const q = new T.Group(); q.position.set(x, .2, z); q.rotation.y = ry; q.scale.setScalar(k); g.add(q); mesh(t[0], bark, 0, 0, 0, q);
      const lm = std(tint, { map: tex(leaf), alphaTest: .42, side: T.DoubleSide, roughness: .62 }), l = mesh(t[1], lm, 0, 0, 0, q); l.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: lm.map, alphaTest: .42, side: T.DoubleSide }); sway.push(q); };
    put(t1, iL1, 1.42, .12, .02, .4, 0xe6ffd0); put(t2, iL2, .74, -.3, .3, 2, 0xd8f7c0);
    const w = lac(0xf5f7fa, { roughness: .4 }); mesh(cyl(.013, .028, 1.5, 24), w, -.4, .86, -.2, g);
    const hub = new T.Group(); hub.position.set(-.4, 1.61, -.13); g.add(hub); mesh(rbox(.06, .06, .15, .025), w, -.4, 1.61, -.2, g); mesh(new T.SphereGeometry(.036, 24, 16), w, 0, 0, 0, hub);
    for (let i = 0; i < 3; i++) { const a = new T.Group(); a.rotation.z = i * Math.PI * 2 / 3; hub.add(a); const s = new T.Shape(); s.moveTo(-.011, 0); s.quadraticCurveTo(-.045, .1, -.006, .52); s.lineTo(.006, .52); s.lineTo(.013, 0); mesh(new T.ExtrudeGeometry(s, { depth: .008, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 2 }), w, 0, .02, 0, a); }
    spin.push(hub); return g;
  }
  function business() {
    const g = coaster(); mesh(rbox(1.06, .05, .92, .02), std(0x8d939c, { roughness: .8 }), 0, .12, 0, g);
    const tower = (x, z, w, d, h, tint, seed) => {
      const nx = Math.round(w * 46), ny = Math.round(h * 34), lit = [], pat = (e) => canvasTex(nx * 8, ny * 10, c => { c.fillStyle = e ? '#000' : tint[0]; c.fillRect(0, 0, nx * 8, ny * 10);
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!e) { lit[k] = rnd() < .2; const q = (i * 5 + j * 3 + (k * 7 % 4)) % 9; c.fillStyle = q < 1 ? tint[2] : tint[1]; } else c.fillStyle = lit[k] ? ['#ffd79a', '#ffc878', '#fff0d0'][k % 3] : '#000'; c.fillRect(i * 8 + 1, j * 10 + 1, 7, 8); } });
      const a = pat(false), em = pat(true), m = new T.MeshPhysicalMaterial({ map: a, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: .55, metalness: .45, roughness: .14, envMapIntensity: 1.3 }), roof = std(0xb9c0c9, { roughness: .6 });
      win.push(m); mesh(new T.BoxGeometry(w, h, d), [m, m, roof, roof, m, m], x, .145 + h / 2, z, g); mesh(rbox(w * 1.04, .025, d * 1.04, .008), roof, x, .15 + h, z, g); mesh(rbox(w * .5, .07, d * .5, .01), roof, x, .19 + h, z, g);
      return .15 + h;
    };
    const b1 = ['#0e2340', '#1b3d6b', '#234a7d'], b2 = ['#1d4a6b', '#2f78a8', '#3a86b8'], b3 = ['#3a4757', '#566b82', '#62788f'];
    tower(-.36, .12, .25, .27, .62, b3); tower(-.1, -.2, .27, .27, 1.02, b2); const h = tower(.2, .02, .27, .29, 1.46, b1); tower(.42, -.26, .2, .22, .82, b3); tower(.4, .3, .22, .2, .44, b2); tower(-.1, .3, .22, .18, .34, b1);
    mesh(cyl(.004, .012, .34, 12), brass, .2, h + .2, .02, g); return g;
  }
  const win = [];
  const tok = [revenue, health, environment, business].map((f, i) => {
    const g = f(); g.position.set(POS[i][0], 0, POS[i][1]); g.rotation.y = POS[i][0] < 0 ? .14 : -.14; plate.add(g); g.traverse(o => { o.userData.side = i; });
    return { g, sx: Math.sign(POS[i][0]), sz: Math.sign(POS[i][1]), on: false, y: 8, v: 0, sq: 0, sv: 0, hv: 0, hl: 0 };
  });

  // ---------- BA LA N C E ----------
  let X = 0; const W = { BA: .96, LA: .96, N: .62, C: .62, E: .62 }, COL = { BA: 0x1f9a4a, LA: 0x1f468c, N: 0x7b8790, C: 0xff7300, E: 0x2ba6ea }, BZ = .5, blocks = [], total = 3.78 + .32;
  const letterM = lac(0xffffff, { roughness: .3 });
  Object.keys(W).forEach((k, i) => {
    const w = W[k], H = .86, g = new T.Group(), x = -total / 2 + X + w / 2; X += w + .08; plate.add(g);
    mesh(rbox(w, H, .64, .06, 5), lac(COL[k], { roughness: .3, envMapIntensity: .75 }), 0, H / 2, 0, g);
    const q = GLYPHS[k], sp = new T.ShapePath();
    q.c.forEach(c => { if (c[0] === 'M') sp.moveTo(c[1], c[2]); else if (c[0] === 'L') sp.lineTo(c[1], c[2]); else if (c[0] === 'Q') sp.quadraticCurveTo(c[1], c[2], c[3], c[4]); else if (c[0] === 'C') sp.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); });
    let shapes = sp.toShapes(false); const area = a => a.reduce((s, h) => s + Math.abs(T.ShapeUtils.area(h.getPoints())), 0), alt = sp.toShapes(true); if (alt.length < shapes.length || (alt.length === shapes.length && area(alt) > area(shapes))) shapes = alt;
    const geo = new T.ExtrudeGeometry(shapes, { depth: .03, curveSegments: 16, bevelEnabled: true, bevelSize: .006, bevelThickness: .012, bevelSegments: 3 }); geo.translate(-q.cx, -q.cy, 0);
    mesh(geo, letterM, 0, H / 2, .312, g).scale.set(.62, .62, 1);
    blocks.push({ g, x, s: 0, v: 0, d: i * .12, m: 0, mv: 0, r: [(rnd() - .5) * 1.1, (rnd() - .35) * .8, .5 + rnd() * .5] });
  });

  // ---------- rain and golden specks ----------
  const nR = small ? 220 : 420, rp = new Float32Array(nR * 6), rs = []; for (let i = 0; i < nR; i++) rs.push([(rnd() - .5) * 14, rnd() * 9 - 2.5, (rnd() - .5) * 9, .8 + rnd() * .5]);
  const rG = new T.BufferGeometry(); rG.setAttribute('position', new T.BufferAttribute(rp, 3)); const rM = new T.LineBasicMaterial({ color: 0xbfd4ee, transparent: true, opacity: 0, depthWrite: false }), rain = new T.LineSegments(rG, rM); rain.frustumCulled = false; S.add(rain);
  const N = 70, dots = new T.InstancedMesh(new T.SphereGeometry(.028, 10, 8), std(0xffc04a, { metalness: 1, roughness: .25, emissive: 0xff9c1a, emissiveIntensity: .5 }), N), dp = [], M4 = new T.Matrix4();
  for (let i = 0; i < N; i++) dp.push({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0 }); dots.frustumCulled = false; dots.visible = false; S.add(dots); let dotT = 9;
  function burst(k = 1) { dotT = 0; dots.visible = true; dp.forEach((p, i) => { const a = i / N * Math.PI * 2 + Math.random() * .3, r = (1.1 + Math.random() * 1.8) * k; p.x = Math.cos(a) * .5; p.y = .5; p.z = Math.sin(a) * .4; p.vx = Math.cos(a) * r; p.vz = Math.sin(a) * r * .8; p.vy = (3.4 + Math.random() * 2.8) * k; }); }

  // ---------- motion ----------
  let ax = 0, az = 0, vx = 0, vz = 0, px = 0, pz = 0, cx = 0, cy = 0, yaw = 0, yawV = 0, yawT = 0, full = false, ever = false, since = 0, waveT = 9, storm = .55, haze = 0, glow = 0, sunUp = 0, time = 0, raf = 0, last = 0, vis = false, dist0 = 14, dolly = 1, shake = 0;
  function sim(dt) {
    time += dt; let gx = px, gz = pz;
    tok.forEach((t, i) => {
      if (t.on) {
        if (t.y > 0 || t.v) { t.v -= 21 * dt; t.y += t.v * dt; if (t.y <= 0) { t.y = 0; if (t.v < -1.6) { vx += t.sx * .5; vz += t.sz * .34; t.sv -= 2; shake = .5; t.v *= -.2; } else t.v = 0; } }
        if (t.y < .25) { gx += t.sx * .098; gz += t.sz * .066; }
      } else if (t.y < 8) { t.v += 17 * dt; t.y = Math.min(8, t.y + t.v * dt); }
      t.sv += (-t.sq * 260 - t.sv * 14) * dt; t.sq += t.sv * dt; t.hl += ((t.hv && t.on && t.y === 0 ? .14 : 0) - t.hl) * Math.min(1, dt * 9);
    });
    vx += ((gx - ax) * 52 - vx * 4.9) * dt; ax += vx * dt; vz += ((gz - az) * 52 - vz * 4.9) * dt; az += vz * dt;
    const all = tok.every(t => t.on && t.y < .02);
    if (all && !full) { full = ever = true; since = 0; waveT = 0; burst(); opts.onFull && opts.onFull(); } if (!all) full = false;
    since += dt; waveT += dt; dotT += dt; shake *= Math.exp(-dt * 7);
    const e = (a, b, k) => a + (b - a) * Math.min(1, dt * k);
    storm = e(storm, full ? 0 : ever ? 1 : .55, full ? 1.5 : 1.9); haze = e(haze, ever && !tok[2].on ? 1 : 0, 1.6); glow = e(glow, full ? 1 : 0, 1.6); dolly = e(dolly, ever ? 0 : 1, 1.1); cx = e(cx, px, 3); cy = e(cy, pz, 3);
    blocks.forEach(b => {
      const goal = ever && (b.s > .9 || since > .12 + b.d) ? 1 : 0; b.v += ((goal - b.s) * 150 - b.v * 12) * dt; b.s += b.v * dt;
      const mg = full && since > b.d ? 0 : ever ? 1 : 0; b.mv += ((mg - b.m) * 60 - b.mv * 11) * dt; b.m += b.mv * dt;
    });
    yawV += ((yawT - yaw) * 30 - yawV * 9) * dt; yaw += yawV * dt;
    if (dotT < 2.6) dp.forEach(p => { p.vy -= 8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }); else dots.visible = false;
    if (storm > .05) rs.forEach(r => { r[1] -= 13 * r[3] * dt; if (r[1] < GY) r[1] += 9; });
  }
  const cK = new T.Color(0xfff0dc), cS = new T.Color(0xa9bfe0), cU = new T.Color(0xffa24d);
  function draw() {
    U.storm.value = ledge.material.uniforms.storm.value = storm; U.haze.value = haze; U.glow.value = glow + sunUp; U.time.value = time;
    S.environmentIntensity = .6 - storm * .1; key.intensity = 1.55 - storm * .5; key.color.copy(cK).lerp(cS, storm); sunL.intensity = 2.3 * (1 - storm) + .3; sunL.color.copy(cU).lerp(cS, storm);
    plate.rotation.set(az, 0, -ax); rig.rotation.y = yaw;
    tok.forEach(t => { t.g.visible = t.y < 7.9; t.g.position.y = t.y + t.hl; const q = Math.max(-.2, Math.min(.2, t.sq)); t.g.scale.set(1 - q * .4, 1 + q, 1 - q * .4); });
    blocks.forEach(b => { const s = Math.max(.0001, b.s), m = b.m, L = Math.sign(ax || 1); b.g.visible = b.s > .02; b.g.scale.set(Math.min(1, .5 + s * .5), s, Math.min(1, .5 + s * .5));
      b.g.position.set(b.x + m * (ax * 3.2 * b.r[2] + b.r[0] * .16), Math.abs(b.mv) * .06, BZ + m * (az * 5 + b.r[1] * .75)); b.g.rotation.y = (1 - Math.min(1, s)) * 1.6 + m * b.r[0]; b.g.rotation.z = 0; });
    spin.forEach(h => { h.rotation.z = -time * (1.6 + storm * 1.5); }); sway.forEach((q, i) => { q.rotation.z = Math.sin(time * 1.3 + i * 2) * (.008 + storm * .02); });
    beat.forEach(h => { h.scale.setScalar(1 + Math.pow(Math.max(0, Math.sin(time * 4.2)), 8) * .045); h.rotation.y = -.16 + Math.sin(time * .7) * .14; });
    win.forEach(m => { m.emissiveIntensity = .16 + storm * .8; }); inlayM.emissiveIntensity = glow * .7;
    const w = Math.min(1, waveT / 1.25), e = 1 - Math.pow(1 - w, 3); wave.scale.setScalar(.3 + e * 3.5); waveM.opacity = w < 1 ? (1 - w) * .9 : 0;
    if (dots.visible) { const k = Math.max(0, Math.min(1, (2.4 - dotT) * 1.4)); dp.forEach((p, i) => { const s = p.y < GY ? 0 : k; M4.makeScale(s, s, s).setPosition(p.x, p.y, p.z); dots.setMatrixAt(i, M4); }); dots.instanceMatrix.needsUpdate = true; }
    const ro = Math.max(0, storm - .6) / .4; rain.visible = ro > .02; rM.opacity = ro * .34; if (rain.visible) { rs.forEach((r, i) => { rp.set([r[0], r[1], r[2], r[0] + .02, r[1] + .3 * r[3], r[2]], i * 6); }); rG.attributes.position.needsUpdate = true; }
    const D = dist0 * (1 + dolly * .16), el = .215 + dolly * .05 - cy * .35, az0 = cx * .5; cam.position.set(Math.sin(az0) * Math.cos(el) * D, Math.sin(el) * D + Math.sin(time * 70) * shake * .02, Math.cos(az0) * Math.cos(el) * D); cam.lookAt(0, look, 0); cam.updateMatrixWorld();
    // the photo follows the camera, sliding a little for depth
    const zb = 60, hb = 2 * zb * Math.tan(cam.fov * Math.PI / 360) * 1.1, wb = hb * cam.aspect; back.scale.set(wb, hb, 1); back.quaternion.copy(cam.quaternion); back.position.copy(cam.position).add(V.set(0, 0, -zb).applyQuaternion(cam.quaternion));
    const ia = 1600 / 893, a = wb / hb, zoom = small ? .8 : .84, sx = Math.min(1, a / ia) * zoom, sy = Math.min(1, ia / a) * zoom; U.uvS.value.set(sx, sy); U.uvO.value.set(Math.max(0, Math.min(1 - sx, (small ? .56 : .5) - sx / 2 + cx * .12)), Math.max(0, Math.min(1 - sy, .6 - .65 * sy)));
    R.render(S, cam); labels();
  }
  const V = new T.Vector3(); let look = .1;
  function labels() {
    if (!opts.labels) return; const w = stage.clientWidth, h = stage.clientHeight;
    opts.labels.forEach((el, i) => {
      const back = i < 2, half = el.offsetWidth / 2; if (back) V.set(POS[i][0] * 1.12, 1.62, POS[i][1]); else V.set(POS[i][0] * 1.1, -.5, 2.5); rig.localToWorld(V); V.project(cam);
      const x = Math.max(half + 8, Math.min(w - half - 8, (V.x + 1) / 2 * w)), y = (1 - V.y) / 2 * h; el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,' + (back ? '-100%' : '0') + ')';
    });
  }
  let q = 1, slow = 0;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 2 : 1.6) * q); R.setSize(w, h, false); cam.aspect = w / h;
    dist0 = Math.max(9 / (2 * Math.tan(cam.fov * Math.PI / 360)) / cam.aspect, 16); look = opts.look ? opts.look(w, h) : .1; cam.updateProjectionMatrix(); if (!raf) draw();
  }
  function loop(now) { const ms = now - last; last = now; if (ms > 30 && ms < 400) { if (++slow > 40 && q > .5) { q -= .2; slow = 0; const k = raf; raf = 1; resize(); raf = k; } } else if (slow > 0) slow -= .5;
    const dt = Math.min(.05, ms / 1000 || .016), n = Math.max(1, Math.ceil(dt / .009)); for (let i = 0; i < n; i++) sim(dt / n); draw(); raf = vis ? requestAnimationFrame(loop) : 0; }
  const ray = new T.Raycaster(), P2 = new T.Vector2();
  await (R.compileAsync ? R.compileAsync(S, cam).catch(() => {}) : 0); new ResizeObserver(resize).observe(stage); resize();
  return {
    set(i, on) { const t = tok[i]; t.on = on; t.v = 0; if (still) { for (let k = 0; k < 900; k++) sim(.009); dots.visible = false; waveT = 9; draw(); } },
    show(v) { vis = v; if (v && !raf && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    lean(x, z) { px = x * .085; pz = z * .055; }, turn(a) { yawT = Math.max(-.6, Math.min(.6, a)); }, hover(i) { tok.forEach((t, k) => { t.hv = k === i; }); },
    finale() { sunUp = .9; waveT = 0; burst(1.25); if (still) { dots.visible = false; waveT = 9; draw(); } }, calm() { sunUp = 0; },
    hit(x, y) { const r = cv.getBoundingClientRect(); P2.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1); ray.setFromCamera(P2, cam); const h = ray.intersectObject(plate, true)[0]; return h && h.object.userData.side !== undefined ? h.object.userData.side : -1; },
    run(sec) { for (let k = 0; k < sec / .009; k++) sim(.009); draw(); }, canvas: cv
  };
}
