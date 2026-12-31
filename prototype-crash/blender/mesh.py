# Шаг 1. Новая сетка Mark II: большие листы (краска, лобовое, заднее стекло) — ровные треугольники, на которые лягут складки;
# мелочь (фары, хром, щели, обивка) — прежние треугольники, длинные рёбра поделены. Итог: mesh.npz в рабочей папке.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy,bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from cars import CARS
C=CARS[int(ARGS[0]) if ARGS else 0];SIZE=C['size'];DOORS=dict(C['doors'])
SMALL={'gap':.035,'paint':.05,'black':.13,'seat':.15,'glass':.09,'silver':.09,'lamp':.09,'chrome':.07}
def comps(n,e):
    par=np.arange(n)
    def find(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b in e:par[find(a)]=find(b)
    return np.array([find(a) for a in range(n)])
def remesh(P,Tr,N,L,side=False,iters=9):
    # Ровная сетка по Ботшу и Коббельту: делим длинные рёбра, стягиваем короткие, переворачиваем, разглаживаем и прижимаем к прежней форме.
    # P, Tr — сваренный лист; N — нормали углов исходных треугольников. Край и острые грани остаются на своих линиях.
    bvh=BVHTree.FromPolygons([Vector(p) for p in P],[tuple(map(int,t)) for t in Tr])
    bm=bmesh.new();vs=[bm.verts.new(p) for p in P]
    for t in Tr:
        try:bm.faces.new([vs[i] for i in t])
        except ValueError:pass
    bm.normal_update();bm.verts.ensure_lookup_table()
    # Острые линии: край листа, перелом больше 17°, на бортах и длинные мягкие рёбра кузова и шов сглаживания.
    corner={}
    for t,n in zip(Tr,N):
        for k in range(3):corner.setdefault(frozenset((int(t[k]),int(t[(k+1)%3]))),[]).append((n[k] if t[k]<t[(k+1)%3] else n[(k+1)%3]))
    def sharp(e):
        if len(e.link_faces)!=2:return True
        g=e.calc_face_angle(0)
        if g>.30 or side and g>.04 and e.calc_length()>.09:return True
        c=corner.get(frozenset((e.verts[0].index,e.verts[1].index)))
        return bool(c and len(c)==2 and float(np.dot(c[0],c[1]))<.90)
    bm.verts.index_update();feat=[e for e in bm.edges if sharp(e)]
    for e in bm.edges:e.smooth=True
    for e in feat:e.smooth=False
    lines=[(e.verts[0].co.copy(),e.verts[1].co.copy()) for e in feat]
    A=np.array([list(a) for a,_ in lines]) if lines else np.zeros((0,3));B=np.array([list(b) for _,b in lines]) if lines else np.zeros((0,3))
    def toline(c):
        d=B-A;t=np.clip(((c-A)*d).sum(1)/np.maximum((d*d).sum(1),1e-12),0,1);q=A+d*t[:,None];i=((q-c)**2).sum(1).argmin();return q[i]
    # Углы: где линий не две или линия ломается.
    fix=bm.verts.layers.int.new('fix')
    for v in bm.verts:
        f=[e for e in v.link_edges if not e.smooth]
        if not f:continue
        if len(f)!=2:v[fix]=2;continue
        a,b=[(e.other_vert(v).co-v.co).normalized() for e in f];v[fix]=2 if a.dot(b)>-.80 else 1
    hi,lo=L*1.34,L*.72
    def split():
        for _ in range(12):
            es=sorted([e for e in bm.edges if e.calc_length()>hi],key=lambda e:-e.calc_length())
            if not es:break
            for e in es:
                if not e.is_valid:continue
                sm=e.smooth;a,b=e.verts;opp=[(f,[v for v in f.verts if v not in (a,b)][0]) for f in list(e.link_faces)]
                ne,nv=bmesh.utils.edge_split(e,a,.5);nv[fix]=0 if sm else 1
                for x in nv.link_edges:x.smooth=sm
                for f in list(nv.link_faces):
                    o=[v for v in f.verts if v is not nv and not any(x.other_vert(nv) is v for x in nv.link_edges)]
                    if len(f.verts)>3 and o:
                        r=bmesh.utils.face_split(f,nv,o[0])
                        if r:r[1].edge.smooth=True
    def collapse():
        tm={};busy=set()
        for e in sorted(bm.edges,key=lambda e:e.calc_length()):
            if e.calc_length()>lo:break
            a,b=e.verts
            if a[fix]>b[fix]:a,b=b,a
            tiny=e.calc_length()<L*.2 and a[fix]==1 and not a.is_boundary and not b.is_boundary
            if not tiny and (a[fix]==2 or (a[fix]==1 and (e.smooth or b[fix]==0))):continue
            na={x.other_vert(a) for x in a.link_edges};nb={x.other_vert(b) for x in b.link_edges}
            if (na|nb|{a,b})&busy:continue
            if len(na&nb)!=len(e.link_faces):continue
            if any((v.co-b.co).length>hi for v in na if v is not b):continue
            # Не вывернуть соседей.
            bad=False
            for f in a.link_faces:
                if b in f.verts:continue
                p=[b.co if v is a else v.co for v in f.verts];n=(p[1]-p[0]).cross(p[2]-p[0])
                if n.length<1e-9 or n.normalized().dot(f.normal)<.6:bad=True;break
            if bad:continue
            if a[fix]:
                keep=[x for x in a.link_edges if not x.smooth and x is not e]
                for x in keep:
                    o=x.other_vert(a)
                    for y in b.link_edges:
                        if y.other_vert(b) is o:y.smooth=False
            tm[a]=b;busy|=na|nb|{a,b}
        if tm:bmesh.ops.weld_verts(bm,targetmap=tm)
        bm.normal_update();return len(tm)
    def flip():
        for _ in range(2):
            n=0
            for e in list(bm.edges):
                if not e.is_valid or not e.smooth or len(e.link_faces)!=2:continue
                f,g=e.link_faces
                if f.normal.dot(g.normal)<.9:continue
                a,b=e.verts;c=[v for v in f.verts if v not in(a,b)][0];d=[v for v in g.verts if v not in(a,b)][0]
                if any(x.other_vert(c) is d for x in c.link_edges):continue
                ang=lambda o,p,q:(p.co-o.co).angle(q.co-o.co,0)
                if ang(c,a,b)+ang(d,a,b)<=3.1416+1e-3:continue
                n1=(d.co-c.co).cross(a.co-c.co);n2=(b.co-c.co).cross(d.co-c.co)
                if n1.length<1e-9 or n2.length<1e-9 or abs(n1.normalized().dot(f.normal))<.8 or n1.dot(n2)<=0:continue
                r=bmesh.utils.edge_rotate(e,True)
                if r:r.smooth=True;n+=1
            bm.normal_update()
            if not n:break
    def relax(k=.6):
        new={}
        for v in bm.verts:
            if v[fix]==2:continue
            if v[fix]==1:
                f=[e.other_vert(v) for e in v.link_edges if not e.smooth]
                if len(f)!=2:continue
                new[v]=Vector(toline(np.array(v.co*(1-k)+(f[0].co+f[1].co)*.5*k)));continue
            w=0;c=Vector()
            for f in v.link_faces:
                a=f.calc_area();c+=f.calc_center_median()*a;w+=a
            if w<=0:continue
            d=c/w-v.co;d-=v.normal*d.dot(v.normal);q=bvh.find_nearest(v.co+d*k)
            if q[0] is not None:new[v]=q[0]
        for v,c in new.items():v.co=c
        bm.normal_update()
    for i in range(iters):
        split()
        for _ in range(25):
            if collapse()<6:break
        flip();relax();relax()
    split();flip();relax(.4)
    # Нормали берутся у прежнего листа и усредняются по соседним треугольникам, не переходя через острые линии:
    # иначе мягкие рёбра кузова, не попавшие на линии новой сетки, выходят зубцами.
    bm.verts.index_update();bm.faces.ensure_lookup_table();bm.faces.index_update();V=np.array([list(v.co) for v in bm.verts]);F=np.array([[v.index for v in f.verts] for f in bm.faces])
    W=np.array([[a,b,1-a-b] for a,b in((.6,.2),(.2,.6),(.2,.2),(.4,.4),(.4,.2),(.2,.4))])
    def at(p):
        q,_,ti,_=bvh.find_nearest(Vector(p));t=Tr[ti];a,b,c=P[t[0]],P[t[1]],P[t[2]];q=np.array(q)
        v0,v1,v2=b-a,c-a,q-a;d00,d01,d11,d20,d21=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1;D=d00*d11-d01*d01
        if abs(D)<1e-16:return N[ti].mean(0)
        v=(d11*d20-d01*d21)/D;w=(d00*d21-d01*d20)/D;return N[ti][0]*(1-v-w)+N[ti][1]*v+N[ti][2]*w
    S=W@V[F];FS=np.array([[at(p) for p in s] for s in S]);AR=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)
    CN=np.zeros((len(F),3,3))
    for f in bm.faces:
        for l in f.loops:
            fan={f};todo=[f]
            while todo:
                g=todo.pop()
                for e in l.vert.link_edges:
                    if e.smooth and g in e.link_faces:
                        for h in e.link_faces:
                            if h not in fan:fan.add(h);todo.append(h)
            n=0
            for g in fan:
                k=[v.index for v in g.verts].index(l.vert.index);w=.3+W[:,k]*2;n=n+(FS[g.index]*w[:,None]).sum(0)*AR[g.index]
            k=[v.index for v in f.verts].index(l.vert.index);CN[f.index,k]=n/(np.linalg.norm(n)+1e-12)
    bm.free()
    return V,F,CN
