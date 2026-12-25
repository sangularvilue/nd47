# pack.py CELLS_DIR k[,k...]   put cells made by twigs.py into assets/tex/sprays.webp (colour | opacity) and sprays_n.webp (right, up, number per leaf); 16 = the single maple leaf in cell 15
import cv2, sys, numpy as np
D, ks = sys.argv[1], [int(k) for k in sys.argv[2].split(',')]; n = 512
for q, d in ((1, 'assets/tex/'), (2, 'assets/tex/512/')):
    m = n // q; col, nor = cv2.imread(d + 'sprays.webp'), cv2.imread(d + 'sprays_n.webp'); W = col.shape[0]; assert W == m * 4 and nor.shape[0] == W, (W, nor.shape)
    for k in ks:
        if k == 16: x = y = 3 * m; q2 = m // 2; r = lambda s: cv2.resize(cv2.imread(f'{D}/c16_{s}.png'), (q2, q2), interpolation=cv2.INTER_AREA); col[y:y + q2, x:x + q2] = r('col'); col[y:y + q2, W + x:W + x + q2] = r('a'); nor[y:y + q2, x:x + q2] = r('n'); continue
        r = lambda s: cv2.resize(cv2.imread(f'{D}/c{k:02d}_{s}.png'), (m, m), interpolation=cv2.INTER_AREA); y, x = k // 4 * m, k % 4 * m
        col[y:y + m, x:x + m] = r('col'); col[y:y + m, W + x:W + x + m] = r('a'); nor[y:y + m, x:x + m] = r('n')
    cv2.imwrite(d + 'sprays.webp', col, [cv2.IMWRITE_WEBP_QUALITY, 82]); cv2.imwrite(d + 'sprays_n.webp', nor, [cv2.IMWRITE_WEBP_QUALITY, 74])
