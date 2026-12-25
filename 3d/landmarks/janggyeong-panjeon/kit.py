"""장경판전 모델이 쓰는 도구: 그림, 재질, 형상, 기와지붕, 공포와 단청이 있는 전각, 나무. 3d/landmarks/bulguksa/bulguksa.py에서 가져와 고쳤다."""
import bpy, os, sys, tempfile, numpy as np
from math import pi, cos, sin, hypot, atan2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; RG = np.random.default_rng(11)
A = np.array; lerp = lambda a, b, t: a+(b-a)*t; clamp = lambda x, a=0., b=1.: min(b, max(a, x))

# ── 색 (선형 값)
RED, REDD, GREEN, TEAL, JADE = (.185, .030, .022), (.095, .020, .015), (.034, .085, .050), (.060, .20, .155), (.050, .135, .085)
YEL, CREAM, BLUE, ORANGE, DARK = (.76, .43, .085), (.70, .60, .42), (.05, .09, .25), (.42, .10, .045), (.018, .013, .011)
OLD, NEW, WARM, GREY, TILE = (.58, .49, .37), (.76, .70, .60), (.62, .48, .33), (.40, .385, .35), (.60, .60, .605)

# ══ 그림(텍스처): 모두 여기서 그린다
TMP = tempfile.mkdtemp(); IMG = {}
def noise2(n, seed, octs=6, base=4, gain=.55):
    r = np.random.default_rng(seed); s = np.zeros((n, n)); a = 1.
    for o in range(octs):
        p = base*2**o
        if p > n: break
        g = r.random((p, p)); t = np.arange(n)/n*p; i = t.astype(int); f = t-i; f = f*f*(3-2*f); j = (i+1) % p
        s += a*((g[i][:, i]*(1-f)+g[i][:, j]*f)*(1-f[:, None])+(g[j][:, i]*(1-f)+g[j][:, j]*f)*f[:, None]); a *= gain
    return (s-s.min())/(s.max()-s.min())
def save(n, im, fmt='PNG'):
    f = f'{TMP}/{n}.{"jpg" if fmt == "JPEG" else "png"}'; im.save(f, fmt, quality=88); b = open(f, 'rb').read(); m = IMG[n] = bpy.data.images.new(os.path.basename(f), *im.size); m.source = 'FILE'; m.filepath = '//'+os.path.basename(f); m.pack(data=b, data_len=len(b)); return f   # load() 로 읽으면 임시 폴더 경로가 .blend 에 남는다
N1, N2 = noise2(512, 1), noise2(512, 2, 3, 96, .95)
sp = np.random.default_rng(3).random((512, 512)); g = .84+.07*(N1-.5)+.26*(N2-.5)-.16*(sp > .955)+.08*(sp < .06)
save('granite', Image.fromarray((np.clip(np.stack([g, g*.985, g*.96], -1), 0, 1)*255).astype('uint8')), 'JPEG')
# 기와: 가로가 한 장의 폭, 세로 네 장. 이음매에 그늘이 진다
v = np.linspace(0, 4, 256, endpoint=False); t = v % 1; k = np.random.default_rng(5).random((4, 1))[v.astype(int)]; g = (.44+.13*k)*np.where(t < .07, .42, 1)[:, None]*(1.10-.25*t[:, None])*np.ones((1, 256)); g = g*(.86+.28*noise2(256, 6, 6, 4, .7))
save('tile', Image.fromarray((np.clip(np.stack([g*.97, g*.99, g*1.03], -1), 0, 1)*255).astype('uint8')), 'JPEG')
# 단청 모음판 1024
AT = Image.new('RGB', (1024, 1024), (40, 74, 58)); D = ImageDraw.Draw(AT); REG = {}
C = dict(g=(50, 92, 72), dg=(26, 56, 46), t=(62, 132, 118), r=(142, 46, 36), o=(188, 104, 58), w=(206, 196, 170), b=(38, 56, 112), y=(190, 146, 66), k=(22, 22, 24), n=(110, 40, 30))
def region(n, x, y, w, h): REG[n] = ((x+1)/1024, 1-(y+h-1)/1024, (x+w-1)/1024, 1-(y+1)/1024); return x, y, w, h
def lotus(cx, cy, r, cols, m=8):
    for q, c in enumerate(cols):
        R = r*(1-q/len(cols)); D.ellipse([cx-R*.8, cy-R*.8, cx+R*.8, cy+R*.8], fill=C[c])
        for i in range(m): a = i/m*2*pi+q*pi/m; D.ellipse([cx+R*.62*cos(a)-R*.36, cy+R*.62*sin(a)-R*.36, cx+R*.62*cos(a)+R*.36, cy+R*.62*sin(a)+R*.36], fill=C[c])
def beam(n, y, h, mid):
    x0, y, w, h = region(n, 0, y, 1024, h); D.rectangle([0, y, w, y+h], fill=C['dg']); D.rectangle([300, y+h*.18, 724, y+h*.82], fill=C[mid]); D.rectangle([300, y+h*.18, 724, y+h*.24], fill=C['w'])
    for s in (0, 1):
        f = (lambda x: x) if s == 0 else (lambda x: 1023-x)
        for i, c in enumerate(['w', 'b', 'w', 'r', 'o', 'w', 't', 'dg']): e = 300-i*13; D.polygon([(f(0), y), (f(e-40), y), (f(e), y+h/2), (f(e-40), y+h), (f(0), y+h)], fill=C[c])
        lotus(f(118), y+h/2, h*.50, ['w', 'r', 'o', 'w', 't', 'y']); lotus(f(22), y+h/2, h*.42, ['t', 'b', 'w'], 6); lotus(f(190), y+h*.5, h*.22, ['w', 'b', 'y'], 6)
    D.rectangle([0, y, w, y+h*.07], fill=C['n']); D.rectangle([0, y+h*.93, w, y+h], fill=C['n'])
