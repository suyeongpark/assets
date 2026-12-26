"""배에 딸린 것: 총통과 동차, 노, 치(키), 돛대와 돛, 닻과 물레, 북, 등, 깃발, 포판 아래 방의 짐, 사격 표적.
움직이는 것은 저마다 축이 되는 자리를 원점으로 삼는다. 총통의 길이와 구경은 남아 있는 유물의 값이고, 나머지 크기는 추정이다."""
from kit import *
from hull import *
from upper import *
# 이름: 길이, 구경, 마디(죽절) 수. 천자(보물, 1555년), 지자(보물, 1557년), 현자(보물, 1596년), 황자(보물, 1587년)
GUNS = {'천자': (1.31, .128, 8), '지자': (.895, .105, 9), '현자': (.79, .075, 8), '황자': (.504, .040, 4)}
AXIS = float(base(0)+PORTY-deck(0))             # 포판에서 포 구멍 가운데까지의 높이
def cannon(name):
    """총통. 원점은 총구의 가운데, 총열은 +x를 본다"""
    L, b, n = GUNS[name]; r = b*.5; p = Part(f'Gun{list(GUNS).index(name)}'); R0, R1 = r*1.62+.016, r*1.40+.012; ch = L*.30; prof = [(0, .001), (0, R0*.86), (.012, R0*1.04), (.05, R0*1.04), (.056, R0*.98)]
    for i in range(n):
        x = ch*.35+(L*.93-ch*.35)*i/(n-1); q = R0+(R1-R0)*x/L; w = .013 if L > .6 else .008; h = .011 if L > .6 else .006; prof += [(x-w*1.2, q), (x-w, q+h), (x+w, q+h), (x+w*1.2, q)]
    prof += [(L-.040, R1), (L-.036, R1+.016), (L, R1+.014), (L, r), (L-.30*L, r*.96), (L-.30*L, .001)]; p.lathe('bronze', (-L, 0, 0), (1, 0, 0), prof, 26)
    for x in ((-L*.36, -L*.72) if L > .6 else (-L*.5,)):        # 들쇠
        q = R0*.98; a = np.linspace(0, pi, 9); p.tube('iron', [(x+.075*cos(t)*(1 if L > 1 else .75), q-.012+.060*sin(t), 0) for t in a], .009, 7)
    p.box('rope', -L*.915, -L*.90, R0-.01, R0+.055, -.004, .004)        # 심지
    # 동차: 두꺼운 옆판 둘, 나무 바퀴 넷, 가로목
    H0 = -AXIS; wr = .115; W = R0+.075; X0, X1 = -L-.10, -.18*L-.05
    for s in (1, -1):
        P = [(X0, H0+wr*.9), (X1, H0+wr*.9), (X1, -R1*.35), (X1-.10, R1*.25), (X0+L*.42, R0*.15), (X0+L*.36, -R0*.9), (X0+.02, -R0*1.2)]; P = P if s > 0 else P
        z0, z1 = s*W, s*(W+.055); V = A3([(x, y, z1) for x, y in P]); U = np.array(P); c = tint(.78, 1)
        k = len(P); F1 = [[0, i, i+1] for i in range(1, k-1)]; p.add('wood2', V if s > 0 else V[::-1], F1, U if s > 0 else U[::-1], None, c); V2 = A3([(x, y, z0) for x, y in P]); p.add('wood2', V2[::-1] if s > 0 else V2, F1, U, None, c*.8)
        for i in range(k): a, b = P[i], P[(i+1) % k]; q = [(a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1)]; p.add('wood2', q if s < 0 else q[::-1], [[0, 1, 2, 3]], None, None, c*.9)
        for x in (X0+.16, X1-.14): p.lathe('wood2', (x, H0+wr, s*(W+.062)), (0, 0, s), [(0, .001), (0, wr), (.05, wr), (.05, wr*.55), (.062, wr*.5), (.062, .001)], 18, tint(.7, .95)); p.lathe('iron', (x, H0+wr, s*(W+.062)), (0, 0, s), [(.004, wr+.004), (.046, wr+.004)], 18)
    for x in (X0+.16, X1-.14): p.bar('wood2', (x, H0+wr, -W-.07), (x, H0+wr, W+.07), .07, .07)
    p.box('wood2', X0+.30, X0+.40, -R0-.10, -R0-.01, -W, W); p.box('wood2', X1-.12, X1-.02, -R1-.10, -R1-.005, -W, W)
    for x in (-L*.80, -L*.30): p.tube('rope', [(x, (R0+.012)*cos(t), (W+.045)*sin(t) if abs(sin(t)) > .8 else (R0+.03)*sin(t)*1.25) for t in np.linspace(-1.9, 1.9, 13)], .012, 6)
    return p
