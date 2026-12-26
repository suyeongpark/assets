"""이순신 장군과 세종대왕. 광장의 실제 동상과 다르게 이 모델에서 새로 디자인한 모습이다. 얼굴은 특정 영정을 따르지 않았다.
  좌표: 앞이 -y, x는 보는 사람의 오른쪽, z=0은 청동 받침의 밑. 단위 m."""
import numpy as np
from sculpt import Field, F, ss, bump, rivets, dragon, Relief
V3 = lambda *a: np.array(a, float)
unit = lambda v: np.array(v, float)/np.linalg.norm(v)
rotz = lambda a: np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
rotx = lambda a: np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])


def face(f, o, w, h, brow=0., open_=1., full=0., ears=True):
    """얼굴. o: 두 눈 사이의 자리, w: 얼굴 반폭, h: 눈에서 턱끝까지. brow: 눈썹의 굳은 정도, open_: 눈을 뜬 정도, full: 볼의 살"""
    ox, oy, oz = o; s = w/.27; q = h/.47; p = lambda x, y, z: (ox+x*s, oy+y*s, oz+z*q); r = lambda a, b, c: (a*s, b*s, c*q)
    f.ball(p(0, .31, .11), r(.272, .33, .33), .02); f.ball(p(0, .215, -.10), r(.232+.012*full, .235, .35), .06*s); f.ball(p(0, .17, -.33), r(.165+.03*full, .15, .13), .07*s); f.ball(p(0, .075, -.425), r(.075+.02*full, .065, .055), .06*s)      # 머리, 얼굴, 턱, 턱끝
    f.ball(p(0, .13, .20), r(.215, .145, .17), .06*s)      # 이마
    for x in (-1, 1): f.ball(p(x*.170, .24, -.26), r(.075+.012*full, .11, .10), .07*s); f.ball(p(x*.158, .095, -.115), r(.080, .066, .062+.02*full), .06*s); f.ball(p(x*.135, .105, -.22), r(.07, .06, .07), .06*s) if full else None      # 턱뼈, 광대, 볼살
    f.tube([p(x, .032+1.3*x*x-.012*(1-abs(x)/.17), .098-.010*brow*(1-abs(x)/.17)) for x in np.linspace(-.17, .17, 7)], .034*s, .045*s)      # 눈두덩
    for x in (-1, 1): f.ball(p(x*.106, -.022, .008), r(.074, .050, .042), .040*s, '-')      # 눈구멍
    f.cone(p(0, .012, .070), p(0, -.066, -.150), .021*s, .034*s, .040*s); f.ball(p(0, -.076, -.166), r(.040, .036, .034), .022*s); [f.ball(p(x*.046, -.036, -.176), r(.028, .040, .027), .018*s) for x in (-1, 1)]; [f.ball(p(x*.023, -.058, -.200), r(.012, .018, .009), .008*s, '-') for x in (-1, 1)]      # 코
    for x in (-1, 1):      # 눈: 눈알 위에 눈꺼풀을 덮고 아몬드꼴로 연다
        c = np.array(p(x*.108, .052, .002), F); R0 = .062*s; f.ball(c, R0, .004*s)
        def lids(P, c=c, x=x):
            e = (P[:, 0]-c[0])*x/(.060*s); z = (P[:, 2]-c[2])/q; up = .027*open_*np.maximum(0, 1-np.abs(e-.08)**2.2)**.85+.007*e; lo = -.019*open_*np.maximum(0, 1-np.abs(e-.02)**2.2)**.9+.006*e; gap = np.maximum(z-up, lo-z)*q
            d = np.linalg.norm(P-c, axis=1)-(.0735*s+.0045*s*np.exp(-((z-up-.007)/.006)**2)-.006*s*np.exp(-((z-up-.021)/.006)**2)*(np.abs(e) < 1.15)); return np.maximum(np.maximum(d, -gap), np.maximum(P[:, 1]-c[1]-.01*s, np.abs(z)-.062))
        f.put(lids, c-.085*s, c+.085*s, .012*s); g = V3(0, -1, 0); f.ball(c+g*R0*.985, (.0235*s, .010*s, .0235*s), .003*s, '-'); f.ball(c+g*(R0-.006*s)+V3(-.006, 0, .007)*s, .0075*s, .002*s)      # 눈동자
        B = [p(x*(.034+.158*t), .004+.95*(.034+.158*t)**2*1.4-.020, .082+.034*np.sin(np.pi*min(1, t*.86+.02))*(1-.35*brow)-.024*brow*(1-t)**2-.010*t) for t in np.linspace(0, 1, 9)]; f.tube(B, [.014*s, .024*s, .027*s, .026*s, .024*s, .021*s, .017*s, .012*s, .004*s], .008*s)      # 눈썹
        f.shape(lambda P, d, x=x: .0035*s*np.cos((P[:, 0]*x*1.1-P[:, 2]*.9)/s*430)*bump((P[:, 2]-oz)/q, .10, .022)*((P[:, 0]-ox)*x > .03*s)*(P[:, 1] < oy+.06*s), p(-.22, -.08, .05), p(.22, .10, .15)) if x > 0 else None
        f.tube([p(x*.058, -.020, -.150), p(x*.090, -.004, -.215), p(x*.112, .020, -.285)], [.007*s, .009*s, .003*s], .026*s, '-')      # 팔자 주름
        if brow: f.tube([p(x*.017, .008, .105), p(x*.020, .000, .066)], .005*s, .012*s, '-')
        if ears:
            c = np.array(p(x*.268, .27, -.055)); M = rotz(x*.42); f.ball(c, (.030*s, .062*s, .108*q), .024*s, R=M); rim = lambda a, k=1.: tuple(c+M@V3(x*.016*s, .058*s*k*np.sin(a), .102*q*k*np.cos(a))); f.tube([rim(a) for a in np.linspace(-1.1, 3.3, 11)], [.013*s]*8+[.011*s, .009*s, .006*s], .006*s); f.ball(rim(.6, .1), (.016*s, .032*s, .050*q), .010*s, '-', R=M); f.ball(tuple(c+M@V3(x*.008*s, -.030*s, -.105*q)), (.017*s, .024*s, .030*q), .014*s)
    f.ball(p(0, .030, -.285), r(.100, .075, .070), .045*s); T = np.linspace(-1, 1, 11); m = lambda t, z, y: p(t*.078, y+.055*t*t, z+.006*t*t*(1-brow))
    f.tube([m(t, -.272+.007*np.cos(t*5.5), -.044) for t in T], [(.004+.013*np.sqrt(1-t*t))*s for t in T], .008*s); f.tube([m(t*.84, -.306, -.040) for t in T], [(.005+.017*np.sqrt(1-t*t))*s for t in T], .010*s); f.tube([m(t, -.288-.002*np.cos(t*6), -.060) for t in T], .0052*s, .007*s, '-'); f.ball(p(0, -.004, -.352), r(.06, .02, .014), .03*s, '-')
    return p, r, s, q


