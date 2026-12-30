"""설악산 울산바위 3D 모델. 실행: python ulsanbawi.py  (bpy 4.5, numpy)
환경 변수: VOX=3 (거친 시험), PREVIEW=day (그 장면만, 내보내기 생략), OUT=폴더
자료: 표고 - produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
      길·바위 범위·건물·물 - (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽, z 해발 [m], 원점 북위 38.1965도 동경 128.4705도. 높이를 과장하지 않는다."""
import os, sys, time, json, gzip
from math import pi, sin, cos, hypot, atan2, radians
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import terrain as T, rock as RK
from terrain import ss, noise, fbm
from mesher import nets
OUT = os.environ.get('OUT', HERE); PV = [s for s in os.environ.get('PREVIEW', '').split(',') if s]; VOX = float(os.environ.get('VOX', 1.9)); T0 = time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]', *a, flush=True)
G1 = lambda x, y: float(T.ground(np.array([float(x)]), np.array([float(y)]))[0])

# ── 1. Blender 물체와 재질, 메시 도구 (백록담의 baengnokdam.py에서 가져와 고침)
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
from mathutils.geometry import tessellate_polygon
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.unit_settings.system = 'METRIC'
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
MODEL, AROUND = coll('Ulsanbawi'), coll('Surroundings'); MAT = {}
def mat(n, col=(.2, .2, .2), rough=.95, vcol=True, emit=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .25
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    if vcol: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
    MAT[n] = m; return m
for n in ('Rock', 'Land', 'Around', 'Steel', 'Timber', 'Temple', 'Roof', 'Bronze', 'House', 'Boulder', 'Tree', 'Life'): mat(n)
MAT['Bronze'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5; mat('Water', (.02, .05, .055), .08, False)
def mesh(name, V, F, m, col=None, smooth=True, to=MODEL):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); k = F.shape[1]; me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F))*k); me.polygons.foreach_set('use_smooth', np.full(len(F), smooth)); me.update(); me.validate()
    if col is not None: a = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.clip(col, 0, 1), np.ones(len(V))].astype(np.float32).ravel()); me.color_attributes.active_color = a
    me.materials.append(MAT[m]); o = bpy.data.objects.new(name, me); to.objects.link(o); return o
def read(o):
    me = o.data; V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', V); me.calc_loop_triangles(); F = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('vertices', F); return V.reshape(-1, 3).astype(float), F.reshape(-1, 3)
def normals(V, F):
    n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
def simplify(V, F, tris):
    o = mesh('tmp', V, F, 'Land'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/(len(F)*(F.shape[1]-2))); bpy.context.view_layer.update(); ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = bpy.data.objects.new('q', bpy.data.meshes.new_from_object(ev)); r = read(q); a, b = o.data, q.data; bpy.data.objects.remove(o); bpy.data.objects.remove(q); bpy.data.meshes.remove(a); bpy.data.meshes.remove(b); return r
quad = lambda n, m: (lambda i: np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))(np.arange(n*m).reshape(n, m))
def compact(V, F): u, k = np.unique(F, return_inverse=True); return V[u], k.reshape(F.shape)
mix = lambda a, b, t: np.asarray(a)*(1-np.asarray(t)[..., None])+np.asarray(b)*np.asarray(t)[..., None]
class Part:       # 상자, 관, 덩어리를 모아 한 물체로. 색의 넷째 값은 움직이는 부위 번호
    def __init__(s): s.v, s.f, s.c, s.n = [], [], [], 0
    def add(s, v, f, c=(1, 1, 1, 0)): f = np.asarray(f); f = f if f.shape[1] == 3 else np.vstack([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); s.v.append(np.asarray(v, float)); s.f.append(f+s.n); s.c.append(np.repeat([c if len(c) == 4 else (*c, 0)], len(v), 0)); s.n += len(v)
    def box(s, c, d, a=0, tilt=0, col=(1, 1, 1, 0)):
        q = np.array([(i, j, k) for k in (-.5, .5) for j in (-.5, .5) for i in (-.5, .5)])*d; x = q[:, 0]*cos(tilt)-q[:, 2]*sin(tilt); z = q[:, 0]*sin(tilt)+q[:, 2]*cos(tilt); y = q[:, 1]; s.add(np.c_[x*cos(a)-y*sin(a), x*sin(a)+y*cos(a), z]+c, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]], col)
    def bar(s, a, b, w, col=(1, 1, 1, 0)): a, b = np.array(a, float), np.array(b, float); d = b-a; L = np.linalg.norm(d); s.box((a+b)/2, (L, w, w), atan2(d[1], d[0]), np.arcsin(d[2]/L), col)
    def tube(s, p, r, m=6, col=(1, 1, 1, 0)):
        p = np.asarray(p, float); r = np.broadcast_to(r, len(p)); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]+1e-9; ref = np.array([0, 0, 1.]) if abs(d[0, 2]) < .8 else np.array([1., 0, 0]); u = np.cross(d, ref); u /= np.linalg.norm(u, axis=1)[:, None]+1e-9; w = np.cross(d, u); a = np.arange(m)/m*2*pi
        V = (p[:, None]+r[:, None, None]*(np.cos(a)[None, :, None]*u[:, None]+np.sin(a)[None, :, None]*w[:, None])).reshape(-1, 3); i = np.arange(m); j = (i+1) % m; F = np.vstack([np.c_[i+k*m, j+k*m, j+k*m+m, i+k*m+m] for k in range(len(p)-1)]); n = len(V); V = np.vstack([V, p[:1], p[-1:]]); s.add(V, np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]], np.c_[j, i, np.full(m, n)], np.c_[i+n-m, j+n-m, np.full(m, n+1)]]), col)
    def ball(s, c, r, col=(1, 1, 1, 0), m=8, k=5):
        t = np.linspace(0, pi, k+1); a = np.arange(m)/m*2*pi; V = np.vstack([np.c_[np.sin(q)*np.cos(a), np.sin(q)*np.sin(a), np.full(m, np.cos(q))] for q in t[1:-1]]+[[[0, 0, 1], [0, 0, -1]]])*(np.asarray(r, float)*np.ones(3))+np.asarray(c, float); i = np.arange(m); j = (i+1) % m; h = k-1; s.add(V, np.vstack([np.vstack([np.c_[i+k*m, i+k*m+m, j+k*m+m], np.c_[i+k*m, j+k*m+m, j+k*m]]) for k in range(h-1)]+[np.c_[i, j, np.full(m, h*m)], np.c_[j+(h-1)*m, i+(h-1)*m, np.full(m, h*m+1)]]), col)
    def get(s): return np.vstack(s.v), np.vstack(s.f), np.vstack(s.c)
    def done(s, name, m, to=None): v, f, c = s.get(); return mesh(name, v, f, m, c[:, :3], False, to or MODEL)