PIV = float(deck(0))+.26-DECK                   # 포판에서 놋좆까지의 높이
TILT = 40*pi/180                                # 노가 물로 내려가는 각도
def oar():
    """한국식 노. 원점은 뱃전의 놋좆. 바깥(+z)으로 비스듬히 내려가 물에 잠기고, 안쪽 손잡이(노착)는 꺾여서 눕는다"""
    d = A3([0, -sin(TILT), cos(TILT)]); a = Part('OarBlade'); g = np.linspace(-.78, 4.55, 18); C = []
    for s in g: w = np.interp(s, [-.78, 0, 1.6, 2.5, 4.55], [.050, .062, .058, .110, .150]); t = np.interp(s, [-.78, 0, 1.6, 2.5, 4.55], [.048, .058, .054, .032, .014]); u = A3([1, 0, 0]); n = np.cross(u, d); C.append([d*s+u*w+n*t*.0, d*s+u*w*.0+n*t, d*s-u*w, d*s-n*t])
    a.sweep('oar', C, .95)
    q = -d*.66; h = Part('OarHandle'); e = A3([0, sin(10*pi/180), -cos(10*pi/180)]); P = [q-e*.34+A3([0, .055, 0])+e*t for t in np.linspace(0, 2.72, 12)]; h.tube('oar', P, np.interp(np.linspace(0, 1, 12), [0, .15, .9, 1], [.040, .046, .034, .030]), 10, .9)
    for t in (-.04, .05, .14): m = q+A3([0, .022, 0])-d*(t); h.lathe('rope', m-(-d)*.022, -d, [(0, .066), (.010, .080), (.034, .080), (.044, .066)], 12)       # 노깃과 노착을 묶은 줄
    b = Part('OarPin'); b.box('wood2', -.16, .16, -.26, -.075, -.12, .10, col=.8); b.lathe('iron', (0, -.08, 0), (0, 1, 0), [(0, .020), (.055, .020), (.062, .03), (.075, .001)], 10)      # 놋좆과 받침
    return [a, h, b]
STEP = tuple(float(roof(x, 1)[1])+.16 for x in MASTS); MAST = ((10.6, .145), (13.8, .178))
def masts():
    """돛대 둘. 덮개 등마루의 틈 사이에 축을 두고 뒤로 눕힌다. 아래의 받침기둥 둘이 축을 문다"""
    out = []; st = Part('Steps')
    for i, x in enumerate(MASTS):
        L, r = MAST[i]; y = STEP[i]; p = Part(f'Mast{i}'); g = np.linspace(-1.35, L, 16); p.tube('oar', np.c_[g*0, g, g*0], np.interp(g, [-1.35, 0, L*.4, L], [r*.92, r, r*.92, r*.46]), 14, .92)
        for h in (.45, 1.6): p.lathe('iron', (0, h, 0), (0, 1, 0), [(-.03, r*.99), (-.028, r+.012), (.028, r+.012), (.03, r*.99)], 16)
        p.box('wood2', -.13, .13, L-.16, L-.02, -.045, .045); p.lathe('wood2', (0, L-.09, .05), (0, 0, 1), [(0, .001), (0, .075), (.05, .075), (.05, .001)], 12); p.lathe('wood2', (0, L, 0), (0, 1, 0), [(0, .07), (.05, .085), (.12, .06), (.17, .001)], 12, .7)       # 용두와 도르래
        p.lathe('iron', (0, 0, -.33), (0, 0, 1), [(0, .001), (0, .035), (.66, .035), (.66, .001)], 10); out.append(p)
        yb = float(deck(x))
        for s in (1, -1): st.bar('wood2', (x, .22, s*(r+.075)), (x, y+.20, s*(r+.075)), .24, .11, up=(1, 0, 0), k=3, col=.82)
        for yy in (yb+.25, y-1.15): st.box('wood2', x-.18, x+.18, yy-.07, yy+.07, -.36, .36)
    for x, h in ((-10.55, .42), (-5.2, .20)):       # 눕힌 돛대를 받치는 가위 다리
        y = float(roof(max(x, -10.4), 1)[1])
        for s in (1, -1): st.bar('wood2', (x, y-.12, s*.62), (x, y+h+.18, -s*.20), .08, .08)
    return out+[st]
