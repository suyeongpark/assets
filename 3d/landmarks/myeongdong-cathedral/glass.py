"""색유리 그림 한 장(2048 x 2048)에 모든 창을 그린다. 성당의 실제 유리는 보지 않고 새로 디자인했다: 고딕풍의 되풀이 무늬와, 둥근 메달 안의 단순한 인물.
색마다 유리의 짙고 옅음과 붓 자국을 넣고, 조각 사이는 납줄로 잇는다"""
from math import cos, pi, sin
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N = 2048
# 이름: (첫 칸의 왼쪽 위, 칸의 크기, 칸 수, 옆 칸까지의 간격)
SLOT = dict(apse=((4, 4), (128, 1016), 5, 134), transept=((676, 4), (142, 1016), 6, 148), tower=((1568, 4), (128, 1016), 2, 134), aisle=((4, 1028), (134, 700), 10, 140), clere=((1408, 1028), (134, 470), 4, 140), disc=((4, 1736), (300, 300), 6, 306))
def box(kind, i): (x, y), (w, h), n, st = SLOT[kind]; x += st*(i % n); return x, y, w, h
def cell(kind, k):
    """창의 조각마다 그림의 자리를 주는 함수. c < 10: 몇째 뾰족창, 10부터: 둥근 창"""
    def uv(c, a, b):
        if kind == 'aisle': q = box('aisle', (k*2+c) % 10) if c < 10 else box('disc', k % 2)
        elif kind == 'clere': q = box('clere', (k*2+c) % 4) if c < 10 else box('disc', 2)
        elif kind == 'transept': q = box('transept', k*3+c) if c < 10 else box('disc', 3 if c < 12 else 4)
        elif kind == 'tower': q = box('tower', c) if c < 10 else box('disc', 2)
        elif kind == 'apse': q = box('apse', k)
        else: q = box('disc', 5)
        x, y, w, h = q; return ((x+a*w)/N, 1-(y+(1-b)*h)/N)
    return uv
