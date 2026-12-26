"""역 광장과 그 둘레: 바닥, 강우규 의사 상(새 디자인), 둥근 유리 처마, 지하철 어귀, 버스환승센터, 택시 승차장, 서울스퀘어"""
import json, os
from kit import *
def paving():
    g = 'Plaza'; P = [(63.2, -13.5), (75, -13.5), (103, 14), (116, 0), (117, 60), (120, 105), (131, 150), (143, 178), (143, 214), (128, 252), (100, 268), (88, 262), (76, 250), (62, 250), (62.5, 212)]; part(g, 'Pave').add([(*p, 0) for p in P], tris(P)); part(g, 'Pave').add([(74.9, -13.4, 0), (122, -52, 0), (133, -36, 0), (116, 0, 0), (103, 14, 0)], [[0, 1, 2, 3, 4]]); part(g, 'Pave').sweep([(75, -13.5), (122, -52), (133, -36), (116, 0), (117, 60), (120, 105), (131, 150), (143, 178), (143, 214), (128, 252), (100, 268)][::-1], [(0, 0), (0, -.3)])
    for x, y0, y1 in ((96., 60, 215), (104., 20, 212)): part(g, 'Tactile').span(x-.15, x+.15, y0, y1, .0, .006)
    part(g, 'Granite').span(97.4, 98.0, 78, 184, .0, .008)