def sail_shape(i):
    """돛의 너비(아래, 위)와 높이, 활대 수, 아랫변의 높이(축에서)"""
    return ((5.2, 5.6, 7.6, 11, 1.35), (7.0, 7.5, 10.4, 14, 1.55))[i]
def sails():
    """올린 돛(모델 파일용. 화면에서는 새로 만들어 접고 부풀린다). 무명을 이어 황톳물을 들이고 활대를 질렀다"""
    out = []
    for i in (0, 1):
        w0, w1, h, n, y0 = sail_shape(i); p = Part(f'Sail{i}'); fr = .30; G = np.linspace(0, 1, n*2+1)
        def pt(u, v): w = w0+(w1-w0)*v; b = .42*abs(np.sin(pi*u))**.8*(.55+.45*np.sin(pi*v)); return A3([-(u-fr)*w, y0+h*v+.25*(u-fr)*v, MAST[i][1]+.10+b])
        U = np.linspace(0, 1, 15); V = [[pt(u, v) for u in U] for v in G]; k = len(U); idx = lambda a, b: a*k+b; F = [[idx(a, b), idx(a, b+1), idx(a+1, b+1), idx(a+1, b)] for a in range(len(G)-1) for b in range(k-1)]; uv = [[(u*w1/2, v*h) for u in U] for v in G]; p.add('sail', V, F, uv, None, 1., True)
        for j in range(n+1): v = j/n; r = .055 if j in (0, n) else .028; p.tube('oar', [pt(u, v)+(0, 0, -.045) for u in np.linspace(-.02, 1.02, 9)], r, 7, .8)
        for u in (0, .5, 1): p.tube('rope', [pt(u, v)+(0, 0, .012) for v in np.linspace(0, 1, 12)], .010, 5, cap=False)
        end = A3([-w0*.95-.3, y0-.9, .3])
        for j in range(0, n, 2): p.tube('rope', [pt(1.02, j/n), (pt(1.02, j/n)+end*2)/3+(-.35, 0, 0), end], .007, 4, cap=False)       # 아딧줄
        out.append(p)
    return out
RUD = A3([-11.32, 2.28, 0]); RDIR = unit(A3([.135, 1, 0]))
def rudder():
    """치(키). 고물비우의 여섯째 판 구멍에 꽂고, 위 끝의 창나무(손잡이)를 뒷벽의 틈으로 넣어 돌린다"""
    p = Part('Rudder'); a, b = -2.72, 2.02; P = [RDIR*t for t in np.linspace(a, b, 9)]; p.tube('wood2', P, np.interp(np.linspace(0, 1, 9), [0, .55, 1], [.075, .062, .070]), 14, .85); n = np.cross((0, 0, 1), RDIR); n = n if n[0] < 0 else -n
    for i in range(5):
        u0, u1 = .05+.20*i, .05+.20*(i+1)-.004; h0, h1 = -.72+.02*i-.05*i*(i > 2), -2.62-.05*(i % 2)
        p.sweep('wood', [[RDIR*h+n*u+(0, 0, z) for u, z in ((u0, .038-.004*i), (u1, .035-.004*i), (u1, -.035+.004*i), (u0, -.038+.004*i))] for h in np.linspace(h0, h1, 5)], tint(.7, .95))
    for h in (-.95, -1.65, -2.35): p.bar('wood2', RDIR*h-n*.02, RDIR*h+n*1.0, .115, .09, up=RDIR)
    t = RDIR*1.62; p.tube('wood2', [t+(-.18, 0, 0), t+(1.0, .02, 0), t+(2.55, .06, 0)], [.05, .048, .034], 10, .9); return p
