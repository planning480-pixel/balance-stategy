// The teaser as a finished film: the game stops drawing while it plays, so nothing competes with the picture.
// If the file cannot be played, the same scenes run live inside the game instead (cine.js).
import { clamp } from './util.js';
import { CALL, DUR } from './cine.js';

export class Teaser {
  constructor({ cine, audio, ui }) {
    Object.assign(this, { cine, audio, ui }); this.on = false; this.el = document.querySelector('#tz'); const v = this.v = document.createElement('video');
    v.playsInline = true; v.disablePictureInPicture = true; v.preload = 'none'; v.setAttribute('playsinline', ''); v.tabIndex = -1; this.el.prepend(v); this.spin = document.createElement('i'); this.spin.className = 'tzl'; this.spin.hidden = true; this.el.append(this.spin);
    for (const n of ['waiting', 'stalled']) v.addEventListener(n, () => { if (this.on && v.readyState < 3) this.spin.hidden = false; }); for (const n of ['playing', 'canplay', 'pause', 'ended']) v.addEventListener(n, () => { this.spin.hidden = true; }); addEventListener('resize', () => this.on && this.fit());
    document.addEventListener('visibilitychange', () => { if (!this.on || this.ending) return; if (document.hidden) v.pause(); else if (v.currentTime < DUR - 0.1) v.play().catch(() => {}); });
  }
  src() { const c = navigator.connection, big = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 2) > 1400 && !(c?.saveData || /2g|3g/.test(c?.effectiveType ?? '')) && !matchMedia('(pointer: coarse)').matches; return new URL(`../film/teaser-${big ? 'hd' : 'sd'}.mp4`, import.meta.url).href; }
  ready() { if (!this.v.src) { this.v.src = this.src(); this.v.preload = 'auto'; this.v.load(); } } // fetched early only while the play button is on screen
  fit() { const W = innerWidth, H = innerHeight, tall = H > W, w = tall ? W : Math.min(W, Math.round(H * 2.388)), h = tall ? Math.round(W / 1.5) : Math.round(w / 2.388); this.el.style.setProperty('--w', w + 'px'); this.el.style.setProperty('--h', h + 'px'); }
  async play(onEnd) { // must be called straight from the tap, or the sound is refused
    if (this.on || this.busy) return; this.onEnd = onEnd; const { v, el, audio } = this; this.ready(); this.on = true; this.ending = false; audio.start(); audio.film0(true); v.muted = audio.muted; v.volume = clamp(audio.vol * 1.1); this.fit(); this.cine.words(0); el.hidden = false; el.classList.add('live', 'vid'); el.classList.remove('done'); document.documentElement.classList.add('film'); this.spin.hidden = v.readyState >= 3;
    try { v.currentTime = 0; } catch { /* not loaded yet */ }
    try { await v.play(); } catch (e) { if (!this.on || this.ending) return; if (e?.name === 'NotAllowedError' && !v.muted) { v.muted = true; try { await v.play(); this.run(); return; } catch { /* fall through */ } } this.live(); return; }
    this.run();
  }
  run() { cancelAnimationFrame(this.raf); const f = () => { if (!this.on) return; this.cine.words(Math.min(this.v.currentTime, DUR - 0.001)); this.raf = requestAnimationFrame(f); }; f(); }
  live() { const f = this.onEnd; this.leave(); this.cine.play(f); } // no video here: play the scenes in the game
  leave() { cancelAnimationFrame(this.raf); this.on = false; this.ending = false; this.v.pause(); this.audio.film0(false); this.spin.hidden = true; this.el.classList.remove('vid', 'live', 'done'); this.el.hidden = true; document.documentElement.classList.remove('film'); }
  mute(m) { this.v.muted = m; }
  stop(how) { if (!this.on || this.ending) return; if (how === 'again') { this.el.classList.remove('done'); this.cine.words(0); this.v.currentTime = 0; this.v.play().catch(() => {}); return; } this.ending = true; const v = this.v, a = v.volume, t0 = performance.now(), dn = () => { const k = 1 - (performance.now() - t0) / 600; try { v.volume = clamp(a * k); } catch { /* fixed volume */ } if (k > 0) requestAnimationFrame(dn); }; dn(); this.ui.veil(true); setTimeout(() => { this.leave(); this.onEnd?.(how); }, 820); }
}