# ───────────────────────────── 이순신 장군
def yi_head_():
    """투구를 쓴 머리. 눈 사이가 원점, 앞이 -y"""
    f = Field(); p, r, s, q = face(f, (0, 0, 0), .245, .395, brow=1., open_=.92, ears=False); f.cone((0, .27, -.18), (0, .34, -.80), .175, .22, .05)
    # 짧고 두툼한 턱수염과 콧수염. 결은 턱끝으로 모인다
    f.hair([(p(0, .045, -.455), r(.128, .095, .115)), (p(0, .040, -.56), r(.098, .078, .115)), (p(.012, .050, -.65), r(.055, .050, .075))]+[(p(x*.108, .100, -.415), r(.052, .075, .070)) for x in (-1, 1)]+[(p(x*.158, .190, -.335), r(.036, .085, .070)) for x in (-1, 1)]+[(p(x*.200, .250, -.24), r(.030, .062, .09)) for x in (-1, 1)]+[(p(x*.232, .27, -.13), r(.022, .045, .10)) for x in (-1, 1)], lambda P: np.where(P[:, 1] > .115*s, (P[:, 1]*1.0-P[:, 2]*.35)/s*210, 0)+(P[:, 1] <= .115*s)*np.arctan2(P[:, 0]-.02*s*np.maximum(0, -P[:, 2]/q-.4), .55*s+np.maximum(-.62*s, .62*s+P[:, 2])*.75)*92+3*np.sin(P[:, 2]*16), .0075*s, .012*s)
    f.hair([(p(x*.040, -.052, -.232), r(.044, .026, .022)) for x in (-1, 1)]+[(p(x*.092, -.020, -.262), r(.040, .028, .030)) for x in (-1, 1)]+[(p(x*.126, .022, -.318), r(.022, .024, .052)) for x in (-1, 1)], lambda P: (np.abs(P[:, 0])*.55+P[:, 2]*1.1)/s*165, .0050*s, .006*s)
    f.tube([p(t*.062, -.052+.04*t*t, -.300) for t in np.linspace(-1, 1, 7)], [.004*s, .012*s, .016*s, .018*s, .016*s, .012*s, .004*s], .008*s)      # 수염 사이로 보이는 아랫입술
    # 투구: 위로 뾰족한 몸, 네 줄 띠, 이마 띠와 못, 챙, 꼭대기의 대와 붉은 술
    Z0 = .115; f.loft([(Z0, 0, .27, .300, .345), (.24, 0, .27, .306, .350), (.42, 0, .275, .282, .318), (.60, 0, .28, .205, .230), (.74, 0, .285, .115, .128), (.84, 0, .29, .055, .060), (.90, 0, .29, .040, .042)], 2., .008, disp=lambda P, t, d: .013*(np.abs(np.sin(t*2))*np.interp(P[:, 2], [.2, .6, .85], [.33, .24, .06]) < .030)*(P[:, 2] > .235)+.012*rivets(t*.33, P[:, 2]-.05, .2592, .017)*(np.abs(np.sin(t*2)) < .1)*(P[:, 2] > .26)*(P[:, 2] < .72))
    f.loft([(Z0-.005, 0, .27, .318, .364), (.215, 0, .27, .322, .368)], 2., .004, disp=lambda P, t, d: .010*((P[:, 2] > .198) | (P[:, 2] < .128))+.013*rivets(t*.34, P[:, 2]-.163, .0890, .018))
    f.put(lambda P: np.maximum(np.abs(P[:, 2]-(.150-.36*np.maximum(0, -P[:, 1]-.02)-.22*P[:, 0]**2))-.011-.006*(np.hypot(P[:, 0]/.265, (P[:, 1]-.03)/.200) > .90), np.maximum((np.hypot(P[:, 0]/.265, (P[:, 1]-.03)/.200)-1)*.2, P[:, 1]-.05)), (-.28, -.19, .03), (.28, .05, .18), .006)      # 챙
    # 앞의 보름달 장식
    f.ball((0, -.080, .350), (.078, .022, .078), .003); f.tube([(.078*np.cos(a), -.086, .350+.078*np.sin(a)) for a in np.linspace(0, 6.2832, 21)], .010, .003); f.ball((0, -.100, .350), (.034, .014, .034), .003)
    f.ball((0, .29, .905), (.070, .070, .022), .006); f.cone((0, .29, .90), (0, .29, 1.05), .017, .014, .006); f.ball((0, .29, .975), .036, .006); f.ball((0, .29, 1.115), (.045, .045, .015), .004); f.cone((0, .29, 1.115), (0, .29, 1.25), .026, .005, .008)
    f.put(lambda P: (lambda x, y, z: (np.hypot(x-.045*np.clip((1.09-z)/.22, 0, 1)**2, y-.29-.03*np.clip((1.09-z)/.22, 0, 1)**2)-(.022+.070*np.clip((1.105-z)/.23, 0, 1)**.7+.008*np.cos(np.arctan2(y-.29, x)*13)))*.7)(*P.T), (-.16, .13, .89), (.30, .50, 1.105), .004)
    # 드림: 두정을 박고 털로 가선을 두른 천 세 폭. 바람에 +x로 쏠린다
    def flap(th0, half, zlo, flare, lift):
        def g(P):
            z = P[:, 2]; t = np.clip((.150-z)/(.150-zlo), 0, 1.1); wind = .16*t**1.6; x, y = P[:, 0]-wind*.6, P[:, 1]-.27-wind*.4; a, b = .322+flare*t**1.5, .368+flare*.8*t**1.5; rr = np.hypot(x/a, y/b); d = (rr-1)*np.minimum(a, b)*.93; th = np.arctan2(x, -y); u = th-th0; u = (u+np.pi) % (2*np.pi)-np.pi; hw = half+.05*t; e = np.minimum((hw-np.abs(u))*.36, z-zlo-lift*u); d = d-.018*np.sin(u*5+t*3)*t
            h = .020*(e < .058)*(1+.35*np.sin(u*70+z*30)*np.sin(z*85))+.017*rivets(u*.40, z-zlo-lift*u-.13, .100, .021)*(e > .075); return np.maximum(np.abs(d-h*.5)-.020-h*.5, np.maximum(-e, z-.150))
        return g
    B = ((-.75, -.55, -.75), (.90, 1.05, .16)); f.put(flap(-1.50, .60, -.50, .10, -.04), *B, .004); f.put(flap(1.50, .60, -.50, .10, .05), *B, .004); f.put(flap(np.pi, .92, -.60, .20, .06), *B, .004)
    return f
