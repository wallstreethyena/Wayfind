import json,re,collections
M=json.load(open('match.json'));I=json.load(open('inside.json'))
inv={l.split('~')[0]:l.rstrip('\n').split('~') for l in open('inventory.psv')}
import os
TOWN=json.load(open('towns.json')) if os.path.exists('towns.json') else {}
TYPEW={'bar','grill','cafe','restaurant','hotel','spa','museum','park','beach','marina'}
def words(s): return set(re.sub(r'[^a-z0-9]+',' ',s.lower()).split())
AGG=re.compile(r'(facebook|instagram|fb\.(me|com)|yelp|tripadvisor|doordash|ubereats|grubhub|linktr\.ee|twitter|x\.com|tiktok|youtube|google\.|goo\.gl|bit\.ly|streetfoodfinder|foursquare|mapquest|yellowpages|booking\.com|expedia|hotels\.com|airbnb|vrbo|viator|getyourguide|groupon|opentable|resy\.com|toasttab|square\.site/?$|eventbrite|disney|order\.online|postmates|seamless|slicelife|menufy|beyondmenu|zmenu|allmenus|wixsite|blogspot|wordpress\.com|weebly|business\.site|linkedin|pinterest|whatsapp|wa\.me|t\.me|zomato|restaurantji|locu\.com|singleplatform|untappd|booksy|vagaro|mindbody)',re.I)
def web(u):
    if not u: return None
    u=u.strip()
    m=re.match(r'^https?://([^/?#\s]+)([^?#\s]*)',u,re.I)
    if not m: return None
    h=m.group(1).lower()
    if AGG.search(h) or ':' in h or '@' in h or '.' not in h: return None
    if re.search(r'(affiliate|/partner/|iata)',u,re.I): return None
    p=m.group(2)
    if len(p)>90: p=''
    return 'https://'+h+(p if p not in('','/') else '/')
def phone(p):
    m=re.match(r'^\+1([2-9]\d{2})([2-9]\d{2})(\d{4})$',p or '')
    return f'({m[1]}) {m[2]}-{m[3]}' if m else None
SUF=re.compile(r'\b(Us|Nw|Ne|Sw|Se|Fl|Sr|Cr|Hwy)\b')
def street(a):
    f=(a or {}).get('freeform') or ''
    f=re.sub(r'\s+',' ',f).strip()
    loc=(a.get('locality') or '').strip()
    f=re.split(r'\s*,\s*',f)[0] if re.search(r',\s*(FL|Florida|United States|\d{5})',f) or (loc and (','+loc.lower()) in f.lower().replace(', ',',')) else f
    f=f.strip(' ,')
    if not re.match(r'^(\d|[NSEW]\d)',f) or len(f)<5 or len(f)>70: return None
    if f.isupper(): f=f.title()
    if re.match(r'^\d+\.\d',f): return None
    f=re.sub(r'\bA1a\b','A1A',f);f=re.sub(r'\bUs (?=(Hwy|Highway|\d))','US ',f);f=re.sub(r'\b(Nw|Ne|Sw|Se)\b',lambda m:m[1].upper(),f)
    if re.fullmatch(r'\d+',f): return None
    return f
BAD=re.compile(r"\bCounty$")
def city(a):
    c=(a.get('locality') or '').strip()
    if not c or re.search(r'\d',c) or len(c)>32: return None
    if c.isupper() or c.islower(): c=c.title()
    c=re.sub(r'^(Saint|St)\s','St. ',c);c=re.sub(r'^Ft\.?\s','Fort ',c);c=re.sub(r'^Mt\s','Mount ',c);c=re.sub(r'^Port Saint Lucie|^Port St Lucie','Port St. Lucie',c)
    c=re.sub(r',?\s*(FL|Florida)$','',c).strip()
    return None if (BAD.search(c) or not re.search(r"[A-Za-z]{3}",c)) else {"St. Could":"St. Cloud","Halndle Bch":"Hallandale Beach","Hallandale":"Hallandale Beach","Indn Riv Shrs":"Indian River Shores","Mt. Dora":"Mount Dora","Northport":"North Port","Lauderdale By The Sea":"Lauderdale-by-the-Sea","Lauderdale by the Sea":"Lauderdale-by-the-Sea","Lauderdale-By-The-Sea":"Lauderdale-by-the-Sea","Howey-In-The-Hills":"Howey-in-the-Hills"}.get(c,c)
