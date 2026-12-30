"""성덕대왕신종을 glb, usdz, blend로 내보낸다. bpy 4.5, numpy, Pillow와 C 컴파일러(cc)가 필요하다.
   python3 divine_bell.py    (EXPORT=0이면 내보내지 않음, SHOT=파일이면 한 장 그려 봄)
웹페이지와 같은 조각(web/src/bell.bin.gz)을 읽는다. 돋을새김은 성긴 그물에 두고 자잘한 새김은 법선 그림으로, 녹과 닳은 자리는 색 그림으로 굽는다. 조각은 sculpt.py가 만든다."""
import bpy, gzip, json, math, os, struct, tempfile
import numpy as np
from PIL import Image
from mathutils import Vector
import bell
from forge import slim, raster, unit, ss, lerp
import sys; sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
OUT = os.path.dirname(os.path.abspath(__file__)); NAME = 'divine_bell'; TMP = tempfile.mkdtemp(); f32 = 'f4'; TAU = 2 * math.pi; TX = -139.
# 부분: (물체 이름, 그림의 너비, 놓이는 면)
PARTS = dict(sangdae=('Band_Upper', 1536, 'wall'), frame=('Frame_Lotus', 1536, 'wall'), fig0=('Apsara_A', 2048, 'wall'), fig1=('Apsara_B', 2048, 'wall'), dangjwa=('Strike_Point', 1024, 'wall'), hadae=('Band_Lower', 2048, 'wall'), ring=('Petal_Ring', 2560, 'ring'), pipe=('Sound_Pipe', 1536, 'pipe'), dragon=('Dragon_Loop', 2048, None))
def load():
    raw = gzip.decompress(open(OUT + '/web/src/bell.bin.gz', 'rb').read()); n = struct.unpack('<I', raw[:4])[0]; H = json.loads(raw[4:4 + n]); o = {}
    def dec(h):
        b = np.frombuffer(raw, 'u1', h['len'], 4 + n + h['at']); k = 0; nv = h['nv']
        def rd(by):
            nonlocal k; z = sum(b[k + i * nv:k + (i + 1) * nv].astype('i8') << (8 * i) for i in range(by)); k += by * nv; return np.cumsum(np.where(z & 1, -(z >> 1) - 1, z >> 1)) % (1 << 8 * by)
        q = np.stack([rd(2) for _ in range(3)], 1); P = q / 65535 * (np.array(h['hi']) - h['lo']) + h['lo']; x, y = rd(2) / 511.5 - 1, rd(2) / 511.5 - 1; z = 1 - abs(x) - abs(y); t = np.maximum(-z, 0); N = unit(np.stack([x - np.sign(x) * t, y - np.sign(y) * t, z], 1)); ao = (rd(1) / 254) ** (1 / .7); cv = (rd(1) / 254 - .5) / .35; m = h['nt'] * 3; c = sum(b[k + i * m:k + (i + 1) * m].astype('i8') << (8 * i) for i in range(3)); T = (np.cumsum(c == 0) - (c == 0) - c).reshape(-1, 3); return dict(P=P, N=N, ao=ao, cv=cv, T=T)
    for h in H['parts']: o[h['name']] = dict(put=h['put'], lod=[dec(l) for l in h['lod']])
    return o, [tuple(x) for x in H['holes']]

