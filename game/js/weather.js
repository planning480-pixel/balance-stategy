// Named weather states; the game blends between them. Radiance values are linear HDR (sunlight about 20 at noon).
import { lerp } from './util.js';
const D = Math.PI / 180;
export const WEATHER = {
  // el/az sun, clouds, sea and grading
  dawn:   { el: 9, az: -62, haze: 1.5, cover: 0.36, dens: 0.9, base: 1300, top: 2700, dark: 0, rain: 0, tint: [1, 1, 1], amb: [0.42, 0.50, 0.68], night: 0, sunVis: 1, sea: 0.04, fog: 0.00016, wind: 0.3, deep: [0.004, 0.050, 0.075], scat: [0.03, 0.27, 0.27], exp: 0.62, flash: 0, warm: 0.12, foam: 0.9 },
  calm:   { el: 38, az: -48, haze: 0.9, cover: 0.40, dens: 1, base: 1200, top: 2900, dark: 0, rain: 0, tint: [1, 1, 1], amb: [0.55, 0.72, 1.0], night: 0, sunVis: 1, sea: 0.05, fog: 0.00010, wind: 0.35, deep: [0.002, 0.060, 0.095], scat: [0.02, 0.30, 0.31], exp: 0.60, flash: 0, warm: 0, foam: 0.9 },
  build:  { skyE: 0.8, el: 24, az: -40, haze: 1.8, cover: 0.62, dens: 1.1, base: 950, top: 3000, dark: 0.45, rain: 0.12, tint: [1, 0.98, 0.95], amb: [0.42, 0.50, 0.62], night: 0, sunVis: 0.5, sea: 0.42, fog: 0.00026, wind: 0.6, deep: [0.004, 0.040, 0.058], scat: [0.03, 0.20, 0.20], exp: 0.50, flash: 0, warm: 0.05, foam: 1.05 },
  // storm 1 "expensive energy": oil-brown clouds, a furnace glow on the horizon
  energy: { skyE: 0.40, el: 7, az: -28, haze: 3.4, cover: 0.80, dens: 1.25, base: 700, top: 3000, dark: 0.85, rain: 0.55, tint: [1.12, 0.92, 0.72], amb: [0.30, 0.28, 0.27], night: 0, sunVis: 0.26, sea: 0.74, fog: 0.00062, wind: 0.85, deep: [0.008, 0.030, 0.034], scat: [0.07, 0.15, 0.11], exp: 0.82, flash: 0.018, warm: 0.35, foam: 1.15 },
  // storm 2 "divided world": steel blue-grey, hard rain
  split:  { skyE: 0.24, el: 30, az: 28, haze: 2.4, cover: 0.90, dens: 1.35, base: 600, top: 3100, dark: 1, rain: 0.9, tint: [0.88, 0.97, 1.08], amb: [0.30, 0.36, 0.43], night: 0, sunVis: 0.10, sea: 0.86, fog: 0.00085, wind: 1, deep: [0.004, 0.026, 0.038], scat: [0.03, 0.15, 0.16], exp: 0.92, flash: 0.040, warm: -0.1, foam: 1.25 },
  // storm 3 "rising interest": green-black sea with walls of water
  yield:  { skyE: 0.3, el: 17, az: 40, haze: 2.6, cover: 0.86, dens: 1.35, base: 620, top: 3200, dark: 0.95, rain: 0.75, tint: [0.92, 1.02, 0.95], amb: [0.27, 0.34, 0.33], night: 0, sunVis: 0.22, sea: 1.0, fog: 0.00070, wind: 1, deep: [0.004, 0.030, 0.030], scat: [0.04, 0.20, 0.15], exp: 0.94, flash: 0.026, warm: 0, foam: 1.3 },
  // storm 4 "AI changes the game": night, moonlight, electric air
  ai:     { skyE: 0.03, el: 34, az: -30, haze: 1.6, cover: 0.76, dens: 1.2, base: 650, top: 2900, dark: 0.9, rain: 0.7, tint: [0.62, 0.86, 1.25], amb: [0.060, 0.085, 0.13], night: 1, sunVis: 0.42, sea: 0.88, fog: 0.00095, wind: 0.95, deep: [0.002, 0.012, 0.022], scat: [0.01, 0.09, 0.12], exp: 1.7, flash: 0.055, warm: -0.2, foam: 1.15, moon: 0.055 },
  clear:  { el: 22, az: 118, haze: 1.2, cover: 0.44, dens: 1, base: 1100, top: 3000, dark: 0.12, rain: 0.04, tint: [1, 1, 1], amb: [0.50, 0.62, 0.86], night: 0, sunVis: 1, sea: 0.22, fog: 0.00018, wind: 0.45, deep: [0.002, 0.055, 0.082], scat: [0.02, 0.28, 0.28], exp: 0.50, flash: 0, warm: 0.05, foam: 1, bow: 1 },
  // journey's end: golden light over a quiet sea
  gold:   { el: 6.5, az: -90, haze: 1.7, cover: 0.42, dens: 0.95, base: 1500, top: 2800, dark: 0, rain: 0, tint: [1.08, 0.96, 1.02], amb: [0.44, 0.40, 0.54], night: 0, sunVis: 1, sea: 0.05, fog: 0.00020, wind: 0.3, deep: [0.006, 0.036, 0.056], scat: [0.07, 0.15, 0.14], exp: 0.70, flash: 0, warm: 0.22, foam: 0.9 },
};
for (const w of Object.values(WEATHER)) { w.moon ??= 1; w.bow ??= 0; w.skyE ??= 1; }
export function blend(a, b, t, out = {}) { for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, b[k][i], t)) : lerp(a[k], b[k], t); return out; }
export const sunVec = (el, az, v) => v.set(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), -Math.cos(az * D) * Math.cos(el * D)); // azimuth 0 = dead ahead (-z)
