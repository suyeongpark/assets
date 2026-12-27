"""석조여래좌상(보물): 통일신라 9세기의 불상과 연꽃을 새긴 네모난 받침돌. 거리 함수로 빚는다.
빚을 때는 앉은키 1, 앞이 -y, x 는 보는 사람의 오른쪽이다. 얼굴, 귀, 목, 나발, 손의 바탕 함수는 불국사 모델(../bulguksa/figures.py)의 것을 불러 쓴다"""
import os, sys; sys.dont_write_bytecode = True
sys.path.append(os.path.dirname(os.path.abspath(__file__))+'/../bulguksa'); import figures as fig
import bpy, numpy as np
from figures import A, N_, smin, smax, ell, rc, tube, ss, ridge, bump, wob
HS, HZ = .0885, .858      # 얼굴 반폭과 눈높이
SH, EL, WR = {-1: A(-.186, .012, .603), 1: A(.186, .012, .603)}, {-1: A(-.226, -.012, .412), 1: A(.228, -.020, .395)}, {-1: A(-.290, -.200, .278), 1: A(.112, -.232, .262)}      # 어깨, 팔꿈치, 손목
def collar(x, k=0.): return .530-.047*k+.17*np.exp(np.minimum((x-.082-.026*k)/(.032+.021*k), 1.))      # 왼 어깨에서 오른 겨드랑이로 흐르는 깃선. k 는 그 아래로 나란한 주름의 번호
def fold(x, z, n=33, top=8.):      # 자리가 몇 번째 주름인지
    K = np.linspace(0, top, n); k = np.zeros(len(x), 'f4'); a = collar(x, K[0])
    for i in range(1, n): b = collar(x, K[i]); m = (z < a) & (z >= b); k = np.where(m, K[i-1]+(a-z)/np.maximum(a-b, 1e-6)*(K[i]-K[i-1]), k); a = b
    return np.where(z < a, top, k)
def torso(P):
    x, y, z = P.T; Q = np.stack([np.abs(x), y, z], 1); d = ell(P, (0, .015, .535), (.158, .100, .14)); d = smin(d, ell(P, (0, .0, .40), (.130, .104, .15)), .08); d = smin(d, ell(P, (0, .03, .20), (.20, .15, .13)), .10); d = smin(d, rc(Q, (0, .016, .618), (.166, .013, .606), .064, .064), .07); d = smin(d, rc(Q, (0, .020, .705), (.125, .015, .640), .044, .046), .06); d = smin(d, rc(P, (0, .030, .64), (0, .018, .75), .064, .046), .05); return smin(d, ell(Q, (.074, -.066, .565), (.082, .038, .056)), .06)
def legs(P):
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); d = rc(Q, (.11, .02, .115), (.294, -.150, .112), .112, .102); d = smin(d, rc(P, (-.294, -.150, .118), (.07, -.252, .135), .098, .062), .04); d = smin(d, rc(P, (.294, -.150, .100), (-.09, -.250, .070), .092, .060), .022); return smin(d, ell(P, (0, -.12, .080), (.28, .155, .12)), .04)
arm = lambda P, s: smin(rc(P, SH[s], EL[s], .061, .049), rc(P, EL[s], WR[s], .049, .033), .03)
def body(P):
    x, y, z = P.T; X = np.abs(x); nz = wob(P); front = ss(.03, -.03, y); t0 = torso(P); lg = legs(P)
    # 가슴과 배를 덮은 옷: 깃선 아래에만 두께가 있고, 깃선과 나란한 주름이 왼 어깨에서 흘러내린다
    k = fold(x, z); c = collar(x); g = np.sqrt(1+((c-.53)/.032)**2); e = (z-c)/g; low = ss(4.6, 2.6, k-1.6*ss(-.06, .10, x)); w = .010+(.001+.011*low*(.75+.25*nz))*ridge(k+.16*nz-.12, 1.7)*ss(0, .5, k); w = np.where(y > .03, .012+.008*ridge((z-.55*x)/.050+.10*nz, 1.6), w)
    r = smax(t0-w, e, .006); r = smin(r, np.hypot(np.maximum(np.abs(e+.011)-.007, 0), np.minimum(np.abs(t0-.011), .05))-.0065, .004)      # 깃의 도톰한 띠
    fl = np.maximum(np.maximum(.070+.45*(z-.640)-x, x-.150-.10*(z-.64)), np.maximum(.598+1.25*(x-.075)-z, y-.02)); r = smin(r, smax(t0-.024+.006*ridge((x-.55*(z-.6))/.030, 1.6), fl, .006), .004)      # 왼 어깨에서 한 번 뒤집힌 옷깃
    d = smin(t0, arm(P, -1), .030); d = np.minimum(d, r)
    d = d+.0045*bump(np.hypot((X-.070)/1.6, z-.527-.35*(X-.07)**2), .008)*front*(e > .006)      # 가슴 아래의 골
    # 왼팔의 소매: 팔꿈치 안쪽에서 부챗살로 퍼지는 주름, 손목에서 무릎으로 늘어진 자락
    h = np.hypot(x-.120, z-.460); a = np.arctan2(z-.460, x-.120)+.7*y-1.6*(h-.08); s = arm(P, 1); s = smin(s, rc(P, (.232, -.035, .335), (.165, -.170, .215), .056, .046), .05); s = s-.009-.015*ridge(a/.36+.16*nz, 1.8)*ss(.02, .06, h)*(1-.55*ss(.13, .20, h))*(.72+.28*np.sin(a*4.1+1)); s = smax(s, (P-WR[1])@N_(WR[1]-EL[1])+.018, .008); d = smin(d, s, .010)
    # 다리의 옷: 오른쪽 정강이에는 무릎에서 비스듬히 흐르는 주름, 왼쪽에는 가운데 아래에서 퍼지는 부챗살 주름
    zz = z+.55*np.maximum(0, y+.25); p1 = np.arctan2(.10-x, .47-zz)/.150; p2 = np.arctan2(zz-.015, x+.06)/.185; m = ss(.035, .055, x+.35*(z-.13)); amp = ss(.41, .30, X)*ss(-.11, -.20, y)*(.8+.3*nz); q = ridge(p1+.09*nz, 1.5)*(1-m)+ridge(p2+.09*nz, 1.5)*m; l = lg-.006-.013*q*amp
    l = smin(l, rc(P, (.085, -.262, .200), (.225, -.215, .212), .030, .024)-.002, .02)                 # 왼 허벅지에 얹은 오른발
    f = ell(P, (.0, -.268, .004), (.175, .078, .052))-.011*ridge(np.arctan2(x, .16-z+.5*(-.2-y))/.17, 1.5); l = smin(l, f, .010); d = smin(d, l, .014)
    return smax(d, -z, .006)
