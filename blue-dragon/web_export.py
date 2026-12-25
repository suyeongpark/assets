"""dragon.py를 웹용으로 가볍게 다시 만들고 움직임에 필요한 정보(몸을 따라간 위치, 관절, 흔들림)를 붙여 web/src/dragon.bin.gz로 내보낸다.
  python web_export.py      (이어서 web 폴더에서 npm run build)
dragon.py의 색이나 모양을 바꿔도 이 스크립트만 다시 돌리면 웹에도 반영된다."""
import os, json, gzip, shutil, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); src = open(HERE+'/dragon.py').read(); src = src[:src.index('objs = [m.done()')]
def r(a, b, n=1):
    global src
    assert src.count(a) == n, (src.count(a), a); src = src.replace(a, b)
# ── 가볍게: 비늘은 노멀맵을 믿고 면을 줄이고, 털과 관도 줄인다
r("def scale_shape(nx=5, ny=6):", "def scale_shape(nx=3, ny=4):"); r("np.meshgrid(np.linspace(0, 1, 6), np.linspace(0, 1, 5), indexing='ij')", "np.meshgrid(np.linspace(0, 1, 4), np.linspace(0, 1, 3), indexing='ij')")
r("    p = curve(pts, n) if spline", "    n = max(5, int(round(n*.55))); sides = max(3, int(round(sides*.75))); p = curve(pts, n) if spline")
r("np.linspace(.002, 1, 1000); th = np.arange(40)/40*2*np.pi", "np.linspace(.002, 1, 500); th = np.arange(24)/24*2*np.pi"); r("quads(1000, 40)", "quads(500, 24)")
r("pts.max(0)+.5, .028)", "pts.max(0)+.5, .042)"); r("step=.0105", "step=.0155"); r(".05, 1., .75)], .013, 5)", ".05, 1., .75)], .017, 5)")
# ── 기록: 조각마다 어디에 붙어 있는지 남긴다
r("B = {k: Mesh(k, m) for", """HINT = {}; CTX = dict(part='body'); LEGS = []; REC = []
_add = Mesh.add
def add2(s, v, f, t, ramp, det=None):
    v = np.asarray(v, float); _add(s, v, f, t, ramp, det); n = len(v); root = HINT.pop('root', v); al = HINT.pop('along', np.zeros(n)); ln = HINT.pop('len', np.zeros(n)); wx = np.zeros(n)
    if 'wh' in CTX: w = CTX['wh']; tr = cKDTree(w); own = s.n == 'Whiskers' and n > 400; wx = tr.query(v if own else root)[1]/(len(w)-1)+(0 if own else al*ln/np.linalg.norm(np.diff(w, axis=0), axis=1).sum()); al = al*0
    REC.append((s.n, dict(root=np.array(root), flex=al*ln, u=np.full(n, -1.) if 'ur' not in CTX else CTX['ur'][0]+(CTX['ur'][1]-CTX['ur'][0])*HINT.pop('al2', al), wx=wx, part=CTX['part'], side=CTX.get('side', 0), seed=np.full(n, len(REC)*.6180339 % 1) if ln.any() else np.zeros(n))))
Mesh.add = add2
B = {k: Mesh(k, m) for""")
r("indexing='ij'); i, j = i.ravel(), j.ravel(); dst.add(", "indexing='ij'); i, j = i.ravel(), j.ravel(); HINT.update(root=np.repeat(p[:1], n*sides, 0), along=np.repeat(u, sides), al2=np.repeat(u, sides), len=np.full(n*sides, np.linalg.norm(np.diff(p, axis=0), axis=1).sum())); dst.add(")
r("    dst.add(v.reshape(-1, 3), (SF[None]", "    HINT['root'] = np.repeat(p if xf is None else xf(p), k, 0); dst.add(v.reshape(-1, 3), (SF[None]")
r("B['Head'].add(hv", "CTX['part'] = 'head'; B['Head'].add(hv"); r("for i in range(95):", "CTX['part'] = 'body'\nfor i in range(95):"); r("fur([(.62", "CTX['part'] = 'head'\nfur([(.62"); r("for i in range(46):", "CTX['part'] = 'body'\nfor i in range(46):")
r("wp = my(wq, s); wrad", "wp = my(wq, s); CTX['wh'] = curve(wp, 900); CTX['side'] = s; wrad"); r("    tooth = lambda a, b, r:", "    CTX.pop('wh', None)\n    tooth = lambda a, b, r:")
r("    toes = []\n", "    CTX['part'] = f'leg{len(LEGS)}'; LEGS.append(dict(sh=sh, E=E, W=Wr, u=float(pu))); toes = []\n")
r("for u0, u1, a0, turn, w, o0 in", "CTX['part'] = 'body'\nfor u0, u1, a0, turn, w, o0 in"); r("    x = np.linspace(0, 1, 15); q, n = surf(u0", "    CTX['ur'] = (u0, u1); x = np.linspace(0, 1, 15); q, n = surf(u0")
i = src.index("OC = A([[1, 0, 0]"); src = src[:i]
G = {'__file__': HERE+'/dragon.py', '__name__': 'dragon'}; exec(compile(src, 'dragon.py', 'exec'), G); B, H, HO, HS, path, LEGS, REC, nz, cKDTree = (G[k] for k in ('B', 'H', 'HO', 'HS', 'path', 'LEGS', 'REC', 'nz', 'cKDTree')); N = len(path); 
# 가까운 다른 마디에 잘못 붙지 않도록 척추가 아니라 몸 표면에서 가장 가까운 곳을 찾는다
su, st = np.meshgrid(np.linspace(0, 1, 1800), np.arange(48)/48*2*np.pi, indexing='ij'); su = su.ravel(); tree = cKDTree(G['surf'](su, st.ravel(), 0.)[0]); inv = np.linalg.inv(np.stack([G['hf'], G['hl'], G['hu']])); sm = lambda x, a, b: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def attrs(v, a):
    """몸 위치 u, 관절 묶음 시작 번호 b, 관절 가중치 w(3). 묶음: 1 머리-턱, 4+3k 다리 k의 어깨-팔꿈치-손목"""
    n = len(v); root = a['root']; w = np.zeros((n, 3)); u = np.ones(n); b = np.zeros(n, int); own = len(np.unique(root[:50], axis=0)) > 40
    if a['part'] == 'body': u = np.where(a['u'] >= 0, a['u'], su[tree.query(root)[1]])
    elif a['part'] == 'head': q = ((root-HO)/HS)@inv; b[:] = 1; w[:, 0] = 1; w[:, 1] = sm(q[:, 0], -.28, .12)*sm(-q[:, 2], .24+.13*q[:, 0], .31+.13*q[:, 0])*(a['side'] == 0 or not a['wx'].any())
    else:
        k = int(a['part'][3:]); L = LEGS[k]; b[:] = 4+3*k; u[:] = L['u']; w[:, 0] = 1; d1, d2 = nz(L['E']-L['sh']), nz(L['W']-L['E']); w[:, 1] = sm((root-L['E'])@nz(d1+d2), -.16, .16)*sm((root-L['sh'])@d1, .1, .4); w[:, 2] = sm((root-L['W'])@d2, -.14, .14)*(w[:, 1] > .5)
    return u, b, w
