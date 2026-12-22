/* Home page signature moment: "สมดุล 4 ด้าน".
   The four existing cards (รายได้ / สุขภาพ / สิ่งแวดล้อม / ธุรกิจ) become weights on a 3D plate.
   One side alone tips the plate; with all four it levels and the BA LA N C E blocks rise.
   Visitors can tap a card to take that side off and put it back. Plain CSS 3D, no library.
   Without JavaScript the cards simply stay where they are in the page. */
(function () {
  var old = document.getElementById('balance'); if (!old) return;
  var grid = Array.prototype.filter.call(old.querySelectorAll('div'), function (d) {
    return d.children.length === 4 && /grid-template-columns/.test(d.getAttribute('style') || '');
  })[0];
  if (!grid) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cards = Array.prototype.slice.call(grid.children);

  var css = document.createElement('style');
  css.textContent = [
    '.bs{background:#eaf0f9;overflow:hidden;scroll-margin-top:69px;min-height:min(calc(100svh - 69px),820px);display:flex;align-items:center;padding:44px 0 40px;box-sizing:border-box}',
    '.bs-in{width:100%;max-width:1304px;margin:0 auto;padding:0 32px;box-sizing:border-box}',
    '.bs-h{text-align:center;display:flex;flex-direction:column;gap:8px}',
    '.bs-h h2{font-size:clamp(32px,3.6vw,48px);line-height:1.25;color:#123069;margin:0}',
    '.bs-h p{font-size:18px;line-height:1.6;color:#485466;margin:0}',
    '.bs-g{display:grid;grid-template-columns:minmax(0,262px) minmax(0,1fr) minmax(0,262px);gap:18px 20px;align-items:center}',
    '.bs-stage{grid-column:2;grid-row:1/3;position:relative;height:clamp(360px,54svh,480px);touch-action:pan-y;cursor:grab;user-select:none;-webkit-user-select:none}',
    '.bs-c{align-self:center;cursor:pointer;background:#fff!important;transition:opacity .35s,transform .35s cubic-bezier(.16,1,.3,1);opacity:.5}',
    '.bs-c.on{opacity:1}.bs-c:hover{transform:translateY(-3px)}.bs-c:active{transform:scale(.98)}',
    '.bs-c:focus-visible{outline:3px solid #1e5ac6;outline-offset:3px}',
    '.bs-c>span:first-child{transition:background .35s}.bs-c.on>span:first-child{background:#ffd278!important}',
    '.bs-c:nth-of-type(1){grid-column:1;grid-row:1}.bs-c:nth-of-type(2){grid-column:3;grid-row:1}.bs-c:nth-of-type(3){grid-column:1;grid-row:2}.bs-c:nth-of-type(4){grid-column:3;grid-row:2}',
    '.bs-s{min-height:36px;text-align:center;font-family:Kanit,"Noto Sans Thai",sans-serif;font-weight:700;font-size:clamp(20px,2vw,26px);line-height:1.4;color:#123069;margin:0}',
    '.bs-w{position:absolute;left:50%;top:50%;width:0;height:0;transform-style:preserve-3d}',
    '.bs-w *{position:absolute;box-sizing:border-box}',
    '.bs-3{transform-style:preserve-3d;left:0;top:0;width:0;height:0}',
    '.bs-d{left:-300px;top:-300px;width:600px;height:600px;border-radius:50%}',
    '.bs-f{display:flex;align-items:center;justify-content:center;backface-visibility:hidden}',
    '.bs-f b{position:static;font-family:Kanit,sans-serif;font-weight:700;font-size:50px;line-height:1;color:#fff}',
    '.bs-f svg{position:static;width:36px;height:36px}',
    '#balance-plan .bs-row{display:grid!important;grid-template-columns:minmax(0,560px) minmax(0,1fr);gap:14px 56px!important;align-items:center}',
    '#balance-plan .bs-row img{grid-row:1/3}#balance-plan .bs-row h2{align-self:end}#balance-plan .bs-row p{align-self:start}',
    '@media(max-width:1020px){.bs-g{grid-template-columns:1fr 1fr;gap:12px}.bs-stage{grid-column:1/3;grid-row:1;height:min(74vw,440px)}' +
      '.bs-c:nth-of-type(1){grid-column:1;grid-row:2}.bs-c:nth-of-type(2){grid-column:2;grid-row:2}.bs-c:nth-of-type(3){grid-column:1;grid-row:3}.bs-c:nth-of-type(4){grid-column:2;grid-row:3}' +
      '.bs-c{align-self:stretch}#balance-plan .bs-row{grid-template-columns:1fr}#balance-plan .bs-row img{grid-row:auto}}',
    '@media(max-width:900px){.bs{scroll-margin-top:165px;min-height:0}.bs-s{margin-top:16px}}',
    '@media(max-width:560px){.bs-in{padding:0 20px}.bs-c{padding:12px!important;gap:10px!important}.bs-c>span:first-child{flex-basis:38px!important;height:38px!important}.bs-c>span:first-child svg{width:20px;height:20px}.bs-c>span:last-child>span{display:none}.bs-c b{font-size:15px!important;line-height:1.35}.bs-h p{font-size:16px}}'
  ].join('\n');
  document.head.appendChild(css);

  function h(tag, cls, style, text) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (style) e.style.cssText = style; if (text) e.textContent = text; return e;
  }
  var sec = h('section', 'bs'); sec.id = 'balance'; old.id = 'balance-plan';
  sec.setAttribute('aria-label', 'สมดุล 4 ด้าน');
  var inn = h('div', 'bs-in'), head = h('div', 'bs-h');
  head.append(h('h2', '', '', 'สมดุล 4 ด้าน ไปพร้อมกัน'), h('p', '', '', 'แตะด้านใดด้านหนึ่งเพื่อเอาออก แล้วดูว่าเกิดอะไรขึ้น'));
  var g = h('div', 'bs-g'), stage = h('section', 'bs-stage'), status = h('p', 'bs-s'); // <section> keeps :nth-of-type counting the cards only
  stage.setAttribute('aria-hidden', 'true'); status.setAttribute('aria-live', 'polite');
  cards.forEach(function (c) { g.appendChild(c); });
  g.appendChild(stage); inn.append(head, g, status); sec.appendChild(inn);
  var left = grid.previousElementSibling; grid.remove(); if (left) left.classList.add('bs-row');
  old.parentNode.insertBefore(sec, old);

  // ---------- 3D stage ----------
  var VIEW = 67, world = h('div', 'bs-w'), tilt = h('div', 'bs-3');
  var cone = h('div', '', 'left:-78px;top:6px;width:156px;height:204px;background:#ffd278;clip-path:polygon(50% 0,100% 100%,0 100%)');
  var coneShade = h('div', '', 'left:0;top:6px;width:78px;height:204px;background:#e5b04b;clip-path:polygon(0 0,100% 100%,0 100%);transform:translateZ(.5px)');
  var shadow = h('div', '', 'left:-250px;top:160px;width:500px;height:96px;background:radial-gradient(closest-side,rgba(18,48,105,.26),rgba(18,48,105,0));transform:translateZ(-2px)');
  world.append(shadow, cone, coneShade, tilt); stage.appendChild(world);
  for (var i = 0; i < 9; i++) tilt.appendChild(h('div', 'bs-d', 'background:#0b1f47;transform:translateZ(' + (-22 + i * 2.6) + 'px)'));
  tilt.appendChild(h('div', 'bs-d', 'background:#123069;transform:translateZ(1px)'));
  var ring = h('div', 'bs-d', 'transform:translateZ(1.6px) scale(.93);box-shadow:inset 0 0 0 3px #1e5ac6;transition:box-shadow .5s'); tilt.appendChild(ring);
  var pulse = h('div', 'bs-d', 'transform:translateZ(2px) scale(.2);box-shadow:inset 0 0 0 10px #ffd278;opacity:0'); tilt.appendChild(pulse);

  function box(x, y, w, d, hh, col, side, top, inner) {
    var b = h('div', 'bs-3', 'transform:translate3d(' + x + 'px,' + y + 'px,2px)'), lift = h('div', 'bs-3'); b.appendChild(lift);
    var f = h('div', 'bs-f', 'left:' + (-w / 2) + 'px;top:' + (-hh) + 'px;width:' + w + 'px;height:' + hh + 'px;background:' + col + ';transform-origin:50% 100%;transform:translate3d(0,' + d / 2 + 'px,0) rotateX(-90deg)');
    f.appendChild(inner);
    var l = h('div', 'bs-f', 'left:' + (-d / 2) + 'px;top:' + (-hh) + 'px;width:' + d + 'px;height:' + hh + 'px;background:' + side + ';transform-origin:50% 100%;transform:translate3d(' + (-w / 2) + 'px,0,0) rotateZ(90deg) rotateX(-90deg)');
    var r = h('div', 'bs-f', 'left:' + (-d / 2) + 'px;top:' + (-hh) + 'px;width:' + d + 'px;height:' + hh + 'px;background:' + side + ';transform-origin:50% 100%;transform:translate3d(' + w / 2 + 'px,0,0) rotateZ(-90deg) rotateX(-90deg)');
    var t = h('div', '', 'left:' + (-w / 2) + 'px;top:' + (-d / 2) + 'px;width:' + w + 'px;height:' + d + 'px;background:' + top + ';transform:translateZ(' + hh + 'px)');
    lift.append(l, r, t, f); tilt.appendChild(b); return lift;
  }
  var POS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];   // back-left, back-right, front-left, front-right
  var tok = cards.map(function (c, i) {
    var svg = c.querySelector('svg').cloneNode(true);
    return { x: POS[i][0], y: POS[i][1], on: false, z: 420, v: 0, card: c, name: c.querySelector('b').textContent,
      el: box(POS[i][0] * 218, POS[i][1] * 124, 60, 56, 84, '#ffffff', '#c3d0e4', '#f6f9fc', svg) };
  });
  var X = -181, blocks = [['BA', 82, '#2aa755', '#1c7d3d', '#56c47b'], ['LA', 82, '#224a91', '#18366d', '#4a70b4'], ['N', 58, '#839099', '#626d75', '#a5b0b8'],
    ['C', 58, '#ff7800', '#c95c00', '#ff9c45'], ['E', 58, '#3db1f1', '#2388c2', '#74c9f7']].map(function (b, i) {
    var o = { s: .05, v: 0, el: box(X + b[1] / 2, 6, b[1], 58, 88, b[2], b[3], b[4], h('b', '', '', b[0])), d: i * .11 }; o.txt = o.el.querySelector('b');
    X += b[1] + 6; return o;
  });

  // ---------- movement ----------
  var tx = 0, ty = 0, vx = 0, vy = 0, px = 0, py = 0, full = false, since = 0, raf = 0, last = 0, seen = true;
  function draw() {
    tilt.style.transform = 'rotateX(' + (VIEW - ty) + 'deg) rotateY(' + tx + 'deg)';
    tok.forEach(function (t) { t.el.style.transform = 'translateZ(' + t.z + 'px)'; t.el.style.opacity = ''; t.el.style.display = t.z >= 400 ? 'none' : ''; });
    blocks.forEach(function (b) { b.el.style.transform = 'scale3d(1,1,' + Math.max(.05, b.s) + ')'; b.txt.style.opacity = b.s < .3 ? 0 : 1; });
    shadow.style.transform = 'translate3d(' + (-tx * 3) + 'px,0,-2px)';
  }
  function step(now) {
    var dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
    var gx = px, gy = py, busy = false;
    tok.forEach(function (t) {
      if (t.on) {
        if (t.z > 0 || t.v) {
          t.v -= 2600 * dt; t.z += t.v * dt; busy = true;
          if (t.z <= 0) { t.z = 0; if (t.v < -260) { vx += t.x * 26; vy += t.y * 14; t.v *= -.26; } else t.v = 0; }
        }
        if (t.z < 30) { gx += t.x * 6; gy += t.y * 5; }
      } else if (t.z < 420) { t.v += 2600 * dt; t.z = Math.min(420, t.z + t.v * dt); busy = true; }
    });
    vx += ((gx - tx) * 62 - vx * 6.4) * dt; tx += vx * dt;
    vy += ((gy - ty) * 62 - vy * 6.4) * dt; ty += vy * dt;
    var all = tok.every(function (t) { return t.on && t.z < 1; });
    if (all && !full) { full = true; since = 0; win(); }
    if (!all) full = false;
    since += dt;
    blocks.forEach(function (b) {
      var goal = full && since > .25 + b.d ? 1 : .05;
      b.v += ((goal - b.s) * 170 - b.v * 13) * dt; b.s += b.v * dt;
      if (Math.abs(goal - b.s) > .002 || Math.abs(b.v) > .01) busy = true;
    });
    if (full && since < 1) busy = true;
    if (Math.abs(vx) + Math.abs(vy) + Math.abs(gx - tx) + Math.abs(gy - ty) > .02) busy = true;
    draw(); raf = busy && seen ? requestAnimationFrame(step) : 0;
  }
  function wake() { if (!raf && !still && seen) { last = performance.now(); raf = requestAnimationFrame(step); } }
  function win() {
    say(); ring.style.boxShadow = 'inset 0 0 0 5px #ffd278';
    if (!still && pulse.animate) pulse.animate([{ transform: 'translateZ(2px) scale(.15)', opacity: 1 }, { transform: 'translateZ(2px) scale(1)', opacity: 0 }], { duration: 1100, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
  function say() {
    var miss = tok.filter(function (t) { return !t.on; }).map(function (t) { return t.name; });
    status.textContent = !miss.length ? 'สมดุลวันนี้ เพื่อความยั่งยืนวันหน้า' : miss.length < 4 ? 'ขาด ' + miss.join(' และ ') + ' ก็ไม่สมดุล' : 'ไม่มีด้านใดเลย ก็ไม่มีสมดุล';
  }
  function set(t, on) {
    t.on = on; t.v = 0; t.card.classList.toggle('on', on); t.card.setAttribute('aria-pressed', on);
    if (!on) ring.style.boxShadow = 'inset 0 0 0 3px #1e5ac6';
    if (still) {
      t.z = on ? 0 : 420; tx = ty = 0; tok.forEach(function (k) { if (k.on) { tx += k.x * 6; ty += k.y * 5; } });
      var all = tok.every(function (k) { return k.on; }); blocks.forEach(function (b) { b.s = all ? 1 : .05; }); if (all) win(); draw();
    } else wake();
  }
  var playing = true, timers = [];
  function finish() { timers.forEach(clearTimeout); timers = []; playing = false; }
  tok.forEach(function (t) {
    var c = t.card; c.classList.add('bs-c'); c.classList.remove('rv'); c.setAttribute('role', 'button'); c.tabIndex = 0; c.setAttribute('aria-pressed', 'false');
    var flip = function () { if (playing) { finish(); } set(t, !t.on); say(); };
    c.addEventListener('click', flip);
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  });
  function play() {
    if (still) { tok.forEach(function (t) { set(t, true); }); playing = false; return; }
    [0, 2, 1, 3].forEach(function (k, i) { timers.push(setTimeout(function () { set(tok[k], true); if (i === 3) playing = false; }, 250 + i * 720)); });
  }

  // lean toward the pointer (mouse) or the finger (drag), then come back to level
  var drag = null;
  stage.addEventListener('pointermove', function (e) {
    if (playing) return;
    var r = stage.getBoundingClientRect();
    if (e.pointerType === 'mouse') { px = ((e.clientX - r.left) / r.width - .5) * 11; py = ((e.clientY - r.top) / r.height - .5) * 8; wake(); }
    else if (drag !== null) { px = Math.max(-11, Math.min(11, (e.clientX - drag) / 9)); wake(); }
  });
  stage.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') drag = e.clientX; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { stage.addEventListener(n, function () { drag = null; px = py = 0; wake(); }); });

  function fit() {
    var s = Math.min(1.06, stage.clientWidth / 640, stage.clientHeight / 460);
    stage.style.perspective = '1500px'; world.style.transform = 'translateY(' + (-22 * s) + 'px) scale3d(' + s + ',' + s + ',' + s + ')';
  }
  fit(); draw(); addEventListener('resize', fit);
  var started = false;
  if (!('IntersectionObserver' in window)) { started = true; play(); }
  else new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      seen = e.isIntersecting;
      if (!started && e.intersectionRatio >= .35) { started = true; play(); }
      wake();
    });
  }, { threshold: [0, .35] }).observe(stage);
})();
