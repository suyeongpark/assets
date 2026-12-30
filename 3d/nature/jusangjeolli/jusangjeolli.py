"""제주 중문·대포해안 주상절리대 3D 모델. 실행: python jusangjeolli.py  (bpy 4.5, numpy)
환경 변수: VOX=1 (거친 시험), PREVIEW=이름 (시험 그림만 뽑고 내보내기 생략), OUT=폴더
자료: 표고 - produced using Copernicus WorldDEM-30 (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
      해안선·길·건물·숲 - (c) OpenStreetMap contributors, ODbL 1.0
좌표: x 동쪽, y 북쪽, z 해발 [m]. 높이를 과장하지 않는다."""
import os, sys, time, json, gzip
from math import pi, sin, cos, hypot, atan2
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import numpy as np
import land as T, columns as K
from land import ss, noise, fbm, ridge, SH, SD, COLX, height, HZ, LZ
from mesher import nets
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.environ.get('OUT', HERE); PV = [s for s in os.environ.get('PREVIEW', '').split(',') if s]; VOX = float(os.environ.get('VOX', .36)); T0 = time.time()
def log(*a): print(f'[{time.time()-T0:5.0f}s]', *a, flush=True)
R = np.random.RandomState(5)

# ── 1. 기둥: 용암이 굳으며 갈라진 다각형 기둥. 바위 대에서는 낮게 끊기고, 절벽에서는 앞줄이 벽으로 서 있다
S = 1.42; BX = (-172, 72, -148, 32)
C, POLY, NB = K.cells(BX, S, R); cx, cy = C.T; sd, sh, cz = SD(cx, cy), SH(cx, cy), COLX(cx, cy)
def zcol(x, y): return np.minimum(HZ(x, y)-4.4, 12.6)+(noise(x/2.6, y/2.6)-.5)*2.6+(noise(x/9., y/9.+4)-.5)*2.4       # 기둥이 끝나고 덩어리 용암이 시작되는 높이
low = LZ(cx, cy); lean = R.rand(len(C)); wall = zcol(cx, cy)
flat = np.where((cx > 24) & (cy < -96), .38, np.where((cx > -34) & (cx < 14) & (cy < -80), .7, 1.)); top = low+R.normal(0, .19, len(C))*flat+(fbm(cx/5.2, cy/5.2, o=2)-.5)*1.9*ss(3, 6, low+1.5)*flat-(lean < .10)*R.uniform(.3, 1.1, len(C))+(lean > .955)*R.uniform(.3, 1., len(C))
rise = ss(-5.2, -.2, sh); top = top+(wall-top)*np.clip(rise*1.05*R.uniform(.25, 1.1, len(C))**1.25, 0, 1)*(sh > -5.2)          # 벽 밑의 부러진 앞줄
edge = ss(3.2, .3, sd+R.normal(0, .5, len(C))); top = top*(1-edge*R.uniform(.1, .85, len(C)))-edge*R.uniform(-.1, .9, len(C)); IN = (sh > R.uniform(-.5, .3, len(C))) & ((wall < 1) | (wall > 3.2))
top = np.where(IN, wall+2.2, top); top = np.where(sd > 0, top, np.where(sd > -3.4, -R.uniform(.2, 2.6, len(C))-.35*np.abs(sd), -99)); top = np.where((sd > 0) & (sd < 2.2) & (sh < -1) & (R.rand(len(C)) < .13), R.uniform(-.6, .5, len(C)), top)
STACK = np.array([(-158, -66, 2.2, 3.0), (-161, -63, 1.5, 2.2), (12, -118, 1.6, 1.2)])            # 바다에 떨어져 선 기둥 무리
for x, y, r, h in STACK: q = np.hypot(cx-x, cy-y) < r; top[q] = h+R.uniform(-.9, .4, q.sum())
make = (top > -1.5) & (sh < 4.6) & (cz > .5) & ~(IN & (wall < 1)); top = np.where((sh >= 4.6) & (sd > 0), wall+2.2, top); top = np.where((sd > 0) & (cz <= .5), np.maximum(top, 3.), top)
def rough(x, y, z): return float(np.clip(ss(4.6, 9.5, z)*.95*(noise(x/7., y/7., z/6.) > .34)+.5*ss(.55, .8, noise(x/11+4, y/11, z/3.))*(z > 2.5), 0, 1))
CV, CF, CA, CI = K.build(C, POLY, NB, top, make, -2., rough, R, lambda x, y: noise(x/8., y/8.)*.8+.1); log('columns', int(make.sum()), 'verts', len(CV), 'tris', len(CF))
SIDES = np.bincount(np.round(CA[np.unique(CI, return_index=True)[1], 2]*8).astype(int), minlength=9); log('sides', SIDES)
def warp(P):            # 휜 기둥: 자리마다 정해진 쪽으로 위나 밑이 휜다. 같은 자리의 점은 같이 움직이므로 틈이 생기지 않는다
    x, y, z = P.T; t = np.clip(z/12., -.2, 1.2); a = 1.7*np.exp(-((x+70)/15)**2-((y+14)/12)**2); b = 1.25*np.exp(-((x+47)/9)**2-((y+58)/8)**2); c = .9*np.exp(-((x-3)/12)**2-((y+88)/9)**2); d = 1.5*np.exp(-((x+103)/12)**2-((y+27)/9)**2); u = (1-t)**2
    fx, fy = fbm(x/30+2, y/30, o=2)-.5, fbm(x/30, y/30+7, o=2)-.5; return np.c_[x+(-.5*b+.5*a-.8*d)*u+fx*1.3*t*(1-t)*1.8, y+(-a-b*.8-c-.6*d)*u+fy*1.3*t*(1-t)*1.8, z]
CV = warp(CV)

# ── 2. 기둥 위의 덩어리 용암과 클링커, 바위 해안
BOULD = [(-49.5, -47.5, 18.6, 4.1, 3.2, 3.7), (-44, -40, 18, 2, 1.6, 1.8), (-104, -14, 16, 2.6, 2, 2), (-131, -8, 15, 2.4, 2.8, 2.2), (-22, -38, 19, 2, 2.2, 1.6), (30, -86, 13.6, 2.2, 1.7, 2.), (47, -80, 12, 2, 2.4, 1.8), (-70, -1, 16.8, 2, 1.8, 1.7), (-147, 10, 13.6, 2, 1.8, 1.8)]
for _ in range(26):     # 절벽 턱에 얹힌 돌
    x, y = R.uniform(-160, 180), R.uniform(-150, 20)
    if .5 < SH(x, y) < 7 and np.hypot(x+4, y+73) > 13: r = R.uniform(.7, 1.5); BOULD.append((x, y, float(height(x, y)), r*R.uniform(.8, 1.3), r, r*.85))
def solid(x0, x1, y0, y1, z0, z1, h):
    xs, ys, zs = np.arange(x0, x1, h), np.arange(y0, y1, h), np.arange(z0, z1, h); X, Y = np.meshgrid(xs, ys, indexing='ij'); H = height(X, Y); gx, gy = np.gradient(H, h); cb = 1/np.sqrt(1+np.minimum(gx*gx+gy*gy, 9)); s_, d_, c = SH(X, Y), SD(X, Y), COLX(X, Y); zc = zcol(X, Y); act = (s_ > -3)*(s_ < 24) | (c < 1); rk = np.maximum(ss(15, 2, s_), (1-c)*ss(20, 6, d_))
    F = np.empty((len(xs), len(ys), len(zs)), np.float32)
    for k, z in enumerate(zs):
        f = (H-z)*cb; m = act & (np.abs(f) < 7) | act & (np.abs(s_) < 7); x, y = X[m], Y[m]; ff = f[m]; r = rk[m]
        n1, n2, n3 = (fbm(x/4.6, y/4.6, z/3.8, 3)-.5)*.75+(ridge(x/2.9, y/2.9, z/2.5)-.5)*.34+(ridge(x/1.1+3, y/1.1, z/1.0)-.5)*.13, noise(x/1.45, y/1.45, z/6.5)-.5, noise(x/1.15+7, y/1.15, z/1.05); ff = ff+r*(n1*3.4+n2*1.0-1.0*ss(.62, .84, n3)); zz = zc[m]; t = ss(zz-1.3, zz+.7, z)
        off = -5.4*(1-t)+t*(.35+n2*1.5+n1*3.0-.9*ss(.6, .85, n3)-.38*np.maximum(z-zz-2.5, 0)); off = np.minimum(off, 1.7+n3*.6); g = s_[m]+off+(1-c[m])*30; f[m] = np.minimum(ff, g); f[~m & (s_ < -3) & (c >= 1)] = -1
        for a, b, e, p, q, w in BOULD:
            i = slice(*np.searchsorted(xs, [a-6, a+6])); j = slice(*np.searchsorted(ys, [b-6, b+6]))
            if abs(z-e) < 6 and i.stop > i.start and j.stop > j.start: u, v = X[i, j]-a, Y[i, j]-b; l = (abs(u/p)**2.6+abs(v/q)**2.6+abs((z-e)/w)**2.6)**(1/2.6); f[i, j] = np.maximum(f[i, j], (1-l)*min(p, q, w)+(fbm(X[i, j]/1.9, Y[i, j]/1.9, z/1.9, 3)-.5)*2.2-.5*ss(.6, .85, noise(X[i, j]/.8, Y[i, j]/.8, z/.8)))
        F[:, :, k] = f
    G = F           # 좁은 판처럼 선 돌은 깎는다: 네 칸보다 얇은 곳을 찾아 그만큼 물린다
    for op in (np.minimum, np.maximum):
        for ax in (0, 1):
            for _ in range(2): P = np.pad(G, [(1, 1) if a == ax else (0, 0) for a in range(3)], mode='edge'); n = P.shape[ax]; c = lambda i, j: P[tuple(slice(i, j) if a == ax else slice(None) for a in range(3))]; G = op(op(c(0, n-2), c(1, n-1)), c(2, n))
    F = np.minimum(F, G+.22)
    return nets(F, np.array([x0, y0, zs[0]]), h)
