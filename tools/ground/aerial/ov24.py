# aerial crops at 5 px/m with our outlines on top: OUT.jpg cx,cy,half ...   (state imagery, CC0)
import sys,os,json,glob
from PIL import Image,ImageDraw
S=os.environ['S'];A=S+'/f4/air/'
d=json.load(open('g3.bin.json'))
if os.environ.get('NEW'): d=json.load(open(os.environ['NEW']))
def crop(x0,y0,x1,y1,k):
    C=Image.new('RGB',(round((x1-x0)*k),round((y1-y0)*k)))
    for f in sorted(glob.glob(A+'*_*_*.jpg'),key=lambda f:-int(f[:-4].split('_')[-1])):
        a,b,s=[int(v) for v in os.path.basename(f)[:-4].split('_')]
        if a>=x1 or b>=y1 or a+s<=x0 or b+s<=y0: continue
        if s<300 and not os.environ.get('FINE'): continue
        im=Image.open(f).convert('RGB');q=im.width/s
        X0=max(x0,a);Y0=max(y0,b);X1=min(x1,a+s);Y1=min(y1,b+s)
        t=im.crop((round((X0-a)*q),round((b+s-Y1)*q),round((X1-a)*q),round((b+s-Y0)*q)))
        C.paste(t.resize((max(1,round((X1-X0)*k)),max(1,round((Y1-Y0)*k)))),(round((X0-x0)*k),round((y1-Y1)*k)))
    return C
if __name__=='__main__':
    L=[tuple(map(float,a.split(','))) for a in sys.argv[2:]];n=int(os.environ.get('N','2'));W=int(os.environ.get('PX','760'))
    O=Image.new('RGB',(n*(W+4),((len(L)-1)//n+1)*(W+4)))
    for i,(x,y,h) in enumerate(L):
        k=W/2/h;C=crop(x-h,y-h,x+h,y+h,k);D=ImageDraw.Draw(C);P=lambda p:((p[0]-x+h)*k,(y+h-p[1])*k)
        if not os.environ.get('BARE'):
            for a in d['areas']:
                c={'parking':'#ffe000','asphalt':'#ff3030','plaza':'#30c0ff','paved':'#30c0ff'}.get(a['t'])
                if c:
                    for r in [a['o']]+(a['hl'] or []): D.line([P(p) for p in r+r[:1]],fill=c,width=2)
            for r in d['roads']:
                if not r['f']: D.line([P(p) for p in r['p']],fill='#ff80ff',width=1)
        import math
        for X_,Y_,a_,w_ in (d.get('cross') or []) if not os.environ.get('NOX') else []:
            c_,s_=math.cos(a_),math.sin(a_);D.polygon([P((X_+c_*u*1.5-s_*v*(w_ or 7)/2,Y_+s_*u*1.5+c_*v*(w_ or 7)/2)) for u,v in ((-1,-1),(1,-1),(1,1),(-1,1))],outline='#00ff40')
        g=10 if h<70 else 20
        for v in range(int((x-h)//g+1)*g,int(x+h)+1,g): X=(v-x+h)*k;D.line([(X,0),(X,6 if v%50 else 14)],fill='white');v%(g*2)==0 and D.text((X+2,6),str(v),fill='white')
        for v in range(int((y-h)//g+1)*g,int(y+h)+1,g): Y=(y+h-v)*k;D.line([(0,Y),(6 if v%50 else 14,Y)],fill='white');v%(g*2)==0 and D.text((8,Y-5),str(v),fill='white')
        O.paste(C,(i%n*(W+4),i//n*(W+4)))
    O.save(sys.argv[1],quality=85)
