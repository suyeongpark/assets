"""경주 불국사(대웅전 영역과 극락전 영역) 모델. 단위 m, x 동쪽, y 북쪽, 앞마당 바닥이 z=0.
  python bulguksa.py [출력 폴더]   -> bulguksa.blend / .glb / .usdz, web/src/*.glb.gz, 미리보기 그림
  SIGN_FONT=글꼴.otf 를 함께 준다: 현판 글씨용 Noto Serif CJK KR Bold (SIL OFL 1.1)
  PREVIEW=day python bulguksa.py   -> 그 그림 하나만 작게 그린다 (내보내기 생략). PREVIEW=none 은 .glb 만 만든다.
  figures.py 는 불상과 사람을 빚고, paintings.py 는 탱화와 안쪽 단청을 그리고, inside.py 는 대웅전과 극락전의 안쪽을 짠다.
건물 위치와 지붕 크기는 OpenStreetMap 윤곽을 자하문 중심축에 맞춰 돌린 값, 탑 높이는 공개 수치, 나머지는 사진에서 잰 비율이다."""
import bpy, sys, os, time, tempfile, numpy as np
from math import pi, cos, sin, hypot, atan2
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../shared')); import outward      # 뒤집힌 면 바로잡기
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; import inside, figures; OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else HERE); PREVIEW = os.environ.get('PREVIEW')
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; RG = np.random.default_rng(11)
def coll(n): c = bpy.data.collections.new(n); SC.collection.children.link(c); return c
TEMPLE, AROUND = coll('Bulguksa'), coll('Surroundings')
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
sign('s_ja', 332, 312, 300, 124, '紫霞門'); sign('s_dae', 332, 442, 300, 124, '大雄殿'); sign('s_geuk', 640, 312, 300, 124, '極樂殿'); sign('s_an', 640, 442, 300, 124, '安養門'); sign('s_beom', 332, 572, 300, 124, '泛影樓'); sign('s_jwa', 640, 572, 300, 124, '左經樓'); sign('s_mu', 332, 702, 300, 124, '無說殿')
x, y, w, h = region('drum', 0, 650, 160, 160); D.rectangle([x, y, x+w, y+h], fill=C['r']); D.ellipse([x+4, y+4, x+w-4, y+h-4], fill=(206, 182, 140)); D.pieslice([x+45, y+45, x+115, y+115], 90, 270, fill=C['r']); D.pieslice([x+45, y+45, x+115, y+115], 270, 90, fill=C['b']); D.ellipse([x+62, y+45, x+98, y+81], fill=C['r']); D.ellipse([x+62, y+79, x+98, y+115], fill=C['b'])
a = np.asarray(AT).astype(float)*(.86+.24*np.kron(N1, np.ones((2, 2))))[..., None]*(.90+.2*np.kron(N2, np.ones((2, 2))))[..., None]; save('dan', Image.fromarray(np.clip(a, 0, 255).astype('uint8')), 'JPEG')
# 잎 세 칸: 솔잎 다발, 단풍잎 무리, 멀리서 본 수관
L = Image.new('RGBA', (1536, 512), (70, 90, 50, 0)); d = ImageDraw.Draw(L); r = np.random.default_rng(8)
for _ in range(46):
    cx, cy = 256+r.normal()*86, 256+r.normal()*86; g = r.random()
    for a in np.linspace(0, 2*pi, 34): l = 62+r.random()*38; a += r.normal()*.08; x, y = cx+l*cos(a), cy+l*.72*sin(a); hypot(x-256, y-256) < 250 and d.line([(cx, cy), (x, y)], fill=(int(150+70*g), int(172+60*g), int(120+50*g), 255), width=4)
for _ in range(300):
    q, a = 222*r.random()**.6, r.random()*2*pi; cx, cy, s, b = 768+q*cos(a), 256+q*sin(a), 12+r.random()*10, r.random()*6; g = .62+.38*r.random(); pts = []
    for i in range(14): R = s*(1.1 if i % 2 == 0 else .42)*(1 if i else .7); pts.append((cx+R*cos(b+i/14*2*pi), cy+R*sin(b+i/14*2*pi)))
    d.polygon(pts, fill=(int(255*g), int(250*g), int(240*g), 255))
for i in range(1500):
    q, a = r.random()**.55, r.random()*2*pi; R = 190*(1+.14*sin(3*a+1)+.10*sin(5*a)+.07*sin(9*a+2)); cx, cy, s = 1280+q*R*cos(a), 256+q*R*sin(a), 7+r.random()*9; g = clamp(.50+.22*(256-cy)/200+.30*r.random()+.12*(i/1500)); d.ellipse([cx-s, cy-s*.7, cx+s, cy+s*.7], fill=(int(255*g), int(250*g), int(238*g), 255))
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
mat('Stone', 'granite', .88); mat('Tile', 'tile', .62); mat('Paint', None, .68); mat('Dan', 'dan', .66); mat('Lamp', None, .5, emit=(1, .72, .40)); mat('Ground', 'granite', .96); mat('Gold', None, .32, .9); mat('Leaf', 'leaf', .8, alpha=True); mat('Bark', None, .95)

