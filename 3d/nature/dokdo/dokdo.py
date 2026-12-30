"""독도 3D 모델. 실행: python dokdo.py  (bpy 4.5, numpy)
환경 변수: VOX=2 (거친 시험), PREVIEW=day,night (그 장면만 작게, 내보내기 생략), OUT=폴더
자료: 해안선·절벽·길·건물·봉우리의 자리와 높이 - (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽, z 해발 [m], 원점 북위 37.2415도 동경 131.8670도. 높이를 과장하지 않는다."""
import os, sys, time, json, gzip
from math import pi, sin, cos, hypot, atan2, radians
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import terrain as T
from terrain import ss, noise, fbm, ridge, poly, line
from mesher import nets
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.environ.get('OUT', HERE); PV = [s for s in os.environ.get('PREVIEW', '').split(',') if s]; VOX = float(os.environ.get('VOX', 1.)); T0 = time.time(); FINE = VOX <= 1.2
def log(*a): print(f'[{time.time()-T0:5.0f}s]', *a, flush=True)

# ── 1. 바위 결. 아래는 층이 뚜렷한 응회암과 덩어리진 응회각력암, 위는 세로로 갈라진 조면안산암
DYKE = [((-210, -14), (-118, -92), 5.), ((-262, -52), (-226, -150), 4.), ((112, -196), (212, -176), 5.), ((270, -196), (284, -296), 4.5), ((346, -150), (362, -210), 3.5), ((-150, 214), (-74, 196), 3.5), ((226, -120), (300, -8), 3.)]       # 밝은 조면암맥: 두 끝과 반너비
def cap(x, y): return np.where(np.asarray(x) < 60, 64+(fbm(np.asarray(x)/55, np.asarray(y)/55, o=2)-.5)*56, 55+(fbm(np.asarray(x)/45, np.asarray(y)/45, o=2)-.5)*50)    # 두 암층의 경계 높이
def beds(x, y, z): return z+.10*x*np.where(x < 60, -1, 1)*.6+.07*y+(fbm(x/60, y/60, o=2)-.5)*14        # 층은 조금씩 기울고 휜다
def kind(x, y, z):
    """(조면안산암 0~1, 조면암맥 0~1)"""
    t = ss(-6, 6, z-cap(x, y)-(noise(x/14, y/14, z/9.)-.5)*16); d = 0
    for a, b, w in DYKE:
        q, _, _, u = line(x, y, [(*a, 0), (*b, 0)]); w2 = w*(.15+1.7*noise(u/19., z/21.+a[0])); d = np.maximum(d, ss(w2+1.6, w2-1.4, np.abs(q*np.sign((x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]))+(noise(u/13., z/15.)-.5)*13+(noise(x/4., y/4., z/4.)-.5)*3)))
    return t, d
def cells(x, y, z, s):          # 덩어리: 가장 가까운 두 씨앗까지 거리의 차이. 0이면 틈
    x, y, z = x/s, y/s, z/s; i, j, k = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64), np.floor(z).astype(np.int64); a = np.full(x.shape, 9.); b = a.copy(); h = np.zeros(x.shape)
    for p in range(27):
        dx, dy, dz = p % 3-1, p//3 % 3-1, p//9-1; I, J, K = i+dx, j+dy, k+dz; e = (I+T._h(I, J, K)-x)**2+(J+T._h(I+91, J, K)-y)**2+(K+T._h(I, J+57, K)-z)**2; m = e < a; b = np.where(m, a, np.minimum(b, e)); h = np.where(m, T._h(I+7, J+3, K), h); a = np.where(m, e, a)
    return np.sqrt(b)-np.sqrt(a), h
def carve(x, y, z, steep, small=1.):
    """바위면을 바깥(+)과 안(-)으로 미는 거리"""
    t, dk = kind(x, y, z); b = beds(x, y, z); hi = ss(1, 9, z); wx, wy = x+4*(noise(y/9, z/9.)-.5), y+4*(noise(x/9, z/9.+3)-.5)
    # 응회암: 굳기가 다른 층이 턱과 홈을 만든다. 자리마다 층이 또렷한 정도가 다르다
    v = ss(.32, .62, noise(x/38, y/38, z/30.+2)); lay = ((noise(b/5.2, x/70., y/70.)-.5)*5.2+(noise(b/2.1+9, x/40., y/40.)-.5)*3.2+(noise(b/.95+4, x/25., y/25.)-.5)*1.5)*(.25+.75*v)
    c, ch = cells(wx, wy, z*1.15, 7.5); c2, ch2 = cells(wx, wy, z, 3.1); blk = (ch-.5)*3.4-1.9*ss(.16, 0, c)+((ch2-.5)*1.1-.7*ss(.14, 0, c2)); pock = -2.6*ss(.66, .80, noise(x/3.6, y/3.6, z/2.6))*ss(.5, .66, noise(x/19, y/19, z/13.+7))          # 벌집처럼 파인 구멍
    tuff = lay+blk*(1.15-.6*v)+pock+(fbm(x/24, y/24, z/30., 3)-.5)*9
    # 조면안산암과 암맥: 세로 틈과 기둥
    rib = (ridge(wx/7.5, wy/7.5, z/70.)-.6)*4.4+(ridge(wx/2.9, wy/2.9, z/34.)-.6)*1.7; vol = rib*(.5+.8*noise(x/17, y/17, z/40.))+(fbm(x/15, y/15, z/20., 3)-.5)*7+(ch2-.5)*1.1
    d = tuff*(1-t)+vol*t; d = d+dk*(1.4+(ridge(wx/2.6, wy/2.6, z/22.)-.6)*2.2-d*.55); return np.minimum(d, 3.2)*steep*(.4+.6*hi)*small
def solid(H, xs, ys, zmax, h, holes=(), path=None, small=1.):
    zs = np.arange(-7., zmax, h); X, Y = np.meshgrid(xs, ys, indexing='ij'); gx, gy = np.gradient(H, h); g = np.hypot(gx, gy); cb = 1/np.sqrt(1+np.minimum(g, 6)**2); steep = ss(.7, 1.5, g)
    for _ in range(3): steep[1:-1, 1:-1] = np.maximum(steep[1:-1, 1:-1], .25*(steep[2:, 1:-1]+steep[:-2, 1:-1]+steep[1:-1, 2:]+steep[1:-1, :-2]))
    steep = np.maximum(steep, .22*ss(.25, .7, g))
    if path is not None: steep = steep*ss(1.4, 5, path)
    F = np.empty((len(xs), len(ys), len(zs)), np.float32); lim = 1.8*h+11*(steep > .02)*small
    for k, z in enumerate(zs):
        f = (H-z)*cb; m = (np.abs(f) < lim) & (steep > .02) & (z > -6.6)
        if m.any(): f[m] += carve(X[m], Y[m], np.full(m.sum(), z), steep[m], small)
        for a, b, r, lo, hi in holes:
            if lo-1 < z < hi+3: f = T.hole(f, X, Y, z, a, b, r, lo, hi)
        F[:, :, k] = f
    return F, zs
