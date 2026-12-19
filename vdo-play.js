/* Home "ดูแผน BALANCE ใน 7 นาที": play the video in a pop-up instead of leaving the page. */
document.querySelectorAll('a[data-vdo-play]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    e.preventDefault();
    var d = document.createElement('dialog');
    d.style.cssText = 'padding: 0; border: 0; border-radius: 16px; width: min(1100px, 94vw); background: #0b1f47; overflow: hidden';
    var v = document.createElement('video');
    v.src = a.getAttribute('href'); v.controls = true; v.autoplay = true; v.playsInline = true;
    v.poster = '/assets/46abe943e9cb518c177ab22b758e86bf.jpg';
    v.style.cssText = 'display: block; width: 100%; aspect-ratio: 16 / 9; background: #000';
    var bar = document.createElement('div');
    bar.style.cssText = 'display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 18px; color: #fff; font: 700 16px Kanit, sans-serif';
    var close = document.createElement('button');
    close.textContent = 'ปิด ✕'; close.style.cssText = 'cursor: pointer; border: 0; border-radius: 999px; padding: 8px 16px; background: #ffd278; color: #123069; font: 700 15px Kanit, sans-serif';
    bar.append('แผนยุทธศาสตร์กรมสรรพสามิต 2570–2574 · BALANCE', close);
    d.append(v, bar); document.body.append(d);
    var end = function () { v.pause(); d.remove(); };
    close.addEventListener('click', function () { d.close(); });
    d.addEventListener('close', end);
    d.addEventListener('click', function (ev) { if (ev.target === d) d.close(); });
    d.showModal(); v.play().catch(function () {});
  });
});
