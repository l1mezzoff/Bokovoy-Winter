# Шаг 2. Смятие. Каждая форма — одно медленное вдавливание препятствия, по пути снимаются четыре глубины.
# sh run.sh crush.py рабочая-папка форма[,форма…]|all [ключ=число…];  форма:метка:ключ=число;ключ=число — проба под своей меткой.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
from solver import Shell,dot,cross
from cars import CARS
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
OPT=dict(yld=.03,stiff=20.,weak=.8,steps=900,time=.17,damp=.985)
OPT.update({k:float(v) for k,v in (a.split('=') for a in ARGS[1:])})
C=CARS[int(OPT.pop('car',0))]
unit=lambda v:np.array(v,float)/np.linalg.norm(v)
# ---- Препятствие: стена (плоскость) или ствол радиуса r, середина на отметке at поперёк удара.
# band — высоты, между которыми препятствие выступает: бампер чужой машины или отбойник. Ствол бугристый, иначе лист ложится трубой.
# lean, tilt — наклон ствола вдоль и поперёк удара; drag — на сколько машину протаскивает вбок на метр вдавливания: отсюда косые складки.
class Rock:
    def __init__(s,dir,at=None,r=.2,lean=0.,tilt=0.,drag=0.,band=None):s.band=band;s.dir=unit(dir);s.at,s.r=at,r;s.lat=np.array([-s.dir[2],0,s.dir[0]]);s.lat=s.lat/np.linalg.norm(s.lat);s.lean,s.tilt,s.drag=lean,tilt,drag
    bump=None   # гребень на земле: насколько он выше плоскости над каждой точкой, доля глубины
    def co(s,X):return X@s.lat-(0 if s.at is None else s.at)-s.tilt*(X[:,1]-.55),X@s.dir-s.lean*(X[:,1]-.55)+(0 if s.band is None else 2.2*np.maximum(np.maximum(s.band[0]-X[:,1],X[:,1]-s.band[1]),0))+(0 if s.at is None else .012*np.sin(X[:,1]*23+1)+.009*np.sin(X[:,1]*41))
    def start(s,X):
        a,q=s.co(X)
        if s.at is None:s.s0=q.min();return
        m=np.abs(a)<s.r;s.s0=(q[m]-np.sqrt(s.r**2-a[m]**2)).min()
    def push(s,S,d,dd,mu=.45):
        x=S.x;a,q=s.co(x);q=q-(s.s0+d)
        if s.at is None and s.bump is not None:q=q-s.bump*d
        if s.at is None:m=np.where(q<0)[0];mv=-q[m][:,None]*s.dir;S.press[m]-=q[m]
        else:
            a=a-s.drag*d;m=np.where((np.abs(a)<s.r)&(q<np.sqrt(np.maximum(s.r**2-a*a,0))))[0];am,qm=a[m],q[m];l=np.sqrt(am*am+qm*qm)+1e-9;f=s.r/l
            na=np.where(qm<0,am,am*f);nq=np.where(qm<0,np.sqrt(s.r**2-am*am),qm*f);mv=(na-am)[:,None]*s.lat+(nq-qm)[:,None]*s.dir;S.press[m]+=np.sqrt(dot(mv,mv))
        if not len(m):return
        x[m]+=mv;t=x[m]-S.old[m]-s.lat*(s.drag*dd);t-=(t@s.dir)[:,None]*s.dir;x[m]-=t*mu
def near(X,A,B,r):
    # Точки из A рядом с точками из B
    i,j=np.where(A)[0],np.where(B)[0];o=np.zeros(len(X),bool)
    if len(i) and len(j):o[i]=np.linalg.norm(X[i][:,None]-X[j][None],axis=2).min(1)<r
    return o
def where(X,P,q):
    m=np.isin(P,q['on'])
    for k,v in(('x',np.abs(X[:,0])),('y',X[:,1]),('z',X[:,2])):
        if k in q:m=m&(v>=q[k][0])&(v<=q[k][1])
    return m
