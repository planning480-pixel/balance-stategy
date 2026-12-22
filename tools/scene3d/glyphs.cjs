const ot=require('opentype.js'),fs=require('fs');
const b=fs.readFileSync('node_modules/@fontsource/kanit/files/kanit-latin-700-normal.woff');
const f=ot.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),o={};
for(const t of ['BA','LA','N','C','E']){const p=f.getPath(t,0,0,1),bb=p.getBoundingBox(),r=x=>+x.toFixed(4);
 o[t]={w:r(bb.x2-bb.x1),h:r(bb.y2-bb.y1),cx:r((bb.x1+bb.x2)/2),cy:r(-(bb.y1+bb.y2)/2),c:p.commands.map(c=>[c.type,...['x1','y1','x2','y2','x','y'].filter(k=>k in c).map(k=>r(k[0]=='y'?-c[k]:c[k]))])}}
fs.writeFileSync('glyphs.json',JSON.stringify(o));console.log(Object.entries(o).map(([k,v])=>k+' '+v.w+'x'+v.h+' '+v.c.length));