pal_rows = G['NR']; groups = dict(scale=['BodyScales', 'LimbScales'], fin=['Fins'], spine=['Spines', 'Claws'], hair=['Mane', 'Whiskers'], tooth=['Teeth'], skin=['Body', 'Head', 'Legs'], belly=['BellyPlates'], mouth=['HeadMouth'], antler=['Horns'], eye=['Eyes'], aura=['Aura'])
# 여의주
g = np.linspace(0, np.pi, 25); h = np.arange(40)/40*2*np.pi; GG, HH = np.meshgrid(g, h, indexing='ij'); pv = np.stack([np.sin(GG)*np.cos(HH), np.sin(GG)*np.sin(HH), np.cos(GG)], -1).reshape(-1, 3)
lo, hi = np.full(3, 1e9), np.full(3, -1e9); out = {}
for name, meshes in groups.items():
    V, F, NO, T, D, U, BB, WW, FX, WX, SD, SI = ([] for _ in range(12)); off = 0
    for mn in meshes:
        m = B[mn]; recs = [a for q, a in REC if q == mn]; assert len(recs) == len(m.v), (mn, len(recs), len(m.v)); base = 0
        for v, f, uv, det, a in zip(m.v, m.f, m.uv, m.d, recs):
            f = f-base; base += len(v); K = f.shape[1]; e = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]])
            if K == 4: e = e+np.cross(v[f[:, 2]]-v[f[:, 0]], v[f[:, 3]]-v[f[:, 0]])
            nn = np.zeros_like(v); [np.add.at(nn, f[:, i], e) for i in range(K)]; nn = nz(nn); u, b, w = attrs(v, a); loops = f.ravel(); key = np.concatenate([loops[:, None], np.round(uv*4096), np.round(det*4096)], 1).astype(np.int64); _, first, ix = np.unique(key, axis=0, return_index=True, return_inverse=True); ix = ix.reshape(-1, K); lv = loops[first]
            tri = ix if K == 3 else np.concatenate([ix[:, [0, 1, 2]], ix[:, [0, 2, 3]]]); V.append(v[lv]); NO.append(nn[lv]); T.append(uv[first]); D.append(det[first]); U.append(u[lv]); BB.append(b[lv]); WW.append(w[lv]); FX.append(a['flex'][lv]); WX.append(a['wx'][lv]); SD.append(a['seed'][lv]); SI.append(np.full(len(lv), a['side']*bool(a['wx'].any()))); F.append(tri+off); off += len(lv)
    out[name] = [np.concatenate(x) for x in (V, NO, T, D, U, BB, WW, FX, WX, SD, SI, F)]
