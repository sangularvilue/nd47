"""Downloads the public survey data that build_campus.py reads. Around 1 GB, resumable; no accounts or keys needed.

  pip install numpy scipy shapely laspy lazrs pillow
  python tools/fetch_sources.py SRC [--only osm,lidar,naip]

  SRC/osm/*.xml   OpenStreetMap API 0.6 map tiles (© OpenStreetMap contributors, ODbL)
  SRC/pts.npz     USGS 3DEP LiDAR IN_Statewide_Opt1_B1_2017, in plan metres (public domain)
  SRC/naip.png    USDA NAIP aerial through the USGS National Map, 2.5 px/m (public domain)
"""
import argparse, concurrent.futures as cf, glob, json, math, multiprocessing as mp, os, time, urllib.parse, urllib.request
import numpy as np

LAT0, LON0 = 41.70300, -86.23920
KX, KY = math.cos(math.radians(LAT0)) * 111320, 110574
R = 20037508.34
BOX = (-2000, -1450, 1650, 1600)            # LiDAR and aerial, plan metres (build_campus.BOUNDS plus a margin)
OSM_BOX = (-2600, -1700, 2400, 2600)
EPT = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public/IN_Statewide_Opt1_B1_2017/'
NAIP = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?'
OSM = 'https://api.openstreetmap.org/api/0.6/'


def get(url, ok=lambda d: True, tries=5):
    for k in range(tries):
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'campus-map-build/1.0'}), timeout=90).read()
            if ok(d): return d
            err = d[:200]
        except OSError as e: err = e
        time.sleep(2 ** k)
    raise SystemExit(f'failed: {url}\n{err}')


def save(url, path, ok=lambda d: True):
    if os.path.exists(path): return
    d = get(url, ok)
    with open(path + '.part', 'wb') as f: f.write(d)
    os.replace(path + '.part', path)


def mercator(x, y):
    return (LON0 + x / KX) * R / 180, math.log(math.tan((90 + LAT0 + y / KY) * math.pi / 360)) * R / math.pi


def osm(src, n=8):
    os.makedirs(src + '/osm', exist_ok=True)
    x0, y0, x1, y1 = OSM_BOX; jobs = []
    for i in range(n):
        for j in range(n):
            a, b = (x0 + (x1 - x0) * (i + k) / n for k in (0, 1)); c, d = (y0 + (y1 - y0) * (j + k) / n for k in (0, 1))
            jobs.append((f'{OSM}map?bbox={LON0 + a / KX:.6f},{LAT0 + c / KY:.6f},{LON0 + b / KX:.6f},{LAT0 + d / KY:.6f}', f'{src}/osm/t_{i}_{j}.xml'))
    jobs += [(f'{OSM}relation/{r}/full', f'{src}/osm/rel_{r}.xml') for r in (197416, 13420879)]      # campus outlines that cross tiles
    with cf.ThreadPoolExecutor(2) as ex: list(ex.map(lambda q: save(*q), jobs))                       # two at a time: be kind to the API


def _decode(path):
    import laspy
    l = laspy.read(path); mx, my, c = np.asarray(l.x), np.asarray(l.y), np.asarray(l.classification)
    x = (mx / R * 180 - LON0) * KX; y = (np.arctan(np.exp(my / R * np.pi)) * 360 / np.pi - 90 - LAT0) * KY
    k = (x > BOX[0]) & (x < BOX[2]) & (y > BOX[1]) & (y < BOX[3]) & (c != 7) & (c != 18)                # drop noise
    n = np.asarray(l.return_number)[k] * 16 + np.asarray(l.number_of_returns)[k]
    return np.c_[x[k], y[k], np.asarray(l.z)[k]].astype('f4'), c[k].astype('u1'), n.astype('u1')


def lidar(src, jobs):
    os.makedirs(src + '/laz', exist_ok=True)
    b = json.loads(get(EPT + 'ept.json'))['bounds']; lo, hi = mercator(*BOX[:2]), mercator(*BOX[2:])

    def hit(key):
        d, x, y, _ = map(int, key.split('-')); w = (b[3] - b[0]) / 2 ** d
        return b[0] + x * w < hi[0] and b[0] + (x + 1) * w > lo[0] and b[1] + y * w < hi[1] and b[1] + (y + 1) * w > lo[1]
    nodes, todo = [], ['0-0-0-0']
    while todo:
        with cf.ThreadPoolExecutor(16) as ex: pages = list(ex.map(lambda k: json.loads(get(f'{EPT}ept-hierarchy/{k}.json')), todo))
        todo = []
        for k, n in (kv for p in pages for kv in p.items()):
            if hit(k): (todo if n == -1 else nodes).append(k)
    print(len(nodes), 'LiDAR tiles')
    with cf.ThreadPoolExecutor(24) as ex: list(ex.map(lambda k: save(f'{EPT}ept-data/{k}.laz', f'{src}/laz/{k}.laz'), nodes))
    with mp.Pool(jobs) as p: parts = p.map(_decode, sorted(glob.glob(src + '/laz/*.laz')), chunksize=20)
    P, C, N = (np.concatenate([q[i] for q in parts]) for i in range(3))
    w, h = (BOX[2] - BOX[0]) // 10, (BOX[3] - BOX[1]) // 10                                              # sorted into 10 m buckets
    g = ((P[:, 1] - BOX[1]) // 10).astype('i4') * w + ((P[:, 0] - BOX[0]) // 10).astype('i4'); o = np.argsort(g, kind='stable')
    np.savez(src + '/pts.npz', P=P[o], C=C[o], N=N[o], idx=np.searchsorted(g[o], np.arange(w * h + 1)))


def naip(src, step=610, px=1525):
    from PIL import Image
    os.makedirs(src + '/naip', exist_ok=True)
    nx, ny = math.ceil((BOX[2] - BOX[0]) / step), math.ceil((BOX[3] - BOX[1]) / step); jobs = []
    for i in range(nx):
        for j in range(ny):
            p, q = (mercator(BOX[0] + (i + k) * step, BOX[1] + (j + k) * step) for k in (0, 1))
            jobs.append((NAIP + urllib.parse.urlencode(dict(bbox=f'{p[0]},{p[1]},{q[0]},{q[1]}', bboxSR=3857, imageSR=3857, size=f'{px},{px}', format='jpg', f='image', bandIds='0,1,2')),
                         f'{src}/naip/{i}_{j}.jpg', lambda d: d[:2] == b'\xff\xd8'))
    with cf.ThreadPoolExecutor(6) as ex: list(ex.map(lambda q: save(*q), jobs))
    m = Image.new('RGB', (nx * px, ny * px))
    for i in range(nx):
        for j in range(ny): m.paste(Image.open(f'{src}/naip/{i}_{j}.jpg'), (i * px, (ny - 1 - j) * px))
    m.save(src + '/naip.png', compress_level=1)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('--only', default='osm,lidar,naip'); ap.add_argument('--jobs', type=int, default=4); a = ap.parse_args()
    for s in a.only.split(','):
        print(s, '…'); {'osm': osm, 'naip': naip}[s](a.src) if s != 'lidar' else lidar(a.src, a.jobs)
