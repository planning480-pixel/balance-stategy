/* ทำไมต้องเปลี่ยน page: 4-round game "รายได้ยังโต แล้วทำไมต้องเปลี่ยน?".
   Figures: excise rows only, annual sheet FIT_D101 (Fiscal Policy Office), million baht, fiscal years; see tools/why3d/extract.py and data.json. */
(function () {
  var D = { 2562: [585407, 210024, 67410, 62147, 79091, 133181, 24232], 2563: [548362, 224503, 62905, 61820, 80027, 85420, 25306], 2564: [531606, 203784, 64200, 59603, 81040, 90550, 23638],
    2565: [503465, 167588, 59784, 59260, 85035, 97434, 24892], 2566: [477132, 128408, 57683, 64168, 86481, 102451, 26948], 2567: [523632, 209784, 51248, 64603, 90014, 67362, 29097],
    2568: [537527, 243667, 47489, 58895, 90083, 56540, 27753], 2569: [565754, 257670, 50476, 60713, 90900, 61221, 29209] };   // total, oil, tobacco, spirits, beer, cars, drinks
  var TARGET = 611220, RANGE = { oil: [-23.4, 63.4], car: [-35.9, 18.5], tob: [-11.2, 6.3], oth: [-5.0, 5.6] }, AVG = { oil: 3.0, car: -10.5, tob: -4.0, oth: 1.7 };   // yearly change: range over FY2560-2569, average over FY2562-2569
  var PRO = [['oil', 'น้ำมัน', 1], ['car', 'รถยนต์', 5], ['beer', 'เบียร์', 4], ['liq', 'สุรา', 3], ['tob', 'ยาสูบ', 2], ['drink', 'เครื่องดื่ม', 6]], Q = D[2566];   // key, name, column in D; the product round compares FY2566 with FY2569, both actual
  var years = Object.keys(D).map(function (y) { var a = D[y]; return { y: +y, total: a[0], oil: a[1], car: a[5], tob: a[2], oth: a[0] - a[1] - a[2] - a[5] }; });
  var A = D[2562], B = D[2569], first = years[0], now = years[years.length - 1];
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); }, sg = function (p, d) { return (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p).toFixed(d === undefined ? 1 : d) + '%'; }, pc = function (a, b) { return (b / a - 1) * 100; };
  var secs = document.querySelectorAll('section'), anchor = Array.prototype.filter.call(secs, function (s) { var h = s.querySelector('h2'); return h && /รายได้ยังโต แต่/.test(h.textContent); })[0]; if (!anchor) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = document.createElement('style'); css.textContent = [
    '.wg{position:relative;background:#0b1a38;overflow:hidden;scroll-margin-top:69px;color:#fff}.wg *{box-sizing:border-box}',
    '.wg-stage{position:relative;height:clamp(660px,calc(100svh - 69px),900px);overflow:hidden;user-select:none;-webkit-user-select:none}',
    '.wg-stage canvas{opacity:0;transition:opacity 1.1s}.wg-stage canvas.in{opacity:1}',
    '.wg-stage.zoom .wg-h{opacity:0}.wg-h{transition:opacity .4s;position:absolute;z-index:3;top:26px;left:0;right:0;padding:0 24px;text-align:center;pointer-events:none}.wg-h h2{margin:0;color:#fff;font-size:clamp(28px,3.2vw,46px);line-height:1.25;text-wrap:balance;text-shadow:0 2px 18px rgba(4,12,30,.6)}',
    '.wg-k{display:flex;gap:4px 16px;flex-wrap:wrap;margin-left:auto}.wg-k span{display:inline-flex;align-items:center;gap:7px;font:700 14px/1.4 Kanit,"Noto Sans Thai",sans-serif;color:#33415a}.wg-k i{width:13px;height:13px;border-radius:4px}.wg-live{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.wg-pad{position:absolute;z-index:2;left:0;top:0;touch-action:none;cursor:ns-resize}',
    '.wg-g{position:absolute;z-index:2;left:0;top:0;white-space:nowrap;pointer-events:none;font:700 14px/1.3 Kanit,"Noto Sans Thai",sans-serif;transition:opacity .45s;opacity:0}.wg-g.on{opacity:1}',
    '.wg-v{background:#fff;color:#123069;border-radius:999px;padding:3px 9px}.wg-v.big{font-size:20px;padding:5px 15px}.wg-y{color:#fff;font-size:17px;text-shadow:0 1px 6px rgba(0,6,20,.9)}.wg-y.big{font-size:20px}.wg-r{background:#ffd278;color:#123069;border-radius:999px;padding:6px 14px;font-size:18px}',
    '.wg-c{position:absolute;z-index:4;background:#fff;color:#33415a;border-radius:18px;padding:20px 24px;display:flex;flex-direction:column;gap:12px}',
    '.wg-c.wide{left:50%;bottom:24px;transform:translateX(-50%);width:min(920px,calc(100% - 40px))}.wg-c.side{right:max(24px,calc(50% - 620px));top:54%;transform:translateY(-50%);width:min(440px,42vw)}',
    '.wg-p{display:flex;align-items:center;gap:10px;font:700 14px/1.3 Kanit,"Noto Sans Thai",sans-serif;color:#485466}.wg-p em{flex:1;display:flex;gap:5px;max-width:150px}.wg-p em i{flex:1;height:6px;border-radius:3px;background:#d5deea}.wg-p em i.on{background:#1e5ac6}',
    '.wg-t b{display:block;font:700 22px/1.4 Kanit,"Noto Sans Thai",sans-serif;color:#123069;text-wrap:pretty}.wg-t span{display:block;margin-top:4px;font-size:17px;line-height:1.6}',
    '.wg-row{display:flex;flex-wrap:wrap;gap:10px}.wg-c button,.wg-c a.go{cursor:pointer;border:0;text-decoration:none;text-align:center;min-height:46px;padding:11px 22px;border-radius:999px;background:#1e5ac6;color:#fff;font:700 16px/1.4 Kanit,"Noto Sans Thai",sans-serif;transition:transform .18s,background .18s}',
    '.wg-c button:hover,.wg-c a.go:hover{transform:translateY(-2px);background:#123069}.wg-c button.b2{background:#eaf0f9;color:#123069}.wg-c button.b2:hover{background:#d5deea}.wg-c button:focus-visible,.wg-c a:focus-visible,.wg-c input:focus-visible{outline:3px solid #ffb23a;outline-offset:3px}',
    '.wg-row.pick button{flex:1 1 140px;background:#eaf0f9;color:#123069;font-size:18px}.wg-row.pick button:hover{background:#ffd278}',
    '.wg-row.chips button{min-height:40px;padding:7px 14px;font-size:15px;background:#eaf0f9;color:#123069}.wg-row.chips button.on{background:#123069;color:#fff}',
    '.wg-n{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;font:700 34px/1.2 Kanit,sans-serif;color:#123069;font-variant-numeric:tabular-nums}.wg-n small{font-size:16px;color:#b04a00}.wg-n.ok small{color:#1c7d3d}',
    '.wg-s{display:block}.wg-s div{display:flex;align-items:baseline;gap:10px;font-size:16px;font-weight:700;color:#123069}.wg-s div i{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:7px}.wg-s div b{min-width:62px;text-align:right;font:700 18px Kanit,sans-serif;font-variant-numeric:tabular-nums}.wg-s small{margin-left:auto;font-size:13px;font-weight:400;color:#5a6780;white-space:nowrap}.wg-c.side{gap:9px}',
    '.wg input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:34px;margin:0;background:transparent;cursor:pointer;--c:#45bdf3;--p:50%}',
    '.wg input::-webkit-slider-runnable-track{height:10px;border-radius:5px;background:linear-gradient(90deg,var(--c) var(--p),#d5deea var(--p))}.wg input::-moz-range-track{height:10px;border-radius:5px;background:linear-gradient(90deg,var(--c) var(--p),#d5deea var(--p))}',
    '.wg input::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-8px;border-radius:50%;background:#fff;border:6px solid #123069}.wg input::-moz-range-thumb{width:14px;height:14px;border-radius:50%;background:#fff;border:6px solid #123069}',
    '.wg-t span.ok{color:#1c7d3d;font-weight:700}.wg-c.side .wg-t span{font-size:15.5px;min-height:3.2em}.wg-f{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.wg-f div{background:#f1f5fb;border-radius:12px;padding:12px 16px;font-size:15px;line-height:1.5}.wg-f b{display:block;font:700 26px/1.25 Kanit,sans-serif;color:#123069;white-space:nowrap}',
    '.wg-q{position:relative;margin:0;padding:12px 24px 14px;font-size:13.5px;line-height:1.6;color:#c3d0e4;text-align:center;background:#0b1a38}',
    '.wg-flat{position:absolute;inset:120px 5% 290px;display:flex;align-items:flex-end;justify-content:center;gap:2.5%}.wg-flat>div{flex:1;max-width:120px;height:100%;display:flex;flex-direction:column;justify-content:flex-end;text-align:center;font:700 14px Kanit,sans-serif}.wg-flat span{white-space:nowrap}.wg-flat p{margin:0;transition:height .9s cubic-bezier(.16,1,.3,1)}',
    '@media(max-width:900px){.wg{scroll-margin-top:165px}}@media(prefers-reduced-motion:reduce){.wg *{transition:none!important;animation:none!important}}',
    '@media(max-width:760px){.wg-stage{height:min(106vw,520px)}.wg-stage.mini{height:min(80vw,340px)}.wg-stage.mini .wg-h{opacity:0}.wg-h{top:18px}.wg-h h2{font-size:26px}.wg-p{flex-wrap:wrap}.wg-p em{max-width:none}.wg-k{flex:1 1 100%;margin:0;gap:3px 12px}.wg-k span{font-size:13px}.wg-c,.wg-c.wide,.wg-c.side{position:relative;left:auto;right:auto;top:auto;bottom:auto;transform:none;width:auto;margin:-22px 14px 6px;padding:18px}.wg-t b{font-size:20px}.wg-t span{font-size:16px}.wg-f{grid-template-columns:1fr 1fr;gap:8px}.wg-f div{padding:10px 12px;font-size:14px}.wg-f b{font-size:21px}.wg-s div{gap:6px;font-size:15px}.wg-s small{font-size:12px}.wg-s div b{min-width:54px;font-size:16px}.wg-row.pick button{flex:1 1 90px;padding:11px 8px}.wg-g{font-size:12px}.wg-y{font-size:14px}.wg-v.big{font-size:16px}.wg-r{font-size:15px;padding:4px 10px}.wg-flat{inset:110px 3% 40px;gap:1.5%}.wg-flat>div{font-size:11.5px;min-width:0}}'
  ].join('\n'); document.head.appendChild(css);
  function h(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.append(x); return e; }
  function btn(x, f, c) { var b = h('button', c || '', x); b.type = 'button'; b.addEventListener('click', f); return b; }
  var sec = h('section', 'wg'), stage = h('div', 'wg-stage'), head = h('div', 'wg-h'), keyb = h('div', 'wg-k'), live = h('div', 'wg-live'), pad = h('div', 'wg-pad'), card = h('div', 'wg-c wide'), note = h('p', 'wg-q');
  sec.id = 'why-game'; sec.setAttribute('aria-label', 'เกม: รายได้ยังโต แล้วทำไมต้องเปลี่ยน'); live.setAttribute('aria-live', 'polite');
  head.append(h('h2', '', 'รายได้ยังโต แล้วทำไมต้องเปลี่ยน?'));
  [['#ee8f1c', 'น้ำมัน'], ['#45bdf3', 'รถยนต์'], ['#2aa755', 'ยาสูบ'], ['#2257c9', 'สุรา เบียร์ เครื่องดื่ม และอื่นๆ']].forEach(function (k) { var s = h('span'), i = h('i'); i.style.background = k[0]; s.append(i, k[1]); keyb.append(s); });
  note.textContent = 'ที่มา: ผลการจัดเก็บรายได้รัฐบาล (FIT_D101) ส่วนนโยบายรายได้ สำนักงานเศรษฐกิจการคลัง · หน่วยล้านบาท ปีงบประมาณ · ด่าน 4 เป็นแบบจำลองเพื่อการเรียนรู้ ไม่ใช่ประมาณการของกรม · โมเดลรถยนต์ดัดแปลงจาก "Car Concept" © 2024 Darmstadt Graphics Group (CC BY 4.0)';
  stage.append(head); sec.append(stage, card, note, live); anchor.parentNode.insertBefore(sec, anchor.nextSibling);
  var wideScreen = function () { return innerWidth > 760; };
  function place() { if (wideScreen()) { if (card.parentNode !== stage) stage.append(card); } else if (card.parentNode !== sec) sec.insertBefore(card, note); } place(); addEventListener('resize', place);

  // ---------- floating labels ----------
  var tags = {};
  function tag(id, cls, text, key, i, val, ax, ay) { var e = tags[id] && tags[id].e; if (!e) { e = h('div', 'wg-g ' + cls); stage.append(e); } e.className = 'wg-g ' + cls + (tags[id] && tags[id].on ? ' on' : ''); e.textContent = text; tags[id] = { e: e, k: key, i: i, v: val, ax: ax === undefined ? -50 : ax, ay: ay === undefined ? -100 : ay, on: true }; requestAnimationFrame(function () { if (tags[id] && tags[id].on) e.classList.add('on'); }); }
  function untag(re) { Object.keys(tags).forEach(function (k) { if (re.test(k)) { tags[k].on = false; tags[k].e.classList.remove('on'); } }); }
  function frame(project) { if (mode === 'guess' && V && V.pad) { var q = V.pad(); pad.style.cssText = 'transform:translate(' + q[0] + 'px,' + q[1] + 'px);width:' + q[2] + 'px;height:' + q[3] + 'px'; } var w = stage.clientWidth; Object.keys(tags).forEach(function (k) { var t = tags[k]; if (!t.on && getComputedStyle(t.e).opacity === '0') return; var p = project(t.k, t.i, t.v), out = p[0] < -30 || p[0] > w + 30, half = t.e.offsetWidth / 2, x = t.ax === -50 ? Math.max(half + 4, Math.min(w - half - 4, p[0])) : Math.min(w - t.e.offsetWidth - 6, p[0]); t.e.style.visibility = out ? 'hidden' : ''; t.e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (p[1] + (t.ay === -100 ? -9 : t.ay === 0 ? 9 : 0)).toFixed(1) + 'px) translate(' + t.ax + '%,' + t.ay + '%)'; }); }

  // ---------- card ----------
  var step = 1, V = null;
  function show(side, title, body, parts) {
    card.className = 'wg-c ' + (side ? 'side' : 'wide'); var p = h('div', 'wg-p'), bar = h('em');
    for (var i = 1; i <= 4; i++) bar.append(h('i', i <= step ? 'on' : '')); p.append(step > 4 ? 'คำตอบ' : 'ด่าน ' + step + ' จาก 4', bar); if (V && (step === 1 || step === 5)) p.append(keyb); live.textContent = title + ' ' + (body || ''); stage.classList.toggle('mini', step === 4); stage.classList.remove('zoom');
    if (V && started && !wideScreen()) sec.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    var t = h('div', 'wg-t'); t.append(h('b', '', title)); if (body) t.append(h('span', '', body)); card.replaceChildren.apply(card, [p, t].concat(parts || []));
    if (!still && card.animate) t.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
  function row(items, c) { var r = h('div', 'wg-row ' + (c || '')); items.forEach(function (x) { r.append(x); }); return r; }

  // ---------- round 1: take the oil out ----------
  var noOil = function (y) { return y.car + y.tob + y.oth; }, dRest = pc(noOil(first), noOil(now));
  function values(oil) { untag(/^v/); years.forEach(function (y, i) { if (innerWidth > 1080 || i === 0 || i === years.length - 1) tag('v' + i, 'wg-v', fmt(oil ? y.total : noOil(y)), 'top1', i); }); }
  function r1() {
    step = 1; mode = ''; pad.remove(); V.go(1); V.light(0); V.oil(1); V.fill(); untag(/./); years.forEach(function (y, i) { tag('y' + i, 'wg-y', innerWidth > 760 ? 'ปี ' + y.y : String(y.y).slice(2), 'foot1', i, 0, -50, 0); }); values(1);
    show(0, 'รายได้กรมโต 3 ปีติดกันแล้ว ถ้าดูดน้ำมันออก ฐานอื่นที่เหลือจะโตหรือหด?', 'เทียบปี 2569 กับปี 2562 ซึ่งเป็นปีที่กรมเก็บได้สูงสุด', [row([['ยังโต', 0], ['เท่าเดิม', 0], ['หดตัว', 1]].map(function (o) { return btn(o[0], function () { r1b(o[1]); }); }), 'pick')]);
  }
  function r1b(ok) {
    var out = true, t = btn('เติมน้ำมันกลับ', function () { out = !out; V.oil(out ? 0 : 1); values(!out); refs(out); t.textContent = out ? 'เติมน้ำมันกลับ' : 'ดูดน้ำมันออก'; }, 'b2');
    function refs(o) { if (o) tag('ref', 'wg-r', sg(dRest), 'ref', years.length - 1, noOil(first) + (wideScreen() ? 0 : 52000)); else untag(/^ref/); }
    V.oil(0); values(0); refs(true); if (ok) V.burst();
    show(0, (ok ? 'ทายถูก ' : 'ที่จริง') + 'ฐานอื่นหดตัว ' + Math.abs(dRest).toFixed(1) + '%', 'รถยนต์ลดลง ' + Math.abs(pc(first.car, now.car)).toFixed(0) + '% ยาสูบลดลง ' + Math.abs(pc(first.tob, now.tob)).toFixed(1) + '% ส่วนกลุ่มสุรา เบียร์ เครื่องดื่ม และอื่นๆ เพิ่มขึ้น ' + pc(first.oth, now.oth).toFixed(1) + '%', [row([btn('ไปด่าน 2', r2), t])]);
  }

  // ---------- round 2: guess the car tax ----------
  var MAX2 = 280000, mode = '', guessV = 0, setGuess = null;
  var ITEMS = [['รถยนต์', 5, 'car', 'car'], ['ยาสูบ', 2, 'tob', 'tob'], ['สุรา', 3, 'oth', 'liq'], ['เบียร์', 4, 'oth', 'beer'], ['เครื่องดื่ม', 6, 'oth', 'drink'], ['น้ำมัน', 1, 'oil', 'oil']];
  function feet() { tag('f0', 'wg-y big', 'ปี 2562', 'foot2', 0, 0, -50, 0); tag('f1', 'wg-y big', 'ปี 2569', 'foot2', 1, 0, -50, 0); }
  function r2() {
    step = 2; untag(/./); V.item('car'); V.go(2); feet(); mode = 'guess'; stage.append(pad); guessV = A[5];
    var n = h('div', 'wg-n'), inp = h('input'); inp.type = 'range'; inp.min = 0; inp.max = MAX2; inp.step = 1000; inp.setAttribute('aria-label', 'ทายภาษีรถยนต์ปี 2569 หน่วยล้านบาท');
    setGuess = function (v) { guessV = Math.round(v / 1000) * 1000; inp.value = guessV; inp.style.setProperty('--p', guessV / MAX2 * 100 + '%'); n.replaceChildren(fmt(guessV), h('small', '', 'ล้านบาท คือที่คุณทาย')); V.pair(A[5], guessV, 'car'); tag('t1', 'wg-v big', guessV ? '?' : '0', 'top2', 1); };
    tag('t0', 'wg-v big', fmt(A[5]), 'top2', 0); inp.addEventListener('input', function () { setGuess(+inp.value); }); setGuess(A[5]);
    show(1, 'ภาษีรถยนต์ปี 2569 เหลือเท่าไร?', 'ปี 2562 เก็บได้ ' + fmt(A[5]) + ' ล้านบาท ลากระดับในถังขวา หรือเลื่อนแถบนี้ แล้วกดเฉลย', [n, inp, row([btn('เฉลย', r2b)])]);
  }
  function r2b() {
    mode = ''; pad.remove(); var g = guessV, d = Math.abs(g - B[5]), chips = row([], 'chips');
    function pick(it, b) { Array.prototype.forEach.call(chips.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); V.item(it[3]); V.pair(A[it[1]], B[it[1]], it[2], it[1] === 5 ? g : null); tag('t0', 'wg-v big', fmt(A[it[1]]), 'top2', 0); tag('t1', 'wg-v big', fmt(B[it[1]]), 'top2', 1); if (it[1] === 5) tag('g', 'wg-r', 'คุณทาย', 'guess', 0, g, 0, -50); else untag(/^g$/); }
    ITEMS.forEach(function (it) { var b = btn(it[0] + ' ' + sg(pc(A[it[1]], B[it[1]]), 0), function () { pick(it, b); }); chips.append(b); });
    if (d <= 12000) V.burst();
    show(1, 'เหลือ ' + fmt(B[5]) + ' หายไป ' + Math.abs(pc(A[5], B[5])).toFixed(0) + '%', (d <= 12000 ? 'ทายแม่นมาก ต่างไปแค่ ' : 'คุณทายต่างไป ') + fmt(d) + ' ล้านบาท ช่วงเดียวกันเศรษฐกิจไทยโต 16.4% แต่ฐานนี้ไม่ได้โตตาม แตะดูฐานอื่นได้', [chips, row([btn('ไปด่าน 3', rp)])]);
    pick(ITEMS[0], chips.firstChild);
  }

  // ---------- round 3: which product pushed revenue up, FY2566 to FY2569 ----------
  var tap = null;
  function rp() {
    step = 3; untag(/./); mode = 'ask'; V.prod(-1, 0); V.go(3); var add = now.total - Q[0], big = wideScreen(), sel = -1, open = false, chips = row([], 'chips'), more = btn('ไปด่าน 4', r3), all = btn('ดูทั้งหมด', function () { pick(-1); }, 'b2'), foot = row([more, all]);
    var diff = function (g) { return B[g[2]] - Q[g[2]]; }, sn = function (n) { return (n < 0 ? '−' : '+') + fmt(Math.abs(n)); };
    function pills() { untag(/^[np]\d/); stage.classList.toggle('zoom', sel >= 0); PRO.forEach(function (g, i) { if (sel < 0) tag('n' + i, 'wg-y', g[1], 'pfoot', i, 0, -50, 0); if (!open ? big : (big || i < 2 || i === sel)) tag('p' + i, open && i === 0 ? 'wg-r' : 'wg-v', open ? sn(diff(g)) : fmt(Q[g[2]]), 'pval', i, 0, -50, 0); }); }
    function text(t, b) { var x = card.querySelector('.wg-t'); x.replaceChildren(h('b', '', t), h('span', '', b)); live.textContent = t + ' ' + b; }
    function pick(i) {
      if (!open) { open = true; mode = 'look'; V.prod(-1, 1); if (i === 0) V.burst(); sel = -1; pills(); foot.style.display = ''; all.style.display = 'none';
        text((i === 0 ? 'ทายถูก ' : 'ที่จริงคือ') + 'น้ำมัน ' + sn(diff(PRO[0])) + ' ล้านบาท เพิ่มเป็นราว ' + (B[1] / Q[1]).toFixed(0) + ' เท่า', 'แต่รถยนต์ลดลง ' + fmt(-diff(PRO[1])) + ' ล้านบาท ยาสูบลดลง ' + fmt(-diff(PRO[4])) + ' ล้านบาท รายได้ที่โตจึงพึ่งน้ำมัน ฐานที่เคยเหวี่ยง ' + sg(RANGE.oil[0]) + ' ถึง ' + sg(RANGE.oil[1]) + ' ในปีเดียว แตะสินค้าเพื่อดูทีละตัว'); mark(); return; }
      if (i === sel) i = -1; sel = i; V.prod(i, 1); pills(); mark(); all.style.display = i < 0 ? 'none' : '';
      if (i < 0) text('ทั้งกรมเพิ่ม ' + fmt(add) + ' ล้านบาท', 'ปี 2566 เก็บได้ ' + fmt(Q[0]) + ' ปี 2569 เก็บได้ ' + fmt(now.total) + ' ล้านบาท แต่ถ้าไม่นับน้ำมัน ฐานอื่นรวมกันลดลง ' + fmt(diff(PRO[0]) - add) + ' ล้านบาท');
      else { var g = PRO[i], a = Q[g[2]], b = B[g[2]]; text(g[1] + (b < a ? ' ลดลง ' : ' เพิ่มขึ้น ') + fmt(Math.abs(b - a)) + ' ล้านบาท (' + sg(pc(a, b)) + ')', 'ปี 2566 เก็บได้ ' + fmt(a) + ' ปี 2569 เก็บได้ ' + fmt(b) + ' ล้านบาท คิดเป็น ' + (b / now.total * 100).toFixed(1) + '% ของรายได้กรมปี 2569' + (i === 0 ? ' โดยปี 2566 เป็นปีที่ภาษีน้ำมันต่ำสุดในช่วงปี 2560 ถึง 2569' : b < a ? ' วงสีขาวคือระดับปี 2566' : '')); }
    }
    function mark() { Array.prototype.forEach.call(chips.children, function (x, j) { x.classList.toggle('on', j === sel); if (open) x.setAttribute('aria-pressed', j === sel); }); }
    PRO.forEach(function (g, i) { chips.append(btn(g[1], function () { pick(i); })); }); foot.style.display = 'none'; tap = pick; pills();
    show(0, 'รายได้กรม 3 ปีหลังเพิ่มขึ้น ' + fmt(add) + ' ล้านบาท สินค้าไหนดันขึ้นมากที่สุด?', 'แตะสินค้าในภาพ หรือเลือกจากปุ่ม' + (big ? ' ตัวเลขในภาพคือรายได้ปี 2566' : ''), [chips, foot]);
  }

  // ---------- round 4: reach the FY2570 target ----------
  function r3() {
    step = 4; mode = ''; untag(/./); V.go(4); var s = Object.assign({}, AVG), won = false, inputs = {};
    var n = h('div', 'wg-n'), msg = null, base = 'เริ่มจาก "ทำแบบเดิม" คือค่าเฉลี่ย 7 ปีที่ผ่านมา ตัวเลขสีเทาคือช่วงต่ำสุดถึงสูงสุดต่อปีใน 10 ปี', ans = btn('ดูคำตอบ', end);
    var G = [['oil', '#ee8f1c', 'น้ำมัน'], ['car', '#45bdf3', 'รถยนต์'], ['tob', '#2aa755', 'ยาสูบ'], ['oth', '#2257c9', 'สุรา เบียร์ เครื่องดื่ม ฯลฯ']];
    var rows = G.map(function (g) {
      var l = h('label', 'wg-s'), d = h('div'), nm = h('span'), i = h('i'), b = h('b'), inp = h('input'); i.style.background = g[1]; nm.append(i, g[2]); d.append(nm, h('small', '', sg(RANGE[g[0]][0]) + ' ถึง ' + sg(RANGE[g[0]][1])), b); inp.type = 'range'; inp.min = -40; inp.max = 40; inp.step = .5; inp.style.setProperty('--c', g[1]);
      l.append(d, inp); inp.addEventListener('input', function () { s[g[0]] = +inp.value; upd(); }); inputs[g[0]] = function () { inp.value = s[g[0]]; b.textContent = sg(s[g[0]]); inp.style.setProperty('--p', (s[g[0]] + 40) / 80 * 100 + '%'); }; return l;
    });
    function sum() { return G.map(function (g) { return now[g[0]] * (1 + s[g[0]] / 100); }); }
    function upd() {
      G.forEach(function (g) { inputs[g[0]](); }); var a = sum(), t = a[0] + a[1] + a[2] + a[3], gap = TARGET - t, ok = gap <= .5; V.mix([a[3], a[2], a[1], a[0]]);
      n.className = 'wg-n' + (ok ? ' ok' : ''); n.replaceChildren(fmt(Math.round(t / 100) * 100), h('small', '', ok ? 'ถึงเป้าแล้ว' : 'ขาดอีก ' + fmt(Math.round(gap / 100) * 100) + ' ล้านบาท'));
      if (ok && !won) { V.burst(); V.light(1); } if (!ok && won) V.light(0); won = ok; msg = card.querySelector('.wg-t span'); if (msg) { msg.textContent = ok ? why() : base; msg.classList.toggle('ok', ok); }
    }
    function why() {
      var over = []; if (s.car > RANGE.car[1]) over.push('รถยนต์โต ' + sg(s.car) + ' (ปีที่ดีที่สุดคือ ' + sg(RANGE.car[1]) + ')'); if (s.tob > RANGE.tob[1]) over.push('ยาสูบโต ' + sg(s.tob) + ' (ปีที่ดีที่สุดคือ ' + sg(RANGE.tob[1]) + ')'); if (s.oth > RANGE.oth[1]) over.push('สุรา เบียร์ เครื่องดื่ม ฯลฯ โต ' + sg(s.oth) + ' (ปีที่ดีที่สุดคือ ' + sg(RANGE.oth[1]) + ')');
      if (over.length) return 'สูตรนี้ต้องให้' + over.join(' และ ') + ' ทำแบบเดิมจึงไปไม่ถึง';
      if (s.oil >= 10) return 'สูตรนี้ฝากไว้กับน้ำมันที่ต้องโต ' + sg(s.oil) + ' ฐานที่เคยเหวี่ยงตั้งแต่ ' + sg(RANGE.oil[0]) + ' ถึง ' + sg(RANGE.oil[1]) + ' ในปีเดียว';
      return 'สูตรสมดุล หลายฐานช่วยกันโต ไม่ฝากไว้กับฐานเดียว นี่คือสิ่งที่ BALANCE ตั้งใจทำ';
    }
    tag('goal', 'wg-r', 'เป้า ' + fmt(TARGET), 'goal', 0, 0, wideScreen() ? 0 : -50, wideScreen() ? -50 : -100);
    show(1, 'ปรับแต่ละฐานให้ถึงเส้นทอง', base, [n].concat(rows, [row([ans, btn('ทำแบบเดิม', function () { s = Object.assign({}, AVG); upd(); }, 'b2')])])); upd();
  }

  // ---------- the answer ----------
  function end() {
    step = 5; untag(/./); V.go(1, 1); V.oil(1); V.fill(); V.light(1); years.forEach(function (y, i) { tag('y' + i, 'wg-y', innerWidth > 760 && innerHeight >= 860 ? 'ปี ' + y.y : String(y.y).slice(2), 'foot1', i, 0, -50, 0); }); setTimeout(function () { if (step === 5) V.burst(); }, 900);
    var f = h('div', 'wg-f'); [[Math.round(first.oil / first.total * 100) + '% → ' + Math.round(now.oil / now.total * 100) + '%', 'สัดส่วนรายได้จากน้ำมัน ปี 2562 เทียบ 2569'], [sg(pc(first.car, now.car), 0), 'ภาษีรถยนต์ ในช่วงเดียวกัน'], [sg(pc(first.tob, now.tob)), 'ภาษียาสูบ ในช่วงเดียวกัน'], [sg(pc(first.total, now.total)), 'รายได้กรมทั้งหมด ขณะที่เศรษฐกิจไทยโต +16.4%']].forEach(function (x) { var d = h('div'); d.append(h('b', '', x[0]), x[1]); f.append(d); });
    var a = h('a', 'go', 'ดู 5 ยุทธศาสตร์'); a.href = '/strategy';
    show(0, 'เพราะรายได้ที่โต ยืนอยู่บนฐานเดียวมากขึ้น', 'BALANCE จึงเกิดขึ้นเพื่อรักษาฐานรายได้ และใช้ภาษีขับเคลื่อนประเทศ', [f, row([a, btn('เล่นอีกครั้ง', r1, 'b2')])]);
  }

  // ---------- plain bars when 3D is not available: same calls, same numbers ----------
  function flat() {
    var box = h('div', 'wg-flat'), oil = 1, C = ['#2257c9', '#2aa755', '#45bdf3', '#ee8f1c'], hex = function (c) { return { oth: C[0], tob: C[1], car: C[2], oil: C[3] }[c || 'car']; }; stage.prepend(box); var n = 1;
    function bars(list, max) { while (box.children.length > list.length) box.lastChild.remove(); list.forEach(function (b, i) { var c = box.children[i] || box.appendChild(h('div')); if (c.children.length !== b[1].length + 2) { c.replaceChildren(h('span')); b[1].forEach(function () { c.append(h('p')); }); c.append(h('span')); } var k = c.children, t = 0; b[1].forEach(function (v, j) { t += v; var p = k[b[1].length - j]; p.style.height = v / max * 86 + '%'; p.style.background = (b[2] || C)[j]; }); k[0].textContent = b[3] === undefined ? fmt(t) : b[3]; k[k.length - 1].textContent = b[0]; }); }
    function d1() { bars(years.map(function (y) { return [String(y.y).slice(2), [y.oth, y.tob, y.car, y.oil * oil]]; }), 640000); }
    return { go: function (k) { n = k; }, fill: d1, oil: function (k) { oil = k; d1(); }, pair: function (a, b, c) { bars([['2562', [a], [hex(c)]], ['2569', [b], [hex(c)], mode === 'guess' ? '?' : undefined]], MAX2); }, item: function () {}, prod: function (i, up) { bars(PRO.map(function (g) { return [g[1], [(up ? B : Q)[g[2]]], [hex({ oil: 'oil', car: 'car', tob: 'tob' }[g[0]] || 'oth')]]; }), 300000); }, pick: function () { return -1; }, mix: function (o) { bars([['ปี 2570', o], ['เป้า', [TARGET], ['#ffd278']]], 700000); }, light: function () {}, look: function () {}, burst: function () {}, show: function () {}, valueAt: function () { return guessV; }, inTank: function () { return false; } };
  }

  // ---------- start, drag, visibility ----------
  show(0, 'กำลังเติมถังรายได้', 'ปีงบประมาณ 2562 ถึง 2569');
  var ready = false, near = false, inView = false, started = false;
  function go() { if (V && near && !started) { started = true; r1(); } }
  function load() {
    if (ready) return; ready = true;
    import('/why-3d.js').then(function (m) { return m.create(stage, { still: still, years: years, target: TARGET, card: card, cols: PRO.map(function (g) { return { a: Q[g[2]], b: B[g[2]] }; }), onFrame: frame }); }).then(function (v) {
      V = v; window.__wg = v; v.canvas.classList.add('in'); v.canvas.addEventListener('webglcontextlost', function () { v.show(false); v.canvas.remove(); untag(/./); V = flat(); r1(); }); v.show(inView); go();
    }).catch(function (e) { if (window.console) console.warn('why-3d', e); V = flat(); tag = function () {}; go(); });
  }
  if (!('IntersectionObserver' in window)) { near = inView = true; load(); }
  else {
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) load(); }, { rootMargin: '900px 0px' }).observe(stage);
    new IntersectionObserver(function (es) { es.forEach(function (e) { inView = e.isIntersecting; if (e.intersectionRatio >= .3) near = true; if (V) V.show(inView); go(); }); }, { threshold: [0, .3] }).observe(stage);
  }
  var drag = false;
  stage.addEventListener('click', function (e) { if (!V || step !== 3 || !tap || e.target.closest('.wg-c')) return; var i = V.pick(e.clientX); if (i >= 0) tap(i); });
  stage.addEventListener('pointerdown', function (e) { if (!V || mode !== 'guess' || e.target.closest('.wg-c') || !V.inTank(e.clientX)) return; drag = true; try { stage.setPointerCapture(e.pointerId); } catch (x) {} setGuess(V.valueAt(e.clientY)); e.preventDefault(); });
  stage.addEventListener('pointermove', function (e) { if (!V) return; if (drag) setGuess(V.valueAt(e.clientY)); else if (e.pointerType === 'mouse') { stage.style.cursor = step === 3 && !e.target.closest('.wg-c') && V.pick(e.clientX) >= 0 ? 'pointer' : ''; V.look((e.clientX / innerWidth - .5) * 2); } });
  ['pointerup', 'pointercancel'].forEach(function (n) { stage.addEventListener(n, function () { drag = false; }); });
})();
