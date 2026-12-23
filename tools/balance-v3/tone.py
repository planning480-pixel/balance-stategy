import numpy as np, OpenEXR
def load(f):
    with OpenEXR.File(f) as e:
        c=e.channels(); k=next(iter(c)); a=c[k].pixels
        if a.ndim==2: a=np.stack([c[x].pixels for x in 'RGBA' if x in c],-1)
        return a.astype('f4')
def tone(c,ex=1.0):   # filmic-ish curve on luminance-preserving mix, then sRGB
    c=np.maximum(c*ex,0); st=.76; p=c.max(-1,keepdims=True); d=1-st; np_=1-d*d/(p+d-st); k=np.where(p<st,1,np_/np.maximum(p,1e-6)); o=c*k; g=1-1/(.15*(p-np_)+1); o=np.where(p<st,c,o*(1-g)+np_*g); return np.clip(np.where(o<=.0031308,o*12.92,1.055*np.maximum(o,1e-9)**(1/2.4)-.055),0,1)