# ── 2. 바위벽: 거리장에서 뽑아 줄이고, 거리장을 흐려서 틈과 움푹한 곳의 그늘을 잰다
P, Q, F_, ID = RK.surface(VOX); log('rock', len(P), len(Q)); P = P.astype(float); g_ = T.ground(*T.xy(P[:, 0], P[:, 1])); Q = Q[~(P[Q][:, :, 2] < g_[Q]-5).all(1)]; P, Q = compact(P, Q); V, F = simplify(P, Q, 440000 if VOX < 2.5 else 200000); N = normals(V, F); x, y = T.xy(V[:, 0], V[:, 1])
o1 = (F_ > 0).astype(np.float32); r1, r2 = max(1, round(3.4/VOX)), round(13/VOX); b1 = RK.blur(o1, r1); q = V+N*r1*VOX*.7; a1 = RK.tri(b1, F_, VOX, q); b2 = RK.blur(b1, r2); a2 = RK.tri(b2, F_, VOX, V+N*r2*VOX*.55); g_ = T.ground(x, y); foot = ss(-2, 9, V[:, 2]-g_)
AO = np.clip(1.32-1.55*a1, 0, 1)*np.clip(1.38-1.25*a2, .1, 1); CAV = np.clip((a1-.36)*2.6, 0, 1); q = V-N*1.6; I = [np.clip(np.round((q[:, k]-o)/VOX).astype(int), 0, F_.shape[k]-1) for k, o in enumerate((RK.A0, RK.B0, RK.Z0))]; TONE = ID[tuple(I)]/255.
Vab = V; RV = np.c_[x, y, V[:, 2]]; NW = np.c_[N[:, 0]*T.UA[0]+N[:, 1]*T.UB[0], N[:, 0]*T.UA[1]+N[:, 1]*T.UB[1], N[:, 2]]; RF = F; RN = NW
clus = fbm(V[:, 0]/38, V[:, 1]/38, V[:, 2]/30, 3); WEST = np.maximum(0, 1-np.hypot(x-T.TOP[0], y-T.TOP[1])/75); VEG = ss(.50, .80, RN[:, 2]+(clus-.5)*.9)*ss(.40, .56, clus+.12*CAV)*ss(.75, .15, WEST)
c = mix(mix([[.36, .315, .255]], [[.52, .465, .385]], TONE), [[.60, .555, .48]], ss(.55, .75, fbm(V[:, 0]/30, V[:, 1]/30, V[:, 2]/60, 3))*.5); c = c*(.45+.55*AO)[:, None]*(1-.45*CAV)[:, None]; c = mix(c, [[.05, .075, .03]], VEG*.85); mesh('Rock', RV, RF, 'Rock', c); log('rock mesh', len(RV), len(RF), 'top', RV[:, 2].max())
top = np.where((F_ > 0).any(2), RK.Z0+VOX*(F_.shape[2]-1-np.argmax(F_[:, :, ::-1] > 0, 2)), 0); st_ = max(1, round(3.6/VOX)); hR = top[::st_, ::st_]; del o1, b1, b2, F_, ID
ROCKB = BVHTree.FromPolygons([tuple(v) for v in RV], [tuple(map(int, f)) for f in RF]); down = Vector((0, 0, -1))
def drop(x, y, top=1200.):
    h = ROCKB.ray_cast(Vector((float(x), float(y), top)), down); g = G1(x, y); return (h[0].z, h[1].z, True) if h[0] is not None and h[0].z > g else (g, 1., False)

# ── 3. 땅: 바위 둘레 8m, 설악산에서 속초까지 45m, 그 밖은 200m 격자에서 줄인 면
NB = (-1800., 2600., -3000., 1704.); MB = (-8960., 11960., -11960., 8960.)
def patch(xs, ys, z, hole=None, sea=False):
    X, Y = np.meshgrid(xs, ys); Z = z(X, Y); F = quad(len(ys), len(xs)); v = np.c_[X.ravel(), Y.ravel(), Z.ravel()]
    if hole: h = (v[:, 0] > hole[0]) & (v[:, 0] < hole[1]) & (v[:, 1] > hole[2]) & (v[:, 1] < hole[3]); F = F[~h[F].all(1)]
    if sea: w = (v[:, 2] < .35) & (v[:, 0] > 6500); F = F[~w[F].all(1)]
    return compact(v, F)
FARZ = lambda x, y: T.spline(T.FAR, -30000, -21000, 200, x, y)
s = 8.; V, F = patch(np.arange(NB[0], NB[1]+1, s), np.arange(NB[2], NB[3]+1, s), T.ground); LV, LF = simplify(V, F, 190000)
def skirt(z, B, w, d): return lambda x, y: z(x, y)-d*(np.minimum(np.minimum(x-B[0], B[1]-x), np.minimum(y-B[2], B[3]-y)) > w)
V, F = patch(np.arange(MB[0], MB[1]+1, 40.), np.arange(MB[2], MB[3]+1, 40.), skirt(T.ground, NB, 0, 6), (NB[0]+60, NB[1]-60, NB[2]+60, NB[3]-60), True); MV, MF = simplify(V, F, 190000)
V, F = patch(np.arange(-29800, 44801, 200.), np.arange(-20800, 29801, 200.), skirt(FARZ, MB, 0, 14), (MB[0]+400, MB[1]-400, MB[2]+400, MB[3]-400), True); FV, FF = simplify(V, F, 70000); log('land', len(LF), len(MF), len(FF))
LANDS = {}
for n, (V, F) in dict(land=(LV, LF), mid=(MV, MF), far=(FV, FF)).items():
    N = normals(V, F); LANDS[n] = (V, F, N); q = fbm(V[:, 0]/160, V[:, 1]/160); c = mix(mix([[.030, .052, .020]], [[.060, .092, .030]], ss(.35, .65, q)), [[.13, .13, .07]], ss(150, 60, V[:, 2])*ss(.97, .995, N[:, 2])); mesh({'land': 'Land', 'mid': 'Foothills', 'far': 'Mountains'}[n], V, F, 'Land' if n == 'land' else 'Around', c, to=MODEL if n == 'land' else AROUND)

# ── 4. 길과 도로까지의 거리, 시가지, 바위가 있는 자리 (화면의 땅 셰이더와 숲이 읽는다)
def near_lines(L, x0, y0, h, nx, ny, far):
    D = np.full((ny, nx), far, np.float32)
    for p in L:
        for a, b in zip(p[:-1], p[1:]):
            i0, i1 = int((min(a[0], b[0])-far-x0)/h), int((max(a[0], b[0])+far-x0)/h)+2; j0, j1 = int((min(a[1], b[1])-far-y0)/h), int((max(a[1], b[1])+far-y0)/h)+2; i0, j0 = max(i0, 0), max(j0, 0)
            if i1 <= i0 or j1 <= j0 or i0 >= nx or j0 >= ny: continue
            W = D[j0:j1, i0:i1]; X, Y = np.meshgrid(x0+h*np.arange(i0, i0+W.shape[1]), y0+h*np.arange(j0, j0+W.shape[0])); e = b-a; t = np.clip(((X-a[0])*e[0]+(Y-a[1])*e[1])/max(e@e, 1e-9), 0, 1); np.minimum(W, np.hypot(X-a[0]-t*e[0], Y-a[1]-t*e[1]), out=W)
    return D
ROADS = [p for p in T.lines('roads')+T.lines('minor') if len(p) > 1]; RG = (MB[0], MB[2], 10., 2093, 2093); ROADD = near_lines(ROADS, *RG, 42.); PG = (-120., -2660., 2., 800, 1240); CL = T.CLIMB; trails = [p for p in T.lines('trail')+T.lines('steps') if len(p) > 1 and not (T.ab(*p.mean(0))[1] > -120 and abs(T.ab(*p.mean(0))[0]) < 700)]; PATHD = near_lines(trails+[CL[:T.KROCK, :2]], *PG, 25.); log('roads')
TG = (-4000., -8000., 40., 420, 400); TOWN = np.zeros((TG[4], TG[3])); B_ = T.D['town']; X, Y = np.meshgrid(TG[0]+TG[2]*np.arange(TG[3]), TG[1]+TG[2]*np.arange(TG[4])); np.add.at(TOWN, (np.clip(((B_[:, 1]-TG[1])/TG[2]).round().astype(int), 0, TG[4]-1), np.clip(((B_[:, 0]-TG[0])/TG[2]).round().astype(int), 0, TG[3]-1)), 1.)
for _ in range(5): TOWN = (TOWN+np.roll(TOWN, 1, 0)+np.roll(TOWN, -1, 0)+np.roll(TOWN, 1, 1)+np.roll(TOWN, -1, 1))/5
TOWN = np.clip(TOWN*1.7, 0, 1); FOOT = T.lines('foot'); KG = (NB[0], NB[2], 8., int((NB[1]-NB[0])/8)+1, int((NB[3]-NB[2])/8)+1); X, Y = np.meshgrid(KG[0]+8*np.arange(KG[3]), KG[1]+8*np.arange(KG[4])); a, b = T.ab(X, Y); q = (np.abs(a) < 1030) & (b > -196) & (b < 236); BARE = np.zeros(X.shape); BARE[q] = ss(-4, 1, T.bil(top.T, RK.A0, RK.B0, VOX, a[q], b[q])-T.ground(X[q], Y[q]))
for p in FOOT: BARE = np.maximum(BARE, ss(13, 6, np.hypot(X-p[:, 0].mean(), Y-p[:, 1].mean())-np.ptp(p, 0).max()*.5))
for x, y, r in ((*T.STONE, 13), (1444, -2457, 26), (372, -730, 22), (1238, -2305, 58)): BARE = np.maximum(BARE, ss(r+6, r-3, np.hypot(X-x, Y-y)))
STREAM = near_lines([p for p in T.lines('stream') if len(p) > 1], *KG, 30.)

