"""Convert the BALANCE canvas pages (*.dc.html) into a plain static site for Vercel.

Usage: python3 -I build_site.py <dir with *.dc.html> <output dir>
Assets must already sit in <output dir>/assets/<id>.<ext>.
"""
import os, re, sys, json, pathlib

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])

PAGES = {  # canvas file -> (output file, page title)
    'Main.dc.html': ('index.html', 'BALANCE · แผนยุทธศาสตร์กรมสรรพสามิต 2570–2574'),
    'DG.dc.html': ('dg.html', 'สารจากอธิบดี · BALANCE'),
    'Why.dc.html': ('why.html', 'ทำไมต้องเปลี่ยน · BALANCE'),
    'Strategy.dc.html': ('strategy.html', '5 ยุทธศาสตร์ · BALANCE'),
    'Reform.dc.html': ('reform.html', '5 เรื่องสำคัญ · BALANCE'),
    'Roadmap.dc.html': ('roadmap.html', 'Roadmap 5 ปี · BALANCE'),
    'Action.dc.html': ('action.html', 'Balance in action · BALANCE'),
}
DESC = 'แผนยุทธศาสตร์กรมสรรพสามิต ปี 2570–2574 BALANCE: Balance Today for Sustainable Tomorrow'

ext = {}
for f in os.listdir(OUT / 'assets'):
    i, e = f.split('.', 1)
    ext[i] = e


def fix_links(s):
    s = re.sub(r'/_blob/([0-9a-f]{32})', lambda m: f'/assets/{m.group(1)}.{ext[m.group(1)]}', s)
    for k, (v, _) in PAGES.items():
        clean = '/' if v == 'index.html' else '/' + v[:-5]
        s = s.replace(f'href="{k}#', f'href="{clean}#').replace(f'href="{k}"', f'href="{clean}"')
    return s


def parts(src):
    helmet = re.search(r'<helmet>(.*?)</helmet>', src, re.S).group(1)
    body = re.search(r'</helmet>(.*?)</x-dc>', src, re.S).group(1)
    logic = re.search(r'<script type="text/x-dc"[^>]*>(.*?)</script>', src, re.S)
    return helmet, body, (logic.group(1) if logic else '')


def main_page(body):
    # three slides: sc-if blocks -> stacked divs, only the first visible
    n = [0]
    def slide(m):
        i = n[0]; n[0] += 1
        return f'<div class="slide" data-slide="{i}"{"" if i == 0 else " hidden"}>{m.group(1)}</div>'
    body = re.sub(r'<sc-if value="\{\{ show\d \}\}"[^>]*>(.*?)</sc-if>', slide, body, flags=re.S)
    dot = re.search(r'<sc-for list="\{\{ dots \}\}"[^>]*>\s*(.*?)\s*</sc-for>', body, re.S)
    labels = ['สไลด์ 1: แผนยุทธศาสตร์', 'สไลด์ 2: สารจากอธิบดี', 'สไลด์ 3: โครงการตามแผนยุทธศาสตร์ ปี 2570']
    dots = ''
    for i, lab in enumerate(labels):
        d = dot.group(1)
        d = d.replace('onClick="{{ d.pick }}"', f'data-go="{i}"').replace('{{ d.label }}', lab)
        d = d.replace('{{ d.current }}', 'true' if i == 0 else 'false').replace('{{ d.ring }}', '2px' if i == 0 else '0px')
        d = d.replace('{{ d.color }}', '#ffffff').replace('class="ctl"', 'class="ctl dot"')
        dots += d + '\n'
    body = body[:dot.start()] + dots + body[dot.end():]
    body = body.replace('onClick="{{ prev }}"', 'data-step="-1"').replace('onClick="{{ next }}"', 'data-step="1"')
    body = body.replace('{{ ctrl }}', '#ffffff')
    body = body.replace('color: #ffffff">\n<button class="ctl" data-step="-1"', 'color: #ffffff" class="hero-ctl">\n<button class="ctl" data-step="-1"', 1)
    script = '''<script>
(function () {
  var slides = document.querySelectorAll('[data-slide]'), dots = document.querySelectorAll('.dot');
  var ctl = document.querySelector('.hero-ctl'), cur = 0, timer = null;
  function show(i) {
    cur = (i + slides.length) % slides.length;
    var color = cur === 1 ? '#123069' : '#ffffff';
    slides.forEach(function (s, k) { s.hidden = k !== cur; });
    ctl.style.color = color;
    ctl.querySelectorAll('button, a').forEach(function (b) { b.style.color = color; });
    dots.forEach(function (d, k) {
      d.setAttribute('aria-current', k === cur ? 'true' : 'false');
      d.style.boxShadow = 'inset 0 0 0 ' + (k === cur ? '2px ' : '0px ') + color;
      d.firstElementChild.style.background = color;
    });
  }
  function stop() { clearInterval(timer); timer = null; }
  document.querySelectorAll('[data-step]').forEach(function (b) { b.addEventListener('click', function () { stop(); show(cur + +b.dataset.step); }); });
  dots.forEach(function (b) { b.addEventListener('click', function () { stop(); show(+b.dataset.go); }); });
  if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) timer = setInterval(function () { show(cur + 1); }, 8000);
})();
</script>'''
    return body, script