def blunt(F, zs, h, path, z0=24.):      # 폭 5m가 안 되는 가시와 얇은 날을 무디게: 깎았다가 다시 불린다. 길 둘레는 그대로 두고, 크게 깎인 자리 위에는 아무것도 남기지 않는다
    n = max(1, int(round(1/h))); k0 = np.searchsorted(zs, z0); G = F[:, :, k0:]; C = np.clip(G, -3, 3); o = np.pad(C, 4*n, mode='edge')
    def near(o, f, box):
        q = o.copy(); D = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)]+([(1, 1, 0), (1, -1, 0), (-1, 1, 0), (-1, -1, 0)] if box else [])
        for d in D: f(q, np.roll(o, [v*n for v in d], (0, 1, 2)), out=q)
        return q
    for f in (np.minimum, np.maximum): o = near(near(o, f, 0), f, 1)
    p = 4*n; o = o[p:-p, p:-p, p:-p]; cut = np.maximum(C-o-.45-2*ss(z0+8, z0, zs[k0:]), 0)*(G > -3); cut = np.maximum(cut, 2.5*np.maximum.accumulate(np.maximum(cut-1.7, 0), axis=2))*ss(3, 7, path)[:, :, None]; F[:, :, k0:] = G-cut; return F
def blur(o, r):       # 상자 흐림
    for ax in range(3):
        c = np.cumsum(np.pad(o, [(r+1, r) if a == ax else (0, 0) for a in range(3)], mode='edge'), axis=ax, dtype=np.float32); n = o.shape[ax]; o = (np.take(c, np.arange(2*r+1, 2*r+1+n), ax)-np.take(c, np.arange(n), ax))/(2*r+1)
    return o
def shade(F, P, org, h, R=(3, 9)):            # 둘레가 막힌 정도: 굴과 틈은 어둡다
    a = 1.; o = (F > 0).astype(np.float32); q = np.clip(np.round((P-org)/h).astype(int), 0, np.array(F.shape)-1)
    for r, w in zip(R, (.75, .85)): b = blur(o, max(1, int(round(r/h))))[q[:, 0], q[:, 1], q[:, 2]]; a = a*(1-w*np.clip((b-.5)*2.2, 0, 1)); a = a*(1+.18*np.clip((.42-b)*2.5, 0, 1))
    return np.clip(a, 0, 1)
def whole(P, Q, k=.1):              # 허공에 뜬 부스러기를 버린다: 이어진 덩어리 가운데 가장 큰 것의 k배보다 작은 것
    L = np.arange(len(P))
    while True:
        m = L[Q].min(1); N = L.copy(); np.minimum.at(N, Q.ravel(), np.repeat(m, 4)); N = N[N]
        if (N == L).all(): break
        L = N
    c = np.bincount(L, minlength=len(P)); return Q[c[L[Q[:, 0]]] >= c.max()*k]
def trim(P, Q, A, z0): Q = whole(P, Q); Q = Q[~(P[Q][:, :, 2] < z0).all(1)]; u, k = np.unique(Q, return_inverse=True); return P[u], k.reshape(Q.shape), A[u]
VP, VQ, VA, VN = [], [], [], 0
def give(P, Q, a):
    global VN; VP.append(P); VQ.append(Q+VN); VA.append(a); VN += len(P)
HF = {}
for n in ('서도', '동도'):
    P = T.COAST[n]; xs, ys = np.arange(P[:, 0].min()-(58 if n == '서도' else 9), P[:, 0].max()+9, VOX), np.arange(P[:, 1].min()-9, P[:, 1].max()+9, VOX); X, Y = np.meshgrid(xs, ys, indexing='ij'); H, I = T.land(n, X, Y); H = np.where(I['sd'] < 0, np.minimum(H, T.bed(X, Y, I['sd'])-.6), H); HF[n] = (xs, ys, H, I['path'])
    F, zs = solid(H, xs, ys, H.max()+6, VOX, T.HOLES[n], I['path']); F = blunt(F, zs, VOX, I['path']); F = np.maximum(F, 5.5-np.sqrt((X-174)**2+(Y+148)**2)[:, :, None]-np.maximum(np.abs(zs-64)-6, 0)*.8).astype(np.float32) if n == '동도' else F; org = np.array([xs[0], ys[0], zs[0]]); p, q = nets(F, org, VOX); z0, zt = (150, 168.5) if n == '서도' else (90, 98.6); m = p[:, 2] > z0; q = whole(p, q); p[m, 2] = z0+(p[m, 2]-z0)*(zt-z0)/(p[q.ravel(), 2].max()-z0); give(*trim(p, q, shade(F, p, org, VOX), -3.4)); log(n, F.shape, len(q), 'top', p[:, 2].max().round(1)); del F
NI = VN, sum(map(len, VQ))
for n, g, top, ar in T.ROCKS:
    h = np.clip(ar**.5/55, .22, .8)*(1 if FINE else 1.8); xs, ys = (np.arange(g[:, k].min()-2.5, g[:, k].max()+2.5, h) for k in (0, 1)); X, Y = np.meshgrid(xs, ys, indexing='ij'); H, sd = T.rock_height(n, g, top, ar, X, Y); H = np.where(sd < 0, np.minimum(H, T.bed(X, Y, sd)-.4+sd*.6), H); sm = np.clip(top/26, .14, .72) if n != '촛대바위' else .16
    F, zs = solid(H, xs, ys, H.max()+2+3*sm, h, T.HOLES.get(n, ()), None, sm); F[0] = F[-1] = F[:, 0] = F[:, -1] = -1; org = np.array([xs[0], ys[0], zs[0]]); p, q = nets(F, org, h); give(*trim(p, q, shade(F, p, org, h, (min(3, top*.3), min(8, top*.6))), -3.2))
VP, VQ, VA = np.vstack(VP), np.vstack(VQ), np.concatenate(VA); log('rocks', len(T.ROCKS), 'quads', len(VQ)-NI[1])

# ── 2. Blender 물체와 재질
import bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.unit_settings.system = 'METRIC'
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
MODEL, AROUND = coll('Dokdo'), coll('Surroundings'); MAT = {}
def mat(n, col, rough=.95, metal=0., emit=None, vcol=False):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Specular IOR Level'].default_value = .25
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    if vcol: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
    MAT[n] = m; return m
mat('Rock', (.15, .14, .12), vcol=True); mat('Seabed', (.1, .1, .08), vcol=True); mat('Shrub', (.060, .092, .028)); mat('Concrete', (.36, .34, .31)); mat('Slate', (.115, .118, .12), .8); mat('White', (.74, .74, .72), .6); mat('Steel', (.34, .36, .38), .5, .4); mat('Rail', (.62, .63, .62), .6); mat('Stair', (.24, .20, .155)); mat('Rust', (.30, .13, .05)); mat('Roof', (.18, .17, .165), .8); mat('Solar', (.012, .02, .05), .25)
mat('Window', (.03, .04, .05), .15, emit=(1, .72, .40)); mat('Lantern', (.7, .75, .72), .1, emit=(1, .92, .75)); mat('HeliPad', (.10, .16, .12), .9); mat('Paint', (.78, .76, .30), .8); mat('FlagWhite', (.86, .86, .85), .9); mat('FlagRed', (.61, .012, .03), .9); mat('FlagBlue', (.004, .05, .25), .9); mat('FlagBlack', (.006, .006, .006), .9); mat('SeaPlate', (.010, .085, .105), .12)
def mesh(name, V, F, m, col=None, smooth=True, to=MODEL, mask=None):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); k = F.shape[1]; me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F))*k); me.polygons.foreach_set('use_smooth', np.full(len(F), smooth)); me.update(); me.validate()
    for nm, c in (('Col', col), ('Mask', mask)):
        if c is not None: c = c if c.shape[1] == 4 else np.c_[c, np.ones(len(c))]; a = me.color_attributes.new(nm, 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.clip(c, 0, 1).astype(np.float32).ravel())
    if col is not None: me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
    me.materials.append(MAT[m]); o = bpy.data.objects.new(name, me); to.objects.link(o); return o
