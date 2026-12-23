"""Builds assets/doors from CC0 sources: python tools/doors_textures.py <dir with hdr/*.hdr and wood/*.jpg> <assets/doors>
rooms_<n>.webp : the half of an interior panorama that faces the window, 180 x 120 degrees, tone-compressed c/(1+c)
oak.webp       : albedo; oak_n.webp : normal xy, roughness; stone.webp : tiling limestone grain, normal xy, tone, pits"""
import sys, os, numpy as np, cv2
src, out = sys.argv[1:3]; cv2.setNumThreads(2)
ROOMS = [  # name, yaw of the view (0..1 across the panorama), level
    ('hotel_room', 0.02, 1.0), ('relax_inn_seaview_suite', 0.22, 1.0), ('church_meeting_room', 0.80, 1.0), ('poly_haven_studio', 0.93, 1.0),
    ('church_stairway', 0.93, 1.0), ('entrance_hall', 0.36, 1.0), ('st_fagans_interior', 0.62, 1.0), ('lythwood_lounge', 0.10, 1.0)]
def save(name, a, q=86, sm=None):
    a8 = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    cv2.imwrite(f'{out}/{name}.webp', a8, [cv2.IMWRITE_WEBP_QUALITY, q])
    cv2.imwrite(f'{out}/512/{name}.webp', cv2.resize(a8, sm or (a8.shape[1] // 2, a8.shape[0] // 2), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, q - 4])
W, H = 1024, 640
for i, (n, yaw, lev) in enumerate(ROOMS):
    im = cv2.imread(f'{src}/hdr/{n}.hdr', cv2.IMREAD_UNCHANGED).astype(np.float32); h, w = im.shape[:2]
    x0 = int((yaw - 0.25) * w); idx = np.arange(x0, x0 + w // 2) % w
    c = im[h // 6: h - h // 6][:, idx]; c = cv2.resize(c, (W, H), interpolation=cv2.INTER_AREA)
    lum = c @ np.array([0.0722, 0.7152, 0.2126], np.float32); c = c * (0.32 * lev / np.exp(np.mean(np.log(lum + 1e-4))))
    c = c / (1 + c); c = np.where(c < 0.0031308, 12.92 * c, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
    save(f'room_{i}', c, 84)
d = cv2.imread(f'{src}/wood/diff.jpg'); save('oak', d / 255.0, 88)
n = cv2.imread(f'{src}/wood/nor_gl.jpg'); r = cv2.imread(f'{src}/wood/rough.jpg', 0); save('oak_n', np.dstack([r, n[:, :, 1], n[:, :, 2]]) / 255.0, 90)
# limestone: spectral noise so it tiles; oolitic grain, shallow pits, faint vertical drag of the chisel
S = 1024; rng = np.random.default_rng(7); fy = np.fft.fftfreq(S)[:, None] * S; fx = np.fft.rfftfreq(S)[None] * S; f = np.hypot(fx, fy); f[0, 0] = 1
def field(p, lo, hi, ax=1.0, ay=1.0):
    g = np.hypot(fx * ax, fy * ay); g[0, 0] = 1
    a = np.fft.rfft2(rng.standard_normal((S, S))) * g ** -p * (f > lo) * np.exp(-(f / hi) ** 2); a = np.fft.irfft2(a, (S, S)); return (a / a.std()).astype(np.float32)
grain, soft, drag, blot = field(0.3, 60, 300), field(1.2, 6, 160), field(0.9, 8, 380, 1.0, 9.0), field(1.6, 1, 60)
pit = field(0.6, 20, 120); pits = np.clip((pit - 1.75) / 0.9, 0, 1) * np.clip(blot * 0.6 + 0.6, 0, 1)
hgt = grain * 0.20 + soft * 0.55 + drag * 0.30 - pits * 3.2
gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5; gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5
nx, ny = -gx * 0.9, gy * 0.9; l = np.sqrt(nx * nx + ny * ny + 1)
tone = np.clip(0.5 + grain * 0.05 + soft * 0.05 + blot * 0.07 + drag * 0.03 - pits * 0.32, 0, 1)
save('stone', np.dstack([tone, ny / l * 0.5 + 0.5, nx / l * 0.5 + 0.5]), 90)
