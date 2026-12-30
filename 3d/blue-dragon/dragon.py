"""Blue Dragons 로고의 머리를 바탕으로 한 동양 용(청룡) 모델.
  python dragon.py [pose]   -> blue_dragon.blend / .glb / .usdz, preview_*.png
머리와 다리는 부드럽게 이어 붙인 거리장(SDF)을 메시로 바꾸고, 비늘, 배판, 갈기는 하나씩 심는다. x 앞, y 왼쪽, z 위."""
import bpy, sys, os, time, numpy as np
from mathutils import Vector
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../shared')); import outward      # 뒤집힌 면 바로잡기
HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(12); T0 = time.time(); A = np.array
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; COL = bpy.data.collections.new('Dragon'); SC.collection.children.link(COL)
nz = lambda v: v/(np.linalg.norm(v, axis=-1, keepdims=True)+1e-12)
# ── 색: 한 장의 띠 그림에서 가져온다 (줄마다 그러데이션 하나). 어느 프로그램에서든 같은 색이 나온다
hexc = lambda h: A([int(h[i:i+2], 16)/255 for i in (0, 2, 4)])
RAMP = {n: [hexc(c) for c in cs] for n, cs in dict(scale=['021530', '05305f', '083f7a', '3f82bf'], skin=['031a38', '052f5e', '083c72', '2a68a4'], belly=['4f7f9c', '9fc0d0', 'c9dfe8', 'e6f5fa'], hair=['042a52', '0b4c84', '3a9cc6', 'c8f8ff'], horn=['3f362a', '9c8558', 'e2cd9c', 'fff6df'], mouth=['3a0a12', '7d1a22', 'b23a3a', 'd9736a'], eye=['010a10', '021018', '031822', '04202c'], fin=['04284e', '07487a', '1d8fb8', 'a8f2ff'], lume=['0a6a8c', '042c50', '0a6088', '9af4ff'], dim=['04304a', '042f58', '09527f', '4fb8d4'], antler=['a08e6c', 'd6c9ac', 'eee5d0', 'fbf5e8', 'e4f2f6', '5cc0f0', '3cb4f4'], whisker=['0b4c84', '3492c0', '7acce8', 'd4faff'], aura=['0a6a90', '20b8d8', '7eeeff', 'e0ffff']).items()}
# 뿔, 등 가시, 발톱(antler)은 흰 상아색이고 뿔 끝(마지막 세 색)만 하늘빛이다. 파란색: RAMP ['083a66', '1c84c4', '58bcf0', 'd0f2ff'], GLOW ['020e1a', '06406c', '1478b0', '74d4fa']
# 금색으로 하려면 antler를 RAMP에서는 ['6a4a16', 'd2a640', 'fbdc84', 'fffbe0'], GLOW에서는 ['1c1204', '6a5018', 'a88a3c', 'f0dc98']로 바꾼다
# 스스로 내는 빛. 색 띠와 같은 자리를 읽으므로 UV 하나로 둘 다 입혀진다
GLOW = {n: [hexc(c) for c in cs] for n, cs in dict(scale=['000000', '000000', '000a14', '04283c'], belly=['0a5a78', '06303f', '000000', '000000'], hair=['000000', '032238', '0c86b0', '84f2ff'], horn=['000000', '000000', '000000', '0a2a30'], mouth=['30060a', '200406', '000000', '000000'], eye=['006c90', '00a0c0', '18c8dc', '70f4ff'], fin=['000000', '00141f', '0a6c94', '74f0ff'], lume=['0a90b0', '011c2c', '0680a4', '7cf6ff'], dim=['04384c', '000a12', '03405a', '2aa4c0'], antler=['141008', '4a4233', '746b58', '9e967e', '84a0a6', '1c92cc', '30b8f8'], whisker=['02182a', '0a5474', '1a88ac', '7cecfc'], aura=['0670a0', '0a90bc', '18bcdc', '6cf0ff']).items()}
# 수염 비늘: 뿌리(짙은 파란색)에서 끝(whisker, 밝은 하늘빛)까지 10단계
WN = 10; deep = (['04264e', '0b4684', '1a68ae', '4a9fd8'], ['00080f', '021a32', '05385c', '166e9e'])
for D_, dp in ((RAMP, deep[0]), (GLOW, deep[1])):
    for i in range(WN): D_[f'whisker{i}'] = [hexc(a)*(1-i/(WN-1))+b*(i/(WN-1)) for a, b in zip(dp, D_['whisker'])]
ROW = {n: i for i, n in enumerate(RAMP)}; NR = len(RAMP); W = 128; PX = np.ones((NR*8, W, 4), np.float32)
for n, c in RAMP.items(): t = np.linspace(0, 1, W); c = A(c); PX[ROW[n]*8:ROW[n]*8+8, :, :3] = np.stack([np.interp(t, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1)
IMG = bpy.data.images.new('DragonPalette', W, NR*8); IMG.pixels.foreach_set(PX.ravel()); IMG.filepath_raw = HERE+'/palette.png'; IMG.file_format = 'PNG'; IMG.save(); IMG = bpy.data.images.load(HERE+'/palette.png'); IMG.pack()
GX = np.zeros_like(PX); GX[..., 3] = 1
for n, c in GLOW.items(): t = np.linspace(0, 1, W); c = A(c); GX[ROW[n]*8:ROW[n]*8+8, :, :3] = np.stack([np.interp(t, np.linspace(0, 1, len(c)), c[:, k]) for k in range(3)], 1)
GIMG = bpy.data.images.new('DragonGlow', W, NR*8); GIMG.pixels.foreach_set(GX.ravel()); GIMG.filepath_raw = HERE+'/palette_glow.png'; GIMG.file_format = 'PNG'; GIMG.save(); GIMG = bpy.data.images.load(HERE+'/palette_glow.png'); GIMG.pack()
# ── 결: 높이 그림을 노멀맵으로 바꾼다. 비늘 한 장(능선, 부챗살 골, 나이테)과 털/가시(세로 결). 둘째 UV('Detail')로 입힌다
def normal_map(name, h, k):
    gy, gx = np.gradient(h); n = nz(np.stack([-gx*k, -gy*k, np.ones_like(h)], -1)); px_ = np.ones(h.shape+(4,), np.float32); px_[..., :3] = n*.5+.5; m = bpy.data.images.new(name, h.shape[1], h.shape[0]); m.colorspace_settings.name = 'Non-Color'; m.pixels.foreach_set(px_.ravel()); m.filepath_raw = f'{HERE}/{name}.png'; m.file_format = 'PNG'; m.save(); m = bpy.data.images.load(m.filepath_raw); m.colorspace_settings.name = 'Non-Color'; m.pack(); return m
gv, gx_ = np.meshgrid(np.linspace(0, 1, 512), np.linspace(-1, 1, 512), indexing='ij'); fan = gx_*np.interp(gv, [0, .35, .65, .88, 1], [.42, .52, .47, .27, .05])/(gv*1.45+.22)
SCALE_N = normal_map('detail_scale', 1.0*np.exp(-(gx_/.10)**2)*np.clip(gv*3, 0, 1)*np.clip((1.02-gv)*5, 0, 1)+.13*np.abs(np.sin(fan*13))**.7*np.clip(gv*2-.3, 0, 1)+.045*np.sin((gv+.16*gx_**2)*2*np.pi*5)+.55*np.clip((np.abs(gx_)-.80)/.14, 0, 1)*np.clip(gv*2, 0, 1), 26)
fx = np.arange(256)/256*2*np.pi; fy = np.linspace(0, 1, 512)[:, None]*2*np.pi; HAIR_N = normal_map('detail_hair', sum(a*np.sin(k*fx+b+.35*np.sin(fy*m+b)) for k, a, b, m in ((5, .5, .3, 2), (9, .42, 1.9, 3), (16, .30, 4., 2), (27, .16, 2.2, 5)))*np.ones((512, 1)), 5)
def mat(name, metal, rough, emit=2.6, coat=0., sheen=0., nrm=None, bump=1.):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = IMG; nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .15
    g = nt.nodes.new('ShaderNodeTexImage'); g.image = GIMG; nt.links.new(g.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
    if nrm: x = nt.nodes.new('ShaderNodeTexImage'); x.image = nrm; uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'Detail'; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'Detail'; nm.inputs[0].default_value = bump; nt.links.new(uv.outputs[0], x.inputs[0]); nt.links.new(x.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    return m
M = dict(Scales=mat('Scales', .35, .36, 3.4, coat=.3, nrm=SCALE_N), Fin=mat('Fin', .25, .40, 3.0, coat=.2, nrm=HAIR_N, bump=.9), Skin=mat('Skin', .15, .45, coat=.25), Belly=mat('Belly', .05, .42, coat=.2), Hair=mat('Hair', 0, .45, nrm=HAIR_N, bump=1.), Horn=mat('Horn', 0, .38, coat=.3, nrm=HAIR_N, bump=.45), Mouth=mat('Mouth', 0, .25, coat=.6), Eye=mat('Eye', 0, .8, 1.7), Antler=mat('Antler', .15, .36, 1.7, coat=.25), Spine=mat('Spine', .15, .36, 1.7, coat=.25, nrm=HAIR_N, bump=.8), Aura=mat('Aura', 0, .5, .9), Mote=mat('Mote', 0, .5, 3.))
M['Aura'].node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; M['Aura'].node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .34; M['Aura'].surface_render_method = 'BLENDED'
class Mesh:
    def __init__(s, name, m): s.n, s.m, s.v, s.f, s.uv, s.k, s.d = name, m, [], [], [], 0, []
    def add(s, v, f, t, ramp, det=None):   # t: 정점마다 0..1 색 위치, ramp: 이름 또는 면마다 줄 번호
        v = np.asarray(v, float); f = np.asarray(f, int); t = np.clip(np.broadcast_to(t, len(v)), .01, .99); r = np.full(len(f), ROW[ramp]) if isinstance(ramp, str) else np.asarray(ramp)
        s.v.append(v); s.f.append((f+s.k)); s.uv.append(np.stack([t[f], np.repeat((r[:, None]+.5)/NR, f.shape[1], 1)], -1).reshape(-1, 2)); s.d.append(np.zeros((f.size, 2)) if det is None else np.asarray(det).reshape(-1, 2)); s.k += len(v)
    def done(s, smooth=True, parent=None):
        v = np.concatenate(s.v); m = bpy.data.meshes.new(s.n); m.vertices.add(len(v)); m.vertices.foreach_set('co', v.astype(np.float32).ravel()); L = np.concatenate([f.ravel() for f in s.f]); sz = np.concatenate([np.full(len(f), f.shape[1]) for f in s.f])
        m.loops.add(len(L)); m.loops.foreach_set('vertex_index', L.astype(np.int32)); m.polygons.add(len(sz)); m.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(sz)[:-1]]).astype(np.int32)); m.update(calc_edges=True); m.polygons.foreach_set('use_smooth', np.full(len(sz), smooth)); m.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(s.uv).astype(np.float32).ravel()); m.uv_layers.new(name='Detail').data.foreach_set('uv', np.concatenate(s.d).astype(np.float32).ravel()); m.uv_layers.active_index = 0; m.uv_layers[0].active_render = True; m.materials.append(M[s.m]); o = bpy.data.objects.new(s.n, m); COL.objects.link(o); return o
