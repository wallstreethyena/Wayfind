import pyarrow.parquet as pq,shapely.wkb as w,json,re,math
from shapely.geometry import Point
from shapely.ops import transform
P={'w805298160':('epcot','EPCOT'),'w297428432':('magic_kingdom','Magic Kingdom'),'w806728401':('hollywood_studios',"Disney's Hollywood Studios"),'w297441457':('animal_kingdom',"Disney's Animal Kingdom"),'w236930417':('blizzard_beach',"Disney's Blizzard Beach"),'w515161033':('typhoon_lagoon',"Disney's Typhoon Lagoon"),
'w449808332':('universal_studios','Universal Studios Florida'),'r1124085':('islands_of_adventure',"Universal Islands of Adventure"),'w1372221500':('epic_universe','Universal Epic Universe'),'w392502551':('volcano_bay','Universal Volcano Bay'),
'w558881325':('seaworld','SeaWorld Orlando'),'r20709552':('discovery_cove','Discovery Cove'),'w283762795':('aquatica','Aquatica Orlando'),'w287655498':('busch_gardens','Busch Gardens Tampa Bay'),'w287681249':('adventure_island','Adventure Island'),
'w384130687':('legoland','LEGOLAND Florida'),'w383940486':('legoland_water','LEGOLAND Water Park'),'w1189711242':('peppa_pig','Peppa Pig Theme Park'),'w166133965':('kennedy','Kennedy Space Center Visitor Complex'),'w523476374':('kennedy','Kennedy Space Center Visitor Complex'),
'r1141253':('gatorland','Gatorland'),'w211158660':('zootampa','ZooTampa'),'r13533165':('jacksonville_zoo','Jacksonville Zoo and Gardens'),'w600355809':('brevard_zoo','Brevard Zoo'),'r15399768':('zoo_miami','Zoo Miami'),'w164483125':('naples_zoo','Naples Zoo'),'w549263102':('palm_beach_zoo','Palm Beach Zoo'),'w628161814':('central_florida_zoo','Central Florida Zoo')}
k=math.cos(math.radians(28))
m=lambda x,y,z=None:([a*111320*k for a in x],[b*111320 for b in y]) if hasattr(x,'__iter__') else (x*111320*k,y*111320)
polys=[]
for r in pq.read_table('land_use.parquet').to_pylist():
    i=(r['sources'][0]['record_id'] or '').split('@')[0]
    if i in P: polys.append((P[i],transform(m,w.loads(r['geometry'])).buffer(-20),i))
print(len(polys),len(P))
out={}
for l in open('inventory.psv'):
    f=l.rstrip('\n').split('~')
    p=Point(*m(float(f[3]),float(f[2])))
    for (key,name),g,i in polys:
        if g.contains(p): out[f[0]]=(key,f[1],f[4],f[5]);break
json.dump(out,open('inside.json','w'))
import collections
c=collections.defaultdict(list)
for v in out.values(): c[v[0]].append(f'{v[1]} [{v[3]}]')
for a,b in c.items(): print('\n##',a,len(b),'; '.join(b))
