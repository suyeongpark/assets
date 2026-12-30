import * as THREE from 'three';
import { U, HEAD, PAVE, DOWN } from './look.js';
import { P, sq, uv, turn } from './geo.js';
import { $ } from '../../../../shared/ui.js';
import { say } from '../../../../shared/locale.js';
// 감사의 정원: 스물세 돌의 결, 밤에 한 점으로 모이는 빛줄기, 지하 프리덤 홀의 벽과 영상, 기둥 안내
const [RU, RV, RP, RN] = P.row, [CU, CV] = P.core, [SA, SB, SS, ST] = P.stair, [HA, HB, HS, HN] = P.hall, D = P.deep[0], TR = P.tri, f = n => n < 0 ? `(${n.toFixed(3)})` : n.toFixed(3);
// ── 나라: [돌, 참전 사실]. 사실은 국가기록원과 위키백과에서 함께 확인된 것만 적는다
const NATIVE = ['United States', 'United Kingdom', 'Australia', 'Nederland', 'Canada', 'France', 'New Zealand', 'Pilipinas', 'Sverige', 'Türkiye', 'ไทย', 'South Africa', 'भारत', 'Ελλάδα', 'België · Belgique · Belgien', 'Lëtzebuerg', 'Danmark', 'ኢትዮጵያ', 'Colombia', 'Norge', 'Italia', 'Deutschland', '대한민국'];
// 두 자료 이상에서 확인한 낱말만 쓴다
const WORDS = { 자유: ['Freedom', 'Vrijheid', 'Liberté', 'Kalayaan', 'Frihet', 'Özgürlük', 'เสรีภาพ', 'Vryheid', 'आज़ादी', 'Ελευθερία', 'Fräiheet', 'Frihed', 'ነፃነት', 'Libertad', 'Libertà', 'Freiheit'], 희생: ['Sacrifice', 'Opoffering', 'Sakripisyo', 'Uppoffring', 'Fedakârlık', 'การเสียสละ', 'बलिदान', 'Θυσία', 'Affer', 'Opofrelse', 'Oppofrelse', 'Sacrificio', 'Opfer'], 감사: ['Gratitude', 'Dankbaarheid', 'Pasasalamat', 'Tacksamhet', 'Minnet', 'ความกตัญญู', 'आभार', 'Ευγνωμοσύνη', 'Taknemmelighed', 'Gratitud', 'Takknemlighet', 'Gratitudine', 'Dankbarkeit'], 평화: ['Peace', 'Vrede', 'Paix', 'Kapayapaan', 'Fred', 'Barış', 'สันติภาพ', 'शांति', 'Ειρήνη', 'Fridden', 'Paz', 'Pace', 'Frieden'] };

