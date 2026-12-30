"""한강 서울 구간 모형. 1 단위 = 100m(1:100), z 위쪽, 한강 수면이 z=0. x 동쪽, y 북쪽, 원점은 북위 37.54도 동경 126.985도.
  python hangang.py [출력 폴더]   -> hangang.blend / .glb / .usdz, 미리보기 그림, web/src 의 geo.json, city.bin, cover.png
빠른 확인: PREVIEW=whole|night|banpo|jamsil|none, SCALE=50, SAMPLES=16, EXPORT=0
땅의 높이만 VT(1.5)배로 키웠고, 다리와 건물은 가로세로 같은 비율이다. 물길, 다리 위치, 도로, 건물은 hangang_data.npz(OpenStreetMap, Copernicus GLO-30)에서 읽는다.
© OpenStreetMap contributors (ODbL 1.0). Copernicus DEM GLO-30: © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved."""
import bpy, bmesh, sys, os, tempfile, time, json, struct, numpy as np
from math import pi, cos, sin, atan2, hypot, exp, sqrt
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE)
ONLY, SCALE, SAMPLES, EXPORT = os.environ.get('PREVIEW', 'all'), int(os.environ.get('SCALE', 100)), int(os.environ.get('SAMPLES', 80)), os.environ.get('EXPORT', '1') == '1'
VT = 1.5; T0 = time.time(); D = np.load(HERE+'/hangang_data.npz'); X0, X1, Y0, Y1 = D['box']
def say(*a): print(f'{time.time()-T0:6.1f}s', *a, flush=True)
def lines(n): i = np.r_[0, np.cumsum(D[n+'_n'])]; return [D[n][a:b].astype(float) for a, b in zip(i[:-1], i[1:])]
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def col(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
MODEL, AROUND = col('Hangang'), col('Surroundings'); MAT = {}
def mat(n, c, metal=0., rough=.6):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; MAT[n] = m; return m
for a in [('Asphalt', (.10, .10, .105), 0, .9), ('Concrete', (.60, .58, .53), 0, .8), ('White', (.80, .80, .77), 0, .5), ('Grey', (.46, .48, .49), 0, .6), ('Red', (.62, .055, .035), 0, .45), ('Orange', (.72, .13, .035), 0, .45), ('Green', (.045, .30, .15), 0, .5), ('Blue', (.05, .30, .46), 0, .5), ('Sky', (.42, .60, .70), 0, .5), ('Amber', (.70, .27, .07), 0, .5), ('Cable', (.78, .78, .75), .2, .4),
          ('Dark', (.05, .05, .055), 0, .7), ('Gold', (.78, .47, .16), .6, .28), ('Glass', (.22, .32, .40), .3, .2), ('Copper', (.22, .43, .36), .1, .5), ('Roof', (.13, .16, .15), 0, .8), ('Wood', (.40, .12, .06), 0, .8), ('Stone', (.62, .57, .47), 0, .9), ('Road', (.20, .20, .205), 0, .9), ('Weir', (.34, .36, .35), 0, .8), ('Building', (.62, .60, .56), 0, .7)]: mat(*a)

class Part:
    """재질별 면을 모아 메시 하나로 만든다. 꼭짓점마다 밤 조명 색(_light)도 함께 적는다."""
    BOX = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    def __init__(s, name): s.n, s.v, s.f, s.mi, s.sm, s.mats, s.k, s.l, s.lit = name, [], [], [], [], [], 0, [], (0, 0, 0)
    def add(s, m, v, f, smooth=False, lit=None):
        if m not in s.mats: s.mats.append(m)
        k = s.k; v = np.asarray(v, float).reshape(-1, 3); s.v.append(v); s.k += len(v); s.f += [[i+k for i in q] for q in f]; s.mi += [s.mats.index(m)]*len(f); s.sm += [smooth]*len(f); l = s.lit if lit is None else lit; s.l.append(np.array([l(p) for p in v], float) if callable(l) else np.tile(np.asarray(l, float), (len(v), 1))); return s
    def beam(s, m, p, q, w, h=None, sides=4, lit=None):
        p, q = np.array(p, float), np.array(q, float); d = q-p; d /= np.linalg.norm(d)+1e-12; u = np.cross(d, (0, 0, 1) if abs(d[2]) < .98 else (1, 0, 0)); u /= np.linalg.norm(u); t = np.cross(u, d); h = h or w
        ring = [u*a*w/2+t*b*h/2 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] if sides == 4 else [(u*cos(a)*w+t*sin(a)*h)/2 for a in np.arange(sides)/sides*2*pi]; n = len(ring)
        return s.add(m, [p+r for r in ring]+[q+r for r in ring], [[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)]+([list(range(n))[::-1], list(range(n, 2*n))] if w > .02 else []), sides > 4 or w < .0045, lit)   # 가는 부재는 양 끝 뚜껑을 뺀다
    def loft(s, m, rings, caps=True, smooth=False, lit=None):
        n = len(rings[0]); F = [[i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j] for i in range(len(rings)-1) for j in range(n)]
        if caps: F += [list(range(n))[::-1], [(len(rings)-1)*n+j for j in range(n)]]
        return s.add(m, [p for r in rings for p in r], F, smooth, lit)
    def lathe(s, m, c, prof, n=24, lit=None, smooth=True): return s.loft(m, [[(c[0]+r*cos(a), c[1]+r*sin(a), c[2]+z) for a in np.arange(n)/n*2*pi] for r, z in prof], False, smooth, lit)
    def obox(s, m, c, w, d, a, z0, z1, lit=None): u, v = np.array((cos(a), sin(a))), np.array((-sin(a), cos(a))); P = [np.array(c[:2])+u*i*w/2+v*j*d/2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; return s.add(m, [(*p, z) for z in (z0, z1) for p in P], s.BOX, False, lit)
    def place(s, c=MODEL, fix=True):
        m = bpy.data.meshes.new(s.n); m.from_pydata(np.concatenate(s.v).tolist(), [], s.f)
        for n in s.mats: m.materials.append(MAT[n])
        m.polygons.foreach_set('material_index', s.mi)
        if fix: b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free()
        m.polygons.foreach_set('use_smooth', s.sm); L = np.concatenate(s.l)
        if L.any(): m.attributes.new('_LIGHT', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', L.astype(np.float32).ravel())
        m.update(); o = bpy.data.objects.new(s.n, m); c.objects.link(o); return o

def paint(o, C):
    """꼭짓점 색을 적고 재질의 바탕색으로 쓴다"""
    a = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.column_stack([C, np.ones(len(C))]).astype(np.float32).ravel())
def use_paint(n): t = MAT[n].node_tree; k = t.nodes.new('ShaderNodeVertexColor'); k.layer_name = 'Color'; t.links.new(k.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color'])
# ── 땅: 강변은 실제 물가 선을 그대로 지키고, 높낮이가 심한 곳만 촘촘히 나눈다 ─────────────
gx0, gy0, ST = D['dem_meta']; DEM = D['dem'].astype(float)/4; NY, NX = DEM.shape
def dem(x, y):
    """수면 기준 실제 높이(m)"""
    u, v = np.clip((np.asarray(x, float)-gx0)/ST, 0, NX-1.001), np.clip((np.asarray(y, float)-gy0)/ST, 0, NY-1.001); i, j = u.astype(int), v.astype(int); a, b = u-i, v-j
    return (DEM[j, i]*(1-a)+DEM[j, i+1]*a)*(1-b)+(DEM[j+1, i]*(1-a)+DEM[j+1, i+1]*a)*b
ground = lambda x, y: np.maximum(dem(x, y), 2.5)*VT/100
def inpoly(P, X, Y):
    r = np.zeros(X.shape, bool); a, b = P[:-1] if np.allclose(P[0], P[-1]) else P, None; q = np.roll(a, -1, 0)
    for (x0, y0), (x1, y1) in zip(a, q):
        if y0 != y1: r ^= ((y1 > Y) != (y0 > Y)) & (X < (x0-x1)*(Y-y1)/(y0-y1)+x1)
    return r
HAN, ISL, STR = lines('han'), lines('isl'), lines('stream')
def onhan(X, Y):
    X, Y = np.asarray(X, float), np.asarray(Y, float); r = np.zeros(X.shape, bool)
    for P in HAN: r |= inpoly(P, X, Y)
    for P in ISL: r &= ~inpoly(P, X, Y)
    return r
def land():
    V, E = [], []; M = .02
    def ring(P, tag):
        P = P if np.allclose(P[0], P[-1]) else np.concatenate([P, P[:1]])
        for a, b in zip(P[:-1], P[1:]):   # 범위 밖을 잘라낸다
            d = b-a; t0, t1 = 0., 1.
            for k, lo, hi in ((0, X0+M, X1-M), (1, Y0+M, Y1-M)):
                if abs(d[k]) < 1e-9:
                    if not lo < a[k] < hi: t1 = -1
                    continue
                u, v = sorted(((lo-a[k])/d[k], (hi-a[k])/d[k])); t0, t1 = max(t0, u), min(t1, v)
            if t1 > t0: i = len(V); V.extend([tuple(a+d*t0), tuple(a+d*t1)]); E.append((i, i+1))
    for P in HAN+ISL: ring(P, 0)
    for P in STR: ring(P, 1)
    i = len(V); V += [(X0+M, Y0+M), (X1-M, Y0+M), (X1-M, Y1-M), (X0+M, Y1-M)]; E += [(i, i+1), (i+1, i+2), (i+2, i+3), (i+3, i)]
    bn = len(V); BV = np.array(V)
    dense = np.concatenate([np.linspace(V[a], V[b], max(2, int(hypot(V[a][0]-V[b][0], V[a][1]-V[b][1])/.5)+1)) for a, b in E]); occ = np.zeros((NY*2, NX*2), bool); occ[np.clip(((dense[:, 1]-gy0)/ST*2).round().astype(int), 0, NY*2-1), np.clip(((dense[:, 0]-gx0)/ST*2).round().astype(int), 0, NX*2-1)] = True
    H = DEM; J, I = np.mgrid[0:NY, 0:NX]; pick = (J % 4 == 0) & (I % 4 == 0)
    def up(S):   # S칸 간격으로만 읽었을 때와 실제의 차이
        j, i = J/S, I/S; a, b = np.minimum(j.astype(int), (NY-1)//S-1), np.minimum(i.astype(int), (NX-1)//S-1); u, v = np.clip(j-a, 0, 1), np.clip(i-b, 0, 1); C = H[::S, ::S]; return abs((C[a, b]*(1-v)+C[a, b+1]*v)*(1-u)+(C[a+1, b]*(1-v)+C[a+1, b+1]*v)*u-H)
    grow = lambda A, n: np.max([np.roll(np.roll(A, a, 0), b, 1) for a in range(-n, n+1) for b in range(-n, n+1)], 0)
    pick |= (J % 2 == 0) & (I % 2 == 0) & (grow(up(4), 2) > 4.5); pick |= grow(up(2), 1) > 8
    x, y = gx0+I[pick]*ST, gy0+J[pick]*ST; rg = np.random.default_rng(3); x, y = x+rg.uniform(-.12, .12, x.size), y+rg.uniform(-.12, .12, x.size); ok = (x > X0+.4) & (x < X1-.4) & (y > Y0+.4) & (y < Y1-.4)
    c, r = ((x-gx0)/ST*2).round().astype(int).clip(1, NX*2-2), ((y-gy0)/ST*2).round().astype(int).clip(1, NY*2-2); ok &= ~(occ[r, c] | occ[r-1, c] | occ[r+1, c] | occ[r, c-1] | occ[r, c+1])
    V += [Vector(p) for p in np.stack([x[ok], y[ok]], 1)]; V = [Vector(p) for p in V]; say('cdt', len(V), len(E))
    v, e, f, ov, oe, of = delaunay_2d_cdt(V, E, [], 0, 1e-4, True); P = np.array(v); F = np.array([q for q in f if len(q) == 3]); C = P[F].mean(1); say('tris', len(F))
    wh = onhan(C[:, 0], C[:, 1]); ws = np.zeros(len(C), bool)
    for q in STR: b = (C[:, 0] > q[:, 0].min()) & (C[:, 0] < q[:, 0].max()) & (C[:, 1] > q[:, 1].min()) & (C[:, 1] < q[:, 1].max()); ws[b] |= inpoly(q, C[b, 0], C[b, 1])
    ws &= ~wh; dry = ~wh & ~ws; Z = np.maximum(dem(P[:, 0], P[:, 1]), 2.2)*VT/100
    shore = np.zeros(len(P), bool); shore[F[wh].ravel()] = True; edge = np.zeros(len(P), bool); edge[F[dry].ravel()] = True; shore &= edge | np.isin(np.arange(len(P)), F[ws]); Z[shore] = .016
    # 지류의 수면: 둘레 땅보다 조금 낮게, 하구에서는 한강 수면에 맞춘다
    sv = np.unique(F[ws]); ZS = np.full(len(P), 9.); ZS[sv] = np.maximum(.004, dem(P[sv, 0], P[sv, 1])*VT/100-.035); ZS[shore] = .004
    for _ in range(25): t = ZS[F[ws]].min(1); m = np.full(len(P), 9.); [np.minimum.at(m, F[ws][:, k], t+.004) for k in range(3)]; ZS = np.minimum(ZS, m)
    G = Part('Terrain'); mat('Land', (.17, .19, .11), 0, .95); mat('Stream', (.05, .13, .15), 0, .15); mat('Bank', (.36, .35, .31), 0, .9)
    def tri(name, sel, z):
        u, inv = np.unique(F[sel], return_inverse=True); return name, np.column_stack([P[u], z[u]]), inv.reshape(-1, 3).tolist()
    G.add(*tri('Land', dry, Z), True); G.add(*tri('Stream', ws, ZS), True)
    cnt = {}
    for t in F[dry]:
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])): cnt[(a, b)] = 1
    sk = [(a, b) for a, b in cnt if (b, a) not in cnt]; vv = [q for a, b in sk for q in ((*P[a], Z[a]), (*P[b], Z[b]), (*P[b], -.10 if Z[b] < .4 else -2), (*P[a], -.10 if Z[a] < .4 else -2))]
    G.add('Bank', vv, [[4*i+3, 4*i+2, 4*i+1, 4*i] for i in range(len(sk))]); say('land', dry.sum(), 'stream', ws.sum(), 'skirt', len(sk)); o = G.place(fix=False); return o
TERRAIN = land(); use_paint('Land'); use_paint('Building')
def land_color():   # 화면의 셰이더와 같은 규칙으로 숲, 풀밭, 시가지를 칠한다
    n = len(TERRAIN.data.vertices); P = np.zeros(n*3); TERRAIN.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3); C = D['cover'].astype(float)/255; h, w = C.shape[:2]; i, j = np.clip((Y1-P[:, 1])/(Y1-Y0)*h, 0, h-1).astype(int), np.clip((P[:, 0]-X0)/(X1-X0)*w, 0, w-1).astype(int)
    c = sum(C[np.clip(i+a, 0, h-1), np.clip(j+b, 0, w-1)] for a in (-4, 0, 4) for b in (-4, 0, 4))/9; ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))[:, None]; mix = lambda a, b, k: a*(1-k)+np.array(b)*k; r = np.random.default_rng(5).uniform(.8, 1.2, n)[:, None]; z = P[:, 2]
    col = mix(np.array([[.125, .145, .055]])*r, (.23, .21, .18), ss(.03, .22, c[:, 0])); col = mix(col, (.10, .16, .04), ss(.25, .6, c[:, 1])); col = mix(col, (.035, .068, .02), np.maximum(ss(.7, 1.1, z)*(1-ss(.18, .45, c[:, 0])), ss(.3, .6, c[:, 2]))); col = mix(col, (.30, .28, .25), ss(7, 11, z)); paint(TERRAIN, np.clip(col, 0, 1))