RV, RQ, n = [], [], 0
for x0, x1 in ((-186, -96), (-96, -6), (-6, 84), (84, 186)):          # 메모리를 아끼려고 네 토막으로
    k = lambda v: -186+round((v+186)/VOX)*VOX; p, q = solid(k(x0)-(VOX if x0 > -186 else 0), k(x1)+VOX/2, -196, 84, -2.6, 28.5, VOX); c = p[q].mean(1); cc, hh, d = COLX(c[:, 0], c[:, 1]), SH(c[:, 0], c[:, 1]), SD(c[:, 0], c[:, 1])
    q = q[(c[:, 2] > -2.2) & ((hh < 19) | (cc < .5)) & ~((cc > .99) & (hh > 3.4) & (c[:, 2] < zcol(c[:, 0], c[:, 1])-2.2)) & ~((cc < .5) & (d > 26))]; u, i = np.unique(q, return_inverse=True); RV.append(p[u]); RQ.append(i.reshape(q.shape)+n); n += len(u)
RV, RQ = np.vstack(RV), np.vstack(RQ)
def solid_only(V, Q, thin=.42):          # 얇은 판이나 부스러기로 떨어져 나온 조각은 버린다: 3 x 부피 / 겉넓이가 작은 덩어리
    _, w = np.unique(np.round(V, 3), axis=0, return_inverse=True); w = w.ravel(); lab = np.arange(w.max()+1); q = w[Q]
    while True:
        m = lab[q].min(1); new = lab.copy(); np.minimum.at(new, q.ravel(), np.repeat(m, 4)); new = new[new]
        if (new == lab).all(): break
        lab = new
    c = lab[q[:, 0]]; a, b, d, e = (V[Q[:, k]] for k in range(4)); n = np.cross(d-a, e-b)/2; area = np.bincount(c, np.linalg.norm(n, axis=1), len(lab)); cnt = np.maximum(np.bincount(c, minlength=len(lab)), 1); cen = np.stack([np.bincount(c, a[:, k], len(lab))/cnt for k in range(3)], 1); vol = np.abs(np.bincount(c, (((a+b+d+e)/4-cen[c])*n).sum(1)/3, len(lab))); keep = (area > 400) | (3*vol/np.maximum(area, 1e-9) > thin) & (area > 4); log('lumps', len(np.unique(c)), 'kept', len(np.unique(c[keep[c]]))); return Q[keep[c]]
RQ = solid_only(RV, RQ); log('rock', len(RV), len(RQ))

# ── 3. 재질과 메시 도구
import bpy
from mathutils import Vector, geometry
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
MODEL, AROUND = coll('Jusangjeolli'), coll('Surroundings'); MAT = {}
def mat(n, col=(.5, .5, .5), rough=.9, vcol=False, bump=0, scale=4, emit=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; MAT[n] = m; m.diffuse_color = (*col, 1)
    if vcol: a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; nt.links.new(a.outputs[0], b.inputs['Base Color'])
    if bump:
        g, t, d = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 8; t.inputs['Roughness'].default_value = .65; d.inputs['Strength'].default_value = bump; d.inputs['Distance'].default_value = .12; nt.links.new(g.outputs['Position'], t.inputs['Vector']); nt.links.new(t.outputs[0], d.inputs['Height']); nt.links.new(d.outputs[0], b.inputs['Normal'])
    if emit: b.inputs['Emission Color'].default_value = (*col, 1); b.inputs['Emission Strength'].default_value = emit
    return m
mat('Basalt', vcol=True, bump=.6); mat('Clinker', vcol=True, bump=.9, scale=2.5); mat('Ground', vcol=True, bump=.3, scale=1.2); mat('Paving', (.30, .29, .27), .9, bump=.2, scale=8); mat('Timber', (.24, .135, .07), .75, bump=.3, scale=12); mat('Leaf', vcol=True, rough=.85); mat('House', vcol=True, rough=.8); mat('Far', vcol=True); mat('Sea', (.008, .05, .075), .08)
def pairs(F):           # 잇달아 나오는 세모 [a b c], [a c d]를 네모 하나로 합쳐 파일을 줄인다
    q = np.r_[(F[:-1, 0] == F[1:, 0]) & (F[:-1, 2] == F[1:, 1]), False]; i, out, n = 0, [], [0]
    while i < len(F):
        if q[i]: out.append((F[i, 0], F[i, 1], F[i, 2], F[i+1, 2])); i += 2
        else: out.append(tuple(F[i])); i += 1
        n.append(n[-1]+len(out[-1]))
    return np.fromiter((v for f in out for v in f), np.int32), np.array(n[:-1])
def mesh(name, V, F, m, col=None, smooth=False, to=MODEL):
    me = bpy.data.meshes.new(name); V = np.round(np.asarray(V, float)*256)/256 if name in ('Columns', 'Clinker', 'Deck') else np.asarray(V, np.float32); V = V.astype(np.float32); F = np.asarray(F, np.int32); L, st = (F.ravel(), np.arange(len(F))*F.shape[1]) if name != 'Columns' else pairs(F); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(len(L)); me.loops.foreach_set('vertex_index', L.astype(np.int32)); me.polygons.add(len(st)); me.polygons.foreach_set('loop_start', st.astype(np.int32)); me.polygons.foreach_set('use_smooth', np.full(len(st), smooth)); me.update()
    if col is not None: a = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.round(np.clip(col, 0, 1)*96)/96, np.ones(len(col))].astype(np.float32).ravel())
    me.materials.append(MAT[m]); o = bpy.data.objects.new(name, me); to.objects.link(o); return o
def read(o): me = o.data; V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get('co', V); me.calc_loop_triangles(); F = np.empty(len(me.loop_triangles)*3, np.int32); me.loop_triangles.foreach_get('vertices', F); return V.reshape(-1, 3).astype(float), F.reshape(-1, 3)
def simplify(V, F, tris):
    o = mesh('tmp', V, F, 'Clinker'); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris/(len(F)*(F.shape[1]-2))); bpy.context.view_layer.update(); q = bpy.data.objects.new('q', bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))); r = read(q); bpy.data.objects.remove(o); bpy.data.objects.remove(q); return r
def normals(V, F):
    n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]]); N = np.zeros_like(V)
    for k in range(3): np.add.at(N, F[:, k], n)
    return N/np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
RV, RF = simplify(RV, RQ, 230000); RN = normals(RV, RF); CN = normals(CV, CF); log('simplified', len(RV), len(RF))

# ── 4. 윗면 높이 지도(0.5m), 빛 가려짐, 색
from PIL import Image, ImageDraw
HX0, HY0, HS, HW, HH = -200, -170, .5, 800, 560; gx, gy = HX0+(np.arange(HW)+.5)*HS, HY0+(np.arange(HH)+.5)*HS; GX, GY = np.meshgrid(gx, gy); im = Image.new('I', (HW, HH), 0); dr = ImageDraw.Draw(im)
for i in POLY:
    if make[i]: dr.polygon([((C[i, 0]+a-HX0)/HS-.5, (C[i, 1]+b-HY0)/HS-.5) for a, b in POLY[i]], fill=i+1)
ID = np.array(im)-1; gs, gd, gc = SH(GX, GY), SD(GX, GY), COLX(GX, GY); bed = np.maximum(-5.8, -1.6+.16*gd); HM = np.where(ID >= 0, top[ID], bed); HM = np.where((gs > -.6) & (gd > 0) | (gc < .5) & (gd > 0), np.maximum(height(GX, GY), HM*(gs <= 0)), HM); HM = np.clip(HM, -6, 28)
HOR = []
for k in range(12):
    a = k/12*2*pi; best = np.zeros_like(HM)
    for d in (1, 2, 3, 5, 8, 13, 21, 34): i, j = int(round(sin(a)*d)), int(round(cos(a)*d)); best = np.maximum(best, (np.roll(HM, (-i, -j), (0, 1))-HM)/(HS*hypot(i, j)))
    HOR.append(best)
