# mosaic of the state's imagery at 0.5 m on our grid: x -910..1190, y -1179..921
from PIL import Image;import glob,os
A=os.environ['S']+'/f4/air/';C=Image.new('RGB',(4200,4200))
for y in range(-1179,719,300):
  for x in range(-910,1190,300):
    C.paste(Image.open(f'{A}{x}_{y}_300.jpg').convert('RGB').resize((600,600),Image.BOX),((x+910)*2,(921-y-300)*2))
C.save('mos.png');C.resize((1400,1400),Image.BOX).save('m.jpg',quality=88)