def neck_head(P):      # 얼굴 반폭 1. 볼이 풍만하고 눈꼬리가 조금 올라간 반쯤 뜬 눈, 이마의 백호 자리
    x, y, z = P.T; X = np.abs(x); d = fig.face(P); fr = ss(-.25, -.55, y); m = ss(.12, .20, X)*ss(.82, .70, X); sl = fig.slit(x)+.035*(X-.3)
    d = smin(d, ell(np.stack([X, y, z], 1), (.52, -.44, -.62), (.40, .40, .46)), .30); d = smin(d, ell(P, (0, -.70, -1.25), (.30, .28, .24)), .25)      # 볼과 턱
    d = smin(d, ell(np.stack([X, y, z], 1), (.17, -1.00, -.56), (.105, .13, .085)), .06)      # 콧방울
    d = d+fr*m*(.060*bump(z-sl+.020, .036)-.045*bump(z-sl-.075, .055)-.030*bump(z-sl+.105, .040)); up = ell(np.stack([X, y, z], 1), (.10, -.905, -.935), (.19, .115, .060)); dn = ell(P, (0, -.905, -1.080), (.215, .125, .072)); d = smin(d, np.minimum(up, dn), .030)+fr*.030*bump(z-fig.lipz(x), .022)*ss(.36, .26, X); d = smin(d, fig.neck(P)+.16*ss(-2.12, -2.45, z), .16)      # 눈꺼풀과 눈알, 입술
    d = smin(d, fig.ears(P, 1.22)-.022, .07); return smax(d, -ell(P, (0, -1.00, .42), (.075, .16, .075)), .02)
def curls(P, step=.215):      # 나발: 닳아서 둥글어진 소라 머리카락과 나지막한 육계
    sk = lambda P: smin(ell(P, (0, .13, .40), (1.03, 1.14, 1.17)), ell(P, (0, .18, 1.20), (.72, .74, .54)), .34); d = smax(sk(P), fig.hairline(P)-P[:, 2], .05); D = fig.fib(2600); t = np.full(len(D), 2.6); O = A(0, .15, .55)
    for _ in range(40): t = t-sk((O+D*t[:, None]).astype('f4'))*.8
    S = (O+D*t[:, None]).astype('f4'); S = S[S[:, 2] > fig.hairline(S)+.03]; keep = []; row = np.round(S[:, 2]/.19)
    for i in np.lexsort((np.abs(np.arctan2(S[:, 0], -S[:, 1])), -row)):
        if not keep or np.min(((S[keep]-S[i])**2).sum(1)) > step*step: keep.append(i)
    S = S[keep]; m = np.full(len(P), 9., 'f4')
    for i in range(0, len(P), 40000): m[i:i+40000] = np.sqrt(((P[i:i+40000, None]-S[None])**2).sum(2).min(1))
    return smin(d, m-.122, .022)
