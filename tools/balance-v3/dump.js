import * as T from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import sunrise from '@pmndrs/assets/hdri/sunrise.exr.js';
import dawn from '@pmndrs/assets/hdri/dawn.exr.js';
import { Tree } from '@dgreenheck/ez-tree';
const b64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
window.env = async n => { const t = await new EXRLoader().setDataType(T.FloatType).loadAsync({ sunrise, dawn }[n]), { width: w, height: h, data: d } = t.image; return { w, h, ch: d.length / w / h, d: b64(d) }; };
window.presets = () => { const t = new Tree(); return Object.keys(t.options); };
window.tree = async (preset, o) => {
  const t = new Tree(); t.loadPreset(preset); t.options.seed = o.seed; t.options.leaves.count = Math.round(t.options.leaves.count * o.leaves); t.options.leaves.size *= o.size; t.generate(); await new Promise(r => setTimeout(r, 2000));
  const pack = m => { const g = m.geometry, a = n => b64(new Float32Array(g.attributes[n].array)); return { p: a('position'), n: a('normal'), u: a('uv'), i: b64(new Uint32Array(g.index.array)) }; };
  const img = x => { if (!x || !x.image) return null; const c = document.createElement('canvas'); c.width = x.image.width; c.height = x.image.height; c.getContext('2d').drawImage(x.image, 0, 0); return c.toDataURL('image/png'); };
  const M = t.branchesMesh.material; return { b: pack(t.branchesMesh), l: pack(t.leavesMesh), leaf: img(t.leavesMesh.material.map), bark: img(M.map), barkN: img(M.normalMap) };
};
window.ok = 1;
