import * as THREE from 'three';
import { U } from './look.js';
import { volume } from '../../../../shared/volume.js';
// 엔진의 불꽃. 로켓에 붙은 상자 안을 빛줄기로 더듬어 그린다. 공기가 옅어질수록 넓게 퍼지고 푸르게 비친다
export const VOL = { value: volume(48, [4, 8, 16]) };
const FRAG = `precision highp sampler3D; varying vec3 vP; uniform vec3 uCam,uLo,uHi; uniform sampler3D uVol; uniform float uT,uPow,uThin,uLen,uRn,uFour,uEnd,uExpo; 
void main(){ vec3 rd=normalize(vP-uCam), iv=1./(rd+1e-6), a=(uLo-uCam)*iv, b=(uHi-uCam)*iv, lo=min(a,b), hi=max(a,b); float t0=max(max(lo.x,lo.y),max(lo.z,0.)), t1=min(hi.x,min(hi.y,hi.z)); if(t1<=t0) discard;
  // 축에 가까운 곳을 촘촘하게 더듬는다(축에서 본 각도를 똑같이 나눈다)
  const int N=48; float lq=max(dot(rd.xz,rd.xz),1e-4), tc=-dot(uCam.xz,rd.xz)/lq, D=max(length(uCam.xz+rd.xz*tc),uRn*1.6)/sqrt(lq), h0=atan((t0-tc)/D), dh=(atan((t1-tc)/D)-h0)/float(N), hj=h0+dh*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uT*3.7); vec3 c=vec3(0.); float spread=mix(.045,.62,uThin*uThin);
  for(int i=0;i<N;i++){ float tn=tan(hj), t=tc+D*tn, dt=D*(1.+tn*tn)*dh; hj+=dh; vec3 p=uCam+rd*t; float d=-p.y; if(d<0.||d>uEnd) continue; float r=length(p.xz); float R=uRn*(uFour>.5?2.1:1.)+d*spread+uThin*uRn*2.*(1.-exp(-d/(uRn*3.))); if(r>R*2.4) continue;
    vec3 q=vec3(p.x,p.y+uT*mix(46.,60.,uThin),p.z); float n=texture(uVol,q*vec3(.23,.055,.23)/(1.+uThin*2.)).r, m=texture(uVol,q*vec3(.62,.17,.62)/(1.+uThin*3.)).r;
    // 노즐마다의 하얀 속불꽃. 조금 내려가면 하나로 합쳐진다
    float cr; if(uFour>.5){ vec2 g=abs(p.xz)-.80; float o=max(0.,1.-d*.045); g=abs(p.xz)-.80*o; cr=length(g); } else cr=length(p.xz); float cw=uRn*(.78+d*.030+uThin*(.4+d*.12)); float core=exp(-cr*cr/(cw*cw)*1.9)*exp(-d/mix(15.,7.*uRn,uThin)); core*=1.+.35*sin(d*2.6/uRn*.55)*exp(-d*.12)*(1.-uThin);
    float w=R*(.62+.5*n), body=exp(-r*r/(w*w)*1.7)*smoothstep(uLen,uLen*.25,d*(.72+.6*m)); body*=.35+1.5*n*m*1.6;
    vec3 e=vec3(1.,.80,.50)*core*7.+mix(vec3(1.,.36,.07),vec3(1.,.66,.28),clamp(body*1.6-.15+exp(-d*.09)*.4,0.,1.))*body*mix(1.55,.10,uThin);
    // 넓게 퍼진 옅은 꼬리
    float veil=exp(-r*r/(R*R)*.9)*exp(-d/(uLen*.6)); e+=mix(vec3(.72,.50,.62),vec3(.42,.50,.86),uThin)*veil*mix(.05,.075,uThin)*(.6+.8*n); e*=smoothstep(uEnd,uEnd*.86,d); c+=e*dt/mix(1.,uRn*3.+d*spread*.35,uThin); }
  c*=uPow*uExpo; gl_FragColor=vec4(c/(1.+max(c.r,max(c.g,c.b))*.045),1.); }`;
export class Flame {
  constructor(parent, y, rn, four) {
    this.rn = rn; this.four = four; const u = this.u = { uVol: VOL, uT: U.uT, uCam: { value: new THREE.Vector3() }, uLo: { value: new THREE.Vector3() }, uHi: { value: new THREE.Vector3() }, uPow: { value: 0 }, uThin: { value: 0 }, uLen: { value: 40 }, uRn: { value: rn }, uFour: { value: +four }, uEnd: { value: 60 }, uExpo: { value: 1 } };
    const m = this.m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, vertexShader: 'varying vec3 vP; uniform vec3 uLo,uHi; void main(){ vP=mix(uLo,uHi,position+.5); gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.); }', fragmentShader: FRAG })); m.position.y = y; m.frustumCulled = false; m.renderOrder = 9; m.visible = false; parent.add(m);
  }
  // pow: 세기, thin: 공기가 옅은 정도(0 땅, 1 진공), room: 땅까지 남은 길이
  set(pow, thin, room, camera) {
    const m = this.m, u = this.u; m.visible = pow > .004; if (!m.visible) return; const len = (this.four ? 46 : 26) * (1 + thin * 1.1) * (.35 + .65 * pow), end = Math.min(len * 1.5, Math.max(2, room)), R = (this.rn * (this.four ? 2.1 : 1) + end * (.045 + .575 * thin * thin) + thin * this.rn * 2) * 2.2; u.uPow.value = pow; u.uThin.value = thin; u.uLen.value = len; u.uEnd.value = end; u.uLo.value.set(-R, -end, -R); u.uHi.value.set(R, 0, R); u.uExpo.value = .30 + .25 * U.uNight.value;
    m.updateWorldMatrix(true, false); u.uCam.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(m.matrixWorld.clone().invert()); const c = u.uCam.value, inside = Math.abs(c.x) < R + 1 && Math.abs(c.z) < R + 1 && c.y < 1 && c.y > -end - 1; m.material.side = inside ? THREE.BackSide : THREE.FrontSide; m.material.depthTest = !inside;
  }
}
