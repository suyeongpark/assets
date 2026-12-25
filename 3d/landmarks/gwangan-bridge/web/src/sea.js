import * as THREE from 'three';
import { U, HEAD } from './look.js';
// 바다: 장면을 수면에 뒤집어 그린 뒤, 물결 기울기만큼 위아래로 번지게 읽는다
export class Sea {
  constructor(scene, hidden) {
    this.scene = scene; this.hidden = hidden; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); this.mat = new THREE.Matrix4();
    const uniforms = { ...U, uM: { value: this.rt.texture }, uTM: { value: this.mat }, uSunC: { value: new THREE.Vector3() } }; this.u = uniforms;
    const g = new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: 'uniform mat4 uTM; varying vec4 vS; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vS=uTM*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec4 vS; varying vec3 vW; uniform sampler2D uM; uniform vec3 uSunC;\n${HEAD}
      vec2 slope(vec2 p, float d){ vec2 a=texture2D(uWN,p*.0061+vec2(uT*.0021,uT*.0013)).xy-.5, b=texture2D(uWN,p.yx*.0213+vec2(-uT*.0052,uT*.0037)).yx-.5, c=texture2D(uWN,p*.083+vec2(uT*.014,-uT*.011)).xy-.5, e=texture2D(uWN,p.yx*.31+vec2(uT*.031,uT*.027)).yx-.5;
        return (a*.55+b*.75+c*.60*exp(-d*.0016)+e*.42*exp(-d*.012)); }
      void main(){ vec3 V=cameraPosition-vW; float d=length(V); V/=d; vec2 s=slope(vW.xz,d); float calm=.30; vec3 n=normalize(vec3(s.x*calm,1.,s.y*calm));
        float c=max(dot(n,V),0.), F=.02+.86*pow(1.-c,4.6); F*=mix(mix(1.,.80,uNight),mix(.62,.92,uNight),smoothstep(100.,1800.,d));
        // 화면에서 위아래 방향의 기울기가 반사를 길게 늘인다
        vec2 uv=vS.xy/vS.w, to=normalize(vW.xz-cameraPosition.xz); float along=dot(s,to), side=dot(s,vec2(-to.y,to.x)); vec3 R=vec3(0.); float w=0., far=smoothstep(60.,1500.,d), jit=h21(floor(gl_FragCoord.xy))-.5;
        for(int i=0;i<9;i++){ float k=(float(i)-4.+jit*.9)/4.; vec2 o=vec2(side*.030*(1.-.6*far), along*.20*(1.-.55*far)+k*(.010+.050*far)); float g=exp(-k*k*1.6); vec2 q=uv+o; q.y=clamp(q.y,.002,.998); q.x=clamp(q.x,.002,.998); R+=min(textureLod(uM,q,.6+far*.9).rgb,vec3(5.))*g; w+=g; } R/=w;
        float day=clamp(uSunC.g*.25+.02,0.,1.); vec3 deep=vec3(.006,.058,.098)*(uZen*1.6+uHor*.5+uSunC*.13*max(uSun.y,0.))+vec3(.0008,.0016,.003);
        deep+=vec3(.010,.050,.048)*smoothstep(.03,.12,s.x*.5+s.y*.5)*uSunC*.18*max(uSun.y,0.);
        vec3 col=mix(deep,R,F); vec3 H=normalize(V+uSun); float nh=max(dot(normalize(vec3(s.x*.42,1.,s.y*.42)),H),0.); col+=uSunC*(pow(nh,700.)*2.2+pow(nh,90.)*.05)*smoothstep(-.01,.05,uSun.y);
        gl_FragColor=vec4(hazed(clamp(col,0.,8.),vW),1.); }` })); this.mesh.scale.setScalar(26000); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  size(w, h) { this.rt.setSize(Math.max(4, w >> 1), Math.max(4, h >> 1)); }
  render(renderer, cam) {
    const v = this.cam, p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), rot = new THREE.Matrix4().extractRotation(cam.matrixWorld), look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot), up = new THREE.Vector3(0, 1, 0).applyMatrix4(rot);
    v.position.set(p.x, -p.y, p.z); v.up.set(up.x, -up.y, up.z); v.lookAt(p.x + look.x, -(p.y + look.y), p.z + look.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix);
    this.mat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // 수면 아래를 잘라내는 비스듬한 가까운 면
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.05).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = v.projectionMatrix.elements, Q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(Q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    const vis = this.hidden.map(o => o.visible); this.hidden.forEach(o => o.visible = false); this.mesh.visible = false; const old = renderer.getRenderTarget(), px = U.uPx.value; U.uPx.value = px * 1.6; const auto = renderer.shadowMap.needsUpdate;
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(this.scene, v); renderer.setRenderTarget(old); U.uPx.value = px; renderer.shadowMap.needsUpdate = false; if (auto) renderer.shadowMap.needsUpdate = false;
    this.hidden.forEach((o, i) => o.visible = vis[i]); this.mesh.visible = true;
  }
}
