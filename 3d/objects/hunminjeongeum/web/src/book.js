import * as THREE from 'three';
import { GLYPH, PAPER } from './paper.js';
// 책: 접힌 종이(해례본 33장, 언해본 15장)와 앞뒤 표지를 인스턴스로 그리고, 실로 꿰맨다. 글자와 테두리는 셰이더가 본문 자료를 읽어 그린다
// C: 책의 크기와 휨(curve.js), S: 판면. fw·fh 접힌 자리와 위 테두리에서 잰 테두리의 너비와 높이, ft 위 여백, hb 판심의 반(cm)
export const HAE_S = { fw: 16.8, fh: 23.3, ft: 3.4, hb: .42, title: '訓民正音', tw: 3.5, th: 14.6, te: 2.75 }, EON_S = { eon: true, fw: 17.6, fh: 21.4, ft: 7.4, hb: .5, title: '訓民正音諺解', tw: 3.7, th: 19.4, te: 2.6 };
const f = v => v.toFixed(5), NT = 8;
export function makeBook(P, base, C, S) {
  const { N, PW, PH, TH, CT, S0, T, NL, NK, KS, spine, block, leaf } = C, E = !!S.eon, W = PW * 100, H = PH * 100, Wf = W.toFixed(2), Hf = H.toFixed(2), { D } = P, U = { ...base, uCurve: { value: null }, uHi: { value: new THREE.Vector4(0, 0, 0, 0) }, uSpot: { value: new THREE.Vector3(0, 1, 0) }, uSpotC: { value: new THREE.Vector3() }, uPsi: { value: 0 }, uTop: { value: new THREE.Vector2() } }, gid = c => D.glyphs.indexOf(c) + 1;
  const cur = new Float32Array(NK * NL * 2 * 4), tex = new THREE.DataTexture(cur, NK, NL * 2, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true; U.uCurve.value = tex;

  // ── 한 장의 꼴: 겉면(앞 - 둥근 접힘 - 뒤)과 위, 아래, 등 쪽의 잘린 면. a = (곡선 번호, 두께 방향의 각도, 위아래 0~1, 종류)
  const a = [], ix = [], ring = []; for (let k = 0; k < NK; k++) ring.push([k, 0]); for (let j = 1; j < 6; j++) ring.push([NK - 1, j / 6 * Math.PI]); for (let k = NK - 1; k >= 0; k--) ring.push([k, Math.PI]);
  const quad = (p, q, r, s) => ix.push(p, r, q, q, r, s);
  ring.forEach(([k, an]) => { for (let t = 0; t <= NT; t++) a.push(k, an, t / NT, 0); }); for (let i = 0; i < ring.length - 1; i++) for (let t = 0; t < NT; t++) { const o = i * (NT + 1) + t; quad(o, o + 1, o + NT + 1, o + NT + 2); }
  for (const t of [0, 1]) { const o = a.length / 4; for (let k = 0; k < NK; k++) a.push(k, 0, t, 1 + t, k, Math.PI, t, 1 + t); for (let k = 0; k < NK - 1; k++) { const q = o + k * 2; t ? quad(q, q + 1, q + 2, q + 3) : quad(q + 1, q, q + 3, q + 2); } }
  { const o = a.length / 4; for (let t = 0; t <= NT; t++) a.push(0, 0, t / NT, 3, 0, Math.PI, t / NT, 3); for (let t = 0; t < NT; t++) { const q = o + t * 2; quad(q, q + 1, q + 2, q + 3); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(a.length / 4 * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a.flatMap((v, i) => i % 4 === 3 ? [] : [0]), 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(a, 4)); g.setAttribute('id', new THREE.InstancedBufferAttribute(Float32Array.from({ length: NL }, (_, i) => i), 1)); g.setIndex(ix); g.instanceCount = NL;

  const VERT = `
attribute vec4 a; attribute float id; uniform highp sampler2D uCurve; varying vec3 vA; varying vec2 vS; flat varying float vId; flat varying int vK; varying vec3 vWT;
const float KS[${NK}]=float[](${KS.map(f)});
void leafAt(out vec3 p, out vec3 n){
  int k=int(a.x), r=int(id)*2; vec3 A=texelFetch(uCurve,ivec2(k,r),0).xyz, B=texelFetch(uCurve,ivec2(k,r+1),0).xyz, c=mix(A,B,a.z); float cov=(id<.5||id>${NL - 1}.-.5)?1.:0., h=mix(${f(TH * .5 * .93)},${f(CT * .5)},cov);
  vec3 d=vec3(-cos(c.z),sin(c.z),0.), m=vec3(sin(c.z),cos(c.z),0.), o=m*cos(a.y)+d*sin(a.y); float ex=cov*.0016;                                  // 표지는 사방으로 조금 크다
  p=vec3(c.xy,(a.z-.5)*(${f(PH)}+ex*2.))+o*h+d*(cov*.0012*step(${NK - 2}.5,a.x)); n=a.w<.5?o:a.w<2.5?vec3(0.,0.,a.w*2.-3.):-d; vS=vec2(KS[k],a.z); vA=vec3(a.y,h*200.,a.x); vK=int(a.w+.5); vId=id; vWT=d;
}
`;
  const banT = [...'正音'].map(gid), banH = [...'正音解例'].map(gid), num = [...'一二三四五六七八九十廿'].map(gid), tit = [...S.title].map(gid);
  const FRAG = `
varying vec3 vA; varying vec2 vS; flat varying float vId; flat varying int vK; varying vec3 vWT; uniform highp usampler2D ${E ? 'uERec, uEGrid' : 'uCells'}; uniform vec4 uHi; uniform vec3 uSpot, uSpotC; uniform float uPsi; uniform vec2 uTop;
${GLYPH(D)}
#define FOX (vId<.5?.25:.5)
${PAPER}
#define RELIEF .000045
const float FT=${f(S.ft)}, FH=${f(S.fh)}, FW=${f(S.fw)}, HB=${f(S.hb)}, AW=FW-HB-.33;
int NUM(int i){ int t[10]=int[](${num.slice(0, 10)}); return t[i]; }
// 나무판에서 찍힌 먹: 가장자리가 조금 떨리고, 농담이 고르지 않고, 군데군데 덜 묻는다
float bleed(vec2 p, float o){ return (texture2D(uNz,(p+o)/3.1).g-.5)*.024+(texture2D(uFib,(p+o)/1.9).r-.5)*.03; }
// 면 하나에 찍힌 먹의 양. X, Y는 읽는 사람이 본 면의 왼쪽 위에서 잰 cm, back: 뒷면, w: 화소 크기
// hit: 짚은 구절의 바탕, ch: 글자 번호
${E ? `float page(int pg, bool back, vec2 p, vec2 dx, vec2 dy, float w, bool full, out float hit){
  hit=0.; float q=back?${Wf}-p.x:p.x, y=p.y-FT, ink=0.; float jit=full?bleed(p,float(pg)*3.7+51.):0.; if(y<-.4||y>FH+.4) return 0.;
  vec2 wob=(texture2D(uNz,p/23.+float(pg)*.17).rg-.5)*.12; float yy=y+wob.y, qq=q+wob.x*smoothstep(.5,2.,q), oR=FW-qq, wk=w*.8, br=.72+.5*texture2D(uNz,p/5.3+float(pg)*.31).b;
  // 테두리: 굵은 줄 안에 가는 줄(사주쌍변). 해례본보다 굵고 거칠다
  float thick=max(cover(.13+jit*1.4-abs(oR-.13),wk),max(cover(.13+jit*1.4-abs(yy-.13),wk),cover(.13+jit*1.4-abs(yy-FH+.13),wk))*step(q,FW)), thin=max(cover(.016+jit*.5-abs(oR-.32),wk)*step(.30,yy)*step(yy,FH-.30),max(cover(.016+jit*.5-abs(yy-.32),wk),cover(.016+jit*.5-abs(yy-FH+.32),wk))*step(HB,q)*step(q,FW-.30));
  ink=max(thick*step(-.02,yy)*step(yy,FH+.02),thin*smoothstep(.55,.8,br));
  // 판심: 위아래의 넓은 먹 띠(대흑구), 마주 보는 어미 둘, 책 이름 正音, 장 차례
  if(q<HB+.1){
    float s=yy/FH, k=cover(.016+jit*.4-abs(q-HB),wk)*step(0.,yy)*step(yy,FH); if(q<HB){ float t=q/HB, m=cover(HB-.035-q,wk);
      k=max(k,m*max(step(s,.186)*step(.012,s),step(.818,s)*step(s,.988))); k=max(k,max(cover(.016-abs(yy-.193*FH),wk),cover(.016-abs(yy-.811*FH),wk)));
      k=max(k,m*cover(min(yy-.199*FH,FH*(.212+.024*t*t)-yy)+jit,wk)); k=max(k,m*cover(min(FH*.805-yy,yy-FH*(.792-.024*t*t))+jit,wk));
      float em=.86, gy=(s-.252)*FH/em, gx=.5+(back?-q:q)/em; int gi=int(floor(gy)); if(gy>=0.&&gy<2.){ int tt[2]=int[](${banT}); k=max(k,cover(glyphD(tt[gi],vec2(gx,fract(gy)),dx/em,dy/em)*em+jit*.7+.008,w)); }
      int no=pg/2+1, d1=no/10, d0=no%10, cnt=d1+(d0>0?1:0); float e2=.70, ny=(s-.728)*FH/e2+float(cnt)*.5; int ni=int(floor(ny)); if(ny>=0.&&ni<cnt) k=max(k,cover(glyphD(d1>0&&ni==0?NUM(9):NUM(d0-1),vec2(.5+(back?-q:q)/e2,fract(ny)),dx/e2,dy/e2)*e2+jit*.7+.008,w));
    } ink=max(ink,k);
  }
  // 줄, 그리고 표(uEGrid)에서 이 자리에 걸치는 글자들을 찾아 그린다. 큰 글자, 한자의 소리, 두 줄 협주가 크기만 다르다
  const float CWD=${f(D.eon.cw)}, EH=${f(D.eon.h)}; float ex=back?q-HB:FW-.33-q, ey=y-.35, ld=round(ex/CWD); if(ld>.5&&ld<6.5&&q>HB) ink=max(ink,cover(.012+jit*.6-abs(ex+(back?1.:-1.)*(qq-q)-ld*CWD),wk)*smoothstep(.60,.84,br)*.92*step(.1,yy)*step(yy,FH-.1));
  int c=int(floor(ex/CWD)), b=int(floor(ey/EH*${D.eon.nb}.)); if(c>=0&&c<7&&b>=0&&b<${D.eon.nb}) for(int j=0;j<8;j++){
    int n=int(texelFetch(uEGrid,ivec2(c*8+j,pg*${D.eon.nb}+b),0).r)-1; if(n<0) break; ivec2 o=ivec2((n%256)*2,n/256); vec4 e0=vec4(texelFetch(uERec,o,0)), e1=vec4(texelFetch(uERec,o+ivec2(1,0),0)); vec2 ce=e0.yz/3000., em=e1.xy/20000.; float half_=e1.w/3000.;
    if(full){ float lx=(ex-float(c)*CWD)/CWD, in_=e1.z<.5?1.:e1.z<1.5?1.-smoothstep(.49,.52,lx):smoothstep(.49,.52,lx); in_*=smoothstep(.02,.10,lx)*(1.-smoothstep(.90,.98,lx))*step(abs(ey-ce.y),half_+.02); hit=max(hit,in_*((float(n)>=uHi.x&&float(n)<uHi.y?1.:0.)+(float(n)>=uHi.z&&float(n)<uHi.w?.4:0.))); }
    vec2 jj=h22(vec2(float(n)*.37,float(pg)+.5))-.5, g=vec2(ce.x+jj.x*.05-ex,ey-ce.y-jj.y*.05)/em+.5; g.x+=(g.y-.5)*jj.y*.05; float me=min(em.x,em.y); ink=max(ink,cover(glyphD(int(e0.x),g,dx/em,dy/em)*me+.006*me+jit*1.1,w));
  } return ink;
}` : `float page(int pg, bool back, vec2 p, vec2 dx, vec2 dy, float w, bool full, out float hit){
  hit=0.; float q=back?${Wf}-p.x:p.x, y=p.y-FT, ink=0.; bool yei=pg<8, fill=pg<4; float jit=full?bleed(p,float(pg)*3.7):0.; if(y<-.4||y>FH+.4) return 0.;
  vec2 wob=(texture2D(uNz,p/23.+float(pg)*.13).rg-.5)*.10; float yy=y+wob.y, qq=q+wob.x*smoothstep(.5,2.,q);
  // 테두리: 굵은 줄 안에 가는 줄(사주쌍변)
  float oR=FW-qq, wk=w*.8, br=.72+.5*texture2D(uNz,p/5.3+float(pg)*.31).b;
  float thick=max(cover(.10+jit-abs(oR-.10),wk),max(cover(.10+jit-abs(yy-.10),wk),cover(.10+jit-abs(yy-FH+.10),wk))*step(q,FW)); float thin=max(cover(.016+jit*.5-abs(oR-.29),wk)*step(.27,yy)*step(yy,FH-.27),max(cover(.016+jit*.5-abs(yy-.29),wk),cover(.016+jit*.5-abs(yy-FH+.29),wk))*step(HB,q)*step(q,FW-.27));
  ink=max(thick*step(-.02,yy)*step(yy,FH+.02),thin*smoothstep(.55,.8,br));
  // 판심: 먹줄(흑구), 물고기 꼬리(어미), 책 이름, 장 차례. 접힌 자리에서 반씩 나뉜다
  if(q<HB+.1){
    float s=yy/FH, k=0.; k=cover(.016+jit*.4-abs(q-HB),wk)*step(0.,yy)*step(yy,FH); if(q<HB){
      k=max(k,cover(.30+jit-q,wk)*max(step(s,.268)*step(.012,s),step(.782,s)*step(s,.988)));
      k=max(k,max(cover(.016-abs(yy-.276*FH),wk),max(cover(.016-abs(yy-.614*FH),wk),cover(.016-abs(yy-.773*FH),wk))));
      float t=q/HB; k=max(k,cover(min(yy-.285*FH,FH*(.297+.018*t*t)-yy)+jit,wk)); k=max(k,cover(min(yy-.620*FH,FH*(.632+.018*t*t)-yy)+jit,wk));
      float em=yei?.80:.66, n0=yei?2.:4., gy=(s-(yei?.335:.319))*FH/em, gx=.5+(back?-q:q)/em; int gi=int(floor(gy)); if(gy>=0.&&gy<n0){ int tt[4]=int[](${banH}); k=max(k,cover(glyphD(tt[gi],vec2(gx,fract(gy)),dx/em,dy/em)*em+jit*.7+.006,w)); }
      int no=pg/2+1; if(!yei) no-=4; int d1=no/10, d0=no%10, cnt=(d1>1?1:0)+(d1>0?1:0)+(d0>0?1:0); float e2=.58, ny=(s-.688)*FH/e2+float(cnt)*.5; int ni=int(floor(ny)); if(ny>=0.&&ni<cnt){ int id=0, z=ni; if(d1>1){ if(z==0) id=NUM(d1-1); z--; } if(d1>0){ if(z==0) id=NUM(9); z--; } if(z==0&&d0>0) id=NUM(d0-1); k=max(k,cover(glyphD(id,vec2(.5+(back?-q:q)/e2,fract(ny)),dx/e2,dy/e2)*e2+jit*.7+.006,w)); }
    } ink=max(ink,k);
  }
  // 줄과 칸
  float cols=yei?7.:8., rows=yei?11.:13., cw=AW/cols, rh=(FH-.66)/rows, xr=back?q-HB:FW-.33-q, cx=xr/cw, cy=(y-.33)/rh; if(cx>-.02&&cx<cols+.02&&cy>=0.&&cy<rows){
    int c=clamp(int(floor(cx)),0,int(cols)-1), r=int(floor(cy)); float ln=round(cx), ld=abs((back?q-HB:FW-.33-qq)-ln*cw); if(ln>.5&&ln<cols-.5&&q>HB) ink=max(ink,cover(.011+jit*.55-ld,wk)*smoothstep(.62,.86,br)*(fill?.8:.92));
    uvec4 e=texelFetch(uCells,ivec2(c,pg*13+r),0); vec2 j=h22(vec2(float(pg*13+r),float(c)+.5))-.5; float ch=float(e.z); bool on=e.x>0u;
    if(on&&full){ vec2 z=abs(vec2(fract(cx)-.5,fract(cy)-.5)); float m=1.-smoothstep(.44,.5,z.x); hit=m*((ch>=uHi.x&&ch<uHi.y?1.:0.)+(ch>=uHi.z&&ch<uHi.w?.4:0.)); }
    bool sm=(e.y&32u)!=0u; float em=(sm?.62:1.)*rh*(yei?.80:.87)*(1.+j.x*.05); vec2 g=(vec2((1.-fract(cx))*cw,fract(cy)*rh)-vec2(cw*(sm?.63:.5)+j.x*.07,rh*.5+j.y*.07))/em+.5; float sk=j.y*(fill?.07:.03); g.x+=(g.y-.5)*sk;
    float wt=(fill?.004:.010)*em+jit*(fill?.5:1.); if(on) ink=max(ink,cover(glyphD(int(e.x),g,dx/em,dy/em)*em+wt,w));
    // 구두점과 사성 권점: 이웃 칸의 것도 살핀다
    for(int i=0;i<2;i++){ int rr=r-i; if(rr<0) break; uint fl=texelFetch(uCells,ivec2(c,pg*13+rr),0).y; if((fl&3u)!=0u){ vec2 o=vec2((1.-fract(cx)-((fl&3u)==1u?.83:.53))*cw,(cy-float(rr)-1.01)*rh); ink=max(ink,cover(.021+jit*.5-abs(length(o)-.078),w)); } }
    uint tn=(e.y>>2)&7u; if(tn>0u){ vec2 o=(g-.5)*em-em*vec2(tn<3u?-.44:.44,(tn==1u||tn==4u)?.40:-.40)*vec2(tn==2u&&false?.6:1.,1.); ink=max(ink,cover(.019+jit*.5-abs(length(o)-.07),w)); }
  } return ink;
}`}
// 표지: 치자로 물들인 누런 종이에 마름모와 연꽃 무늬를 눌러 새겼다(능화)
float neung(vec2 p){ vec2 g=mat2(.7071,.7071,-.7071,.7071)*p/2.1, c=fract(g)-.5, e=.5-abs(c); float l=min(e.x,e.y), ridge=smoothstep(.055,.03,l)-.8*smoothstep(.02,.008,l); float r=length(c), a=atan(c.y,c.x); float pet=.27*(.78+.22*abs(cos(a*4.))), fl=smoothstep(pet+.02,pet-.02,r)*(.65+.35*smoothstep(.0,.2,abs(sin(a*4.)))); fl-=smoothstep(.105,.085,r)*.55; fl+=smoothstep(.06,.045,r)*.7; vec2 k=abs(c)-.37; float dot4=smoothstep(.05,.035,length(k)); return max(ridge,max(fl,dot4*.8)); }
`;
  const patch = (m, depth) => { m.customProgramCacheKey = () => (E ? 'eon' : 'hae') + !!depth; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT);
    if (depth) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 LP,LN; leafAt(LP,LN); vec3 transformed=LP;'); return; }
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 LP,LN; leafAt(LP,LN); vec3 objectNormal=LN;').replace('#include <begin_vertex>', 'vec3 transformed=LP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG).replace('#include <map_fragment>', `
  bool cov=vId<.5||vId>${NL - 1}.-.5, back=vA.x>1.5708; int lf=int(vId+.5)-1; float s=vS.x*100., q=${Wf}-s, w0=1.; vec2 pp=vec2(back?${Wf}-q:q,vS.y*${Hf}); float hgt=0., rgh=.93, bmp=0., thru=0., gutter=0.;
  float edge=min(min(q,${Hf}-pp.y),pp.y); vec4 en=texture2D(uNz,vec2(vId*.37+s/9.,vId*.21+(vK==1?0.:.5)));
  if(vK==0){
    vec2 dx=dFdx(pp), dy=dFdy(pp); float w=clamp(.62*sqrt(max(dot(dx,dx),dot(dy,dy))),.0006,.2);
    // 닳은 가장자리: 귀퉁이가 둥글고 군데군데 해졌다
    if(!cov){ vec2 z=vec2(q,min(pp.y,${Hf}-pp.y)); float wr=texture2D(uNz,(pp+vId*3.1)/7.).r, bite=max(.0,wr-.60)*.9; vec2 e=max(.32-z,0.); if(z.y<bite*.28||length(e)>.32-.02||(min(z.x+.35,z.y+.1)<max(0.,texture2D(uNz,(pp+vId*5.)/11.).b-.76)*2.6)) discard; }
    if(cov){
      bool front=vId<.5, outer=front!=back; vec2 z=vec2(q,min(pp.y,${Hf}-pp.y)); vec2 e=max(.35-z,0.); if(length(e)>.34) discard;
      float ph; diffuseColor.rgb=hanji(pp*1.3,vId+40.,99.,ph);
      if(outer){ float n=neung(pp-vec2(0.,.6)), sp=texture2D(uNz,pp/14.).r, sm=texture2D(uNz,pp/37.+.2).g; vec3 c=mix(${E ? 'vec3(.300,.165,.052),vec3(.405,.240,.088)' : 'vec3(.38,.225,.062),vec3(.50,.32,.105)'},sp); c*=(.86+.3*(ph+.5)); c*=1.+n*.17; c=mix(c,vec3(.17,.09,.03),smoothstep(.52,.8,sm)*.5); float rub=smoothstep(.9,0.,edge+(sp-.5)*1.1); c=mix(c,vec3(.56,.44,.26),rub*.5); rgh=.60+.2*sp; hgt=n*1.5+ph*.35; bmp=1.3;
        if(front){ vec2 r=pp-vec2(1.5,1.7); vec2 sz=vec2(${f(S.tw)},${f(S.th)}); float d=min(min(r.x,sz.x-r.x),min(r.y,sz.y-r.y))+(en.g-.5)*.05; if(d>0.){ float h2; c=hanji(pp+9.,77.,min(d*2.,9.),h2)*vec3(1.02,1.0,.98); hgt=h2; rgh=.93; bmp=.8; float k=max(cover(.055-abs(d-.24),w),cover(.014-abs(d-.36),w)), em=${f(S.te)}; vec2 g=(r-vec2(sz.x*.5-em*.5,1.0))/vec2(em); g.y/=1.16; int gi=int(floor(g.y)); int t[${tit.length}]=int[](${tit}); if(g.y>=0.&&gi<${tit.length}){ vec2 f2=vec2(g.x,(fract(g.y)-.5)*1.16+.5); k=max(k,cover(glyphD(t[gi],f2,dx/em,dy/em)*em+.03+bleed(pp,3.)*.8,w)*(.80+.35*sp)); } c=mix(c,vec3(.018,.016,.015),clamp(k,0.,1.)*.93); } else hgt+=smoothstep(-.14,0.,d)*.0; }
        diffuseColor.rgb=c; }
      else { diffuseColor.rgb*=vec3(1.0,.97,.90); hgt=ph; bmp=.9; }
    } else {
      float ph, hit; bool fill=${E ? 'false' : 'lf<2'}; int pg=lf*2+(back?1:0); diffuseColor.rgb=hanji(pp,vId,edge,ph); if(fill) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.72,.55)*(1.+ph*.3),.45); hgt=ph; bmp=1.;
      float k=page(pg,back,pp,dx,dy,w,true,hit); vec2 pb=vec2(${Wf}-pp.x,pp.y); float bw=max(w,.05), dm;
      float o=page(lf*2+(back?0:1),!back,pb,vec2(-dx.x,dx.y)*3.,vec2(-dy.x,dy.y)*3.,bw,false,dm); float fib=texture2D(uFib,pp/3.7+vId*.3).r; diffuseColor.rgb*=1.-o*vec3(.115,.105,.08)*(.6+.8*fib);            // 뒷면 글자의 비침
      float dens=texture2D(uNz,(pp+vId*9.)/8.3).r, grain=texture2D(uFib,vec2(pp.x/5.,pp.y/1.1)+vId*.17).g; float sp=texture2D(uNz,(pp+vId)/1.7).a, am=fill?.94:clamp(.78+dens*.40-smoothstep(.54,.72,grain)*.12-smoothstep(.62,.9,fib)*.07-smoothstep(.58,.76,sp)*${E ? '.08' : '.24'},.55,.985); vec3 ic=fill?vec3(.022,.019,.017):vec3(.030,.025,.021);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.,.80,.42),clamp(hit,0.,1.)*.62); diffuseColor.rgb=mix(diffuseColor.rgb,ic,k*am); rgh=mix(.94,.80,k); hgt-=k*(fill?.0:.22);
      gutter=1.;
    }
  } else {
    // 잘린 면: 접힌 종이 두 겹과 그 사이의 틈
    float ph; diffuseColor.rgb=hanji(vec2(s*2.,vId*3.+pp.y),vId,.4,ph)*.95; if(cov) diffuseColor.rgb=vec3(.50,.38,.20); else { vec2 z=vec2(q,.0); float wr=texture2D(uNz,(vec2(back?${Wf}-q:q,vK==1?0.:${Hf})+vId*3.1)/7.).r; if(vK<3&&(max(.0,wr-.60)*.9*.28>.004||length(max(.32-vec2(q,0.),0.))>.30)) discard; diffuseColor.rgb*=.80+.25*h11(vId*3.3+floor(s*3.)); }
  }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;').replace('#include <normal_fragment_maps>', `
  { float fw=fwidth(pp.x)+fwidth(pp.y), fade=1.-smoothstep(.05,.16,fw); if(bmp>0.&&fade>0.){ vec2 dH=vec2(dFdx(hgt),dFdy(hgt))*bmp*RELIEF*fade; vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),r1=cross(Y,normal),r2=cross(normal,X); float dt=dot(X,r1); if(dt!=0.) normal=normalize(abs(dt)*normal-sign(dt)*(dH.x*r1+dH.y*r2)); } }`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if(vK==0&&!cov){ // 얇은 종이를 지나온 빛
    vec3 L=(viewMatrix*vec4(uSpot,1.)).xyz+vViewPosition; float d2=dot(L,L); float tr=max(-dot(normalize(L),normal),0.); reflectedLight.directDiffuse+=uSpotC/d2*tr*diffuseColor.rgb*vec3(1.,.82,.55)*.16*step(uTop.x-.5,vId)*step(vId,uTop.x+.5); }
  { float g=1.; if(vK==0) g=mix(1.,smoothstep(-.3,4.2,s-1.2),.55*float(vId>=uTop.x-1.5&&vId<=uTop.x+1.5)); if(vK>0) g=.62; reflectedLight.indirectDiffuse*=g; reflectedLight.directDiffuse*=mix(1.,g,.5); }`);
  }; return m; };
  const mat = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })); const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), true);

  // ── 실: 다섯 구멍. 줄은 위아래 끝까지 가고 구멍마다 등을 감는다
  const thread = new THREE.Group(), r = .00072, hole = [.07, .285, .5, .715, .93].map(v => (v - .5) * PH), m0 = T + r * .55, m1 = -r * .4, col = new THREE.MeshStandardMaterial({ color: 0x8d1f16, roughness: .78 });
  col.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTu;').replace('#include <uv_vertex>', 'vTu=uv;').replace('#include <begin_vertex>', 'vec3 transformed=position+normal*.00012*sin((uv.x*1.+uv.y*3.)*6.2832);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTu;').replace('#include <color_fragment>', 'float tw=sin((vTu.x+vTu.y*3.)*6.2832); diffuseColor.rgb*=.62+.5*tw*tw+.12*sin(vTu.x*37.);'); }; col.defines = { USE_UV: '' };
  const tube = pts => { const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1]))); const len = path.getLength(), n = Math.ceil(len / .0006), G = new THREE.TubeGeometry(path, n, r, 9), u = G.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * len / .0042); const m = new THREE.Mesh(G, col); m.castShadow = m.receiveShadow = true; thread.add(m); };
  const zE = PH / 2 + .0016 + r * .6, up = m0, lo = m1; tube([[S0 - .003, lo, -zE], [S0, lo, -zE], [S0, up, -zE], [S0, up, zE], [S0, lo, zE], [S0 - .003, lo, zE]]); tube([[S0, lo, -zE], [S0, lo, zE]]);
  for (const z of hole) { tube([[S0 + .0004, up + r * .5, z], [-r * .5, up + r * .3, z], [-r * .5, lo, z], [S0, lo, z]]); const h = new THREE.Mesh(new THREE.CylinderGeometry(.0013, .0013, .0004, 14), new THREE.MeshStandardMaterial({ color: 0x1c0d06, roughness: 1 })); h.position.set(S0, T + .0001, z); thread.add(h); }

  // ── 상태: u[i]는 i번째 장(0은 앞표지)이 넘어간 정도
  const u = new Float32Array(NL), out = new Float64Array(NK * 3), M = new THREE.Matrix4(), curves = Array.from({ length: NL }, () => new Float64Array(NK * 3)); let bl = block(0);
  function update() {
    let sum = 0; for (let i = 0; i < NL; i++) sum += u[i]; bl = block(spine(sum / (NL - 1))); U.uPsi.value = bl.psi; let top = 0; for (let i = 0; i < NL; i++) if (u[i] > .001) top = i; U.uTop.value.set(top, 0);
    for (let i = 0; i < NL; i++) { const tw = Math.sin(Math.PI * u[i]) * .045; for (let t = 0; t < 2; t++) { leaf(i, tw ? Math.min(1, Math.max(0, u[i] + (t ? tw : -tw))) : u[i], bl, out); if (!t) curves[i].set(out); const o = (i * 2 + t) * NK * 4; for (let k = 0; k < NK; k++) { cur[o + k * 4] = out[k * 3]; cur[o + k * 4 + 1] = out[k * 3 + 1]; cur[o + k * 4 + 2] = out[k * 3 + 2]; } } }
    tex.needsUpdate = true; const [ox, oy] = bl.at(0, 0); M.makeBasis(new THREE.Vector3(...bl.d, 0), new THREE.Vector3(...bl.n, 0), new THREE.Vector3(0, 0, -1)); M.setPosition(ox, oy, 0); thread.matrixAutoUpdate = false; thread.matrix.copy(M); thread.matrixWorldNeedsUpdate = true;
  }
  // 광선이 닿은 면. {leaf, back, X, Y(cm), page, col, row, ch}. 펼친 두 면만 본다
  const cellsA = E ? null : P.A('cells'), recA = E ? P.A('eonRec') : null, cwD = E ? D.eon.cw : 0;
  // 언해본: 글자마다 면과 줄을 표에서 되찾아 둔다
  const byCol = {}, at = []; if (E) { const g = P.A('eonGrid'), nb = D.eon.nb; for (let i = 0; i < g.length; i++) { const n = g[i] - 1; if (n < 0 || at[n]) continue; const row = Math.floor(i / 56), pg = Math.floor(row / nb), col = Math.floor(i % 56 / 8); at[n] = { p: pg, id: recA[n * 8], col, x: recA[n * 8 + 1] / 3000, y: recA[n * 8 + 2] / 3000 }; (byCol[pg * 7 + col] ||= []).push(n); } }
  else for (let p = 0; p < 66; p++) for (let i = 0; i < 104; i++) { const o = (p * 104 + i) * 4, y = p < 8, cw = (S.fw - S.hb - .33) / (y ? 7 : 8), rh = (S.fh - .66) / (y ? 11 : 13); if (cellsA[o]) at[cellsA[o + 2]] = { p, id: cellsA[o], col: i % 8, row: i >> 3, x: (i % 8 + .5) * cw, y: ((i >> 3) + .5) * rh }; }
  // 글자 번호의 자리(세계 좌표). at[i].x는 테두리 안 오른쪽 끝에서, y는 위에서 잰 cm
  const chPos = i => { const c = at[i], back = c.p & 1, q = back ? S.hb + c.x : S.fw - .33 - c.x; return posOf((c.p >> 1) + 1, !!back, back ? W - q : q, S.ft + (E ? .35 : .33) + c.y); };
  function pick(ray) {
    let best = null; const gx = group.position.x, gz = group.position.z, p = Math.round(u.reduce((x, y) => x + y, 0)), o = { x: ray.origin.x - gx, y: ray.origin.y, z: ray.origin.z - gz }, d = ray.direction;
    for (const i of [p, p - 1]) { if (i < 0 || i >= NL) continue; const c = curves[i]; for (let k = 0; k < NK - 1; k++) {
      const x0 = c[k * 3], y0 = c[k * 3 + 1], ex = c[k * 3 + 3] - x0, ey = c[k * 3 + 4] - y0, den = d.x * ey - d.y * ex; if (Math.abs(den) < 1e-12) continue; const t = ((x0 - o.x) * ey - (y0 - o.y) * ex) / den, v = ((x0 - o.x) * d.y - (y0 - o.y) * d.x) / den; if (t < 0 || v < 0 || v > 1) continue;
      const z = o.z + d.z * t; if (Math.abs(z) > PH / 2 || best && best.t < t) continue; const s = (KS[k] + (KS[k + 1] - KS[k]) * v) * 100, back = i < p; best = { t, leaf: i, back, q: W - s, X: back ? s : W - s, Y: (z + PH / 2) * 100, x: o.x + d.x * t + gx, y: o.y + d.y * t, z: z + gz };
    } }
    if (!best || best.leaf < 1 || best.leaf > NL - 2) return best; const pg = best.page = (best.leaf - 1) * 2 + (best.back ? 1 : 0);
    if (E) { const x = best.back ? best.q - S.hb : S.fw - .33 - best.q, y = best.Y - S.ft - .35, c = Math.floor(x / cwD); if (c >= 0 && c < 7) for (const i of byCol[pg * 7 + c] || []) { const o = i * 8, sd = recA[o + 6]; if (sd && sd !== (x - c * cwD < cwD / 2 ? 1 : 2)) continue; if (Math.abs(y - recA[o + 2] / 3000) <= recA[o + 7] / 3000 + .02) { best.ch = i; best.col = c; break; } } }
    else { const yei = pg < 8, xr = best.back ? best.q - .42 : 16.8 - .33 - best.q, c = Math.floor(xr / ((16.8 - .42 - .33) / (yei ? 7 : 8))), r = Math.floor((best.Y - 3.73) / ((23.3 - .66) / (yei ? 11 : 13))); if (c >= 0 && c < (yei ? 7 : 8) && r >= 0 && r < (yei ? 11 : 13)) { const e = ((pg * 13 + r) * 8 + c) * 4; if (cellsA[e]) best.ch = cellsA[e + 2]; best.col = c; best.row = r; } } return best;
  }
  // 글자의 자리(세계 좌표). 확대해서 볼 때 쓴다
  const posOf = (lf, back, X, Y) => { const s = (back ? X : W - X) / 100, c = curves[lf]; let k = 0; while (k < NK - 2 && KS[k + 1] < s) k++; const v = (s - KS[k]) / (KS[k + 1] - KS[k]); return new THREE.Vector3(group.position.x + c[k * 3] + (c[k * 3 + 3] - c[k * 3]) * v, c[k * 3 + 1] + (c[k * 3 + 4] - c[k * 3 + 1]) * v, group.position.z + Y / 100 - PH / 2); };
  const group = new THREE.Group(); group.add(mesh, thread); update(); return { group, U, u, update, pick, posOf, chPos, at, C, S, mesh, thread };
}