def cut(P,Tr,N,L):
    # Делим только длинные рёбра: решение зависит от длины, поэтому общие рёбра делятся одинаково.
    P=[tuple(p) for p in P];T=[(tuple(map(int,t)),tuple(map(tuple,n))) for t,n in zip(Tr,N)];mid={}
    d=lambda a,b:sum((P[a][k]-P[b][k])**2 for k in range(3))**.5
    while True:
        out=[];any_=False
        for t,n in T:
            s=[d(t[k],t[(k+1)%3]) for k in range(3)];k=int(np.argmax(s))
            if s[k]<=L:out.append((t,n));continue
            any_=True;a,b,c=t[k],t[(k+1)%3],t[(k+2)%3];na,nb,nc=n[k],n[(k+1)%3],n[(k+2)%3];key=(min(a,b),max(a,b))
            if key not in mid:mid[key]=len(P);P.append(tuple((P[a][i]+P[b][i])/2 for i in range(3)))
            m=mid[key];q=np.add(na,nb);q=tuple(q/(np.linalg.norm(q)+1e-12));out+=[((a,m,c),(na,q,nc)),((m,b,c),(q,nb,nc))]
        T=out
        if not any_:break
    return np.array(P),np.array([t for t,_ in T]),np.array([n for _,n in T])
