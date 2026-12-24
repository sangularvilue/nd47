"""Fetch and bake the 4K pictures of the film level (#film, see src/level.js). They are not part of the site and stay out of git.
usage: python3 -I tools/film_assets.py OUT [name ...]      then: ln -s OUT <web root>/film_assets
Sources: Poly Haven (https://polyhaven.com), CC0. Downloads are kept in OUT/src and checked against the md5 the site's own index gives.
Close to a wall or a walk the site's own scans are already finer (1 to 2 mm a texel) than a film pixel at 8 m (3 to 6 mm), so what is fetched here is
not more grain but more ground: pictures that cover tens of metres.
The site's small copy of a picture: add --site to write assets/tex/ground/lot.webp (1024 x 1024)."""
import sys, os, json, hashlib, urllib.request
import numpy as np
from PIL import Image
OUT = os.path.abspath(sys.argv[1]); SRC = os.path.join(OUT, 'src'); os.makedirs(SRC, exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0'}
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4).astype(np.float32)

def fetch(asset, kind, res='4k'):
    p = f'{SRC}/{asset}_{kind}_{res}.jpg'
    if os.path.exists(p): return p
    idx = f'{SRC}/{asset}.json'
    if not os.path.exists(idx): open(idx, 'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://api.polyhaven.com/files/{asset}', headers=UA), timeout=60).read())
    e = json.load(open(idx))[{'diff': 'Diffuse', 'nor': 'nor_gl', 'rough': 'Rough', 'disp': 'Displacement'}[kind]][res]['jpg']
    if not e['url'].startswith('https://dl.polyhaven.org/'): raise SystemExit('unexpected address ' + e['url'])
    b = urllib.request.urlopen(urllib.request.Request(e['url'], headers=UA), timeout=300).read()
    if hashlib.md5(b).hexdigest() != e['md5']: raise SystemExit('damaged download: ' + e['url'])
    open(p, 'wb').write(b); return p

def load(p, n, mode='L'): return np.asarray(Image.open(p).convert(mode).resize((n, n), Image.LANCZOS), np.float32) / 255
def save(a, name, q=92): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=4); print(name, a.shape, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'kB', flush=True)

def aerial(name, asset, n):
    """a whole piece of a car park from above, as a factor on the paving's own colour: R tone, G roughness; mid grey = no change"""
    c = lin(load(fetch(asset, 'diff'), n, 'RGB')) @ np.float32([.2126, .7152, .0722]); c = c / c.mean() * .5; r = load(fetch(asset, 'rough'), n); r = r - r.mean() + .5
    print('  tone percentiles', np.percentile(c, [1, 10, 50, 90, 99]).round(3), 'rough', np.percentile(r, [1, 50, 99]).round(3)); a = np.dstack([c, r, c * 0]); save(a, name)
    if '--site' in sys.argv: Image.open(f'{OUT}/{name}.webp').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/tex/ground', name + '.webp'), quality=82, method=6)

JOBS = {
    'lot': lambda: aerial('lot', 'aerial_asphalt_01', 4096),
}
if __name__ == '__main__':
    for k in [a for a in sys.argv[2:] if a in JOBS] or JOBS: JOBS[k]()
