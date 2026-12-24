"""Female_Adult_13: the painted hair at both temples was missing from the hair mask, so it kept its blond on every other hair colour. Run after build.py:  python temple.py ASSETS"""
import sys, numpy as np, cv2
from PIL import Image
p = sys.argv[1] + '/faces/Female_Adult_13_m.webp'; m = np.array(Image.open(p)); h = np.zeros((1024, 1024), np.uint8)
for q in (((430, 95), (500, 118), (522, 150), (545, 225), (560, 285), (578, 262), (600, 236), (650, 236), (650, 100)), ((300, 100), (290, 150), (268, 205), (236, 262), (205, 258), (190, 235), (190, 100))): cv2.fillPoly(h, [(np.array(q) * 1.28).astype(int)], 255)
h = cv2.resize(cv2.GaussianBlur(h, (0, 0), 3), (128, 128), interpolation=cv2.INTER_AREA); m[:, :128, 2] = np.maximum(m[:, :128, 2], h)
Image.fromarray(m, 'RGBA').save(p, lossless=True, exact=True, method=6)