def mounts(X,P,bd):
    # Крепление держит точку на основе, пока её не оттянуло дальше срыва.
    o=[]
    for q in C['bolts']:
        m=where(X,P,q)
        if q.get('edge') or 'by' in q:m=m&bd
        if 'by' in q:m=near(X,m,(P==q['by'])&bd,.035)
        if 'spots' in q:
            k,at,w=q['spots'];v=np.abs(X[:,0]) if k=='x' else X[:,'xyz'.index(k)];m=m&(np.abs(v[:,None]-np.array(at))<w).any(1)
        o.append((m,q['slip']))
    return o
# ---- Силовая основа: лонжероны, моторный щит, пороги, стойки. Плавное поле, за которым идут крепления листов, твёрдое внутри и колёса.
class End:
    # Перед и зад. at — середина ствола, без него стена; turn — разворот стены, рад.
    def __init__(s,side,at=None,turn=0.,**k):
        s.side=side;s.e=e=-1 if side=='front' else 1;s.turn=turn;s.at=at;s.rock=Rock([np.sin(turn),0,-e*np.cos(turn)],None if at is None else at*e,**k);s.B=C['body']
    def zone(s,X):return X[:,2]*s.e>(.30 if s.e<0 else .95)
    def panels(s):return (1,2,5,6,15,16) if s.e<0 else (3,4,5,6,13,14)
    def touch(s,X,pn):return X[pn==(15 if s.e<0 else 14)]
    def wide(s,x):
        # Какая доля глубины доходит до этого места по ширине
        if s.at is None:return np.ones_like(x)
        a=np.maximum(np.abs(x-s.at)-.08,0)/C['beam']['pole'];return .1+.9/(1+a*a)
    def field(s,X,d):
        u=np.zeros_like(X);L,p=C['crush'][s.side];end=s.B[s.side]-s.B['round']*np.clip(np.abs(X[:,0])/.8,0,1)**4;q=np.clip((end-X[:,2]*s.e)/L,0,1);g=(1-q)**p
        if s.at is None and abs(s.turn)>.1:
            # Угол: дальше от угла основа отходит меньше.
            c=np.array([-(s.B['half']-.04)*np.sign(s.turn),0,s.e*(s.B[s.side]-.2)]);h=1/(1+np.maximum((X-c)@s.rock.dir,0)/.42)**2;return s.rock.dir*(d*h*(g>0))[:,None]
        u[:,2]=-s.e*d*g*s.wide(X[:,0])
        if s.at is not None:a=X[:,0]-s.at;u[:,0]=-np.sign(a)*C['beam']['pull']*d*d*sm(.1,.6,np.abs(a))*g
        return u
    def solids(s,d):
        o=[]
        for b in C['blocks']:
            c=np.array(b['at'],float)
            if c[2]*s.e<0:continue
            k=s.wide(c[:1])[0] if abs(s.turn)<.1 else .55;c[2]-=s.e*max(0,d*k-b['free']);o.append((c,np.array(b['half'])))
        return o
    def wheels(s,d):
        W=C['wheels'];o=[]
        for k in(-1,1):c=np.array([k*W['track'],W['radius'],s.e*W['axle']]);o.append(c+s.field(np.array([[c[0],c[1],c[2]+s.e*.18]]),d)[0]*W['give'])
        return o