// ── 돌: 나라마다 바탕빛, 무늬빛, 결의 종류(0 화강암, 1 사암과 석회암, 2 대리석, 3 짙은 돌, 4 타일, 5 콘크리트)
const KIND = [0, 1, 1, 4, 0, 1, 2, 1, 3, 1, 2, 3, 1, 2, 3, 1, 0, 3, 1, 3, 2, 5, 0], VEIN = [[.10, .10, .11], [.42, .37, .28], [.22, .085, .045], [.05, .13, .42], [.16, .09, .08], [.46, .37, .24], [.30, .36, .31], [.42, .34, .26], [.17, .21, .18], [.46, .37, .26], [.13, .16, .13], [.20, .19, .18], [.36, .19, .12], [.34, .35, .38], [.26, .28, .30], [.40, .30, .15], [.24, .24, .25], [.10, .07, .055], [.33, .28, .14], [.16, .30, .46], [.42, .43, .46], [.27, .27, .26], [.30, .25, .22]];
const uGS = { value: Array.from({ length: 23 }, () => new THREE.Vector3()) }; U.uGS = uGS; export const setStone = (i, c) => uGS.value[i].set(c.r, c.g, c.b);
// uv.x는 기둥의 차례, uv.y는 기둥을 한 바퀴 두르는 길이[m]
export const wrap = q => { const p = q.attributes.position, n = q.attributes.normal, t = q.attributes.uv, A = Math.PI / 3; for (let i = 0; i < p.count; i++) { const [u, v] = uv(p.getX(i), p.getZ(i)), a = u - RU, b = v - RV - t.getX(i) * RP, [c, d] = uv(p.getX(i) + n.getX(i) * .3, p.getZ(i) + n.getZ(i) * .3), w = Math.min(1, Math.max(0, (p.getY(i) - 2.47) / 3.78)) * A / 2, k = Math.round((Math.atan2(d - RV - t.getX(i) * RP, c - RU) - w) / A), e = Math.atan2(b, a) - w - k * A; t.setY(i, ((k + 6) % 6 + Math.atan2(Math.sin(e), Math.cos(e)) / A) * .5); } return q; };
export const STONE = { vpars: 'varying vec2 vS;', vert: 'vS=uv;', pars: `varying vec2 vS; uniform vec3 uGS[23]; const vec3 GV[23]=vec3[23](${VEIN.map(v => `vec3(${v.map(f)})`).join(',')}); const int GK[23]=int[23](${KIND.join(',')});
// 돌 알갱이: 가장 가까운 알갱이의 난수와, 둘째로 가까운 것과의 거리 차
vec2 grain(vec2 p){ vec2 i=floor(p), q=fract(p); float a=9., b=9., id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(float(x),float(y)), c=i+g; float r=h21(c); vec2 o=g+.15+.7*vec2(r,fract(r*57.31))-q; float d=dot(o,o); if(d<a){ b=a; a=d; id=fract(r*91.7); } else b=min(b,d); } return vec2(id,sqrt(b)-sqrt(a)); }\n`,
  albedo: `int gk=int(vS.x+.5), gt=GK[gk]; vec3 ga=uGS[gk], gb=GV[gk]; vec2 g0=vec2(vS.y,vW.y), gq=g0+float(gk)*vec2(1.7,.9); float gd=distance(vW,cameraPosition), g1=texture2D(uN,gq*.23).r, g2=texture2D(uN,gq*1.3).g, nr=smoothstep(7.,2.,gd), g3=mix(.5,texture2D(uN,gq*7.).b,smoothstep(26.,7.,gd)); vec3 gc=ga;
    if(gt==0||gt==3){ vec2 gr=nr>0.?grain(gq*(gt==0?125.:84.)):vec2(.5); float ed=smoothstep(.0,.16,gr.y); gc=ga*(.86+.20*g1+.10*g2); vec3 gm;
      if(gt==0){ gm=gr.x<.20?gb:gr.x<.52?ga*1.32+.02:gr.x<.60?gb*1.9:ga*(.88+.3*gr.x); gm*=.90+.10*ed; }
      else { gm=ga*(.70+.55*gr.x); gm=mix(gm,gb,step(.80,gr.x)*(.35+.65*ed)); gm+=gb*step(.955,gr.x)*1.1*ed; }
      gc=mix(gc,gm*(.88+.24*g2),nr); gc=mix(gc,gt==0?gb:gb*.8,smoothstep(.66,.86,g3)*.16); }
    else if(gt==1){ float ly=texture2D(uN,vec2(gq.x*.06,gq.y*.85+g1*.22)).r, lz=texture2D(uN,vec2(gq.x*.10,gq.y*4.1+g2*.16)).g, lw=texture2D(uN,vec2(gq.x*.9,gq.y*13.)).r; gc=mix(ga,gb,smoothstep(.38,.72,ly)*.50+smoothstep(.45,.75,lz)*.26); gc*=.90+.12*g3+.10*mix(.5,lw,nr); if(nr>0.) gc*=1.-.10*nr*step(.86,grain(gq*vec2(110.,150.)).x); }
    else if(gt==2){ float w=gq.x*.8+gq.y*.55+g1*3.2+g2*.5, v1=1.-smoothstep(.0,.13,abs(fract(w*.42)-.5)), v2=1.-smoothstep(.0,.05,abs(fract(w*1.13+g2)-.5)); gc=mix(ga*(.93+.14*g2),gb,max(v1*.62*g2*1.5,v2*.38)); gc*=.96+.08*g3; }
    else if(gt==4){ vec2 tq=g0*6., tf=fract(tq)-.5, ti=floor(tq); float nt=smoothstep(26.,7.,gd), r=length(tf), dm=abs(tf.x)+abs(tf.y), cr=length(abs(tf)-.5), odd=step(.5,fract((ti.x+ti.y)*.5)), an=atan(tf.y,tf.x), pt=.27+.07*cos(an*8.); float ink=odd>.5?smoothstep(.035,.0,abs(dm-.30))+smoothstep(.08,.05,r)+smoothstep(.03,.0,abs(r-.17)):smoothstep(.03,.0,abs(r-pt))+smoothstep(.09,.05,r)+.35*step(r,pt); ink+=smoothstep(.03,.0,abs(cr-.20))+.5*step(cr,.12); float tb=texture2D(uN,g0*1.9+3.).g; gc=mix(ga,gb*(.8+.6*tb),min(ink,1.)*.80*nt+.16*(1.-nt)); gc*=1.-.42*smoothstep(.470,.488,max(abs(tf.x),abs(tf.y)))*nt; gc*=.93+.10*h21(ti+3.); }
    else { gc=ga*(.80+.36*g1+.10*g2); gc=mix(gc,gb,smoothstep(.60,.78,g3)*.35); if(nr>0.){ vec2 gr=grain(gq*62.); gc=mix(gc,gr.x<.3?gb*.9:ga*1.12,nr*.35*step(.5,fract(gr.x*7.3))); } gc*=1.-.22*(1.-smoothstep(.0,.02,abs(fract(vW.y/1.26)-.5))); }
    diffuseColor.rgb=gc;`,
  rough: 'roughnessFactor=gt==4?.16:gt==2?.34:gt==3?.44:gt==1?.78:.62;',
  emit: 'totalEmissiveRadiance+=max(diffuseColor.rgb,vec3(.05))*vec3(1.,.83,.60)*uLamp*(.13+.95*exp(-abs(vW.y-2.45)*1.7)+.45*exp(-vW.y*1.2)+.40*smoothstep(3.6,6.25,vW.y));' };