GEN=set('restaurant restaurants grill cafe coffee bar kitchen house shop store park beach hotel resort florida north south east west island islands state city county tours tour center centre club pizza sushi food market bakery tavern lounge seafood mexican italian american the and company brewing brewery museum garden gardens street family sports smoothie nutrition burger burgers fitness boat charters fishing rentals rental creek river lake spring springs trail preserve nature golf plaza village downtown waterfront'.split())
def squash(t): return re.sub(r'[^a-z0-9]','',t.lower())
def ours(name,towns,u):
    # the address must carry the venue's own name, or be a public agency's page
    if 'dcrabboat.com' in u: return False # now an unrelated gambling page (read 2027-01-01)
    m=re.match(r'https://([^/]+)(.*)',u);h=m[1];hp=squash(h+m[2])
    if re.search(r'(\.gov$|floridastateparks\.org$|nps\.gov$|fs\.usda|\.fl\.us$)',h): return True
    import unicodedata
    n=unicodedata.normalize('NFKD',name).encode('ascii','ignore').decode().replace("'",'')
    ws=[w for w in re.findall(r'[a-z0-9]+',n.lower())]
    tw=set(' '.join(towns).lower().replace('.','').split())
    sig=[w for w in ws if w not in GEN and w not in tw and len(w)>=4]
    if any(w in hp for w in sig): return True
    short=''.join(w for w in ws if w not in('the','and','of','at','llc','inc'))
    if len(short)>=6 and short in hp: return True
    core=[w for w in ws if w not in tw and w not in('the','and','of','at','in','llc','inc')]
    return len(core)>=2 and not sig and sum(w in hp for w in core)>=2
DROP_IN={'Disney Animal Kingdom','Universal Orlando Resort','LEGOLAND® Hotel Florida','Busch Gardens Tampa Bay Howl-O-Scream','Treetop Trek inside Brevard Zoo','DUPLO® Splash Safari','LEGOLAND® Florida Water Park','Nourish 305','Universal Studios Florida','Universal Islands of Adventure','Universal Epic Universe','Universal Volcano Bay','Discovery Cove','Aquatica Orlando','Gatorland','Magic Kingdom Park','SeaWorld Orlando','Busch Gardens Tampa Bay','LEGOLAND® Florida Resort',"Disney's Hollywood Studios","Disney's Animal Kingdom Theme Park",'PEPPA PIG Theme Park Florida','Zoo Miami','Brevard Zoo','Palm Beach Zoo & Conservation Society','ZooTampa at Lowry Park','Jacksonville Zoo and Botanical Gardens','Central Florida Zoo & Botanical Gardens',"Disney's Blizzard Beach Water Park","Disney's Typhoon Lagoon Water Park",'Adventure Hour'}
DROPPED=[];out={};st=collections.Counter()
for pid,r in inv.items():
    fl=24.3<float(r[2])<31.1 and -87.7<float(r[3])<-79.8
    if not fl: continue
    e=[None]*6  # street, city, zip, phone, web, parkKey
    m=M.get(pid)
    if m:
        a=m['a'] or {}
        # two venues that differ only by the kind word (Bar San Marco / Cafe San Marco) are not one venue
        A,B=words(r[1]),words(m['name'])
        if m['s']<0.99 and (A-B)&TYPEW and (B-A)&TYPEW: st['kind']+=1
        else:
            z=(a.get('postcode') or '')[:5]
            if z and not re.match(r'^3[2-4]\d{3}$',z): z=None
            e[0]=street(a) if a else None; e[1]=city(a) if a else None; e[2]=z or None
            if m['conf']>=0.6 or m['s']>=0.97: e[3]=phone(m['ph'])
            if r[4]!='hotels':
                u=web(m['web'])
                if u and not ours(r[1],[x for x in(r[6],r[7],r[8],e[1] or '') if x],u): st['web_dropped']+=1;DROPPED.append((r[1],u));u=None
                e[4]=u
    if pid in I and r[1] not in DROP_IN and r[4]!='hotels': e[5]=I[pid][0]
    if e[5]: # a ride shares the park's own gate address; the park line says it better
        e[0]=None;e[3]=None
    if not e[1] and not r[7] and not r[8] and pid in TOWN: e[1]=TOWN[pid];st['town_only']+=1
    if not any(e): continue
    for k,n in zip(e,('street','city','zip','phone','web','park')): st[n]+=bool(k)
    while e and e[-1] is None: e.pop()
    out[pid]=[x if x is not None else 0 for x in e]
print(len(out),st)
doc={'source':'Overture Maps Foundation, Places release 2026-12-16.0 (CDLA-Permissive-2.0, overturemaps.org); park membership from OpenStreetMap outlines (ODbL, openstreetmap.org/copyright)','retrieved':'2027-01-01','fields':['street','city','zip','phone','website','insidePark'],'places':out}
s='{\n'+',\n'.join(f'{json.dumps(k)}:{json.dumps(v,ensure_ascii=False,separators=(",",":"))}' for k,v in doc.items() if k!='places')
s+=',\n"places":{\n'+',\n'.join(f'"{k}":{json.dumps(v,ensure_ascii=False,separators=(",",":"))}' for k,v in sorted(out.items()))+'\n}\n}\n'
open('open-place-facts.json','w').write(s);json.loads(s);print(len(s)/1e6,'MB')