def strategy_page(body, logic):
    a = body.index('<sc-for list="{{ strategies }}"')
    b = body.index('</sc-for>', a) + len('</sc-for>')
    tab_tpl = re.search(r'<sc-for list="\{\{ strategies \}\}"[^>]*>\s*(.*?)\s*</sc-for>', body, re.S).group(1)
    body = body[:a] + '<!--tabs-->' + body[b:]
    p0 = body.index('<div role="tabpanel"')
    # tabpanel ends right before the EXerCISE line
    p1 = body.index('<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 16px">', p0)
    panel_tpl = body[p0:p1].rstrip()
    assert panel_tpl.endswith('</div>')
    body = body[:p0] + '<div id="panel"></div>\n' + body[p1:]
    body = body.replace('<!--tabs-->', '<span id="tabs" style="display: contents"></span>')
    S = re.search(r'const S = (\[.*?\n    \]);', logic, re.S).group(1)

    def js_tpl(t):
        t = t.replace('`', '\\`')
        t = re.sub(r'<sc-for list="\{\{ cur\.kpis \}\}"[^>]*>\s*(.*?)\s*</sc-for>',
                   lambda m: '${c.kpis.map(function (k) { return `' + m.group(1) + '`; }).join("")}', t, flags=re.S)
        t = re.sub(r'<sc-for list="\{\{ cur\.tactics \}\}"[^>]*>\s*(.*?)\s*</sc-for>',
                   lambda m: '${c.tactics.map(function (t) { return `' + m.group(1).replace('{{ t.code }}', '${t[0]}').replace('{{ t.text }}', '${t[1]}') + '`; }).join("")}', t, flags=re.S)
        t = re.sub(r'\{\{ (\w+(?:\.\w+)?) \}\}', lambda m: '${' + m.group(1).replace('cur.', 'c.') + '}', t)
        return t
    tab = js_tpl(tab_tpl).replace('onClick="${s.pick}"', 'data-pick="${i}"')
    panel = js_tpl(panel_tpl)
    script = f'''<script>
(function () {{
  var S = {S};
  var tabs = document.getElementById('tabs'), panel = document.getElementById('panel');
  function render(p, focus) {{
    tabs.innerHTML = S.map(function (x, i) {{
      var s = Object.assign({{}}, x, {{ selected: i === p ? 'true' : 'false', ring: i === p ? '3px solid #123069' : '3px solid transparent' }});
      return `{tab}`;
    }}).join('');
    var k = S[p];
    var c = k;
    panel.outerHTML = `{panel}`.replace('<div role="tabpanel"', '<div id="panel" role="tabpanel"');
    panel = document.getElementById('panel');
    tabs.querySelectorAll('[data-pick]').forEach(function (b) {{ b.addEventListener('click', function () {{ render(+b.dataset.pick, true); }}); }});
    if (focus) tabs.querySelector('[data-pick="' + p + '"]').focus();
  }}
  render(0, false);
}})();
</script>'''
    return body, script


def page(name):
    src = (SRC / name).read_text()
    out, title = PAGES[name]
    helmet, body, logic = parts(src)
    script = ''
    if name == 'Main.dc.html':
        body, script = main_page(body)
    elif name == 'Strategy.dc.html':
        body, script = strategy_page(body, logic)
    assert '{{' not in body, (name, body[body.index('{{') - 200:body.index('{{') + 100])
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
</head>
<body>
{body.strip()}
{script}
</body>
</html>
'''
    (OUT / out).write_text(fix_links(html))
    print('wrote', out)


for n in PAGES:
    page(n)
