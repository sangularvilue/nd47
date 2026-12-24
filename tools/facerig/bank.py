"""bank.py OUT AVATAR... : from the baked skins (bake.py) to the library: clean skin without brows and scalp hair, brow and lip masks, and the hair as a layer of its own.
skins/<n>.jpg 1536 face, skins/<n>_n.jpg 768 neck, skins/<n>_m.webp 1024 (R brow hair, G lips, B beard); hair/<n>_f.webp + _n.webp colour and alpha, hair/<n>.json cards, hair/<n>_c.webp."""
import sys, cv2
from PIL import Image
from common import *
OUT = sys.argv[1]; [os.makedirs(f'{OUT}/{d}', exist_ok=True) for d in ('skins', 'hair')]; BEARD = ('Male_Adult_04', 'Male_Adult_05', 'Male_Adult_17'); meta = {}
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
def fill(img, bad, sizes=(10, 30, 90, 220)): # broad colour of the good skin round a place, plus the grain of clean skin from the cheek
    if img.shape[0] > 512: z = img.shape[0]; return cv2.resize(fill(cv2.resize(img * (1 - bad)[..., None], (512, 512), interpolation=cv2.INTER_AREA) / np.maximum(1 - cv2.resize(bad, (512, 512), interpolation=cv2.INTER_AREA), 1e-3)[..., None], cv2.resize(bad, (512, 512), interpolation=cv2.INTER_AREA), tuple(max(s_ * 512 / z, 2) for s_ in sizes)), (z, z), interpolation=cv2.INTER_CUBIC)
    g = 1 - bad; o = None
    for s in sizes[::-1]: k = blur(g, s); f = blur(img * g[..., None], s) / np.maximum(k, 1e-4)[..., None]; w = np.clip(k * 6 - .15, 0, 1)[..., None]; o = f if o is None else o * (1 - w) + f * w
    return o