beam('beam', 0, 112, 't'); beam('beam2', 116, 84, 'g')
x, y, w, h = region('disc', 0, 208, 96, 96); D.rectangle([x, y, x+w, y+h], fill=C['g']); D.ellipse([x+3, y+3, x+w-3, y+h-3], fill=C['t']); lotus(x+48, y+48, 40, ['w', 'o', 'r', 'y'], 6)
x, y, w, h = region('sq', 100, 208, 64, 64); D.rectangle([x, y, x+w, y+h], fill=C['w']); D.rectangle([x+6, y+6, x+w-6, y+h-6], fill=C['t']); [D.ellipse([x+32+15*cos(a)-7, y+32+15*sin(a)-7, x+32+15*cos(a)+7, y+32+15*sin(a)+7], fill=C['w']) for a in np.arange(6)*pi/3]; D.ellipse([x+25, y+25, x+39, y+39], fill=C['k'])
x, y, w, h = region('maksae', 170, 208, 96, 96); D.rectangle([x, y, x+w, y+h], fill=(120, 120, 118)); D.ellipse([x+2, y+2, x+w-2, y+h-2], fill=(176, 174, 168)); D.ellipse([x+12, y+12, x+w-12, y+h-12], fill=(120, 119, 116)); [D.ellipse([x+48+22*cos(a)-10, y+48+22*sin(a)-10, x+48+22*cos(a)+10, y+48+22*sin(a)+10], fill=(178, 176, 170)) for a in np.arange(8)*pi/4]; D.ellipse([x+38, y+38, x+58, y+58], fill=(186, 184, 178))
x, y, w, h = region('po', 272, 208, 200, 96); D.rectangle([x, y, x+w, y+h], fill=(34, 66, 54)); D.polygon([(x, y+h), (x+20, y+30), (x+100, y+8), (x+180, y+30), (x+w, y+h)], fill=(64, 104, 84)); lotus(x+100, y+62, 30, ['w', 'r', 'o', 't'])
x, y, w, h = region('band', 480, 208, 256, 96); D.rectangle([x, y, x+w, y+h], fill=C['g']); D.rectangle([x, y+6, x+w, y+14], fill=C['w']); D.rectangle([x, y+14, x+w, y+20], fill=C['r']); D.polygon([(x, y+h)]+[(x+i*16, y+h-(34 if i % 2 else 6)) for i in range(17)]+[(x+w, y+h)], fill=C['r']); [lotus(x+32+64*i, y+46, 19, ['w', 'o', 't'], 6) for i in range(4)]
def door(n, x, y, w, h, hexa, faded):
    region(n, x, y, w, h); p, q = ((92, 172, 156), (52, 118, 108)) if not faded else ((102, 138, 118), (74, 92, 78)); D.rectangle([x, y, x+w, y+h], fill=(98, 42, 30) if faded else p); f = 9; low = int(h*.30)
    L = Image.new('RGB', (w-2*f, h-low-f), (24, 26, 25)); d = ImageDraw.Draw(L); s = 15
    for i in range(-60, 90): d.line([(i*s, 0), (i*s+1000, 1000)], fill=p, width=4); d.line([(i*s, 0), (i*s-1000, 1000)], fill=p, width=4); hexa and d.line([(0, i*s), (1000, i*s)], fill=q, width=3)
    AT.paste(L, (x+f, y+f)); D.rectangle([x+f, y+h-low+5, x+w-f, y+h-f], fill=(34, 60, 110) if not faded else (118, 62, 44)); D.rectangle([x+f, y+h-low+5, x+w-f, y+h-low+16], fill=p); lotus(x+w/2, y+h-low/2+4, low*.28, ['w', 'b', 'w', 't'] if not faded else ['y', 'r', 't'])
door('door', 0, 312, 160, 330, True, False); door('doorD', 166, 312, 160, 330, False, True)
FONT = os.environ.get('SIGN_FONT') or sys.exit('SIGN_FONT 에 현판 글씨용 글꼴(OFL, NotoSerifCJKkr-Bold.otf) 경로를 넣어 주세요. README 참고')
def font(px): return ImageFont.truetype(FONT, px)
def sign(n, x, y, w, h, s):   # 현판은 오른쪽에서 왼쪽으로 읽는다
    region(n, x, y, w, h); D.rectangle([x, y, x+w, y+h], fill=C['r']); D.rectangle([x+7, y+7, x+w-7, y+h-7], fill=C['g']); D.rectangle([x+13, y+13, x+w-13, y+h-13], fill=(16, 17, 24)); f = font(int(h*.60))
    if f: [D.text((x+w*(i+.62)/(len(s)+.24), y+h*.48), ch, font=f, fill=(232, 226, 208), anchor='mm', stroke_width=2, stroke_fill=(232, 226, 208)) for i, ch in enumerate(s[::-1])]
sign('s_dae', 332, 312, 300, 124, '大寂光殿'); sign('s_gu', 332, 442, 300, 124, '九光樓')
a = np.asarray(AT).astype(float)*(.86+.24*np.kron(N1, np.ones((2, 2))))[..., None]*(.90+.2*np.kron(N2, np.ones((2, 2))))[..., None]; save('dan', Image.fromarray(np.clip(a, 0, 255).astype('uint8')), 'JPEG')
# 잎 세 칸: 솔잎 다발, 단풍잎 무리, 멀리서 본 수관
L = Image.new('RGBA', (2048, 512), (70, 90, 50, 0)); d = ImageDraw.Draw(L); r = np.random.default_rng(8)
for _ in range(46):
    cx, cy = 256+r.normal()*86, 256+r.normal()*86; g = r.random()
    for a in np.linspace(0, 2*pi, 34): l = 62+r.random()*38; a += r.normal()*.08; x, y = cx+l*cos(a), cy+l*.72*sin(a); hypot(x-256, y-256) < 250 and d.line([(cx, cy), (x, y)], fill=(int(150+70*g), int(172+60*g), int(120+50*g), 255), width=4)
for _ in range(300):
    q, a = 222*r.random()**.6, r.random()*2*pi; cx, cy, s, b = 768+q*cos(a), 256+q*sin(a), 12+r.random()*10, r.random()*6; g = .62+.38*r.random(); pts = []
    for i in range(14): R = s*(1.1 if i % 2 == 0 else .42)*(1 if i else .7); pts.append((cx+R*cos(b+i/14*2*pi), cy+R*sin(b+i/14*2*pi)))
    d.polygon(pts, fill=(int(255*g), int(250*g), int(240*g), 255))
for i in range(1500):
    q, a = r.random()**.55, r.random()*2*pi; R = 190*(1+.14*sin(3*a+1)+.10*sin(5*a)+.07*sin(9*a+2)); cx, cy, s = 1280+q*R*cos(a), 256+q*R*sin(a), 7+r.random()*9; g = clamp(.50+.22*(256-cy)/200+.30*r.random()+.12*(i/1500)); d.ellipse([cx-s, cy-s*.7, cx+s, cy+s*.7], fill=(int(255*g), int(250*g), int(238*g), 255))
def twig(x, y, a, l, w):                                         # 겨울 잔가지
    for _ in range(4):
        q, z = x+l*cos(a), y-l*sin(a); hypot(q-1792, z-256) < 250 and d.line([(x, y), (q, z)], fill=(205, 190, 172, 255), width=max(2, int(w)))
        if l > 16: twig(q, z, a+(.45+.4*r.random())*r.choice([-1, 1]), l*.66, w*.7)
        x, y, a = q, z, a+r.normal()*.28
for i in range(9): b = i/9*2*pi+r.random()*.4; twig(1792, 256, b, 62, 5)
save('leaf', L)

# ══ 재질: 바탕 그림 x 정점 색
MAT = {}
def mat(n, img=None, rough=.8, metal=0., alpha=False, emit=None):
    m = bpy.data.materials.new(n); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'; out = ca.outputs[0]
    if img: t = nt.nodes.new('ShaderNodeTexImage'); t.image = IMG[img]; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(t.outputs[0], x.inputs[6]); nt.links.new(ca.outputs[0], x.inputs[7]); out = x.outputs[2]
    nt.links.new(out, b.inputs['Base Color'])
    if alpha: nt.links.new(t.outputs[1], b.inputs['Alpha']); m.surface_render_method = 'DITHERED'
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 0
    MAT[n] = m
