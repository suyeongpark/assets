import { U } from './look.js';
// 문루 안의 빛. 안쪽에는 하늘빛이 곧바로 닿지 않으므로 하늘빛을 막고, 벽의 틈으로 드는 빛을 식으로 구해 더한다.
//   틈은 가로로 긴 띠로 본다: 위층은 판문과 공포 사이, 아래층은 여장 위와 공포 사이. 햇빛 조각은 그림자 지도가 만든다
//   밤에는 고주 발치의 사방등과 평방 위에 숨긴 등줄이 비춘다(연출)
// uDoor: 판문을 연 정도   uIn: 카메라가 안에 있는 정도
Object.assign(U, { uDoor: { value: 0 }, uIn: { value: 0 } });
export const F1 = 7.57, F2 = 12.41, WALK = 7.47;      // 아래층 어칸 마루, 위층 마루, 석축 윗면
export const inUpper = p => Math.abs(p.x) < 10.45 && Math.abs(p.z) < 3.1 && p.y > 11.9 && p.y < 18.2, inLower = p => Math.abs(p.x) < 11.3 && Math.abs(p.z) < 3.95 && p.y > 7.4 && p.y < 12.4;
export const ROOM = `uniform float uDoor,uIn; float rmK=0.; vec3 rmN;
float room(vec3 q){ vec2 a=abs(q.xz); return a.x<10.47&&a.y<3.09&&q.y>12.36&&q.y<18.3?2.:a.x<11.75&&a.y<4.4&&q.y>7.3&&q.y<12.4?1.:0.; }
// 벽의 띠 y0~y1에서 드는 빛. a: 벽까지의 거리, na: 벽을 보는 정도, t와 h: 벽을 따라간 자리와 벽의 반길이
float slot(float a, float na, float ny, float py, float y0, float y1, float t, float h){ a=max(a,.03); vec2 u=normalize(vec2(a,y0-py)), v=normalize(vec2(a,y1-py)); float r=length(vec2(a,(y0+y1)*.5-py)); return .5*max(0.,na*(v.y-u.y)+ny*(u.x-v.x))*(atan((h-t)/r)+atan((h+t)/r))/3.1416; }
float slots(vec3 p, vec3 n, vec2 W, float y0, float y1){ return slot(W.y-p.z,n.z,n.y,p.y,y0,y1,p.x,W.x)+slot(W.y+p.z,-n.z,n.y,p.y,y0,y1,p.x,W.x)+slot(W.x-p.x,n.x,n.y,p.y,y0,y1,p.z,W.y)+slot(W.x+p.x,-n.x,n.y,p.y,y0,y1,p.z,W.y); }
vec3 roomLight(vec3 p, vec3 n, float k){
  float up=step(1.5,k); vec2 W=up>.5?vec2(10.5,3.13):vec2(11.6,4.25); vec3 sky=(uHor*.92+uZen*.10)*vec3(1.34,1.26,1.14), eave=sky*vec3(.40,.38,.33)+uTw*uLamp*.10;
  float win=up>.5?slots(p,n,W,12.95,13.49)*uDoor:slots(p,n,W,8.0,9.0), gap=up>.5?slots(p,n,W,14.35,15.9):slots(p,n,W,9.9,11.3);
  vec3 c=sky*win*(up>.5?2.1:1.1)+eave*gap*1.7; float amb=up>.5?.045+.085*uDoor:.11; c+=sky*vec3(1.04,.98,.88)*amb*(up>.5?mix(1.25,.55,smoothstep(12.6,17.5,p.y))*(.75-.35*n.y):.9-.3*n.y);
  if(uLamp>.002){ vec3 l=vec3(0.); vec2 e=vec2(abs(p.x),p.z); for(int i=0;i<4;i++){ vec3 o=vec3(i<2?3.5115:7.3755,up>.5?12.66:7.78,mod(float(i),2.)<.5?.70:-.70)-vec3(e.x,p.y,e.y); float r2=dot(o,o)+.05; vec3 m=vec3(sign(p.x)*n.x,n.yz); l+=vec3(1.,.66,.34)*(max(dot(m,o)/sqrt(r2),0.)*.85+.15)/(r2+.45)*.40; }
    float yc=up>.5?14.25:9.76; for(int s=0;s<2;s++){ vec2 o=vec2((s<1?1.:-1.)*(W.y-.45)-p.z,yc-p.y); float r=length(o)+.12; l+=mix(vec3(1.,.72,.42),uTw,.35)*(max(dot(vec2(n.z,n.y),o/r)*.9+.1,0.))/(r+.35)*.30*smoothstep(W.x+1.,W.x-1.,abs(p.x)); } c+=(l+vec3(.05,.036,.024))*uLamp; }
  return c; }
`;
// 재질에 끼우는 코드. 먼저 안인지 가린 뒤(RIN) 등줄의 빛을 끄고, 마지막에 하늘빛을 바꿔 넣는다(ROCC)
export const RIN = 'rmN=normalize(vN0)*(gl_FrontFacing?1.:-1.); rmK=room(vW+rmN*.10); if(rmK>.5) totalEmissiveRadiance=vec3(0.);', ROCC = 'if(rmK>.5){ reflectedLight.indirectDiffuse=diffuseColor.rgb*roomLight(vW+rmN*.05,rmN,rmK); reflectedLight.indirectSpecular*=.06; }';
