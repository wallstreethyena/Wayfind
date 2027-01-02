# usage: python3 pull_overture.py places|land_use   (release in RELEASE)
import os,re,pyarrow as pa,pyarrow.parquet as pq,pyarrow.compute as pc,sys,time,requests
from concurrent.futures import ThreadPoolExecutor
B='https://overturemaps-us-west-2.s3.amazonaws.com/'
RELEASE=os.environ.get('RELEASE','2026-12-16.0');KIND=sys.argv[1]
PREFIX=f'release/{RELEASE}/theme={"places" if KIND=="places" else "base"}/type={"place" if KIND=="places" else "land_use"}/'
COLS=['id','names','basic_category','confidence','websites','phones','addresses','bbox','sources','operating_status'] if KIND=='places' else ['id','names','subtype','class','geometry','bbox','sources']
keys=re.findall(r'<Key>([^<]+)</Key>',requests.get(B+'?list-type=2&prefix='+PREFIX,timeout=30).text)
def one(k):
    import requests,io
    class H(io.RawIOBase):
        def __init__(s,u):
            s.u=u;s.p=0;s.S=requests.Session();s.n=int(s.S.head(u).headers['content-length'])
        def seekable(s):return True
        def readable(s):return True
        def seek(s,o,w=0):
            s.p=o if w==0 else s.p+o if w==1 else s.n+o;return s.p
        def tell(s):return s.p
        def read(s,n=-1):
            if n<0:n=s.n-s.p
            if n==0:return b''
            for a in range(4):
                try:
                    r=s.S.get(s.u,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=90);r.raise_for_status();break
                except Exception as e:
                    if a==3:raise
            s.p+=len(r.content);return r.content
    f=pq.ParquetFile(H(B+k),pre_buffer=True);md=f.metadata
    names=[md.schema.column(i).path for i in range(md.num_columns)]
    ix={n:i for i,n in enumerate(names)}
    gs=[]
    for g in range(md.num_row_groups):
        r=md.row_group(g);st=lambda n:r.column(ix[n]).statistics
        if st('bbox.xmin').max< -87.7 or st('bbox.xmin').min>-79.9 or st('bbox.ymin').max<24.3 or st('bbox.ymin').min>31.1: continue
        gs.append(g)
    out=[]
    for g in gs:
        t=f.read_row_group(g,columns=[c for c in COLS if c in f.schema_arrow.names])
        x=pc.struct_field(t['bbox'],'xmin');y=pc.struct_field(t['bbox'],'ymin')
        m=pc.and_(pc.and_(pc.greater(x,-87.7),pc.less(x,-79.9)),pc.and_(pc.greater(y,24.3),pc.less(y,31.1)))
        t=t.filter(m)
        if t.num_rows: out.append(t)
    print(k[-20:],md.num_row_groups,len(gs),sum(t.num_rows for t in out),flush=True)
    return out
t0=time.time()
with ThreadPoolExecutor(8) as ex: res=list(ex.map(one,keys))
ts=[t for r in res for t in r]
T=pa.concat_tables(ts,promote_options='default');pq.write_table(T,f'{KIND}.parquet',compression='zstd');print(T.num_rows,T.schema.names,time.time()-t0)