export const EXTRA = { GardenLamp: 'totalEmissiveRadiance+=vec3(1.,.92,.78)*uLamp*2.4;', InkLight: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.9,.7)*uLamp*.75;', InkDark: '', GLine: `{ float gd=length(sq(vW)-vec2(${f(CU)},${f(CV)})), gp=pow(.5+.5*sin(gd*.62+uT*1.1),10.); totalEmissiveRadiance+=vec3(1.,.80,.48)*uLamp*(.28+1.5*gp); }`, CoreStone: `{ vec2 gq=sq(vW)-vec2(${f(CU)},${f(CV)}); float gr=length(gq), ga=atan(gq.y,gq.x)/6.2832*23., gl=smoothstep(.10,.03,abs(fract(ga)-.5)/23.*6.2832*gr*2.)*smoothstep(.25,.6,gr); totalEmissiveRadiance+=vec3(1.,.82,.52)*uLamp*(gl*.35+.9*smoothstep(.10,.0,abs(gr-.16))+.30*pow(.5+.5*sin(gr*7.-uT*1.2),8.)*texture2D(uN,vW.xz*.8).r); }` };
// 지하의 사람은 햇빛과 하늘빛 대신 벽의 영상에서 나오는 빛을 받는다
Object.assign(DOWN, { albedo: `float inH=0.; if(vW.y<-1.1){ vec2 hq=sq(vW); inH=step(${f(HS)},hq.y)*step(hq.y,${f(SS)})*step(hq.x,${f(HB)}); } vec3 hB=diffuseColor.rgb; diffuseColor.rgb*=1.-.80*inH;`, emit: 'totalEmissiveRadiance+=inH*max(hB,vec3(.06))*(vec3(.95,.72,.55)*(.17+.16*vN0.x)+vec3(.45,.6,1.)*.06);' });