B = {k: Mesh(k, m) for k, m in dict(Body='Skin', BodyScales='Scales', BellyPlates='Belly', Head='Skin', HeadMouth='Mouth', Horns='Antler', Aura='Aura', Motes='Mote', Teeth='Horn', Claws='Spine', Spines='Spine', Mane='Hair', Fins='Fin', Whiskers='Hair', Legs='Skin', LimbScales='Scales', Eyes='Eye').items()}
def quads(n, m, wrap=True): i, j = np.meshgrid(np.arange(n-1), np.arange(m if wrap else m-1), indexing='ij'); i, j = i.ravel(), j.ravel(); k = (j+1) % m; return np.stack([i*m+j, i*m+k, (i+1)*m+k, (i+1)*m+j], 1)
def curve(pts, n): p = np.asarray(pts, float); t = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1)**.7)]); return CubicSpline(t/t[-1], p, bc_type='natural')(np.linspace(0, 1, n))
def frames(p, up):   # 비틀림이 가장 적은 좌표축을 따라 옮긴다
    t = nz(np.gradient(p, axis=0)); u = np.zeros_like(p); u[0] = nz(up-t[0]*np.dot(up, t[0]))
    for i in range(1, len(p)): q = u[i-1]-t[i]*np.dot(u[i-1], t[i]); u[i] = nz(q)
    return t, u, np.cross(t, u)
def sweep(dst, pts, rad, ramp, up=(0, 0, 1), flat=1., sides=8, n=24, c0=0., c1=1., ridge=0., spline=True):
    """점들을 지나는 관. rad(u): 반지름, flat: 납작한 정도(위쪽 두께 비율)"""
    p = curve(pts, n) if spline else np.asarray(pts, float); n = len(p); u = np.linspace(0, 1, n); t, a, b = frames(p, A(up, float)); r = np.array([rad(x) for x in u])*(1+ridge*np.sin(u*n*1.9)); an = np.arange(sides)/sides*2*np.pi
    v = p[:, None]+r[:, None, None]*(np.cos(an)[None, :, None]*b[:, None]+flat*np.sin(an)[None, :, None]*a[:, None]); i, j = np.meshgrid(np.arange(n-1), np.arange(sides), indexing='ij'); i, j = i.ravel(), j.ravel(); dst.add(v.reshape(-1, 3), quads(n, sides), np.repeat(c0+(c1-c0)*u, sides), ramp, np.stack([np.stack([j, j+1, j+1, j], 1)/sides, np.stack([i, i, i+1, i+1], 1)/(n-1)], -1))