def occ(V, N, off):
    i, j = np.clip(((V[:, 1]+off*N[:, 1]-HY0)/HS).astype(int), 0, HH-1), np.clip(((V[:, 0]+off*N[:, 0]-HX0)/HS).astype(int), 0, HW-1); t = 0; up = np.maximum(V[:, 2]+off*N[:, 2]-HM[i, j], 0)
    for h in HOR: hh = np.maximum(h[i, j]-up/6., 0); t = t+1/(1+hh*hh)
    return np.clip(t/12*(.55+.45*(.5+.5*N[:, 2])), 0, 1)
mix = lambda a, b, t: a+(b-a)*np.asarray(t)[:, None]; col3 = lambda *c: np.array(c, float)[None]
x, y, z = CV.T; CAO = occ(CV, CN, .9)*(1-.62*CA[:, 1]); n1, n2 = fbm(x/6., y/6., z/3., 3), noise(x/.7, y/.7, z/.7)
CC = mix(col3(.125, .118, .110), col3(.285, .272, .252), np.clip(CA[:, 0]*.75+(n1-.5)*.9+(n2-.5)*.35, 0, 1)); CC = mix(CC, col3(.33, .33, .32), ss(.55, .72, noise(x/5, y/5, z/9.)+(n2-.5)*.3)*ss(4, 8, z)*.45); CC = mix(CC, col3(.17, .095, .042), ss(1.7, .5, z+(n1-.5))*ss(-.3, .5, z)*.65); CC = mix(CC, col3(.028, .028, .024), ss(.5, -.4, z)*.8); CC = CC*(.55+.45*CAO)[:, None]
x, y, z = RV.T; RAO = occ(RV, RN, 1.4); sh = SH(x, y); n1, n2, n3 = fbm(x/7., y/7., z/5., 3), noise(x/1.6, y/1.6, z/1.6), fbm(x/18., y/18., z/9.)
red = ss(.50, .66, n3+.14*(n1-.5))*ss(1, 5, z-zcol(x, y)*COLX(x, y)); lich = ss(.50, .68, noise(x/4+9, y/4, z/7.)+(n2-.5)*.35)*ss(7, 12, z)*ss(9, 1, sh)*COLX(x, y); grass = ss(6.5, 14, sh+(n1-.5)*13+(n2-.5)*4)*ss(.62, .86, RN[:, 2]+(n2-.5)*.25)*ss(3, 8, z)
RC = mix(col3(.080, .074, .068), col3(.235, .215, .195), np.clip(n1*.9+n2*.5-.25, 0, 1)); RC = mix(RC, col3(.185, .115, .085), red*.6); RC = mix(RC, col3(.27, .262, .245), lich*.55); RC = mix(RC, col3(.028, .027, .024), ss(1.6, .2, z)); RC = RC*(.5+.5*RAO)[:, None]; RC = mix(RC, mix(col3(.10, .13, .03), col3(.25, .25, .075), n1), grass); RM = np.c_[grass, red, lich, RAO]
mesh('Columns', CV, CF, 'Basalt', CC); mesh('Clinker', RV, RF, 'Clinker', RC); log('painted')

# ── 5. 땅: 풀밭과 숲, 길, 건물, 먼 땅과 한라산
def gridmesh(xs, ys, z, keep):
    n, m = len(xs), len(ys); X, Y = np.meshgrid(xs, ys); i = np.arange((m-1)*n).reshape(m-1, n)[:, :-1]; q = np.stack([i, i+1, i+n+1, i+n], -1); k = keep.ravel(); q = q.reshape(-1, 4); q = q[k[q].any(1)]; u, v = np.unique(q, return_inverse=True); return np.c_[X.ravel(), Y.ravel(), z.ravel()][u], v.reshape(-1, 4)
WOODS, LAWN, PARK = (lambda n: [p for p in T.lines(n)])('wood'), T.lines('lawn'), T.lines('park'); wmask = lambda x0, y0, w, h, s: T.raster(WOODS, x0, y0, w, h, s)
G = []; xs, ys = np.arange(-196, 197, 1.6), np.arange(-194, 107, 1.6); X, Y = np.meshgrid(xs, ys); G.append(gridmesh(xs, ys, height(X, Y)-.03, np.where(COLX(X, Y) < .5, SD(X, Y) > 24, (SH(X, Y) > 17.6) & (SD(X, Y) > 18)) | ((np.abs(X) > 180) | (Y > 78)) & (SD(X, Y) > -3)))
xs, ys = np.arange(-1000, 1201, 9.), np.arange(-600, 1401, 9.); X, Y = np.meshgrid(xs, ys); q = (X > -186) & (X < 186) & (Y > -190) & (Y < 96); G.append(gridmesh(xs, ys, height(X, Y)-.05-q*.6, (T.sdc(X, Y) > -8) & ~q))
land6 = T.raster(T.LAND, -6000, -3000, 201, 201, 60); xs, ys = np.arange(-6000, 6001, 60.), np.arange(-3000, 9001, 60.); X, Y = np.meshgrid(xs, ys); q = (X > -930) & (X < 1130) & (Y > -530) & (Y < 1330); d = np.maximum(T.dem(X, Y), 1.5); G.append(gridmesh(xs, ys, np.where(land6, d-.6-q*9, -6), ~q))
xs, ys = np.arange(-39000, 40501, 500.), np.arange(-30000, 40001, 500.); X, Y = np.meshgrid(xs, ys); q = (X > -5400) & (X < 5400) & (Y > -2500) & (Y < 8400); d = T.demfar(X, Y); lf = T.raster(T.LAND, -39000, -30000, len(xs), len(ys), 500); G.append(gridmesh(xs, ys, np.where((d > .8) | lf & (np.abs(X) < 9000), np.maximum(d, 2.)-q*60, -30), ~q))
def soil(V, F, far):
    x, y, z = V.T; N = normals(V, np.vstack([F[:, :3], F[:, [0, 2, 3]]])); s = 60. if far else 3.; w = np.zeros(len(x)); 
    if not far: m = wmask(-1000, -600, 1101, 1001, 2); w = m[np.clip(((y+600)/2).astype(int), 0, 1000), np.clip(((x+1000)/2).astype(int), 0, 1100)]*1.
    n1, n2 = fbm(x/(700. if far else 60), y/(700. if far else 60), o=3), fbm(x/(180. if far else 14), y/(180. if far else 14), o=3); w = np.maximum(w, ss(.50, .60, n1)*(.9 if far else .75)*(z > 14)); c = mix(col3(.12, .145, .04), col3(.24, .235, .08), n2); c = mix(c, col3(.032, .055, .018), w); c = mix(c, col3(.055, .050, .046), ss(6, 1, z)*(not far)*.0); sd = T.sdc(x, y) if not far else x*0+99; rk = ss(16, 5, sd+(n2-.5)*12)*(1-w*.3); c = mix(c, col3(.075, .068, .062), rk)
    return c, N, np.c_[w, rk, np.clip(n1, 0, 1), np.ones(len(x))]
GC = [soil(*g, i > 1) for i, g in enumerate(G)]
for i, g in enumerate(G): mesh(('Terrain', 'Terrace', 'Hills', 'Hallasan')[i], *g, 'Ground' if i < 2 else 'Far', GC[i][0], True, MODEL if i < 1 else AROUND)
log('terrain', [len(g[1]) for g in G])
class Part:
    def __init__(s): s.v, s.f, s.n = [], [], 0
    def add(s, v, f): s.v.append(np.asarray(v, float)); s.f.append(np.asarray(f)+s.n); s.n += len(v)
    def box(s, c, d, a=0, tilt=0):
        q = np.array([(i, j, k) for k in (-.5, .5) for j in (-.5, .5) for i in (-.5, .5)])*d; x = q[:, 0]*cos(tilt)-q[:, 2]*sin(tilt); z = q[:, 0]*sin(tilt)+q[:, 2]*cos(tilt); y = q[:, 1]; s.add(np.c_[x*cos(a)-y*sin(a), x*sin(a)+y*cos(a), z]+c, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]])
    def bar(s, a, b, w, h=None):
        a, b = np.array(a, float), np.array(b, float); d = b-a; L = np.linalg.norm(d)
        if L > .02: s.box((a+b)/2, (L, w, h or w), atan2(d[1], d[0]), np.arcsin(d[2]/L))
    def out(s): return np.vstack(s.v), np.vstack(s.f)
def along(p, st):        # 선을 일정한 간격으로
    p = np.asarray(p, float); l = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, l[-1], max(2, int(round(l[-1]/st))+1)); return np.c_[np.interp(t, l, p[:, 0]), np.interp(t, l, p[:, 1])]
def ribbon(P, p, w, dz):
    q = along(p, 2.); d = np.gradient(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]; n = np.c_[-d[:, 1], d[:, 0]]*w/2; a, b = q+n, q-n; k = len(q); P.add(np.vstack([np.c_[a, height(*a.T)+dz], np.c_[b, height(*b.T)+dz]]), [[i+1, i, i+k, i+k+1] for i in range(k-1)])
