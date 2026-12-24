// Ocean wave spectrum + the CPU copy of the big waves.
// The GPU (ocean-fft.js) and the CPU evaluate the same h(k,t), so the hull sits exactly on the water you see.
import { rng, lerp, TAU } from './util.js';

export const G = 9.81;
export const CPU_N = 64;                         // the largest cascade is band limited to what 64x64 can hold
export const SIZES = [600, 97, 17.3];            // metres covered by each cascade
export const CHOP = [1.3, 1.15, 1.0];           // horizontal sharpening per cascade
const KCUT = [TAU * 31 / SIZES[0], TAU * 32 / SIZES[1]];

// Two sea states that the game blends between: a sunny Andaman morning and a full storm
const SEAS = [
  { Hs: 0.62, lp: 30, gamma: 2.0, spread: 3, dir: -1.25, swell: 0.22 },
  { Hs: 7.0, lp: 96, gamma: 2.6, spread: 6, dir: -1.45, swell: 0.35 },
];

function density(k, th, sea) {                   // JONSWAP in wavenumber form with directional spreading
  if (k < 1e-6) return 0;
  const w = Math.sqrt(G * k), wp = Math.sqrt(G * TAU / sea.lp), sig = w <= wp ? 0.07 : 0.09;
  const r = Math.exp(-((w - wp) ** 2) / (2 * sig * sig * wp * wp));
  const S = Math.exp(-1.25 * (wp / w) ** 4) * Math.pow(sea.gamma, r) / (w ** 5);
  const d = th - sea.dir, s = sea.spread * Math.min(1, Math.pow(wp / w, 0.7)) + 0.6;
  const D = Math.pow(Math.max(0, Math.cos(d * 0.5)), 2 * s) * (0.35 + 0.28 * s) + 0.012;
  const cap = Math.exp(-((k / 28) ** 2));        // fade out capillary noise
  return S * D * (0.5 * G / w) / k * cap;
}

