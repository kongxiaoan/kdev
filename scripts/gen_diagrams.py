"""Generate the README / guide diagrams in assets/diagrams.

Usage: python3 scripts/gen_diagrams.py assets/diagrams
Edit this script, not the SVG files.
"""
import sys, os
out = sys.argv[1]
os.makedirs(out, exist_ok=True)

STYLE = """<style>
.bg{fill:#ffffff;stroke:#d0d7de}
text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",Helvetica,Arial,sans-serif;fill:#1f2328}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.mut{fill:#59636e}
.chip{fill:#f6f8fa;stroke:#d0d7de}
.ghost{fill:none;stroke:#d0d7de;stroke-dasharray:4 3}
.ghostt{fill:#afb8c1}
.lp{fill:#0969da}.ld{fill:#1a7f37}.la{fill:#bc4c00}
.tp{fill:#0969da}.td{fill:#1a7f37}.ta{fill:#bc4c00}
.bad{fill:#cf222e}.good{fill:#1a7f37}
.rule{stroke:#d0d7de}
.ring{fill:#f6f8fa;stroke:#d0d7de}
.core{fill:#dafbe1;stroke:#1a7f37}
.arrow{stroke:#59636e;fill:none;stroke-width:2}
.ah{fill:#59636e}
@media (prefers-color-scheme: dark){
.bg{fill:#0d1117;stroke:#30363d}
text{fill:#e6edf3}
.mut{fill:#9198a1}
.chip{fill:#161b22;stroke:#30363d}
.ghost{stroke:#30363d}
.ghostt{fill:#484f58}
.lp{fill:#4493f8}.ld{fill:#3fb950}.la{fill:#db6d28}
.tp{fill:#4493f8}.td{fill:#3fb950}.ta{fill:#db6d28}
.bad{fill:#f85149}.good{fill:#3fb950}
.rule{stroke:#30363d}
.ring{fill:#161b22;stroke:#30363d}
.core{fill:#0f2e1a;stroke:#3fb950}
.arrow{stroke:#9198a1}
.ah{fill:#9198a1}
}
</style>"""

def svg(w, h, body, label):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">\n{STYLE}\n<rect class="bg" x="0.5" y="0.5" width="{w-1}" height="{h-1}" rx="14"/>\n{body}\n</svg>\n'

def chip(x, y, w, text, layer=None, h=30):
    s = f'<rect class="chip" x="{x}" y="{y}" width="{w}" height="{h}" rx="6"/>'
    if layer:
        s += f'<rect class="l{layer}" x="{x}" y="{y}" width="5" height="{h}" rx="2"/>'
    s += f'<text class="mono" x="{x+14}" y="{y+h/2+4.5}" font-size="12.5">{text}</text>'
    return s

def compare(lang):
    L = {
      'zh': dict(t1='没有 kdev', t2='使用 kdev',
         bad=['换到另一端，得重新读懂一套结构','改一处小地方，要在两边分别找、分别猜','AI 一次写一大片，出了问题不知道在哪一层'],
         good=['看懂一端，就能看懂所有端','kdev where 一条命令列出两边的位置','逐层实现，失败的测试直接指向那一层'],
         same='同一个需求：订单列表', fs=14),
      'en': dict(t1='Without kdev', t2='With kdev',
         bad=['Each platform has to be learned from scratch','A small fix means hunting on both sides','AI writes it all at once; bugs hide in any layer'],
         good=['Read one platform, read them all','kdev where finds it on every platform','Layer by layer; a failing test names the layer'],
         same='Same feature: order list', fs=13),
    }[lang]
    b = []
    b.append(f'<text x="480" y="36" text-anchor="middle" font-size="13" class="mut">{L["same"]}</text>')
    b.append(f'<text x="40" y="70" font-size="20" font-weight="600" class="bad">✗ {L["t1"]}</text>')
    b.append(f'<text x="500" y="70" font-size="20" font-weight="600" class="good">✓ {L["t2"]}</text>')
    b.append('<line class="rule" x1="480" y1="56" x2="480" y2="470" stroke-width="1"/>')
    for x, name in [(40,'iOS'),(270,'Android'),(500,'iOS'),(730,'Android')]:
        b.append(f'<text x="{x}" y="100" font-size="13" font-weight="600" class="mut">{name}</text>')
    left_ios = ['OrdersController','OrderService','APIClient+Order','OrderCell']
    left_and = ['OrderListFragment','OrderManager','OrderHelper','NetUtils','OrderAdapter']
    rows = [112 + i*38 for i in range(5)]
    for i,t in enumerate(left_ios): b.append(chip(40, rows[i], 190, t))
    for i,t in enumerate(left_and): b.append(chip(270, rows[i], 190, t))
    for i in range(4): b.append(f'<text x="250" y="{rows[i]+20}" text-anchor="middle" font-size="15" font-weight="700" class="bad">?</text>')
    right = [('OrderListScreen','p'),('OrderListViewModel','p'),('OrderRepository','d'),('OrderRepositoryImpl','a'),('OrderRemoteDataSource','a')]
    for i,(t,l) in enumerate(right):
        b.append(chip(500, rows[i], 190, t, l)); b.append(chip(730, rows[i], 190, t, l))
        b.append(f'<text x="710" y="{rows[i]+20}" text-anchor="middle" font-size="15" font-weight="700" class="good">=</text>')
    for i,t in enumerate(L['bad']):
        b.append(f'<text x="40" y="{335+i*30}" font-size="{L["fs"]}"><tspan class="bad">✗ </tspan>{t}</text>')
    for i,t in enumerate(L['good']):
        b.append(f'<text x="500" y="{335+i*30}" font-size="{L["fs"]}"><tspan class="good">✓ </tspan>{t}</text>')
    # legend
    lx = 500
    for name, l in [('presentation','p'),('domain','d'),('data','a')]:
        b.append(f'<rect class="l{l}" x="{lx}" y="446" width="10" height="10" rx="2"/><text class="mono mut" x="{lx+16}" y="455" font-size="12">{name}</text>')
        lx += 130 if name=='presentation' else 100
    return svg(960, 490, '\n'.join(b), L['t1']+' / '+L['t2'])