# ── 녹과 때. 웹의 bell.js와 같은 짜임
def noise(n, beta, seed): f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None] ** 2; f[0, 0] = 1; r = np.random.default_rng(seed); s = np.fft.irfft2((r.standard_normal(f.shape) + 1j * r.standard_normal(f.shape)) * f ** (-beta / 2) * (f < .17), (n, n)); return ((s - s.mean()) / s.std() * .19 + .5).clip(0, 1).astype(f32)
NZ = [noise(1024, 1.55, 3 + i) for i in range(3)]
def tri(p, w, s, c, o=0): N = NZ[c]; n = 1024; t = lambda u, v: N[(v * s * n).astype('i8') % n, (u * s * n).astype('i8') % n]; p = p + o; return t(p[:, 2], p[:, 1]) * w[:, 0] + t(p[:, 0], p[:, 2]) * w[:, 1] + t(p[:, 0], p[:, 1]) * w[:, 2]
def tex(u, v, c): N = NZ[c]; return N[(v * 1024).astype('i8') % 1024, (u * 1024).astype('i8') % 1024]
rgb = lambda *c: np.array(c, f32); L3 = lambda a, b, t: a + (b - a) * np.asarray(t, f32)[..., None]
def patina(p, n, ao, cv, inner=False):                                   # 점마다의 색, 거칠기, 금속성
    p = p.astype(f32); w = np.abs(n) ** 4; w /= w.sum(1, keepdims=True); at = p; T = lambda s, c, o=0: tri(p, w, s, c, o); y = p[:, 1]; az = np.arctan2(p[:, 0], p[:, 2]); n0r, n0b = T(.00047, 0), T(.00047, 2); n1r, n1g, n1b = (T(.0021, i, 311) for i in range(3)); p = p + 150 * (np.stack([n1g, n1b, n1r], 1) - .5) + 34 * (np.stack([T(.0083, i, 57) for i in range(3)], 1) - .5); n2r, n2g, n2b = (T(.013, i) for i in range(3)); n3r, n3g, n3b = (T(.11, i) for i in range(3))   # 자리를 조금 흔들어 되풀이가 보이지 않게 한다
    if inner: c = L3(rgb(.115, .108, .090), rgb(.235, .232, .190), tex(az * .35, y * .0034, 0) * .4 + n1g * .35 + n2g * .25) * (.85 + .3 * n2r)[:, None]; return c, .72 + .2 * n2g, np.full(len(p), .08, f32)
    up = ss(1700, 2200, y + (n0r - .5) * 760 + (n1g - .5) * 260 + (n2r - .5) * 90); low = ss(620, 330, y + (n1r - .5) * 220); wash = ss(.47, .80, tex(az * .95 + .31, y * .00009, 1) * .5 + tex(az * 3.1 + n1r * .02, y * .00022 + .4, 2) * .5 + (n1b - .5) * .2) * (y < 2960)
    deep = L3(rgb(.050, .060, .054), rgb(.104, .124, .110), n1r * .42 + n2g * .36 + n3b * .22); deep = L3(deep, rgb(.090, .081, .060), ss(.40, .95, n0b * .7 + n2r * .3) * .55); olive = L3(rgb(.125, .132, .092), rgb(.250, .262, .186), n1g * .40 + n2r * .36 + n3g * .24); mint = L3(rgb(.150, .240, .185), rgb(.285, .425, .335), n2b * .6 + n3r * .4)
    c = L3(deep, olive, up * .80); c = L3(c, rgb(.030, .028, .024), wash * (.34 + .50 * up)); hollow = ss(.86, .42, ao + (n2g - .5) * .24) + ss(-.12, -.75, cv) * .55; high = ss(.10, .75, cv + (n2r - .5) * .35); pale = np.clip(hollow * (.42 + .58 * low + .10 * up) + ss(.50, .95, n1r * .4 + n2r * .6) * .26, 0, 1); c = L3(c, L3(mint, olive * 1.3, up * .8), pale * (.46 + .44 * low))
    worn = high * (.55 + .45 * n1b) * (1 - pale * .6); brown = L3(rgb(.082, .068, .050), rgb(.165, .128, .080), n2g); c = L3(c, brown, worn * .60); crest = ss(2935, 2985, y); c = L3(c, L3(rgb(.036, .038, .030), rgb(.098, .098, .074), n1r * .5 + n2g * .5) * (.40 + .75 * ao)[:, None] + brown * (high * .35)[:, None] + mint * (pale * .10)[:, None], crest * .86); c = c * (.82 + .36 * n3g)[:, None]
    d = np.linalg.norm(np.stack([np.abs(at[:, 0]) - 1111, y - 856, at[:, 2]], 1), axis=1); k = ss(165, 60, d + (n1r - .5) * 60) * (at[:, 0] > 0); c = L3(c, rgb(.190, .142, .084), k * .6); worn = np.maximum(worn, k * .85); r = .50 + .22 * n2g; r = r + (.90 - r) * pale; r = r + (.34 - r) * worn * .75; return c * (.45 + .55 * ao)[:, None], r, (.10 + .62 * worn) * (1 - pale * .8)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055)