# ── 거리장
def seg(P, a, b, ra, rb): a, b = A(a, float), A(b, float); d = b-a; h = np.clip(((P-a)@d)/(d@d), 0, 1); return np.linalg.norm(P-a-h[..., None]*d, axis=-1)-(ra+(rb-ra)*h)
def ell(P, c, r): r = A(r, float); q = (P-A(c, float)); k0 = np.linalg.norm(q/r, axis=-1); k1 = np.linalg.norm(q/(r*r), axis=-1); return k0*(k0-1)/(k1+1e-9)
def smin(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b+(a-b)*h-k*h*(1-h)
def smax(a, b, k): return -smin(-a, -b, k)
def solid(f, lo, hi, step):
    ax = [np.arange(l, h+step, step) for l, h in zip(lo, hi)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); d = f(P); v, fc, n, _ = marching_cubes(d.astype(np.float32), 0, spacing=(step,)*3); return v+A(lo), fc[:, ::-1], n
def head_sdf(P):
    Q = P.copy(); Q[..., 1] = np.abs(Q[..., 1]); d = ell(Q, (-.25, 0, .20), (.56, .40, .40))
    d = smin(d, seg(Q, (-.35, 0, .02), (-1.05, 0, -.10), .42, .50), .22)                       # 목
    d = smin(d, seg(Q, (-.10, 0, .40), (.36, 0, .36), .24, .17), .14)                          # 이마
    d = smin(d, seg(Q, (.36, 0, .24), (1.28, 0, .03), .22, .155), .12)                         # 콧등
    d = smin(d, seg(Q, (.05, .25, .00), (.62, .215, -.05), .165, .105), .10); d = smin(d, seg(Q, (.62, .215, -.05), (1.24, .165, -.07), .105, .125), .09)   # 윗입술: 가운데가 잘록
    d = smax(d, -seg(Q, (.30, .405, .06), (1.10, .285, .045), .045, .035), .07)                  # 콧등과 입술 사이의 골
    lip = np.minimum(np.minimum(seg(Q, (-.02, .345, -.17), (.36, .335, -.125), .042, .036), seg(Q, (.36, .335, -.125), (.78, .275, -.175), .036, .034)), seg(Q, (.78, .275, -.175), (1.26, .215, -.155), .034, .045)); d = smin(d, lip, .045)       # 말려 올라간 입술 테두리
    d = smin(d, ell(Q, (1.34, 0, .08), (.20, .22, .15)), .09); d = smin(d, ell(Q, (1.40, .155, .13), (.12, .085, .085)), .05)       # 코
    d = smin(d, seg(Q, (1.40, 0, .05), (1.58, 0, -.22), .15, .035), .11)                       # 매부리처럼 굽은 끝
    d = smin(d, ell(Q, (-.12, .33, -.06), (.32, .15, .25)), .14); d = smin(d, seg(Q, (.30, .29, .10), (-.30, .44, .06), .07, .10), .08)   # 볼, 광대
    d = smax(d, -ell(Q, (.38, .315, .285), (.17, .10, .085)), .05)                             # 눈구멍
    d = smin(d, seg(Q, (.66, .22, .235), (.40, .335, .385), .05, .062), .045); d = smin(d, seg(Q, (.40, .335, .385), (.02, .43, .56), .066, .085), .04); d = smin(d, seg(Q, (.02, .43, .56), (-.42, .56, .80), .085, .012), .05)
    d = smin(d, seg(Q, (.56, .275, .185), (.20, .37, .205), .035, .045), .04)   # 치켜 올라간 눈썹
    for x in (.60, .78, .96): d = smin(d, seg(Q, (x, 0, .40-.21*(x-.36)), (x-.06, .17, .30-.20*(x-.36)), .055, .035), .05)     # 콧등 주름
    d = smax(d, -ell(Q, (1.51, .185, .145), (.075, .045, .04)), .025)                          # 콧구멍
    d = smax(d, -seg(Q, (.15, 0, -.26), (1.35, 0, -.24), .115, .085), .05)                     # 입천장
    j = seg(Q, (-.15, .27, -.24), (.98, .125, -.62), .125, .08); j = smin(j, seg(Q, (.35, 0, -.52), (1.05, 0, -.69), .13, .085), .10); j = smin(j, seg(Q, (1.02, .05, -.67), (1.20, 0, -.60), .085, .05), .06)
    j = smin(j, seg(Q, (-.30, 0, -.35), (.4, 0, -.55), .20, .12), .14); j = smax(j, -seg(Q, (.2, 0, -.36), (1.02, 0, -.56), .10, .07), .04); return smin(d, j, .07)

# ── 자세: 꼬리에서 목까지 이어지는 물결 (꼬리 -> 머리)
# 참고 그림(1024x750)의 몸 중심선을 꼬리 -> 머리 순서로 찍은 점. 로고처럼 오른쪽을 보도록 좌우를 뒤집는다. 셋째 값은 앞뒤 깊이(- 가 앞)
KP = .0185; px = lambda x, y, d=0.: (-(x-512)*KP, d, (760-y)*KP)
BODY = [px(*q) for q in ((505, 838, -.5), (560, 776, -.7), (665, 736, -.5), (785, 746, 0), (900, 725, .6), (968, 648, 1.), (945, 556, 1.1), (855, 500, .9), (740, 528, .5), (620, 604, .3), (500, 680, -.2), (370, 700, -.6), (230, 672, -.2), (125, 570, .7), (85, 430, 1.3), (130, 312, 1.4), (215, 268, 1.0), (310, 320, .2), (400, 385, -.6), (492, 408, -1.), (562, 360, -.8), (590, 285, -.4), (584, 205, .0), (548, 152, .05), (500, 140, -.25))]
HS = 1.18; hf = nz(A([.88, -.40, -.24])); hu = nz(A([0, 0, 1])-hf*hf[2]); hl = np.cross(hu, hf); HO = A(BODY[-1])+hf*.98*HS
H = lambda p: HO+HS*(np.asarray(p, float)@np.stack([hf, hl, hu]))
Hd = lambda d: np.asarray(d, float)@np.stack([hf, hl, hu])
N = 1800; path = curve(BODY, 8000); sl = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]); LEN = sl[-1]; path = np.stack([np.interp(np.linspace(0, LEN, N), sl, path[:, k]) for k in range(3)], 1)
tt, uu, ll = [q[::-1] for q in frames(path[::-1], A([0, 0, 1.]))]; tt = -tt; ll = np.cross(uu, tt); UA = lambda x, y: np.argmin(np.linalg.norm(path[:, [0, 2]]-A(px(x, y))[[0, 2]], axis=1))/(N-1)
half = lambda a, b: np.pi*(lambda t: t*t*(3-2*t))(np.clip((b-np.linspace(0, 1, N))/(b-a), 0, 1))[:, None]; tw = half(UA(515, 402), UA(588, 215))+half(UA(330, 695), UA(85, 430)); uu, ll = uu*np.cos(tw)+ll*np.sin(tw), ll*np.cos(tw)-uu*np.sin(tw)      # 목과 큰 고리에서 몸을 반 바퀴씩 틀어, 앞다리와 뒷다리 쪽 모두 등이 위, 배가 아래로 가게 한다
# 머리에서 꼬리로 축을 옮긴다. tt 앞, uu 등, ll 왼쪽
RAD = CubicSpline([0, .03, .10, .24, .42, .62, .82, .94, 1], [.03, .10, .28, .62, .94, 1.12, 1.07, .80, .58]); at = lambda q, u: np.stack([np.interp(u*(N-1), np.arange(N), q[:, k]) for k in range(3)], -1)
def surf(u, th, lift=0.):   # u 0 꼬리..1 목, th 0 등, 시계 방향. 옆이 살짝 눌린 단면
    r = RAD(u); n0 = np.cos(th)[..., None]*at(uu, u)*1.07+np.sin(th)[..., None]*at(ll, u)*.95; return at(path, u)+n0*((r+lift)[..., None]), nz(np.cos(th)[..., None]*at(uu, u)+np.sin(th)[..., None]*at(ll, u))
u = np.linspace(.002, 1, 1000); th = np.arange(40)/40*2*np.pi; UU, TH = np.meshgrid(u, th, indexing='ij'); B['Body'].add(surf(UU, TH)[0].reshape(-1, 3), quads(1000, 40), .22, 'skin')
print('length', round(LEN, 1), round(time.time()-T0, 1), flush=True)
# ── 비늘: 끝이 꼬리 쪽으로 겹치는 방패 모양 조각
def scale_shape(nx=5, ny=6):
    v = np.linspace(0, 1, ny); w = np.interp(v, [0, .35, .65, .88, 1], [.42, .52, .47, .27, .03]); x = np.linspace(-1, 1, nx); X = x[None]*w[:, None]; Y = np.repeat(v[:, None]*1.45, nx, 1)-.12*np.abs(x[None])*(v[:, None] > .5); Z = .03+.20*v[:, None]**.8+.10*(1-x[None]**2)-.06*x[None]**2+.05*(np.abs(x[None]) < .1)*np.clip(v[:, None]*3, 0, 1); C = np.clip(.10+.62*v[:, None]+.24*np.abs(x[None])**3+.10*(np.abs(x[None]) < .1), 0, 1); return np.stack([X, Y, Z], -1).reshape(-1, 3), quads(ny, nx, False), C.ravel()
SV, SF, SC_ = scale_shape(); SD = np.stack(np.meshgrid(np.linspace(0, 1, 6), np.linspace(0, 1, 5), indexing='ij')[::-1], -1).reshape(-1, 2)[SF]
def plant(dst, p, nrm, back, size, ramp='scale', tone=None, lift=1., hug=None, xf=None):
    p, nrm = np.asarray(p), nz(np.asarray(nrm)); y = nz(back-nrm*np.sum(back*nrm, -1, keepdims=True)); x = np.cross(y, nrm); s = np.asarray(size)[:, None, None]; v = p[:, None]+s*(SV[None, :, :1]*x[:, None]+SV[None, :, 1:2]*y[:, None]+lift*SV[None, :, 2:]*nrm[:, None]); k = len(SV)
    if hug is not None:   # 실제 표면에 맞춰 비늘을 휜다: 파묻히거나 들뜨지 않는다. hug: (표면 정점, 법선)
        tree, mn = hug; w = v.reshape(-1, 3); d_, k_ = tree.query(w, k=6); wt = 1/(d_+.004); wt /= wt.sum(1, keepdims=True); q = (tree.data[k_]*wt[..., None]).sum(1); m = nz((mn[k_]*wt[..., None]).sum(1)); h = np.sum((w-q)*m, 1); v = (w+m*((s[..., 0]*lift*SV[None, :, 2]).ravel()-h)[:, None]).reshape(v.shape)
    if xf is not None: v = xf(v)
    tone = np.zeros(len(p)) if tone is None else tone
    dst.add(v.reshape(-1, 3), (SF[None]+np.arange(len(p))[:, None, None]*k).reshape(-1, 4), (SC_[None]*(1+tone[:, None])).ravel(), ramp if isinstance(ramp, str) else np.repeat(ramp, len(SF)), np.broadcast_to(SD, (len(p),)+SD.shape))
