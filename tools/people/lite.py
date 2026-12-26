#!/usr/bin/env python3
"""The people for phones, from the files that are already here (Rocketbox, MIT; faces see README):
  assets/people/anim_*_s.bin   half of the clips, those of 20 pictures a second and more at half that rate (the game blends between two)
  assets/people/*_ns.jpg       folds and dye mask at 256
  assets/faces/gen/skins_s.webp  the skins at half size
Usage: python3 tools/people/lite.py   (numpy, Pillow)"""
import json, struct, os
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets')
WHO = 'Male_Adult_01 Male_Adult_03 Male_Adult_06 Female_Adult_04 Female_Adult_07 Female_Adult_14 Male_Child_01 Female_Child_01'.split()
KEEP = set('''walk_neutral_01 walk_neutral_02 walk_plain walk_pocketL walk_fold walk_fast_01 walk_brisk walk_stroll_01 walk_slow_02 walk_strap walk_old_01 walk_text walk_call
walk_talkL walk_talkR walk_hearL walk_hearR walk_handL walk_handR walk_kidL walk_kidR walk_carry walk_box idle_neutral_01 stand_pockets2 stand_pockets stand_fold stand_hip
gestic_talk_relaxed_01 talk_hip listen_fold gestic_laugh_low drink_drinking drink_pocket cell_phone_textmessage cell_phone_talk_01 take_picture wave_01 cheer_01 cheer_03
claphands_01 eat grill toss bag direct sit_chair_idle_neutral_01 sit_lean sit_talk sit_drink sit_eat sit_text sit_clap sit_ground'''.split())

def clips(k):
    b = open(f'{ROOT}/people/anim_{k}.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + n]); B = H['bones']
    t, o, l = H['parts'][0]; D = np.frombuffer(b, '<i2', l, 4 + n + o).reshape(-1, B, 7).astype(float); out, C, row = [], [], 0
    for c in H['clips']:
        if k in 'mf' and c['name'][2:] not in KEEP: continue
        F = c['frames']; d = D[c['row']:c['row'] + F]
        if c['fps'] >= 20:
            m = round(F / 2); x = np.arange(m) * F / m; i = np.floor(x).astype(int); u = (x - i)[:, None, None]; a, e = d[i], d[(i + 1) % F].copy()
            e[..., :4] *= np.where((a[..., :4] * e[..., :4]).sum(-1, keepdims=True) < 0, -1, 1); d = a * (1 - u) + e * u; d[..., :4] *= 32767 / np.linalg.norm(d[..., :4], axis=-1, keepdims=True)
            c = {**c, 'fps': c['fps'] * m / F, 'frames': m}
        out.append(d); C.append({**c, 'row': row}); row += len(d)
    a = np.round(np.concatenate(out)).astype('<i2').tobytes(); H = {**H, 'clips': C, 'parts': [[t, 0, len(a) // 2]]}
    j = json.dumps(H, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(f'{ROOT}/people/anim_{k}_s.bin', 'wb').write(struct.pack('<I', len(j)) + j + a); print(k, 'frames', len(D), '->', row, len(a) + len(j))

for k in ('m', 'f', 'cm', 'cf'): clips(k)
for n in WHO: Image.open(f'{ROOT}/people/{n}_n.jpg').convert('RGB').resize((256, 256), Image.BOX).save(f'{ROOT}/people/{n}_ns.jpg', quality=92, subsampling=0)
s = Image.open(f'{ROOT}/faces/gen/skins.webp').convert('RGB'); s.resize((s.width // 2, s.height // 2), Image.BOX).save(f'{ROOT}/faces/gen/skins_s.webp', quality=88, method=6)