def layers():
    cx, cy, R, r = 400, 225, 200, 88
    b = []
    b.append(f'<circle class="ring" cx="{cx}" cy="{cy}" r="{R}"/>')
    b.append(f'<line class="rule" x1="{cx}" y1="{cy-R}" x2="{cx}" y2="{cy-r}" stroke-dasharray="5 4"/>')
    b.append(f'<line class="rule" x1="{cx}" y1="{cy+r}" x2="{cx}" y2="{cy+R}" stroke-dasharray="5 4"/>')
    b.append(f'<circle class="core" cx="{cx}" cy="{cy}" r="{r}" stroke-width="1.5"/>')
    b.append(f'<text x="270" y="95" text-anchor="middle" font-size="16" font-weight="700" class="tp">Presentation</text>')
    for i,t in enumerate(['Screen','ViewModel','UiState']):
        b.append(f'<text class="mono" x="270" y="{122+i*20}" text-anchor="middle" font-size="12.5">{t}</text>')
    b.append(f'<text x="530" y="95" text-anchor="middle" font-size="16" font-weight="700" class="ta">Data</text>')
    for i,t in enumerate(['RepositoryImpl','DataSource','Dto · Mapper']):
        b.append(f'<text class="mono" x="530" y="{122+i*20}" text-anchor="middle" font-size="12.5">{t}</text>')
    b.append(f'<text x="{cx}" y="{cy-30}" text-anchor="middle" font-size="16" font-weight="700" class="td">Domain</text>')
    for i,t in enumerate(['Entity','UseCase','Repository']):
        b.append(f'<text class="mono" x="{cx}" y="{cy-4+i*20}" text-anchor="middle" font-size="12.5">{t}</text>')
    b.append(f'<text class="mono mut" x="{cx}" y="{cy+52}" text-anchor="middle" font-size="10.5">(interface)</text>')
    y = cy+72
    b.append(f'<line class="arrow" x1="222" y1="{y}" x2="335" y2="{y}"/><path class="ah" d="M347 {y} l-12 -6 v12 z"/>')
    b.append(f'<line class="arrow" x1="578" y1="{y}" x2="465" y2="{y}"/><path class="ah" d="M453 {y} l12 -6 v12 z"/>')
    b.append(f'<text class="mono mut" x="282" y="{y-10}" text-anchor="middle" font-size="12">uses</text>')
    b.append(f'<text class="mono mut" x="518" y="{y-10}" text-anchor="middle" font-size="12">implements</text>')
    return svg(800, 450, '\n'.join(b), 'Three layers: Presentation and Data depend on Domain')

def tiers():
    slots = [('Screen','p'),('ViewModel','p'),('UiState','p'),('UseCase','d'),('Repository','d'),('RepositoryImpl','a'),('DataSource','a'),('Dto · Mapper','a')]
    have = {'T0':{0},'T1':{0,1,2},'T2':{0,1,2,4,5,6,7},'T3':set(range(8))}
    b = []
    for c,(tier) in enumerate(['T0','T1','T2','T3']):
        x = 24 + c*208
        b.append(f'<text x="{x+92}" y="40" text-anchor="middle" font-size="18" font-weight="700">{tier}</text>')
        for i,(name,l) in enumerate(slots):
            y = 58 + i*36
            if i in have[tier]:
                b.append(chip(x, y, 184, name, l, h=28))
            else:
                b.append(f'<rect class="ghost" x="{x}" y="{y}" width="184" height="28" rx="6"/><text class="mono ghostt" x="{x+14}" y="{y+18.5}" font-size="12.5">{name}</text>')
    lx = 24
    for name, l in [('presentation','p'),('domain','d'),('data','a')]:
        b.append(f'<rect class="l{l}" x="{lx}" y="358" width="10" height="10" rx="2"/><text class="mono mut" x="{lx+16}" y="367" font-size="12">{name}</text>')
        lx += 130 if name=='presentation' else 100
    return svg(856, 390, '\n'.join(b), 'Tiers T0 to T3')

