/* สารอธิบดี: the Director-General's cartoon moves. Idle: breathes, blinks, looks towards the pointer. Bows with a wai when it
   comes into view and whenever it is tapped; the signature then writes itself. Layers are cut from the original picture
   (tools/dg-cartoon/cut.py), so at rest it looks exactly like it. Visitors who turn motion off keep the original picture. */
(function () {
  var img = document.querySelector('img[src*="321ec2589aa40944b4efae9537d6ea94"]'); if (!img) return;
  if (!('IntersectionObserver' in window) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  var W = 992, H = 1056, A = '/assets/dg/', L = {}, NS = 'http://www.w3.org/2000/svg';
  var css = document.createElement('style'); css.textContent = '.dgc{position:relative;flex:0 0 auto;border:0;padding:0;background:none;cursor:pointer;display:block;-webkit-tap-highlight-color:transparent}.dgc img,.dgc svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.dgc>span{position:absolute;inset:0;will-change:transform}.dgc:focus-visible{outline:3px solid #1e5ac6;outline-offset:6px;border-radius:16px}'; document.head.appendChild(css);
  function pic(n) { var i = new Image(); i.alt = ''; i.src = A + n + '.webp'; return L[n] = i; }
  function svg(html) { var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 ' + W + ' ' + H); s.setAttribute('aria-hidden', 'true'); s.innerHTML = html; return s; }
  var all = ['body', 'head', 'eyes', 'hands', 'sign'].map(pic);
  Promise.all(all.map(function (i) { return i.decode(); })).then(function () {
    var box = document.createElement('button'), body = document.createElement('span'), head = document.createElement('span'), eyes = document.createElement('span'), front = document.createElement('span');
    box.type = 'button'; box.className = 'dgc'; box.setAttribute('aria-label', img.alt + ' แตะเพื่อให้ไหว้'); box.style.height = img.style.height || img.clientHeight + 'px'; box.style.aspectRatio = W + '/' + H;
    var lids = svg('<path d="M293 449Q346 484 401 449M497 449Q552 484 605 449" fill="none" stroke="#1d100e" stroke-width="9" stroke-linecap="round"/>'); lids.style.opacity = 0;
    // the signature is uncovered along the pen's path
    var pen = svg('<mask id="dgm" maskUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><g fill="none" stroke="#fff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M672 818C655 870 625 930 602 984"/><path d="M590 876C615 838 668 812 704 814C728 822 716 862 686 890C668 906 650 918 636 920"/><path d="M684 922C650 940 632 966 644 978C664 978 690 950 682 926C700 930 730 915 726 926C716 940 700 956 712 962C730 952 744 936 748 950C760 930 772 908 780 922C792 926 806 906 818 896C836 876 850 850 844 838C832 852 822 886 824 900C836 880 846 868 854 888C868 876 880 868 872 884C888 872 890 862 892 884C904 870 910 866 916 888M912 846L914 848"/></g></mask><image href="' + L.sign.src + '" width="' + W + '" height="' + H + '" mask="url(#dgm)"/>');
    body.append(L.body); eyes.append(L.eyes); head.append(L.head, eyes, lids); front.append(L.hands); box.append(body, head, front, pen); body.style.transformOrigin = front.style.transformOrigin = '45% 92.3%'; head.style.transformOrigin = '44.8% 57%'; eyes.style.transformOrigin = '50% 43.4%'; img.replaceWith(box);
    var strokes = Array.prototype.map.call(pen.querySelectorAll('mask path'), function (p) { var n = p.getTotalLength(); p.style.strokeDasharray = n + 50; p.style.strokeDashoffset = n + 50; return { p: p, n: n + 50 }; }), signed = false;
    function sign() { if (signed) return; signed = true; var d = 0; strokes.forEach(function (s, i) { var t = [320, 620, 1500][i]; s.p.animate([{ strokeDashoffset: s.n }, { strokeDashoffset: 0 }], { duration: t, delay: d, easing: 'ease-in-out', fill: 'forwards' }); d += t + 60; }); }
    var ease = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }, vis = false, raf = 0, t0 = performance.now(), bowT = -9, tx = 0, ty = 0, lx = 0, ly = 0, blinkAt = 2, done = false;
    function wai() { var t = (performance.now() - t0) / 1000; if (t - bowT < 2.3) return; bowT = t; if (!signed) setTimeout(sign, 1500); }
    function frame(now) {
      var t = (now - t0) / 1000, b = t - bowT, bow = b < 2.4 ? ease(b / .65) * (1 - ease((b - 1.35) / .8)) : 0, k = Math.max(0, 1 - Math.abs(t - blinkAt) / .11); if (t > blinkAt + .15) blinkAt = t + (Math.random() < .2 ? .3 : 2.2 + Math.random() * 3.2);
      lx += (tx - lx) * .08; ly += (ty - ly) * .08; var br = Math.sin(t * 1.9), shut = Math.max(k, ease((bow - .45) / .35)), u = box.clientHeight / H;
      body.style.transform = front.style.transform = 'scale(' + (1 + bow * .008) + ',' + (1 + br * .0045 - bow * .02) + ')';
      head.style.transform = 'translate(' + ((lx * 5) * u).toFixed(2) + 'px,' + ((-br * 2.6 + bow * 33 + ly * 3) * u).toFixed(2) + 'px) rotate(' + ((Math.sin(t * .8) * .7 + lx * 2.4) * (1 - bow)).toFixed(3) + 'deg) scale(1,' + (1 - bow * .025).toFixed(4) + ')';
      eyes.style.transform = 'translate(' + (lx * 5 * u).toFixed(2) + 'px,' + (ly * 4 * u).toFixed(2) + 'px) scale(1,' + Math.max(.05, 1 - shut * .95).toFixed(3) + ')'; eyes.style.opacity = shut > .82 ? 0 : 1; lids.style.opacity = shut > .82 ? 1 : 0;
      raf = vis ? requestAnimationFrame(frame) : 0;
    }
    box.addEventListener('click', wai);
    addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse' || !vis) return; var r = box.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width * .45) / 420)); ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * .4) / 320)); });
    document.addEventListener('mouseleave', function () { tx = ty = 0; });
    new IntersectionObserver(function (es) { var e = es[es.length - 1]; vis = e.isIntersecting; if (vis && !raf) raf = requestAnimationFrame(frame); if (e.intersectionRatio > .6 && !done) { done = true; setTimeout(wai, 500); } }, { threshold: [0, .65] }).observe(box);
  }).catch(function () {});
})();
