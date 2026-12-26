"""singijeon.py가 쓰는 도형, 그림(텍스처), 재질. 단위 m, x가 쏘는 쪽, z가 위.
UV는 1이 0.5m다. 나뭇결은 u를 따라 흐르고, 나무의 마구리는 v에 100을 더해 구분한다(웹의 셰이더가 나이테를 그린다)."""
import bpy, os, tempfile, numpy as np
from math import pi, cos, sin
from mathutils import Vector
from mathutils.bvhtree import BVHTree
UV = .5; R = np.random.default_rng(1451); A3 = lambda p: np.array(p, float)
def unit(v): v = A3(v); return v / max(1e-9, np.linalg.norm(v))
def frame(d, up=(0, 0, 1)):
    d = unit(d); up = up if abs(np.dot(d, unit(up))) < .97 else (1, 0, 0); s = unit(np.cross(up, d)); return d, s, np.cross(d, s)

class Part:
    """면을 모아 하나의 메시로 만든다. 면은 바깥에서 볼 때 반시계 방향. c는 꼭짓점의 밝기(가려진 곳과 마디를 어둡게)"""
    def __init__(s, name): s.n = name; s.v, s.f, s.uv, s.c, s.m, s.sm = [], [], [], [], [], []; s.fn = None
    def add(s, m, V, F, uv, c=1., smooth=True):
        V = np.asarray(V, float).reshape(-1, 3); k = len(s.v); n = len(V)
        if s.fn is not None: V = s.fn(V)
        s.v += V.tolist(); s.uv += np.asarray(uv, float).reshape(-1, 2).tolist(); s.c += (np.full(n, c) if np.isscalar(c) else np.asarray(c, float)).tolist(); s.f += [[i + k for i in q] for q in F]; s.m += [m] * len(F); s.sm += [smooth] * len(F); return s
    def timber(s, m, a, b, w, h, bev=.004, w1=None, h1=None, up=(0, 0, 1), step=.09, tone=None, wob=.0):
        """모서리를 죽인 각재. a에서 b까지, w는 옆 너비, h는 위아래 두께. w1, h1은 끝에서의 크기"""
        a, b = A3(a), A3(b); d, u, t = frame(b - a, up); L = np.linalg.norm(b - a); w1, h1 = w1 or w, h1 or h; tone = tone or R.uniform(.82, 1.08); o = R.uniform(0, 9, 2); bv = min(bev, w * .3, h * .3)
        xs = [0, bv] + list(np.linspace(bv, L - bv, max(2, int(L / step) + 1))[1:-1]) + [L - bv, L]; V, U, prof = [], [], None
        for i, x in enumerate(xs):
            k = x / L; W, H = (w + (w1 - w) * k) / 2, (h + (h1 - h) * k) / 2; e = bv if i in (0, len(xs) - 1) else 0
            q = [(-W + bv, -H + e), (W - bv, -H + e), (W - e, -H + bv), (W - e, H - bv), (W - bv, H - e), (-W + bv, H - e), (-W + e, H - bv), (-W + e, -H + bv)]; j = wob * np.array([sin(x * 3.1 + o[0]), cos(x * 2.3 + o[1])])
            per = 0; q.append(q[0])
            for l, (y, z) in enumerate(q):
                if l: per += np.hypot(y - q[l - 1][0], z - q[l - 1][1])
                V.append(a + d * x + u * (y + j[0]) + t * (z + j[1])); U.append((x / UV + o[0], per / UV + o[1]))
        n = 9; s.add(m, V, [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(len(xs) - 1) for j in range(8)], U, tone)
        c = R.uniform(-.6, .6, 2) * [w, h]
        for i, dr in ((0, -1), (len(xs) - 1, 1)):
            Q = A3(V[i * n:i * n + 8]); C = Q.mean(0); loc = [((q - C) @ u + c[0], (q - C) @ t + c[1]) for q in Q]; s.add(m, Q, [list(range(8))[::-1] if dr < 0 else list(range(8))], [(y / UV + 50, z / UV + 100) for y, z in loc], tone * .92)
        return s
    def plate(s, m, c, nrm, along, l, w, th=.004): c = A3(c); n = unit(nrm); a = unit(along); return s.timber(m, c - a * l / 2 + n * th / 2, c + a * l / 2 + n * th / 2, w, th, th * .4, up=n, step=9)
    def nail(s, c, nrm, r=.006, h=.004, m='Iron'): return s.lathe(m, c, nrm, [(0, r), (h * .55, r * .82), (h * .92, r * .42), (h, 0)], 8)
    def lathe(s, m, o, axis, prof, n=24, up=(0, 0, 1), c=1., a0=0., a1=2 * pi, uo=None, flat=False):
        """(축을 따라간 거리, 반지름) 옆모습을 돌린다. 축 쪽으로 늘어놓으면 겉이 바깥을 본다. a0, a1로 일부만 돌릴 수 있다"""
        o = A3(o); d, u, t = frame(axis, up); P = A3(prof); uo = R.uniform(0, 9, 2) if uo is None else uo; rm = max(P[:, 1].max(), 1e-4); ln = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; V, U, C = [], [], []; cc = np.full(len(P), c) if np.isscalar(c) else A3(c)
        for (x, r), l, k in zip(P, ln, cc):
            for i in range(n + 1): g = a0 + (a1 - a0) * i / n; V.append(o + d * x + (u * cos(g) + t * sin(g)) * r); U.append((l / UV + uo[0], (g - a0) * rm / UV + uo[1])); C.append(k)
        w = n + 1; return s.add(m, V, [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(len(P) - 1) for i in range(n)], U, C, not flat)
    def tube(s, m, P, r, n=6, c=1., cap=True):
        """점을 따라가는 끈. v는 둘레를 0~1로 잰 값이라 꼬임을 셰이더가 그린다"""
        P = A3(P); r = np.full(len(P), r) if np.isscalar(r) else A3(r); T = np.gradient(P, axis=0); d, u, t = frame(T[0]); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; V, U = [], []; o = R.uniform(0, 9)
        for p, q, x, e in zip(P, T, l, r):
            q = unit(q); u = unit(u - q * (u @ q)); t = np.cross(q, u)
            for i in range(n + 1): g = i / n * 2 * pi; V.append(p + (u * cos(g) + t * sin(g)) * e); U.append((x / UV + o, i / n))
        w = n + 1; s.add(m, V, [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(len(P) - 1) for i in range(n)], U, c)
        if cap:
            for j, f in ((0, 1), (len(P) - 1, 0)): Q = V[j * w:j * w + n]; s.add(m, Q, [list(range(n))[::-1] if f else list(range(n))], [(o, i / n) for i in range(n)], c)
        return s
    def sheet(s, m, G, uv, c=1.):
        a, b = len(G), len(G[0]); return s.add(m, [q for r in G for q in r], [[i * b + j, (i + 1) * b + j, (i + 1) * b + j + 1, i * b + j + 1] for i in range(a - 1) for j in range(b - 1)], [q for r in uv for q in r], c)
    def arc(s, m, y, r0, r1, w, a0, a1, n=10, bev=.004, tone=None):
        """바퀴 테의 한 토막. 바퀴 축은 y"""
        tone = tone or R.uniform(.85, 1.06); o = R.uniform(0, 9, 2); W = w / 2; q = [(r0, -W + bev), (r0 + bev, -W), (r1 - bev, -W), (r1, -W + bev), (r1, W - bev), (r1 - bev, W), (r0 + bev, W), (r0, W - bev), (r0, -W + bev)]; V, U = [], []; rm = (r0 + r1) / 2
        for i in range(n + 1):
            g = a0 + (a1 - a0) * i / n; per = 0
            for l, (r, x) in enumerate(q):
                if l: per += np.hypot(r - q[l - 1][0], x - q[l - 1][1])
                V.append((r * sin(g), y + x, r * cos(g))); U.append((g * rm / UV + o[0], per / UV + o[1]))
        s.add(m, V, [[i * 9 + j, i * 9 + j + 1, (i + 1) * 9 + j + 1, (i + 1) * 9 + j][::-1] for i in range(n) for j in range(8)], U, tone)
        for i, f in ((0, 0), (n, 1)): s.add(m, V[i * 9:i * 9 + 8], [list(range(8))[::-1] if f else list(range(8))], [(r / UV + 50, x / UV + 100) for r, x in q[:8]], tone * .8)
        return s
    def shift(s, d): s.v = (A3(s.v) + d).tolist(); return s
    def shade(s, others=(), rays=26, far=.35, floor=None):
        """가려진 정도를 재어 꼭짓점을 어둡게 한다"""
        V, F, P = [], [], []
        for p in (s, *others): k = len(V); V += p.v; F += [[i + k for i in q] for q in p.f]
        if floor is not None: k = len(V); V += [(-9, -9, floor), (9, -9, floor), (9, 9, floor), (-9, 9, floor)]; F.append([k, k + 1, k + 2, k + 3])
        T = BVHTree.FromPolygons(V, F); va = A3(s.v); N = np.zeros_like(va)
        for q in s.f: a, b, c = va[q[0]], va[q[1]], va[q[2]]; n = np.cross(b - a, c - a); N[q] += n
        N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; g = np.arange(rays) + .5; ph = np.arccos(1 - 2 * g / rays); th = pi * (1 + 5 ** .5) * g; D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1); C = A3(s.c)
        for i, (p, n) in enumerate(zip(va, N)):
            w = D @ n; h = 0.; t = 0.
            for d, k in zip(D, w):
                if k <= .05: continue
                t += k; r = T.ray_cast(Vector(p + n * .0012), Vector(d), far)
                if r[0] is not None: h += k * (1 - r[3] / far) ** .7
            C[i] *= 1 - .82 * h / max(t, 1e-6)
        s.c = C.tolist(); return s
    def done(s, col, parent=None, loc=(0, 0, 0), angle=.7):
        me = bpy.data.meshes.new(s.n); me.from_pydata(s.v, [], s.f); names = list(dict.fromkeys(s.m)); ix = {n: i for i, n in enumerate(names)}
        for n in names: me.materials.append(mat(n))
        me.polygons.foreach_set('material_index', [ix[n] for n in s.m]); me.polygons.foreach_set('use_smooth', s.sm); vi = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', A3(s.uv)[vi].ravel()); c = np.clip(A3(s.c), 0, 1.3) / 1.3
        a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.stack([c, c, c, np.ones_like(c)], 1).ravel()); me.set_sharp_from_angle(angle=angle); me.validate(); return place(s.n, me, col, parent, loc)