# ══ 형상 도구
GEO = {}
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
        def ring(d, z): return [(x0+d, y0+b-d if 0 else y0+d, z), (x1-d, y0+d, z), (x1-d, y1-d, z), (x0+d, y1-d, z)]
        def oct(e, z): q = b-e; return [(x0+e+q, y0+e, z), (x1-e-q, y0+e, z), (x1-e, y0+e+q, z), (x1-e, y1-e-q, z), (x1-e-q, y1-e, z), (x0+e+q, y1-e, z), (x0+e, y1-e-q, z), (x0+e, y0+e+q, z)]
        R = ([oct(b*.98, z0), oct(0, z0+b)] if bottom else [oct(0, z0)])+[oct(0, z1-b), oct(b*.98, z1)]; return s.loft(m, R, c=c, cap=(bottom, True))
    def loft(s, m, R, closed=True, cap=(False, False), c=(1, 1, 1), uv=None, cr=None):
        """단면 고리들을 이어 붙인다. uv=(둘레 방향 배율, 길이 방향 배율)이면 둘레/길이로 편다. cr: 고리별 색"""
        R = np.asarray(R, float); n, k = R.shape[:2]; e = k if closed else k-1; F = [[i*k+j, i*k+(j+1) % k, (i+1)*k+(j+1) % k, (i+1)*k+j] for i in range(n-1) for j in range(e)]; U = None
        if uv:
            du = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.concatenate([R[0], R[0][:1]]), axis=0), axis=1))]; du = du/max(du[e], 1e-9)*uv[0]; dv = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R.mean(1), axis=0), axis=1))]*uv[1]
            U = [[(du[j], dv[i]), (du[j+1], dv[i]), (du[j+1], dv[i+1]), (du[j], dv[i+1])] for i in range(n-1) for j in range(e)]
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
def eaves(g, S, side, ax, ay, zw, fly=True, step=.36, soffit=GREEN):
    """서까래와 부연, 개판. 모서리는 부챗살로 모인다. ax, ay: 벽선 반폭, zw: 벽선에서 서까래 높이"""
    L, wa, wb = (S.X, ax, ay) if side == 'f' else (S.Y, ay, ax); o = (S.Y-ay) if side == 'f' else (S.X-ax); n = int((L-.25)/step) if S.hip else int((L-.1)/step); q = (np.arange(-n, n+1))*step; d1 = .95 if fly else .16
    def inner(s): a = min(abs(s), wa-.55)+max(0, abs(s)-wa+.55)*.10 if S.hip else abs(s); a *= np.sign(s); return A([a, -(wb-.35), zw]) if side == 'f' else A([wb-.35, a, zw])
    top = []
    for s in q:
        a, i = S.at(side, s, min(d1, max(.20, (L-abs(s))*.9)) if S.hip else d1, -.36 if fly else -.17), inner(s); mid = (a+i)/2; far = S.hip and abs(s) > wa-.9; sf = S.at(side, mid[0] if side == 'f' else mid[1], S.Y+mid[1] if side == 'f' else S.X-mid[0])[2]-.27; mid[2] = min(mid[2], sf) if far else mid[2]
        [g.rod('Paint', u_, v_, .066, 6, GREEN, (False, False)) for u_, v_ in (((a, mid), (mid, i)) if far else ((a, i),))]; t = (a-i)/np.linalg.norm(a-i); g.fan('disc', a+t*.004, t, .068, 6)
        b = S.at(side, s, .13, -.17) if fly else a
        if fly:
            j = a+(mid-a)*.44+A([0, 0, .13]); g.bar('Paint', b, j, .085, .10, GREEN, (False, False)); t = (b-j)/np.linalg.norm(b-j); u = np.cross((0, 0, 1), t); u /= np.linalg.norm(u); w = np.cross(t, u); g.pic('sq', [b+t*.004+u*x*.043+w*y*.05 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        top.append([S.at(side, s, .02, -.045), b+A([0, 0, .06]), a+A([0, 0, .20 if fly else .075]), a+A([0, 0, .075]), mid+A([0, 0, .075]), i+A([0, 0, .075])])
    T_ = A(top); K = T_.shape[1]; cols = [REDD, REDD, JADE, soffit, soffit, soffit]; g.add('Paint', T_.reshape(-1, 3), [[i*K+j, (i+1)*K+j, (i+1)*K+j+1, i*K+j+1] for i in range(len(q)-1) for j in range(K-1)], None, np.tile(cols, (len(q), 1)))
def roof_half(name, S, ax, ay, zw, fly=True, sp=.31):
    """앞쪽 비탈 + 오른쪽 옆비탈 + 합각. 반 바퀴 돌린 것과 합쳐 지붕 하나가 된다."""
    g = Geo(name); n = int((S.X-.12)/sp) if S.hip else int(S.X/sp); q = np.arange(-n, n+1)*sp; V = S.G+.42 if S.hip else S.X
    tiles(g, S, 'f', q, lambda s: S.Y if abs(s) <= V or not S.hip else S.X-abs(s), 9); eaves(g, S, 'f', ax, ay, zw, fly)
    ed = lambda d: S.at('f', V, d)
    if S.hip:
        m = int((S.Y-.12)/sp); tiles(g, S, 'r', np.arange(-m, m+1)*sp, lambda s: min(S.D, S.Y-abs(s)), 9); eaves(g, S, 'r', ax, ay, zw, fly)
        zs = S.at('r', 0, S.D)[2]; yg = S.Y-S.D; dd = np.linspace(S.D, S.Y, 9); prof = [(-(S.Y-d), S.at('f', S.G, d)[2]-.10) for d in dd]; prof += [(-a, b) for a, b in prof[-2::-1]]    # 합각 널벽
        yy = np.linspace(-yg, yg, 25); zz = np.interp(yy, [a for a, _ in prof], [b for _, b in prof]); [g.add('Paint', [(S.G, a, zs-.1), (S.G, b, zs-.1), (S.G, b, zb), (S.G, a, za)], [[0, 1, 2, 3]], None, A((.17, .055, .035))*(.55+.75*RG.random())) for a, b, za, zb in zip(yy, yy[1:], zz, zz[1:])]
        for s in (-1, 1):
            hipd = np.linspace(-.12, S.D*1.04, 9); ridge(g, [S.at('f', S.X-d, max(d, 0))*A([1, -s, 1])+A([0, 0, .02+(.10*(1-d/S.D)**6 if d < S.D else 0)]) for d in hipd], .27, .30, True)
            D = np.linspace(S.D*.80, S.Y, 9); ridge(g, [S.at('f', S.G+.02, d)*A([1, -s, 1]) for d in D], .27, .34, True)
    lo = S.D if S.hip else 0; D = np.linspace(lo, S.Y, 9)
    for s in (-1, 1):                                            # 박공널과 옆으로 누운 기와
        F = A([1, -s, 1]); a = A([S.at('f', V-.02, d) for d in D])*F; g.add('Paint', np.concatenate([a-A([0, 0, .06]), a-A([.0, 0, .46])]), [[i, i+1, i+10, i+9] for i in range(8)], None, REDD if S.hip else RED); g.add('Paint', np.concatenate([a-A([0, 0, .07]), a-A([.42 if S.hip else .8, 0, .10])]), [[i, i+1, i+10, i+9] for i in range(8)], None, GREEN)
        for d in np.arange(lo+.18, S.Y-.1, .30): p = S.at('f', V-.36, d)*F; e = p+A([.47, 0, -.03]); g.loft('Tile', [[v+A([0, b*.8, c+.02]) for b, c in ((-.09, 0), (-.05, .08), (.05, .08), (.09, 0))] for v in (p, e)], closed=False, uv=(1, .75), c=TILE); g.fan('maksae', e+A([.004, 0, .03]), (1, 0, 0), .10, 7)
        if not S.hip: ridge(g, [S.at('f', S.X-.42, d)*F for d in np.linspace(.25, S.Y, 8)], .24, .22, True)
    if not S.hip and S.D > 0:                                     # 맞배지붕 풍판
        yy = np.linspace(-S.Y+.9, S.Y-.9, 21); zz = [S.at('f', S.X, S.Y-abs(y))[2]-.12 for y in yy]; zb = zw-.55; [g.add('Paint', [(S.X-.10, a, zb), (S.X-.10, b, zb), (S.X-.10, b, max(q, zb)), (S.X-.10, a, max(p, zb))], [[0, 1, 2, 3]], None, A(RED)*(.75+.5*RG.random())) for a, b, p, q in zip(yy, yy[1:], zz, zz[1:])]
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
def wallbay(g, x0, x1, y, z0, z1, kind, dr='door', deep=None):
    """deep: 안쪽까지 만드는 집의 살 무늬. 문짝을 두께가 있는 것으로 만들고, 연 문짝은 안으로 젖힌다"""
    W = lambda a, b, c, d, t=.07, col=RED: g.box('Paint', a, b, y-t, y+t, c, d, col)
    if kind == 'none': return
    W(x0, x1, z0, z0+.20, .10); W(x0, x1, z1-.13, z1, .09)
    if kind == 'wall' and deep: [W(p, q, z0+.18, z1-.11, .05) for p, q in ((x0-.05, x0+.08), (x1-.08, x1+.05))]      # 기둥과 벽 사이로 바깥이 비치지 않게 막는다
    if kind == 'wall':
        panel(g, x0+.06, x1-.06, y, z0+.20, z1-.13, both=not deep)
        if deep: p, q, c, d = x0+.06, x1-.06, z0+.20, z1-.13; inside.sheet(g, 'Paint', (q, y+.036, c), (p-q, 0, 0), (0, 0, d-c), 1, 1, None, (.20, .055, .035)); e = .05; inside.sheet(g, 'Paint', (q-e, y+.041, c+e), (p-q+2*e, 0, 0), (0, 0, d-c-2*e), max(2, round((q-p)/.4)), 7, None, (.56, .46, .31))      # 안쪽 회벽
        return
    if kind == 'window': return
    f = .13; W(x0, x0+f, z0+.2, z1-.13); W(x1-f, x1, z0+.2, z1-.13); a, b, c, d = x0+f, x1-f, z0+.2, z1-.13; n = max(2, int(round((b-a)/.78))); n += n % 2; w = (b-a)/n
    if deep:
        op = kind == 'open'; k = [] if op else range(n)
        for i in k: g.pic(dr, [(a+i*w+.01, y-.03, c), (a+(i+1)*w-.01, y-.03, c), (a+(i+1)*w-.01, y-.03, d), (a+i*w+.01, y-.03, d)]); inside.leaves(g, a+i*w, 0, y, c, d, deep, (), 1, w)
        if op: inside.leaves(g, 0, 0, y, c, d, deep, [(x+s*.075*i, s) for i in range(n//2) for x, s in ((a, 1), (b, -1))], 0, w)
        return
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
def pave(g, x0, x1, y0, y1, z, s=.45):
    """네모난 판돌 바닥: 짙은 줄눈 위에 돌을 한 장씩 놓는다. 색은 따로 둔 난수로 달리해 다른 부분의 난수가 밀리지 않게 한다"""
    g.box('Stone', x0, x1, y0, y1, z-.26, z-.008, (.23, .215, .195), 'b'); R = np.random.default_rng(31); nx, ny = round((x1-x0)/s), round((y1-y0)/s); a, b = (x1-x0)/nx, (y1-y0)/ny
    for i in range(nx):
        for j in range(ny): x, y, k = x0+i*a, y0+j*b, .88+.24*R.random(); g.add('Stone', [(x+.007, y+.007, z), (x+a-.007, y+.007, z), (x+a-.007, y+b-.007, z), (x+.007, y+b-.007, z)], [[0, 1, 2, 3]], None, A((.50, .475, .44))*k)
def boards(g, x0, x1, y0, y1, z, s=.26):
    """누각의 마루: 앞뒤로 길게 깐 널. 널마다 빛깔이 조금 다르고 사이가 짙다"""
    g.box('Paint', x0, x1, y0, y1, z-.26, z-.006, (.06, .035, .022), 'b'); R = np.random.default_rng(32); n = round((x1-x0)/s); w = (x1-x0)/n
    for i in range(n):
        y = y0
        while y < y1-.01: e = min(y+1.6+1.4*R.random(), y1); e = y1 if y1-e < .6 else e; k = .82+.36*R.random(); x = x0+i*w; g.add('Paint', [(x+.004, y+.003, z), (x+w-.004, y+.003, z), (x+w-.004, e-.003, z), (x+.004, e-.003, z)], [[0, 1, 2, 3]], None, A((.29, .175, .105))*k); y = e
def hall(name, xs, ys, hc, hb, over, H, G, fac, inter, lift=.7, out=.28, base=None, sign_=None, dr='door', hip=True, small=False, r=.22, floor=True, ceil=True, bw=.62, deep=None):
    """기둥 자리 xs, ys. fac: 면별 칸 종류, inter: 면별 칸마다 사이 공포 수"""
    g = Geo(name); ax, ay = (xs[-1]-xs[0])/2, (ys[-1]-ys[0])/2; ox, oy = over; X, Y = ax+ox, ay+oy; kids = [(name, np.eye(4))]; zt = hc+.20+hb; S = Roof(X, Y, H, G if hip else None, lift, out, rise=.38 if hip else .22)
    if not hip: S.lift, S.out = lift, out
    ze = zt+.80-S.P(oy); hf = roof_half(name+'Roof', S, ax, ay, zt-ze+.02, True); kids += [(name+'Roof', T(0, 0, ze)), (name+'Roof', T(0, 0, ze, pi))]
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
                g.add('Paint', [(a, -q-.12, hc-.40), (b, -q-.12, hc-.40), (b, -q+.12, hc-.40), (a, -q+.12, hc-.40)], [[0, 1, 2, 3]], None, REDD); g.pic('beam2', [(a, -q-.194, hc+.01), (b, -q-.194, hc+.01), (b, -q-.194, hc+.19), (a, -q-.194, hc+.19)]); wallbay(g, a+r*.85, b-r*.85, -q, 0, hc-.40, fac[sd][i % len(fac[sd])], dr, deep and ('hex' if b-a > 4 else deep))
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
    if floor == 'stone': pave(g, xs[0], xs[-1], ys[0], ys[-1], .16)
    elif floor == 'wood': boards(g, xs[0], xs[-1], ys[0], ys[-1], .16)
    elif floor: g.box('Paint', xs[0], xs[-1], ys[0], ys[-1], -.1, .16, (.09, .055, .035), 'b')
    if base: x0, x1, y0, y1, h, fl = base; [None for _ in (0,)]; g.M = T(0, 0, -h); stylobate(g, xs[0]-x0, xs[-1]+x1, ys[0]-y0, ys[-1]+y1, h, OLD, fl); g.M = np.eye(4)
    if sign_: n, w, z = sign_; h = w*124/300; y = ys[0]-(1.22 if not small else .45); P = lambda dy: [(-w/2, y-.10+dy, z), (w/2, y-.10+dy, z), (w/2, y-.30+dy, z+h), (-w/2, y-.30+dy, z+h)]; g.pic(n, P(0)); g.loft('Paint', [P(.012), P(.08)], cap=(False, True), c=REDD)
    g.zt, g.ze, g.S = zt, ze, S; return kids

# ══ 회랑: 한 칸(3 m)을 만들어 되풀이해 놓는다. 바깥벽은 -y 쪽
CW, CX, CH = 3.0, 1.9, 2.55
CS = Roof(CW/2, 3.4, 1.95, None, 0, 0, .22, 0); CZ = CH+.62-CS.P(3.4-CX)
def corr_roof(g, x0, x1, side, clip=None, sp=.30):
    n = int(round((x1-x0)/sp)); S = Roof(max(abs(x0), abs(x1))+1, 3.4, 1.95, None, 0, 0, .22, 0)
    with g.at(0, 0, CZ, 0 if side < 0 else pi):
        q = x0+(np.arange(n+1))*(x1-x0)/n; q = q if side < 0 else -q[::-1]; tiles(g, S, 'f', q[:-1] if clip is None else q, (lambda s: 3.4) if clip is None else clip, 6)
        if clip is None: p = [A([S.at('f', s, d) for d in np.linspace(0, 3.4, 7)]) for s in (q[-2], q[-1])]; g.loft('Tile', np.stack([p[0], (p[0]+p[1])/2-A([0, 0, .035]), p[1]], 1), closed=False, uv=(1, .75), c=A(TILE)*.62); m = (p[0][0]+p[1][0])/2+A([0, -.06, 0]); g.add('Tile', [p[0][0]+A([0, -.02, .02]), p[0][0]+A([0, -.05, -.05]), m-A([0, 0, .16]), p[1][0]+A([0, -.05, -.05]), p[1][0]+A([0, -.02, .02]), m], [[0, 1, 2, 5], [5, 2, 3, 4]], [[(.2, .3), (.2, .5), (.5, .5), (.5, .3)]]*2, (1.15, 1.15, 1.13))
        k = int(round((x1-x0)/.333)); zi = CH+.40-CZ
        for i in range(k):
            s = (x0+(i+.5)*(x1-x0)/k)*(1 if side < 0 else -1)
            if clip and clip(s) < 1.75: continue
            a = S.at('f', s, .15, -.15); e = A([s, -.12, 3.05+1.0-CZ+.12]); m = A([s, -CX+.1, zi]); g.rod('Paint', a, m, .058, 6, GREEN, (False, False)); (clip and clip(s) < 3.39) or g.rod('Paint', m, e, .055, 5, GREEN, (False, False)); t = a-m; g.fan('disc', a+t/np.linalg.norm(t)*.004, t, .06, 6)
        if clip is None: g.add('Paint', [S.at('f', s, d, -z) for s in (q[0], q[-1]) for d, z in ((0, .05), (.12, .07), (1.5, .13), (3.35, .16))], [[i, i+1, i+5, i+4] for i in range(3)], None, (.16, .15, .10))
def corridor(name, kind):
    g = Geo(name); h = CW/2; corr_roof(g, -h, h, -1); corr_roof(g, -h, h, 1); ridge(g, [(x, 0, CZ+1.95) for x in (-h, h)], .30, .34); g.box('Ground', -h, h, -2.35, 2.35, -.02, .10, (.62, .57, .50), 'bew')
    for s in (-1, 1): g.box('Stone', -h, h, s*2.45-.11, s*2.45+.11, -.05, .11, NEW, 'bew'); column(g, -h, s*CX, .1, CH+.10, .17)
    for s in (-1, 1):
        for t in (-1, 1): y = s*CX+t*.085; g.pic('beam', [(-h+.1, y, CH-.22), (h-.1, y, CH-.22), (h-.1, y, CH+.10), (-h+.1, y, CH+.10)])
        g.box('Paint', -h, h, s*CX-.085, s*CX+.085, CH-.22, CH-.21, REDD); g.box('Paint', -h, h, s*CX-.10, s*CX+.10, CH+.18, CH+.36, GREEN); g.ext('Paint', [(s*(CX+.62), CH+.16), (s*(CX+.50), CH+.02), (s*(CX+.25), CH-.10), (s*(CX-.6), CH-.12), (s*(CX-.6), CH+.18)], -h-.05, -h+.05, 'x', JADE); g.ext('Paint', [(s*(CX+.63), CH+.17), (s*(CX+.62), CH+.10), (s*(CX+.50), CH+.0), (s*(CX+.44), CH+.12)], -h-.06, -h+.06, 'x', ORANGE)
    for t in (-1, 1): g.pic('beam', [(-h+t*.10, -CX, CH+.12), (-h+t*.10, CX, CH+.12), (-h+t*.10, CX, CH+.46), (-h+t*.10, -CX, CH+.46)])
    g.box('Paint', -h-.10, -h+.10, -CX, CX, CH+.11, CH+.12, REDD); g.box('Paint', -h-.05, -h+.05, -.12, .12, CH+.46, 4.05, GREEN); g.box('Paint', -h, h, -.09, .09, 3.98, 4.16, GREEN)
    if kind == 'wall':
        y = -CX; a, b = -h+.15, h-.15; F = lambda p, q, r, s, t=.06, c=RED: g.box('Paint', p, q, y-t, y+t, r, s, c); F(a, b, .1, .26, .08); F(a, b, 1.18, 1.32, .08); F(a, b, CH-.36, CH-.22, .08); panel(g, a+.03, b-.03, y, .26, 1.18); w = .62
        for s in (-1, 1): F(s*(w+.05)-.05, s*(w+.05)+.05, 1.32, CH-.36); F(s*(b-.05)-.05, s*(b-.05)+.05, 1.32, CH-.36); p, q = sorted((s*(w+.10), s*(b-.10))); panel(g, p, q, y, 1.32, CH-.36)
        for x in np.linspace(-w+.08, w-.08, 9): g.box('Paint', x-.028, x+.028, y-.03, y+.03, 1.32, CH-.36, (.16, .22, .15), 'tb')
    return g
def corr_end(): g = Geo('CorridorEnd'); [column(g, 0, s*CX, .1, CH+.10, .17) for s in (-1, 1)]; [g.pic('beam', [(t*.10, -CX, CH+.12), (t*.10, CX, CH+.12), (t*.10, CX, CH+.46), (t*.10, -CX, CH+.46)]) for t in (-1, 1)]; S = Roof(3, 3.4, 1.95, None, 0, 0, .22, 0); yy = np.linspace(-3.0, 3.0, 13); [g.add('Paint', [(.0, a, CZ-.05), (.0, b, CZ-.05), (.0, b, CZ+S.P(3.4-abs(b))-.08), (0, a, CZ+S.P(3.4-abs(a))-.08)], [[0, 1, 2, 3]], None, RED) for a, b in zip(yy, yy[1:])]
def corr_corner():
    """바깥 모서리가 (-x, -y) 쪽인 ㄱ자 모퉁이. 두 팔은 +x, +y 로 이어진다"""
    g = Geo('CorridorCorner'); w = 3.4
    for th, fl in ((0, 1), (-pi/2, -1)):
        with g.at(0, 0, 0, th, 1, 1, 1):
            if fl == 1: corr_roof(g, -w, w, -1, lambda s: w if s >= 0 else w+s); corr_roof(g, 0, w, 1, lambda s: w-abs(s) if 0 else min(w, max(0, w-0*abs(s))) if 0 else (w if abs(s) >= w else w))
            else: corr_roof(g, -w, w, -1, lambda s: w if s <= 0 else w-s); corr_roof(g, -w, 0, 1, lambda s: w)
    top = CZ+1.95; ridge(g, [(0, 0, top), (w, 0, top)], .30, .34); ridge(g, [(0, 0, top), (0, w, top)], .30, .34); ridge(g, [(-d, -d, CZ+CS.P(w-d)) for d in np.linspace(0, w+.05, 7)], .26, .26, False, True)
    g.box('Ground', -2.35, w, -2.35, w, -.02, .09, (.62, .57, .50), 'b'); [column(g, x, y, .1, CH+.10, .17) for x, y in ((-CX, -CX), (CX, -CX), (-CX, CX), (CX, CX))]
    for th, a, b in ((0, -CX, w), (-pi/2, -w, CX)):
        with g.at(0, 0, 0, th): y = -CX; g.box('Paint', a+.15, b-.1, y-.06, y+.06, .1, .28, RED); panel(g, a+.2, b-.1, y, .28, CH-.3); g.box('Paint', a, b, y-.08, y+.08, CH-.32, CH-.2, RED); [g.pic('beam', [(a, y+t*.085, CH-.22), (b, y+t*.085, CH-.22), (b, y+t*.085, CH+.10), (a, y+t*.085, CH+.10)]) for t in (-1, 1)]; g.box('Paint', a, b, y-.1, y+.1, CH+.10, CH+.36, GREEN)
corridor('CorridorWall', 'wall'); corridor('CorridorOpen', 'open'); corr_end(); corr_corner()
def run(x0, y0, x1, y1, z, kind='wall', gaps=(), end=True):
    """(x0,y0)에서 (x1,y1)로 회랑을 놓는다. 가는 방향의 오른쪽이 바깥벽"""
    L = hypot(x1-x0, y1-y0); th = atan2(y1-y0, x1-x0); n = int(round(L/CW)); w = L/n
    for i in range(n): t = (i+.5)*w; put('CorridorOpen' if kind == 'open' or i in gaps else 'CorridorWall', x0+cos(th)*t, y0+sin(th)*t, z, th, w/CW, 1, 1)
    if end: put('CorridorEnd', x1, y1, z, th)

# ══ 돌: 막돌 채움, 큰 바위, 다듬은 돌 틀, 난간
def cells(w, h, s, rg, jit=.42):
    """w x h 안을 서로 맞물린 볼록 다각형으로 나눈다"""
    ny = max(1, int(round(h/s/.82))); P = []
    for j in range(ny): n = max(1, int(round(w/s*(.8+.4*rg.random())))); P += [((i+.5+(rg.random()-.5)*jit*1.6)*w/n, (j+.5+(rg.random()-.5)*jit)*h/ny) for i in range(n)]
    P = A(P); out = []
    for i, p in enumerate(P):
        poly = [A([0., 0]), A([w, 0.]), A([w, h]), A([0., h])]
        for k in np.argsort(((P-p)**2).sum(1))[1:14]:
            q = P[k]; n = q-p; c = n@(p+q)/2; new = []
            for a, b in zip(poly, poly[1:]+poly[:1]):
                da, db = a@n-c, b@n-c
                if da <= 0: new.append(a)
                if da*db < 0: new.append(a+(b-a)*da/(da-db))
            poly = new
            if len(poly) < 3: break
        if len(poly) >= 3: out.append(A(poly))
    return out
def roundpoly(P, n, gap):
    c = P.mean(0); Q = []
    for a, b in zip(P, np.roll(P, -1, 0)): Q += [a*.90+b*.10, a*.10+b*.90]
    Q = A(Q); d = np.r_[0, np.cumsum(np.linalg.norm(np.roll(Q, -1, 0)-Q, axis=1))]; t = np.arange(n)/n*d[-1]; Q = np.concatenate([Q, Q[:1]]); R = np.stack([np.interp(t, d, Q[:, k]) for k in (0, 1)], 1); v = R-c; l = np.linalg.norm(v, axis=1)[:, None]; return c+v*np.maximum(.3, 1-gap/l), c
STONES = [(.56, .43, .29), (.62, .50, .36), (.50, .40, .30), (.58, .46, .40), (.46, .40, .34), (.64, .54, .42), (.52, .36, .27)]
def rubble(g, w, h, s, rg, n=11, depth=.12, gap=.010, cols=STONES, rough=0.):
    """xz 평면(앞면 -y)에 막돌을 쌓는다"""
    g.add('Stone', [(0, .02, 0), (w, .02, 0), (w, .02, h), (0, .02, h)], [[0, 1, 2, 3]], None, (.27, .22, .165))
    for P in cells(w, h, s, rg):
        R, c = roundpoly(P, n, gap); d = depth*(.7+.6*rg.random()); col = A(cols[rg.integers(len(cols))])*(.8+.4*rg.random()); tilt = rg.normal(size=2)*.10; f = lambda k, y: [(c[0]+(q[0]-c[0])*k, y+(tilt@(q-c))*(k < .95)+(rough*rg.normal() if rough else 0), c[1]+(q[1]-c[1])*k) for q in R]
        ring = [f(1, .02), f(.985, -d*.62), f(.86, -d*.95)]+([f(.5, -d*1.12)] if rough else []); g.loft('Stone', ring, cap=(False, True), c=col)
for i in range(5): rubble(Geo(f'Rubble{i}'), 1.4, 1.6, .27, np.random.default_rng(20+i))
def rub(M, x, z, w, h, around=False): put(f'Rubble{RG.integers(5)}', x, 0, z, 0, w/1.4, 1, h/1.6, M=M, around=around)
def framed(g, x0, x1, z, bays, y=0., cols=NEW, pw=.30, around=False, corbel=False):
    """돌기둥과 인방으로 짠 틀 안에 막돌을 채운다. z: 층 경계 높이들"""
    n = bays; w = (x1-x0)/n; M = g.M@T(0, y, 0)
    for a, b in zip(z, z[1:]):
        top = .22
        for i in range(n): rub(M, x0+i*w+pw*.42, a, w-pw*.84, b-a-top+.02, around)
        for i in range(n+1): x = x0+i*w; g.box('Stone', x-pw/2, x+pw/2, y-.17, y+.05, a, b-top, A(cols)*(.88+.2*RG.random()), 'bnt')
        g.box('Stone', x0-pw/2, x1+pw/2, y-.20, y+.05, b-top, b, A(cols)*.97, 'n')
        if corbel and b != z[-1]:
            for i in range(n+1): x = x0+i*w; g.ext('Stone', [(y-.62, b-.02), (y-.66, b-.10), (y-.60, b-.20), (y-.45, b-.26), (y, b-.26), (y, b)], x-.15, x+.15, 'x', A(cols)*1.02)
def dressed(g, x0, x1, z, bays, y=0., pw=.44, heads=True, c=WARM):
    """청운교 옆 석단처럼 다듬은 판석을 기둥과 인방 사이에 끼운 벽"""
    n = bays; w = (x1-x0-pw)/n; g.box('Stone', x0, x1, y, y+.3, z[0], z[-1]-.1, A(c)*.92, 'bn')
    for k, (a, b) in enumerate(zip(z, z[1:])):
        for i in range(n+1): x = x0+pw/2+i*w; g.box('Stone', x-pw/2+.03, x+pw/2-.03, y-.09, y+.05, a, b-.24, A(c)*(.85+.35*RG.random()), 'bnt')
        for i in range(n): x = x0+pw+i*w; g.box('Stone', x-.02, x+w-pw+.02, y-.035, y+.05, a, b-.24, A(OLD)*(.80+.35*RG.random()), 'bnt')
        g.box('Stone', x0, x1, y-.10, y+.05, b-.26, b, A(OLD)*(.95+.1*RG.random()), 'n')
        if heads: [g.cbox('Stone', x0+pw/2+i*w-pw/2-.01, x0+pw/2+i*w+pw/2+.01, y-.17, y, b-.27, b+.005, .02, A(OLD)*(.75+.5*RG.random()), True) for i in range(n+1)]
def post(g, x, y, z, h, w=.27, c=NEW):
    b = w/2; g.loft('Stone', [[(x+a*k, y+e*k, z+q) for a, e in ((-b, -b*.6), (-b*.6, -b), (b*.6, -b), (b, -b*.6), (b, b*.6), (b*.6, b), (-b*.6, b), (-b, b*.6))] for k, q in ((1.03, 0), (.97, h-.16), (.84, h-.05), (.5, h))], cap=(False, True), c=A(c)*(.9+.2*RG.random()))
def rail(g, p, q, n, h=.92, ends=(1, 1), c=NEW, z2=None):
    """돌난간: 기둥, 둥근 돌란대, 가운데 받침"""
    p, q = A(p, float), A(q, float); L = (q-p)/n; u = L/np.linalg.norm(L)
    for i in range(n+1):
        if (i == 0 and not ends[0]) or (i == n and not ends[1]): continue
        post(g, *(p+L*i), h, c=c)
    for i in range(n):
        a = p+L*i+A([0, 0, h*.72]); g.rod('Stone', a, a+L, .085, 8, A(c)*(.92+.14*RG.random()), (False, False)); m = p+L*(i+.5); g.loft('Stone', [[(m[0]+x*k, m[1]+y*k, m[2]+z) for x, y in ((-.12, -.10), (.12, -.10), (.12, .10), (-.12, .10))] for k, z in ((1, 0), (.95, .22), (.72, h*.40), (1, h*.66))], c=A(c)*1.02)
def arch(g, y0, y1, z0, ztop, half, w, h, c=OLD, x=0.):
    """x 방향으로 뚫린 홍예. 앞뒤(±half) 벽면과 안쪽 면, 홍예돌을 만든다"""
    yc = (y0+y1)/2; r = w/2; zs = z0+h-r; a = np.linspace(0, pi, 13); inn = [(yc+r, z0)]+[(yc+r*cos(t), zs+r*sin(t)) for t in a]+[(yc-r, z0)]; ang = lambda y, z: None
    outp = [(y1, z0), (y1, zs)]+[(clamp(yc+r*cos(t)*3, y0, y1), ztop) for t in a[1:-1]]+[(y0, zs), (y0, z0)]; outp[1] = (y1, zs)
    for s in (-1, 1): X = x+s*half; V = [(X, *p) for p in inn]+[(X, *p) for p in outp]; k = len(inn); g.add('Stone', V, [[i, i+1, i+1+k, i+k] for i in range(k-1)], None, A(c)); g.add('Stone', [(X, y1, zs), (X, y1, ztop), (X, *outp[2])], [[0, 1, 2]], None, c); g.add('Stone', [(X, y0, zs), (X, y0, ztop), (X, *outp[-3])], [[0, 1, 2]], None, c)
    for s in (-1, 1):
        X = x+s*half
        for t0, t1 in zip(np.linspace(0, pi, 10), np.linspace(0, pi, 10)[1:]): e = .012; tt = np.linspace(t0+e, t1-e, 3); P = [(yc+r*cos(t), zs+r*sin(t)) for t in tt]+[(yc+(r+.32)*cos(t), zs+(r+.32)*sin(t)) for t in tt[::-1]]; g.ext('Stone', P, X-s*.2, X+s*.045, 'x', A(NEW)*(.72+.3*RG.random()))
        for e in (-1, 1): g.box('Stone', *sorted((X-s*.2, X+s*.045)), *sorted((yc+e*r, yc+e*(r+.32))), z0, zs, A(NEW)*.8)
    g.loft('Stone', [[(x+s*half, *p) for p in inn] for s in (-1, 1)], closed=False, c=A(c)*.8)

# ══ 다보탑: 높이 10.29 m, 계단까지 폭 7.4 m
def dabotap():
    g = Geo('Dabotap'); q = Geo('DabotapQuarter'); c1, c2, c3 = (.60, .535, .43), (.50, .45, .37), (.64, .56, .45); cv = lambda c=c1: A(c)*(.90+.2*RG.random())
    kids = [('Dabotap', np.eye(4))]+[('DabotapQuarter', T(r=i*pi/2)) for i in range(4)]
    g.box('Stone', -2.15, 2.15, -2.15, 2.15, -.05, .14, c2, 'b'); g.box('Stone', -1.72, 1.72, -1.72, 1.72, .1, 1.90, c2, 'bt')
    for i in range(4):                                          # 기단 갑석 네 장, 위 받침
        with g.at(r=i*pi/2): g.cbox('Stone', -2.0, 2.0-1.15*0-.0, -2.0, -.9, 1.88+.0005*i, 2.14+.0005*i, .035, cv(), True); g.cbox('Stone', -1.62, 1.62, -1.62, -.72, 2.12+.0005*i, 2.36+.0005*i, .06, cv(c3))
    g.box('Stone', -.95, .95, -.95, .95, 2.0, 2.34, c1, 'b')
    # 네 모서리 기둥과 가운데 기둥, 겹쳐 쌓은 두공
    for x, y in ((-1.10, -1.10), (1.10, -1.10), (1.10, 1.10), (-1.10, 1.10), (0, 0)):
        o = .33 if x else .27; ch = .05; P = [(-o, -o+ch), (-o+ch, -o), (o-ch, -o), (o, -o+ch), (o, o-ch), (o-ch, o), (-o+ch, o), (-o, o-ch)]; g.loft('Stone', [[(x+a*k, y+b*k, z) for a, b in P] for z, k in ((2.33, 1), (3.95, .955))], c=cv(c3))
    def bough(L, w, z, h, y, c): e = h*.62; g.ext('Stone', [(-L, z+h), (-L, z+h*.55), (-L+.05, z+h*.30), (-L+.13, z+h*.10), (-L+.25, z), (L-.25, z), (L-.13, z+h*.10), (L-.05, z+h*.30), (L, z+h*.55), (L, z+h)], y-w, y+w, 'y', c)
    for i in range(4):
        with g.at(r=i*pi/2): bough(1.56, .27, 3.92+.001*(i % 2), .36, -1.10, cv()); bough(1.86, .29, 4.27+.001*(i % 2), .33, -1.10, cv(c3))
    g.box('Stone', -1.86, 1.86, -.26, .26, 4.28, 4.59, c2); g.box('Stone', -.26, .26, -1.86, 1.86, 4.281, 4.591, c2); g.box('Stone', -.9, .9, -.9, .9, 4.3, 4.6, c2)
    # 네모 지붕돌: 얇은 처마, 살짝 들린 모서리
    m = 12; e = np.linspace(-1, 1, m+1)
    def sheet(w, z, up): return [(w*a, -w, z+up*abs(a)**3) for a in e[:-1]]+[(w, w*a, z+up*abs(a)**3) for a in e[:-1]]+[(-w*a, w, z+up*abs(a)**3) for a in e[:-1]]+[(-w, -w*a, z+up*abs(a)**3) for a in e[:-1]]
    g.loft('Stone', [sheet(1.70, 4.58, 0), sheet(2.18, 4.60, .10), sheet(2.21, 4.63, .11), sheet(2.21, 4.71, .12), sheet(1.75, 4.82, .03), sheet(1.38, 4.88, 0)], cap=(True, True), c=c1)
    # 네모 난간
    g.sq('Stone', [(1.36, 4.86), (1.36, 5.0), (1.30, 5.02)], c2)
    for i in range(4):
        with g.at(r=i*pi/2):
            for x in (-1.22, 0): g.cbox('Stone', x-.105, x+.105, -1.325, -1.115, 5.0, 5.62, .02, cv(c3)); g.box('Stone', x-.085, x+.085, -1.30, -1.14, 5.62, 5.70, cv())
            g.cbox('Stone', -1.38, 1.38, -1.305, -1.135, 5.655+.002*(i % 2), 5.80+.002*(i % 2), .035, cv(), True); g.cbox('Stone', -1.22, 1.22, -1.28, -1.16, 5.26, 5.38, .03, cv(), True)
    O = lambda r, z, a0=pi/8, n=8: [(r*cos(a0+i*2*pi/n), r*sin(a0+i*2*pi/n), z) for i in range(n)]
    g.loft('Stone', [O(.72, 4.9), O(.72, 5.62)], c=c2)                                                                 # 안쪽 팔각 몸돌
    for i in range(8): a = i*pi/4+pi/8; x, y = .86*cos(a), .86*sin(a); g.loft('Stone', [[(x+w*cos(t+a), y+w*sin(t+a), z) for t in (pi/4, 3*pi/4, 5*pi/4, 7*pi/4)] for z, w in ((4.95, .13), (5.45, .12), (5.60, .20))], c=cv())
    g.loft('Stone', [O(.92, 5.58), O(1.10, 5.74), O(1.235, 5.92), O(1.235, 6.02), O(1.17, 6.05)], cap=(True, True), c=c1)      # 팔각 갑석
    for i in range(8):                                          # 팔각 난간
        a, b = i*pi/4+pi/8, (i+1)*pi/4+pi/8; p, r_ = A([1.10*cos(a), 1.10*sin(a), 0]), A([1.10*cos(b), 1.10*sin(b), 0]); Z = A([0, 0, 1.])
        with g.at(p[0], p[1], 0, a): g.cbox('Stone', -.095, .085, -.09, .09, 6.03, 6.52, .025, cv(c3))
        g.bar('Stone', p+Z*6.42, r_+Z*6.42, .10, .10, cv()); g.bar('Stone', p+Z*6.13, r_+Z*6.13, .08, .16, cv()); mm = (p+r_)/2
        with g.at(mm[0], mm[1], 0, (a+b)/2): g.box('Stone', -.045, .045, -.05, .05, 6.2, 6.40, cv())
    # 대나무 마디 기둥 여덟
    for i in range(8):
        a = i*pi/4
        with g.at(.70*cos(a), .70*sin(a), 0): g.lathe('Stone', [(.115, 6.02), (.105, 6.10), (.090, 6.14), (.090, 6.28), (.120, 6.32), (.120, 6.36), (.090, 6.40), (.090, 6.56), (.120, 6.60), (.120, 6.64), (.09, 6.68), (.10, 6.80)], 9, cv(c3))
    g.lathe('Stone', [(.38, 6.0), (.38, 6.8)], 8, c2)
    # 연꽃 받침: 열여섯 꽃잎
    pet = lambda a, r, z: 1+.050*abs(cos(8*a))**.6*clamp((r-.72)/.2)
    g.lathe('Stone', [(.62, 6.77), (.80, 6.80), (.93, 6.90), (.985, 7.04), (.975, 7.17), (.91, 7.25), (.80, 7.27)], 64, c1, f=pet)
    for i in range(16):                                          # 도드라진 꽃잎
        with g.at(r=i*pi/8): g.loft('Stone', [[(r*cos(t), r*sin(t), z) for t in np.linspace(-w, w, 6)] for r, z, w in ((.90, 6.84, .07), (.99, 6.93, .13), (1.045, 7.04, .145), (1.045, 7.13, .12), (1.00, 7.20, .045))], closed=False, c=cv(c3))
    g.loft('Stone', [O(.80, 7.26), O(.80, 7.38), O(.70, 7.40), O(.70, 7.47), O(.62, 7.48)], cap=(False, True), c=c1)
    # 꽃술 모양 기둥 여덟
    for i in range(8):
        with g.at(r=i*pi/4+pi/8): P = lambda r, w, t, z: [(r-t, -w, z), (r+t, -w, z), (r+t*1.15, 0, z), (r+t, w, z), (r-t, w, z)]; g.loft('Stone', [P(.50, .085, .075, 7.46), P(.47, .070, .062, 7.60), P(.48, .072, .062, 7.74), P(.56, .10, .085, 7.88), P(.69, .13, .13, 7.98), P(.72, .13, .14, 8.03)], cap=(False, True), c=cv(c3))
    g.lathe('Stone', [(.30, 7.46), (.30, 8.0)], 8, c2, pi/8)
    # 팔각 지붕돌
    def octa(r, z, up): P = A(O(r, z)); return [tuple(lerp(P[i], P[(i+1) % 8], t)+A([0, 0, up*(abs(t-.5)*2)**2.2])) for i in range(8) for t in (0, .25, .5, .75)]
    g.loft('Stone', [octa(.60, 8.0, 0), octa(1.05, 8.05, .02), octa(1.36, 8.12, .05), octa(1.41, 8.15, .06), octa(1.41, 8.23, .065), octa(1.02, 8.34, .03), octa(.66, 8.45, .02), octa(.44, 8.55, 0)], cap=(True, True), c=c1)
    # 상륜부: 노반, 복발, 앙화, 보륜 셋, 보개, 보주
    g.loft('Stone', [O(.42, 8.53), O(.40, 8.66), O(.47, 8.68), O(.47, 8.75), O(.36, 8.77)], cap=(False, True), c=c2); g.lathe('Stone', [(.30, 8.76), (.36, 8.84), (.355, 8.92), (.26, 9.02), (.17, 9.05)], 16, c1)
    fl = lambda n, k: (lambda a, r, z: 1+k*abs(cos(n*a/2))*(r > .22)); g.lathe('Stone', [(.17, 9.03), (.20, 9.08), (.31, 9.17), (.30, 9.21), (.16, 9.21)], 24, c2, f=fl(8, .14))
    for k, r in ((0, .295), (1, .275), (2, .255)): z = 9.27+k*.185; g.lathe('Stone', [(.155, z-.07), (.15, z), (r*.86, z+.01), (r, z+.05), (r*.86, z+.095), (.15, z+.10)], 18, c1 if k % 2 else c2)
    g.lathe('Stone', [(.14, 9.72), (.14, 9.82), (.24, 9.88), (.29, 9.95), (.27, 9.99), (.12, 10.0)], 24, c2, f=fl(8, .20)); [g.rod('Stone', (.29*cos(a), .29*sin(a), 9.94), (.30*cos(a), .30*sin(a), 10.05), .035, 5, c2, r2=.012) for a in np.arange(8)*pi/4]; g.lathe('Stone', [(.09, 9.99), (.10, 10.04), (.06, 10.07), (.115, 10.12), (.13, 10.18), (.10, 10.25), (.0, 10.29)], 12, c1)
    # 한 면: 계단 아홉 단, 소맷돌, 돌기둥 둘, 면석과 탱주
    for x in (-1.58, -.88, .88, 1.58): q.box('Stone', x-.17, x+.17, -1.80 if abs(x) > 1 else -1.77, -1.6, .12, 1.89, cv(c3), 'bt')
    q.box('Stone', -1.75, 1.75, -1.86, -1.6, .10, .24, c2, 'b'); n, W, Lr = 9, .98, 1.78
    for i in range(n): z = 2.12*(1-(i+1)/(n+.0)); q.box('Stone', -W/2, W/2, -1.98-(i+1)*Lr/n, -1.6, max(z-.02, -.02), 2.12*(1-i/n)-2.12/n*0-(.0 if i else .0)-(2.12/n if 0 else 0) if 0 else z+2.12/n-.002, cv(c2), 'bn')
    for s in (-1, 1):
        x = s*(W/2+.14); q.ext('Stone', [(-1.95, 2.17), (-1.95, 1.72), (-3.72, -.04), (-3.95, -.04), (-3.95, .10)], x-.14, x+.14, 'x', cv(c3)); q.ext('Stone', [(-1.75, 1.8), (-1.75, -.02), (-3.6, -.02), (-1.95, 1.73)], x-.10, x+.10, 'x', cv(c2))
        X = s*.66; b = .15; q.loft('Stone', [[(X+a*k, -3.62+e*k-.42, z) for a, e in ((-b, -b*.6), (-b*.6, -b), (b*.6, -b), (b, -b*.6), (b, b*.6), (b*.6, b), (-b*.6, b), (-b, b*.6))] for k, z in ((1.35, -.05), (1.35, .10), (1.05, .12), (.95, 1.42), (.80, 1.54), (.45, 1.60))], cap=(False, True), c=cv())
    lion(g); return kids
def lion(g):
    """서쪽 계단 위에 하나 남은 돌사자 (연꽃 받침 위에 앉아 서쪽을 본다)"""
    c = (.44, .35, .27)
    def blob(p, r, col=c, n=10):
        P = A(p, float); r = A(r, float); g.loft('Stone', [[P+r*A([cos(b)*cos(a), cos(b)*sin(a), sin(b)]) for a in np.arange(n)/n*2*pi] for b in np.linspace(-1.45, 1.45, 7)], cap=(True, True), c=A(col)*(.94+.1*RG.random()))
    with g.at(-1.83, 0, 2.14, -pi/2, 1.0):                          # 앞은 -y -> 서쪽
        g.lathe('Stone', [(.20, 0), (.19, .10), (.17, .12), (.25, .20), (.275, .28), (.25, .31)], 16, (.40, .36, .30), f=lambda a, r, z: 1+.05*abs(cos(4*a))*(z > .15))
        with g.at(0, .02, .30):
            blob((0, .10, .14), (.145, .15, .15)); blob((0, .0, .27), (.125, .13, .21)); blob((0, -.075, .30), (.105, .08, .13)); blob((0, .045, .43), (.135, .12, .15), (.38, .31, .25)); blob((0, -.055, .50), (.095, .10, .095)); blob((0, -.145, .475), (.062, .05, .035)); blob((0, -.13, .425), (.052, .045, .022)); blob((0, -.185, .50), (.026, .02, .018), (.30, .24, .2))
            for s in (-1, 1):
                blob((s*.045, -.135, .54), (.022, .018, .02), (.2, .16, .13)); blob((s*.095, .02, .575), (.028, .03, .045)); g.rod('Stone', (s*.075, -.10, .27), (s*.08, -.145, .03), .046, 8, c, r2=.042); blob((s*.08, -.175, .025), (.048, .065, .032)); blob((s*.125, .09, .09), (.055, .12, .10)); blob((s*.135, -.02, .028), (.045, .085, .03))
            g.rod('Stone', (0, .22, .06), (0, .235, .30), .035, 7, c, r2=.02)
DABO = dabotap()

# ══ 석가탑: 높이 10.75 m, 기단 폭 4.4 m
def seokgatap():
    g = Geo('Seokgatap'); c1, c2 = (.70, .60, .44), (.62, .53, .40); cv = lambda c=c1: A(c)*(.92+.16*RG.random())
    def body(w, z0, z1, pil=(), pw=.2, out=.028):
        g.box('Stone', -w, w, -w, w, z0, z1, c1, 'bt')
        for i in range(4):
            with g.at(r=i*pi/2): [g.box('Stone', max(x-pw/2, -w-out), min(x+pw/2, w+out), -w-out, -w+.02, z0, z1, cv(), 'btn') for x in [-w+pw/2-out, w-pw/2+out]+list(pil)]
    g.sq('Stone', [(2.28, -.1), (2.28, .10), (2.20, .12)], c2); g.sq('Stone', [(2.12, .10), (2.12, .30), (2.06, .33)], c2); body(2.02, .30, .72, (-.68, .68), .26); g.sq('Stone', [(2.20, .70), (2.20, .88), (2.14, .90), (1.62, .98), (1.62, 1.05), (1.56, 1.055), (1.56, 1.11), (1.50, 1.115)], c1)
    body(1.43, 1.10, 2.16, (-.49, .49), .24); g.sq('Stone', [(1.50, 2.12), (1.50, 2.20), (1.60, 2.201), (1.60, 2.36), (1.55, 2.38), (1.02, 2.44), (1.02, 2.50), (.95, 2.505), (.95, 2.56), (.8, 2.565)], cv())
    z = 2.56
    for w, h, r, hs, hr, last in ((.835, 1.60, 1.325, .30, .46, 0), (.685, .66, 1.165, .29, .43, 0), (.58, .55, 1.00, .27, .40, 1)):
        body(w, z, z+h, (), w*.26, .022); z += h; st = [(w+.03+(r-w-.17)*(i+1)/5, z+hs*(i+j)/5+(.0008 if j else 0)) for i in range(5) for j in (0, 1)]                       # 층급받침 다섯 단
        g.sq('Stone', [(w-.02, z)]+st, c2); zz = z+hs; n = 12; e = np.linspace(-1, 1, n+1)
        def sh(k, q, up): return [(k*a, -k, q+up*abs(a)**4) for a in e[:-1]]+[(k, k*a, q+up*abs(a)**4) for a in e[:-1]]+[(-k*a, k, q+up*abs(a)**4) for a in e[:-1]]+[(-k, -k*a, q+up*abs(a)**4) for a in e[:-1]]
        t = w*.80 if not last else .42; g.loft('Stone', [sh(r*.88, zz, 0), sh(r, zz+.005, .025), sh(r, zz+.115, .06), sh(lerp(t, r, .70), zz+.185, .035), sh(lerp(t, r, .38), zz+.285, .012), sh(t+.07, zz+hr-.09, 0), sh(t+.06, zz+hr-.045, 0), sh(t, zz+hr-.04, 0), sh(t, zz+hr, 0)], cap=(True, True), c=cv()); z = zz+hr
    g.sq('Stone', [(.40, z-.01), (.40, z+.24), (.44, z+.27), (.52, z+.30), (.52, z+.39), (.46, z+.42)], c1); z += .41
    # 상륜부
    c3 = (.42, .39, .33); fl = lambda n, k: (lambda a, r, z: 1+k*abs(cos(n*a/2))*(r > .2)); top = 10.75; k = (top-z)/2.87; Z = lambda q: z+q*k; L = lambda P, n, c, f=None: g.lathe('Stone', [(r, Z(q)) for r, q in P], n, c, f=f)
    L([(.22, 0), (.24, .08), (.20, .20), (.15, .24)], 16, c3); L([(.16, .22), (.20, .28), (.28, .40), (.27, .44), (.14, .44)], 24, (.34, .32, .28), fl(8, .20))
    for i in range(4): q = .52+i*.235; r = .265-.012*i; L([(.12, q-.09), (.11, q), (r*.8, q), (r, q+.05), (r*.82, q+.11), (.12, q+.14)], 24, c1, fl(12, .10))
    L([(.11, 1.42), (.12, 1.50), (.25, 1.56), (.30, 1.64), (.27, 1.68), (.10, 1.68)], 24, c1, fl(8, .22)); [g.rod('Stone', (.30*cos(a), .30*sin(a), Z(1.60)), (.34*cos(a), .34*sin(a), Z(1.74)), .045, 5, c1, r2=.015) for a in np.arange(8)*pi/4]
    L([(.09, 1.66), (.11, 1.74), (.09, 1.82), (.07, 1.84)], 10, c3)
    for i in range(4):                                          # 수연
        with g.at(r=i*pi/2): g.ext('Stone', [(0, Z(1.80)), (.09, Z(1.84)), (.125, Z(1.98)), (.11, Z(2.10)), (.05, Z(2.24)), (0, Z(2.27))], -.022, .022, 'y', c1)
    for q, r in ((2.40, .085), (2.62, .072)): L([(.0, q-r), (r*.75, q-r*.65), (r, q), (r*.75, q+r*.65), (0, q+r)], 12, (.40, .33, .26))
    g.rod('Paint', (0, 0, Z(2.2)), (0, 0, top), .016, 6, (.10, .09, .08))
    # 팔방금강좌: 둘레의 연꽃 돌 여덟과 테두리 돌
    for i in range(4):
        with g.at(r=i*pi/2):
            for x in (-1.55, 1.55): g.box('Stone', x-1.24, x+1.24, -3.18, -3.04, -.05, .05, cv(c2), 'b')
            for x, y in ((0, -3.12), (3.12, -3.12)):
                with g.at(x, y, 0): g.lathe('Stone', [(.40, -.02), (.42, .05), (.34, .085), (.18, .07), (.13, .10), (0, .105)], 32, cv(), f=lambda a, r, z: 1+.10*abs(cos(4*a))*(r > .3))
    return [('Seokgatap', np.eye(4))]
SEOK = seokgatap()
def lantern():
    g = Geo('StoneLantern'); c = (.60, .52, .40); O = lambda r, z: [(r*cos(a), r*sin(a), z) for a in pi/8+np.arange(8)*pi/4]; f = lambda a, r, z: 1+.09*abs(cos(4*a))*(r > .24)
    g.cbox('Stone', -.62, .62, -.62, .62, -.05, .34, .03, (.44, .40, .34)); g.lathe('Stone', [(.42, .33), (.45, .42), (.40, .52), (.24, .58), (.2, .60)], 32, c, f=f); g.loft('Stone', [O(.185, .56), O(.165, 1.62)], c=c); g.lathe('Stone', [(.20, 1.60), (.30, 1.66), (.41, 1.78), (.43, 1.90), (.39, 1.93)], 32, c, f=f); g.loft('Stone', [O(.41, 1.92), O(.41, 1.98), O(.30, 1.99)], cap=(False, True), c=c)
    P = A(O(.29, 0))
    for i in range(8):                                          # 불집: 네 면에 창
        a, b = P[i], P[(i+1) % 8]; z0, z1 = 1.98, 2.52; e = lambda t, z: tuple(lerp(a, b, t)+A([0, 0, z]))
        if i % 2: g.add('Stone', [e(0, z0), e(1, z0), e(1, z1), e(0, z1)], [[0, 1, 2, 3]], None, c)
        else: V = [e(0, z0), e(1, z0), e(1, z1), e(0, z1), e(.24, z0+.12), e(.76, z0+.12), e(.76, z1-.12), e(.24, z1-.12)]; g.add('Stone', V, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]], None, c)
    g.box('Lamp', -.10, .10, -.10, .10, 2.05, 2.36, (1, .8, .55)); R = lambda r, z, up: [tuple(lerp(A(O(r, z))[i], A(O(r, z))[(i+1) % 8], t)+A([0, 0, up*(abs(t-.5)*2)**2])) for i in range(8) for t in (0, .33, .67)]
    g.loft('Stone', [R(.30, 2.50, 0), R(.52, 2.54, .03), R(.53, 2.61, .04), R(.36, 2.71, .02), R(.17, 2.82, 0), R(.13, 2.84, 0)], cap=(True, True), c=(.50, .46, .39)); g.lathe('Stone', [(.13, 2.83), (.15, 2.88), (.08, 2.92), (.12, 2.99), (.12, 3.06), (.05, 3.14), (0, 3.15)], 12, (.48, .44, .38)); return g
lantern()

inside.setup(globals()); inside.images()                          # 안쪽을 짜는 도구와 그림
# ══ 배치. OpenStreetMap 윤곽을 자하문 중심축(x=0)에 맞춘 값
ZL, ZB, ZC, ZG = 3.05, 18*.2083, 7.0, 4.2                        # 아래 석단, 계단참, 대웅전 마당, 극락전 마당
XW, XE, YS, YN, YM = -23.7, 24.9, .45, 63.5, 32.1               # 회랑 중심선
Q3 = lambda *b: list(np.cumsum([0, *b])-sum(b)/2)
JA = hall('Jahamun', Q3(3.15, 3.15, 3.15), Q3(2.9, 2.9), 3.05, 1.30, (2.55, 2.75), 3.75, 4.35, dict(S=['none'], N=['none'], E=['wall'], W=['wall']), dict(S=[2], N=[2], E=[1], W=[1]), .85, .30, sign_=('s_ja', 1.35, 3.30), floor='stone')
DA = hall('Daeungjeon', Q3(2.48, 2.64, 5.36, 2.64, 2.48), Q3(2.55, 2.65, 2.70, 2.65, 2.55), 3.65, 1.50, (3.0, 3.0), 5.75, 7.45, dict(S=['door', 'open', 'open', 'open', 'door'], N=['wall', 'wall', 'door', 'wall', 'wall'], E=['wall', 'wall', 'door', 'wall', 'wall'], W=['wall', 'wall', 'door', 'wall', 'wall']), dict(S=[1, 1, 3, 1, 1], N=[1, 1, 3, 1, 1], E=[1], W=[1]), .80, .32, base=(1.8, 1.8, 1.9, 1.8, 1.15, [(0, 0, 8.45, 1.7), (0, -4.0, 8.45, 2.2), (0, 4.0, 8.45, 2.2), (pi/2, 0, 9.6, 1.7), (-pi/2, 0, 9.6, 1.7), (pi, 0, 8.35, 1.7)]), sign_=('s_dae', 2.6, 3.78), dr='doorD', ceil=False, deep='dia')
GE = hall('Geungnakjeon', Q3(2.75, 5.3, 2.75), Q3(3.1, 3.7, 3.1), 3.2, 1.10, (2.4, 2.65), 4.75, 5.35, dict(S=['door', 'open', 'door'], N=['wall', 'door', 'wall'], E=['wall'], W=['wall']), dict(S=[1, 3, 1], N=[1, 3, 1], E=[1, 1, 1], W=[1, 1, 1]), .80, .30, base=(1.7, 1.7, 1.8, 1.6, 1.05, [(0, 0, 6.75, 1.7), (pi/2, 0, 7.1, 1.6), (-pi/2, 0, 7.1, 1.6), (pi, 0, 6.55, 1.5)]), sign_=('s_geuk', 1.7, 3.36), ceil=False, deep='dia')
DAZ, GEZ = GEO['Daeungjeon'].zt, GEO['Geungnakjeon'].zt
AN = hall('Anyangmun', Q3(2.75, 3.0, 2.75), Q3(2.6, 2.6), 3.05, .75, (1.35, 2.35), 3.1, None, dict(S=['none'], N=['none'], E=['wall'], W=['wall']), dict(S=[0], N=[0], E=[0], W=[0]), .22, .05, sign_=('s_an', 1.4, 3.02), hip=False, small=True, floor='stone')
def pavilion(n, s): return hall(n, Q3(4.5), Q3(2.6, 2.5, 2.5, 1.9), 2.85, 1.30, (2.25, 2.25), 3.05, 2.75, dict(S=['none'], N=['none'], E=['none', 'none', 'none', 'none'], W=['none', 'none', 'none', 'none']), dict(S=[3], N=[3], E=[1], W=[1]), .85, .30, sign_=(s, 1.15, 3.08), floor='wood')
BE = pavilion('Beomyeongnu', 's_beom'); JW = pavilion('Jwagyeongnu', 's_jwa')
MU = hall('Museoljeon', Q3(*[3.55]*8), Q3(3.1, 3.2, 3.2, 3.1), 3.6, .80, (1.9, 2.35), 5.0, None, dict(S=['door'], N=['wall', 'door', 'wall', 'wall', 'wall', 'wall', 'door', 'wall'], E=['wall'], W=['wall']), dict(S=[0], N=[0], E=[0], W=[0]), .25, .05, base=(1.5, 1.5, 1.5, 1.2, .75, [(0, 0, 7.8, 2.2), (0, -7.1, 7.8, 1.8), (0, 7.1, 7.8, 1.8)]), sign_=('s_mu', 1.9, 3.85), hip=False, small=True)
YP = .45                                                         # 누각 중심
group(JA, 0, .1, ZC+.12); group(DA, 0, 33.9, ZC+1.15); group(GE, -46.1, 21.6, ZG+1.05); group(AN, -46.0, .1, ZG+.12); group(BE, XW, YP, ZC+.15); group(JW, XE, YP, ZC+.15); group(MU, -.3, 65.0, ZC+.75)
group(DABO, 11.25, 14.4, ZC); group(SEOK, -11.25, 14.4, ZC); put('StoneLantern', 0, 17.6, ZC); put('StoneLantern', -46.1, 8.9, ZG, 0, .92)
# 대웅전과 극락전 안
HALLS = dict(InDae=(0, 33.9, ZC+1.15), InGe=(-46.1, 21.6, ZG+1.05))
inside.daeungjeon(Q3(2.48, 2.64, 5.36, 2.64, 2.48), Q3(2.55, 2.65, 2.70, 2.65, 2.55), 3.65, DAZ); inside.geungnakjeon(Q3(2.75, 5.3, 2.75), Q3(3.1, 3.7, 3.1), 3.2, GEZ)
for n, p in HALLS.items(): put(n, *p); put(n+'Figures', *p); [put(b, M=T(*p)@m) for q in (n, n+'Lantern') for b, l in (inside.INBR[q],) for m in l]
g = Geo('Drum'); g.rod('Paint', (0, -.65, 0), (0, .65, 0), .62, 18, RED, (False, False)); [g.fan('drum', (0, s*.655, 0), (0, s, 0), .63, 18) for s in (-1, 1)]; g.box('Paint', -.55, .55, -.5, .5, -1.1, -.5, REDD); put('Drum', XW, YP+.3, ZC+1.42)

# 회랑
hs = 2.25+.35
run(-19.9, YS, -5.35, YS, ZC); run(5.35, YS, XE-hs-.6, YS, ZC); run(XE, 6.4, XE, YN-3.4, ZC, gaps=(4, 12)); put('CorridorCorner', XE, YN, ZC, pi); run(XE-3.4, YN, 16.0, YN, ZC); run(-16.6, YN, XW+3.4, YN, ZC); put('CorridorCorner', XW, YN, ZC, -pi/2); run(XW, YN-3.4, XW, 6.4, ZC, gaps=(9, 13))
run(XW+3.2, YM, -9.9, YM, ZC, 'open'); run(9.9, YM, XE-3.2, YM, ZC, 'open')
XG, YG = -62.8, 38.6
put('CorridorCorner', XG, YS, ZG); run(XG+3.4, YS, -51.0, YS, ZG); run(-41.0, YS, -28.0, YS, ZG, end=False); run(XG, YG-3.4, XG, YS+3.4, ZG, gaps=(5,)); put('CorridorCorner', XG, YG, ZG, -pi/2); run(-28.0, YG, XG+3.4, YG, ZG, end=False)

# ══ 석단
g = Geo('Terrace'); ns = np.random.default_rng(77); gnd = lambda x0, x1, y0, y1, z, c=(.80, .60, .39): g.add('Ground', [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [[0, 1, 2, 3]], None, c)
X0, X1 = -27.6, 29.0; YF, YW = -8.0, -2.15                     # 아래 석단 앞면, 위 석단 앞면
gnd(X0, X1, YW, 73.4, ZC); gnd(X0-1.3, X1, YF, YW+.3, ZL-.004, (.60, .54, .40)); gnd(-66.6, X0, YW, 42.6, ZG)
g.box('Stone', -1.75, 1.75, 3.2, 24.2, ZC-.1, ZC+.02, (.46, .46, .45), 'b'); [g.box('Stone', x, x+.68, y, y+1.32, ZC, ZC+.028, A((.47, .47, .465))*(.85+.3*RG.random()), 'b') for x in np.arange(-1.72, 1.6, .70) for y in np.arange(3.25+.3*(int(x*10) % 3), 23, 1.35)]
g.box('Stone', -47.6, -44.6, 3.2, 13.4, ZG-.1, ZG+.025, (.55, .54, .51), 'b')
# 위 석단: 새 돌 틀과 막돌
for a, b, n in ((X0+8.0, -5.2, 8), (5.2, 20.6, 8)): framed(g, a, b, [ZL, 4.95, ZC], n, YW)
framed(g, X0+.2, X0+8.0, [ZL, 4.95, ZC], 4, YW); framed(g, 20.6, X1-.1, [ZL, 4.95, ZC], 5, YW)
for a, b in ((X0, -4.7), (4.7, X1)): g.box('Stone', a, b, YW-.24, YW+.4, ZC-.06, ZC+.10, NEW, 'b')
with g.at(X1, 0, 0, pi/2): framed(g, YW, 30.0, [ZL, 4.95, ZC], 17, 0)
with g.at(X0, 0, 0, -pi/2): framed(g, -42.4, -3.4, [ZG, ZC], 26, 0, WARM); g.box('Stone', -42.4, 2.2, -.24, .3, ZC-.06, ZC+.10, NEW, 'b')
with g.at(X0, 0, 0, -pi/2): framed(g, 2.2, 8.0, [ZL-.2, ZC] if 0 else [3.0, 3.05], 1, 0) if 0 else None
# 아래 석단: 큰 바위 위에 다듬은 돌 틀. 윗돌은 바위 모양에 맞춰 깎아 앉힌다(그랭이)
def boulders(x0, x1, y, h, seed):
    r = np.random.default_rng(seed); x = x0
    with g.at(x0, y, -.12):
        rubble(g, x1-x0, h+.12, .84, r, 14, .34, .012, [(.44, .37, .29), (.36, .33, .29), (.52, .41, .30), (.30, .28, .26), (.48, .38, .32), (.55, .46, .35)], .022)
def lower(x0, x1, y, seed, top=ZL, bays=None):
    n = bays or max(2, int(round((x1-x0)/1.25))); boulders(x0, x1, y, 1.72, seed); g.box('Stone', x0, x1, y-.02, y+.4, 1.5, top, A(WARM)*.9, 'bn'); w = (x1-x0)/n
    for i in range(n): d = .12*RG.random(); g.box('Stone', x0+i*w, x0+(i+1)*w-.012, y-.16, y+.05, 1.60+d-.10, 2.12, A((WARM, OLD)[i % 2])*(.75+.4*RG.random()), 'n'); g.box('Stone', x0+i*w+.3, x0+(i+1)*w-.02, y-.07, y+.05, 2.12, top-.24, A(OLD)*(.75+.35*RG.random()), 'n')
    for i in range(n+1): x = clamp(x0+i*w, x0+.17, x1-.17); g.box('Stone', x-.17, x+.17, y-.17, y+.05, 2.12, top-.2, A(OLD)*(.85+.3*RG.random()), 'n'); g.cbox('Stone', x-.21, x+.21, y-.27, y+.05, top-.36, top-.14, .02, A(OLD)*(.8+.35*RG.random()), True)
    g.box('Stone', x0-.05, x1+.05, y-.30, y+.5, top-.16, top, A(OLD)*.9)
BX0, BX1, BY = -28.9, -19.4, -9.3                               # 범영루 밑 내민 석단
lower(BX1, -7.35, YF, 1); lower(7.35, X1, YF, 2); lower(BX0, BX1, BY, 3, 3.3)
with g.at(BX0, 0, 0, -pi/2): lower(2.4, -BY, 0, 4, 3.3)
with g.at(BX1, 0, 0, pi/2): lower(BY, YF+.05, 0, 5, 3.3, 1)
with g.at(X1, 0, 0, pi/2): lower(YF, 14.0, 0, 6)
gnd(BX0, BX1, BY, YW, 3.302, (.60, .54, .40)); g.box('Stone', BX0+.02, BX1-.02, YF, YF+.2, 2.9, 3.30, OLD, 'b')
rail(g, (BX0+.15, BY-.02, 3.3), (BX1-.15, BY-.02, 3.3), 4); rail(g, (BX0+.15, BY-.02, 3.3), (BX0+.15, YW-.5, 3.3), 3, ends=(0, 1)); rail(g, (BX1-.15, BY-.02, 3.3), (BX1-.15, YF-.02, 3.3), 1, ends=(0, 1)); rail(g, (BX1+.2, YF-.02, ZL), (-7.6, YF-.02, ZL), 5); rail(g, (7.6, YF-.02, ZL), (X1-.15, YF-.02, ZL), 9); rail(g, (X1-.15, YF, ZL), (X1-.15, YW-.4, ZL), 2, ends=(0, 1))
# 청운교(위 16단), 백운교(아래 18단)와 양옆 석단, 홍예
SW, CH_ = 3.86, .40; HW = SW/2+CH_; YT, RUN = -4.75, .365; Y1 = YT-16*RUN; Y2 = Y1-2.3; Y3 = Y2-18*RUN
def flight(xc, ytop, zt, n, rise, w, c, mid=True, petals=False):
    H = n*rise; L = n*RUN
    with g.at(xc, ytop, zt):
        for i in range(n):
            z = -(i+1)*rise
            for s in ((-1, 1) if mid else (0,)):
                a, b = sorted((s*.27, s*w/2)) if mid else (-w/2, w/2); k = .84+.26*RG.random(); g.box('Stone', a, b, -(i+1)*RUN, -i*RUN+.05, z-.02, z+rise-.05, A(c)*k*.62, 'bnt'); g.box('Stone', a, b, -(i+1)*RUN-.025, -i*RUN+.05, z+rise-.055, z+rise-.002, A(c)*k*1.04, 'n')
            if petals:
                for s in (-1, 1):
                    for k in range(3): x = s*(.52+k*.48); y = -(i+1)*RUN+.17; q = z+rise+.002 if i else 0.001; g.loft('Stone', [[(x+r*.22*cos(t)*(1-.25*sin(t)), y+r*.155*sin(t), q+h) for t in np.arange(12)/12*2*pi] for r, h in ((1, 0), (.92, .022), (.62, .028), (.5, .012))], cap=(False, True), c=A(NEW)*.92)
        th = .10
        for s in ((-1, 0, 1) if mid else (-1, 1)):                 # 소맷돌과 가운데 돌
            x = s*(w/2+CH_/2); hw = CH_/2 if s else .27; g.ext('Stone', [(0, th), (0, -.5), (-L+.6, -H), (-L-.30, -H), (-L-.30, -H+.10), (-L-.10, -H+.16)], x-hw, x+hw, 'x', A(OLD)*(1.02 if s else 1.08))
def stair_mass(xc, yt, zt, n, rise, w, zb, c=OLD): L = n*RUN; g.ext('Stone', [(yt, zt-.06), (yt, zb), (yt-L*(zt-zb)/(n*rise)+.02, zb)], xc-w, xc+w, 'x', A(c)*.88)
def side_slabs(xc, yt, zt, n, rise, w, zb, step=.62, c=WARM):
    """계단 옆면을 세로 판석으로 나눈다"""
    L = (zt-zb)/rise*RUN; k = max(2, int(L/step)); e = np.linspace(0, L, k+1)
    for s in (-1, 1):
        for a, b in zip(e, e[1:]): za, zc = zt-.10-a/RUN*rise, zt-.10-b/RUN*rise; X = xc+s*w; g.ext('Stone', [(yt-a-.012, za), (yt-a-.012, zb), (yt-b+.012, zb), (yt-b+.012, max(zc, zb))], X-s*.1, X+s*.03, 'x', A((c, OLD)[RG.integers(2)])*(.82+.3*RG.random()))
def srail(xc, x, yt, zt, n, rise, h0=.92, foot=True, m=2):
    """계단을 따라 내려가는 난간"""
    L = n*RUN; H = n*rise; p, q = A([xc+x, yt-.10, zt+.08]), A([xc+x, yt-L-.05, zt-H+.05]); r0, r1 = p+A([0, 0, h0*.70]), q+A([0, 0, h0*.72]); g.rod('Stone', r0, r1, .10, 8, NEW, (False, False))
    for t in (.33, .72): o = p+(q-p)*t; g.ext('Stone', [(o[1]-.24, o[2]-.30), (o[1]+.18, o[2]-.02), (o[1]+.13, o[2]+h0*.42), (o[1]+.20, o[2]+h0*.72), (o[1]-.22, o[2]+h0*.44), (o[1]-.15, o[2]+.15)], o[0]-.10, o[0]+.10, 'x', A(NEW)*.98)
    if foot: b = q-A([0, .22, .05]); g.box('Stone', b[0]-.30, b[0]+.30, b[1]-.30, b[1]+.30, b[2]-.05, b[2]+.12, OLD, 'b'); post(g, b[0], b[1], b[2]+.1, 1.95, .46, OLD)
flight(0, YT, ZC, 16, (ZC-ZB)/16, SW-.5, OLD); flight(0, Y2, ZB, 18, ZB/18, SW, OLD)
stair_mass(0, Y2, ZB, 18, ZB/18, HW-.02, 0); g.box('Stone', -HW+.25, HW-.25, Y1, YT+2.6, 0, ZB-.02, OLD, 'b')
side_slabs(0, Y2, ZB, 18, ZB/18, HW-.02, 0); arch(g, Y2, Y1, 0, ZB-.18, HW, 1.75, 2.95); g.box('Stone', -HW-.06, HW+.06, Y2-.06, Y1+.3, ZB-.20, ZB, OLD)
g.ext('Stone', [(YT, ZC-.06), (YT, 5.95), (Y1+.02, ZB)], -HW+.27, HW-.27, 'x', A(OLD)*.88); arch(g, YT-2.55, YT, ZL, 5.96, HW-.26, 1.35, 2.35); g.box('Stone', -HW+.27, HW-.27, Y1, YT-2.5, ZB-.1, ZB+.55, A(OLD)*.88, 'b')
for s in (-1, 1):
    a, b = sorted((s*(HW-.02), s*7.35)); dressed(g, a, b, [0, 1.75, 2.78, ZB-.10], 4, Y1-.02); g.box('Stone', a-.05, b+.08, Y1-.24, YF+1.4, ZB-.12, ZB, OLD); g.box('Stone', a, b, Y1+.1, YF+1.3, 0, ZB-.1, WARM, 'bs')
    with g.at(s*7.35, 0, 0, s*pi/2): u = sorted((s*Y1, s*(YF+1.3))); dressed(g, u[0], u[1], [0, 1.75, 2.78, ZB-.10], 3, 0)
    rail(g, (s*(HW+.35), Y1-.06, ZB), (s*7.2, Y1-.06, ZB), 2); rail(g, (s*7.2, Y1-.06, ZB), (s*7.2, YF+1.2, ZB), 2, ends=(0, 1))
    srail(0, s*(HW-.21), Y2, ZB, 18, ZB/18); post(g, s*(HW-.21), Y2-.02, ZB, 1.15, .32); srail(0, s*(HW-.46), YT, ZC, 16, (ZC-ZB)/16, foot=False); post(g, s*(HW-.46), Y1-.25, ZB, 1.35, .32); g.rod('Stone', (s*(HW-.21), Y2, ZB+.66), (s*(HW-.46), Y1-.25, ZB+.66), .085, 8, NEW)
    # 자하문 앞 내민 마루돌
    a, b = sorted((s*(HW-.30), s*5.0)); g.cbox('Stone', a, b, YT, -2.0, ZC-.18, ZC+.10, .03, OLD); g.box('Stone', a-.1, b+.12, YT-.12, -2.0, ZC-.34, ZC-.18, A(OLD)*.8); [g.ext('Stone', [(YT-.02, ZC-.34), (YT+.02, ZC-.52), (YT+.25, ZC-.62), (YW, ZC-.62), (YW, ZC-.34)], x-.17, x+.17, 'x', A(OLD)*.75) for x in np.linspace(a+.35, b-.3, 3)]
    rail(g, (s*(HW-.46), YT+.16, ZC+.10), (s*4.85, YT+.16, ZC+.10), 1); rail(g, (s*4.85, YT+.16, ZC+.10), (s*4.85, -2.5, ZC+.10), 1, ends=(0, 0))
g.box('Stone', -5.2, 5.2, YW-.1, YW+2, ZL, ZC, A(WARM)*.85, 'bt'); [dressed(g, *sorted((s*2.1, s*5.2)), [ZL, 4.9, ZC-.3], 3, YW-.14, heads=False) for s in (-1, 1)]; g.box('Stone', -HW+.3, HW-.3, YT, -1.9, ZC-.2, ZC+.02, OLD, 'b')
g.box('Stone', -5.3, 5.3, -3.3, 3.5, ZC-.1, ZC+.12, (.50, .49, .47), 'b')
# 연화교(아래 10단), 칠보교(위 8단)
XA = -46.0; RA = ZG/18; SA = 3.2; HA = SA/2+CH_; YA = -4.7; A1 = YA-8*RUN; A2 = A1-1.7; ZA = 10*RA
flight(XA, YA, ZG, 8, RA, SA, OLD); flight(XA, A2, ZA, 10, RA, SA, OLD, True, True); stair_mass(XA, A2, ZA, 10, RA, HA-.02, 0); side_slabs(XA, A2, ZA, 10, RA, HA-.02, 0); side_slabs(XA, YA, ZG, 8, RA, HA-.02, ZA-1.7); arch(g, A2, A1, 0, ZA-.16, HA, 1.25, 1.9, x=XA); g.box('Stone', XA-HA-.05, XA+HA+.05, A2-.05, A1+.2, ZA-.18, ZA, OLD); g.ext('Stone', [(YA, ZG-.06), (YA, 0), (A1, 0), (A1, ZA)], XA-HA+.02, XA+HA-.02, 'x', A(OLD)*.92)
for s in (-1, 1): srail(XA, s*(HA-.2), A2, ZA, 10, RA, .85); post(g, XA+s*(HA-.2), A2, ZA, 1.0, .30); srail(XA, s*(HA-.2), YA, ZG, 8, RA, .85, False); post(g, XA+s*(HA-.2), A1-.15, ZA, 1.0, .30); g.rod('Stone', (XA+s*(HA-.2), A2, ZA+.6), (XA+s*(HA-.2), A1-.15, ZA+.6), .08, 8, NEW)
dressed(g, XA-5.1, XA+5.1, [0, 2.0, ZG-.12], 8, YA+.05, heads=False)
for s in (-1, 1):
    with g.at(XA+s*5.1, 0, 0, s*pi/2): u = sorted((s*(YA+.05), s*YW)); dressed(g, u[0], u[1], [0, 2.0, ZG-.12], 2, 0, heads=False)
    rail(g, (XA+s*(HA-.2), YA+.12, ZG+.06), (XA+s*5.0, YA+.12, ZG+.06), 2); rail(g, (XA+s*5.0, YA+.12, ZG+.06), (XA+s*5.0, YW-1.0, ZG+.06), 1, ends=(0, 0))
g.box('Stone', XA-5.2, XA+5.2, YA-.08, 3.4, ZG-.14, ZG+.08, OLD, 'b')
# 안양문 양옆 벽: 돌출한 보 위에 놓인 난간
for a, b, n in ((-66.6, XA-5.1, 11), (XA+5.1, BX0, 9)):
    framed(g, a, b, [0, 2.05, ZG], n, YW, corbel=True); w = (b-a)/n; g.box('Stone', a, b, YW-1.05, YW, ZG+.0, ZG+.13, NEW); g.box('Stone', a, b, YW-.75, YW, ZG-.12, ZG, A(NEW)*.9)
    for i in range(n+1): x = a+i*w; g.cbox('Stone', x-.16, x+.16, YW-1.16, YW, ZG-.26, ZG+.02, .03, NEW, True)
    rail(g, (a+.1, YW-.90, ZG+.13), (b-.1, YW-.90, ZG+.13), n//2+1, .80)
g.box('Stone', -66.8, X0, YW-.2, YW+.5, ZG-.05, ZG+.09, NEW, 'b')
with g.at(-66.6, 0, 0, -pi/2): framed(g, -42.6, 2.15, [0, 2.05, ZG], 26, 0); g.box('Stone', -42.7, 2.3, -.24, .4, ZG-.06, ZG+.09, NEW, 'b')
# 극락전 마당에서 대웅전 마당으로 오르는 계단
with g.at(X0-.2, 32.6, ZC, -pi/2): steps(g, 3.4, 14, (ZC-ZG)/14, .33, NEW, .5); g.ext('Stone', [(0, -.3), (0, -(ZC-ZG)), (-14*.33, -(ZC-ZG))], -2.15, 2.15, 'x', WARM)
# 누각을 받치는 돌기둥
P1 = Geo('PillarBeom')                                          # 범영루: 첨차 모양 돌을 십자로 쌓음
prof = [(.98, 0), (.98, .22), (.80, .30), (.80, .55), (.62, .64), (.62, .92), (.43, 1.05), (.43, 1.75), (.50, 1.86), (.50, 2.06), (.64, 2.16), (.66, 2.36), (.82, 2.46), (.84, 2.68), (1.02, 2.78), (1.04, 3.05)]
for th in (0, pi/2):
    with P1.at(r=th):
        for i in range(len(prof)-1): (a, z), (b, y) = prof[i], prof[i+1]; k = .235+.001*(th > 0); P1.loft('Stone', [[(-a, -k, z), (a, -k, z), (a, k, z), (-a, k, z)], [(-b, -k, y), (b, -k, y), (b, k, y), (-b, k, y)]], c=A(NEW)*(.86+.03*(i % 2)+.10*RG.random()))
P2 = Geo('PillarJwa'); O8 = lambda r, z: [(r*cos(a), r*sin(a), z) for a in pi/8+np.arange(8)*pi/4]                      # 좌경루: 연꽃을 새긴 팔각 기둥
P2.sq('Stone', [(.62, 0), (.62, .22), (.56, .25)], NEW); f8 = lambda a, r, z: 1+.08*abs(cos(4*a))*(r > .36); P2.lathe('Stone', [(.52, .24), (.55, .34), (.46, .48), (.36, .52)], 32, NEW, f=f8); P2.loft('Stone', [O8(.34, .5), O8(.31, 2.35)], c=A(NEW)*.97); P2.lathe('Stone', [(.34, 2.33), (.46, 2.44), (.56, 2.60), (.55, 2.70)], 32, NEW, f=f8); P2.sq('Stone', [(.56, 2.69), (.64, 2.74), (.64, 3.05)], NEW)
yf = YP-Q3(2.6, 2.5, 2.5, 1.9)[-1]
for n, xc, z in (('PillarBeom', XW, 3.3), ('PillarJwa', XE, ZL)):
    H = ZC-.30-z
    for s in (-1, 1): put(n, xc+s*2.25, yf, z, 0, 1, 1, H/3.05); g.box('Stone', xc+s*2.25-.27, xc+s*2.25+.27, yf-.55, YW+.3, ZC-.31, ZC+.05, NEW)
    g.cbox('Stone', xc-3.1, xc+3.1, yf-.42, yf+.42, ZC-.30, ZC+.08, .04, NEW, True); g.box('Paint', xc-2.6, xc+2.6, yf-.1, 6.2, ZC+.04, ZC+.17, (.13, .07, .045)); 
    for a, b in (((xc-2.25, yf), (xc+2.25, yf)), ((xc-2.25, yf), (xc-2.25, yf+2.6)), ((xc+2.25, yf), (xc+2.25, yf+2.6))):                     # 나무 난간
        L = hypot(b[0]-a[0], b[1]-a[1]); 
        with g.at(a[0], a[1], ZC+.17, atan2(b[1]-a[1], b[0]-a[0])): [g.box('Paint', .2, L-.2, -.035, .035, h, h+.07, (.24, .10, .06)) for h in (.05, .30, .52, .78)]; [g.box('Paint', x-.045, x+.045, -.045, .045, 0, .95, (.24, .10, .06)) for x in np.linspace(.22, L-.22, 4)]
put('Terrace', 0, 0, 0)
# 앞마당 낮은 격자 울타리
g = Geo('Fence'); fc = (.24, .27, .26); [g.box('Paint', 0, 2.4, -.02, .02, z, z+.045, fc) for z in (.10, .52)]
for i in range(4):
    x = i*.6; [g.box('Paint', x+a, x+b, -.015, .015, c, d, fc) for a, b, c, d in ((0, .04, 0, .55), (.12, .15, .14, .44), (.12, .48, .41, .44), (.45, .48, .25, .44), (.24, .48, .25, .28), (.24, .27, .14, .28), (.30, .33, .28, .41), (.36, .60, .14, .17), (.36, .39, .14, .25))]
for i in range(41): put('Fence', -70+i*2.4, -23.4, 0)

# ══ 주변: 토함산 자락, 뒤편 전각, 나무 (glb, usdz 에는 넣지 않고 web/src/around.glb.gz 로 따로 낸다)
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); fr = np.random.default_rng(4).random((64, 64))
def nz(x, y): i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x-i, y-j; u, v = u*u*(3-2*u), v*v*(3-2*v); f = lambda a, b: fr[a % 64, b % 64]; return (f(i, j)*(1-u)+f(i+1, j)*u)*(1-v)+(f(i, j+1)*(1-u)+f(i+1, j+1)*u)*v
fb = lambda x, y: nz(x, y)*.55+nz(x*2.1+7, y*2.1+3)*.28+nz(x*4.3+1, y*4.3+9)*.17
def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    front = -.02-ss(-34, -110, y)*7+ss(34, 90, x)*ss(-60, 0, y)*4; h = front
    e = ss(29.6, 44, x)*ss(-14, 34, y)*8.2; h = h+e                                                         # 동쪽 비탈
    back = ss(74, 90, y)*4.6+7*ss(40, 72, y); west = ss(-68, -90, x); h = np.maximum(h, back-west*2.5*ss(110, 60, y))
    d = np.maximum(0, y-112)+np.maximum(0, x-46)*.75*ss(-30, 40, y); m = d*.30+np.maximum(0, d-60)*.16; m = 235*(1-np.exp(-m/235)); h = h+m*(.72+.56*fb(x*.011+3, y*.011+8))+(fb(x*.03, y*.03)-.5)*np.minimum(d*.12, 7)
    ins = (x > -66.4) & (x < 28.8) & (y > -1.9) & (y < 73); low = np.where((x < -27.6) & (y < 42.4), ZG-.4, np.where(y < 42.4, ZC-.4, np.where(x < -27.6, lerp(h, ZC-.4, ss(-56, -29, x)), ZC-.4))); h = np.where(ins, low, h); return np.where((x > -28.9) & (x < 28.8) & (y > -8) & (y <= -1.9), -.1, h)
def axis(a, b, l0, l1, s, grow): c = list(np.arange(a, b+.01, s)); d = s; lo = [];
def grid(lo, hi, f0, f1, step):
    m = list(np.arange(f0, f1+step/2, step)); d = step; x = f0; L = []
    while x > lo: d = min(d*1.10, 45); x -= d; L.append(x)
    d = step; x = f1; R = []
    while x < hi: d = min(d*1.10, 45); x += d; R.append(x)
    return A(L[::-1]+m+R)
GX, GY = grid(-900, 900, -92, 64, 2.0), grid(-520, 1150, -44, 122, 2.0); xx, yy = np.meshgrid(GX, GY, indexing='ij'); zz = height(xx, yy); g = Geo('Terrain'); nx, ny = xx.shape
yard = ss(-30, -26, yy)*0+((yy < -23.4) & (yy > -44))*1.; lawn = (yy >= -23.4) & (yy < 0) & (xx > -76) & (xx < 36); path = np.exp(-((xx+4+.25*(yy+44)*(yy < -44))/7)**2)*(yy < -23.4)
col = np.where(lawn[..., None], (.17, .21, .07), np.where((np.maximum(yard*(np.abs(xx+14) < 66), path) > .45)[..., None], (.70, .51, .32), (.13, .115, .050)))*(.85+.3*fb(xx*.2, yy*.2))[..., None]
g.add('Ground', np.stack([xx, yy, zz], -1).reshape(-1, 3), [[i*ny+j, (i+1)*ny+j, (i+1)*ny+j+1, i*ny+j+1] for i in range(nx-1) for j in range(ny-1)], None, col.reshape(-1, 3)); put('Terrain', around=True)
BI = hall('Birojeon', Q3(2.6, 2.7, 3.4, 2.7, 2.6), Q3(3.0, 3.3, 3.0), 3.3, 1.05, (2.4, 2.5), 4.3, 6.6, dict(S=['door'], N=['wall'], E=['wall'], W=['wall']), dict(S=[1], N=[1], E=[1], W=[1]), .7, .28, base=(1.6, 1.6, 1.6, 1.4, 1.0, [(0, 0, 6.35, 2.0)]))
GW = hall('Gwaneumjeon', Q3(3.0, 3.4, 3.0), Q3(3.3, 3.8, 3.3), 3.3, 1.05, (2.4, 2.5), 5.2, 4.2, dict(S=['door'], N=['wall'], E=['wall'], W=['wall']), dict(S=[1], N=[1], E=[1], W=[1]), .7, .28, base=(1.6, 1.6, 1.6, 1.4, 1.0, [(0, 0, 6.9, 2.0)]))
group(BI, -14.8, 98.7, 12.6, around=True); group(GW, 16.0, 102, 13.6, around=True)
g = Geo('BackTerrace')
for x0, x1, y0, y1, h, b in ((-29, 1, 86, 110, 11.6, 14), (4, 29, 88, 113, 12.6, 12)): g.box('Ground', x0, x1, y0, y1, 5, h, (.62, .50, .35), 'b'); g.M = T(0, y0, 0); framed(g, x0, x1, [h-3.4, h], b, 0, WARM, around=True); g.M = np.eye(4); g.box('Stone', x0, x1, y0-.25, y0+.3, h-.05, h+.1, OLD)
put('BackTerrace', around=True)
def cards(g, P, N, size, half, col, rg, up=.35):
    """잎 카드: 위치 P, 바깥 방향 N"""
    V, F, U, C_ = [], [], [], []
    for p, n, c in zip(P, N, col):
        n = n+rg.normal(size=3)*.45; n /= np.linalg.norm(n); u = np.cross(n, (0, 0, 1)); u /= np.linalg.norm(u)+1e-6; w = np.cross(u, n); a = rg.random()*6.28; u, w = u*cos(a)+w*sin(a), w*cos(a)-u*sin(a); s = size*(.75+.5*rg.random()); k = len(V); V += [p-u*s-w*s, p+u*s-w*s, p+u*s+w*s, p-u*s+w*s]; F.append([k, k+1, k+2, k+3]); q = half/3; U.append([(q+.003, .008), (q+.330, .008), (q+.330, .992), (q+.003, .992)]); C_ += [c]*4
    g.add('Leaf', V, F, U, A(C_)); return g
def tube(g, pts, r0, r1, k, c): p = A(pts); d = np.gradient(p, axis=0); R = []; [R.append([q+(lerp(r0, r1, (i/(len(p)-1))**.8))*(np.cross(t, (0, 1, .1))/np.linalg.norm(np.cross(t, (0, 1, .1)))*cos(a)+np.cross(t, np.cross(t, (0, 1, .1)))/np.linalg.norm(np.cross(t, np.cross(t, (0, 1, .1))))*sin(a)) for a in np.arange(k)/k*2*pi]) for i, (q, t) in enumerate(zip(p, d))]; g.loft('Bark', R, c=c)
SOFT = {}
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
for i in range(3): pine(f'Pine{i}', 30+i, 13., 9, 30)
for i in range(3): maple(f'Maple{i}', 40+i, 8., 11, 38)
pine('FarPine', 50, 11., 5, 5, 3, 1.9, .30); maple('FarMaple', 51, 9., 5, 6, 3, big=2.1)
g = Geo('Bush'); r = np.random.default_rng(9); P = r.normal(size=(150, 3)); P /= np.linalg.norm(P, axis=1)[:, None]; P[:, 2] = abs(P[:, 2]); cards(g, P*A([.9, .9, .8]), P, .34, 1, [A((.10, .17, .045))*(.7+.6*r.random()) for _ in P], r); SOFT['Bush'] = 1
TR = np.random.default_rng(123); HUE = {}                        # 단풍 빛깔은 화면 코드가 위치로 정한다
def tree(n, x, y, s, dz=-.15): put(n, x, y, float(height(x, y))+dz, TR.random()*6.28, s*(.92+.16*TR.random()), None, s*(.9+.25*TR.random()), around=True)
for x, y, k in ((-20.5, -27, 0), (21, -29, 1), (30, -21, 2), (-34, -29, 1), (39, -13, 0), (-64, -29, 2), (44, 2, 1), (-51, 68, 0), (-62, 82, 1), (-37, 84, 2), (-68, 62, 2), (-77, -9, 0), (-80, 8, 1), (36, 14, 2), (35, 40, 0), (37, 52, 1), (-24, -47, 2), (22, -48, 0)): tree(f'Pine{k}', x, y, 1.0+.2*TR.random())
for x, y, k in ((-27, -28, 0), (33, -9, 1), (34, 6, 0), (-72, -14, 2), (-74, 20, 0), (24, -30, 2), (35, 27, 1), (-52, -31, 1), (38, 33, 2), (-73, 34, 1), (-44, -46, 0), (34, 61, 0), (-34, 50, 1), (-45, 53, 2), (-56, 49, 0), (0, 81, 2), (-22, 80, 1), (-62, 55, 1), (-40, 62, 0), (-57, 66, 2), (-35, 73, 1), (-48, 77, 0), (-66, 74, 2), (-30, 64, 2), (-70, 45, 0), (31, 79, 0)): tree(f'Maple{k}', x, y, 1.0+.35*TR.random())
for _ in range(420):
    a = TR.random()*2*pi; x, y = TR.uniform(-125, 100), TR.uniform(-85, 150)
    if (-71 < x < 33 and -45 < y < 80) or (-31 < x < 32 and y < 116) and y > 0 or abs(x+4) < 11+.35*max(0, -44-y) and y < -40: continue
    tree(f'Pine{TR.integers(3)}' if TR.random() < .55 else f'Maple{TR.integers(3)}', x, y, .85+.5*TR.random())
for _ in range(1300):
    x, y = TR.uniform(-128, 105), TR.uniform(-90, 155)
    if (-78 < x < 42 and -50 < y < 84) or (-36 < x < 37 and y < 122 and y > 0) or abs(x+4) < 13+.35*max(0, -44-y) and y < -40: continue
    tree('FarPine' if TR.random() < .55 else 'FarMaple', x, y, .8+.5*TR.random(), -.4)
for _ in range(6200):
    x, y = TR.uniform(-560, 560), 700*TR.random()**1.25-60
    if (-125 < x < 100 and y < 150) or (y < 100 and abs(x) < 100) or y < abs(x)*.25-120: continue
    tree('FarPine' if fb(A(x*.012), A(y*.012))+TR.random()*.25 > .50 else 'FarMaple', x, y, 1.0+.6*TR.random(), -.6)
for _ in range(1300):
    x, y = TR.uniform(-420, 420), TR.uniform(-420, -60)
    if abs(x+4) < 12+.35*max(0, -44-y)*.4 or (-125 < x < 100 and y > -85): continue
    tree('FarPine' if TR.random() < .5 else 'FarMaple', x, y, 1.0+.5*TR.random(), -.5)
for x in list(np.arange(-30, -20, 1.35))+list(np.arange(9.5, 29, 2.1)): put('Bush', x, -11.2+.5*TR.random(), -.1, TR.random()*6, .85+.4*TR.random(), around=True)
g = Geo('YardStones'); r = np.random.default_rng(61)
for x in np.arange(-60, 40, 1.35): 
    with g.at(x+r.random()*.4, -44.0+1.2*sin(x*.11), -.25, r.random()*3): s = .55+.35*r.random(); g.lathe('Stone', [(s*.95, 0), (s, .25), (s*.8, .45), (s*.45, .56)], 9, A((.50, .42, .33))*(.8+.4*r.random()), f=lambda a, q, z, e=r.random()*6: 1+.18*sin(2*a+e)+.10*sin(3*a+e*2))
put('YardStones', around=True)

# ══ 메시로 바꾸고 놓기
t0 = time.time(); ME = {}
SMOOTH_ALL = 38*pi/180
def hidden(V, F, d=.012):
    """맞닿은 돌이나 부재 사이에 갇혀 어디서도 보이지 않는 면을 찾는다: 가운데와 네 귀에서 바깥으로 d 안에 다른 면이 있으면 안 보이는 면"""
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons(V.tolist(), F); out = np.zeros(len(F), bool)
    for i, f in enumerate(F):
        P = V[f]; c = P.mean(0); n = np.zeros(3)
        for k in range(1, len(f)-1): n += np.cross(P[k]-P[0], P[k+1]-P[0])
        l = np.linalg.norm(n)
        if l < 1e-10: out[i] = True; continue
        n = Vector(n/l); out[i] = all(t.ray_cast(Vector(p)+n*.0004, n, d)[0] is not None for p in (c, *(c+(P-c)*.9)))
    return out
def build(g):
    names = list(g.p); V = np.concatenate([np.concatenate(g.p[m]['v']) for m in names]); C_ = np.concatenate([np.concatenate(g.p[m]['c']) for m in names]); F, U, I = [], [], []; k = 0
    for i, m in enumerate(names): p = g.p[m]; F += [[a+k for a in f] for f in p['f']]; U += [(u, 2.0 if m == 'Stone' else 6.0) for u in p['uv']]; I += [i]*len(p['f']); k += p['n']
    if g.n in KEEP: cut = hidden(V, F); F, U, I = ([x for x, h in zip(q, cut) if not h] for q in (F, U, I)); use = np.zeros(len(V), bool); use[np.concatenate([np.array(f) for f in F])] = True; ren = np.cumsum(use)-1; V, C_ = V[use], C_[use]; F = [ren[f].tolist() for f in F]; CUT.append((int(cut.sum()), g.n))
    me = bpy.data.meshes.new(g.n); me.from_pydata(V.tolist(), [], F); [me.materials.append(MAT[m]) for m in names]; me.polygons.foreach_set('material_index', I); me.polygons.foreach_set('use_smooth', [True]*len(F))
    uv = np.zeros((len(me.loops), 2)); j = 0
    for f, (u, s) in zip(F, U):
        n = len(f)
        if u is None: P = V[f]; q = np.cross(P[1]-P[0], P[2]-P[0]) if n > 2 else A([0, 0, 1.]); a = np.argmax(abs(q)); u = P[:, [(1, 2), (0, 2), (0, 1)][a]]/s
        uv[j:j+n] = u; j += n
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.astype('f').ravel()); ca = me.color_attributes.new('Col', 'BYTE_COLOR' if 0 else 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[np.clip(C_, 0, 1), np.ones(len(C_))].astype('f').ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0
    me.set_sharp_from_angle(angle=1.45 if g.n.endswith('Figures') else SMOOTH_ALL); me.validate()
    if g.n in SOFT:                                              # 잎의 법선을 덩어리 바깥으로 돌려 부드럽게 보이게 한다
        z = V[:, 2].max(); N = V-A([0, 0, z*.55]); N = N/np.linalg.norm(N, axis=1)[:, None]+A([0, 0, .45]); N /= np.linalg.norm(N, axis=1)[:, None]; vi = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', vi); me.normals_split_custom_set(N[vi].tolist())
    ME[g.n] = me; return me
CUT = []; KEEP = {'InDae', 'InGe'}; used = {n for n, _, _ in INST}; roots = {}; tri = {}
for n in used: build(GEO[n]); tri[n] = sum(len(p.vertices)-2 for p in ME[n].polygons)
for ar, c, nm in ((False, TEMPLE, 'Bulguksa'), (True, AROUND, 'Around')): roots[ar] = bpy.data.objects.new(nm, None); c.objects.link(roots[ar])
for n, M, ar in INST: o = bpy.data.objects.new(n, ME[n]); o.matrix_world = Matrix(M.tolist()); (AROUND if ar else TEMPLE).objects.link(o); o.parent = roots[ar]
cnt = lambda ar: sum(tri[n] for n, _, a in INST if a == ar); print('temple: unique tris', sum(tri[n] for n in {n for n, _, a in INST if not a}), 'placed', cnt(False), 'objects', sum(not a for *_, a in INST), '| around placed', cnt(True), 'objects', sum(a for *_, a in INST), 'build', round(time.time()-t0, 1), flush=True)
print(sorted(((t, n) for n, t in tri.items()), reverse=True)[:16], 'cut', sum(c for c, _ in CUT), sorted(CUT)[::-1][:12]); zmax = lambda n: max(v.co.z for v in ME[n].vertices); print('다보탑', round(zmax('Dabotap'), 2), '석가탑', round(zmax('Seokgatap'), 2), flush=True)

# ══ 내보내기
def export(obs, path, **k):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = next(o for o in obs if o.type == 'EMPTY'); t = time.time()
    if path.endswith('.glb'): outward.fix(); bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_apply=False, export_vertex_color='ACTIVE', export_animations=False, export_skins=False, export_morph=False, export_extras=False, export_cameras=False, export_lights=False, export_image_format='AUTO'); slim(path)
    else: outward.fix(); bpy.ops.wm.usd_export(filepath=path, selected_objects_only=True, use_instancing=True, export_animation=False); slim_usd(path)
    print(os.path.basename(path), round(os.path.getsize(path)/1e6, 2), 'MB', round(time.time()-t, 1), 's', flush=True)
PLAIN = {n for n, m in MAT.items() if not any(x.type == 'TEX_IMAGE' for x in m.node_tree.nodes)}
def slim_usd(path):
    """법선을 꼭짓점에 담고 색을 팔레트로 바꿔 용량을 줄이고, 정점 색을 재질에 잇는다. 이 형식은 그림에 색을 곱하지 못해 돌은 정점 색만 쓴다"""
    import zipfile, shutil; bpy.utils.expose_bundled_modules(); from pxr import Usd, UsdGeom, UsdShade, UsdUtils, Vt, Sdf
    d = tempfile.mkdtemp(); zipfile.ZipFile(path).extractall(d); f = next(os.path.join(d, x) for x in os.listdir(d) if x.endswith(('.usdc', '.usda'))); st = Usd.Stage.Open(f); done = set()
    for p in [q for r in [st.GetPseudoRoot()]+list(st.GetPrototypes()) for q in Usd.PrimRange(r)]:
        if not p.IsA(UsdGeom.Mesh): continue
        spec = p.GetPrimStack()[0].path
        if spec in done: continue
        done.add(spec); q = st.GetPrimAtPath(spec) if st.GetPrimAtPath(spec) and not st.GetPrimAtPath(spec).IsInstanceProxy() and not st.GetPrimAtPath(spec).IsInPrototype() else None
        if q is None: continue
        m = UsdGeom.Mesh(q); I = np.array(m.GetFaceVertexIndicesAttr().Get()); V = np.array(m.GetPointsAttr().Get()); N = np.array(m.GetNormalsAttr().Get()); api = UsdGeom.PrimvarsAPI(q); pu = api.GetPrimvar('st'); pc = api.GetPrimvar('Col'); uv = np.array(pu.ComputeFlattened()) if pu else None; C = np.array(pc.ComputeFlattened()) if pc else None
        if len(N) != len(I): continue
        ct = np.array(m.GetFaceVertexCountsAttr().Get()); tex = np.zeros(len(ct), bool); subs = UsdGeom.Subset.GetAllGeomSubsets(m)
        for g in subs: tex[np.array(g.GetIndicesAttr().Get(), int)] = g.GetPrim().GetName() not in PLAIN
        if not subs: tex[:] = True
        key = [I[:, None], (N*50).round()]
        if uv is not None: uv = np.where(np.repeat(tex, ct)[:, None], uv, 0).round(4)
        _, a, inv = np.unique(np.concatenate(key, 1).astype('f4'), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); o = np.argsort(a); rk = np.empty(len(o), int); rk[o] = np.arange(len(o)); a = a[o]; inv = rk[inv]
        m.GetFaceVertexIndicesAttr().Set(Vt.IntArray.FromNumpy(inv.astype('i4'))); m.GetPointsAttr().Set(Vt.Vec3fArray.FromNumpy(V[I[a]].astype('f4'))); m.GetNormalsAttr().Set(Vt.Vec3fArray.FromNumpy(N[a].astype('f4'))); m.SetNormalsInterpolation('vertex')
        if uv is not None: u, k = np.unique(uv, axis=0, return_inverse=True); pu.SetInterpolation('faceVarying'); pu.Set(Vt.Vec2fArray.FromNumpy(u.astype('f4'))); pu.SetIndices(Vt.IntArray.FromNumpy(k.ravel().astype('i4')))
        if C is not None: c = (np.sqrt(np.clip(C[I[a]][:, :3], 0, 1))*63+.5).astype(int); u, k = np.unique(c, axis=0, return_inverse=True); api.RemovePrimvar('Col'); w = api.CreatePrimvar('displayColor', Sdf.ValueTypeNames.Color3fArray, 'vertex'); w.Set(Vt.Vec3fArray.FromNumpy(((u/63.)**2).astype('f4'))); w.SetIndices(Vt.IntArray.FromNumpy(k.ravel().astype('i4')))
    for p in [q for q in st.Traverse() if q.IsA(UsdShade.Material)]:
        if p.GetName() not in PLAIN | {'Stone'} or p.GetName() == 'Lamp': continue
        rd = UsdShade.Shader.Define(st, p.GetPath().AppendChild('VertexColor')); rd.CreateIdAttr('UsdPrimvarReader_float3'); rd.CreateInput('varname', Sdf.ValueTypeNames.String).Set('displayColor'); o = rd.CreateOutput('result', Sdf.ValueTypeNames.Float3)
        for q in Usd.PrimRange(p):
            if q.IsA(UsdShade.Shader) and UsdShade.Shader(q).GetIdAttr().Get() == 'UsdPreviewSurface': b = UsdShade.Shader(q).CreateInput('diffuseColor', Sdf.ValueTypeNames.Color3f); b.ClearSources(); b.ConnectToSource(o)
    g = os.path.join(d, 'bulguksa.usdc'); st.GetRootLayer().Export(g+'.new.usdc'); del st; os.replace(g+'.new.usdc', g); os.remove(path); cwd = os.getcwd(); os.chdir(d); UsdUtils.CreateNewUsdzPackage(Sdf.AssetPath('bulguksa.usdc'), path); os.chdir(cwd); shutil.rmtree(d)
def slim(path):
    """같은 자리의 겹친 꼭짓점을 합치고, 색은 8비트, 0~1 안에 드는 UV 는 16비트로 줄이고, 그림이 없는 재질의 UV 는 뺀다 (glTF 기본 규격 안에서)"""
    import json, struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20+n]); B = b[28+n:]; ac, bv = J['accessors'], J['bufferViews']; na, nv, parts, done = [], [], [], {}; at = 0
    def get(i): a = ac[i]; v = bv[a['bufferView']]; w = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)[a['type']]; assert 'byteStride' not in v; return np.frombuffer(B, {5126: 'f4', 5123: '<u2', 5125: '<u4'}[a['componentType']], a['count']*w, v.get('byteOffset', 0)+a.get('byteOffset', 0)).reshape(-1, w)
    def view(d, target=None): nonlocal at; nv.append(dict(buffer=0, byteOffset=at, byteLength=len(d), **({'target': target} if target else {}))); d += b'\0'*(-len(d) % 4); parts.append(d); at += len(d); return len(nv)-1
    def acc(d, t, ty, norm=False, box=False, target=34962): na.append(dict(bufferView=view(d.tobytes(), target), componentType=t, count=len(d), type=ty, **({'normalized': True} if norm else {}), **(dict(min=d.min(0).tolist(), max=d.max(0).tolist()) if box else {}))); return len(na)-1
    tex = {i for i, m in enumerate(J['materials']) if 'Texture' in json.dumps(m)}
    for p in (p for m in J['meshes'] for p in m['primitives']):
        a = p['attributes']; k = (a['POSITION'], p['indices'])
        if k in done: p['attributes'], p['indices'] = done[k]; continue
        P, N, C = get(a['POSITION']), get(a['NORMAL']), (np.clip(get(a['COLOR_0'])[:, :3], 0, 1)*255+.5).astype('u1'); L = get(a['TEXCOORD_1']) if 'TEXCOORD_1' in a else None; u = get(a['TEXCOORD_0']) if 'TEXCOORD_0' in a and (p.get('material') in tex or 'web' in path) else None
        _, o, inv = np.unique(np.concatenate([P.round(4), (N*25).round(), C]+([u.round(4)] if u is not None else []), 1).astype('f4'), axis=0, return_index=True, return_inverse=True); s = np.argsort(o); r = np.empty(len(o), int); r[s] = np.arange(len(o)); o = o[s]; I = r[inv.ravel()][get(p['indices']).ravel()]
        t = I.reshape(-1, 3); I = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])].reshape(-1, 1); big = len(o) > 65535; q = dict(POSITION=acc(P[o], 5126, 'VEC3', box=True), NORMAL=acc(N[o], 5126, 'VEC3'), COLOR_0=acc(np.c_[C[o], np.full(len(o), 255, 'u1')], 5121, 'VEC4', True))
        if u is not None: q['TEXCOORD_0'] = acc((u[o]*65535+.5).astype('<u2'), 5123, 'VEC2', True) if u.min() >= 0 and u.max() <= 1 else acc(u[o], 5126, 'VEC2')
        if L is not None: q['TEXCOORD_1'] = acc(L[o].astype('f2').astype('f4'), 5126, 'VEC2')
        p['attributes'], p['indices'] = done[k] = (q, acc(I.astype('<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR', target=34963))
    for im in J.get('images', []): v = bv[im['bufferView']]; im['bufferView'] = view(B[v.get('byteOffset', 0):v.get('byteOffset', 0)+v['byteLength']])
    J['accessors'], J['bufferViews'] = na, nv; out = b''.join(parts); J['buffers'] = [dict(byteLength=len(out))]; j = json.dumps(J, separators=(',', ':'), ensure_ascii=False).encode(); j += b' '*(-len(j) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(j)+len(out))+struct.pack('<II', len(j), 0x4E4F534A)+j+struct.pack('<II', len(out), 0x004E4942)+out)
