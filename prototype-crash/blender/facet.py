# Шаг 3. Грани. Смятая сталь складывается в жёсткие куски, а гнётся по заломам между ними. Расчёт размазывает залом на несколько треугольников,
# поэтому каждый лист делится на куски, что повернулись как одно целое; граница двух кусков — прямая линия, по ней и ляжет залом.
# sh run.sh facet.py рабочая-папка форма[,форма…]|all
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
from cars import CARS
C=CARS[0]
def rigid(A,B,NA,NB,w,l):
    # Лучший поворот и сдвиг, что переводит A в B; нормали помогают узким кускам.
    s=w.sum();a=(A*w[:,None]).sum(0)/s;b=(B*w[:,None]).sum(0)/s;M=((A-a)*w[:,None]).T@(B-b)+l*l*(NA*w[:,None]).T@NB;u,_,v=np.linalg.svd(M);d=np.sign(np.linalg.det(v.T@u.T));R=v.T@np.diag([1,1,d])@u.T;return R,b-R@a
def normals(X,F):n=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);a=np.linalg.norm(n,axis=1)+1e-12;return n/a[:,None],a/2
def iron(X,F,nb,hold,tau=.45,kn=12,kv=16):
    # Залом идёт по рёбрам сетки зубцами: выравниваем нормали внутри кусков и кладём точки под них.
    N,w=normals(X,F);g=nb>=0;u=np.maximum(nb,0);n=len(X);at=np.concatenate([F[:,0],F[:,1],F[:,2]]);cnt=np.maximum(np.bincount(at,minlength=n),1)[:,None]
    for _ in range(kn):q=N[u];k=np.where(g,np.maximum(1-((q-N[:,None])**2).sum(2)/tau**2,0)**2*w[u],0);N=N*w[:,None]+(q*k[:,:,None]).sum(1);N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    y=X.copy()
    for _ in range(kv):c=y[F].mean(1);d=np.concatenate([((c-y[F[:,e]])*N).sum(1)[:,None]*N for e in range(3)]);y=y+np.stack([np.bincount(at,d[:,a],n) for a in range(3)],1)/cnt;y[hold]=X[hold]
    return y