ANCHOR = A3([12.72, 3.72, -1.95])
def anchor():
    """나무 닻. 갈고리 둘에 가로대를 지르고 돌을 묶었다. 원점은 닻줄을 매는 고리"""
    p = Part('Anchor'); p.tube('wood2', [(0, -.05, 0), (0, -1.3, 0), (0, -2.55, 0)], [.075, .085, .095], 12, .8)
    for s in (1, -1): a = np.linspace(0, 1, 9); P = [(s*(.98*sin(t*1.25)), -2.50+.98*(1-cos(t*1.25))+.10*t, 0) for t in a]; p.tube('wood2', P, np.interp(a, [0, 1], [.085, .045]), 10, .82); q, r = A3(P[-1]), unit(A3(P[-1])-A3(P[-2])); p.lathe('iron', q-r*.20, r, [(0, .050), (.18, .036), (.34, .003)], 10)
    p.tube('wood2', [(0, -.62, -1.0), (0, -.62, 0), (0, -.62, 1.0)], [.045, .062, .045], 10, .76)
    for y in (-.56, -.62, -.68): p.lathe('rope', (0, y-.02, 0), (0, 1, 0), [(0, .088), (.008, .105), (.032, .105), (.04, .088)], 12)
    for y in np.linspace(-2.44, -2.18, 5): p.lathe('rope', (0, y-.02, 0), (0, 1, 0), [(0, .092), (.008, .112), (.034, .112), (.042, .092)], 12)
    a = np.linspace(0, 2*pi, 15); p.tube('rope', [(.11*cos(t), .03+.11*sin(t), 0) for t in a], .022, 7, cap=False); return p
WIND = A3([10.55, 3.62, -.98])
def windlass():
    """닻줄을 감는 물레. 원점은 굴대의 가운데"""
    p = Part('Windlass'); p.tube('wood2', [(0, 0, -.62), (0, 0, 0), (0, 0, .62)], .058, 12, .85)
    for z in (-.42, .30):
        for i in range(4): a = i*pi/4; d = A3([cos(a), sin(a), 0])*.40; p.bar('wood2', -d+(0, 0, z), d+(0, 0, z), .055, .045, up=(0, 0, 1), col=.8)
        for i in range(8): a, b = i*pi/4, (i+1)*pi/4; p.bar('wood2', A3([cos(a)*.36, sin(a)*.36, z]), A3([cos(b)*.36, sin(b)*.36, z]), .06, .035, up=(cos(a+.39), sin(a+.39), 0), col=.82)
    for i in range(8): a = i*pi/4; p.bar('wood2', (cos(a)*.31, sin(a)*.31, -.44), (cos(a)*.31, sin(a)*.31, .32), .045, .045, up=(cos(a), sin(a), 0), col=.86)
    a = np.linspace(0, 2*pi*9, 9*14); p.tube('rope', np.c_[np.cos(a)*.355, np.sin(a)*.355, np.linspace(-.34, .22, len(a))], .026, 6); return p
def fixed():
    """붙박이 장비: 닻걸이, 물레 받침, 등걸이와 횃불 바구니, 북, 깃대 꽂이"""
    p = Part('Gear'); w = WIND
    for z in (-.72, .72): yb = float(deck(10.5)); p.bar('wood2', (w[0]-.28, yb, w[2]+z), (w[0], w[1]+.10, w[2]+z), .07, .09); p.bar('wood2', (w[0]+.28, yb, w[2]+z), (w[0], w[1]+.10, w[2]+z), .07, .09)
    a = ANCHOR; p.bar('wood2', (10.35, a[1]-.10, a[2]+.10), (a[0]+.12, a[1]+.10, a[2]), .13, .16, col=.85); p.lathe('wood2', (a[0], a[1]+.12, a[2]-.09), (0, 0, 1), [(0, .001), (0, .085), (.05, .06), (.13, .06), (.18, .085), (.18, .001)], 14)
    for q in (.16, -.02): p.box('wood2', a[0]-.02+q, a[0]+.05+q, a[1]+.02, a[1]+.27, a[2]-.13, a[2]+.13, col=.8)
    p.box('wood2', 11.30, 11.44, 2.95, a[1]-.02, a[2]-.02, a[2]+.12)
    for x, z in TORCH:      # 횃불: 쇠 바구니
        s = np.sign(z); y = float(eave(x)); q = A3([x, y+.72, z+s*.42]); p.tube('iron', [(x, y-.02, z), (x, y+.25, z+s*.22), q-(0, .22, 0)], .016, 7)
        for i in range(8): t = i*pi/4; p.tube('iron', [q+A3([.06*cos(t), -.20, .06*sin(t)]), q+A3([.115*cos(t), -.05, .115*sin(t)]), q+A3([.13*cos(t), .09, .13*sin(t)])], .006, 5)
        for h, r in ((-.05, .117), (.09, .132)): p.tube('iron', [q+A3([r*cos(t), h, r*sin(t)]) for t in np.linspace(0, 2*pi, 17)], .007, 5, cap=False)
        for i in range(5): t = i*1.26+.3; p.tube('char', [q+A3([.05*cos(t), -.17, .05*sin(t)]), q+A3([.03*cos(t+2), .10, .03*sin(t+2)])], .024, 6)
    x, y = DRUM[0], float(deck(DRUM[0]));      # 북
    p.lathe('drum', (x, y+.86, -.24), (0, 0, 1), [(0, .30), (.06, .345), (.16, .37), (.24, .378), (.32, .37), (.42, .345), (.48, .30)], 28)
    for z, d in ((-.24, -1), (.24, 1)): p.lathe('hide', (x, y+.86, z), (0, 0, d), [(0, .302), (.006, .29), (.010, .001)], 28)
    for d in (-1, 1): p.bar('wood2', (x+.42*d, y, -.22), (x+.30*d, y+.95, -.22), .055, .055); p.bar('wood2', (x+.42*d, y, .22), (x+.30*d, y+.95, .22), .055, .055)
    for z in (-.22, .22): p.bar('wood2', (x-.36, y+.45, z), (x+.36, y+.45, z), .05, .05)
    p.tube('wood2', [(-9.6, float(deck(-9.6)), 0), (-9.6, FLAGY+2.45, 0)], [.045, .024], 10, .85); p.lathe('iron', (-9.6, FLAGY+2.45, 0), (0, 1, 0), [(0, .03), (.05, .045), (.12, .02), (.30, .002)], 8); return p
