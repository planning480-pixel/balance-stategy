// Tileable textures baked once at start-up on the CPU: cloud volume, foam lace, wood, rope, canvas, rock.
import * as THREE from '../vendor/three-webgpu-r188.js';
import { rng, clamp, smooth, lerp, TAU } from './util.js';

const fadeF = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// ---- periodic helpers -----------------------------------------------------------------------
function gradTable(n, seed) { const r = rng(seed), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const z = r() * 2 - 1, t = r() * TAU, s = Math.sqrt(1 - z * z); a[i * 3] = s * Math.cos(t); a[i * 3 + 1] = s * Math.sin(t); a[i * 3 + 2] = z; } return a; }
export function perlin3P(P, seed) {              // periodic 3D gradient noise with period P
  const T = gradTable(P * P * P, seed);
  const id = (x, y, z) => ((z % P) * P * P + (y % P) * P + (x % P)) * 3;
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fadeF(fx), v = fadeF(fy), w = fadeF(fz);
    const g = (a, b, c) => { const i = id(X + a, Y + b, Z + c); return T[i] * (fx - a) + T[i + 1] * (fy - b) + T[i + 2] * (fz - c); };
    return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v), lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v), w);
  };
}
export function worley3P(P, seed) {              // periodic distance to the nearest of one point per cell
  const r = rng(seed), T = new Float32Array(P * P * P * 3); for (let i = 0; i < T.length; i++) T[i] = r();
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let d = 9;
    for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
      const i = ((((Z + c + P) % P) * P + ((Y + b + P) % P)) * P + ((X + a + P) % P)) * 3;
      const dx = X + a + T[i] - x, dy = Y + b + T[i + 1] - y, dz = Z + c + T[i + 2] - z, q = dx * dx + dy * dy + dz * dz; if (q < d) d = q;
    }
    return Math.sqrt(d);
  };
}
export function noise2P(P, seed) {               // periodic 2D value-gradient noise
  const r = rng(seed), T = new Float32Array(P * P * 2); for (let i = 0; i < P * P; i++) { const t = r() * TAU; T[i * 2] = Math.cos(t); T[i * 2 + 1] = Math.sin(t); }
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fadeF(fx), v = fadeF(fy); const g = (a, b) => { const i = (((Y + b) % P + P) % P * P + ((X + a) % P + P) % P) * 2; return T[i] * (fx - a) + T[i + 1] * (fy - b); }; return lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), v) * 1.5; };
}
export function worley2P(P, seed) {              // periodic F1,F2
  const r = rng(seed), T = new Float32Array(P * P * 2); for (let i = 0; i < T.length; i++) T[i] = r(); const out = [0, 0, 0];
  return (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9, id = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const k = (((Y + j) % P + P) % P * P + ((X + i) % P + P) % P) * 2, dx = X + i + T[k] - x, dy = Y + j + T[k + 1] - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d; } out[0] = Math.sqrt(a); out[1] = Math.sqrt(b); out[2] = T[id]; return out; };
}