YI_HEAD = (V3(.0, -.13, 5.25), rotz(-.30)@rotx(.05))
def placed(f, at, k=1.):      # 따로 빚은 덩어리를 돌리고 키워서 놓는다
    o, M = at; M = M*k; g = Field(); C = np.array([[a, b, c] for a in (f.lo[0], f.hi[0]) for b in (f.lo[1], f.hi[1]) for c in (f.lo[2], f.hi[2])])@M.T+o; Mf, of = M.astype(F), o.astype(F); return g.put(lambda P: f((P-of)@Mf/k**2)*k, C.min(0), C.max(0), .01)
def yi_head(): return placed(yi_head_(), YI_HEAD)


def yi_body():
    f = Field(); WAIST = 3.42
    # 받침: 판옥선의 갑판. 널과 못
    f.box((0, 0, .15), (1.42, 1.30, .15), .02, .01); f.box((0, 0, .34), (1.34, 1.22, .06), .02, .01)
    f.shape(lambda P, d: np.where(P[:, 2] > .33, -.022*(np.abs(P[:, 0]-np.round(P[:, 0]/.30)*.30) < .012)+.012*rivets(P[:, 0]+.15, P[:, 1]-.95, .30, .030)*(np.abs(np.abs(P[:, 1])-.95) < .06), 0)-.022*(np.abs(P[:, 2]-.10) < .010), (-1.5, -1.4, 0), (1.5, 1.4, .42))
    # ── 다리: 앞으로 내딛은 왼다리(+x), 뒤에서 미는 오른다리
    def boot(heel, a, knee, up=0.):
        d = V3(np.sin(a), -np.cos(a), 0); u = V3(0, 0, 1); p = lambda t, z, s=0.: tuple(V3(*heel)+d*t+u*z+np.cross(d, u)*s); an = V3(*p(.05, .30)); kn = V3(*knee); sh = lambda t: tuple(an+(kn-an)*t)
        f.cone(p(.02, .13), p(.44, .12), .125, .135, .05, flat=((0, 0, 1), .82)); f.tube([p(.40, .12), p(.60, .125), p(.70, .17)], [.13, .095, .030], .05); f.cone(p(.0, .025), p(.46, .025), .145, .150, .008, flat=((0, 0, 1), .22)); f.tube([p(.46, .03), p(.62, .045), p(.72, .13)], [.12, .075, .020], .02)      # 발등과 살짝 들린 코, 밑창
        f.tube([p(.0, .16), sh(.15), sh(.45), sh(.80)], [.150, .165, .215, .238], .05); f.tube([p(.02, .20), p(.20, .235), p(.40, .235), p(.60, .20)], .014, .008)      # 목과 솔기
        v = unit(kn-an); f.put(lambda P: (lambda q: (lambda t, r: np.maximum(np.abs(t-.80*np.linalg.norm(kn-an))-.045, r-.262-.010*np.cos((t-.80*np.linalg.norm(kn-an))*60)))(q@v, np.linalg.norm(q-np.outer(q@v, v), axis=1)))(P-an.astype(F)), kn-.45, kn+.45, .012)      # 신목의 띠
    KL, KR = V3(.40, -.52, 1.76), V3(-.42, .16, 1.72)
    def leg(hip, knee, r0, r1, k):      # 바지: 무릎 아래에서 신목 위로 접힌다
        hip, knee = V3(*hip), V3(*knee); f.cone(hip, knee, r0, r1, .10); f.ball(tuple(knee-(0, 0, .10)), (r1*1.12, r1*1.12, r1*.95), .10)
        def g(P, d): t = np.clip((hip[2]-P[:, 2])/(hip[2]-knee[2]+.2), 0, 1.2); a = np.arctan2(P[:, 0]-knee[0], -(P[:, 1]-knee[1])); return .030*ss(.3, .9, t)*(np.sin(P[:, 2]*17+1.5*np.sin(a+k))+.5*np.sin(P[:, 2]*31+2.1*np.sin(a*2+k)+1))*(np.hypot(P[:, 0]-knee[0], P[:, 1]-knee[1]) < .5)
        f.shape(g, (min(hip[0], knee[0])-.5, min(hip[1], knee[1])-.5, knee[2]-.35), (max(hip[0], knee[0])+.5, max(hip[1], knee[1])+.5, knee[2]+.7))
    leg((.26, -.05, 3.0), KL, .36, .285, 0); leg((-.28, .04, 3.0), KR, .36, .28, 2); boot((.42, -.42, .40), .16, KL); boot((-.60, .62, .40), -.62, KR)
    # ── 몸통: 두정갑 저고리 부분
    f.loft([(2.9, 0, .02, .60, .45), (3.30, 0, .02, .565, .43), (3.55, 0, .0, .585, .44), (3.95, 0, -.02, .70, .49), (4.25, 0, .0, .735, .48), (4.48, 0, .03, .66, .42), (4.66, 0, .06, .42, .33), (4.80, 0, .08, .27, .27)], 2.35, .04)
    for x in (-1, 1): f.ball((x*.30, -.33, 4.16), (.33, .15, .27), .12)
    # 갑옷 자락: 앞은 가운데에서 갈라지고 옆이 트였다. 바람이 뒤에서 +x로 민다
    HEM = 1.34
    def geom(P):
        z = P[:, 2]; t = np.clip((WAIST-z)/(WAIST-HEM), 0, 1.25); w = t**1.7; cx, cy = .15*w, .16*w; x, y = P[:, 0]-cx, P[:, 1]-cy; th = np.arctan2(x, -y); blow = np.exp(-((th-2.35)/.62)**2); a = .575+.36*t+.10*w+.52*w*blow; b = .445+.31*t+.10*w+.46*w*blow; r = np.sqrt((x/a)**2+(y/b)**2)+1e-6; return z, t, w, th, a, b, r, blow
    def skirt(P):
        z, t, w, th, a, b, r, blow = geom(P); amp = w*(.075+.10*blow); q = th*6.4+.9*np.sin(th*2.1+1)-t*(1.0+1.8*blow); fo = amp*(np.sin(q)+.35*np.sin(q*2+1.3)*(1+blow)); d = (r-1)*np.minimum(a, b)*(.86-.10*blow)-fo
        s0 = np.abs(th-.10)*b-(.012+.50*np.maximum(0, t-.04)**1.5); s1 = np.abs(th-1.62)*a*.9-(-.02+.16*t); s2 = np.abs(th+1.62)*a*.9-(-.02+.13*t); hem = z-(HEM+.10*np.sin(th*3+1)*1+.34*blow+.05*np.sin(q)); e = np.minimum(np.minimum(s0, np.minimum(s1, s2)), hem)
        fur = (e < .085)*(e > -.03); h = fur*(.028+.009*np.sin(th*70+z*26)*np.sin(z*62+th*20))+.026*rivets(th*(a+b)*.5, hem-.21, .185, .037)*(e > .125)*(z < WAIST-.12)
        return np.maximum((np.abs(d-h*.5)-.030-h*.5), np.maximum(-e, z-WAIST-.12))*.82
    f.put(skirt, (-1.35, -1.25, HEM-.2), (2.0, 1.9, WAIST+.15), .012)
    def coat(P, d):      # 몸통의 두정, 앞 여밈, 어깨 솔기
        x, y, z = P.T; th = np.arctan2(x/.72, -y/.5); fr = y < 0; e = np.abs(x-.05*0); h = .026*rivets(th*.66, z-.02, .185, .037)*(e*fr+9*(1-fr) > .16)*(z > 3.62)*(z < 4.52); h = np.where(fr & (e < .105) & (z < 4.62), .030+.008*np.sin(z*80)*np.sin(x*70), h); h = np.where(fr & (e < .014), -.010, h); return h*(z > 3.4)
    f.shape(coat, (-1, -.8, 3.35), (1, .8, 4.75))
    for z in (4.42, 4.14, 3.86): f.tube([(-.13, -.50+.18*max(0, z-4.2)*1.6, z), (0, -.545+.18*max(0, z-4.2)*1.6, z), (.13, -.50+.18*max(0, z-4.2)*1.6, z)], .022, .008); f.ball((.03, -.56+.18*max(0, z-4.2)*1.6, z), .046, .006)      # 매듭단추
    # 허리: 넓은 가죽띠 위에 전대를 매고 끝을 날린다
    ring = lambda z, a, b, n=33: [(a*np.sin(t), -b*np.cos(t)+.01, z+.03*np.sin(t+.6)) for t in np.linspace(-np.pi, np.pi, n)]
    f.ribbon(ring(3.50, .640, .500), (0, 0, 1), .150, .030, .01); f.ribbon(ring(3.545, .670, .530), (0, 0, 1), .070, .032, .008, fold=.014); f.ribbon(ring(3.44, .668, .528), (0, 0, 1), .045, .030, .008)
    k = V3(.30, -.54, 3.52); f.ball(tuple(k), (.105, .080, .085), .02); f.tube([k+(-.07, -.03, .05), k+(-.18, -.05, .11), k+(-.24, -.03, .03), k+(-.12, -.04, -.03)], [.04, .055, .05, .03], .015); f.tube([k+(.06, -.03, .04), k+(.18, -.05, .12), k+(.26, -.02, .03), k+(.12, -.04, -.03)], [.04, .055, .05, .03], .015)
    f.ribbon([k+(0, -.05, -.02), k+(.05, -.13, -.32), k+(.20, -.20, -.70), k+(.44, -.17, -1.02), k+(.80, -.10, -1.20)], [(1, 0, .1), (1, .2, .2), (.9, .4, .4), (.5, .5, .8), (.2, .5, .9)], [.055, .085, .105, .120, .125], .020, .01, fold=.022)
    f.ribbon([k+(0, -.04, -.02), k+(-.06, -.12, -.30), k+(.02, -.22, -.66), k+(.24, -.29, -1.00), k+(.46, -.24, -1.36)], [(1, 0, .1), (1, .1, 0), (1, .3, .2), (.8, .4, .5), (.6, .5, .6)], [.055, .080, .100, .110, .115], .020, .01, fold=.020)
    # 목가리개
    f.loft([(4.60, 0, .055, .35, .30), (4.70, 0, .07, .295, .285), (4.80, 0, .085, .280, .285)], 2.1, .03); f.ribbon([(.300*np.sin(t), .085-.305*np.cos(t), 4.745-.03*np.cos(t)) for t in np.linspace(-np.pi, np.pi, 25)], (0, 0, 1), .060, .022, .01)
    # ── 팔. 위팔은 두정갑의 짧은 소매, 아래팔은 속옷 소매를 토시로 조였다
    def arm(sh, el, wr, seed):
        sh, el, wr = V3(*sh), V3(*el), V3(*wr); v = unit(el-sh); L = np.linalg.norm(el-sh); n = unit(np.cross(v, (0, 1, .2))); m = np.cross(v, n)
        def g(P):      # 갑옷 소매
            q = P-sh.astype(F); t = q@v; w = q-np.outer(t, v); a = np.arctan2(w@m, w@n); r = np.linalg.norm(w, axis=1); tt = np.clip(t/L, 0, 1); R = .330-.030*tt+.045*tt**2+.012*np.sin(a*5+seed)*tt; end = L*.97+.04*np.sin(a*2)-t; h = (end < .085)*(.032+.009*np.sin(a*24+t*20)*np.sin(t*70))+.026*rivets(a*.33, t-.06, .173, .037)*(end > .13)*(t > .04); d = np.sqrt(r*r+np.minimum(t, 0)**2)-R-h; return np.maximum(d, -end)*.88
        f.put(g, np.minimum(sh, el)-.45, np.maximum(sh, el)+.45, .05); f.cone(sh+(el-sh)*.6, el, .235, .215, .02)
        d2 = unit(wr-el); L2 = np.linalg.norm(wr-el); f.ball(tuple(el), .222, .06); f.cone(el, wr, .222, .150, .06); n2 = unit(np.cross(d2, (.1, .2, 1))); m2 = np.cross(d2, n2)
        def folds(P, d): q = P-el.astype(F); t = q@d2; w = q-np.outer(t, d2); a = np.arctan2(w@m2, w@n2); return (np.linalg.norm(w, axis=1) < .42)*ss(-.32, -.2, t)*ss(L2*.62, L2*.42, t)*(.036*np.sin(t*21+1.8*np.sin(a+seed)+.8*np.sin(a*2))+.014*np.sin(t*43+2.5*np.sin(a*1.0+seed+1)))+(np.linalg.norm(q, axis=1) < .40)*(t < .10)*.030*(.5+.5*np.sin(7*np.arctan2(q@n2, q@m2)+3*t+seed))**1.6
        f.shape(folds, np.minimum(el, wr)-.4, np.maximum(el, wr)+.4)
        def cuff(P): q = P-el.astype(F); t = q@d2/L2; w = q-np.outer(q@d2, d2); r = np.linalg.norm(w, axis=1); a = np.arctan2(w@m2, w@n2); R = .222-.075*(t-.45)/.55; h = .012*((np.abs(t-.50) < .035) | (np.abs(t-.97) < .035))+.011*(np.abs(np.sin(a*1.5+t*7)) < .10)*(t > .54)*(t < .93)+.011*(np.abs(np.sin(a*1.5-t*7)) < .10)*(t > .54)*(t < .93); return np.maximum(r-R-h, (np.abs(t-.735)-.275)*L2)
        f.put(cuff, np.minimum(el, wr)-.3, np.maximum(el, wr)+.3, .010)
    # 오른팔(-x): 등채를 들어 먼바다를 가리킨다
    SR, ER = V3(-.70, .0, 4.42), V3(-1.36, -.42, 4.36); AX = unit((-.80, -.55, .30)); c = V3(-1.99, -1.02, 4.80); make = f.fist(c, AX, unit((-.35, -.55, .72)), .040, 1.0); WR = make(1); arm(SR, ER, WR, .5)
    f.tube([c-AX*.42, c+AX*1.62], [.044, .030], .004); f.ball(tuple(c-AX*.44), .056, .008); [f.cone(c+AX*a, c+AX*(a+.05), .050, .050, .004) for a in (-.36, .26, .33, 1.54)]; f.tube([c+AX*(.40+.055*i) for i in range(20)], .034, .003)
    # 왼팔(+x): 허리에 찬 환도의 칼집을 짚는다
    T, E = V3(.86, -.70, 3.98), V3(1.06, .60, 1.38); D = unit(E-T); LS = np.linalg.norm(E-T); at = lambda s: T+D*s; n1 = unit(np.cross(D, (1, 0, 0))); n2 = np.cross(D, n1); bend = lambda s: .055*((s-LS*.5)/(LS*.5))**2
    def sword(P):
        q = P-T.astype(F); s = q@D; a, b = q@n1-bend(s), q@n2; an = np.arctan2(b, a); hr = np.hypot(a, b/.85); wrap = .010*(np.abs(np.sin(s*19+an))*np.abs(np.sin(s*19-an)) > .18); hilt = np.maximum(np.abs(s-.31)-.29, hr-.060-wrap-.016*(np.abs(s-.31) > .245))
        sc = np.hypot(a, b/.66); w = .098-.018*np.clip((s-.7)/2.1, 0, 1); rg = sum(.013*(np.abs(s-c0) < w0) for c0, w0 in ((.70, .040), (1.13, .030), (1.62, .030), (LS-.07, .08))); scab = np.maximum(np.abs(s-(LS+.655)/2)-(LS-.655)/2, sc-w-rg); return np.minimum(hilt, scab*.8)
    f.put(sword, np.minimum(T, E)-.2, np.maximum(T, E)+.2, .004)
    f.put(lambda P: (lambda q: (lambda s, a, b: np.maximum(np.abs(s-.628)-.019, np.hypot(a, b)-.150-.013*np.cos(6*np.arctan2(b, a))))(q@D, q@n1-bend(.63), q@n2))(P-T.astype(F)), at(.63)-.2, at(.63)+.2, .005)      # 코등이
    hc = at(.90)+n1*bend(.90); W2 = f.fist(hc, -D, unit((-.25, -.95, -.15)), .088, 1.0)(1); arm((.70, .02, 4.40), (1.36, .44, 3.80), W2, 2.2)
    for s_, q in ((1.13, (.60, .02, 3.44)), (1.62, (.66, .28, 3.40))): p0 = at(s_); f.tube([tuple(p0), tuple((p0+V3(*q))/2+(.05, .03, -.06)), q], .018, .006)      # 띠돈에서 띠로 올라가는 끈
    for x, s0, e0 in ((-1, SR, ER), (1, V3(.70, .02, 4.40), V3(1.36, .44, 3.80))):      # 견철: 목 옆에서 어깨 끝까지 휘어 내려오는 쇠 세 마디
        o = unit(e0-s0); Q = [V3(x*.36, .06, 4.62), V3(x*.52, .04, 4.68), s0+(0, 0, .325), s0+o*.30+(0, 0, .335), s0+o*.54+(0, 0, .315)]; f.ribbon(Q, (0, 1, 0), [.075, .090, .100, .095, .060], .040, .012); [f.ball(tuple(q+(0, 0, .035)), (.060, .060, .035), .008) for q in Q[1:4]]; f.tube([q+(0, 0, .035) for q in Q], [.020, .030, .034, .030, .016], .01)
    return f