def lamp():
    """종이 등. 원점은 등의 가운데. 덮개 밑에 끈으로 매단다"""
    p = Part('Lamp'); x = y = z = 0
    p.tube('rope', [(x, y+.16, z), (x, y+.75, z)], .005, 4)
    for h in (-.15, .15): p.box('wood2', x-.105, x+.105, y+h-.012, y+h+.012, z-.105, z+.105, col=.55)
    for i in (-1, 1):
        for j in (-1, 1): p.box('wood2', x+i*.095-.008, x+i*.095+.008, y-.15, y+.15, z+j*.095-.008, z+j*.095+.008, col=.55)
    for i in range(4): c, s = round(cos(i*pi/2)), round(sin(i*pi/2)); u = A3([s, 0, c])*.09; o = A3([x+c*.088, y, z-s*.088]); p.add('lantern', [o-u-(0, .14, 0), o+u-(0, .14, 0), o+u+(0, .14, 0), o-u+(0, .14, 0)], [[0, 1, 2, 3]], [(0, 0), (1, 0), (1, 1), (0, 1)])
    return p
TORCH = ((9.55, -2.95), (9.55, 2.95), (-10.2, -2.75), (-10.2, 2.75)); LAMPS = ((5.2, 4.62, 0), (1.35, 4.86, 0), (-3.1, 4.82, 0), (-7.0, 4.60, 0)); DRUM = (-6.95,); FLAGY = 5.15
def flags():
    """깃발. 통제영 귀선에는 '龜' 자 기를 꽂는다고 적혀 있다"""
    import bpy
    out = []
    for n in 'AB':
        p = Part('Flag_'+n); w, h = 1.55, 1.75; nx, ny = 14, 12; V = [(-w*i/nx-.03, h*j/ny, 0) for j in range(ny+1) for i in range(nx+1)]; U = [(i/nx, j/ny) for j in range(ny+1) for i in range(nx+1)]; F = [[j*(nx+1)+i, j*(nx+1)+i+1, (j+1)*(nx+1)+i+1, (j+1)*(nx+1)+i] for j in range(ny) for i in range(nx)]; edge = [(.30, .035, .025) if min(u, 1-u, v, 1-v) < .09 else ((.60, .52, .36) if n == 'B' else (.045, .085, .19)) for u, v in U]; p.add('flag', V, F, U, None, edge, True)
        if n == 'B':
            c = bpy.data.curves.new('t', 'FONT'); c.body = '龜'; c.resolution_u = 3; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q = np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3)[:, :2]; q = (q-(q.min(0)+q.max(0))/2)/np.ptp(q, 0).max()*1.12; T = []; me.calc_loop_triangles(); T = [list(t.vertices) for t in me.loop_triangles]; bpy.data.objects.remove(o)
            q = q.tolist(); done = []        # 깃발이 휘어도 글자가 천에 묻히지 않게 잘게 나눈다
            while T:
                t = T.pop(); e = [np.hypot(q[t[i]][0]-q[t[i-2]][0], q[t[i]][1]-q[t[i-2]][1]) for i in range(3)]; i = int(np.argmax(e))
                if e[i] < .09: done.append(t); continue
                a, b, c = t[i], t[i-2], t[i-1]; q.append([(q[a][0]+q[b][0])/2, (q[a][1]+q[b][1])/2]); m = len(q)-1; T += [[a, m, c], [m, b, c]]
            q = np.array(q); T = done
            for s in (1, -1): X = np.c_[-w/2-.03+q[:, 0]*s, h/2+q[:, 1], np.full(len(q), .011*s)]; p.add('flag', X, [t if s > 0 else t[::-1] for t in T], np.c_[-(X[:, 0]+.03)/w, X[:, 1]/h], None, (.016, .015, .015), True)
        out.append(p)
    return out