const u8 = (x) => clamp(Math.round(x * 255), 0, 255);
function tex2D(size, h, fn, { srgb = false, aniso = 8 } = {}) {
  const d = new Uint8Array(size * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < size; i++) { const c = fn(i / size, j / h, i, j), k = (j * size + i) * 4; d[k] = u8(c[0]); d[k + 1] = u8(c[1]); d[k + 2] = u8(c[2]); d[k + 3] = u8(c[3] ?? 1); }
  const t = new THREE.DataTexture(d, size, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// normal map from a height function, height kept in alpha
function normalFrom(size, height, strength) {
  const H = new Float32Array(size * size); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) H[j * size + i] = height(i / size, j / size); const m = size - 1;
  return tex2D(size, size, (u, v, i, j) => { const dx = (H[j * size + ((i + 1) & m)] - H[j * size + ((i - 1) & m)]) * strength, dy = (H[((j + 1) & m) * size + i] - H[((j - 1) & m) * size + i]) * strength, l = 1 / Math.hypot(dx, dy, 1); return [-dx * l * 0.5 + 0.5, -dy * l * 0.5 + 0.5, l * 0.5 + 0.5, H[j * size + i]]; });
}

export function cloudVolume(S = 64) {
  const d = new Uint8Array(S * S * S * 4), p4 = perlin3P(4, 11), p8 = perlin3P(8, 12), p16 = perlin3P(16, 13), w4 = worley3P(4, 21), w8 = worley3P(8, 22), w16 = worley3P(16, 23);
  for (let z = 0, k = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++, k += 4) {
    const u = x / S, v = y / S, w = z / S;
    const per = 0.5 + 0.5 * (p4(u * 4, v * 4, w * 4) * 1.1 + p8(u * 8, v * 8, w * 8) * 0.55 + p16(u * 16, v * 16, w * 16) * 0.28) / 1.15;
    const a = 1 - w4(u * 4, v * 4, w * 4), b = 1 - w8(u * 8, v * 8, w * 8), c = 1 - w16(u * 16, v * 16, w * 16);
    const wf = clamp(a * 0.625 + b * 0.25 + c * 0.125);
    d[k] = u8(clamp((per - (wf * 0.55 - 0.42)) * 0.0 + lerp(wf, 1, per * 1.15 - 0.15) * per * 1.2 - 0.12));   // perlin-worley billows
    d[k + 1] = u8(clamp(b * 0.65 + c * 0.35)); d[k + 2] = u8(per); d[k + 3] = u8(c);
  }
  const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// r: lacy web of bubbles, g: fine froth, b: soft blotches, a: cellular height
export function foamTexture(S = 512) {
  const w1 = worley2P(9, 31), w2 = worley2P(21, 32), w3 = worley2P(47, 33), n1 = noise2P(4, 34), n2 = noise2P(11, 35);
  return tex2D(S, S, (u, v) => {
    const wx = n1(u * 4, v * 4) * 0.05 + n2(u * 11, v * 11) * 0.02, wy = n1(u * 4 + 1.7, v * 4 + 2.3) * 0.05 + n2(u * 11 + 3.1, v * 11 + 5.2) * 0.02, x = u + wx, y = v + wy;
    const a = w1(x * 9, y * 9), e1 = 1 - smooth(0, 0.42, a[1] - a[0]); const b = w2(x * 21, y * 21), e2 = 1 - smooth(0, 0.5, b[1] - b[0]); const c = w3(x * 47, y * 47), e3 = 1 - smooth(0, 0.6, c[1] - c[0]);
    const blot = 0.5 + 0.5 * (n1(u * 4 + 9, v * 4) * 0.7 + n2(u * 11, v * 11 + 4) * 0.4);
    const lace = clamp(Math.max(e1 * 0.95, e2 * 0.72, e3 * 0.42) * (0.55 + blot * 0.75));
    return [lace, clamp(e3 * 0.6 + e2 * 0.4), clamp(blot), clamp(1 - b[0])];
  });
}

// planks run along u; rgb = tint variation, a = gap/height
export function woodTextures(S = 512, planks = 8) {
  const n1 = noise2P(8, 41), n2 = noise2P(32, 42), n3 = noise2P(64, 43), r = rng(5); const tone = [], shift = []; for (let i = 0; i < planks; i++) { tone.push(r.range(0.72, 1.12)); shift.push(r()); }
  const field = (u, v) => {
    const p = v * planks, i = Math.floor(p) % planks, f = p - Math.floor(p), s = shift[i];
    const butt = Math.abs((((u + s) * 2) % 1) - 0.5) * 2;                   // plank ends
    const gap = Math.min(smooth(0, 0.055, f), smooth(0, 0.055, 1 - f), smooth(0, 0.006, 1 - butt));
    const warp = n1(u * 4, v * 8 + s * 8) * 0.8, grain = n3(u * 4 + s * 60, v * 64 + warp * 5) * 0.55 + n2(u * 3 + s * 30, v * 32 + warp * 3) * 0.5;
    const ring = Math.sin((f * 5 + warp * 2.4 + n1(u * 8, s * 8) * 1.6) * 6.0) * 0.5 + 0.5;
    const nail = Math.min(1, Math.min(Math.hypot((butt - 0.965) * 30, (f - 0.25) * 9), Math.hypot((butt - 0.965) * 30, (f - 0.75) * 9)) * 2.2);
    return { gap, grain, ring, t: tone[i], nail };
  };
  const map = tex2D(S, S, (u, v) => { const f = field(u, v), k = f.t * (0.82 + f.grain * 0.32 - f.ring * 0.13) * lerp(0.22, 1, f.gap) * lerp(0.35, 1, f.nail); return [k, k * (0.985 + f.grain * 0.02), k * 0.97, 1]; });
  const nor = normalFrom(S, (u, v) => { const f = field(u, v); return f.gap * 0.5 + f.grain * 0.1 - f.ring * 0.04 + f.nail * 0.08 + f.t * 0.08; }, 3.2);
  return { map, nor };
}

export function canvasTextures(S = 512) {       // sail cloth: woven, stitched seams, stains
  const n1 = noise2P(5, 51), n2 = noise2P(24, 52);
  const seam = (u) => { const f = (u * 6) % 1; return Math.min(smooth(0, 0.02, f), smooth(0, 0.02, 1 - f)); };
  const map = tex2D(S, S, (u, v) => { const st = 0.9 + 0.12 * n1(u * 5, v * 5) + 0.06 * n2(u * 24, v * 24), s = lerp(0.72, 1, seam(u)), w = 0.97 + 0.03 * Math.sin(u * S * 1.1) * Math.sin(v * S * 1.1); const k = st * s * w; return [k, k * 0.985, k * 0.95, 1]; });
  const nor = normalFrom(S, (u, v) => seam(u) * 0.22 + n1(u * 5, v * 5) * 0.55 + n2(u * 24, v * 24) * 0.12 + 0.05 * Math.sin(u * TAU * 128) * Math.sin(v * TAU * 128), 2.4);
  return { map, nor };
}

export function rockTextures(S = 512) {          // karst limestone: vertical fluting, cracks, stains
  const n1 = noise2P(6, 61), n2 = noise2P(17, 62), n3 = noise2P(48, 63), w = worley2P(7, 64);
  const h = (u, v) => { const wx = n1(u * 6, v * 6) * 0.06, flute = 1 - Math.abs(n2((u + wx) * 17, v * 3.0)) * 1.5, c = w(u * 7 + wx * 9, v * 7), cr = smooth(0, 0.22, c[1] - c[0]); return clamp(0.25 + flute * 0.32 + n1(u * 6 + 3, v * 6) * 0.26 + n3(u * 48, v * 48) * 0.13 + cr * 0.2); };
  const map = tex2D(S, S, (u, v) => { const a = h(u, v), st = smooth(0.1, 0.6, n2(u * 17 + 4, v * 2) + 0.35 * n1(u * 6, v * 6)); const k = lerp(0.42, 1.08, a) * lerp(1, 0.62, st); return [k, k * lerp(0.98, 0.93, st), k * lerp(0.93, 0.84, st), a]; });
  return { map, nor: normalFrom(S, h, 7) };
}

export function detailTexture(S = 256) {         // general-purpose smooth noise in 4 bands
  const a = noise2P(4, 71), b = noise2P(8, 72), c = noise2P(16, 73), d = noise2P(32, 74);
  return tex2D(S, S, (u, v) => [0.5 + 0.5 * a(u * 4, v * 4), 0.5 + 0.5 * b(u * 8, v * 8), 0.5 + 0.5 * c(u * 16, v * 16), 0.5 + 0.5 * d(u * 32, v * 32)]);
}

// 2x2 atlas of soft sprites: smoke puff, water splash, droplet mist, ember glow
export function spriteAtlas(S = 512) {
  const n1 = noise2P(6, 81), n2 = noise2P(14, 82), n3 = noise2P(34, 83), r = rng(9), H = S / 2, drops = [];
  for (let i = 0; i < 130; i++) { const a = r() * TAU, q = Math.pow(r(), 0.6) * 0.44; drops.push([0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q, r.range(0.004, 0.02) * (1.15 - q)]); }
  const splash = new Float32Array(H * H); for (const [x, y, s] of drops) { const R = Math.ceil(s * 3 * H); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = Math.round(x * H) + i, Y = Math.round(y * H) + j; if (X < 0 || Y < 0 || X >= H || Y >= H) continue; const q = Math.hypot(i, j) / (s * H); splash[Y * H + X] += 0.85 * Math.exp(-q * q * 1.6); } }
  return tex2D(S, S, (u, v, i, j) => {
    const qx = i < H ? 0 : 1, qy = j < H ? 0 : 1, x = (i % H) / H, y = (j % H) / H, dx = x - 0.5, dy = y - 0.5, d = Math.hypot(dx, dy) * 2, k = (j % H) * H + (i % H);
    const f0 = n1(x * 6, y * 6) * 0.62 + n2(x * 14, y * 14) * 0.26, f = f0 + n3(x * 34, y * 34) * (qx ? 0.16 : 0.05), edge = smooth(1, 0.72, d);
    if (!qx && !qy) { const a = clamp((smooth(1.02, 0.12, d + f * 0.55)) * 1.15) * edge; const l = clamp(0.62 + f * 0.6 - dy * 0.55); return [l, l, l, a]; }
    if (qx && !qy) { const a = clamp(smooth(0.95, 0.1, d - f * 0.75) * 0.75 * clamp(0.6 + f * 1.4) + splash[k]) * edge; const l = clamp(0.8 + f * 0.4); return [l, l, l, a]; }
    if (!qx && qy) { const a = clamp(splash[k] * 0.8 + smooth(1, 0, d) * 0.12 * (1 + f)) * edge; return [1, 1, 1, a]; }
    const a = Math.pow(clamp(1 - d), 2.2); return [1, 1, 1, a];
  }, { aniso: 1 });
}
