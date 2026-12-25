"""sheet.py skin_crew|people24 DIR OUT.jpg : puts the pictures of jobs/<name>.json together. Pillow only."""
import sys
from PIL import Image
kind,d,out=sys.argv[1:4]; o=lambda n: Image.open(f'{d}/{n}.jpg')
if kind=='people24':
    l,r,a=o('l'),o('r'),o('all'); M=Image.new('RGB',(1920,2320)); M.paste(a,(0,0)); M.paste(l.resize((960,540)),(0,1080)); M.paste(r.resize((960,540)),(960,1080))
    for i,(im,x,y) in enumerate(((l,330,180),(l,1100,150),(r,230,310),(r,930,310))): M.paste(im.crop((x,y,x+480,y+700)),(i*480,1620))
else:
    M=Image.new('RGB',(2160,3*(460+405)))
    for i,m in enumerate(('front','side','shade')):
        y=i*865; M.paste(o(m+'_25').crop((150,300,1770,760)).resize((1620,460)),(270,y))
        for k in range(3): M.paste(o(f'{m}_1_{k}').resize((720,405),Image.LANCZOS),(k*720,y+460))
M.save(out,quality=93)
