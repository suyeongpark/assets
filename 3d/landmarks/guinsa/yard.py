"""마당의 것: 탑, 사리탑, 석등, 비석, 장독, 바위, 등기둥, 볼라드. 탑과 돌 조각은 자리와 크기만 맞추고 새로 디자인했다"""
from halls import *
def lotus(g, z, r, h, n=16, m='Stone', at=(0, 0), up=True):      # 연꽃잎을 두른 받침
    g.lathe([(r*.72, z), (r*.95, z+h*.45), (r, z+h), (0, z+h)] if up else [(r, z), (r*.95, z+h*.5), (r*.72, z+h)], 24, at, m=m)
    for i in range(n): a = i/n*2*pi; c, s = cos(a), sin(a); p = [(.80, 0, .0), (.93, .11, .3), (1.0, 0, .98), (.93, -.11, .3), (1.05, 0, .42)]; V = [(at[0]+r*(x*c-y*s*1.), at[1]+r*(x*s+y*c), z+(t if up else 1-t)*h) for x, y, t in p]; g.stone(m, V, [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]] if up else [[1, 0, 4], [2, 1, 4], [3, 2, 4], [0, 3, 4]])
def block(g, z, a, h, m='Stone', b=None): g.box((-a, -(b or a), z), (a, b or a, z+h), m=m)
def eaves(g, z, a, b, h, lift=.16, m='Stone'):      # 옥개석: 받침은 평평하고 네 귀가 살짝 들린 돌지붕
    n = 6; V, F = [], []
    for k in range(4):
        c, s = cos(k*pi/2), sin(k*pi/2); T = lambda x, y, t: (x*c-y*s, x*s+y*c, t); i0 = len(V)
        for i in range(n+1): u = -1+2*i/n; e = lift*abs(u)**3; V += [T(u*a, a, z+e), T(u*a, a, z+.14+e), T(u*(a*.45+b*.55), a*.45+b*.55, z+.14+h*.42+e*.3), T(u*b, b, z+h)]
        F += [[i0+i*4+j, i0+i*4+4+j, i0+i*4+5+j, i0+i*4+1+j][::-1] for i in range(n) for j in range(3)]
        V += [T(0, 0, z)]; F += [[len(V)-1, i0+i*4, i0+i*4+4][::-1] for i in range(n)]
    g.stone(m, V, F)
def pagoda(S, p):      # 대법당 앞 삼층석탑: 연꽃 받침 위의 세 층(새 디자인)
    c = S.chunk('pagoda', p['x'], p['y'], p['z']-Z0, 0); c['r'] = 8; g = c['body']; block(g, -.4, 3.4, .75); block(g, .35, 2.9, .3); lotus(g, .65, 2.1, .6, 20, up=False); block(g, 1.25, 1.35, 1.35); [g.box((x-.1, y-.1, 1.25), (x+.1, y+.1, 2.6), m='Stone') for x in (-1.3, 1.3) for y in (-1.3, 1.3)]; lotus(g, 2.6, 2.0, .55, 20); z = 3.15; a = 1.25
    for i, h in enumerate((2.0, 1.25, 1.1)):
        block(g, z, a, h); [g.box((x-.09, y-.09, z), (x+.09, y+.09, z+h), m='Stone') for x in (-a, a) for y in (-a, a)]
        for k in range(4): co, si = cos(k*pi/2), sin(k*pi/2); R_ = [(x*co-(a+.03)*si, x*si+(a+.03)*co, z+h*t) for x, t in ((.42, .12), (-.42, .12), (-.42, .8), (.42, .8))]; g.quad('Stone', R_, [(.3, .1), (.1, .1), (.1, .3), (.3, .3)]); g.lathe([(.0, 0), (.0, 0)], 3) if 0 else None
        z += h; [block(g, z+j*.09, a+.16+j*.13, .09) for j in range(4)]; z += .36; eaves(g, z, a+1.0, a*.62, .85-.08*i, .22); z += .85-.08*i; a *= .80
    g.box((-.42, -.42, z), (.42, .42, z+.35), m='Stone'); g.lathe([(.36, z+.35), (.46, z+.55), (.30, z+.75)], 12, m='Stone'); lotus(g, z+.75, .55, .25, 10); g.tube([(0, 0, z+1), (0, 0, z+3.1)], [.07, .03], 6, 'brass'); [g.lathe([(.10, z+1.15+i*.3), (.36-.045*i, z+1.2+i*.3), (.34-.045*i, z+1.27+i*.3), (.08, z+1.28+i*.3)], 12, col='brass') for i in range(5)]; g.lathe([(0, z+2.75), (.15, z+2.88), (.13, z+3.02), (0, z+3.2)], 8, col='gold')
    for a in range(12): t = (a+.5)/12*2*pi; g.box((3.9*cos(t)-.12, 3.9*sin(t)-.12, -.2), (3.9*cos(t)+.12, 3.9*sin(t)+.12, .9), m='Stone', skip='-z'); q = (a+1.5)/12*2*pi; g.tube([(3.9*cos(t), 3.9*sin(t), .72), (3.9*cos(q), 3.9*sin(q), .72)], .06, 6, m='Stone')
    S.solid.append(('pagoda', 3.4, 3.4, -1, 14)); return c
