// Shader maths that is defined for every input on every GPU.
// pow() of a negative number, and acos()/asin()/sqrt() outside their range, give NaN on many real GPUs: one NaN in a
// vertex makes water vanish, one in a pixel spreads through the bloom as a flash. Always import these, never the TSL originals.
import * as THREE from '../vendor/three-webgpu-r188.js';
const T = THREE.TSL;
export const pow = (a, b) => T.pow(T.max(a, 1e-7), b);
export const sq = (a) => { const v = T.nodeObject(a).toVar(); return v.mul(v); };
export const sqrt = (a) => T.sqrt(T.max(a, 0));
export const acos = (a) => T.acos(T.clamp(a, -1, 1));
export const asin = (a) => T.asin(T.clamp(a, -1, 1));
// a bit test that a fast-math compiler cannot remove: replaces NaN and infinity before they reach a texture that feeds back
const bad = (x) => T.floatBitsToUint(x).bitAnd(T.uint(0x7f800000)).equal(T.uint(0x7f800000));
export const finite = (v, or = 0) => { const q = v.toVar(), c = (x) => T.select(bad(x), T.float(or), x); return T.vec4(c(q.x), c(q.y), c(q.z), c(q.w)); };