def read(o):
    me = o.data; V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', V); me.calc_loop_triangles(); F = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('vertices', F); return V.reshape(-1, 3).astype(float), F.reshape(-1, 3)
def normals(V, F):
    n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
def simplify(V, F, A, tris):         # 면을 줄이고, 꼭짓점의 값(A)도 함께 옮긴다
    o = mesh('tmp', V, F, 'Rock', np.repeat(A[:, None], 3, 1)); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/(len(F)*(F.shape[1]-2))); bpy.context.view_layer.update(); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = bpy.data.objects.new('q', bpy.data.meshes.new_from_object(ev)); r = read(q); c = np.empty(len(r[0])*4, np.float32); q.data.color_attributes[0].data.foreach_get('color', c); bpy.data.objects.remove(o); bpy.data.objects.remove(q); return *r, c[::4].astype(float)
k = 1. if FINE else .5; v1, f1, a1 = simplify(VP[:NI[0]], VQ[:NI[1]], VA[:NI[0]], 286000*k); v2, f2, a2 = simplify(VP[NI[0]:], VQ[NI[1]:]-NI[0], VA[NI[0]:], 76000*k); log('simplified', len(f1), len(f2))

# ── 3. 색: 층마다 다른 갈색, 회색 조면안산암, 밝은 암맥, 붉은 스코리아, 풀, 새똥, 물때
SPL = [(-1e3, .1)]
def paint(V, F, ao, isl):
    x, y, z = V.T; N = normals(V, F); up = N[:, 2]; t, dk = kind(x, y, z); b = beds(x, y, z); r = lambda *c: np.array(c)[None]; mix = lambda a, c, k: a+(c-a)*np.asarray(k)[:, None]
    n1, n2, n3 = fbm(x/21, y/21, z/21.), fbm(x/5, y/5, z/5., 3), noise(b/2.3, x/60., y/60.); n4 = noise(b/.8, x/50., y/50.)
    if not isl: big = np.zeros(len(V)); t = np.zeros(len(V)); dk = t.copy(); s3 = (np.hypot(x-40, y-106) < 48); t = np.where(s3 | (x < -300) & (y > 90), .85, t); cd = np.hypot(x-24, y+43) < 9; dk = np.where(cd | (np.hypot(x-79, y+250) < 9), .9*ss(1.5, 4.5, z+n2*2), dk)
    c = mix(r(.105, .082, .060), r(.215, .165, .115), ss(.25, .75, n3*.6+n1*.5)); c = mix(c, r(.155, .108, .076), ss(.55, .75, n4*.5+n1*.5)*.5); c = mix(c, r(.075, .068, .060), ss(.58, .72, noise(b/4.4+3, x/80., y/80.))*.5)
    vol = mix(r(.085, .083, .076), r(.185, .180, .162), ss(.3, .7, n1*.6+n2*.4)); c = mix(c, vol, t); c = mix(c, mix(r(.165, .170, .150), r(.32, .315, .28), ss(.25, .75, n2)), dk*.85)
    red = ss(5, 1.5, np.abs(b-(82+(n1-.5)*8)+0*z))*ss(.40, .55, noise(x/33, y/33))*(x > 100)*isl; red = np.maximum(red, ss(.66, .80, noise(x/30+8, y/30, z/9.))*(1-t)*.4*isl); c = mix(c, r(.195, .088, .054), red*.65)
    pale = ss(3.5, .5, np.abs(z-cap(x, y)+3*(n2-.5)))*ss(.52, .66, noise(x/22+4, y/22, z/12.))*(x < 60)*isl; c = mix(c, r(.42, .36, .27), pale*.8)      # 두 암층 사이의 밝은 띠
    # 풀: 바람을 피한 완만한 비탈과 턱. 물가 가까이에는 없다
    g = ss(.46, .74, up+(n1-.5)*.75+(n2-.5)*.35)*ss(9, 24, z+(n1-.5)*16)*(1-.7*dk); path = np.full(len(V), 99.)
    if isl:
        for n in ('서도', '동도'):
            xs, ys, H, pd = HF[n]; m = (x > xs[0]) & (x < xs[-1]) & (y > ys[0]) & (y < ys[-1]); i, j = ((x[m]-xs[0])/VOX).astype(int), ((y[m]-ys[0])/VOX).astype(int); path[m] = np.minimum(path[m], pd[i, j])
        for q in T.D['grass']: m = z > 30; g[m] = np.maximum(g[m], ss(-1, 4, poly(x[m], y[m], q))*ss(.5, .72, up[m]+(n1[m]-.5)*.3))
        for w in T.WAY.values(): g *= ss(.7, 1.8, line(x, y, w[::5])[0])
        g *= ss(1., 2.5, path)
    else: g *= .35*(z > 16)
    c = mix(c, mix(r(.060, .098, .026), r(.150, .165, .058), ss(.3, .7, n2)), g*.92)
    gu = ss(.35, .8, up)*ss(.56, .70, fbm(x/6+3, y/6, z/4., 3))*ss(3, 8, z)*(1-g); c = mix(c, r(.50, .49, .45), gu*.55)       # 갈매기가 앉는 턱의 흰 얼룩
    peb = ss(.86, .95, up)*ss(6, 4, z)*ss(.2, .7, z)*isl*np.maximum(ss(30, 18, np.abs(x-122))*ss(40, 28, np.abs(y+200)), np.maximum(ss(26, 14, np.hypot(x+200, y-114)), ss(30, 18, np.hypot(x+92, y+84)))); c = mix(c, r(.33, .32, .30), peb*.9)
    wet = ss(3.4, .9, z+(n2-.5)*2.6); c = mix(c, r(.030, .029, .025), wet*.86); c = mix(c, r(.075, .060, .018), ss(.9, .1, z)*ss(-2.5, -.3, z)*ss(.4, .6, n2)*.7)
    c = c*(.42+.58*ao)[:, None]; return c, np.c_[ao, g, np.maximum(t, dk), np.clip(peb+0*z, 0, 1)]
C1, M1 = paint(v1, f1, a1, 1); C2, M2 = paint(v2, f2, a2, 0); mesh('Islands', v1, f1, 'Rock', C1, mask=M1); mesh('Rocks', v2, f2, 'Rock', C2, mask=M2); log('painted')

# ── 4. 바닷속. 얕은 곳은 해조류로 어둡고, 자갈과 모래가 고인 곳은 밝다
ALL = [T.COAST['서도'], T.COAST['동도'], T.A['elephant']]+[g for _, g, _, _ in T.ROCKS]
def shore(x, y):
    s = np.full(np.shape(x), -1e3)
    for g in ALL:
        m = (x > g[:, 0].min()-1e3) if len(g) > 200 else np.hypot(x-g[:, 0].mean(), y-g[:, 1].mean()) < 330
        if m.any(): s[m] = np.maximum(s[m], poly(x[m], y[m], g))
    c = -poly(x, y, T.A['crater']); return np.where(c < 0, np.maximum(-10, c-1.), s)
