# "ทำไมต้องสมดุลทั้ง 4 ด้าน" v3: models for the layered, path-traced picture (Blender Cycles, run as a Python module).
import bpy, bmesh, math, random, numpy as np
from mathutils import Matrix, Vector
IN='/home/claude/b3/in/'; R=random.Random(20570); NR=np.random.default_rng(2570)
CAM=dict(D=17.0, EL=math.radians(13.5), HV=6.0, LOOK=.72)          # camera the page repeats: distance, elevation, height of the view at the look point
GY=-1.72; PR=3.9
POS=dict(rev=(-1.22,1.45), hea=(1.22,1.45), env=(-2.88,-.50), biz=(2.88,-.50)); LY=-1.50

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=8; c.diffuse_bounces=3; c.glossy_bounces=4; c.transmission_bounces=6; c.transparent_max_bounces=24; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6; c.use_adaptive_sampling=True; c.adaptive_threshold=.012
    s.render.film_transparent=True; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_mode='RGBA'; s.render.image_settings.color_depth='16'; s.render.use_persistent_data=True; s.render.threads_mode='AUTO'
    return s
def coll(n):
    c=bpy.data.collections.get(n)
    if not c: c=bpy.data.collections.new(n); bpy.context.scene.collection.children.link(c)
    return c
def add(me,mat,c,name='o',smooth=True,m=None):
    if not isinstance(me,bpy.types.Mesh): v,f=me; q=bpy.data.meshes.new(name); q.from_pydata(v,[],f); q.update(); me=q
    o=bpy.data.objects.new(name,me); coll(c).objects.link(o)
    if mat: me.materials.clear(); [me.materials.append(x) for x in (mat if isinstance(mat,list) else [mat])]
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if m is not None: o.matrix_world=m
    return o
def np_mesh(V,F,name='m',uv=None,mi=None):
    V=np.asarray(V,'f4'); F=np.asarray(F,'i4'); k=F.shape[1]; me=bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,k)); me.polygons.foreach_set('loop_total',np.full(len(F),k))
    if uv is not None: u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.asarray(uv,'f4')[F.ravel()].ravel())
    if mi is not None: me.polygons.foreach_set('material_index',np.asarray(mi,'i4'))
    me.update(calc_edges=True); me.validate(); return me
def lathe(p,n=192):
    a=np.linspace(0,2*np.pi,n,endpoint=False); p=np.asarray(p,'f4'); V=np.stack([np.outer(p[:,0],np.cos(a)),np.outer(p[:,0],np.sin(a)),np.repeat(p[:,1:2],n,1)],-1).reshape(-1,3); F=[]
    for i in range(len(p)-1):
        b=np.arange(n); c=(b+1)%n; F.append(np.stack([i*n+b,i*n+c,(i+1)*n+c,(i+1)*n+b],1))
    return np_mesh(V,np.concatenate(F),'lathe')
def puck(r,h,e,n=192,z=0):
    p=[[1e-4,z]]+[[r-e+math.cos(a)*e,z+e+math.sin(a)*e] for a in np.linspace(-math.pi/2,0,10)]+[[r-e+math.cos(a)*e,z+h-e+math.sin(a)*e] for a in np.linspace(0,math.pi/2,10)]+[[1e-4,z+h]]; return lathe(p,n)
def torus(R_,r,z=0,n=220,m=24): return lathe([[R_+math.cos(a)*r,z+math.sin(a)*r] for a in np.linspace(0,2*math.pi,m)],n)
def rbox(w,d,h,r,seg=5):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(w,d,h),verts=bm.verts); bmesh.ops.bevel(bm,geom=bm.edges[:]+bm.verts[:],offset=r,segments=seg,profile=.5,affect='EDGES'); me=bpy.data.meshes.new('rbox'); bm.to_mesh(me); bm.free(); return me
def boxes(L):   # many axis-aligned boxes: (cx,cy,cz,w,d,h)
    L=np.asarray(L,'f4'); s=np.array([[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],'f4')*.5; V=(L[:,None,:3]+s[None]*L[:,None,3:]).reshape(-1,3); f=np.array([[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]); return np_mesh(V,(f[None]+np.arange(len(L))[:,None,None]*8).reshape(-1,4),'boxes')
def text(s,font,size,depth,bevel,res=16):
    c=bpy.data.curves.new('t','FONT'); c.body=s; c.font=bpy.data.fonts.load(IN+font,check_existing=True); c.size=size; c.extrude=depth/2; c.bevel_depth=bevel; c.bevel_resolution=4; c.resolution_u=res; c.align_x='CENTER'; o=bpy.data.objects.new('t',c); bpy.context.scene.collection.objects.link(o); d=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(d)); bpy.data.objects.remove(o)
    v=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3); v[:,0]-=(v[:,0].min()+v[:,0].max())/2; v[:,1]-=(v[:,1].min()+v[:,1].max())/2; me.vertices.foreach_set('co',v.ravel()); me.update(); return me,(v.max(0)-v.min(0))