def small_pagoda(S, p, z):      # 옥상 마당의 작은 탑: 여섯모 다섯 층(새 디자인)
    c = S.chunk('pagoda2', p['x'], p['y'], z, .3); c['r'] = 4; g = c['body']; g.lathe([(1.5, 0), (1.5, .35), (1.25, .35), (1.25, .6)], 6, m='Stone', smooth=False); lotus(g, .6, 1.1, .35, 12); q = .95; a = .72
    for i in range(5): g.lathe([(a*.82, q), (a*.82, q+.62)], 6, m='Stone', smooth=False); g.lathe([(a*.82, q+.62), (a*1.55, q+.70), (a*1.62, q+.80), (a*.8, q+1.02)], 6, m='Stone', smooth=False); q += 1.0; a *= .86
    g.lathe([(.12, q), (.26, q+.2), (.10, q+.45), (.18, q+.6), (0, q+.95)], 8, col='brass'); return c
def stupa(S, p):      # 사리탑: 연꽃 받침 위의 흰 돔(새 디자인)
    c = S.chunk('stupa', p['x'], p['y'], 516-Z0, 0); c['r'] = 7; g = c['body']; g.lathe([(3.1, -.5), (3.1, .3), (2.75, .3), (2.75, .62)], 8, m='Stone', smooth=False); [g.box((2.95*cos(t)-.1, 2.95*sin(t)-.1, .3), (2.95*cos(t)+.1, 2.95*sin(t)+.1, 1.1), m='Stone') for t in np.arange(8)*pi/4+pi/8]
    lotus(g, .62, 2.1, .6, 18, up=False); g.lathe([(1.55, 1.2), (1.5, 1.6)], 16, m='Stone'); lotus(g, 1.6, 2.0, .55, 18); g.lathe([(1.72, 2.15), (1.80, 2.7), (1.70, 3.3), (1.35, 3.95), (.80, 4.35), (.45, 4.5), (.45, 4.9), (.62, 4.95), (.62, 5.1), (.2, 5.15)], 22, m='Stone'); g.tube([(0, 0, 5.1), (0, 0, 7.2)], [.12, .04], 7, 'gold'); [g.lathe([(.1, 5.3+i*.26), (.46-.05*i, 5.35+i*.26), (.44-.05*i, 5.43+i*.26), (.1, 5.45+i*.26)], 14, col='gold') for i in range(6)]; g.lathe([(0, 6.95), (.17, 7.1), (0, 7.35)], 8, col='gold'); S.solid.append(('stupa', 2.9, 2.9, -1, 7)); return c
def seokdeung():      # 석등: 연꽃 받침, 여덟모 화사석
    g = Geo(); g.lathe([(.62, -.2), (.62, .18)], 8, m='Stone', smooth=False); lotus(g, .18, .52, .24, 8, up=False); g.lathe([(.20, .42), (.17, 1.0), (.20, 1.62)], 8, m='Stone', smooth=False); lotus(g, 1.62, .50, .22, 8); g.lathe([(.32, 1.84), (.32, 2.36)], 8, m='Stone', smooth=False); g.lathe([(.32, 2.36), (.66, 2.40), (.70, 2.48), (.34, 2.72), (.12, 2.80), (.17, 2.94), (0, 3.12)], 8, m='Stone', smooth=False)
    for i in range(4): a = i*pi/2; c, s = cos(a), sin(a); o = .32*cos(pi/8)+.012 if 0 else .325; g.add('Lamp', [(x*c-o*s, x*s+o*c, z) for x, z in ((.085, 1.94), (-.085, 1.94), (-.085, 2.27), (.085, 2.27))], [[0, 1, 2, 3]], uvc('cream'))
    return g
