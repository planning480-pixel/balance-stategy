/* Live news for "Balance in action": reads the latest Excise Weekly Insight
   (proxied from excisebalanceplanner.vercel.app via /feed/) and shows one card per story.
   If the feed can't be read, the static cards already on the page stay. */
(function () {
  var grid = document.getElementById('news-grid'), sub = document.getElementById('news-sub');
  if (!grid || !window.fetch) return;
  var FEEDS = ['/insight-feed', '/feed/insight/index.html'], FULL = 'https://excisebalanceplanner.vercel.app/insight';
  var ICON_IMG = { fuel: 'oil', smoke: 'tobacco', liquor: 'liquor', car: 'auto', beer: 'beer', cup: 'drinks', box: 'other', shield: 'other' };

  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function https(u) { return /^https:\/\//.test(u || '') ? u : null; }

  function fromInsight(html) {
    var i = html.indexOf('const ARTICLES = '); if (i < 0) throw new Error('no articles');
    i += 'const ARTICLES = '.length;
    var j = html.indexOf('\n    ];', i); if (j < 0) throw new Error('no end');
    var arts = JSON.parse(html.slice(i, j + 6));
    // Use Insight's own picture picker (IMG_POOL … assignArticleImages) so each story gets the same picture as on Insight.
    var a0 = html.indexOf('const IMG_POOL'), a1 = html.indexOf('const ARCHIVE', a0);
    if (a0 > 0 && a1 > a0) { try { new Function('ARTICLES', html.slice(a0, a1))(arts); } catch (e) { /* keep each article's own image */ } }
    var wk = /CURRENT_EDITION\s*=\s*\{[^}]*week:\s*"([^"]+)"[^}]*range:\s*"([^"]+)"/.exec(html);
    return {
      week: wk ? wk[1] : '', range: wk ? wk[2] : '',
      items: arts.map(function (a) {
        return { cat: a.categoryLabel, date: a.date, title: a.title, summary: a.summary, bullets: a.bullets || [],
                 sources: (a.sources || []).filter(function (s) { return https(s.url); }),
                 top: a.posterTopLine || '', bottom: a.posterBottomLine || '', badge: a.posterBadgeText || '',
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


  // ---------- newest first: read Thai dates such as "12 – 13 ธันวาคม 2569" (uses the last day) ----------
  var TH_M = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var TH_S = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  function dayKey(d) {
    d = String(d || ''); var m = -1;
    TH_M.forEach(function (x, i) { if (d.indexOf(x) >= 0 || d.indexOf(TH_S[i]) >= 0) m = i; });
    var nums = d.match(/\d+/g) || [], y = 0, days = [];
    nums.forEach(function (x) { if (x.length === 4) y = +x; else days.push(+x); });
    if (!y && days.length > 1) y = 2500 + days.pop();          // "8 ธ.ค. 69"
    if (!y || m < 0 || !days.length) return 0;
    return y * 10000 + (m + 1) * 100 + days[days.length - 1];
  }
  function newestFirst(feed) {
    feed.items = feed.items.map(function (n, i) { return { n: n, i: i, k: dayKey(n.date) }; })
      .sort(function (x, y) { return (y.k - x.k) || (x.i - y.i); }).map(function (x) { return x.n; });
    return feed;
  }

  // ---------- reader dialog ----------
  var dlg = el('dialog', 'border: 0; padding: 0; border-radius: 20px; width: min(760px, calc(100vw - 32px)); max-height: calc(100vh - 48px); color: #2d3648');
  dlg.setAttribute('aria-labelledby', 'news-dlg-title');
  document.body.appendChild(dlg);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  // Same layout as the article window on Excise Weekly Insight.
  var OR = '#F26522', OR_D = '#D94E0F', HF = 'Kanit, "Noto Sans Thai", sans-serif';
  function openStory(n) {
    dlg.replaceChildren();
    var ban = el('div', 'position: relative; height: clamp(200px, 32vw, 256px); background: #0f172a; overflow: hidden');
    var img = el('img', 'position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .9'); img.src = n.img; img.alt = n.title;
    var shade = el('div', 'position: absolute; inset: 0; background: linear-gradient(to top, rgba(2,6,23,.9), rgba(2,6,23,.3) 55%, transparent)');
    ban.append(img, shade);
    var topbar = el('div', 'position: absolute; top: 12px; left: 14px; right: 14px; display: flex; justify-content: space-between; align-items: center');
    var logo = el('span', 'background: rgba(2,6,23,.65); border-radius: 6px; padding: 4px 10px; font: 800 11px/1.05 ' + HF + '; color: #fff');
    logo.append('EXCISE', el('br'), el('span', 'color: ' + OR, 'WATCH'));
    topbar.append(logo);
    if (n.badge) topbar.append(el('span', 'background: ' + OR + '; color: #fff; font: 700 12px ' + HF + '; padding: 4px 11px; border-radius: 999px', n.badge));
    ban.append(topbar);
    if (n.top || n.bottom) {
      var cap = el('div', 'position: absolute; left: 24px; right: 24px; bottom: 16px; text-shadow: 0 2px 12px rgba(7,18,30,.85), 0 1px 2px rgba(0,0,0,.95)');
      if (n.top) cap.append(el('div', 'font: 800 clamp(20px, 2.6vw, 25px)/1.3 ' + HF + '; color: #FF8533', n.top));
      if (n.bottom) cap.append(el('div', 'font: 700 clamp(17px, 2.2vw, 21px)/1.35 ' + HF + '; color: #fff', n.bottom));
      ban.append(cap);
    }
    var box = el('div', 'padding: 26px 28px 28px; display: flex; flex-direction: column; gap: 16px; font-family: Sarabun, Arimo, "Noto Sans Thai", sans-serif; color: #1e293b');
    var meta = el('div', 'display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px');
    meta.append(el('span', 'background: #ffedd5; color: ' + OR_D + '; font: 600 13px ' + HF + '; padding: 5px 13px; border-radius: 999px', n.cat),
                el('span', 'font-size: 14px; color: #64748b', 'วันที่รายงานข่าว: ' + n.date));
    var h = el('h3', 'font: 700 clamp(22px, 2.6vw, 27px)/1.4 ' + HF + '; color: #0f172a; margin: 0', n.title); h.id = 'news-dlg-title';
    box.append(meta, h);
    if (n.summary) box.append(el('p', 'font-size: 17px; line-height: 1.7; color: #334155; margin: 0', n.summary));
    if (n.bullets.length) {
      var kb = el('div', 'background: #f8fafc; border-radius: 12px; padding: 16px 18px; box-shadow: inset 0 0 0 1px #e2e8f0');
      kb.append(el('h4', 'font: 700 13px ' + HF + '; letter-spacing: .04em; color: #64748b; margin: 0 0 8px', 'สาระสำคัญและตัวเลขสำคัญ (KEY INSIGHTS)'));
      var ul = el('ul', 'margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; font-size: 15px; line-height: 1.6; color: #334155');
      n.bullets.forEach(function (b) { ul.append(el('li', '', b)); });
      kb.append(ul); box.append(kb);
    }
    var foot = el('div', 'padding-top: 14px; border-top: 1px solid #f1f5f9; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px');
    var srcw = el('div', '');
    if (n.sources.length) {
      srcw.append(el('span', 'display: block; font-size: 13px; font-weight: 600; color: #64748b; margin-bottom: 6px', 'แหล่งอ้างอิงที่น่าเชื่อถือ (คลิกเพื่ออ่านข่าวต้นฉบับ):'));
      var row = el('div', 'display: flex; flex-wrap: wrap; gap: 8px');
      n.sources.forEach(function (s) { var a = el('a', 'background: ' + OR + '; color: #fff; text-decoration: none; font: 500 14px ' + HF + '; padding: 7px 13px; border-radius: 8px', (s.name || 'ต้นฉบับ') + ' ↗'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.append(a); });
      srcw.append(row);
    }
    var close = el('button', 'margin-left: auto; cursor: pointer; border: 0; background: #0f172a; color: #fff; font: 500 15px ' + HF + '; padding: 11px 22px; border-radius: 12px', 'ปิดหน้าต่าง');
    close.addEventListener('click', function () { dlg.close(); });
    foot.append(srcw, close); box.append(foot);
    dlg.append(ban, box);
    dlg.showModal();
  }

  // ---------- carousel ----------
  function render(feed) {
    feed = newestFirst(feed);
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
      var c = el('div', CARD); c.className = 'news'; c.setAttribute('role', 'listitem');
      var open = el('button', 'border: 0; padding: 0; margin: 0; background: none; cursor: pointer; font: inherit; color: inherit; text-align: left; display: flex; flex-direction: column; flex: 1');
      open.setAttribute('aria-label', 'อ่านสรุปข่าว: ' + n.title);
      var img = el('img', 'width: 100%; aspect-ratio: 16 / 9; object-fit: cover; display: block'); img.src = n.img; img.alt = ''; img.loading = 'lazy';
      var b = el('span', 'padding: 20px 22px 14px; display: flex; flex-direction: column; gap: 10px; flex: 1');
      var meta = el('span', 'display: flex; flex-wrap: wrap; gap: 8px; align-items: center');
      meta.append(el('span', 'background: #123069; color: #fff; font-weight: 700; font-size: 12px; padding: 5px 10px; border-radius: 999px', n.cat), el('span', 'font-size: 13px; color: #485466', n.date));
      b.append(meta, el('span', 'font-family: Kanit, sans-serif; font-weight: 700; font-size: 19px; line-height: 1.4; color: #123069', n.title));
      if (n.summary) b.append(el('span', 'font-size: 15px; line-height: 1.6; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden', n.summary));
      b.append(el('span', 'margin-top: auto; font-weight: 700; color: #1e5ac6', 'อ่านสรุปข่าว →'));
      open.append(img, b);
      open.addEventListener('click', function () { openStory(n); });
      c.append(open);
      if (n.sources.length) {
        var ref = el('div', 'padding: 12px 22px 18px; margin: 0 22px; padding-left: 0; padding-right: 0; border-top: 2px solid #eaf0f9; display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; font-size: 14px');
        ref.append(el('span', 'color: #485466', 'แหล่งอ้างอิง (Reference):'));
        n.sources.forEach(function (s) { var a = el('a', 'font-weight: 700; color: #1e5ac6', (s.name || 'ต้นฉบับ') + ' ↗'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener'; ref.append(a); });
        c.append(ref);
      }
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

  function getInsight(i) {
    return fetch(FEEDS[i], { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(fromInsight)
      .catch(function (e) { if (i + 1 < FEEDS.length) return getInsight(i + 1); throw e; });
  }
  getInsight(0)
    .catch(function () {
      return fetch('/feed/news.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(fromNewsJson);
    })
    .then(render)
    .catch(function () { /* keep the static cards */ });
})();
