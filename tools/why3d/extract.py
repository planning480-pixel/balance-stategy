# Reads the FPO revenue workbook (FIT_D101, annual sheet) and writes the excise-only figures the game uses. Unit: million baht, fiscal years.
import openpyxl, json, sys
ws=openpyxl.load_workbook(sys.argv[1],data_only=True).worksheets[0]
C={ws.cell(3,c).value:c for c in range(2,40)}
ROW={'total':16,'oil':17,'tob':18,'liq':19,'beer':20,'car':21,'drink':22,'gdp':69}
want={16:'กรมสรรพสามิต',17:'ภาษีน้ำมันฯ',18:'ภาษียาสูบ',19:'ภาษีสุราฯ',20:'ภาษีเบียร์',21:'ภาษีรถยนต์',22:'ภาษีเครื่องดื่ม',69:'GDP (ปีงบประมาณ)'}
for r,n in want.items(): assert ws.cell(r,1).value.strip()==n,(r,ws.cell(r,1).value)
D={y:{k:ws.cell(r,C[y]).value for k,r in ROW.items()} for y in range(2559,2570)}
json.dump({str(y):{k:round(v) for k,v in d.items()} for y,d in D.items()},open('data.json','w'))
g=lambda y:(D[y]['oil'],D[y]['car'],D[y]['tob'],D[y]['total']-D[y]['oil']-D[y]['car']-D[y]['tob'])
for y in D: print(y,round(D[y]['total']),[round(v) for v in g(y)],'non-oil',round(D[y]['total']-D[y]['oil']))
yo=lambda f,y:(f(y)/f(y-1)-1)*100
for n,i in (('oil',0),('car',1),('tob',2),('others',3)):
    s=[(round(yo(lambda y:g(y)[i],y),1),y) for y in range(2560,2570)]; print(n,'min',min(s),'max',max(s),'cagr62-69',round(((g(2569)[i]/g(2562)[i])**(1/7)-1)*100,2))
no=lambda y:D[y]['total']-D[y]['oil']; s=[(round(yo(no,y),1),y) for y in range(2560,2570)]; print('non-oil yoy',s)
a,b=D[2562],D[2569]; p=lambda x,y:round((y/x-1)*100,1)
print('62->69',{k:p(a[k],b[k]) for k in ROW},'non-oil',p(no(2562),no(2569)),'oil share',round(a['oil']/a['total']*100,1),round(b['oil']/b['total']*100,1),'ex/gdp',round(a['total']/a['gdp']*100,2),round(b['total']/b['gdp']*100,2))
print('66->69 total',round(b['total']-D[2566]['total']),'oil',round(b['oil']-D[2566]['oil']),'rest',round(no(2569)-no(2566)))
print('max total year since 2533',max((ws.cell(16,c).value,y) for y,c in C.items()))
base=[v for v in g(2569)]; r=(3.0,-10.5,-4.0,1.7); sim=sum(v*(1+q/100) for v,q in zip(base,r)); print('sim',round(sim),'short',round(611220-sim),'growth',round((sim/b['total']-1)*100,2),'oil alone needs',round(((611220-sum(v*(1+q/100) for v,q in list(zip(base,r))[1:]))/base[0]-1)*100,1),'rest needs if oil flat',round(((611220-base[0])/no(2569)-1)*100,1))
