/* "ทำไมต้องสมดุลทั้ง 4 ด้าน" v3. The picture is path-traced in Blender (tools/balance-v3), cut into layers, and moved here with
   WebGL: the plate tilts on its ball, sides lift off, blocks slide, the city turns to rain. No 3D library; every layer is a
   ready-made high-resolution image, so it stays sharp on any computer or phone. */
const A = '/assets/bv3/';
const VS = `#version 300 es
in vec2 p; uniform vec4 R; uniform vec4 C; uniform vec4 X; uniform vec3 V; uniform vec4 F; uniform vec2 W; out vec2 u;
void main(){ u=vec2(F.x+p.x*F.z,F.y+p.y*F.w); vec2 v=vec2(R.x+p.x*R.z,R.y-p.y*R.w)-C.xy; float h=clamp((v.y-W.y)/2.,0.,1.); v.x+=W.x*h*h; v*=X.zw; v=vec2(v.x*X.x-v.y*X.y,v.x*X.y+v.y*X.x)+C.zw; gl_Position=vec4(v*V.xy+vec2(0.,V.z),0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec4 G; uniform float M;
void main(){ vec4 c=texture(t,u); if(M>1.5){ o=vec4(c.rgb*G.x,0.); return; } if(M>.5){ o=vec4(mix(vec3(.5),c.rgb,G.x),1.); return; }
 float g=dot(c.rgb,vec3(.3,.58,.12)); vec3 s=mix(c.rgb,g*vec3(.86,.95,1.1),.45)*.72; c.rgb=mix(c.rgb,s,G.y)*(1.+G.z)+c.a*G.w*vec3(.5,.55,.6); c.rgb=min(c.rgb,vec3(c.a)); o=c*G.x; }`;
const QV = `#version 300 es
in vec2 p; out vec2 u; void main(){ u=p; gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.); }`;
const NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}`;
const BG = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D t; uniform vec4 U,G; uniform vec2 Z; ${NOISE}
void main(){ vec2 q=U.xy+u*U.zw; vec3 c=texture(t,q).rgb; vec2 d=(q-vec2(.6205,.388))*vec2(1.79,1.); float r=length(d),a=atan(d.y,d.x);
 float ray=.5+.5*sin(a*14.+G.w*.12)*sin(a*9.-G.w*.09+1.); vec3 f=c+vec3(1.,.62,.26)*exp(-r*5.5)*(.10+.30*G.y)+vec3(1.,.86,.6)*exp(-r*22.)*(.25+.55*G.y)+vec3(1.,.78,.45)*ray*exp(-r*2.4)*.20*G.y; f*=1.+.07*G.y;
 float g=dot(c,vec3(.3,.58,.12)),cl=fb(vec2(q.x*3.4+G.w*.045,q.y*7.-G.w*.01)); vec3 b=mix(vec3(g),c,.18)*vec3(.60,.72,.90)*.78; b*=mix(1.,.40+cl*1.05,smoothstep(.50,.12,q.y)); b=mix(b,vec3(.34,.40,.48)*(.7+.5*cl),.35*smoothstep(.20,.42,q.y)*smoothstep(.62,.40,q.y)); b+=vec3(.55,.62,.75)*G.z*(.35+cl)*smoothstep(.55,.0,q.y);
 vec3 z=mix(f,b,G.x); z=mix(z,vec3(.42,.36,.27)*(.6+.5*cl),Z.x*.5*smoothstep(.12,.45,q.y)); o=vec4(z,1.); }`;
