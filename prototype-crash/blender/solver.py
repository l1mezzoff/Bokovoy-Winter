# Решатель тонкой стальной оболочки: XPBD мелкими шагами на numpy.
# Рёбра почти не тянутся; изгиб в каждом ребре упругий до предела, дальше угол покоя уходит за металлом и складка остаётся.
import numpy as np
def color(C,n):
    # Раскраска: в одном цвете связи не делят точек, их можно считать разом.
    used=[0]*n;out=np.empty(len(C),int)
    for i,c in enumerate(C.tolist()):
        m=0
        for v in c:m|=used[v]
        k=0
        while m>>k&1:k+=1
        out[i]=k;b=1<<k
        for v in c:used[v]|=b
    return out
def groups(C,n):
    c=color(C,n);o=np.argsort(c,kind='stable');s=np.searchsorted(c[o],np.arange(c.max()+2));return o,[slice(a,b) for a,b in zip(s[:-1],s[1:])]
def cross(a,b):
    return np.stack((a[:,1]*b[:,2]-a[:,2]*b[:,1],a[:,2]*b[:,0]-a[:,0]*b[:,2],a[:,0]*b[:,1]-a[:,1]*b[:,0]),1)
def dot(a,b):return np.einsum('ij,ij->i',a,b)
class Shell:
    def __init__(s,X,F,area_mass=5.5,thick=.0007,yld=.06,soft=None,seed=1,stiff=1.,weak=0.,tough=None):
        # soft — множитель жёсткости на изгиб по точкам (пластик, стекло), 1 — сталь.
        s.seed=seed;s.X=X.copy();s.x=X.copy();s.v=np.zeros_like(X);s.F=F;n=len(X);s.n=n
        A=np.linalg.norm(cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]),axis=1)/2
        m=np.zeros(n)
        for k in range(3):np.add.at(m,F[:,k],A/3)
        s.w=1/np.maximum(m*area_mass,area_mass*1.2e-4)
        ed={}
        for i,t in enumerate(F.tolist()):
            for k in range(3):
                a,b,c=t[k],t[(k+1)%3],t[(k+2)%3];ed.setdefault((min(a,b),max(a,b)),[]).append((i,c))
        E=np.array(list(ed));rng=np.random.default_rng(seed);E=E[rng.permutation(len(E))]
        o,s.eg=groups(E,n);s.E=E[o];s.l0=np.linalg.norm(X[s.E[:,0]]-X[s.E[:,1]],axis=1);s.lr=s.l0.copy()
        H=[(a,b,v[0][1],v[1][1]) for (a,b),v in ed.items() if len(v)==2 and v[0][1]!=v[1][1]]
        H=np.array(H);H=H[rng.permutation(len(H))];o,s.hg=groups(H,n);s.H=H[o]
        s.t0=s.angle(s.X)[0];s.tr=s.t0.copy();s.plast=np.zeros(len(s.H))
        e=X[s.H[:,1]]-X[s.H[:,0]];l2=dot(e,e);a1=np.linalg.norm(cross(e,X[s.H[:,2]]-X[s.H[:,0]]),axis=1);a2=np.linalg.norm(cross(e,X[s.H[:,3]]-X[s.H[:,0]]),axis=1)
        D=2.1e11*thick**3/10.92;k=stiff*3*D*l2/np.maximum((a1+a2)/2,1e-7);s.weak=weak
        if soft is not None:k=k*soft[s.H].min(1)
        s.hk=1/k;s.span=(a1+a2)/2/np.sqrt(l2)/3*2  # расстояние между серединами треугольников
        # Прочность листа гуляет пятнами: иначе левая и правая половины мнутся одинаково, чего не бывает.
        q=X[s.H[:,0]];f=np.random.default_rng(seed+7);nz=sum(np.sin(q@(f.normal(0,1,3)*k)+f.uniform(0,6.3)) for k in(6,9,14,21,30))/2.2
        s.yld=np.clip(yld*s.span/.0145,yld*.35,.2)*np.exp(.35*nz)*(1 if tough is None else tough[s.H].min(1));s.press=np.zeros(n);s.fold=np.zeros(n)
        s.stretch=(.012,.10);s.squash=(.03,.22);s.pairs=np.zeros((0,2),int);s.rad=np.zeros(0)
    def crease(s,near,line,out,up,weak):
        # Линия слома: рёбра вдоль неё чуть согнуты заранее и сдаются раньше остальных.
        e=s.X[s.H[:,1]]-s.X[s.H[:,0]];l=np.sqrt(dot(e,e))+1e-12;al=(dot(e,line)/l)**2;k=near*np.clip(al*1.6-.3,0,1);n1=cross(e,s.X[s.H[:,2]]-s.X[s.H[:,0]])
        s.tr+=up*k*np.sign(dot(n1,out));s.yld*=1-(1-weak)*k;s.hk*=1+k
    def angle(s,x,sl=slice(None)):
        H=s.H[sl];p0,p1,p2,p3=x[H[:,0]],x[H[:,1]],x[H[:,2]],x[H[:,3]]
        e=p1-p0;a=p2-p0;b=p3-p0;n1=cross(e,a);n2=cross(b,e);l=np.sqrt(dot(e,e))+1e-12
        q1=dot(n1,n1)+1e-14;q2=dot(n2,n2)+1e-14
        th=np.arctan2(dot(cross(n1,n2),e)/l,dot(n1,n2))
        return th,e,a,b,n1,n2,l,q1,q2
    def step(s,dt,damp=.985):
        s.v*=damp;s.old=s.x.copy();s.x+=s.v*dt
    def edges(s):
        x,w=s.x,s.w
        for g in s.eg:
            i,j=s.E[g,0],s.E[g,1];d=x[i]-x[j];l=np.sqrt(dot(d,d))+1e-12;wi,wj=w[i],w[j];c=(l-s.lr[g])/(l*(wi+wj+1e-12))
            d*=c[:,None];x[i]-=d*wi[:,None];x[j]+=d*wj[:,None]
    def flow(s):
        # Пластичность листа: лишнее растяжение и сжатие остаются в длине покоя.
        d=s.x[s.E[:,0]]-s.x[s.E[:,1]];l=np.sqrt(dot(d,d));r=l/s.lr-1
        up=r>s.stretch[0];dn=r<-s.squash[0]
        s.lr[up]=np.minimum(l[up]/(1+s.stretch[0]),s.l0[up]*(1+s.stretch[1]))
        s.lr[dn]=np.maximum(l[dn]/(1-s.squash[0]),s.l0[dn]*(1-s.squash[1]))
    def bend(s,dt):
        x,w=s.x,s.w;a_=1/(dt*dt)
        for g in s.hg:
            H=s.H[g];th,e,a,b,n1,n2,l,q1,q2=s.angle(x,g)
            c=th-s.tr[g];c=(c+np.pi)%(2*np.pi)-np.pi;y=s.yld[g]*(1-s.weak*np.minimum(s.plast[g]/.35,1));over=np.abs(c)-y;m=over>0
            if m.any():
                k=np.where(m,np.sign(c)*over,0);s.tr[g]+=k;s.plast[g]+=np.abs(k);c=c-k
            g2=n1*(l/q1)[:,None];g3=n2*(l/q2)[:,None]
            u=dot(a,e)/(l*l);v=dot(b,e)/(l*l)
            g1=-(g2*u[:,None]+g3*v[:,None]);g0=-(g2*(1-u)[:,None]+g3*(1-v)[:,None])
            w0,w1,w2,w3=w[H[:,0]],w[H[:,1]],w[H[:,2]],w[H[:,3]]
            den=w0*dot(g0,g0)+w1*dot(g1,g1)+w2*dot(g2,g2)+w3*dot(g3,g3)+s.hk[g]*a_
            lam=-c*s.sgn/den
            # Не больше доли ребра за шаг: защита от вывернутых и вытянутых треугольников.
            lam=np.clip(lam,-.004/np.sqrt(np.maximum(np.maximum(dot(g2,g2),dot(g3,g3)),1e-9))/np.maximum(np.maximum(w2,w3),1e-9),.004/np.sqrt(np.maximum(np.maximum(dot(g2,g2),dot(g3,g3)),1e-9))/np.maximum(np.maximum(w2,w3),1e-9))
            x[H[:,0]]+=g0*(lam*w0)[:,None];x[H[:,1]]+=g1*(lam*w1)[:,None];x[H[:,2]]+=g2*(lam*w2)[:,None];x[H[:,3]]+=g3*(lam*w3)[:,None]
    sgn=-1.  # знак проверен конечными разностями
    def finish(s,dt):
        s.v=(s.x-s.old)/dt;q=np.sqrt(dot(s.v,s.v));m=q>s.vmax
        if m.any():s.v[m]*=(s.vmax/q[m])[:,None]
    vmax=12.
    # Самопересечения: точки не сходятся ближе радиуса. Соседи по листу и слои, что и так лежали рядом, не считаются.
    def findpairs(s,r,near=1.6):
        x=s.x;h=r*1.35;c=np.floor((x-x.min(0))/h).astype(np.int64)+1;D=c.max(0)+2;k=(c[:,0]*D[1]+c[:,1])*D[2]+c[:,2];o=np.argsort(k,kind='stable');ks=k[o];P=[]
        for dx in(-1,0,1):
            for dy in(-1,0,1):
                for dz in(-1,0,1):
                    t=ks+(dx*D[1]+dy)*D[2]+dz
                    if (dx,dy,dz)<(0,0,0):continue
                    a=np.searchsorted(ks,t,'left');b=np.searchsorted(ks,t,'right');m=b-a;i=np.repeat(np.arange(len(ks)),m)
                    if not len(i):continue
                    j=np.arange(len(i))-np.repeat(np.cumsum(m)-m,m)+np.repeat(a,m)
                    if (dx,dy,dz)==(0,0,0):q=i<j;i,j=i[q],j[q]
                    P.append(np.stack((o[i],o[j]),1))
        P=np.concatenate(P);d=x[P[:,0]]-x[P[:,1]];P=P[dot(d,d)<h*h];d=s.X[P[:,0]]-s.X[P[:,1]];l=np.sqrt(dot(d,d));q=l>r*near;s.pairs=P[q];s.rad=np.full(q.sum(),r)
        # Близкие с самого начала слои разных листов держат своё расстояние.
        q=(l<=r*near)&(s.part[P[:,0]]!=s.part[P[:,1]])
        s.pairs=np.concatenate((s.pairs,P[q]));s.rad=np.concatenate((s.rad,np.minimum(l[q],r)*.9))
    def repel(s):
        if not len(s.pairs):return
        i,j=s.pairs[:,0],s.pairs[:,1];d=s.x[i]-s.x[j];l=np.sqrt(dot(d,d))+1e-9;m=l<s.rad
        if not m.any():return
        i,j,d,l=i[m],j[m],d[m],l[m];wi,wj=s.w[i],s.w[j];c=(s.rad[m]-l)/(l*(wi+wj+1e-12))*.5;d*=c[:,None]
        cnt=np.bincount(i,minlength=s.n)+np.bincount(j,minlength=s.n)
        for k in range(3):s.x[:,k]+=(np.bincount(i,d[:,k]*wi,s.n)-np.bincount(j,d[:,k]*wj,s.n))/np.maximum(cnt*.5,1)