pearl = np.array(G['pearl']); pq = [(i*40+j, i*40+(j+1)%40, (i+1)*40+(j+1)%40, (i+1)*40+j) for i in range(24) for j in range(40)]; pq = np.array(pq); n = len(pv); w = np.ones((n, 3)); out['pearl'] = [pearl+pv*G['pr'], pv, np.zeros((n, 2)), np.zeros((n, 2)), np.full(n, LEGS[0]['u']), np.full(n, 4), w, np.zeros(n), np.zeros(n), np.zeros(n), np.zeros(n), np.concatenate([pq[:, [0, 1, 2]], pq[:, [0, 2, 3]]])]
for o in out.values(): lo = np.minimum(lo, o[0].min(0)); hi = np.maximum(hi, o[0].max(0))
blob = bytearray(); meta = dict(lo=lo.tolist(), hi=hi.tolist(), meshes={}); tris = verts = 0
def put(a): a = np.ascontiguousarray(a); blob.extend(b'\0'*(-len(blob) % 4)); o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size), a.dtype.name]
for name, (v, no, t, d, u, b, w, fx, wx, sd, si, f) in out.items():
    f = f.astype(np.uint32); n = len(v); u8 = lambda x: np.clip(np.round(x*255), 0, 255).astype(np.uint8); order = np.full(n, -1); fl = f.ravel(); _, fi = np.unique(fl, return_index=True); seq = fl[np.sort(fi)]; order[seq] = np.arange(len(seq)); f = order[f].astype(np.uint32); v, no, t, d, u, b, w, fx, wx, sd, si = (x[seq] for x in (v, no, t, d, u, b, w, fx, wx, sd, si)); n = len(v)
    pos = np.zeros((n, 4), np.uint16); pos[:, :3] = np.round((v-lo)/(hi-lo)*65535); pos[:, 3] = np.round(np.clip(u, 0, 1)*65535); nr = np.zeros((n, 4), np.int8); nr[:, :3] = np.round(no*127); nr[:, 3] = si*127; uv = np.concatenate([u8(t), u8(d)], 1); jw = np.concatenate([b[:, None].astype(np.uint8), u8(w)], 1); fl_ = np.stack([u8(fx/2.6), u8(wx/1.15), u8(sd), np.zeros(n, np.uint8)], 1)
    meta['meshes'][name] = dict(pos=put(pos), nor=put(nr), uv=put(uv), joint=put(jw), flex=put(fl_), index=put(f.astype(np.uint16) if n < 65536 else f)); tris += len(f); verts += n
# 척추: 위치와 등 방향, 관절 축
at = G['at']; us = np.linspace(0, 1, 512); meta['path'] = np.round(at(path, us), 4).ravel().tolist(); meta['up'] = np.round(at(G['uu'], us), 4).ravel().tolist(); meta['length'] = float(G['LEN']); meta['rad'] = np.round(G['RAD'](us), 3).tolist()
meta['legs'] = [dict(sh=L['sh'].tolist(), E=L['E'].tolist(), W=L['W'].tolist(), u=L['u']) for L in LEGS]; meta['head'] = dict(o=HO.tolist(), f=G['hf'].tolist(), l=G['hl'].tolist(), u=G['hu'].tolist(), s=HS, neck=H((-.55, 0, .02)).tolist(), jaw=H((-.12, 0, -.22)).tolist(), eyes=[H((.42, s*.36, .29)).tolist() for s in (1, -1)], mouth=H((1.3, 0, -.38)).tolist()); meta['pearl'] = pearl.tolist()
js = json.dumps(meta, separators=(',', ':')).encode(); js += b' '*(-len(js) % 4); raw = np.uint32(len(js)).tobytes()+js+bytes(blob); open(HERE+'/web/src/dragon.bin.gz', 'wb').write(gzip.compress(raw, 9))
for x in ('palette', 'palette_glow', 'detail_scale', 'detail_hair'): shutil.copy(f'{HERE}/{x}.png', f'{HERE}/web/src/{x}.png')
print('web tris', tris, 'verts', verts, 'raw MB', round(len(raw)/1e6, 1), 'gz MB', round(os.path.getsize(HERE+'/web/src/dragon.bin.gz')/1e6, 1)); print({k: len(o[-1]) for k, o in out.items()})