def place(n, me, col, parent=None, loc=(0, 0, 0), rot=None):
    o = bpy.data.objects.new(n, me); o.location = loc; col.objects.link(o); o.parent = parent
    if rot is not None: o.rotation_euler = rot
    return o

# ── 이어 붙여도 이음매가 없는 그림. 웹페이지는 쓰지 않고 셰이더로 새로 그린다
N = 1024 if os.environ.get('FAST') != '1' else 256; TMP = tempfile.mkdtemp()
def noise(fx, fy, oct=5, seed=0, gain=.55):
    r = np.random.default_rng(seed); out = np.zeros((N, N)); a = 1; X = np.arange(N) / N
    for o in range(oct):
        gx, gy = max(1, int(fx * 2 ** o)), max(1, int(fy * 2 ** o)); g = r.random((min(gy, N), min(gx, N))); gy, gx = g.shape; x, y = X * gx, X * gy; i, j = x.astype(int), y.astype(int); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); i1, j1 = (i + 1) % gx, (j + 1) % gy
        out += a * ((g[np.ix_(j, i)] * (1 - u) + g[np.ix_(j, i1)] * u) * (1 - v)[:, None] + (g[np.ix_(j1, i)] * (1 - u) + g[np.ix_(j1, i1)] * u) * v[:, None]); a *= gain
    return (out - out.min()) / (out.max() - out.min())
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mixc = lambda a, b, k: A3(a) * (1 - k[..., None]) + A3(b) * k[..., None]
def img(n, a, data=False):
    a = np.clip(a, 0, 1); a = a if data else np.where(a < .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055); im = bpy.data.images.new(n, N, N, alpha=False)
    if data: im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([a, np.ones((N, N, 1))], 2)[::-1].astype('f4').ravel()); im.filepath_raw = f'{TMP}/{n}.png'; im.file_format = 'PNG'; im.save(); im.pack(); im.filepath_raw = im.filepath = f'//{n}.png'; return im