def fill(I, m, k=8):
    I = I.copy()
    for _ in range(k):
        S = np.zeros_like(I); c = np.zeros(m.shape, f32)
        for d, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)): mm = np.roll(m, d, a); S += np.roll(I, d, a) * mm[..., None]; c += mm
        g = ~m & (c > 0); I[g] = S[g] / c[g][:, None]; m = m | g
    I[~m] = I[m].mean(0); return I
def image(name, a, q, data=False, k=1.):
    p = f'{TMP}/{name}.jpg'; m = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1'))
    if k != 1: m = m.resize((int(m.width * k), int(m.height * k)), Image.LANCZOS)
    m.save(p, quality=q, subsampling=0 if data else 2); i = bpy.data.images.load(p); i.name = name; i.pack()
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def material(name, col=None, orm=None, nrm=None, flat=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.location = (200, 0)
    if flat: b.inputs['Base Color'].default_value = (*flat[0], 1); b.inputs['Roughness'].default_value = flat[1]; return m
    def node(i, y): t = nt.nodes.new('ShaderNodeTexImage'); t.image = i; t.location = (-700, y); return t
    nt.links.new(node(col, 300).outputs[0], b.inputs['Base Color']); s = nt.nodes.new('ShaderNodeSeparateColor'); s.location = (-300, 0); nt.links.new(node(orm, 0).outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    if nrm: k = nt.nodes.new('ShaderNodeNormalMap'); k.location = (-300, -300); nt.links.new(node(nrm, -300).outputs[0], k.inputs['Color']); nt.links.new(k.outputs[0], b.inputs['Normal'])
    return m
B3 = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
def mesh(name, P, T, N, uv, mat):                                       # uv: 삼각형 귀마다 하나
    ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6; T, uv = T[ok], uv[ok]; use, inv = np.unique(T, return_inverse=True); P, N, T = P[use], N[use], inv.reshape(-1, 3); d = bpy.data.meshes.new(name); W = B3(P * .001).astype(f32); d.vertices.add(len(W)); d.vertices.foreach_set('co', W.ravel()); d.loops.add(len(T) * 3); d.loops.foreach_set('vertex_index', T.astype('i4').ravel()); d.polygons.add(len(T)); d.polygons.foreach_set('loop_start', np.arange(len(T), dtype='i4') * 3); d.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype(f32).ravel()); d.update(calc_edges=True); d.polygons.foreach_set('use_smooth', [True] * len(T)); d.normals_split_custom_set_from_vertices(B3(N).tolist()); d.materials.append(mat); return d
def place(d, name, coll, deg=0): o = bpy.data.objects.new(name, d); coll.objects.link(o); o.rotation_euler[2] = math.radians(deg); return o

# ── 돋을새김: 펼친 자리(가로, 세로)를 그대로 그림 좌표로 쓴다
def spread(P, kind, c):                                                 # 점 -> 펼친 자리와 그 자리의 세 방향
    x, y, z = P.T; x = x - (TX if kind == 'pipe' else 0); a = (np.arctan2(x, z) - c + math.pi) % TAU - math.pi; r = np.hypot(x, z); t = a + c; s, k = np.sin(t), np.cos(t); o = 0 * s; U = np.stack([k, o, -s], 1)
    if kind == 'ring': sl = -2 * 57 * r / 712 ** 2; O = unit(np.stack([-s * sl, o + 1, -k * sl], 1)); return np.stack([a * 637, -r], 1), U, np.cross(O, U), O
    O = unit(np.stack([s, -bell.dR(np.clip(y, 6, 2919)) if kind == 'wall' else o, k], 1)); return np.stack([a * (1050 if kind == 'wall' else 115), y], 1), U, np.cross(O, U), O
def relief(part, Q, coll):
    label, W, kind = PARTS[part]; hi, lo = DATA[part]['lod']; put = DATA[part]['put']; flip = put[0][1]
    if flip: hi, lo = ({**g, 'P': g['P'] * (-1, 1, 1), 'N': g['N'] * (-1, 1, 1), 'T': g['T'][:, ::-1]} for g in (hi, lo))
    wrap = kind != 'wall'; m = hi['P'].mean(0); c = 0 if wrap else math.atan2(m[0], m[2]); per = TAU * (637 if kind == 'ring' else 115); e, *_ = spread(hi['P'], kind, c); lo2 = e.min(0) - (0 if wrap else 2, 2); hi2 = e.max(0) + (0 if wrap else 2, 2)
    if wrap: lo2[0], hi2[0] = -per / 2, per / 2
    sz = hi2 - lo2; W = int(W * Q) // 4 * 4; H = max(64, int(W * sz[1] / sz[0])) // 4 * 4; T = hi['T']; E = e[T]; X = [E]; I = [T]
    if wrap: far = np.ptp(E[:, :, 0], axis=1) > per / 2; E1 = E.copy(); E1[far] += np.where(E[far][:, :, :1] < 0, (per, 0), (0, 0)); E2 = E1[far] - (per, 0); X = [E1, E2]; I = [T, T[far]]
    X, I = np.concatenate(X), np.concatenate(I); q = X.reshape(-1, 2); R = np.arange(len(q)).reshape(-1, 3); i, b, _ = raster(np.column_stack([(q[:, 0] - lo2[0]) / sz[0] * W, (hi2[1] - q[:, 1]) / sz[1] * H, np.zeros(len(q))]), R, W, H); k = i >= 0; V = I[i[k]]; w = np.column_stack([1 - b[k].sum(1), b[k]])[..., None]; mix = lambda A: (A[V] * w).sum(1); P = mix(hi['P']); N = unit(mix(hi['N'])); ao = mix(hi['ao'][:, None])[:, 0]; cv = mix(hi['cv'][:, None])[:, 0]
    _, U, Vv, O = spread(P, kind, c); n = np.stack([(N * U).sum(1), (N * Vv).sum(1), np.maximum((N * O).sum(1), .12)], 1); n = unit(n); C, r, mt = patina(P, N, np.clip(ao, 0, 1), cv); I3 = np.zeros((H, W, 3), f32); I3[k] = srgb(C); M3 = np.zeros((H, W, 3), f32); M3[k] = n * .5 + .5; R3 = np.ones((H, W, 3), f32); R3[k] = np.column_stack([np.ones(len(r)), r, mt])
    mat = material(label + SFX, image(label + '_color' + SFX, fill(I3, k), 82), image(label + '_orm' + SFX, fill(R3, k), 72, True, .5), image(label + '_normal' + SFX, fill(M3, k), 86, True))
    P, T = lo['P'], lo['T']
    if Q < 1: P, T, src = reduce(P, T, int(len(T) * .62))
    e, _, _, O = spread(P, kind, c); uv = (e[T] - lo2) / sz
    if wrap: far = np.ptp(uv[:, :, 0], axis=1) > .5; uv[far] += np.where(uv[far][:, :, :1] < .5, (1, 0), (0, 0))
    d = mesh(label, P, T, O, uv, mat)
    for j, (deg, _) in enumerate(put): place(d, label + (f'_{j + 1}' if len(put) > 1 else ''), coll, deg)
    print(label, 'faces', len(T), 'texture', W, H, flush=True)
def reduce(P, T, goal): p, t = slim(P.astype(f32), T.astype('i4'), goal, 9.); return p.astype(float), t, None
def smart(part, coll, goal, S):                                         # 용은 조각조각 펼쳐 굽는다
    g = DATA[part]['lod'][0]; label = PARTS[part][0]; P, T = slim(g['P'].astype(f32), g['T'].astype('i4'), goal, 9.); near = nearest(g['P'], P, 6.); N, ao, cv = g['N'][near], g['ao'][near], g['cv'][near]; ok = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) > 1e-6; T = T[ok]
    d = mesh(label, P.astype(float), T, N, np.zeros((len(T), 3, 2)), material('tmp', flat=((1, 1, 1), 1))); o = place(d, label, coll); bpy.context.view_layer.objects.active = o; [x.select_set(x is o) for x in bpy.data.objects]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=.0008, area_weight=.4); bpy.ops.object.mode_set(mode='OBJECT')
    n = len(d.loops); uv = np.empty(n * 2, f32); d.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); vi = np.empty(n, 'i4'); d.loops.foreach_get('vertex_index', vi); use = np.unique(T); vi = use[vi]; L = np.arange(n, dtype='i4').reshape(-1, 3); i, b, _ = raster(np.column_stack([uv[:, 0] * S, (1 - uv[:, 1]) * S, np.zeros(n)]), L, S, S); k = i >= 0; V = vi.reshape(-1, 3)[i[k]]; w = np.column_stack([1 - b[k].sum(1), b[k]])[..., None]; mix = lambda A: (A[V] * w).sum(1); C, r, mt = patina(mix(P), unit(mix(N)), np.clip(mix(ao[:, None])[:, 0], 0, 1), mix(cv[:, None])[:, 0]); I = np.zeros((S, S, 3), f32); I[k] = srgb(C); R = np.ones((S, S, 3), f32); R[k] = np.column_stack([np.ones(len(r)), r, mt]); d.materials[0] = material(label + SFX, image(label + '_color' + SFX, fill(I, k), 82), image(label + '_orm' + SFX, fill(R, k), 72, True, .5)); print(label, 'faces', len(T), flush=True)
