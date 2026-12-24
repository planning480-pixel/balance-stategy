"""Convert the BALANCE canvas pages (*.dc.html) into a plain static site for Vercel.

Usage: python3 -I build_site.py <dir with *.dc.html> <output dir>
Assets must already sit in <output dir>/assets/<id>.<ext>.
Interactive parts (anything with {{ }}, <sc-if>, <sc-for>) become <template data-dc>
blocks that dc-lite.js renders with the page's own Component logic.
"""
import os, re, sys, pathlib

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])

PAGES = {  # canvas file -> (output file, page title)
    'Main.dc.html': ('index.html', 'BALANCE · แผนยุทธศาสตร์กรมสรรพสามิต 2570–2574'),
    'DG.dc.html': ('dg.html', 'สารอธิบดี · BALANCE'),
    'Why.dc.html': ('why.html', 'ทำไมต้องเปลี่ยน · BALANCE'),
    'Strategy.dc.html': ('strategy.html', '5 ยุทธศาสตร์ · BALANCE'),
    'Reform.dc.html': ('reform.html', '5 เรื่องสำคัญ · BALANCE'),
    'Roadmap.dc.html': ('roadmap.html', 'Roadmap 5 ปี · BALANCE'),
    'Risk.dc.html': ('risk.html', 'ความเสี่ยง · BALANCE'),
    'Action.dc.html': ('action.html', 'Balance in action · BALANCE'),
    'Learning.dc.html': ('learning.html', 'Learning BALANCE'),
}
DESC = 'แผนยุทธศาสตร์กรมสรรพสามิต ปี 2570–2574 BALANCE: Balance Today for Sustainable Tomorrow'
VOID = {'img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'wbr', 'area', 'col', 'embed', 'track', 'param', 'base'}

ext = {f.split('.', 1)[0]: f.split('.', 1)[1] for f in os.listdir(OUT / 'assets') if '.' in f}


def fix_links(s):
    s = re.sub(r'/_blob/([0-9a-f]{32})', lambda m: f'/assets/{m.group(1)}.{ext[m.group(1)]}', s)
    for k, (v, _) in PAGES.items():
        clean = '/' if v == 'index.html' else '/' + v[:-5]
        s = s.replace(f'href="{k}#', f'href="{clean}#').replace(f'href="{k}"', f'href="{clean}"')
    return s


def children(html, start):
    """Return (end_of_open_tag, [(a, b), ...] spans of direct children, close_start) for the element opening at start."""
    tok = re.compile(r'<(/?)([a-zA-Z][\w-]*)([^>]*?)(/?)>|<!--.*?-->', re.S)
    m = tok.match(html, start)
    pos, depth, spans, cur = m.end(), 0, [], None
    for t in tok.finditer(html, pos):
        if t.group(0).startswith('<!--'):
            continue
        close, name = t.group(1), t.group(2).lower()
        selfc = bool(t.group(4)) or name in VOID
        if close:
            if depth == 0:
                if cur is not None:
                    spans.append((cur, t.start()))
                return m.end(), spans, t.start()
            depth -= 1
            if depth == 0:
                spans.append((cur, t.end())); cur = None
        else:
            if depth == 0 and cur is None:
                cur = t.start()
            if selfc:
                if depth == 0:
                    spans.append((cur, t.end())); cur = None
            else:
                depth += 1
    raise ValueError('unclosed root')


def page(name):
    src = (SRC / name).read_text()
    out, title = PAGES[name]
    helmet = re.search(r'<helmet>(.*?)</helmet>', src, re.S).group(1)
    body = re.search(r'</helmet>(.*?)</x-dc>', src, re.S).group(1)
    logic = re.search(r'<script type="text/x-dc"[^>]*>(.*?)</script>', src, re.S).group(1)
    root = body.index('<div')
    _, spans, _ = children(body, root)
    dynamic = False
    for a, b in reversed(spans):
        chunk = body[a:b]
        if '{{' in chunk or '<sc-' in chunk:
            dynamic = True
            body = body[:a] + '<template data-dc>' + chunk + '</template>' + body[b:]
    assert '{{' not in re.sub(r'<template data-dc>.*?</template>', '', body, flags=re.S), name
    script = ''
    if dynamic:
        script = f'<script src="/dc-lite.js"></script>\n<script>\n{logic.strip()}\ndcMount(Component);\n</script>'
    if 'id="news-grid"' in body:
        script += '\n<script src="/news-feed.js" defer></script>'
    if 'data-pod' in body:
        script += '\n<script src="/player.js" defer></script>'
    if 'data-vdo-play' in body:
        script += '\n<script src="/vdo-play.js" defer></script>'
    if name == 'Main.dc.html':
        script += '\n<script src="/balance-scene.js"></script>'
    # NAVA BALANCE, the ship game (/game): Vercel only, so it is added here and not in the design files
    ship = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="flex: 0 0 auto"><path d="M3 16h18l-3 5H6zM11 14V3l-7 9zM13 14V2l7 11z" fill="currentColor"/></svg>'
    if name == 'Main.dc.html':
        m = re.search(r'<a class="ghost" href="[^"]+" [^>]*>ดาวน์โหลดสไลด์ \(PDF\)</a>', body)
        assert m
        body = body.replace(m[0], m[0] + '\n<a class="btn" href="/game" target="_blank" rel="noopener" aria-label="ทดลองเล่นเกม NAVA BALANCE เปิดในแท็บใหม่" style="display: inline-flex; align-items: center; gap: 9px; background: #ffd278; color: #123069; text-decoration: none; font-weight: 700; font-size: 17px; padding: 15px 26px; border-radius: 999px">' + ship + 'ทดลองเล่นเกม</a>')
        m = re.search(r'<div (style="[^"]*">\s*<a class="btn" [^>]*>ดูสไลด์ท่านอธิบดี)', body)
        assert m
        body = body.replace(m[0], '<div class="dgb" ' + m[1])
    if name == 'DG.dc.html':
        end = 'และเพิ่มผลิตภาพ</p>\n</div>\n'
        assert body.count(end) == 1
        pics = ''.join(f'<img src="/assets/game/storm-{i}.webp" alt="" loading="lazy" style="animation-delay: {(i - 1) * 5}s">' for i in range(1, 5))
        body = body.replace(end, end + '''<style>
.nb { position: relative; display: block; overflow: hidden; border-radius: 16px; min-height: 430px; background: #0d2554; color: #ffffff; text-decoration: none }
.nb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 60%; opacity: 0; animation: nb 20s linear infinite }
.nb img:first-of-type { opacity: 1 }
@keyframes nb { 0%, 100% { opacity: 0; transform: scale(1.02) } 5%, 25% { opacity: 1 } 31% { opacity: 0; transform: scale(1.09) } }
.nb i { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(9,26,60,.92) 0%, rgba(9,26,60,.74) 36%, rgba(9,26,60,0) 70%) }
.nb > span { position: relative; box-sizing: border-box; min-height: 430px; max-width: 560px; padding: 40px 36px; display: flex; flex-direction: column; justify-content: center; gap: 14px }
.nb b.go { align-self: flex-start; display: inline-flex; align-items: center; gap: 9px; margin-top: 6px; background: #ffd278; color: #123069; font-size: 18px; padding: 15px 28px; border-radius: 999px; transition: background .2s }
.nb:hover b.go { background: #ffffff }
.nb:focus-visible { outline: 3px solid #1e5ac6; outline-offset: 4px }
@media (max-width: 700px) { .nb i { background: linear-gradient(0deg, rgb(9,26,60) 0%, rgb(9,26,60) 40%, rgba(9,26,60,.72) 56%, rgba(9,26,60,0) 86%) } .nb > span { min-height: 560px; padding: 28px 24px; justify-content: flex-end } .nb img { height: 62% } }
@media (prefers-reduced-motion: reduce) { .nb img { animation: none } }
</style>
<a class="nb" id="game" href="/game" target="_blank" rel="noopener">''' + pics + '''<i></i><span>
<b style="font-family: Kanit, sans-serif; font-size: clamp(28px, 3vw, 40px); line-height: 1.2">นาวาสมดุล<br>ฝ่าพายุ 4 ลูก</b>
<span style="font-size: 17px; line-height: 1.65">ลองเป็นกัปตัน พาทุกคนบนเรือฝ่าพายุ 4 ลูกจากบทบรรยายนี้ สั่งลูกเรือ 5 ฝ่ายตาม BALANCE และรักษาสมดุลเศรษฐกิจ สังคม และสิ่งแวดล้อมให้ถึงฝั่ง</span>
<b class="go">''' + ship + '''ทดลองเล่นเกม</b>
<span style="font-size: 14px; line-height: 1.55; color: #d5deea">เกม 3 มิติ NAVA BALANCE เปิดในแท็บใหม่ เล่นได้ทั้งคอมพิวเตอร์และมือถือ เหรียญและคะแนนเป็นตัวเลขสมมติ</span>
</span></a>
''')
    if name == 'DG.dc.html':
        script += '\n<script src="/dg-cartoon.js" defer></script>'
    if name == 'Why.dc.html':
        script += '\n<script src="/why-game.js"></script>'
    if 'data-yt=' in body:
        script += """
<script>
document.querySelectorAll('a[data-yt]').forEach(function (a) {
  a.addEventListener('click', function (e) {
    e.preventDefault();
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + a.dataset.yt + '?autoplay=1&rel=0';
    f.title = 'วิดีโอ BALANCE'; f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
    f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
    a.replaceWith(f);
  });
});
document.querySelectorAll('a[data-ytlink]').forEach(function (a) { a.target = '_blank'; a.rel = 'noopener'; });
</script>"""
    script += '\n<script type="module" src="/feedback.js"></script>'
    html = f'''<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{DESC}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{DESC}">
<meta property="og:image" content="/assets/c1c3f328d3c27015337016d8a901009a.jpg">
<link rel="icon" href="/assets/3d5ca0943d50b51dc2208c72b47eef98.png">
{helmet.strip()}
<script defer src="/_vercel/insights/script.js"></script>
<script defer src="/motion.js"></script>
</head>
<body>
{body.strip()}
{script}
</body>
</html>
'''
    if name == 'Main.dc.html':   # three buttons on the DG slide: one row on computers, compact on phones
        html = html.replace('</head>', '<style>@media(min-width:1100px){.dgb{gap:8px!important;flex-wrap:nowrap!important}.dgb a{font-size:16px!important;padding:14px 15px!important;white-space:nowrap}}@media(max-width:700px){.dgb{gap:8px!important}.dgb a{font-size:15px!important;padding:11px 13px!important}}@media(max-width:700px) and (max-height:760px){.fade:has(.dgb) h2{font-size:29px!important}}</style>\n</head>', 1)
    if name == 'Why.dc.html':   # the game places its card and labels with transforms, so the reduced-motion reset must not touch it
        rule = '*{transition:none!important;transform:none!important'
        assert rule in html
        html = html.replace(rule, '*:not(.wg *){transition:none!important;transform:none!important')
    (OUT / out).write_text(fix_links(html))
    print('wrote', out, 'interactive' if dynamic else '')


for n in PAGES:
    page(n)
