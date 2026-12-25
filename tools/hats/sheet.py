import sys
from PIL import Image
o,cols=sys.argv[1],int(sys.argv[2]);f=sys.argv[3:];I=[Image.open(x) for x in f];W,H=I[0].size;r=-(-len(I)//cols);O=Image.new('RGB',(W*cols,H*r))
for i,x in enumerate(I):O.paste(x.resize((W,H)),(i%cols*W,i//cols*H))
O.save(o,quality=90)