PATH, ROAD = Part(), Part()
for p in T.lines('path')+T.lines('steps'):
    m = np.hypot(*p.T).min(); wood_ = np.hypot(p[:, 0]-4, p[:, 1]+58).max() < 34 and p[:, 1].max() < -30
    if m < 900 and not wood_: ribbon(PATH, p, 2.4 if m < 250 else 2.8, .07)
for p in T.lines('road'):
    q = np.clip(p, (-985, -585), (1185, 1385)); k = (np.abs(p-q) < 1).all(1)
    if k.sum() > 1: ribbon(ROAD, p[k], 7., .10)
for p in PARK:
    if np.hypot(*p.T).min() < 1000 and (np.abs(p) < 1100).all():
        t = geometry.tessellate_polygon([[Vector((a, b, 0)) for a, b in p]]); f = np.array(t); f = np.c_[f, f[:, 2]]; ROAD.add(np.c_[p, height(*p.T)+.16], f)
def tri(V, F): return V, np.vstack([F[:, :3], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
def upward(V, F): n = np.cross(V[F[:, 1]]-V[F[:, 0]], V[F[:, 2]]-V[F[:, 0]])[:, 2]; F = F.copy(); F[n < 0] = F[n < 0][:, ::-1]; return V, F[np.abs(n) > 1e-6]
PATHM, ROADM = upward(*tri(*PATH.out())), upward(*tri(*ROAD.out())); mesh('Paths', *PATHM, 'Paving'); mat('Asphalt', (.075, .078, .082), .9); mesh('Roads', *ROADM, 'Asphalt', to=AROUND)

# ── 6. 전망 데크: OpenStreetMap의 나무 길과 전망대 세 곳. 높이와 난간은 사진을 보고 정함
DECKZ = 19.75; W = Part(); WALK = [[(16, -35), (10, -47), (4, -57), (-3, -68)], [(16, -35), (24, -43), (24, -49), (16, -64), (9, -70), (3, -74)], [(14, -29), (16, -35)]]; PLAT = [[(-15, -72.5), (-10.5, -78), (-6.5, -81.5), (-2.5, -78.5), (3, -77), (9.5, -72.5), (6, -69), (0, -70.5), (-3.5, -66), (-7, -62.5), (-11, -66.5)]]
Z0 = float(height(14, -29))+.1; zd = lambda x, y: DECKZ+(Z0-DECKZ)*float(ss(-64, -33, y)*.35+.65*np.clip((y+64)/31, 0, 1)); posts = []
def plank(a, b, w):      # 나무 길: 가로 널, 양옆 들보, 난간
    a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b-a)); u = (b-a)/L; n = np.array([-u[1], u[0]]); an = atan2(u[1], u[0])
    for i in range(int(L/.16)+1): p = a+u*min(L, .08+i*.16); W.box((*p, zd(*p)-.025), (.145, w, .05), an)
    return u, n, L
def inside(p, poly): x, y = p; c = False; m = len(poly); return sum((poly[i][1] > y) != (poly[(i+1) % m][1] > y) and x < (poly[(i+1) % m][0]-poly[i][0])*(y-poly[i][1])/(poly[(i+1) % m][1]-poly[i][1])+poly[i][0] for i in range(m)) % 2 == 1
def rail(a, b, step=1.7):
    a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b-a)); m = max(1, int(round(L/step))); last = None
    for i in range(m+1):
        p = a+(b-a)*i/m; z = zd(*p); g = float(height(*p)); q = np.array([*p, z]); W.box(q+[0, 0, .52], (.13, .13, 1.16), atan2(*(b-a)[::-1]))
        if z-g > .35: W.box((*p, (z+g)/2-.3), (.16, .16, z-g+.6))
        if last is not None:
            for h in (.32, .66, 1.0): W.bar(last+[0, 0, h], q+[0, 0, h], .06, .13)
            W.bar(last+[0, 0, 1.12], q+[0, 0, 1.12], .20, .05); W.bar(last-[0, 0, .15], q-[0, 0, .15], .08, .22)
        last = q
for w in WALK:
    for a, b in zip(w[:-1], w[1:]): plank(a, b, 1.9)
    q = along(w, .5); d = np.gradient(q, axis=0); d /= np.hypot(*d.T)[:, None]; n = np.c_[-d[:, 1], d[:, 0]]
    for s_ in (-1, 1):
        e = q+n*s_*.98; ok = np.array([not inside(p, PLAT[0]) and all(T.segdist(p[:1], p[1:2], [np.array(o, float)])[0] > .94 for o in WALK if o is not w) for p in e]); i = 0
        while i < len(e):
            if not ok[i]: i += 1; continue
            j = i
            while j+1 < len(e) and ok[j+1] and j-i < 4: j += 1
            if j > i: rail(e[i], e[j])
            i = max(j, i+1)
for pl in PLAT:          # 전망대 바닥: 동서로 깐 널을 다각형에 맞춰 자른다
    P_ = np.array(pl); yy = P_[:, 1].min()+.08
    while yy < P_[:, 1].max():
        xs_ = sorted(a[0]+(b[0]-a[0])*(yy-a[1])/(b[1]-a[1]) for a, b in zip(pl, pl[1:]+pl[:1]) if (a[1] > yy) != (b[1] > yy))
        for a, b in zip(xs_[::2], xs_[1::2]): W.box(((a+b)/2, yy, DECKZ-.025), (b-a, .145, .05))
        yy += .16
    for a, b in zip(pl, pl[1:]+pl[:1]):
        e = along([a, b], .5); cut = [min(T.segdist(p[:1], p[1:2], [np.array(o, float) for o in WALK[:2]])) > 1.0 for p in e]; i = 0
        while i < len(e):
            if not cut[i]: i += 1; continue
            j = i
            while j+1 < len(e) and cut[j+1]: j += 1
            if j > i: rail(e[i], e[j])
            i = j+1
    for a in np.arange(P_[:, 0].min(), P_[:, 0].max(), 3.):
        for b in np.arange(P_[:, 1].min(), P_[:, 1].max(), 3.):
            if inside((a, b), pl): g = float(height(a, b)); W.box((a, b, (DECKZ+g)/2-.4), (.2, .2, max(.3, DECKZ-g+.6)))
DV, DF = W.out(); mesh('Deck', DV, DF, 'Timber'); log('deck', len(DF))

