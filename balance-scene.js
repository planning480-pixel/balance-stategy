/* Home page signature moment "สมดุล 4 ด้าน": page part. The WebGL part is /balance-3d.js (three.js, source in tools/scene3d),
   loaded only when the visitor gets near. If a device cannot run it, the still picture /assets/balance-3d.webp stays instead. */
(function () {
  var old = document.getElementById('balance'); if (!old) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NAMES = ['รายได้ของรัฐ', 'สุขภาพของประชาชน', 'สิ่งแวดล้อม', 'ขีดความสามารถของธุรกิจ'];
  var css = document.createElement('style');
  css.textContent = [
    '.bs{background:#eaf0f9;overflow:hidden;scroll-margin-top:69px;padding:48px 0 36px}',
    '.bs-h{text-align:center;padding:0 24px;display:flex;flex-direction:column;gap:6px}',
    '.bs-h h2{font-size:clamp(32px,3.6vw,48px);line-height:1.25;color:#123069;margin:0;text-wrap:balance}',
    '.bs-h p{font-size:18px;line-height:1.6;color:#485466;margin:0;text-wrap:balance}',
    '.bs-stage{position:relative;max-width:1240px;margin:0 auto;height:clamp(420px,calc(100svh - 300px),640px);touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab}',
    '.bs-stage.pt{cursor:pointer}.bs-stage:active{cursor:grabbing}',
    '.bs-p{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}',
    '.bs-l{position:absolute;left:0;top:0;border:0;cursor:pointer;min-height:44px;padding:9px 18px;border-radius:999px;background:#fff;color:#123069;font:700 17px/1.3 Kanit,"Noto Sans Thai",sans-serif;white-space:nowrap;transition:background .3s,color .3s}',
    '.bs-l::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:9px;background:#c3d0e4;transition:background .3s}',
    '.bs-l.on::before{background:#2aa755}.bs-l:not(.on){background:#d5deea;color:#485466}.bs-l:hover{background:#ffd278;color:#123069}',
    '.bs-l:focus-visible{outline:3px solid #1e5ac6;outline-offset:3px}',
    '.bs-s{min-height:40px;text-align:center;padding:0 20px;font-family:Kanit,"Noto Sans Thai",sans-serif;font-weight:700;font-size:clamp(20px,2.1vw,28px);line-height:1.4;color:#123069;margin:8px 0 0}',
    '@media(max-width:900px){.bs{scroll-margin-top:165px;padding-top:32px}}',
    '@media(max-width:700px){.bs-h h2{font-size:28px}.bs-stage{height:min(98vw,430px)}.bs-l{font-size:14px;padding:8px 12px;max-width:46vw;white-space:normal;border-radius:22px}.bs-l::before{margin-right:6px;width:8px;height:8px}.bs-h p{font-size:16px}}'
  ].join('\n');
  document.head.appendChild(css);
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  var sec = h('section', 'bs'); sec.id = 'balance'; old.id = 'balance-plan'; sec.setAttribute('aria-label', 'สมดุล 4 ด้าน');
  var head = h('div', 'bs-h'), stage = h('div', 'bs-stage'), status = h('p', 'bs-s'); status.setAttribute('aria-live', 'polite');
  head.append(h('h2', '', 'สมดุล 4 ด้าน ไปพร้อมกัน'), h('p', '', 'แตะด้านใดด้านหนึ่งเพื่อเอาออก แล้วดูว่าเกิดอะไรขึ้น'));
  sec.append(head, stage, status); old.parentNode.insertBefore(sec, old);
  var on = [false, false, false, false], S3 = null, playing = true, timers = [];
  var labels = NAMES.map(function (n, i) { var b = h('button', 'bs-l', n); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.style.visibility = 'hidden'; b.addEventListener('click', function () { flip(i); }); stage.appendChild(b); return b; });

  function say() {
    var miss = NAMES.filter(function (_, i) { return !on[i]; });
    status.textContent = !miss.length ? 'สมดุลวันนี้ เพื่อความยั่งยืนวันหน้า' : miss.length < 4 ? 'ขาด' + miss.join(' และ') + ' ก็ไม่สมดุล' : 'ไม่มีด้านใดเลย ก็ไม่มีสมดุล';
  }
  function set(i, v) { on[i] = v; labels[i].classList.toggle('on', v); labels[i].setAttribute('aria-pressed', v); S3.set(i, v); }
  function flip(i) { if (!S3) return; timers.forEach(clearTimeout); playing = false; set(i, !on[i]); say(); }
  function poster() { if (stage.querySelector('.bs-p')) return; var i = h('img', 'bs-p'); i.src = '/assets/balance-3d.webp'; i.alt = 'จานสมดุลที่มีรายได้ของรัฐ สุขภาพของประชาชน สิ่งแวดล้อม และธุรกิจ อยู่ครบ 4 ด้าน ตรงกลางเป็นคำว่า BALANCE'; stage.prepend(i); head.lastChild.remove(); status.textContent = 'สมดุลวันนี้ เพื่อความยั่งยืนวันหน้า'; }
  function play() {
    if (still) { [0, 1, 2, 3].forEach(function (i) { set(i, true); }); say(); playing = false; return; }
    [0, 2, 1, 3].forEach(function (k, n) { timers.push(setTimeout(function () { set(k, true); if (n === 3) playing = false; }, 300 + n * 780)); });
  }
  var ready, started = false, inView = false;
  function load() {
    if (ready) return; ready = true;
    import('/balance-3d.js').then(function (m) {
      S3 = m.create(stage, { still: still, labels: labels, onFull: say });
      window.__bs = S3; labels.forEach(function (l) { l.style.visibility = ''; });
      S3.canvas.addEventListener('webglcontextlost', function () { S3.show(false); S3.canvas.remove(); labels.forEach(function (l) { l.remove(); }); poster(); });
      S3.show(inView); go();
    }).catch(function () { labels.forEach(function (l) { l.remove(); }); poster(); });
  }
  function go() { if (S3 && !started && near) { started = true; play(); } }
  var near = false;
  if (!('IntersectionObserver' in window)) { near = inView = true; load(); }
  else {
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: '900px 0px' }).observe(stage);
    new IntersectionObserver(function (es) { es.forEach(function (e) { inView = e.isIntersecting; if (e.intersectionRatio >= .4) near = true; if (S3) S3.show(inView); go(); }); }, { threshold: [0, .4] }).observe(stage);
  }

  // mouse: the plate leans toward the pointer. Drag (mouse or finger): look around it. Tap an object: take it off.
  var down = null, moved = false;
  stage.addEventListener('pointerdown', function (e) { if (e.target.closest('.bs-l')) return; down = e.clientX; moved = false; });
  stage.addEventListener('pointermove', function (e) {
    if (!S3 || still) return; var r = stage.getBoundingClientRect();
    if (down !== null) { if (Math.abs(e.clientX - down) > 6) moved = true; if (moved) S3.turn((e.clientX - down) / r.width * 2.2); }
    else if (e.pointerType === 'mouse' && !playing) { S3.lean(((e.clientX - r.left) / r.width - .5) * 2, ((e.clientY - r.top) / r.height - .5) * 2); stage.classList.toggle('pt', S3.hit(e.clientX, e.clientY) >= 0); }
  });
  stage.addEventListener('pointerup', function (e) { if (S3 && down !== null && !moved) { var i = S3.hit(e.clientX, e.clientY); if (i >= 0) flip(i); } });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { addEventListener(n, function () { if (S3) S3.turn(0); down = null; }); stage.addEventListener(n, function () { if (S3) { S3.turn(0); if (n !== 'pointerup') S3.lean(0, 0); } down = null; }); });
})();