def vein(d, w0, w1): return np.where(d < w0, ROW['lume'], np.where(d < w1, ROW['dim'], ROW['scale']))      # 빛줄기까지의 거리로 비늘 색 줄을 고른다
BA = np.radians(128); pos = 1.; row = 0; Pp, Pn, Pb, Ps, Pv = [], [], [], [], []; NC = 17
while pos > .008:
    r = float(RAD(pos)); w = 2*BA*r/NC; off = .5*(row % 2); a = -BA+(np.arange(NC+1)+off)*2*BA/NC; a = a[np.abs(a) <= BA+.02]; q, n = surf(np.full(len(a), pos), a); Pp.append(q); Pn.append(n); Pb.append(-at(tt, np.full(len(a), pos))); Ps.append(np.full(len(a), w*1.18))
    # 옆구리를 따라 흐르는 빛줄기와 등으로 갈라져 올라가는 가지
    x = pos*LEN; am = 1.42+.26*np.sin(x*1.15)+.12*np.sin(x*2.7+1); aa = np.abs(a); per = 3.1; q_ = (x+1.5*(am-aa)+.35*np.sin(x*.9+np.sign(a))+(a > 0)*1.3) % per; db = np.minimum(q_, per-q_)+np.where((aa < am) & (aa > .42), 0, 9); Pv.append(np.minimum(np.abs(aa-am)*r, db*.8+.10*w*(am-aa))/w); pos -= w*.60/LEN; row += 1
Pp, Pn, Pb, Ps, Pv = map(np.concatenate, (Pp, Pn, Pb, Ps, Pv)); plant(B['BodyScales'], Pp, Pn, Pb, Ps, vein(Pv, .42, .95), tone=(R.random(len(Pp))-.5)*.30); print('body scales', len(Pp), 'rows', row)
# ── 배판: 가로로 넓은 판이 겹쳐 이어지고, 로고처럼 옆 끝이 가시로 뻗는다
pos = .998; K = 17
while pos > .018:
    r = float(RAD(pos)); h = r*.40; s0, s1 = pos, pos-h*1.35/LEN; a = np.linspace(np.pi-.92, np.pi+.92, K); e = np.abs(np.linspace(-1, 1, K)); g = []; c = []
    for k, (f, lift, cc) in enumerate(((0, .02, .15), (.35, .075, .55), (.75, .115, .82), (1., .10, .95), (.97, .02, .25))): uu_ = s0+(s1-s0)*f-(e**5)*h*.75/LEN*f; g.append(surf(np.clip(uu_, .001, 1), a, r*lift*(1-.35*e**4)+.006)[0]); c.append(np.clip(cc-.45*e**6, 0, 1))
    B['BellyPlates'].add(np.stack(g).reshape(-1, 3), quads(5, K, False), np.concatenate(c), 'belly')
    if pos > .06:
        for sg in (-1, 1): q, n = surf(A([pos-h*.6/LEN]), A([np.pi+sg*.98]), .02); t = -at(tt, A([pos]))[0]; q, n = q[0], n[0]; sweep(B['Fins'], [q, q+n*r*.13+t*r*.26, q+n*r*.17+t*r*.62], lambda x: r*.10*(1-x)**.8+.002, 'fin', up=n, flat=.45, sides=6, n=8, c0=.15, c1=.95)
    pos -= h/LEN
# ── 등지느러미: 불꽃 같은 가시
pos = .965; i = 0
while pos > .022:
    r = float(RAD(pos)); q, n = surf(A([pos]), A([0.]), -.03); q, n = q[0], n[0]; t = -at(tt, A([pos]))[0]; L = r*(.78+.20*(i % 2)); sd = at(ll, A([pos]))[0]; sweep(B['Spines'], [q-t*r*.1, q+n*L*.45+t*L*.22, q+n*L*.80+t*L*.72, q+n*L*.92+t*L*1.35], lambda x: r*.30*(1-x)**.75*(1-.25*np.sin(3*x))+.003, 'antler', up=sd, flat=.20, sides=8, n=14, c0=.05, c1=.88); pos -= r*.50/LEN; i += 1
# ── 머리
v, f, n = solid(head_sdf, (-1.2, -.8, -1.), (1.75, .8, .95), .019); c = v[f].mean(1); fn = nz(np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]])); fn *= np.sign(head_sdf(c+fn*.01)-head_sdf(c-fn*.01))[:, None]
ay = np.abs(c[:, 1]); lo = -.33-.30*np.clip(c[:, 0], -.2, 1.2); inside = (c[:, 0] > .02) & (c[:, 0] < 1.36) & (ay < .27) & (((fn[:, 2] < -.05) & (c[:, 2] < -.06) & (c[:, 2] > np.maximum(lo+.02, -.36)) & (ay < .17)) | ((fn[:, 2] > .05) & (c[:, 2] < -.28) & (c[:, 2] < lo+.17) & (ay < .13) & (c[:, 0] < .90)))
tone = np.clip(.34+.34*np.clip(v[:, 2]+.1, -.6, .6), .05, .85); belly = (fn[:, 2] < -.35) & (c[:, 2] < lo-.05) | ((c[:, 0] < -.30) & (fn[:, 2] < -.45) & (c[:, 2] < -.05)); rows = np.where(belly, ROW['belly'], ROW['skin']); hv = H(v)
B['Head'].add(hv, f[~inside], np.where(v[:, 2] < -.35, .55, tone), rows[~inside]); B['HeadMouth'].add(hv, f[inside], np.clip(.75+v[:, 2]*.6, .1, .8), 'mouth'); print('head tris', len(f), round(time.time()-T0, 1), flush=True)
# 머리 비늘: 이마 뒤, 볼, 목
def skin(verts, faces, fnorm): m = np.zeros_like(verts); [np.add.at(m, faces[:, i], fnorm) for i in range(3)]; return cKDTree(verts), nz(m)
def sow(verts, faces, size, tries=26):
    """표면을 빈틈없이 덮는 점. size: 면마다 비늘 크기(0이면 심지 않음). 간격이 크기를 따라 변해 큰 비늘에서 작은 비늘로 이어진다"""
    use = np.flatnonzero(size > 0); f, sz = faces[use], size[use]; a, b, c_ = verts[f[:, 0]], verts[f[:, 1]], verts[f[:, 2]]; w = np.linalg.norm(np.cross(b-a, c_-a), axis=1)/sz**2; k = R.choice(len(f), int(w.sum()*tries), p=w/w.sum())
    q = R.random((len(k), 2)); fl = q.sum(1) > 1; q[fl] = 1-q[fl]; p = a[k]+(b-a)[k]*q[:, :1]+(c_-a)[k]*q[:, 1:]; gap = sz[k]*.56; cell = gap.max(); g = np.floor(p/cell).astype(int); grid_ = {}; keep = []
    for i in range(len(p)):
        x, y, z = g[i]; near = [j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for dz in (-1, 0, 1) for j in grid_.get((x+dx, y+dy, z+dz), ())]
        if near and (np.sum((p[near]-p[i])**2, 1) < gap[i]*gap[near]).any(): continue
        grid_.setdefault((x, y, z), []).append(i); keep.append(i)
    return p[keep], use[k[keep]]
