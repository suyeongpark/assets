import * as THREE from 'three';
import { U, HEAD } from './look.js';
// 강물: 장면을 수면에 뒤집어 그린 뒤 물결 기울기만큼 위아래로 번지게 읽는다. 지류도 같은 재질을 쓴다
export class Water {
  constructor(scene, hidden) {
    this.scene = scene; this.hidden = hidden; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.tm = new THREE.Matrix4(); this.meshes = [];
    this.mat = new THREE.ShaderMaterial({ uniforms: Object.assign(U, { uM: { value: this.rt.texture }, uTM: { value: this.tm } }), vertexShader: 'uniform mat4 uTM; varying vec4 vS; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=uTM*vec4(w.x,0.,w.z,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM;\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.05+vec2(uT*.004,uT*.002)).xy-.5, b=texture2D(uWN,p.yx*.23+vec2(-uT*.011,uT*.008)).yx-.5, c=texture2D(uWN,p*1.1+vec2(uT*.03,-uT*.02)).xy-.5, e=texture2D(uWN,p.yx*4.1+vec2(uT*.07,uT*.05)).yx-.5; return a*.30*exp(-d*.004)+b*.60*exp(-d*.010)+c*.60*exp(-d*.040)+e*.5*exp(-d*.16); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d); vec3 n=normalize(vec3(s.x*.30,1.,s.y*.30)); float c=max(dot(n,V),0.), F=.03+.90*pow(max(1.-c,0.),4.2);
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)), far=smoothstep(10.,160.,d); vec3 R=vec3(0.); float w=0., jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<9;i++){ float k=(float(i)-4.+jit*.9)/4.; vec2 o=vec2(side*.030*(1.-.6*far),along*.16*(1.-.6*far)+k*(.012+.030*far)*(1.-V.y)); float g=exp(-k*k*1.6); vec2 q=clamp(uv+o,.002,.998); R+=min(textureLod(uM,q,.5+far*.8).rgb,vec3(5.))*g; w+=g; } R/=w;
        // 한강의 물빛: 낮에는 푸르스름한 회녹색, 넓은 띠 모양의 바람결이 보인다
        float band=texture2D(uN,vW.xz*vec2(.013,.02)+uT*.0006).r*.6+texture2D(uN,vW.xz*.06).g*.4; vec3 deep=vec3(.040,.088,.082)*(uZen*1.0+uHor*.75+uSunC*.17*max(uSun.y,0.))*(.80+.42*band)+vec3(.0022,.0045,.0105)*uNight;
        vec3 col=mix(deep,R,clamp(F*(.93+.25*band),0.,.95)); vec3 H=normalize(V+uSun); float rg=mix(.55,.20,smoothstep(20.,250.,d)); float nh=max(dot(normalize(vec3(s.x*rg,1.,s.y*rg)),H),0.); col+=uSunC*(pow(nh,900.)*2.0+pow(nh,140.)*.10)*smoothstep(-.01,.05,uSun.y);
        col=mix(col,uGlow*.9,pow(max(dot(-V,normalize(uSun*vec3(1.,-.35,1.))),0.),26.)*.30*smoothstep(.36,.02,uSun.y)*smoothstep(-.10,.0,uSun.y));
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` });
  }
  add(m) { m.material = this.mat; m.receiveShadow = m.castShadow = false; this.meshes.push(m); }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  render(renderer, cam) {
    const v = this.cam, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot);
    v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(p.x + look.x, -(p.y + look.y), p.z + look.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // 수면 아래를 잘라내는 비스듬한 가까운 면
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.004).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, Q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(Q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const hid = [...this.hidden, ...this.meshes], vis = hid.map(o => o.visible); hid.forEach(o => o.visible = false); const old = renderer.getRenderTarget(), px = U.uPx.value, nu = renderer.shadowMap.needsUpdate; U.uPx.value = px * 1.7; renderer.shadowMap.needsUpdate = false; U.uM.value = null;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); U.uPx.value = px; renderer.shadowMap.needsUpdate = nu; U.uM.value = this.rt.texture; hid.forEach((o, i) => o.visible = vis[i]);
  }
}