class Side:
    # Левый борт. at — место ствола вдоль машины, без него широкий удар.
    def __init__(s,side,at=None,turn=0.,**k):s.at=at;s.rock=Rock([np.cos(turn),0,np.sin(turn)],at,**k);s.q=C['side']
    def zone(s,X):return X[:,0]<-.12
    def panels(s):return (0,1,3,5,13,14,15,16)
    def touch(s,X,pn):return X[(pn!=0)&(pn!=16)&(pn!=13)]
    def field(s,X,d):
        k=s.q;u=np.zeros_like(X);g=(1-np.clip((X[:,0]+C['body']['half'])/k['deep'],0,1))**k['power'];y=X[:,1]
        v=k['sill']+(1-k['sill'])*sm(*k['sill_y'],y)-(1-k['roof'])*sm(*k['roof_y'],y)
        if s.at is None:h=1-.75*sm(*k['ends'],np.abs(X[:,2]))
        else:
            b=X[:,2]-s.at;a=np.maximum(np.abs(b-s.rock.drag*d*.5)-.08,0)/k['pole'];h=1/(1+a*a);u[:,2]=-np.sign(b)*.6*d*d*sm(.1,.6,np.abs(b))*g
        # Порог и подоконная балка сходятся: дверь укорачивается по высоте и ломается поперёк.
        u[:,0]=d*g*v*h;u[:,1]=-(np.minimum(y,1.)-.6)*k['fold']*d*h*g;return u
    def solids(s,d):return []
    def wheels(s,d):
        W=C['wheels'];o=[]
        for a in(-1,1):c=np.array([-W['track'],W['radius'],a*W['axle']]);c[0]+=max(0,s.field(np.array([[-C['body']['half'],.4,c[2]]]),d)[0,0]-.05);o.append(c)
        return o
class Roof:
    # Крыша о землю: tilt — наклон на левый бок, nose — на лобовое.
    def __init__(s,side,tilt,nose,ridge):s.ridge=np.array(ridge);s.rock=Rock([np.sin(tilt),-np.cos(tilt)*np.cos(nose),np.sin(nose)*np.cos(tilt)]);s.q=C['roof']
    def zone(s,X):return X[:,1]>.55
    def panels(s):return (0,)
    def touch(s,X,pn):return X
    def field(s,X,d):
        # Стойки складываются: чем выше, тем дальше уходит; рама сжимается внутрь, и лист между ней ломается.
        k=s.q;n=s.rock.dir;h=sm(*k['y'],X[:,1]);a=X@n-s.rock.s0;w=np.maximum(d-a,0)+.16*d*sm(.5,.0,a-d);u=n*(h*w)[:,None]
        u[:,0]-=np.clip(X[:,0]/k['half'],-1,1)*k['pinch'][0]*d*h;u[:,2]-=np.clip((X[:,2]-k['mid'])/k['long'],-1,1)*k['pinch'][1]*d*h;return u
    def solids(s,d):return []
    def wheels(s,d):return []
SHAPES=C['shapes']
def scene(name):
    q=dict(SHAPES[name]);depth=C['depth'][q.pop('depth',{'left':'side'}.get(q['side'],q['side']))];return {'front':End,'rear':End,'left':Side,'roof':Roof}[q['side']](**q),depth