def normal(h, k): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k * N / 1024; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k * N / 1024; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([.5 - gx / l / 2, .5 + gy / l / 2, .5 + .5 / l], -1)
def paint(n):
    """재질마다 색, 거칠기, 요철"""
    V, U = np.meshgrid(np.arange(N) / N, np.arange(N) / N, indexing='ij')
    if n == 'Wood': g = noise(3, 90, 4, 1); f = noise(8, 300, 3, 2); w = noise(2, 5, 4, 3); c = mixc((.20, .118, .058), (.40, .265, .145), ss(.2, .8, g * .7 + w * .3)) * (.78 + .42 * f)[..., None]; crack = ss(.80, .9, noise(4, 120, 2, 4)); c *= (1 - .6 * crack)[..., None]; return c, .72 + .15 * f, g * .4 + f * .4 - crack, 3, 0
    if n == 'Iron': g = noise(24, 24, 4, 5); w = noise(6, 6, 5, 6); c = mixc((.050, .046, .044), (.105, .092, .082), g); c = mixc((0, 0, 0), (1, 1, 1), ss(9, 10, g)) * 0 + c + ss(.58, .8, w)[..., None] * A3((.085, .032, .010)); return c, .48 + .3 * w, g, 2.2, .85
    if n == 'Steel': g = noise(40, 8, 4, 7); return mixc((.17, .165, .16), (.33, .32, .31), g), .32 + .2 * g, g, .8, .95
    if n in ('Paper', 'PaperCut'): f = noise(18, 60, 4, 8); w = noise(5, 5, 4, 9); c = mixc((.50, .41, .27), (.66, .57, .41), f * .5 + w * .5); return c * (.9 + .2 * noise(200, 260, 2, 10))[..., None], .82 + .1 * f, f, 1.6, 0
    if n == 'Bamboo': g = noise(2, 160, 4, 11); w = noise(4, 6, 4, 12); return mixc((.42, .27, .085), (.62, .455, .19), g * .5 + w * .5), .38 + .2 * g, g, 1.2, 0
    if n == 'Feather': k = .5 + .5 * np.sin((U * 260 + V * 700) * 2 * pi / 10); w = noise(6, 4, 4, 13); return mixc((.17, .115, .07), (.42, .32, .22), w * .7 + k * .3), .7 + 0 * k, k, 1, 0
    if n == 'Rope': k = .5 + .5 * np.sin((U * 128 + V * 2) * 2 * pi); w = noise(20, 20, 3, 14); return mixc((.25, .175, .095), (.52, .41, .255), k * .7 + w * .3), .85 + 0 * k, k, 3, 0
    if n == 'Powder': g = noise(120, 120, 3, 15); return mixc((.018, .016, .015), (.058, .053, .050), g), .92 + 0 * g, g, 2.4, 0
    k = .5 + .25 * np.sin(U * 2 * pi * 256) + .25 * np.sin(V * 2 * pi * 256); w = noise(5, 5, 4, 16); return mixc((.50, .44, .33), (.68, .62, .49), w) * (.88 + .14 * k)[..., None], .9 + 0 * k, k, 1.5, 0      # Cloth
def mat(n):
    if n in bpy.data.materials: return bpy.data.materials[n]
    m = bpy.data.materials.new(n); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; m.use_backface_culling = False; c, r, h, k, me = paint(n); r = np.broadcast_to(r, (N, N)); orm = np.stack([np.ones((N, N)), r, np.full((N, N), me)], -1)
    ic, io, ino = (T.nodes.new('ShaderNodeTexImage') for _ in range(3)); ic.image = img(n + '_color', c * 1.3); io.image = img(n + '_orm', orm, True); ino.image = img(n + '_normal', normal(h, k), True); vc = T.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; mx = T.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    T.links.new(ic.outputs[0], mx.inputs[6]); T.links.new(vc.outputs[0], mx.inputs[7]); T.links.new(mx.outputs[2], b.inputs['Base Color']); sp = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(io.outputs[0], sp.inputs[0]); T.links.new(sp.outputs[1], b.inputs['Roughness']); T.links.new(sp.outputs[2], b.inputs['Metallic']); nm = T.nodes.new('ShaderNodeNormalMap'); T.links.new(ino.outputs[0], nm.inputs[1]); T.links.new(nm.outputs[0], b.inputs['Normal']); return m