sgn = np.sign(c[:, 1])[:, None]; eye_d = np.linalg.norm((c-np.concatenate([0*sgn+.375, sgn*.30, 0*sgn+.283], 1))/A([1.25, 1., 1.]), axis=1)
lipz = np.interp(c[:, 0], [-.05, .36, .78, 1.26], [-.17, -.125, -.175, -.155]); upper = (c[:, 2] > lo+.10) & ~((c[:, 0] > .95) & (c[:, 2] < -.42))
nos = np.linalg.norm((c-np.concatenate([0*sgn+1.51, sgn*.185, 0*sgn+.145], 1))/A([1.3, 1., 1.]), axis=1)-.050; front = np.clip((c[:, 0]-.92)/.14, 0, 1)
edge = np.minimum.reduce([nos, eye_d-.135, np.where(upper & (c[:, 0] > -.02) & (c[:, 0] < 1.30), c[:, 2]-lipz-.035+.12*front, 9.), np.where(~upper & (c[:, 0] > .0), (np.abs(fn[:, 1])-.35)*.3+.5*front, 9.)])      # 콧구멍, 눈꺼풀, 입술까지의 여유. 코와 턱 끝은 끝까지 덮는다
base = np.interp(c[:, 0], [-.9, -.25, .25, .70, 1.30, 1.58], [.150, .128, .092, .064, .044, .034]); size = np.where((edge > 0) & ~belly & ~inside, base*np.clip(.50+edge/.12, .5, 1), 0.)
p, k = sow(v, f, size); pa = p*A([1, 0, 1])+np.abs(p)*A([0, 1, 0]); hv_ = np.minimum.reduce([seg(pa, (.74, .20, .24), (.40, .345, .40), 0, 0), seg(pa, (.40, .345, .40), (-.42, .56, .80), 0, 0), seg(pa, (.36, .37, .14), (-.10, .48, .02), 0, 0), seg(pa, (-.10, .48, .02), (-.80, .46, .05), 0, 0), seg(pa, (.62, 0, .36), (1.40, 0, .24), 0, 0)])
plant(B['LimbScales'], p, fn[k], nz(np.stack([-np.ones(len(p)), np.zeros(len(p)), .02+np.where(upper[k], 1.6, -1.6)*np.clip(fn[k][:, 0], 0, 1)*front[k]], 1)), size[k], vein(hv_/size[k], .50, 1.15), tone=(R.random(len(p))-.5)*.25, lift=.62, hug=skin(v, f, fn), xf=H); print('head scales', len(p))
HSK = skin(v, f, fn)      # 머리 표면: 털 뿌리를 붙일 때 쓴다
S2 = (1, -1); my = lambda pts, s: [H((x, y*s, z)) for x, y, z in pts]
def ball(dst, c, r, tf, ramp, n=24): a, b = np.meshgrid(np.linspace(0, np.pi, n), np.arange(n)/n*2*np.pi, indexing='ij'); d = np.stack([np.cos(a), np.sin(a)*np.cos(b), np.sin(a)*np.sin(b)], -1).reshape(-1, 3); return d
def antler(branches, step=.0105, seed=3):
    """가지들을 거리장으로 이어 붙여 한 덩어리로 만들고 골, 주름, 돌기, 뿌리 테를 새긴다. 가지: (점들, 반지름, 줄기에서 갈라지는 위치 0..1, 끝의 위치, 가늘어지는 정도)"""
    rg = np.random.default_rng(seed); C, RR, TT, A1, A2, SS, ID = [], [], [], [], [], [], []
    for k, (q, w, c0, c1, e) in enumerate(branches): p = curve(q, 420); u = np.linspace(0, 1, 420); t, a, b = frames(p, A([0, 1., 0])); C.append(p); RR.append(w*(1-u)**e+.003); TT.append(c0+(c1-c0)*u); A1.append(a); A2.append(b); SS.append(np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])); ID.append(np.full(420, k))
    trees = [cKDTree(p) for p in C]; allp = np.concatenate(C); lo, hi = allp.min(0)-.2, allp.max(0)+.2; ax = [np.arange(l, h, step) for l, h in zip(lo, hi)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); sh = P.shape[:3]; P = P.reshape(-1, 3); D = np.full(len(P), .2)
    near = np.flatnonzero(cKDTree(allp).query(P, distance_upper_bound=.24, workers=-1)[0] < .24); d = None
    for tr, r_ in zip(trees, RR): x, ix = tr.query(P[near], workers=-1); x = x-r_[ix]; d = x if d is None else smin(d, x, .045)
    D[near] = d; v, f, n, _ = marching_cubes(D.reshape(sh).astype(np.float32), 0, spacing=(step,)*3); v = v+lo; f = f[:, ::-1]
    ds = np.stack([(tr.query(v)[0]-r_[tr.query(v)[1]]) for tr, r_ in zip(trees, RR)], 1); wt = np.exp(-np.clip(ds, -.1, 1)/.012); wt /= wt.sum(1, keepdims=True); disp = 0.; tone = 0.; fn_ = np.cross(v[f[:, 1]]-v[f[:, 0]], v[f[:, 2]]-v[f[:, 0]]); vn = np.zeros_like(v); [np.add.at(vn, f[:, i], fn_) for i in range(3)]; vn = nz(vn); vn *= np.sign(np.median(np.sum(vn*(v-allp[cKDTree(allp).query(v)[1]]), 1)))
    for k, tr in enumerate(trees):
        ix = tr.query(v)[1]; o = v-C[k][ix]; th = np.arctan2(np.sum(o*A1[k][ix], 1), np.sum(o*A2[k][ix], 1)); l = SS[k][ix]; r_ = RR[k][ix]; tt_ = TT[k][ix]; m = 4 if k == 0 else 3
        g = np.abs(np.sin(m*(th+.55*l)+.45*np.sin(l*5+k))); fine = np.abs(np.sin((2*m+3)*(th+.5*l)+.8*np.sin(l*6)))          # 비틀리며 올라가는 굵은 골과 가는 골
        ring = np.sin(l*62+1.6*np.sin(3*th)+k)*np.clip(1-tt_*1.5, 0, 1)                                                                         # 밑동의 가로 주름
        cor = np.exp(-((l-.17)/.035)**2)*(1+.45*np.sin(7*th))*(k == 0)
        disp = disp+wt[:, k]*r_*(-.26*np.exp(-(g/.24)**2)+.05*(fine**.6-.7)+.045*ring+.30*cor); crack = np.exp(-(g/.16)**2); tone = tone+wt[:, k]*(tt_*.86-.07*(1-fine)-.30*tt_*np.exp(-(g/.30)**2)+crack*np.clip(.48-.60*tt_, 0, 1)*(.65+.35*np.sin(l*9+k*2+th)))
    pick = rg.choice(len(v), 90, p=np.clip(1-tone*1.2, .02, 1)/np.clip(1-tone*1.2, .02, 1).sum()); dd, ip = cKDTree(v[pick]).query(v); sz_ = rg.uniform(.010, .022, 90)[ip]; bump = np.clip(1-(dd/sz_)**2, 0, 1)**.7; disp = disp+bump*sz_*.45; return v+vn*disp[:, None], f, np.clip(tone+.10*bump, .02, .98)      # 오톨도톨한 돌기