def pack(n, f):                                                  # 화면용: 압축해 두고 브라우저가 푼다
    import gzip; open(f'{OUT}/web/src/{n}.glb.gz', 'wb').write(gzip.compress(open(f, 'rb').read(), 9, mtime=0)); os.remove(f)
import re; TREE = re.compile(r'(Far)?(Pine|Maple)|Bush')
if PREVIEW in (None, 'none', 'export'):
    os.makedirs(OUT+'/web/src', exist_ok=True); inside.bake(dict(InDae=('Daeungjeon', HALLS['InDae']), InGe=('Geungnakjeon', HALLS['InGe']))); tm = list(TEMPLE.objects); hollow = lambda o: o.type == 'EMPTY' or o.data.name.startswith('In') or o.data.name in ('Daeungjeon', 'Geungnakjeon')      # 안쪽은 구운 빛을 담아 따로 낸다
    for n, obs in (('inside', [o for o in tm if hollow(o)]), ('temple', [o for o in tm if o.type == 'EMPTY' or not hollow(o)]), ('around', [o for o in AROUND.objects if not (o.data and TREE.match(o.data.name))])): f = f'{OUT}/web/src/{n}.glb'; export(obs, f); pack(n, f)
    H = dict(Pine=13, FarPine=11, Maple=8, FarMaple=9.5, Bush=1.0); out = []                    # 화면의 나무는 공용 모듈이 그린다: 종류, 자리, 키
    for n, M, _ in INST:
        if TREE.match(n): b = n.rstrip('012'); r = RG.random(); out.append(['pine' if 'Pine' in b else 'shrub' if b == 'Bush' else 'maple' if b == 'Maple' or r > .8 else 'oak' if r < .55 else 'zelkova', *(round(float(v), 1) for v in M[:3, 3]), round(float(np.linalg.norm(M[:3, 2]))*H[b], 1)])
    import json; json.dump(out, open(OUT+'/web/src/trees.json', 'w'), separators=(',', ':'))
    inside.unbake(); export(tm, OUT+'/bulguksa.glb'); export(tm, OUT+'/bulguksa.usdz') if PREVIEW != 'none' else 0
