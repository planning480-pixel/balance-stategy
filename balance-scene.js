/* Home page "ทำไมต้องสมดุลทั้ง 4 ด้าน": page part. The moving picture is /balance-view.js (layers rendered in Blender,
   source in tools/balance-v3), loaded only when the visitor gets near. If a device cannot run it, the still picture /assets/balance-3d-v3.webp stays instead.
   Flow: the four sides land, the city brightens -> visitor lifts one side, the city turns to rain and a card says what is lost ->
   puts it back -> after all four, the answer. All wording is in SIDES and T below. */
(function () {
  var after = document.getElementById('balance'); if (!after) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var SIDES = [
    { n: 'รายได้ของรัฐ', lost: 'การคลังขาดเสถียรภาพ รัฐจึงขาดแรงไปหนุนอีก 3 ด้าน', back: 'ฐานรายได้มั่นคง การคลังมีเสถียรภาพ' },
    { n: 'สุขภาพของประชาชน', lost: 'การบริโภคที่ทำร้ายสุขภาพไม่ลดลง รายได้ที่เก็บได้ต้องแลกกับสุขภาพของคน', back: 'ใช้ภาษีลดการบริโภคที่ทำร้ายสุขภาพ' },
    { n: 'สิ่งแวดล้อม', lost: 'พลังงานสะอาดขาดแรงหนุน เป้าหมาย Net Zero ก็ไกลออกไป', back: 'หนุนพลังงานสะอาด มุ่งสู่ Net Zero' },
    { n: 'ขีดความสามารถของธุรกิจ', lost: 'กติกาไม่ชัด บริการไม่ง่าย ธุรกิจแข่งขันยาก ฐานรายได้ก็อ่อนลงตาม', back: 'กติกาชัด บริการง่าย แข่งขันได้' }
  ];
  var css = document.createElement('style');
  css.textContent = [
    '.bs{position:relative;background:#0b1a38;overflow:hidden;scroll-margin-top:69px}',
    '.bs *{box-sizing:border-box}',
    '.bs-stage{position:relative;height:clamp(640px,calc(100svh - 69px),900px);touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab;overflow:hidden}',
    '.bs-stage.pt{cursor:pointer}.bs-stage:active{cursor:grabbing}',
    '.bs-stage canvas{opacity:0;transition:opacity 1.2s}.bs-stage canvas.in{opacity:1}',
    '.bs-p{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}',
    '.bs-h{position:absolute;z-index:2;top:34px;left:0;right:0;text-align:center;padding:0 24px;pointer-events:none}',
    '.bs-h h2{font-size:clamp(30px,3.5vw,50px);line-height:1.25;color:#fff;margin:0;text-wrap:balance;text-shadow:0 2px 18px rgba(4,12,30,.55)}',
    '.bs-l{position:absolute;z-index:3;left:0;top:0;border:0;cursor:pointer;min-height:44px;padding:9px 17px;border-radius:999px;background:#fff;color:#123069;font:700 16px/1.3 Kanit,"Noto Sans Thai",sans-serif;white-space:nowrap;transition:background .3s,color .3s,opacity .5s}',
    '.bs-l i{display:inline-flex;vertical-align:-3px;width:18px;height:18px;border-radius:50%;margin-right:8px;background:#2aa755;color:#fff;align-items:center;justify-content:center;transition:background .3s}',
    '.bs-l i svg{width:11px;height:11px;opacity:0}.bs-l.seen i svg{opacity:1}.bs-l:not(.seen) i{background:#c3d0e4}',
    '.bs-l:hover,.bs-l.off{background:#ffd278}.bs-l.off i{background:#c95c00}.bs-l.off i svg{opacity:0}',
    '.bs-l:focus-visible,.bs-c button:focus-visible,.bs-c a:focus-visible{outline:3px solid #ffd278;outline-offset:3px}',
    '.bs-l.hint{animation:bsH 1.8s ease-in-out infinite}@keyframes bsH{50%{box-shadow:0 0 0 9px rgba(255,210,120,.35)}}',
    '.bs-c{position:absolute;z-index:4;left:50%;bottom:26px;transform:translateX(-50%);width:min(760px,calc(100% - 40px));min-height:112px;background:#fff;border-radius:18px;padding:18px 22px;display:flex;align-items:center;gap:20px;cursor:default}',
    '.bs-t{flex:1;min-width:0}.bs-t b{display:block;font:700 21px/1.4 Kanit,"Noto Sans Thai",sans-serif;color:#123069}.bs-t span{display:block;margin-top:3px;font-size:17px;line-height:1.55;color:#33415a}',
    '.bs-c.bad .bs-t b{color:#b04a00}',
    '.bs-a{display:flex;flex-direction:column;gap:8px;align-items:stretch;flex:0 0 auto}',
    '.bs-a a,.bs-a button{border:0;cursor:pointer;text-decoration:none;text-align:center;min-height:46px;padding:11px 22px;border-radius:999px;background:#1e5ac6;color:#fff;font:700 16px/1.4 Kanit,"Noto Sans Thai",sans-serif;transition:transform .18s,background .18s}',
    '.bs-a a:hover,.bs-a button:hover{transform:translateY(-2px);background:#123069}.bs-a .b2{background:#eaf0f9;color:#123069}.bs-a .b2:hover{background:#d5deea}',
    '.bs-n{flex:0 0 auto;font:700 15px/1.3 Kanit,"Noto Sans Thai",sans-serif;color:#485466;text-align:center}.bs-n em{display:block;font-style:normal;font-size:28px;color:#123069}',
    '.bs-m{position:absolute;z-index:4;right:22px;top:22px;display:inline-flex;align-items:center;gap:9px;min-height:44px;padding:9px 18px 9px 14px;border:0;border-radius:999px;cursor:pointer;background:rgba(255,255,255,.92);color:#123069;font:700 15px/1.3 Kanit,"Noto Sans Thai",sans-serif;transition:background .2s}.bs-m:hover{background:#ffd278}.bs-m:focus-visible{outline:3px solid #ffd278;outline-offset:3px}',
    '.bs-m i{display:flex;align-items:flex-end;gap:3px;width:18px;height:16px}.bs-m i u{flex:1;height:100%;border-radius:2px;background:#1e5ac6;transform:scaleY(.25);transform-origin:50% 100%}.bs-m i svg{width:18px;height:16px}.bs-m:not(.on) i u,.bs-m.on i svg{display:none}.bs-m.on i u{animation:bsM .9s ease-in-out infinite alternate}.bs-m.on i u:nth-child(2){animation-duration:.62s}.bs-m.on i u:nth-child(3){animation-duration:.76s}@keyframes bsM{to{transform:scaleY(1)}}@media(prefers-reduced-motion:reduce){.bs-m.on i u{animation:none;transform:scaleY(.8)}}',
    '@media(max-width:900px){.bs{scroll-margin-top:165px}}',
    '@media(max-width:700px){.bs-stage{height:min(116vw,520px)}.bs-h{top:20px}.bs-h h2{font-size:25px}.bs-m{right:12px;top:62px;padding:9px 13px}.bs-m span{display:none}.bs-l{font-size:14px;padding:8px 12px;max-width:46vw;white-space:normal;border-radius:22px}.bs-l i{margin-right:6px}' +
      '.bs-c{position:relative;left:auto;bottom:auto;transform:none;width:auto;margin:-26px 14px 22px;flex-wrap:wrap;gap:12px 16px;min-height:176px;align-content:center;padding:18px}.bs-t{flex:1 1 200px}.bs-t b{font-size:19px}.bs-t span{font-size:16px}.bs-a{flex:1 1 100%;flex-direction:row}.bs-a>*{flex:1}}'
  ].join('\n');
  document.head.appendChild(css);
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  var sec = h('section', 'bs'), stage = h('div', 'bs-stage'), head = h('div', 'bs-h'), card = h('div', 'bs-c'), txt = h('div', 'bs-t'), act = h('div', 'bs-a'), num = h('div', 'bs-n');
  sec.id = 'balance-3d'; sec.setAttribute('aria-label', 'ทำไมต้องสมดุลทั้ง 4 ด้าน'); txt.setAttribute('aria-live', 'polite');
  head.append(h('h2', '', 'ทำไมต้องสมดุลทั้ง 4 ด้าน?')); card.append(num, txt, act); stage.append(head); sec.append(stage, card);
  after.parentNode.insertBefore(sec, after.nextSibling);
  function place() { if (innerWidth > 700) { if (card.parentNode !== stage) stage.append(card); } else if (card.parentNode !== sec) sec.append(card); } place(); addEventListener('resize', place);

  var on = [false, false, false, false], seen = [false, false, false, false], S3 = null, playing = true, timers = [], lastBack = -1, done = false;
  var CHECK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6.4 4.9 9 10 3.2"/></svg>';
  var labels = SIDES.map(function (s, i) {
    var b = h('button', 'bs-l'), d = h('i'); d.innerHTML = CHECK; b.type = 'button'; b.append(d, s.n); b.style.opacity = 0; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () { flip(i); }); b.addEventListener('pointerenter', function () { if (S3) S3.hover(i); }); b.addEventListener('pointerleave', function () { if (S3) S3.hover(-1); });
    stage.appendChild(b); return b;
  });
  // music: on from the start. Browsers refuse sound until the visitor has clicked, tapped or pressed a key, so it is tried when the
  // scene appears and again on every such action until it is allowed. It fades, rests while the scene is off screen, and a visitor
  // who turns it off keeps it off on later visits.
  var song = null, want = true, on2 = false, heard = false, fadeId = 0, mus = h('button', 'bs-m'), mi = h('i'), ms = h('span'); mi.innerHTML = '<svg viewBox="0 0 18 16" aria-hidden="true"><path d="M6 12.5V2.6L15 1v9.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="3.9" cy="12.6" r="2.5" fill="currentColor"/><circle cx="12.9" cy="10.8" r="2.5" fill="currentColor"/></svg><u></u><u></u><u></u>'; mus.append(mi, ms); mus.type = 'button'; stage.append(mus);
  try { want = localStorage.getItem('balance-music') !== 'off'; } catch (e) {}
  function mark(v) { on2 = v; mus.classList.toggle('on', v); mus.setAttribute('aria-pressed', v); ms.textContent = v ? 'ปิดเพลง' : 'เปิดเพลง'; mus.setAttribute('aria-label', v ? 'ปิดเพลงประกอบ' : 'เปิดเพลงประกอบ'); } mark(false);
  function fade(to, then) { clearInterval(fadeId); var from = song.volume, t0 = performance.now(), ms_ = to ? 1400 : 700; fadeId = setInterval(function () { var k = Math.min(1, (performance.now() - t0) / ms_); song.volume = from + (to - from) * k; if (k === 1) { clearInterval(fadeId); if (then) then(); } }, 40); }
  function start() { if (!song) { song = new Audio('/assets/audio/cozy-latte.mp3'); song.loop = true; song.volume = 0; } var p = song.play(); (p || Promise.resolve()).then(function () { if (want && heard && !document.hidden) { mark(true); fade(.45); } else stop(); }, function () { mark(false); }); }
  function stop() { if (song && !song.paused) fade(0, function () { song.pause(); }); if (!want) mark(false); }
  function tune() { if (want && heard && !document.hidden) start(); else stop(); }
  mus.addEventListener('click', function (e) { e.stopPropagation(); want = !on2; try { localStorage.setItem('balance-music', want ? 'on' : 'off'); } catch (x) {} tune(); });
  ['click', 'touchend', 'keydown'].forEach(function (n) { document.addEventListener(n, function (e) { if (want && heard && !on2 && !mus.contains(e.target)) start(); }, { passive: true }); });
  document.addEventListener('visibilitychange', tune);
  function btn(t, fn, cls) { var b = h('button', cls || '', t); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function show(title, body, acts, bad) {
    card.classList.toggle('bad', !!bad); txt.replaceChildren(h('b', '', title), h('span', '', body)); act.replaceChildren.apply(act, acts || []); act.style.display = acts && acts.length ? '' : 'none';
    var k = seen.filter(Boolean).length; num.replaceChildren(h('em', '', k + '/4'), document.createTextNode('ค้นพบแล้ว')); num.style.display = done || playing ? 'none' : '';
    if (!still && txt.animate) txt.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
  function say() {
    var off = SIDES.map(function (_, i) { return i; }).filter(function (i) { return !on[i]; }), left = seen.filter(function (x) { return !x; }).length;
    if (off.length === 1) show('ถ้าขาด' + SIDES[off[0]].n, SIDES[off[0]].lost, [btn('วางกลับที่เดิม', function () { flip(off[0]); })], true);
    else if (off.length) show('ขาดไป ' + off.length + ' ด้าน', off.map(function (i) { return SIDES[i].n; }).join(' และ ') + ' หายไป เมืองยิ่งเสียสมดุล', [btn('วางกลับทั้งหมด', function () { off.forEach(function (i) { set(i, true); }); lastBack = off[0]; })], true);
    else if (!left) {
      var first = !done; done = true; var a = h('a', '', 'ดู 5 ยุทธศาสตร์'); a.href = '/strategy';
      show('เพราะทั้ง 4 ด้านค้ำกันอยู่ ขาดด้านเดียวก็เสียสมดุล', 'ครบทั้ง 4 ด้าน ภาษีสรรพสามิตจึงเป็นกลไกขับเคลื่อนเศรษฐกิจ สังคม และสิ่งแวดล้อมได้อย่างยั่งยืน', [a, btn('เล่นอีกครั้ง', again, 'b2')]);
      if (first && S3) S3.finale();
    }
    else if (lastBack >= 0) show(SIDES[lastBack].n + 'กลับมาแล้ว', SIDES[lastBack].back + ' ลองยกด้านต่อไป เหลืออีก ' + left + ' ด้าน');
    else show('ลองยกออกทีละด้าน', 'แตะวัตถุหรือป้ายชื่อ แล้วดูว่าเมืองข้างหลังเปลี่ยนไปอย่างไร');
    hint();
  }
  function hint() { var ok = !playing && on.every(Boolean) && !done, i = seen.indexOf(false); labels.forEach(function (l, k) { l.classList.toggle('hint', ok && k === i && !still); l.classList.toggle('seen', seen[k]); }); }
  function set(i, v) { on[i] = v; labels[i].classList.toggle('off', !v && !playing); labels[i].setAttribute('aria-pressed', v); S3.set(i, v); }
  function flip(i) {
    if (!S3 || playing) return; if (S3.calm) S3.calm();
    set(i, !on[i]); if (!on[i]) { seen[i] = true; say(); hint(); } else { lastBack = i; if (!on.every(Boolean) || still) say(); }   // when everything is back, onFull speaks as the plate levels
  }
  function again() { done = false; seen = [false, false, false, false]; lastBack = -1; if (S3.calm) S3.calm(); say(); }
  function poster() { if (stage.querySelector('.bs-p')) return; var i = h('img', 'bs-p'); i.src = '/assets/balance-3d-v3.webp'; i.alt = 'จานหินอ่อนที่มีรายได้ของรัฐ สุขภาพของประชาชน สิ่งแวดล้อม และธุรกิจ อยู่ครบ 4 ด้าน ตรงกลางเป็นคำว่า BALANCE ฉากหลังเป็นกรุงเทพฯ ยามเช้า'; stage.prepend(i); playing = false; done = true; labels.forEach(function (l) { l.remove(); }); var a = h('a', '', 'ดู 5 ยุทธศาสตร์'); a.href = '/strategy'; show('เพราะทั้ง 4 ด้านค้ำกันอยู่ ขาดด้านเดียวก็เสียสมดุล', 'ครบทั้ง 4 ด้าน ภาษีสรรพสามิตจึงเป็นกลไกขับเคลื่อนเศรษฐกิจ สังคม และสิ่งแวดล้อมได้อย่างยั่งยืน', [a]); }
  function full() { playing = false; say(); }
  function play() {
    if (still) { [0, 1, 2, 3].forEach(function (i) { set(i, true); }); full(); return; }
    [0, 2, 1, 3].forEach(function (k, n) { timers.push(setTimeout(function () { set(k, true); labels[k].style.opacity = 1; }, 500 + n * 800)); });
  }
  show('กำลังวางทั้ง 4 ด้าน', 'รายได้ของรัฐ สุขภาพของประชาชน สิ่งแวดล้อม และขีดความสามารถของธุรกิจ');

  var ready, started = false, inView = false, near = false;
  function load() {
    if (ready) return; ready = true;
    import('/balance-view.js').then(function (m) { return m.create(stage, { still: still, labels: labels, onFull: full, low: function () { return card.parentNode === stage ? card.offsetTop - 7 : stage.clientHeight - 28; }, frame: function (w, h) { var t = head.offsetTop + head.offsetHeight + (w > 700 ? 6 : 34); return [t, w > 700 ? h - card.offsetHeight - 26 + 22 : h - 34]; } }); }).then(function (s) {
      S3 = s; window.__bs = s; s.canvas.classList.add('in'); if (still) labels.forEach(function (l) { l.style.opacity = 1; });
      s.canvas.addEventListener('webglcontextlost', function () { s.show(false); s.canvas.remove(); S3 = null; poster(); });
      s.show(inView); go();
    }).catch(function (e) { if (window.console) console.warn('balance-view', e); poster(); });
  }
  function go() { if (S3 && !started && near) { started = true; play(); } }
  if (!('IntersectionObserver' in window)) { near = inView = true; load(); }
  else {
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: '1100px 0px' }).observe(stage);
    new IntersectionObserver(function (es) { es.forEach(function (e) { inView = e.isIntersecting; var hr = e.intersectionRatio >= .2; if (hr !== heard) { heard = hr; tune(); } if (e.intersectionRatio >= .4) near = true; if (S3) S3.show(inView); go(); }); }, { threshold: [0, .2, .4] }).observe(stage);
  }

  // mouse: the plate leans and the view shifts with the pointer. Drag: look around it. Tap an object: lift it off.
  var down = null, moved = false, ui = function (e) { return e.target.closest('.bs-l,.bs-c,.bs-m'); };
  stage.addEventListener('pointerdown', function (e) { if (ui(e)) return; down = e.clientX; moved = false; });
  stage.addEventListener('pointermove', function (e) {
    if (!S3 || still) return; var r = stage.getBoundingClientRect();
    if (down !== null) { if (Math.abs(e.clientX - down) > 6) moved = true; if (moved) S3.turn((e.clientX - down) / r.width * 2.4); }
    else if (e.pointerType === 'mouse' && !playing) { S3.lean(((e.clientX - r.left) / r.width - .5) * 2, ((e.clientY - r.top) / r.height - .5) * 2); if (!ui(e)) { var i = S3.hit(e.clientX, e.clientY); stage.classList.toggle('pt', i >= 0); S3.hover(i); } }
  });
  stage.addEventListener('pointerup', function (e) { if (S3 && down !== null && !moved) { var i = S3.hit(e.clientX, e.clientY); if (i >= 0) flip(i); } });
  ['pointerup', 'pointercancel'].forEach(function (n) { addEventListener(n, function () { if (S3) S3.turn(0); down = null; }); });
  stage.addEventListener('pointerleave', function () { if (S3) { S3.lean(0, 0); S3.hover(-1); } });
})();