def run(name,tag=''):
    sc,D=scene(name);z=np.load(os.path.join(WORK,'mesh.npz'));P0,F0=z['skin_P'],z['skin_F'];part0=z['skin_part'];pan=np.zeros(len(P0),int);pan[F0]=z['skin_panel'][:,None];gl=np.zeros(len(P0),bool);gl[F0[z['skin_kind']=='glass']]=True
    use=sc.zone(P0)&np.isin(pan,sc.panels())&~gl;ft=use[F0].any(1)&np.isin(pan[F0[:,0]],sc.panels())&~gl[F0[:,0]];ids=np.unique(F0[ft]);re=np.full(len(P0),-1);re[ids]=np.arange(len(ids));X=P0[ids];F=re[F0[ft]];pn=pan[ids];fix=~use[ids]
    e,c=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0,return_counts=True);bd=np.zeros(len(X),bool);bd[e[c==1].ravel()]=True
    soft=np.ones(len(X));tough=np.ones(len(X))
    for q in C['stiff']:m=where(X,pn,q);soft[m]=q['k'];tough[m]=q.get('tough',1)
    S=Shell(X,F,soft=soft,yld=OPT['yld'],stiff=OPT['stiff'],weak=OPT['weak'],seed=1+list(SHAPES).index(name),tough=tough);S.part=part0[ids];S.w[fix]=0
    # Линии слома: расстояние от середины ребра до отрезка; линия чуть гуляет, как настоящий залом.
    mid=(X[S.H[:,0]]+X[S.H[:,1]])/2;hp=pn[S.H[:,0]]
    for i,q in enumerate(C['folds']):
        A=np.stack((np.abs(mid[:,0]),mid[:,2]),1) if q['ax']=='xz' else mid[:,[2,1]];a,b=np.array(q['a']),np.array(q['b']);l=np.linalg.norm(b-a);u=(b-a)/l;t=(A-a)@u;h=(A-a)@np.array([-u[1],u[0]])+.010*np.sin(t*17+i*2+S.seed)+.006*np.sin(t*41+i)
        sx=np.where(mid[:,0]<0,-1.,1.);z0=np.zeros(len(mid));line=np.stack((u[0]*sx,z0,z0+u[1]),1) if q['ax']=='xz' else np.stack((z0,z0+u[1],z0+u[0]),1);out=np.stack((z0,z0+1,z0),1) if q['ax']=='xz' else np.stack((sx,z0,z0),1)
        S.crease((np.isin(hp,q['on'])&(t>-.02)&(t<l+.02)&(mid[:,1]>(1.27 if 0 in q['on'] else 0)))*np.clip(1.6-np.abs(h)/.013,0,1),line,out,q['up'],q['weak'])
    if hasattr(sc,'ridge'):
        # Гребень под крышей: лист над ним ломается по линии, а от неё до боковин остаётся ровным.
        h,w,weak=C['roof']['ridge'];far=lambda A:np.min([(lambda t:(np.linalg.norm(A-a-np.clip(t,0,1)[:,None]*(b-a),axis=1)))((A-a)@(b-a)/((b-a)@(b-a)))+.012*np.sin(A[:,1]*19+S.seed)*np.sin(A[:,0]*13) for a,b in zip(sc.ridge[:-1],sc.ridge[1:])],0)
        sc.rock.bump=h*np.clip(1-np.abs(far(X[:,[0,2]]))/w,0,1)*(X[:,1]>1.25);k=np.clip(1.6-np.abs(far(mid[:,[0,2]]))/.013,0,1)*((hp==0)&(mid[:,1]>1.27));z0=np.zeros(len(mid))
        for a,b in zip(sc.ridge[:-1],sc.ridge[1:]):u=(b-a)/np.linalg.norm(b-a);S.crease(k*((mid[:,2]>=a[1])&(mid[:,2]<b[1])),np.stack((z0+u[0],z0,z0+u[1]),1),np.stack((z0,z0+1,z0),1),-.2,weak)
    log(name+tag,'точек',len(X),'рёбер',len(S.E),'цветов',len(S.eg),'шарниров',len(S.H),'цветов',len(S.hg))
    sc.rock.start(sc.touch(X,pn));M=[(m&~fix,q) for m,q in mounts(X,pn,bd)];mi=np.concatenate([np.where(m)[0] for m,_ in M]);ms=np.concatenate([np.full(m.sum(),q) for m,q in M]);off=np.zeros((len(mi),3))
    log('креплений',' '.join(str(int(m.sum())) for m,_ in M))
    sa=[];sb=[]
    for A,B,ax,r in C['seams']:
        i,j=np.where(np.isin(pn,A)&(np.abs(X[:,0])>ax)&bd)[0],np.where(np.isin(pn,B)&bd)[0]
        if len(i) and len(j):q=np.linalg.norm(X[i][:,None]-X[j][None],axis=2);k=q.min(1)<r;sa.append(i[k]);sb.append(j[q.argmin(1)[k]])
    sa=np.concatenate(sa) if sa else np.zeros(0,int);sb=np.concatenate(sb) if sb else np.zeros(0,int);sl=np.maximum(np.linalg.norm(X[sa]-X[sb],axis=1),.002);alive=np.ones(len(sa),bool)
    # Крыша, лёжа на земле, выше целой не вырастает: лишний лист уходит в складки вниз.
    q0=X[:,1]+.012 if name.startswith('roof') else None
    if q0 is not None:S.squash=C['roof']['squash']
    n=int(OPT['steps']);dt=OPT['time']/n;out=[];pl=[];pr=[];t0=time.time();rad=.55*min(C['size'][16],.026);snap=[int(round(n*d/D[-1])) for d in D]
    for i in range(1,n+1):
        d=D[-1]*i/n;S.step(dt,OPT['damp']);S.edges();S.bend(dt)
        if i%8==1:S.findpairs(rad)
        S.repel()
        tg=X[mi]+sc.field(X[mi],d)+off;q=S.x[mi]-tg;l=np.sqrt(dot(q,q))+1e-9;ov=np.maximum(l-ms,0)/l;off+=q*ov[:,None];S.x[mi]-=q*(1-ov)[:,None]*.5
        if alive.any():
            u,v=sa[alive],sb[alive];q=S.x[u]-S.x[v];l=np.sqrt(dot(q,q))+1e-9;c=(q*((l-sl[alive])/l*.4)[:,None]);np.add.at(S.x,u,-c);np.add.at(S.x,v,c);al=np.where(alive)[0];alive[al[l>.05]]=False
        for (c0,h) in sc.solids(d):
            q=S.x-c0;m=(np.abs(q)<h).all(1)
            if m.any():g=h-np.abs(q[m]);k=g.argmin(1);w=np.where(m)[0];S.x[w,k]+=np.sign(q[w,k])*g[np.arange(len(w)),k]
        W=C['wheels']
        for c0 in sc.wheels(d):
            # Шина: наружу вбок, если ближе, иначе по кругу
            q=S.x-c0;l=np.sqrt(q[:,1]**2+q[:,2]**2)+1e-9;m=(np.abs(q[:,0])<W['half'])&(l<W['tyre']);w=np.where(m)[0]
            if len(w):
                side=W['half']-np.abs(q[w,0]);rr=W['tyre']-l[w];b=side<rr;S.x[w[b],0]+=np.sign(q[w[b],0])*side[b];w2=w[~b];S.x[w2,1:]+=q[w2,1:]*(W['tyre']/l[w2]-1)[:,None]
        sc.rock.push(S,d,D[-1]/n)
        if q0 is not None:S.x[:,1]=np.minimum(S.x[:,1],q0)
        S.x[fix]=X[fix];S.finish(dt)
        if i%2==0:S.flow()
        if i in snap:
            fo=np.zeros(len(X))
            for k in range(4):np.maximum.at(fo,S.H[:,k],S.plast*(1 if k<2 else .5))
            out.append(S.x.copy());pl.append(fo);pr.append(S.press.copy());r=np.linalg.norm(S.x[S.E[:,0]]-S.x[S.E[:,1]],axis=1)/S.l0;log('глубина %.2f'%d,'пар',len(S.pairs),'длина рёбер 1/50/99%% %.2f/%.2f/%.2f'%tuple(np.percentile(r,[1,50,99])),'заломов >20°',int((S.plast>.35).sum()),'сек %.0f'%(time.time()-t0),'nan' if np.isnan(S.x).any() else '')
    np.savez(os.path.join(WORK,'shape_%s.npz'%(name+tag)),ids=ids,X=np.stack(out),fold=np.stack(pl),press=np.stack(pr))
    K=['paint','gap','black','chrome','glass'];al=np.repeat(P0[None],len(out),0);al[:,ids]=np.stack(out)
    dump('shape_%s.bin'%(name+tag),P=al,F=F0,panel=z['skin_panel'],kind=[K.index(k) for k in z['skin_kind']],N=z['skin_N'],P0=P0)
def go():
    for n in (list(SHAPES) if ARGS[0]=='all' else ARGS[0].split(',')):
        a=n.split(':');keep=dict(OPT)
        if len(a)>2:OPT.update({k:float(v) for k,v in (q.split('=') for q in a[2].split(';'))})
        run(a[0],a[1] if len(a)>1 else '');OPT.clear();OPT.update(keep)
main(go)
