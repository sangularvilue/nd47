"""Fetches the CC0 scans twigs.py reads: python -I fetch_scans.py SRC. Stops at the first refusal."""
import sys, os, json, zipfile, io, urllib.request, hashlib
SRC = sys.argv[1]
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'texture-fetch/1.0'}), timeout=120).read()
for n in ('006', '007', '008', '009', '010', '011', '014', '021', '022', '023', '024', '030'):
    d = f'{SRC}/acg/{n}'; os.makedirs(d, exist_ok=True); z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file=LeafSet{n}_1K-JPG.zip')))
    for f in z.namelist():
        if f.endswith(('_Color.jpg', '_Opacity.jpg', '_NormalGL.jpg')): open(f'{d}/{os.path.basename(f)}', 'wb').write(z.read(f))
for m in ('fir_tree_01', 'pine_tree_01'):
    d = f'{SRC}/ph/{m}'; os.makedirs(d, exist_ok=True); j = json.loads(get(f'https://api.polyhaven.com/files/{m}'))
    for k, e in (('twig_diff', 'jpg'), ('twig_alpha', 'png'), ('twig_nor_gl', 'jpg')):
        x = j[k]['4k'][e]; b = get(x['url']); assert hashlib.md5(b).hexdigest() == x['md5'], k; open(f'{d}/{k}.{e}', 'wb').write(b)
