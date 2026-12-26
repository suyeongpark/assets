import * as THREE from 'three';
import { U, HEAD, WAVES, waveAt } from './look.js';
import { Mirror } from '../../../../shared/mirror.js';
// 바다(독도 화면의 것을 고쳐 썼다): 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 번지게 읽는다. 배가 지나간 자국, 노깃이 일으킨 거품, 포탄의 물보라 고리를 얹고, 배 안과 단면으로 파낸 자리의 물은 그리지 않는다
export const PIT = { x: 15.5, z: 9.5, y: -2.9 };
export class Sea extends Mirror {
  constructor(scene, hidden) {
    super(scene, hidden); this.wake = Array.from({ length: 2 }, () => new THREE.Vector4()); this.rings = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 99, 0)); this.flatI = [new THREE.Matrix4(), new THREE.Matrix4()];
    const uniforms = this.u = { ...U, ...this.uniforms, uB: { value: this.wake }, uSp: { value: this.rings }, uAt: { value: new THREE.Vector2() }, uFl: { value: this.flatI }, uRow: { value: new THREE.Vector4() }, uPit: { value: new THREE.Vector4() } };
    const A = 288, R = 250, p = new Float32Array((A * R + 1) * 3), ix = []; for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const q = 1.2 * (Math.pow(1.0447, r) - 1) * 1.02 + .6 + r * .35, t = (a + (r % 2) * .5) / A * Math.PI * 2, i = (r * A + a) * 3; p[i] = Math.cos(t) * q; p[i + 2] = Math.sin(t) * q; }
    for (let r = 0; r < R - 1; r++) for (let a = 0; a < A; a++) { const b = (a + 1) % A, i = r * A + a, j = r * A + b; ix.push(i, j, i + A, j, j + A, i + A); } for (let a = 0; a < A; a++) ix.push(A * R, (a + 1) % A, a);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); const PH = `uniform mat4 uFl[2]; uniform vec4 uPit,uRow;\n${HEAD}${WAVES}\nbool pit(vec2 q){ vec2 l=(uFl[0]*vec4(q.x,0.,q.y,1.)).xz; if(uPit.x<.5||abs(l.x)>${PIT.x.toFixed(1)}||abs(l.y)>${PIT.z.toFixed(1)}) return false; float s=uPit.x<1.5?l.y:l.x; return (s-uPit.y)*uPit.z>0.; }\n`;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: `uniform mat4 uTM; uniform vec2 uAt; varying vec4 vS; varying vec3 vW; varying float vH;\n${HEAD}${WAVES}
      void main(){ vec3 w=vec3(position.x+uAt.x,0.,position.z+uAt.y); vS=uTM*vec4(w,1.); float d=length(position.xz); vH=waveG(w.xz).x; w.y=vH*exp(-d*d/3.2e6)-d*d*1.0e-8; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec4 vS; varying vec3 vW; varying float vH; uniform sampler2D uM; uniform vec4 uB[2],uSp[8];\n${PH}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0047+vec2(uT*.0018,uT*.0011)).xy-.5, b=texture2D(uWN,p.yx*.0173+vec2(-uT*.0046,uT*.0033)).yx-.5, c=texture2D(uWN,p*.071+vec2(uT*.013,-uT*.010)).xy-.5, e=texture2D(uWN,p.yx*.29+vec2(uT*.031,uT*.027)).yx-.5, f=texture2D(uWN,p*1.07+vec2(-uT*.06,uT*.05)).xy-.5;
        return a*.55+b*.80+c*.62*exp(-d*.0011)+e*.42*exp(-d*.008)+f*.24*exp(-d*.04); }
      void main(){ vec3 sp=(uInv*vec4(vW,1.)).xyz; if(abs(sp.x)<13.&&abs(sp.z)<4.&&hullIn(sp)>-.02) discard; vec3 pp=(uInvP*vec4(vW,1.)).xyz; if(abs(pp.x)<13.&&abs(pp.z)<4.&&hullIn(pp)>-.02) discard; if(pit(vW.xz)) discard;
        vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d); vec3 wg=waveG(vW.xz); float h0=wg.x; vec2 gw=wg.yz*exp(-d*.0008); float dl=max(uSun.y,0.);
        float wf=texture2D(uN,vW.xz*.11+vec2(uT*.012,-uT*.009),.8).b, wx=texture2D(uN,vW.xz*.47-uT*.011,1.4).r, wm=texture2D(uN,vW.xz*.021+uT*.004).g, w1=texture2D(uN,vW.xz*.0031+.2).r, wz=.5*(texture2D(uN,mat2(.83,.56,-.56,.83)*vW.xz*.37+uT*.017,.6).g+texture2D(uN,mat2(.42,-.91,.91,.42)*vW.xz*.61-uT*.021,.6).r), lace=smoothstep(.52,.72,wf*.28+wx*.42+wz*.34);
        // 노깃과 뱃전 둘레의 거품, 뱃머리가 가르는 물
        float wk=0., aer=0.; for(int i=0;i<2;i++){ float k=uB[i].z; if(k<.01) continue; vec3 l=(uFl[i]*vec4(vW.x,0.,vW.z,1.)).xyz; if(abs(l.z)>60.||l.x>16.||l.x<-240.) continue; float az=abs(l.z), fz=texture2D(uN,vec2(l.x*.16+uT*.05,az*.35)).g, fy=texture2D(uN,vec2(l.x*.55+uT*.4,az*1.3+uT*.05)).r;
          float t=max(-l.x-9.5,0.), cw=2.0+t*.030; aer=max(aer,smoothstep(cw*1.6,cw*.2,az+1.6*(fz-.5))*smoothstep(-8.,-13.,l.x)*exp(-t/70.)*k); wk=max(wk,smoothstep(cw*1.1,cw*.2,az+2.2*(fz-.5))*smoothstep(-9.,-12.5,l.x)*exp(-t/26.)*k*(.15+.85*lace)*.75);
          float arm=az-(1.6+max(11.6-l.x,0.)*.27); wk=max(wk,smoothstep(.55+.02*max(11.-l.x,0.),.0,abs(arm+.25*(fy-.5)))*smoothstep(12.6,10.8,l.x)*exp(-max(11.-l.x,0.)/13.)*k*smoothstep(.40,.72,fy*.6+lace*.5)*(.22+.78*smoothstep(.40,.60,wz*.6+wx*.4))); float e=hullIn(vec3(l.x,1.25,l.z)); wk=max(wk,smoothstep(-.42-.3*fz,-.02,e)*(.20+.55*k)*smoothstep(.38,.70,fy*.7+wx*.4));
          float st=(l.x-uRow.y)/1.5, cel=fract(st+.5)-.5, on=step(-.5,st)*step(st,uRow.z-.5)*smoothstep(.5,.30,abs(cel)); vec2 o=vec2(cel*1.5-uRow.w*.6,az-6.25); float r=length(o*vec2(1.5,.75)); wk=max(wk,on*uRow.x*smoothstep(.85,.10,r+.7*(fy-.5))*smoothstep(.48,.74,fy*.45+wx*.6)*.8); aer=max(aer,on*uRow.x*smoothstep(1.2,.2,r)*.45); }
        vec2 ds=vec2(0.); for(int i=0;i<8;i++){ if(uSp[i].z>14.) continue; vec2 q=vW.xz-uSp[i].xy; float r=length(q), a=uSp[i].z, R=2.2+2.6*a; float ring=exp(-pow((r-R)/(.5+.18*a),2.))*exp(-a*.35); ds+=q/max(r,.1)*ring*.55*sin((r-R)*3.); wk=max(wk,smoothstep(2.6+.35*a,.4,r+1.6*(wf-.5))*exp(-a*.22)*(.3+.7*lace)*uSp[i].w); aer=max(aer,smoothstep(4.5,.5,r)*exp(-a*.16)*uSp[i].w); }
        // 배에 가려 잔잔한 물
        s+=ds; float calm=.25; vec3 n=normalize(vec3(-s.x*calm-gw.x,1.,-s.y*calm-gw.y)); float c=clamp(dot(n,V),0.,1.), F=.02+.88*pow(1.-c,4.6); F*=mix(.74,.94,max(uNight,uLow))*mix(1.,.88,smoothstep(100.,1800.,d));
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz), q0=s+gw*2.2; float along=dot(q0,to), side=dot(q0,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<5;i++){ float k=(float(i)-2.+jit*.9)/2.; vec2 o=vec2(side*.030*(1.-.6*far), along*.18*(1.-.55*far)+k*(.012+.045*far)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.6+far*1.0).rgb,vec3(1.6))*g; w+=g; } R/=w;
        // 남해의 물빛: 푸른 바탕에 녹색이 돈다
        vec3 L=uZen*1.3+uHor*.55+uSunC*.20*dl, deep=vec3(.010,.052,.070)*L+vec3(.0010,.0020,.0032), shal=vec3(.028,.140,.128)*L, lit=vec3(.10,.27,.235)*L; vec3 body=mix(deep,shal,.10+.25*smoothstep(.35,.7,w1))+shal*smoothstep(.02,.40,h0)*.45*exp(-d*.0022); body+=lit*max(dot(normalize(vec3(V.x,0.,V.z)),vec3(gw.x,0.,gw.y)),0.)*1.2*exp(-d*.01);
        vec3 col=mix(body,R,F);
        if(uSun.y>-.02&&uSunC.r>.001){ vec3 H=normalize(V+normalize(vec3(uSun.x,max(uSun.y,.004),uSun.z))); vec2 need=-H.xz/max(H.y,.02); float sg=.0036+.0030*smoothstep(.02,.5,dl); vec2 e=need-gw+s*(.30*(1.-.5*far)); float p=exp(-dot(e,e)/(2.*sg))/(6.283*sg); float sp=mix(.35+1.9*pow(texture2D(uN,vW.xz*.31+uT*.05).r,3.)*exp(-d*.004),.16,smoothstep(.30,.65,V.y))+1.6*pow(h21(floor(vW.xz*.6)+floor(uT*7.)),14.)*exp(-d*.0012)*smoothstep(20.,60.,d)*smoothstep(.36,.16,V.y)+.45*far; float Fh=.02+.98*pow(1.-max(dot(H,V),0.),5.); col+=min(.62*uSunC*p*Fh*sp/(4.*max(V.y,.035)*1.6),mix(vec3(1.7,1.6,1.45),vec3(1.9,.95,.38),uLow)); }
        // 횃불과 등불이 물에 닿은 빛
        if(uTorch>.001){ for(int i=0;i<4;i++){ vec3 l=uTorchP[i]-sp; float r=length(l); col+=vec3(1.,.50,.18)*uTorch*(.012+.09*smoothstep(.0,.35,dot(s,normalize(l.xz))*.5+.12))/(1.+r*r*.10); } }
        if(uFlash.w>.001){ float r=length(uFlash.xyz-vW); col+=vec3(1.,.6,.28)*uFlash.w*.05/(1.+r*r*.02); }
        float cn=texture2D(uN,mat2(.80,.60,-.60,.80)*vW.xz*.0137+uT*.0045).r*.36+texture2D(uN,mat2(.31,-.95,.95,.31)*vW.xz*.0331-uT*.006).g*.34+texture2D(uN,mat2(.97,.24,-.24,.97)*vW.xz*.0873+uT*vec2(.011,-.007)).b*.30, fr=mix(cn,wf*.55+wx*.45,exp(-d*.004)), cap=smoothstep(.70,.84,cn+.10*h0)*mix(smoothstep(.50,.66,fr),1.,smoothstep(150.,900.,d))*exp(-d*.0024)*.13*smoothstep(.34,.10,V.y);
        col=mix(col,lit*1.25,aer*.45); float foam=clamp(max(cap,wk),0.,1.); vec3 fc=vec3(.80,.86,.88)*(uHor*.55+uZen*.75+uSunC*(.20*dl+.045)+vec3(.010,.014,.024)*uNight*2.+vec3(1.,.5,.2)*uTorch*.05); col=mix(col,fc,foam*.85);
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.at = uniforms.uAt.value; this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; scene.add(this.mesh);
    // 단면으로 파낸 물의 벽과 바닥
    this.pit = new THREE.Mesh(new THREE.BoxGeometry(2 * PIT.x, 4.6, 2 * PIT.z, 1, 1, 1), new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, vertexShader: 'varying vec3 vW,vP; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vW,vP;\n${PH}
      void main(){ vec3 g=waveG(vW.xz); if(vW.y>g.x+.004) discard; vec3 sp=(uInv*vec4(vW,1.)).xyz; if(abs(sp.x)<13.&&abs(sp.z)<4.&&hullIn(sp)>-.01) discard; float y=clamp((g.x-vW.y)/3.,0.,1.); vec3 L=uZen*1.2+uHor*.75+uSunC*.14*max(uSun.y,0.)+vec3(.012,.016,.028)*uNight; vec3 c=mix(vec3(.060,.205,.200),vec3(.010,.050,.070),pow(y,.6))*L; c*=.86+.28*texture2D(uN,vec2(vW.x+vW.z,vW.y*1.6)*.12+uT*.01).r; c+=vec3(.5,.6,.6)*L*smoothstep(.035,.0,g.x-vW.y)*.6; if(uTorch>.001) for(int i=0;i<4;i++){ vec3 l=uTorchP[i]-sp; c+=vec3(1.,.5,.18)*uTorch*.05/(1.+dot(l,l)*.06); } gl_FragColor=vec4(hazed(c,vW),1.); }` })); this.pit.frustumCulled = false; this.pit.visible = false; scene.add(this.pit);
  }
  // 자른 자리에 맞춰 물을 파낸다. mode 1 세로(좌우), 2 가로(앞뒤)
  setPit(mode, at, side) { this.u.uPit.value.set(mode, at, side, 0); this.pit.visible = mode > 0; if (!mode) return; const L = (mode === 1 ? PIT.z : PIT.x), len = Math.max(.01, L - at * side), c = at + side * len / 2; this.box = mode === 1 ? { s: [1, 1, len / (2 * PIT.z)], p: [0, 0, c] } : { s: [len / (2 * PIT.x), 1, 1], p: [c, 0, 0] }; }
  place(ship, pan, t) {
    this.flatI[0].copy(ship.flat).invert(); if (pan) this.flatI[1].copy(FL.makeRotationY(ship.yaw).setPosition(ship.pk.position.x, 0, ship.pk.position.z)).invert(); const v = Math.min(1, ship.v / 2.4); this.wake[0].z = v; this.wake[1].z = pan ? v : 0; const O = ship.oars[ship.kind]; this.u.uRow.value.set(ship.st.row * (.35 + .65 * Math.max(0, Math.cos(ship.ph)) ** 2), O.xs[0], O.xs.length, .60 * Math.sin(ship.ph));
    if (this.pit.visible) { const { s, p } = this.box; this.pit.scale.set(...s); this.pit.quaternion.setFromAxisAngle(UP, ship.yaw); this.pit.position.set(p[0], PIT.y + 2.3, p[2]).applyMatrix4(ship.flat); this.pit.updateMatrixWorld(); }
  }
  ring(x, z, w = 1) { const r = this.rings.reduce((a, b) => b.z > a.z ? b : a); r.set(x, z, 0, w); }
  tick(dt) { for (const r of this.rings) r.z += dt; }
  render(renderer, cam) { this.at.set(cam.position.x, cam.position.z); this.aim(cam); const p = this.pit.visible; this.pit.visible = false; this.u.uMir.value = 1; this.draw(renderer, { shadow: 'keep', hide: [...this.hidden, this.mesh, ...(this.lite ?? [])] }); this.u.uMir.value = 0; this.pit.visible = p; }
}
const FL = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
