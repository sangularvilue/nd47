# fit.json + what was drawn by hand over the aerial -> src/signature/paving.data.js
import json,os,math
from shapely.geometry import Polygon,Point,box
from shapely.ops import unary_union
S=os.environ['S'];R=json.load(open('fit.json'));P=lambda r:Polygon(r['o'],[h for h in r['hl'] if len(h)>2]).buffer(0)
isl=json.load(open('isl.json'))
def rnd(pts,r=1.5): # corners rounded
    out=[];n=len(pts)
    for i,p in enumerate(pts):
        rr=p[2] if len(p)>2 else r;a,b=pts[i-1],pts[(i+1)%n];la=math.dist(a[:2],p[:2]);lb=math.dist(b[:2],p[:2]);ua=((a[0]-p[0])/la,(a[1]-p[1])/la);ub=((b[0]-p[0])/lb,(b[1]-p[1])/lb)
        th=math.pi-math.acos(max(-1,min(1,ua[0]*ub[0]+ua[1]*ub[1])))
        if th<.05 or rr<.1: out.append(p[:2]);continue
        T=min(rr*math.tan(th/2),la*.47,lb*.47);r_=T/math.tan(th/2);bx,by=ua[0]+ub[0],ua[1]+ub[1];q=math.hypot(bx,by);h=math.hypot(r_,T);C=(p[0]+bx/q*h,p[1]+by/q*h)
        g0=math.atan2(p[1]+ua[1]*T-C[1],p[0]+ua[0]*T-C[0]);g1=math.atan2(p[1]+ub[1]*T-C[1],p[0]+ub[0]*T-C[0]);d=(g1-g0+math.pi)%(2*math.pi)-math.pi;m=max(2,math.ceil(th/.26))
        out+=[(C[0]+r_*math.cos(g0+d*j/m),C[1]+r_*math.sin(g0+d*j/m)) for j in range(m+1)]
    return out
B=lambda x0,y0,x1,y1,r=.8:rnd([(x0,y0),(x1,y0),(x1,y1),(x0,y1)],r)
exec(open('hand24.py').read())
gone=unary_union([box(*b) for b in GONE]);keep=[]
from shapely.geometry import LineString
g4=json.load(open('g4.bin.json'));base=unary_union([LineString(r['p']).buffer(r['w']/2+.3) for r in g4['roads'] if not r['f'] and len(r['p'])>1]+[Polygon(a['o'],[h for h in (a['hl'] or []) if len(h)>2]).buffer(.3) for a in g4['areas'] if a['t']=='parking']+[P(dict(o=(o[0] if isinstance(o,tuple) else o),hl=[])).buffer(.3) for o in AS])
for r in R:
    p=P(r);c=p.representative_point()
    if p.intersection(gone).area>.5*p.area: continue
    if r['t']=='asphalt':
        q=p.difference(base).buffer(-.6).buffer(.6)
        if q.area<14 or q.area<.1*p.area: continue
    keep.append(r)
print('kept',len(keep),'of',len(R))
for t,L in(('plaza',PL),('paved',PV),('asphalt',AS)):
    for o in L:
        o=o if isinstance(o,tuple) else (o,);keep.append(dict(t=t,o=o[0],hl=list(o[1:])))
def slim(o):
    q=list(Polygon(o).simplify(.06).exterior.coords)[:-1] if len(o)>4 else o
    return q
enc=lambda o:','.join('%d,%d'%(round(x*10),round(y*10)) for x,y in slim(o))
out={k:[] for k in('plaza','paved','asphalt')}
for r in keep: out[r['t']].append('['+','.join("'%s'"%enc(q) for q in [r['o']]+r['hl'])+']')
ZB=[z for z in ZB if min(math.dist(z[:2],c[:2]) for c in g4['cross'])>6];print('zebras',len(ZB))
w=lambda n,l:'export const %s = [%s];\n'%(n,',\n  '.join(l))
f=open(S+'/wt/street3/src/signature/paving.data.js','w')
f.write("// Paving the survey leaves out, read off the state's public aerial (Indiana Current Imagery, Indiana Geographic Information Office) and written as straight runs and arcs.\n// Checked one by one by eye; building sites, roofs, beds of pale stone and yards behind fences are left out. Outlines, then holes, in decimetres. How: tools/ground/aerial.\n")
f.write(w('PLAZA',out['plaza'])+w('PAVED',out['paved'])+w('ASPHALT',out['asphalt'])+w('ISLANDS',["'%s'"%enc(o) for o in isl]))
f.write('// lots the survey lacks: outline, islands, rows of bays [from, to; a car points to the left of the row]\nexport const LOTS = [%s];\n'%',\n  '.join("{ n: '', o: '%s', hl: [%s], rows: [%s] }"%(enc(o),', '.join("'%s'"%enc(h) for h in hl),', '.join('[%s]'%', '.join('%g'%v for v in r) for r in rows)) for o,hl,rows in LT))
f.write('// planted strips between a lot and the walk beside it\nexport const BEDS = ['+', '.join('[%s]'%', '.join('%g'%v for v in b) for b in BD)+'];\n')
f.write('// painted crossings the survey lacks: place, direction of the street, its width\nexport const ZEBRAS = ['+', '.join('[%s]'%', '.join('%g'%v for v in b) for b in ZB)+'];\n')
f.write('// turn arrows: place, heading, which way they bend (1 left, -1 right, 0 straight on)\nexport const ARROWS = ['+', '.join('[%s]'%', '.join('%g'%v for v in b) for b in AR)+'];\n')
f.write('// streets wider than the survey has them\nexport const WIDE = '+json.dumps(WD).replace('"',"'")+';\n');f.close()
