# turns the renders into web images: assets/bv3/{l,s}/*.webp and layers.json
import json,os,numpy as np,sys; sys.path.insert(0,'/home/claude/b3')
from tone import load,tone
from PIL import Image, ImageFilter
from scipy import ndimage as nd
E='/home/claude/b3/out/exr/'; O='/home/claude/site/assets/bv3/'; M=json.load(open('/home/claude/b3/out/layers.json')); HV=M['cam']['HV']; EX=float(os.environ.get('EX',1.0))
for d in 'ls': os.makedirs(O+d,exist_ok=True)
def view(n): x,y,w,h,p,W=M['rect'][n]; return [round(x/p-W/2,4),round(HV/2-y/p,4),round(w/p,4),round(h/p,4)]
def rgba(n,ex=EX,sat=1.06):
    a=load(E+n+'.exr'); al=np.clip(a[...,3:],0,1); c=a[...,:3]/np.maximum(al,1e-4); hole=al[...,0]<.02
    if hole.any(): i=nd.distance_transform_edt(hole,return_distances=False,return_indices=True); c=c[i[0],i[1]]
    t=tone(c,ex); g=t@np.array([.299,.587,.114])[:,None]; t=np.clip(g+(t-g)*sat,0,1); return np.concatenate([t,al],-1)
def save(im,n,q=88,alpha=True,small=.5):
    im.save(O+'l/'+n+'.webp',quality=q,alpha_quality=92,method=6,exact=True); s=im.resize((max(1,round(im.width*small)),max(1,round(im.height*small))),Image.LANCZOS); s.save(O+'s/'+n+'.webp',quality=min(92,q+2),alpha_quality=92,method=6,exact=True)