def statue():
    """저작권이 있는 동상의 자리에 두는 새 디자인. 갓을 쓴 어른이 바위에 걸터앉아 두 손으로 지팡이를 짚고 옛 역사의 문 쪽을 바라본다. 실제 동상(서서 폭탄을 쥔 모습)과 자세, 옷차림, 받침이 모두 다르다"""
    g = 'Plaza'; c = (101.5, 86.); a = 1.75; C, S = cos(a), sin(a); z = .92; k = 1.62; b = part(g, 'Granite')
    b.prism([(c[0]+1.95*cos(t+pi/8), c[1]+1.95*sin(t+pi/8)) for t in np.arange(8)*pi/4], 0, .22); b.prism([(c[0]+1.6*cos(t+pi/8), c[1]+1.6*sin(t+pi/8)) for t in np.arange(8)*pi/4], .22, z)
    W = lambda x, y, h: (c[0]+(x*C-y*S)*k, c[1]+(x*S+y*C)*k, z+h*k); B = part(g, 'Bronze', True)
    def blob(m, p, r, n=18, q=11, t=0.):      # 타원 덩어리. t: 앞으로 숙인 각
        def at(x, y, h): return W(p[0]+x*cos(t)+h*sin(t), p[1]+y, p[2]+h*cos(t)-x*sin(t))
        m.grid([[at(r[0]*sin(pi*v/q)*cos(2*pi*u/n), r[1]*sin(pi*v/q)*sin(2*pi*u/n), -r[2]*cos(pi*v/q)) for v in range(q+1)] for u in range(n+1)])
    def limb(m, P, w): [m.beam(W(*p), W(*q), v*k, sides=16, w1=u*k) for p, q, v, u in zip(P, P[1:], w, w[1:])]; [blob(m, p, (v*.5,)*3, 14, 9) for p, v in zip(P, w)]
    def rings(m, R, n=54, f0=11): m.grid([[W(x+rx*cos(2*pi*u/n)*(1+f*sin(f0*2*pi*u/n)), ry*sin(2*pi*u/n)*(1+f*sin(f0*2*pi*u/n)), h) for x, h, rx, ry, f in R] for u in range(n+1)])
    R = np.random.default_rng(5); n = 13; P = [[W(-.17+(.50+.09*R.random())*w*cos(2*pi*u/n), (.52+.09*R.random())*w*sin(2*pi*u/n), h) for h, w in ((0, 1.16), (.16, 1.12), (.36, .96), (.47, .72), (.50, 0))] for u in range(n)]; part(g, 'Granite').grid(P+[P[0]])      # 바위
    # 덩어리를 겹쳐 놓고 한 살로 녹여 붙인다(복셀 리메시). 옷 주름은 그 앞에 새긴다
    M = Part('tmp', 'Bronze', g, True); rings(M, [(.17, .0, 0, 0, 0), (.17, .0, .47, .38, .055), (.15, .22, .45, .37, .045), (.13, .42, .43, .36, .03), (.07, .55, .39, .33, .015), (-.02, .66, .27, .26, .02), (-.05, .82, .20, .235, .02), (-.05, 1.00, .185, .25, .01), (-.04, 1.12, .155, .225, 0), (-.03, 1.19, .10, .13, 0), (-.02, 1.23, .0, .0, 0)])
    for s in (-1, 1):
        limb(M, [(.02, s*.13, .53), (.44, s*.18, .53)], (.25, .235)); blob(M, (.62, s*.15, .035), (.13, .055, .055)); limb(M, [(-.045, s*.21, 1.08), (.06, s*.30, .87)], (.17, .185)); limb(M, [(.06, s*.30, .87), (.38, s*.115, .83)], (.185, .215)); limb(M, [(.36, s*.12, .845), (.46, s*.035, .85+.03*s)], (.09, .075))
        M.beam(W(.30, s*.17, .74), W(.40, s*.12, .60), .15*k, .03*k, w1=.06*k); limb(M, [(.115, s*.03, 1.10), (.155, s*.055, .72)], (.034, .040)); blob(M, (.012, s*.082, 1.385), (.018, .012, .032), 10, 7)
    limb(M, [(-.03, 0, 1.18), (.0, 0, 1.30)], (.135, .115)); blob(M, (.005, 0, 1.395), (.104, .091, .126), 24, 15); blob(M, (.093, 0, 1.385), (.014, .013, .026), 10, 7); blob(M, (.074, 0, 1.418), (.022, .055, .010), 12, 7); blob(M, (.075, 0, 1.275), (.028, .036, .085), 12, 9, -.12); blob(M, (.088, 0, 1.345), (.018, .040, .010), 12, 7)
    o = bpy.data.objects.new('tmp', M.mesh()); bpy.context.scene.collection.objects.link(o); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = .026; t = o.modifiers.new('s', 'SMOOTH'); t.iterations = 3; t.factor = .5; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .09; bpy.context.view_layer.update(); me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); B.add([tuple(v.co) for v in me.vertices], [list(q.vertices) for q in me.polygons]); print('동상 삼각형', len(me.polygons)); bpy.data.objects.remove(o)
    B.beam(W(.485, 0, 0), W(.475, 0, 1.0), .036*k, sides=10); blob(B, (.475, 0, 1.01), (.036, .030, .03), 12, 8)
    G = part(g, 'Bronze', True); G.grid([[W(r*cos(2*pi*u/28), r*sin(2*pi*u/28), h) for r, h in ((.0, 1.455), (.245, 1.448), (.25, 1.456), (.092, 1.468), (.078, 1.62), (.0, 1.628))] for u in range(29)])
    block([(c[0]+2*cos(t), c[1]+2*sin(t)) for t in np.arange(12)*pi/6], -.5, 3); n_ = 1.6*cos(pi/8); F = Face(g, (c[0]+n_, c[1]-.62), pi/2); F.box('PanelDark', .06, 1.18, .30, .84, -.02, .03); F.text('Letter', '강우규 의사', .62, .65, .155, .034); F.text('Letter', '1855-1920', .62, .44, .11, .034)
