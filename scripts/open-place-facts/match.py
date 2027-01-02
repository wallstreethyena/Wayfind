import pyarrow.parquet as pq,re,unicodedata,math,json,collections
T=pq.read_table('places.parquet',columns=['id','names','basic_category','confidence','websites','phones','addresses','bbox','sources','operating_status']).to_pylist()
STOP={'the','a','an','of','and','at','in','on','by','llc','inc','co','corp','fl','florida','restaurant','bar','grill','cafe','&'}
def norm(s):
    s=unicodedata.normalize('NFKD',s or '').encode('ascii','ignore').decode().lower().replace('&',' and ').replace("'",'').replace('’','')
    return re.sub(r'[^a-z0-9]+',' ',s).strip()
def toks(s): return [t for t in norm(s).split()]
SVC={'dental_clinic','behavioral_or_mental_health_clinic','atm','bank_or_credit_union','bank','real_estate_service','food_truck_stand','doctors_office','parking','gas_station','electric_vehicle_charging_station'}
grid=collections.defaultdict(list)
kept=0
for r in T:
    if r.get('operating_status') in ('permanently_closed','closed'): continue
    a=(r['addresses'] or [None])[0]
    if a and a.get('region') not in (None,'FL','US-FL'): continue
    if (r['confidence'] or 0)<0.5: continue
    nm=(r['names'] or {}).get('primary')
    if not nm: continue
    b=r['bbox'];lat=(b['ymin']+b['ymax'])/2;lng=(b['xmin']+b['xmax'])/2
    if r['basic_category'] in SVC: continue
    o=dict(id=r['id'],name=nm,n=norm(nm),lat=lat,lng=lng,conf=r['confidence'] or 0,cat=r['basic_category'],web=(r['websites'] or [None])[0],ph=(r['phones'] or [None])[0],a=a,ds=sorted({x['dataset'] for x in r['sources'] or []}))
    grid[(round(lat,2),round(lng,2))].append(o);kept+=1
print('ov',kept)
def dist(a,b,c,d):
    return math.hypot((a-c)*111320,(b-d)*111320*math.cos(math.radians(a)))
def sim(p,q,towns):
    if p==q: return 1.0
    A=[t for t in p.split() if t not in STOP];B=[t for t in q.split() if t not in STOP]
    A2=[t for t in A if t not in towns];B2=[t for t in B if t not in towns]
    if A2 and A2==B2: return 0.97
    if p.replace(' ','')==q.replace(' ',''): return 0.99
    SA,SB=set(A2),set(B2)
    if not SA or not SB: return 0
    j=len(SA&SB)/len(SA|SB)
    c=len(SA&SB)/min(len(SA),len(SB))
    sh,lo=(A,B) if len(A)<=len(B) else (B,A)
    if len(sh)>=2 and lo[:len(sh)]==sh: return 0.9
    return 0
out={};stats=collections.Counter()
for line in open('inventory.psv'):
    f=line.rstrip('\n').split('~')
    pid,name,lat,lng,cat,pt,metro,loc,pc=f[:9];lat=float(lat);lng=float(lng)
    n=norm(name);towns=set(toks(loc)+toks(pc)+toks(metro))
    best=None
    for dx in(-.01,0,.01):
        for dy in(-.01,0,.01):
            for o in grid.get((round(round(lat,2)+dx,2),round(round(lng,2)+dy,2)),()):
                d=dist(lat,lng,o['lat'],o['lng'])
                if d>300: continue
                s=sim(n,o['n'],towns)
                if s<0.85: continue
                lim=300 if s>=0.97 else 75
                if d>lim: continue
                sc=s*2-d/300+o['conf']+(0.3 if o['a'] and o['a'].get('freeform') else 0)+(0.2 if o['web'] else 0)
                if best is None or sc>best[0]: best=(sc,s,d,o)
    if not best: stats['none']+=1;continue
    sc,s,d,o=best
    stats['match']+=1
    for k in('web','ph'): stats[k]+=bool(o[k])
    stats['street']+=bool(o['a'] and o['a'].get('freeform') and re.search(r'\d',o['a']['freeform']))
    out[pid]=dict(s=round(s,2),d=round(d),**{k:o[k] for k in('id','name','conf','cat','web','ph','a','ds')})
print(stats)
json.dump(out,open('match.json','w'))
