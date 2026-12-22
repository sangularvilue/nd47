# 3/4  4x super-resolution with Real-ESRGAN x4plus_anime_6B (BSD-3, github.com/xinntao/Real-ESRGAN). Needs torch, spandrel. ~5 min on a laptop CPU.
import torch,numpy as np,cv2,sys,time
from spandrel import ModelLoader
torch.set_num_threads(4)
def load(p):
  sd=torch.load(p,map_location='cpu',weights_only=True);m=ModelLoader('cpu').load_from_state_dict(sd.get('params_ema',sd.get('params',sd)));return m.model.eval()
def run(m,i,tile=192,pad=12,s=4):
  H,W=i.shape[:2];o=np.zeros((H*s,W*s,3),np.float32);x=torch.from_numpy(cv2.cvtColor(i,cv2.COLOR_BGR2RGB).astype(np.float32)/255).permute(2,0,1)[None]
  with torch.inference_mode():
    for y in range(0,H,tile):
      for z in range(0,W,tile):
        y0,x0=max(0,y-pad),max(0,z-pad);y1,x1=min(H,y+tile+pad),min(W,z+tile+pad);r=m(x[:,:,y0:y1,x0:x1])[0].permute(1,2,0).numpy();h=min(tile,H-y);w=min(tile,W-z);o[y*s:(y+h)*s,z*s:(z+w)*s]=r[(y-y0)*s:(y-y0+h)*s,(z-x0)*s:(z-x0+w)*s]
  return cv2.cvtColor((o.clip(0,1)*255+.5).astype(np.uint8),cv2.COLOR_RGB2BGR)
F=cv2.resize(cv2.imread('F.png'),(1024,1989),interpolation=cv2.INTER_AREA);cv2.imwrite('SR.png',run(load('RealESRGAN_x4plus_anime_6B.pth'),F))