if PREVIEW in ('none', 'export'): sys.exit()

# ══ 미리보기 그림
rg = np.random.default_rng(2); mp = []
for i, c in enumerate(((.42, .035, .018), (.55, .13, .02), (.50, .30, .04), (.16, .17, .03))):              # 단풍 색 네 가지: 나무마다 재질을 바꾼다
    m = MAT['Leaf'].copy(); m.name = f'Leaf{i}'; nt = m.node_tree; x = next(n for n in nt.nodes if n.type == 'MIX'); y = nt.nodes.new('ShaderNodeMix'); y.data_type = 'RGBA'; y.blend_type = 'MULTIPLY'; y.inputs[0].default_value = 1; y.inputs[7].default_value = (*[min(1, v*2.2) for v in c], 1); nt.links.new(x.outputs[2], y.inputs[6]); nt.links.new(y.outputs[2], nt.nodes['Principled BSDF'].inputs['Base Color']); mp.append(m)
for o in AROUND.objects:
    if o.name.startswith(('Maple', 'FarMaple')): s = next(i for i, m in enumerate(o.data.materials) if m.name == 'Leaf'); o.material_slots[s].link = 'OBJECT'; o.material_slots[s].material = mp[rg.choice(4, p=[.36, .28, .20, .16])]
w = bpy.data.worlds.new('Sky'); SC.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']; tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0])
def sky(a, b): ramp.color_ramp.elements[0].color = (*a, 1); ramp.color_ramp.elements[1].color = (*b, 1); ramp.color_ramp.elements[1].position = .7
L = bpy.data.lights.new('Sun', 'SUN'); L.angle = .01; so = bpy.data.objects.new('Sun', L); AROUND.objects.link(so); so.rotation_euler = Vector((-.50, -.66, .56)).to_track_quat('Z', 'Y').to_euler(); LT = []
def spot(p, t, e, size=1.2, kind='SPOT'):
    l = bpy.data.lights.new('Night', kind); l.color = (1, .62, .30); l.shadow_soft_size = .15; o = bpy.data.objects.new('NightLight', l); AROUND.objects.link(o); o.location = p
    if kind == 'SPOT': l.spot_size = size; l.spot_blend = .8; o.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    LT.append((l, e))
