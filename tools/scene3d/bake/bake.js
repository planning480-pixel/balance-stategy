import * as T from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import exr from '@pmndrs/assets/hdri/sunrise.exr.js';
import { Tree } from '@dgreenheck/ez-tree';
window.env = async () => {
  const t = await new EXRLoader().setDataType(T.FloatType).loadAsync(exr), { width: w, height: h, data: d } = t.image, ch = d.length / w / h;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); let mx = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = ((h - 1 - j) * w + i) * ch, o = (j * w + i) * 4; for (let k = 0; k < 3; k++) { const v = d[s + k]; mx = Math.max(mx, v); im.data[o + k] = Math.round(255 * Math.sqrt(Math.min(1, v / 16))); } im.data[o + 3] = 255; }
  x.putImageData(im, 0, 0); return { w, h, mx, png: c.toDataURL('image/png') };
};
window.tree = async (preset, leaves, size, seed) => {
  const t = new Tree(); t.loadPreset(preset); t.options.seed = seed; console.error('leaf', t.options.leaves.count, t.options.leaves.size); t.options.leaves.count = Math.round(t.options.leaves.count * leaves); t.options.leaves.size *= size;
  for (const k in t.options.branch.sections) t.options.branch.sections[k] = Math.max(3, Math.round(t.options.branch.sections[k] * .6));
  t.generate(); await new Promise(r => setTimeout(r, 1500));
  const pack = m => { const g = m.geometry, a = n => Array.from(g.attributes[n].array); return { p: a('position'), n: a('normal'), u: a('uv'), i: Array.from(g.index.array) }; };
  const img = tex => { if (!tex || !tex.image) return null; const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(tex.image, 0, 0, 512, 512); return c.toDataURL('image/png'); };
  return { b: pack(t.branchesMesh), l: pack(t.leavesMesh), leaf: img(t.leavesMesh.material.map), bark: img(t.branchesMesh.material.map), barkN: img(t.branchesMesh.material.normalMap), bx: Object.fromEntries(['branchesMesh','leavesMesh'].map(k => { t[k].geometry.computeBoundingBox(); const b = t[k].geometry.boundingBox; return [k, [b.min.toArray(), b.max.toArray()]]; })) };
};
