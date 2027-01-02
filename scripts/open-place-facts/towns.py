import pyarrow.parquet as pq,json,numpy as np,collections,re
T=pq.read_table('places.parquet',columns=['addresses','bbox','confidence'])
src=open(__file__.replace('towns.py','build.py')).read();i=src.index('BAD=re');j=src.index('DROP_IN=');exec(src[i:j])
la=[];ln=[];ci=[]
for a,b in zip(T['addresses'].to_pylist(),T['bbox'].to_pylist()):
    if not a or a[0].get('region') not in('FL','US-FL') or not a[0].get('locality') or not a[0].get('postcode'): continue
    c=city(a[0])
    if c: la.append((b['ymin']+b['ymax'])/2);ln.append((b['xmin']+b['xmax'])/2);ci.append(c)
la=np.array(la);ln=np.array(ln);o=np.argsort(la);la=la[o];ln=ln[o];ci=[ci[k] for k in o]
import math
out={}
M=json.load(open('open-place-facts.json'))['places']
for l in open('inventory.psv'):
    f=l.rstrip('\n').split('~')
    if not(24.3<float(f[2])<31.1 and -87.7<float(f[3])<-79.8): continue
    if f[7] or f[8] or (len(M.get(f[0],[]))>1 and M[f[0]][1]): continue
    x,y=float(f[3]),float(f[2]);lo,hi=np.searchsorted(la,[y-.03,y+.03])
    d=np.hypot((la[lo:hi]-y)*111.3,(ln[lo:hi]-x)*111.3*math.cos(math.radians(y)))
    k=np.argsort(d)[:9];k=[q for q in k if d[q]<2.5]
    if len(k)<4: continue
    c,n=collections.Counter(ci[lo+q] for q in k).most_common(1)[0]
    if n>=len(k)*.6: out[f[0]]=c
json.dump(out,open('towns.json','w'));print(len(out));