def nearest(P, Q, h):
    key = lambda c: (c[:, 0] * 73856093) ^ (c[:, 1] * 19349663) ^ (c[:, 2] * 83492791); C = np.floor(P / h).astype('i8'); K = key(C); o = np.argsort(K); K = K[o]; best = np.full(len(Q), 1e18); at = np.zeros(len(Q), 'i8'); D = np.floor(Q / h).astype('i8')
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                k = key(D + (dx, dy, dz)); a, b = np.searchsorted(K, k), np.searchsorted(K, k, 'right')
                for j in range(int((b - a).max(initial=0))): m = a + j < b; i = o[(a + j)[m]]; d = ((P[i] - Q[m]) ** 2).sum(1); w = np.flatnonzero(m); g = d < best[w]; best[w[g]] = d[g]; at[w[g]] = i[g]
    return at
def baked(name, P, N, shape, inner=False, q=82): C, r, m = patina(P, N, np.ones(len(P)), np.zeros(len(P)), inner); h, w = shape; return image(name + '_color' + SFX, srgb(C).reshape(h, w, 3), q), image(name + '_orm' + SFX, np.column_stack([np.ones(len(r)), r, m]).reshape(h, w, 3), 72, True, .5)
def body(coll, Q):
    s = bell.shell(HOLES); P, N, K = s['P'].astype(float), s['N'], s['kind']; _, one, inv = np.unique(np.round(P, 1), axis=0, return_index=True, return_inverse=True); wp, wt = slim(P[one].astype(f32), inv.ravel()[s['T']].astype('i4'), int(34000 * Q), 3.); wp = wp.astype(float); m = wp[wt].mean(1); f = unit(np.cross(wp[wt[:, 1]] - wp[wt[:, 0]], wp[wt[:, 2]] - wp[wt[:, 0]])); out = (f[:, 0] * m[:, 0] + f[:, 2] * m[:, 2]) / np.hypot(m[:, 0], m[:, 2]); hi = wp[wt][:, :, 1].min(1) > 2900; kt = np.where(hi & ((m[:, 1] > 2950) | (f[:, 1] > .5)), 1, np.where((out > .3) & (m[:, 1] > 3) & (np.hypot(m[:, 0], m[:, 2]) > bell.R(np.clip(m[:, 1], 0, 2925)) - 45), 0, 2))   # 한 덩이로 줄이고 나서 겉, 위, 안으로 나눈다(따로 줄이면 이음매가 벌어진다)
    W = int(3072 * Q); H = int(1280 * Q); A, Y = np.meshgrid((np.arange(W) + .5) / W * TAU - math.pi, 2976 * (1 - (np.arange(H) + .5) / H)); a, y = A.ravel(), Y.ravel(); O = lambda a, y: unit(np.stack([np.sin(a), -bell.dR(np.clip(y, 6, 2919)), np.cos(a)], 1)); mo = material('Bell_Body' + SFX, *baked('Bell_Body', bell.surf(a, y), O(a, y), (H, W)))
    def cut(k): t = wt[kt == k]; u, inv = np.unique(t, return_inverse=True); o = np.flatnonzero(K == k if k < 2 else K >= 2); return wp[u], inv.reshape(-1, 3), N[o[nearest(P[o], wp[u], 60.)]]
    p, t, n = cut(0); a = np.arctan2(p[:, 0], p[:, 2]); uv = np.stack([a / TAU + .5, p[:, 1] / 2976], 1)[t]; far = np.ptp(uv[:, :, 0], axis=1) > .5; uv[far] += np.where(uv[far][:, :, :1] < .5, (1, 0), (0, 0)); place(mesh('Bell_Body', p, t, n, uv, mo), 'Bell_Body', coll)
    S = int(1024 * Q); g = ((np.arange(S) + .5) / S * 2 - 1) * 760; X, Z = np.meshgrid(g, g); r = np.hypot(X, Z).ravel(); q = np.stack([X.ravel(), 2973 + 57 * (1 - (np.minimum(r, 712) / 712) ** 2), Z.ravel()], 1); mc = material('Bell_Top' + SFX, *baked('Bell_Top', q, np.tile((0., 1., 0.), (S * S, 1)), (S, S))); p, t, n = cut(1); uv = np.stack([p[:, 0], -p[:, 2]], 1) / 1520 + .5; place(mesh('Bell_Top', p, t, n, uv[t], mc), 'Bell_Top', coll)
    # 안벽과 종구: 천장을 가운데 둔 원판으로 편다
    far_ = 640 + 2810.; rho = np.hypot(*np.meshgrid((np.arange(S) + .5) / S * 2 - 1, (np.arange(S) + .5) / S * 2 - 1)).ravel() * far_; X, Z = (v.ravel() for v in np.meshgrid((np.arange(S) + .5) / S * 2 - 1, (np.arange(S) + .5) / S * 2 - 1)); a = np.arctan2(X, Z); y = np.clip(2800 - (rho - 640), 0, 2885); y[rho < 640] = 2885; r = np.where(rho < 640, rho, bell.R(y) - bell.TK(y)); mi = material('Bell_Inside' + SFX, *baked('Bell_Inside', np.stack([np.sin(a) * r, y, np.cos(a) * r], 1), np.stack([-np.sin(a), 0 * a, -np.cos(a)], 1), (S, S), True)); p, t, n = cut(2); r = np.hypot(p[:, 0], p[:, 2]); a = np.arctan2(p[:, 0], p[:, 2]); q = np.where(p[:, 1] > 2795, np.minimum(r, 640), 640 + 2800 - np.maximum(p[:, 1], 0)) / far_; uv = np.stack([np.sin(a) * q * .5 + .5, -np.cos(a) * q * .5 + .5], 1); place(mesh('Bell_Inside', p, t, n, uv[t], mi), 'Bell_Inside', coll)
    # 음통의 구멍: 관과 위 끝의 테. 천판을 지나는 곳은 뚫지 않고 검은 판으로 나타낸다
    top = bell.CROWN + 633 - 6; prof = np.array([(113, top - 2), (108, top + 3), (80, top + 3), (76, top), (72, top - 8), (58, 3380), (47, 3040)], float); m = 40; an = np.arange(m) / m * TAU; pp = np.stack([TX + np.sin(an) * prof[:, :1], prof[:, 1:] + 0 * an, np.cos(an) * prof[:, :1]], -1).reshape(-1, 3); d = np.gradient(prof, axis=0); nn = unit(np.stack([d[:, 1], -d[:, 0]], 1)); nn = np.stack([np.sin(an) * nn[:, :1], nn[:, 1:] + 0 * an, np.cos(an) * nn[:, :1]], -1).reshape(-1, 3); j = (np.arange(len(prof) - 1)[:, None] * m); i = np.arange(m)[None]; i1 = (i + 1) % m; t = np.concatenate([np.stack([j + i, j + m + i, j + m + i1], -1).reshape(-1, 3), np.stack([j + i, j + m + i1, j + i1], -1).reshape(-1, 3)]); f = np.cross(pp[t[:, 1]] - pp[t[:, 0]], pp[t[:, 2]] - pp[t[:, 0]]); t = np.where(((f * nn[t[:, 0]]).sum(1) < 0)[:, None], t[:, ::-1], t); mb = material('Pipe_Bore' + SFX, flat=((.045, .046, .036), .8)); place(mesh('Pipe_Bore', pp, t, nn, np.zeros((len(t), 3, 2)), mb), 'Pipe_Bore', coll); md = material('Hole' + SFX, flat=((.002, .002, .002), 1.))
    for nm, rr, yy, up in (('Hole_Top', 47.5, 3041, 1), ('Hole_Ceiling', 41, bell.CEIL - 1.5, -1)): c = np.vstack([[TX, yy, 0], np.stack([TX + np.sin(an) * rr, 0 * an + yy, np.cos(an) * rr], 1)]); t = np.stack([0 * i[0], 1 + i[0], 1 + i1[0]], 1); t = t if up > 0 else t[:, ::-1]; place(mesh(nm, c, t, np.tile((0., up, 0.), (len(c), 1)), np.zeros((len(t), 3, 2)), md), nm, coll)
