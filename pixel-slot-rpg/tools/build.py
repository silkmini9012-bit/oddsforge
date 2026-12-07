#!/usr/bin/env python3
"""Inline sprites.png (base64), sprites.json and src/js/*.js into a single index.html."""
import base64, glob, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tpl = open(os.path.join(ROOT, 'src', 'template.html'), encoding='utf-8').read()
js = '\n'.join(open(p, encoding='utf-8').read() for p in sorted(glob.glob(os.path.join(ROOT, 'src', 'js', '*.js'))))
png = base64.b64encode(open(os.path.join(ROOT, 'assets', 'sprites.png'), 'rb').read()).decode()
meta = json.load(open(os.path.join(ROOT, 'assets', 'sprites.json')))
out = tpl.replace('__SPRITES_PNG__', 'data:image/png;base64,' + png)
out = out.replace('__SPRITES_JSON__', json.dumps(meta, separators=(',', ':')))
fd = os.path.join(ROOT, 'assets', 'fonts')
for ph, fn in (('__FONT_R__', 'Galmuri11.woff2'), ('__FONT_B__', 'Galmuri11-Bold.woff2')):   # R30: pixel Hangul font (SIL OFL), inlined
    out = out.replace(ph, 'data:font/woff2;base64,' + base64.b64encode(open(os.path.join(fd, fn), 'rb').read()).decode())
out = out.replace('__GAME_JS__', '(function(){\n' + js + '\n})();')
open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8').write(out)
print('index.html', len(out.encode('utf-8')), 'bytes')