def canopy(c=(87., 40.), r=11.5):
    g = 'Plaza'; K = part(g, 'Paint'); z = 5.2; part(g, 'GlassRoof', True).lathe([(r, z), (r*.6, z+.75), (.6, z+1.1)], 36, (*c, 0)); part(g, 'GlassRoof', True).lathe([(.6, z+1.08), (r*.6, z+.73), (r, z-.02)], 36, (*c, 0)); [K.line([(c[0]+q*cos(t), c[1]+q*sin(t), h-.05) for q, h in ((r, z), (r*.6, z+.75), (.6, z+1.1))], .10, .16) for t in np.arange(24)*pi/12]; [K.line([(c[0]+q*cos(t), c[1]+q*sin(t), h-.05) for t in np.linspace(0, 2*pi, 37)], .12, .18) for q, h in ((r, z), (r*.6, z+.75), (r*.28, z+.95))]
    for t in np.arange(6)*pi/3+.26: p = (c[0]+r*.72*cos(t), c[1]+r*.72*sin(t)); part(g, 'Paint', True).beam((*p, 0), (*p, 3.6), .26, sides=12, caps=False); [K.beam((*p, 3.6), (c[0]+q*cos(t+d), c[1]+q*sin(t+d), h), .10, sides=6, caps=False) for q, d, h in ((r*.95, .12, z), (r*.95, -.12, z), (r*.5, .12, z+.8), (r*.5, -.12, z+.8))]; block([(p[0]+.3*cos(a), p[1]+.3*sin(a)) for a in np.arange(4)*pi/2], -.5, 3)
    subway(g, (c[0]+2, c[1]-1), .45)
def subway(g, o, a, n='지하철 1·4호선'):
    """지하철로 내려가는 계단 어귀. 여덟 계단 뒤는 어둡게 막았다"""
    f, l = np.array([cos(a), sin(a)]), np.array([-sin(a), cos(a)]); o = np.array(o, float); q = lambda x, y: o+f*x+l*y; w = 2.1
    for s in (-1, 1): F = Face.of(g, q(-1, s*w), q(7.5, s*w)); F.box('Granite', 0, 8.5, 0, 1.0, -.14, .14); F.sheet('GlassClear', rect(0, 8.5, 1.0, 2.3)); [F.box('Steel', b-.04, b+.04, 1., 2.7, -.04, .04) for b in (0, 2.8, 5.6, 8.5)]; block([q(-1, s*w), q(7.5, s*w)], -.5, 2.6, False)
    F = Face.of(g, q(7.5, -w), q(7.5, w)); F.box('Granite', 0, 2*w, 0, 2.6, -.1, .1); part(g, 'Rubber').add([(*q(-1, -w), .012), (*q(7.5, -w), .012), (*q(7.5, w), .012), (*q(-1, w), .012)], [[0, 1, 2, 3]]); P = part(g, 'Pave'); [P.add([(*q(-1+.42*i, -w), .02), (*q(-1+.42*i+.2, -w), .02), (*q(-1+.42*i+.2, w), .02), (*q(-1+.42*i, w), .02)], [[0, 1, 2, 3]]) for i in range(7)]; part(g, 'GlassRoof').add([(*q(-1.6, -w-.3), 2.95), (*q(8, -w-.3), 2.65), (*q(8, w+.3), 2.65), (*q(-1.6, w+.3), 2.95)], [[0, 1, 2, 3], [3, 2, 1, 0]]); block([q(-.9, -w), q(-.9, w)], -.5, 2, False)
    F = Face.of(g, q(-1.6, w), q(-1.6, -w)); F.box('Navy', .2, 2*w-.2, 2.5, 3.0, -.1, .06); F.text('Letter', n, w, 2.75, .30, .07)