const RAIN = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform vec4 G; uniform vec2 S; ${NOISE}
void main(){ vec2 q=u*S; float a=0.; for(int i=0;i<3;i++){ float k=float(i),sc=1.+k*.55; vec2 p=vec2(q.x+q.y*.10,q.y)*sc; float cx=floor(p.x/7.); float sp=900.+h(vec2(cx,k))*500.; float y=p.y-G.y*sp+h(vec2(cx,k+9.))*900.; float cy=floor(y/330.); float on=step(.74,h(vec2(cx+k*31.,cy))); float fy=fract(y/330.); float x=abs(fract(p.x/7.)-.5)*7./sc; a+=on*smoothstep(.62,.1,x)*smoothstep(0.,.16,fy)*smoothstep(.30,.16,fy)*(.30-.07*k); } o=vec4(vec3(.78,.86,1.)*a*G.x,0.); }`;
const PV = `#version 300 es
in vec4 a; out float k; out float s; uniform vec3 V; uniform float D; void main(){ k=a.w; s=step(0.,a.z); gl_Position=vec4(a.xy*V.xy+vec2(0.,V.z),0.,1.); gl_PointSize=abs(a.z)*D; }`;
const PF = `#version 300 es
precision highp float; in float k; in float s; out vec4 o; void main(){ vec2 d=gl_PointCoord*2.-1.; float r=length(d); float star=exp(-abs(d.x)*18.)*exp(-abs(d.y)*2.6)+exp(-abs(d.y)*18.)*exp(-abs(d.x)*2.6)+exp(-r*r*14.); float dot_=smoothstep(1.,.2,r); float v=mix(dot_,star*smoothstep(1.,.6,r),s); o=vec4(mix(vec3(1.,.74,.28),vec3(1.,.95,.82),s)*v*k,0.); }`;
const load = (src, ok) => { const i = new Image(); i.src = src; return i.decode().then(() => i); };

export async function create(stage, opts) {
  const still = opts.still, meta = await (await fetch(A + 'layers.json')).json(), cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) throw Error('webgl2');
  const { D, EL, HV, LOOK } = meta.cam, sE = Math.sin(EL), cE = Math.cos(EL), small = stage.clientWidth < 700, dpr = Math.min(2.5, devicePixelRatio || 1), dir = Math.max(stage.clientWidth / 11.5, stage.clientHeight / 6.6) * dpr > 128 && !small ? 'l/' : 's/', half = dir === 's/' ? .5 : 1;
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; cv.setAttribute('aria-hidden', 'true');
  const names = Object.keys(meta.layers), T = {}, imgs = await Promise.all(names.map(n => load(A + dir + meta.layers[n].f))); stage.prepend(cv);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  names.forEach((n, i) => { const t = T[n] = gl.createTexture(), im = imgs[i], L = meta.layers[n]; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MIN_LOD, 0); if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); const w = n === 'floor' || n === 'bg' ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); L.w = im.width; L.h = im.height; });
  const prog = (v, f) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([k, s]) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }); gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const Ps = prog(VS, FS), Pb = prog(QV, BG), Pr = prog(QV, RAIN), Pp = prog(PV, PF);
  const grid = [], GN = 10; for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) grid.push((i + a) / GN, (j + b) / GN);
  const vb = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const NP = 170, pd = new Float32Array(NP * 4), pb = gl.createBuffer(), pa = gl.createVertexArray(); gl.bindVertexArray(pa); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pd.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  // the same camera that rendered the layers
  const P = (x, y, z) => { z -= LOOK; const k = D / (D + y * cE - z * sE); return [x * k, (y * sE + z * cE) * k, k]; };
  const rect = n => { const L = meta.layers[n], r = L.r; return [r[0], r[1], r[2], r[3]]; };   // x, top, width, height in view units
  const K = ['rev', 'hea', 'env', 'biz'], POS = K.map(k => meta.pos[k]), LK = Object.keys(meta.letters), YAW = meta.yaw, PV0 = -.45;
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20570);
  const tok = K.map((k, i) => ({ k, x: POS[i][0], y: POS[i][1], sx: Math.sign(POS[i][0]) * (i < 2 ? .72 : 1), sy: Math.sign(POS[i][1]) * (i < 2 ? 1 : .55), on: false, h: 8, v: 0, sq: 0, sv: 0, hv: 0, hl: 0 }));
  const blocks = LK.map((k, i) => ({ k, x: meta.letters[k][0], w: meta.letters[k][1], s: 0, v: 0, d: i * .11, m: 0, mv: 0, r: [(rnd() - .5) * 46, (rnd() - .3) * .5, .55 + rnd() * .5] }));
  const dp = Array.from({ length: 70 }, () => ({ x: 0, y: -9, vx: 0, vy: 0, s: 1 })), motes = Array.from({ length: 46 }, () => [(rnd() - .5) * 13, rnd() * 5 - 1.6, 3 + rnd() * 5, rnd() * 6.28, .25 + rnd() * .5]);
  const glint = meta.glints.map((g, i) => ({ g, t: i * .9 + rnd(), p: 2.6 + rnd() * 2.6 }));
  let ax = 0, ay = 0, vx = 0, vy = 0, px = 0, py = 0, cx = 0, cy = 0, drag = 0, dragS = 0, full = false, ever = false, since = 0, storm = .5, haze = 0, glow = 0, sun = 0, sunS = 0, flash = 0, nextF = 3, time = 0, dotT = 9, shake = 0, zoom = 1, raf = 0, last = 0, vis = false, S = 100, low = 1e4, oy = 0, w = 1, h = 1;
  function burst(k) { dotT = 0; dp.forEach((p, i) => { const a = i / dp.length * 6.283 + Math.random() * .4, r = (1.2 + Math.random() * 2.6) * k; p.x = Math.cos(a) * .6; p.y = .3; p.vx = Math.cos(a) * r; p.vy = (2.6 + Math.random() * 3.2) * k; p.s = .6 + Math.random(); }); }
  function sim(dt) {
    time += dt; const e = (a, b, k) => a + (b - a) * Math.min(1, dt * k); let gx = px + dragS, gy = py;
    tok.forEach(t => {
      if (t.on) { if (t.h > 0 || t.v) { t.v -= 21 * dt; t.h += t.v * dt; if (t.h <= 0) { t.h = 0; if (t.v < -1.6) { vx += t.sx * .5; vy += t.sy * .2; t.sv -= 2.2; shake = .5; t.v *= -.2; } else t.v = 0; } } if (t.h < .25) { gx += t.sx * .088; gy += t.sy * .034; } }
      else if (t.h < 8) { t.v += 17 * dt; t.h = Math.min(8, t.h + t.v * dt); }
      t.sv += (-t.sq * 260 - t.sv * 14) * dt; t.sq += t.sv * dt; t.hl = e(t.hl, t.hv && t.on && t.h === 0 ? .13 : 0, 9);
    });
    vx += ((gx - ax) * 48 - vx * 4.6) * dt; ax += vx * dt; vy += ((gy - ay) * 48 - vy * 4.6) * dt; ay += vy * dt;
    const all = tok.every(t => t.on && t.h < .02); if (all && !full) { full = ever = true; since = 0; burst(1); opts.onFull && opts.onFull(); } if (!all) full = false;
    since += dt; dotT += dt; shake *= Math.exp(-dt * 7); storm = e(storm, full ? 0 : ever ? 1 : .45, full ? 1.6 : 2); haze = e(haze, ever && !tok[2].on ? 1 : 0, 1.6); glow = e(glow, full ? .55 : 0, 1.5); sunS = e(sunS, sun, 1.2); zoom = e(zoom, ever ? 0 : 1, 1.1); cx = e(cx, px / .085 || 0, 3); cy = e(cy, py / .03 || 0, 3); dragS = e(dragS, drag, 8);
    flash *= Math.exp(-dt * 7); nextF -= dt; if (nextF < 0) { nextF = 3.5 + Math.random() * 5; if (storm > .85 && !still) flash = 1; }
    blocks.forEach(b => { const goal = ever && (b.s > .9 || since > .12 + b.d) ? 1 : 0; b.v += ((goal - b.s) * 150 - b.v * 12) * dt; b.s += b.v * dt; const mg = full && since > b.d ? 0 : ever ? 1 : 0; b.mv += ((mg - b.m) * 60 - b.mv * 11) * dt; b.m += b.mv * dt; });
    if (dotT < 2.6) dp.forEach(p => { p.vy -= 7.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
  }
  // plate motion: roll (right side down) and a little pitch (front down), about the ball
  const tilt = (x, y, z) => { const c = Math.cos(ax), s = Math.sin(ax); z -= PV0; const x1 = x * c + z * s, z1 = -x * s + z * c + y * Math.sin(ay); return [x1, y, z1 + PV0]; };
  const view = p => { const v = P(p[0], p[1], p[2]); v[0] += cx * .012 * p[1]; return v; };
  function quad(n, r, c, c1, ang, sx, sy, g, mode, f, sway) { const u = Ps.u; gl.bindTexture(gl.TEXTURE_2D, T[n]); gl.uniform4f(u.R, r[0], r[1], r[2], r[3]); gl.uniform4f(u.C, c[0], c[1], c1[0], c1[1]); gl.uniform4f(u.X, Math.cos(ang), Math.sin(ang), sx, sy); gl.uniform4f(u.G, g[0], g[1], g[2] || 0, g[3] || 0); gl.uniform1f(u.M, mode || 0); f = f || [0, 0, 1, 1]; gl.uniform4f(u.F, f[0], f[1], f[2], f[3]); gl.uniform2f(u.W, sway || 0, sway ? 0 : 0); gl.drawArrays(gl.TRIANGLES, 0, GN * GN * 6); }
  const C0 = P(0, 0, 0), N1 = [1, 0, 0, 0];
  function plateAt(n, r, g, mode, d) { const c1 = view(tilt(0, 0, 0)); if (d) { c1[0] += d[0]; c1[1] += d[1]; } quad(n, r, C0, c1, -ax, 1, Math.sin(EL + ay * .9) / sE, g, mode); }
  function item(n, t, a, g, opt) { opt = opt || {}; const at = opt.at || [t.x, t.y, 0], r0 = P(at[0], at[1], at[2]), p = tilt(at[0], at[1], at[2]); p[2] += t.h + t.hl; const c1 = view(p), q = Math.max(-.2, Math.min(.2, t.sq)), z = c1[2] / r0[2]; quad(n, rect(n), r0, c1, -ax + (opt.rot || 0), (1 - q * .4) * z * (opt.k || 1), (1 + q) * z * (opt.k || 1), g, opt.mode, 0, opt.sway); }
  function draw() {
    gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); gl.bindVertexArray(va); gl.activeTexture(gl.TEXTURE0);
    const B = meta.layers.bg, ia = B.w / B.h, a = w / h, zm = .95, uw = Math.min(1, a / ia) * zm, uh = Math.min(1, ia / a) * zm, hy = (oy + .66 * S) / h, sunX = small ? .60 : .5, edge = .565; let u0 = sunX - uw / 2 + cx * .012 + ax * .05, v0 = edge - hy * uh + cy * .006; u0 = Math.max(0, Math.min(1 - uw, u0)); v0 = Math.max(0, Math.min(1 - uh, v0));
    gl.useProgram(Pb.p); gl.bindTexture(gl.TEXTURE_2D, T.bg); gl.uniform4f(Pb.u.U, u0, v0, uw, uh); gl.uniform4f(Pb.u.G, storm, Math.min(1.5, glow + sunS), flash, time); gl.uniform2f(Pb.u.Z, haze, 0); gl.drawArrays(gl.TRIANGLES, 0, GN * GN * 6);
    gl.useProgram(Ps.p); gl.enable(gl.BLEND); const over = () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA), z = 1 - zoom * .06, sk = Math.sin(time * 70) * shake * .012; over();
    gl.uniform3f(Ps.u.V, 2 * S * z / w, 2 * S * z / h, 1 - 2 * (oy + sk * S) / h); const g = [1, storm, 0, flash * .22];
    { const r = rect('floor'), half = w / S / z / 2 + .2, bot = (h - oy) / S / z + .3, k = [-half, r[1], half * 2, bot + r[1]]; quad('floor', k, [0, 0], [cx * .02, 0], 0, 1, 1, [1, storm * .8, 0, flash * .1], 0, [(k[0] - r[0]) / r[2], 0, k[2] / r[2], k[3] / r[3]]); }
    quad('stand', rect('stand'), [0, 0], [0, 0], 0, 1, 1, g); plateAt('plate', rect('plate'), g);
    gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR); tok.forEach(t => { const f = Math.max(0, 1 - (t.h + t.hl * 2) / 1.3); if (f > .01) plateAt('shadow_' + t.k, rect('shadow_' + t.k), [f * f, 0], 1); });
    const L = blocks.map(b => { const m = b.m, dx = m * (ax * 6.2 * b.r[2] + b.r[0] * .0035), dy = m * (ay * 7 * -1 + b.r[1]) * -.55 - Math.abs(m) * .02, yaw = m * b.r[0] * Math.min(1, Math.abs(ax) * 14) * .62 + (1 - Math.min(1, b.s)) * 24; return { b, dx, dy, yaw: Math.max(-24, Math.min(24, yaw)), s: Math.max(0, b.s) }; });
    L.forEach(l => { if (l.s > .05) { const p0 = P(l.b.x, meta.LY, 0), p1 = P(l.b.x + l.dx, meta.LY + l.dy, 0); plateAt('shadow_L' + l.b.k, rect('shadow_L' + l.b.k), [Math.min(1, l.s), 0], 1, [p1[0] - p0[0], p1[1] - p0[1]]); } }); over();
    const br = t => t.hv && t.on ? .08 : 0; let t = tok[0]; const see = t => t.h < 7.9;
    if (see(t)) item('rev', t, 1, [1, storm, br(t), flash * .22]); t = tok[1]; if (see(t)) { item('hea', t, 1, g); const b = Math.pow(Math.max(0, Math.sin(time * 4.2)), 8) * .05; item('heart', t, 1, [1, storm * .75, br(t) + b * .8, flash * .2], { at: [t.x, t.y, 1.15], k: 1 + b }); }
    t = tok[2]; if (see(t)) { item('mast', t, 1, g); item('rotor', t, 1, g, { at: meta.hub, rot: -time * (1.15 + storm * 1.7) }); item('env', t, 1, [1, storm, br(t), flash * .22], { sway: (Math.sin(time * 1.25) * .5 + Math.sin(time * 2.1 + 1) * .25) * (.012 + storm * .05) + storm * .02 }); }
    t = tok[3]; if (see(t)) { item('biz', t, 1, [1, storm, br(t), flash * .22]); gl.blendFunc(gl.ONE, gl.ONE); item('lit', t, 1, [storm * .85 + .06, 0], { mode: 2 }); over(); }
    const NY = YAW.length, La = meta.layers.letters; L.forEach(l => { if (l.s < .02) return; const b = l.b, f = (l.yaw - YAW[0]) / (YAW[1] - YAW[0]), i = Math.min(NY - 2, Math.max(0, Math.floor(f))), k = f - i, cell = La.cells[b.k], p0 = P(b.x, meta.LY, 0), p1 = view(tilt(b.x + l.dx, meta.LY + l.dy, 0)), zz = p1[2] / p0[2], sy = Math.min(1.25, l.s) * zz, sx = Math.min(1.04, .5 + l.s * .5) * zz; [[i, 1], [i + 1, k]].forEach(([j, al]) => { if (al < .03) return; const c = cell[j]; quad('letters', c.r, p0, p1, -ax, sx, sy, [al, storm * .8, 0, flash * .2], 0, c.f); }); });
    // rain, gold drops, glints
    if (storm > .5) { gl.useProgram(Pr.p); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform4f(Pr.u.G, (storm - .5) * 2 * (ever ? 1 : .5), time, 0, 0); gl.uniform2f(Pr.u.S, w, h); gl.drawArrays(gl.TRIANGLES, 0, GN * GN * 6); }
    let q = 0; const put = (x, y, s, k) => { if (q < NP) { pd.set([x, y, s, k], q * 4); q++; } }; const fair = Math.max(0, 1 - storm * 2.2);
    if (dotT < 2.6) { const k = Math.min(1, (2.6 - dotT) * 1.2); dp.forEach(p => put(p.x, p.y, -(6 + p.s * 7), k)); }
    if (!still && fair > .02) { motes.forEach((m, i) => put(m[0] + Math.sin(time * .3 + m[3]) * .5, ((m[1] + 2 + time * .09 * (1 + m[4])) % 5.4) - 2, -m[2], fair * m[4] * (.45 + .35 * Math.sin(time * 1.3 + m[3])))); }
    if (fair > .02) glint.forEach(o => { const t = tok[o.g[3]]; if (t && (!t.on || t.h > .02)) return; const f = still ? .5 : ((time + o.t) % o.p) / .75; if (f > 1) return; const p = view(tilt(o.g[0], o.g[1], o.g[2])); put(p[0], p[1] + (t ? t.hl : 0), 46, Math.sin(f * Math.PI) * fair * .95); });
    if (q) { gl.useProgram(Pp.p); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(pa); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pd, 0, q * 4); gl.uniform3f(Pp.u.V, 2 * S * z / w, 2 * S * z / h, 1 - 2 * oy / h); gl.uniform1f(Pp.u.D, cv.width / w * (small ? .7 : 1)); gl.drawArrays(gl.POINTS, 0, q); }
    labels(z);
  }
  const LP = small ? [[-2.35, 1.45, 2.45], [2.1, 1.45, 2.45], [-2.6, -2.55, -.95], [2.3, -2.55, -.95]] : [[-1.22, 1.45, 1.66], [1.22, 1.45, 2.02], [-3.25, -2.45, -.60], [3.25, -2.45, -.60]];
  function labels(z) { if (!opts.labels) return; low = opts.low ? opts.low() : h - 26; opts.labels.forEach((el, i) => { const p = view(LP[i]), hw = el.offsetWidth / 2, x = Math.max(hw + 8, Math.min(w - hw - 8, w / 2 + p[0] * S * z)), y = i < 2 ? oy - p[1] * S * z : Math.min(oy - p[1] * S * z, low - el.offsetHeight); el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,' + (i < 2 ? '-100%' : '0') + ')'; }); }
  function resize() { w = stage.clientWidth; h = stage.clientHeight; if (!w || !h) return; const r = Math.min(small ? 2.5 : 2, Math.max(1, devicePixelRatio || 1)); cv.width = Math.round(w * r); cv.height = Math.round(h * r); const f = opts.frame ? opts.frame(w, h) : [110, h - 150]; S = Math.min((f[1] - f[0]) / 5.02, w / (small ? 8.55 : 9.2)); oy = f[0] + (f[1] - f[0] - 5.02 * S) * .6 + 2.24 * S; if (!raf) draw(); }
  function loop(now) { const dt = Math.min(.05, (now - last) / 1000 || .016), n = Math.max(1, Math.ceil(dt / .009)); last = now; for (let i = 0; i < n; i++) sim(dt / n); draw(); raf = vis ? requestAnimationFrame(loop) : 0; }
  new ResizeObserver(resize).observe(stage); resize();
  const settle = s => { for (let i = 0; i < s / .009; i++) sim(.009); };
  return {
    canvas: cv, set(i, on) { const t = tok[i]; t.on = on; t.v = 0; if (still) { settle(8); dotT = 9; draw(); } },
    show(v) { vis = v; if (v && !raf && !still) { last = performance.now(); raf = requestAnimationFrame(loop); } },
    lean(x, y) { px = x * .03; py = y * .010; }, turn(a) { drag = Math.max(-.075, Math.min(.075, a * .11)); }, hover(i) { tok.forEach((t, k) => { t.hv = k === i; }); },
    finale() { sun = .9; burst(1.25); if (still) { settle(4); dotT = 9; draw(); } }, calm() { sun = 0; },
    hit(X, Y) { const b = cv.getBoundingClientRect(), x = (X - b.left - w / 2) / S, y = (oy - (Y - b.top)) / S; for (const i of [3, 2, 1, 0]) { const t = tok[i]; if (!t.on) continue; const r = rect(t.k), t0 = i === 1 ? rect('heart') : r, c = P(t.x, t.y, 0), v = view(tilt(t.x, t.y, 0)), x1 = x - v[0] + c[0], y1 = y - v[1] + c[1]; if (x1 > r[0] + r[2] * .06 && x1 < r[0] + r[2] * .94 && y1 < t0[1] - .05 && y1 > r[1] - r[3] + .05) return i; } return -1; },
    run(s) { settle(s); draw(); }
  };
}
