# Шаг 4. Сетка и смятые формы → ../blender-data.js. Стёкла в смятии не участвуют: здесь они идут за своей рамой.
# sh run.sh pack.py рабочая-папка [номер машины]
import sys,os,zlib;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
from cars import CARS
C=CARS[int(ARGS[0]) if ARGS else 0];OUT=os.path.join(HERE,'..','blender-data.js')
blob=[];head=dict(index=C['index'],name=C['name'],body=C['body'],crush=C['crush'],wheels=C['wheels'],side=C['side'],roof=C['roof'],beam=C['beam'],blocks=C['blocks'],shapes={},arrays={})
def put(name,a,t):
    # Байты по разрядам: старшие рядом со старшими, так сжимается заметно лучше.
    a=np.ascontiguousarray(a);w=np.dtype(t).itemsize;b=a.astype('<'+t).tobytes()
    if w>1:b=np.frombuffer(b,np.uint8).reshape(-1,w).T.tobytes()
    head['arrays'][name]=[t,sum(map(len,blob)),int(a.size)];blob.append(b)
def corners(P,F,N):
    # Вершина для показа — точка вместе со своей нормалью.
    q=np.round(N.reshape(-1,3)*127).astype(int);k=np.column_stack([F.ravel(),q]);u,inv=np.unique(k,axis=0,return_inverse=True);return u[:,0],u[:,1:],inv.reshape(-1,3)
def glass(P,F,isg,pan,ids,D):
    # Край стекла держится за ближайшие точки рамы, середина натянута между краями.
    g=np.where(isg)[0];re=np.full(len(P),-1);re[g]=np.arange(len(g));t=re[F[isg[F].all(1)]];e,c=np.unique(np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),1),axis=0,return_counts=True)
    bd=np.zeros(len(g),bool);bd[e[c==1].ravel()]=True;fr=np.where(~isg&np.isin(pan,(0,16,13,1,2,3,4)))[0];full=np.zeros((len(P),3));full[ids]=D;b=np.where(bd)[0]
    d=np.linalg.norm(P[g[b]][:,None]-P[fr][None],axis=2);near=np.argsort(d,1)[:,:6];w=1/(np.take_along_axis(d,near,1)**2+4e-4);w/=w.sum(1,keepdims=True);out=np.zeros((len(g),3));out[b]=(full[fr[near]]*w[:,:,None]).sum(1)
    # Вдоль края сдвиг ровнее, чем у рамы: стекло не мнётся складками.
    deg=np.zeros(len(g));eb=e[c==1];db=np.zeros(len(g));np.add.at(db,eb.ravel(),1);np.add.at(deg,e.ravel(),1)
    for _ in range(12):s=np.zeros_like(out);np.add.at(s,eb[:,0],out[eb[:,1]]);np.add.at(s,eb[:,1],out[eb[:,0]]);out[b]=.5*out[b]+.5*s[b]/db[b][:,None]
    i=~bd
    for _ in range(600):s=np.zeros_like(out);np.add.at(s,e[:,0],out[e[:,1]]);np.add.at(s,e[:,1],out[e[:,0]]);out[i]=s[i]/deg[i][:,None]
    return g,out
def pack():
    z=np.load(os.path.join(WORK,'mesh.npz'));P,F,N=z['skin_P'],z['skin_F'],z['skin_N'];isg=np.zeros(len(P),bool);isg[F[z['skin_kind']=='glass']]=True;pan=np.zeros(len(P),int);pan[F]=z['skin_panel'][:,None]
    KIND=sorted(set(z['small_kind'])|{'paint','glass'});head['kinds']=KIND;rows=[]
    v,n,f=corners(P,F,N);put('P',np.round(P*1e4),'i2');put('part',z['skin_part'],'u1');put('V',v,'u2');put('N',n,'i1');put('F',f,'u2')
    for k in range(int(z['skin_part'].max())+1):
        t=z['skin_part'][F[:,0]]==k;m=np.where(t)[0];assert m[-1]-m[0]+1==len(m);rows.append([int(z['skin_panel'][m[0]]),KIND.index(z['skin_kind'][m[0]]),int(m[0]),len(m)])
    head['parts']=rows
    SP,SF,SN=z['small_P'],z['small_F'],z['small_N'];o=np.lexsort((z['small_kind'],z['small_panel']));SF,SN,sp,sk=SF[o],SN[o],z['small_panel'][o],z['small_kind'][o];v,n,f=corners(SP,SF,SN);put('sP',np.round(SP*1e4),'i2');put('sV',v,'u2');put('sN',n,'i1');put('sF',f,'u2');rows=[]
    for q in sorted(set(zip(sp.tolist(),sk.tolist()))):m=np.where((sp==q[0])&(sk==q[1]))[0];rows.append([q[0],KIND.index(q[1]),int(m[0]),len(m)])
    head['small']=rows;log('сетка',sum(map(len,blob)))
    for name,q in C['shapes'].items():
        f=os.path.join(WORK,'facet_%s.npz'%name)
        if not os.path.exists(f):log('нет формы',name);continue
        s=np.load(f);ids=s['ids'];D=s['X']-P[ids];g=[glass(P,F,isg,pan,ids,d) for d in D];ids=np.concatenate([ids,g[0][0]]);D=np.concatenate([D,np.stack([x[1] for x in g])],1);use=np.abs(D).max((0,2))>8e-4;ids,D=ids[use],D[:,use]
        D=np.round(D*4000).astype(int);D[1:]-=D[:-1].copy()       # шаг 0,25 мм, каждая глубина — добавка к прошлой
        dep=C['depth'][q.get('depth',{'left':'side'}.get(q['side'],q['side']))];head['shapes'][name]=dict(q,depths=dep,n=len(ids));put('i_'+name,np.diff(ids,prepend=0),'u2');put('d_'+name,D.transpose(0,2,1),'i2');log(name,'точек',len(ids),'макс',np.abs(D).max()/4000)
    raw=b''.join(blob);co=zlib.compressobj(9,zlib.DEFLATED,-15);b=co.compress(raw)+co.flush()
    with open(OUT,'w',encoding='utf8',newline='\n') as f:
        f.write('// Смятые формы кузова для prototype-crash/blender.js. '+C['author']+' Сетка перестроена, формы получены смятием в Blender.\n// Собрано prototype-crash/blender/pack.py, руками не править.\n(window.crashBlend=window.crashBlend||{})[%d]={head:'%C['index']+json.dumps(head,ensure_ascii=False,separators=(',',':'))+',data:"'+base64.b64encode(b).decode()+'"};\n')
    log('сырых',len(raw),'сжато',len(b),'файл',os.path.getsize(OUT))
main(pack)