for cx in (-11.25, 11.25): [spot((cx+4.3*cos(a), 14.4+4.3*sin(a), ZC+.2), (cx, 14.4, ZC+5.2), 900, 1.3) for a in (-2.3, -.8, .8, 2.3)]
for x in (-24, -14, -7, 7, 14, 25): spot((x, -14.5, .3), (x, -3, 7), 2600, 1.7)
for x in (-58, -50, -42, -34): spot((x, -8.5, .3), (x, -2, 5), 1600, 1.7)
for x, y, z in ((-3, -1.5, ZC+.6), (3, -1.5, ZC+.6), (XW, -1, ZC+.6), (XE, -1, ZC+.6), (XA, 0, ZG+.8), (0, 31, ZC+2.6), (-46, 20, ZG+2.6)): spot((x, y, z), None, 260, kind='POINT')
for x in (-22, -14, 12, 22): spot((x, -5.4, ZL+.3), (x, -2, 7), 420, 2.2)
for x in (-9, 9): spot((x, -30, 1.5), (0, -8, 4.5), 5200, .8)
for x in (-7, 0, 7): spot((x, 21.6, ZC+.3), (x*.9, 28, ZC+6), 1000, 1.7)
for x in (-16, -9.5, 9.5, 16): spot((x, YS, ZC+2.2), None, 120, kind='POINT')
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); SC.collection.objects.link(cam); SC.camera = cam; cam.data.clip_end = 5000; cam.data.clip_start = .1
R = SC.render; R.engine = 'BLENDER_EEVEE_NEXT'; SC.eevee.taa_render_samples = 8 if PREVIEW else 48; SC.eevee.use_raytracing = not PREVIEW; SC.eevee.shadow_pool_size = '1024'; SC.view_settings.view_transform = 'AgX'; SC.view_settings.look = 'AgX - Medium High Contrast'; R.image_settings.file_format = 'JPEG'; R.image_settings.quality = 95
def mood(n):
    sky(*(((.05, .035, .05), (.004, .008, .03)) if n else ((.66, .76, .86), (.10, .25, .55)))); L.energy = .30 if n else 4.0; SC.view_settings.exposure = .55 if n else 0; L.color = (.5, .6, 1) if n else (1, .90, .76); bg.inputs[1].default_value = .55 if n else .85
    for l, e in LT: l.energy = e if n else 0
    MAT['Lamp'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 14 if n else 0
def shrink(f, lim=145000):                                       # 저장소용으로 150KB 아래로 줄인다
    im = Image.open(f).convert('RGB'); im.thumbnail((1250, 1250), Image.LANCZOS)
    for q in range(88, 40, -4):
        im.save(f, quality=q, optimize=True, progressive=True)
        if os.path.getsize(f) < lim: break
def clean():                                                     # 내 컴퓨터의 경로를 파일에 남기지 않는다
    R.filepath = '//'+'_'*1000; R.filepath = '//'
    for sp in [sp for sc in bpy.data.screens for ar in sc.areas for sp in ar.spaces if sp.type == 'FILE_BROWSER' and sp.params]: sp.params.directory = b'/'*400; sp.params.directory = b'//'   # 앞의 긴 값은 버퍼에 남은 글자를 덮는다
SH = dict(day=((-13, -43, 5.4), (-4.5, 0, 7.6), 30, 1500, 1000, 0), night=((15, -39, 4.4), (-2.5, 0, 7.2), 31, 1500, 1000, 1), dabotap=((3.6, 5.8, ZC+2.2), (11.25, 14.6, ZC+4.75), 27, 1000, 1250, 0), courtyard=((-27, -2, 27), (3.5, 24, 8), 27, 1500, 1000, 0), facade=((12, -21, 3.0), (3, -5, 5), 30, 1500, 1000, 0), seokgatap=((-19, 5.8, ZC+2.0), (-11.25, 14.4, ZC+4.9), 27, 1000, 1250, 0), geung=((-30, -26, 4.5), (-46, 0, 5), 28, 1500, 1000, 0), sky=((-60, -75, 70), (-14, 30, 4), 32, 1500, 1000, 0))
for n in (PREVIEW.split(',') if PREVIEW else ('day', 'night', 'dabotap', 'courtyard')):
    t0 = time.time(); p, t, f, W_, H_, m = SH[n]; mood(m); cam.location = p; cam.rotation_euler = (Vector(t)-Vector(p)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; k = .7 if PREVIEW else 1; R.resolution_x, R.resolution_y = int(W_*k), int(H_*k); R.filepath = f'{os.environ.get("PDIR", tempfile.gettempdir())}/preview_{n}.jpg'
    if not PREVIEW: continue                                     # 저장소의 미리보기는 상호작용 화면을 찍은 것이다. 여기서는 카메라 자리만 잡는다
    bpy.ops.render.render(write_still=True); shrink(R.filepath); print(n, round(time.time()-t0, 1), 's', flush=True)
if not PREVIEW: mood(False); bpy.context.preferences.filepaths.save_version = 0; clean(); outward.fix(); bpy.ops.wm.save_as_mainfile(filepath=OUT+'/bulguksa.blend', compress=True); print('blend', round(os.path.getsize(OUT+'/bulguksa.blend')/1e6, 2), 'MB')