def stele(h=3.0):      # 비석: 거북 대신 연꽃 받침, 구름 지붕(새 디자인). 글자는 새기지 않는다
    g = Geo(); g.box((-.85, -.55, -.3), (.85, .55, .35), m='Stone', skip='-z'); g.box((-.70, -.42, .35), (.70, .42, .55), m='Stone'); g.box((-.52, -.17, .55), (.52, .17, .55+h), m='Stone'); g.quad('Deco', [(.42, .175, .8), (-.42, .175, .8), (-.42, .175, .3+h), (.42, .175, .3+h)], uvr('photo')); z = .55+h; V = [(x, y, z+t) for y in (-.32, .32) for x, t in ((-.78, 0), (.78, 0), (.78, .16), (.3, .42), (0, .52), (-.3, .42), (-.78, .16))]; g.stone('Stone', V, [[0, 1, 2, 3, 4, 5, 6], [13, 12, 11, 10, 9, 8, 7]]+[[(i+1) % 7, i, i+7, (i+1) % 7+7] for i in range(7)]); return g
JAR = (54, 38, 32)
def jar(hi=True):      # 장독: 배가 부른 옹기와 뚜껑
    g = Geo(); k = 12 if hi else 7; g.lathe([(.24, 0), (.40, .26), (.44, .52), (.36, .82), (.30, .88)], k, col='brown'); g.lathe([(.40, .87), (.41, .93), (.20, 1.02), (.06, 1.05), (.05, 1.10), (0, 1.11)], k, col='iron'); return g
def rock(seed, n=9):      # 계곡의 둥근 바위
    r = np.random.default_rng(seed); g = Geo(); ph = r.random(4)*6; prof = [(0.05, -.42), (.62, -.36), (1, -.05), (.92, .28), (.55, .52), (.0, .60)]; V = []
    for q, z in prof: V += [(q*cos(a)*(1+.20*sin(2*a+ph[0])+.12*sin(3*a+ph[1])), q*sin(a)*.86*(1+.16*sin(2*a+ph[2])), z*(1+.22*sin(a+ph[3]))) for a in np.arange(n)/n*2*pi]
    F = [[i*n+j, i*n+(j+1) % n, i*n+n+(j+1) % n, i*n+n+j] for i in range(5) for j in range(n)]; g.add('Rock', V, F, [[(V[q][0]*.4+V[q][1]*.2, V[q][2]*.4+V[q][1]*.2) for q in f] for f in F], True); return g
def lamppost():      # 길가 등: 연꽃 봉오리 모양 등갓
    g = Geo(); g.lathe([(.16, 0), (.14, .25), (.06, .32), (.055, 3.3)], 8, col='iron'); g.lathe([(.06, 3.3), (.17, 3.42), (.10, 3.46)], 8, col='brass'); g.lathe([(.10, 3.46), (.21, 3.62), (.20, 3.82), (.07, 4.02), (0, 4.10)], 10, col='cream', m='Lamp'); return g
def bollard(): g = Geo(); [g.lathe([(.11, z), (.11, z+.2)], 8, col=c) for z, c in ((0, 'black'), (.2, 'ochre'), (.4, 'black'), (.6, 'ochre'))]; g.lathe([(.11, .8), (.05, .87), (0, .88)], 8, col='black'); return g
def kkotdam():      # 꽃담 한 칸(2m): 벽돌 담장과 기와 얹은 머리
    g = Geo(); w = 2.; 
    for y, o in ((.17, 1), (-.17, -1)): P = [(w, y, 0), (0, y, 0), (0, y, 1.15), (w, y, 1.15)][::o]; g.quad('Deco', P, uvr('kkot') if o > 0 else uvr('kkot')[::-1]); Q = [(w, y, -1), (0, y, -1), (0, y, 0), (w, y, 0)][::o]; g.stone('Block', Q, [[0, 1, 2, 3]])
    g.c('tile', [(0, -.40, 1.13), (w, -.40, 1.13), (w, 0, 1.46), (0, 0, 1.46), (0, .40, 1.13), (w, .40, 1.13)], [[0, 1, 2, 3], [3, 2, 5, 4], [1, 0, 4, 5]]); [g.tube([(x, -.40, 1.17), (x, 0, 1.49), (x, .40, 1.17)], .055, 5, 'tile') for x in (.17, .5, .83, 1.17, 1.5, 1.83)]; g.box((0, -.09, 1.44), (w, .09, 1.62), 'tiled', '-z'); return g
def library(): return dict(railr=(rail_red(1), rail_red(0)), railw=(rail_stone(1), rail_stone(0)), **{f'bk{n}{k}': (bracket(l, n, th=t), bracket_lo(l, n, th=t)) for n, k, l, t in ((0, '', 'gray', .22), (1, '', 'gray', .27), (2, '', 'gray', .32), (3, '', 'gray', .34), (2, 'g', 'gold', .32))}, jar=(jar(), jar(False)), lantern=(lantern(), None), seokdeung=(seokdeung(), None), stele=(stele(), None), lamp=(lamppost(), None), bollard=(bollard(), None), dam=(kkotdam(), None), **{f'rock{i}': (rock(i), None) for i in range(4)})
