# Общее: журнал, метка конца, распаковка sedans-data.js. Те же строки и числа, что в flatGeo из game.js.
import sys,os,json,base64,time,traceback
import numpy as np
HERE=os.path.dirname(os.path.abspath(__file__));GAME=os.path.join(HERE,'..','..','Bokovoy')
ARGS=sys.argv[sys.argv.index('--')+1:];WORK=ARGS[0];ARGS=ARGS[1:]
T0=time.time()
def log(*a):
    with open(os.path.join(WORK,'log.txt'),'a',encoding='utf8') as f:f.write('%6.1f '%(time.time()-T0)+' '.join(map(str,a))+'\n')
def main(f):
    try:f();end='готово'
    except BaseException:end=traceback.format_exc()
    with open(os.path.join(WORK,'done.txt'),'w',encoding='utf8') as g:g.write(end+'\n')
    os._exit(0)
def load(car=0):
    s=open(os.path.join(GAME,'sedans-data.js'),encoding='utf8').read()
    s=s[s.index('sedanPacks=')+11:].strip().rstrip(';')
    d=json.loads(s)[str(car)];b=base64.b64decode(d['data']);out=[]
    for panel,kind,cnt,n,off,*rest in d['rows']:
        p=np.frombuffer(b,'<i2',cnt*3,off).reshape(-1,3)*1e-4;off+=cnt*6
        if rest and rest[0]:off+=cnt*4
        q=np.frombuffer(b,'i1',cnt*3,off).reshape(-1,3)/127;off+=cnt*3+(cnt&1)
        ix=np.frombuffer(b,'<u2',n,off).reshape(-1,3).astype(int)
        out.append(dict(panel=panel,kind=kind,p=p.astype(float),n=q.astype(float),t=ix))
    return out,d['spec']
def weld(p,eps=2e-4):
    # Точки в одном месте становятся одной; возвращает номер новой точки для каждой старой и сами точки.
    k=np.round(p/eps).astype(np.int64);_,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True)
    return inv.reshape(-1),p[first]
def dump(name,**a):
    # Массивы одним файлом для просмотра на странице: длина заголовка, заголовок json, числа.
    h=[];b=b''
    for k,v in a.items():
        v=np.asarray(v);v=v.astype('<f4') if v.dtype.kind=='f' else v.astype('<i4');h.append([k,'f' if v.dtype.kind=='f' else 'i',list(v.shape),len(b)]);b+=v.tobytes()
    s=json.dumps(h).encode();s+=b' '*(-len(s)%4)
    with open(os.path.join(WORK,name),'wb') as f:f.write(len(s).to_bytes(4,'little')+s+b)
