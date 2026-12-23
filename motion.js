/* Light motion for the BALANCE site: sections fade up as you scroll, big numbers count up,
   buttons respond to hover. Nothing moves for visitors who turn motion off in their device. */
(function () {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window)) return;
  var css = document.createElement('style');
  css.textContent =
    '.mv{opacity:0;transform:translateY(24px);transition:opacity .7s cubic-bezier(.16,1,.3,1),transform .7s cubic-bezier(.16,1,.3,1)}' +
    '.mv.in{opacity:1;transform:none}@media print{.mv{opacity:1!important;transform:none!important}}' +
    'a.btn,a.ghost,.topbar a{transition:transform .18s ease,filter .18s ease}' +
    'a.btn:hover,a.ghost:hover{transform:translateY(-2px);filter:brightness(1.06)}' +
    'a.btn:active,a.ghost:active{transform:translateY(0) scale(.98)}';
  document.head.appendChild(css);

  function start() {
    var vh = innerHeight, items = [];
    // blocks inside each section; a grid of cards is revealed card by card. Skip the first screen, so nothing visible blinks.
    document.querySelectorAll('section').forEach(function (sec) {
      if (sec.closest('header, nav, dialog, .bs, .wg') || sec.parentElement.closest('section')) return;
      var wrap = sec.firstElementChild && sec.firstElementChild.children.length ? sec.firstElementChild : sec;
      Array.prototype.forEach.call(wrap.children, function (el) {
        var kids = getComputedStyle(el).display === 'grid' && el.children.length > 1 && el.children.length < 13 ? el.children : [el];
        Array.prototype.forEach.call(kids, function (k, i) {
          if (/^(TEMPLATE|SCRIPT|STYLE)$/.test(k.tagName) || k.querySelector('dialog') || k.getBoundingClientRect().top < vh * 0.9) return;
          k.classList.add('mv'); k.style.transitionDelay = Math.min(i, 5) * 70 + 'ms'; items.push(k);
        });
      });
    });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { var el = e.target; el.classList.add('in'); io.unobserve(el); setTimeout(function () { el.classList.remove('mv', 'in'); el.style.transitionDelay = ''; }, 1300); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });

    // count-up for big stand-alone numbers such as 4,074 · 3%+ · 93.53 · 30%
    var rx = /^([^\d]{0,2})(\d[\d,]*(?:\.\d+)?)(\s?%?\+?)$/;
    var nums = [];
    document.querySelectorAll('b, strong, span, div, p').forEach(function (el) {
      if (el.children.length || el.closest('header, nav, dialog, [data-vdo], .bs, .wg, #reviews')) return;
      var t = el.textContent.trim(), m = rx.exec(t);
      if (!m || parseFloat(getComputedStyle(el).fontSize) < 28) return;
      var n = parseFloat(m[2].replace(/,/g, '')); if (!(n >= 10 || m[3]) || m[2].charAt(0) === '0' || /^25\d\d$/.test(m[2]) || /^20\d\d$/.test(m[2])) return;
      nums.push({ el: el, pre: m[1], n: n, dec: (m[2].split('.')[1] || '').length, comma: m[2].indexOf(',') > 0, post: m[3], text: t });
    });
    var fmt = function (o, v) { var s = v.toFixed(o.dec); if (o.comma) s = Number(s).toLocaleString('en-US', { minimumFractionDigits: o.dec, maximumFractionDigits: o.dec }); return o.pre + s + o.post; };
    var nio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; nio.unobserve(e.target);
        var o = e.target.__cu, t0 = performance.now(), dur = 1100;
        (function step(now) {
          var p = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - p, 3);
          o.el.textContent = p < 1 ? fmt(o, o.n * k) : o.text;
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.6 });
    nums.forEach(function (o) {
      if (o.el.getBoundingClientRect().top < vh) return;   // already on screen: leave it
      o.el.__cu = o; o.el.textContent = fmt(o, 0); nio.observe(o.el);
    });
  }
  // wait a moment so interactive parts (rendered by dc-lite.js) are on the page first
  if (document.readyState === 'complete') setTimeout(start, 120);
  else addEventListener('load', function () { setTimeout(start, 120); });
})();