def stores():
    """포판 아래 스물네 칸: 두 칸은 철물, 세 칸은 화포와 활과 창검, 열아홉 칸은 쉬는 방"""
    p = Part('Stores'); y = .38
    def jar(x, z, r, h): p.lathe('clay', (x, y, z), (0, 1, 0), [(0, .001), (0, r*.55), (h*.35, r*.95), (h*.6, r), (h*.86, r*.72), (h*.92, r*.62), (h, r*.70), (h, r*.58), (h*.9, r*.5), (h*.7, .001)], 18, tint(.8, 1.1))
    def sack(x, z, h=0, a=0.): q = Part('t'); q.ball('straw', (0, 0, 0), (.36, .17, .22), 12, tint()); d = q.D['straw']; V = np.concatenate(d['V']); V = np.sign(V/(.36, .17, .22))*np.abs(V/(.36, .17, .22))**.7*(.36, .17, .22); c, s = cos(a), sin(a); p.add('straw', np.c_[V[:, 0]*c+V[:, 2]*s, V[:, 1], -V[:, 0]*s+V[:, 2]*c]+(x, y+.17+h, z), d['F'][0], d['U'][0]*3, None, tint(), True)
    def crate(x0, x1, z0, z1, h): p.box('wood', x0, x1, y, y+.03, z0, z1); [p.box('wood', x0, x1, y+.03+i*h/3, y+.03+(i+1)*h/3-.004, *sorted((z, z+d))) for i in range(3) for z, d in ((z0, .02), (z1, -.02))]; [p.box('wood', x, x+d, y+.03+i*h/3, y+.03+(i+1)*h/3-.004, z0+.02, z1-.02) for i in range(3) for x, d in ((x0, .02), (x1-.02, .02))]
    kinds = {(6, 1): 'iron', (6, -1): 'iron', (7, 1): 'gun', (7, -1): 'bow', (5, 1): 'spear'}
    for i in range(12):
        a, b = BEAMS[i]+.10, BEAMS[i+1]-.10
        for s in (1, -1):
            k = kinds.get((i, s), 'rest'); w = min(inner(a, .55), inner(b, .55))-.12; Z = lambda t: s*(.62+(w-.62)*t); hat = any(h[0]-.4 < (a+b)/2 < h[1]+.4 and h[2] == s for h in HATCH)
            if hat: continue
            if k == 'iron':
                crate(a+.1, a+.62, *sorted((Z(.45), Z(.95))), .32); [p.ball('iron', (a+.17+.095*u+.05*(l % 2), y+.10+.085*l, Z(.5)+s*(.06+.095*v+.05*(l % 2))), .048, 8, tint(.7, 1.1)) for l in range(3) for u in range(4) for v in range(5)]
                for j in range(3): p.tube('iron', [(b-.12-.07*j, y, Z(.4)), (b-.05-.07*j, y+1.2, Z(.45))], .016, 6)
                crate(b-.58, b-.08, *sorted((Z(.55), Z(.98))), .28)
            elif k == 'gun':
                for j in range(3): z = Z(.35+.26*j); p.lathe('bronze', (a+.12, y+.10, z), (1, 0, 0), [(0, .001), (0, .075), (.05, .08), (.06, .066), (.30, .064), (.31, .074), (.34, .074), (.35, .062), (.62, .060), (.63, .070), (.66, .070), (.67, .058), (.80, .070), (.80, .040), (.60, .001)], 16); p.box('wood2', a+.2, a+.26, y, y+.045, z-.1, z+.1); p.box('wood2', a+.68, a+.74, y, y+.045, z-.1, z+.1)
                for j in range(2): p.lathe('wood', (b-.24, y, Z(.35+.4*j)), (0, 1, 0), [(0, .001), (0, .17), (.05, .19), (.25, .20), (.44, .18), (.46, .18), (.46, .001)], 16)
            elif k == 'bow':
                for j in range(5): t = np.linspace(-1, 1, 9); p.tube('oar', [(a+.2+.14*j+.16*(1-q*q), y+.72+.55*q, Z(.93)) for q in t], .014, 6, .6); p.tube('rope', [(a+.2+.14*j, y+.17, Z(.93)), (a+.2+.14*j, y+1.27, Z(.93))], .003, 4)
                for j in range(3):
                    c = A3([a+.2+.42*j, y+.02, Z(.45)]); p.lathe('hide', c, (0, 1, 0), [(0, .001), (0, .10), (.52, .12), (.52, .10), (.2, .001)], 14, .7); [p.tube('oar', [c+A3([.05*cos(q*2.4), .1, .05*sin(q*2.4)]), c+A3([.09*cos(q*2.4), .88, .09*sin(q*2.4)])], .005, 4, .9) for q in range(9)]
            elif k == 'spear':
                for j in range(8): x = a+.12+.15*j; p.tube('oar', [(x, y, Z(.72)), (x+.02, y+1.45, Z(.93))], .014, 6, .8); q = A3([x+.02, y+1.45, Z(.93)]); p.add('iron', [q+(-.03, 0, 0), q+(.03, 0, 0), q+(0, .24, 0), q+(0, .02, .012), q+(0, .02, -.012)], [[0, 1, 3], [3, 1, 2], [0, 3, 2], [1, 0, 4], [1, 4, 2], [4, 0, 2]])
                p.box('wood2', a, b, y+1.05, y+1.11, *sorted((Z(.88), Z(.91))))
            else:
                n = 2 if i % 3 else 3
                for j in range(n): x = a+.05+(b-a)*(j+.5)/n; p.box('mat', x-.28, x+.28, y+.002, y+.018, *sorted((Z(.12), Z(.98))), col=tint(.8, 1.1)); p.box('cloth', x-.16, x+.16, y+.018, y+.10, *sorted((Z(.84), Z(.95))), col=A3([(.5, .48, .42), (.16, .19, .28), (.30, .16, .10)][(i+j) % 3]))
                if (i*2+(s > 0)) % 4 == 0: jar(b-.20, Z(.78), .19, .52); jar(b-.22, Z(.45), .15, .38)
                if (i*2+(s > 0)) % 5 == 1: [sack(a+.40, Z(.62), h, .2*h) for h in (0, .30)]
                if (i+(s > 0)) % 3 == 0: p.box('cloth', a+.10, a+.46, y+.03, y+.17, *sorted((Z(.3), Z(.52))), col=(.22, .10, .06))
    return p
