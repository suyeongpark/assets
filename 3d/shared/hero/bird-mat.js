// 새의 셰이더: 매끈한 몸(birdMat), 막 하나로 된 날개와 꼬리(sheetMat), 한 장씩 붙인 깃(PLUME)

// 매끈한 몸, 부리, 눈, 다리. aK.w: 0 몸(표의 skin이 그린다)  1 뿔  2 비늘이 있는 발  6 부리(표의 horn)  7 새의 눈(표의 iris)
export function birdMat(std, emit, F) {
  return std(
    { roughness: .5 },
    {
      vpars: 'attribute vec4 aK; attribute vec3 aL; varying vec4 vK; varying vec3 vP; varying vec3 vN1;',
      vert: 'vK=aK; vP=aL; vN1=normal;',
      pars: `varying vec4 vK; varying vec3 vP; varying vec3 vN1;
  // 작은 깃의 비늘무늬. 칸이 몇 화소가 안 되면 사라진다. q: 뒤쪽, 둘레[m]   s: 깃의 크기[m]
  float scales(vec2 q, float s){ q/=s*vec2(1.,.8); float k=smoothstep(.42,.16,max(fwidth(q.x),fwidth(q.y))), o=mod(floor(q.x),2.)*.5, f=fract(q.x), v=fract(q.y+o)-.5, e=f-(1.-1.9*v*v)*.62; if(k<=0.) return 0.; return k*(smoothstep(.0,.03,e)*exp(-max(e,0.)*7.)-.35*smoothstep(-.35,0.,e)*step(e,0.)); }`,
      albedo: `{ vec3 c=vK.rgb, p=vP; float k=floor(vK.w+.5); if(k<.5){ float az=abs(p.z), ny=vN1.y, n1=texture2D(uN,p.xy*5.+p.z*3.).r-.5, n2=texture2D(uN,vec2(p.x*9.,atan(p.z,p.y)*.6)).g-.5; ${F.skin ?? ''} }
    else if(k==2.){ float s=p.y*1500.+p.x*900., f=smoothstep(2.,.6,fwidth(s)); c*=1.-.28*f*smoothstep(.2,1.,sin(s)); } else if(k==6.){ ${F.horn ?? ''} } else if(k==7.){ float r=length(p.xy); c=mix(vec3(.003),vec3(${F.iris ?? '.05,.02,.008'})*mix(1.,.55,smoothstep(.55,.95,r)),smoothstep(.46,.52,r)); } diffuseColor.rgb=c; }`,
      rough: '{ float k=floor(vK.w+.5); roughnessFactor=k==0.?.88:k==1.?.34:k==2.?.55:k==6.?.30:.05; }',
      occ: '{ float k=floor(vK.w+.5); if(k==0.){ reflectedLight.directSpecular*=.2; reflectedLight.indirectSpecular*=.2; } }', emit,
    },
  );
}

// 날개와 꼬리는 두께가 있는 막 하나씩이다. 막의 가로는 깃의 차례, 세로 q는 앞날(0)에서 깃 끝(1)까지이고, 깃 사이의 금과 덮깃의 층, 깃 끝의 모양은
//   셰이더가 그린다
//   aW = 깃의 차례, q, 부위(0 날개 아래 1 날개 위 2 꼬리 아래 3 꼬리 위), 깃의 길이   aO = 깃 끝이 파이는 깊이, 파임의 날카로움, 날개를 따라간 자리
//   u(0 어깨 2 손목 3 손끝)
export const TOPQ = [1, .88, .75, .62, .49, .37, .26, .165, .09, .04, .012, 0], LOWQ = [.012, .045, .11, .21, .35, .52, .7, .86, 1],
  ROWS = TOPQ.length + LOWQ.length;