hs = 3. if FINE else 6.; gx, gy = np.meshgrid(np.arange(-690, 720, hs), np.arange(-600, 900, hs)); sd = shore(gx, gy); gz = T.bed(gx, gy, sd)-.35*ss(0, -4, sd)*ss(-14, -6, sd); gz = np.where(sd > 0, -2.-np.minimum(sd, 3), gz)
ix = np.arange(gx.size).reshape(gx.shape); F = np.stack([ix[:-1, :-1], ix[:-1, 1:], ix[1:, 1:], ix[1:, :-1]], -1).reshape(-1, 4); s_ = sd.ravel()[F]; F = F[(s_ < 3).any(1) & (s_ > -170).any(1)]; u, k_ = np.unique(F, return_inverse=True); V = np.c_[gx.ravel(), gy.ravel(), gz.ravel()][u]; v3, f3, _ = simplify(V, k_.reshape(-1, 4), np.ones(len(V)), 42000*k); f3 = f3 if normals(v3, f3)[:, 2].mean() > 0 else f3[:, ::-1]
def weed(x, y, d): return ss(.42, .58, fbm(x/13, y/13)*.6+fbm(x/4.5+7, y/4.5)*.4)*ss(14, 7, d)*ss(.4, 1.4, d)
n1, n2 = fbm(v3[:, 0]/11, v3[:, 1]/11), fbm(v3[:, 0]/3.5, v3[:, 1]/3.5); w = weed(v3[:, 0], v3[:, 1], -v3[:, 2]); c = np.array([[.27, .25, .20]])*(.6+.7*n2)[:, None]; c = c+(np.array([[.10, .095, .08]])-c)*ss(.42, .58, n1)[:, None]; c = c+(np.array([[.055, .050, .018]])-c)*(w*.85)[:, None]; mesh('Seabed', v3, f3[:, ::1], 'Seabed', c, mask=np.c_[np.ones(len(w)), w, n1, n2]); log('seabed', len(f3))

# ── 5. 시설. 공개된 겉모습만 단순하게 만든다. 통신탑과 감시·경비 장비는 넣지 않는다
class Part:
    def __init__(s): s.v, s.f, s.n = [], [], 0
    def add(s, v, f): s.v.append(np.asarray(v, float)); s.f.append(np.asarray(f)+s.n); s.n += len(v)
    def box(s, c, d, a=0, tilt=0):
        q = np.array([(i, j, k) for k in (-.5, .5) for j in (-.5, .5) for i in (-.5, .5)])*d; x = q[:, 0]*cos(tilt)-q[:, 2]*sin(tilt); z = q[:, 0]*sin(tilt)+q[:, 2]*cos(tilt); y = q[:, 1]; s.add(np.c_[x*cos(a)-y*sin(a), x*sin(a)+y*cos(a), z]+c, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]])
    def part(s, c, d, a, faces, tilt=0): s.box(c, d, a, tilt); s.f[-1] = s.f[-1][list(faces)]           # 보이는 면만: 0 밑, 1 위, 2와 3 옆, 4 뒤, 5 앞
    def bar(s, a, b, w): a, b = np.array(a, float), np.array(b, float); d = b-a; L = np.linalg.norm(d); s.part((a+b)/2, (L, w, w), atan2(d[1], d[0]), (0, 1, 2, 3), np.arcsin(d[2]/L))
    def ring(s, c, prof, n=20):                  # 돌려 만든 모양: (반지름, 높이)
        a = np.arange(n)/n*2*pi; s.add(np.vstack([np.c_[c[0]+r*np.cos(a), c[1]+r*np.sin(a), np.full(n, c[2]+h)] for r, h in prof]), [[k*n+i, k*n+(i+1) % n, k*n+n+(i+1) % n, k*n+n+i] for k in range(len(prof)-1) for i in range(n)])
    def slab(s, P, z0, z1):                      # 다각형 판 (볼록하거나 가운데가 보이는 모양)
        P = np.asarray(P, float); P = P[:-1] if (P[0] == P[-1]).all() else P; ar = np.dot(P[:, 0], np.roll(P[:, 1], -1))-np.dot(P[:, 1], np.roll(P[:, 0], -1)); P = P if ar > 0 else P[::-1]; n = len(P); s.add(np.vstack([np.c_[P, np.full(n, z0)], np.c_[P, np.full(n, z1)]]), [[i, (i+1) % n, n+(i+1) % n, n+i] for i in range(n)])
        from mathutils.geometry import tessellate_polygon
        t = tessellate_polygon([[Vector((*p, 0)) for p in P]]); s.add(np.c_[P, np.full(n, z1)], [[a, b, c, c] if np.cross(P[b]-P[a], P[c]-P[a]) > 0 else [a, c, b, b] for a, b, c in t])
    def done(s, name, m, to=None, smooth=False):
        F = np.vstack(s.f); tri = F[:, 2] == F[:, 3]; F = np.vstack([F[~tri][:, [0, 1, 2]], F[~tri][:, [0, 2, 3]], F[tri][:, :3]]); return mesh(name, np.vstack(s.v), F, m, None, smooth, to or MODEL)