land_color()
W = Part('River'); mat('Water', (.035, .11, .14), 0, .08)
def river():   # 물 면은 모형 범위 전체에 깔고, 땅이 그 위를 덮는다
    n = 40; xs, ys = np.linspace(X0+.02, X1-.02, n), np.linspace(Y0+.02, Y1-.02, n); C = [(a, b) for a in range(n-1) for b in range(n-1)]; P = np.concatenate(HAN); F, V = [], []
    for a, b in C:
        if ((P[:, 0] > xs[a]-3) & (P[:, 0] < xs[a+1]+3) & (P[:, 1] > ys[b]-3) & (P[:, 1] < ys[b+1]+3)).any() or onhan([(xs[a]+xs[a+1])/2], [(ys[b]+ys[b+1])/2])[0]: k = len(V); V += [(xs[a], ys[b], 0), (xs[a+1], ys[b], 0), (xs[a+1], ys[b+1], 0), (xs[a], ys[b+1], 0)]; F.append([k, k+1, k+2, k+3])
    W.add('Water', V, F); return W.place(fix=False)
river()

# ── 다리 ───────────────────────────────────────────────────────────
# 밤 조명 색. 사진으로 확인한 것: 동호, 가양, 반포, 원효, 성수, 방화, 구리암사. 한강·마포는 서울시 설명(흰빛, 온백색), 서강은 철새 때문에 경관조명 없음. 나머지는 서울시의 '은백색·나트륨색' 기준에 따른 추정
WARM, NA, SILVER, COOL = (1, .70, .40), (1, .50, .16), (.80, .90, 1), (.45, .68, 1)
SPEC = {   # 이름: (형식 글, 상판 높이 m, 거더 재질, 구조물 빛, 교각 빛, 가로등 빛)
 '미사대교': ('거더교', 18, 'White', None, None, WARM), '강동대교': ('거더교', 17, 'Concrete', None, None, WARM), '고덕토평대교': ('사장교 · 주경간 540m', 24, 'White', SILVER, SILVER, SILVER), '구리암사대교': ('아치교 · 아치 180m', 18, 'White', SILVER, (.75, 1, .85), SILVER),
 '광진교': ('거더교', 15, 'Sky', WARM, WARM, WARM), '천호대교': ('거더교', 15, 'Concrete', WARM, NA, WARM), '올림픽대교': ('사장교 · 주탑 88m', 17, 'Concrete', SILVER, WARM, WARM), '잠실철교': ('철도교 · 2호선', 16, 'Blue', COOL, NA, WARM), '잠실대교': ('거더교 · 수중보', 14, 'Concrete', SILVER, WARM, WARM),
 '청담대교': ('복층교 · 7호선', 23, 'Grey', COOL, SILVER, WARM), '영동대교': ('거더교', 14, 'Concrete', SILVER, NA, WARM), '성수대교': ('게르버 트러스교', 18, 'Red', (1, .42, .30), WARM, WARM), '동호대교': ('트러스교 · 3호선', 15, 'Blue', (.12, .32, 1), NA, WARM), '한남대교': ('거더교', 14, 'Concrete', SILVER, NA, WARM),
 '반포대교': ('2층 다리 · 달빛무지개분수', 19, 'Concrete', SILVER, SILVER, WARM), '잠수교': ('반포대교 아래층', 3.2, 'Concrete', WARM, None, None), '동작대교': ('아치교 · 4호선', 16, 'Blue', COOL, SILVER, WARM), '한강대교': ('타이드아치교', 15, 'Grey', (.95, .95, 1), SILVER, WARM), '한강철교': ('트러스교 · 1호선, KTX', 13, 'Green', None, None, None),
 '원효대교': ('V자 교각', 17, 'White', (.92, .96, 1), (1, .78, .30), NA), '마포대교': ('거더교', 14, 'Concrete', (1, .86, .66), (1, .80, .56), WARM), '서강대교': ('닐센 아치교 · 아치 150m', 16, 'Concrete', None, None, WARM), '당산철교': ('철도교 · 2호선', 17, 'White', SILVER, SILVER, None), '양화대교': ('거더교 · 아치', 14, 'Concrete', SILVER, NA, WARM),
 '성산대교': ('게르버 트러스교', 17, 'Red', (1, .60, .42), WARM, WARM), '월드컵대교': ('경사 사장교 · 주탑 100m', 20, 'White', SILVER, SILVER, SILVER), '가양대교': ('거더교', 20, 'White', (1, .36, .10), (1, .30, .07), WARM), '마곡대교': ('트러스 철도교 · 공항철도', 22, 'White', None, None, None), '방화대교': ('아치 트러스교 · 540m', 20, 'Orange', (1, .36, .09), WARM, WARM),
 '행주대교': ('거더교', 16, 'Concrete', WARM, None, WARM), '김포대교': ('거더교', 17, 'Concrete', None, None, WARM)}
PUB = dict(미사대교=1530, 강동대교=1126, 고덕토평대교=1725, 구리암사대교=1133, 광진교=1056, 천호대교=1150, 올림픽대교=1225, 잠실철교=1800, 잠실대교=1280, 청담대교=1211, 영동대교=1065, 성수대교=1161, 동호대교=1095, 한남대교=919, 반포대교=1490, 동작대교=1330, 한강대교=1005, 한강철교=1113.6, 원효대교=1470, 마포대교=1390, 서강대교=1320, 당산철교=1360, 양화대교=1053, 성산대교=1410, 월드컵대교=1980, 가양대교=1700, 마곡대교=1090, 방화대교=2559, 행주대교=1460, 김포대교=2280)
mul = lambda c, k: (0, 0, 0) if c is None else tuple(v*k for v in c)
# 찻길 얼개(m): 폭, 차로 수(남쪽 방향, 북쪽 방향), 차로 폭, 가운데 비움(안쪽 차로 사이), 가운데 꼴(y 겹노란선, b 중앙분리대, g 두 다리 사이 틈), 틈, 길어깨, 거더 꼴
# 폭과 차로 수는 한국어 위키백과와 OpenStreetMap(lanes)에서, 차로 폭·길어깨·거더 꼴은 추정. README의 '치수의 근거' 참고
LAY = {'미사대교': (32.4, 3, 3, 3.6, 4, 'b', 0, 2.6, 'twin'), '강동대교': (55.4, 4, 5, 3.6, 5, 'g', 2, 2., 'box'), '고덕토평대교': (37.6, 3, 3, 3.6, 8, 'b', 0, 2.4, 'box'), '구리암사대교': (28, 3, 3, 3.3, .6, 'y', 0, .5, 'I5'), '광진교': (20, 1, 1, 3.5, .6, 'y', 0, .5, 'I4'), '천호대교': (25.6, 3, 3, 3.2, .6, 'y', 0, .4, 'I6'),
 '올림픽대교': (32, 3, 3, 3.3, 3, 'b', 0, .5, 'box'), '잠실대교': (35, 4, 4, 3.3, 1.2, 'b', 0, .5, 'I7'), '청담대교': (27, 3, 3, 3.5, 1.6, 'b', 0, 1.2, 'I4'), '영동대교': (25, 3, 3, 3.2, .6, 'y', 0, .4, 'I5'), '성수대교': (35, 4, 4, 3.2, .6, 'y', 0, .5, 'I6'), '동호대교': (38.4, 2, 2, 3.5, 18, 'g', 17, .5, 'box'),
 '한남대교': (57, 6, 6, 3.3, 7.2, 'g', 6, .5, 'I5'), '반포대교': (25, 3, 3, 3.2, .6, 'y', 0, .5, 'I6'), '잠수교': (18, 1, 1, 3.5, .6, 'y', 0, .4, 'slab'), '동작대교': (41, 3, 3, 3.3, 13.4, 'g', 12.4, .5, 'box'), '한강대교': (47, 4, 4, 3.2, 13, 'g', 9.2, .4, 'I4'), '원효대교': (20, 2, 2, 3.5, .6, 'y', 0, .4, 'box'),
 '마포대교': (53, 5, 5, 3.3, 7.2, 'g', 6, .5, 'box'), '서강대교': (29, 3, 3, 3.3, 2, 'b', 0, .5, 'box'), '양화대교': (36, 4, 4, 3.2, 2.6, 'g', 1.4, .4, 'I4'), '성산대교': (27, 3, 3, 3.3, .6, 'y', 0, .5, 'I5'), '월드컵대교': (31.4, 3, 3, 3.3, 6, 'b', 0, .5, 'box'), '가양대교': (29, 3, 3, 3.3, .6, 'y', 0, .5, 'box'),
 '방화대교': (31, 3, 3, 3.6, 1.6, 'b', 0, 2.0, 'I6'), '행주대교': (39.4, 3, 3, 3.3, 11.4, 'g', 10.4, .5, 'box'), '김포대교': (38.2, 4, 4, 3.6, 1.6, 'b', 0, 2.2, 'twin')}
RAILW = dict(잠실철교=.20, 당산철교=.115, 마곡대교=.12, 한강철교=.92)
def crossings(P, S):
    """다리의 가운데 선을 가로지르는 길: (다리 위 자리, 길의 높이, 강변도로인가)"""
    o = []
    for n in ('riverside', 'express', 'primary'):
        for q in lines(n):
            if (q.max(0) < P.min(0)).any() or (q.min(0) > P.max(0)).any(): continue
            a, d = q[:-1], np.diff(q, axis=0)
            for i in range(len(P)-1):
                p, e = P[i], P[i+1]-P[i]; den = e[0]*d[:, 1]-e[1]*d[:, 0]; den = np.where(abs(den) < 1e-12, 1e-12, den); w = a-p; t = (w[:, 0]*d[:, 1]-w[:, 1]*d[:, 0])/den; u = (w[:, 0]*e[1]-w[:, 1]*e[0])/den; k = (t >= 0) & (t < 1) & (u >= 0) & (u <= 1) & (abs(den) > .5*np.hypot(*e)*np.hypot(d[:, 0], d[:, 1])); o += [(S[i]+t[j]*(S[i+1]-S[i]), max(.06, float(ground(*(p+e*t[j])))+.035), n == 'riverside') for j in np.flatnonzero(k)]
    return o