def halve(P,Tr,N,z0):
    # Передняя и задняя двери в модели — один лист. Режем его по щели между ними.
    P=[tuple(p) for p in P];mid={};sets=([],[])
    def at(a,b,na,nb):
        k=(min(a,b),max(a,b));t=(z0-P[a][2])/(P[b][2]-P[a][2])
        if k not in mid:mid[k]=len(P);P.append(tuple(P[a][i]+(P[b][i]-P[a][i])*t for i in range(3)))
        n=na+(nb-na)*t;return mid[k],n/(np.linalg.norm(n)+1e-12)
    for t,n in zip(Tr,N):
        for side in(0,1):
            poly=[]
            for k in range(3):
                a,b=int(t[k]),int(t[(k+1)%3]);ia=(P[a][2]>=z0)==bool(side);ib=(P[b][2]>=z0)==bool(side)
                if ia:poly.append((a,n[k]))
                if ia!=ib:poly.append(at(a,b,n[k],n[(k+1)%3]))
            for i in range(1,len(poly)-1):q=(poly[0],poly[i],poly[i+1]);sets[side].append(([v for v,_ in q],[m for _,m in q]))
    out=[]
    for st in sets:
        if not st:continue   # лист целиком по одну сторону щели
        t=np.array([a for a,_ in st]);n=np.array([b for _,b in st]);u,re=np.unique(t,return_inverse=True);out.append((np.array(P)[u],re.reshape(-1,3),n))
    return out
