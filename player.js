/* BALANCE Podcast player: turns the plain <audio controls> into a custom player with
   play/pause, ±15 s, seek bar, speed, prev/next and a playlist that can hold audio or video.
   Add an episode by adding one more <button data-ep ...> in the playlist (kind = audio | video). */
(function () {
  var root = document.querySelector('[data-pod]'); if (!root) return;
  var slot = root.querySelector('[data-media]'), eps = Array.prototype.slice.call(root.querySelectorAll('[data-ep]'));
  var tTitle = root.querySelector('[data-now-title]'), tDesc = root.querySelector('[data-now-desc]'), tLabel = root.querySelector('[data-now-label]');
  if (!slot || !eps.length) return;
  var KEY = 'balance-podcast-pos', cur = 0, media = null, rates = [1, 1.25, 1.5, 2], ri = 0;
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(src, t) { try { var p = load(); p[src] = Math.floor(t); localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} }
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), x = s % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  var ICON = {
    play: '<svg width="30" height="30" viewBox="0 0 24 24" fill="#123069" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg width="30" height="30" viewBox="0 0 24 24" fill="#123069" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
    back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#123069" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><text x="12" y="15.5" font-size="7.5" text-anchor="middle" fill="#123069" stroke="none" font-family="Arial" font-weight="700">15</text></svg>',
    fwd: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#123069" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/><text x="12" y="15.5" font-size="7.5" text-anchor="middle" fill="#123069" stroke="none" font-family="Arial" font-weight="700">15</text></svg>',
    prev: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#123069" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
    next: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#123069" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>'
  };
  function ctl(label, html, size, bg) {
    var b = el('button', 'width: ' + size + 'px; height: ' + size + 'px; flex: 0 0 auto; border: 0; border-radius: 999px; cursor: pointer; background: ' + bg + '; display: flex; align-items: center; justify-content: center');
    b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = html; return b;
  }

  // ---- build the custom controls ----
  var stage = el('div', 'display: flex; flex-direction: column; gap: 12px');
  var vbox = el('div', 'display: none; border-radius: 14px; overflow: hidden; background: #000');
  var bar = el('div', 'display: flex; align-items: center; gap: 10px');
  var tNow = el('span', 'font-size: 13px; font-variant-numeric: tabular-nums; color: #485466; min-width: 42px', '0:00');
  var seek = el('input', 'flex: 1; min-width: 0; height: 28px; cursor: pointer'); seek.type = 'range'; seek.min = 0; seek.max = 1000; seek.value = 0; seek.setAttribute('aria-label', 'ตำแหน่งที่กำลังฟัง');
  var tAll = el('span', 'font-size: 13px; font-variant-numeric: tabular-nums; color: #485466; min-width: 42px; text-align: right', '0:00');
  bar.append(tNow, seek, tAll);
  var row = el('div', 'display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap');
  var left = el('div', 'display: flex; align-items: center; gap: 8px');
  var bPrev = ctl('ตอนก่อนหน้า', ICON.prev, 44, '#eaf0f9'), bBack = ctl('ย้อนหลัง 15 วินาที', ICON.back, 48, '#eaf0f9');
  var bPlay = ctl('เล่น', ICON.play, 68, '#ffd278'), bFwd = ctl('ข้ามไป 15 วินาที', ICON.fwd, 48, '#eaf0f9'), bNext = ctl('ตอนถัดไป', ICON.next, 44, '#eaf0f9');
  left.append(bPrev, bBack, bPlay, bFwd, bNext);
  var bRate = el('button', 'border: 0; cursor: pointer; background: #123069; color: #fff; font: 700 14px Arimo, "Noto Sans Thai", sans-serif; padding: 10px 16px; border-radius: 999px', '1×');
  bRate.type = 'button'; bRate.setAttribute('aria-label', 'ความเร็วในการเล่น');
  row.append(left, bRate);
  stage.append(vbox, bar, row);
  slot.replaceChildren(stage);

  function setPlaying(on) { root.classList.toggle('playing', on); bPlay.innerHTML = on ? ICON.pause : ICON.play; bPlay.setAttribute('aria-label', on ? 'หยุดชั่วคราว' : 'เล่น'); }
  function tick() { if (!media) return; var d = media.duration || 0; tNow.textContent = fmt(media.currentTime); tAll.textContent = fmt(d); if (d && !seek.dragging) seek.value = Math.round(media.currentTime / d * 1000); }
  function select(i, autoplay) {
    cur = (i + eps.length) % eps.length;
    var b = eps[cur], d = b.dataset, kind = d.kind === 'video' ? 'video' : 'audio';
    if (media) { media.pause(); media.remove(); }
    media = document.createElement(kind); media.preload = 'metadata'; media.src = d.src; media.playsInline = true;
    media.playbackRate = rates[ri];
    if (kind === 'video') { media.style.cssText = 'width: 100%; display: block; aspect-ratio: 16 / 9; background: #000'; vbox.replaceChildren(media); vbox.style.display = 'block'; media.addEventListener('click', toggle); }
    else { vbox.style.display = 'none'; media.style.display = 'none'; stage.append(media); }
    var pos = load()[d.src];
    media.addEventListener('loadedmetadata', function () { if (pos && pos < media.duration - 5) media.currentTime = pos; tick(); });
    media.addEventListener('timeupdate', function () { tick(); if (Math.floor(media.currentTime) % 5 === 0) save(d.src, media.currentTime); });
    media.addEventListener('play', function () { setPlaying(true); });
    media.addEventListener('pause', function () { setPlaying(false); save(d.src, media.currentTime); });
    media.addEventListener('ended', function () { save(d.src, 0); setPlaying(false); if (cur < eps.length - 1) select(cur + 1, true); });
    tTitle.textContent = d.title; tDesc.textContent = d.desc || '';
    tLabel.textContent = 'ตอนที่ ' + (cur + 1) + ' · ' + (kind === 'video' ? 'วิดีโอ' : 'Podcast') + ' · ' + d.dur + ' นาที';
    eps.forEach(function (x, k) { x.style.background = k === cur ? '#eaf0f9' : '#ffffff'; x.setAttribute('aria-current', k === cur ? 'true' : 'false'); });
    bPrev.disabled = bNext.disabled = eps.length < 2; bPrev.style.opacity = bNext.style.opacity = eps.length < 2 ? '0.4' : '1';
    setPlaying(false); seek.value = 0; tNow.textContent = '0:00'; tAll.textContent = d.dur || '0:00';
    if (autoplay) media.play().catch(function () {});
  }
  function toggle() { if (!media) return; if (media.paused) media.play().catch(function () {}); else media.pause(); }
  bPlay.addEventListener('click', toggle);
  bBack.addEventListener('click', function () { if (media) media.currentTime = Math.max(0, media.currentTime - 15); });
  bFwd.addEventListener('click', function () { if (media) media.currentTime = Math.min(media.duration || 0, media.currentTime + 15); });
  bPrev.addEventListener('click', function () { select(cur - 1, true); });
  bNext.addEventListener('click', function () { select(cur + 1, true); });
  bRate.addEventListener('click', function () { ri = (ri + 1) % rates.length; bRate.textContent = rates[ri] + '×'; if (media) media.playbackRate = rates[ri]; });
  seek.addEventListener('input', function () { seek.dragging = true; if (media && media.duration) tNow.textContent = fmt(seek.value / 1000 * media.duration); });
  seek.addEventListener('change', function () { seek.dragging = false; if (media && media.duration) media.currentTime = seek.value / 1000 * media.duration; });
  eps.forEach(function (b, k) { b.addEventListener('click', function () { if (k === cur && media) toggle(); else select(k, true); }); });
  select(0, false);
})();

/* BALANCE VDO: chapter list jumps to a time; only one video/podcast plays at a time. */
(function () {
  var box = document.querySelector('[data-vdo]'); if (!box) return;
  var v = box.querySelector('video'); if (!v) return;
  box.querySelectorAll('[data-seek]').forEach(function (li) {
    li.setAttribute('role', 'button'); li.tabIndex = 0; li.style.cursor = 'pointer';
    li.title = 'ข้ามไปช่วงนี้';
    var go = function () { v.currentTime = +li.getAttribute('data-seek'); v.play().catch(function () {}); };
    li.addEventListener('click', go);
    li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    li.addEventListener('mouseenter', function () { li.style.background = 'rgba(255,255,255,0.18)'; });
    li.addEventListener('mouseleave', function () { li.style.background = 'rgba(255,255,255,0.08)'; });
  });
  document.addEventListener('play', function (e) {
    document.querySelectorAll('audio, video').forEach(function (m) { if (m !== e.target && !m.paused) m.pause(); });
  }, true);
})();