// ── 낱말 그림: r 글자, g 글자마다 다른 난수
const FONT = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","Noto Sans Thai","Noto Sans Devanagari","Noto Sans Ethiopic",system-ui,sans-serif';
function wordTex(W, H, draw) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle';
  // 글꼴이 없어 네모로 나오는 말은 그리지 않는다
  const t = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), look = s => { t.canvas.width = 40; t.canvas.height = 40; t.font = `28px ${FONT}`; t.fillText(s, 4, 30); return t.getImageData(0, 0, 40, 40).data.join(); }, none = look('\u{10FFFE}'), ok = s => look([...s][0]) !== none, R = []; let k = 0;
  const put = (s, u, v, h, w = 600) => { if (!ok(s)) return true; x.font = `${w} ${h}px ${FONT}`; const m = x.measureText(s).width / 2 + h * .22, b = [u - m, v - h * .62, u + m, v + h * .62]; if (b[0] < 8 || b[1] < 4 || b[2] > W - 8 || b[3] > H - 4 || R.some(r => b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1])) return false; R.push(b); x.fillStyle = `rgb(255,${40 + (k++ * 97) % 215},0)`; x.fillText(s, u, v); return true; };
  draw(put, W, H); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.NoColorSpace; tx.anisotropy = 8; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; return tx;
}
const spread = (put, list, u0, u1, H, big, h0, h1, seed) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; put(big, (u0 + u1) / 2, H * .5, H * .30, 700); for (const w of list) for (let i = 0, h = h0 + r() * (h1 - h0); i < 260; i++, h *= i % 40 ? 1 : .86) if (put(w, u0 + r() * (u1 - u0), r() * H, h)) break; };
const pair = (a, b, seed) => wordTex(1536, 768, (put, W, H) => { spread(put, WORDS[a], 20, W / 2 - 20, H, a, 44, 84, seed); spread(put, WORDS[b], W / 2 + 20, W - 20, H, b, 44, 84, seed + 9); });