# ── 5. 철계단과 난간, 쉼터 데크 (탐방로는 지도, 계단의 높이는 바위에 맞춘 추정)
RED, TREAD, WOOD = (.235, .052, .034), (.050, .048, .046), (.24, .165, .10); ST = Part(); w = CL[T.KROCK:]; L = np.r_[0, np.cumsum(np.hypot(*np.diff(w[:, :2], axis=0).T))]; Lz = np.r_[0, np.cumsum(np.linalg.norm(np.diff(w, axis=0), axis=1))]; END = L[-1]-6.2
CW, CS = w, L
def on(s): return np.array([np.interp(s, CS, CW[:, k]) for k in range(3)])
def side(s): d = on(min(s+.8, CS[-1]))-on(max(s-.8, 0)); a = atan2(d[1], d[0]); return a, np.array([-sin(a), cos(a), 0])
nstep = int((w[:, 2].max()-w[0, 2])/.19); zt = w[0, 2]+.19*np.arange(1, nstep); sz = np.interp(zt, w[:, 2]+np.arange(len(w))*1e-5, L)
for z, s in zip(zt, sz):
    if s > END: break
    p = on(s); a, _ = side(s); ST.box((p[0], p[1], z), (.30, 1.16, .035), a, 0, TREAD)
flat_ = np.arange(0, END, .30)
for s in flat_:                  # 완만한 구간은 발판을 잇는다
    if np.abs(sz-s).min() > .22: p = on(s); a, _ = side(s); ST.box((p[0], p[1], p[2]-.02), (.32, 1.16, .035), a, 0, TREAD)
ks = np.arange(0, END, 1.5)
for i, s in enumerate(ks):
    p = on(s); a, n = side(s); nx = on(min(s+1.5, END)); _, n2 = side(min(s+1.5, END))
    for sd in (-1, 1):
        q, r = p+n*sd*.62, nx+n2*sd*.62; z = drop(q[0], q[1], q[2]+.4)[0]; b = max(min(z, p[2]-.25)-.3, p[2]-6); ST.box((q[0], q[1], (b+q[2]+1.08)/2), (.055, .055, q[2]+1.08-b), a, 0, RED)
        for h, t in ((1.06, .055), (.58, .035), (-.10, .11)): ST.bar(q+[0, 0, h], r+[0, 0, h], t, RED)
    ST.bar(p-n*.62-[0, 0, .1], p+n*.62-[0, 0, .1], .06, RED)
# 정상 전망대: 자연 바위 위에 두른 난간
tx, ty = T.TOP; a0 = atan2(*(on(L[-1]-7)-[tx, ty, 0])[[1, 0]]); ring = [(tx+cos(a)*r, ty+sin(a)*r) for a, r in ((a0+.22+(2*pi-.44)*k/15, 5.15+.35*sin(k*2.3)) for k in range(16))]; RING = [(x, y, drop(x, y, 790)[0]) for x, y in ring]
for i, p in enumerate(RING):
    ST.box((p[0], p[1], p[2]+.45), (.06, .06, 1.4), 0, 0, RED)
    if i < 15:
        for h in (1.12, .78, .42): ST.bar(np.array(p)+[0, 0, h], np.array(RING[i+1])+[0, 0, h], .05, RED)
ST.done('Stairs', 'Steel'); DK = Part(); DECKS = []
for s in (L[-1]*.36, L[-1]*.70):      # 오르는 길의 쉼터 둘. 자리와 크기는 추정
    p = on(s); a, n = side(s); g = [drop(*(p+n*sd*2.7)[:2], p[2]+9)[0] for sd in (-1, 1)]; sd = -1 if g[0] < g[1] else 1; c = p+n*sd*2.45; DECKS.append([c[0], c[1], p[2], a])
    for k in np.arange(-1.9, 1.95, .16): q = c+n*k*.9; DK.box((q[0], q[1], p[2]-.03), (4.2, .13, .05), a, 0, WOOD)
    u = np.array([cos(a), sin(a), 0]); cs = [c+u*2.1*i+n*sd*j*1.75 for i, j in ((-1, -1), (-1, 1), (0, 1), (1, 1), (1, -1))]
    for k, q in enumerate(cs):
        z = drop(q[0], q[1], p[2]+.3)[0]; DK.box((q[0], q[1], (min(z, p[2]-.4)-.5+p[2]+1.1)/2), (.09, .09, p[2]+1.1-min(z, p[2]-.4)+.5), a, 0, WOOD)
        if k: [DK.bar(cs[k-1]+[0, 0, h], q+[0, 0, h], .07, WOOD) for h in (1.05, .55)]
DK.done('RestDecks', 'Timber')

# ── 6. 흔들바위, 계조암, 신흥사, 통일대불
def lump(seed, cuts=11, tris=130, flat=.8, n=14, rough=.25):
    r = np.random.RandomState(seed); g = np.linspace(-1.2, 1.2, n); X, Y, Z = np.meshgrid(g, g, g, indexing='ij'); f = np.full(X.shape, 9.)
    for k in range(cuts): v = r.randn(3); v[2] = abs(v[2])*flat if k else -1; v /= np.linalg.norm(v); e = r.uniform(.62, .95)-(X*v[0]+Y*v[1]+Z*v[2]); K = .22; f = np.minimum(f, e)-np.maximum(K-np.abs(f-e), 0)**2/(4*K)
    f += (fbm(X*1.3+seed, Y*1.3, Z*1.3, 2)-.5)*rough; f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -.1; p, q = nets(f, np.array([-1.2]*3), g[1]-g[0]); return simplify(p, q, tris)
LUMP, LUMPL = [lump(s, tris=190, n=18) for s in range(4)], [lump(s, tris=34) for s in range(4)]; SX, SY = T.STONE; SZ = G1(SX, SY); g = np.linspace(-1.25, 1.25, 34); X, Y, Z = np.meshgrid(g, g, g, indexing='ij')
f = (1-np.sqrt((X*.98)**2+(Y*1.02)**2+(np.where(Z < 0, Z*1.10, Z*1.0))**2))+(fbm(X*1.5+3, Y*1.5, Z*1.5, 3)-.5)*.34; f = np.minimum(f, .92-(X*.35+Z*.85)); f = np.minimum(f, 1.02-(-X*.7+Y*.5+Z*.4)); f = np.minimum(f, .90+Z); sv, sf = nets(f, np.array([-1.25]*3), g[1]-g[0]); sv = (sv-[0, 0, sv[:, 2].min()])*[1.72, 1.60, 1.52]      # 너비 약 3.3m, 높이 약 2.8m: 사진 속 사람의 키에 견준 값
s = 26; g = np.linspace(-1.15, 1.15, s); X, Y, Z = np.meshgrid(g, g, np.linspace(-1.1, .5, 20), indexing='ij'); f = np.minimum(1-np.hypot(X*(1+.12*np.sin(3*Y)), Y*1.02), .22-Z-.10*(X*X+Y*Y)+(fbm(X*2, Y*2, Z*.5, 3)-.5)*.22); f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -.1; pv, pf = nets(f, np.array([-1.15, -1.15, -1.1]), g[1]-g[0]); pv = pv*[8.2, 6.6, 3.2]; k = np.hypot(pv[:, 0], pv[:, 1]) < 1.2; pv[:, 2] -= pv[k, 2].max(); SZ += 1.1
gran = lambda v, k=.0: mix([[.33, .295, .245]], [[.50, .455, .385]], np.clip(fbm(v[:, 0]*.9+k, v[:, 1]*.9, v[:, 2]*.9, 3)*1.6-.3, 0, 1)); mesh('RockingStone', sv+[SX, SY, SZ-.03], sf, 'Boulder', gran(sv)); mesh('StoneSlab', pv+[SX, SY, SZ], pf, 'Boulder', gran(pv, 5)*.95); STONE = [SX, SY, SZ]
def rect(p):                      # 건물 바닥의 가장 작은 네모
    best = None
    for a in np.radians(np.arange(0, 90, 2)): u = p[:, 0]*cos(a)+p[:, 1]*sin(a); v = -p[:, 0]*sin(a)+p[:, 1]*cos(a); A = np.ptp(u)*np.ptp(v); cu, cv = (u.max()+u.min())/2, (v.max()+v.min())/2; best = min(best or (1e9,), (A, cu*cos(a)-cv*sin(a), cu*sin(a)+cv*cos(a), np.ptp(u), np.ptp(v), a))
    _, x, y, l, w, a = best; return (x, y, l, w, a) if l >= w else (x, y, w, l, a+pi/2)