# ───────────────────────────── 세종대왕
def sejong_head_():
    """익선관을 쓴 머리. 눈 사이가 원점, 앞이 -y"""
    f = Field(); p, r, s, q = face(f, (0, 0, 0), .285, .430, brow=0., open_=1., full=1.); f.cone((0, .29, -.18), (0, .34, -.75), .20, .25, .06)
    f.hair([(p(0, .040, -.462), r(.112, .080, .080)), (p(0, .042, -.535), r(.072, .056, .085))]+[(p(x*.092, .085, -.425), r(.058, .070, .062)) for x in (-1, 1)], lambda P: np.where(P[:, 1] > .115*s, (P[:, 1]*1.0-P[:, 2]*.35)/s*210, 0)+(P[:, 1] <= .115*s)*np.arctan2(P[:, 0], .55*s+np.maximum(-.62*s, .62*s+P[:, 2])*.75)*98, .0062*s, .014*s)
    f.hair([(p(x*.042, -.050, -.234), r(.046, .022, .017)) for x in (-1, 1)]+[(p(x*.100, -.012, -.258), r(.040, .024, .020)) for x in (-1, 1)]+[(p(x*.140, .034, -.285), r(.022, .020, .026)) for x in (-1, 1)], lambda P: (np.abs(P[:, 0])*.45+P[:, 2]*1.1)/s*175, .0040*s, .006*s)
    f.tube([p(t*.064, -.050+.04*t*t, -.302) for t in np.linspace(-1, 1, 7)], [.004*s, .012*s, .016*s, .018*s, .016*s, .012*s, .004*s], .008*s)
    # 익선관: 앞이 낮고 뒤가 높은 두 단, 앞에 한 줄 띠, 뒤에서 위로 솟은 매미 날개 두 장
    up = .040; f.loft([(z+up, *q) for z, *q in [(.105, 0, .29, .318, .362), (.20, 0, .29, .324, .368), (.33, 0, .30, .320, .358), (.44, 0, .32, .285, .305), (.505, 0, .34, .200, .205), (.525, 0, .35, .10, .10)]], 2.15, .008, disp=lambda P, t, d: .011*(P[:, 2]-up < .132)+.009*np.exp(-((P[:, 2]-up-.205)/.007)**2)+.004*np.abs(np.sin(t*30))*(P[:, 2]-up > .135)*(P[:, 2]-up < .20))
    f.loft([(z+up, *q) for z, *q in [(.38, 0, .41, .272, .225), (.55, 0, .42, .262, .215), (.68, 0, .43, .225, .180), (.755, 0, .44, .140, .110), (.775, 0, .44, .06, .05)]], 2.3, .016, disp=lambda P, t, d: .009*np.exp(-((P[:, 2]-up-.560)/.008)**2))
    for x in (-1, 1):
        o, M = V3(x*.105, .655, .70+up), rotx(.10)@np.array([[np.cos(x*.20), 0, np.sin(x*.20)], [0, 1, 0], [-np.sin(x*.20), 0, np.cos(x*.20)]])
        def wing(P, o=o.astype(F), M=M.astype(F)): u, v, w = ((P-o)@M).T; k = np.clip((w+.26)/.52, 0, 1); hw = .098*np.sqrt(np.maximum(1e-4, np.sin(np.pi*np.clip(k*.86+.10, 0, 1))))*(1-.25*k); e = np.maximum(np.abs(u)-hw, np.abs(w)-.26); vein = .004*(np.abs(np.sin(u/hw*4.4)) < .22)*(e < -.02)+.008*(e > -.020); return np.maximum(np.abs(v+.05*k*k)-.012-vein, e)*.85
        f.put(wing, o-(.16, .12, .30), o+(.16, .12, .30), .006)
    return f