def hands():
    keep, fig.FIN = fig.FIN, [(.158, .36, .37, 2), (.054, .39, .42, 0), (-.052, .375, .40, -1), (-.152, .335, .32, -3)]      # 가지런히 모은 손가락
    H = lambda c, t, fr, s: fig.mesh(lambda P: fig.hand(P, c, t, 1.08, fig.local(fr, EL[s])), (-.75, -.75, -1.0), (.75, .75, 1.05), .020)
    R = fig.frame(WR[-1]+A(-.002, .0, -.002), (.02, -.74, -.67), (0, .67, -.74), .200, False); L = fig.frame(WR[1], (-1, -.10, -.10), (0, -.30, 1), .190, True)
    out = [(*fig.place(*H(((22, 14, 6), (22, 14, 6), (22, 14, 6), (22, 14, 6)), ((.20, -.03, .13), (.33, -.05, .26), (.38, -.10, .40), (.39, -.16, .52)), R, -1), R), 4200), (*fig.place(*H((14, 12, 14, 16), ((.19, -.05, .14), (.29, -.10, .27), (.29, -.13, .40), (.25, -.14, .51)), L, 1), L), 3600)]; fig.FIN = keep; return out
def pedestal(P, a=.455, H=.36):
    """위 받침돌. 실제 크기(m). 네모난 돌 옆면에 위로 핀 둥근 연꽃잎을 두른다: 한 변에 셋과 모서리마다 하나, 그 사이로 뒷줄 꽃잎 끝이 보인다"""
    x, y, z = P.T; X, Y = np.abs(x), np.abs(y); q = smax(X, Y, .10); u = np.where(X > Y, y/np.maximum(X, 1e-6), x/np.maximum(Y, 1e-6)); t = np.clip(z/(H-.055), 0, 1.02); base = a+.105*np.sin(np.clip(t, 0, 1)*np.pi/2)**.85-.020*ss(.86, 1., t)
    cor = ss(.80, 1., np.abs(u))
    def leaf(v, hw, top, r0, two=1.):      # 꽃잎 하나의 도드라짐. 위가 둥근 볼록한 잎에 도톰한 테가 있고, 안에 작은 잎을 한 겹 더 새긴다
        c = top-.44; e = np.where(t > c, np.sqrt((v/hw)**2+((t-c)/(.44+.035*bump(v/hw, .16)))**2), np.abs(v)/hw*(1+.42*np.clip(c-t, 0, 1))); i = np.clip(1-np.clip(e, 0, 1)**6, 0, 1)**.6; e2 = np.hypot(v/hw/.56, (t-.40)/np.where(t > .40, .30, .46)); return r0*i+two*(.012*np.sqrt(np.clip(1-e2*e2, 0, 1))-.010*bump(e-.76, .06))
    f = u*2; v = f-np.round(f); r = np.maximum(leaf(v, .488, .90, .048), leaf(np.abs(v)-.5, .36, .99, .014, 0.)*(1-cor))*(1-.30*cor); d = (q-base-r*ss(-.02, .05, t))*.75; d = smax(smax(d, z-(H-.050), .010), -z, .004)
    s = smax(smax(X, Y, .02)-(a+.082), np.maximum(z-H, H-.08-z), .010); return smin(d, s, .004)
def shrink(V, F, tris):
    me = bpy.data.meshes.new('t'); me.from_pydata(np.asarray(V).tolist(), [], np.asarray(F).tolist()); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris/(len(F)*2)); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); W = np.array([v.co[:] for v in e.vertices]); T = np.array([t.vertices[:] for t in e.loop_triangles]); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return W, T
def seokbul(size=1.08, H=.36):
    """(점, 삼각형) 여럿. 앞이 +y, 받침돌의 바닥이 z=0 이고 불상은 z=H 에 앉는다. 단위 m"""
    mv = lambda V: V*HS+np.array((0, -.022, HZ)); parts = [(*fig.mesh(body, (-.46, -.40, -.02), (.46, .22, .78), .0046), 26000)]; V, F = fig.mesh(neck_head, (-1.45, -1.55, -2.6), (1.45, 1.75, 2.2), .026); parts.append((mv(V), F, 13000)); V, F = fig.mesh(lambda P: curls(P), (-1.4, -1.4, -1.2), (1.4, 1.65, 2.3), .034); parts.append((mv(V), F, 6000)); parts += hands(); out = []
    for V, F, n in parts: W, T = shrink(V, F, n); out.append((W*[-size, -size, size]+[0, 0, H-.004], T))
    V, F = fig.mesh(pedestal, (-.68, -.68, -.02), (.68, .68, H+.03), .0075); out.append(shrink(V, F, 13000)); return out
