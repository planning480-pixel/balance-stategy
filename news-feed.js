/* Live news for "Balance in action": reads the latest Excise Weekly Insight
   (proxied from excisebalanceplanner.vercel.app via /feed/) and shows one card per story.
   If the feed can't be read, the static cards already on the page stay. */
(function () {
  var grid = document.getElementById('news-grid'), sub = document.getElementById('news-sub');
  if (!grid || !window.fetch) return;
  var FEED = '/feed/insight/index.html', FULL = 'https://excisebalanceplanner.vercel.app/insight';
  var ICON_IMG = { fuel: 'oil', smoke: 'tobacco', liquor: 'liquor', car: 'auto', beer: 'beer', cup: 'drinks', box: 'other', shield: 'other' };

  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function https(u) { return /^https:\/\//.test(u || '') ? u : null; }

  function fromInsight(html) {
    var i = html.indexOf('const ARTICLES = '); if (i < 0) throw new Error('no articles');
    i += 'const ARTICLES = '.length;
    var j = html.indexOf('\n    ];', i); if (j < 0) throw new Error('no end');
    var arts = JSON.parse(html.slice(i, j + 6));
    var wk = /CURRENT_EDITION\s*=\s*\{[^}]*week:\s*"([^"]+)"[^}]*range:\s*"([^"]+)"/.exec(html);
    return {
      week: wk ? wk[1] : '', range: wk ? wk[2] : '',
      items: arts.map(function (a) {
        return { cat: a.categoryLabel, date: a.date, title: a.title, summary: a.summary, bullets: a.bullets || [],
                 sources: (a.sources || []).filter(function (s) { return https(s.url); }),
                 img: '/feed/insight/' + String(a.image || 'img/other.jpg').replace(/^\/+/, '') };
      })
    };
  }
  function fromNewsJson(j) {
    return { week: j.week, range: j.range, items: (j.items || []).map(function (n) {
      return { cat: n.cat, date: n.date, title: n.title, summary: '', bullets: [], sources: https(n.url) ? [{ name: 'อ่านข่าวต้นฉบับ', url: n.url }] : [],
               img: '/feed/insight/img/' + (ICON_IMG[n.icon] || 'other') + '.jpg' };
    }) };
  }


  // ---------- photos: news-only pictures (used nowhere else on the site), picked at random to fit
  // each headline, never the same picture twice on the page ----------
  var N = function (n) { return '/assets/news/' + n + '.jpg'; };
  var TOPICS = [
    { re: /ปราบปราม|จับกุม|ดำเนินคดี|คดี|ลักลอบ|เถื่อน|ตรวจค้น|ของกลาง|ยึด/, imgs: ['seized-warehouse'] },
    { re: /แสตมป์|E-?stamp|QR/i, imgs: ['stamp-scan'] },
    { re: /ยาสูบ|บุหรี่/, imgs: ['tobacco', 'stamp-scan'] },
    { re: /เบียร์/, imgs: ['beer-line'] },
    { re: /สุรา|ไวน์|แอลกอฮอล์/, imgs: ['liquor', 'beer-line'] },
    { re: /เครื่องดื่ม|น้ำตาล|โซเดียม|ความเค็ม|ภาษีความหวาน/, imgs: ['drinks'] },
    { re: /แบตเตอรี่|BESS|กักเก็บพลังงาน/i, imgs: ['ev-battery'] },
    { re: /มอเตอร์ไซค์|จักรยานยนต์/, imgs: ['e-motorcycle'] },
    { re: /รถ|ยานยนต์|\bEV\b/i, imgs: ['ev-car', 'ev-battery'] }
  ];
  var GENERAL = ['boardroom'];
  var ALL = TOPICS.reduce(function (a, t) { return a.concat(t.imgs); }, GENERAL.slice()).filter(function (x, i, a) { return a.indexOf(x) === i; });
  function cands(text) {   // topics in the order their words appear in the text, so the headline's subject wins
    return TOPICS.map(function (t) { var m = t.re.exec(text); return m ? { at: m.index, imgs: t.imgs } : null; })
      .filter(Boolean).sort(function (a, b) { return a.at - b.at; }).map(function (x) { return x.imgs; });
  }
  function withPhotos(feed) {
    var used = {}, rnd = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    var free = function (a) { return a.filter(function (x) { return !used[x]; }); };
    var jobs = feed.items.map(function (n) { return { n: n, t: cands(n.title || ''), c: cands(n.cat || '') }; });
    jobs.sort(function (x, y) { return (x.t.length || 99) - (y.t.length || 99); });   // most specific headline first
    jobs.forEach(function (j) {
      var tiers = j.t.concat(j.c, [GENERAL, ALL]), pick;     // best-fitting topic first, random inside it
      for (var i = 0; i < tiers.length && !pick; i++) pick = rnd(free(tiers[i]));
      pick = pick || rnd(j.t.concat(j.c)[0] || GENERAL);
      used[pick] = 1; j.n.img = N(pick);
    });
    return feed;
  }

  // ---------- reader dialog ----------
  var dlg = el('dialog', 'border: 0; padding: 0; border-radius: 20px; width: min(760px, calc(100vw - 32px)); max-height: calc(100vh - 48px); color: #2d3648');
  dlg.setAttribute('aria-labelledby', 'news-dlg-title');
  document.body.appendChild(dlg);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  function openStory(n) {
    dlg.replaceChildren();
    var img = el('img', 'width: 100%; aspect-ratio: 16 / 7; object-fit: cover; display: block'); img.src = n.img; img.alt = '';
    var box = el('div', 'padding: 26px 30px 30px; display: flex; flex-direction: column; gap: 14px');
    var meta = el('div', 'display: flex; flex-wrap: wrap; gap: 8px; align-items: center');
    meta.append(el('span', 'background: #123069; color: #fff; font-weight: 700; font-size: 13px; padding: 6px 12px; border-radius: 999px', n.cat), el('span', 'font-size: 14px; color: #485466', n.date));
    var h = el('h3', 'font-family: Kanit, sans-serif; font-size: 26px; line-height: 1.35; color: #123069; margin: 0', n.title); h.id = 'news-dlg-title';
    box.append(meta, h);
    if (n.summary) box.append(el('p', 'font-size: 17px; line-height: 1.7; margin: 0', n.summary));
    if (n.bullets.length) {
      var ul = el('ul', 'margin: 0; padding: 16px 20px 16px 36px; background: #f6f9fc; border-radius: 12px; display: flex; flex-direction: column; gap: 8px; font-size: 16px; line-height: 1.6');
      n.bullets.forEach(function (b) { ul.append(el('li', '', b)); });
      box.append(el('b', 'color: #1e5ac6; font-size: 15px', 'ประเด็นสำคัญ'), ul);
    }
    if (n.sources.length) {
      var src = el('div', 'display: flex; flex-wrap: wrap; gap: 8px; align-items: center');
      src.append(el('span', 'font-size: 14px; color: #485466', 'แหล่งข่าว:'));
      n.sources.forEach(function (s) { var a = el('a', 'font-weight: 700; font-size: 15px; color: #1e5ac6', (s.name || 'อ่านต้นฉบับ') + ' ↗'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener'; src.append(a); });
      box.append(src);
    }
    var close = el('button', 'align-self: flex-end; cursor: pointer; border: 0; background: #123069; color: #fff; font: 700 16px Arimo, "Noto Sans Thai", sans-serif; padding: 12px 24px; border-radius: 999px', 'ปิด');
    close.addEventListener('click', function () { dlg.close(); });
    box.append(close);
    dlg.append(img, box);
    dlg.showModal();
  }

  // ---------- carousel ----------
  function render(feed) {
    feed = withPhotos(feed);
    if (!feed.items.length) return;
    if (sub && feed.week) sub.textContent = 'ข่าวสัปดาห์นี้ · สัปดาห์ที่ ' + feed.week + ' (' + feed.range + ') อัปเดตอัตโนมัติทุกวันจันทร์ จาก Excise Weekly Insight กดการ์ดเพื่ออ่านสรุป';
    var wrap = el('div', 'display: flex; flex-direction: column; gap: 14px');
    var bar = el('div', 'display: flex; justify-content: flex-end; gap: 8px');
    var track = el('div', 'display: flex; gap: 20px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-left: 2px; padding: 4px 2px 18px; scrollbar-width: thin');
    track.setAttribute('role', 'list'); track.tabIndex = 0; track.setAttribute('aria-label', 'ข่าวสัปดาห์นี้ เลื่อนซ้ายขวาได้');
    function nav(label, dir) {
      var b = el('button', 'width: 48px; height: 48px; border-radius: 999px; border: 0; cursor: pointer; background: #123069; color: #fff; font-size: 20px', dir < 0 ? '←' : '→');
      b.setAttribute('aria-label', label);
      b.addEventListener('click', function () { track.scrollBy({ left: dir * Math.max(300, track.clientWidth * 0.8), behavior: 'smooth' }); });
      return b;
    }
    bar.append(nav('ข่าวก่อนหน้า', -1), nav('ข่าวถัดไป', 1));
    track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * 340, behavior: 'smooth' }); } });
    var CARD = 'flex: 0 0 clamp(280px, 31%, 380px); scroll-snap-align: start; background: #fff; border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; text-align: left; color: #2d3648';
    feed.items.forEach(function (n) {
      var c = el('button', CARD + '; border: 0; padding: 0; cursor: pointer; font: inherit');
      c.className = 'news'; c.setAttribute('role', 'listitem');
      var img = el('img', 'width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block'); img.src = n.img; img.alt = ''; img.loading = 'lazy';
      var b = el('span', 'padding: 20px 22px 22px; display: flex; flex-direction: column; gap: 10px; flex: 1');
      var meta = el('span', 'display: flex; flex-wrap: wrap; gap: 8px; align-items: center');
      meta.append(el('span', 'background: #123069; color: #fff; font-weight: 700; font-size: 12px; padding: 5px 10px; border-radius: 999px', n.cat), el('span', 'font-size: 13px; color: #485466', n.date));
      b.append(meta, el('span', 'font-family: Kanit, sans-serif; font-weight: 700; font-size: 19px; line-height: 1.4; color: #123069', n.title));
      if (n.summary) b.append(el('span', 'font-size: 15px; line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden', n.summary));
      b.append(el('span', 'margin-top: auto; font-weight: 700; color: #1e5ac6', n.summary ? 'อ่านสรุปข่าว →' : 'ดูข่าว →'));
      c.append(img, b);
      c.addEventListener('click', function () { if (n.summary || !n.sources.length) openStory(n); else window.open(n.sources[0].url, '_blank', 'noopener'); });
      track.append(c);
    });
    var more = el('a', CARD + '; background: #123069; color: #fff; text-decoration: none; padding: 28px; justify-content: center; gap: 12px');
    more.href = FULL; more.target = '_blank'; more.rel = 'noopener'; more.setAttribute('role', 'listitem');
    more.append(el('span', 'font-family: Kanit, sans-serif; font-size: 26px; font-weight: 700; line-height: 1.3', 'อ่าน Excise Weekly Insight ฉบับเต็ม'),
                el('span', 'font-size: 15px; line-height: 1.6; color: #d5deea', 'สรุปข่าวทุกพิกัดสินค้า สถิติรายสัปดาห์ และข่าวย้อนหลัง'),
                el('span', 'font-weight: 700; color: #ffd278', 'เปิดหน้า Insight ↗'));
    track.append(more);
    wrap.append(bar, track);
    grid.style.display = 'block';
    grid.replaceChildren(wrap);
  }

  fetch(FEED, { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(fromInsight)
    .catch(function () {
      return fetch('/feed/news.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(fromNewsJson);
    })
    .then(render)
    .catch(function () { /* keep the static cards */ });
})();