SE_HEAD = (V3(.0, -.20, 5.13), rotz(.06)@rotx(.07))
def sejong_head(): return placed(sejong_head_(), SE_HEAD, 1.07)

BO = [dragon(k) for k in (1, 2)]
BOOK, PAGE = (V3(0, -1.32, 3.47), rotx(-.13)), (.77, .55)      # 책의 가운데와 기울기, 한 장의 너비와 높이의 반
def sejong_body():
    f = Field(); Z0 = .34
    # ── 곤룡포: 띠 아래로 곧게 떨어지는 깊은 주름, 옆에 접어 댄 무
    def folds(P, t, d):
        z = P[:, 2]; k = ss(3.5, 1.2, z); fr = np.cos(t) > 0; knee = np.exp(-((P[:, 0]-.36)/.26)**2-((z-2.05)/.55)**2)*fr; q = np.abs(t)*7.6+.35*np.sin(z*1.3+t*2)+.8*np.sin(t*1.3+.5); a = (.5+.5*np.cos(q))**1.5; b = (.5+.5*np.sin(q*1.9+z*.5+t))**2; side = np.exp(-((np.abs(t)-1.62)/.20)**2)
        return k*(.150*a+.050*b-.085)*(1-.75*knee)*(1-.6*side)+.150*knee+side*ss(3.3, 2.2, z)*(.12+.045*np.cos((np.abs(t)-1.62)*40))
    f.loft([(Z0+.10, .02, .06, 1.18, .90), (.9, .02, .05, 1.10, .84), (1.7, .02, .03, .96, .74), (2.6, .01, .02, .83, .64), (3.3, 0, .02, .765, .58), (3.75, 0, .02, .78, .575), (4.15, 0, .02, .80, .555), (4.38, 0, .04, .70, .47), (4.52, 0, .06, .48, .36), (4.64, 0, .08, .30, .29)], 2.25, .03, disp=folds)
    f.put(lambda P: P[:, 2]-(Z0+.17+.035*np.sin(P[:, 0]*6.5)+.09*np.exp(-((np.abs(P[:, 0]-.02)-.42)/.22)**2)*(P[:, 1] < 0)), (-1.6, -1.4, .3), (1.6, 1.5, .62), .015, '-'); f.ball((0, .1, .40), (.95, .70, .10), .02)      # 밑단
    # 받침: 구름을 두른 낮은 단
    f.box((0, .05, .13), (1.62, 1.36, .13), .03, .01); f.box((0, .05, .30), (1.52, 1.26, .05), .02, .01)
    f.shape(lambda P, d: (np.abs(P[:, 2]-.13) < .085)*.020*(.5+.5*np.sin(18*np.hypot(((P[:, 0]+P[:, 1]) % .40)-.20, (P[:, 2]-.075)*1.6)*2.2)), (-1.8, -1.5, .02), (1.8, 1.6, .24))
    # 신: 자락 아래로 코가 보인다
    for x, a, y in ((-1, -.26, -.62), (1, .22, -.74)): d = V3(np.sin(a), -np.cos(a), 0); p = lambda t, z: tuple(V3(x*.40, y, z)+d*t); f.cone(p(-.3, .50), p(.18, .48), .16, .150, .05, flat=((0, 0, 1), .9)); f.tube([p(.14, .48), p(.36, .49), p(.46, .54)], [.145, .10, .04], .05); f.cone(p(-.3, .375), p(.24, .375), .185, .165, .006, flat=((0, 0, 1), .22)); f.tube([p(-.3, .56), p(.0, .62), p(.22, .625), p(.44, .54)], .016, .008)
    for x in (-1, 1): f.ball((x*.33, -.34, 4.04), (.36, .16, .30), .13)
    def robe(P, d):
        x, y, z = P.T; h = np.zeros_like(x); fr = y < .05
        for g, cz, rr in ((fr, 4.13, .40), (y >= .05, 4.02, .44)): u, v = x/rr, (z-cz)/rr; r = np.hypot(u, v); h = np.where(g & (r < 1.06), .006+.050*BO[0](u*.96, v*.96)*(r < .95)+.018*np.exp(-((r-1.0)/.035)**2), h)
        h = np.where((np.abs(z-(Z0+.40)) < .012) & (z < 1), .008, h); s = np.abs(x-.52-.10*(4.5-z)); return np.where(fr & (z > 3.55) & (z < 4.42) & (s < .010), h-.010, h)      # 오른쪽으로 여민 섶의 솔기
    f.shape(robe, (-1.4, -1.4, .4), (1.4, 1.4, 4.62)); T = np.linspace(-np.pi, np.pi, 29)
    f.tube([(.335*np.sin(t), .075-.325*np.cos(t), 4.585-.055*np.cos(t)+.03*np.sin(t)) for t in T], .046, .012); f.tube([(.285*np.sin(t), .080-.285*np.cos(t), 4.650-.04*np.cos(t)) for t in T], .032, .010)      # 둥근 깃과 속깃
    # 옥대: 몸에서 조금 떠서 앞이 처진다
    belt = [(.93*np.sin(t), .02-.72*np.cos(t), 3.50-.07*np.cos(t)) for t in np.linspace(-np.pi, np.pi, 41)]; f.ribbon(belt, (0, 0, 1), .080, .030, .008); c = lambda t, k=1.0: V3(.965*k*np.sin(t), .02-.755*k*np.cos(t), 3.50-.07*np.cos(t))
    for i, t in enumerate(np.linspace(-np.pi, np.pi, 21)[:-1]): f.box(c(t), (.090, .022, .062), .02, .004, R=rotz(np.arctan2(.755*np.sin(t), .965*np.cos(t)))); f.ball(tuple(c(t, 1.025)), (.030, .030, .030), .006)
    # ── 두 팔: 앞으로 모아 책을 펼쳐 든다. 넓은 소매가 아래로 늘어진다
    for x in (-1, 1):
        sh, el, wr = V3(x*.60, .06, 4.22), V3(x*1.14, .0, 3.54), V3(x*.88, -1.00, 3.20); body, g = f, Field(); v = unit(wr-el); L = np.linalg.norm(wr-el); n = unit(np.cross(v, (0, 0, 1)))
        g.cone(sh, el, .335, .335, .18); g.cone(el, wr, .34, .285, .12)
        def bag(P, el=el.astype(F), v=v.astype(F), L=L, n=n.astype(F), x=x):      # 팔뚝 아래로 늘어진 소매 주머니
            q = P-el; s = (q@v)/L; w = q@n; top = el[2]+(s*L)*v[2]; bot = 1.98+.38*s**2+.16*np.maximum(0, -s-.05)*4+.03*np.sin(s*13); k = np.clip((top-P[:, 2])/np.maximum(.2, top-bot), 0, 1); wv = k**.8*(.055*np.sin(s*9.5+k*2.2+x)+.030*np.sin(s*19+1)); T = .27*(1-k)+.120*k+.03*np.sin(k*np.pi); return np.maximum(np.maximum((np.abs(w-wv)-T)*.85, bot-P[:, 2]), np.maximum(P[:, 2]-top, np.maximum(-.22-s+.18*k, s-.985)*L))
        a = np.minimum(np.minimum(el, wr), (9, 9, 2.0))-(.35, .35, 0); b = np.maximum(el, wr)+(.35, .35, 0); g.put(bag, a, b, .10)
        def pull(P, d, sh=sh.astype(F), el=el.astype(F), x=x):      # 팔꿈치로 모이는 주름
            q = P-el; r = np.linalg.norm(q, axis=1); a = np.arctan2(q[:, 2], -q[:, 1]*1.0+q[:, 0]*x*.4); return .046*(.5+.5*np.sin(a*8+1.4*np.sin(r*4)+x))**1.8*ss(.16, .5, r)*ss(1.25, .7, r)*(P[:, 0]*x > .62)
        g.shape(pull, np.minimum(sh, el)-(.6, 1.3, 1.6), np.maximum(sh, el)+.6)
        mo = wr+v*.02; g.cone(mo-v*.40, mo+v*.2, .150, .215, .02, '-')
        body.put(g, g.lo, g.hi, .05); f.cone(wr-v*.42, wr+v*.10, .155, .108, .02); f.tube([wr+v*.0+.155*(np.cos(a)*n+np.sin(a)*np.cross(v, n)) for a in np.linspace(0, 2*np.pi, 15)], .030, .010)      # 속소매 끝
        O, M = BOOK; pg = lambda a, b, c: tuple(O+M@V3(x*(a-.07), b, c)); f.box(pg(.89, .010, -.25), (.080, .095, .170), .075, .05, R=M); f.ball(pg(.87, .07, -.22), (.095, .11, .15), .05); f.cone(wr, pg(.87, .06, -.30), .105, .095, .05)
        for i in range(4): z = -.12-.095*i; f.tube([pg(.88, .075, z), pg(.76, .125, z+.01), pg(.60, .120, z+.03), pg(.47+.02*abs(i-1), .105, z+.05)], [.052, .050, .046, .036], .010)      # 책 뒤를 받친 손가락
        f.tube([pg(.93, .00, -.33), pg(.935, -.115, -.22), pg(.855, -.205, -.12), pg(.765, -.218, -.075)], [.078, .062, .054, .040], .024); f.ball(pg(.773, -.255, -.080), (.028, .012, .032), .004)      # 앞을 누른 엄지
    def shoulder(P, d):      # 양어깨의 용보
        h = np.zeros(len(P), F)
        for x in (-1, 1): q = P-V3(x*.90, .03, 4.18).astype(F); a, b, c = q[:, 1]*x/.27, (q[:, 0]*x*-.62+q[:, 2]*.78)/.27, q[:, 0]*x*.78+q[:, 2]*.62; r = np.hypot(a, b); h = np.where((r < 1.06) & (np.abs(c) < .22), .006+.040*BO[1](a*.96, b*.96)*(r < .95)+.016*np.exp(-((r-1.0)/.04)**2), h)
        return h
    f.shape(shoulder, (-1.4, -.5, 3.7), (1.4, .5, 4.7)); return f