P_ = {}
def pp(n): return P_.setdefault(n, Part())
def rails(L, h=1.05, side=0, gap=2., m='Rail', skip=lambda q: False, bars=(.4, .7, .98)):         # 난간: 기둥과 가로대 셋
    L = np.asarray(L, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; t = np.linspace(0, d[-1], max(2, int(d[-1]/gap)+1)); q = np.stack([np.interp(t, d, L[:, k]) for k in range(3)], 1); last = None
    for p in q:
        if skip(p): last = None; continue
        pp(m).part(p+[0, 0, h/2], (.09, .09, h), 0, (1, 2, 3, 4, 5))
        if last is not None: [pp(m).bar(last+[0, 0, h*f], p+[0, 0, h*f], .055) for f in bars]
        last = p
def rect(P):                                      # 네 모서리에 가까운 건물 자리 -> 가운데, 크기, 방향
    P = np.asarray(P, float)[:-1]; e = np.roll(P, -1, 0)-P; i = np.argmax(np.hypot(*e.T)); a = atan2(e[i, 1], e[i, 0]); R = np.array([[cos(a), sin(a)], [-sin(a), cos(a)]]); q = P@R.T; lo, hi = q.min(0), q.max(0); return (lo+hi)/2@R, hi-lo, a
def windows(c, d, a, z0, floors, fh, step, w, h, faces=(0, 1, 2, 3), jump=0):
    for f in faces:
        L, D = (d[0], d[1]) if f % 2 == 0 else (d[1], d[0]); an = a+f*pi/2; n = max(1, int((L-1.2)/step))
        for i in range(n):
            for k in range(floors):
                if jump and (i*7+k*3+f) % jump == 0: continue
                u = (i-(n-1)/2)*step; x, y = u, -D/2; pp('Window').box((c[0]+x*cos(an)-y*sin(an), c[1]+x*sin(an)+y*cos(an), z0+fh*(k+.58)), (w, .16, h), an); pp('White').box((c[0]+x*cos(an)-(y-.04)*sin(an), c[1]+x*sin(an)+(y-.04)*cos(an), z0+fh*(k+.58)-h/2-.08), (w+.24, .24, .12), an)
A = T.A; Z = {k: z for k, z, _ in T.PLAT}
# 동도 선착장: 콘크리트 판, 접안면의 고무받이, 배를 매는 기둥, 뭍으로 가는 다리와 난간
pp('Concrete').slab(A['pier'], -5, 2.9); PC = A['pier'][:-1]; e = np.array([(15, -277), (52, -204)], float); d = (e[1]-e[0])/np.linalg.norm(e[1]-e[0]); nr = np.array([-d[1], d[0]])
for t in np.arange(3, 80, 4.4): p = e[0]+d*t; pp('Slate').box((*(p+nr*.18), 1.5), (.5, .45, 2.4), atan2(d[1], d[0])); pp('Rust').box((*(p+nr*.05+d*2.2), 1.1), (3.4, .16, 3.2), atan2(d[1], d[0]))
for t in np.arange(5, 80, 14.): p = e[0]+d*t-nr*1.1; pp('Rust').ring((*p, 2.9), [(.26, 0), (.2, .35), (.38, .45), (.38, .6), (.01, .66)], 10)
pp('Concrete').slab(A['pierwall'][[0, 1, 3, 2]], 2.9, 3.35) if len(A['pierwall']) >= 4 else 0
rails([(24, -281, 2.9), (45, -291.5, 2.9), (62.5, -256, 2.9)], skip=lambda q: hypot(q[0]-63, q[1]+266) < 3); rails([(46.5, -247.5, 2.9), (64.5, -211.5, 2.9), (59.5, -208.8, 2.9), (52.5, -204.8, 2.9)])
BR = np.array(T.BRIDGE); q = np.vstack([np.linspace(a, b, 12) for a, b in zip(BR[:-1], BR[1:])]); d = np.gradient(q[:, :2], axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; n_ = np.c_[-d[:, 1], d[:, 0], 0*d[:, 0]]; E1, E2 = q+n_*1.7, q-n_*1.7; K = len(q); pp('Concrete').add(np.vstack([E1, E2, E1-[0, 0, .45], E2-[0, 0, .45]]), [f for i in range(K-1) for f in ([i, i+K, i+K+1, i+1], [i, i+1, i+2*K+1, i+2*K], [i+K+1, i+K, i+3*K, i+3*K+1], [i+2*K, i+2*K+1, i+3*K+1, i+3*K])]); rails(E1[:-4], gap=1.8); rails(E2[2:], gap=1.8)
for i in range(4, K, 9): pp('Concrete').box((*q[i, :2], q[i, 2]-3.2), (1., 2.6, 6), atan2(d[i, 1], d[i, 0]))
# 계단: 한 단 약 18cm, 나무 기둥 난간
STEPS = {}
for n, w in T.WAY.items():
    w = w.copy(); d = np.gradient(w, axis=0); L = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6); nm = np.c_[-d[:, 1]/L, d[:, 0]/L, 0*L]; ln = np.r_[0, np.cumsum(np.hypot(*np.diff(w[:, :2], axis=0).T))]; wd = .75 if n == 'west' else 1.0; c = 0; H0 = lambda q: 0
    for i in range(len(w)-1):
        dz = w[i+1, 2]-w[i, 2]; m = max(1, int(round(abs(dz)/.18))); run = (ln[i+1]-ln[i])/m; a = atan2(w[i+1, 1]-w[i, 1], w[i+1, 0]-w[i, 0]); c += m if abs(dz) > .1 else 0
        for j in range(m): t = (j+.5)/m; pp('Stair').part(w[i]+(w[i+1]-w[i])*t+[0, 0, -.12], (run*1.05, wd*2, .34), a, (1, 2, 3, 4 if dz > 0 else 5))
    STEPS[n] = c; w[:, 2] += .05
    for sd_ in (-1, 1): rails((w+nm*wd*sd_)[1:-1], 1.0, gap=2.4, bars=(.52, .98), m='Stair' if n != 'east' else 'Rail', skip=lambda q: any(poly(np.array([q[0]]), np.array([q[1]]), A[k])[0] > -1 for k in ('barracks', 'light', 'deck', 'house')))
log('steps', STEPS)
# 헬기장: 옹벽 위의 판, 원과 H
hp = A['helipad']; c, dm, a = rect(hp); z = Z['helipad']+.25; pp('Concrete').slab(hp, z-9, z-.02); pp('HeliPad').slab(c+(hp[:-1]-c)*.96, z-.02, z+.03)
t = np.arange(65)/64*2*pi; pp('Paint').add(np.vstack([np.c_[c[0]+r*np.cos(t), c[1]+r*np.sin(t), np.full(65, z+.06)] for r in (8.4, 9.)]), [[i, i+65, i+66, i+1][::-1] for i in range(64)])
for dx, dy, lx, ly in ((-2.3, 0, .8, 7), (2.3, 0, .8, 7), (0, 0, 4, .8)): pp('Paint').box((c[0]+dx*cos(a)-dy*sin(a), c[1]+dx*sin(a)+dy*cos(a), z+.05), (lx, ly, .03), a)
# 경비대 숙소: 잿빛 2층 건물, 좁고 긴 창, 옹벽
c, dm, a = rect(A['barracks']); z = Z['barracks']; pp('Slate').box((*c, z+3.2), (*dm, 7.4), a); pp('Slate').box((c[0]-2*sin(a), c[1]+2*cos(a), z+7.7), (dm[0]*.7, dm[1]*.5, 1.6), a); windows(c, dm, a, z-.2, 2, 3.4, 2.3, .55, 2.2, jump=5); pp('White').box((*c, z+6.95), (dm[0]+.3, dm[1]+.3, .18), a); pp('Concrete').box((*c, z-3.2), (dm[0]+6, dm[1]+5, 6.2), a)
q = np.array([(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5), (-.5, -.5)])*(dm+[5.6, 4.6]); q = np.c_[c[0]+q[:, 0]*cos(a)-q[:, 1]*sin(a), c[1]+q[:, 0]*sin(a)+q[:, 1]*cos(a), np.full(5, z-.1)]; rails(q)
# 등대: 흰 3층 건물 모서리에 둥근 등탑과 돔
c, dm, a = rect(A['light']); z = Z['light']; pp('Concrete').box((*c, z-1.6), (dm[0]+3, dm[1]+3, 3.4), a); pp('White').box((*c, z+4.7), (dm[0]*.86, dm[1]*.80, 9.6), a); pp('White').box((*c, z+9.6), (dm[0]*.92, dm[1]*.88, .3), a); windows(c, dm*[.86, .80], a, z+.1, 3, 3.1, 3., 1.25, 1.15, jump=4)
LT = c+np.array([cos(a), sin(a)])*dm[0]*-.26+np.array([-sin(a), cos(a)])*dm[1]*.22; LAMP = (*LT, z+13.6); pp('White').ring((*LT, z+9), [(2.3, 0), (2.2, 3.1), (2.9, 3.2), (2.9, 3.45), (1.75, 3.5), (1.75, 3.9)], 28); pp('Lantern').ring((*LT, z+12.9), [(1.55, 0), (1.55, 1.75)], 24); pp('White').ring((*LT, z+14.6), [(1.95, 0), (1.95, .18), (1.75, .7), (1.2, 1.35), (.45, 1.72), (.16, 1.8), (.2, 2.2), (.06, 2.5), (.02, 3.1)], 28)
for i in range(12): t = i/12*2*pi; pp('White').box((LT[0]+1.6*cos(t), LT[1]+1.6*sin(t), z+13.75), (.09, .09, 1.8), t)
t = np.arange(21)/20*2*pi; rails(np.c_[LT[0]+2.75*np.cos(t), LT[1]+2.75*np.sin(t), np.full(21, z+12.45)], 1., gap=.9); q = np.array([(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5), (-.5, -.5)])*dm*[.9, .86]; rails(np.c_[c[0]+q[:, 0]*cos(a)-q[:, 1]*sin(a), c[1]+q[:, 0]*sin(a)+q[:, 1]*cos(a), np.full(5, z+9.75)], .95, gap=1.6)
c, dm, a = rect(A['office']); z = Z['office']; pp('White').box((*c, z+1.7), (dm[0]*.8, dm[1]*.6, 3.6), a); pp('Concrete').box((*c, z-1.2), (dm[0], dm[1], 2.6), a); windows(c, dm*[.8, .6], a, z, 1, 3.2, 3., 1.3, 1.1); pp('White').box((*c, z+3.6), (dm[0]*.86, dm[1]*.68, .22), a)
c, dm, a = rect(A['solar']); z = Z['solar']
for i in range(5):
    for j in range(3): u, v = (i-2)*3., (j-1)*4.6; p = (c[0]+u*cos(a)-v*sin(a), c[1]+u*sin(a)+v*cos(a)); pp('Steel').box((*p, z+.5), (.12, .12, 1.4), a); pp('Solar').box((*p, z+1.25), (2.7, 3.4, .1), a, 0)
# 망양대: 흰 난간을 두른 전망대와 작은 흰 건물
dk = A['deck']; z = Z['deck']; pp('Concrete').slab(dk, z-4, z+.15); rails(np.c_[dk, np.full(len(dk), z+.15)], 1.1, gap=1.4); pp('White').box((248.2, -350, z+1.35), (3., 3., 2.4), .9); pp('White').ring((248.2, -350, z+2.5), [(1.5, 0), (1.5, .5), (1.1, .9), (.05, 1.3)], 16)
# 서도 주민 숙소: 4층, 흰 벽과 낮은 박공지붕
c, dm, a = rect(A['house']); z = Z['house']; hw = np.array([dm[0]*.80, dm[1]*.78]); pp('White').box((*c, z+4.8), (*hw, 10), a); windows(c, hw, a, z, 3, 3.1, 2.6, 1.2, 1.2, jump=6); pp('Concrete').box((*c, z-.6), (dm[0]+1.5, dm[1]+1.5, 1.6), a)
u = np.array([(-.55, -.56, 0), (.55, -.56, 0), (.55, .56, 0), (-.55, .56, 0), (-.55, 0, 1), (.55, 0, 1)])*[hw[0], hw[1], 2.]; u = np.c_[c[0]+u[:, 0]*cos(a)-u[:, 1]*sin(a), c[1]+u[:, 0]*sin(a)+u[:, 1]*cos(a), z+9.8+u[:, 2]]; pp('Roof').add(u, [[0, 1, 5, 4], [2, 3, 4, 5], [0, 4, 3, 3], [1, 2, 5, 5], [3, 2, 1, 0]])
pp('Concrete').slab(A['landing'], -4, Z['landing']+.1)
# 태극기: 가로:세로 3:2, 태극의 지름은 세로의 1/2, 괘는 대각선 방향에 놓는다
def flag(x, y, z, hgt, w=3.6, an=-.5):
    pp('Rail').ring((x, y, z), [(.09, 0), (.055, hgt), (.12, hgt+.02), (.12, hgt+.2), (.01, hgt+.28)], 10); h = w*2/3; top = z+hgt-.15
    def W(u, v, e): s = u*w; o = .16*sin(u*7.5+1.)*u; return (x+.07+s*cos(an)-(o+e)*sin(an), y+s*sin(an)+(o+e)*cos(an), top-h+v*h-.12*u*u)
    def shape(m, pts, quads, e):
        for sg in (-1, 1): pp(m).add([W(u, v, sg*e) for u, v in pts], [q if sg < 0 else q[::-1] for q in quads])
    n = 24; shape('FlagWhite', [(i/n, j/6) for i in range(n+1) for j in range(7)], [[i*7+j, (i+1)*7+j, (i+1)*7+j+1, i*7+j+1] for i in range(n) for j in range(6)], .004)
    R = .25; th = -atan2(2, 3); uv = lambda px, py: (.5+px/1.5, .5+py); rot = lambda px, py: uv(px*cos(th)-py*sin(th), px*sin(th)+py*cos(th)); N = 40; xs = np.linspace(-R, R, N+1); mid = lambda q: -(max(R*R/4-(q+R/2)**2, 0))**.5 if q < 0 else (max(R*R/4-(q-R/2)**2, 0))**.5
    for m, s in (('FlagRed', 1), ('FlagBlue', -1)): shape(m, [rot(q, mid(q)*(1-j/8)+s*(max(R*R-q*q, 0))**.5*j/8) for j in range(9) for q in xs], [[j*(N+1)+i, j*(N+1)+i+1, (j+1)*(N+1)+i+1, (j+1)*(N+1)+i][::s] for j in range(8) for i in range(N)], .016)
    d = .25+.125+1/12
    for sx, sy, code in ((-1, 1, (1, 1, 1)), (1, 1, (0, 1, 0)), (-1, -1, (1, 0, 1)), (1, -1, (0, 0, 0))):   # 건, 감, 리, 곤. 안쪽 효부터
        b = atan2(sy*2, sx*3)
        for k, full in enumerate(code):
            r0 = d+(k-1)/16-1/48; r1 = r0+1/24
            for t0, t1 in (((-1/8, 1/8),) if full else ((-1/8, -1/96), (1/96, 1/8))):
                q = [uv(r*cos(b)-t*sin(b), r*sin(b)+t*cos(b)) for r, t in ((r0, t0), (r1, t0), (r1, t1), (r0, t1))]; g = [tuple(np.add(np.multiply(q[0], 1-i/5), np.multiply(q[3], i/5))) for i in range(6)]+[tuple(np.add(np.multiply(q[1], 1-i/5), np.multiply(q[2], i/5))) for i in range(6)]; shape('FlagBlack', g, [[i, 6+i, 7+i, i+1] for i in range(5)], .016)
FLAGS = [(245.7, -352.6, Z['deck'], 8., 3.6), (254.6, -254.2, Z['light'], 9., 3.6)]
for f in FLAGS: flag(*f)
for n, p in P_.items(): p.done(n, n)
log('buildings', {n: len(p.f) and sum(map(len, p.f)) for n, p in P_.items()})
# 덤불: 풀이 짙은 곳에 낮게 흩어 놓는다(사철나무, 섬괴불나무 등). 자리는 추정
R = np.random.RandomState(4); tri = v1[f1]; ct = tri.mean(1); g = M1[f1][:, :, 1].mean(1); nz = normals(v1, f1)[f1[:, 0], 2]; ar = np.linalg.norm(np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0]), axis=1); pr = ar*(g > .7)*(nz > .5)*ss(.45, .62, fbm(ct[:, 0]/16, ct[:, 1]/16))*(ct[:, 2] > 22); pick = R.choice(len(ct), 2600 if FINE else 400, False, pr/pr.sum()); sh = Part()
def puff(sd_):
    r = np.random.RandomState(sd_); a, b = np.meshgrid(np.arange(7)/7*2*pi, [0., .55, 1.1]); q = np.c_[(np.cos(a)*np.cos(b)).ravel(), (np.sin(a)*np.cos(b)).ravel(), (np.sin(b)*.8).ravel()]*r.uniform(.72, 1.2, 21)[:, None]; return np.vstack([q, [[0, 0, .85]]]), [[k*7+i, k*7+(i+1) % 7, k*7+7+(i+1) % 7, k*7+7+i] for k in range(2) for i in range(7)]+[[14+i, 14+(i+1) % 7, 21, 21] for i in range(7)]
