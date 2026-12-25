import sys,math; from PIL import Image
o=sys.argv[1]; w=int(sys.argv[2]); c=int(sys.argv[3]); a=[Image.open(f).convert('RGB') for f in sys.argv[4:]]; a=[x.resize((w,round(x.height*w/x.width)),3) for x in a]; h=max(x.height for x in a); r=Image.new('RGB',(w*c,h*math.ceil(len(a)/c))); [r.paste(x,(i%c*w,i//c*h)) for i,x in enumerate(a)]; r.save(o,quality=90)