ANT = antler([([(-.20, .19, .46), (-.46, .30, .86), (-.86, .46, 1.26), (-1.22, .56, 1.72), (-1.42, .52, 2.24), (-1.66, .40, 2.70)], .148, .02, 1., .62)]+[(q, w, c, 1., .70) for q, w, c in ((((-.40, .28, .78), (-.36, .44, 1.06), (-.22, .54, 1.36)), .070, .25), (((-.80, .44, 1.20), (-1.16, .62, 1.30), (-1.56, .76, 1.44), (-1.86, .78, 1.76)), .085, .42), (((-1.12, .54, 1.56), (-1.00, .70, 1.88), (-.80, .78, 2.18)), .070, .55), (((-1.34, .55, 1.98), (-1.66, .68, 2.12), (-1.96, .74, 2.42)), .060, .68), (((-1.46, .50, 2.34), (-1.34, .52, 2.60), (-1.18, .50, 2.82)), .048, .80), (((-.62, .36, 1.02), (-.60, .22, 1.18), (-.50, .12, 1.36)), .048, .34), (((-1.62, .765, 1.47), (-1.72, .90, 1.60), (-1.74, .98, 1.80)), .036, .72))])
FHN = antler([([(.16, 0, .46), (.13, 0, .70), (-.02, 0, .98), (-.24, 0, 1.22)], .088, .05, 1., .75)], .013, 5); print('antler tris', len(ANT[1]), round(time.time()-T0, 1), flush=True)
for s in S2:
    d = ball(None, 0, 0, None, None); look = nz(A([.50, s*.84, .10])); e1 = nz(np.cross(look, [0, 0, 1.])); e2 = np.cross(e1, look); dv = d[:, :1]*look+d[:, 1:2]*e1+d[:, 2:]*e2; eq = quads(24, 24); eq = eq[d[eq, 0].min(1) > .28]; B['Eyes'].add(H(A([.375, s*.262, .283])+.108*dv), eq, np.interp(d[:, 0], [.3, .7, 1], [.25, .6, .98]), 'eye')
    ho = lambda x: .135*HS*(1-x)**.72+.004
    B['Horns'].add(H(ANT[0]*A([1, s, 1])), ANT[1] if s > 0 else ANT[1][:, ::-1], ANT[2], 'antler')
    # 긴 수염: 마디가 있는 줄기, 뿌리 쪽의 잔비늘, 끝으로 흐르는 가는 털
    for wq, wr, nh in (([(1.36, .20, .02), (1.50, .48, .16), (1.42, .88, .34), (1.05, 1.22, .20), (.55, 1.42, -.16), (.0, 1.62, -.22), (-.55, 1.92, .10), (-1.15, 2.15, .30), (-1.75, 2.25, -.05), (-2.35, 2.5, -.35), (-3.0, 2.9, -.10), (-3.5, 3.2, .45), (-3.3, 3.3, 1.0), (-2.7, 3.2, 1.05)], .034, 60), ([(1.17, .13, .04), (1.15, .38, .03), (1.04, .56, -.13), (.85, .74, -.42), (.45, .86, -.60), (.05, 1.02, -.52), (-.35, 1.20, -.62), (-.70, 1.30, -.92)], .021, 22)):
        wp = my(wq, s); wrad = lambda x: wr*HS*(1-x)**.75*(1-.25*np.exp(-x*30))+.003; sweep(B['Whiskers'], wp, lambda x: wrad(x)*(1+.16*np.abs(np.sin(x*len(wq)*13))**.5-.10), 'hair', sides=10, n=len(wq)*46, c0=.22, c1=1.)
        cp = curve(wp, 900); ct_, ca, cb = frames(cp, A([0, 0, 1.])); cl = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(cp, axis=0), axis=1))]); l = .02; k = 0; Q = [[], [], [], []]
        while l < cl[-1]*.62:
            ix = np.searchsorted(cl, l); rr = wrad(ix/899); an = (np.arange(7)+.5*(k % 2))/7*2*np.pi; nn = np.cos(an)[:, None]*ca[ix]+np.sin(an)[:, None]*cb[ix]; sz = 2*np.pi*rr/7*1.25*np.interp(l/cl[-1], [.40, .62], [1, .55]); Q[0].append(cp[ix]+nn*rr*.93); Q[1].append(nn); Q[2].append(np.repeat(ct_[ix][None], 7, 0)); Q[3].append(np.full(7, sz)); l += max(sz, .02)*.62; k += 1
        Q = [np.concatenate(q) for q in Q]; plant(B['LimbScales'], *Q, ROW['whisker0']+np.clip(np.linspace(-.8, WN-.2, len(Q[0]))+R.uniform(-.4, .4, len(Q[0])), 0, WN-1).round().astype(int), tone=(R.random(len(Q[0]))-.5)*.25, lift=.55)
        for i in range(nh):
            x = R.uniform(.22, .98)**.8; ix = int(x*899); o = nz(np.cos(a_ := R.random()*6.3)*ca[ix]+np.sin(a_)*cb[ix]); sweep(B['Whiskers'], [cp[ix], cp[ix]+ct_[ix]*(L_ := R.uniform(.22, .55)*(wr/.034)**.5)*.4+o*L_*.07, cp[ix]+ct_[ix]*L_*.75+o*L_*R.uniform(.09, .18)+A([0, 0, -.02]), cp[ix]+ct_[ix]*L_*1.1+o*L_*R.uniform(.10, .30)+R.normal(size=3)*.03], lambda x: .011*(1-x)**.8+.0012, 'hair', sides=4, n=12, c0=.35, c1=1.)
    tooth = lambda a, b, r: sweep(B['Teeth'], my([a, [(a[i]+b[i])/2+(.02 if i == 0 else 0) for i in range(3)], b], s), lambda x: r*HS*(1-x)**.8+.001, 'horn', up=(0, 1, 0), sides=8, n=9, c0=.55, c1=1.)
    tooth((1.24, .150, -.17), (1.20, .165, -.50), .050); tooth((1.40, .085, -.17), (1.40, .09, -.33), .028); tooth((1.06, .115, -.58), (1.02, .150, -.33), .040)
    for i, x in enumerate(np.linspace(.28, 1.08, 8)): tooth((x, .235-.075*x, -.13-.035*x), (x-.02, .24-.075*x, -.235-.035*x-.02*(i % 2)), .026)
    for i, x in enumerate(np.linspace(.36, .92, 6)): z = -.37-.215*(x-.2)/.8*1.25; tooth((x, .215-.10*x, z), (x-.02, .225-.10*x, z+.12), .024)
    # 턱과 볼의 가시 (로고의 뾰족한 턱선)
    for a, d, L, r in (((.62, .19, -.60), (-.55, .10, -.55), .34, .050), ((.28, .26, -.50), (-.75, .16, -.50), .44, .060), ((-.04, .33, -.40), (-.85, .30, -.42), .56, .070), ((-.16, .43, -.20), (-.90, .45, -.22), .62, .072), ((-.26, .46, .02), (-.95, .50, .04), .62, .068), ((-.28, .46, .24), (-.95, .46, .28), .58, .060)):
        a, d = A(a), nz(A(d)); q = [a-d*.06, a+d*L*.4+A([0, .03, -.03]), a+d*L*.8, a+d*L+A([0, 0, .10])]; sweep(B['Fins'], my(q, s), lambda x: r*HS*1.5*(1-x)**.8+.002, 'fin', up=(0, s*1., .3), flat=.35, sides=8, n=14, c0=.08, c1=1.)
B['Horns'].add(H(FHN[0]), FHN[1], FHN[2], 'antler')      # 이마의 작은 뿔
sweep(B['HeadMouth'], [H(q) for q in ((.10, 0, -.42), (.42, .0, -.44), (.70, .0, -.49), (.90, .0, -.49), (1.00, .0, -.42), (1.00, .0, -.33))], lambda x: .118*HS*(1-x**3.2)**.6*(1-.28*x)+.004, 'mouth', flat=.42, sides=16, n=44, c0=.34, c1=.70)      # 혀: 아랫니 안쪽에서 끝나고 끝이 위로 말린다
# ── 갈기: 끝이 가늘어지는 머리털 다발
def lock(root, d0, d1, L, r, wave=.12, flat=.38, up=None, c0=.0, c1=1., ramp='hair'):
    d0, d1 = nz(A(d0, float)), nz(A(d1, float)); sd = nz(np.cross(d0, d1)+1e-3*R.normal(size=3)); ph = R.random()*6.3; q = [root-d0*.05]; p = A(root, float)
    for k in range(1, 7): x = k/6; d = nz(d0*(1-x)+d1*x); p = p+d*L/6; q.append(p+sd*np.sin(ph+x*5.2)*wave*L*x*.5+np.cross(sd, d)*np.cos(ph+x*4.1)*wave*L*x*.35)
    sweep(B['Mane'], q, lambda x: r*np.interp(x, [0, .12, .4, 1], [.65, 1, .85, 0])+.002, ramp, up=sd if up is None else up, flat=flat, sides=8, n=22, c0=c0, c1=c1)
    for k in range(3): o = nz(sd*R.normal()+np.cross(sd, d1)*R.normal()); e_ = R.uniform(.9, 1.18); sweep(B['Mane'], [root+(q_-root)*(1+(e_-1)*i/6)+o*r*(.55+1.5*(i/6)**1.5) for i, q_ in enumerate(q)], lambda x: r*.20*np.interp(x, [0, .2, 1], [.8, 1, 0])+.0015, ramp, sides=4, n=18, c0=c0+.1, c1=1.)
for i in range(135):   # 머리 뒤와 목덜미
    a = R.uniform(-1.75, 1.75); x = R.uniform(-.98, -.36); rr = .44-.05*x; root = A([x, np.sin(a)*rr*.98, np.cos(a)*rr+.10+.09*x]); o = A([0, np.sin(a), np.cos(a)]); lock(H(root), Hd(o*.75+A([-.9, 0, .15])), Hd(o*.25+A([-1., 0, -.15+.45*np.cos(a)])), R.uniform(1.0, 2.25)*(1.0 if abs(a) < 1.2 else .75), R.uniform(.055, .095), c1=R.uniform(.75, 1.), ramp='hair')
for i in range(95):   # 목덜미를 따라 내려오는 갈기
    pu = 1-.085*(i/95)**1.1; a = R.uniform(-.62, .62); q, n = surf(A([pu]), A([a]), -.02); t = -at(tt, A([pu]))[0]; lock(q[0], n[0]+t*.6, t+n[0]*.35, R.uniform(.8, 1.35)*(1-.45*i/95), R.uniform(.05, .085), c1=R.uniform(.75, 1.), ramp='hair')