def page():
    """펼친 두 장의 돋을새김 그림: 오른쪽에 책 이름, 왼쪽에 첫소리 글자"""
    from letters import G
    R = Relief(1000); w = .0135
    def put(ch, x, y, s, r=w):
        for k in G[ch]: P = [(x+(a-.5)*s, y+(b-.5)*s) for a, b in k]; [R.line([p, q], r, 1., 60) for p, q in zip(P, P[1:])]
    for i, ch in enumerate('훈민정음'): put(ch, .49, .60-.40*i, .33, .017)
    for i, ch in enumerate('ㄱㅋㆁㄷㅌㄴㅂㅍㅁㅈㅊㅅ'): put(ch, -.20-.27*(i//4), .57-.38*(i % 4), .19, .0135)
    for s in (-1, 1):
        for a, b in (((.06, .88), (.92, .88)), ((.92, .88), (.92, -.88)), ((.92, -.88), (.06, -.88))): R.line([(s*a[0], a[1]), (s*b[0], b[1])], .008, .7, 200)
    [R.line([(-.335-.27*i, .84), (-.335-.27*i, -.84)], .005, .5, 200) for i in range(2)]; [R.line([(.49+t, .84), (.49+t, -.84)], .005, .5, 200) for t in (-.23, .23)]; return R
def book():
    """가운데를 실로 맨 책을 활짝 편 모습. 두 장이 조금 안으로 굽었다"""
    f = Field(); O, M = BOOK; R = page(); X, Zh = PAGE
    def g(P):
        x, y, z = ((P-O.astype(F))@M.astype(F)).T; a = np.abs(x); c = -.20*np.maximum(0, a-.03)**1.2+.055*np.exp(-(a/.055)**2)-.045*np.sin(np.clip(a/X, 0, 1)*np.pi)-.02*np.maximum(0, np.abs(z)/Zh-.7)*a; th = .040+.012*(a < .5); side = (np.abs(a-X) < .03) | (np.abs(np.abs(z)-Zh) < .03); leaf = .0045*np.sign(np.sin((y-c)*2*np.pi/.021))*side
        fr = y < c; return np.maximum(np.abs(y-c)-th-.0145*fr*R(x/X*.98, z/Zh*.98), np.maximum(a-X, np.abs(z)-Zh)-leaf)*.85
    f.put(g, O-(X+.05, .42, Zh+.12), O+(X+.05, .22, Zh+.12), .001)
    def cover(P): x, y, z = ((P-O.astype(F))@M.astype(F)).T; a = np.abs(x); c = -.20*np.maximum(0, a-.03)**1.2+.030*np.exp(-(a/.10)**2)-.045*np.sin(np.clip(a/X, 0, 1)*np.pi)+.066; return np.maximum(np.abs(y-c)-.012, np.maximum(a-X-.018, np.abs(z)-Zh-.018))*.9
    f.put(cover, O-(X+.05, .42, Zh+.12), O+(X+.05, .25, Zh+.12), .003); return f


# ───────────────────────────── 일월오봉 병풍
SW, SH, SN = 5.04, 3.72, 6      # 펼친 너비, 높이, 폭 수
def sunmoon():
    """해와 달, 다섯 봉우리, 두 줄기 폭포, 소나무, 물결. 옛 궁궐 그림의 짜임을 따라 새로 그렸다. 가로 -1..1이 너비, 세로도 -1..1"""
    n = 1400; R = Relief(n); X, Y = R.X, R.Y; h = np.zeros_like(X); A = SW/SH
    peaks = [(-.80, .26, .30, .10), (.80, .22, .30, .10), (-.44, .52, .27, .16), (.44, .48, .27, .16), (0, .78, .25, .22)]
    for i, (c, top, w, b) in enumerate(peaks):      # 뒤의 낮은 봉우리부터 앞의 높은 봉우리까지
        y0 = -.42; k = np.clip((top-Y)/(top-y0), 0, 1); e = w*(.14*np.minimum(1, k*7)**.6+.86*k**.66)*(1+.05*np.sin(Y*31+i*2)+.03*np.sin(Y*67+i))-np.abs(X-c+.015*np.sin(Y*19+i)); m = np.clip(e*A/.035, 0, 1); ridge = .5+.5*np.cos((X-c)/(w*(.25+.75*k**.7))*9.5+.9*np.sin(Y*13+i)); lay = np.where((Y < top) & (Y > y0), m**.5*(.42+.06*i+.20*ridge**2*np.minimum(1, e*A/.09)), 0); h = np.where(lay > 0, np.maximum(lay, h*(e < 0)), h)
    for c, y in ((.80, .70), (-.80, .70)):      # 해(오른쪽)와 달(왼쪽)
        d = np.hypot((X-c)*A, Y-y)/.155; h = np.maximum(h, np.where(d < 1, .75*np.sqrt(np.maximum(0, 1-d**4))+.0, 0)); h = np.where(np.abs(d-1.14) < .05, np.maximum(h, .30), h)
    for c, y, w in ((-.62, -.02, .030), (.62, -.04, .030)):      # 폭포
        k = np.clip((y-Y)/.45, 0, 1); e = np.abs(X-c-.012*np.sin(Y*9))/(w*(1+.5*k)); h = np.where((e < 1) & (Y < y) & (Y > -.47), .30+.16*np.cos(e*8), h)
    for i in range(7):      # 물결: 겹친 부채꼴
        yb = -.44-.085*i; q = X*A*3.6+.5*(i % 2); u = ((q % 1)-.5)/3.6; d = np.hypot(u, (Y-yb+.155)*.96)/.155; m = (Y < yb+.0) & (d < 1); h = np.where(m, .34+.035*i+.13*np.cos(d*21), h)
    for i in range(16): c = -1+(i+.5)/8; [R.line([(c+.012*np.cos(a)*j/A*2, -.435+.016*np.sin(a)*j) for j in range(1, 4)], .010, 1, 8) for a in (.6, 1.3, 2., 2.7)]      # 물보라
    for s in (-1, 1):      # 소나무: 바위에서 비스듬히 자란 두 그루
        for t in (0, 1):
            x0 = s*(.93-.16*t); P = [(x0, -.42), (x0-s*.03, -.18), (x0+s*(.03-.02*t), .06), (x0-s*.02, .28-.12*t), (x0-s*.05, .44-.16*t)]; R.line(P, [.026, .022, .018, .014, .008], .95, 60)
            for j, (bx, by, k) in enumerate(((-.07, .06, 1), (.045, -.02, .8), (-.10, .24, 1), (.05, .20, .9), (-.05, .42, 1.1), (.01, .53, .9))): by -= .13*t*(j > 2); cx, cy = x0+s*bx, by; [R.dab(cx+dx*k, cy+dy*k, .040*k, 1.) for dx, dy in ((-.05, 0), (-.025, .022), (0, .028), (.025, .022), (.05, 0))]; R.line([(cx-.075*k, cy-.018), (cx, cy-.004), (cx+.075*k, cy-.018)], .012, .8, 20)
        R.line([(s*1.0, -.36), (s*.84, -.40), (s*.70, -.44)], [.07, .05, .02], .85, 60)
    R.h = np.maximum(R.h, h.astype(F)); return R
def stars():
    """뒷면: 둥근 하늘과 별자리. 북두칠성과 스물여덟 별자리의 고리를 단순하게 줄였다"""
    R = Relief(1000); A = SW/SH; rg = np.random.default_rng(1444); c = lambda a, r: (r*np.cos(a)/A, r*np.sin(a))
    for r, z in ((.90, 1.), (.84, .7), (.52, .6), (.22, .6)): R.line([c(a, r) for a in np.linspace(0, 2*np.pi, 73)], .008, z, 20)
    [R.line([c(a, .22), c(a, .84)], .004, .45, 200) for a in np.arange(12)*np.pi/6+.13]; D = [(-.34, .02), (-.22, .10), (-.10, .08), (.02, .04), (.05, -.10), (.22, -.14), (.24, .02)]; D = [(x*.62/A, y*.62) for x, y in D]; [R.line([p, q], .006, .8, 60) for p, q in zip(D, D[1:])]; [R.dab(*p, .022, 1.3) for p in D]
    for i in range(28):
        a = i*2*np.pi/28; r = .52+.20*rg.random(); P = [c(a+rg.normal()*.05+.05*j, r+rg.normal()*.05) for j in range(rg.integers(2, 5))]; [R.line([p, q], .0045, .7, 40) for p, q in zip(P, P[1:])]; [R.dab(*p, .014, 1.2) for p in P]
    return R
def screen():
    f = Field(); front, back = sunmoon(), stars(); w = SW/SN; Z0 = .10; ang = .20; Y = 1.72; step = w*np.cos(ang)
    for i in range(SN):
        s = 1 if i % 2 else -1; o = V3((i-(SN-1)/2)*step, Y+0, Z0+SH/2); M = rotz(s*ang)
        def g(P, o=o.astype(F), M=M.astype(F), i=i):
            x, y, z = ((P-o)@M).T; e = np.maximum(np.abs(x)-w/2, np.abs(z)-SH/2); fr = np.maximum(np.abs(x)-w/2+.050, np.maximum(z-SH/2+.11, -z-SH/2+.42)); u = (i+.5+np.clip(x/w, -.5, .5))/SN*2-1; v = ((z+SH/2-.42)/(SH-.53))*2-1; inn = fr < 0; h = np.where(inn, -.022+.052*np.where(y < 0, front(u*.985, v*.97), .6*back(u*.985, v*.97)), 0)
            low = (z < -SH/2+.36) & (z > -SH/2+.08) & (np.abs(x) < w/2-.10); h = np.where(low, -.012+.018*np.cos(np.hypot(((x+.0) % .26)-.13, z+SH/2-.12)*62), h); return np.maximum(np.abs(y)-.050-h, e+.004)*.8
        f.put(g, o-(w/2, .28, SH/2), o+(w/2, .28, SH/2), .006)
        for q in (-1, 1): c = o+M@V3(q*(w/2-.09), 0, 0); f.box((c[0], c[1], Z0-.04), (.055, .085, .06), .01, .004)
    f.box((0, Y, .035), (SN*step/2+.10, .26, .035), .015, .004); return f
