import asyncio,base64,io,numpy as np
from PIL import Image
from playwright.async_api import async_playwright
D='/home/claude/b3/in/'
import os; os.makedirs(D,exist_ok=True)
F=lambda s,t:np.frombuffer(base64.b64decode(s),t)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader']); pg=await b.new_page(); pg.on('pageerror',lambda e:print('E',e))
    await pg.goto('http://localhost:8766/dump.html'); await pg.wait_for_function('window.ok',timeout=60000)
    for n in ['sunrise','dawn']:
      e=await pg.evaluate(f"env('{n}')"); a=F(e['d'],'f4').reshape(e['h'],e['w'],e['ch']); np.save(D+n+'.npy',a[...,:3]); print(n,a.shape,a.max())
    for name,preset,o in [('oak',"'Oak Medium'",dict(seed=11,leaves=1.6,size=1.0)),('ash',"'Ash Medium'",dict(seed=5,leaves=1.5,size=1.0)),('asp',"'Aspen Medium'",dict(seed=3,leaves=1.5,size=1.0))]:
      try:
        import json; t=await pg.evaluate(f'tree({preset},{json.dumps(o)})')
      except Exception as e: print(name,str(e)[:200]); continue
      z={}
      for k in 'bl': z[k+'p']=F(t[k]['p'],'f4').reshape(-1,3); z[k+'n']=F(t[k]['n'],'f4').reshape(-1,3); z[k+'u']=F(t[k]['u'],'f4').reshape(-1,2); z[k+'i']=F(t[k]['i'],'u4').reshape(-1,3)
      np.savez(D+name+'.npz',**z); print(name,{k:v.shape for k,v in z.items()},z['bp'].min(0),z['bp'].max(0))
      for k in ['leaf','bark','barkN']:
        if t[k]: im=Image.open(io.BytesIO(base64.b64decode(t[k].split(',')[1]))); im.save(D+f'{name}-{k}.png'); print(k,im.size,im.mode)
    await b.close()
asyncio.run(main())