def sheet(P,F,X,tol,most,lam=.05):
    # Один лист: P — целый, X — четыре глубины, F — треугольники.
    m=len(F);A=P[F].mean(1);NA,w=normals(P,F);B=X[-1][F].mean(1);NB,_=normals(X[-1],F)
    k=np.sort(np.stack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),2).reshape(-1,2);key=k[:,0]*len(P)+k[:,1];o=np.argsort(key,kind='stable');nb=np.full(m*3,-1);s=key[o];q=np.where(s[1:]==s[:-1])[0];nb[o[q]]=o[q+1]//3;nb[o[q+1]]=o[q]//3;nb=nb.reshape(m,3)
    still=(np.linalg.norm(B-A,axis=1)<.004)&((NA*NB).sum(1)>.9985);T=[(np.eye(3),np.zeros(3))];lab=np.zeros(m,int)
    cost=lambda R,t,i:((A[i]@R.T+t-B[i])**2).sum(1)+lam*lam*((NA[i]@R.T-NB[i])**2).sum(1)
    def relax(times):
        for _ in range(times):
            L=np.concatenate([lab[:,None],np.where(nb>=0,lab[np.maximum(nb,0)],lab[:,None])],1);Rs=np.array([t[0] for t in T]);ts=np.array([t[1] for t in T]);q=np.stack([((np.einsum('nij,nj->ni',Rs[L[:,c]],A)+ts[L[:,c]]-B)**2).sum(1)+lam*lam*((np.einsum('nij,nj->ni',Rs[L[:,c]],NA)-NB)**2).sum(1) for c in range(4)],1);b=q.argmin(1);lab[:]=np.where(still,0,L[np.arange(m),b])
            for c in range(1,len(T)):
                i=np.where(lab==c)[0]
                if len(i)>5:T[c]=rigid(A[i],B[i],NA[i],NB[i],w[i],lam)
    while len(T)<most:
        Rs=np.array([t[0] for t in T]);ts=np.array([t[1] for t in T]);e=((np.einsum('nij,nj->ni',Rs[lab],A)+ts[lab]-B)**2).sum(1)+lam*lam*((np.einsum('nij,nj->ni',Rs[lab],NA)-NB)**2).sum(1);e[still]=0
        for _ in range(2):g=nb>=0;e=(e+np.where(g,e[np.maximum(nb,0)],0).sum(1))/(1+g.sum(1))
        i=e.argmax()
        if e[i]<tol*tol:break
        r=np.zeros(m,bool);r[i]=True
        for _ in range(4):r[nb[r][nb[r]>=0]]=True
        r=np.where(r&~still)[0];T.append(rigid(A[r],B[r],NA[r],NB[r],w[r],lam));lab[r]=len(T)-1;relax(5)
    relax(14)
    # Одинокие треугольники — к большинству соседей.
    for _ in range(4):
        L=np.where(nb>=0,lab[np.maximum(nb,0)],-1);two=np.where((L[:,0]==L[:,1])|(L[:,0]==L[:,2]),L[:,0],np.where(L[:,1]==L[:,2],L[:,1],-2));go=(two>=0)&(two!=lab)&~still;lab[go]=two[go]
    e=np.unique(k,axis=0);i,j=e[:,0],e[:,1];fe=np.concatenate([F[:,0],F[:,1],F[:,2]]);n=len(P);deg=np.bincount(fe,minlength=n);d2=np.bincount(i,minlength=n)+np.bincount(j,minlength=n);out=[]
    ke=np.searchsorted(e[:,0]*n+e[:,1],key);fc=np.repeat(np.arange(m),3);hold=np.ones(n,bool);hold[F[~still]]=False
    for x in X:
        nx,_=normals(x,F);cx=x[F].mean(1);R=np.zeros((len(T),3,3));t=np.zeros((len(T),3));R[0]=np.eye(3)
        for c in range(1,len(T)):
            u=np.where(lab==c)[0]
            if len(u):R[c],t[c]=rigid(A[u],cx[u],NA[u],nx[u],w[u],lam)
        add=lambda q,at:np.stack([np.bincount(at,q[:,a],n) for a in range(3)],1)
        l3=np.concatenate([lab]*3);goal=add(np.einsum('nij,nj->ni',R[l3],P[fe])+t[l3],fe)/np.maximum(deg,1)[:,None]
        # Рёбра поворачиваются вместе со своим куском, на границе — средне.
        v=P[i]-P[j];ve=np.zeros((len(e),3));cn=np.bincount(ke,minlength=len(e));vv=np.einsum('nij,nj->ni',R[lab[fc]],v[ke])
        for a in range(3):ve[:,a]=np.bincount(ke,vv[:,a],len(e))/cn
        y=goal.copy()
        for _ in range(40):y=(add(y[j]+ve,i)+add(y[i]-ve,j)+goal*.6)/(d2+.6)[:,None];y[hold]=x[hold]
        out.append(iron(y,F,nb,hold))
    return np.stack(out),len(T),lab
def run(name):
    z=np.load(os.path.join(WORK,'mesh.npz'));P0,F0,part=z['skin_P'],z['skin_F'],z['skin_part'];pan=np.zeros(len(P0),int);pan[F0]=z['skin_panel'][:,None];s=np.load(os.path.join(WORK,'shape_%s.npz'%name));ids=s['ids'];X=s['X'].copy();re=np.full(len(P0),-1);re[ids]=np.arange(len(ids));P=P0[ids];pn=pan[ids]
    ok=(re[F0]>=0).all(1)&(z['skin_kind']=='paint');say=[]
    for q in C['facets']:
        for k in np.unique(part[ids[np.isin(pn,q['on'])]]):
            v=np.where((part[ids]==k)&np.isin(pn,q['on']))[0]
            if np.abs(X[-1][v]-P[v]).max()<.02:continue
            f=re[F0[ok&(part[F0[:,0]]==k)]]
            if len(f)<40:continue
            v,g=np.unique(f,return_inverse=True);g=g.reshape(-1,3);y,c,lab=sheet(P[v],g,X[:,v],q['tol'],q['most']);keep=q.get('keep',.15);X[:,v]=y*(1-keep)+X[:,v]*keep;say.append('%d:%d'%(pn[v[0]],c))
    if name.startswith('roof'):X[:,:,1]=np.minimum(X[:,:,1],P[:,1]+.012)
    np.savez(os.path.join(WORK,'facet_%s.npz'%name),ids=ids,X=X);al=np.repeat(P0[None],len(X),0);al[:,ids]=X;K=['paint','gap','black','chrome','glass']
    dump('shape_%s.bin'%name,P=al,F=F0,panel=z['skin_panel'],kind=[K.index(k) for k in z['skin_kind']],N=z['skin_N'],P0=P0);log(name,'куски по листам',' '.join(say))
def go():
    for n in (list(C['shapes']) if ARGS[0]=='all' else ARGS[0].split(',')):
        if os.path.exists(os.path.join(WORK,'shape_%s.npz'%n)):run(n)
main(go)
