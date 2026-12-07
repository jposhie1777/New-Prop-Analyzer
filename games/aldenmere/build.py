"""Copy Shards of Aldenmere into the site, with its icons and manifest, and write the shared game list page."""
import json, os, shutil, sys
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(HERE, 'src'); ART = os.path.join(REPO, 'docs', 'emberfall', 'art')  # all game art lives with Crowns of Emberfall
SITE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REPO, 'docs')
# the 3D models and three.js are large binaries kept only in the published copy (docs/aldenmere3d); stash them before rebuilding
import tempfile
STASH = tempfile.mkdtemp()
for d in ('models', 'lib'): shutil.copytree(os.path.join(REPO, 'docs', 'aldenmere3d', d), os.path.join(STASH, d))
OUT = os.path.join(SITE, 'aldenmere')
if os.path.isdir(OUT): shutil.rmtree(OUT)
shutil.copytree(os.path.join(SRC, 'js'), os.path.join(OUT, 'js'))
if os.path.isdir(os.path.join(SRC, 'icons')): shutil.copytree(os.path.join(SRC, 'icons'), os.path.join(OUT, 'icons'))
import re, time
STAMP = str(int(time.time()))  # a new version on every build, so phones fetch fresh code instead of cached copies
html = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
html = re.sub(r'src="(js/[^"?]+\.js)"', lambda m: f'src="{m.group(1)}?v={STAMP}"', html)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)
def icon(size, art, top, bottom):
    im = Image.new('RGBA', (size, size)); d = ImageDraw.Draw(im)
    for y in range(size): t = y / size; d.line([(0, y), (size, y)], fill=tuple(int(top[k] + (bottom[k] - top[k]) * t) for k in range(3)) + (255,))
    g = Image.new('RGBA', (size, size)); ImageDraw.Draw(g).ellipse([size * .18, size * .3, size * .82, size * 1.05], fill=(255, 220, 150, 120)); im = Image.alpha_composite(im, g.filter(ImageFilter.GaussianBlur(size * .08)))
    a = Image.open(art).convert('RGBA'); k = size * .9 / a.height; a = a.resize((int(a.width * k), int(a.height * k)), Image.LANCZOS); im.alpha_composite(a, ((size - a.width) // 2, size - a.height)); return im.convert('RGB')
for s in (180, 192, 512): icon(s, os.path.join(ART, 'heroes', 'dawn_0.webp'), (24, 34, 60), (70, 52, 40)).save(os.path.join(OUT, f'icon-{s}.png'))
json.dump({'name': 'Shards of Aldenmere', 'short_name': 'Aldenmere', 'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'portrait', 'background_color': '#0f0d0b', 'theme_color': '#0f0d0b',
           'icons': [{'src': f'icon-{s}.png', 'sizes': f'{s}x{s}', 'type': 'image/png'} for s in (192, 512)]}, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=2)
# the shared home page: one link, both games
icon(512, os.path.join(ART, 'decals', 'town_dawn2.webp'), (27, 21, 48), (224, 145, 90)).save(os.path.join(SITE, 'card-emberfall.jpg'), quality=85)
icon(512, os.path.join(ART, 'heroes', 'dawn_0.webp'), (24, 34, 60), (70, 52, 40)).save(os.path.join(SITE, 'card-aldenmere.jpg'), quality=85)
open(os.path.join(SITE, 'index.html'), 'w').write('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0f0d0b"><title>Games</title><link rel="apple-touch-icon" href="card-aldenmere.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Inter:wght@400;600;700&display=swap">
<style>html,body{margin:0;min-height:100%;background:radial-gradient(ellipse at 50% 0%,#33241a,#0f0d0b 65%);color:#f3ede3;font-family:Inter,system-ui,sans-serif}
main{max-width:720px;margin:0 auto;padding:calc(env(safe-area-inset-top,0px) + 36px) 18px 40px}h1{font-family:Cinzel,Georgia,serif;font-size:34px;margin:0 0 6px;text-align:center}
p.s{color:#a39a8c;text-align:center;margin:0 0 26px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
a.card{display:flex;flex-direction:column;text-decoration:none;color:inherit;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);border-radius:20px;overflow:hidden;transition:transform .15s}
a.card:active{transform:scale(.98)}a.card img{width:100%;aspect-ratio:16/10;object-fit:cover;object-position:50% 30%}.c{padding:14px 16px 18px}.c h2{font-family:Cinzel,Georgia,serif;margin:0 0 4px;font-size:22px}
.c p{margin:0;color:#c9bfae;font-size:14px;line-height:1.45}.tag{display:inline-block;margin-top:10px;font-size:12px;color:#f5d48e}</style></head>
<body><main><h1>Game Library</h1><p class="s">Pick a game. Each one saves on this device.</p><div class="grid">
<a class="card" href="emberfall/"><img src="card-emberfall.jpg" alt=""><div class="c"><h2>Crowns of Emberfall</h2><p>Turn-based fantasy strategy: build towns, raise armies, lead heroes through seven campaigns.</p><span class="tag">Strategy · 7 factions</span></div></a>
<a class="card" href="aldenmere/"><img src="card-aldenmere.jpg" alt=""><div class="c"><h2>Shards of Aldenmere</h2><p>A solo fantasy adventure: quest, fight, loot and level up a warrior in the valley of Thornvale.</p><span class="tag">Action RPG · early version</span></div></a>
<a class="card" href="aldenmere3d/"><img src="card-3d.jpg" alt=""><div class="c"><h2>Shards of Aldenmere 3D</h2><p>The full Aldenmere adventure in real 3D: quests, talents, gear and the whole valley of Thornvale.</p><span class="tag">Action RPG · 3D</span></div></a>
</div></main></body></html>''')
# ---- the 3D edition: same game code, the 3D renderer instead of the 2D one
D3 = os.path.join(SITE, 'aldenmere3d'); S3 = os.path.join(HERE, '3d')
if os.path.isdir(D3): shutil.rmtree(D3)
shutil.copytree(os.path.join(SRC, 'js'), os.path.join(D3, 'js'), ignore=shutil.ignore_patterns('render2d.js'))
shutil.copy(os.path.join(S3, 'render3d.js'), os.path.join(D3, 'js', 'render3d.js'))
shutil.copy(os.path.join(S3, 'atmos.js'), os.path.join(D3, 'js', 'atmos.js'))
_r = open(os.path.join(D3, 'js', 'render3d.js'), encoding='utf-8').read().replace("from './atmos.js'", f"from './atmos.js?v={STAMP}'"); open(os.path.join(D3, 'js', 'render3d.js'), 'w', encoding='utf-8').write(_r)
if os.path.isdir(os.path.join(SRC, 'icons')): shutil.copytree(os.path.join(SRC, 'icons'), os.path.join(D3, 'icons'))
shutil.copytree(os.path.join(STASH, 'lib'), os.path.join(D3, 'lib')); shutil.copytree(os.path.join(STASH, 'models'), os.path.join(D3, 'models')); shutil.rmtree(STASH)
h3 = open(os.path.join(SRC, 'index.html'), encoding='utf-8').read()
h3 = h3.replace('</style>', open(os.path.join(S3, 'extra.css'), encoding='utf-8').read() + '</style>', 1)
h3 = h3.replace('<script src="js/render2d.js"></script>', '<script type="importmap">{ "imports": { "three": "./lib/three.module.min.js" } }</script>\n<script type="module" src="js/render3d.js"></script>')
h3 = re.sub(r'src="(js/[^"?]+\.js)"', lambda m: f'src="{m.group(1)}?v={STAMP}"', h3)
open(os.path.join(D3, 'index.html'), 'w', encoding='utf-8').write(h3)
for f in os.listdir(OUT):
    if f.startswith('icon-') or f == 'manifest.json': shutil.copy(os.path.join(OUT, f), os.path.join(D3, f))
open(os.path.join(D3, 'CREDITS.txt'), 'w').write('Characters and creatures: Quaternius (quaternius.com), CC0 1.0.\nBuildings and props: built in Blender (tools/blender/village.py).\nDetailed look (Brightwater, valley plants, hero): Quaternius Medieval Village MegaKit, Fantasy Props, Stylized Nature, Universal Base Characters, Modular Outfits and Universal Animation Library packs (quaternius.com), CC0 1.0; cobblestone and grass textures from Poly Haven (polyhaven.com), CC0.\nHero idle and walk, the Mage (Ganfaul) and the Warrior (Paladin J Nordstrom), the Ranger (Erika Archer) and the Cleric (Knight D Pelegrini): Adobe Mixamo (mixamo.com), converted for the game.\nThree.js: MIT license (lib/THREE-LICENSE.txt).\n')
print('built aldenmere and the game list in', SITE)