def bus():
    """버스환승센터: 긴 섬 셋과 유리 지붕, 차례 번호"""
    g = 'Plaza'; I = [(160.2, 167.4, 0, 148), (174.6, 189.6, -4, 146), (196.6, 201.4, 0, 142)]
    for x0, x1, y0, y1 in I: r = min(2.6, (x1-x0)/2-.1); c = [(x0+r, y0+r, pi, 1.5*pi), (x1-r, y0+r, 1.5*pi, 2*pi), (x1-r, y1-r, 0, .5*pi), (x0+r, y1-r, .5*pi, pi)]; P = [(a+r*cos(t), b+r*sin(t)) for a, b, t0, t1 in c for t in np.linspace(t0, t1, 6)]; part(g, 'Pave').prism(P, -.2, .02, bottom=False); part(g, 'Granite').sweep(P+[P[0]], [(-.0, .021), (-.16, .021)][::-1]); floor(P, .02); [part(g, 'Tactile').span(*sorted((x, x+.3)), y0+4, y1-4, .02, .026) for x in ((x1-1.1,) if x0 < 170 else (x0+.8, x1-1.1) if x0 < 190 else (x0+.8,))]
    def shelter(p):      # 길이 12m. x가 긴 쪽, +y가 차를 타는 쪽
        K, G = p('Paint'), p('GlassClear'); K.span(-6, 6, -.55, 1.75, 2.72, 2.84, skip='tb') ; p('GlassRoof').add([(-6, -.55, 2.83), (6, -.55, 2.83), (6, 1.75, 2.95), (-6, 1.75, 2.95)], [[0, 1, 2, 3], [3, 2, 1, 0]]); [K.beam((x, -.35, 0), (x, -.35, 2.75), .12) for x in (-5.4, -1.8, 1.8, 5.4)]; [K.beam((x, -.35, 2.70), (x, 1.75, 2.85), .08, .14) for x in (-5.4, -1.8, 1.8, 5.4)]; [G.add([(x, -.35, .3), (x+3.4, -.35, .3), (x+3.4, -.35, 2.3), (x, -.35, 2.3)], [[0, 1, 2, 3], [3, 2, 1, 0]]) for x in (-5.3, -1.7, 1.9)]
        p('Wood').span(-4.9, -2.3, .0, .42, .40, .46); p('Wood').span(2.3, 4.9, .0, .42, .40, .46); [p('Steel').span(x-.03, x+.03, .02, .4, 0, .4) for x in (-4.7, -2.5, 2.5, 4.7)]; [p('Tube').span(x-1.2, x+1.2, .55, .68, 2.66, 2.72) for x in (-3.6, 0, 3.6)]; p('Screen').span(-.95, .95, -.30, -.18, 1.75, 2.35); p('PaneIn').span(5.5, 5.62, -.2, 1.0, .4, 2.1)
    sp = [((x, y, .02), a, 1) for x, a in ((165.4, -pi/2), (177.0, pi/2), (187.2, -pi/2), (198.7, pi/2)) for y in np.arange(20, 140, 24.)]; stamp('Shelter', shelter, g, sp); [block([(x-.2, y-5.5), (x+.2, y-5.5), (x+.2, y+5.5), (x-.2, y+5.5)], -.5, 2.6) for (x, y, _), a, k in [((q[0][0]-(.35 if q[1] < 0 else -.35), q[0][1], 0), 0, 0) for q in sp]]
    for i, ((x, y, _), a, k) in enumerate(sp):
        e = 1 if a < 0 else -1; q = (x+e*1.2, y+7.2); part(g, 'Steel').beam((*q, 0), (*q, 3.4), .10); part(g, 'Blue').box((*q, 3.1), (.12, .9, .8)); [Face(g, (q[0]+s*.07, q[1]-s*.4), s*pi/2).text('Letter', str(i+1), .4, 3.1, .55, .0) for s in (-1, 1)]; block([(q[0]-.1, q[1]), (q[0]+.1, q[1])], -.5, 3, False)
        STOPS.append([round(x+e*1.4, 2), round(y, 2), e])
    subway(g, (182., -1.), pi/2)