class Bridge:
    """s: 북쪽 끝에서 잰 거리(양 끝 밖은 이어지는 길), y: 서쪽(남쪽으로 가는 차로)이 +. 상판은 줄(row)마다 자리를 정해 화면과 모형이 같은 값을 쓴다"""
    def __init__(b, name, P, at):
        b.n = name; b.kind, h, b.m, b.lt, b.lp, b.ll = SPEC[name]; b.p, b.k = Part('Bridge_'+name), Part('Deck_'+name); b.dk = []; b.h = h/100; b.rail_ = name in RAILW
        if name == '잠수교' or b.rail_: P = P[at[0]:at[1]+1]; at = (0, at[1]-at[0])
        S = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; b.P, b.S = P, S-S[at[0]]; b.L = float(b.S[at[1]]); T = np.gradient(P, axis=0); b.T = T/np.linalg.norm(T, axis=1)[:, None]; b.N = np.column_stack([b.T[:, 1], -b.T[:, 0]]); b.lay = LAY.get(name); b.W = RAILW[name] if b.rail_ else b.lay[0]/100
        q = np.linspace(0, b.L, 600); w = onhan(*b.xy(q, 0)); b.a, b.b = float(q[w][0]), float(q[w][-1]); b.wet = lambda s: bool(0 <= s <= b.L and np.interp(s, q, w) > .5); b.pier_l = mul(b.lp, 1.)
        g = np.max([ground(*b.xy(b.S, y)) for y in (-b.W/2, 0, b.W/2)], 0); b.g = g; g = g+.045; ss = lambda t: np.clip(t, 0, 1)**2*(3-2*np.clip(t, 0, 1)); x0, x1 = -b.S[0], b.S[-1]-b.L; e0, e1 = min(x0*.9, max(0, 2.6-b.a)), min(x1*.9, max(0, 2.6-(b.L-b.b))); G = lambda s: float(np.interp(s, b.S, g))
        if name == '잠수교': c = b.a+(b.b-b.a)*.72; Z = np.maximum(b.h+.055*np.exp(-((b.S-c)/.55)**4), g-.02)
        else:
            Z = np.where(b.S < b.a, G(-e0)+(b.h-G(-e0))*ss((b.S+e0)/(b.a+e0)), np.where(b.S > b.b, G(b.L+e1)+(b.h-G(b.L+e1))*ss((b.L+e1-b.S)/(b.L+e1-b.b)), b.h)); Z = np.where((b.S < -e0) | (b.S > b.L+e1), g, np.maximum(Z, g))
            for s, z, rv in crossings(b.P, b.S):   # 건너는 길 위로는 4.5m 넘게 띄운다. 양 끝 가까이의 네거리는 그대로 둔다
                if not rv and not .5 < s < b.L-.5: continue
                r = min(s-b.S[0], b.S[-1]-s); Z = np.maximum(Z, min(z+.088, G(b.S[0] if s < b.L/2 else b.S[-1])+.09*r)-.055*np.maximum(0, abs(b.S-s)-.22))
            k = np.exp(-(np.arange(-6, 7)/2.4)**2/2); k /= k.sum(); Z = np.convolve(np.pad(Z, 6, 'edge'), k, 'valid'); Z = np.maximum(Z, g-.004)
        b.Z = Z
    def xy(b, s, y=0.): return np.interp(s, b.S, b.P[:, 0])+np.interp(s, b.S, b.N[:, 0])*y, np.interp(s, b.S, b.P[:, 1])+np.interp(s, b.S, b.N[:, 1])*y
    def z(b, s): return float(np.interp(s, b.S, b.Z))
    def w(b, s=0): return b.W
    def ang(b, s): return atan2(np.interp(s, b.S, b.T[:, 1]), np.interp(s, b.S, b.T[:, 0]))
    def pt(b, s, y, z): return (*b.xy(s, y), z)
    def deck(b, dep=lambda s: .03, m=None, lit=None, rail=None, s0=None, s1=None, dz=None, sec=None, y=None):
        """상판. 단면을 (y, 높이, 거더 두께 비율, 재질)의 꺾은선으로 정하고 화면용 자료로도 내보낸다. rail: 선로 가운데들, y: 철도 상판의 (안쪽, 바깥쪽)"""
        m = m or b.m; lit = mul(b.lt, .8) if lit is None else lit; i0 = 0 if s0 is None else int(np.searchsorted(b.S, s0)); i1 = len(b.S)-1 if s1 is None else int(np.searchsorted(b.S, s1)); I = np.arange(i0, i1+1); dd = np.array([dep(s) for s in b.S[I]]); zz = b.Z[I]+(0 if dz is None else np.array([dz(s) for s in b.S[I]])); air = zz-dd-b.g[I]; dd = np.where((air < .035) & ~np.array([b.wet(s) for s in b.S[I]]), np.maximum(dd, zz-b.g[I]+.05), dd)
        L = b.lay; spans = [y] if rail is not None else [(-b.W/2, b.W/2)] if L[5] != 'g' or not L[6] else [(-b.W/2, -L[6]/200), (L[6]/200, b.W/2)]
        for y0, y1 in spans:
            w, c = y1-y0, (y0+y1)/2; sec_ = sec or (L[8] if rail is None else 'box')
            if rail is not None: yc0, yc1 = y0+.006, y1-.006; hi0 = hi1 = .007; kb = .0025
            else:
                yi, sh = L[4]/200, L[7]/100; yo = lambda n: yi+n*L[3]/100+sh; yc1 = yo(L[1]) if y1 > 0 else -yi+sh*.8; yc0 = -yo(L[2]) if y0 < 0 else yi-sh*.8; yc0, yc1 = max(yc0, y0+.0045), min(yc1, y1-.0045); kb = .0018; f = lambda e: .0085 if abs(e) < abs(c) or L[7] > 1 else .0040; hi0, hi1 = f(y0), f(y1)   # 두 다리 사이와 고속도로는 막힌 난간벽
            O = [(yc0, 0, 0, 0), (yc0, kb, 0, 1), (y0+.0032, kb, 0, 0), (y0+.0026, hi0, 0, 0), (y0, hi0, 0, 0), (y0, -.011, 0, 2)]
            if sec_ == 'slab': O += [(y0+w*.04, 0, 1, 2), (y1-w*.04, 0, 1, 2)]
            elif sec_[0] == 'I':
                n = int(sec_[1:]); O += [(y0+.004, -.013, 0, 2)]
                for q in np.linspace(y0+w*.09, y1-w*.09, n): O += [(q-.0022, -.015, 0, 2), (q-.0022, .0012, 1, 2), (q-.0046, .0012, 1, 2), (q-.0046, 0, 1, 2), (q+.0046, 0, 1, 2), (q+.0046, .0012, 1, 2), (q+.0022, .0012, 1, 2), (q+.0022, -.015, 0, 2)]
                O += [(y1-.004, -.013, 0, 2)]
            else:
                for q, r in ([(c, .29*w)] if sec_ == 'box' else [(c-.24*w, .125*w), (c+.24*w, .125*w)]): O += [(q-r*1.22, -.017, 0, 2), (q-r, 0, 1, 2), (q+r, 0, 1, 2), (q+r*1.22, -.017, 0, 2)]
            O += [(y1, -.011, 0, 0), (y1, hi1, 0, 0), (y1-.0026, hi1, 0, 0), (y1-.0032, kb, 0, 1), (yc1, kb, 0, 0), (yc1, 0, 0, 0)]
            b.dk.append(dict(i=[i0, i1], c=[round(yc0, 4), round(yc1, 4)], y=[round(y0, 4), round(y1, 4)], o=[[round(p[0], 4), p[1], p[2], p[3]] for p in O], d=[round(float(v), 4) for v in dd], z=None if dz is None else [round(float(v), 4) for v in zz], m=[round(v, 3) for v in MAT[m].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3]], l=[round(v, 3) for v in lit], rail=rail, hi=[hi0, hi1]))
            J = [0]; ta = np.unwrap(np.arctan2(b.T[I, 1], b.T[I, 0])); [J.append(k) for k in range(1, len(I)-1) if k-J[-1] >= 12 or abs(ta[k]-ta[J[-1]]) > .035 or abs(zz[k]-zz[J[-1]]-(zz[J[-1]+1]-zz[J[-1]])*(k-J[-1])) > .016 or abs(dd[k]-dd[J[-1]]) > .010]; J.append(len(I)-1); top = mul(b.ll or (.3, .3, .3), .20) if rail is None else (0, 0, 0); F = [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(len(J)-1)]
            def strip(mt, p, q, l): b.k.add(mt, [b.pt(b.S[I[j]], v[0], zz[j]+v[1]-v[2]*dd[j]) for j in J for v in (p, q)], F, True, l)
            strip('Asphalt' if rail is None else 'Ballast', (yc0, 0, 0), (yc1, 0, 0), top)
            O = [p for p in O if (p[1], p[2]) != (.0012, 1)]   # 거더의 아래 날개는 화면에서만 그린다
            for p, q in zip(O[:-1], O[1:]): strip(m if p[3] == 2 else 'Concrete', p, q, lit if p[3] == 2 else mul(lit, .5))
            if rail is None:
                for sg, n in ((1, L[1]), (-1, L[2])):
                    if sg*(y1 if sg > 0 else y0) <= .01: continue
                    for v, mt in ((yi+n*L[3]/100+.0010, 'Paint'), (.0018 if L[5] == 'y' else yi-.0012, 'PaintY')): strip(mt, (sg*v-.0008, .0006, 0), (sg*v+.0008, .0006, 0), top)
                    if DASH:   # 끊어진 차로선은 파일이 커서 .blend에만 넣는다
                        for k in range(1, n):
                            U = np.arange(b.S[I[0]]+.05, b.S[I[-1]]-.05, .20 if L[7] > 1 else .08); ln = .08 if L[7] > 1 else .03; v = sg*(yi+k*L[3]/100); DASH.add('Paint', [b.pt(u+e, v+f_*.0008, b.z(u+e)+.0006) for u in U for e, f_ in ((0, -1), (0, 1), (ln, 1), (ln, -1))], [[4*i, 4*i+1, 4*i+2, 4*i+3] for i in range(len(U))])
            else:
                for t in rail: [strip('Cable', (t+g_-.0004, .0018, 0), (t+g_+.0004, .0018, 0), top) for g_ in (-.0072, .0072)]
        return b
    def pier(b, s, y, w, l, top, m='Concrete', n=8, foot=True, tw=1., tl=None, lean=0.):
        """물속까지 내려가는 기둥. w: 다리 방향, l: 가로 방향, tw·tl: 위쪽의 배율, lean: 위에서 가로로 옮겨 가는 양. 위쪽일수록 밝게 비춘다"""
        x, yy = b.xy(s, y); wet = b.wet(s); g = -.06 if wet else float(ground(x, yy))-.06; tl = tl or tw
        if top-g < .075: return b
        L = b.pier_l; lit = lambda p: np.array(L)*(.25+.9*max(0, 1-(top-p[2])/.12)); q = [(cos(a), sin(a)) for a in np.arange(n)/n*2*pi] if n > 8 else [(i*(1-.24*c), j*(1-.24*(1-c))) for i, j, c in ((-1, -1, 0), (-1, -1, 1), (1, -1, 1), (1, -1, 0), (1, 1, 0), (1, 1, 1), (-1, 1, 1), (-1, 1, 0))] if n == 8 else [(-1, -1), (1, -1), (1, 1), (-1, 1)]
        if n == 8: q = [(i*(1-(.0 if c else .30)), j*(1-(.18 if c else 0.))) for (i, j), c in zip(((-1, -1), (1, -1), (1, -1), (1, 1), (1, 1), (-1, 1), (-1, 1), (-1, -1)), (0, 0, 1, 1, 0, 0, 1, 1))]   # 모를 딴 네모 기둥
        b.p.loft(m, [[b.pt(s+c*w/2*kw, y+lean*t+d*l/2*kl, z) for c, d in q] for z, kw, kl, t in ((g, 1, 1, 0), (top, tw, tl, 1))], False, n > 8, lit)
        if foot and wet: R = [(cos(a), sin(a)) for a in (np.arange(8)+.5)/8*2*pi]; f = lambda k, z: [b.pt(s+c*w*.95*k, y+np.sign(d)*(abs(d)*w*.95*k+max(0, l/2-w*.3)), z) for c, d in R]; b.p.loft('Concrete', [f(1, -.05), f(1, .010), f(.90, .015)], False, True, mul(b.lp, .35)); b.p.add('Concrete', f(.90, .015), [list(range(8))], False, mul(b.lp, .35))
        return b
    def cap(b, s, y0, y1, top, th=.020, wd=.034, m='Concrete', taper=.55):
        """교각 위 가로보: 양 끝으로 갈수록 얇아진다. 위에는 받침이 놓인다"""
        c, h = (y0+y1)/2, (y1-y0)/2; O = [(-h, top), (h, top), (h, top-th*.42), (h*taper, top-th), (-h*taper, top-th), (-h, top-th*.42)]; n = 6; b.p.add(m, [b.pt(s+e*wd/2, c+v, z) for e in (-1, 1) for v, z in O], [list(range(n))[::-1], list(range(n, 2*n))]+[[i, (i+1) % n, (i+1) % n+n, i+n] for i in range(n)], False, b.pier_l); return b
    def piers(b, S, dep, k=.30, w=.026, l=.034, n=8, cap=True, m='Concrete', skip=(), half=False):
        """기둥 둘과 가로보. half: 상·하행 다리마다 따로 세운다"""
        for s in S:
            if any(abs(s-q) < r for q, r in skip): continue
            t = b.z(s)-(dep(s) if callable(dep) else dep); g = b.lay[6]/200 if half else 0; H = b.W/2
            for y0, y1 in (((-H, -g), (g, H)) if half else ((-H, H),)):
                c, h = (y0+y1)/2, (y1-y0)/2; th = min(.022, max(.014, h*.14)); hi = t-(b.g_at(s) if not b.wet(s) else 0) > .05
                for q in ((-1, 1) if h > .06 else (0,)): b.pier(s, c+q*h*2*k, w, l, t-(th*.7+.004 if cap else 0), m, n)
                if cap and hi: b.cap(s, c-h*.90, c+h*.90, t-.004, th); [b.bar('Dark', (s, c+q*h, t-.005), (s, c+q*h, t), .011) for q in (-.55, .55)]
        return b
    def g_at(b, s): return float(np.interp(s, b.S, b.g))
    def wall(b, s, dep, k0=.36, k1=.46, w=.035, m='Concrete', y0=None, y1=None):
        """아래가 좁고 위가 벌어지는 벽 교각"""
        y0, y1 = (-b.W/2, b.W/2) if y0 is None else (y0, y1); c, h = (y0+y1)/2, y1-y0; t = b.z(s)-(dep(s) if callable(dep) else dep); g = -.06 if b.wet(s) else b.g_at(s)-.06
        if t-g < .075: return b
        lit = lambda p: np.array(b.pier_l)*(.25+.9*max(0, 1-(t-p[2])/.12)); q = [(-1, -.94), (-.6, -1), (.6, -1), (1, -.94), (1, .94), (.6, 1), (-.6, 1), (-1, .94)]; z1 = max(g+.02, t-.075); R = [(g, k0), (z1, k0), (t-.016, k1), (t-.004, k1)]
        b.p.loft(m, [[b.pt(s+e*w/2, c+v*h*k, z) for e, v in q] for z, k in R], True, False, lit)
        if b.wet(s): O = [(cos(a), sin(a)) for a in (np.arange(10)+.5)/10*2*pi]; f = lambda z, k: [b.pt(s+e*w*1.0*k, c+np.sign(v)*(h*k0-w*.3)+v*w*.9*k, z) for e, v in O]; b.p.loft('Concrete', [f(-.05, 1), f(.011, 1), f(.015, .9)], True, True, mul(b.lp, .35))
        return b
    def grid(b, sp, main=()):
        """main으로 정한 교각 자리는 그대로 두고 나머지를 sp 간격으로 채운다"""
        M = sorted(main); o = list(M); lo, hi = (M[0], M[-1]) if M else (b.L/2, b.L/2)
        if not M: o = [lo]
        A, Z = b.S[0]+.25, b.S[-1]-.25; k = max(0, int((lo-A)/sp)); o += [lo-(i+1)*(lo-A)/k for i in range(k)]; k = max(0, int((Z-hi)/sp)); o += [hi+(i+1)*(Z-hi)/k for i in range(k)]; return sorted(o)
    def bar(b, m, p, q, t, h=None, lit=None, sides=4): b.p.beam(m, b.pt(*p), b.pt(*q), t, h, sides, lit); return b
    def wires(b, ys, s0=None, s1=None, z=None, m='Dark'):
        """전차선 기둥과 가로대, 전선. ys: 양쪽 기둥 자리"""
        z = z or b.z; s0, s1 = b.S[0] if s0 is None else s0, b.S[-1] if s1 is None else s1; U = np.arange(s0+.2, s1-.1, .5); c = (ys[0]+ys[1])/2
        for s in U: [b.bar(m, (s, y, z(s)), (s, y, z(s)+.072), .0035) for y in ys]; b.bar(m, (s, ys[0], z(s)+.066), (s, ys[1], z(s)+.066), .003); b.bar(m, (s, ys[0], z(s)+.058), (s, ys[1], z(s)+.058), .002)
        for u, v in zip(U[:-1], U[1:]): [b.bar(m, (u, c+q, z(u)+.054), (v, c+q, z(v)+.054), .0010, sides=3) for q in ((-.02, .02) if ys[1]-ys[0] > .05 else (0,))]
        return b
    def arch(b, c, span, rise, ys, m, t, lit, lean=0., n=20, ties='v', base=0., cross=True, hang=.0016, tie=True, xb=.6):
        """상판 위 아치. ys: 갈비 위치, lean: 꼭대기에서 안쪽으로 기우는 양, ties: v 곧은 줄, x 엇갈린 줄"""
        f = lambda u: 1-(2*u-1)**2; o = np.mean(ys); Pt = lambda u, y: (c-span/2+span*u, y-np.sign(y-o)*lean*f(u), b.z(c-span/2+span*u)*(1-0)+base+rise*f(u)); U = np.linspace(0, 1, n+1)
        for y in ys:
            R = [];   # 갈비는 이음매 없이 한 줄로 잇는다
            for i, u in enumerate(U): p, q = np.array(Pt(max(0, u-.01), y)), np.array(Pt(min(1, u+.01), y)); d = q-p; d /= np.linalg.norm(d); r = np.array(Pt(u, y)); nn = np.array((-d[2], 0, d[0])); k = 1.15-.3*f(u); R.append([b.pt(*(r+nn*j*t*.75*k+np.array((0, i_, 0))*t*.5)) for i_, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            for j in range(4): b.p.add(m, [v for r in R for v in (r[j], r[(j+1) % 4])], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(n)], True, lit)
            if tie: V = np.linspace(c-span/2, c+span/2, max(3, int(span/.12)+1)); [b.p.add(m, [b.pt(v, y+e*t*.5, b.z(v)+base+h) for v in V for e, h in (p, q)], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(len(V)-1)], True, lit) for p, q in (((-1, -.022), (-1, .008)), ((-1, .008), (1, .008)), ((1, .008), (1, -.022)))]
            for i, u in enumerate(U[1:-1]):
                p = Pt(u, y); z = b.z(p[0])+base+.006
                if ties == 'v' and p[2]-z > .02: b.bar('Cable', p, (p[0], y, z), hang, lit=mul(lit, .5), sides=4)
                if ties == 'x':
                    for d in (-1, 1): q = p[0]+d*span*.075; abs(q-c) < span/2 and b.bar('Cable', p, (q, y, z), hang, lit=mul(lit, .5))
        if cross and len(ys) == 2:
            K = [u for u in U[1:-1] if rise*f(u) > .068]
            for i, u in enumerate(K):
                p, q = Pt(u, ys[0]), Pt(u, ys[1]); b.bar(m, p, q, t*xb, lit=lit)
                if i % 2 == 0 and i+1 < len(K): v = K[i+1]; mid_ = lambda k: tuple((np.array(Pt(k, ys[0]))+np.array(Pt(k, ys[1])))/2); b.bar(m, p, mid_(v), t*xb*.7, lit=lit); b.bar(m, q, mid_(v), t*xb*.7, lit=lit)
        return b
    def truss(b, s0, s1, lo, hi, ys, m, t, lit, panel=.10, vert=True, cross=False, chord=1.):
        """lo(s), hi(s): 아래·위 현재의 높이"""
        n = max(2, 2*round((s1-s0)/panel/2)); S = np.linspace(s0, s1, n+1)
        for y in ys:
            for f, k in ((lo, 1.25), (hi, 1.05)):   # 현재는 이어진 각재
                for j in range(4): e, h = zip(*(((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))[j:j+2])); b.p.add(m, [b.pt(u, y+e[i]*t*k*chord/2, f(u)+h[i]*t*k*chord/2) for u in S for i in (0, 1)], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(n)], True, lit)
            for i, (u, v) in enumerate(zip(S[:-1], S[1:])):
                p, q = ((u, y, lo(u)), (v, y, hi(v))) if i % 2 else ((u, y, hi(u)), (v, y, lo(v)))
                if hi(u)-lo(u) > .012: b.bar(m, p, q, t*.75, lit=lit)
                if vert and hi(u)-lo(u) > .02: b.bar(m, (u, y, lo(u)), (u, y, hi(u)), t*.55, lit=lit)
        if cross:
            for u in S[::2]: b.bar(m, (u, ys[0], hi(u)), (u, ys[-1], hi(u)), t*.7, lit=lit)
        return b
    def brace(b, S, lo, ys, m, t, lit):
        """아래쪽 가로보와 엇댐재: 물 위에서 올려다볼 때 보인다"""
        for i, u in enumerate(S): b.bar(m, (u, ys[0], lo(u)), (u, ys[-1], lo(u)), t, lit=lit); i+1 < len(S) and b.bar(m, (u, ys[i % 2-1 if i % 2 else 0], lo(u)), (S[i+1], ys[0 if i % 2 else -1], lo(S[i+1])), t*.7, lit=lit)
        return b
    def cables(b, tops, ends, t=.0022, k=.55):
        for p, q in zip(tops, ends): b.bar('Cable', p, q, t, lit=mul(b.lt, k), sides=5); b.bar('Dark', q, tuple(np.array(q)+(np.array(p)-np.array(q))*.018), t*2.0, sides=6)   # 아래쪽 정착구
        return b