export const sheetMat = (std, emit, F) => {
  const v = F.vane, G = x => x.toFixed(4),
    rows = (R, u) =>
      R.map(
        ([a, b, n, s], i) =>
          `{ float x=${u}*${G(n / 3)}+${G(i * .37)}, z=fract(x)*2.-1., e=mix(${G(a)},${G(b)},smoothstep(1.7,2.3,u))-${G(s)}*z*z, g=q-e, w=smoothstep(.55,.2,fwidth(x)); if(g<0.){ row=${G(i + 1)}; rf=fract(x); rl=-g*len; rid=floor(x)+${G(i * 40)}; } edge+=w*step(0.,g)*exp(-g*len/.0022); rim+=w*step(g,0.)*exp(g*len/.0013); }`,
      ).join('\n');
  return std(
    { roughness: .62 },
    {
      vpars: 'attribute vec4 aW; attribute vec3 aO; varying vec4 vS; varying vec3 vO;', vert: 'vS=aW; vO=aO;',
      pars: 'varying vec4 vS; varying vec3 vO; float hs1(float x){ return fract(sin(x*12.9898)*43758.5453); }',
      albedo: `{
    float q=vS.y, k=floor(vS.z+.5), len=vS.w, tail=step(1.5,k), top=mod(k,2.), u=vO.z, num=tail>.5?${G(v.tail.n)}:${G(v.n[0] + v.n[1])}, id=min(floor(vS.x),num-1.), ff=vS.x-id, px=fwidth(vS.x), z=ff*2.-1.;
    float end=1.-vO.x*pow(abs(z),vO.y)*smoothstep(.7,.3,px), tip=(end-q)*len, h=clamp((id+.5-${G(v.n[0])})/${G(v.n[1])},0.,1.), hand=step(${G(v.n[0])},id)*(1.-tail); if(q>end) discard;
    // row: 0 날개깃  1부터 덮깃의 줄(1이 큰덮깃)   rf, rid: 그 줄에서 깃의 가로 자리와 차례   rl: 그 깃의 끝까지 남은 길이   edge: 위 깃이 드리우는 그늘, rim: 깃 끝의 밝은 테
    float row=0., rl=tip, rf=ff, rid=id, edge=0., rim=0.; if(tail<.5){ if(top>.5){ ${rows(v.rows, 'u')} } else { ${rows(v.lining ?? v.rows, 'u')} } }
    float rn=hs1(rid+3.), n1=texture2D(uN,vec2(u*.9+tail,q*.7)).r-.5; vec3 c; ${v.paint}
    // 깃 사이의 금: 앞쪽 깃의 가장자리가 뒤쪽 깃 위에 얹힌다
    float w0=step(row,.5)*smoothstep(.6,.25,px); c*=1.-w0*${G(v.seam ?? .22)}*exp(-ff*(1.-.5*tail)*9.)*smoothstep(.05,.3,q); c*=1.+w0*.05*z;
    float sh=fwidth(rf)<.5?mix(.96,1.05,smoothstep(0.,1.,rf)):1.; c*=row>.5?sh:1.; c*=(1.-${G(v.layer ?? .24)}*min(edge,1.))*(1.+.10*min(rim,1.))*(1.+(rn-.5)*${G(v.mottle ?? .07)});
    float bq=(q*len+abs(z)*.004)*3000.; c*=1.+.05*sin(bq)*smoothstep(1.3,.4,fwidth(bq)); diffuseColor.rgb=c; }`,
      occ: 'reflectedLight.directSpecular*=.22; reflectedLight.indirectSpecular*=.22;', emit,
    },
  );
};

// ── 새. 몸의 막대, 부리와 발, 깃의 자리와 무늬는 종마다 표(FORM)에 적고, 여기서는 그것으로 만들고 움직인다. 표의 길이에 size를 곱한 것이 실제
//   크기이다
// 깃 한 장. aF = 길이, 너비, 끝의 뾰족함(클수록 둥글다), 휘어진 정도   aT = 무늬의 번호, 밝기, 난수, 앞날 쪽으로 치우친 정도   aA, 색은 instanceColor
//   무늬: 0 밋밋한 깃  1 적갈색에 검은 점  2 길쭉한 얼룩  3 첫째날개깃  4 꼬리깃  5 둘째날개깃과 큰날개덮깃  6 아랫날개덮깃
export const PLUME = (
  kinds,
  shaft = '.55+vec3(.05,.04,.03)',
  [root, edge, gaps] = ['.80', '.86', '.35'],
) => `float fw=fwidth(vF.x*vF.z)*1.; float u=vF.y, t=vF.x, au=abs(u), side=gl_FrontFacing?1.:0., k=floor(vT.x+.5), rn=vT.z, dk=0.;
  vec3 c=vFc, blk=vec3(.030,.024,.022);
  ${kinds}
  c=mix(c,blk,dk);
  // 깃가지의 결: 가운데 축에서 비스듬히 뻗는다. 한 화소보다 잘아지면 옅게 한다
  float bq=(t*vF.z+au*vF.w*.9)*3400.; float fine=smoothstep(1.2,.35,fwidth(bq)/3.14); c*=1.+.06*sin(bq)*fine; float gap=smoothstep(.985,1.,sin((t*vF.z+au*vF.w*.8)*95.+rn*40.+sin(t*9.+rn*9.)*1.4))*smoothstep(.35,.9,au); c*=1.-${gaps}*gap;
  c=mix(c,c*${shaft},smoothstep(.075,.03,au)*(1.-t*.6)*step(.02,vF.z)*.7); c*=mix(${root},1.,smoothstep(0.,.45,t)); c*=mix(1.,${edge},smoothstep(.72,1.,au)); diffuseColor.rgb=c*vT.y;`;
export const PLUMEV = 'varying vec4 vF; varying vec4 vT; varying vec3 vFc;';
