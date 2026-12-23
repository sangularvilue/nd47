# python tools/stadium_pack.py <tmpdir> : compress the baked crowd sheets into assets/stadium/
import sys, shutil, os
from PIL import Image
src = sys.argv[1]; dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'stadium')
L = lambda n: Image.open(os.path.join(src, n))
col = L('imp_col.png').convert('RGB'); col.putalpha(L('imp_a.png').convert('L')); nrm = L('imp_nrm.png').convert('RGB'); sh = L('sheet.png').convert('RGB'); sh.putalpha(L('sheet_a.png').convert('L'))
for d, k in ((dst, 1), (os.path.join(dst, '512'), 2)):
    f = lambda im: im if k == 1 else im.resize((im.width // k, im.height // k), Image.BOX)
    f(col).save(os.path.join(d, 'imp_col.webp'), quality=88, method=6, exact=True); f(nrm).save(os.path.join(d, 'imp_nrm.webp'), quality=88, method=6)
    f(sh).save(os.path.join(d, 'fans.webp'), quality=86, method=6, exact=True)
for n in ('fans.bin', 'fans.json'): shutil.copy(os.path.join(src, n), dst)
