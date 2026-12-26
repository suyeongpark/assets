"""글자와 동물 그림의 모양을 거리 자료(SDF)로 바꿔 web/src/glyphs.bin.gz에 묶는다. numpy, scipy, Pillow가 필요하다.
   python prepare_glyphs.py <TW-Kai.ttf> <전서 그림 폴더>
전서 그림은 위키미디어 공용의 '글자-seal.svg'(퍼블릭 도메인)를 500픽셀 '글자.png'로 내려받은 것. 없는 글자는 부수를 모아 만들고, 획은 은실처럼 굵기를 고르게 한다."""
import gzip, json, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
OUT = os.path.dirname(os.path.abspath(__file__)); KAI, SEAL = sys.argv[1:3]; S, G, SP = 512, 80, .10                 # 그리는 크기, 담는 크기, 거리의 범위(글자 네모 = 1)
KAITXT = '冬至小寒大立春雨水驚蟄分清明穀夏滿芒種暑秋處白露霜降雪'
SEALTXT = '子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬仰釜日晷北極高弎十七度九分一五秒漢陽弍'
# 없는 글자: (부수, 왼쪽, 위, 너비, 높이)
MIX = {'坤': [('土', .02, .14, .36, .66), ('申', .44, 0, .54, 1)], '晷': [('日', .24, 0, .52, .32), ('咎', .06, .36, .88, .64)], '秒': [('禾', 0, 0, .46, 1), ('小', .52, .12, .46, .72)], '陽': [('阜', 0, 0, .40, 1), ('昜', .46, .04, .54, .92)], '弎': [('弋', .08, 0, .92, 1), ('三', 0, .36, .46, .50)], '弍': [('弋', .08, 0, .92, 1), ('二', 0, .42, .46, .38)]}

def ink(c):                                                             # 글자 그림에서 획만 잘라 낸다
    m = np.asarray(Image.open(f'{SEAL}/{c}.png').convert('RGBA'), 'f4'); m = m[..., 3] / 255 * (1 - m[..., :3].mean(-1) / 255) > .5; y, x = np.nonzero(m); return Image.fromarray((m[y.min():y.max() + 1, x.min():x.max() + 1] * 255).astype('u1'))
def thin(m):                                                            # Zhang-Suen 세선화
    m = np.pad(m, 1).astype('u1')
    while True:
        n0 = m.sum()
        for st in (0, 1):
            P = [np.roll(m, s, (0, 1)) for s in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]; b = sum(P); a = sum((P[i] == 0) & (P[(i + 1) % 8] == 1) for i in range(8)); p2, p4, p6, p8 = P[0], P[2], P[4], P[6]
            m = np.where((m == 1) & (b >= 2) & (b <= 6) & (a == 1) & ((p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0) if st == 0 else (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)), 0, m).astype('u1')
        if m.sum() == n0: return m[1:-1, 1:-1] == 1
def seal(c, wire=.030):
    acc = np.zeros((S, S), bool)
    for ch, x, y, w, h in MIX.get(c, [(c, 0, 0, 1, 1)]):
        im = ink(ch); W, H = im.size
        if ch == c: k = .88 / max(W, H * .94); w, h = W * k, min(.94, H * k); x, y = (1 - w) / 2, (1 - h) / 2       # 비례를 지키며 네모에 맞춘다
        else: x, y, w, h = .06 + x * .88, .04 + y * .92, w * .88, h * .92
        q = im.resize((max(2, round(w * S)), max(2, round(h * S))), Image.BICUBIC); m = Image.new('L', (S, S)); m.paste(q, (round(x * S), round(y * S))); acc |= thin(np.asarray(m) > 127)
    d = nd.distance_transform_edt(~acc) / S; d = nd.gaussian_filter(d, 2.5); return wire - d
def kai(c):
    f = ImageFont.truetype(KAI, int(S * .92)); m = Image.new('L', (S, S)); ImageDraw.Draw(m).text((S / 2, S / 2), c, font=f, fill=255, anchor='mm'); m = np.asarray(m) > 127; ys, xs = np.nonzero(m); m = np.roll(m, (S // 2 - (ys.min() + ys.max()) // 2, S // 2 - (xs.min() + xs.max()) // 2), (0, 1)); return (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)) / S + .002
def pack(d, g): d = nd.zoom(nd.gaussian_filter(d, S / g * .35), g / S, order=1, grid_mode=True, mode='nearest'); return np.clip((d / SP * .5 + .5) * 255 + .5, 0, 255).astype('u1')
cells = [('k' + c, pack(kai(c), G)) for c in KAITXT] + [('s' + c, pack(seal(c), G)) for c in SEALTXT]
CO = 10; RO = -(-len(cells) // CO); A = np.zeros((RO * G, CO * G), 'u1')
for i, (_, a) in enumerate(cells): A[i // CO * G:(i // CO + 1) * G, i % CO * G:(i % CO + 1) * G] = a
# 동물 그림: 이 모델을 위해 새로 그린 것 (animals.py)
from animals import draw
names, AN = draw(S); g2 = 160; B = np.zeros((3 * g2, 3 * g2), 'u1')
for i, m in enumerate(AN): m = m > .5; d = (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)) / S; B[i // 3 * g2:(i // 3 + 1) * g2, i % 3 * g2:(i % 3 + 1) * g2] = pack(d, g2)
D = {'glyphs': [n for n, _ in cells], 'cols': CO, 'rows': RO, 'G': G, 'spread': SP, 'animals': names, 'atlas': ['u1', 0, A.size], 'zoo': ['u1', A.size, B.size], 'zoo_g': g2}; j = json.dumps(D, ensure_ascii=False).encode()
open(OUT + '/web/src/glyphs.bin.gz', 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + A.tobytes() + B.tobytes(), 9, mtime=0)); print(len(cells), A.shape, B.shape, os.path.getsize(OUT + '/web/src/glyphs.bin.gz'))
if len(sys.argv) > 3: Image.fromarray(np.where(A > 127, 255, A // 2).astype('u1')).save(sys.argv[3] + '/atlas.png'); Image.fromarray(np.where(B > 127, 255, B // 3).astype('u1')).resize((1440, 1440)).save(sys.argv[3] + '/zoo.png')