TP, RO = Part(), Part(); LIGHTS = []
def hanok(x, y, l, w, a, z, two=False):   # 돌 기단, 기둥, 벽, 창호, 팔작지붕. 자리와 크기는 지도, 나머지는 추정
    M = lambda p: np.c_[p[:, 0]*cos(a)-p[:, 1]*sin(a)+x, p[:, 0]*sin(a)+p[:, 1]*cos(a)+y, p[:, 2]+z]
    def bx(c, d, col): c = np.array(c, float); q = M(c[None])[0]; TP.box(q, d, a, 0, col)
    h = 2.7+min(w, 14)*.10; bl, bw = l*.86, w*.80; low = min(1.6, z-min(G1(*M(np.array([[i*l*.49, j*w*.48, 0.]]))[0, :2]) for i in (-1, 1) for j in (-1, 1))+.4); low = max(low, .6); bx((0, 0, (.65-low)/2), (l*.98, w*.96, .65+low), (.36, .34, .31)); z0 = .65; bx((0, 0, z0+h/2), (bl-.3, bw-.3, h), (.52, .40, .24)); nb = max(3, int(bl/2.7))|1
    for i in range(nb+1):
        X = -bl/2+bl*i/nb
        for sd in (-1, 1): bx((X, sd*bw/2, z0+h/2), (.30, .30, h), (.17, .045, .028))
        if i < nb:
            for sd in (-1, 1): bx((X+bl/nb/2, sd*(bw/2-.12), z0+h*.42), (bl/nb-.5, .10, h*.80), (.30, .185, .085)); bx((X+bl/nb/2, sd*(bw/2-.05), z0+h*.42), (.06, .10, h*.80), (.10, .055, .03))
    for i in (-1, 1): bx((i*(bl/2), 0, z0+h*.25), (.12, bw, h*.5), (.32, .30, .27))
    bx((0, 0, z0+h+.18), (bl+.5, bw+.5, .42), (.045, .16, .13)); bx((0, 0, z0+h+.55), (bl+1.2, bw+1.2, .34), (.30, .075, .05)); H = w*.36+.6; e = z0+h+.62; RL, RW = l/2+1.1, w/2+1.1; nu, nv = 25, 17; U, V_ = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(-1, 1, nv)); X, Y = U*RL, V_*RW; ty = 1-np.abs(V_); tx = (RL-np.abs(X))/RW; prof = lambda t: np.clip(t, 0, 1)**1.28; gable = np.abs(X) < RL-RW*.52; t = np.where(gable, ty, np.minimum(ty, np.minimum(tx, .50))); Z = e+H*prof(t)+.65*(np.abs(U)*np.abs(V_))**5
    p = np.c_[X.ravel(), Y.ravel(), Z.ravel()]; F = quad(nv, nu); RO.add(M(p), F, (.085, .088, .092)); RO.add(M(p*[.985, .985, 1]-[0, 0, .24]), F[:, ::-1], (.12, .085, .06)); ed = [(i, i+1) for i in range(nu-1)]; b = np.r_[np.arange(nu), np.arange(1, nv)*nu+nu-1, (nv-1)*nu+np.arange(nu-2, -1, -1), np.arange(nv-2, 0, -1)*nu]; n = len(b); q = np.vstack([p[b], p[b]*[.985, .985, 1]-[0, 0, .24]]); i = np.arange(n); j = (i+1) % n; RO.add(M(q), np.c_[i, i+n, j+n, j], (.30, .29, .27)); rl = RL-RW*.52; RO.add(*(lambda g: (M(g[0]), g[1]))((lambda k: (k.box((0, 0, e+H+.12), (2*rl, .42, .42)), k.get())[1])(Part())), (.30, .295, .28)); LIGHTS.append([*M(np.array([[0, -bw/2-.6, z0+2.]]))[0], 1.])
SITES = []
for i, p in enumerate(FOOT):
    x, y, l, w, a = rect(p); d = hypot(x-372, y+730)
    if (T.D['foot_kind'][i] == 1 or hypot(x-1235, y+2310) < 95) and l > 5: hanok(x, y, l, w, a, float(np.mean([G1(x+i_*l*.4, y+j_*w*.4) for i_ in (-1, 0, 1) for j_ in (-1, 0, 1)]))); SITES.append([x, y, l, w])
x, y = 412., -737.; hanok(x, y, 8.5, 5.0, .45, G1(x, y)-.1); mesh('Temples', *TP.get()[:2], 'Temple', TP.get()[2][:, :3], False); mesh('TempleRoofs', *RO.get()[:2], 'Roof', RO.get()[2][:, :3], False)
v, f = lump(9, 12, 900, .7, 30, .30); v = v*[9.5, 7.5, 5.6]+[389, -722, G1(389, -722)+2.6]; mesh('GyejoamRock', v, f, 'Boulder', gran(v*.3))        # 계조암의 석굴을 이루는 큰 바위. 크기는 추정
bx_, by_ = 1444., -2457.; bz = G1(bx_, by_)-.2; h = .15; O_ = np.array([-6.6, -7, -.4]); X, Y, Z = np.meshgrid(np.arange(-6.6, 6.6, h), np.arange(-7, 7, h), np.arange(-.4, 15.6, h), indexing='ij'); f = np.full(X.shape, -9.)
el = lambda c, r: (1-np.sqrt(((X-c[0])/r[0])**2+((Y-c[1])/r[1])**2+((Z-c[2])/r[2])**2))*min(r)
def cap(a, b, r0, r1): d = np.subtract(b, a); t = np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/(d@d), 0, 1); return r0+(r1-r0)*t-np.sqrt((X-a[0]-d[0]*t)**2+(Y-a[1]-d[1]*t)**2+(Z-a[2]-d[2]*t)**2)
def put(e, K): global f; f = np.maximum(f, e)+(np.maximum(K-np.abs(f-e), 0)**2/(4*K) if K else 0)
put(el((0, 0, 4.6), (2.6, 3.0, 4.6)), 0); put(el((.1, 0, 7.9), (2.15, 3.3, 2.3)), 1); put(el((.9, 0, 1.2), (3.3, 4.6, 1.4)), .8)     # 몸통과 자리
put(cap((1.7, -4.7, 1.25), (3.9, 1.6, 1.55), 1.25, .75), .35); put(cap((1.7, 4.7, 1.2), (3.7, -1.4, .95), 1.25, .75), .35); put(cap((0, -2.6, 1.4), (1.7, -4.7, 1.25), 1.5, 1.25), .5); put(cap((0, 2.6, 1.4), (1.7, 4.7, 1.2), 1.5, 1.25), .5)     # 포갠 다리
fold = np.abs(((Z-.13*Y*Y+.35*Y)*1.15) % 1-.5)*2; f += .17*(fold**.6-.6)*np.clip((X-.2)/.8, 0, 1)*np.clip((8.9-Z)/1.0, 0, 1)*np.clip((Z-2.6)/.6, 0, 1)*(np.abs(Y) < 3)          # 앞자락의 옷주름
for sd in (-1, 1): put(cap((-.1, sd*3.0, 8.7), (.2, sd*3.75, 5.0), 1.10, .95), .45); put(cap((.2, sd*3.75, 5.0), (3.0, sd*.9, 3.45), .95, .55), .30); put(el((3.35, sd*.35, 3.35+.14*sd), (.55, 1.05, .30)), .12)     # 팔과 무릎 위에 포갠 손
f += .05*np.sin((Z*1.3+np.abs(Y)*1.1-X*.8)*5)*(Z < 8.2)*(np.abs(Y) > 3.0)                                                                                                    # 소매와 바지의 주름
put(cap((.15, 0, 9.6), (.25, 0, 11.0), 1.25, 1.05), .5); put(el((.3, 0, 11.95), (1.45, 1.32, 1.70)), .2); put(el((1.05, 0, 10.85), (.62, .72, .48)), .3)                       # 목, 얼굴, 턱
hair = np.maximum(el((.02, 0, 12.75), (1.62, 1.56, 1.30)), el((-.05, 0, 14.05), (.80, .80, .72)))+.045*np.sin(X*9)*np.sin(Y*9)*np.sin(Z*9); put(hair, .04)                    # 곱슬 머리와 육계
for sd in (-1, 1): put(el((.10, sd*1.42, 11.6), (.36, .20, 1.05)), .08); put(el((1.46, sd*.50, 12.34), (.30, .50, .11)), .10); put(el((1.44, sd*.50, 12.05), (.30, .36, .13)), .03); put(el((1.25, sd*.62, 11.45), (.42, .45, .42)), .2)     # 귀, 눈썹, 눈꺼풀, 볼
put(cap((1.66, 0, 12.35), (1.90, 0, 11.68), .11, .19), .10); put(el((1.72, 0, 11.28), (.20, .36, .085)), .03); put(el((1.68, 0, 11.09), (.20, .30, .09)), .03)                      # 코와 입술
f[:, :, 0] = np.maximum(f[:, :, 0], -.1); v, q = nets(f, O_, h); v, q = simplify(v, q, 16000); BA = -.9; R_ = lambda v: np.c_[v[:, 0]*cos(BA)-v[:, 1]*sin(BA)+bx_, v[:, 0]*sin(BA)+v[:, 1]*cos(BA)+by_, v[:, 2]*14.6/14.75+bz+4.3]; mesh('BronzeBuddha', R_(v), q, 'Bronze', mix([[.040, .034, .024]], [[.085, .075, .050]], np.clip(v[:, 2]/15, 0, 1))); BP = Part()
for r0, z0, h in ((8.6, -1.2, 2.1), (7.4, .9, 1.0), (6.7, 1.9, 1.5), (7.3, 3.4, .9)): BP.tube([(bx_, by_, bz+z0), (bx_, by_, bz+z0+h)], r0, 28, (.40, .385, .355))
for k in range(28): a = k/28*2*pi; BP.ball((bx_+cos(a)*7.1, by_+sin(a)*7.1, bz+3.5), (.95, .95, .62), (.44, .42, .385), 7, 4)
BP.done('BuddhaBase', 'Temple'); LIGHTS.append([bx_+8*cos(BA), by_+8*sin(BA), bz+5, 1.6]); log('places')
HS = Part(); r = np.random.RandomState(12)      # 둘레의 다른 건물: 바닥 모양은 지도, 높이는 추정
for i, p in enumerate(FOOT):
    x, y, l, w, a = rect(p)
    if T.D['foot_kind'][i] == 1 or hypot(x-1235, y+2310) < 95 or hypot(x-390, y+730) < 45: continue
    big = l*w > 700; h = 24 if big and x > 1500 and y > 900 else 3.4 if l*w < 300 else 7; z = G1(x, y); c = [(.62, .58, .50), (.52, .47, .40), (.60, .60, .58)][r.randint(3)]; HS.box((x, y, z+h/2-1), (l, w, h+2), a, 0, c); HS.box((x, y, z+h+.3), (l+.8, w+.8, .6), a, 0, (.16, .12, .10) if not big else (.20, .10, .075)); LIGHTS.append([x, y, z+2.5, .9])