RUBY, BLUE, DEEP, GOLD, GREEN, VIOLET, PALE, ROSE, SKY, AMBER, WHITE = (176, 18, 26), (24, 62, 178), (14, 30, 112), (236, 170, 34), (24, 120, 62), (104, 34, 132), (226, 222, 196), (214, 92, 104), (88, 150, 214), (214, 106, 22), (246, 240, 220)
def paint():
    S = 2; im = Image.new('RGB', (N*S, N*S), (10, 10, 12)); D = ImageDraw.Draw(im); LEAD = (9, 9, 11); r = np.random.default_rng(5)
    def tone(c, k=.16): t = 1+(r.random()-.5)*2*k; return tuple(int(max(0, min(255, v*t+(r.random()-.5)*8))) for v in c)
    def lead(P, w=5, close=True): D.line([tuple(p) for p in P]+([tuple(P[0])] if close else []), fill=LEAD, width=w, joint='curve')
    def poly(P, c, w=5, k=.16): D.polygon([tuple(p) for p in P], fill=tone(c, k)); lead(P, w)
    def disc(x, y, R, c, w=5): D.ellipse((x-R, y-R, x+R, y+R), fill=tone(c), outline=LEAD, width=w)
    def ringsec(x, y, r0, r1, n, C, a0=0., w=5):
        for i in range(n): t = [a0+2*pi*(i+j/6)/n for j in range(7)]; poly([(x+r1*cos(a), y+r1*sin(a)) for a in t]+[(x+r0*cos(a), y+r0*sin(a)) for a in t[::-1]], C[i % len(C)], w)
    def petals(x, y, R, n, c, a0=0., k=.42, w=4):
        for i in range(n): t = a0+2*pi*i/n; q = [(x+cos(t)*R*u-sin(t)*R*k*sin(pi*u)*s, y+sin(t)*R*u+cos(t)*R*k*sin(pi*u)*s) for s, U in ((1, np.linspace(.12, 1, 8)), (-1, np.linspace(1, .12, 8))) for u in U]; poly(q, c, w)
    def border(x, y, w, h, C, b=26, st=44):
        n = int(h/st); 
        for i in range(n): y0, y1 = y+h*i/n, y+h*(i+1)/n; [poly([(X, y0), (X+b, y0), (X+b, y1), (X, y1)], C[(i+j) % len(C)], 4) for j, X in enumerate((x, x+w-b))]
    def quarry(x, y, w, h, C, sx, sy):
        """마름모로 나눈 바탕"""
        nx, ny = max(1, round(w/sx)), max(1, round(h/sy)); sx, sy = w/nx, h/ny
        for j in range(-1, ny+1):
            for i in range(-1, nx+1):
                for o in (0, .5): cx, cy = x+(i+.5+o)*sx, y+(j+.5+o)*sy; P = [(cx, cy-sy/2), (cx+sx/2, cy), (cx, cy+sy/2), (cx-sx/2, cy)]; poly([(min(x+w, max(x, a)), min(y+h, max(y, b))) for a, b in P], C[(i*3+j*5+int(o*2)) % len(C)], 4)
    def figure(x, y, R, robe, veil, kind):
        """메달 안의 단순한 인물: 옷, 어깨의 천, 얼굴, 머리 둘레의 빛"""
        disc(x, y, R, DEEP, 7); [poly([(x, y), (x+R*cos(a), y+R*sin(a)), (x+R*cos(a+.39), y+R*sin(a+.39))], BLUE if i % 2 else DEEP, 3) for i, a in enumerate(np.arange(0, 2*pi, pi/8))]; q = lambda P: [(x+a*R, y+b*R) for a, b in P]
        poly(q([(-.16, -.28), (.16, -.28), (.40, .10), (.52, .86), (-.52, .86), (-.40, .10)]), robe, 5); poly(q([(-.16, -.28), (.02, .05), (-.16, .84), (-.50, .84), (-.40, .10)]), veil, 5); lead(q([(.05, .1), (.12, .84)]), 3, False); lead(q([(.24, .12), (.32, .84)]), 3, False); disc(x, y-.46*R, .27*R, GOLD, 5); poly(q([(-.15, -.62), (0, -.70), (.15, -.62), (.17, -.26), (-.17, -.26)]), veil, 4); D.ellipse((x-.10*R, y-.60*R, x+.10*R, y-.32*R), fill=(232, 196, 160), outline=LEAD, width=3)
        if kind == 0: poly(q([(-.10, .02), (.0, -.12), (.10, .02), (.06, .12), (-.06, .12)]), (232, 196, 160), 3)                    # 모은 손
        if kind == 1: disc(x+.02*R, y+.10*R, .20*R, WHITE, 4); D.ellipse((x-.06*R, y-.02*R, x+.10*R, y+.16*R), fill=(232, 196, 160), outline=LEAD, width=3)      # 품에 안은 아기
        if kind == 2: poly(q([(.30, -.5), (.36, -.5), (.36, .8), (.30, .8)]), GOLD, 3); lead(q([(.22, -.36), (.44, -.36)]), 7, False)            # 십자 지팡이
        if kind == 3: poly(q([(-.26, .05), (.0, .0), (.26, .05), (.26, .26), (0, .20), (-.26, .26)]), PALE, 4); lead(q([(0, 0), (0, .2)]), 3, False)    # 펼친 책
        if kind == 4: poly(q([(-.10, -.02), (.10, -.02), (.05, .14), (.09, .26), (-.09, .26), (-.05, .14)]), GOLD, 4); disc(x, y-.10*R, .085*R, WHITE, 3)      # 잔과 성체
    def dove(x, y, R): disc(x, y, R, RUBY, 6); ringsec(x, y, R*.68, R, 12, [GOLD, AMBER]); poly([(x-R*.55, y-R*.18), (x-R*.1, y-R*.05), (x, y-R*.42), (x+R*.1, y-R*.05), (x+R*.55, y-R*.18), (x+R*.16, y+R*.18), (x+R*.1, y+R*.5), (x-R*.1, y+R*.5), (x-R*.16, y+R*.18)], WHITE, 4)
    B = lambda k, i: [v*S for v in box(k, i)]
    ROBES = [(RUBY, SKY), (BLUE, WHITE), (GREEN, GOLD), (VIOLET, PALE), (RUBY, GOLD)]
    for i in range(5):        # 제단 창: 인물 메달 넷과 사이의 무늬
        x, y, w, h = B('apse', i); quarry(x, y, w, h, [RUBY, DEEP, BLUE, RUBY] if i % 2 else [BLUE, RUBY, DEEP, BLUE], w/3, w/3); border(x, y, w, h, [GOLD, GREEN, RUBY, PALE]); c = x+w/2
        for j in range(5):
            cy = y+h*(.155+.182*j); R = w*.43
            if j == 0: dove(c, cy, R*.86) if i == 2 else (disc(c, cy, R*.86, GOLD, 6), ringsec(c, cy, R*.45, R*.86, 12, [RUBY, GOLD, BLUE]), petals(c, cy, R*.45, 8, WHITE), disc(c, cy, R*.12, RUBY))
            else: ringsec(c, cy, R*.84, R, 20, [GOLD, RUBY, GOLD, BLUE]); figure(c, cy, R*.84, *ROBES[(i*2+j) % 5], (i+j*2) % 5 if not (i == 2 and j == 1) else 1)
            if j < 4: yy = cy+h*.091; petals(c, yy, w*.17, 6, PALE); disc(c, yy, w*.045, GOLD, 4)
    for i in range(6):        # 익랑의 큰 창: 이어진 네잎과 붉고 푸른 바탕
        x, y, w, h = B('transept', i); C = [[BLUE, DEEP, SKY], [RUBY, AMBER, RUBY]][i % 2]; quarry(x, y, w, h, C, w/2.5, w/2.5); border(x, y, w, h, [RUBY, GOLD, BLUE, GOLD]); c = x+w/2
        for j in range(9):
            cy = y+h*(j+.75)/9.4; [disc(c+w*.17*cos(a), cy+w*.17*sin(a), w*.17, [GREEN, RUBY, BLUE, VIOLET][(i+j) % 4], 5) for a in (0, pi/2, pi, 3*pi/2)]; disc(c, cy, w*.17, GOLD if j % 2 else PALE, 5); petals(c, cy, w*.16, 4, RUBY if j % 2 else BLUE, pi/4)
    for i in range(10):       # 측랑: 엷은 바탕에 덩굴과 메달. 창마다 색이 다르다
        x, y, w, h = B('aisle', i); k = i//2; A, B_, C_ = [(RUBY, BLUE, GOLD), (GREEN, RUBY, PALE), (BLUE, AMBER, GOLD), (VIOLET, GREEN, GOLD), (RUBY, SKY, GREEN)][k]; quarry(x, y, w, h, [PALE, WHITE, (232, 214, 160), PALE, C_], w/3.4, w/3.4); border(x, y, w, h, [A, B_, A, GOLD], 24, 40); c = x+w/2
        for j in range(6):
            cy = y+h*(j+.72)/6.25; R = w*.36
            if (j+k) % 2: ringsec(c, cy, R*.66, R, 12, [A, B_]); disc(c, cy, R*.66, C_); petals(c, cy, R*.62, 8, A, k*.2); disc(c, cy, R*.16, GOLD, 4)
            else: P = [(c+R*(1.0 if t % 2 == 0 else .52)*cos(t*pi/8+pi/8*0), cy+R*(1.0 if t % 2 == 0 else .52)*sin(t*pi/8)) for t in range(16)]; disc(c, cy, R, B_); poly(P, A, 5); petals(c, cy, R*.52, 6, GOLD, pi/6); disc(c, cy, R*.14, WHITE, 4)
            if j < 5: yy = cy+h*.08; [poly([(c, yy-w*.10), (c+s*w*.16, yy), (c, yy+w*.10), (c+s*w*.05, yy)], GREEN, 3) for s in (1, -1)]
    for i in range(4):        # 높은 창: 옅은 유리에 색 테
        x, y, w, h = B('clere', i); quarry(x, y, w, h, [WHITE, PALE, (236, 226, 184), (214, 226, 228)], w/3, w/3); border(x, y, w, h, [[BLUE, GOLD], [RUBY, GOLD]][i % 2], 20, 38); c = x+w/2
        for j in range(4): cy = y+h*(j+.75)/4.3; ringsec(c, cy, w*.17, w*.27, 8, [[BLUE, SKY], [RUBY, ROSE]][i % 2]); disc(c, cy, w*.17, GOLD); petals(c, cy, w*.15, 6, [RUBY, BLUE][i % 2])
    for i in range(2):        # 종탑의 창
        x, y, w, h = B('tower', i); quarry(x, y, w, h, [PALE, WHITE, SKY, PALE, (200, 214, 170)], w/2.4, w/2.4); border(x, y, w, h, [BLUE, GOLD, RUBY, GOLD], 24, 42); c = x+w/2
        for j in range(8): cy = y+h*(j+.75)/8.4; ringsec(c, cy, w*.22, w*.33, 10, [BLUE, RUBY]); disc(c, cy, w*.22, SKY if j % 2 else GOLD); petals(c, cy, w*.20, 8, WHITE)
    PAL = [(RUBY, BLUE, GOLD), (GREEN, RUBY, GOLD), (BLUE, PALE, GOLD), (BLUE, RUBY, GOLD), (RUBY, BLUE, PALE), (VIOLET, GOLD, RUBY)]
    for i in range(6):        # 둥근 창
        x, y, w, h = B('disc', i); c, d, R = x+w/2, y+h/2, w/2; A, B_, C_ = PAL[i]; n = 8 if i != 4 else 12; D.rectangle((x, y, x+w, y+h), fill=A); ringsec(c, d, R*.80, R*1.02, n*3, [A, GOLD, B_], 0, 6); ringsec(c, d, R*.42, R*.80, n*2, [B_, A, C_, A], 0, 6); [disc(c+R*.60*cos(a), d+R*.60*sin(a), R*.155, C_ if j % 2 else WHITE, 5) for j, a in enumerate(np.arange(n)*2*pi/n+pi/n)]; disc(c, d, R*.42, B_, 6); petals(c, d, R*.40, n, C_, 0, .30, 5); disc(c, d, R*.12, WHITE, 5)
        if i == 4: poly([(c-R*.05, d-R*.34), (c+R*.05, d-R*.34), (c+R*.05, d-R*.09), (c+R*.22, d-R*.09), (c+R*.22, d+R*.01), (c+R*.05, d+R*.01), (c+R*.05, d+R*.34), (c-R*.05, d+R*.34), (c-R*.05, d+R*.01), (c-R*.22, d+R*.01), (c-R*.22, d-R*.09), (c-R*.05, d-R*.09)], GOLD, 5)
    # 유리의 결: 붓 자국과 기포, 조각 안의 짙고 옅음
    a = np.asarray(im.resize((N, N), Image.LANCZOS)).astype(float); g = Image.fromarray((np.random.default_rng(9).random((N//8, N//8))*255).astype('uint8')).resize((N, N), Image.BICUBIC); q = Image.fromarray((np.random.default_rng(10).random((N//2, N//3))*255).astype('uint8')).resize((N, N), Image.BICUBIC); t = .80+.30*np.asarray(g)/255+.16*(np.asarray(q)/255-.5); return Image.fromarray(np.clip(a*t[..., None], 0, 255).astype('uint8'))
if __name__ == '__main__':
    import sys; paint().save(sys.argv[1], quality=90, optimize=True)
