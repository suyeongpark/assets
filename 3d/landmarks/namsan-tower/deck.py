"""전망층의 방. 바닥 z=111.0, 창 안쪽 반지름 14.6m. 짜임은 사진을 보고 맞췄고 치수는 추정이다."""
from math import cos, pi, sin
import numpy as np
from mathutils import Vector
from kit import part, pol, circ
Z, TOP, BAY = 111.0, 113.95, 60      # 바닥, 천장, 창의 수
def room():
    p = lambda m, s=False: part('Deck', m, s)
    # 바닥: 바깥 고리, 가운데로 가며 두 번 높아지는 단과 스테인리스 코
    p('Floor').lathe([(8.2, Z), (15.05, Z)], 120)
    p('Floor').lathe([(4.2, Z+.32), (6.7, Z+.32)], 120); p('Floor').lathe([(6.7, Z+.16), (8.2, Z+.16)], 120); p('RoomDark').lathe([(6.7, Z+.16), (6.7, Z+.32)], 120); p('RoomDark').lathe([(8.2, Z), (8.2, Z+.16)], 120)
    for r, z in ((8.2, Z+.15), (6.7, Z+.31)): p('Chrome', True).lathe([(r+.045*cos(a), z+.045*sin(a)) for a in circ(8)+[0.]], 120)
    # 천장: 바깥 고리와 한 단 내려온 가운데 원판
    p('Ceil').lathe([(8.9, TOP), (15.2, TOP)], 120); p('Ceil2').lathe([(8.9, TOP), (8.9, TOP-.34), (8.86, TOP-.38), (4.2, TOP-.38)], 120)
    p('RoomFrame').ring(8.92, TOP-.36, .05, 120)
    # 창: 기둥, 창턱 아래 벽, 창 위 띠, 창틀, 손잡이와 받침
    for i in range(BAY):
        a, b = (i+.5)/BAY*2*pi, (i+1.5)/BAY*2*pi; w = .19
        c = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); q = c*14.86
        p('RoomWall').box((q.x, q.y, (Z+TOP)/2), (.52, .36, TOP-Z), a)
        p('RoomFrame').box((*(c*14.585)[:2], Z+1.72), (.03, .13, 2.0), a); p('RoomDark').box((*(c*14.62)[:2], Z+.05), (.10, .38, .10), a)
        p('Chrome').beam(c*14.60+Vector((0, 0, Z+.62)), c*14.30+Vector((0, 0, Z+.98)), .035, .12); p('Chrome').beam(c*14.60+Vector((0, 0, Z+.62)), c*14.60+Vector((0, 0, Z+.95)), .03, .10)
    p('RoomWall').lathe([(14.95, Z), (14.95, Z+.70), (14.90, Z+.74), (15.28, Z+.74)], 120); p('RoomWall').lathe([(15.30, Z+2.70), (14.92, Z+2.70), (14.92, TOP)], 120)
    p('RoomDark').lathe([(14.93, Z), (14.93, Z+.10), (14.95, Z+.10)], 120)
    for r, z, h in ((15.05, Z+.77, .07), (15.24, Z+2.67, .07)): p('RoomFrame').ring(r, z, .06, 120, h)
    p('Chrome', True).lathe([(14.28+.028*cos(a), Z+1.0+.028*sin(a)) for a in circ(8)+[0.]], 120)
    # 가운데: 승강기 벽. 강판 띠, 승강기 문 셋, 비상계단 문, 층 안내판
    p('Core', True).lathe([(4.2, Z+.32), (4.2, TOP-.38)], 96)
    for z in np.arange(Z+.62, TOP-.4, .42): p('Chrome', True).lathe([(4.2+.035*cos(a), z+.035*sin(a)) for a in np.linspace(-pi/2, pi/2, 5)], 96)
    for k, a in enumerate((.35, 1.25, 2.15, 4.2)):
        W = 1.15 if k < 3 else .95; ca = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); z0 = Z+.32
        p('RoomFrame').box((*(ca*4.22)[:2], z0+1.15), (.34, W+.34, 2.36), a); p('Chrome' if k < 3 else 'RoomWall').box((*(ca*4.26)[:2], z0+1.05), (.32, W, 2.10), a)
        if k < 3: p('RoomDark').box((*(ca*4.425)[:2], z0+1.05), (.006, .012, 2.08), a); p('RoomSign').box((*(ca*4.42+t*(W/2+.42))[:2], z0+1.2), (.05, .12, .20), a+.13)
        else: p('Chrome').beam(ca*4.46-t*.3+Vector((0, 0, z0+1.0)), ca*4.46+t*.3+Vector((0, 0, z0+1.0)), .04)
        p('RoomSign').box((*(ca*4.40)[:2], z0+2.24), (.03, .52, .13), a)
    # 천장 기구: 매입등, 냉난방기, 연기 감지기, 비상구 표시
    for n, r, z, d in ((30, 12.4, TOP, .11), (20, 7.4, TOP-.38, .11), (12, 5.3, TOP-.38, .09)):
        for a in circ(n, .5): c = pol(r, a, z); p('RoomFrame').lathe([(d, 0), (d+.035, -.012), (d+.035, 0)], 16, c); p('RoomLamp').lathe([(.001, -.004), (d, -.004)], 16, c)
    for a in circ(10):
        c = pol(10.6, a, TOP); p('RoomWall').box((c[0], c[1], TOP-.012), (.95, .95, .024), a); p('RoomDark').box((c[0], c[1], TOP-.026), (.52, .52, .01), a)
        for k in range(4): b = a+k*pi/2; q = Vector(c)+Vector((cos(b), sin(b), 0))*.38; p('RoomDark').box((q.x, q.y, TOP-.026), (.07, .62, .01), b)
        s = pol(13.3, a+.2, TOP); p('RoomWall', True).lathe([(.06, 0), (.055, -.04), (.001, -.05)], 10, s)
    for a in (.75, 3.9): c = Vector(pol(8.8, a, TOP-.62)); p('ExitSign').box(c, (.05, .42, .20), a); p('RoomFrame').beam(c+Vector((0, 0, .1)), c+Vector((0, 0, .3)), .02)
    # 망원경: 바닥에 세운 기둥 위의 쌍안경, 밟고 올라서는 발판
    for i, a in enumerate(circ(6, .25)):
        c = Vector(pol(13.35, a, Z)); d = Vector((cos(a), sin(a), 0)); t = Vector((-sin(a), cos(a), 0)); up = Vector((0, 0, 1)); s = p('Scope', True)
        s.lathe([(.001, .0), (.21, .0), (.21, .035), (.17, .06), (.085, .11), (.062, .2), (.055, 1.12), (.075, 1.15), (.075, 1.22), (.001, 1.24)], 20, c); h = c+up*1.42; tilt = d*.996-up*.09
        for k in (-1, 1): s.beam(h+t*k*.075-tilt*.19, h+t*k*.075+tilt*.22, .125, sides=16); p('RoomDark').beam(h+t*k*.075+tilt*.215, h+t*k*.075+tilt*.232, .10, sides=16); p('RoomDark').beam(h+t*k*.036-tilt*.27, h+t*k*.055-tilt*.18, .055, sides=12); p('Chrome').beam(c+up*1.2+t*k*.05, h+t*k*.155-up*.02, .03)
        p('Chrome').beam(h-t*.16, h+t*.16, .05, sides=10); p('Scope').box(h-tilt*.03+up*.0, (.2, .17, .10), a); p('RoomSign').box(c+d*-.075+up*.95, (.02, .09, .13), a)
        q = c-d*.42+t*(.5 if i % 2 else -.5)
        for w, z, e in ((.42, .20, 0.), (.42, .40, .22)): p('RoomDark').box(q+d*e+up*(z-.015), (.24, w, .03), a); [p('Chrome').beam(q+d*e+t*k*.18+up*(z-.03), q+d*e+t*k*.18, .025) for k in (-1, 1)]
    # 창 아래 안내판(어느 쪽에 무엇이 보이는지. 글은 화면에서 입힌다)
    for i in range(12):
        a = (i*5+3)/BAY*2*pi; d = Vector((cos(a), sin(a), 0)); c = d*14.42+Vector((0, 0, Z+.86)); t = Vector((-sin(a), cos(a), 0)); n = (d*-.55+Vector((0, 0, 1))*.84).normalized(); u = t.cross(n); q = [c+t*x*.62+u*y*.17 for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; p('RoomFrame').add([v-n*.02 for v in q]+q, [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [3, 2, 1, 0], [4, 5, 6, 7]])
    # 긴 의자와 기념품대, 쓰레기통
    for a in (.9, 2.6, 5.2):
        p('Bench').lathe([(9.55, Z+.40), (10.05, Z+.40), (10.05, Z+.46), (9.55, Z+.46), (9.55, Z+.40)], 20, a0=a-.13, a1=a+.13); p('Bench').box(pol(9.8, a-.13, Z+.43), (.5, .012, .06), a-.13); p('Bench').box(pol(9.8, a+.13, Z+.43), (.5, .012, .06), a+.13)
        for k in (-.1, .1): p('Chrome').box(pol(9.8, a+k, Z+.2), (.42, .05, .40), a+k)
    a0, a1 = 3.0, 3.75; p('Bench').lathe([(8.55, Z), (8.55, Z+.98), (8.45, Z+1.0), (9.15, Z+1.0), (9.15, Z+.96), (9.05, Z+.96), (9.05, Z)], 24, a0=a0, a1=a1); p('RoomLamp').lathe([(9.052, Z+.86), (9.052, Z+.90)], 24, a0=a0+.02, a1=a1-.02)
    for a in (a0, a1): p('Bench').box(pol(8.8, a, Z+.49), (.5, .02, .98), a)
    for i, a in enumerate(np.arange(a0+.05, a1-.03, .055)):      # 진열한 물건
        c = Vector(pol(8.8, a, Z+1.0)); p(('Red', 'White', 'Scope', 'Leaf')[i % 4], True).lathe([(.001, 0), (.05, 0), (.05, .02), (.02, .05), (.02, .17), (.05, .20), (.045, .24), (.012, .27), (.008, .36), (.001, .37)], 10, c)
    for a in (1.75, 4.75): c = pol(13.9, a, Z+.45); p('RoomFrame').box(c, (.42, .9, .9), a); [p('RoomDark').box((c[0]-cos(a)*.215-sin(a)*k*.21, c[1]-sin(a)*.215+cos(a)*k*.21, Z+.66), (.01, .28, .14), a) for k in (-1, 1)]