export class Spectrum {
  constructor(N = 128, seed = 2570) {
    this.N = N; this.time = 0; this.storm = 0;
    const amp = SEAS.map(() => new Float64Array(N * N * 3)), xi = new Float32Array(N * N * 3 * 2);
    const m0 = [0, 0];
    for (let c = 0; c < 3; c++) {
      const L = SIZES[c], dk = TAU / L, r = rng(seed + c * 101);
      const lo = c === 0 ? 0 : KCUT[c - 1], hi = c < 2 ? KCUT[c] : 1e9;
      // the random phases are drawn on a fixed 256 grid so every quality level shows the same sea
      const M = 256, half = N / 2;
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        const n = i < M / 2 ? i : i - M, m = j < M / 2 ? j : j - M, a = r.gauss(), b = r.gauss();
        if (n <= -half || n >= half || m <= -half || m >= half) continue;
        const ii = (n + N) % N, jj = (m + N) % N, id = c * N * N + jj * N + ii;
        const kx = n * dk, kz = m * dk, k = Math.hypot(kx, kz);
        xi[id * 2] = a * Math.SQRT1_2; xi[id * 2 + 1] = b * Math.SQRT1_2;
        if (k < lo || k >= hi || k === 0) continue;
        if (c === 0 && (Math.abs(n) > 31 || Math.abs(m) > 31)) continue;
        SEAS.forEach((sea, q) => { const A = Math.sqrt(density(k, Math.atan2(kz, kx), sea)) * dk; amp[q][id] = A; m0[q] += 2 * A * A; });
      }
    }
    this.norm = SEAS.map((s, q) => (s.Hs / 4) / Math.sqrt(m0[q]));
    // atlas texture data: 3 cascades side by side, (xi.re, xi.im, amp calm, amp storm)
    const W = N * 3, data = this.data = new Float32Array(W * N * 4);
    for (let c = 0; c < 3; c++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const s = c * N * N + j * N + i, d = (j * W + c * N + i) * 4;
      data[d] = xi[s * 2]; data[d + 1] = xi[s * 2 + 1]; data[d + 2] = amp[0][s] * this.norm[0]; data[d + 3] = amp[1][s] * this.norm[1];
    }
    // CPU table for the big waves
    const n = CPU_N, L = SIZES[0]; this.cpu = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i < n / 2 ? i : i - n, b = j < n / 2 ? j : j - n; if ((a === 0 && b === 0) || a === -n / 2 || b === -n / 2) continue;
      const at = (p, q) => (((q + N) % N) * W + ((p + N) % N)) * 4, s = at(a, b), t = at(-a, -b);
      const kx = a * TAU / L, kz = b * TAU / L, k = Math.hypot(kx, kz);
      this.cpu.push({ id: j * n + i, w: Math.sqrt(G * k), nx: kx / k, nz: kz / k, a: [data[s], data[s + 1], data[s + 2], data[s + 3]], b: [data[t], data[t + 1], data[t + 2], data[t + 3]] });
    }
    const q = this.cpu.length; this.tab = new Float64Array(q * 12);
    this.cpu.forEach((e, i) => this.tab.set([e.id, e.w, e.nx, e.nz, ...e.a, ...e.b], i * 12));
    this.re0 = new Float64Array(n * n); this.im0 = new Float64Array(n * n); this.re1 = new Float64Array(n * n); this.im1 = new Float64Array(n * n);
    this.H = this.im0; this.DX = this.re0; this.DZ = this.re1;
    const cs = this.cs = new Float64Array(n), sn = this.sn = new Float64Array(n); for (let i = 0; i < n; i++) { cs[i] = Math.cos(TAU * i / n); sn[i] = Math.sin(TAU * i / n); }
    this.rev = new Uint8Array(n); const bits = Math.log2(n); for (let i = 0; i < n; i++) { let r2 = 0; for (let b2 = 0; b2 < bits; b2++) if (i >> b2 & 1) r2 |= 1 << (bits - 1 - b2); this.rev[i] = r2; }
    this.tr = new Float64Array(n); this.ti = new Float64Array(n);
    this.update(0, 0);
  }

  _fft(re, im, off, stride) {                    // in-place inverse FFT of one row/column
    const n = CPU_N, { rev, cs, sn, tr, ti } = this;
    for (let i = 0; i < n; i++) { const p = off + rev[i] * stride; tr[i] = re[p]; ti[i] = im[p]; }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, st = n / len;
      for (let i = 0; i < n; i += len) for (let j = 0, k = 0; j < h; j++, k += st) {
        const a = i + j, b = a + h, xr = tr[b] * cs[k] - ti[b] * sn[k], xi = tr[b] * sn[k] + ti[b] * cs[k];
        tr[b] = tr[a] - xr; ti[b] = ti[a] - xi; tr[a] += xr; ti[a] += xi;
      }
    }
    for (let i = 0; i < n; i++) { const p = off + i * stride; re[p] = tr[i]; im[p] = ti[i]; }
  }

  update(time, storm) {
    this.time = time; this.storm = storm;
    const { re0, im0, re1, im1, tab } = this, n = CPU_N, chop = CHOP[0];
    re0.fill(0); im0.fill(0); re1.fill(0); im1.fill(0);
    for (let p = 0; p < tab.length; p += 12) {
      const id = tab[p], ph = tab[p + 1] * time, c = Math.cos(ph), s = Math.sin(ph);
      const A = lerp(tab[p + 6], tab[p + 7], storm), B = lerp(tab[p + 10], tab[p + 11], storm);
      const ar = tab[p + 4] * A, ai = tab[p + 5] * A, br = tab[p + 8] * B, bi = -tab[p + 9] * B;
      // h = h0(k) e^{-iwt} + conj(h0(-k)) e^{iwt}   (waves travel along +k)
      const hr = ar * c + ai * s + br * c - bi * s, hi = ai * c - ar * s + bi * c + br * s;
      const nx = tab[p + 2], nz = tab[p + 3];
      const dxr = -nx * hi, dxi = nx * hr, dzr = -nz * hi, dzi = nz * hr;   // D = i k/|k| h
      re0[id] = dxr - hi; im0[id] = dxi + hr;    // Dx + i h
      re1[id] = dzr; im1[id] = dzi;              // Dz
    }
    for (let j = 0; j < n; j++) { this._fft(re0, im0, j * n, 1); this._fft(re1, im1, j * n, 1); }
    for (let i = 0; i < n; i++) { this._fft(re0, im0, i, n); this._fft(re1, im1, i, n); }
    for (let i = 0; i < n * n; i++) { re0[i] *= chop; re1[i] *= chop; }
  }

  _bil(F, x, z) {
    const n = CPU_N, s = n / SIZES[0]; x *= s; z *= s; const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, m = n - 1;
    const a = xi & m, b = (xi + 1) & m, c = (zi & m) * n, d = ((zi + 1) & m) * n;
    return (F[c + a] * (1 - fx) + F[c + b] * fx) * (1 - fz) + (F[d + a] * (1 - fx) + F[d + b] * fx) * fz;
  }

  // height of the spectral sea at a world position (undoes the horizontal chop)
  height(x, z) {
    let u = x, v = z;
    for (let i = 0; i < 3; i++) { const dx = this._bil(this.DX, u, v), dz = this._bil(this.DZ, u, v); u = x - dx; v = z - dz; }
    return this._bil(this.H, u, v);
  }
}