I=lambda a:Image.fromarray(np.clip(a*255+.5,0,255).astype('u1')); L={}
for n in ['stand','plate','rev','hea','heart','env','mast','rotor','biz']: save(I(rgba(n)),n,89); L[n]=dict(f=n+'.webp',r=view(n))
a=rgba('floor'); a[...,:3]=np.clip(a[...,:3]**1.12*np.array([.60,.70,.94]),0,1); 
x0,y0,W0,H0,p0,w0=M['rect']['floor']; yy,xx=np.mgrid[0:H0,0:W0]; blk=nd.binary_dilation((a[...,:3].sum(-1)<.045)&(np.abs(xx-W0/2)<330),iterations=7); lab,k=nd.label(blk); blk=lab==1+np.argmax(nd.sum(blk,lab,range(1,k+1))); i=nd.distance_transform_edt(blk,return_distances=False,return_indices=True); f=a[i[0],i[1]]; bl=np.stack([nd.gaussian_filter(f[...,q],14) for q in range(4)],-1); m=nd.gaussian_filter(blk.astype('f4'),3)[...,None]; a=a*(1-m)+bl*m; a[...,3]=np.where(blk,1,a[...,3])
EXT=360; t=np.concatenate([a,a[::-1][:EXT]],0); base=np.array([.045,.105,.27,1]); k=np.clip((np.arange(H0+EXT)-H0*.72)/(EXT*.62),0,1); k=(k*k*(3-2*k))[:,None,None]; t=t*(1-k)+base*k; save(I(t),'floor',88); fr=view('floor'); fr[3]=round((H0+EXT)/p0,4); L['floor']=dict(f='floor.webp',r=fr)
a=load(E+'lit.exr')[...,:3]; save(I(tone(np.maximum(a,0)*np.array([1.0,.80,.52]),.30)),'lit',86); L['lit']=dict(f='lit.webp',r=view('lit'))
b0=load(E+'shadow0.exr'); r0=M['rect']['shadow0']
for n in [k for k in M['rect'] if k.startswith('shadow_')]:
    a=load(E+n+'.exr'); x,y,w,h=M['rect'][n][:4]; dx,dy=x-r0[0],y-r0[1]; B=np.zeros_like(a); H0,W0=b0.shape[:2]; ys,xs=np.mgrid[0:h,0:w]; yy,xx=ys+dy,xs+dx; ok=(yy>=0)&(yy<H0)&(xx>=0)&(xx<W0); B[ok]=b0[yy[ok],xx[ok]]
    al=np.minimum(a[...,3],B[...,3]); f=lambda q:tone(q[...,:3]/np.maximum(q[...,3:],1e-3),EX); ra=(f(a)+.02)/(f(B)+.02); ra=nd.gaussian_filter(ra,(.6,.6,0)); ra=np.where((al>.98)[...,None],ra,1); ed=np.minimum(np.minimum(xs,w-1-xs),np.minimum(ys,h-1-ys))/8; k=np.clip(ed,0,1)[...,None]*nd.gaussian_filter((al>.98).astype('f4'),1)[...,None]; ra=1+(ra-1)*k; sh=I(np.clip(ra/2,0,1)); [q.save(O+d+'/'+n+'.webp',lossless=True,method=6) for d,q in (('l',sh),('s',sh.resize((sh.width//2,sh.height//2),Image.LANCZOS)))]; L[n]=dict(f=n+'.webp',r=view(n))
# blocks: nine turns each, one sheet
keys=list(M['letters']); YAW=list(range(-24,25,6)); P=6; cw=max(M['rect'][f'L{k}_{i}'][2] for k in keys for i in range(9))+P*2; ch=max(M['rect'][f'L{k}_{i}'][3] for k in keys for i in range(9))+P*2; sh=np.zeros((ch*5,cw*9,4),'f4'); cells={}
for j,k in enumerate(keys):
    cells[k]=[]
    for i in range(9):
        a=rgba(f'L{k}_{i}',EX,1.08); h,w=a.shape[:2]; sh[j*ch+P:j*ch+P+h,i*cw+P:i*cw+P+w]=a; cells[k].append(dict(r=view(f'L{k}_{i}'),f=[(i*cw+P)/(cw*9),(j*ch+P)/(ch*5),w/(cw*9),h/(ch*5)]))
save(I(sh),'letters',90); L['letters']=dict(f='letters.webp',r=[0,0,1,1],cells=cells)
# the city, sharp, with lifted shadows and a little morning air
c=np.asarray(Image.open('/mnt/user-data/uploads/ca85c7dd-image.jpg').convert('RGB'),'f4')/255; lu=c@np.array([.299,.587,.114]); c=c**.80*1.10; bl=nd.gaussian_filter(lu,40); lift=np.clip(.34-bl,0,1)[...,None]*.55; c=c+lift*np.array([.62,.72,.92])*(.35+c); yy=np.linspace(0,1,c.shape[0])[:,None,None]; air=np.exp(-((yy-.42)/.16)**2)*.13; c=c*(1-air)+np.array([1.0,.86,.70])*air; g=c@np.array([.299,.587,.114])[:,None]; c=np.clip(g+(c-g)*1.14,0,1)
im=I(c).filter(ImageFilter.UnsharpMask(1.2,55,2)); im.save(O+'l/bg.webp',quality=82,method=6); im.resize((1500,round(1500*im.height/im.width)),Image.LANCZOS).save(O+'s/bg.webp',quality=82,method=6); L['bg']=dict(f='bg.webp',r=[0,0,1,1])
gl=[[-1.26,1.67,1.42,0],[-.77,1.59,1.10,0],[-1.72,1.40,1.05,0],[1.0,1.0,1.62,1],[-2.75,-2.78,-.10,-1],[1.9,-3.45,-.10,-1],[3.70,-1.25,-.10,-1],[-.35,-3.95,-.13,-1],[2.98,-.38,1.96,3]]
json.dump(dict(cam=M['cam'],pos=M['pos'],letters=M['letters'],LY=M['LY'],hub=M['hub'],yaw=YAW,glints=gl,layers=L),open(O+'layers.json','w'),separators=(',',':'))
for d in 'ls': print(d,sum(os.path.getsize(O+d+'/'+f) for f in os.listdir(O+d))//1024,'KB',{f[:-5]:os.path.getsize(O+d+'/'+f)//1024 for f in sorted(os.listdir(O+d))})