# ── 7. 건물: 층수가 없는 곳은 넓이로 어림
def area(p): return abs(np.sum(p[:-1, 0]*p[1:, 1]-p[1:, 0]*p[:-1, 1]))/2
HV, HF, HC, hn = [], [], [], 0
for p, lv, kd in zip(T.lines('foot'), T.D['foot_lev'], T.D['foot_kind']):
    if len(p) < 4 or area(p) < 20: continue
    if np.sum(p[:-1, 0]*p[1:, 1]-p[1:, 0]*p[:-1, 1]) < 0: p = p[::-1]
    p = p[:-1]; m = len(p); lv = lv or (1 if area(p) < 130 else 2 if area(p) < 500 else 3); c = p.mean(0); g = float(np.min(height(*p.T))) if abs(c[0]-100) < 1080 and abs(c[1]-400) < 980 else float(T.dem(*c)); h = g+lv*3.4+.6; r = np.random.RandomState(int(abs(c[0]*7+c[1]*13)) % 99991); wall_ = np.array([(.62, .60, .55), (.55, .50, .43), (.66, .66, .66), (.48, .46, .44)][r.randint(4)])*(1 if lv < 5 else 1.12); roof = np.array([(.30, .10, .06), (.10, .16, .22), (.32, .32, .32), (.14, .13, .12), (.36, .20, .12)][r.randint(5)] if lv < 4 else (.36, .35, .34))
    b0 = np.c_[p, np.full(m, g-2)]; b1 = np.c_[p, np.full(m, h)]; i = np.arange(m); j = (i+1) % m; HV += [b0, b1]; HF += [np.c_[i, j, m+j]+hn, np.c_[i, m+j, m+i]+hn]; HC += [np.c_[np.tile(wall_, (2*m, 1)), np.full(2*m, 1.)]]; hn += 2*m
    t = np.array(geometry.tessellate_polygon([[Vector((a, b, 0)) for a, b in p]])); q, t = upward(b1, t); HV.append(q); HF.append(t+hn); HC.append(np.c_[np.tile(roof, (m, 1)), np.zeros(m)]); hn += m
    if lv >= 5:          # 옥상 난간벽과 기계실
        a, b = p.min(0), p.max(0); s_ = (b-a)*.12+2; q = np.array([(c[0]+i_*s_[0], c[1]+j_*s_[1], h+k_*3.2) for k_ in (0, 1) for j_ in (-1, 1) for i_ in (-1, 1)]); HV.append(q); HF.append(np.array([[4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [2, 6, 7], [2, 7, 3], [0, 4, 6], [0, 6, 2], [1, 3, 7], [1, 7, 5]])+hn); HC.append(np.c_[np.tile(wall_*.9, (8, 1)), np.zeros(8)]); hn += 8
HV, HF, HC = np.vstack(HV), np.vstack(HF), np.vstack(HC); mesh('Buildings', HV, HF, 'House', HC[:, :3], to=AROUND); log('buildings', len(HF))

# ── 8. 나무와 덤불: 곰솔, 워싱턴야자, 관목, 억새 포기. 높이 1로 만들어 자리마다 크기를 준다
def cards(r, c, d, s, up=.45, wide=.34, long=2.2): u = np.cross(d, r.randn(len(d), 3)); u /= np.linalg.norm(u, axis=1)[:, None]; t = d*.75+[0, 0, up]; return np.stack([c-u*s*wide, c+u*s*wide, c+t*s*long], 1).reshape(-1, 3)
def tube(P, rad, m=5):
    P = np.asarray(P, float); k = len(P); a = np.arange(m)/m*2*pi; V = np.vstack([p+np.c_[np.cos(a)*q, np.sin(a)*q, 0*a] for p, q in zip(P, rad)]); return V, [[l*m+i, l*m+(i+1) % m, (l+1)*m+i] for l in range(k-1) for i in range(m)]+[[l*m+(i+1) % m, (l+1)*m+(i+1) % m, (l+1)*m+i] for l in range(k-1) for i in range(m)]
def join(L): V, F, A, n = [], [], [], 0; [(V.append(v), F.append(np.asarray(f)+0), A.append(np.full(len(v), a, float))) for v, f, a in L]; o = np.cumsum([0]+[len(v) for v in V]); return np.vstack(V), np.vstack([f+b for f, b in zip(F, o)]), np.concatenate(A)
def pine(seed, n, leaf, wide=.34, nc=15):        # 곰솔: 굽은 줄기, 위로 갈수록 옆으로 퍼지는 가지, 가지 끝마다 납작한 바늘잎 뭉치
    r = np.random.RandomState(seed); be = r.uniform(-.09, .09, 4); tr = lambda z: np.array([be[0]*sin(z*3)+be[1]*z, be[2]*sin(z*2.6+1)+be[3]*z, z]); L = [(*(tube([tr(z) for z in (-.04, .25, .5, .72, .93)], [.024, .019, .014, .009, .003]) if nc > 9 else tube([tr(-.04), tr(.8)], [.026, .008], 3)), 0)]
    for k in range(nc):
        z = .40+.57*(k/(nc-1))**.8; a = k*2.4+r.rand()*.9; q = .31*(1-((z-.40)/.70)**1.6)*r.uniform(.55, 1.15); b = tr(z-.05); c = b+np.array([cos(a)*q, sin(a)*q, .05+q*.15]); nc > 9 and L.append((*tube([b, (b+c)/2+[0, 0, -.008], c], [.007, .005, .003], 3), 0))
        d = r.randn(n, 3); d[:, 2] = np.abs(d[:, 2])*.8-.18; d /= np.linalg.norm(d, axis=1)[:, None]; w = .5+.6*(1-z); e = c+d*np.array([.20, .20, .062])*w*r.uniform(.3, 1.05, (n, 1))**.6; L.append((cards(r, e, d, leaf*r.uniform(.7, 1.3, (n, 1)), wide=wide), np.arange(3*n).reshape(-1, 3), 1))
    return join(L)
def palm(seed, fans, seg):                 # 워싱턴야자: 가는 줄기와 부챗살 잎, 밑으로 처진 마른 잎
    r = np.random.RandomState(seed); le = r.uniform(-.03, .03, 2); tr = lambda z: np.array([le[0]*z*z, le[1]*z*z, z]); L = [(*tube([tr(z) for z in (-.02, .06, .4, .86)], [.026, .016, .0125, .0125], 7), 0)]; o = tr(.865)
    for k in range(fans):
        dry = k < fans*.28; a = k*2.4+r.rand()*.5; el = r.uniform(-1.35, -1.0) if dry else -.75+2.05*((k-fans*.28)/(fans*.72))**.8; u = np.array([cos(a)*cos(el), sin(a)*cos(el), sin(el)]); s = np.array([-sin(a), cos(a), 0]); pl = .05 if dry else .085; c = o+u*pl; q = [c]; f = []; ln = r.uniform(.075, .095)
        for i in range(seg+1):
            t = (i/seg-.5)*2.5; v = u*cos(t)+s*sin(t); dr = -.030*(1-dry)*(1+abs(sin(t))); q.append(c+v*ln*.62+[0, 0, dr*.35]); 
            if i < seg: t2 = ((i+.5)/seg-.5)*2.5; v2 = u*cos(t2)+s*sin(t2); q.append(c+v2*ln*1.12+[0, 0, dr*1.5]); f += [[0, 1+2*i, 3+2*i], [1+2*i, 2+2*i, 3+2*i]]
        L.append((np.array(q), f, .5 if dry else 1)); L.append((np.stack([o-s*.0022, o+s*.0022, c]), [[0, 1, 2]], .5 if dry else 1))
    return join(L)
def puff(seed, n, leaf):                   # 관목: 울퉁불퉁한 덩어리 겉에 바깥을 보는 잎 조각
    r = np.random.RandomState(seed); d = r.randn(n, 3); d[:, 2] = np.abs(d[:, 2])*1.1-.18; d /= np.linalg.norm(d, axis=1)[:, None]; R0 = .80+.42*(noise(d[:, 0]*2.1+seed*3.7+9, d[:, 1]*2.1+9, d[:, 2]*2.1+9)-.35); c = d*R0[:, None]*[.62, .62, .52]*r.uniform(.72, 1.04, (n, 1)); c[:, 2] = np.maximum(c[:, 2], .02); nn = d+r.randn(n, 3)*.42; nn /= np.linalg.norm(nn, axis=1)[:, None]; u = np.cross(nn, r.randn(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(nn, u); s = leaf*r.uniform(.7, 1.35, (n, 1)); i = np.arange(n)[:, None]*4; return np.stack([c-u*s, c-v*s*.62, c+u*s, c+v*s*.62], 1).reshape(-1, 3), np.vstack([i+[0, 1, 2], i+[0, 2, 3]]), np.ones(4*n)
def tuft(seed, n, w):                      # 바닷가 억새·띠 포기
    r = np.random.RandomState(seed); V, F = [], []
    for k in range(n): a = r.rand()*6.28; h = r.uniform(.55, 1.); l = r.uniform(.25, .75)*h; d = np.array([cos(a), sin(a), 0]); s = np.array([-sin(a), cos(a), 0])*w; b = d*.07*r.rand(); m = b+d*l*.35+[0, 0, h*.62]; e = b+d*l+[0, 0, h*(.95-.45*l)]; i = len(V); V += [b-s, b+s, m+s*.9, m-s*.9, e]; F += [[i, i+1, i+2], [i, i+2, i+3], [i+3, i+2, i+4]]
    return np.array(V), np.array(F), np.ones(len(V))
PLANT = {**{f'PineA{k}': pine(k, 78, .030) for k in range(3)}, **{f'PineB{k}': pine(k, 9, .085, .5) for k in range(3)}, **{f'PineC{k}': pine(k, 4, .150, .62, 9) for k in range(3)}, 'CitrusB0': puff(5, 8, .42), 'PalmA0': palm(1, 46, 9), 'PalmB0': palm(1, 24, 4), 'BushA0': puff(0, 230, .070), 'BushA1': puff(1, 230, .070), 'BushB0': puff(0, 26, .20), 'BushB1': puff(1, 26, .20), 'TuftA0': tuft(0, 34, .011), 'TuftB0': tuft(1, 9, .034)}
r = np.random.RandomState(8); TR, SHB, TU, PL = [], [], [], []; near_path = T.lines('path')+T.lines('steps')+T.lines('road'); DK = [np.array(w, float) for w in WALK]+[np.array(PLAT[0], float)]
def free(x, y, d): return (T.segdist(x, y, near_path, 12) > d) & (T.segdist(x, y, DK, 12) > d) & (T.sdc(x, y) > 9)
for p in WOODS:
    if np.hypot(*p.T).min() > 1000: continue
    lo, hi = p.min(0), p.max(0); a_ = area(np.vstack([p, p[:1]])); dn = 1/26. if np.hypot(*p.T).min() < 420 else 1/60.; n = int((hi-lo).prod()*dn); x, y = r.uniform(lo[0], hi[0], n), r.uniform(lo[1], hi[1], n); m = T.raster([p], lo[0], lo[1], int((hi-lo)[0])+2, int((hi-lo)[1])+2, 1.); k = m[(y-lo[1]).astype(int), (x-lo[0]).astype(int)] & free(x, y, 2.6) & (np.abs(x-100) < 1080) & (np.abs(y-400) < 980) & ~((np.hypot(x+3, y+72) < 15)); TR += [(a, b, float(height(a, b))-.15, r.uniform(6.2, 10.5)*(.72 if SH(a, b) < 22 and abs(a) < 150 else 1), r.rand()*6.28, r.randint(3)) for a, b in zip(x[k], y[k])]
for x0, y0, n, sx, sy in ((-58, 17, 26, 13, 5), (-36, 14, 8, 6, 5), (-88, 20, 9, 10, 4), (-150, 60, 10, 8, 18)):          # 절벽 위 산책로 앞의 곰솔 무리(사진)
    for _ in range(n):
        a, b = r.normal(x0, sx), r.normal(y0, sy)
        if free(np.array([a]), np.array([b]), 2.2)[0] and SH(a, b) > 8: TR.append((a, b, float(height(a, b))-.15, r.uniform(5.2, 8.6), r.rand()*6.28, r.randint(3)))
for p in T.lines('palm'):
    if np.hypot(*p.T).min() < 1000: PL += [(a, b, float(height(a, b))-.1, r.uniform(10, 14), r.rand()*6.28, 0) for a, b in along(p, 6.5)]
for k in range(26): a = k/26*2*pi; PL.append((-121+17.5*cos(a), 61.5+17.5*sin(a), 0, r.uniform(9.5, 13), r.rand()*6.28, 0))
for a, b in np.r_[along([(-100, 30), (-52, 42), (-12, 62)], 7.), along([(40, 78), (38, 135)], 7.), along([(118, 78), (120, 150), (112, 200)], 7.), along([(-30, 66), (-62, 84), (-112, 135)], 8.)]: PL.append((a+r.normal(0, .5), b+r.normal(0, .5), 0, r.uniform(9.5, 13.5), r.rand()*6.28, 0))
PL = np.array(PL); PL = PL[free(PL[:, 0], PL[:, 1], 1.2)]; PL[:, 2] = height(PL[:, 0], PL[:, 1])-.1
n = 60000; x, y = r.uniform(-190, 190, n), r.uniform(-160, 100, n); s_, d_ = SH(x, y), T.sdc(x, y); g = fbm(x/13, y/13, o=3); fr = (T.segdist(x, y, near_path, 12) > 1.9) & (T.segdist(x, y, DK, 12) > 1.6) & ~(np.hypot(x+2, y+73) < 9) & (d_ > 7); inw = wmask(-200, -170, 400, 280, 1)[np.clip((y+170).astype(int), 0, 279), np.clip((x+200).astype(int), 0, 399)]; rim = ss(9, 13, s_)*ss(34, 20, s_)
pb = fr*(s_ > 8)*(.10*rim*ss(.44, .60, g)+.075*inw+.008); k = r.rand(n) < pb; SHB = np.c_[x[k], y[k], height(x[k], y[k])-.12, r.uniform(.9, 2.5, k.sum()), r.rand(k.sum())*6.28, r.randint(0, 2, k.sum())]
pt = fr*(s_ > 6.5)*(.42*ss(6.5, 11, s_+(g-.5)*8)*ss(30, 18, s_)*ss(.30, .48, g)+.03); k = r.rand(n) < pt; TU = np.c_[x[k], y[k], height(x[k], y[k])-.08, r.uniform(.55, 1.35, k.sum()), r.rand(k.sum())*6.28, np.zeros(k.sum())]
# 안쪽 밭: OpenStreetMap에서 아무것도 없는 땅을 밭담으로 나누고 귤밭, 밭, 풀밭으로 채운다. 자리는 어림이다
FM, WL, CIT, fr_ = Part(), Part(), [], np.random.RandomState(31); FMC = []; BUSY = [np.vstack([p, p[:1]]) for n in ('foot', 'lawn', 'park', 'water') for p in T.lines(n)]+WOODS; ua, va = np.array([.90, .43]), np.array([-.43, .90]); wmk = T.raster(WOODS+LAWN+PARK+T.lines('water'), -1000, -600, 1101, 1001, 2)
def clear(p, d): p = np.atleast_2d(p); return (T.segdist(*p.T, near_path, 30) > d) & (T.segdist(*p.T, BUSY, 30) > d) & (T.sdc(*p.T) > 60) & ~wmk[np.clip(((p[:, 1]+600)/2).astype(int), 0, 1000), np.clip(((p[:, 0]+1000)/2).astype(int), 0, 1100)]
lift = lambda p, d: np.c_[p, height(*np.asarray(p, float).T)+d]
for i in range(-34, 34):
    for j in range(-30, 40):
        o = np.array([100, 400])+ua*(i+.5*(j % 2))*58+va*j*40
        if abs(o[0]-100) > 1000 or abs(o[1]-400) > 900: continue
        s_, t_ = np.meshgrid(np.linspace(-.5, .5, 7), np.linspace(-.5, .5, 5)); p = o+s_.ravel()[:, None]*ua*56+t_.ravel()[:, None]*va*38
        ok = clear(p, 3.).mean()
        if ok < .99: continue
        kd = fr_.choice(4, p=[.42, .24, .20, .14]); c = [(.115, .105, .055), (.105, .075, .048), (.075, .125, .032), (.17, .165, .055)][kd]; FMC.append(np.tile(np.r_[np.array(c)*fr_.uniform(.8, 1.2), 1.], (35, 1))); FM.add(lift(p, .14), [[a*7+b, a*7+b+1, a*7+b+8, a*7+b+7] for a in range(4) for b in range(6)])
        q = [o+ua*28.4*a+va*19.4*b for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for a, b in zip(q, q[1:]+q[:1]):           # 밭담: 검은 돌을 쌓은 낮은 담
            e = lift(along([a, b], 9.), 0); n = (b-a)/np.hypot(*(b-a)); n = np.array([-n[1], n[0], 0])*.32; m = len(e); hh = fr_.uniform(1.0, 1.5, m)[:, None]*[0, 0, 1]; k = np.arange(m-1)[:, None]; WL.add(np.vstack([e-n-[0, 0, .3], e-n*.7+hh, e+n*.7+hh, e+n-[0, 0, .3]]), np.vstack([k+[1, 0, m, m+1], k+[m+1, m, 2*m, 2*m+1], k+[2*m+1, 2*m, 3*m, 3*m+1]]))
            if fr_.rand() < (.40 if kd == 0 else .12): TR += [(x, y, z-.1, fr_.uniform(5., 8.5), fr_.rand()*6.28, fr_.randint(3)) for x, y, z in lift(along([a, b], fr_.uniform(6, 9))+fr_.normal(0, .4, 2), 0)]          # 바람을 막는 나무
        if kd == 0: gx_, gy_ = np.meshgrid(np.arange(-25, 26, 5.5), np.arange(-15, 16, 6.)); p = o+gx_.ravel()[:, None]*ua+gy_.ravel()[:, None]*va+fr_.normal(0, .35, (gx_.size, 2)); CIT += [(x, y, z-.1, fr_.uniform(2.4, 3.3), fr_.rand()*6.28, 0) for x, y, z in lift(p[fr_.rand(len(p)) < .93], 0)]
for p in T.lines('road'):          # 길가 나무
    if np.hypot(*(p-[60, 250]).T).min() > 750: continue
    q = along(p, 15.); d = np.gradient(q, axis=0); d /= np.maximum(np.hypot(*d.T), 1e-6)[:, None]
    for s_ in (-1, 1):
        e = q+np.c_[-d[:, 1], d[:, 0]]*s_*6.2; k = clear(e, 3.) & (np.abs(e[:, 0]-100) < 1080) & (fr_.rand(len(e)) < .7); TR += [(x, y, z-.1, fr_.uniform(5.5, 8.), fr_.rand()*6.28, fr_.randint(3)) for x, y, z in (lift(e[k], 0) if k.any() else [])]
CIT = np.array(CIT); FMV, FMF = FM.out(); FMC = np.vstack(FMC); FMF = upward(FMV, tri(FMV, FMF)[1])[1]; WLV, WLF = WL.out(); mat('Stone', (.055, .052, .048), .95); mesh('Fields', FMV, FMF, 'Ground', FMC[:, :3], to=AROUND); mesh('FieldWalls', WLV, WLF, 'Stone', to=AROUND); log('fields', len(FMC)//35, 'walls', len(WLF), 'citrus', len(CIT))
TR = np.array(TR); log('plants', len(TR), len(PL), len(SHB), len(TU))
def leafcol(n, V, A): z = V[:, 2:3]; g = {'Pi': (.030, .055, .020), 'Pa': (.075, .115, .030), 'Bu': (.050, .085, .022), 'Ci': (.040, .080, .022), 'Tu': (.20, .21, .065)}[n[:2]]; c = np.array(g)*(.55+.9*np.clip(z, 0, 1)); c = np.where(A[:, None] < .3, np.array([.11, .085, .065]), c); return np.where((A[:, None] > .3) & (A[:, None] < .7), np.array([.17, .12, .07])*(.7+.5*z), c)
SRC = coll('Sources'); SRC.hide_render = SRC.hide_viewport = True; SRCM = {n: mesh(n, V, F, 'Leaf', leafcol(n, V, A), to=SRC).data for n, (V, F, A) in PLANT.items()}
def plant(name, L, to, rng):
    for i, (x, y, z, s, a, k) in enumerate(L):
        if hypot(x+20, y+20) < rng: o = bpy.data.objects.new(f'{name}{i}', SRCM[f'{name}{int(k)}']); o.location = (x, y, z); o.scale = (s,)*3; o.rotation_euler = (0, 0, a); to.objects.link(o)
plant('PineA', TR, MODEL, 210); 
def scatter(name, L, src):          # 먼 나무는 네모 하나에 한 그루씩 세운다 (Blender의 면 인스턴스)
    x, y, z, s, a = np.asarray(L)[:, :5].T; c, d = np.cos(a)*s/2, np.sin(a)*s/2; P = np.stack([np.c_[x+c*i-d*j, y+d*i+c*j, z] for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1).reshape(-1, 3); g = mesh(name, P, np.arange(len(P)).reshape(-1, 4), 'Leaf', to=AROUND); g.instance_type = 'FACES'; g.use_instance_faces_scale = True; g.show_instancer_for_render = g.show_instancer_for_viewport = False; o = bpy.data.objects.new(name+'Plant', SRCM[src]); o.parent = g; AROUND.objects.link(o)
FT = TR[np.hypot(TR[:, 0]+20, TR[:, 1]+20) >= 210]; [scatter(f'FarPine{k}', FT[FT[:, 5] == k], f'PineB{k}') for k in range(3)]; scatter('Citrus', CIT, 'CitrusB0'); plant('PalmA', PL, MODEL, 210); plant('BushA', SHB, MODEL, 210); plant('TuftA', TU[::4], MODEL, 160)

# ── 9. 화면(web)에 넘기는 자료: 높이 지도, 물가까지의 거리, 물보라 자리, 식기 전 용암의 기둥 칸, 심은 자리, 먼 땅과 건물
def smap(d, lim): return np.clip(np.round(128+d/lim*127), 0, 255).astype(np.uint8)
def jfa(mask, h):
    ny, nx = mask.shape; iy, ix = np.where(mask, np.arange(ny)[:, None], -9999), np.where(mask, np.arange(nx)[None], -9999); Yy, Xx = np.mgrid[0:ny, 0:nx]; best = (iy-Yy)**2.+(ix-Xx)**2.; st = 512
    while st >= 1:
        for a in (-st, 0, st):
            for b in (-st, 0, st):
                if a == b == 0 or abs(a) >= ny or abs(b) >= nx: continue
                y0, y1, x0, x1 = max(0, a), ny+min(0, a), max(0, b), nx+min(0, b); s = (slice(y0-a, y1-a), slice(x0-b, x1-b)); t = (slice(y0, y1), slice(x0, x1)); d = (iy[s]-Yy[t])**2.+(ix[s]-Xx[t])**2.; m = d < best[t]; best[t] = np.where(m, d, best[t]); iy[t] = np.where(m, iy[s], iy[t]); ix[t] = np.where(m, ix[s], ix[t])
        st //= 2
    return np.sqrt(best)*h
wet = HM < .15; SDN = np.where(wet, -jfa(~wet, HS), jfa(wet, HS)); fx, fy = np.meshgrid(-1000+(np.arange(276)+.5)*8, -600+(np.arange(251)+.5)*8); SDF = T.SDW(fx, fy)
WAVE = np.array([.26, .966])              # 너울이 가는 방향(남남서에서 북북동으로). web/src/look.js와 같은 값
SITE = []; gy_, gx_ = np.gradient(SDN, HS); j, i = np.where((SDN > -1.2) & (SDN < -.4)); o = r.permutation(len(j))
for q in o:
    x, y = gx[i[q]], gy[j[q]]; n = np.array([gx_[j[q], i[q]], gy_[j[q], i[q]]]); n /= max(1e-6, np.hypot(*n))
    if x < -190 or x > 190 or y > 90 or any((x-a[0])**2+(y-a[1])**2 < 3.4**2 for a in SITE): continue
    t = np.arange(2, 70, 1.); open_ = 0
    for da in (-.45, 0, .45):
        d = np.array([WAVE[0]*cos(da)-WAVE[1]*sin(da), WAVE[0]*sin(da)+WAVE[1]*cos(da)]); a, b = ((x-d[0]*t-HX0)/HS).astype(int), ((y-d[1]*t-HY0)/HS).astype(int); ok = (a >= 0) & (a < HW) & (b >= 0) & (b < HH); hit = ok & (HM[np.clip(b, 0, HH-1), np.clip(a, 0, HW-1)] > 1.2); open_ += (t[hit.argmax()] if hit.any() else 70)/70/3
    a, b = ((x+n[0]*np.arange(1, 7)-HX0)/HS).astype(int), ((y+n[1]*np.arange(1, 7)-HY0)/HS).astype(int); hh = HM[np.clip(b, 0, HH-1), np.clip(a, 0, HW-1)].max(); face = max(0, n@WAVE)
    SITE.append((x, y, -n[0], -n[1], hh, open_*(.35+.65*face), 0))
for x, y, nx_, ny_, hh, e in [(-30, -47, .2, -.98, 16, 1.6), (-34, -51, .55, -.83, 16, 1.25), (-66, -22, 0, -1, 14, 1.15), (6, -88, .3, -.95, 17, 1.), (-52, -30, -.6, -.8, 13, .8), (-79, -42, .5, -.86, 9, .8)]: SITE.append((x, y, nx_, ny_, hh, e, 1))          # 파도가 몰려 솟구치는 안쪽 홈(사진)
SITE = np.array(SITE, np.float32); log('spray sites', len(SITE), 'strong', int((SITE[:, 5] > .5).sum()))
PX, PF, PI = [], [], []          # 용암 장면: 칸마다 중심, 지금의 높이, 각 수
for i in POLY:
    if -78 < cx[i] < 34 and -124 < cy[i] < -34 and sh[i] < 1.5 and -1 not in NB[i]:
        h = top[i] if top[i] > -50 else -7; PF.append((cx[i], cy[i], h, len(POLY[i]))); PX.append(POLY[i])
bl, sc_ = [], {}
def put(n, a): a = np.ascontiguousarray(a); sc_[n] = [a.dtype.str[1:].replace('i1', 'i1'), sum(map(len, bl)), a.size]; b = a.tobytes(); bl.append(b+b'\0'*(-len(b) % 4))
def putmesh(n, V, F, N, M=None, s=None):
    V, F = tri(V, F); o = V.min(0); s = s or float(np.ptp(V, axis=0).max())/65535; put(n+'.p', np.round((V-o)/s).astype(np.uint16)); put(n+'.i', F.astype(np.uint32)); sc_[n] = dict(o=o.tolist(), s=s)
    if N is not None: put(n+'.n', np.round(N*127).astype(np.int8))
    if M is not None: put(n+'.m', np.round(np.clip(M, 0, 1)*255).astype(np.uint8))
put('hm', np.round((HM+6)*7.5).astype(np.uint8)); put('sdn', smap(SDN, 40)); put('sdf', smap(SDF, 400)); put('site', SITE); put('cell', np.array(PF, np.float32)); put('cellp', np.round(np.vstack(PX)*1000).astype(np.int16))
hx, hy = np.meshgrid(np.arange(-1000, 1201, 10.), np.arange(-600, 1401, 10.)); put('height', np.round(np.maximum(height(hx, hy), 0)*100).astype(np.uint16))
for n, L in (('trees', TR), ('palms', PL), ('citrus', CIT), ('bushes', SHB), ('tufts', TU)): put(n, L.astype(np.float32))
for i in (1, 2, 3): putmesh(f'g{i}', *G[i], GC[i][1], GC[i][2])
putmesh('house', HV, HF, None); put('house.c', np.round(HC*255).astype(np.uint8)); putmesh('road', *ROADM, None); putmesh('field', FMV, FMF, None); put('field.c', np.round(FMC*255).astype(np.uint8)); putmesh('wall', *tri(WLV, WLF), None); sc_['deckz'] = DECKZ
js = json.dumps(sc_, separators=(',', ':')).encode(); js += b' '*(-(len(js)+4) % 4); os.makedirs(f'{HERE}/web/src', exist_ok=True); w_ = f'{OUT if PV else HERE+"/web/src"}/scene.bin.gz'; open(w_, 'wb').write(gzip.compress(np.uint32(len(js)).tobytes()+js+b''.join(bl), 9, mtime=0)); log('scene.bin.gz', os.path.getsize(w_))

# ── 10. 내보내기. glb는 자리를 16비트로 줄여(KHR_mesh_quantization) 직접 쓴다
def glb(path):
    J = dict(asset=dict(version='2.0', generator='jusangjeolli.py', copyright='shape data: (c) OpenStreetMap contributors (ODbL), Copernicus WorldDEM-30'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='Jusangjeolli', children=[])], meshes=[], materials=[], accessors=[], bufferViews=[]); B = []
    def acc(a, ty, ct, tgt, norm=False, mm=False):
        b = a.tobytes(); b += b'\0'*(-len(b) % 4); J['bufferViews'].append(dict(buffer=0, byteOffset=sum(map(len, B)), byteLength=len(b), target=tgt, **({'byteStride': len(a.tobytes())//len(a)} if tgt == 34962 else {}))); B.append(b); d = dict(bufferView=len(J['bufferViews'])-1, componentType=ct, count=len(a) if ty != 'SCALAR' else a.size, type=ty)
        if norm: d['normalized'] = True
        if mm: d['min'], d['max'] = a[:, :3].min(0).tolist(), a[:, :3].max(0).tolist()
        J['accessors'].append(d); return len(J['accessors'])-1
    mats = {}
    def m_(n, col=(1, 1, 1), ro=.9, two=False): mats[n] = len(J['materials']); J['materials'].append(dict(name=n, doubleSided=two, pbrMetallicRoughness=dict(baseColorFactor=[*col, 1], metallicFactor=0, roughnessFactor=ro)))
    m_('Basalt'); m_('Clinker'); m_('Ground'); m_('Leaf', two=True); m_('Paving', (.30, .29, .27)); m_('Timber', (.24, .135, .07), .75); m_('Sea', (.02, .10, .14), .15)
    def me(n, V, F, mt, N=None, C_=None, D_=None):          # 화면은 z가 위인 좌표를 y가 위인 좌표로 돌려 쓴다
        V, F = tri(np.asarray(V, float), np.asarray(F)); F, N = F.copy(), None if N is None else np.array(N, float); outward.turn([(V, F, N)]); u = np.unique(F); V2 = np.c_[V[:, 0], V[:, 2], -V[:, 1]]; o = V2.min(0); s = float(np.ptp(V2, axis=0).max()) or 1; q = np.zeros((len(V), 4), np.uint16); q[:, :3] = np.round((V2-o)/s*65535); at = dict(POSITION=acc(q, 'VEC3', 5123, 34962, True, True))
        if N is not None: k = np.zeros((len(V), 4), np.int8); k[:, :3] = np.round(np.c_[N[:, 0], N[:, 2], -N[:, 1]]*127); at['NORMAL'] = acc(k, 'VEC3', 5120, 34962, True)
        if C_ is not None: k = np.full((len(V), 4), 255, np.uint8); k[:, :3] = np.round(np.clip(C_, 0, 1)*255); at['COLOR_0'] = acc(k, 'VEC4', 5121, 34962, True)
        if D_ is not None: at['_DAT'] = acc(np.round(np.clip(D_, 0, 1)*255).astype(np.uint8), 'VEC4', 5121, 34962, True)
        J['meshes'].append(dict(name=n, primitives=[dict(attributes=at, indices=acc(F.astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), material=mats[mt])])); return len(J['meshes'])-1, o.tolist(), s
    def node(n, m, o, s, **k): J['nodes'][0]['children'].append(len(J['nodes'])); J['nodes'].append(dict(name=n, mesh=m, translation=o, scale=[s]*3, **k))
    split = lambda V, F: (V[F].reshape(-1, 3), np.arange(F.size).reshape(-1, 3))
    node('Columns', *me('Columns', CV, CF, 'Basalt', None, CC, np.c_[CA[:, 0], CAO, CA[:, 2], CA[:, 1]])); node('Clinker', *me('Clinker', RV, RF, 'Clinker', RN, RC, RM)); node('Terrain', *me('Terrain', *G[0], 'Ground', GC[0][1], GC[0][0], GC[0][2])); node('Paths', *me('Paths', *PATHM, 'Paving', np.tile([0, 0, 1.], (len(PATHM[0]), 1))))
    V, F = tri(DV, DF); q, f = split(V, F); fn = np.cross(q[1::3]-q[0::3], q[2::3]-q[0::3]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-9)[:, None]; k = np.repeat(fn, 3, 0); u, i = np.unique(np.round(np.c_[q, k], 4), axis=0, return_inverse=True); node('Deck', *me('Deck', u[:, :3], i.reshape(-1, 3), 'Timber', u[:, 3:]))
    node('Sea', *me('Sea', np.array([(-200, -200, 0), (200, -200, 0), (200, 110, 0), (-200, 110, 0.)]), np.array([[0, 1, 2, 3]]), 'Sea', np.tile([0, 0, 1.], (4, 1))))
    MI = {}
    for n, (V, F, A) in PLANT.items(): c = V-np.array([0, 0, .45]); N = c/np.maximum(np.linalg.norm(c, axis=1), 1e-6)[:, None]+[0, 0, .25]; MI[n] = me(n, V, F, 'Leaf', N/np.linalg.norm(N, axis=1)[:, None], leafcol(n, V, A), np.c_[A, np.clip(V[:, 2], 0, 1), 0*A, 0*A])
    for n, L, rg in (('PineA', TR, 210), ('PalmA', PL, 210), ('BushB', SHB, 210), ('TuftB', TU[::4], 160)):
        for i, (x, y, z, s, a, k) in enumerate(L):
            if hypot(x+20, y+20) < rg: m, o, q = MI[f'{n}{int(k)}']; o = np.array(o)*s; node(f'{n}{i}', m, [float(x+o[0]*cos(a)+o[2]*sin(a)), float(z+o[1]), float(-y-o[0]*sin(a)+o[2]*cos(a))], float(s*q), rotation=[0, sin(a/2), 0, cos(a/2)])
    for m, o, q in MI.values(): J['meshes'][m]['extras'] = dict(o=o, s=q)          # 화면이 자리마다 심을 때 쓰는 원본의 기준점
    J['buffers'] = [dict(byteLength=sum(map(len, B)))]; js = json.dumps(J, separators=(',', ':')).encode(); js += b' '*(-len(js) % 4); bn = b''.join(B); u4 = lambda *a: np.array(a, np.uint32).tobytes(); open(path, 'wb').write(b'glTF'+u4(2, 28+len(js)+len(bn), len(js))+b'JSON'+js+u4(len(bn))+b'BIN\0'+bn); log(os.path.basename(path), os.path.getsize(path))
glb(f'{OUT}/jusangjeolli.glb')
if not PV:
    n = 90; g = np.linspace(-1, 1, n)
    mesh('Sea', np.array([(-6e4, -6e4, 0), (6e4, -6e4, 0), (6e4, 6e4, 0), (-6e4, 6e4, 0.)]), np.array([[0, 1, 2, 3]]), 'Sea', to=AROUND); nt = MAT['Sea'].node_tree; b = nt.nodes['Principled BSDF']; ge, t, d = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump'); t.inputs['Scale'].default_value = .16; t.inputs['Detail'].default_value = 7; d.inputs['Strength'].default_value = .5; d.inputs['Distance'].default_value = 1.; nt.links.new(ge.outputs['Position'], t.inputs['Vector']); nt.links.new(t.outputs[0], d.inputs['Height']); nt.links.new(d.outputs[0], b.inputs['Normal'])
    slab = mesh('SeaSlab', np.array([(-200, -200, 0), (200, -200, 0), (200, 110, 0), (-200, 110, 0.)]), np.array([[0, 1, 2, 3]]), 'Sea')
    SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .58, .80, 1); l = bpy.data.lights.new('Sun', 'SUN'); l.energy = 4; l.angle = .009; l.color = (1, .94, .86); o = bpy.data.objects.new('Sun', l); o.rotation_euler = (.85, .1, -.6); AROUND.objects.link(o)
    for n, p, t, f in (('Deck', (-13, -74, 21.6), (-48, -58, 11), 26), ('Air', (-60, -260, 120), (-40, -50, 5), 40), ('Hallasan', (-90, -420, 26), (-20, 0, 38), 32)): c = bpy.data.cameras.new(n); c.lens = f; c.clip_end = 1e5; o = bpy.data.objects.new('Cam'+n, c); o.location = p; o.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); AROUND.objects.link(o); SC.camera = SC.camera or o
    for a in ('Columns', 'Clinker'): bpy.data.objects[a].select_set(False)
    AROUND.hide_viewport = True; bpy.context.view_layer.update()
    def pick(o): return o.name in MODEL.objects and not o.name.startswith('TuftA')
    for o in bpy.context.view_layer.objects: o.select_set(pick(o))
    outward.fix(); bpy.ops.wm.usd_export(filepath=f'{OUT}/jusangjeolli.usdz', selected_objects_only=True, export_animation=False, use_instancing=True, export_materials=True, export_normals=False, export_uvmaps=False, export_subdivision='IGNORE', generate_preview_surface=True, export_lights=False, export_cameras=False, convert_world_material=False); AROUND.hide_viewport = False
    if len(RF) > 98000:              # .blend는 덩어리 용암의 면을 줄여 담는다. 색은 가장 가까운 원래 점에서 옮긴다
        from mathutils.kdtree import KDTree
        V, F = simplify(RV, RF, 98000); t = KDTree(len(RV)); [t.insert(p, i) for i, p in enumerate(RV)]; t.balance(); i = np.array([t.find(p)[1] for p in V]); o = bpy.data.objects['Clinker']; m = o.data; o.name = 'old'; mesh('Clinker', V, F, 'Clinker', RC[i], smooth=True); bpy.data.objects.remove(o); bpy.data.meshes.remove(m)
    bpy.data.objects.remove(slab); bpy.context.preferences.filepaths.save_version = 0; SC.render.filepath = '//'; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/jusangjeolli.blend', compress=True)
    log('saved', *(f'{e} {os.path.getsize(f"{OUT}/jusangjeolli.{e}")/1e6:.1f}MB' for e in ('glb', 'usdz', 'blend')))