bump = lambda s, C, r: max([0]+[1-abs(s-c)/r for c in C])
def haunch(C, r, d0, d1): return lambda s: d0+(d1-d0)*bump(s, C, r)**1.8
mat('Paint', (.82, .82, .79), 0, .7); mat('PaintY', (.80, .50, .06), 0, .7); mat('Ballast', (.20, .185, .165), 0, .95); DASH = Part('DashLines')
B = {n: Bridge(n, r, tuple(map(int, a))) for n, r, a in zip([str(n) for n in D['bridge_name']], lines('road'), D['road_at'])}; FOUNT = []; say('alignments')
def simple(name, sp, d=.03, **k): b = B[name]; b.deck(dep=lambda s: d); b.piers(b.grid(sp), d, **k); return b
def mid(b, f): return b.a+(b.b-b.a)*f
def build():
    simple('미사대교', .85, .036, k=.24, w=.032, l=.040, n=12); simple('천호대교', .5, .030, k=.27, l=.05); simple('김포대교', .6, .034, k=.25, w=.032, l=.05, n=12); simple('행주대교', .55, .032, half=True, k=.24); simple('강동대교', .6, .034, half=True, k=.25, w=.034, l=.05)
    b = B['영동대교']; b.deck(dep=lambda s: .028); [b.wall(s, .028, .20, .40, .036) for s in b.grid(.5)]
    b = B['광진교']; b.deck(dep=lambda s: .028)   # 아래로 모이는 두 다리(파이형) 교각
    for s in b.grid(.45): t = b.z(s)-.028; b.pier(s, -.030, .034, .026, t-.014, lean=-.022, tl=1.5); b.pier(s, .030, .034, .026, t-.014, lean=.022, tl=1.5); t-.05 > (0 if b.wet(s) else b.g_at(s)) and b.cap(s, -.085, .085, t-.002, .018, .040)
    simple('한남대교', .45, .030, half=True, k=.27, w=.024, l=.05)
    b = B['마포대교']; b.deck(dep=lambda s: .034); [b.wall(s, .034, .22, .38, .036, y0=q*.03 if q > 0 else -.265, y1=.265 if q > 0 else -.03) for s in b.grid(.55) for q in (-1, 1)]
    # 양화대교: 2012년에 경간을 넓히며 올린 아치가 신교와 구교에 하나씩
    b = simple('양화대교', .5, .028, half=True, k=.27, w=.026, l=.036); c = mid(b, .22); [b.arch(c, 1.12, .20, (y0, y1), 'White', .015, mul(b.lt, 1.), .012, 22) for y0, y1 in ((.0105, .1735), (-.1735, -.0105))]
    # 고덕토평대교: 가운데 기둥 하나짜리 주탑 두 개, 한 면 케이블을 8m마다
    b = B['고덕토평대교']; c = (b.a+b.b)/2; T = (c-2.7, c+2.7); b.deck(dep=lambda s: .040+.012*bump(s, T, .5)); b.piers(b.grid(.75, (c-5, c+5)), .04, k=.22, l=.06, w=.04, skip=((c, 4.9),))
    for t in T:
        b.wall(t, .050, .22, .42, .09, 'White'); L = lambda p: np.array(b.lt)*(.35+.8*exp(-(p[2]-b.h)/.5)+.5*exp((p[2]-1.65)/.2)); O = [(-1, -.55), (-.7, -1), (.7, -1), (1, -.55), (1, .55), (.7, 1), (-.7, 1), (-1, .55)]
        b.p.loft('White', [[b.pt(t+x*r, y*r*.52, z) for x, y in O] for z, r in ((b.h-.05, .054), (b.h+.25, .047), (1.0, .043), (1.60, .034), (1.65, .034))], True, False, L); b.p.obox('Dark', b.xy(t, 0), .05, .012, 0, 1.65, 1.656)
        i = np.arange(33); d = .30+i*.071; [b.cables([(t+q*.02, 0, b.h+.42+k*.0365) for k in i], [(t+q*v*(1 if q*(c-t) > 0 else .83), 0, b.z(t)+.004) for v in d], .0024, .35) for q in (-1, 1)]
    # 구리암사대교: V자 교각과 안으로 기운 흰 아치. 아치는 상판 아래의 벌어진 다리로 이어진다
    b = B['구리암사대교']; c = mid(b, .5); b.deck(dep=lambda s: .028); G = b.grid(.9, (c-.9, c+.9)); H = b.W/2
    for s in G:
        if not b.wet(s): b.piers([s], .028); continue
        for q in (-1, 1): [b.p.loft('White', [[b.pt(s+d*u+i*.020, q*y+j*.017, z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, u, y in ((-.05, .035, H*.62), (.02, .05, H*.64), (b.h-.030, .17, H*.80))], True, False, b.pier_l) for d in (-1, 1)]; b.bar('White', (s-.17, q*H*.80, b.h-.030), (s+.17, q*H*.80, b.h-.030), .022, .016, b.pier_l)
        [b.bar('White', (s+d*.16, -H*.80, b.h-.034), (s+d*.16, H*.80, b.h-.034), .022, .018, b.pier_l) for d in (-1, 1)]; b.p.obox('Concrete', b.xy(s, 0), H*2.0, .17, b.ang(s), -.05, .012, mul(b.lp, .35))
    b.arch(c, 1.8, .36, (-H*.93, H*.93), 'White', .022, mul(b.lt, 1.05), .055, 28, hang=.0020)
    # 올림픽대교: 네 다리가 모이는 88m 주탑과 성화 조형물, 케이블 24개
    b = B['올림픽대교']; c = mid(b, .52); b.deck(dep=lambda s: .030); [b.wall(s, .030, .34, .40, .035) for s in b.grid(.5, (c-1.5, c+1.5)) if abs(s-c) > 1.3]; H = .88; L = lambda p: np.array(b.lt)*(.35+.8*p[2]/H); O = [(-1, -.5), (-.5, -1), (.5, -1), (1, -.5), (1, .5), (.5, 1), (-.5, 1), (-1, .5)]
    for i in (-1, 1):
        for j in (-1, 1): b.p.loft('Concrete', [[b.pt(c+i*(f*.23+.026)+x*r, j*(f*(b.W/2+.075)+.024)+y*r, z) for x, y in O] for z, f, r in ((-.05, 1.04, .030), (.02, .98, .028), (H*.80, 0., .024))], True, False, L); b.p.obox('Concrete', b.xy(c+i*.262, j*(b.W/2+.10)), .11, .11, b.ang(c), -.05, .014, mul(b.lp, .4))
    for i in (-1, 1): b.bar('Concrete', (c+i*(.8*.23+.026), -.80*(b.W/2+.075)-.02, .20-.045), (c+i*(.8*.23+.026), .80*(b.W/2+.075)+.02, .20-.045), .030, .026, L)   # 상판을 받치는 가로보
    b.p.loft('Concrete', [[b.pt(c+x*r, y*r, z) for x, y in O] for z, r in ((H*.62, .050), (H*.78, .066), (H*.82, .068), (H*.97, .082), (H, .076))], True, False, L)
    for k in range(9): a = k*2.4; r = .055*(1-k/11); b.bar('Cable', (c+r*cos(a), r*sin(a), H), (c+r*.3*cos(a+1.5), r*.3*sin(a+1.5), H+.13), .009, lit=(1.6, .8, .3))
    for q in (-1, 1): [b.cables([(c+q*.05, y*.045, H*.95-k*.032) for k in range(6)], [(c+q*(1.42-k*.21), y*(b.W/2-.012), b.h+.004) for k in range(6)], .0034, .6) for y in (-1, 1)]
    # 잠실철교, 당산철교, 마곡대교: 철도교
    b = B['잠실철교']; b.deck(dep=lambda s: .036, rail=(-.021, .021), y=(-.10, .10), sec='I4'); b.piers(b.grid(.45), .036, k=.30, w=.030, l=.034, n=12); b.wires((-.055, .055)); b.p.lit = (0, 0, 0)
    b = B['당산철교']; G = b.grid(.9); d = haunch(G, .45, .030, .075); b.deck(dep=d, m='White', rail=(-.021, .021), y=(-.058, .058))
    for s in G: [b.pier(s, q*.018, .050, .030, b.z(s)-d(s)-.006, 'White', 8, foot=False) for q in (-1, 0, 1)]; b.pier(s, 0, .040, .060, b.z(s)-d(s), 'White', 8)
    b.wires((-.050, .050))
    b = B['마곡대교']; G = b.grid(1.1); b.deck(dep=lambda s: .016, rail=(-.021, .021), y=(-.06, .06), sec='slab', m='Sky'); lo = lambda s: b.z(s)-.050-.022*max(0, bump(s, G, .55))**1.8; b.truss(G[0], G[-1], lo, lambda s: b.z(s)-.018, (-.050, .050), 'Sky', .010, (.03, .04, .05), .12, False); b.brace(np.arange(G[0], G[-1], .24), lo, (-.05, .05), 'Sky', .006, (.03, .04, .05)); [b.wall(s, lambda s: b.z(s)-lo(s)+.004, .26, .46, .05, 'White') for s in G]; b.wires((-.050, .050))
    # 잠실대교: 아래에 수중보 문기둥
    b = simple('잠실대교', .45, .030, k=.30, w=.026, l=.036)
    # 청담대교: 위층 도로, 아래층 지하철. 두 층 사이를 트러스가 잇는다
    b = B['청담대교']; b.deck(dep=lambda s: .030); G = b.grid(.6); a0, a1 = b.a-.8, b.b+1.0; b.deck(dep=lambda s: .022, rail=(-.020, .020), s0=a0, s1=a1, dz=lambda s: -.100, y=(-.075, .075), m='Grey', sec='slab'); b.truss(a0, a1, lambda s: b.z(s)-.112, lambda s: b.z(s)-.030, (-.088, .088), 'Grey', .0085, mul(b.lt, .8), .15); b.brace(np.arange(a0, a1, .3), lambda s: b.z(s)-.118, (-.088, .088), 'Grey', .008, mul(b.lt, .4))
    for s in G:
        t = b.z(s)-(.124 if a0 < s < a1 else .030)
        if a0 < s < a1: b.wall(s, lambda s: .122, .26, .40, .045)
        else: b.piers([s], .030)
    # 성수대교, 성산대교: 아래로 휜 트러스. 경간 120m
    for n in ('성수대교', '성산대교'):
        b = B[n]; c = mid(b, .5); G = [c+(i-(3.5 if n == '성산대교' else 3))*1.2 for i in range(8 if n == '성산대교' else 7)]; G = [g for g in G if b.a-.4 < g < b.b+.4]; A = b.grid(.5, G); b.deck(dep=lambda s: .020, m='Red'); w = b.W*.44
        def low(s, b=b, G=G): u = min(abs(s-g) for g in G)/.6; return b.z(s)-.022-(.028+.056*(1-min(1, u))**1.6)
        b.truss(G[0], G[-1], low, lambda s: b.z(s)-.018, (-w, -w/3, w/3, w) if n == '성수대교' else (-w, 0, w), 'Red', .0095, mul(b.lt, 1.), .12); b.brace(np.arange(G[0], G[-1], .24), low, (-w, w), 'Red', .007, mul(b.lt, .6))
        if n == '성산대교':   # 바깥면의 반달 모양 판
            for y in (-b.W/2-.007, b.W/2+.007):
                for g0, g1 in zip(G[:-1], G[1:]):
                    U = np.linspace(0, 1, 19); lo_, hi_ = [b.z(g0+(g1-g0)*u)-.086+.079*sin(pi*u)**.8 for u in U], [b.z(g0+(g1-g0)*u)-.048+.064*sin(pi*u)**.7 for u in U]
                    for e in (-.003, .003): b.p.add('Red', [b.pt(g0+(g1-g0)*u, y+e, z) for u, p, q in zip(U, lo_, hi_) for z in (p, q)], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(18)], False, mul(b.lt, .9))
                    for v in (lo_, hi_): b.p.add('Red', [b.pt(g0+(g1-g0)*u, y+e, z) for u, z in zip(U, v) for e in (-.006, .006)], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(18)], False, mul(b.lt, 1.1))
        for s in A:
            if s not in G: b.piers([s], .021); continue
            m_ = 'Stone' if n == '성수대교' else 'Concrete'; t = b.z(s)-.114; H = b.W*.46   # 가운데가 아치 모양으로 뚫린 넓은 교각
            for q in (-1, 1): b.pier(s, q*H*.70, .085, H*.60, t, m_, 8, tw=1.16, tl=1.05)
            V = np.linspace(0, pi, 9); X = [(-H*.44*cos(a), t-.055+.038*sin(a)) for a in V]
            for e in (-1, 1): b.p.add(m_, [b.pt(s+e*.048, y, z) for y, z in X]+[b.pt(s+e*.048, y, t) for y, z in X], [[i, i+1, i+10, i+9] for i in range(8)], False, b.pier_l)
            b.p.add('Dark', [b.pt(s+e*.048, y, z) for y, z in X for e in (-1, 1)], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(8)], False, mul(b.pier_l, .3)); b.p.loft(m_, [[b.pt(s+i*.055, j*H*1.02, z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (t, t+.014)], True, False, b.pier_l); [b.p.obox('Dark', b.xy(s, q*b.W*.44), .02, .02, 0, t+.014, t+.030) for q in (-1, 0, 1)]
    # 동호대교: 가운데 전철 트러스가 물결처럼 오르내린다
    b = B['동호대교']; G = b.grid(.8); b.deck(dep=lambda s: .034, lit=mul(b.lt, 1.3)); b.deck(dep=lambda s: .024, rail=(-.021, .021), y=(-.055, .055), m='Blue', lit=(0, 0, 0)); g = [s for s in G if b.a+.2 < s < b.b-1.5]; b.truss(g[0]-.4, g[-1]+.4, lambda s: b.z(s)+.006, lambda s: b.z(s)+.075+.075*max(0, bump(s, g, .4))**1.5, (-.055, .055), 'Amber', .0085, mul(NA, .75), .10, cross=True)
    for s in G:   # 둥근 기둥 셋과 긴 가로보
        t = b.z(s)-.034
        if t-(0 if b.wet(s) else b.g_at(s)) < .05: continue
        [b.pier(s, y, .038, .046, t-.018, n=12) for y in (-.135, 0, .135)]; b.cap(s, -b.W/2+.008, b.W/2-.008, t-.003, .026, .042, taper=.8)
    # 반포대교와 잠수교, 양쪽 570m의 분수. 잠수교는 반포대교 기둥 사이로 지나간다
    b = B['반포대교']; b.deck(dep=lambda s: .032, m='Grey'); G = b.grid(.4); c = mid(b, .5)
    for s in G: t = b.z(s)-.032; [b.pier(s, q*.106, .026, .026, t-.016) for q in (-1, 1)]; t > .09+(0 if b.wet(s) else b.g_at(s)) and (b.cap(s, -b.W/2+.003, b.W/2-.003, t-.003, .024, .030, taper=.82), [b.p.obox('Dark', b.xy(s, y), .012, .010, 0, t-.004, t) for y in (-.10, -.033, .033, .10)])
    for s in np.arange(G[0], G[-1], .1): b.bar('Dark', (s, -.105, b.z(s)-.024), (s, .105, b.z(s)-.024), .004)   # 거더 사이 가로보
    FOUNT.extend([[*b.xy(c+u, q*(b.W/2+.006)), b.h-.015, q] for q in (-1, 1) for u in np.linspace(-2.85, 2.85, 190)]); [b.bar('Dark', (c+u, q*(b.W/2+.004), b.h-.014), (c+u+.19, q*(b.W/2+.004), b.h-.014), .003) for q in (-1, 1) for u in np.arange(-2.85, 2.8, .19)]
    j = B['잠수교']; j.deck(dep=lambda s: .013); [(j.pier(s, 0, .018, .150, j.z(s)-.012, foot=False)) for s in np.arange(.2, j.L, .15)]
    # 동작대교: 전철 쪽 랭거 아치
    b = B['동작대교']; b.deck(dep=lambda s: .032); b.deck(dep=lambda s: .030, rail=(-.021, .021), y=(-.057, .057), m='Sky', lit=mul(b.lt, .8)); G = b.grid(.8); c = mid(b, .5); g = sorted(G, key=lambda s: abs(s-c))[:6]; g.sort(); [b.arch((u+v)/2, v-u, .12, (-.057, .057), 'Sky', .0105, mul(b.lt, 1.), 0, 14) for u, v in zip(g[:-1], g[1:])]
    for s in G:
        t = b.z(s)-.032
        if t-(0 if b.wet(s) else b.g_at(s)) < .05: continue
        [b.pier(s, y, .034, .050, t-.018) for y in (-.135, 0, .135)]; b.cap(s, -b.W/2+.008, b.W/2-.008, t-.003, .026, .040, taper=.8)
    # 한강대교: 노들섬 남쪽에 아치 여섯 개(63.55m 경간), 상·하행선 두 줄
    b = B['한강대교']; b.deck(dep=lambda s: .028); isl = [s for s in np.linspace(b.a, b.b, 400) if not b.wet(s)]; s0 = max(isl)+.1; sp = min(.6355, (b.b-s0+.25)/6); G = [s0+i*sp for i in range(7)]
    for u, v in zip(G[:-1], G[1:]):
        for q in (-1, 1): b.arch((u+v)/2, v-u-.012, .115, sorted((q*.0545, q*.2045)), 'Grey', .0115, mul(b.lt, .95), 0, 14, xb=.75)
    for s in b.grid(.4, G):   # 돌 기둥 둘을 아치로 이은 교각
        t = b.z(s)-.028
        if t-(0 if b.wet(s) else b.g_at(s)) < .05: continue
        for q in (-1, 1):
            [b.pier(s, q*.128+e*.055, .040, .034, t-.016, 'Stone', 12) for e in (-1, 1)]; X = [(-.042*cos(a), t-.040+.026*sin(a)) for a in np.linspace(0, pi, 7)]
            for e in (-1, 1): b.p.add('Stone', [b.pt(s+e*.017, q*.128+y, z) for y, z in X]+[b.pt(s+e*.017, q*.128+y, t-.012) for y, z in X], [[i, i+1, i+8, i+7] for i in range(6)], False, b.pier_l)
            b.p.add('Stone', [b.pt(s+e*.017, q*.128+y, z) for y, z in X for e in (-1, 1)], [[2*i, 2*i+1, 2*i+3, 2*i+2] for i in range(6)], False, mul(b.pier_l, .5)); b.cap(s, q*.128-.088, q*.128+.088, t-.003, .015, .044, 'Stone', .92)
    # 한강철교: 네 줄. 남쪽은 트러스, 북쪽은 판형교
    b = B['한강철교']; w = .115; G = b.grid(.62)
    for i, y in enumerate((-.33, -.17, .06, .30)):
        s0 = mid(b, .40 if i < 2 else .30); b.deck(dep=lambda s: .026, rail=(y,) if i in (1, 2) else (y-.021, y+.021), y=(y-w/2, y+w/2), sec='I2', lit=(.02, .04, .03)); b.wires((y-w/2+.004, y+w/2-.004), 0, s0)
        g = [s for s in G if s >= s0-.3]; b.truss(g[0], g[-1], lambda s: b.z(s), lambda s, g=g, i=i: b.z(s)+.065+(.030*(1-bump(s, g, .31)) if i < 2 else .012), (y-w/2, y+w/2), 'Green', .0085, (.05, .11, .07), .12, cross=True)
    [(b.pier(s, y, .038, .085, b.z(s)-.040, 'Stone', 12), b.z(s)-.09 > (0 if b.wet(s) else b.g_at(s)) and b.p.loft('Stone', [[b.pt(s+i*.026, y+j*.062, b.z(s)+z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (-.040, -.027)], True, False)) for s in G for y in (-.33, -.17, .06, .30)]
    # 원효대교: V자 교각과 곡선 거더
    b = B['원효대교']; G = b.grid(1.0); V = [s for s in G if b.wet(s)]; d = haunch(V, .5, .026, .052); b.deck(dep=d)
    for s in G:
        if b.wet(s): [b.p.loft('White', [[b.pt(s+q*u+i*r, j*y, z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, u, r, y in ((-.04, .022, .022, .040), (.022, .034, .020, .042), (b.h-.045, .150, .024, .054))], True, False, b.pier_l) for q in (-1, 1)]; b.p.loft('Concrete', [[b.pt(s+cos(a)*.10, sin(a)*.085+np.sign(sin(a))*.012, z) for a in np.arange(14)/14*2*pi] for z in (-.05, .012)], True, False, b.pier_l)
        else: b.piers([s], .026, w=.028, l=.028)
    # 서강대교: 밤섬을 지나는 붉은 닐센 아치
    b = B['서강대교']; b.deck(dep=lambda s: .032); c = mid(b, .78); [b.wall(s, .032, .24, .42, .036) for s in b.grid(.5, (c-.75, c+.75)) if abs(s-c) > .7]; b.arch(c, 1.5, .30, (-b.W/2+.006, b.W/2-.006), 'Red', .018, (.10, .02, .012), .085, 26, 'x', hang=.0018)
    # 월드컵대교: 78도로 누운 100m 주탑, 케이블은 양쪽 11단. 주탑은 분리대에 선 두 기둥(당간지주)이다
    b = B['월드컵대교']; c = mid(b, .46); d = haunch((c,), 1.2, .032, .050); b.deck(dep=d); [b.wall(s, d, .20, .40, .050 if s != c else .11, 'White') for s in b.grid(.8, (c-2.25, c, c+1.4)) if s == c or abs(s-c) > 1.1]; H = 1.0; f = (H-b.h)/np.tan(np.radians(78)); L = lambda p: np.array(b.lt)*(.45+.7*exp(-(p[2]-b.h)/.3)+.4*p[2])
    for q in (-1, 1): b.p.loft('White', [[b.pt(c-.10+f*t+i*(.052-.024*t), q*.0145+j*.0062, b.h-.03+(H-b.h+.03)*t+(.018*i if t == 1 else 0)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for t in (0, .35, .7, 1)], True, False, L)
    [b.bar('White', (c-.10+f*t, -.0145, b.h+(H-b.h)*t), (c-.10+f*t, .0145, b.h+(H-b.h)*t), .030-.010*t, .012, L) for t in np.linspace(.12, .96, 15)]
    for q in (-1, 1): i = np.arange(11); b.cables([(c-.10+f*t, q*.012, b.h+(H-b.h)*t) for t in .42+i*.054], [(c-.35-k*.172, q*.018, b.z(c)+.004) for k in i], .0030, .6); b.cables([(c-.10+f*t, q*.012, b.h+(H-b.h)*t) for t in .42+i*.054], [(c+.35+k*.095, q*.018, b.z(c)+.004) for k in i], .0030, .6)
    # 가양대교: 가운데로 갈수록 깊어지는 상자 거더
    b = B['가양대교']; c = mid(b, .5); M = [c+i for i in (-2.7, -.9, .9, 2.7)]; d = lambda s: .036+.055*bump(s, M, .55)**1.6; b.deck(dep=d); [b.wall(s, d, .24, .30, .075, 'White') if s in M else b.piers([s], d(s), k=.2, w=.03, l=.045) for s in b.grid(.8, M)]
    # 방화대교: 540m 붉은 아치 트러스. 가운데 180m가 상판 위로 솟는다
    b = B['방화대교']; c = mid(b, .5); w = .162; b.deck(dep=lambda s: .026, m='Orange'); M = (c-2.7, c-.9, c+.9, c+2.7)
    def top(s): u = abs(s-c); return b.h+.012+(.50*(1-(u/1.28)**2) if u < 1.28 else 0)
    def bot(s): u = abs(s-c); return b.h+.012+.365*(1-(u/.80)**2) if u < .80 else b.h-.028-.10*max(0, 1-abs(u-.9)/.75)**1.5
    b.truss(c-2.7, c+2.7, bot, top, (-w, w), 'Orange', .012, mul(b.lt, 1.), .10)
    for u in np.arange(-1.2, 1.21, .1): z = top(c+u); z > b.h+.09 and b.bar('Orange', (c+u, -w, z), (c+u, w, z), .008, lit=mul(b.lt, 1.)); zb = bot(c+u); zb > b.h+.09 and (b.bar('Orange', (c+u, -w, zb), (c+u, w, zb), .006, lit=mul(b.lt, 1.)), b.bar('Orange', (c+u, -w, zb), (c+u+.1, w, bot(c+u+.1)), .005, lit=mul(b.lt, .8)))
    for u in np.arange(-.7, .71, .1): [b.bar('Orange', (c+u, y, bot(c+u)), (c+u, y, b.h), .0045, lit=mul(b.lt, .7)) for y in (-w, w)]
    G = b.grid(.65, M)
    for s in G:   # 둥근 기둥 셋과 문틀 모양 가로보
        t = b.z(s)-(.027 if s not in M else .132 if abs(s-c) < 1 else .040)
        if t-(0 if b.wet(s) else b.g_at(s)) < .04: continue
        for q in (-1, 0, 1): b.pier(s, q*b.W*.42, .044 if s in M else .028, .044 if s in M else .028, t-.012, n=12, lean=-q*.010)
        b.cap(s, -b.W*.46, b.W*.46, t-.002, .024, .05 if s in M else .036, taper=.86)
    for s0, s1 in ((max(.3, b.a-3), c-2.7), (c+2.7, min(b.L-.3, b.b+2))): b.truss(s0, s1, lambda s: b.z(s)-.050, lambda s: b.z(s)-.012, (-w, w), 'Orange', .008, mul(b.lt, .6), .2, False)
    say('bridges', sum(b.p.k for b in B.values()), 'decks', sum(b.k.k for b in B.values()))
build(); [b.p.place() for b in B.values()]; [b.k.place(fix=False) for b in B.values()]

# ── 수중보, 선착장, 세빛섬 ─────────────────────────────────────────────
Q = Part('Weirs')
for (a, b), n in zip(D['weir'].astype(float), D['weir_name']):
    Q.lit = (.05, .07, .09); d = b-a; L = np.linalg.norm(d); u = d/L; v = np.array([-u[1], u[0]]); Q.loft('Weir', [[(*(p+v*o), z) for o, z in ((-.05, -.05), (.09, -.05), (.09, .004), (.0, .014), (-.05, .014))] for p in (a, b)], True)
    if n.startswith('잠실'): [Q.obox('Concrete', a+u*s, .05, .09, atan2(u[1], u[0]), -.05, .11) for s in np.linspace(L*.10, L*.42, 7)]
Q.place(); Q = Part('Piers'); Q.lit = (.7, .8, 1)
for (x, y), n in zip(D['pier'], D['pier_name']): Q.obox('White', (x, y), .38, .16, .3, .0, .05); Q.obox('Glass', (x, y), .34, .13, .3, .05, .085); Q.obox('White', (x, y), .37, .16, .3, .085, .092)
for (lon, lat), r in (((126.99594, 37.51247), .30), ((126.99489, 37.51170), .24), ((126.99480, 37.51254), .17), ((126.99453, 37.51072), .12)):   # 채빛섬, 가빛섬, 솔빛섬, 예빛섬
    x, y = (lon-126.985)*1113.2*cos(np.radians(37.54)), (lat-37.54)*1109.9; Q.lathe('Glass', (x, y, 0), [(r*.95, .0), (r, .03), (r*.92, .11), (r*.62, .19), (r*.25, .235), (.001, .24)], 9, (.35, .55, 1.2), False)
Q.place()

# ── 랜드마크: 아주 작게 줄인 모형 ─────────────────────────────────────────
geo = lambda lat, lon: np.array([(lon-126.985)*1113.2*cos(np.radians(37.54)), (lat-37.54)*1109.9])
LM = {}; M = Part('Landmarks'); warm, cool = (1.1, .82, .52), (.75, .9, 1.1)
def spot(n, p, h): LM[n] = [round(float(p[0]), 3), round(float(p[1]), 3), round(float(ground(*p)), 3), h]; return float(ground(*p))
def lotte(p):   # 롯데월드타워 555m: 모를 둥글린 사각 평면이 위로 갈수록 가늘어지고, 꼭대기가 두 갈래로 갈라진다
    g = spot('롯데월드타워', p, 5.55); R = lambda r, z: [(p[0]+r*np.sign(cos(a))*abs(cos(a))**.62, p[1]+r*np.sign(sin(a))*abs(sin(a))**.62, g+z) for a in np.arange(28)/28*2*pi]; f = lambda z: .36*(1-.62*(z/5.55)**2.1)
    L = lambda q: np.array((.62, .72, .95))*(.22+.25*(q[2]/6)+1.6*max(0, (q[2]-g-4.75)/.8)); M.loft('Glass', [R(f(z), z) for z in np.linspace(0, 4.95, 14)], True, False, L); M.obox('Grey', p+np.array((.15, -.95)), 1.6, 1.0, .35, g-.05, g+.45, (.3, .26, .2))
    for q in (0, pi): M.loft('Cable', [[(p[0]+f(z)*k*cos(q+a), p[1]+f(z)*k*sin(q+a), g+z) for k, a in ((1.0, -1.25), (1.06, -.6), (1.08, 0), (1.06, .6), (1.0, 1.25), (.80, .6), (.80, -.6))] for z in (4.9, 5.2, 5.55)], True, False, L)
def six3(p):    # 63빌딩 249m: 금빛 유리, 아래로 벌어지는 옆모습
    g = spot('63빌딩', p, 2.49); a = -.62; u, v = np.array((cos(a), sin(a))), np.array((-sin(a), cos(a))); M.loft('Gold', [[(*(p+u*i*w+v*j*d), g+z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, w, d in ((-.03, .40, .235), (.35, .345, .19), (.8, .315, .165), (1.5, .30, .155), (2.43, .295, .15))], True, False, lambda q: np.array((1, .60, .22))*(.30+.5*max(0, (q[2]-g-2.1)/.35))); M.obox('Dark', p, .42, .2, a, g+2.43, g+2.49)
def ntower(p):  # N서울타워 236.7m: 3d/landmarks/namsan-tower/tower.py 의 옆모습을 줄였다
    g = spot('N서울타워', p, 2.37)-.02; s = .01; c = (.35, 1.1, .60)
    M.lathe('Concrete', (*p, g), [(r*s, z*s) for r, z in ((17.5, 0), (17.5, 4.2), (14, 5.3), (14, 10), (6.6, 10), (6.2, 40), (5.45, 100), (15, 101.3), (15.4, 114.2), (12, 116.7), (12, 125.4), (13.2, 126), (9, 127), (9, 130), (5.4, 134), (.1, 135.7))], 20, lambda q: np.array(c if q[2] < g+1.0 else (1.1, .85, .55))*.9)
    for z0, z1, w, m in ((135.7, 149.8, 5.6, 'Red'), (149.8, 164.5, 4.5, 'White'), (164.5, 174.7, 3.6, 'Red'), (174.7, 186, 3.1, 'White'), (186, 194.5, 2.3, 'Red'), (194.5, 211, 1.9, 'White'), (211, 236.7, .8, 'White')): M.beam(m, (*p, g+z0*s), (*p, g+z1*s), w*s, lit=(.5, .3, .25))
def assembly(p): # 국회의사당 122 x 81m, 기둥 24개, 돔 (national-assembly/assembly.py 를 줄임)
    g = spot('국회의사당', p, .7); a = -.80; u, v = np.array((cos(a), sin(a))), np.array((-sin(a), cos(a))); o = lambda m, w, d, z0, z1, l: M.obox(m, p, w, d, a+pi/2, g+z0, g+z1, l); o('Stone', 1.64, 1.23, -.05, .06, (.5, .45, .4)); o('Glass', 1.22, .81, .06, .37, (.8, .66, .44)); o('White', 1.54, 1.14, .37, .45, warm)
    X = [(i, j) for i in np.linspace(-.70, .70, 8) for j in (-.50, .50)]+[(i, j) for i in (-.70, .70) for j in np.linspace(-.5, .5, 6)[1:-1]]
    for i, j in X: q = p-u*j+v*i; M.beam('White', (*q, g+.05), (*q, g+.38), .035, sides=8, lit=warm)
    M.lathe('White', (*p, g+.44), [(.32, 0), (.32, .09), (.295, .10)], 28, warm); M.lathe('Copper', (*p, g+.54), [(.29*cos(t), .175*sin(t)) for t in np.linspace(0, pi/2-.001, 8)], 28, (.35, .85, .70))
def palace(p):  # 경복궁: 담장과 몇 채의 지붕만. 자세한 모형은 3d/landmarks/gyeongbokgung
    g = spot('경복궁', p, .35); a = .06; u, v = np.array((cos(a), sin(a))), np.array((-sin(a), cos(a))); q = lambda x, y: p+u*x+v*y
    def hall(x, y, w, d, h, two=False):
        c = q(x, y); M.obox('Stone', c, w*1.35, d*1.5, a, g-.05, g+.02, (.45, .34, .2)); M.obox('Wood', c, w, d, a, g+.02, g+h, (1.0, .62, .30))
        for z, k in ([(h, 1.), (h*1.7, .8)] if two else [(h, 1.)]): e = [c+u*i*w*.66*k+v*j*d*.75*k for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; r = [c-u*w*.40*k, c+u*w*.40*k]; z += g; M.add('Roof', [(*t, z) for t in e]+[(*t, z+h*.62) for t in r], [[0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4], [3, 2, 1, 0]], False, (.30, .22, .14))
        if two: M.obox('Wood', c, w*.72, d*.66, a, g+h, g+h*1.72, (1, .62, .30))
    hall(0, 0, .30, .21, .10, True); hall(0, 1.0, .24, .15, .07); hall(0, 1.9, .24, .15, .07); hall(-1.05, 1.15, .34, .28, .10, True); hall(0, -1.35, .26, .12, .09); hall(0, -2.65, .34, .12, .13, True); hall(.2, 4.2, .2, .12, .07)
    for x0, y0, x1, y1 in ((-2.3, -2.65, 2.3, -2.65), (2.3, -2.65, 2.4, 5.2), (2.4, 5.2, -2.3, 5.2), (-2.3, 5.2, -2.3, -2.65), (-.55, -1.35, .55, -1.35), (.55, -1.35, .55, .5), (-.55, -1.35, -.55, .5), (-.55, .5, .55, .5)): A, B_ = q(x0, y0), q(x1, y1); M.beam('Stone', (*A, float(ground(*A))+.02), (*B_, float(ground(*B_))+.02), .025, .07, lit=(.5, .36, .2))
def stadium(n, p, a, b, h, m): g = spot(n, p, h); M.loft(m, [[(p[0]+a*k*cos(t), p[1]+b*k*sin(t), g+z) for t in np.arange(32)/32*2*pi] for k, z in ((.92, -.03), (1.04, h), (.98, h+.03), (.66, h*.95), (.60, h*.4), (.56, .03))], False, False, (.55, .55, .5)); M.lathe('Green', (*p, g+.03), [(min(a, b)*.58, 0), (.001, .001)], 24, (.05, .3, .12))
P_LOTTE, P_63, P_N, P_NA, P_GB = geo(37.51255, 127.10255), np.array((-39.53, -22.39)), geo(37.55117, 126.98823), np.array((-62.39, -9.09)), np.array((-7.11, 42.75))
lotte(P_LOTTE); six3(P_63); ntower(P_N); assembly(P_NA); palace(P_GB); stadium('잠실종합운동장', geo(37.51583, 127.07278), 1.25, 1.05, .30, 'Concrete'); stadium('서울월드컵경기장', geo(37.56826, 126.89722), 1.25, 1.05, .42, 'White'); M.place(); say('landmarks', LM)

# ── 건물: 자리, 크기, 방향, 높이는 자료에서. 랜드마크 자리는 비운다 ───────────────────
bx = X0+D['bxy'][:, 0]/65535*(X1-X0); by = Y0+D['bxy'][:, 1]/65535*(Y1-Y0); bd = D['bdim'].astype(float); bw, bdp, ba, bh, bt = bd[:, 0]/100, bd[:, 1]/100, bd[:, 2]/255*pi, bd[:, 3]*2.4/100, bd[:, 4]; keep = ~onhan(bx, by)
for p, r in ((P_LOTTE, 1.25), (P_63, .55), (P_N, .5), (P_NA, 1.0), (geo(37.51583, 127.07278), 1.4), (geo(37.56826, 126.89722), 1.4), (geo(37.5120, 126.9952), 1.0)): keep &= np.hypot(bx-p[0], by-p[1]) > r
for b in B.values():   # 상판과 겹치는 건물은 뺀다(다리 밑 시설과 위로 지나는 역사)
    P = b.P[(b.Z > 0)][:, :2]; k = np.flatnonzero((bx > P[:, 0].min()-2) & (bx < P[:, 0].max()+2) & (by > P[:, 1].min()-2) & (by < P[:, 1].max()+2)); d = P[None]-np.stack([bx[k], by[k]], 1)[:, None]; c_, s_ = np.cos(ba[k])[:, None], np.sin(ba[k])[:, None]; m = b.W/2+.03
    keep[k] &= ~((abs(d[..., 0]*c_+d[..., 1]*s_) < bw[k][:, None]/2+m) & (abs(d[..., 1]*c_-d[..., 0]*s_) < bdp[k][:, None]/2+m)).any(1)
keep &= ~((abs(bx-P_GB[0]) < 2.6) & (by > P_GB[1]-3) & (by < P_GB[1]+5.4)); bz = np.asarray(ground(bx, by))
IDX = np.flatnonzero(keep); say('buildings', len(IDX))
def boxes(name, sel, c):
    n = len(sel); s = np.array([(-1, -1), (1, -1), (1, 1), (-1, 1)])/2; ca, sa = np.cos(ba[sel])[:, None], np.sin(ba[sel])[:, None]; lx, ly = s[:, 0]*bw[sel][:, None], s[:, 1]*bdp[sel][:, None]; px, py = bx[sel][:, None]+lx*ca-ly*sa, by[sel][:, None]+lx*sa+ly*ca; z0 = np.repeat((bz[sel]-.04)[:, None], 4, 1); z1 = z0+bh[sel][:, None]+.04
    V = np.stack([np.concatenate([px, px], 1), np.concatenate([py, py], 1), np.concatenate([z0, z1], 1)], -1).reshape(-1, 3); F = (np.array([[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])[None]+np.arange(n)[:, None, None]*8).reshape(-1, 4)
    m = bpy.data.meshes.new(name); m.vertices.add(len(V)); m.vertices.foreach_set('co', V.ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(len(F))*4); m.polygons.foreach_set('loop_total', np.full(len(F), 4)); m.polygons.foreach_set('use_smooth', np.zeros(len(F), bool)); m.materials.append(MAT['Building']); m.update(calc_edges=True); o = bpy.data.objects.new(name, m); c.objects.link(o); q = np.random.default_rng(6).random((n, 3)); ap = bt[sel] > 0
    W = np.where(ap[:, None], [[.66, .61, .53]], [[.48, .43, .36]])*(.8+.35*q[:, :1]); W[(~ap) & (q[:, 1] < .3)] = (.34, .19, .13); W[(~ap) & (bh[sel] > .48) & (q[:, 1] > .4)] = (.20, .27, .33); paint(o, np.clip(np.repeat(W, 8, 0), 0, 1)); return o
big = IDX[(bh[IDX] > .95) | (np.hypot(bx[IDX]-P_NA[0]-9, by[IDX]-P_NA[1]+7) < 14) & (bh[IDX] > .4)]; rest = np.setdiff1d(IDX, big); CITY = boxes('CityTall', big, MODEL); boxes('CityRest', rest, AROUND); say('tall', len(big))

# ── 도로 ───────────────────────────────────────────────────────────
def meet(q, t):   # 잘린 끝을 다리 이음길의 끝에 꼭 맞춘다. t: 길이 다리 쪽으로 가는 방향
    for b in B.values():
        if b.rail_: continue
        for i in (0, -1):
            d = q-b.P[i]; l = float(d@b.N[i])
            if hypot(*d) < b.W/2+.5 and abs(l) < b.W/2+.05 and abs(t@b.T[i])/np.linalg.norm(t) > .8: h = max(0, b.W/2-.09); return (*(b.P[i]+b.N[i]*np.clip(l, -h, h)), b.Z[i]+.001)
def onbridge(Q_):   # 다리 상판과 그 양 끝의 이음길이 대신하는 자리
    t = np.gradient(Q_, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]+1e-9; r = np.zeros(len(Q_), bool)
    for b in B.values():
        if b.rail_: continue
        k = (Q_[:, 0] > b.P[:, 0].min()-1) & (Q_[:, 0] < b.P[:, 0].max()+1) & (Q_[:, 1] > b.P[:, 1].min()-1) & (Q_[:, 1] < b.P[:, 1].max()+1)
        if k.any(): d = Q_[k][:, None]-b.P[None]; j = np.hypot(d[..., 0], d[..., 1]).argmin(1); e = d[np.arange(len(j)), j]; r[k] |= (abs((e*b.N[j]).sum(1)) < b.W/2+.05) & (abs((e*b.T[j]).sum(1)) < .07) & (abs((t[k]*b.T[j]).sum(1)) > .85)
    return r
def lift(P, one):   # 도로 높이: 땅 위 3m. 강 위로 지나는 고가는 9m. 다리와 겹치는 구간은 잘라낸다
    d = [P[0]]; [d.extend(np.linspace(a, b, max(2, int(hypot(*(b-a))/.2)+1))[1:]) for a, b in zip(P[:-1], P[1:])]; Q_ = np.array(d); out = []
    if len(Q_) < 3: return out
    ok = (Q_[:, 0] > X0+.3) & (Q_[:, 0] < X1-.3) & (Q_[:, 1] > Y0+.3) & (Q_[:, 1] < Y1-.3) & ~onbridge(Q_); cut = np.flatnonzero(np.diff(np.r_[False, ok, False].astype(int)))
    for a, b in zip(cut[::2], cut[1::2]):
        q = Q_[a:b]
        if len(q) < 4 or clen(q) < .5: continue
        k = [0]; g = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        for i in range(1, len(q)-1):   # 꺾이는 곳과 1.2 간격만 남긴다
            u, v = q[i]-q[k[-1]], q[i+1]-q[i]
            if g[i]-g[k[-1]] > 1.2 or abs(u[0]*v[1]-u[1]*v[0]) > .02*np.hypot(*u)*np.hypot(*v): k.append(i)
        q = q[k+[len(q)-1]]; z = np.where(onhan(q[:, 0], q[:, 1]), .09, np.maximum(ground(q[:, 0], q[:, 1])+.035, .06)); m = np.ones(3)/3; z = np.maximum(z, np.convolve(np.pad(z, 1, 'edge'), m, 'valid')); r = np.column_stack([q, z]); e0, e1 = (meet(q[0], q[1]-q[0]) if a else None), (meet(q[-1], q[-1]-q[-2]) if b < len(Q_) else None); r = np.array(([e0] if e0 else [])+r.tolist()+([e1] if e1 else [])); out.append((r, int(one)))
    return out
clen = lambda P: np.hypot(*np.diff(P, axis=0).T).sum()
ROAD_ = {n: [q for r, o in zip(lines(n), D[n+'_one']) for q in lift(r, o)] for n in ('riverside', 'express', 'primary')}; ROAD = {n: [q for q, _ in v] for n, v in ROAD_.items()}; R = Part('Roads')
for n, w in (('riverside', .17), ('express', .20)):
    for P in ROAD[n]:
        t = np.gradient(P[:, :2], axis=0); t /= np.linalg.norm(t, axis=1)[:, None]+1e-9; o = np.column_stack([-t[:, 1], t[:, 0]])*w/2; k = len(P); R.add('Road', np.concatenate([np.column_stack([P[:, :2]-o, P[:, 2]]), np.column_stack([P[:, :2]+o, P[:, 2]])]), [[i, i+1, k+i+1, k+i] for i in range(k-1)])
R.place(fix=False)

# ── 화면용 자료 ──────────────────────────────────────────────────────
if os.path.isdir(OUT+'/web/src') and not os.environ.get('NOGEO'):
    f3 = lambda A: [[round(float(v), 3) for v in p] for p in A]; ax = max(lines('axis'), key=len); ax = ax[(ax[:, 0] > X0-3) & (ax[:, 0] < X1+3)]; bus = max(lines('bus'), key=len)
    BR = [dict(n=b.n, k=b.kind, len=PUB.get(b.n), a=round(b.a, 3), b=round(b.b, 3), L=round(b.L, 3), s0=round(float(b.S[0]), 3), rail=b.rail_, lamp=b.ll, lit=b.lt, w=b.W, lay=b.lay and dict(n=b.lay[1:3], lw=b.lay[3]/100, yi=b.lay[4]/200, c=b.lay[5], gap=b.lay[6]/200, hw=b.lay[7] > 1),
        p=[[round(float(v), 4) for v in (*q, z)] for q, z in zip(b.P, b.Z)], dk=b.dk) for b in B.values()]
    json.dump(dict(vt=VT, box=[X0, X1, Y0, Y1], bridges=BR, axis=f3(ax), bus=f3(bus), pier=[[str(n), *map(lambda v: round(float(v), 3), p)] for n, p in zip(D['pier_name'], D['pier'])], fountain=f3(FOUNT), marks=LM, weir=[[str(n), *f3(p)] for n, p in zip(D['weir_name'], D['weir'])],
                   river=[[o, f3(p)] for p, o in ROAD_['riverside']], express=[[o, f3(p)] for p, o in ROAD_['express']], primary=[[o, f3(p)] for p, o in ROAD_['primary']]), open(OUT+'/web/src/geo.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    q = np.zeros(len(IDX), np.dtype([('x', '<u2'), ('y', '<u2'), ('z', '<u2'), ('w', 'u1'), ('d', 'u1'), ('a', 'u1'), ('h', 'u1'), ('t', 'u1'), ('_', 'u1')])); q['x'], q['y'], q['z'] = D['bxy'][IDX, 0], D['bxy'][IDX, 1], np.round(bz[IDX]*2000).clip(0, 65535)
    for i, k in enumerate('wdaht'): q[k] = D['bdim'][IDX, i]
    G = DEM[::4, ::4]; q = q[np.lexsort((q['y']//2600, q['x']//2600))]; open(OUT+'/web/src/city.bin', 'wb').write(struct.pack('<4i', len(q), G.shape[1], G.shape[0], int(ST*4*1000))+q.tobytes()+np.round(np.maximum(G, 0)*4).astype('<u2').tobytes())
    from PIL import Image
    Image.fromarray(D['cover'][::1, ::1]).save(OUT+'/web/src/cover.png', optimize=True); say('web data', [(f, os.path.getsize(f'{OUT}/web/src/{f}')//1024) for f in ('geo.json', 'city.bin', 'cover.png')])
def flat(o, name, k):   # usdz 뷰어는 꼭짓점 색을 읽지 않으므로, 면마다 색을 k가지로 묶어 단색 재질로 바꾼다. 돌려주는 함수를 부르면 원래대로 돌아간다
    m = o.data; n = len(m.polygons); mi = np.zeros(n, 'i4'); m.polygons.foreach_get('material_index', mi); st = np.zeros(n, 'i4'); m.polygons.foreach_get('loop_start', st); lv = np.zeros(len(m.loops), 'i4'); m.loops.foreach_get('vertex_index', lv); C = np.zeros(len(m.vertices)*4, 'f4'); m.color_attributes['Color'].data.foreach_get('color', C); C = C.reshape(-1, 4)[:, :3]
    sel = np.flatnonzero(mi == list(m.materials).index(MAT[name])); F = (C[lv[st[sel]]]+C[lv[st[sel]+1]]+C[lv[st[sel]+2]])/3; Q_ = np.sqrt(F); K = Q_[np.random.default_rng(3).choice(len(Q_), k, replace=False)]
    for _ in range(12): g = ((Q_[:, None]-K[None])**2).sum(-1).argmin(1); K = np.array([Q_[g == i].mean(0) if (g == i).any() else K[i] for i in range(k)])
    base = len(m.materials); new = []; mj = mi.copy(); mj[sel] = base+g
    for i, c in enumerate(K): q = bpy.data.materials.new(f'{name}_{i:02d}'); q.use_nodes = True; b_ = q.node_tree.nodes['Principled BSDF'].inputs; b_['Base Color'].default_value = (*map(float, c**2), 1); b_['Roughness'].default_value = .95; m.materials.append(q); new.append(q)
    m.polygons.foreach_set('material_index', mj); m.update()
    def undo():
        m.polygons.foreach_set('material_index', mi); [m.materials.pop(index=len(m.materials)-1) for _ in new]; [bpy.data.materials.remove(q) for q in new]; m.update()
    return undo
if EXPORT:
    bpy.ops.object.select_all(action='DESELECT'); root = bpy.data.objects.new('HangangSeoul', None); MODEL.objects.link(root); objs = [o for o in MODEL.objects if o is not root]
    for o in objs: o.parent = root; o.select_set(True)
    root.select_set(True); bpy.context.view_layer.objects.active = root; n = sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in objs)
    outward.fix(); bpy.ops.export_scene.gltf(filepath=OUT+'/hangang.glb', use_selection=True, export_apply=False, export_texcoords=False, export_attributes=True); back = [flat(o, n, k) for o, n, k in ((bpy.data.objects['Terrain'], 'Land', 20), (CITY, 'Building', 8))]
    outward.fix(); bpy.ops.wm.usd_export(filepath=OUT+'/hangang.usdz', selected_objects_only=True, export_uvmaps=False); [f() for f in back]; say('exported tris', n, [(f, os.path.getsize(OUT+'/'+f)//1024) for f in ('hangang.glb', 'hangang.usdz')])

# ── 하늘, 해, 조명, 카메라, 미리보기 ─────────────────────────────────────
for n, m in MAT.items():   # 다리와 랜드마크는 꼭짓점에 적힌 조명 색으로 빛난다
    if n in ('Land', 'Stream', 'Water', 'Bank', 'Building', 'Road'): continue
    t = m.node_tree; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = '_LIGHT'; t.links.new(a.outputs['Color'], t.nodes['Principled BSDF'].inputs['Emission Color']); t.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
def city_mat():   # 창문: 월드 좌표 격자마다 켜고 끈다
    t = MAT['Building'].node_tree; N, K = t.nodes.new, t.links.new; g, sp = N('ShaderNodeNewGeometry'), N('ShaderNodeSeparateXYZ'); K(g.outputs['Position'], sp.inputs[0])
    def M(op, a, b=0.): n = N('ShaderNodeMath'); n.operation = op; [K(v, n.inputs[i]) if hasattr(v, 'links') else setattr(n.inputs[i], 'default_value', v) for i, v in enumerate((a, b))]; return n.outputs[0]
    u, v = M('DIVIDE', M('ADD', sp.outputs[0], sp.outputs[1]), .045), M('DIVIDE', sp.outputs[2], .036); cb = N('ShaderNodeCombineXYZ'); K(M('FLOOR', u), cb.inputs[0]); K(M('FLOOR', v), cb.inputs[1]); wn = N('ShaderNodeTexWhiteNoise'); K(cb.outputs[0], wn.inputs[0]); ns = N('ShaderNodeSeparateXYZ'); K(g.outputs['Normal'], ns.inputs[0]); wall = M('LESS_THAN', M('ABSOLUTE', ns.outputs[2]), .5)
    win = M('MULTIPLY', M('MULTIPLY', M('GREATER_THAN', M('FRACT', u), .35), M('GREATER_THAN', M('FRACT', v), .40)), wall); on = M('MULTIPLY', win, M('LESS_THAN', wn.outputs[0], .30)); k = M('MULTIPLY', on, 0.); k.node.name = 'NightK'; b = t.nodes['Principled BSDF']; K(k, b.inputs['Emission Strength']); b.inputs['Emission Color'].default_value = (1, .70, .40, 1)
    mx = N('ShaderNodeMix'); mx.data_type = 'RGBA'; vc = next(n for n in t.nodes if n.type == 'VERTEX_COLOR'); K(vc.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.10, .12, .14, 1); K(M('MULTIPLY', win, .6), mx.inputs[0]); K(mx.outputs[2], b.inputs['Base Color'])
city_mat()
t = MAT['Bank'].node_tree; N, K = t.nodes.new, t.links.new; o_ = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); mx, tr, ge = N('ShaderNodeMixShader'), N('ShaderNodeBsdfTransparent'), N('ShaderNodeNewGeometry'); K(ge.outputs['Backfacing'], mx.inputs[0]); K(t.nodes['Principled BSDF'].outputs[0], mx.inputs[1]); K(tr.outputs[0], mx.inputs[2]); K(mx.outputs[0], o_.inputs[0])   # 모형 가장자리 벽은 안쪽에서 보이지 않게
for n in ('Water', 'Stream'):
    t = MAT[n].node_tree; a, b, c = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeBump'); a.inputs['Scale'].default_value = 7; a.inputs['Detail'].default_value = 5; c.inputs['Strength'].default_value = .16; c.inputs['Distance'].default_value = .012; t.links.new(b.outputs['Object'], a.inputs['Vector']); t.links.new(a.outputs['Fac'], c.inputs['Height']); t.links.new(c.outputs['Normal'], t.nodes['Principled BSDF'].inputs['Normal'])
mat('Lamp', (1, .7, .4), 0, .5); mat('Jet', (.8, .9, 1), 0, .3); LP, FT = Part('Lamps'), Part('Fountain')
for b in B.values():
    if b.ll:
        for i, s in enumerate(np.arange(.2, b.L, .36)): x, y = b.xy(s, b.w(s)/2*(1 if i % 2 else -1)); LP.obox('Lamp', (x, y), .012, .006, 0, b.z(s)+.098, b.z(s)+.101, b.ll); LP.beam('Grey', (x, y, b.z(s)), (x, y, b.z(s)+.099), .0022)
for P in ROAD['riverside']:
    for x, y, z in P[::1]: LP.obox('Lamp', (x, y), .014, .014, 0, z+.07, z+.084, (1, .56, .22))
import colorsys
b = B['반포대교']; c = mid(b, .5); d = np.array(b.xy(c, 1))-np.array(b.xy(c, 0))
for i, (x, y, z, q) in enumerate(FOUNT):
    if i % 2: continue
    k = colorsys.hsv_to_rgb((i % 190)/190*1.2 % 1, .85, 1); w = .62+.3*sin((i % 190)*.2); T = np.linspace(0, .62+.5*w, 9); pts = [(x+d[0]*q*(.36+.16*w)*t, y+d[1]*q*(.36+.16*w)*t, max(0, z+(.06+.17*w)*t-.36*t*t)) for t in T]; [FT.beam('Jet', p0, p1, .010, sides=3, lit=k) for p0, p1 in zip(pts[:-1], pts[1:]) if p0[2] > 0]
lo, fo = LP.place(AROUND, False), FT.place(AROUND, False); DASH.place(AROUND, False)
for n in ('Lamp', 'Jet'): t = MAT[n].node_tree; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = '_LIGHT'; t.links.new(a.outputs['Color'], t.nodes['Principled BSDF'].inputs['Emission Color'])
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc, sp, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); ramp.color_ramp.elements[1].position = .5
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so); cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_start = .02; cam.data.clip_end = 2000
r = SC.render; r.engine = 'CYCLES'; SC.cycles.samples = SAMPLES; SC.cycles.use_denoising = True; SC.cycles.max_bounces = 4; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; r.resolution_percentage = SCALE
try: cp = bpy.context.preferences.addons['cycles'].preferences; cp.compute_device_type = 'METAL'; cp.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in cp.devices]; SC.cycles.device = 'GPU'
except Exception as e: print('CPU render', e)
def mood(night):
    a, b = ((.12, .08, .115), (.012, .020, .060)) if night else ((.60, .72, .84), (.12, .28, .58)); ramp.color_ramp.elements[0].color = (*a, 1); ramp.color_ramp.elements[1].color = (*b, 1); bg.inputs[1].default_value = 1.0 if night else .85; L.energy = .22 if night else 4.2; L.color = (.5, .6, 1) if night else (1, .93, .80); so.rotation_euler = Vector((-.62, -.42, .60)).to_track_quat('Z', 'Y').to_euler(); fo.hide_render = not night
    for n, m in MAT.items():
        if n not in ('Land', 'Stream', 'Water', 'Bank', 'Building', 'Road'): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = {'Lamp': 26, 'Jet': 1.6, 'Asphalt': .22}.get(n, 1.1) if night else 0
    e = MAT['Road'].node_tree.nodes['Principled BSDF'].inputs; e['Emission Color'].default_value = (1, .48, .16, 1); e['Emission Strength'].default_value = .12 if night else 0; MAT['Building'].node_tree.nodes['NightK'].inputs[1].default_value = 1.7 if night else 0
def shot(n, p, t, lens, w, h, night=False):
    if ONLY not in ('all', n): return
    mood(night); SC.view_settings.exposure = .1 if night else .30; cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; r.resolution_x, r.resolution_y = w, h; r.filepath = f'{OUT}/preview_{n}.jpg'; r.image_settings.file_format = 'PNG'; r.filepath = os.path.join(tempfile.gettempdir(), f'hangang_{n}.png'); bpy.ops.render.render(write_still=True)
    from PIL import Image
    im = Image.open(r.filepath).convert('RGB')
    for q in range(88, 40, -4):   # 150KB 아래로 들어갈 때까지 화질을 낮춘다
        im.save(f'{OUT}/preview_{n}.jpg', quality=q, optimize=True, progressive=True)
        if os.path.getsize(f'{OUT}/preview_{n}.jpg') < 148e3: break
    os.remove(r.filepath)
    say('render', n)
shot('whole', (6, -205, 165), (4, 2, 0), 36, 1500, 850); shot('night', (-20, -42, 10), (-47, -13, .8), 36, 1500, 850, True); shot('banpo', (3.5, -25.6, 1.6), (10.5, -27.7, .2), 32, 1500, 850, True); shot('jamsil', (90, -3, 5), (102, -26, 1.6), 34, 1500, 850)
bpy.context.preferences.filepaths.save_version = 0; r.filepath = '//'   # 내 컴퓨터의 경로를 파일에 남기지 않는다
for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'
if EXPORT: mood(False); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/hangang.blend', compress=True)
say('done')