mat('Stone', 'granite', .88); mat('Tile', 'tile', .62); mat('Paint', None, .68); mat('Dan', 'dan', .66); mat('Lamp', None, .5, emit=(1, .72, .40)); mat('Ground', 'granite', .96); mat('Leaf', 'leaf', .8, alpha=True); mat('Bark', None, .95)

# ══ 형상 도구
GEO = {}; EAVE = dict(raf=GREEN, top=REDD, mid=JADE, disc=True)   # 처마 색. 단청이 없는 집은 바꾼다
def T(x=0, y=0, z=0, r=0, sx=1, sy=None, sz=None):
    sy = sx if sy is None else sy; sz = sx if sz is None else sz; c, s = cos(r), sin(r); return A([[c*sx, -s*sy, 0, x], [s*sx, c*sy, 0, y], [0, 0, sz, z], [0, 0, 0, 1.]])
class Geo:
    """재질별 조각 모음. at(M) 안에서 더한 조각은 M 만큼 옮겨진다."""
    def __init__(s, n): s.n, s.p, s.M, s.nrm = n, {}, np.eye(4), None; GEO[n] = s
    def at(s, *a, **k):
        g = s; M = g.M@T(*a, **k)
        class Ctx:
            def __enter__(c): c.o = g.M; g.M = M; return g
            def __exit__(c, *e): g.M = c.o
        return Ctx()
    def add(s, m, V, F, uv=None, c=(1, 1, 1)):
        V = np.asarray(V, float).reshape(-1, 3); c = np.broadcast_to(np.asarray(c, float), (len(V), 3)); V = V@s.M[:3, :3].T+s.M[:3, 3]
        p = s.p.setdefault(m, dict(v=[], f=[], uv=[], c=[], n=0)); k = p['n']; p['v'].append(V); p['c'].append(c); p['f'] += [[i+k for i in f] for f in F]; p['uv'] += list(uv) if uv is not None else [None]*len(F); p['n'] += len(V); return s
    def box(s, m, x0, x1, y0, y1, z0, z1, c=(1, 1, 1), skip=''):
        V = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; F = dict(b=[3, 2, 1, 0], t=[4, 5, 6, 7], s=[0, 1, 5, 4], e=[1, 2, 6, 5], n=[2, 3, 7, 6], w=[3, 0, 4, 7]); return s.add(m, V, [f for k, f in F.items() if k not in skip], None, c)
    def cbox(s, m, x0, x1, y0, y1, z0, z1, b=.03, c=(1, 1, 1), bottom=False):
        """모서리를 깎은 돌"""
        def ring(d, z): return [(x0+d, y0+d, z), (x1-d, y0+d, z), (x1-d, y1-d, z), (x0+d, y1-d, z)]
        def oct(e, z): q = b-e; return [(x0+e+q, y0+e, z), (x1-e-q, y0+e, z), (x1-e, y0+e+q, z), (x1-e, y1-e-q, z), (x1-e-q, y1-e, z), (x0+e+q, y1-e, z), (x0+e, y1-e-q, z), (x0+e, y0+e+q, z)]
        R = ([oct(b*.98, z0), oct(0, z0+b)] if bottom else [oct(0, z0)])+[oct(0, z1-b), oct(b*.98, z1)]; return s.loft(m, R, c=c, cap=(bottom, True))
    def loft(s, m, R, closed=True, cap=(False, False), c=(1, 1, 1), uv=None, cr=None):
        """단면 고리들을 이어 붙인다. uv=(둘레 방향 배율, 길이 방향 배율)이면 둘레/길이로 편다. cr: 고리별 색"""
        R = np.asarray(R, float); n, k = R.shape[:2]; e = k if closed else k-1; F = [[i*k+j, i*k+(j+1) % k, (i+1)*k+(j+1) % k, (i+1)*k+j] for i in range(n-1) for j in range(e)]; U = None
        if uv:
            du = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([R[0], R[0][:1]]), axis=0), axis=1))]; du = du/max(du[e], 1e-9)*uv[0]; dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R.mean(1), axis=0), axis=1))]*uv[1]
            U = [[(du[j], dv[i]), (du[j+1], dv[i]), (du[j+1], dv[i+1]), (du[j], dv[i+1])] for i in range(n-1) for j in range(e)]
        if U and m == 'Wood': U = [[(v, u) for u, v in q] for q in U]          # 나무결은 길이 방향을 따른다
        if cap[0]: F.append(list(range(k))[::-1]); U is not None and U.append([(0, 0)]*k)
        if cap[1]: F.append([(n-1)*k+j for j in range(k)]); U is not None and U.append([(0, 0)]*k)
        return s.add(m, R.reshape(-1, 3), F, U, c if cr is None else np.repeat(np.asarray(cr, float), k, 0))
    def lathe(s, m, prof, seg=16, c=(1, 1, 1), a0=0., f=None, cr=None): return s.loft(m, [[(r*(f(a, r, z) if f else 1)*cos(a), r*(f(a, r, z) if f else 1)*sin(a), z) for a in a0+np.arange(seg)/seg*2*pi] for r, z in prof], c=c, cap=(prof[0][0] > .02, prof[-1][0] > .02), cr=cr)
    def sq(s, m, prof, c=(1, 1, 1), up=0.):
        """네모뿔대: (반폭, 높이). up: 모서리를 들어 올리는 양"""
        def ring(w, z): return [(w*x, w*y, z+(up*w/prof[0][0] if abs(x) == abs(y) else 0)) for x, y in ((-1, -1), (-.5, -1), (0, -1), (.5, -1), (1, -1), (1, -.5), (1, 0), (1, .5), (1, 1), (.5, 1), (0, 1), (-.5, 1), (-1, 1), (-1, .5), (-1, 0), (-1, -.5))] if up else [(w*x, w*y, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return s.loft(m, [ring(w, z) for w, z in prof], c=c, cap=(True, True))
    def rod(s, m, p, q, r, k=6, c=(1, 1, 1), cap=(True, True), r2=None):
        p, q = A(p, float), A(q, float); d = (q-p)/np.linalg.norm(q-p); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .95 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(u, d); a = (np.arange(k)+.5)/k*2*pi; o = np.outer(np.cos(a), u)+np.outer(np.sin(a), w); return s.loft(m, [p+o*r, q+o*(r2 or r)], cap=cap, c=c)
    def bar(s, m, p, q, w, h, c=(1, 1, 1), cap=(True, True)):
        p, q = A(p, float), A(q, float); d = (q-p)/np.linalg.norm(q-p); u = np.cross(d, (0, 0, 1)); u = u/np.linalg.norm(u) if np.linalg.norm(u) > .01 else A((1., 0, 0)); t = np.cross(u, d); o = A([-u*w-t*h, u*w-t*h, u*w+t*h, -u*w+t*h])/2; return s.loft(m, [p+o, q+o], cap=cap, c=c)
    def ext(s, m, P, t0, t1, ax='y', c=(1, 1, 1)):
        """단면 P 를 ax 방향으로 t0..t1 만큼 민다. ax='y': P=(x,z), ax='x': P=(y,z), ax='z': P=(x,y)"""
        f = dict(y=lambda a, b, t: (a, t, b), x=lambda a, b, t: (t, a, b), z=lambda a, b, t: (a, b, t))[ax]; return s.loft(m, [[f(a, b, t) for a, b in P] for t in (t0, t1)], cap=(True, True), c=c)
    def pic(s, reg, P, c=(1, 1, 1), u=(0, 1), v=(0, 1), m='Dan'):
        """네 점에 모음판 그림을 붙인다 (왼아래, 오른아래, 오른위, 왼위)"""
        a, b, x, y = REG[reg]; U = [(lerp(a, x, i), lerp(b, y, j)) for i, j in ((u[0], v[0]), (u[1], v[0]), (u[1], v[1]), (u[0], v[1]))]; return s.add(m, P, [[0, 1, 2, 3]], [U], c)
    def fan(s, reg, ctr, nrm, r, k=8, c=(1, 1, 1)):
        """원판 그림"""
        a, b, x, y = REG[reg]; n = A(nrm, float); n /= np.linalg.norm(n); u = np.cross((0, 0, 1), n); u /= np.linalg.norm(u); w = np.cross(n, u); q = np.arange(k)/k*2*pi; P = A(ctr)+r*(np.outer(np.cos(q), u)+np.outer(np.sin(q), w)); return s.add('Dan', P, [list(range(k))], [[(lerp(a, x, .5+.48*cos(t)), lerp(b, y, .5+.48*sin(t))) for t in q]], c)
INST = []                                                       # (형상, 행렬, 주변인지)
def put(n, *a, M=None, around=False, **k): INST.append((n, (np.eye(4) if M is None else M)@T(*a, **k), around))
def group(kids, *a, around=False, **k):
    M = T(*a, **k); [INST.append((n, M@m, around)) for n, m in kids]

# ══ 지붕: 처마의 휘어 오름(앙곡), 바깥으로 휨(안허리곡), 오목한 물매
class Roof:
    def __init__(s, X, Y, H, G=None, lift=.7, out=.28, k=.36, rise=.35): s.X, s.Y, s.H, s.hip, s.G, s.lift, s.out, s.k, s.rise = X, Y, H, G is not None, G or X, lift, out, k, rise; s.D = X-s.G if s.hip else Y; s.Lc = min(X, Y)*.98
    def P(s, d): r = d/s.Y; return s.H*(r*(1-s.k)+s.k*r*r)
    def at(s, side, q, d, dz=0.):
        X, Y = s.X, s.Y; c = X-abs(q) if side == 'f' else Y-abs(q); W = max(0, 1-c/s.Lc)**2.3; o = s.out*max(0, 1-max(c, d)/s.Lc)**2; z = s.P(d)+s.lift*W*max(0, 1-d/(s.D*1.25))
        if side == 'f': t = clamp((d-(s.D if s.hip else 0))/max(Y-(s.D if s.hip else 0), .01)); z += s.rise*min(1, abs(q)/s.G)**2.4*t*t*(3-2*t); return A([q+(np.sign(q)*o if s.hip else 0), -(Y-d)-o, z+dz])
        return A([X-d+o, q+np.sign(q)*o, z+dz])
def ridge(g, pts, w, h, end0=False, end1=False, sink=.12):
    """마루: 켜켜이 쌓은 적새와 그 위의 수키와"""
    p = A(pts, float); d = np.gradient(p, axis=0); u = np.stack([-d[:, 1], d[:, 0], 0*d[:, 0]], 1); u /= np.linalg.norm(u, axis=1)[:, None]; Z = A([0, 0, 1.]); S = [(-w*.62, -sink), (-w*.5, h*.75), (-w*.36, h*.80), (-w*.2, h), (w*.2, h), (w*.36, h*.80), (w*.5, h*.75), (w*.62, -sink)]
    R = [[q+n*a+Z*b for a, b in S] for q, n in zip(p, u)]; vv = [0, h*3.2, h*3.4, h*3.7, h*4.3, h*4.6, h*4.8, h*8]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; K = len(S)
    g.add('Tile', A(R).reshape(-1, 3), [[i*K+j, i*K+j+1, (i+1)*K+j+1, (i+1)*K+j] for i in range(len(p)-1) for j in range(K-1)]+[list(range(K)), [(len(p)-1)*K+j for j in range(K)]], [[(L[i]*.4, vv[j]), (L[i]*.4, vv[j+1]), (L[i+1]*.4, vv[j+1]), (L[i+1]*.4, vv[j])] for i in range(len(p)-1) for j in range(K-1)]+[[(.5, .5)]*K]*2, TILE)
    for e, i, s in ((end0, 0, -1), (end1, -1, 1)):               # 망와
        if e: t = s*d[i]*A([1, 1, 0]); t /= np.linalg.norm(t); q = p[i]; n = u[i]; P = [q+t*(.02+.10*b*b)+n*a*w*1.25+Z*(h*1.75*b-sink) for a, b in ((-.55, 0), (-.62, .55), (-.45, .85), (0, 1.02), (.45, .85), (.62, .55), (.55, 0))]; g.loft('Tile', [P, [v-t*.09 for v in P]], cap=(True, True), c=(.45, .47, .50))
def tiles(g, S, side, qs, dm, n=8, lo=0.):
    """수키와 줄과 바탕기와, 처마 끝 막새"""
    prev = None; r = .088; arc = [(cos(a)*r, sin(a)*r*1.08) for a in (0, pi/3, 2*pi/3, pi)]; sd = A([1., 0, 0]) if side == 'f' else A([0, 1., 0]); od = A([0, -1., 0]) if side == 'f' else A([1., 0, 0])
    for q in qs:
        e = dm(q); ds = lo+(e-lo)*np.linspace(0, 1, max(2, int(n*(e-lo)/S.Y+1.99)))**1.0; p = A([S.at(side, q, d) for d in ds]); tone = .88+.24*RG.random()
        if e-lo > .12:
            g.loft('Tile', [[v+sd*a+A([0, 0, b]) for a, b in arc] for v in p], closed=False, uv=(1, .75), c=A(TILE)*tone)
            if lo == 0: t = p[0]-p[1]; t /= np.linalg.norm(t); g.fan('maksae', p[0]+t*.03+A([0, 0, .035]), t, .105, 8)
        if prev is not None:
            a, b = prev, p; k = max(len(a), len(b)); f = lambda w: A([[np.interp(i, np.linspace(0, 1, len(w)), w[:, j]) for j in range(3)] for i in np.linspace(0, 1, k)]); a, b = f(a), f(b)
            mid = (a+b)/2-A([0, 0, .035]); g.loft('Tile', np.stack([a, mid, b], 1), closed=False, uv=(1, .75), c=A(TILE)*.62)
            if lo == 0: m0, o = mid[0]+od*.03, A([0, 0, 1.]); g.add('Tile', [a[0]+od*.02+o*.02, a[0]+od*.05-o*.05, m0+od*.03-o*.13, b[0]+od*.05-o*.05, b[0]+od*.02+o*.02, m0+o*.0], [[0, 1, 2, 5], [5, 2, 3, 4]], [[(.2, .3), (.2, .5), (.5, .5), (.5, .3)]]*2, (1.15, 1.15, 1.13))
        prev = p
def eaves(g, S, side, ax, ay, zw, fly=True, step=.36, soffit=None):
    """서까래와 부연, 개판. 모서리는 부챗살로 모인다. ax, ay: 벽선 반폭, zw: 벽선에서 서까래 높이"""
    L, wa, wb = (S.X, ax, ay) if side == 'f' else (S.Y, ay, ax); o = (S.Y-ay) if side == 'f' else (S.X-ax); n = int((L-.25)/step) if S.hip else int((L-.1)/step); q = (np.arange(-n, n+1))*step; d1 = .95 if fly else .16
    def inner(s): a = min(abs(s), wa-.55)+max(0, abs(s)-wa+.55)*.10 if S.hip else abs(s); a *= np.sign(s); return A([a, -(wb-.35), zw]) if side == 'f' else A([wb-.35, a, zw])
    top = []
    for s in q:
        a, i = S.at(side, s, min(d1, max(.20, (L-abs(s))*.9)) if S.hip else d1, -.36 if fly else -.17), inner(s); mid = (a+i)/2; far = S.hip and abs(s) > wa-.9; sf = S.at(side, mid[0] if side == 'f' else mid[1], S.Y+mid[1] if side == 'f' else S.X-mid[0])[2]-.27; mid[2] = min(mid[2], sf) if far else mid[2]
        [g.rod('Paint', u_, v_, .066, 6, EAVE['raf'], (False, False)) for u_, v_ in (((a, mid), (mid, i)) if far else ((a, i),))]; t = (a-i)/np.linalg.norm(a-i); EAVE['disc'] and g.fan('disc', a+t*.004, t, .068, 6) or g.rod('Paint', a, a+t*.004, .066, 6, A(EAVE['raf'])*1.25)
        b = S.at(side, s, .13, -.17) if fly else a
        if fly:
            j = a+(mid-a)*.44+A([0, 0, .13]); g.bar('Paint', b, j, .085, .10, EAVE['raf'], (False, False)); t = (b-j)/np.linalg.norm(b-j); u = np.cross((0, 0, 1), t); u /= np.linalg.norm(u); w = np.cross(t, u); g.pic('sq', [b+t*.004+u*x*.043+w*y*.05 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        top.append([S.at(side, s, .02, -.045), b+A([0, 0, .06]), a+A([0, 0, .20 if fly else .075]), a+A([0, 0, .075]), mid+A([0, 0, .075]), i+A([0, 0, .075])])
    T_ = A(top); K = T_.shape[1]; sf_ = soffit or EAVE['raf']; cols = [EAVE['top'], EAVE['top'], EAVE['mid'], sf_, sf_, sf_]; g.add('Paint', T_.reshape(-1, 3), [[i*K+j, (i+1)*K+j, (i+1)*K+j+1, i*K+j+1] for i in range(len(q)-1) for j in range(K-1)], None, np.tile(cols, (len(q), 1)))
def roof_half(name, S, ax, ay, zw, fly=True, sp=.31, nt=9, step=.36):
    """앞쪽 비탈 + 오른쪽 옆비탈 + 합각. 반 바퀴 돌린 것과 합쳐 지붕 하나가 된다."""
    g = Geo(name); n = int((S.X-.12)/sp) if S.hip else int(S.X/sp); q = np.arange(-n, n+1)*sp; V = S.G+.42 if S.hip else S.X
    tiles(g, S, 'f', q, lambda s: S.Y if abs(s) <= V or not S.hip else S.X-abs(s), nt); eaves(g, S, 'f', ax, ay, zw, fly, step)
    ed = lambda d: S.at('f', V, d)
    if S.hip:
        m = int((S.Y-.12)/sp); tiles(g, S, 'r', np.arange(-m, m+1)*sp, lambda s: min(S.D, S.Y-abs(s)), nt); eaves(g, S, 'r', ax, ay, zw, fly, step)
        zs = S.at('r', 0, S.D)[2]; yg = S.Y-S.D; dd = np.linspace(S.D, S.Y, 9); prof = [(-(S.Y-d), S.at('f', S.G, d)[2]-.10) for d in dd]; prof += [(-a, b) for a, b in prof[-2::-1]]    # 합각 널벽
        yy = np.linspace(-yg, yg, 25); zz = np.interp(yy, [a for a, _ in prof], [b for _, b in prof]); [g.add('Paint', [(S.G, a, zs-.1), (S.G, b, zs-.1), (S.G, b, zb), (S.G, a, za)], [[0, 1, 2, 3]], None, A((.17, .055, .035))*(.55+.75*RG.random())) for a, b, za, zb in zip(yy, yy[1:], zz, zz[1:])]
        for s in (-1, 1):
            hipd = np.linspace(-.12, S.D*1.04, 9); ridge(g, [S.at('f', S.X-d, max(d, 0))*A([1, -s, 1])+A([0, 0, .02+(.10*(1-d/S.D)**6 if d < S.D else 0)]) for d in hipd], .27, .30, True)
            D = np.linspace(S.D*.80, S.Y, 9); ridge(g, [S.at('f', S.G+.02, d)*A([1, -s, 1]) for d in D], .27, .34, True)
    lo = S.D if S.hip else 0; D = np.linspace(lo, S.Y, 9)
    for s in (-1, 1):                                            # 박공널과 옆으로 누운 기와
        F = A([1, -s, 1]); a = A([S.at('f', V-.02, d) for d in D])*F; g.add('Paint', np.concatenate([a-A([0, 0, .06]), a-A([.0, 0, .46])]), [[i, i+1, i+10, i+9] for i in range(8)], None, EAVE.get('barge') or (REDD if S.hip else RED)); g.add('Paint', np.concatenate([a-A([0, 0, .07]), a-A([.42 if S.hip else .8, 0, .10])]), [[i, i+1, i+10, i+9] for i in range(8)], None, EAVE.get('barge') or GREEN)
        for d in np.arange(lo+.18, S.Y-.1, .30): p = S.at('f', V-.36, d)*F; e = p+A([.47, 0, -.03]); g.loft('Tile', [[v+A([0, b*.8, c+.02]) for b, c in ((-.09, 0), (-.05, .08), (.05, .08), (.09, 0))] for v in (p, e)], closed=False, uv=(1, .75), c=TILE); g.fan('maksae', e+A([.004, 0, .03]), (1, 0, 0), .10, 7)
        if not S.hip: ridge(g, [S.at('f', S.X-.42, d)*F for d in np.linspace(.25, S.Y, 8)], .24, .22, True)
    if not S.hip and S.D > 0:                                     # 맞배지붕 풍판
        yy = np.linspace(-S.Y+.9, S.Y-.9, 21); zz = [S.at('f', S.X, S.Y-abs(y))[2]-.12 for y in yy]; zb = zw-.55; [g.add('Paint', [(S.X-.10, a, zb), (S.X-.10, b, zb), (S.X-.10, b, max(q, zb)), (S.X-.10, a, max(p, zb))], [[0, 1, 2, 3]], None, A(EAVE.get('barge') or RED)*(.75+.5*RG.random())) for a, b, p, q in zip(yy, yy[1:], zz, zz[1:])]
    x1 = V-.05; ridge(g, [S.at('f', x, S.Y)+A([0, 0, .02]) for x in np.linspace(-.02, x1, 9)], .34, .52, False, True)
    return g

# ══ 공포(다포): 세 단을 내민 첨차와 위로 휜 쇠서
def bracket(name, steps=3):
    g = Geo(name); st, hh = .30, .29
    arm = lambda L: [(-L/2, .20), (-L/2, .10), (-L/2+.05, .04), (-L/2+.15, 0), (L/2-.15, 0), (L/2-.05, .04), (L/2, .10), (L/2, .20)]
    g.sq('Paint', [(.15, 0), (.22, .10), (.22, .22)], GREEN)
    for k in range(steps+1):
        z = .22+k*hh; y = -k*st
        for yy, L in ([(y, .66 if k else .78)]+([(y+st, 1.02)] if k else [])):
            if z+.2 > .22+steps*hh+.25: continue
            with g.at(0, yy, z): g.ext('Paint', arm(L), -.06, .06, 'y', JADE); g.box('Paint', -L/2-.012, -L/2, -.05, .05, .08, .19, CREAM); g.box('Paint', L/2, L/2+.012, -.05, .05, .08, .19, CREAM); [g.box('Paint', x-.075, x+.075, -.085, .085, .20, .285, GREEN) for x in (-L/2+.08, 0, L/2-.08)]
        if k < steps:                                             # 쇠서
            P = [(.55, 0), (y-.22, 0), (y-.36, -.02), (y-.50, .035), (y-.62, .15), (y-.655, .24), (y-.56, .20), (y-.46, .17), (y-.36, .20), (.55, .22)]; g.ext('Paint', P, -.055, .055, 'x', GREEN) if 0 else None
            with g.at(0, 0, z): g.ext('Paint', P, -.055, .055, 'x', TEAL if k % 2 else JADE); g.box('Paint', -.058, .058, y-.60, y-.30, .055, .085, ORANGE) if 0 else None; g.ext('Paint', [(y-.38, .015), (y-.50, .055), (y-.60, .16), (y-.645, .23), (y-.56, .175), (y-.46, .125), (y-.38, .10)], -.060, .060, 'x', ORANGE)
        else:                                                    # 봉황 머리 모양 끝장식
            with g.at(0, 0, z-.02): g.ext('Paint', [(.5, 0), (y-.10, 0), (y-.24, .05), (y-.30, .16), (y-.22, .26), (.5, .26)], -.055, .055, 'x', GREEN); g.ext('Paint', [(y-.20, .05), (y-.30, .10), (y-.31, .2), (y-.2, .2)], -.062, .062, 'x', ORANGE)
    g.H = .22+steps*hh+.24; return g
BR = bracket('Bracket'); BRS = bracket('BracketSmall', 1)

# ══ 벽체와 건물
def column(g, x, y, z0, z1, r=.21, base=True):
    k = 12; R = lambda z: r*(1.0-.16*((z-z0)/(z1-z0))**1.6); zb = z1-.42; g.lathe('Paint', [], 1) if 0 else None
    with g.at(x, y, 0):
        g.loft('Paint', [[(R(z)*cos(a), R(z)*sin(a), z) for a in np.arange(k)/k*2*pi] for z in (z0, (z0+z1)/2, zb)], c=RED); a, b, c, d = REG['band']; q = np.arange(k+1)/k; V = [(R(z)*1.01*cos(t*2*pi), R(z)*1.01*sin(t*2*pi), z) for z in (zb, z1) for t in q]; g.add('Dan', V, [[i, i+1, i+k+2, i+k+1] for i in range(k)], [[(lerp(a, c, q[i]), b), (lerp(a, c, q[i+1]), b), (lerp(a, c, q[i+1]), d), (lerp(a, c, q[i]), d)] for i in range(k)])
        if base: g.lathe('Stone', [(r*1.75, z0-.08), (r*1.7, z0+.02), (r*1.3, z0+.07)], 12, NEW)
def panel(g, x0, x1, y, z0, z1, c=YEL, both=True, line=(.30, .34, .40)):
    """테두리 줄을 그은 회벽"""
    for s in ((-1, 1) if both else (-1,)):
        Y = y+s*.035; g.add('Paint', [(x0, Y, z0), (x1, Y, z0), (x1, Y, z1), (x0, Y, z1)], [[0, 1, 2, 3]], None, line); e = min(.055, (x1-x0)*.16); q = Y+s*.006; g.add('Paint', [(x0+e, q, z0+e), (x1-e, q, z0+e), (x1-e, q, z1-e), (x0+e, q, z1-e)], [[0, 1, 2, 3]], None, (.80, .76, .68)); e *= 1.5; q += s*.004; g.add('Paint', [(x0+e, q, z0+e), (x1-e, q, z0+e), (x1-e, q, z1-e), (x0+e, q, z1-e)], [[0, 1, 2, 3]], None, A(c)*(.92+.14*RG.random()))
def wallbay(g, x0, x1, y, z0, z1, kind, dr='door'):
    W = lambda a, b, c, d, t=.07, col=RED: g.box('Paint', a, b, y-t, y+t, c, d, col)
    if kind == 'none': return
    W(x0, x1, z0, z0+.20, .10); W(x0, x1, z1-.13, z1, .09)
    if kind == 'wall': panel(g, x0+.06, x1-.06, y, z0+.20, z1-.13); return
    if kind == 'window': return
    f = .13; W(x0, x0+f, z0+.2, z1-.13); W(x1-f, x1, z0+.2, z1-.13); a, b, c, d = x0+f, x1-f, z0+.2, z1-.13; n = max(2, int(round((b-a)/.78))); n += n % 2; w = (b-a)/n
    for i in range(n):
        if kind == 'open' and (n == 2 or 0 < i < n-1):           # 열어 둔 문짝: 바깥으로 직각
            if i in ((0, n-1) if n == 2 else (1, n-2)):
                h = a if i < n/2 else b
                if n > 2: h = a+w if i < n/2 else b-w
                for s in (-.02, .02): g.pic(dr, [(h+s, y-.05, c), (h+s, y-.05-w, c), (h+s, y-.05-w, d), (h+s, y-.05, d)])
            continue
        for s in (-.03, .03): g.pic(dr, [(a+i*w+.01, y+s, c), (a+(i+1)*w-.01, y+s, c), (a+(i+1)*w-.01, y+s, d), (a+i*w+.01, y+s, d)])
def steps(g, w, n, rise, run, c=OLD, cheek=.30, m='Stone', col2=None):
    """남쪽(-y)으로 내려가는 계단. 원점은 맨 위 앞 모서리"""
    for i in range(n): z = -(i+1)*rise; k = .9+.2*RG.random(); g.box(m, -w/2, w/2, -(i+1)*run, -i*run+.05, z-rise-.02 if i < n-1 else z-.02, z-.045, A(c)*k*.72, 'bnt'); g.box(m, -w/2, w/2, -(i+1)*run-.02, -i*run+.05, z-.05, z, A(c)*k*1.04, 'n')
    H = n*rise
    if cheek:
        for s in (-1, 1): x = s*(w/2+cheek/2); g.ext(m, [(.0, .04), (.0, -H), (-(n)*run-.12, -H), (-(n)*run-.12, -H+.16), (-.10, .04)], x-cheek/2, x+cheek/2, 'x', A(col2 or c)*1.05)
def stylobate(g, x0, x1, y0, y1, h, c=OLD, flights=()):
    """지대석, 면석, 탱주, 갑석으로 짠 기단. flights: (면, 위치, 폭)"""
    g.box('Stone', x0-.10, x1+.10, y0-.10, y1+.10, -.3, .16, A(c)*.9, 'b'); g.box('Stone', x0+.10, x1-.10, y0+.10, y1-.10, .1, h-.1, WARM, 'bt'); g.cbox('Stone', x0-.06, x1+.06, y0-.06, y1+.06, h-.19, h, .03, A(c)*1.08); g.box('Ground', x0+.35, x1-.35, y0+.35, y1-.35, h-.1, h+.006, (.34, .33, .31), 'bsenw')
    for a, b, th, q in ((x0, x1, 0, -y0), (x0, x1, pi, y1), (y0, y1, pi/2, x1), (y0, y1, -pi/2, -x0)):
        n = max(2, int((b-a)/1.75)); mid = (a+b)/2*(1 if th in (0, pi/2) else -1)
        with g.at(0, 0, 0, th): [g.box('Stone', mid-(b-a)/2+.10+(b-a-.20)*i/n-.13, mid-(b-a)/2+.10+(b-a-.20)*i/n+.13, -q+.03, -q+.2, .1, h-.17, A(c)*(.95+.15*RG.random()), 'bnt') for i in range(n+1)]
    for th, u, d, w in flights:
        with g.at(0, 0, h, th):
            with g.at(u, -d-.06, 0): steps(g, w, 5, h/5.5, .30, c, .28)
def hall(name, xs, ys, hc, hb, over, H, G, fac, inter, lift=.7, out=.28, base=None, sign_=None, dr='door', hip=True, small=False, r=.22, floor=True, deck=None, ceil=True, bw=.62, sp=.31, nt=9, step=.36):
    """기둥 자리 xs, ys. fac: 면별 칸 종류, inter: 면별 칸마다 사이 공포 수"""
    g = Geo(name); ax, ay = (xs[-1]-xs[0])/2, (ys[-1]-ys[0])/2; ox, oy = over; X, Y = ax+ox, ay+oy; kids = [(name, np.eye(4))]; zt = hc+.20+hb; S = Roof(X, Y, H, G if hip else None, lift, out, rise=.38 if hip else .22)
    if not hip: S.lift, S.out = lift, out
    ze = zt+.80-S.P(oy); hf = roof_half(name+'Roof', S, ax, ay, zt-ze+.02, True, sp, nt, step); kids += [(name+'Roof', T(0, 0, ze)), (name+'Roof', T(0, 0, ze, pi))]
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            if i in (0, len(xs)-1) or j in (0, len(ys)-1): column(g, x, y, 0, hc, r)
    SD = dict(S=(0, xs, -ys[0]), N=(pi, [-x for x in xs[::-1]], ys[-1]), E=(pi/2, ys, xs[-1]), W=(-pi/2, [-y for y in ys[::-1]], -xs[0])); B = 'BracketSmall' if small else 'Bracket'; hB = GEO[B].H
    for sd, (th, us, q) in SD.items():
        with g.at(0, 0, 0, th):
            end = .32 if sd in 'SN' else .30
            g.box('Paint', us[0]-end, us[-1]+end, -q-.19, -q+.19, hc, hc+.20, GREEN)                                   # 평방
            for i, (a, b) in enumerate(zip(us, us[1:])):
                for s in (-1, 1): Yb = -q+s*.12; g.pic('beam', [(a+.12, Yb, hc-.40), (b-.12, Yb, hc-.40), (b-.12, Yb, hc-.02), (a+.12, Yb, hc-.02)])
                g.add('Paint', [(a, -q-.12, hc-.40), (b, -q-.12, hc-.40), (b, -q+.12, hc-.40), (a, -q+.12, hc-.40)], [[0, 1, 2, 3]], None, REDD); g.pic('beam2', [(a, -q-.194, hc+.01), (b, -q-.194, hc+.01), (b, -q-.194, hc+.19), (a, -q-.194, hc+.19)]); wallbay(g, a+r*.85, b-r*.85, -q, 0, hc-.40, fac[sd][i % len(fac[sd])], dr)
                n = inter[sd][i % len(inter[sd])]; u = np.linspace(a, b, n+2); [kids.append((B, T(r=th)@T(x, -q, hc+.20, 0, bw if not small else .8, 1, hb/hB))) for x in u[(1 if i == 0 and hip else 0):-1]]
                for p, w in zip(u, u[1:]): [g.pic('po', [(p, -q+s*.02, hc+.2), (w, -q+s*.02, hc+.2), (w, -q+s*.02, zt), (p, -q+s*.02, zt)]) for s in (-1, 1)]
            if not hip: kids.append((B, T(r=th)@T(us[-1], -q, hc+.20, 0, .8 if small else bw, 1, hb/hB))) if sd in 'SN' else None
            oB = .9 if not small else .3
            if hip or sd in 'SN': g.rod('Paint', (us[0]-(oB if hip else ox-.2), -q-oB, zt-.12), (us[-1]+(oB if hip else ox-.2), -q-oB, zt-.12), .10, 8, GREEN)            # 외목도리
            g.box('Paint', us[0]-.1, us[-1]+.1, -q-.09, -q+.09, zt-.22, zt+.1, GREEN)
    if hip:
        for i, (sx, sy) in enumerate(((1, -1), (1, 1), (-1, 1), (-1, -1))):
            th = pi/4+i*pi/2; kids.append((B, T(sx*ax, sy*ay, hc+.20, th, bw*1.05, 1.36, hb/hB))); [kids.append((B, T(sx*ax, sy*ay, hc+.20, th+d, bw*.9, 1, hb/hB))) for d in (-pi/4, pi/4)]
            c = S.at('f', X-.10, .10)*A([sx, -sy, 1])+A([0, 0, ze-.24]); g.bar('Paint', c, (sx*(ax-.4), sy*(ay-.4), zt+.10), .22, .30, GREEN); d = c-A([sx*(ax-.4), sy*(ay-.4), zt+.10]); g.bar('Dan', c, c+d/np.linalg.norm(d)*.02, .2, .28)          # 추녀
    if ceil: g.box('Paint', xs[0], xs[-1], ys[0], ys[-1], zt-.35, zt-.30, (.06, .10, .07))
    if floor: g.box('Paint', xs[0], xs[-1], ys[0], ys[-1], -.1, .16, (.09, .055, .035), 'b')
    if base: x0, x1, y0, y1, h, fl = base; [None for _ in (0,)]; g.M = T(0, 0, -h); stylobate(g, xs[0]-x0, xs[-1]+x1, ys[0]-y0, ys[-1]+y1, h, OLD, fl); g.M = np.eye(4)
    if sign_: n, w, z = sign_; h = w*124/300; y = ys[0]-(1.22 if not small else .45); P = lambda dy: [(-w/2, y-.10+dy, z), (w/2, y-.10+dy, z), (w/2, y-.30+dy, z+h), (-w/2, y-.30+dy, z+h)]; g.pic(n, P(0)); g.loft('Paint', [P(.012), P(.08)], cap=(False, True), c=REDD)
    g.zt, g.ze, g.S = zt, ze, S; return kids

# ══ 나무
def cards(g, P, N, size, half, col, rg, up=.35):
    """잎 카드: 위치 P, 바깥 방향 N"""
    V, F, U, C_ = [], [], [], []
    for p, n, c in zip(P, N, col):
        n = n+rg.normal(size=3)*.45; n /= np.linalg.norm(n); u = np.cross(n, (0, 0, 1)); u /= np.linalg.norm(u)+1e-6; w = np.cross(u, n); a = rg.random()*6.28; u, w = u*cos(a)+w*sin(a), w*cos(a)-u*sin(a); s = size*(.75+.5*rg.random()); k = len(V); V += [p-u*s-w*s, p+u*s-w*s, p+u*s+w*s, p-u*s+w*s]; F.append([k, k+1, k+2, k+3]); q = half/4; U.append([(q+.002, .008), (q+.248, .008), (q+.248, .992), (q+.002, .992)]); C_ += [c]*4
    g.add('Leaf', V, F, U, A(C_)); return g
def tube(g, pts, r0, r1, k, c): p = A(pts); d = np.gradient(p, axis=0); R = []; [R.append([q+(lerp(r0, r1, (i/(len(p)-1))**.8))*(np.cross(t, (0, 1, .1))/np.linalg.norm(np.cross(t, (0, 1, .1)))*cos(a)+np.cross(t, np.cross(t, (0, 1, .1)))/np.linalg.norm(np.cross(t, np.cross(t, (0, 1, .1))))*sin(a)) for a in np.arange(k)/k*2*pi]) for i, (q, t) in enumerate(zip(p, d))]; g.loft('Bark', R, c=c)
SOFT, ME = {}, {}
def pine(n, seed, H, pads, per, k=8, wide=1., low=.46):
    """소나무: 휜 붉은 줄기, 층층이 퍼진 솔잎"""
    r = np.random.default_rng(seed); g = Geo(n); b = r.normal(size=2)*.9; w = r.random()*6; spine = lambda t: A([b[0]*t*t*1.6+.45*sin(w+t*5)*t, b[1]*t*t*1.6+.45*cos(w+t*4)*t, H*t]); tube(g, [spine(t) for t in np.linspace(0, .97, 9)], H*.026, H*.007, k, (.22, .10, .055) if k > 4 else (.09, .055, .035)); P, N, C_, S = [], [], [], []
    for i in range(pads):
        t = low+(1-low)*(i/(pads-1))**.85; a = i*2.4+r.random(); L = H*.27*(1.12-t)**.55*(.75+.5*r.random()) if i < pads-1 else 0; c = spine(t)+A([cos(a)*L, sin(a)*L, .25*L]); L > .5 and k > 4 and tube(g, [spine(t-.05), lerp(spine(t), c, .55)+A([0, 0, -.1*L]), c], H*.008, H*.003, 4, (.20, .10, .06)); R = H*.125*(1.2-.35*t)*wide
        for _ in range(per): q = r.normal(size=3); q /= np.linalg.norm(q); q[2] = abs(q[2])*.9-.25; p = c+q*A([R, R, R*.42])*(.55+.45*r.random()); P.append(p); N.append(q*A([.6, .6, 1])+A([0, 0, .55])); C_.append(A((.078, .118, .050))*(.50+.85*clamp(q[2]+.25)+.30*r.random()))
    cards(g, P, N, H*.062*wide, 0 if k > 4 else 2, C_, r); SOFT[n] = 1
def maple(n, seed, H, blobs, per, k=8, bark=(.10, .075, .055), big=1.):
    r = np.random.default_rng(seed); g = Geo(n); P, N, C_ = [], [], []; top = A([r.normal()*.3, r.normal()*.3, H*.34]); tube(g, [(0, 0, -.3), (.05, .0, H*.15), top], H*.035, H*.024, k, bark); ctr = A([0, 0, H*.62])
    for i in range(blobs):
        a = i*2.4+r.random(); q = (i+.5)/blobs; L = H*.34*(q**.5)*(.8+.3*r.random()); c = A([cos(a)*L, sin(a)*L, H*(.80-.30*q+.08*r.random())]); k > 4 and tube(g, [top-A([0, 0, .1]), lerp(top, c, .5)+A([0, 0, H*.03]), c], H*.013, H*.004, 5, bark); R = H*.20*(.8+.4*r.random())*big**.5
        for _ in range(per): d = r.normal(size=3); d /= np.linalg.norm(d); p = c+d*A([R, R, R*.62])*(.6+.4*r.random()); P.append(p); m = p-ctr; N.append(m/np.linalg.norm(m)+A([0, 0, .35])); C_.append(A((.62, .62, .62))*(.55+.35*clamp(d[2]*.5+.5)+.25*r.random()))
    cards(g, P, N, H*.072*big, 1 if k > 4 else 2, C_, r); SOFT[n] = 1

SMOOTH_ALL = 38*pi/180
def build(g):
    names = list(g.p); V = np.concatenate([np.concatenate(g.p[m]['v']) for m in names]); C_ = np.concatenate([np.concatenate(g.p[m]['c']) for m in names]); F, U, I = [], [], []; k = 0
    for i, m in enumerate(names): p = g.p[m]; F += [[a+k for a in f] for f in p['f']]; U += [(u, 2.0 if m == 'Stone' else 6.0 if m == 'Ground' else 0 if m in ('Paint', 'Lamp', 'Gold', 'Bark') else 1.6) for u in p['uv']]; I += [i]*len(p['f']); k += p['n']
    me = bpy.data.meshes.new(g.n); me.from_pydata(V.tolist(), [], F); [me.materials.append(MAT[m]) for m in names]; me.polygons.foreach_set('material_index', I); me.polygons.foreach_set('use_smooth', [True]*len(F))
    uv = np.zeros((len(me.loops), 2)); j = 0
    for f, (u, s) in zip(F, U):
        n = len(f)
        if s == 0: j += n; continue                              # 그림이 없는 재질은 이음매를 만들지 않는다
        if u is None: P = V[f]; q = np.cross(P[1]-P[0], P[2]-P[0]) if n > 2 else A([0, 0, 1.]); a = np.argmax(abs(q)); u = P[:, [(1, 2), (0, 2), (0, 1)][a]]/s
        uv[j:j+n] = u; j += n
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype('f').ravel()); ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[np.clip(C_, 0, 1), np.ones(len(C_))].astype('f').ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0
    me.set_sharp_from_angle(angle=SMOOTH_ALL); me.validate()
    if g.n in SOFT:                                              # 잎의 법선을 덩어리 바깥으로 돌려 부드럽게 보이게 한다
        z = V[:, 2].max(); N = V-A([0, 0, z*.55]); N = N/np.linalg.norm(N, axis=1)[:, None]+A([0, 0, .45]); N /= np.linalg.norm(N, axis=1)[:, None]; vi = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); me.normals_split_custom_set(N[vi].tolist())
    ME[g.n] = me; return me