# ---------- materials ----------
def srgb(h): return tuple(((x/255/12.92) if x/255<=.04045 else ((x/255+.055)/1.055)**2.4) for x in ((h>>16)&255,(h>>8)&255,h&255))+(1,)
def mat(name,col,rough=.5,metal=0,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=srgb(col) if isinstance(col,int) else col; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for n,v in k.items(): b.inputs[n.replace('_',' ')].default_value=v
    return m
class N:   # tiny node helper
    def __init__(s,m): s.t=m.node_tree; s.b=s.t.nodes['Principled BSDF']
    def n(s,ty,**k):
        x=s.t.nodes.new(ty)
        for a,v in k.items():
            if a[0]=='_': x.inputs[a[1:].replace('_',' ')].default_value=v
            else: setattr(x,a,v)
        return x
    def l(s,a,b): s.t.links.new(a,b)
def ramp(x,L):
    r=x.color_ramp; r.interpolation='EASE'
    while len(r.elements)>1: r.elements.remove(r.elements[-1])
    r.elements[0].position=L[0][0]; r.elements[0].color=L[0][1]
    for p,c in L[1:]: r.elements.new(p).color=c
M={}
def materials():
    M['gold']=mat('gold',(1.0,.60,.17,1),.2,1); M['goldS']=mat('goldS',(1.0,.62,.20,1),.32,1); M['navy']=mat('navy',0x0d2a66,.22,.1,Coat_Weight=1,Coat_Roughness=.03); M['white']=mat('white',0xf6f8fb,.3,0,Coat_Weight=.6,Coat_Roughness=.05)
    # white marble, grey veins with thin gold threads
    m=M['marble']=mat('marble',0xf4f1ec,.1,0,Coat_Weight=.5,Coat_Roughness=.03,Subsurface_Weight=.04); q=N(m); tc=q.n('ShaderNodeTexCoord'); mp=q.n('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,.5); mp.inputs['Location'].default_value=(3.1,1.7,.4); q.l(tc.outputs['Object'],mp.inputs[0])
    def vein(sc,dist,det,w,loc):
        a=q.n('ShaderNodeMapping'); a.inputs['Location'].default_value=loc; q.l(mp.outputs[0],a.inputs[0]); nz=q.n('ShaderNodeTexNoise',_Scale=sc,_Detail=det,_Distortion=dist,_Roughness=.56); q.l(a.outputs[0],nz.inputs['Vector']); s=q.n('ShaderNodeMath',operation='SUBTRACT'); q.l(nz.outputs[0],s.inputs[0]); s.inputs[1].default_value=.5; b=q.n('ShaderNodeMath',operation='ABSOLUTE'); q.l(s.outputs[0],b.inputs[0]); r=q.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP'); q.l(b.outputs[0],r.inputs[0]); r.inputs[1].default_value=0; r.inputs[2].default_value=w; r.inputs[3].default_value=1; r.inputs[4].default_value=0; return r.outputs[0]
    big=vein(.42,1.5,9,.030,(0,0,0)); fine=vein(1.1,1.2,10,.014,(7,2,0)); soft=q.n('ShaderNodeTexNoise',_Scale=.5,_Detail=6,_Distortion=.8); q.l(mp.outputs[0],soft.inputs['Vector']); gate=q.n('ShaderNodeMapRange'); q.l(soft.outputs[0],gate.inputs[0]); gate.inputs[1].default_value=.42; gate.inputs[2].default_value=.62
    c0=q.n('ShaderNodeMix',data_type='RGBA'); c0.inputs[6].default_value=srgb(0xf6f3ee); c0.inputs[7].default_value=srgb(0xdfe0e4); q.l(gate.outputs[0],c0.inputs[0])
    def layer(prev,f,k,col):
        mu=q.n('ShaderNodeMath',operation='MULTIPLY'); q.l(f,mu.inputs[0]); mu.inputs[1].default_value=k; x=q.n('ShaderNodeMix',data_type='RGBA'); q.l(mu.outputs[0],x.inputs[0]); q.l(prev,x.inputs[6]); x.inputs[7].default_value=srgb(col); return x.outputs[2],mu.outputs[0]
    c1,_=layer(c0.outputs[2],big,.62,0x8d94a3); c2,_=layer(c1,fine,.4,0xa9adb8); gv=vein(.36,1.9,8,.007,(-4,5,1)); c3,gm=layer(c2,gv,.95,0xc98f2c); q.l(c3,q.b.inputs['Base Color']); q.l(gm,q.b.inputs['Metallic'])
    # dark blue polished stone for the ledge
    m=M['ledge']=mat('ledge',0x0a1c42,.09,0,Specular_IOR_Level=.6); q=N(m); tc=q.n('ShaderNodeTexCoord'); mp=q.n('ShaderNodeMapping'); q.l(tc.outputs['Object'],mp.inputs[0]); mp0=mp; mp=mp0; big=vein(.13,1.5,10,.0045,(1,4,0)); fine=vein(.40,1.2,10,.006,(9,1,0)); nb=q.n('ShaderNodeTexNoise',_Scale=.35,_Detail=8); q.l(mp.outputs[0],nb.inputs['Vector']); c0=q.n('ShaderNodeMix',data_type='RGBA'); q.l(nb.outputs[0],c0.inputs[0]); c0.inputs[6].default_value=srgb(0x081634); c0.inputs[7].default_value=srgb(0x123069); c1,_=layer(c0.outputs[2],fine,.28,0x4a68aa); c2,gm=layer(c1,big,.55,0xb98a3e); q.l(c2,q.b.inputs['Base Color']); q.l(gm,q.b.inputs['Metallic'])

# ---------- plate, stand, ledge ----------
def stage():
    g=M['gold']; add(lathe([[1e-4,0],[PR-.06,0],[PR-.03,-.004],[PR-.006,-.02],[PR,-.05],[PR,-.24],[PR-.02,-.27],[PR-.06,-.28],[1e-4,-.28]],320),M['marble'],'plate')
    add(torus(PR+.005,.058,-.145,320),g,'plate'); add(lathe([[1e-4,-.50],[.55,-.49],[.95,-.42],[2.7,-.29],[2.75,-.275],[1e-4,-.27]],240),M['goldS'],'plate')
    add(lathe([[PR-.24,.0005],[PR-.24,.004],[PR-.205,.004],[PR-.205,.0005]],320),g,'plate')
    b=.40; add(lathe([[math.cos(a)*b+1e-4,-.5-b+math.sin(a)*b] for a in np.linspace(-math.pi/2,math.pi/2,60)],128),g,'stand')
    z=GY; add(puck(1.5,.11,.05,220,z),M['navy'],'stand'); add(puck(1.22,.07,.03,220,z+.11),g,'stand'); add(lathe([[.98,z+.18],[.96,z+.21],[.62,z+.27],[.47,z+.34],[.44,z+.42],[.36,z+.44],[1e-4,z+.44]],160),M['navy'],'stand'); add(torus(.45,.03,z+.36,120),g,'stand')
    add(np_mesh([[-30,-14,GY],[30,-14,GY],[30,6.2,GY],[-30,6.2,GY]],[[0,1,2,3]]),M['ledge'],'ledge',smooth=False); o=add(boxes([[0,6.24,GY-.05,60,.09,.13]]),g,'ledge',smooth=False)
def coaster(c,r=.92):
    add(puck(r,.1,.035,220),M['navy'],c); add(torus(r-.004,.016,.05,240),M['gold'],c); add(lathe([[r-.1,.1005],[r-.1,.103],[r-.075,.103],[r-.075,.1005]],220),M['gold'],c)

def revenue():
    c='rev'; coaster(c); r,h=.215,.052; coin=mat('coin',(1.0,.57,.13,1),.17,1); n=N(coin)
    # one coin: reeded edge, raised rim, raised ฿
    A=np.linspace(0,2*np.pi,480,endpoint=False); re=r*(1-.012*(np.cos(A*120)>0)); prof=[(0,h*.40),(.80,h*.40),(.84,h*.5),(.95,h*.5),(.985,h*.44)]
    rings=[(p,z,False) for p,z in prof]+[(1,h*.38,True),(1,-h*.38,True)]+[(p,-z,False) for p,z in prof[::-1]]
    V=[];F=[];n_=len(A)
    for p,z,e in rings: rr=(re if e else np.full(n_,r*max(p,1e-3))); V.append(np.stack([rr*np.cos(A),rr*np.sin(A),np.full(n_,z)],1))
    for i in range(len(rings)-1): b=np.arange(n_); d=(b+1)%n_; F.append(np.stack([(i+1)*n_+b,(i+1)*n_+d,i*n_+d,i*n_+b],1))
    base=np_mesh(np.concatenate(V),np.concatenate(F),'coin'); t,_=text('฿','kanit-thai-700.ttf',.34,.012,.004,8); t2=t.copy(); t.transform(Matrix.Translation((0,0,h*.40+.002)))
    bm=bmesh.new(); bm.from_mesh(base); bm.from_mesh(t); 
    dots=[]
    for i in range(40): a=i/40*2*math.pi; bmesh.ops.create_uvsphere(bm,u_segments=8,v_segments=6,radius=.0042,matrix=Matrix.Translation((math.cos(a)*r*.735,math.sin(a)*r*.735,h*.40)))
    me=bpy.data.meshes.new('coinm'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.materials.append(coin)
    def put(x,y,z,rx=0,ry=0,rz=0): add(me,None,c,smooth=False,m=Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')@Matrix.Rotation(0 if abs(rx)>.8 else R.random()*6.28,4,'Z'))
    def st(x,y,n):
        for i in range(n): put(x+(R.random()-.5)*.022,y+(R.random()-.5)*.022,.1+h/2+i*h)
    st(-.50,.02,13); st(-.04,.22,24); st(.45,.14,18); st(-.27,-.36,7); st(.22,-.30,11); st(-.02,.62,15); st(.62,-.28,4); st(-.62,-.3,3)
    put(-.50,-.06,.1+13*h+.205,math.radians(80),0,.18); put(.22,-.66,.1+h/2); put(-.02,-.70,.1+h/2); put(.10,-.655,.1+h*1.55,math.radians(6),0,.2); put(-.40,-.72,.145,math.radians(8),0,.2)
    put(.47,-.60,.1+.19,math.radians(66),0,-.35)
def health():
    c='hea'; coaster(c); from skimage.measure import marching_cubes
    n=190; L=1.35; g=np.linspace(-L,L,n); X,Y,Z=np.meshgrid(g,g,g,indexing='ij'); Yd=Y*1.12; f=(X**2+2.0*Yd**2+Z**2-1)**3-X**2*Z**3-.09*Yd**2*Z**3
    v,fa,_,_=marching_cubes(np.cbrt(f),0,spacing=(2*L/(n-1),)*3); v=(v-L).astype('f8')
    def F(p): x,y,z=p[:,0],p[:,1]*1.12,p[:,2]; return (x*x+2*y*y+z*z-1)**3-x*x*z**3-.09*y*y*z**3
    for _ in range(12):
        h=1e-5; g0=F(v); gr=np.stack([(F(v+np.eye(3)[i]*h)-F(v-np.eye(3)[i]*h))/2/h for i in range(3)],1); st=(g0/np.maximum((gr**2).sum(1),1e-5))[:,None]*gr; v-=np.clip(st,-.01,.01)
    me=np_mesh(v*[.62,.62,.62],fa[:,::-1],'heart'); o=add(me,None,'heart','heart',m=Matrix.Translation((0,0,1.15)))
    s=o.modifiers.new('s','SMOOTH'); s.iterations=3; s.factor=.5
    red=mat('red',0xd3082b,.16,0,Coat_Weight=1,Coat_Roughness=.02,Subsurface_Weight=.12,Subsurface_Scale=.08); red.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value=(1,.12,.1); me.materials.append(red); o['beat']=1
    ys=v[(np.abs(v[:,0])<.03)&(np.abs(v[:,2]-.1)<.05)][:,1].min()*.62; 
    cu=bpy.data.curves.new('x','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=.045; cu.bevel_depth=.022; cu.bevel_resolution=6; a,b=.21,.068; P=[(-b,-a),(b,-a),(b,-b),(a,-b),(a,b),(b,b),(b,a),(-b,a),(-b,b),(-a,b),(-a,-b),(-b,-b)]; sp=cu.splines.new('POLY'); sp.points.add(len(P)-1); sp.use_cyclic_u=True
    for i,(px,pz) in enumerate(P): sp.points[i].co=(px,pz,0,1)
    ob=bpy.data.objects.new('x',cu); bpy.context.scene.collection.objects.link(ob); mx=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob); x=add(mx,M['white'],'heart','cross',smooth=False,m=Matrix.Translation((0,ys-.005,1.22))@Matrix.Rotation(math.pi/2,4,'X')); x['beat']=1
    add(lathe([[1e-4,.1],[.36,.1],[.35,.13],[.30,.155],[.10,.19],[.045,.26],[.036,.40],[.05,.47],[.085,.53],[.05,.56],[1e-4,.56]],128),M['gold'],c)
def leafmat(name,png,tint,trans=.45):
    m=bpy.data.materials.new(name); m.use_nodes=True; q=N(m); im=q.n('ShaderNodeTexImage',image=bpy.data.images.load(IN+png)); hs=q.n('ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); hs.inputs[0].default_value=1; q.l(im.outputs[0],hs.inputs[6]); g=q.n('ShaderNodeNewGeometry'); cr=q.n('ShaderNodeValToRGB'); ramp(cr,[(0,tint[0]),(.5,tint[1]),(1,tint[2])]); q.l(g.outputs['Random Per Island'],cr.inputs[0]); q.l(cr.outputs[0],hs.inputs[7]); q.l(hs.outputs[2],q.b.inputs['Base Color']); q.b.inputs['Roughness'].default_value=.42
    tr=q.n('ShaderNodeBsdfTranslucent'); q.l(hs.outputs[2],tr.inputs[0]); mx=q.n('ShaderNodeMixShader'); mx.inputs[0].default_value=trans; q.l(q.b.outputs[0],mx.inputs[1]); q.l(tr.outputs[0],mx.inputs[2]); tp=q.n('ShaderNodeBsdfTransparent'); cut=q.n('ShaderNodeMath',operation='GREATER_THAN'); q.l(im.outputs[1],cut.inputs[0]); cut.inputs[1].default_value=.45; m2=q.n('ShaderNodeMixShader'); q.l(cut.outputs[0],m2.inputs[0]); q.l(tp.outputs[0],m2.inputs[1]); q.l(mx.outputs[0],m2.inputs[2]); q.l(m2.outputs[0],q.t.nodes['Material Output'].inputs[0]); return m
def tree(npz,H,x,y,z,rz,lm,c):
    d=np.load(IN+npz+'.npz'); k=H/max(d['bp'][:,1].max(),d['lp'][:,1].max()); T=lambda p:np.stack([p[:,0],-p[:,2],p[:,1]],1)*k; bk=bpy.data.materials.new('bark'); bk.use_nodes=True; q=N(bk); im=q.n('ShaderNodeTexImage',image=bpy.data.images.load(IN+npz+'-bark.png')); nm=q.n('ShaderNodeTexImage',image=bpy.data.images.load(IN+npz+'-barkN.png')); nm.image.colorspace_settings.name='Non-Color' if 'Non-Color' in [i.name for i in nm.image.colorspace_settings.bl_rna.properties['name'].enum_items] else nm.image.colorspace_settings.name; q.l(im.outputs[0],q.b.inputs['Base Color']); nn=q.n('ShaderNodeNormalMap'); q.l(nm.outputs[0],nn.inputs[1]); q.l(nn.outputs[0],q.b.inputs['Normal']); q.b.inputs['Roughness'].default_value=.85
    mw=Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z'); add(np_mesh(T(d['bp']),d['bi'],'br',d['bu']),bk,c,m=mw); add(np_mesh(T(d['lp']),d['li'],'lv',d['lu']),lm,c,smooth=False,m=mw)
def blades(n,r,zf,c,hh=(.05,.11),avoid=()):
    a=NR.random(n)*2*np.pi; q=np.sqrt(NR.random(n))*r; x,y=np.cos(a)*q,np.sin(a)*q; ok=np.ones(n,bool)
    for ax,ay,ar in avoid: ok&=(x-ax)**2+(y-ay)**2>ar**2
    x,y=x[ok],y[ok]; n=len(x); h=hh[0]+NR.random(n)*(hh[1]-hh[0]); th=NR.random(n)*2*np.pi; w=.0052+NR.random(n)*.003; lean=(NR.random((n,2))-.5)*.07; z=zf(x,y); P=[]
    for t,k in ((0,1),(.45,.8),(.8,.45),(1,.04)):
        cx,cy=x+lean[:,0]*t*t,y+lean[:,1]*t*t
        for s in (-1,1): P.append(np.stack([cx+np.cos(th)*w*k*s,cy+np.sin(th)*w*k*s,z+h*t],1))
    V=np.stack(P,1).reshape(-1,3); f=np.array([[0,1,3,2],[2,3,5,4],[4,5,7,6]]); F=(f[None]+np.arange(n)[:,None,None]*8).reshape(-1,4)
    m=mat('grass',0x4f8f2a,.5); g=N(m); ge=g.n('ShaderNodeNewGeometry'); cr=g.n('ShaderNodeValToRGB'); ramp(cr,[(0,srgb(0x3f8a22)),(.55,srgb(0x72b834)),(1,srgb(0xb6dc56))]); g.l(ge.outputs['Random Per Island'],cr.inputs[0]); g.l(cr.outputs[0],g.b.inputs['Base Color']); tr=g.n('ShaderNodeBsdfTranslucent'); g.l(cr.outputs[0],tr.inputs[0]); mx=g.n('ShaderNodeMixShader'); mx.inputs[0].default_value=.4; g.l(g.b.outputs[0],mx.inputs[1]); g.l(tr.outputs[0],mx.inputs[2]); g.l(mx.outputs[0],g.t.nodes['Material Output'].inputs[0]); return add(np_mesh(V,F,'gr'),m,c)
def rotor(c,m):   # three tapered, twisted blades around +y axis
    V=[];F=[]; ns=26
    for k in range(3):
        a=k*2*math.pi/3
        for i in range(ns):
            t=i/(ns-1); s=.05+t*.80; ch=(.050+.055*math.sin(min(1,t/.22)*math.pi/2))*(1-t)**.62+.006; th=ch*.16+.002; tw=.55*(1-t)**2+.04
            for j in range(12):
                b=j/12*2*math.pi; px=math.cos(b)*ch*.5-ch*.12; py=math.sin(b)*th*(1+.35*math.cos(b)); qx=px*math.cos(tw)-py*math.sin(tw); qy=px*math.sin(tw)+py*math.cos(tw); V.append((qx*math.cos(a)+s*math.sin(a),qy,-qx*math.sin(a)+s*math.cos(a)))
        o=k*ns*12
        for i in range(ns-1):
            for j in range(12): j2=(j+1)%12; F.append((o+i*12+j,o+i*12+j2,o+(i+1)*12+j2,o+(i+1)*12+j))
    q=add(np_mesh(V,F,'rotor'),M['white'],c,'blades',m=m); h=add(lathe([[1e-4,-.075],[.035,-.06],[.052,-.02],[.055,.03],[1e-4,.03]],48),M['white'],c,'hub',m=m@Matrix.Rotation(-math.pi/2,4,'X')); return q,h
HUB=(-.50,.30-.13,2.18)
def environment():
    c='env'; coaster(c); H=lambda x,y:.1+.20*np.sqrt(np.clip(1-(np.hypot(x,y)/.86)**2,0,1)); soil=mat('soil',0x3f5b24,.9); add(lathe([[1e-4,.30]]+[[.855*math.sin(a),.1+.2*math.cos(a)] for a in np.linspace(.03,math.pi/2,24)],96),soil,c); blades(9000,.845,H,c)
    lm=leafmat('leafA','oak-leaf.png',[(1.25,1.9,.55,1),(1.7,2.5,.75,1),(2.6,2.9,.95,1)]); lb=leafmat('leafB','ash-leaf.png',[(1.2,1.9,.6,1),(1.6,2.4,.8,1),(2.2,2.7,.95,1)]); tree('oak',1.98,.20,.10,.26,.6,lm,c); tree('ash',1.16,-.34,-.30,.24,2.2,lb,c); tree('oak',.74,.50,-.42,.20,3.4,lm,c)
    w=M['white']; x,y,_=HUB; add(lathe([[1e-4,.2],[.042,.2],[.020,2.14],[1e-4,2.14]],64),w,'mast',m=Matrix.Translation((x,.30,0))); add(rbox(.095,.27,.10,.04,5),w,'mast',m=Matrix.Translation((x,.30,2.18))); rotor('rotor',Matrix.Translation(HUB))
    # flowers
    fl=[mat('f1',0xffffff,.6),mat('f2',0xffd23d,.6),mat('f3',0xff8fa8,.6)]
    for i in range(34):
        a=R.random()*6.28; q=math.sqrt(R.random())*.74; x,y=math.cos(a)*q,math.sin(a)*q; z=float(H(np.array(x),np.array(y)))+.095+R.random()*.03; s=.019+R.random()*.010; f=fl[i%3]
        me=np_mesh(np.array([[0,0,0]]+[[math.cos(k*2*math.pi/10)*s*(1.5 if k%2 else .7),math.sin(k*2*math.pi/10)*s*(1.5 if k%2 else .7),s*.35] for k in range(10)]),np.array([[0,1+k,1+(k+1)%10] for k in range(10)])); add(me,f,c,m=Matrix.Translation((x,y,z))@Matrix.Rotation(-.5,4,'X'))
def business():
    c='biz'; coaster(c); conc=mat('conc',0xb9bec6,.7); add(puck(.80,.035,.012,160,.1),conc,c); roof=mat('roof',0xdfe3e8,.6); alu=mat('alu',0xd7dde4,.28,.9); dark=mat('dark',0x20262f,.5)
    def glass(name,col,tone):
        m=mat(name,col,.045,.0,Specular_IOR_Level=1.0,Coat_Weight=1,Coat_Roughness=.01); q=N(m); at=q.n('ShaderNodeAttribute',attribute_name='cell'); mx=q.n('ShaderNodeMix',data_type='RGBA'); mx.inputs[6].default_value=srgb(col); mx.inputs[7].default_value=srgb(tone); q.l(at.outputs['Fac'],mx.inputs[0]); q.l(mx.outputs[2],q.b.inputs['Base Color']); at2=q.n('ShaderNodeAttribute',attribute_name='lit'); cr=q.n('ShaderNodeValToRGB'); ramp(cr,[(0,(1,.62,.25,1)),(.5,(1,.74,.42,1)),(1,(1,.9,.72,1))]); q.l(at.outputs['Fac'],cr.inputs[0]); q.l(cr.outputs[0],q.b.inputs['Emission Color']); mu=q.n('ShaderNodeMath',operation='MULTIPLY',name='LIT'); q.l(at2.outputs['Fac'],mu.inputs[0]); mu.inputs[1].default_value=.0; q.l(mu.outputs[0],q.b.inputs['Emission Strength']); return m
    G=[glass('g1',0x0d3a6e,0x1c6bb0),glass('g2',0x0b5a7a,0x2596c4),glass('g3',0x24364d,0x5a7a9c),glass('g4',0x7a4a16,0xc98a3a)]
    def tower(x,y,w,d,h,g,nx,ny,nf,z0=.135,style=0,rz=0):
        mw=Matrix.Translation((x,y,z0))@Matrix.Rotation(rz,4,'Z'); fh=h/nf; V=[];F=[];cell=[];lit=[]
        def wall(p0,ux,n,L):
            for i in range(n):
                for j in range(nf):
                    k=len(V); a=np.array(p0)+np.array(ux)*(L*i/n); b=np.array(p0)+np.array(ux)*(L*(i+1)/n); V.extend([(*a,j*fh),(*b,j*fh),(*b,(j+1)*fh),(*a,(j+1)*fh)]); F.append((k,k+1,k+2,k+3)); cell.append(R.random()); lit.append(1. if R.random()<.36 else 0.)
        wall((-w/2,-d/2),(1,0),nx,w); wall((w/2,-d/2),(0,1),ny,d); wall((w/2,d/2),(-1,0),nx,w); wall((-w/2,d/2),(0,-1),ny,d)
        me=np_mesh(V,F,'tw'); 
        for nme,v in (('cell',cell),('lit',lit)): at=me.attributes.new(nme,'FLOAT','FACE'); at.data.foreach_set('value',np.array(v,'f4'))
        add(me,G[g],c,smooth=False,m=mw); L=[]; t=.0075
        for j in range(nf+1): L.append((0,0,j*fh,w+t*2.2,d+t*2.2,fh*(.20 if style==1 else .10)))
        if style!=1:
            for i in range(nx+1): xx=-w/2+w*i/nx; L+= [(xx,-d/2-t*.6,h/2,t*.62,t*1.6,h),(xx,d/2+t*.6,h/2,t*.62,t*1.6,h)]
            for i in range(ny+1): yy=-d/2+d*i/ny; L+= [(w/2+t*.6,yy,h/2,t*1.6,t*.62,h),(-w/2-t*.6,yy,h/2,t*1.6,t*.62,h)]
        add(boxes(L),alu if style==0 else roof,c,smooth=False,m=mw); add(boxes([(0,0,h+.012,w*.98,d*.98,.024),(0,0,h+.045,w*.55,d*.55,.07),(w*.2,d*.16,h+.05,w*.16,d*.2,.09)]),roof,c,smooth=False,m=mw)
        return mw
    tower(.10,.12,.36,.36,1.72,0,8,8,28); tower(.10,.12,.25,.25,.34,0,6,6,6,z0=1.87)            # tall tower with a set-back crown
    add(lathe([[1e-4,0],[.013,0],[.003,.40],[1e-4,.41]],16),M['gold'],c,m=Matrix.Translation((.10,.12,2.26)))
    tower(-.33,.22,.32,.32,1.30,1,7,7,22,style=1); tower(.50,.14,.26,.30,1.06,2,6,7,18); tower(-.50,-.20,.25,.25,.74,2,6,6,12); tower(.36,-.32,.34,.24,.62,1,8,5,10); tower(-.10,-.36,.30,.22,.42,3,7,5,7,style=1)
    lm=leafmat('leafC','ash-leaf.png',[(1.2,1.9,.6,1),(1.6,2.4,.8,1),(2.2,2.7,.95,1)]); 
    for x,y,h in ((-.32,-.58,.24),(.12,-.62,.27),(.55,-.50,.22),(-.66,.10,.24),(.70,-.12,.24)): tree('ash',h,x,y,.13,R.random()*6,lm,c)
def letters(yaw=None):
    W=dict(BA=.94,LA=.94,N=.61,C=.61,E=.61); COL=dict(BA=0x18963f,LA=0x1c4796,N=0x74818d,C=0xff6a00,E=0x1a9ff0); gap=.06; tot=sum(W.values())+gap*4; X=-tot/2; out={}
    lw=mat('lw',0xffffff,.28,0,Coat_Weight=.6,Coat_Roughness=.04)
    for k,w in W.items():
        x=X+w/2; X+=w+gap; H=.84; c='L'+k; mw=Matrix.Translation((x,LY,0))@Matrix.Rotation(math.radians(yaw or 0),4,'Z'); add(rbox(w,.58,H,.07,8),mat('b'+k,COL[k],.2,0,Coat_Weight=1,Coat_Roughness=.02),c,m=mw@Matrix.Translation((0,0,H/2+.002)))
        t,sz=text(k,'kanit-latin-800.ttf',.88 if len(k)>1 else 1.06,.05,.010); add(t,lw,c,m=mw@Matrix.Translation((0,-.29-.012,H/2))@Matrix.Rotation(math.pi/2,4,'X')); out[k]=(x,w)
    return out
def place():
    for k,(x,y) in POS.items():
        for n in {'env':['env','mast','rotor'],'hea':['hea','heart']}.get(k,[k]):
            for o in coll(n).objects: o.matrix_world=Matrix.Translation((x,y,0))@Matrix.Rotation({'rev':.0,'hea':-.10,'env':.0,'biz':-.30}[k],4,'Z')@o.matrix_world

# ---------- light & camera ----------
def light(sun=1.0):
    s=bpy.context.scene; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; t=w.node_tree; a=np.load(IN+'sunrise.npy'); a=np.minimum(a,60); im=bpy.data.images.new('env',a.shape[1],a.shape[0],float_buffer=True); px=np.ones((*a.shape[:2],4),'f4'); px[...,:3]=a; im.pixels.foreach_set(px.ravel()); im.pack(); e=t.nodes.new('ShaderNodeTexEnvironment'); e.image=im; tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(ENVROT)); t.links.new(tc.outputs['Generated'],mp.inputs[0]); t.links.new(mp.outputs[0],e.inputs[0]); b=t.nodes['Background']; t.links.new(e.outputs[0],b.inputs[0]); b.inputs[1].default_value=.55*sun
    def area(n,loc,size,pw,col,to=(0,0,.5)):
        l=bpy.data.lights.new(n,'AREA'); l.shape='RECTANGLE'; l.size,l.size_y=size; l.energy=pw; l.color=col; o=bpy.data.objects.new(n,l); coll('light').objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
    area('key',(-6.5,-8,8.5),(4,4),1500,(1,.95,.88)); area('top',(0,1,9),(9,3),620,(1,.97,.94)); area('rimR',(7.5,7,4.2),(2.2,5),1500,(1,.62,.30),(0,0,1)); area('rimL',(-8,7,4.5),(2,5),620,(1,.74,.48),(0,0,1)); area('fill',(6.5,-9,3.5),(5,3.5),330,(.80,.90,1))
ENVROT=200
def camera(ppu,W=10.4,H=6.0):
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); c.sensor_fit='VERTICAL'; c.sensor_height=24; c.lens=12/math.tan(math.atan(CAM['HV']/2/CAM['D'])); o=bpy.data.objects.new('cam',c); s.collection.objects.link(o); D,e=CAM['D'],CAM['EL']; o.location=(0,-D*math.cos(e),CAM['LOOK']+D*math.sin(e)); o.rotation_euler=(math.pi/2-e,0,0); s.camera=o; c.clip_end=200; s.render.resolution_y=round(CAM['HV']*ppu); s.render.resolution_x=round(W*ppu); return o
def proj(x,y,z,ppu,W):   # world -> pixel (top-left origin), same maths as the page
    D,e=CAM['D'],CAM['EL']; z-=CAM['LOOK']; cy=y*math.sin(e)+z*math.cos(e); dz=D+y*math.cos(e)-z*math.sin(e); k=D/dz; return (W/2+x*k)*ppu,(CAM['HV']/2-cy*k)*ppu
