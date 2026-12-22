import asyncio,base64,struct,io,sys,numpy as np
from PIL import Image
from playwright.async_api import async_playwright
D='/home/claude/site/assets/scene/'
dec=lambda u: Image.open(io.BytesIO(base64.b64decode(u.split(',')[1])))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader']); pg=await b.new_page(); pg.on('pageerror',lambda e:print(e)); pg.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
    await pg.goto('http://localhost:8766/bake.html')
    e=await pg.evaluate('env()'); im=dec(e['png']).convert('RGB'); print('env',e['w'],e['h'],e['mx']); pass
    for name,args in [('t1',"'Oak Small',1.7,1.35,11"),('t2',"'Ash Small',1.3,1.35,5")]:
      t=await pg.evaluate(f'tree({args})'); 
      bv=t['bx']; print(name,bv,{k:(len(t[k]['p'])//3,len(t[k]['i'])//3) for k in 'bl'})
      lo=np.minimum(bv['branchesMesh'][0],bv['leavesMesh'][0]);hi=np.maximum(bv['branchesMesh'][1],bv['leavesMesh'][1]); s=float((hi-lo).max())
      out=b''
      for k in 'bl':
        g=t[k]; P=np.array(g['p'],'f4').reshape(-1,3); N=np.array(g['n'],'f4').reshape(-1,3); U=np.array(g['u'],'f4').reshape(-1,2); I=np.array(g['i'],'u4')
        assert len(P)<65536
        um=max(1,float(np.abs(U).max()))
        out+=struct.pack('<IIf',len(P),len(I),um)+np.round((P-[0,lo[1],0])/s*32000).astype('<i2').tobytes()+np.round(U/um*32000).astype('<i2').tobytes()+np.round(np.clip(N,-1,1)*127).astype('i1').tobytes()+I.astype('<u2').tobytes()
        if len(out)%4: out+=b'\0'*(4-len(out)%4)
      open(D+name+'.bin','wb').write(out); print(name,len(out)//1024,'KB')
      if t['leaf']: dec(t['leaf']).save(D+name+'-leaf.webp',quality=85)
      if name=='t1' and t['bark']: dec(t['bark']).convert('RGB').resize((256,256)).save(D+'bark.jpg',quality=80)
    await b.close()
asyncio.run(main())