# where nearly every long-haired head has hair: for fair heads, whose hair is as light as their skin
_pf = [np.clip(cv2.imread(f'{WORK}/facem_{n}.png')[..., 0].astype(np.float32) / 255 * 1.6, 0, 1) for n in sys.argv[2:] if n in ('Female_Adult_07', 'Female_Adult_09', 'Female_Adult_13', 'Female_Adult_14')]; _pn = [np.clip(cv2.imread(f'{WORK}/neckm_{n}.png')[..., 0].astype(np.float32) / 255 * 1.6, 0, 1) for n in sys.argv[2:] if n in ('Female_Adult_07', 'Female_Adult_09', 'Female_Adult_13', 'Female_Adult_14')]
PF, PN = (blur(np.sort(np.stack(p), 0)[1], 5) for p in (_pf, _pn)); FAIR = ('Female_Adult_01', 'Female_Adult_04', 'Female_Adult_17')
for n in sys.argv[2:]:
    f = cv2.imread(f'{WORK}/face_{n}.png').astype(np.float32); m = cv2.imread(f'{WORK}/facem_{n}.png').astype(np.float32) / 255; k = cv2.imread(f'{WORK}/neck_{n}.png').astype(np.float32); km = cv2.imread(f'{WORK}/neckm_{n}.png').astype(np.float32) / 255; H = f.shape[0]; y, x = np.mgrid[:H, :H] / H
    hair, lips, brow = m[..., 0], m[..., 1], m[..., 2]; ax = np.abs(x - .5); low = np.clip((y - .43) / .05, 0, 1) * np.clip((.45 - ax) / .03, 0, 1); beard = hair * low * (n in BEARD); scalp = hair * (1 - low) * np.clip((np.maximum(ax - .30, .10 - y) + .03) / .05, 0, 1); shut = lambda a, s: np.maximum(a, np.clip((blur(a, s) - .24) / .22, 0, 1)) # fair hair is patchy in the mask: closed where most of the neighbourhood is hair
    scalp = shut(scalp, 34) * np.clip((.42 - y) / .05, 0, 1); km[..., 0] = shut(km[..., 0], 26)
    if n in FAIR: scalp = np.maximum(scalp, PF * np.clip((.42 - y) / .05, 0, 1) * np.clip((np.maximum(ax - .30, .10 - y)) / .03, 0, 1)); km[..., 0] = np.maximum(km[..., 0], PN); ear = (ax > .40) & (y > .30) & (y < .56); 
    lum = blur(f.mean(2), 5); med = np.median(lum[int(.36 * H):int(.46 * H), int(.2 * H):int(.35 * H)]); fringe = blur(cv2.dilate(((lum < .84 * med) & (y < .245) & (ax < .36) & (brow < .1)).astype(np.float32), np.ones((25, 25))), 8) # shadows and strands on the forehead
    b = np.clip(cv2.dilate(np.maximum(np.clip(scalp * 1.6, 0, 1), np.clip(brow * 2.2, 0, 1)), np.ones((9, 9))), 0, 1); b = np.maximum(b, fringe); b[ear] = 0; b = blur(b, 2.5); lo = fill(f, np.maximum(np.clip(b * 1.3, 0, 1), cv2.dilate(((lum < .72 * med) & (y < .6) & (ax > .28)).astype(np.float32), np.ones((21, 21))))); hp = f - blur(f, 9); grain = hp[int(.40 * H):int(.55 * H), int(.20 * H):int(.33 * H)]; grain = np.vstack([np.hstack([grain, grain[:, ::-1]] * 5)[:, :H], np.hstack([grain[::-1], grain[::-1, ::-1]] * 5)[:, :H]] * 5)[:H]; clean = f * (1 - b[..., None]) + (lo + grain * .8) * b[..., None]
    earw = blur(((ax > .385) & (y > .24) & (y < .60)).astype(np.float32), 14); share = (lum[ear] < .5 * med).mean() # ears hidden by hair: those of a head with short hair, in this skin's colour
    if n in ('Female_Adult_01', 'Male_Adult_08'): EARS = globals().setdefault('EARS_', {}); EARS[n[:4]] = (clean.copy(), np.median(clean[int(.36 * H):int(.46 * H), int(.2 * H):int(.35 * H)], axis=(0, 1)))
    elif share > .22: e, em = EARS.get(n[:4], EARS['Male']); clean = clean * (1 - earw[..., None]) + e * np.median(clean[int(.36 * H):int(.46 * H), int(.2 * H):int(.35 * H)], axis=(0, 1)) / em * earw[..., None]; print('new ears', n, round(float(share), 2))
    mean = np.average(clean.reshape(-1, 3), axis=0, weights=((ax < .28) & (y > .16) & (y < .7) & (lips < .05)).ravel() * 1.)[::-1]
    cv2.imwrite(f'{OUT}/skins/{n}.jpg', cv2.resize(clean, (1536, 1536), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 80]); Image.fromarray((np.clip(cv2.resize(np.dstack([brow, lips, beard]), (1024, 1024), interpolation=cv2.INTER_AREA), 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/skins/{n}_m.webp', quality=82)
    sk = km[..., 0]; edge = np.average(k.reshape(-1, 3), axis=0, weights=(sk < .05).ravel() * (np.mgrid[:1024, :1024][0].ravel() > 700)); kb = blur(np.clip(cv2.dilate(sk, np.ones((9, 9))) * 1.5, 0, 1), 3); kc = k * (1 - kb[..., None]) + (fill(k, np.clip(kb * 1.3, 0, 1)) ) * kb[..., None]; cv2.imwrite(f'{OUT}/skins/{n}_n.jpg', cv2.resize(kc, (768, 768), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 78])
    rgb = lambda a: np.clip(a, 0, 255).astype(np.uint8)[..., ::-1]; al = np.clip(scalp * 1.25, 0, 1); hf = np.dstack([rgb(f), (al * 255).astype(np.uint8)]); hn = np.dstack([rgb(k), (np.clip(sk * 1.25, 0, 1) * 255).astype(np.uint8)]); Image.fromarray(hf).resize((1024, 1024), 1).save(f'{OUT}/hair/{n}_f.webp', quality=82); Image.fromarray(hn).resize((768, 768), 1).save(f'{OUT}/hair/{n}_n.webp', quality=82); hc = np.average(f.reshape(-1, 3), axis=0, weights=scalp.ravel() + 1e-6)[::-1]; bc = np.average(f.reshape(-1, 3), axis=0, weights=(brow ** 2).ravel() + 1e-6)[::-1]
    meta[n] = dict(sex='woman' if 'Female' in n else 'man', mean=mean.round(1).tolist(), hair=hc.round(1).tolist(), brow=bc.round(1).tolist(), beard=n in BEARD, curl=n in ('Male_Adult_12', 'Male_Adult_04', 'Male_Adult_06'), skin=n not in ('Female_Adult_05', 'Female_Adult_12', 'Female_Adult_13'), bald=n in ('Male_Adult_14', 'Male_Adult_03'), wear=n not in ('Male_Adult_17', 'Male_Adult_18', 'Male_Adult_05', 'Female_Adult_08'))
    J = f'{WORK}/hair_{n}.json'
    if os.path.exists(J):
        j = json.load(open(J)); parts = {p: j[p] for p in ('tail', 'cards') if p in j}
        if parts: json.dump(parts, open(f'{OUT}/hair/{n}.json', 'w'), separators=(',', ':'))
        for p in parts: Image.open(f'{WORK}/{p}_{n}.png').save(f'{OUT}/hair/{n}_{p}.webp', quality=72)
        meta[n]['parts'] = list(parts)
    print(n, meta[n], flush=True)
json.dump(meta, open(f'{OUT}/bank.json', 'w'), separators=(',', ':'))