STOPS = []
def taxi():
    g = 'Plaza'; K = part(g, 'Paint')
    for y in (30., 46., 62.): x = 114.6; part(g, 'GlassRoof').add([(x-1.6, y-6, 2.9), (x+1.4, y-6, 2.75), (x+1.4, y+6, 2.75), (x-1.6, y+6, 2.9)], [[0, 1, 2, 3], [3, 2, 1, 0]]); [K.beam((x-1.2, y+d, 0), (x-1.2, y+d, 2.85), .11) for d in (-5, 0, 5)]; [K.beam((x-1.6, y+d, 2.84), (x+1.4, y+d, 2.70), .07, .12) for d in (-5, 0, 5)]; part(g, 'GlassClear').add([(x-1.2, y-5, .3), (x-1.2, y+5, .3), (x-1.2, y+5, 2.2), (x-1.2, y-5, 2.2)], [[0, 1, 2, 3]]); block([(x-1.2, y-5), (x-1.2, y+5)], -.5, 2.5, False)
    F = Face(g, (115.9, 66.5), pi/2); part(g, 'Steel').beam((115.8, 69.6, 0), (115.8, 69.6, 3.6), .12); part(g, 'Navy').box((115.8, 69.6, 3.3), (.14, 2.4, .7)); [Face(g, (115.8+s*.08, 69.6-s*1.2), s*pi/2).text('Letter', '택시 타는 곳', 1.2, 3.3, .34, .0) for s in (-1, 1)]
    # 광장의 긴 돌의자와 화분, 낮은 파출소
    for y in (60, 72, 100, 112, 150, 162): part(g, 'Granite').box((108.6, y, .24), (.6, 4.6, .46)); block([(108.3, y-2.3), (108.9, y-2.3), (108.9, y+2.3), (108.3, y+2.3)], -.5, .8); SIT.append([108.6, y]); 
    P = [(110.5, 192), (129, 195), (124, 211), (108.5, 213)]; part(g, 'Panel').prism(P, 0, 4.2); block(P, -1, 5)
    for p, q in zip(P, P[1:]+P[:1]): F = Face.of(g, p, q); L = hypot(q[0]-p[0], q[1]-p[1]); F.sheet('PaneIn', rect(1, L-1, .5, 2.9), d=.03); F.box('Paint', 0, L, 3.9, 4.5, -.2, .5); [F.box('Paint', a-.05, a+.05, .4, 3., 0, .09) for a in np.arange(1, L-.9, 2.)]
SIT = []
def square():
    """서울스퀘어: 밤빛 화강석 격자의 큰 네모 건물. 서쪽 벽의 영상은 화면에서 직접 만든 무늬로 튼다"""
    g = 'Tower'; P = [(229.4, 38.8), (304.7, 39.7), (304.5, 45.1), (307.1, 47.0), (309.0, 51.7), (309.7, 69.9), (308.8, 72.8), (306.3, 76.8), (308.4, 80.1), (309.2, 83.8), (309.4, 101.6), (307.3, 106.1), (303.9, 108.4), (303.9, 132.5), (291.4, 145.8), (236.3, 145.0), (228.3, 137.8)]; H = 91.; T = part(g, 'Tower'); G = part(g, 'Glass'); Q = P[:1]+[(228.3, 137.8), (236.3, 145.)]
    q = np.array(P); c = q.mean(0); I = [tuple(p+(c-p)/np.linalg.norm(c-p)*.45) for p in q]; G.prism(I, 0, H-.5, top=False); T.prism(P, H-2.4, H); T.prism(P, 11.6, 13.2); T.prism([tuple(p+(c-p)/np.linalg.norm(c-p)*7) for p in q], H, H+8.5); nf = 21; fh = (H-2.4-13.2)/nf
    for p, r in zip(P, P[1:]+P[:1]):
        F = Face.of(g, p, r); L = hypot(r[0]-p[0], r[1]-p[1]); n = max(1, round(L/3.05)); w = L/n
        for i in range(n+1): F.box('Tower', max(0, i*w-.62), min(L, i*w+.62), 13.2, H-2.4, -.45, .32)
        for j in range(1, nf): z = 13.2+fh*j; F.box('Tower', 0, L, z-.75, z+.35, -.45, .12)
        m = max(1, round(L/9.2)); [F.box('Tower', max(0, i*L/m-.9), min(L, i*L/m+.9), 0, 11.6, -.4, .35) for i in range(m+1)]; F.box('Panel', 0, L, 5.4, 5.9, -.3, .2); F.box('Tower', 0, L, 0, .7, -.4, .2)
    block(P, -1, 95); F = Face(g, (228.3, 137.8), -pi/2); F.box('Panel', 40, 60, 5., 5.5, 0, 6.); [F.box('Tower', a-.5, a+.5, 0, 5, 5, 6) for a in (41, 59)]; [block([F.P(a-.5, 0, 5), F.P(a+.5, 0, 5), F.P(a+.5, 0, 6), F.P(a-.5, 0, 6)], -1, 5) for a in (41, 59)]
def build():
    paving(); statue(); canopy(); subway('Plaza', (110., 134.), pi/2); bus(); taxi(); square(); return dict(stops=STOPS, bench=SIT)
