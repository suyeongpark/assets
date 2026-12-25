"""별 자료 만들기: 예일 밝은 별 목록(BSC5)에서 5.6등급까지 뽑아 3d/shared/stars.json 으로 저장한다.
  python stars.py bsc5.dat.gz      (http://tdc-www.harvard.edu/catalogs/bsc5.html)
stars: [적경(도)*100, 적위(도)*100, 등급*100, B-V*100] 을 이어 붙인 정수, lines: 별자리 [이름, 별 번호 쌍...]"""
import gzip, json, os, re, sys
S, ID = [], {}
for l in gzip.open(sys.argv[1], 'rt', errors='replace'):
    if len(l) < 107 or not l[75:77].strip(): continue
    m = float(l[102:107]); fl, by, k, con = l[4:7].strip(), l[7:10].strip(), l[10], l[11:14].strip()
    if m > 5.6: continue
    ra = (int(l[75:77])+int(l[77:79])/60+float(l[79:83])/3600)*15; de = (int(l[84:86])+int(l[86:88])/60+int(l[88:90])/3600)*(-1 if l[83] == '-' else 1); bv = l[109:114].strip()
    i = len(S); S.append((ra, de, m, float(bv) if bv else .5))
    for n in ({f'{by} {con}', f'{by}{k.strip()} {con}'} if by else set()) | ({f'{fl} {con}'} if fl else set()):
        if n not in ID or m < S[ID[n]][2]: ID[n] = i
# 이어지는 선은 '-', 끊어지는 곳은 ','. 별 이름은 바이어 약자 또는 플램스티드 번호, 다른 별자리의 별은 @로 적는다.
C = '''큰곰자리(북두칠성) UMa Alp-Bet-Gam-Del-Alp,Del-Eps-Zet-Eta,Alp-23-Omi,Bet-Ups-The-Iot,Gam-Chi-Psi-Lam,Chi-Nu
작은곰자리 UMi Alp-Del-Eps-Zet-Bet-Gam-Eta-Zet
카시오페이아자리 Cas Bet-Alp-Gam-Del-Eps
케페우스자리 Cep Alp-Bet-Gam-Iot-Zet-Alp,Bet-Iot
용자리 Dra Gam-Bet-Nu-Xi-Gam,Xi-Del-Eps-Chi-Zet-Eta-The-Iot-Alp-Kap-Lam
오리온자리 Ori Alp-Gam-Del-Eps-Zet-Alp,Del-Bet-Kap-Zet,Alp-Lam-Gam
큰개자리 CMa Alp-Bet,Alp-Omi2-Del-Eps,Del-Eta,Alp-Gam-Iot-Alp
작은개자리 CMi Alp-Bet
쌍둥이자리 Gem Alp-Tau-Eps-Mu-Eta,Bet-Ups-Del-Zet-Gam,Tau-Ups,Del-Lam-Xi
황소자리 Tau Alp-The-Gam-Del-Eps-Tau-Bet,Alp-Zet,Gam-Lam-Xi
마차부자리 Aur Alp-Bet-The-Bet@Tau-Iot-Eps-Alp
페르세우스자리 Per Eta-Gam-Alp-Del-Eps-Xi-Zet,Alp-Kap-Bet-Rho
사자자리 Leo Alp-Eta-Gam-Zet-Mu-Eps,Gam-Del-Bet-The-Alp,Del-The
목동자리 Boo Alp-Eps-Del-Bet-Gam-Rho-Alp,Alp-Eta
처녀자리 Vir Alp-The-Gam-Eta-Bet,Gam-Del-Eps,Del-Zet-Alp
천칭자리 Lib Alp-Bet-Gam-Alp,Alp-Sig
전갈자리 Sco Bet-Del-Pi,Del-Sig-Alp-Tau-Eps-Mu1-Zet2-Eta-The-Iot1-Kap-Lam-Ups
궁수자리 Sgr Gam-Del-Eps-Gam,Del-Lam-Phi-Sig-Tau-Zet-Eps,Zet-Phi-Del
헤르쿨레스자리 Her Eps-Zet-Eta-Pi-Eps-Del-Bet-Zet,Eta-Sig-Tau,Pi-Rho-Iot,Del-Alp
거문고자리 Lyr Alp-Zet-Bet-Gam-Del-Zet
백조자리 Cyg Alp-Gam-Eta-Bet,Eps-Gam-Del-Iot-Kap,Eps-Zet
독수리자리 Aql Gam-Alp-Bet,Alp-Del-Zet,Del-Eta-The,Del-Lam
돌고래자리 Del Eps-Bet-Alp-Gam-Del-Bet
페가수스자리 Peg Alp-Bet-Alp@And-Gam-Alp-Zet-The-Eps,Bet-Eta
안드로메다자리 And Alp-Del-Bet-Gam,Bet-Mu-Nu
양자리 Ari Alp-Bet-Gam
고래자리 Cet Alp-Gam-Del-Omi-Zet-The-Eta-Bet-Tau-Zet
물병자리 Aqr Eps-Bet-Alp-Gam-Zet-Eta,Alp-The-Lam-Tau2-Del
염소자리 Cap Alp-Bet-Psi-Ome-Zet-Del-Gam-Iot-The-Alp
북쪽왕관자리 CrB The-Bet-Alp-Gam-Del-Eps-Iot
까마귀자리 Crv Gam-Del-Bet-Eps-Gam
바다뱀자리 Hya Zet-Eps-Del-Sig-Eta-Zet,Zet-The-Iot-Alp-Ups1-Lam-Mu-Nu
뱀주인자리 Oph Alp-Kap-Del-Eps-Zet-Eta-Bet-Alp
사냥개자리 CVn Alp-Bet
남쪽물고기자리 PsA Alp-Eps-Iot-Alp'''
L, miss = [], []
for row in C.split('\n'):
    name, con, segs = row.split(' ', 2); p = []
    for seg in segs.split(','):
        ids = []
        for s in seg.split('-'):
            a, _, c = s.partition('@'); n = f'{a} {c or con}'; ids.append(ID.get(n)); miss += [n] if n not in ID else []
        p += [v for a, b in zip(ids, ids[1:]) if a is not None and b is not None for v in (a, b)]
    L.append([name]+p)
NAMES = {'Alp CMa': '시리우스', 'Alp UMi': '북극성', 'Alp Boo': '아르크투루스', 'Alp Lyr': '직녀성(베가)', 'Alp Aql': '견우성(알타이르)', 'Alp Cyg': '데네브', 'Alp Aur': '카펠라', 'Bet Ori': '리겔', 'Alp Ori': '베텔게우스', 'Alp CMi': '프로키온', 'Alp Tau': '알데바란', 'Alp Vir': '스피카', 'Alp Sco': '안타레스', 'Bet Gem': '폴룩스', 'Alp Leo': '레굴루스', 'Alp PsA': '포말하우트', 'Alp Car': '노인성(카노푸스)'}
print(len(S), 'stars', len(L), 'constellations, missing', miss)
json.dump(dict(stars=[round(v*100) for s in S for v in s], lines=L, names=[[ID[k], v] for k, v in NAMES.items()]), open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../shared/stars.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
