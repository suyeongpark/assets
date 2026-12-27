"""모델을 화면이 읽는 묶음(web/src/scene.bin.gz)으로 저장한다. 글로벌 좌표는 모델 그대로(z가 위)이고, 화면에서 (x, z, -y)로 바꾼다.
자리는 메시마다의 상자를 65535로 나눈 정수, 법선은 -127~127, 그림 좌표도 정수. 앞 점과의 차를 적어 압축이 잘 되게 한다"""
import gzip, json, os, struct
import numpy as np
from kit import FLOOR, WALL, SIZE, IMG
T = {'u1': np.uint8, 'i1': np.int8, 'u2': np.uint16, 'i2': np.int16, 'u4': np.uint32, 'i4': np.int32, 'f4': np.float32}
class Pack:
    def __init__(s): s.D, s.b, s.n = {}, [], 0
    def put(s, name, t, a): a = np.asarray(a).astype(T[t]); b = a.tobytes(); s.D[name] = [t, s.n, int(a.size)]; b += b'\0'*(-len(b) % 4); s.b.append(b); s.n += len(b)
    def save(s, f): h = json.dumps(s.D, separators=(',', ':'), ensure_ascii=False).encode(); h += b' '*(-len(h) % 4); open(f, 'wb').write(gzip.compress(struct.pack('<I', len(h))+h+b''.join(s.b), 9, mtime=0)); print(os.path.basename(f), round(os.path.getsize(f)/1e6, 2), 'MB', flush=True)
wrap = lambda a: ((a+32768) & 65535)-32768
def geometry(me, m):
    n = len(me.vertices); V = np.zeros(n*3, 'f4'); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); me.calc_loop_triangles(); k = len(me.loop_triangles); L = np.zeros(k*3, 'i4'); me.loop_triangles.foreach_get('loops', L); N = np.zeros(len(me.loops)*3, 'f4'); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); vi = np.zeros(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', vi)
    lo, hi = V.min(0), V.max(0); P = np.round((V-lo)/np.maximum(hi-lo, 1e-6)*65535).astype(np.int64)[vi[L]]; Q = np.round(N[L]*127).astype(np.int64); cols = [P, Q]; uvb = None
    if me.uv_layers: U = np.zeros(len(me.loops)*2, 'f4'); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2)*(SIZE.get(m) or (1, 1)); a, b = U.min(0), U.max(0); cols.append(np.round((U-a)/np.maximum(b-a, 1e-6)*65535).astype(np.int64)[L]); uvb = [*a.tolist(), *b.tolist()]
    if me.color_attributes: C = np.zeros(len(me.loops)*4, 'f4'); me.color_attributes[0].data.foreach_get('color', C); cols.append(np.round(np.sqrt(np.clip(C.reshape(-1, 4)[:, :3], 0, 1))*255).astype(np.int64)[L])
    A = np.concatenate(cols, 1); _, first, inv = np.unique(A, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); o = np.argsort(first); r = np.empty_like(o); r[o] = np.arange(len(o)); return A[first[o]], r[inv], [*lo.tolist(), *hi.tolist()], uvb, len(cols) > (3 if uvb else 2)
def save(WEB, OBJ, extra):
    K = Pack(); S, M = {}, []
    for o in OBJ:
        if o.parent.name in ('Ground', 'Hands'): continue
        S.setdefault(o.data.name, []).append(o)
    pos, nor, uv, col, idx = [], [], [], [], []; nv = ni = nu = nc = 0
    for name, L in S.items():
        me = L[0].data; m = me.materials[0].name; A, I, box, uvb, vc = geometry(me, m); n = len(A); d = lambda a: wrap(np.diff(a, axis=0, prepend=0)); pos.append(d(A[:, :3]).T.ravel()); nor.append(A[:, 3:6].T.ravel()); j = 6
        if uvb: uv.append(d(A[:, 6:8]).T.ravel()); j = 8
        if vc: col.append(A[:, j:j+3].T.ravel())
        hi = np.maximum.accumulate(np.r_[-1, I])[:-1]; idx.append(hi+1-I); r3 = lambda v: round(float(v), 4)
        M.append([name, L[0].parent.name, m, n, len(I), [r3(v) for v in box], [r3(v) for v in uvb] if uvb else 0, int(vc), [[r3(v) for v in (*o.location, o.rotation_euler.z, *o.scale)] for o in L]])
    K.D['meshes'] = M; K.put('pos', 'i2', np.concatenate(pos)); K.put('nor', 'i1', np.concatenate(nor)); K.put('uv', 'i2', np.concatenate(uv)); K.put('col', 'u1', np.concatenate(col)); q = np.concatenate(idx); K.put('idx', 'u2' if q.max() < 65536 else 'u4', q)
    for k, v in extra.items(): K.D[k] = v
    K.save(WEB+'/scene.bin.gz'); json.dump(dict(floor=FLOOR, wall=WALL), open(WEB+'/nav.json', 'w'), separators=(',', ':')); print('nav', os.path.getsize(WEB+'/nav.json'), len(FLOOR), len(WALL), '점', sum(m[3] for m in M), '삼각형', sum(m[4]//3*len(m[8]) for m in M), '묶음', len(M))
    open(WEB+'/glass.jpg', 'wb').write(IMG['glass'].packed_file.data)
