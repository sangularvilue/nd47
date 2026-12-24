"""Face skins that any head can borrow.  python skins.py SRC ASSETS
SRC: Rocketbox avatars (<name>__*_head_color.tga, MIT). All heads share one UV layout, so the middle of the face is cut out of every beardless head and
divided by that head's own skin colour: what is left (lips, brows, lines, blotches) can be painted in any colour. ASSETS/faces/gen/skins.webp: tiles, colour above, brow and hair mask below."""
import sys, glob, json, os, numpy as np, cv2
from PIL import Image
SRC, AS = sys.argv[1:3]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); W, H = 320, 288; U0, U1, V0, V1 = .33, .67, .18, .49
NAMES = [f'Male_Adult_{n}' for n in ('01', '02', '03', '06', '08', '10', '12', '13', '14', '18', '20')] + [f'Female_Adult_{n}' for n in ('01', '04', '05', '07', '08', '09', '12', '13', '14', '17')]
info = json.load(open(AS + '/faces/faces.json')); size = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA); T, K = [], []; SOFT, SOFTS = ('Male_Adult_12', 'Male_Adult_18', 'Male_Adult_03', 'Male_Adult_14'), []
for n in NAMES:
    c = np.array(Image.open(sorted(glob.glob(f'{SRC}/{n}__*head_color.tga'))[0]).convert('RGB')); S = c.shape[0]; c = c[int(V0 * S):int(V1 * S), int(U0 * S):int(U1 * S)].astype(np.float32) / 255; lin = size(c, W, H) ** 2.2; q = np.array(info[n]['skin'])
    uu, vv = np.meshgrid(np.linspace(U0, U1, W), np.linspace(V0, V1, H)); mid = (np.hypot((uu - .5) / .15, (vv - .33) / .13) < 1) & (np.abs(vv - .285) > .035) & (np.hypot((uu - .5) / .06, (vv - .405) / .03) > 1); q = np.median(lin[mid], 0)  # the whole face, not only under the eyes
    if q[1] < .12:  # the two dark originals carry a cold sheen and ashen lips: keep their light and shade, give the colour of living skin back
        S_ = lin / q; L = S_ @ np.array([.3, .6, .1]); Lb = cv2.GaussianBlur(L, (0, 0), 14); L = np.clip(L, 0, 2.2) ** .86 * np.where(Lb > 1, Lb ** -.35, 1); warm = np.stack([L ** .92, L, L ** 1.1], 2); lp = np.clip(1.25 - np.hypot((uu - .5) / .05, (vv - .408) / .017), 0, .45)[..., None] / .45; S_ = S_ * .2 + warm * .8; S_ = S_ * (1 - lp) + np.minimum(L, 1.25)[..., None] * [1.12, .74, .76] * lp; lin = S_ * q
    # brows: darker than the skin around them, in the strip above the eyes
    L = (lin / q).mean(2); low = cv2.GaussianBlur(L, (0, 0), 22); v = np.linspace(V0, V1, H)[:, None]; u = np.linspace(U0, U1, W)[None]; band = np.clip((v - .218) / .01, 0, 1) * np.clip((.266 - v) / .012, 0, 1) * np.clip((np.abs(u - .5) - .018) / .012, 0, 1) * np.clip((.135 - np.abs(u - .5)) / .015, 0, 1); br = np.clip((1 - L / low - .06) / .3, 0, 1) * band
    if n in SOFT:  # the same skin for women: without the hair on lip and chin
        m = (((np.hypot((uu - .5) / .042, (vv - .442) / .024) < 1) | (np.abs(uu - .5) < .062) & (np.abs(vv - .386) < .008)) * 255).astype(np.uint8); z = (np.sqrt(np.clip(lin / q / 2, 0, 1)) * 255).round().astype(np.uint8); ok = ((m == 0) & (np.hypot((uu - .5) / .058, (vv - .408) / .02) > 1) & (vv > .30)).astype(np.float32); y = np.dstack([cv2.GaussianBlur(z[..., k] * ok, (0, 0), 16) for k in range(3)]) / np.maximum(cv2.GaussianBlur(ok, (0, 0), 16), 1e-3)[..., None]; a = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 3)[..., None]; SOFTS.append(((z * (1 - a) + y * a).astype(np.uint8), (br * 200).astype(np.uint8)))
    T.append((np.sqrt(np.clip(lin / q / 2, 0, 1)) * 255).round().astype(np.uint8)); K.append((br * 255).astype(np.uint8))
for t, k in SOFTS: T.append(t); K.append(k)
def shade(t):  # how dark the photo is round the eyes and the nose against the cheeks: make.mjs refuses faces that stay dark after the shader's lift
    l = (t.astype(np.float32) / 255) ** 2 * 2 @ np.array([.3, .6, .1]); uu, vv = np.meshgrid(np.linspace(.33, .67, t.shape[1]), np.linspace(.18, .49, t.shape[0])); a = np.abs(uu - .5)
    eye = (np.hypot((a - .066) / .06, (vv - .3) / .04) < 1) & (np.hypot((a - .066) / .036, (vv - .283) / .02) > 1) | (np.hypot((a - .03) / .03, (vv - .35) / .03) < 1); cheek = np.hypot((a - .085) / .03, (vv - .355) / .025) < 1
    return round(float(l[eye].mean() / l[cheek].mean()), 3)
hair, ref = {}, {}
for n in json.load(open(AS + '/people/cast.json')):  # the hair colour painted on each head, to repaint it
    h = np.array(Image.open(f'{AS}/people/{n}_h.webp').convert('RGB'))[:, :512].astype(np.float32) / 255; m = cv2.resize(np.array(Image.open(f'{AS}/faces/{n}_m.webp'))[:, :128, 2], (512, 512)); f = cv2.resize(h[int(V0 * 512):int(V1 * 512), int(U0 * 512):int(U1 * 512)], (W, H)) ** 2.2; ref[n] = np.median(f[mid], 0).round(4).tolist(); q = h[:180][m[:180] > 200] ** 2.2; q = q[q.sum(1) > .004]; hair[n] = np.median(q, 0).round(4).tolist() if len(q) > 300 else info[n]['hair']
[(T.append(T[0] * 0), K.append(K[0] * 0)) for _ in range(-len(T) % 7)]; row = lambda a: np.hstack(a); g = 7; tiles = [np.vstack([row(T[i:i + g]) for i in range(0, len(T), g)]), np.vstack([row([np.dstack([k] * 3) for k in K[i:i + g]]) for i in range(0, len(K), g)])]
os.makedirs(AS + '/faces/gen', exist_ok=True); Image.fromarray(np.vstack(tiles)).save(AS + '/faces/gen/skins.webp', quality=88, method=6); json.dump(dict(shade=[shade(t) for t in T[:len(NAMES) + len(SOFT)]], w=W, h=H, cols=g, names=NAMES, soft=list(SOFT), hair=hair, ref=ref, skin=[info[n]['skin'] for n in NAMES]), open(AS + '/faces/gen/skins.json', 'w'), separators=(',', ':')); print(os.path.getsize(AS + '/faces/gen/skins.webp'))
