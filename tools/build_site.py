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
    if name == 'Why.dc.html':   # the game places its card and labels with transforms, so the reduced-motion reset must not touch it
        rule = '*{transition:none!important;transform:none!important'
        assert rule in html
        html = html.replace(rule, '*:not(.wg *){transition:none!important;transform:none!important')
    (OUT / out).write_text(fix_links(html))
    print('wrote', out, 'interactive' if dynamic else '')


for n in PAGES:
    page(n)
