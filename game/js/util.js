// Small math + random helpers shared by every module
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

export function rng(seed = 1) {                 // mulberry32
  let s = seed >>> 0;
  const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.pick = (arr) => arr[Math.floor(f() * arr.length) % arr.length];
  f.gauss = () => { let u = 0; while (u < 1e-9) u = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * f()); };
  return f;
}

// 3D value-gradient noise on the CPU (used to sculpt rocks, ships and textures)
const P = new Uint8Array(512); { const r = rng(77); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const u = fade(x), v = fade(y), w = fade(z), xi = X & 255, yi = Y & 255, zi = Z & 255;
  const A = P[xi] + yi, AA = P[A & 511] + zi, AB = P[(A + 1) & 511] + zi, B = P[xi + 1] + yi, BA = P[B & 511] + zi, BB = P[(B + 1) & 511] + zi;
  const g = (i, a, b, c) => grad(P[i & 511], a, b, c);
  return lerp(lerp(lerp(g(AA, x, y, z), g(BA, x - 1, y, z), u), lerp(g(AB, x, y - 1, z), g(BB, x - 1, y - 1, z), u), v),
    lerp(lerp(g(AA + 1, x, y, z - 1), g(BA + 1, x - 1, y, z - 1), u), lerp(g(AB + 1, x, y - 1, z - 1), g(BB + 1, x - 1, y - 1, z - 1), u), v), w);
}
export function fbm3(x, y, z, oct = 5, gain = 0.5, lac = 2.03) { let a = 0.5, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); n += a; a *= gain; x *= lac; y *= lac; z *= lac; } return s / n; }