def text(coll, Q):                                                      # 명문의 두 판
    J = json.load(open(OUT + '/web/src/text.json')); at = np.asarray(Image.open(OUT + '/web/src/glyphs.png').convert('L'), f32) / 255; c = J['cell']
    for key, name, a0, w, h, top, cols, rows in (('seo', 'Inscription_Front', 0., 690, 860, 1712, 25, 30), ('myeong', 'Inscription_Back', math.pi, 700, 745, 1690, 28, 25)):
        S = int(2048 * Q); cw, ch = S // cols, S // rows; W, H = cw * cols, ch * rows; Z = np.zeros((H, W), f32); alt = {(x[0], x[1]) for x in J[key]['alt']}
        for l, line in enumerate(J[key]['lines']):
            for r, g in enumerate(line):
                if g: G = at[(g // J['cols']) * c:(g // J['cols'] + 1) * c, (g % J['cols']) * c:(g % J['cols'] + 1) * c]; G = np.asarray(Image.fromarray((G * 255).astype('u1')).resize((int(cw * .92), int(ch * .92)), Image.LANCZOS), f32) / 255; x = (cols - 1 - l) * cw + (cw - G.shape[1]) // 2; y = r * ch + (ch - G.shape[0]) // 2; Z[y:y + G.shape[0], x:x + G.shape[1]] = G * (.36 if (l, r) in alt else 1)
        A, Y = np.meshgrid(a0 + ((np.arange(W) + .5) / W - .5) * w / 1098, top - (np.arange(H) + .5) / H * h); a, y = A.ravel(), Y.ravel(); O = unit(np.stack([np.sin(a), -bell.dR(y), np.cos(a)], 1)); C, r, m = patina(bell.surf(a, y), O, np.ones(len(a)), np.zeros(len(a))); z = Z.ravel(); C = L3(C, rgb(.29, .27, .20), z * .5); gy, gx = np.gradient(Z * 1.7); n = unit(np.stack([-gx * W / w, gy * H / h, np.ones_like(Z)], -1).reshape(-1, 3)); I = lambda q: q.reshape(H, W, 3); mt = material(name + SFX, image(name + '_color' + SFX, I(srgb(C)), 80), image(name + '_orm' + SFX, I(np.column_stack([np.ones(len(r)), r, m])), 70, True, .25), image(name + '_normal' + SFX, I(n * .5 + .5), 80, True))
        nu, nv = 24, 10; U, V = np.meshgrid(np.arange(nu + 1) / nu, np.arange(nv + 1) / nv); a = (a0 + (U - .5) * w / 1098).ravel(); y = (top - h + V * h).ravel(); P = bell.surf(a, y, .5); j = np.arange(nv)[:, None] * (nu + 1); i = np.arange(nu)[None]; T = np.concatenate([np.stack([j + i, j + i + 1, j + nu + 2 + i], -1).reshape(-1, 3), np.stack([j + i, j + nu + 2 + i, j + nu + 1 + i], -1).reshape(-1, 3)]); uv = np.stack([U.ravel(), V.ravel()], 1); place(mesh(name, P, T, unit(np.stack([np.sin(a), -bell.dR(y), np.cos(a)], 1)), uv[T], mt), name, coll)
def build(coll, Q):
    body(coll, Q); text(coll, Q)
    for n in PARTS: relief(n, Q, coll) if PARTS[n][2] else smart(n, coll, int(62000 * Q), int(2048 * Q) // 4 * 4)
SFX = ''
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version = 0; DATA, HOLES = load(); exp = os.environ.get('EXPORT') != '0'
    if exp:
        SFX = '_usd'; SC = bpy.context.scene; c = bpy.data.collections.new('USD'); SC.collection.children.link(c); build(c, .72); [o.select_set(o.name in c.objects) for o in bpy.data.objects]; outward.fix(); bpy.ops.wm.usd_export(filepath=f'{OUT}/{NAME}.usdz', selected_objects_only=True); bpy.ops.wm.read_factory_settings(use_empty=True); SFX = ''
    bpy.context.preferences.filepaths.save_version = 0; SC = bpy.context.scene; c = bpy.data.collections.new('Divine_Bell'); SC.collection.children.link(c); build(c, 1.); [o.select_set(o.name in c.objects) for o in bpy.data.objects]
    if exp: outward.fix(); bpy.ops.export_scene.gltf(filepath=f'{OUT}/{NAME}.glb', use_selection=True, export_image_format='AUTO')
    # ── .blend에만: 바닥, 빛 셋, 카메라
    k = bpy.data.collections.new('Display'); SC.collection.children.link(k); bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -.5)); o = bpy.context.object; o.name = o.data.name = 'Floor'; o.data.materials.append(material('Floor', flat=((.09, .08, .07), .85))); [x.objects.unlink(o) for x in o.users_collection]; k.objects.link(o)
    for n, p, e, s, col in (('Key', (-5.5, -3.2, 3.6), 900, 1.2, (1, .90, .76)), ('Fill', (3.5, -7, 2.5), 260, 4, (.85, .92, 1)), ('Rim', (4.5, 4.5, 5.0), 700, 1.5, (1, .88, .74))): l = bpy.data.lights.new(n, 'AREA'); l.energy = e; l.size = s; l.color = col; o = bpy.data.objects.new(n, l); o.location = p; o.rotation_euler = (Vector((0, 0, 1.7)) - o.location).to_track_quat('-Z', 'Y').to_euler(); k.objects.link(o)
    wd = bpy.data.worlds.new('World'); SC.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.10, .10, .11, 1); cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); k.objects.link(cam); cam.location = (2.4, -8.8, 1.7); cam.rotation_euler = (Vector((0, 0, 1.72)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 55
    SC.camera = cam; SC.render.engine = 'CYCLES'; SC.cycles.samples = 64; SC.render.resolution_x, SC.render.resolution_y = 1000, 1100; SC.render.filepath = '//'; SC.view_settings.view_transform = 'AgX'
    if exp: bpy.ops.outliner.orphans_purge(do_recursive=True); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{NAME}.blend', compress=True)
    if os.environ.get('SHOT'): SC.cycles.samples = 24; SC.render.filepath = os.environ['SHOT']; bpy.ops.render.render(write_still=True)
    print('폴리곤', sum(len(o.data.polygons) for o in c.objects), [(e, os.path.getsize(f'{OUT}/{NAME}.{e}')) for e in ('glb', 'usdz', 'blend') if os.path.exists(f'{OUT}/{NAME}.{e}')])