def build():
    rows,spec=load(C['index']);skin=[];small=[]
    for r in rows:
        if r['panel']>=17 and r['panel']!=20:continue
        inv,q=weld(r['p']);t=inv[r['t']];ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,2]!=t[:,0]);t=t[ok];n=r['n'][r['t'][ok]]
        _,u=np.unique(np.sort(t,1),axis=0,return_index=True)
        lab=comps(len(q),np.concatenate([t[:,[0,1]],t[:,[1,2]]]))[t[:,0]]
        for k in np.unique(lab):
            m=lab==k;tt,nn=t[m],n[m];used,re=np.unique(tt,return_inverse=True);pp,tt=q[used],re.reshape(-1,3)
            ar=np.linalg.norm(np.cross(pp[tt[:,1]]-pp[tt[:,0]],pp[tt[:,2]]-pp[tt[:,0]]),axis=1).sum()/2
            ee,ec=np.unique(np.sort(np.concatenate([tt[:,[0,1]],tt[:,[1,2]],tt[:,[2,0]]]),1),axis=0,return_counts=True);per=np.linalg.norm(pp[ee[ec==1,0]]-pp[ee[ec==1,1]],axis=1).sum()
            big=(r['kind']=='paint' and ar>.05 and ar/per>.025 and r['panel'] in SIZE and r['panel'] not in(11,12)) or (r['kind']=='glass' and r['panel'] in(7,8))
            for pp,tt,nn in (halve(pp,tt,nn,DOORS[r['panel']]) if r['panel'] in DOORS else [(pp,tt,nn)]) if big else []:
                ar=np.linalg.norm(np.cross(pp[tt[:,1]]-pp[tt[:,0]],pp[tt[:,2]]-pp[tt[:,0]]),axis=1).sum()/2
                tk=len(tt);V,F,CN=remesh(pp,tt,nn,SIZE[r['panel']],r['panel'] in C['soft_lines']);skin.append((r['panel'],r['kind'],V,F,CN))
                E=np.linalg.norm(V[F]-V[np.roll(F,1,1)],axis=2);A=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)/2
                qual=A*4*3**.5/(E**2).sum(1);log('лист',r['panel'],r['kind'],'было',tk,'стало точек',len(V),'треуг',len(F),'площадь %.3f → %.3f'%(ar,A.sum()),'ребро 1/50/99%% %.1f/%.1f/%.1f см'%tuple(np.percentile(E,[1,50,99])*100),'качество 1/10/50%% %.2f/%.2f/%.2f'%tuple(np.percentile(qual,[1,10,50])))
            if not big:
                V,F,CN=cut(pp,tt,nn,SMALL.get(r['kind'],.06));small.append((r['panel'],r['kind'],V,F,CN))
    def pack(rows):
        P=[];F=[];N=[];pan=[];kind=[];part=[];b=0
        for i,(p,k,V,f,n) in enumerate(rows):
            P.append(V);F.append(f+b);N.append(n);pan+=[p]*len(f);kind+=[k]*len(f);part+=[i]*len(V);b+=len(V)
        return np.concatenate(P),np.concatenate(F),np.concatenate(N),np.array(pan),np.array(kind),np.array(part)
    out={}
    for name,rows_ in(('skin',skin),('small',small)):
        P,F,N,pan,kind,part=pack(rows_);log(name,'точек',len(P),'треуг',len(F))
        out.update({name+'_P':P,name+'_F':F,name+'_N':N,name+'_panel':pan,name+'_kind':kind,name+'_part':part})
    np.savez(os.path.join(WORK,'mesh.npz'),**out)
main(build)