PF = [puff(i) for i in range(5)]
for i, k_ in enumerate(pick): q, f = PF[i % 5]; s = R.uniform(.22, .62); sh.add(q*s*[1.3, 1.1, .62]+ct[k_]-[0, 0, .12], f)
sh.done('Shrubs', 'Shrub', smooth=True); log('shrubs', len(pick))

# ── 6. 화면(web/)이 읽는 자료: 물가까지의 거리와 물 깊이, 걸어 다닐 수 있는 높이, 자리
def pack(path):
    N = 512; q = 1.5; X, Y = np.meshgrid((np.arange(N)+.5)*3-768, 768+128-(np.arange(N)+.5)*3); s = shore(X, Y); zb = np.where(s > 0, 0, T.bed(X, Y, s)); wd = weed(X, Y, -zb)
    hx, hy = np.meshgrid(np.arange(-520, 540, 2.), np.arange(-420, 720, 2.)); hz = np.full(hx.shape, -60.); iv = np.vstack([v1, v2]); i, j = np.round((iv[:, 0]+520)/2).astype(int), np.round((iv[:, 1]+420)/2).astype(int); m = (i >= 0) & (j >= 0) & (i < hx.shape[1]) & (j < hx.shape[0]); np.maximum.at(hz, (j[m], i[m]), iv[m, 2])
    for k_, z in (('pier', 3), ('barracks', 89.5), ('light', 101), ('office', 92.5), ('house', 15.4), ('deck', 53)): m = poly(hx, hy, A[k_]) > -1; hz[m] = np.maximum(hz[m], z)
    m = np.hypot(hx-LT[0], hy-LT[1]) < 4; hz[m] = np.maximum(hz[m], 108)
    blobs = [np.clip(np.round(128+s*q), 0, 255).astype(np.uint8), np.clip(np.round(-zb*6), 0, 255).astype(np.uint8), np.clip(np.round(wd*255), 0, 255).astype(np.uint8), np.round(hz*20).astype('<i2')]; head = json.dumps(dict(n=N, cell=3, x0=-768, ytop=896, sd=q, hw=hx.shape[1], hh=hx.shape[0], lamp=np.round(LAMP, 2).tolist(), flags=[list(map(float, f)) for f in FLAGS], way={k_: np.round(w[::3], 1).tolist() for k_, w in T.WAY.items()}, bridge=BR.tolist(), pier=np.asarray(A['pier']).tolist()), separators=(',', ':')).encode(); head += b' '*(-len(head) % 4)
    raw = np.uint32(len(head)).tobytes()+head+b''.join(b.tobytes() for b in blobs); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); log('web data', os.path.getsize(path)//1024, 'KB')
if not PV or os.environ.get('PACK'): os.makedirs(HERE+'/web/src', exist_ok=True); pack(HERE+'/web/src/sea.bin.gz')

# ── 7. 내보내기와 미리보기
SEAPLATE = [(-560, -460, -.02), (560, -460, -.02), (560, 740, -.02), (-560, 740, -.02)]
def export():
    tmp = coll('Export'); plate = mesh('SeaPlate', SEAPLATE, [[0, 1, 2, 3]], 'SeaPlate', smooth=False, to=tmp); L = [o for o in MODEL.objects]; bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/dokdo.glb', use_selection=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_active_vertex_color_when_no_material=False, export_draco_mesh_compression_enable=False)
    # 맥의 바로 보기는 꼭짓점 색을 읽지 않는다. 색의 두 주성분을 UV로 삼아 64x64 색상표에서 찾게 한다. 바닷속은 빼고 납작한 해수면을 넣는다
    keep = []; bpy.data.objects['Seabed'].select_set(False); plate.select_set(True)
    for n in ('Islands', 'Rocks'):
        o = bpy.data.objects[n]; me = o.data; c = np.empty(len(me.vertices)*4, np.float32); me.color_attributes['Col'].data.foreach_get('color', c); c = np.sqrt(c.reshape(-1, 4)[:, :3]); mu = c.mean(0); ax = np.linalg.svd((c-mu)[::7], full_matrices=False)[2][:2]; w = (c-mu)@ax.T; lo, hi = w.min(0), w.max(0); uv = .5/64+(w-lo)/np.maximum(hi-lo, 1e-6)*63/64; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); me.uv_layers.new(name='st').data.foreach_set('uv', uv[li].astype(np.float32).ravel())
        g = np.arange(64)/63; a, b = np.meshgrid(lo[0]+g*(hi[0]-lo[0]), lo[1]+g*(hi[1]-lo[1])); lin = np.clip(mu+a[..., None]*ax[0]+b[..., None]*ax[1], 0, 1)**2; srgb = np.where(lin < .0031308, lin*12.92, 1.055*lin**(1/2.4)-.055); nm = 'palette_'+n.lower(); im = bpy.data.images.new(nm, 64, 64); im.pixels.foreach_set(np.dstack([srgb, np.ones((64, 64))]).astype(np.float32).ravel()); im.update(); im.pack(); M_ = mat(nm, (1, 1, 1)); nt = M_.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = 'st'; nt.links.new(um.outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
        masks = np.empty(len(c)*4, np.float32); me.color_attributes['Mask'].data.foreach_get('color', masks); me.color_attributes.remove(me.color_attributes['Mask']); me.materials[0] = M_; keep.append((me, masks))
    for n in ('Islands', 'Rocks'): m = bpy.data.objects[n].modifiers.new('usd', 'DECIMATE'); m.ratio = .32          # usdz는 압축되지 않아 면을 줄여 넣는다
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/dokdo.usdz', selected_objects_only=True, export_uvmaps=True, export_textures_mode='NEW')
    for n in ('Islands', 'Rocks'): o = bpy.data.objects[n]; o.modifiers.remove(o.modifiers['usd'])
    for me, masks in keep: me.materials[0] = MAT['Rock']; me.uv_layers.remove(me.uv_layers['st']); me.color_attributes.new('Mask', 'BYTE_COLOR', 'POINT').data.foreach_set('color', masks); me.color_attributes.active_color_index = 0
    bpy.data.objects.remove(plate); bpy.data.collections.remove(tmp)
    for m_ in [m for m in bpy.data.materials if m.name.startswith('palette_')]: MAT.pop(m_.name, None); bpy.data.materials.remove(m_)
    for im in [i for i in bpy.data.images if i.name.startswith('palette_')]: bpy.data.images.remove(im)
    for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
    log('export', {f: os.path.getsize(f'{OUT}/dokdo.{f}')//1024 for f in ('glb', 'usdz')}, 'triangles', sum(len(p.vertices)-2 for o in MODEL.objects for p in o.data.polygons))
if not PV: export()
def noisy(m, bump, scale, dist, lo=.55, hi=1.45):       # 가까이서 보이는 거친 결: 색 얼룩과 요철
    nt = MAT[m].node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = dist; nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); l = [k for k in nt.links if k.to_socket == b.inputs['Base Color']]
    if l: src = l[0].from_socket; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .32; r.inputs[2].default_value = .68; r.inputs[3].default_value = lo; r.inputs[4].default_value = hi; nt.links.new(n.outputs[0], r.inputs[0]); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; nt.links.new(src, mx.inputs[0]); nt.links.new(r.outputs[0], mx.inputs['Scale']); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
noisy('Rock', .9, (.35, .35, .8), .7); noisy('Seabed', .5, (.3, .3, .3), .5)
a = np.arange(96)/96*2*pi; mat('Sea', (.004, .030, .055), .09); nt = MAT['Sea'].node_tree; bs = nt.nodes['Principled BSDF']; bs.inputs['Specular IOR Level'].default_value = .5; tc = nt.nodes.new('ShaderNodeTexCoord'); prev = None
for sc, st, dt in ((.022, .6, 5.), (.11, .5, .9), (.7, .25, .12)): n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 5; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = st; bp.inputs['Distance'].default_value = dt; nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs[0], bp.inputs['Height']); prev and nt.links.new(prev.outputs[0], bp.inputs['Normal']); prev = bp
nt.links.new(prev.outputs[0], bs.inputs['Normal'])
# 바다: 가까운 물은 깊이와 해조류에 따라 색이 다른 그물, 먼 바다는 원판
vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; nt.links.new(vc.outputs[0], bs.inputs['Base Color'])
hs = 6.; wx_, wy_ = np.meshgrid(np.arange(-900, 900, hs), np.arange(-800, 1100, hs)); s = shore(wx_, wy_); d_ = -np.where(s > 0, 0, T.bed(wx_, wy_, s)); wv = weed(wx_, wy_, d_); e_ = ss(0, 16, d_)[..., None]; far = np.maximum(ss(700, 900, np.abs(wx_)), ss(850, 1080, np.abs(wy_-150)))[..., None]; co = np.array([.010, .105, .100])*(1-e_)*(1-.75*wv[..., None])+np.array([.003, .030, .055])*e_; co = co*(1-far)+np.array([.003, .024, .046])*far; ix = np.arange(wx_.size).reshape(wx_.shape); F = np.stack([ix[:-1, :-1], ix[:-1, 1:], ix[1:, 1:], ix[1:, :-1]], -1).reshape(-1, 4); mesh('SeaNear', np.c_[wx_.ravel(), wy_.ravel(), np.full(wx_.size, 0.)], F, 'Sea', co.reshape(-1, 3), to=AROUND)
sq = lambda r: np.array([(-r, -r), (r, -r), (r, r), (-r, r)]); o_, i_ = sq(45000.), np.array([(-900, -800), (894, -800), (894, 1096), (-900, 1096)]); mesh('SeaFar', np.c_[np.vstack([o_, i_]), np.zeros(8)], [[k, (k+1) % 4, 4+(k+1) % 4, 4+k] for k in range(4)], 'Sea', np.tile([[.003, .024, .046]], (8, 1)), to=AROUND)
mat('Foam', (.75, .78, .78), .6); nt = MAT['Foam'].node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; nt.links.new(vc.outputs[0], nt.nodes['Principled BSDF'].inputs['Alpha'])
gx, gy = np.meshgrid(np.arange(-540, 540, 1.8), np.arange(-430, 730, 1.8)); d = -shore(gx, gy); w = d+9*(fbm(gx/16, gy/16)-.5)*2; A_ = (ss(-1.5, .6, d)*ss(5, 1.5, w)*ss(.46, .60, fbm(gx/4, gy/4, o=5))).ravel(); ix = np.arange(gx.size).reshape(gx.shape); F = np.stack([ix[:-1, :-1], ix[:-1, 1:], ix[1:, 1:], ix[1:, :-1]], -1).reshape(-1, 4); m = (A_[F] > .03).any(1); u, k_ = np.unique(F[m], return_inverse=True); mesh('Foam', np.c_[gx.ravel(), gy.ravel(), np.full(gx.size, .04)][u], k_.reshape(-1, 4), 'Foam', np.repeat(A_[u, None]*.9, 3, 1), to=AROUND)
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; wt = W.node_tree; nt = wt; bg = nt.nodes['Background']; tx = nt.nodes.new('ShaderNodeTexSky'); tx.sky_type = 'NISHITA'; tx.sun_disc = False; nt.links.new(tx.outputs[0], bg.inputs[0])
L_ = bpy.data.lights.new('Sun', 'SUN'); L_.angle = radians(.53); so = bpy.data.objects.new('Sun', L_); AROUND.objects.link(so); cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 90000; cam.data.clip_start = .5; lp = bpy.data.lights.new('LightHouse', 'POINT'); lp.color = (1, .9, .72); lp.shadow_soft_size = 1.; lo_ = bpy.data.objects.new('LightHouse', lp); lo_.location = (LAMP[0], LAMP[1], LAMP[2]+4.5); AROUND.objects.link(lo_)
def mood(k):
    el, az, e, c, s = {'day': (46, 150, 4.2, (1, .94, .86), .20), 'dawn': (3.2, 66, 2.4, (1, .50, .22), .14), 'night': (34, 160, .60, (.55, .68, 1), 0.)}[k]; v = Vector((cos(radians(el))*sin(radians(az)), cos(radians(el))*cos(radians(az)), sin(radians(el)))); so.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); L_.energy = e; L_.color = c; tx.sun_elevation = radians(max(el, .5) if k != 'night' else -5.5); tx.sun_rotation = radians(az if k != 'night' else 285); tx.air_density = 1; tx.dust_density = 1.2 if k == 'day' else 3; tx.altitude = 0; bg.inputs[1].default_value = s or 1.; [wt.links.remove(l) for l in list(bg.inputs[0].links)]; bg.inputs[0].default_value = (.010, .017, .038, 1); s and wt.links.new(tx.outputs[0], bg.inputs[0]); lp.energy = 26000 if k == 'night' else 0
    for n, p in (('Window', 5), ('Lantern', 90)): MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = p if k == 'night' else 0