// ── 지하의 벽과 영상. 광장 좌표 (u, v, 높이)로 셈하고 바닥에는 벽의 영상이 비친다
const H3 = TR * Math.sqrt(3) / 2, Z0 = -D + 1.05, V0 = (HS + HN) / 2 - 6 * TR, HALL = `
uniform sampler2D tWall,tA,tB; varying vec3 vW,vN; varying vec2 vU;
float ridge(float x, float s){ return texture2D(uN,vec2(x*s,s*3.1)).r-.5+(texture2D(uN,vec2(x*s*3.7,s*7.)).g-.5)*.30; }
int triAt(vec2 p){ float x=p.x/${f(TR / 2)}, k=floor(x), q=fract(x), y=p.y/${f(H3)}; float e=mod(k,2.); return int(e<.5?(y<q?k:k-1.):(y<1.-q?k-1.:k)); }
vec3 triMedia(vec2 p, float id){ // 동쪽 벽: 겹친 산줄기 너머로 날이 밝고 저문다. 삼각판마다 빛 한 점이 떠오른다
  float d=.5+.5*sin(uT*.045-.4), y=p.y/${f(H3)}; vec3 c=mix(mix(vec3(.10,.10,.26),vec3(1.05,.50,.22),d),mix(vec3(.012,.02,.08),vec3(.15,.30,.62),d),smoothstep(.30,1.05,y+.10*(texture2D(uN,p*vec2(.03,.12)+uT*.004).r-.5)));
  vec2 sp=vec2(p.x-13.8,p.y-(.45+1.05*d)); float sr=length(sp); c+=mix(vec3(.35,.40,.60),vec3(1.4,.75,.30),d)*(smoothstep(.34,.31,sr)+.40*exp(-sr*1.1));
  for(int i=0;i<4;i++){ float q=float(i), h=1.12-.26*q+(1.15-.12*q)*ridge(p.x+q*9.1+uT*.010*(q+1.),.030+.011*q), a=smoothstep(.0,.03,h-p.y), m=smoothstep(h-1.0,h,p.y); vec3 far=mix(vec3(.10,.12,.24),vec3(.62,.36,.26),d), nr=mix(vec3(.010,.022,.040),vec3(.045,.085,.075),d); c=mix(c,mix(mix(far,nr,q/3.)*1.25,mix(far,nr,q/3.)*.55,m),a); }
  float r=h21(vec2(id,3.)), fy=fract(uT*(.028+.02*r)+r*7.); vec2 mp=vec2(p.x-(id+1.)*${f(TR / 2)}-.22*sin(uT*.3+id),p.y-fy*${f(H3)}); c+=vec3(1.,.86,.55)*(exp(-dot(mp,mp)*420.)*2.6+exp(-dot(mp,mp)*22.)*.30)*sin(fy*3.1416); return c*(.86+.28*h21(vec2(id,8.))); }
vec2 pt(float k){ return vec2(.75+k*.56,.62+.30*sin(k*1.7)+.22*sin(k*.61+1.)); }
vec3 starMedia(vec2 p, bool full){ // 남쪽 벽: 별 스물셋이 한 별로 이어진다
  vec3 c=mix(vec3(.030,.045,.13),vec3(.004,.007,.03),smoothstep(0.,3.2,p.y)); float b=texture2D(uN,rot(.35)*p*.055).r, b2=texture2D(uN,p*.21).g, l=exp(-pow((p.y-1.2-.12*p.x)*.9,2.)); c+=vec3(.16,.19,.38)*l*b*b2*1.6; vec2 g=p*7., i=floor(g); float r=h21(i), s=length(fract(g)-.5-(vec2(h21(i+3.),h21(i+9.))-.5)*.6); c+=step(.80,r)*smoothstep(.16,.0,s)*vec3(.9,.95,1.1)*(.35+.65*sin(uT*(.5+r)+r*60.)*.5+.3)*r;
  vec2 A=vec2(6.9,2.62); float da=length(p-A); c+=vec3(1.3,1.0,.62)*(exp(-da*da*160.)*2.+exp(-da*2.6)*.42);
  if(full) for(int k=0;k<23;k++){ float fk=float(k); vec2 q=pt(fk), w=A-q; float L=length(w), t=clamp(dot(p-q,w)/(L*L),0.,1.), e=length(p-q-w*t), ph=fract(uT*.09-fk/23.), on=smoothstep(ph*1.25-.35,ph*1.25,t)*step(t,ph*1.25); float dq=dot(p-q,p-q); c+=vec3(1.,.90,.68)*(exp(-dq*520.)*2.2+exp(-dq*30.)*.16)+vec3(.75,.85,1.)*smoothstep(.020,.004,e)*(.10+.95*on); } else c+=vec3(.10,.09,.07);
  return c; }
vec3 wordMedia(sampler2D T, vec2 q, vec2 p){ vec4 t=texture2D(T,q); float id=t.g/max(t.r,.02), on=.5+.5*sin(uT*.42+id*43.), a=texture2D(uN,p*.10+uT*.006).r; vec3 bg=vec3(.018,.020,.028)+vec3(.05,.065,.09)*pow(a,3.); return bg+mix(vec3(1.,.90,.72),vec3(.72,.86,1.),step(.5,fract(id*7.3)))*t.r*(.16+.95*on*on); }
vec3 poolMedia(vec2 p){ vec3 c=vec3(.010,.055,.070)+vec3(.02,.09,.10)*texture2D(uN,p*.35+uT*.01).r; for(int i=0;i<3;i++){ float q=float(i), T=uT*.16+q*.37, n=floor(T), h=fract(T); vec2 o=(vec2(h21(vec2(n,q)),h21(vec2(q,n+5.)))-.5)*1.5; float d=length(p-o), w=d-h*2.4; c+=mix(vec3(.25,.85,.90),vec3(1.,.78,.42),mod(n+q,2.))*exp(-w*w*160.)*(1.-h)*.9; } c+=vec3(1.,.8,.5)*pow(max(0.,1.-length(p)/1.66),3.)*.12; return c; }
vec3 warmAvg(){ return mix(vec3(.10,.11,.22),vec3(.62,.33,.19),.5+.5*sin(uT*.045-.4)); }
vec3 roomLight(vec3 p, vec3 n){ float a=${f(HB)}-p.x, b=p.y-${f(HS)}, c=p.x-(${f(HA)}); vec3 L=vec3(.095,.092,.098);
  L+=warmAvg()*(.30+.70*max(n.x,0.))*1.7/(1.+a*a*.06)*smoothstep(${f(HN + 5)},${f(HN - 3)},p.y); L+=vec3(.07,.09,.19)*(.3+.7*max(-n.y,0.))*1.5/(1.+b*b*.05); L+=vec3(.16,.155,.15)*(.3+.7*max(-n.x,0.))/(1.+c*c*.10);
  vec2 q=p.xy-vec2(-35.5,240.); float r=length(q); L+=vec3(1.,.84,.60)*(.35+.65*abs(n.z))*(.16*smoothstep(9.,2.,r)); L+=vec3(1.,.82,.56)*.30*smoothstep(3.6,.4,abs(p.y-258.6))*(.4+.6*n.z)*step(${f(HN - 3)},p.y); return L; }
void main(){ vec3 p=vec3(sq(vW),vW.y), N=normalize(vN); vec2 nn=vec2(N.x,-N.z); vec3 n=vec3(dot(nn,vec2(${f(Math.cos(turn))},${f(Math.sin(turn))})),dot(nn,vec2(${f(-Math.sin(turn))},${f(Math.cos(turn))})),N.y), c; `;
const vec = (a, b, c) => `vec3(${f(a)},${f(b)},${f(c)})`, BODY = {
  HallFloor: `vec3 pv=pave(p.xy,vec2(1.2,.6)); float g0=texture2D(uN,p.xy*1.9).r, g1=texture2D(uN,p.xy*.12).g; vec3 al=vec3(.17,.165,.16)*pv.x*(.75+.35*g0+.25*g1)*(1.-.45*pv.y); c=al*roomLight(p,vec3(0.,0.,1.))*2.1;
    vec3 V=normalize(vW-cameraPosition), R=V; R.y=-R.y; R.xz+=(vec2(texture2D(uN,p.xy*.9).r,texture2D(uN,p.xy*.9+.4).g)-.5)*.05+(vec2(h21(floor(p.xy*vec2(.83,1.66))),h21(floor(p.xy*vec2(.83,1.66))+7.))-.5)*.012; vec2 r2=vec2(R.x*${f(Math.cos(turn))}-R.z*${f(Math.sin(turn))},-R.x*${f(Math.sin(turn))}-R.z*${f(Math.cos(turn))}); vec3 r=vec3(r2,R.y), h; float F=.10+.62*pow(1.-clamp(-V.y,0.,1.),3.5); vec3 rc=vec3(.012); float tE=r.x>0.?(${f(HB - .07)}-p.x)/r.x:(${f(HA + .05)}-p.x)/r.x, tS=r.y<0.?(${f(HS + .05)}-p.y)/r.y:1e4;
    if(tE<tS){ h=p+r*tE; if(r.x>0.){ vec2 q=vec2(h.y-${f(V0)},h.z-${f(Z0)}); if(q.x>0.&&q.x<${f(12 * TR)}&&q.y>0.&&q.y<${f(H3)}) rc=triMedia(q,float(clamp(triAt(q),0,22))); } else if(h.y>231.&&h.y<251.&&h.z>${f(-D + .6)}&&h.z<${f(-D + 3.94)}) rc=wordMedia(tWall,vec2((h.y-231.)/20.,(h.z-${f(-D + .6)})/3.34),h.yz); }
    else { h=p+r*tS; vec2 q=vec2(${f(HB - 1.6)}-h.x,h.z-${f(-D + .45)}); if(q.x>0.&&q.x<${f(HB - HA - 3.2)}&&q.y>0.&&q.y<3.65) rc=starMedia(q,false); } c+=rc*F*smoothstep(3.2,.2,h.z+${f(D)}-1.5);`,
  HallWall: `float s0=texture2D(uN,vec2(p.x+p.y,p.z)*.35).r, s1=texture2D(uN,vec2((p.x+p.y)*2.,p.z*1.1)).g; vec2 bq=abs(fract(vec2((p.x+p.y)/1.5,(p.z+${f(D)})/1.11))-.5); c=vec3(.13,.13,.14)*(.70+.35*s0+.2*s1)*(1.-.35*smoothstep(.485,.497,max(bq.x,bq.y)))*roomLight(p,n)*2.2; c+=vec3(1.,.80,.52)*.10*exp(-(p.z+${f(D)})*2.2);`,
  HallCeil: 'c=vec3(.055,.055,.06)*roomLight(p,n)*1.6+vec3(1.,.84,.6)*.035*smoothstep(7.5,2.,length(p.xy-vec2(-35.5,240.)));', HallBench: 'c=vec3(.16,.13,.105)*(.8+.4*texture2D(uN,p.xy*2.).r)*roomLight(p,n)*2.2;', HallLamp: 'c=vec3(1.,.84,.58)*1.25;',
  HallTri: `vec2 q=vec2(p.y-${f(V0)},p.z-${f(Z0)}); c=triMedia(q,float(clamp(triAt(q),0,22)))*1.15;`, HallStar: `vec2 q=vec2(${f(HB - 1.6)}-p.x,p.z-${f(-D + .45)}); q.y*=3.15/3.65; c=starMedia(q,true)*1.1;`, HallWord: `c=wordMedia(tWall,vec2((p.y-231.)/20.,(p.z-${f(-D + .6)})/3.34),p.yz);`, HallWordA: `c=wordMedia(tA,vec2((p.y-256.2)/5.,(p.z-${f(-D + 1.25)})/2.5),p.yz);`, HallWordB: `c=wordMedia(tB,vec2((261.2-p.y)/5.,(p.z-${f(-D + 1.25)})/2.5),p.yz);`, HallPool: 'c=poolMedia(p.xy-vec2(-35.5,240.))*1.6;' };