HS.done('Buildings', 'House')

# ── 7. 바위틈 소나무, 너덜, 물, 시내
r = np.random.RandomState(8); PINE, BO = [], []; o = r.permutation(len(RV)); g = {}
near_path = lambda x, y: np.hypot(CL[:, 0]-x, CL[:, 1]-y)
for i in o:                       # 바위의 턱과 틈: 볕 드는 좁은 턱에 뿌리내린 소나무
    if len(PINE) > 2600: break
    x, y, z = RV[i]; big = VEG[i] > .55
    if RN[i, 2] < .52 or r.rand() > .08+VEG[i]: continue
    s = r.uniform(3.2, 7.5)*(.75 if not big else 1.) if r.rand() < .55 else r.uniform(1.1, 2.4); k = 0 if s > 2.6 else 1; c = (int(x//4), int(y//4), int(z//6)); d = near_path(x, y); j = d.argmin()
    if g.get(c, 0) > 1 or d[j] < (3.4 if k == 0 else 2.) and abs(CL[j, 2]-z) < 9 or hypot(x-T.TOP[0], y-T.TOP[1]) < 14 or (x < T.TOP[0] and hypot(x-T.TOP[0], y-T.TOP[1]) < 70 and z > 762): continue
    g[c] = g.get(c, 0)+1; PINE.append((x, y, z-.25, s, r.rand()*6.28, k, TONE[i]))
def boulder(x, y, s, sink=.25):
    d = near_path(x, y); 
    if d.min() > s*1.1+1.6 and hypot(x-SX, y-SY) > 11+s and all(hypot(x-a, y-b) > c*.7+s+2 for a, b, c, _ in SITES): BO.append((x, y, G1(x, y)-s*sink*.5+s*.25, s, r.rand()*6.28, r.randint(4), r.rand()))
while len(BO) < 5200:             # 벽 밑의 너덜: 벽에서 멀어질수록 드문드문
    a, side_ = r.uniform(-1000, 960), r.rand() < .55; bc, H, S, N_ = T.crest(a); e = r.exponential(42); b = bc-(S*1.0+e-6) if side_ else bc+(N_*1.0+e*.8-6); x, y = T.xy(a, b)
    if noise(a/33+9, b/60) < .36: continue
    boulder(float(x), float(y), .5+1.6*r.rand()**2+4.2*r.rand()**9)
while len(BO) < 5520:             # 남쪽 비탈에 드문드문 드러난 큰 바위 (남동쪽 사진)
    a = r.uniform(-500, 900); bc, H, S, _ = T.crest(a); x, y = T.xy(a, bc-S-r.uniform(20, 620))
    if noise(x/110, y/110) > .52: boulder(float(x), float(y), r.uniform(2.5, 8.5), .8)
for k in range(230): a = r.rand()*6.28; d = 11+r.rand()*50; boulder(SX+cos(a)*d, SY+sin(a)*d, .5+1.9*r.rand()**2)
crestb = 0
while crestb < 150:               # 꼭대기에 얹힌 둥근 바위
    a = r.uniform(-900, 700); bc = T.crest(a)[0]; x, y = T.xy(a, bc+r.normal()*13); z, up, ok = drop(x, y); s = r.uniform(1.2, 3.6)
    if ok and up > .82 and near_path(x, y).min() > s+4 and hypot(x-T.TOP[0], y-T.TOP[1]) > (120 if x < T.TOP[0] else 22) and z < 868: BO.append((float(x), float(y), z+s*.45, s, r.rand()*6.28, r.randint(4), r.rand())); crestb += 1
PINE, BO = np.array(PINE), np.array(BO); LK = Part()
for p in T.lines('lake'):
    if np.hypot(*(p[0]-p[-1])) < 1: p = p[:-1]
    n = len(p); z = float(np.percentile(T.ground(p[:, 0], p[:, 1]) if abs(p).max() < 8900 else FARZ(p[:, 0], p[:, 1]), 20))+.8; t = np.array(tessellate_polygon([[Vector((*q, 0)) for q in p]])); e = p[t]; A = np.cross(e[:, 1]-e[:, 0], e[:, 2]-e[:, 0]); t[A < 0] = t[A < 0][:, ::-1]; LK.add(np.c_[p, np.full(n, z)], t)
v, f, _ = LK.get(); mesh('Lakes', v, f, 'Water', None, False); log('pines', len(PINE), 'boulders', len(BO))
TW = T.D['town'].astype(float); r = np.random.RandomState(3); h = np.where(TW[:, 4] > 0, TW[:, 4]*2.9, np.where(TW[:, 2]*TW[:, 3] > 900, 12, 5.5))*r.uniform(.8, 1.25, len(TW)); z = T.ground(TW[:, 0], TW[:, 1]); k = np.abs(TW[:, :2]-[1400, -1500]).max(1) < 0; TOWNB = np.c_[TW[:, 0], TW[:, 1], z, np.clip(TW[:, 2]*.8, 5, 90), np.clip(TW[:, 3]*.8, 5, 90), h]; CT = Part()
for x, y, z, a, b, h in TOWNB: q = np.array([(i*a/2, j*b/2, k) for k in (-2, h) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])+[x, y, z]; CT.add(q, [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], (.62, .60, .56) if h > 15 else (.46, .40, .34))
CT.done('Sokcho', 'House', AROUND); LAMP = []
for p in ROADS:                   # 도로의 불빛. 자리는 지도의 길, 하나하나의 점은 추정
    q = T.resample(p, 85.) if len(p) > 1 else p
    for x, y in q:
        if x > 1300 and (y > 500 or x > 3000) and r.rand() < .55 and abs(x) < 11900 and abs(y) < 8900: LAMP.append((x, y))
LAMP = np.array(LAMP); LAMP = np.c_[LAMP, T.ground(LAMP[:, 0], LAMP[:, 1])+7]
# 미시령 쪽 큰길: 끝점을 이어 차가 다닐 길을 만든다
pool = [p for p in T.lines('roads') if len(p) > 1]; k = min(range(len(pool)), key=lambda i: np.hypot(*(pool[i]-[1832, 1116]).T).min()+np.hypot(*(pool[i]-[-1364, 2046]).T).min()); way = pool.pop(k); way = way if np.hypot(*(way[0]-[-1364, 2046])) < np.hypot(*(way[-1]-[-1364, 2046])) else way[::-1]
for _ in range(40):
    d = way[-1]-way[-2]; d /= np.hypot(*d)+1e-9; best = None
    for i, p in enumerate(pool):
        for q in (p, p[::-1]):
            if np.hypot(*(q[0]-way[-1])) < 6: e = q[1]-q[0]; c = float(d@e/(np.hypot(*e)+1e-9)); best = max(best or (-9,), (c, i, q.tolist()), key=lambda t: t[0])
    if not best or best[0] < .5: break
    way = np.vstack([way, np.array(best[2])[1:]]); pool.pop(best[1])
way = T.resample(way, 12.); wz = T.ground(way[:, 0], way[:, 1]); ROADW = np.c_[way, np.convolve(np.pad(wz, 3, 'edge'), np.ones(7)/7, 'valid')+.7]; log('road', len(ROADW), way[0], way[-1])

# ── 8. 등산객과 새 (백록담에서 가져옴)
def person():
    g = Part(); W, D_, S_, H_ = (1, 1, 1), (.055, .06, .08), (.46, .30, .21), (.05, .04, .035)
    for sd, k in ((1, 1), (-1, 2)): g.tube([(0, sd*.09, .90), (.01, sd*.095, .48), (0, sd*.095, .08)], [.095, .070, .055], 7, (*D_, k)); g.ball((.045, sd*.095, .055), (.15, .06, .06), (.09, .06, .045, k), 7, 4)
    g.tube([(0, 0, .84), (0, 0, 1.05), (.01, 0, 1.36), (0, 0, 1.50)], [.155, .16, .19, .075], 9, W+(0,))
    for sd, k in ((1, 3), (-1, 4)): g.tube([(0, sd*.20, 1.41), (.02, sd*.255, 1.16), (.17, sd*.25, .98)], [.062, .052, .040], 6, W+(k,)); g.ball((.19, sd*.25, .965), .045, (*S_, k), 6, 4)
    g.box((-.21, 0, 1.22), (.20, .30, .46), 0, 0, (.10, .13, .20, 0)); g.box((-.21, 0, 1.47), (.18, .27, .06), 0, 0, (.45, .12, .05, 0)); g.ball((.015, 0, 1.63), (.095, .085, .115), (*S_, 0)); g.ball((-.005, 0, 1.665), (.108, .10, .10), W+(0,)); g.tube([(.05, 0, 1.675), (.17, 0, 1.655)], [.085, .045], 6, W+(0,)); return g.get()
def bird():
    g = Part(); K = (.012, .013, .018); g.tube([(-.22, 0, .02), (-.10, 0, .01), (.04, 0, 0), (.15, 0, .02), (.22, 0, .05)], [.02, .055, .070, .055, .035], 7, (*K, 0)); g.ball((.235, 0, .06), (.052, .040, .042), (*K, 0), 7, 5); g.tube([(.27, 0, .055), (.36, 0, .035)], [.020, .004], 5, (*K, 0)); g.add([(-.18, .03, .02), (-.18, -.03, .02), (-.42, -.09, .015), (-.44, 0, .02), (-.42, .09, .015)], [[0, 1, 2], [0, 2, 3], [0, 3, 4]], (*K, 0))
    for sd, k in ((1, 1), (-1, 2)): g.add([(.12, sd*.04, .03), (.15, sd*.28, .04), (.05, sd*.50, .03), (-.03, sd*.46, .03), (-.05, sd*.36, .03), (-.10, sd*.30, .03), (-.11, sd*.18, .03), (-.10, sd*.04, .03)], [[0, 1, 7], [1, 6, 7], [1, 5, 6], [1, 4, 5], [1, 3, 4], [1, 2, 3]], (*K, k))
    return g.get()
MAN, BIRD = person(), bird(); r = np.random.RandomState(41); PPL = Part(); WEAR = np.array([(.35, .04, .03), (.03, .08, .22), (.05, .16, .12), (.45, .30, .06), (.10, .10, .11), (.42, .42, .40), (.06, .17, .26), (.28, .09, .14), (.50, .16, .04)]); CROWD = []
def standin(x, y, z, a): v, f, c = MAN; c = c[:, :3].copy(); c[(c > .99).all(1)] = WEAR[r.randint(9)]; PPL.v.append(np.c_[v[:, 0]*cos(a)-v[:, 1]*sin(a)+x, v[:, 0]*sin(a)+v[:, 1]*cos(a)+y, v[:, 2]+z]); PPL.f.append(f+PPL.n); PPL.c.append(np.c_[c, np.zeros(len(c))]); PPL.n += len(v)
while len(CROWD) < 9:             # 정상: 난간 쪽에 서 있는 사람. 서쪽 바위 능선이 보이는 자리는 비운다
    a, d = r.uniform(-2.2, 1.7), r.uniform(2.9, 4.2); x, y = tx+cos(a)*d, ty+sin(a)*d
    if all(hypot(x-c[0], y-c[1]) > 1. for c in CROWD): CROWD.append([x, y, drop(x, y, 790)[0], a+r.uniform(-.5, .5)])
for c in DECKS: CROWD += [[c[0]+cos(c[3])*k, c[1]+sin(c[3])*k, c[2], r.rand()*6.28] for k in (-1.1, .9)]
SL = BVHTree.FromPolygons([tuple(v+[SX, SY, SZ]) for v in pv], [tuple(map(int, f)) for f in (pf if pf.shape[1] == 3 else pf)])
for a, d in ((.4, 3.6), (1.0, 4.4), (2.6, 4.2), (-.7, 4.0), (3.5, 5.0)): 
    while True:                   # 너럭바위의 평평한 데에 선다. 가장자리에서는 발이 뜨므로 안쪽으로 당긴다
        x, y = SX+cos(a)*d, SY+sin(a)*d; hs = [SL.ray_cast(Vector((x+i*.28, y+j*.28, SZ+9)), down)[0] for i, j in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]
        if all(hs) and max(q.z for q in hs)-min(q.z for q in hs) < .09 or d < 2.7: break
        d -= .15
    CROWD.append([x, y, min([q.z for q in hs if q] or [SZ])-.015, a+pi])
PUSH = [SX+cos(2.0)*2.05, SY+sin(2.0)*2.05]; h = SL.ray_cast(Vector((*PUSH, SZ+9)), down); PUSH += [h[0].z if h[0] else SZ, 2.0+pi]
for c in CROWD+[PUSH]: standin(*c)
for k in range(12, len(CL)-14, 23): standin(*CL[k, :2], CL[k, 2]+.03, atan2(CL[k+1, 1]-CL[k, 1], CL[k+1, 0]-CL[k, 0]))
[setattr(p, 'use_smooth', True) for p in PPL.done('Hikers', 'Life').data.polygons]; sin_ = [p for p in T.lines('trail')+T.lines('steps')+T.lines('minor') if len(p) > 1]
# 신흥사에서 흔들바위까지: 지도의 산길을 이어 가장 짧은 길을 찾는다
nodes, edges = {}, {}
for p in sin_:
    q = T.resample(p, 6.); ks_ = [(round(v[0]/3), round(v[1]/3)) for v in q]
    for a, b, u, v in zip(ks_, ks_[1:], q, q[1:]): nodes[a], nodes[b] = u, v; d = hypot(*(u-v)); edges.setdefault(a, []).append((b, d)); edges.setdefault(b, []).append((a, d))
import heapq
K_ = list(nodes); A_ = np.array([nodes[k] for k in K_]); s0, s1 = K_[np.argmin(np.hypot(*(A_-[1290, -2400]).T))], K_[np.argmin(np.hypot(*(A_-CL[0, :2]).T))]
for i, k in enumerate(K_):       # 끊긴 자리는 가까운 점끼리 잇는다
    d = np.hypot(*(A_-A_[i]).T)
    for j in np.flatnonzero((d < 14) & (d > 0)): edges[k].append((K_[j], d[j]*1.5))
D_, prev, hq = {s0: 0}, {}, [(0, s0)]
while hq:
    d, k = heapq.heappop(hq)
    if k == s1: break
    if d > D_[k]: continue
    for m, e in edges[k]:
        if d+e < D_.get(m, 1e9): D_[m] = d+e; prev[m] = k; heapq.heappush(hq, (d+e, m))
W_ = [s1]
while W_[-1] in prev: W_.append(prev[W_[-1]])
wood = T.resample(np.array([nodes[k] for k in W_[::-1]]), 1.); k = np.ones(9)/9; wood = np.stack([np.convolve(np.pad(wood[:, i], 4, 'edge'), k, 'valid') for i in (0, 1)], 1); WOODWAY = np.c_[wood, T.ground(wood[:, 0], wood[:, 1])]; log('forest way', len(WOODWAY), 'm from', W_[-1] == s0)

# ── 9. 화면(web/)이 읽는 자료: 정수로 줄여 하나로 묶는다. 계단, 절, 건물은 .glb에서 읽는다
def pack(path):
    blobs, head, off = [], {}, 0
    def put(n, a):
        nonlocal off; a = np.ascontiguousarray(a); b = a.tobytes(); b += b'\0'*(-len(b) % 4); head[n] = [a.dtype.str[1:], off, a.size]; blobs.append(b); off += len(b)
    q8 = lambda v: np.clip(np.round(np.asarray(v)*255), 0, 255).astype(np.uint8)
    def surf(n, V, F, N, o, sc, extra=()):
        F = F.astype(np.int64); F = F[np.argsort(F.min(1), kind='stable')]; _, first = np.unique(F.ravel(), return_index=True); order = F.ravel()[np.sort(first)]; inv = np.empty(len(V), np.int64); inv[order] = np.arange(len(order)); F = inv[F]; V, N = V[order], N[order]; q = np.clip(np.round((V-o)/sc).astype(np.int64), 0, 65535); d = np.diff(q, axis=0, prepend=q[:1]*0); head[n] = dict(o=list(o), s=list(sc), nv=len(V))
        for k in range(3): put(f'{n}.p{k}', (d[:, k] & 65535).astype(np.uint16))
        put(n+'.i', (np.diff(F.ravel(), prepend=0)).astype(np.int32)); put(n+'.n', np.round(N*127).astype(np.int8).T)
        for k, a in extra: put(f'{n}.{k}', a[order])
    surf('rock', RV, RF, RN, (-1100., -1000., 480.), (2200/65535, 2000/65535, 420/65535), [('m', np.stack([q8(AO), q8(TONE), q8(CAV), q8(VEG)], 1))])
    surf('land', *LANDS['land'], (-1810., -3010., 0.), (4430/65535, 4730/65535, 1300/65535)); surf('mid', *LANDS['mid'], (-9000., -12000., -50.), (21000/65535, 21000/65535, 1800/65535)); surf('far', *LANDS['far'], (-30000., -21000., -60.), (75000/65535, 51000/65535, 1800/65535))
    small = lambda n, v, f, c=None: (put(n+'.p', np.asarray(v, np.float32)), put(n+'.i', np.asarray(f).astype(np.uint16)), c is not None and put(n+'.c', np.c_[q8(np.sqrt(np.clip(c[:, :3], 0, 1))), c[:, 3].astype(np.uint8)]))
    small('man', *MAN); small('bird', *BIRD); [small(f'lump{k}', *a) for k, a in enumerate(LUMP)]; [small(f'lumpL{k}', *a) for k, a in enumerate(LUMPL)]
    for n, a in dict(pines=PINE, boulders=BO, town=TOWNB, lamps=LAMP, lights=np.array(LIGHTS), crowd=np.array(CROWD), climb=CL, woods=WOODWAY, road=ROADW).items(): put(n, np.asarray(a).astype(np.float32))
    put('roadD', np.clip(np.round(ROADD*6), 0, 255).astype(np.uint8)); put('pathD', np.clip(np.round(PATHD*10), 0, 255).astype(np.uint8)); put('townD', q8(TOWN)); put('bare', q8(BARE)); put('stream', np.clip(np.round(STREAM*8), 0, 255).astype(np.uint8))
    X, Y = np.meshgrid(KG[0]+8*np.arange(KG[3]), KG[1]+8*np.arange(KG[4])); z = np.round(T.ground(X, Y)*20).astype(np.int64); put('hN', np.diff(z, axis=1, prepend=0).astype(np.int16)); X, Y = np.meshgrid(np.arange(MB[0], MB[1]+1, 80.), np.arange(MB[2], MB[3]+1, 80.)); put('hM', np.diff(np.round(T.ground(X, Y)*10).astype(np.int64), axis=1, prepend=0).astype(np.int16)); put('hR', np.round(hR*20).astype(np.uint16))
    head.update(grids=dict(road=RG, path=PG, town=TG, bare=KG, hN=KG, hM=[MB[0], MB[2], 80., len(np.arange(MB[0], MB[1]+1, 80.)), len(np.arange(MB[2], MB[3]+1, 80.))], hR=[RK.A0, RK.B0, VOX*st_, hR.shape[0], hR.shape[1]]), ua=T.UA.tolist(), ub=T.UB.tolist(), top=[tx, ty, drop(tx, ty, 790)[0]], krock=int(T.KROCK), stone=STONE, push=PUSH, decks=DECKS, buddha=[bx_, by_, bz, BA], temple=[1238, -2310, G1(1238, -2310)])
    h = json.dumps(head, separators=(',', ':'), default=float).encode(); h += b' '*(-len(h) % 4); raw = np.uint32(len(h)).tobytes()+h+b''.join(blobs); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0)); log('web data', len(raw)//1024, 'KB ->', os.path.getsize(path)//1024, 'KB'); log({k: len(gzip.compress(blobs[i]))//1024 for i, k in enumerate(k for k, v in head.items() if isinstance(v, list) and len(v) == 3 and isinstance(v[0], str)) if len(blobs[i]) > 150000})
if not PV or os.environ.get('PACK'): pack(HERE+'/web/src/scene.bin.gz')

# ── 10. 숲과 너덜(모델 파일용의 단순한 꼴), 내보내기
def few(name, src, A, m, col, to=MODEL):
    g = Part(); r = np.random.RandomState(2)
    for x, y, z, s, a, k, *_ in A: p, q = src[int(k)]; g.add(np.c_[(p[:, 0]*cos(a)-p[:, 1]*sin(a))*s+x, (p[:, 0]*sin(a)+p[:, 1]*cos(a))*s+y, p[:, 2]*s+z], q, tuple(np.array(col[int(k) % len(col)])*r.uniform(.7, 1.35)))
    v, f, c = g.get(); return mesh(name, v, f, m, c[:, :3], True, to)
def crown(seed, w, h, z0, tris): p, q = lump(40+seed, 9, tris, 1., 12, .5); return p*[w, w, h]+[0, 0, z0], q
few('Boulders', LUMPL, BO[::3], 'Boulder', [(.40, .36, .30)]); TREES = [crown(0, .36, .24, .60, 14), crown(1, .40, .40, .48, 14)]; r = np.random.RandomState(77); TR = [(x, y, z, s, a, 0) for x, y, z, s, a, k, _ in PINE if k == 0]
x, y = r.uniform(-1500, 1900, 60000), r.uniform(-2700, 1400, 60000); b = T.bil(BARE, NB[0], NB[2], 8., x, y)+(T.bil(ROADD, RG[0], RG[1], 10., x, y) < 8)+(T.bil(PATHD, PG[0], PG[1], 2., x, y) < 3)*((x > -110) & (y > -2600) & (x < 1460) & (y < -190)); k = (b < .25) & (r.rand(60000) < ss(2300, 500, np.hypot(x-200, y+500))); x, y = x[k][:8000], y[k][:8000]; pn = fbm(x/120, y/120) > .55; TR += list(zip(x, y, T.ground(x, y)-.3, r.uniform(8, 14, len(x)), r.rand(len(x))*6.28, 1-pn.astype(int))); few('Forest', TREES, TR, 'Tree', [(.030, .055, .022), (.060, .105, .028)]); log('forest', len(TR))
def export():
    L = []; tmp = coll('Export')
    def light(name, tris):
        o = bpy.data.objects[name]; c = o.copy(); c.data = o.data.copy(); tmp.objects.link(c); m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/len(o.data.polygons)); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(c.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.validate(); q = bpy.data.objects.new(name+'_', me); tmp.objects.link(q); bpy.data.objects.remove(c); L.append(q)
    light('Rock', 165000); light('Land', 30000); light('Forest', 90000); light('Boulders', 60000)
    L += [bpy.data.objects[n] for n in ('Stairs', 'RestDecks', 'RockingStone', 'StoneSlab', 'GyejoamRock', 'Temples', 'TempleRoofs', 'BronzeBuddha', 'BuddhaBase', 'Buildings', 'Hikers', 'Lakes')]; bpy.ops.object.select_all(action='DESELECT')
    for o in L: o.select_set(True)
    tri = {o.name.strip('_'): sum(len(p.vertices)-2 for p in o.data.polygons) for o in L}
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/ulsanbawi.glb', use_selection=True, export_texcoords=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_draco_mesh_compression_enable=False)
    for o, n in zip(L[:4], (52000, 11000, 16000, 9000)):       # 맥의 바로 보기용은 더 가볍게
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n/len(o.data.polygons)); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get()); o.modifiers.remove(m); o.data = me
    for o in L[:-1]:                    # 맥의 바로 보기는 꼭짓점 색을 읽지 않는다. 색의 두 주성분을 UV로 삼아 64x64 색상표에서 찾게 한다
        old = o.data; me = o.data = old.copy(); ca = me.color_attributes.active_color; n = len(ca.data); c = np.empty(n*4, np.float32); ca.data.foreach_get('color', c); c = np.sqrt(np.maximum(c.reshape(-1, 4)[:, :3], 0)); mu = c.mean(0); ax = np.linalg.svd((c-mu)[::max(1, n//20000)], full_matrices=False)[2][:2]; w = (c-mu)@ax.T; lo, hi = w.min(0), w.max(0); uv = .5/64+(w-lo)/np.maximum(hi-lo, 1e-6)*63/64
        if ca.domain == 'POINT': li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); uv = uv[li]
        me.uv_layers.new(name='st').data.foreach_set('uv', uv.astype(np.float32).ravel()); g = np.arange(64)/63; a, b = np.meshgrid(lo[0]+g*(hi[0]-lo[0]), lo[1]+g*(hi[1]-lo[1])); lin = np.clip(mu+a[..., None]*ax[0]+b[..., None]*ax[1], 0, 1)**2; srgb = np.where(lin < .0031308, lin*12.92, 1.055*np.maximum(lin, 1e-9)**(1/2.4)-.055)
        nm = 'palette_'+o.name.strip('_').lower(); im = bpy.data.images.new(nm, 64, 64); im.pixels.foreach_set(np.dstack([srgb, np.ones((64, 64))]).astype(np.float32).ravel()); im.update(); im.pack(); M_ = mat(nm, (1, 1, 1), vcol=False); nt = M_.node_tree; tx_ = nt.nodes.new('ShaderNodeTexImage'); tx_.image = im; um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = 'st'; nt.links.new(um.outputs[0], tx_.inputs[0]); nt.links.new(tx_.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); me.materials[0] = M_; o['keep'] = old.name
    bpy.data.objects['Hikers'].select_set(False)      # 용량을 줄이려고 등산객은 뺀다
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/ulsanbawi.usdz', selected_objects_only=True, export_uvmaps=True, export_textures_mode='NEW', export_custom_properties=False)
    for o in L[4:-1]: o.data = bpy.data.meshes[o['keep']]; del o['keep']
    for o in list(tmp.objects): bpy.data.objects.remove(o)
    bpy.data.collections.remove(tmp)
    for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
    for m_ in [m for m in bpy.data.materials if m.name.startswith('palette_')]: MAT.pop(m_.name, None); bpy.data.materials.remove(m_)
    for im in [i for i in bpy.data.images if i.name.startswith('palette_')]: bpy.data.images.remove(im)
    log('export', {f: os.path.getsize(f'{OUT}/ulsanbawi.{f}')//1024 for f in ('glb', 'usdz')}, 'triangles', sum(tri.values()), tri)
def slim(name, tris):                    # 작업 파일이 너무 커지지 않게 면 수를 줄여 둔다
    o = bpy.data.objects[name]; old = o.data; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/len(old.polygons)); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); o.modifiers.remove(m); o.data = me; bpy.data.meshes.remove(old); me.name = name
if not PV: export(); slim('Rock', 190000); slim('Land', 60000); slim('Foothills', 50000); slim('Mountains', 30000)
def noisy(m, bump, scale, dist):         # 가까이서 보이는 거친 결: 색 얼룩과 요철
    nt = MAT[m].node_tree; b = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = dist; nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); src = b.inputs['Base Color'].links[0].from_socket; r = nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .32; r.inputs[2].default_value = .68; r.inputs[3].default_value = .60; r.inputs[4].default_value = 1.35; nt.links.new(n.outputs[0], r.inputs[0]); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; nt.links.new(src, mx.inputs[0]); nt.links.new(r.outputs[0], mx.inputs['Scale']); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
noisy('Rock', .7, (.28, .28, .035), .8); noisy('Land', .7, (.12, .12, .12), 2); noisy('Around', .6, (.02, .02, .02), 9)
a = np.arange(96)/96*2*pi; mat('Sea', (.004, .030, .055), .12, False); mesh('Sea', np.vstack([[[0, 0, 0]], np.c_[70000*np.cos(a), 70000*np.sin(a), np.zeros(96)]]), [[0, i+1, (i+1) % 96+1] for i in range(96)], 'Sea', to=AROUND)
W = bpy.data.worlds.new('Sky'); SC.world = W; W.use_nodes = True; nt = W.node_tree; bg = nt.nodes['Background']; sk = nt.nodes.new('ShaderNodeTexSky'); sk.sky_type = 'NISHITA'; sk.sun_disc = False; sk.altitude = 700; sk.sun_elevation = radians(46); sk.sun_rotation = radians(165); nt.links.new(sk.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .16
L_ = bpy.data.lights.new('Sun', 'SUN'); L_.angle = radians(.53); L_.energy = 4.2; L_.color = (1, .95, .88); so = bpy.data.objects.new('Sun', L_); AROUND.objects.link(so); cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 120000; cam.data.clip_start = 1
v = Vector((cos(radians(46))*sin(radians(165)), cos(radians(46))*cos(radians(165)), sin(radians(46)))); so.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); R_ = SC.render; R_.engine = 'CYCLES'; SC.cycles.samples = 16; SC.cycles.use_denoising = True; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'
try: cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'METAL'; cp.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in cp.devices]; SC.cycles.device = 'GPU'
except Exception: pass
def shot(n, p, t, lens, w=1000, h=570):  # 모델을 살펴보는 그림. README의 미리보기는 상호작용 화면에서 찍는다
    cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
    if n not in PV: return
    R_.resolution_x, R_.resolution_y = w, h; R_.image_settings.file_format = 'JPEG'; R_.image_settings.quality = 80; R_.filepath = f'{OUT}/look_{n}.jpg'; bpy.ops.render.render(write_still=True); log(n)
shot('stone', (SX+7, SY-9, SZ+3.4), (SX, SY, SZ+1.6), 30); shot('buddha', (bx_+34, by_-40, bz+9), (bx_, by_, bz+9), 35); shot('temple', (1330, -2420, G1(1330, -2420)+40), (1235, -2305, G1(1235, -2305)), 35); q = on(CS[-1]*.3); shot('stairs', (q[0]+12, q[1]-26, q[2]+12), tuple(q+[0, 0, 4]), 26); shot('gye', (400, -775, G1(400, -775)+10), (392, -728, G1(392, -728)+4), 30); shot('summit', (tx+3.4, ty-1.0, 786.6), (100, -60, 775), 24); shot('day', (1750, -1500, 1000), (-40, -60, 660), 34)
SC.render.filepath = '//'                # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
if not PV: bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/ulsanbawi.blend', compress=True); log('saved')
