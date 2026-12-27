// 근정전 안과 경회루 2층의 빛. 바깥 하늘빛을 막고, 열린 문과 창호지로 드는 빛과 걸등으로 밝힌다. 궁궐 재질의 emit과 occ에 끼워 넣는다
const S3 = (x, y, z) => `vec3(${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)})`, HZ = -291.5, PX = -93.7, PZ = -418;
const HALL_LAMPS = [[7.946, 7.7, HZ + 4.877], [-7.946, 7.7, HZ + 4.877], [7.946, 7.7, HZ - 4.777], [-7.946, 7.7, HZ - 4.777], [4.9, 7.1, HZ + 8.4], [-4.9, 7.1, HZ + 8.4]];
const DOORS = [[0, 1], [12.46, 1], [-12.46, 1], [0, -1], [12.46, -1], [-12.46, -1]];
export const ROOM = `
bool inHall(vec3 p){ vec3 d=vec3(p.x,p.y,p.z+${-HZ}); d.xz=abs(d.xz); return p.y>2.95&&p.y<17.&&(p.y<10.95?(d.x<15.15&&d.z<10.38):(d.x<10.2&&d.z<5.45)); }
vec3 hallLight(vec3 p, vec3 n){
  vec3 sky=mix(uHor,uZen,.35), c=vec3(0.); float s=p.z+${-HZ};
  ${DOORS.map(([x, k]) => `{ vec3 v=${S3(x, 4.45, HZ + k * 10.5)}-p; float r=dot(v,v); v/=sqrt(r); c+=sky*(8.6*max(dot(n,v),0.)*max(${k > 0 ? '' : '-'}v.z,0.)/(3.14*r+8.6))*${k > 0 ? '1.7' : '1.0'}; }`).join('\n  ')}
  float a=exp(-(10.4-s)*.13), b=exp(-(10.4+s)*.16), low=exp(-max(p.y-6.,0.)*.16);
  c+=sky*vec3(1.,.93,.80)*(a*(.55+.45*n.z)*.115+b*(.55-.45*n.z)*.06)*low+sky*vec3(1.,.90,.76)*.020*(1.-.35*n.y);      // 창호지로 비쳐 드는 빛과 되비친 빛
  float lm=.16+uLamp*.95; ${HALL_LAMPS.map(l => `{ vec3 v=${S3(...l)}-p; float r=dot(v,v); c+=vec3(1.,.60,.27)*lm*(.30+.70*max(dot(n,v/sqrt(r)),0.))*1.1/(1.+r*.16); }`).join(' ')}
  { vec3 v=vec3(0.,9.6,${HZ - 2.0})-p; float r=dot(v,v); c+=vec3(1.,.72,.42)*(.10+uLamp*.30)*max(dot(n,v/sqrt(r)),0.)*smoothstep(7.,2.,abs(p.x))*smoothstep(1.,-4.,s); }      // 어좌를 비추는 은은한 등
  return c*mix(3.2,.80,uNight); }
// 낮에 전돌 바닥이 받는 빛: 열린 문에서 안으로 옅어지는 빛줄기와, 매끈한 전돌에 비친 문과 창
vec3 floorDay(vec3 p, vec3 alb){ float s=p.z+${-HZ}; vec3 sky=mix(uHor,uZen,.35), c=vec3(0.); sky=mix(sky,vec3(dot(sky,vec3(.3,.5,.2)))*vec3(1.06,1.,.90),.75);
  ${DOORS.map(([x, k]) => { const w = x ? 1.25 : 1.65, X = x && Math.sign(x) * 12.31; return `{ float d=10.4-(${k > 0 ? '' : '-'}s), w=${w.toFixed(2)}+d*.16; c+=(1.-smoothstep(w-.25-d*.05,w+.25+d*.12,abs(p.x-(${X.toFixed(2)}))))*exp(-d*.17)*${k > 0 ? '1.0' : '.45'}; }`; }).join('\n  ')}
  alb=min(alb,vec3(.075)); c=sky*(c*1.25+.04)*(alb*5.5+.010);
  vec3 V=normalize(p-cameraPosition); vec2 ti=floor(p.xz/.42); float j=h21(ti)-.5, g=texture2D(uN,p.xz*.9).r-.5; vec3 R=normalize(vec3(V.x+j*.010+g*.018,-V.y,V.z+g*.018)); float k=sign(R.z), t=(k*10.4-s)/(abs(R.z)<.02?.02*k:R.z); vec3 h=p+R*t; float ax=abs(h.x);
  float open=max(1.-smoothstep(1.2,2.1,ax),1.-smoothstep(.8,1.7,abs(ax-12.31)))*(1.-smoothstep(5.9,6.7,h.y)), pap=(1.-smoothstep(14.4,15.2,ax))*smoothstep(4.0,4.5,h.y)*(1.-smoothstep(7.0,7.6,h.y));      // 문은 활짝 열렸고, 나머지 칸은 창호지다
  float cut=k<0.?smoothstep(4.6,6.2,abs(p.x+R.x*max(0.,(-1.5-s)/min(R.z,-.02)))):1.;      // 어좌의 단이 뒷벽을 가린다
  return c+sky*vec3(1.,.95,.84)*max(open*.85,pap*.60)*cut*(.06+.80*pow(1.-clamp(-V.y,0.,1.),3.))*(.75+.5*(j+.5)); }
bool inLoft(vec3 p){ return p.y>5.7&&p.y<9.95&&abs(p.x-(${PX}))<17.6&&abs(p.z-(${PZ}.))<14.7; }
float loftSky(vec3 p, vec3 n){ vec2 d=vec2(17.5,14.6)-abs(p.xz-vec2(${PX},${PZ}.)); float e=exp(-min(d.x,d.y)*.17), f=exp(-(d.x+d.y)*.05); return (.55+.75*e+.35*f)*(n.y<-.4?.85:1.); }
// 낮의 2층 마루: 트인 난간 위로 드는 빛이 닳아서 매끈한 마루에 비친다
vec3 maruDay(vec3 p, vec3 alb){ vec3 V=normalize(p-cameraPosition); float g=texture2D(uN,p.xz*vec2(.7,.9)).r-.5; vec3 R=normalize(vec3(V.x+g*.04,-V.y,V.z+g*.04)); vec2 q=p.xz-vec2(${PX},${PZ}.), t2=(sign(R.xz)*vec2(17.5,14.6)-q)/(abs(R.xz)+1e-3)*sign(R.xz); float t=min(t2.x,t2.y), y=p.y+R.y*t;
  float o=smoothstep(6.5,7.1,y)*(1.-smoothstep(8.2,11.,y)); vec2 e=vec2(17.5,14.6)-abs(q); return mix(uHor,uZen,.35)*vec3(1.,.96,.88)*(alb*1.6*exp(-min(e.x,e.y)*.42)+o*(.02+.26*pow(1.-clamp(-V.y,0.,1.),3.))*(.7+.6*dot(alb,vec3(2.)))); }
`;
// is(정규식): 그 이름의 재질인지 묻는 GLSL 조건
export const ROOM_EMIT = is => `{ vec3 rn=normalize(vN0)*(gl_FrontFacing?1.:-1.), rp=vW+rn*.16; if(inHall(rp)){ vec3 li=hallLight(vW,rn); totalEmissiveRadiance=${is(/^Lamp/)}?vec3(1.,.70,.38)*(.55+uLamp*2.6):${is(/^Gold/)}?diffuseColor.rgb*li*1.6+vec3(1.,.6,.2)*dot(li,vec3(.33))*.35:diffuseColor.rgb*li;
  if(${is(/Door|Wall/)}&&abs(rn.z)>.6&&vW.y<7.4) totalEmissiveRadiance+=smoothstep(.16,.55,diffuseColor.g)*mix(uHor,uZen,.4)*vec3(1.,.90,.74)*mix(.95,.30,uNight);
  if(${is(/^Jeondol/)}&&rn.y>.7) totalEmissiveRadiance+=floorDay(vW,diffuseColor.rgb)*(1.-uNight); }
  else if(inLoft(rp)){ totalEmissiveRadiance*=.35; totalEmissiveRadiance+=diffuseColor.rgb*mix(uHor,uZen,.35)*vec3(1.,.95,.84)*(1.-uNight)*(rn.y<-.4?.42:.24)*loftSky(rp,rn); if(${is(/^Maru/)}&&rn.y>.7) totalEmissiveRadiance+=maruDay(vW,diffuseColor.rgb)*(1.-uNight); if(!${is(/^Lamp/)}){ float q=0.; vec2 g=abs(rp.xz-vec2(${PX},${PZ}.)); vec3 v=vec3(4.9*(rp.x<${PX}?-1.:1.)+(${PX}),8.6,5.7*(rp.z<${PZ}.?-1.:1.)+(${PZ}.))-rp; q=1./(1.+dot(v,v)*.09); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.30)*uLamp*(.10+.75*q); } } }`;
export const ROOM_OCC = `{ vec3 rn=normalize(vN0)*(gl_FrontFacing?1.:-1.), rp=vW+rn*.16; if(inHall(rp)){ reflectedLight.indirectDiffuse*=0.; reflectedLight.indirectSpecular*=.05; reflectedLight.directDiffuse*=1.-uNight; reflectedLight.directSpecular*=1.-uNight; }
  else if(inLoft(rp)){ float a=loftSky(rp,rn); reflectedLight.indirectDiffuse*=a; reflectedLight.indirectSpecular*=a*.8; reflectedLight.directDiffuse*=1.-uNight*.9; } }`;
export const roomOf = (x, y, z) => y > 2.9 && y < 16 && Math.abs(x) < 15.2 && Math.abs(z - HZ) < 10.4 ? 'hall' : y > 5.7 && y < 9.9 && Math.abs(x - PX) < 18 && Math.abs(z - PZ) < 15 ? 'loft' : null;