def fur(path_, n, d0, d1, L, r_, spread):   # 머리 표면의 선을 따라 털을 심는다 (머리 좌표)
    pp = curve(path_, 60)
    for i in range(n):
        for s in S2: x = (i+R.uniform(.1, .9))/n; q = pp[int(x*59)]*A([1, s, 1])+R.normal(size=3)*spread; k = HSK[0].query(q)[1]; q, m = HSK[0].data[k], HSK[1][k]; a, b = A(d0(x), float)*A([1, s, 1]), A(d1(x), float)*A([1, s, 1]); lock(H(q-m*.01), Hd(nz(a)+m*.35), Hd(nz(b)+m*.12), L(x)*R.uniform(.8, 1.2), r_*R.uniform(.8, 1.2), wave=.10, c0=.12, c1=1., ramp='hair')
fur([(.62, .25, .28), (.40, .36, .42), (.20, .42, .52), (.02, .46, .60)], 17, lambda x: (-1, .25, .35), lambda x: (-1, .35, .55-.2*x), lambda x: .26+.34*x, .026, .012)      # 눈썹
fur([(.40, .36, .15), (.22, .42, .12), (.04, .48, .14), (-.08, .48, .26)], 15, lambda x: (-1, .25, -.25), lambda x: (-1, .30, -.35+.5*x), lambda x: .22+.30*x, .024, .014)      # 눈 밑에서 볼로
fur([(.10, .45, -.02), (-.10, .50, -.08), (-.28, .50, .0), (-.36, .50, .16)], 14, lambda x: (-1, .30, -.45), lambda x: (-1, .25, -.55+.4*x), lambda x: .42+.25*x, .032, .02)      # 볼 뒤
for s in S2:   # 아래턱 수염
    for i in range(9): x = R.uniform(.45, 1.12); lock(H((x, s*R.uniform(.0, .10), -.70)), Hd((-.15, s*.12, -1)), Hd((-.75, s*.10, -.7)), R.uniform(.45, .85), .040, c1=.95, ramp='hair')
for i in range(46):   # 꼬리 끝 털
    a = R.random()*2*np.pi; pu = R.uniform(.002, .034); q, n = surf(A([pu]), A([a]), -.01); t = -at(tt, A([pu]))[0]; lock(q[0], t+n[0]*.75, t+n[0]*R.uniform(-.1, .35)+A([0, 0, .1]), R.uniform(.8, 1.75), R.uniform(.05, .085), wave=.2, c1=R.uniform(.8, 1.))
# ── 다리: 어깨, 팔꿈치, 손목, 발가락 네 개와 며느리발톱
def leg(pu, side, elbow, wrist, fwd, down, rs, spread=1., grip=0., name=''):
    elbow, wrist, rs = A(elbow, float)*1.28, A(wrist, float)*1.28, rs*1.32      # 굵은 몸통에 맞춘 다리 크기
    q, n = surf(A([pu]), A([side*1.95]), -.24); sh = q[0]; r = float(RAD(pu)); E, Wr = sh+A(elbow, float), sh+A(elbow, float)+A(wrist, float); fw = nz(A(fwd, float)); dn = nz(A(down, float)-fw*np.dot(down, fw)); sd = np.cross(dn, fw); palm = Wr+fw*.20*rs
    toes = []
    for k, a in enumerate((-.62, -.20, .22, .64)): d = nz(fw*np.cos(a*spread)+sd*np.sin(a*spread)); b0 = palm+d*.10*rs; b1 = b0+(d*.36-dn*(.10-.12*grip))*rs; b2 = b1+(d*(.24-.16*grip)+dn*(.14+.16*grip))*rs; toes.append((b0, b1, b2, nz(d*(.75-.95*grip)+dn*(.75+.2*grip)), d))
    d = nz(-fw*.8+sd*.35*side+dn*.1); b0 = Wr; toes.append((b0, b0+(d*.22-dn*.02)*rs, b0+(d*.36+dn*.14)*rs, nz(d*(.5-.2*grip)+dn*.9), d))
    def f(P):
        g = smin(ell(P, sh, (r*.62, r*.52, r*.66)), seg(P, sh, E, .30*rs, .20*rs), .20); g = smin(g, seg(P, sh*.45+E*.55, E, .235*rs, .17*rs), .1); g = smin(g, seg(P, E, Wr, .185*rs, .115*rs), .06); g = smin(g, seg(P, E*.72+Wr*.28, E*.5+Wr*.5, .19*rs, .15*rs), .08); g = smin(g, seg(P, Wr, palm, .13*rs, .16*rs), .08)
        for b0, b1, b2, _, _ in toes: g = smin(g, smin(seg(P, b0, b1, .095*rs, .072*rs), seg(P, b1, b2, .078*rs, .058*rs), .02), .035)
        return g
    pts = np.stack([sh, E, Wr, palm]+[b for t in toes for b in t[:3]]); v, fc, n = solid(f, pts.min(0)-.5, pts.max(0)+.5, .028); B['Legs'].add(v, fc, np.clip(.42+.16*nz(v-Wr)[:, 2], .1, .8), 'skin')
    for b0, b1, b2, cd, d in toes: sweep(B['Claws'], [b2-cd*.03, b2+cd*.16*rs+d*.05*rs, b2+cd*.33*rs+d*.02*rs, b2+cd*.46*rs-d*.08*rs], lambda x: .060*rs*(1-x)**.7+.002, 'antler', sides=10, n=14, c0=.1, c1=.52)
    c = v[fc].mean(1); fn = nz(np.cross(v[fc[:, 1]]-v[fc[:, 0]], v[fc[:, 2]]-v[fc[:, 0]])); ax = np.where((np.linalg.norm(c-sh, axis=1) < np.linalg.norm(c-Wr, axis=1))[:, None], nz(E-sh), nz(Wr-E)); fn *= np.sign(f(c+fn*.01)-f(c-fn*.01))[:, None]
    toe = np.min([np.minimum(np.linalg.norm(c-b1, axis=1), np.linalg.norm(c-b2, axis=1)) for _, b1, b2, _, _ in toes], 0); m = np.minimum(toe-.10*rs, .25*rs+np.sum((c-palm)*-dn, 1)); past = np.sum((c-Wr)*nz(Wr-E), 1); size = np.where(m > 0, np.interp(past, [-.9*rs, -.2*rs, .25*rs], [.150, .110, .070])*rs*np.clip(.5+m/(.18*rs), .5, 1), 0.)
    p, k = sow(v, fc, size, 18); lv = np.abs(np.sum(fn[k]*np.cross(ax[k], dn), 1)+.25*np.sin(p[:, 0]*5+p[:, 2]*4))+np.where(np.sum(fn[k]*dn, 1) > .3, 9, 0); plant(B['LimbScales'], p, fn[k], ax[k], size[k], vein(lv, .13, .32), tone=(R.random(len(p))-.5)*.25, lift=.65, hug=skin(v, fc, fn))
    bk = nz(E-(sh+Wr)/2)
    for i in range(12): lock(E+R.normal(size=3)*.05-bk*.02, bk+R.normal(size=3)*.35, bk*.7+A([-.6, 0, .55])+R.normal(size=3)*.2, R.uniform(.5, 1.0)*rs, .055*rs, c1=.95)     # 팔꿈치 털
    return palm, fw, dn
pf = leg(UA(470, 407), 1, (.10, -.60, -.50), (-.85, -.20, -.10), (-1, .0, .15), (.25, .0, -1), 1.2, 1.15, .55)      # 여의주를 쥔 앞발
leg(UA(452, 404), -1, (.45, .60, -.25), (-.75, .25, -.45), (-1, .25, -.15), (.1, 0, -1), 1.18, 1.2, .12)
leg(UA(395, 696), -1, (-.30, -.55, -.40), (.55, -.12, -.72), (1, -.15, -.15), (0, 0, -1), 1.1, 1.15, .1); leg(UA(415, 692), 1, (-.50, .50, -.25), (.30, .22, -.80), (1, .2, -.35), (-.1, 0, -1), 1.08, 1.15, .1)
# ── 여의주
pearl = pf[0]+pf[1]*.55+pf[2]*.58; pr = .50; bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=pr, location=tuple(pearl)); o = bpy.context.object; o.name = 'Pearl'; [c_.objects.unlink(o) for c_ in list(o.users_collection)]; COL.objects.link(o); bpy.ops.object.shade_smooth(); pm = bpy.data.materials.new('Pearl'); pm.use_nodes = True; b = pm.node_tree.nodes['Principled BSDF']
for k, x in {'Base Color': (.02, .25, .40, 1), 'Roughness': .06, 'Coat Weight': 1., 'Emission Color': (.06, .62, .95, 1), 'Emission Strength': 1.1}.items(): b.inputs[k].default_value = x
o.data.materials.append(pm)
# ── 기운: 몸을 감아 도는 빛의 띠와 빛가루 (Aura, Motes 물체. 필요 없으면 숨기면 된다)
for u0, u1, a0, turn, w, o0 in ((.88, .64, .3, 1.0, .30, .50), (.62, .36, 2.6, -1.0, .34, .55), (.36, .08, 1.0, 1.1, .26, .45)):
    x = np.linspace(0, 1, 15); q, n = surf(u0+(u1-u0)*x, a0+turn*2*np.pi*x, 0.); q = q+n*(o0+.35*np.sin(np.pi*x)+.5*x**3+.12*np.sin(x*17))[:, None]; sweep(B['Aura'], q, lambda x: w*np.sin(np.pi*min(1, x*1.02))**.7*(1-.35*x)+.002, 'aura', flat=.05, sides=10, n=150, c0=.95, c1=.1)