open(f'{out}/compare.zh-CN.svg','w').write(compare('zh'))
open(f'{out}/compare.en.svg','w').write(compare('en'))
open(f'{out}/layers.svg','w').write(layers())
open(f'{out}/tiers.svg','w').write(tiers())

NB = ' '

def tree_lines(features_label, layers, tests):
    """Return [(prefix, name, cls)] for one tree. layers: [(folder, cls, [files])]."""
    out = [('', features_label, 'b')]
    for i, (folder, cls, files) in enumerate(layers):
        last = i == len(layers) - 1
        out.append(('└── ' if last else '├── ', folder + '/', cls))
        pad = '    ' if last else '│   '
        for j, f in enumerate(files):
            out.append((pad + ('└── ' if j == len(files) - 1 else '├── '), f, ''))
    return out

def platform_tree(title, stack, src_root, test_root, ext, case):
    n = case  # function to name a class in this platform's file style
    src = [
        ('presentation', 'tp', [n('OrderListScreen'), n('OrderListViewModel'), n('OrderListUiState')]),
        ('domain', 'td', [n('Order'), n('OrderRepository')]),
        ('data', 'ta', [n('OrderRepositoryImpl'), n('OrderRemoteDataSource'), n('OrderDto'), n('OrderMapper')]),
    ]
    tst = [
        ('presentation', 'tp', [n('OrderListViewModel', test=True)]),
        ('data', 'ta', [n('OrderMapper', test=True)]),
        ('fakes', 'mut', [n('FakeOrderRepository')]),
    ]
    b = []
    b.append(f'<text x="28" y="44" font-size="20" font-weight="700">{title}</text>')
    b.append(f'<text class="mono mut" x="28" y="68" font-size="12.5">{stack}</text>')
    y = 104
    for label, root, rows in [('src', src_root, tree_lines('features/order/', src, None)),
                              ('test', test_root, tree_lines('features/order/', tst, None))]:
        b.append(f'<rect class="chip" x="28" y="{y-15}" width="{len(label)*7.6+14}" height="21" rx="5"/>'
                 f'<text class="mono mut" x="35" y="{y}" font-size="12">{label}</text>'
                 f'<text class="mono mut" x="{28+len(label)*7.6+24}" y="{y}" font-size="12.5">{root}</text>')
        y += 26
        for prefix, name, cls in rows:
            pre = prefix.replace(' ', NB)
            weight = ' font-weight="700"' if cls else ''
            klass = {'b': '', '': ''}.get(cls, cls)
            b.append(f'<text class="mono" x="28" y="{y}" font-size="13"><tspan class="mut">{pre}</tspan>'
                     f'<tspan class="{klass}"{weight}>{name}</tspan></text>')
            y += 21
        y += 22
    return b, y - 8

def pascal(ext, test_suffix):
    return lambda c, test=False: f'{c}{test_suffix if test else ""}{ext}'

def snake(c, test=False):
    import re
    s = re.sub(r'(?<!^)(?=[A-Z])', '_', c).lower()
    return f'{s}{"_test" if test else ""}.dart'

def platforms():
    specs = [
        ('android', 'Android', 'Kotlin · Jetpack Compose', 'app/src/main/java/com/example/shop/', 'app/src/test/java/com/example/shop/', pascal('.kt', 'Test')),
        ('ios', 'iOS', 'Swift · SwiftUI', 'Shop/', 'ShopTests/', pascal('.swift', 'Test')),
        ('flutter', 'Flutter', 'Dart', 'lib/', 'test/', snake),
        ('rn', 'React Native', 'TypeScript', 'src/', '__tests__/', None),
    ]
    columns = []
    for key, title, stack, src_root, test_root, fn in specs:
        if key == 'rn':
            def fn(c, test=False):
                if test: return f'{c}.test.ts'
                return f'{c}.tsx' if c.endswith('Screen') else f'{c}.ts'
        body, h = platform_tree(title, stack, src_root, test_root, None, fn)
        open(f'{out}/tree.{key}.svg', 'w').write(svg(440, h, '\n'.join(body), f'{title} feature folder structure'))
        columns.append((body, h))
    # All four platforms side by side in one image, for the README.
    col_w = 352
    parts, height = [], max(h for _, h in columns)
    for i, (body, _) in enumerate(columns):
        parts.append(f'<g transform="translate({i * col_w},0)">' + '\n'.join(body) + '</g>')
        if i:
            parts.append(f'<line class="rule" x1="{i * col_w}" y1="24" x2="{i * col_w}" y2="{height - 24}" stroke-width="1"/>')
    open(f'{out}/tree.all.svg', 'w').write(svg(col_w * 4, height, '\n'.join(parts), 'The same feature folder structure on Android, iOS, Flutter and React Native'))

platforms()

print('done')