def target():
    """시험 사격의 표적: 떼배 위에 세운 짚 과녁"""
    p = Part('Target')
    for i in range(9): p.tube('wood', [(-1.9, .05, -1.2+.3*i), (0, .05, -1.2+.3*i), (1.9, .05, -1.2+.3*i)], .145, 9, tint(.7, 1))
    for x in (-1.4, 1.4): p.bar('wood2', (x, .22, -1.4), (x, .22, 1.4), .12, .10)
    for z in (-.95, .95): p.bar('wood2', (0, .15, z), (0, 2.9, z), .10, .10); p.bar('wood2', (-1.2, .2, z), (0, 1.8, z), .07, .07)
    for i in range(5): p.tube('straw', [(.0, .60+.44*i, -1.15), (0, .60+.44*i, 0), (0, .60+.44*i, 1.15)], .215, 10, tint(.8, 1.1))
    for r, c, e in ((.80, (.62, .58, .48), 0), (.52, (.30, .06, .035), .004), (.24, (.62, .58, .48), .008)): a = np.linspace(0, 2*pi, 33)[:-1]; [p.add('flag', [(s*(.235+e), 1.48, 0)]+[(s*(.235+e), 1.48+r*cos(t), r*sin(t)*s) for t in a], [[0, 1+(i+1) % 32, 1+i] for i in range(32)], None, None, c) for s in (1, -1)]
    return p
def build(): return [cannon(n) for n in GUNS]+oar()+masts()+sails()+[rudder(), anchor(), windlass(), lamp(), fixed(), stores(), target()]+flags()