R_ = SC.render; R_.engine = 'CYCLES'; SC.cycles.samples = 14 if PV else 96; SC.cycles.use_denoising = True; SC.cycles.max_bounces = 5; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
try: cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'METAL'; cp.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in cp.devices]; SC.cycles.device = 'GPU'
except Exception: pass
def shot(n, m, p, t, lens, ex=0., w=1500, h=850):
    if PV and n not in PV: return
    mood(m); SC.view_settings.exposure = ex; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; k = .6 if PV else 1; R_.resolution_x, R_.resolution_y = int(w*k), int(h*k); R_.image_settings.file_format = 'JPEG'; R_.image_settings.quality = 68; R_.filepath = f'{OUT}/preview_{n}.jpg'; bpy.ops.render.render(write_still=True); log(n)
shot('day', 'day', (560, -760, 270), (10, -40, 66), 32); shot('night', 'night', (560, -760, 270), (10, -40, 66), 32, 2.2); shot('seodo', 'day', (184, -225, 113), (-60, 70, 52), 30); shot('dongdo', 'day', (250, -560, 9), (228, -300, 47), 28, .1)
SC.render.filepath = '/'*900; SC.render.filepath = '//'          # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
if not PV: mood('day'); SC.view_settings.exposure = 0; bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/dokdo.blend', compress=True); log('saved')