OC = A([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1.7], [0, 0, -1.7]], float); OF = A([[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]])
for i in range(300): q, n = surf(A([R.uniform(.03, 1)]), A([R.uniform(-np.pi, np.pi)]), 0.); B['Motes'].add(q[0]+n[0]*(.35+R.exponential(.75))+R.normal(size=3)*.2+OC*(.013+.030*R.random()**3), OF, R.uniform(.5, 1.), 'aura')
objs = [m.done() for m in B.values()]+[o]; print('tris', sum(len(p.vertices)-2 for q in objs for p in q.data.polygons), round(time.time()-T0, 1), flush=True)
# ── 미리보기
w = bpy.data.worlds.new('W'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc, sp, rp = (nt.nodes.new(x) for x in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeValToRGB')); nt.links.new(tc.outputs['Generated'], sp.inputs[0]); mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; nt.links.new(sp.outputs[2], mp.inputs[0]); nt.links.new(mp.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0]); rp.color_ramp.elements[0].color = (.004, .012, .030, 1); rp.color_ramp.elements[0].position = .2; rp.color_ramp.elements[1].color = (.05, .16, .26, 1); rp.color_ramp.elements[1].position = .75; bg.inputs[1].default_value = .75
def lamp(n, loc, e, size, c): l = bpy.data.lights.new(n, 'AREA'); l.energy = e; l.size = size; l.color = c; q = bpy.data.objects.new(n, l); SC.collection.objects.link(q); q.location = loc; q.rotation_euler = (Vector((0, 0, 6))-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
lamp('Key', (7, -15, 18), 1300, 6, (.70, .86, 1)); lamp('Rim', (-8, 13, 16), 4200, 6, (.35, .85, 1)); lamp('Rim2', (12, 12, 3), 3000, 6, (.20, .75, 1)); lamp('Fill', (13, -4, 4), 250, 8, (.5, .8, 1))
pl = bpy.data.lights.new('PearlLight', 'POINT'); pl.energy = 60; pl.color = (.2, .85, 1); pl.shadow_soft_size = .5; q = bpy.data.objects.new('PearlLight', pl); SC.collection.objects.link(q); q.location = tuple(pearl+A([-.1, -.9, -.2]))
for s in S2: el = bpy.data.lights.new('EyeLight', 'POINT'); el.energy = 4; el.color = (.10, .85, 1); el.shadow_soft_size = .05; q = bpy.data.objects.new('EyeLight', el); SC.collection.objects.link(q); q.location = tuple(H((.47, s*.46, .30)))      # 눈빛이 눈가 비늘에 비친다
bm = bpy.data.materials.new('Backdrop'); bm.use_nodes = True; nt = bm.node_tree; nt.nodes.clear(); N_ = lambda t, **k: [x := nt.nodes.new('ShaderNode'+t), [setattr(x, a, b) for a, b in k.items()]][0]; lk = nt.links.new
tc, mp, no, vl, r1, mx, r2, em, ou = N_('TexCoord'), N_('Mapping'), N_('TexNoise'), N_('VectorMath', operation='LENGTH'), N_('MapRange', interpolation_type='SMOOTHERSTEP'), N_('Math', operation='MULTIPLY_ADD'), N_('ValToRGB'), N_('Emission'), N_('OutputMaterial')
lk(tc.outputs['Object'], mp.inputs[0]); mp.inputs[3].default_value = (1.5, 2.8, 1); lk(mp.outputs[0], no.inputs[0]); no.inputs['Scale'].default_value = 1.5; no.inputs['Detail'].default_value = 7; no.inputs['Distortion'].default_value = .5; lk(tc.outputs['Object'], vl.inputs[0]); lk(vl.outputs['Value'], r1.inputs[0]); r1.inputs[1].default_value = 0; r1.inputs[2].default_value = 1.15; r1.inputs[3].default_value = .62; r1.inputs[4].default_value = 0
lk(no.outputs[0], mx.inputs[0]); mx.inputs[1].default_value = .55; r1b = N_('Math', operation='ADD'); lk(r1.outputs[0], r1b.inputs[0]); r1b.inputs[1].default_value = -.12; lk(r1b.outputs[0], mx.inputs[2]); lk(mx.outputs[0], r2.inputs[0]); e = r2.color_ramp.elements; e[0].position = .08; e[0].color = (.001, .004, .012, 1); e[1].position = .92; e[1].color = (.10, .46, .60, 1); x = e.new(.45); x.color = (.006, .040, .085, 1); lk(r2.outputs[0], em.inputs[0]); lk(em.outputs[0], ou.inputs[0])
bpy.ops.mesh.primitive_plane_add(size=2); BD = bpy.context.object; BD.name = 'Backdrop'; BD.data.materials.append(bm)
SC.use_nodes = True; ct = SC.node_tree; gl = ct.nodes.new('CompositorNodeGlare'); gl.glare_type = 'BLOOM'; gl.quality = 'HIGH'; print('glare', [i.name for i in gl.inputs])
for k_, x in {'Threshold': .85, 'Strength': .55, 'Size': .55, 'Saturation': 1.}.items():
    if k_ in gl.inputs: gl.inputs[k_].default_value = x
ct.links.new(ct.nodes['Render Layers'].outputs[0], gl.inputs[0]); ct.links.new(gl.outputs[0], ct.nodes['Composite'].inputs[0])
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; r = SC.render; r.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 32; SC.eevee.use_raytracing = True; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - High Contrast'; SC.view_settings.exposure = .05
def shot(n, p, t, lens, w, h): cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens; dv = (Vector(t)-Vector(p)); D_ = dv.length+16; BD.location = Vector(p)+dv.normalized()*D_; BD.rotation_euler = cam.rotation_euler; k_ = D_*18/lens*1.15; BD.scale = (k_, k_, 1); r.resolution_x, r.resolution_y = w, h; r.filepath = f'{HERE}/{n}.png'; bpy.ops.render.render(write_still=True)
hc = H((.05, 0, .1)); hd = lambda a, b, c_: tuple(hc+Hd(A([a, b, c_], float)))
FAST = 'head' in sys.argv
if not FAST: shot('preview_full', (1.5, -29, 6.4), (.1, 0, 6.0), 41, 1700, 1300)
shot('preview_head', hd(4.6, -4.6, .9), hd(-.3, 0, .5), 40, 1200, 1000); shot('preview_profile', hd(-.3, -9, 0), hd(-.7, 0, .25), 48, 1000, 1000)
if not FAST: shot('preview_back', (-17, 21, 12.5), (0, 0, 6.0), 38, 1700, 1300)
bpy.context.preferences.filepaths.save_version = 0; outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=HERE+'/blue_dragon.blend', compress=True)
if 'draft' not in sys.argv and not FAST:
    bpy.ops.object.select_all(action='DESELECT'); root = bpy.data.objects.new('BlueDragon', None); COL.objects.link(root); [setattr(q, 'parent', root) for q in objs]; [q.select_set(True) for q in objs+[root]]
    outward.fix(); bpy.ops.export_scene.gltf(filepath=HERE+'/blue_dragon.glb', use_selection=True); bpy.ops.wm.usd_export(filepath=HERE+'/blue_dragon.usdz', selected_objects_only=True, convert_world_material=False)
print('done', round(time.time()-T0, 1))
