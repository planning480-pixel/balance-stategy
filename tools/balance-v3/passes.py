# renders every layer of the picture to out/exr/*.exr and writes out/layers.json (rectangles in canvas pixels)
import sys,time,json,os; sys.path.insert(0,'/home/claude/b3')
from scene import *
PPU=int(os.environ.get('PPU',250)); K=float(os.environ.get('K',1)); only=sys.argv[1:]; OUT='/home/claude/b3/out/exr/'; os.makedirs(OUT,exist_ok=True); W=10.4
s=reset(); materials(); stage(); revenue(); health(); environment(); business(); L=letters(); place(); light(); cam=camera(PPU); ALL=['plate','stand','ledge','rev','hea','heart','env','mast','rotor','biz']+['L'+k for k in L]
J='/home/claude/b3/out/layers.json'; meta=json.load(open(J)) if os.path.exists(J) else {}; meta.update(ppu=PPU,W=W,cam=CAM,PR=PR,GY=GY,LY=LY,pos=POS,letters=L,hub=[POS['env'][0]+HUB[0],POS['env'][1]+HUB[1],HUB[2]])
def vis(show,ghost=()):    # show: seen by the camera; ghost: only as light, shadow and reflection
    for n in ALL:
        for o in coll(n).objects: o.hide_render=n not in show and n not in ghost; o.visible_camera=n in show
def bounds(names,ppu,w,m=.05):
    lo=np.array([1e9,1e9]); hi=-lo
    for n in names:
        for o in coll(n).objects:
            v=np.empty(len(o.data.vertices)*3,'f4'); o.data.vertices.foreach_get('co',v); v=np.c_[v.reshape(-1,3),np.ones(len(v)//3)]@np.array(o.matrix_world).T; x,y=proj(v[:,0],v[:,1],v[:,2],ppu,w); lo=np.minimum(lo,[x.min(),y.min()]); hi=np.maximum(hi,[x.max(),y.max()])
    return [lo[0]-m*ppu,lo[1]-m*ppu,hi[0]+m*ppu,hi[1]+m*ppu]
def shot(name,rect,spp,ppu=PPU,w=W):
    r=s.render; H=round(CAM['HV']*ppu); Wp=round(w*ppu); r.resolution_x,r.resolution_y=Wp,H; x0,y0,x1,y1=[int(round(q)) for q in (max(0,rect[0]),max(0,rect[1]),min(Wp,rect[2]),min(H,rect[3]))]
    r.use_border=True; r.use_crop_to_border=True; e=1e-4; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=(x0+e)/Wp,(x1+e)/Wp,1-(y1-e)/H,1-(y0-e)/H
    s.cycles.samples=max(4,round(spp*K)); r.filepath=OUT+name+'.exr'; t=time.time(); bpy.ops.render.render(write_still=True); meta.setdefault('rect',{})[name]=[x0,y0,x1-x0,y1-y0,ppu,w]; json.dump(meta,open(J,'w')); print('PASS',name,x1-x0,y1-y0,round(time.time()-t,1),flush=True)
go=lambda n: not only or any(n.startswith(o) for o in only)
if go('plate'): vis(['plate'],['ledge']); shot('plate',bounds(['plate'],PPU,W),80)
for n,sh in (('rev',['rev']),('hea',['hea']),('heart',['heart']),('env',['env']),('mast',['mast']),('rotor',['rotor']),('biz',['biz'])):
    if go(n):
        gh={'hea':['heart'],'heart':['hea'],'env':['mast'],'mast':['env']}.get(n,[]); vis(sh,['plate']+gh)
        if n=='rotor': x,y=proj(*meta['hub'],PPU,W); q=.93*PPU; b=[x-q,y-q,x+q,y+q]
        else: b=bounds(sh,PPU,W)
        shot(n,b,72)
if go('lit'):
    vis(['biz']); w=bpy.data.worlds['w'].node_tree.nodes['Background'].inputs[1]; w0=w.default_value; w.default_value=0
    for o in coll('light').objects: o.hide_render=True
    for m in bpy.data.materials:
        n=m.node_tree and m.node_tree.nodes.get('LIT')
        if n: n.inputs[1].default_value=1.6
    shot('lit',bounds(['biz'],PPU,W),40); w.default_value=w0
    for o in coll('light').objects: o.hide_render=False
    for m in bpy.data.materials:
        n=m.node_tree and m.node_tree.nodes.get('LIT')
        if n: n.inputs[1].default_value=0
if go('shadow'):
    h=PPU/2; b=bounds(['plate'],h,W); vis(['plate'],['ledge']); shot('shadow0',b,110,h)
    for n,g in (('rev',['rev']),('hea',['hea','heart']),('env',['env','mast']),('biz',['biz'])): vis(['plate'],['ledge']+g); shot('shadow_'+n,b,110,h)
    for k in L:
        x,wd=L[k]; q=[proj(x+a*(wd/2+.55),LY+c,0,h,W) for a in (-1,1) for c in (-1.6,.9)]; bb=[min(i[0] for i in q),min(i[1] for i in q),max(i[0] for i in q),max(i[1] for i in q)]; vis(['plate'],['ledge','L'+k]); shot('shadow_L'+k,bb,110,h)
if go('floor'):
    for n in ('rimR','rimL','fill','key'): bpy.data.objects[n].visible_glossy=False
    vis(['ledge'],['plate','stand']); w=20.0; h=160; y=proj(0,6.24,GY+.1,h,w)[1]; shot('floor',[0,y-14,w*h,CAM['HV']*h],70,h,w)
    vis(['stand'],['plate','ledge']); l=bpy.data.lights.new('under','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=7,1.2; l.energy=520; l.color=(1,.93,.82); uo=bpy.data.objects.new('under',l); coll('light').objects.link(uo); uo.location=(0,-7.5,-.35); uo.rotation_euler=(Vector((0,0,-1.45))-Vector(uo.location)).to_track_quat('-Z','Y').to_euler()
    for n in ('rimR','rimL','fill','key'): bpy.data.objects[n].visible_glossy=True
    shot('stand',bounds(['stand'],PPU,W),72); bpy.data.objects.remove(uo)
if go('L'):
    for i,a in enumerate(range(-24,25,6)):
        for k in L:
            for o in list(coll('L'+k).objects): bpy.data.objects.remove(o)
        letters(a)
        for k in L:
            vis(['L'+k],['plate']); x,wd=L[k]; q=[proj(x+sx*(wd/2+.17),LY+sy*.45,z,PPU,W) for sx in (-1,1) for sy in (-1,1) for z in (-.02,.90)]; shot(f'L{k}_{i}',[min(p[0] for p in q),min(p[1] for p in q),max(p[0] for p in q),max(p[1] for p in q)],44)
print('ALL DONE',flush=True)