const hallU = { ...U, tWall: { value: null }, tA: { value: null }, tB: { value: null } };
export const hallMaterial = n => new THREE.ShaderMaterial({ uniforms: hallU, side: /Tri|Word|Star/.test(n) ? THREE.DoubleSide : THREE.FrontSide, vertexShader: 'varying vec3 vW,vN; varying vec2 vU; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: HEAD + PAVE + HALL + BODY[n] + ' gl_FragColor=vec4(max(c,0.),1.); }' });

export class Garden {
  constructor(scene, model, outside) {
    this.outside = outside; this.halls = model.children.filter(m => /^Hall/.test(m.name)); this.on = true; this.k = 0;
    hallU.tA.value = pair('자유', '희생', 7); hallU.tB.value = pair('감사', '평화', 21);
    hallU.tWall.value = wordTex(3072, 512, (put, W, H) => { P.names.forEach(([ko], i) => { const c = i % 8, r = Math.floor(i / 8), n = r === 2 ? 7 : 8, u = (c + .5) * W / n, v = (r + .5) * H / 3 - 4; put(ko, u, v - 24, ko.length > 6 ? 46 : 58, 700); const s = i === 22 ? 'Korea' : NATIVE[i].split(' · ')[0]; put(s, u, v + 42, 38, 500); }); });
    // 빛줄기: 기둥 꼭대기에서 높이 92m의 한 점으로
    const A = new Float32Array(RN * 3), top = this.top = sq(RU, RV + (RN - 1) * RP / 2, 92); for (let i = 0; i < RN; i++) A.set(sq(RU, RV + i * RP, 6.1), i * 3); const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 1, 1, 1).translate(0, .5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 3)); g.instanceCount = RN; this.u = { ...U, uBeam: { value: 0 }, uTop: { value: new THREE.Vector3(...top) } };
    const add = { uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
    const m = this.beams = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...add, vertexShader: 'attribute vec3 aP; uniform vec3 uTop; varying vec2 vQ; varying vec3 vW; varying float vI; void main(){ float t=position.y; vec3 c=mix(aP,uTop,t), d=normalize(uTop-aP), s=normalize(cross(d,cameraPosition-c)); float w=max(.13,distance(cameraPosition,c)*.0011); vW=c+s*position.x*w; vQ=vec2(position.x,t); vI=.13/w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: 'uniform float uBeam; varying vec2 vQ; varying vec3 vW; varying float vI;\n' + HEAD + ' void main(){ float x=1.-abs(vQ.x), a=texture2D(uN,vW.xy*.03+vec2(uT*.012,-uT*.02)).r, b=texture2D(uN,vW.zy*.11-vec2(uT*.03,0.)).g; float k=x*x*(.45+.85*a*b*1.6)*mix(1.15,.62,vQ.y)*smoothstep(0.,.004,vQ.y); gl_FragColor=vec4(vec3(.80,.90,1.)*k*uBeam*mix(.40,1.,vI)*.62,1.); }' })); m.frustumCulled = false; m.renderOrder = 8;
    const s = this.star = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...add, vertexShader: 'uniform vec3 uTop; varying vec2 vQ; void main(){ vQ=position.xy; vec4 e=viewMatrix*vec4(uTop,1.); e.xy+=position.xy*max(3.2,-e.z*.012); gl_Position=projectionMatrix*e; }', fragmentShader: 'uniform float uBeam; varying vec2 vQ; void main(){ float r=length(vQ); if(r>1.) discard; gl_FragColor=vec4(vec3(.85,.93,1.)*(exp(-r*r*26.)*1.5+pow(1.-r,3.)*.35)*uBeam,1.); }' })); s.frustumCulled = false; s.renderOrder = 8; scene.add(m, s);
    this.card = $('#stone'); this.lines = ['b', 'span', 'p', 'small'].map(k => this.card.querySelector(k)); this.at = null; addEventListener('lang', () => this.twice()); this.card.querySelector('.x').onclick = () => { this.shut = this.at; this.show(null); }; const step = d => this.visit?.(((this.at >= 0 ? this.at : d > 0 ? -1 : RN) + d + RN) % RN); this.card.querySelector('.p').onclick = () => step(-1); this.card.querySelector('.n').onclick = () => step(1);
  }
  // 안내: 0~22 기둥, -1 정원 소개, -2 프리덤 홀 소개, null 닫기
  show(i) {
    if (i === this.at) return; this.at = i; this.card.hidden = i === null; if (i === null) return; const [b, s, p, n] = this.lines, k = i === -1 ? 'garden' : 'hall';
    if (i < 0) { say(b, k + '.name'); say(s, k + '.sub'); say(p, k + '.text'); say(n, k + '.note'); }
    else { const c = P.names[i][0]; say(b, 'country.' + c); say(s, i === 22 ? 'stone.korea' : NATIVE[i]); say(p, 'fact.' + c); say(n, 'stone.nth', { n: i + 1, note: 'note.' + c }); }
    this.twice();
  }
  // 영어에서는 나라 이름이 그 나라 말과 같을 때가 있다. 같은 줄은 한 번만 보인다
  twice() { const [b, s] = this.lines; s.style.display = s.textContent === b.textContent ? 'none' : ''; }
  // 누른 자리의 기둥. 없으면 -1
  pick(camera, x, y) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x, y), camera); const o = r.ray.origin, d = r.ray.direction, a = uv(o.x, o.z), b = uv(o.x + d.x, o.z + d.z), e = [b[0] - a[0], b[1] - a[1]], k = e[0] ** 2 + e[1] ** 2; let best = 160, hit = -1; if (o.y < -.5) return -1; for (let i = 0; i < RN; i++) { const p = [RU - a[0], RV + i * RP - a[1]], t = (p[0] * e[0] + p[1] * e[1]) / k, h = o.y + d.y * t; if (t > 0 && t < best && Math.hypot(p[0] - e[0] * t, p[1] - e[1] * t) < .62 && h > 0 && h < 6.4) { best = t; hit = i; } } return hit; }
  spot(i) { const v = RV + i * RP; return [sq(RU + 3.7, v + .9, 1.72), sq(RU, v, 1.80)]; }
  lit(hour, winter) { const [a, b] = winter ? [19, 22] : [20, 23]; return hour >= a && hour < b; }
  update(dt, hour, winter, camera, free) {
    const p = camera.position, [u, v] = uv(p.x, p.z), w = this.on && this.lit(hour, winter) ? 1 : 0; this.k += (w - this.k) * (1 - Math.exp(-dt * 1.6)); this.u.uBeam.value = this.k; this.beams.visible = this.star.visible = this.k > .01;
    const inn = this.inside = p.y < -1.1 && u > HA && u < HB && v > HS && v < SS - .4, near = Math.hypot(u + 39, v - 262) < 60 || inn; for (const m of this.halls) m.visible = near;
    const e = camera.matrixWorld.elements, back = inn && -(e[8] * sq(0, 1)[0] - e[8] * sq(0, 0)[0] + e[10] * (sq(0, 1)[2] - sq(0, 0)[2])) < .25; if (back !== this.hid) { this.hid = back; for (const m of this.outside) m.visible = !back; }
    // 걸어서 볼 때: 멀어지면 안내를 닫고, 지하에 들어서면 프리덤 홀 안내를 한 번 보인다
    if (free) { if (inn !== this.was && inn && this.at !== -2) this.show(-2); else if (this.at !== null && (this.at === -2 ? !inn : Math.hypot(u - RU, v - (this.at < 0 ? CV : RV + this.at * RP)) > (this.at < 0 ? 30 : 7) || p.y < -1)) this.show(null); } this.was = inn;
    if (free && p.y > .5 && p.y < 4.5 && u > RU - 4 && u < RU + 4) { const i = Math.round((v - RV) / RP); if (i >= 0 && i < RN && i !== this.shut) { this.show(i); this.shut = null; } }
  }
}
