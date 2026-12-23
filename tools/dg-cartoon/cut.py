# splits the supplied cartoon into layers so it can move: body, head without eyes, the two eyes, the joined hands, the signature
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
S='/home/claude/site/assets/321ec2589aa40944b4efae9537d6ea94.png'; OUT='/home/claude/site/assets/dg/'
import os; os.makedirs(OUT,exist_ok=True)
a=np.array(Image.open(S).convert('RGBA')).astype('f4'); H,W=a.shape[:2]; rgb,al=a[...,:3],a[...,3]; lum=rgb@[.299,.587,.114]
lab,n=nd.label(al>8); big=1+np.argmax(nd.sum(al>8,lab,range(1,n+1))); fig=nd.binary_dilation(lab==big,iterations=2); sig=~fig
# chin curve: lowest edge of the dark outline, from the columns with nothing underneath plus the bare neck, then a smooth fit
xs,ys=[],[]
for x in list(range(285,352))+list(range(552,612)):
    c=np.where(al[540:640,x]>128)[0]
    if len(c): 
        run=c[:1+np.argmax(np.diff(np.r_[c,9999])>1)]; xs.append(x); ys.append(540+run[-1])
for x in range(432,458):
    d=np.where(lum[580:625,x]<95)[0]; run=d[:1+np.argmax(np.diff(np.r_[d,9999])>1)]; xs.append(x); ys.append(580+run[-1])
p=np.polyfit(xs,ys,4,w=[1]*len(xs)); f=np.polyval(p,np.arange(W)); print('fit err',np.abs(np.polyval(p,xs)-ys).max(),f[[300,350,400,445,500,560,600]].round(1))
Y,X=np.mgrid[0:H,0:W]; edge=np.where((np.arange(W)>262)&(np.arange(W)<632),f+.8,1e9)
above=np.clip(edge[None]-Y+.5,0,1); above[:, (np.arange(W)<=262)|(np.arange(W)>=632)]=(Y<=600)[:, (np.arange(W)<=262)|(np.arange(W)>=632)]
head=a.copy(); head[...,3]=al*above*fig
body=a.copy(); body[...,3]=al*(1-above)*fig
# body continues a little way up behind the chin
for x in range(340,560):
    y0=int(edge[x])+4
    up=46 if 398<x<492 else 8 if 386<x<514 else 0
    if not up: continue
    if body[y0,x,3]>200: body[y0-up:y0,x,:3]=rgb[y0:y0+2,x-1:x+2].mean((0,1)); body[y0-up:y0,x,3]=255
lb,nb=nd.label(body[...,3]>8); body[...,3]*=(lb==1+np.argmax(nd.sum(body[...,3]>8,lb,range(1,nb+1))))
# eyes
def ell(cx,cy,rx,ry): return ((X-cx)/rx)**2+((Y-cy)/ry)**2
eyes=a.copy(); mask=np.zeros((H,W),'f4'); hole=np.zeros((H,W),bool)
for cx,cy in ((347,442),(551,442)):
    r=ell(cx,cy,61,53); m=np.clip((1.0-r)*18,0,1); top=np.clip((Y-391.5)/2,0,1); mask=np.maximum(mask,m*top); hole|=(ell(cx,cy,64,56)<1)&(Y>389)
eyes[...,3]=al*mask
skin=rgb.astype('u1').copy(); line=(lum<175)&(Y>330)&(Y<395); h2=hole|nd.binary_dilation(line,iterations=3)&hole
g=rgb.copy(); known=~hole&~(nd.binary_dilation(lum<195,iterations=6))
box=(slice(370,520),slice(270,630)); G=g[box].copy(); K=known[box]; Hh=hole[box]
idx=nd.distance_transform_edt(~K,return_distances=False,return_indices=True); U=~K; G=np.where(U[...,None],G[idx[0],idx[1]],G)
for i in range(1500): B=cv2.blur(G,(5,5)); G=np.where(U[...,None],B,G)
sf=np.clip(nd.gaussian_filter(nd.binary_dilation(Hh,iterations=1).astype('f4'),1.0),0,1)[...,None]; dk=(nd.gaussian_filter((lum[box]<150).astype('f4'),1)>.3)&~Hh; sf=np.where(dk[...,None],0,sf); head[370:520,270:630,:3]=G*sf+head[370:520,270:630,:3]*(1-sf)
# joined hands, kept in front of the chin when the head bows
R,Gc,Bc=rgb[...,0],rgb[...,1],rgb[...,2]; sk=(R>190)&(Gc>140)&(R-Bc>25)&(Y>632)&(Y<734)&(X>405)&(X<490); l2,n2=nd.label(nd.binary_closing(sk,iterations=3)); keep=np.zeros_like(sk)
for i in range(1,n2+1):
    if (l2==i).sum()>400: keep|=l2==i
keep=nd.binary_fill_holes(nd.binary_closing(keep,iterations=6)); keep=nd.binary_dilation(keep,iterations=4); hands=a.copy(); hands[...,3]=al*nd.gaussian_filter(keep.astype('f4'),.7)
sg=a.copy(); sg[...,3]=al*sig
for n,q in dict(body=body,head=head,eyes=eyes,hands=hands,sign=sg).items(): Image.fromarray(np.clip(q,0,255).astype('u1')).save(OUT+n+'.webp',quality=92,method=6,exact=False); print(n,os.path.getsize(OUT+n+'.webp')//1024,'KB')
def comp(L,dx={}):
    o=Image.new('RGBA',(W,H),(234,240,249,255))
    for n in L:
        l=Image.open(OUT+n+'.webp').convert('RGBA'); d=dx.get(n,(0,0,0)); t=Image.new('RGBA',(W,H)); t.paste(l.rotate(d[2],center=(445,600),resample=Image.BICUBIC),d[:2]); o.alpha_composite(t)
    return o.convert('RGB')
A=comp(['body','head','eyes','hands','sign']); B=comp(['body','head','hands'],{'head':(0,30,0)}); C=comp(['body','head','eyes','hands'],{'head':(0,-4,4),'eyes':(0,-4,4)}); org=Image.new('RGBA',(W,H),(234,240,249,255)); org.alpha_composite(Image.open(S).convert('RGBA'))
print('max diff at rest',np.abs(np.array(A).astype(int)-np.array(org.convert('RGB'))).max(), (np.abs(np.array(A).astype(int)-np.array(org.convert('RGB'))).max(-1)>24).sum())
o=Image.new('RGB',(1500,1000),'white'); o.paste(A.crop((170,80,740,1000)).resize((495,800)),(0,0)); o.paste(B.crop((170,80,740,1000)).resize((495,800)),(500,0)); o.paste(C.crop((170,80,740,1000)).resize((495,800)),(1000,0)); o.save('/tmp/x.png')
